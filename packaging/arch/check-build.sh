#!/usr/bin/env bash
# Run in a disposable Arch container with the checkout mounted read-only at /source.
set -euo pipefail
pacman -Syu --noconfirm --needed base-devel git python pyside6 desktop-file-utils
useradd -m builder
cp -a /source/. /home/builder/upstream
chown -R builder:builder /home/builder/upstream
cd /home/builder
runuser -u builder -- bash -e <<'BUILD'
git init -q --bare -b main local.git
git -C upstream push /home/builder/local.git HEAD:refs/heads/main
mkdir package
cd package
cp ../upstream/packaging/arch/PKGBUILD .
makepkg --printsrcinfo > .SRCINFO
diff -u ../upstream/packaging/arch/.SRCINFO .SRCINFO
# Point the test build at the exact PR merge candidate instead of released main.
sed -i 's|^source=.*|source=("diskdelta::git+file:///home/builder/local.git")|' PKGBUILD
makepkg --cleanbuild --clean --noconfirm
grep -q "g$(git -C ../upstream rev-parse --short HEAD)" PKGBUILD
sed -i "s|^source=.*|$(grep '^source=' ../upstream/packaging/arch/PKGBUILD)|" PKGBUILD
makepkg --printsrcinfo > .SRCINFO
BUILD
pacman -U --noconfirm package/*.pkg.tar.zst
cd /tmp
diskdelta --version
desktop-file-validate /usr/share/applications/diskdelta.desktop
test "$(grep '^Exec=' /usr/share/applications/diskdelta.desktop)" = 'Exec=diskdelta ui'
test -f /usr/share/icons/hicolor/scalable/apps/diskdelta.svg
# Check the installed command outside the source tree. It should stay in the Qt event loop.
runuser -u builder -- env QT_QPA_PLATFORM=offscreen python - <<'PY'
import subprocess
proc = subprocess.Popen(["diskdelta", "ui", "--demo"])
try:
    raise SystemExit(f"Desktop exited early (status {proc.wait(timeout=4)})")
except subprocess.TimeoutExpired:
    proc.terminate()
    proc.wait(timeout=5)
PY
cp /home/builder/package/{PKGBUILD,.SRCINFO,*.pkg.tar.zst} /out/
cp /source/LICENSE /out/
