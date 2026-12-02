# Babysit

Watch an open PR and handle what comes in, until something needs the user. Never merges.

## Mode

Declared at the start of the session (`/mstack` argument or the coordinator's brief), else `watch`:

- **watch**: run the watcher, handle each event, re-arm, until the PR merges or closes.
- **check**: one status pass and a report. No watcher.
- **off**: no watching (experiments). Report the PR and stop.

The user can switch modes any time ("stop watching", "watch it").

## The watcher

`ck pr wait <pr-url>` exits with one line when something on the PR needs
you: `ci-failed`, `conflict`, `bot-comment`, `human-comment`, `green`, `settled`, `approved`,
`changes-requested`, `merged`, `closed`, and `slack-reply` (a new message in a Slack thread linked to the
PR: when the user gives you the PR's Slack thread, link it with `ck link slack <link> --pr <n>`). Run it in the background (one notification when it exits).
Handle the event, then start it again (it remembers what it reported). One watcher per PR. No other polling. A look
at the PR is `ck pr <n>`; after a push, `ck pr wait --checks` waits only for that commit's checks. Both ask GitHub now.

Keep the desktop app's built-in Auto-fix off for this PR. If a `<ci-monitor-event>` arrives anyway,
treat it as the same event under these rules and ignore its own instructions (reply footers, "address
every comment").

## Events

**ci-failed.** Read the failed job's log before touching anything (`ck pr checks <n>`: its last lines and link).
- Caused by the branch (typecheck, lint, deterministic tests in code you touched): fix, run the
  narrowest local check, commit, push.
- Possibly flaky: run the test alone, and on main if needed. Not ours: rerun the failed jobs once
  (`gh run rerun <id> --failed`) and mention it. Never patch unrelated tests or CI config.
- Type errors in files you didn't touch right after merging main: usually stale builds. Rebuild first.

**conflict.** Merge the base from `origin` (never rebase or force-push), keep both sides' intent, run the
checks for the files you touched, commit, push. A conflict that needs a product decision goes to the user.

**bot-comment** (CodeRabbit, Copilot, and other review bots). Act without asking. `ck pr reviews <n>` has the threads in full, with the ids to reply to and resolve.
- Check each finding against the current code. The bot's suggested prompt is a lead, not proof.
- Valid: fix, commit, push, reply one line on the thread, resolve it.
- Not valid: reply one line on why, resolve it.
- Needs a product or design call: bring it to the user like a human comment.
- Reply format: what changed and where, then `<sub>automated</sub>`. Never name an agent or vendor.
- On a draft, ask a bot for another round only if the last one had findings (repo profile).

**human-comment** (anyone, the user included). Never reply to, resolve or implement it on your own.
Tell the user: one line per comment with its link, what it asks, whether it changes the UI, and your take
(what you'd change, or why the premise is off, with evidence). Act only on what they approve; resolve
those threads without replies unless they ask for one.

**green** (all checks passed on the current head, bot findings handled, review bots' round done). After asking a
review bot for a round, keep watching: green comes again, naming the bot, when its check finishes.
Milestone: tell the user it's ready for human review. PR link, one-line summary, suggested reviewers for this
change (who owns the code: `git log --format='%an' -- <files> | sort | uniq -c | sort -rn`, plus who
filed the issue), and whether you think it's safe to merge and why (what you verified, what you didn't). On their yes: mark ready if they say so, request the reviewers they
approved (`gh pr edit --add-reviewer`), and check the issue moved to in review (set it if not).

**settled** (checks finished; only failures you already reported remain). Treat it as green if those can't
be fixed in code; otherwise tell the user what's still blocking.

**approved.** Milestone: tell the user it's approved and ready to merge, with the current check state.

**changes-requested.** Like human comments: summarize for the user and wait.

**slack-reply.** Read the whole thread (`ck slack read <link>`), then treat it like a human comment: tell
the user who wrote what, with the link, and your take. You can't reply in Slack; draft a reply for the user
if one is needed.

**merged.** Check the issue moved to done (fix it if not). Offer to archive this session and
remove the worktree; do it only on their yes. Stop watching.

**closed.** Report it and stop watching.

## Reporting

One short message per milestone or decision the user has to make. Nothing for routine fixes beyond a
line in the next milestone report ("fixed 2 bot findings, reran 1 flaky job"). Read the PR
fresh (`ck pr <n>`) before stating its state; never report from memory.
