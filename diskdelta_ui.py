"""Optional Qt desktop for diskdelta. The CLI never imports Qt until 'ui'."""
import io
import os
import shutil
import sqlite3
import time
from contextlib import closing, redirect_stdout
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from types import SimpleNamespace

try:
    from PySide6 import QtCore as C, QtGui as G, QtWidgets as W
except ImportError:
    from PySide2 import QtCore as C, QtGui as G, QtWidgets as W

Qt = C.Qt
ALIGN = Qt.AlignmentFlag
INK, DIM, MINT, GROW = "#eff4ff", "#9aa9bd", "#54e1bf", "#ffae85"
PALETTE = [MINT, "#818cff", "#6dbaff", "#efa6c7", "#ebba71", "#b9a2ff"]
STYLE = """
QWidget {color:#ebf1fa; font-family:'Inter','Noto Sans','DejaVu Sans';font-size:14px;}
QMainWindow, #body, QDialog {background:#0e131d}
#side {background:#141c29;border-right:1px solid #222e40}
QLabel#brand {font-size:21px;font-weight:700;letter-spacing:-1px}
QLabel#title {font-size:26px;font-weight:700}
QLabel#section {font-size:17px;font-weight:600}
QLabel#muted {font-size:13px;color:#a6b5c9}
QLabel#eyebrow {color:#8293ac;font-size:11px;letter-spacing:1px;font-weight:600}
QLabel#notice {color:#ffce86;font-size:13px}
QPushButton, QLineEdit, QComboBox {
 background:#1b2637;border:1px solid #2d3b50;border-radius:8px;
 padding:8px 13px;min-height:20px;selection-background-color:#24665d}
QPushButton:hover, QComboBox:hover {background:#25344a}
QPushButton:focus, QLineEdit:focus, QComboBox:focus {border:1px solid #55d9be}
QPushButton:disabled {color:#7a8aa0;background:#172031;border-color:#263043}
QPushButton#nav {font-size:14px;text-align:left;background:transparent;
 border:1px solid transparent;color:#b5c3d7;padding:11px 9px}
QPushButton#nav:hover {background:#202d40}
QPushButton#nav:checked {background:#1b3b40;color:#60e9c8;font-weight:600}
QPushButton#nav:focus {border-color:#35585a}
QPushButton#scan {background:#55e4bf;color:#092922;font-weight:700;padding:10px 19px;border:0}
QPushButton#scan:hover {background:#83eed1}
QPushButton#scan:disabled {color:#183e3b;background:#658883}
QPushButton#root {text-align:left;background:#141d2a;border-color:#263349}
QPushButton#link {background:transparent;color:#65e8c7;border-color:transparent;padding:4px}
QFrame#card, QTreeWidget {background:#161f2e;border:1px solid #273246;border-radius:12px}
QTreeWidget {outline:none;padding:6px;show-decoration-selected:1}
QTreeWidget::item {height:43px;padding:0 6px;border-bottom:1px solid #202c3d}
QTreeWidget::item:selected {background:#233b4d;color:#f2fbff}
QTreeWidget::item:hover {background:#213145}
QHeaderView::section {background:#161f2e;color:#a4b5cb;font-weight:600;
 font-size:12px;padding:9px 5px;border:none;border-bottom:1px solid #2c394d}
QHeaderView, QTreeWidget::branch {background:#161f2e}
QScrollBar:vertical {background:#162130;width:10px}
QScrollBar::handle:vertical {background:#405069;min-height:24px;border-radius:5px}
QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {height:0}
QProgressBar {background:#1a293a;border:0}
QProgressBar::chunk {background:#54e1bf}
QComboBox QAbstractItemView, QMenu, QToolTip {background:#1d293a;color:#ecf3ff;selection-background-color:#285951}
"""

# Small vector icons drawn at the target screen's resolution.
ICONS = {
    "logo": [((3, 19), (12, 3), (21, 19), (3, 19)), ((11, 12), (15, 19))],
    "home": [((3,3),(10,3),(10,10),(3,10),(3,3)), ((14,3),(21,3),(21,10),(14,10),(14,3)),
             ((3,14),(10,14),(10,21),(3,21),(3,14)), ((14,14),(21,14),(21,21),(14,21),(14,14))],
    "change": [((3,8),(20,8),(15,3)), ((21,16),(4,16),(9,21))],
    "file": [((5,2),(14,2),(19,7),(19,22),(5,22),(5,2)), ((14,2),(14,7),(19,7)), ((9,14),(15,14))],
    "history": [((3,3),(3,9),(9,9)), ((12,7),(12,12),(16,14))],
    "folder": [((2,6),(2,20),(22,20),(22,7),(12,7),(10,4),(2,4),(2,7))],
    "demo": [((6,3),(20,12),(6,21),(6,3))],
    "scan": [((3,9),(3,3),(9,3)), ((15,3),(21,3),(21,9)), ((21,15),(21,21),(15,21)),
             ((9,21),(3,21),(3,15)), ((6,12),(18,12))],
    "app": [((4,18),(4,12)), ((10,18),(10,6)), ((16,18),(16,10)), ((22,18),(22,3))],
}


