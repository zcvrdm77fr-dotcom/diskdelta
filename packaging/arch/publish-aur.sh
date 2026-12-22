#!/usr/bin/env bash
# First-time AUR submission from the maintainer's own Arch workstation.
set -euo pipefail
case "${1:---build}" in
    --build|--publish) ;;
    *) echo "usage: $0 [--build|--publish]" >&2; exit 2 ;;
esac
if (( EUID == 0 )); then echo 'Run as your regular user.' >&2; exit 1; fi
for tool in git makepkg; do
    command -v "$tool" >/dev/null || { echo "Install $tool first." >&2; exit 1; }
done
here=$(cd -- "$(dirname -- "$0")" && pwd)
build=$(mktemp -d)
echo "Working directory: $build"
cd "$build"
if [[ ${1:-} == --publish ]]; then
    git -c init.defaultBranch=master clone ssh://aur@aur.archlinux.org/diskdelta-git.git aur
    cd aur
    if [[ -n $(git ls-remote --heads origin) ]]; then
        echo 'AUR repository already has commits. Stopping without changing it.' >&2
        exit 1
    fi
    git var GIT_AUTHOR_IDENT
    git var GIT_COMMITTER_IDENT
fi
cp "$here/PKGBUILD" .
cp "$here/../../LICENSE" .
makepkg --syncdeps --cleanbuild --clean
makepkg --printsrcinfo > .SRCINFO
echo "Built in $PWD"
if [[ ${1:-} == --publish ]]; then
    git add -- PKGBUILD .SRCINFO LICENSE
    git commit -m 'Package diskdelta-git with the Qt desktop app and CLI'
    git push -u origin HEAD:master
fi
