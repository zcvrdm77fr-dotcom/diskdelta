# diskdelta

When free space drops, compare two scans to see which directories grew. Take
the first snapshot while the disk looks normal. diskdelta can only report
changes since a saved snapshot.

## Run it from a checkout

Use a Linux terminal with Git and Python 3.8 or newer. On Windows, open a
WSL Linux shell to run these commands.

```sh
git clone https://github.com/zcvrdm77fr-dotcom/diskdelta.git
cd diskdelta
./diskdelta --help
```

Already cloned it? Run `git pull --ff-only` inside your existing checkout.
All examples below use `./diskdelta` from the checkout. For a command you can
run from anywhere, use `install -Dm755 diskdelta "$HOME/.local/bin/diskdelta"` and make sure
`$HOME/.local/bin` is on your `PATH`.

## Try it in a minute

This runs in a temporary directory, keeps the two demo snapshots separate from
your real ones, and writes 4 MiB of data.

```sh
(
  set -e
  demo=$(mktemp -d)
  trap 'rm -rf -- "$demo"' EXIT
  export DISKDELTA_DIR="$demo/state"
  mkdir -p "$demo/data/downloads"
  ./diskdelta snapshot "$demo/data" --name before
  dd if=/dev/urandom of="$demo/data/downloads/example.bin" bs=1M count=4 status=none
  ./diskdelta snapshot "$demo/data" --name after
  ./diskdelta compare --direct
)
```

Look for a row like this. The path and allocation depend on your filesystem.

```text
      DELTA      CURRENT  PATH
    +4.2 MB       4.2 MB  /tmp/tmp.abcd/data/downloads
```

## Monday to Friday

On Monday, save a baseline of your home directory:

```sh
./diskdelta snapshot "$HOME" --name monday
```

On Friday, run these as the same user:

```sh
./diskdelta snapshot "$HOME" --name friday
./diskdelta compare
```

```text
'monday' -> 'friday'
Free on filesystem: 40.0 GB -> 12.0 GB (-28.0 GB)
      DELTA      CURRENT  PATH
   +28.0 GB      94.0 GB  /home/sam
   +21.6 GB      53.0 GB  /home/sam/VMs
    +6.4 GB       9.1 GB  /home/sam/Downloads
```

By default, each directory includes everything underneath it. To see which
directories *directly* hold the extra data, run `./diskdelta compare --direct`.
In this view a file contributes to one row. Both views show the 20 largest
positive changes in decimal units. Free space is measured on the entire
filesystem, even when you scan just one directory.

| Command | What it does |
| --- | --- |
| `./diskdelta snapshot` | Scan the current directory and name the snapshot with a UTC timestamp. |
| `./diskdelta compare --list` | Show saved names and scan roots, newest first. |
| `./diskdelta compare` | Compare the newest snapshot with the previous one of the same root. |
| `./diskdelta compare --root "$HOME"` | Compare the latest two scans of your home directory. |
| `./diskdelta compare monday` | Compare Monday with the latest later scan of the same root. |
| `./diskdelta compare monday friday --top 5` | Compare two specific snapshots and print up to five rows. |

Snapshot names are unique. To keep scanning without picking new names, omit
`--name`. If a comparison needs another scan, `compare --list` shows which
roots already have baselines.

## Storage and scan limits

- Snapshots live in `$XDG_STATE_HOME/diskdelta/snapshots.db`, or
  `~/.local/state/diskdelta/snapshots.db` by default. Set `DISKDELTA_DIR`
  to choose a different directory. Older diskdelta snapshots remain usable.
  For legacy levytila JSON, pass a path such as `./diskdelta compare ./old.json friday`.
- One scan stays on one filesystem. Scan `/home` separately if it has its
  own mount. The scanner skips symlink targets, its snapshot directory,
  `/proc`, `/sys`, `/dev`, and `/run`.
- A warning identifies unreadable or vanished paths. Affected subtrees and
  parent totals are omitted from comparisons. Readable siblings still appear.
- Sizes come from allocated blocks. Sparse files can occupy less than their
  apparent size. A hard-linked inode is counted once. Moving a tree or
  changing its links can shift usage between paths. Keep bind mounts stable.
- Large trees take time. Files can change during the walk. Deleted files
  still held open by a process, filesystem metadata and shared copy-on-write
  blocks can also account for differences from `df`.