@lru_cache(maxsize=64)
def icon(kind, color=DIM):
    image = G.QPixmap(64, 64)
    image.fill(Qt.GlobalColor.transparent)
    paint = G.QPainter(image)
    paint.setRenderHint(G.QPainter.RenderHint.Antialiasing)
    paint.scale(64/24, 64/24)
    if kind == "logo":
        paint.setPen(Qt.PenStyle.NoPen)
        paint.setBrush(G.QColor(MINT))
        paint.drawRoundedRect(C.QRectF(0, 0, 24, 24), 6, 6)
        paint.translate(3, 3)
        paint.scale(.75, .75)
        color = "#0e2928"
    pen = G.QPen(G.QColor(color), 1.9)
    pen.setCapStyle(Qt.PenCapStyle.RoundCap)
    pen.setJoinStyle(Qt.PenJoinStyle.RoundJoin)
    paint.setPen(pen)
    for points in ICONS[kind]:
        for first, last in zip(points, points[1:]):
            paint.drawLine(C.QPointF(*first), C.QPointF(*last))
    if kind == "history":
        paint.drawArc(C.QRectF(3, 3, 18, 18), 160*16, -295*16)
    paint.end()
    return G.QIcon(image)


def label(text="", name="muted"):
    item = W.QLabel(text)
    item.setTextFormat(Qt.TextFormat.PlainText)
    item.setObjectName(name)
    return item


def button(text, callback, name=""):
    widget = W.QPushButton(text)
    widget.setObjectName(name)
    widget.setCursor(Qt.CursorShape.PointingHandCursor)
    widget.clicked.connect(callback)
    return widget


def flow(parent=None, vertical=False, padding=0, spacing=10):
    layout = (W.QVBoxLayout if vertical else W.QHBoxLayout)(parent)
    layout.setContentsMargins(padding, padding, padding, padding)
    layout.setSpacing(spacing)
    return layout


class Chart(W.QFrame):
    def __init__(self, ring=False):
        super().__init__()
        self.setObjectName("card")
        self.setFixedHeight(154)
        self.ring = ring
        layout = flow(self, True, 18, 3)
        self.caption = label()
        self.value = label("", "title")
        self.note = label()
        for item in (self.caption, self.value, self.note):
            layout.addWidget(item)
        if not ring:
            layout.addStretch()

    def update_data(self, title, value, note, values):
        self.caption.setText(title)
        self.value.setText(value)
        self.note.setText(note)
        self.values = values
        self.update()

    def paintEvent(self, event):
        super().paintEvent(event)
        if not getattr(self, "values", None):
            return
        painter = G.QPainter(self)
        try:
            painter.setRenderHint(G.QPainter.RenderHint.Antialiasing)
            if self.ring:
                if self.width() < 320:
                    return
                circle = C.QRectF(self.width()-126, 28, 98, 98)
                for tone, part in (("#2c394c", 1), (MINT, self.values[0])):
                    pen = G.QPen(G.QColor(tone), 10)
                    pen.setCapStyle(Qt.PenCapStyle.RoundCap)
                    painter.setPen(pen)
                    painter.drawArc(circle, 90*16, -round(part * 360*16))
                painter.setPen(G.QColor(INK))
                font = G.QFont(self.font())
                font.setPixelSize(19)
                font.setBold(True)
                painter.setFont(font)
                painter.drawText(circle, ALIGN.AlignCenter, f"{self.values[0]:.0%}")
                return
            w, h = self.width()-38, self.height()-14
            low, high = min(self.values), max(self.values)
            points = [C.QPointF(19 + w*i/max(1, len(self.values)-1),
                                h-5-(n-low)*32/max(1, high-low)) for i, n in enumerate(self.values)]
            path = G.QPainterPath(points[0])
            for point in points[1:]:
                path.lineTo(point)
            gradient = G.QLinearGradient(0, h-40, 0, h)
            gradient.setColorAt(0, G.QColor(129,140,255,90))
            gradient.setColorAt(1, G.QColor(129,140,255,0))
            area = G.QPainterPath(path)
            area.lineTo(points[-1].x(), h)
            area.lineTo(19, h)
            painter.fillPath(area, G.QBrush(gradient))
            painter.setPen(G.QPen(G.QColor("#949eff"), 2.4))
            painter.drawPath(path)
            painter.setBrush(G.QColor("#161f2e"))
            for point in points if len(points) < 14 else points[-1:]:
                painter.drawEllipse(point, 3.2, 3.2)
        finally:
            painter.end()


