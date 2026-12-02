# dotfiles

My setup for a MacBook and two Ubuntu machines: shell, editors, terminals, AI coding agents, keyboard, and the
scripts that tie them together. [mise](https://mise.jdx.dev) installs and links everything.

This is a public copy of my private dotfiles, rebuilt from them by [`bin/dotfiles-public`](bin/dotfiles-public).
Work-related files, machine and network details, and personal data are left out, so a few things the files
mention (`ck`, `cockpit/`, some `bin/` scripts) aren't here. History starts fresh. No secrets live in either
copy: keys come from 1Password at run time.

## What's here

| Path | What it is |
| --- | --- |
| [`mise.toml`](mise.toml) | Dotfile links, Homebrew and apt packages, macOS settings, login items, scheduled jobs, the `bootstrap` task |
| [`mise/config.toml`](mise/config.toml) | Runtimes (Node, Python, Go, Bun, Deno, pnpm) and global CLIs |
| `.zshrc`, `.zshenv`, `.config/fish` | Shell. Agent shells (Claude Code, Codex, Cursor) get the same PATH and tools without the prompt and aliases |
| [`.agents`](.agents) | My global [`AGENTS.md`](.agents/AGENTS.md) for coding agents, and the skills I wrote |
| `.claude`, `.codex`, `.gemini`, `.pi`, `.config/opencode` | Agent settings, hooks, themes, status line |
| `.config/nvim`, `.config/zed` | Editors |
| `.config/ghostty`, `.config/cmux`, `.config/herdr`, `.tmux.conf` | Terminals and multiplexers |
| `.config/karabiner`, [`tools/zmk`](tools/zmk) | Keyboard: Karabiner remaps, and a CLI that edits my Corne's ZMK keymap over Bluetooth |
| [`bin`](bin) | Scripts: syncing machines, `.env` files backed by 1Password, app preferences, uploads |
| [`tools/hosts`](tools/hosts) | A hosts-file blocklist with a root daemon that keeps it in place |

Repo paths mirror their place in `~` (`.config/ghostty` is linked to `~/.config/ghostty`).

## Borrowing from it

Copy what you like; most files stand alone. I wouldn't run `mise bootstrap` from this repo as is: it installs my
apps, rewrites macOS settings and links over your configs. To try the whole thing, fork it, read `mise.toml`,
and preview first:

```sh
mise bootstrap --dry-run
```

Some pieces that might be useful on their own:

- [`bin/env-sync`](bin/env-sync) and [`bin/opr`](bin/opr): `.env` files hold `op://` references, values stay in
  1Password, and `opr <command>` runs a command with them filled in.
- [`bin/dotfiles-sync`](bin/dotfiles-sync): keeps two machines' dotfiles in step through a git remote, merging
  uncommitted edits instead of refusing to pull.
- [`bin/dotfiles-public`](bin/dotfiles-public): how this copy is made. It exports the private repo minus a list
  of paths and marked blocks, then refuses to commit if gitleaks or a list of private patterns finds anything.
- [`.agents/AGENTS.md`](.agents/AGENTS.md): how I like coding agents to work and report.

## Third-party skills

Agent skills by other people aren't copied here. Install them from their sources with `npx skills add <source>`:
vercel-labs/agent-skills, vercel-labs/skills, mattpocock/skills, openai/codex (babysit-pr), JuliusBrussee/caveman,
usenotra/skills, herdrdev/herdr, infisical/ai-skills, kepano/obsidian-skills, coreyhaines31/marketingskills,
mekedron/wolt-cli.
