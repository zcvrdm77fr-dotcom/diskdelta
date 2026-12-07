import json
import os
import sqlite3
import subprocess
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


CLI = Path(__file__).resolve().with_name("diskdelta")


class DiskdeltaTest(unittest.TestCase):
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


if __name__ == "__main__":
    unittest.main()