class Bars(W.QStyledItemDelegate):
    def paint(self, painter, option, index):
        super().paint(painter, option, index)
        part = index.data(Qt.ItemDataRole.UserRole)
        if not part:
            return
        area = option.rect.adjusted(14, 0, -14, 0)
        painter.save()
        painter.setRenderHint(G.QPainter.RenderHint.Antialiasing)
        painter.setPen(Qt.PenStyle.NoPen)
        for tone, fraction in (("#2c394d", 1), part):
            painter.setBrush(G.QColor(tone))
            painter.drawRoundedRect(C.QRectF(area.x(), area.center().y()-3,
                                            max(3, area.width()*fraction), 7), 3, 3)
        painter.restore()


def recent(core, db, root, baseline=None):
    """Keep only two decoded snapshots. Limit history work on large catalogs."""
    query = "SELECT name, data FROM snapshots WHERE root = ? ORDER BY rowid DESC LIMIT 30"
    history = []
    old = new = None
    pair = []
    for name, raw in db.execute(query, (os.fsencode(root),)):
        data = core.decode(raw, name)
        history.append((name, data["sizes"][str(root)], data.get("free"), len(data["gaps"])))
        if new is None:
            new = data
            pair = [name]
        elif old is None and (baseline is None or name == baseline):
            old = data
            pair.insert(0, name)
    comparison = core.Comparison(old, new, pair) if old else None
    return history, new, comparison


def sample(core):
    comparison = core.sample_comparison()
    old, new = comparison.old, comparison.new
    root = new["root"]
    # Explicitly fictional history and file examples for the built-in walkthrough.
    history = [(name, size, 80000000000-size, 0) for name, size in [
        ("Friday", new["sizes"][root]), ("Thursday", 41300000000), ("Wednesday", 42500000000),
        ("Tuesday", 37700000000), ("Monday", old["sizes"][root])]]
    files = [(8300000000, root+"/.local/share/Steam/steamapps/common/Lighthouse/data.pak"),
             (1900000000, root+"/Downloads/linux.iso"), (850000000, root+"/.local/share/Steam/steamapps/shadercache/410/cache.bin")]
    return history, new, comparison, files, (80000000000, new["free"])


class Cancelled(Exception):
    pass


class Job(C.QThread):
    progress = C.Signal(int, int)

    def __init__(self, core, store, root, scan, baseline):
        super().__init__()
        self.core, self.store, self.root = core, store, root
        self.scan, self.baseline = scan, baseline
        self.result = self.error = None
        self.last = 0

    def tick(self, folders, entries):
        if self.isInterruptionRequested():
            raise Cancelled()
        now = time.monotonic()
        if now-self.last > .15:
            self.progress.emit(folders, entries)
            self.last = now

    def run(self):
        try:
            self.result = self.work()
        except Cancelled:
            pass
        except Exception as exc:
            self.error = str(exc) or type(exc).__name__

    def work(self):
        core, root = self.core, self.root
        if not root.is_dir():
            raise ValueError(f"Folder unavailable: {root}")
        disk = shutil.disk_usage(root)
        capacity = disk.total, disk.free
        path = self.store / "snapshots.db"
        if not self.scan and not path.is_file():
            return [], None, None, None, capacity
        if self.scan:
            self.store.mkdir(mode=0o700, parents=True, exist_ok=True)
            files, collect = core.largest_collector(500)
            data = core.measure(root, self.store, file_visitor=collect, progress=self.tick)
            if self.isInterruptionRequested():
                raise Cancelled()
        with closing(sqlite3.connect(path, timeout=10)) as db:
            core.open_catalog(db)
            if self.scan:
                core.record(db, datetime.now(timezone.utc).isoformat(), data)
                del data
            history, newest, comparison = recent(core, db, root, self.baseline)
        return history, newest, comparison, sorted(files, reverse=True) if self.scan else None, capacity


def short_date(name):
    try:
        return datetime.fromisoformat(name).astimezone().strftime("%Y-%m-%d  %H:%M:%S")
    except ValueError:
        return name if name.isprintable() else ascii(name)


def folder_rows(data, root):
    sizes = data["sizes"]
    rows = [(os.path.basename(p), size, p) for p, size in sizes.items()
            if p != root and os.path.dirname(p) == root]
    own = sizes[root] - sum(size for _, size, _ in rows)
    if own:
        rows.append(("", own, root))
    return sorted(rows, key=lambda row: (-row[1], row[0]))


