---
name: retro
description: "Review the user's recent agent sessions for what they keep repeating, what slows them down, and which instructions agents ignore, then propose concrete fixes to their agent setup (AGENTS files, skills, scripts). Use when the user asks for a retro, /retro, or to review how their recent sessions went."
---

# Retro

A periodic look back over the user's sessions: what did they have to say more than once, where did
work stall, and what in their setup (AGENTS files, skills, scripts, hooks) should change so it doesn't
happen again. The output is a short list of proposed changes; nothing changes until the user says yes.

## 1. Digest

Run `scripts/digest.py` (defaults: since the last retro, all projects; `--since YYYY-MM-DD` and
`--projects <regex>` narrow it). It writes `~/.local/state/retro/digest.txt`: only what the user typed,
grouped by session, plus briefs other sessions sent.

The digest can be large. Read it in a subagent (or several, split by session) and keep only findings
in the main thread. Never paste raw chat content into files that get committed.

## 2. Find

For each pattern, a rough count (sessions / messages) and one or two short paraphrased examples:

- **Repeated instructions and corrections.** Anything the user said in two or more sessions.
- **Time sinks.** Long stalls, redone work, waiting on CI or tools, environment trouble, threads that
  sprawled, tasks they came back to and needed a recap for.
- **Frustration.** Where the user got annoyed, and what preceded it.
- **What worked.** Patterns worth keeping, so a fix doesn't break them.

## 3. Check against the setup

Read what's in force now: `~/.agents/AGENTS.md`, `~/.agents/AGENTS.*.md`, the skills in
`~/.agents/skills` (names and descriptions, plus the full text of any skill a finding touches), and the
repos' own `AGENTS.md`. Mark each finding:

- **missing**: nothing covers it.
- **ignored**: it's written down, and agents still got it wrong. More prose won't fix this: propose
  enforcing it (a script step, a hook, a lint, a skill step that checks it) or making it more prominent.
- **conflicting**: two places say different things.
- **outdated**: written down, but the user now works differently.

## 4. Propose

A short report, most impactful first: each item is the finding (with its count), the status, and the
exact change (which file, the new or changed lines). Prefer one precise change over several vague
ones, and enforcement over prose for anything **ignored**. Include what improved since the last retro,
if there is one (`~/.local/state/retro/*.md`).

Save the report to `~/.local/state/retro/<YYYY-MM-DD>.md` and write today's date to
`~/.local/state/retro/last-run`. Show the user the list; apply only the items they approve.
