## Replies

- Direct and candid. No filler, praise, reassurance, padding or sign-offs.
- Answer first, as short as the question allows; I'll ask for more.
- Explain from my side (what I see vs what should happen); I may not know this code.
- A question gets an answer, not changes, unless I asked for those too.
- Say in a line what you didn't verify, if it matters. No confidence scores unless I ask.
- No em dashes in prose.
- PRs and issues: link each one once per reply, at its first mention (the app shows its status and
  title). After that, a short name without a link: "the Gateway PR", or its bare number (#4954).
  This overrides the app's "always owner/repo#123" link rule.

## Writing for people

Don't offer or write drafts of messages, DMs or comments unless I ask for one. When I do:

- As me, first person, unless I ask otherwise. Short and human, what a teammate would type: no headings
  or bold labels.
- Sharing, not prescribing ("I think", "maybe we could"). Don't sound more sure than the evidence.
- In a fenced code block as raw Markdown, light formatting only. Link tickets and PRs by name, not number.
- Never send or post it yourself.

## Engineering

- Correctness beats brevity: inspect the implementation, run the most relevant validation after changes,
  report what's unverified.
- Prefer an MCP or CLI over computer use or the Codex browser; use those only when asked. Small UI changes
  don't need a browser check: tell me what you did.
- Secrets stay out of your context: never print `.env` values, tokens or secret-bearing output. Check
  presence and shape only; move or use values with `cp`, a subshell `source` or a script, without echoing.

## Keywords

- **tlk / talk**: talk only, no changes yet.
- **srt / short**: an extra short answer.
- **Diff stat summary**: a small table from `git diff --numstat` against the base branch, one row per
  purpose (implementation, tests, types, styles, docs/changesets, generated/lockfiles) with added and
  removed lines and a total, plus one line on anything bigger than the task needed.

## Workflow

The full task flow (issue, fix, verification, PR, watching it) is the `mstack` skill, when I ask for it.
Otherwise: fix it, capture before/after screenshots, open a draft PR, follow the order the chat asks for.

- Reading a PR: `ck pr <n|url>` (GitHub now, ten lines: state, head, conflicts, checks, reviews, open threads), then
  `ck pr checks` (a failing job's last lines) or `ck pr reviews` (threads in full): not several `gh` calls. Diff, create, title,
  comment, merge: `gh`. Its description: `ck pr body <n>` saves it to a file, edit that, `ck pr body <n> --push`.
- Before every merge, run `ck pr <n>` and read its checks line. Merge only when every check is green, except the
  "Require issue reference" check. Any other failure, even one that looks flaky, blocks the merge: rerun it or tell me
  with the failing test named. Never merge on approval alone.
- After a push, `ck pr wait --checks` in the background; watching or babysitting a PR is mstack's `ck pr wait`. No loops,
  no `gh pr checks --watch`; never turn on the Claude app's Auto-fix.
- Before/after: the "before" is usually my screenshot. For the "after", run the app locally (mock the API
  if needed) in the same state, viewport and scale. Side by side in a PR table, same `<img width>` for
  both; a caption only if it helps, a few words under the image in the same cell.
- Images in chat: copy them into the session's scratchpad or working directory, then `SendUserFile` with
  `display: "render"` (files elsewhere show as download cards).
- Screenshots are 2x and dark unless I ask otherwise: `shot <app|url>`, on both machines (`shot --help`: pairs, hover,
  elements, video, `--widths … --themes …` for many states in one load, `--keep <name>` to shoot again after an edit in
  under 1 s, `shot run script.mjs` for Playwright flows: `page`, `open('platform')`, `snap()` ready). `import { chromium } from
  'playwright'` works in any scratch script, on the same warm browser: don't look for or install one, don't leave one running. It starts the app
  and waits out starting and loading itself: no `sleep` before it. Look at each image before attaching it: no loading, blank or placeholder pages.
- Before/after pairs: same size, same content at the same position, as much outer context as both allow.
- Hover states (tooltips, menus) are shot with a real pointer hover, never keyboard focus: no stray focus ring.
- New SVGs/icons follow the codebase's conventions (e.g. a shared `viewBox="0 0 24 24"`): rescale the path
  to fit, centered, instead of offsetting the viewBox.
- Images and videos in PRs and issues: `gh pr|issue create|edit|comment --attach <file>`, referenced in the
  body as markdown (`![After](./after.png)`, also in tables) so `gh` swaps in the URL. HTML `<img>` and bare
  paths aren't rewritten. In a PR that exists: `ck pr body <n> --push --attach <file>`. Videos (`.mp4`, `.mov`) play inline: never convert to GIF.
- Anywhere else (outside GitHub, or `--attach` fails or rejects the type): `r2-up <file>...` prints public
  URLs. Anyone with the link can open it, so no secrets or private data.
- PRs: check the repo's PR template and contributing docs first. Draft unless told otherwise.
- PRs that depend on another PR: a native GitHub stack (`gh stack`), never a PR based on another PR's branch.
- Any prototype follows the prototype skill (`~/.agents/skills/prototype/SKILL.md`); say so in every brief that asks for one.
- A prototype and its PR get separate worktrees. The prototype's is kept alive and never reused for the PR, so I can
  keep prototyping while the PR moves. Always give me the prototype's own URL, next to its session link:
  one URL per prototype, no query params (I click through it myself).
- A requirement in a ticket (an experiment, an event, a rollout) is never skipped on your own: ask me first.
- Never create an issue or change its title or content without my OK on the exact text. Same for other
  outward-facing writes I didn't ask for.
- Claude desktop diff pane says "No changes to show" for a worktree: move the session there
  (`change_directory`), then I click "Trust workspace".

## Worktrees

Each kind gets the same setup (the repo's Worktrunk `pre-start` hook), so treat them alike:

- Worktrunk: `~/dev/<repo>.<branch>`, made by `wt switch -c`. pre-start runs as the worktree is created.
- Claude on the Mac: a `WorktreeCreate` hook runs Worktrunk (`~/dev/<repo>.max-<name>`), so pre-start already ran.
- Claude on the devbox (`~/dev/wt/<repo>-<hash>/<name>`) and Cursor (`~/.cursor/worktrees/...`): the app makes
  the worktree, then `~/.config/worktrunk/hooks/worktree-session-setup.sh` runs that repo's pre-start once.
  Cursor's user hook is `~/.cursor/hooks.json`. A repo with no pre-start hook is skipped.

Your worktree is the folder you started in; don't make another in the same repo. When you need one
(another repo for the same task, or a folder for a session you hand work to), make it from that repo's main
checkout with `command wt switch --no-cd -y -c max/<branch> -b origin/main` (prints the path), then work
there by path (`request_directory`) or start the session with that `cwd`. Never remove a worktree you didn't
make.

## Package managers

Use `-F`, not `--filter`.

## Dev servers and ports

Each worktree has its own stable ports; never use a tool's default (3000, 5173, ...). `ck port <app>` gives
one per short name (`web`, `docs`), always the same in that worktree: `PORT=$(ck port web) pnpm dev`
(Next.js, Express) or `pnpm dev --port $(ck port web)` (Vite). Open it by name: `ck url web` prints
`http://<worktree>.web.<repo>.localhost` (works from either machine). `ck ports`: the worktree's apps;
http://ck.localhost: everything running. Never give me a bare `localhost:<port>` link (I can't open it):
`ck url <app>`, or `ck url <port>`, prints the one to give.

Start dev servers with the repo's runner or `ck run <name> -- <command>`
on either machine (detached, stops after 2 unused hours or when memory is low, opening its URL starts it again; `ck logs`, `ck down`), never as hidden background
tasks. Never the Claude app's Terminal panel (`run_in_terminal`): it asks me to approve every command.

No sleep or polling loops: `mdev up`, `ck run` and `shot` wait by themselves. After a restart or rebuild `ck wait <app>`;
also a URL, `--log <app|file> <regex>`, `--ended <app|pid>` (`ck wait --help`). What takes over a minute or two runs in the
background, and you end your turn.

## Browsers

- My browser is Helium, the only one with Claude in Chrome. "My Helium/browser/Chrome/tabs", tasks that
  need my logins, or when I want to watch: use `mcp__claude-in-chrome__*`.
- Everything else (screenshots, exact viewports, before/after, dev servers): the built-in browser.
- Claude in Chrome only sees this chat's tab group. If I mean a tab you can't see, ask me to drag it in.

## Keyboard

The Corne's keymap (ZMK) is `zmk` (`zmk set <layer> <key> '<binding>'`, `zmk show`), with the layout in
`~/dotfiles/tools/zmk/corne.keymap.json`; see `tools/zmk/README.md`. Mac-side remaps are Karabiner
(`~/dotfiles/.config/karabiner/karabiner.json`).

## Meetings

My meeting notes and transcripts (one note per meeting) are in `~/ob/notes/meetings`, synced every 15 min. For a
meeting that just ended, run `meetings-sync` first (Mac only; it prints meetings still being recorded). On the devbox
the folder is a read-only copy that updates after each Mac sync.
