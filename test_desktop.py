"""Exercise the actual Qt window with a temporary home and no display."""
import importlib.util
import os
import subprocess
import sys
import tempfile
import time
import types
import unittest
from importlib.machinery import SourceFileLoader
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
CLI = ROOT / "diskdelta"
HAS_QT = importlib.util.find_spec("PySide6") or importlib.util.find_spec("PySide2")
if HAS_QT:
    import diskdelta_ui as ui
    core = types.ModuleType("core")
    SourceFileLoader("core", str(CLI)).exec_module(core)


class LaunchTest(unittest.TestCase):
    def test_ui_help_and_headless_error(self):
        env = os.environ.copy()
        for key in ("WAYLAND_DISPLAY", "DISPLAY", "QT_QPA_PLATFORM"):
            env.pop(key, None)
        self.assertIn("--demo", subprocess.check_output([CLI, "ui", "--help"], text=True, env=env))
        failure = subprocess.run([CLI, "ui"], env=env, text=True, capture_output=True)
        self.assertNotEqual(failure.returncode, 0)
        self.assertIn("graphical desktop", failure.stderr)
        self.assertNotIn("Traceback", failure.stderr)


@unittest.skipUnless(HAS_QT, "install the ui extra to run desktop tests")
class DesktopTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        os.environ["QT_QPA_PLATFORM"] = "offscreen"
        cls.app = ui.W.QApplication.instance() or ui.W.QApplication([])
        cls.app.setStyle("Fusion")

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "data"
        self.root.mkdir()
        self.store = self.root.parent / "state"
        self.w = ui.Window(core, self.store, self.root, "en", True)
        self.w.show()
        self.app.processEvents()
        self.addCleanup(self.close_window)

    def close_window(self):
        self.w.close()
        self.wait()
        self.w.deleteLater()

    def wait(self):
        deadline = time.monotonic() + 10
        while self.w.job and time.monotonic() < deadline:
            self.app.processEvents()
            time.sleep(.005)
        self.assertIsNone(self.w.job)
        self.app.processEvents()

    def test_demo_drill_down_switch_language_and_filter(self):
        w = self.w
        self.assertFalse(self.store.exists())
        self.assertFalse(w.grab().isNull())
        w.tabs[1].click()
        self.assertEqual(w.table.topLevelItemCount(), 6)
        w.action.click()
        self.assertEqual(w.group, "Steam games")
        self.assertIn("Lighthouse", w.selected()[3])
        w.back.click()
        w.language()
        self.assertEqual(w.title.text(), "Muutokset")
        w.direction.setCurrentIndex(2)
        self.assertTrue(all(row[1] < 0 for row in w.filtered))
        w.search.setText("downloads")
        self.assertEqual(len(w.filtered), 1)
        w.search.setText("not present")
        self.assertFalse(w.action.isEnabled())
        self.assertFalse(self.store.exists())

    def test_browse_and_back_without_rescanning(self):
        w = self.w
        w.inspect.click()
        self.assertEqual(w.branch, "/home/demo/.local")
        self.assertEqual(w.selected()[0], "share")
        w.up.click()
        self.assertIsNone(w.branch)
        self.assertFalse(self.store.exists())

    def test_real_scan_history_and_cli_share_data(self):
        w = self.w
        w.try_demo.click()
        self.wait()
        self.assertFalse(self.store.exists())
        w.scan.click()
        self.wait()
        self.assertEqual(len(w.history), 1)
        folder = self.root / "node_modules"
        folder.mkdir()
        (folder / "test.bin").write_bytes(os.urandom(16384))
        w.scan.click()
        self.wait()
        w.tabs[1].click()
        self.assertIn("Node modules", [x[0] for x in w.rows])
        w.tabs[2].click()
        self.assertEqual(w.selected()[0], "test.bin")
        w.tabs[3].click()
        w.table.setCurrentItem(w.table.topLevelItem(1))
        w.action.click()
        self.wait()
        self.assertEqual(w.page, 1)
        self.assertEqual(w.comparison.names[0], w.history[1][0])
        env = dict(os.environ, DISKDELTA_DIR=str(self.store))
        text = subprocess.check_output([sys.executable, CLI, "compare", "--by-app"], env=env, text=True)
        self.assertIn("Node modules", text)

    def test_cancel_does_not_save_a_partial_result(self):
        job = ui.Job(core, self.store, self.root, True, None)
        with patch.object(job, "isInterruptionRequested", return_value=True):
            job.run()
        self.assertIsNone(job.error)
        self.assertIsNone(job.result)
        self.assertFalse((self.store / "snapshots.db").exists())

    def test_export_filtered_changes(self):
        w = self.w
        w.navigate(1)
        w.search.setText("steam")
        path = self.root / "report.html"
        with patch.object(ui.W.QFileDialog, "getSaveFileName", return_value=(str(path), "")):
            w.export.click()
        html = path.read_text()
        self.assertIn("Steam shaders", html)
        self.assertNotIn("Downloads", html)
        self.assertFalse(self.store.exists())

    def test_bad_path_recovers(self):
        w = self.w
        w.root = self.root / "unavailable"
        w.toggle_demo()
        self.wait()
        self.assertTrue(w.notice.isVisible())
        self.assertTrue(w.choose.isEnabled())
        self.assertTrue(w.scan.isEnabled())


if __name__ == "__main__":
    unittest.main()
