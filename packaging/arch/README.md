# Arch and CachyOS

Install from the GitHub checkout as a normal user with Git and base-devel.

```sh
cd packaging/arch
less PKGBUILD
makepkg -si
```

Open **Diskdelta** in your application launcher or run `diskdelta ui`.
The VCS package follows the upstream default branch. Rebuild it to update.
The separate CLI remains available as `diskdelta`.

## First AUR submission for the maintainer

The package name is `diskdelta-git`. Before running the upload, check the
[AUR guidelines](https://wiki.archlinux.org/title/AUR_submission_guidelines)
and make sure no equivalent package already exists. Configure your own Git author
identity and register a public SSH key with your AUR account. Keep the private key
on your own machine. Your Git commit name and email will be public.

From the checkout root, run `./packaging/arch/publish-aur.sh` to build and
generate fresh metadata in a temporary directory. This does not publish.
Run the following only for the first public submission.

```sh
./packaging/arch/publish-aur.sh --publish
```

This clones the AUR repository over SSH, stops if it has branches, builds and
tests the default branch, regenerates .SRCINFO with makepkg, and pushes
PKGBUILD, .SRCINFO and the packaging license to master. It never force-pushes.
For later recipe changes, update the existing AUR checkout and regenerate
.SRCINFO. Ordinary commits to the upstream VCS project don’t need an AUR push.
