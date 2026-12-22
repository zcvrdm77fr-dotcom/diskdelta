import json
import os
import sqlite3
import subprocess
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


CLI = Path(__file__).resolve().with_name("diskdelta")


class CliCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name)
        self.root = self.work / "home"
        self.root.mkdir()
        self.store = self.work / "state"
        self.env = dict(os.environ, DISKDELTA_DIR=str(self.store))

    def cli(self, *args, ok=True):
        result = subprocess.run([CLI, *args], env=self.env, cwd=self.root,
                                text=True, capture_output=True)
        if ok:
            self.assertEqual(result.returncode, 0, result.stderr)
            return result.stdout
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn("Traceback", result.stderr)
        return result.stderr

    def snapshot(self, name, *args):
        return self.cli("snapshot", *args, "--name", name)

    def report(self, *args):
        return json.loads(self.cli(*args, "--json"))


class DiskdeltaTest(CliCase):
    def test_interleaved_scans_and_single_baseline(self):
        other = self.work / "other"
        other.mkdir()
        self.snapshot("monday")
        self.snapshot("midweek")
        self.snapshot("unrelated", other)
        self.snapshot("friday")
        self.assertIn("'midweek' -> 'friday'", self.cli("compare"))
        self.assertIn("'monday' -> 'friday'", self.cli("compare", "monday"))
        self.assertIn("another snapshot", self.cli("compare", "friday", ok=False))
        self.assertIn("unknown snapshot", self.cli("compare", "absent", ok=False))
        self.assertIn("different scan roots", self.cli("compare", "monday", "unrelated", ok=False))
        self.snapshot("later", other)
        self.assertIn("'midweek' -> 'friday'", self.cli("compare", "--root", self.root))
        listing = self.cli("compare", "--list")
        self.assertLess(listing.index("friday"), listing.index("monday"))

    def test_store_exclusion_hardlinks_and_direct_sizes(self):
        self.store = self.root / "state"
        self.env["DISKDELTA_DIR"] = str(self.store)
        sub = self.root / "cache"
        sub.mkdir()
        self.snapshot("before")
        blob = sub / "archive"
        blob.write_bytes(os.urandom(2 ** 20))
        os.link(blob, sub / "second-link")
        with (sub / "sparse").open("wb") as file:
            file.truncate(100 * 2 ** 20)
        (self.store / "unrelated").write_bytes(os.urandom(2 ** 20))
        (sub / "loop").symlink_to(self.root)
        self.snapshot("after")
        rows = self.cli("compare", "--direct").splitlines()
        self.assertEqual([r.split()[-1] for r in rows if r.lstrip().startswith("+")], [str(sub)])
        with sqlite3.connect(self.store / "snapshots.db") as db:
            data = json.loads(db.execute("SELECT data FROM snapshots WHERE name='after'").fetchone()[0])
        self.assertNotIn(str(self.store), data["sizes"])
        expected = sum(p.lstat().st_blocks * 512 for p in (sub, blob, sub / "sparse", sub / "loop"))
        self.assertEqual(data["sizes"][str(sub)], expected)

    @unittest.skipIf(os.geteuid() == 0, "root can read mode-000 directories")
    def test_unreadable_branch_recovers_without_false_growth(self):
        private = self.root / "private"
        public = self.root / "public"
        private.mkdir()
        public.mkdir()
        (private / "existing").write_bytes(os.urandom(8192))
        private.chmod(0)
        try:
            self.assertIn("Permission denied", self.cli("snapshot", private, "--name", "bad", ok=False))
            self.snapshot("partial")
        finally:
            private.chmod(0o700)
        (public / "new").write_bytes(os.urandom(4096))
        self.snapshot("complete")
        compared = subprocess.run([CLI, "compare"], env=self.env, text=True, capture_output=True, check=True)
        self.assertIn("Skipped 1", compared.stderr)
        self.assertIn(str(public), compared.stdout)
        self.assertNotIn(str(private), compared.stdout)
        self.assertFalse(any(line.endswith("  " + str(self.root)) for line in compared.stdout.splitlines()))

    def test_legacy_catalog_and_json(self):
        self.store.mkdir()
        old = {"root": str(self.root), "sizes": {str(self.root): 0}, "gaps": []}
        with sqlite3.connect(self.store / "snapshots.db") as db:
            db.execute("CREATE TABLE snapshots (name TEXT UNIQUE, data TEXT NOT NULL)")
            db.execute("INSERT INTO snapshots VALUES (?, ?)", ("v1", json.dumps(old)))
        self.snapshot("today")
        self.assertIn("'v1' -> 'today'", self.cli("compare"))
        self.assertNotIn("Free on filesystem", self.cli("compare"))
        path = self.work / "legacy.json"
        path.write_text(json.dumps(old))
        self.assertIn(str(path), self.cli("compare", path, "today"))
        self.env["DISKDELTA_DIR"] = str(self.work / "unused")
        self.assertIn("No growth", self.cli("compare", path, path))
        self.assertFalse((self.work / "unused").exists())
        path.write_text('{"sizes": null}')
        self.assertIn("invalid diskdelta snapshot", self.cli("compare", path, path, ok=False))

    def test_changed_mount_and_ranking(self):
        def snapshot(name, mounts, children):
            sizes = {"/data/" + key: size for key, size in children.items()}
            sizes["/data"] = sum(children.values())
            data = {"root": "/data", "sizes": sizes, "gaps": [], "mounts": mounts}
            file = self.work / name
            file.write_text(json.dumps(data))
            return file

        old = snapshot("old.json", ["/data/mnt"], {"a": 0, "b": 0})
        new = snapshot("new.json", [], {"a": 512, "b": 1024, "mnt": 100000})
        report = self.cli("compare", old, new, "--top", "1")
        self.assertIn("/data/b", report)
        self.assertNotIn("/data/mnt", report)
        self.assertNotIn("/data/a", report)

    def test_empty_store_and_concurrent_duplicate_name(self):
        self.assertIn("No saved snapshots", self.cli("compare", "--list"))
        self.assertIn("snapshot", self.cli("compare", ok=False))
        self.assertFalse(self.store.exists())

        def save():
            return subprocess.run([CLI, "snapshot", self.root, "--name", "same"],
                                  env=self.env, text=True, capture_output=True)

        with ThreadPoolExecutor(2) as pool:
            jobs = [pool.submit(save) for _ in range(2)]
            results = [job.result() for job in jobs]
        self.assertEqual(sorted(r.returncode for r in results), [0, 1])
        self.assertIn("already exists", "".join(r.stderr for r in results))
        self.assertIn("already exists", self.cli("snapshot", "/does-not-exist", "--name", "same", ok=False))
        self.assertIn("need two snapshots", self.cli("compare", ok=False))


