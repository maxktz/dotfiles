---
name: skills-update
description: "Update workflow for Max's agent skills: update vanilla external skills, compare Max-owned customized skills against refs.json upstream commits, and apply selected upstream changes. [skill should only be triggered manually]"
disable-model-invocation: true
---

# Skills Update

Use this skill to update Max's agent skills without losing local ownership.

## Model

There are three skill ownership modes:

1. **Vanilla external skill**: Installed directly from upstream with `npx skills`. Do not edit it. Update it with `npx skills update`.
2. **Max-owned customized skill**: Source lives in `~/skills`. It may reference upstream skills in `refs.json`. Update by diffing upstream changes and manually applying useful parts.
3. **Native Max skill**: Source lives in `~/skills` and has no upstream skill refs. Update source directly.

Do not edit generated installs under `~/.agents/skills`, `.claude/skills`, `.codex/skills`, `.cursor/rules`, or other agent-specific install targets.

## Decide Update Path

Start by determining what the user wants:

- "Update my installed external skills" -> run the vanilla external update path.
- "Update this Max-owned/custom skill from upstream" -> run the refs diff path.
- "Refresh my Max-owned skills after edits" -> run local install refresh.
- "Edit this installed skill" -> promote it into `~/skills` first, then update it as Max-owned.

When unclear, inspect `~/skills/skills/<skill-name>` and installed skill locations, then state which mode applies.

## Vanilla External Update

For external skills that were installed directly and never customized:

```bash
npx skills update
```

Use `-g` or `-p` only when the user asks for a specific global/project scope or the current context clearly requires it.

Do not copy these updates into `~/skills` unless the user wants to customize or own that skill.

## Max-Owned Refs Diff

Use this flow for a Max-owned skill with `~/skills/skills/<skill-name>/refs.json`.

1. Read the local skill source in `~/skills/skills/<skill-name>`.
2. Read `refs.json`.
3. For each reference, fetch or update the upstream repository locally.
4. Compare the upstream skill at the recorded `commit` with current upstream at the referenced `path`.
5. Summarize upstream changes in practical terms:
   - new workflow guidance
   - changed trigger/description strategy
   - added references, scripts, or assets
   - removed or simplified instructions
   - behavior that conflicts with Max's conventions
6. Propose which upstream changes should be copied into the Max-owned skill.
7. Apply only approved or clearly useful changes to `~/skills/skills/<skill-name>`.
8. Update each incorporated reference's `commit` in `refs.json` to the upstream commit that was reviewed.
9. Refresh installs with `npx skills add ~/skills --skill '*' --agent universal claude-code --global --yes`.

Do not auto-merge upstream skill files wholesale. Skills are prose-heavy and local conventions matter more than preserving upstream structure.

## refs.json

Expected format:

```json
{
  "version": 1,
  "references": [
    {
      "skill": "handoff",
      "source": "https://github.com/mattpocock/skills",
      "path": "skills/productivity/handoff",
      "commit": "abc123..."
    }
  ]
}
```

Only record upstream skills. Do not add docs, notes, rationale, retrieval dates, or general repo references.

## Promote External Skill

Use this when the user wants to edit an installed external skill.

1. Locate the installed skill and identify its upstream source if available.
2. Create `~/skills/skills/<skill-name>`.
3. Copy or recreate the skill source there.
4. Add `refs.json` with the upstream skill source, path, and current commit when known.
5. Apply Max's conventions, including user-only metadata if requested.
6. Install from local source with `npx skills add ~/skills --skill '*' --agent universal claude-code --global --yes`.
7. Treat `~/skills` as the source of truth from then on.

## Local Install Refresh

After editing any Max-owned skill:

```bash
npx skills add ~/skills --skill '*' --agent universal claude-code --global --yes
```

Prefer local install refresh over GitHub install. The private GitHub repo is for source backup/sync. Do not use `--all` for Max's normal install because it means all agents, not all skills; use `--skill '*'` for all skills.

## Checklist

Before finishing:

- Confirm external vanilla skills were updated only through `npx skills update`.
- Confirm customized skills were updated only in `~/skills`.
- Confirm `refs.json` commits changed only for upstream refs that were reviewed.
- Confirm generated install targets were not treated as source.
- Report what was updated, what was skipped, and any upstream changes worth revisiting later.
