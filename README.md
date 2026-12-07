# diskdelta

Take a snapshot while the disk looks normal. When free space drops, take
another and run `diskdelta compare` to see which directories grew.

## Setup

Linux and Python 3.8 or later with the standard library. Run `./diskdelta`
from this directory, or install it somewhere on your PATH.

```sh
install -Dm755 diskdelta "$HOME/.local/bin/diskdelta"
```

## Monday to Friday

```sh
diskdelta snapshot /home/sam --name monday
# On Friday, scan the same directory.
diskdelta snapshot /home/sam --name friday
diskdelta compare
```

Sizes use decimal units.

```text
'monday' -> 'friday'
      DELTA      CURRENT  PATH
   +28.0 GB      94.0 GB  '/home/sam'
   +21.6 GB      53.0 GB  '/home/sam/VMs'
    +6.4 GB       9.1 GB  '/home/sam/Downloads'
```

The default is the 20 largest positive changes in the two most recently
saved snapshots. To select a pair and show five rows, run
`diskdelta compare monday friday --top 5`. Omit `--name` to use a UTC
timestamp. Existing names cannot be overwritten. If the latest two scans
have different roots, select a matching pair by name.

Snapshots live in `$XDG_STATE_HOME/diskdelta/snapshots.db`, defaulting to
`~/.local/state/diskdelta/snapshots.db`. Set `DISKDELTA_DIR` to use a
different directory. To compare an older levytila JSON measurement with a
named snapshot, use its path, e.g. `diskdelta compare ./monday.json friday`.
Use the same scan root and exclusions for a meaningful comparison.

## Reading the numbers

- Each row includes its descendants. Adding the rows would count some data
  twice. A newly created directory starts at zero.
- The scan counts allocated 512-byte blocks, stays on the starting device,
  and skips symlink targets, the snapshot directory, /proc, /sys, /dev and
  /run. If /home is a separate filesystem, scan /home directly.
- A hard-linked inode is counted once. Removing one of its links can shift
  its usage between directories. Same-device bind mounts can also alias a
  directory. Keep the mount layout stable between scans.
- Use the same account for both measurements. An unreadable or vanished
  path makes that branch and its parent totals unsuitable for comparison.
  Other branches still appear. The warning shows up to three skipped paths.
- Each scan visits every reachable entry. A tree with millions of small
  files can take a while, and files may change during the walk. Deleted
  files held open by a process, filesystem metadata and shared copy-on-write
  blocks can account for a difference from `df`.
