# Open a PR

Runs at the end of every code playbook, in repos that use PRs. The PR is for humans: a reviewer should
understand what changed for users, and be convinced it's worth merging, in under a minute.

## Before opening

1. Read the repo's PR template and contributing rules, and the repo profile's PR notes (e.g. changesets).
2. Run the repo's code-standards skills on the diff; note what they changed. Re-read the whole diff and
   cut anything the task didn't need.
3. Run the affected package's tests, typecheck, lint and format.
4. Visuals, if the change is visible:
   - Before/after screenshots per the global AGENTS.md (same size and position, side by side).
     Full page with its surroundings (sidebar, header), not a tight crop of the element. No
     annotations, rings or arrows.
   - The "before" must show what the issue describes. Take it from main, not an old image.
   - One theme (dark); both only when the change looks different between them (color tokens,
     theme-specific styling).
   - Interactive changes (motion, hover, open/close): a short recording instead, `.mp4` via `--attach`.

## Title

Conventional commit, `type(scope): subject`. The subject says, in plain words, what changes and
where, so a teammate who sees only the title knows what the PR does. Short, no numbers or metrics
(those go in the body), e.g. `perf(ui): load API keys for all projects in one request`.
If you're unsure, put 2-3 options in your report; the user picks before any rename.

## Body

Short, plain, not technical. Under about 40 lines. Facts, not salesmanship: say what you measured or
saw, and what's uncertain. No bold verdicts. Each thing appears once.

1. **TL;DR**, first, no heading: 1-3 short sentences on what changes for the user and why it's worth
   it. When the change follows a known reference, say so here ("matches how shadcn's Sidebar handles
   the hit area"). This is the part that has to convince; a reviewer who reads only this should get it.
2. `## Before / After`, for visible changes only, shown once:
   - A before/after exists: the table (or the recording). When the issue's screenshot shows
     the problem, it can be the "before"; don't add it separately too.
   - Only the problem is visual (no meaningful "after" image): the issue's screenshot.
   - Keep the images small enough that the sections below stay in view.
   - Both images render at the same size. GitHub sizes table columns by their content, so equal
     pixels aren't enough: give both the same `width` with `<img>`. `--attach` only rewrites
     markdown images, so attach with `![Before](./before.png)` first, then edit the body (`ck pr body <n>`, its file has the URLs; `--push`) to
     `<img src="<uploaded url>" width="…">`.
   - Captions are optional: skip them when the change is obvious, which is most of the time. When one
     helps, keep it to a few words and put it in the same cell, under the image (`<br>`), never in a
     separate row.
     ```
     | Before | After |
     | --- | --- |
     | <img src="…" width="320" alt="Before"><br>"Collecting" looks clickable | <img src="…" width="320" alt="After"><br>Not clickable, hover explains |
     ```
3. `## What changed`: 1-3 bullets. Name a file or component only when it carries the change. Deeper
   reasoning, when a reviewer needs it, goes here or in `## Why` below it, not above the visuals.
4. `## Scope`: only when something is deliberately left out (a follow-up, a known gap).
5. `## Testing`: numbered steps a reviewer can follow, with what to expect. Perf: the before/after
   table (runs and median) and how you measured.
6. The issue link in the repo's format (e.g. `Fixes <ID>`) when there's an issue.

## Opening

1. If the branch still has a generated name (an app worktree's random words, e.g. `max/angry-shirley-ebc6aa`)
   and was never pushed, rename it to say what the PR does (`git branch -m max/<short-slug>`). Then push to
   `origin` and open a **draft**: `gh pr create --draft`, images and videos via `--attach`.
2. Link the issue, set it to in progress (unless the tracker's automation already does; repo profile),
   and make sure it's assigned to the user. An in-progress issue nobody owns looks abandoned.
3. Re-read the published PR (`ck pr body <n>` saves it to a file): every image has a URL, no section is duplicated or
   empty.
4. When you consider the code done and self-verified, ask the review bots that skip drafts for a
   review (the repo profile says which and how). Then follow `babysit.md` in the session's mode.

## Report

PR link and title first. Then: what changed for the user, the URLs and steps to check it, the
before/after (or the numbers), what's unverified, and what's waiting on the user (title options).
