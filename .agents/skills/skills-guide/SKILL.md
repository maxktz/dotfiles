---
name: skills-guide
description: "Guide for creating, importing, updating, and toggling Max's personal agent skills in ~/.agents/skills. [skill should only be triggered manually]"
disable-model-invocation: true
---

# Skills Guide

Use this skill to manage Max's personal agent skills.

## Operating Model

`~/.agents/skills` is the source of truth for skills.

- Canonical source root: `~/.agents/skills/<skill-name>`

## Skill Ownership Modes

1. **Vanilla external skill**: Installed directly from upstream with `npx skills`. Do not edit it. It is automatically being tracked in `~/.agents/.skill-lock.json` and may be overwritten by `npx skills update`.

2. **Personal customized skills**: Source lives in `~/.agents/skills`. But the lock entry in `~/.agents/.skill-lock.json` doesn't exists, so Skills CLI does not overwrite it. Use `refs.json` to track upstream skill commits for future diffing.

If the user wants to edit an external skill, we firstly make sure to remove it from `~/.agents/.skill-lock.json` entry, and add `refs.json`, then skill becomes personal and won't be overwritten by remote on update.

## User-Only Skills

When the user asks for a skill to be user-only, it means skill should be only be invoked manually and prevent automatic model triggering.

To make skill user-only all you need is to change the skill `policy` field in file `~/.agents/.skill-policy-lock.json` like this:

```json
{
  "skills": {
    "<skill-name>": {
      "policy": "user-only" // "user-only" | "default"
    }
  }
}
```

and then run this command: `skill-policy apply`

## Create A New Skill

Use this flow when the user asks to create a new personal skill.

1. Capture intent before writing files:
   - what the skill should help agents do
   - when it should trigger
   - whether it should be user-only
   - expected output or behavior
   - upstream skills used as source material
   - resources needed: `references/`, `scripts/`, or `assets/`
2. Choose a lowercase hyphen-case skill name under 64 characters.
3. Create `~/.agents/skills/<skill-name>/SKILL.md`.
4. Add the resources or references the skill needs.
5. Add `refs.json` if the skill is derived from upstream skills.
6. Add user-only policies if needed.

## Skill Authoring Quality Bar

Keep skills agent-agnostic and low-maintenance:

- Put trigger guidance in `description`, not in a "when to use" body section.
- Keep `SKILL.md` concise and operational. Move long details to `references/`.
- Explain the reason behind non-obvious rules instead of adding rigid commands.
- Prefer scripts only for deterministic or repeatedly reimplemented work.
- Prefer examples when they clarify expected behavior.
- Use `assets/` only for files copied or reused in outputs.
- Avoid preserving upstream structure when adapting; rewrite around Max's workflow.
- For complex skills, propose a few realistic test prompts before finalizing.

## Import Or Adapt A Skill

Use this flow when bringing in a third-party skill or combining several skills into a Max-owned version.

1. Inspect the upstream skill source and understand its workflow.
2. Create or replace the Max-owned skill folder under `~/.agents/skills/<skill-name>`.
3. Rewrite the skill as Max-owned source instead of symlinking to upstream.
4. Preserve useful procedure, references, and assets only when they are relevant.
5. Record upstream skill references in `refs.json` if any.
6. Remove the promoted skill's entry from `~/.agents/.skill-lock.json` so `npx skills update` will not overwrite it.
7. Prefer a clear Max-owned name over retaining upstream naming when behavior changes materially.

Never edit a Skills CLI-managed external skill in place as durable source. Promote it first, or leave it managed by upstream.

## Upstream References

Use `refs.json` to record upstream skills used to create or revise a personal skill.

So if skill gets removed from `.skill-lock.json` and being managed personally we want to keep track of github remote skills that it was installed from, or skills that were used as reference.

This is made so personal skills wouldn't get outdated and we could always see the diff with remote, and choose what to copy to our version.

Read `references/refs-template.md` for the required schema while creating.

Record entry per each referenced upstream skill (can be multiple):

- `skill`: upstream skill name.
- `source`: upstream repository URL.
- `path`: path to the upstream skill folder or `SKILL.md`.
- `commit`: upstream commit SHA used as the reference point.
