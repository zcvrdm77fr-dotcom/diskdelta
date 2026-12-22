# diskdelta

**Which folders grew since yesterday?** Explore disk usage on Linux and
compare scans before and after a game update, build or cleanup. See the biggest
files on the first scan. Track what changed on the second.

[Desktop app](#desktop-app) · [Arch Linux & CachyOS](#arch-linux-and-cachyos) · [Terminal](#terminal) · [Daily snapshots](#optional-daily-scans-with-systemd)

![The diskdelta desktop showing changes in Steam games, Downloads and caches. Orange bars mark growth and green bars mark freed space. Built-in demo data.](docs/desktop.png)

## Desktop app

Open **Diskdelta** in your application menu after installing the Arch package,
or run `diskdelta ui`. The app uses your system language where available
and has a Finnish / English switch. Try `diskdelta ui --demo` for sample data.

1. Click **Choose folder**, then **Scan now**. A scan runs in the background
   and can be cancelled. Diskdelta never removes your scanned files.
2. In **Overview**, select a folder and click **Explore** to drill down without
   rescanning. **Open folder** opens it in your file manager. **Largest files**
   lists up to 500 regular files from this scan. File names stay in memory.
3. Scan the same folder again. In **Changes**, inspect an app group or switch
   to individual folders. Filter by text, growth or shrinkage and export an
   offline HTML report. Reports can include private paths.
4. **History** lets you compare an earlier scan with the latest one. The chart
   shows up to 30 recent scans, skips incomplete measurements and spaces points
   by scan order. Folder sizes and app changes are from saved measurements.

Desktop and command-line scans use the same local catalog. No account, upload
or always-on service is required. The demo uses fictional data.

### Arch Linux and CachyOS

Install Git and base-devel, then review the [package recipe](packaging/arch/PKGBUILD).
Build it from a normal user account. This installs the command, desktop entry,
icon and Qt dependencies. The build downloads the latest default branch.

```sh
sudo pacman -S --needed git base-devel
git clone https://github.com/zcvrdm77fr-dotcom/diskdelta.git
cd diskdelta/packaging/arch
makepkg -si
```

Search for **Diskdelta** in your launcher. The package is named
`diskdelta-git`. [Packaging and AUR instructions](packaging/arch/README.md).

### Other Linux desktops

With a recent Python and pipx, install the desktop extra directly from Git.

```sh
pipx install 'diskdelta[ui] @ git+https://github.com/zcvrdm77fr-dotcom/diskdelta.git'
diskdelta ui
```

From a local checkout, use `pipx install '.[ui]'` or run `./diskdelta ui` with
PySide6 installed. For a particular directory use `diskdelta ui ~/Downloads`.
Pass `--lang fi` or `--lang en` to override the initial language.

## Terminal

Use Git and Python 3.8+ with SQLite. The demo uses built-in sample data.
It never scans your files or opens your history.

```sh
git clone https://github.com/zcvrdm77fr-dotcom/diskdelta.git
cd diskdelta
./diskdelta demo
./diskdelta demo --tui
```

In the terminal browser, press **Enter** on Steam games to see its folders.
Press **Esc** to go back and **q** to quit. Plain text works without curses.

## Where did my disk space go?

**Already low on space?** See the biggest regular files now. This command
doesn't save filenames or create a snapshot.

```sh
./diskdelta largest "$HOME" --top 10
```

**Track the next change.** Run this now and again after a game update,
a build or a few days of use. The first run saves a baseline. Each later
run saves a new scan and compares it with the previous one for this root.

```sh
./diskdelta check "$HOME" --by-app
```

**Dig deeper.** Revisit any saved comparison without walking the disk again.

```sh
./diskdelta compare --root "$HOME" --all --direct --min-change 100MiB
./diskdelta compare --root "$HOME" --all --by-app --tui
./diskdelta history "$HOME"
```

A snapshot records directory sizes. It can't tell you what happened before
the first scan, restore files or identify the exact process that wrote a file.

## Three ways to read a change

| View | What it counts | Useful for |
| --- | --- | --- |
| `--direct` | Each folder's own allocation and files | Finding the folder that holds the extra data |
| `--tree` | Each folder and all its descendants | Seeing how a whole project changed. Parent and child rows overlap. |
| `--by-app` | Direct sizes grouped by common directory paths | Spotting Steam games, shader caches, Proton prefixes, Docker, Flatpak, Node modules and package caches |

App groups are estimates. A folder called `node_modules` inside Downloads can
match the Node rule. The first matching rule wins and each directory counts
once. Gains and losses inside the same group cancel out. Use `--direct --all`
to see individual changes, including moves that net to zero.

| Terminal key | Action |
| --- | --- |
| ↑ ↓ or j k | Select a change. Page Up, Page Down, Home and End also work. |
| a / d / t | Switch between app groups, direct sizes and tree totals |
| Enter / Esc | Inspect the selected group / return to groups |
| g | Cycle between both directions, growth and shrinkage |
| ← → or h l | Pan long paths |
| q | Exit |

## Choose a baseline

```sh
./diskdelta snapshot "$HOME" --name before-update
# Run your update here.
./diskdelta snapshot "$HOME" --name after-update
./diskdelta compare before-update after-update --direct --all
./diskdelta compare --list
```

- `check` defaults to direct sizes in both directions. `compare` keeps the
  original default of tree totals and growth only. Use `--growth`, `--shrunk`
  or `--all` to choose. A removed folder has a current size of zero.
- Without names, `compare` selects the two newest scans of the latest root.
  With one name it compares that scan to the newest later scan of the same
  root. Use `--root PATH` to select a different root. Names are unique.
- The largest 20 absolute changes are printed first. Set `--top 5` to limit
  output. The full-screen browser shows all matching rows.
- `--min-change 50MB` means 50,000,000 bytes. `50MiB` means 52,428,800.
  Use `--min-size` with `largest`. Display units are decimal.
- Skip literal files or folders with repeated `--exclude` flags, for example
  `./diskdelta check "$HOME" --exclude Downloads --exclude .cache`.
  Relative exclusions start at the scan root. Keep them consistent between
  scans. No glob expansion is performed by diskdelta.
- Set `NO_COLOR=1` for uncolored output. Run `./diskdelta COMMAND --help` for
  all options.

## Save a report

```sh
./diskdelta demo --html > sample.html
./diskdelta compare --root "$HOME" --by-app --all --html > changes.html
./diskdelta compare --root "$HOME" --all --direct --json > changes.json
```

Open the HTML file locally. It uses no scripts or external resources.
Review a report before sharing. Names, file paths and free space can be private.
The app view hides individual folders in HTML. JSON includes the scan root
and any paths that couldn't be compared.

JSON rows contain signed `delta`, `previous` and `current` byte counts and
either `path` or `group`. Check `partial` before using totals. The first
`check --json` has `"before": null` and no rows. Warnings go to stderr.

## Install the CLI alone

To use the standalone command without desktop support, put the script on your PATH.

```sh
install -Dm755 diskdelta "$HOME/.local/bin/diskdelta"
```

Alternatively, use `pipx install .` from the checkout with a current Python
and pipx, or install with `python3 -m pip install .` inside a virtual environment.
There are no third-party runtime dependencies. The optional TUI needs Python's
`curses` module.

## Optional daily scans with systemd

The [user timer](packaging/systemd/diskdelta.timer) takes one home directory
snapshot per day while the user manager runs. A missed scan can run on the next
login. Nothing is scheduled by default. After installing the standalone script
in `~/.local/bin`, run these commands from the checkout to opt in.

```sh
mkdir -p "$HOME/.config/systemd/user"
install -m644 packaging/systemd/diskdelta.{service,timer} "$HOME/.config/systemd/user/"
systemctl --user daemon-reload
systemctl --user enable --now diskdelta.timer
systemctl --user list-timers diskdelta.timer
```

Stop future scans with `systemctl --user disable --now diskdelta.timer`.
Run `diskdelta check "$HOME"` for an immediate baseline. The timer keeps
history until you choose to prune it. To change the root or exclusions, edit
the copied service and reload the user manager.

## Storage and privacy

Snapshots are local SQLite records in `$XDG_STATE_HOME/diskdelta/snapshots.db`
(default `~/.local/state/diskdelta/snapshots.db`). Set `DISKDELTA_DIR` to use
another directory. The store includes directory paths, sizes and scan gaps.
Keep it private. Old catalogs are upgraded on first open. Legacy JSON works
with a path such as `./diskdelta compare ./old.json after-update`.

Preview which saved records would be removed with
`./diskdelta prune "$HOME" --keep 30`. Add `--apply` to delete those older
measurements for this root. This leaves scanned files alone. SQLite may reuse
freed pages without immediately reducing the database file size.

## Why totals can differ from df

- `Free on filesystem` covers the whole filesystem. A scan only covers its root.
  It stays on one device, skips symlink targets, its state directory and
  `/proc`, `/sys`, `/dev`, `/run`. Scan separate mounts individually.
- Sizes come from allocated blocks. Sparse files can occupy less than their
  apparent size. A hard-linked inode counts once. Moving files, changing links
  or rearranging bind mounts can shift usage between paths.
- A scan is a walk through a live directory tree. Unreadable or vanished
  paths, changed exclusions and detected mount changes can make totals
  unreliable. The comparison omits affected paths and their parents while
  keeping readable siblings.
- Files held open after deletion, filesystem metadata, compression and shared
  copy-on-write blocks can explain other differences. Scan time depends on
  entry count and storage speed. Memory use grows with directory count and
  hard links.

## Contribute

Run `python3 -m unittest -v` from the checkout. Install PySide6 to include desktop tests. Found a missed application
path? [Open an issue](https://github.com/zcvrdm77fr-dotcom/diskdelta/issues)
with an anonymized path, the expected group, your filesystem and the output
of `./diskdelta --version`. A tiny example that reproduces the problem helps.
Please keep real home directory listings and snapshot databases private.

[Zero-Clause BSD license](LICENSE)
