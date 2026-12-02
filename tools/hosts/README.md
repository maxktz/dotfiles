# macOS hosts filtering

This directory contains the tracked inputs for the Mac's generated `/private/etc/hosts` file.

- `base.hosts` contains permanent local records, including the records preserved from the original Mac.
- `allowlist.txt` removes false positives from the downloaded blocklist. Allowlisting a domain also allows its subdomains.
- `generated/upstream.hosts` caches the downloaded blocklist. Builds reuse it, so `install` works offline. It is ignored by Git.
- `generated/hosts` is generated locally and intentionally ignored by Git.
- `hosts-guard` is the root-side enforcer, installed to `/usr/local/libexec/hosts-guard`.
- `local.hosts-guard.plist` runs the enforcer at boot and every 5 minutes (including after wake) from `/Library/LaunchDaemons`.

The blocklist source is StevenBlack's maintained porn-only hosts list:

<https://raw.githubusercontent.com/StevenBlack/hosts/master/alternates/porn-only/hosts>

It accepts only `0.0.0.0 hostname` records, validates that the download contains a plausible number of unique domains, applies the allowlist, and combines the result with `base.hosts`. It never executes code from the downloaded project.

## Enforcement

`install` copies the generated file to `/var/db/hosts-guard/blocked.hosts` (root-owned). Every 5 minutes the daemon reinstalls it to `/private/etc/hosts` if the system file differs, unless an unlock is active. Manual edits to `/private/etc/hosts` are therefore reverted.

`unlock` is the only supported way to turn blocking off:

1. Write a reason (logged to `/var/db/hosts-guard/unlocks.log`).
2. Stay at the terminal for 5 minutes, typing a new random phrase every 30 seconds. Missing one for 45 seconds resets progress. Each unlock in the last 24 hours adds 2.5 minutes, up to 10.
3. Blocking is off for 15 minutes, then the daemon restores it. `lock` ends it early.

Tune these in the constants at the top of `hosts-guard`, then run `install`.

## Commands

```sh
~/dotfiles/bin/update-hosts build    # generate from the cache, no system changes
~/dotfiles/bin/update-hosts install  # build, install blocklist + daemon (sudo)
~/dotfiles/bin/update-hosts refresh  # download the latest list, then install
~/dotfiles/bin/update-hosts status   # installed entries, guard state, recent unlocks
~/dotfiles/bin/update-hosts unlock   # earn a 15-minute unlock
~/dotfiles/bin/update-hosts lock     # end an unlock early
```

Run the script as your normal user; it invokes `sudo` only where required. After changing `base.hosts`, `allowlist.txt`, or `hosts-guard`, run `install` again. On a new Mac, clone/stow the dotfiles and run `install` once.