class Window(W.QMainWindow):
    def __init__(self, core, store, root, lang, demo=False):
        super().__init__()
        self.core, self.store, self.root = core, store, root
        self.lang = lang or ("fi" if C.QLocale.system().name().startswith("fi") else "en")
        self.branch = None
        self.job = self.group = self.files = self.comparison = self.newest = None
        self.disk = (0, 0)
        self.history = []
        self.rows = []
        self.demo = demo
        self.page = 0
        self.closing = False
        self.setWindowTitle("diskdelta")
        self.setWindowIcon(icon("logo"))
        self.setMinimumSize(920, 610)
        self.resize(1140, 750)
        self.setStyleSheet(STYLE)
        self.build()
        if demo:
            self.show_sample()
        else:
            self.load()

    def t(self, en, fi):
        return fi if self.lang == "fi" else en

    def build(self):
        t = self.t
        body = W.QWidget()
        body.setObjectName("body")
        self.setCentralWidget(body)
        layout = flow(body, spacing=0)
        side = W.QFrame()
        side.setObjectName("side")
        side.setFixedWidth(198)
        layout.addWidget(side)
        sidebar = flow(side, True, 16, 7)
        brand = flow(padding=6)
        logo = label()
        logo.setPixmap(icon("logo").pixmap(32, 32))
        brand.addWidget(logo)
        brand.addWidget(label("diskdelta", "brand"), 1)
        sidebar.addLayout(brand)
        sidebar.addSpacing(25)
        sidebar.addWidget(label(t("  WORKSPACE", "  TYÖTILA"), "eyebrow"))
        self.tabs = []
        self.titles = [t("Overview", "Yleiskuva"), t("Changes", "Muutokset"),
                       t("Largest files", "Isot tiedostot"), t("History", "Historia")]
        for i, title in enumerate(self.titles):
            tab = button("  "+title, lambda checked=False, i=i: self.navigate(i), "nav")
            tab.setCheckable(True)
            tab.setIconSize(C.QSize(19, 19))
            sidebar.addWidget(tab)
            self.tabs.append(tab)
        sidebar.addStretch()
        self.try_demo = button("", self.toggle_demo)
        self.try_demo.setIcon(icon("demo", MINT))
        sidebar.addWidget(self.try_demo)
        language = button(t("Suomeksi", "In English"), self.language, "link")
        sidebar.addWidget(language)
        foot = label("diskdelta   "+self.core.VERSION)
        foot.setAlignment(ALIGN.AlignCenter)
        sidebar.addWidget(foot)

        main = flow(vertical=True, padding=23, spacing=13)
        layout.addLayout(main, 1)
        top = flow()
        self.title = label("", "title")
        top.addWidget(self.title)
        top.addStretch()
        self.choose = button(t("Choose folder", "Valitse kansio"), self.pick)
        self.choose.setIcon(icon("folder"))
        top.addWidget(self.choose)
        self.scan = button("", self.start_scan, "scan")
        top.addWidget(self.scan)
        main.addLayout(top)
        self.location = button("", self.pick, "root")
        self.location.setIcon(icon("folder", MINT))
        self.location.setSizePolicy(W.QSizePolicy.Policy.Ignored, W.QSizePolicy.Policy.Fixed)
        main.addWidget(self.location)
        self.busy = W.QProgressBar()
        self.busy.setRange(0, 0)
        self.busy.setFixedHeight(3)
        self.busy.hide()
        main.addWidget(self.busy)
        cards = flow(spacing=15)
        self.capacity = Chart(True)
        self.trend = Chart()
        cards.addWidget(self.capacity, 1)
        cards.addWidget(self.trend, 1)
        main.addLayout(cards)
        self.notice = label("", "notice")
        self.notice.setWordWrap(True)
        main.addWidget(self.notice)
        self.notice.hide()
        tools = flow()
        self.up = button(t("‹  Up", "‹  Ylös"), self.up_folder, "link")
        tools.addWidget(self.up)
        self.heading = label("", "section")
        tools.addWidget(self.heading)
        self.back = button(t("‹  Groups", "‹  Ryhmät"), self.reset_group, "link")
        tools.addWidget(self.back)
        self.view = W.QComboBox()
        self.view.addItems([t("App groups", "Sovellukset"), t("Folders", "Kansiot")])
        self.direction = W.QComboBox()
        self.direction.addItems([t("All changes", "Kaikki"), t("Grew", "Kasvanut"), t("Shrank", "Pienentynyt")])
        tools.addWidget(self.view)
        tools.addWidget(self.direction)
        tools.addStretch()
        self.search = W.QLineEdit()
        self.search.setMinimumWidth(96)
        self.search.setMaximumWidth(250)
        self.search.setClearButtonEnabled(True)
        self.search.setPlaceholderText(t("Filter results…", "Suodata tuloksia…"))
        tools.addWidget(self.search)
        self.export = button(t("Export HTML", "Vie HTML"), self.export_report)
        tools.addWidget(self.export)
        main.addLayout(tools)
        self.stack = W.QStackedWidget()
        main.addWidget(self.stack, 1)
        self.table = W.QTreeWidget()
        self.table.setColumnCount(4)
        self.table.setRootIsDecorated(False)
        self.table.setUniformRowHeights(True)
        self.table.setTextElideMode(Qt.TextElideMode.ElideMiddle)
        self.table.setSelectionMode(W.QAbstractItemView.SelectionMode.SingleSelection)
        self.table.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.table.header().setStretchLastSection(False)
        self.table.header().setDefaultAlignment(ALIGN.AlignLeft | ALIGN.AlignVCenter)
        self.bars = Bars(self.table)
        self.table.setItemDelegateForColumn(1, self.bars)
        self.stack.addWidget(self.table)
        empty = W.QFrame()
        empty.setObjectName("card")
        blank = flow(empty, True, 16)
        blank.addStretch()
        self.empty_title = label("", "section")
        self.empty_note = label()
        self.empty_note.setWordWrap(True)
        for widget in (self.empty_title, self.empty_note):
            widget.setAlignment(ALIGN.AlignCenter)
            blank.addWidget(widget)
        blank.addStretch()
        self.stack.addWidget(empty)
        bottom = flow()
        self.status = label()
        self.status.setSizePolicy(W.QSizePolicy.Policy.Ignored, W.QSizePolicy.Policy.Preferred)
        bottom.addWidget(self.status, 1)
        self.copy = button(t("Copy path", "Kopioi polku"), self.copy_path)
        self.inspect = button(t("Explore", "Tutki"), self.inspect_folder)
        self.action = button("", self.activate)
        bottom.addWidget(self.inspect)
        bottom.addWidget(self.copy)
        bottom.addWidget(self.action)
        main.addLayout(bottom)
        self.table.itemSelectionChanged.connect(self.selection)
        self.table.itemActivated.connect(self.enter_row)
        self.search.textChanged.connect(self.populate)
        self.view.currentIndexChanged.connect(self.refresh_rows)
        self.direction.currentIndexChanged.connect(self.refresh_rows)

    def language(self):
        if self.job:
            return
        self.lang = self.t("fi", "en")
        self.group = None
        self.build()
        self.refresh()

    def pick(self):
        if self.job:
            return
        folder = W.QFileDialog.getExistingDirectory(self, self.choose.text(), str(self.root))
        if folder:
            self.root = Path(folder).resolve()
            self.demo = False
            self.page = 0
            self.load()

    def toggle_demo(self):
        if self.demo:
            self.demo = False
            self.page = 0
            self.load()
        else:
            self.show_sample()

    def show_sample(self):
        self.demo = True
        self.page = 0
        self.apply(sample(self.core))

    def start_scan(self):
        if self.job:
            self.job.requestInterruption()
            self.scan.setEnabled(False)
        elif self.demo:
            self.toggle_demo()
        else:
            self.load(scan=True)

    def load(self, scan=False, baseline=None):
        if self.job:
            return
        if not baseline and not scan:
            self.history, self.newest, self.comparison, self.files, self.disk = [], None, None, None, (0, 0)
        if baseline:
            self.page = 1
        self.branch = self.group = None
        self.refresh()
        self.job = Job(self.core, self.store, self.root, scan, baseline)
        self.job.finished.connect(self.finished)
        self.job.progress.connect(self.progress)
        self.busy.show()
        self.choose.setEnabled(False)
        self.location.setEnabled(False)
        self.try_demo.setEnabled(False)
        self.scan.setEnabled(scan)
        self.scan.setText(self.t("Cancel", "Peruuta") if scan else self.t("Loading…", "Ladataan…"))
        self.status.setText(self.t("Scanning…", "Mitataan…") if scan else self.t("Loading history…", "Luetaan historiaa…"))
        self.job.start()

    def progress(self, folders, entries):
        self.status.setText(self.t(f"Scanned {folders:,} folders and {entries:,} entries",
                                   f"Mitattu {folders:,} kansiota ja {entries:,} kohdetta"))

    def finished(self):
        job, self.job = self.job, None
        job.deleteLater()
        if self.closing:
            self.close()
            return
        self.busy.hide()
        for widget in (self.scan, self.choose, self.location, self.try_demo):
            widget.setEnabled(True)
        if job.result:
            self.apply(job.result)
        else:
            self.refresh()
            self.status.setText(self.t("Scan cancelled", "Mittaus peruttu") if not job.error else "")
            if job.error:
                self.notice.setText(self.core.display(job.error))
                self.notice.show()

    def closeEvent(self, event):
        if self.job:
            self.closing = True
            self.job.requestInterruption()
            event.ignore()
        else:
            event.accept()

    def apply(self, result):
        self.branch = None
        self.history, self.newest, self.comparison, files, self.disk = result
        if files is not None:
            self.files = files
        self.group = None
        self.refresh()

    def navigate(self, page):
        self.page = page
        self.group = None
        self.refresh()


    def refresh(self):
        t = self.t
        self.title.setText(self.titles[self.page])
        for i, tab in enumerate(self.tabs):
            tab.setChecked(i == self.page)
            tab.setIcon(icon(("home", "change", "file", "history")[i], MINT if i == self.page else DIM))
        if not self.job:
            self.scan.setText(t("Exit demo", "Poistu demosta") if self.demo else t("Scan now", "Mittaa nyt"))
            self.scan.setIcon(icon("scan", "#123a32"))
        self.try_demo.setText(t("My folders", "Omat kansiot") if self.demo else t("Try demo", "Kokeile demoa"))
        prefix = "Demo   ·   " if self.demo else ""
        folder = self.newest["root"] if self.newest else str(self.root)
        if self.page == 0 and self.branch:
            folder = self.branch
        self.location_text = prefix + self.core.display(folder)
        self.location.setToolTip(self.location_text)
        self.fit_location()
        human = self.core.human
        total, free = self.disk
        self.capacity.update_data(t("Disk space used", "Levyä käytetty"),
                                  human(total-free) if total else "—",
                                  t("Free  ", "Vapaana  ")+human(free) if total else "",
                                  [1-free/total] if total else [])
        series = [row[1] for row in reversed(self.history) if not row[3]]
        if self.newest:
            current = self.history[0][1]
            note = t(f"{len(series)} complete scans", f"{len(series)} täyttä mittausta")
            if self.comparison and not self.comparison.unknown:
                change = self.core.signed(current-self.comparison.old["sizes"][self.newest["root"]])
                note = change + t(" since baseline", " vertailutasosta")
            self.trend.update_data(t("Folder size", "Kansion koko"), human(current), note, series)
        else:
            self.trend.update_data(t("Folder size", "Kansion koko"), "—",
                                   t("Scan to measure this folder", "Mittaa kansio nähdäksesi koon"), [])
        partial = (self.newest and self.newest["gaps"]) or (self.page == 1 and self.comparison and self.comparison.unknown)
        self.notice.setVisible(bool(partial))
        self.notice.setText(t("Partial scan. Some paths were skipped. Totals may be incomplete.",
                              "Osittainen mittaus. Osa poluista ohitettiin, joten summat voivat olla vajaita."))
        self.search.blockSignals(True)
        self.search.clear()
        self.search.blockSignals(False)
        self.refresh_rows()

    def fit_location(self):
        if hasattr(self, "location_text"):
            text = self.location.fontMetrics().elidedText(self.location_text, Qt.TextElideMode.ElideMiddle,
                                                         max(100, self.location.width()-70))
            self.location.setText("  "+text)

    def resizeEvent(self, event):
        super().resizeEvent(event)
        self.fit_location()

    def enter_row(self):
        if self.inspect.isVisible():
            self.inspect_folder()
        else:
            self.activate()

    def inspect_folder(self):
        if self.page == 0 and self.newest and self.selected() and not self.job:
            self.branch = self.selected()[3]
            self.refresh()

    def up_folder(self):
        if self.branch:
            parent = os.path.dirname(self.branch)
            self.branch = None if parent == self.newest["root"] else parent
            self.refresh()

    def reset_group(self):
        self.group = None
        self.refresh()

    def refresh_rows(self):
        t, core = self.t, self.core
        compare = self.page == 1
        self.up.setVisible(self.page == 0 and self.branch is not None)
        self.back.setVisible(compare and self.group is not None)
        self.view.setVisible(compare and self.group is None)
        self.direction.setVisible(compare)
        self.export.setVisible(compare)
        self.heading.setVisible(not compare or self.group is not None)
        self.heading.setText([t("Space by folder", "Tila kansioittain"), self.group or "",
                              t("Top 500 files", "500 suurinta tiedostoa"), t("Latest scans", "Viime mittaukset")][self.page])
        self.rows = []
        self.empty = (t("Ready for your first scan?", "Valmiina ensimmäiseen mittaukseen?"),
                      t("Choose a folder, then click Scan now. Nothing in that folder is deleted.",
                        "Valitse kansio ja paina Mittaa nyt. Sovellus ei poista kansion tiedostoja."))
        self.groups = compare and self.group is None and self.view.currentIndex() == 0
        self.view_key = "apps" if self.groups else "direct"
        self.sign = ("both", "growth", "shrink")[self.direction.currentIndex()]
        if self.page == 0 and self.newest:
            for title, size, path in folder_rows(self.newest, self.branch or self.newest["root"]):
                self.rows.append((title or t("Files in this folder", "Kansion omat tiedostot"), size, None, path))
            self.empty = (t("Empty folder", "Tyhjä kansio"), t("No allocated files found.", "Tiedostoja ei löytynyt."))
        elif compare:
            if self.comparison:
                for name, delta, size in self.comparison.rows(self.view_key, self.sign, group=self.group):
                    title = name if self.groups else os.path.relpath(name, self.comparison.root)
                    self.rows.append((title, delta, size, name))
                self.rows.sort(key=lambda r: (-abs(r[1]), r[0]))
                self.empty = (t("No matching changes", "Ei vastaavia muutoksia"),
                              t("Check another filter or run a scan later.", "Vaihda suodatinta tai mittaa myöhemmin uudestaan."))
            elif self.newest:
                self.empty = (t("Baseline saved", "Vertailutaso tallennettu"),
                              t("Run a second scan after files change to see the difference.",
                                "Mittaa uudelleen tiedostojen muututtua, niin näet erot."))
        elif self.page == 2:
            if self.files is not None:
                self.rows = [(os.path.basename(path), size, None, path) for size, path in self.files]
                self.empty = (t("No regular files", "Ei tavallisia tiedostoja"), "")
            else:
                self.empty = (t("Scan to find large files", "Etsi isoja tiedostoja"),
                              t("File names stay in memory only. Scan now to refresh the list.",
                                "Tiedostojen nimet säilyvät vain muistissa. Päivitä lista mittaamalla."))
        elif self.page == 3:
            self.rows = [(short_date(name)+("  *" if gaps else ""), size, free, name)
                         for name, size, free, gaps in self.history]
        self.populate()

    def populate(self):
        t = self.t
        term = self.search.text().casefold().strip()
        self.filtered = [row for row in self.rows if term in row[0].casefold() or term in row[3].casefold()]
        self.export.setEnabled(bool(self.filtered))
        self.search.setEnabled(bool(self.rows))
        self.stack.setCurrentIndex(0 if self.filtered else 1)
        if not self.filtered:
            if term:
                self.empty_title.setText(t("No matches", "Ei osumia"))
                self.empty_note.setText(t("Try a shorter search.", "Kokeile lyhyempää hakua."))
            else:
                self.empty_title.setText(self.empty[0])
                self.empty_note.setText(self.empty[1])
        table = self.table
        table.setUpdatesEnabled(False)
        table.blockSignals(True)
        table.clear()
        table.setHeaderLabels([
            [t("Folder", "Kansio"), t("Relative size", "Suhteellinen koko"), t("Size", "Koko"), t("Share", "Osuus")],
            [t("App estimate", "Sovellusarvio") if self.groups else t("Folder", "Kansio"),
             t("Magnitude", "Muutoksen koko"), t("Change", "Muutos"), t("Now", "Nyt")],
            [t("File", "Tiedosto"), t("Relative size", "Suhteellinen koko"), t("Size", "Koko"), ""],
            [t("Scan", "Mittaus"), t("Relative size", "Suhteellinen koko"), t("Folder", "Kansio"), t("Disk free", "Vapaana")],
        ][self.page])
        table.setColumnHidden(3, self.page == 2)
        for col in (0, 1):
            table.header().setSectionResizeMode(col, W.QHeaderView.ResizeMode.Stretch)
        for col in (2, 3):
            table.setColumnWidth(col, 123)
            table.headerItem().setTextAlignment(col, ALIGN.AlignRight | ALIGN.AlignVCenter)
        maximum = max([abs(r[1]) for r in self.filtered] + [1])
        for i, (title, value, after, key) in enumerate(self.filtered[:500]):
            tone = PALETTE[i % len(PALETTE)]
            if self.page == 1:
                tone = GROW if value > 0 else MINT
            last = self.core.human(after) if after is not None else "—"
            if self.page == 0:
                parent_size = self.newest["sizes"][self.branch or self.newest["root"]]
                last = f"{value / max(1, parent_size):.1%}"
            amount = self.core.signed(value) if self.page == 1 else self.core.human(value)
            item = W.QTreeWidgetItem([self.core.display(title), "", amount, last])
            item.setData(1, Qt.ItemDataRole.UserRole, (tone, abs(value)/maximum))
            item.setIcon(0, icon(("folder", "app" if self.groups else "folder", "file", "history")[self.page], tone))
            item.setToolTip(0, self.core.display(key).replace("<", "‹"))
            for col in (2, 3):
                item.setTextAlignment(col, ALIGN.AlignRight | ALIGN.AlignVCenter)
            item.setForeground(2, G.QBrush(G.QColor(tone if self.page == 1 else INK)))
            item.setForeground(3, G.QBrush(G.QColor(DIM)))
            table.addTopLevelItem(item)
        if self.filtered:
            table.setCurrentItem(table.topLevelItem(0))
        table.blockSignals(False)
        table.setUpdatesEnabled(True)
        self.selection()

    def selected(self):
        index = self.table.indexOfTopLevelItem(self.table.currentItem())
        return self.filtered[index] if 0 <= index < len(self.filtered) else None

    def selection(self):
        t = self.t
        selected = self.selected()
        self.inspect.setVisible(bool(selected and self.newest and self.page == 0
                                     and selected[3] != (self.branch or self.newest["root"])))
        self.copy.setVisible(bool(selected) and not self.groups and self.page != 3)
        self.action.setVisible(bool(selected))
        self.action.setText(t("Inspect", "Tutki") if self.groups else
                            t("Compare to latest", "Vertaa uusimpaan") if self.page == 3 else
                            t("Open folder", "Avaa kansio"))
        usable = self.groups or (not self.demo and (self.page != 3 or
                  (selected and selected[3] != self.history[0][0])))
        self.action.setEnabled(bool(selected and usable and not self.job))
        if self.job:
            return
        text = t("Measurements stay on this computer", "Mittaukset säilyvät tällä koneella")
        if self.page == 3:
            text = t("Last 30 scans  ·  * partial scan", "30 viimeistä mittausta  ·  * osittainen")
        elif self.page == 1 and self.comparison:
            text = "  →  ".join(short_date(s) for s in self.comparison.names)
        elif selected:
            text = self.core.display(selected[3])
        if len(self.filtered) > 500:
            text = f"500 / {len(self.filtered)}   ·   "+text
        self.status.setToolTip(text.replace("<", "‹"))
        self.status.setText(self.status.fontMetrics().elidedText(text, Qt.TextElideMode.ElideMiddle,
                                                                 max(240, self.status.width()-4)))

    def copy_path(self):
        if self.selected():
            W.QApplication.clipboard().setText(self.core.display(self.selected()[3]))

    def activate(self):
        selected = self.selected()
        if not selected or self.job or not self.action.isEnabled():
            return
        key = selected[3]
        if self.groups:
            self.group = key
            self.refresh()
        elif self.page == 3:
            self.load(baseline=key)
        elif not self.demo:
            path = Path(key)
            if self.page == 2:
                path = path.parent
            if not path.is_dir() or not G.QDesktopServices.openUrl(C.QUrl.fromLocalFile(str(path))):
                self.notice.setText(self.t("Folder unavailable.", "Kansiota ei voi avata."))
                self.notice.show()

    def export_report(self):
        path, _ = W.QFileDialog.getSaveFileName(self, self.export.text(), "diskdelta.html", "HTML (*.html)")
        if not path:
            return
        target = C.QSaveFile(path)
        rows = [(key, value, size) for _, value, size, key in self.filtered]
        options = SimpleNamespace(view=self.view_key, direction=self.sign)
        out = io.StringIO()
        with redirect_stdout(out):
            self.core.html_report(self.comparison, options, rows)
        payload = out.getvalue().encode("utf-8")
        if (not target.open(C.QIODevice.OpenModeFlag.WriteOnly) or target.write(payload) != len(payload)
                or not target.commit()):
            self.notice.setText(target.errorString())
            self.notice.show()
        else:
            self.status.setText(self.t("Report saved", "Raportti tallennettu"))


def launch(core, store, args):
    app = W.QApplication(["diskdelta"])
    app.setApplicationName("diskdelta")
    app.setDesktopFileName("diskdelta")
    app.setStyle("Fusion")
    palette = app.palette()
    roles = G.QPalette.ColorRole
    for role, color in [(roles.Window, "#141c29"), (roles.WindowText, INK), (roles.Base, "#161f2e"),
                        (roles.AlternateBase, "#192434"), (roles.Button, "#202e42"), (roles.ButtonText, INK),
                        (roles.Text, INK), (roles.Highlight, "#245551"), (roles.HighlightedText, INK)]:
        palette.setColor(role, G.QColor(color))
    app.setPalette(palette)
    window = Window(core, store, args.root.expanduser().resolve(), args.lang, args.demo)
    window.show()
    if hasattr(app, "exec"):
        return app.exec()
    return app.exec_()
