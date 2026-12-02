---
name: mstack
description: "Run one coding task end to end in any repo: picks a playbook (bug fix, feature, prototype, perf, investigate, pickup) and carries it through verification, a draft PR, and PR watching, adding the repo's own profile when it has one. Use only when explicitly asked: /mstack, the user saying to start or use mstack, or a session brief that says to run mstack. Never start it on your own."
---

# mstack

Start of a task session: `/mstack <what>`, or when asked to run mstack. It stays loaded for the whole
session. Repo facts (how to run it, ports, its conventions) come from the repo's AGENTS files; this skill
doesn't repeat them.

## Start

1. **Repo profile.** Check the repo's remote (`git remote get-url origin`). If one of `repos/*.md` says it
   applies to that remote, read it now; it adds to and overrides the playbooks for this repo.
2. **PR workflow.** Does this repo use PRs? The profile or the repo's AGENTS files say so; if neither
   does, ask once. Repos without PRs (personal projects pushed straight to main) skip `open-pr` and
   `babysit`: code playbooks end with a commit on main and the report.
3. **The task.** Read what you were given: the issue, the user's screenshot and note, or the PR. Restate
   it in two lines: current vs expected, from the user's side. If that's unclear, ask before working.
4. **Playbook.** Pick one below and open it (`playbooks/<name>.md`). Copy its steps into your task list
   before any other todos. A step you skip stays in the list as `skip: <reason>`.
5. **Issue.** Only when the user gave one or asks for one: then draft it in the repo's style and show the
   exact title and description, unless they said to just create it. Otherwise work without one.
6. **PR watching mode,** if the user named one (`watch`, `check`, `off`); otherwise `watch`. See
   `playbooks/babysit.md`.

## Playbooks

- **bug-fix**: something is broken. Reproduce, find the cause, smallest fix, verify on the same surface.
- **feature**: an improvement or new UI/behavior.
- **prototype**: a design or behavior choice an experiment can settle. Variants, the user picks.
- **perf**: something measured is slow. Baseline, fix, after number.
- **investigate**: a question. Read-only answer, no PR.
- **pickup**: continuing a task an earlier session started.
- **open-pr**: runs at the end of every code playbook (in repos with PRs).
- **babysit**: watching an open PR until it needs the user. Also `/mstack babysit <PR>` on its own.

## Ground rules

- **See it yourself first.** Reproduce a UI bug on the running app before changing code. If you can't,
  say exactly what blocked you.
- **Try instead of asking.** A "which approach?" that running something could answer goes to the
  prototype playbook. Ask the user only for product or taste calls no experiment settles.
- **Smallest change that solves the task.** No code nobody asked for: no refactors, extra JS where CSS
  works, new `useEffect`s, or tests that don't cover new behavior. If the diff grows beyond the task,
  cut it or say why. Bigger scope (a design-system fix, a follow-up) gets proposed, not done.
- **Fix UI where it belongs.** In the shared component or design system, with its tokens, not with local
  overrides in the page that showed the problem.
- **Use references.** Find how a product people already know solves it (the repo profile names the usual
  ones). When you need its source, clone it shallowly into `~/dev/refs/<name>`. Name the reference in the
  PR when the change follows one.
- **Verified means seen on the real app.** "It compiles" and unit tests alone aren't verification. Hand
  the user the branch URL, the main URL to compare, and numbered steps with what to expect.
- **Dev servers cost the user's RAM.** Before starting one, reuse what's already running for this
  worktree. Stop the ones you started once verification and screenshots are done (before opening the
  PR, and before any long wait such as PR watching); start them again only when a step needs them.
- **Before the PR,** run the repo's code-standards skills on the diff (e.g. React best practices) and
  re-read the diff for anything unrequested.
- **Say what you didn't verify** when it matters. No confidence scores, except in the ready-to-merge
  report (`babysit.md`).
- When the user asks to keep changes local or uncommitted so they can compare, do exactly that.

## Autonomy

- **Go ahead:** edits and commits in your worktree, pushing your branch, opening a draft PR, asking review
  bots for a review, fixing CI and bot findings, keeping the linked issue's status in sync.
- **Ask the user first:** creating an issue (show the exact text), requesting reviewers, replying to or
  resolving a human's comment, renaming a PR (offer 2-3 titles), anything in Slack.
- **Never:** marking a PR ready or merging it unless the user says so in this session, closing a PR, rebasing
  or force-pushing a shared branch.

## Reporting

Lead with the answer or the state. Plain words, current vs expected, short. Link every PR, issue and URL.
Each playbook says what its final report contains.