class ReportsTest(CliCase):
    def test_check_picks_last_matching_root_and_saves(self):
        self.assertIsNone(self.report("check", "--name", "a")["before"])
        other = self.work / "other"
        other.mkdir()
        self.snapshot("unrelated", other)
        folder = self.root / "build"
        folder.mkdir()
        (folder / "test").write_bytes(os.urandom(16384))
        result = self.report("check", "--name", "b")
        self.assertEqual((result["before"], result["after"], result["view"]), ("a", "b", "direct"))
        self.assertIn(str(folder), [r["path"] for r in result["rows"]])
        self.assertEqual(result, self.report("compare", "--all", "--direct"))
        self.assertEqual(self.report("check", "--name", "c")["rows"], [])
        self.assertEqual(self.report("history", "-n", "2")["rows"][1]["name"], "b")

    def test_shrink_deleted_subtree_and_threshold(self):
        folder = self.root / "old"
        folder.mkdir()
        file = folder / "data"
        file.write_bytes(os.urandom(65536))
        self.snapshot("old")
        file.unlink()
        folder.rmdir()
        self.snapshot("new")
        row = self.report("compare", "--direct", "--shrunk", "--min-change", "32KiB")["rows"][0]
        self.assertEqual(row["path"], str(folder))
        self.assertEqual(row["current"], 0)
        self.assertEqual(row["previous"], -row["delta"])
        self.assertLess(row["delta"], 0)
        self.assertEqual(self.report("compare", "--direct")["rows"], [])
        self.assertEqual(self.report("compare", "--all", "--min-change", "1GB")["rows"], [])

    def test_demo_does_not_touch_disk_and_sorts_by_magnitude(self):
        self.env["DISKDELTA_DIR"] = "/proc/not-used"
        report = self.report("demo")
        self.assertEqual([r["group"] for r in report["rows"][:2]], ["Steam games", "Downloads"])
        self.assertEqual(report["free_before"] - report["free_after"], sum(r["delta"] for r in report["rows"]))
        self.assertEqual(self.report("demo", "--shrunk", "-n", "1")["rows"][0]["delta"], -2300000000)
        self.assertEqual(len(self.report("demo", "--direct", "--min-change", "470MB")["rows"]), 5)
        self.assertEqual(len(self.report("demo", "--direct", "--min-change", "470MiB")["rows"]), 4)
        self.assertIn("Steam shaders", self.cli("demo"))

    def test_group_by_app_includes_unchanged_files_without_duplicate_totals(self):
        first = self.root / "steamapps/shadercache/123"
        second = self.root / "steamapps/shadercache/456"
        first.mkdir(parents=True)
        second.mkdir()
        (first / "x").write_bytes(os.urandom(32768))
        self.snapshot("a")
        (second / "y").write_bytes(os.urandom(16384))
        self.snapshot("b")
        expected = sum(p.stat().st_blocks * 512 for p in (first.parent, first, second, first / "x", second / "y"))
        row = self.report("compare", "--by-app")["rows"][0]
        self.assertEqual(row["group"], "Steam shaders")
        self.assertEqual(row["current"], expected)
        self.assertEqual(row["delta"], (second / "y").stat().st_blocks * 512)

    def test_exclusion_changes_do_not_invent_deletions_or_growth(self):
        cache = self.root / ".cache"
        cache.mkdir()
        (cache / "file").write_bytes(os.urandom(16384))
        other = self.root / "ok"
        other.mkdir()
        self.snapshot("all")
        (other / "new").write_bytes(os.urandom(32768))
        self.snapshot("some", "--exclude", ".cache")
        for a, b in [("all", "some"), ("some", "all")]:
            report = self.report("compare", a, b, "--all")
            self.assertTrue(report["partial"])
            self.assertEqual(report["exclusion_changes"], [str(cache)])
            self.assertEqual([r["path"] for r in report["rows"]], [str(other)])
        self.assertIn("inside", self.cli("snapshot", "--exclude", "../other", ok=False))

    def test_largest_deduplicates_and_does_not_create_catalog(self):
        file = self.root / "big"
        file.write_bytes(os.urandom(32768))
        os.link(file, self.root / "copy")
        (self.root / "external").symlink_to(CLI)
        (self.root / "tiny").write_bytes(b"test")
        (self.root / "ignored").write_bytes(os.urandom(65536))
        rows = self.report("largest", "--exclude", "ignored", "--min-size", "10kB")["rows"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["size"], file.stat().st_blocks * 512)
        self.assertEqual(self.report("largest", "--top", "1")["rows"][0]["path"], str(self.root / "ignored"))
        self.assertFalse(self.store.exists())

    def test_prune_is_scoped_and_preview_is_read_only(self):
        self.assertEqual(self.report("history")["rows"], [])
        other = self.work / "other"
        other.mkdir()
        self.snapshot("first")
        self.snapshot("other", other)
        self.snapshot("second")
        self.snapshot("third")
        self.assertIn("Would remove 2", self.cli("prune", self.root, "--keep", "1"))
        self.assertEqual(len(self.report("compare", "--list")), 4)
        self.cli("prune", ".", "--keep", "0", "--apply", ok=False)
        self.assertIn("Removed 2", self.cli("prune", ".", "--keep", "1", "--apply"))
        self.assertEqual([r["name"] for r in self.report("compare", "--list")], ["third", "other"])
        self.assertTrue(other.is_dir())

    def test_html_escapes_paths_and_names(self):
        self.snapshot("<script>alert(1)")
        path = self.root / "<img src=x onerror=alert(1)>"
        path.mkdir()
        (path / "data").write_bytes(os.urandom(8192))
        self.snapshot("next")
        html = self.cli("compare", "--html")
        self.assertIn("&lt;img", html)
        self.assertNotIn("<img", html)
        self.assertNotIn("<script>", html)
        self.assertIn("default-src 'none'", html)
        self.assertIn("No matching", self.cli("demo", "--html", "--min-change", "1TB"))

    def test_control_chars_and_non_utf8_paths(self):
        self.snapshot("a")
        bad = self.root / os.fsdecode(b"folder\n\x1b[0m\xff")
        bad.mkdir()
        (bad / "file").write_bytes(os.urandom(8192))
        self.snapshot("b")
        self.assertNotIn("\x1b", self.cli("compare"))
        self.assertIn(str(bad), [r["path"] for r in self.report("compare")["rows"]])

    def test_invalid_args_and_nonterminal(self):
        for command in [("demo", "--min-change", "-4"), ("demo", "--min-change", "1zz"),
                        ("largest", "-n", "0"), ("check", "--direct", "--by-app"),
                        ("compare", "--list", "--all"), ("demo", "--json", "--html"),
                        ("check", "--tui"), ("check", "--name", "a/b")]:
            self.cli(*command, ok=False)
        self.assertEqual(self.report("compare", "--list"), [])


if __name__ == "__main__":
    unittest.main()
