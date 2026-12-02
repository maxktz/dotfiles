# Refs Template

Create `refs.json` at the root of a skill when upstream skills were used to create or revise it. This file exists so an update script or agent can compare the referenced upstream skill at `commit` against current upstream and propose useful changes.

Use exactly this shape:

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

Rules:

- Record only upstream skills, not docs, notes, rationale, or general repositories.
- Use one entry per upstream skill.
- Use full commit SHAs when available.
- Keep `path` stable enough for a script to diff the upstream skill at `commit` against current upstream.
- Leave `references` empty when the skill has no upstream skill references.
- When upstream changes are incorporated into the Max-owned skill, update `commit` to the upstream commit that was reviewed.
