# skill-policy

`skill-policy` locks local policy overrides for agent skills and reapplies them after upstream skill updates.

The first use case is **user-only skills**: skills that should never be invoked implicitly by the model and should only run when explicitly requested. Some skills are installed from remote sources and can be overwritten by `npx skills update`, so editing `SKILL.md` directly is not durable. `skill-policy` stores the desired override in a separate manifest and can restore the required files at any time.

## Files

- Manifest: `~/.agents/.skill-policy-lock.json`
- Skills root: `~/.agents/skills`
- Executable wrapper: `~/dotfiles/bin/skill-policy`
- Tool source: `~/dotfiles/tools/skill-policy`

## Policy states

Each skill can be in one of three states:

| State | Meaning |
|---|---|
| `unset` | Do not enforce anything. Keep whatever the skill currently has. This state is represented by no manifest entry. |
| `user-only` | Force the skill to be manually invoked only. |
| `default` | Force user-only behavior off. |

Manifest example:

```json
{
  "version": 1,
  "skills": {
    "caveman-commit": { "policy": "user-only" },
    "some-skill": { "policy": "default" }
  }
}
```

Missing skill entries are `unset` and are not touched by `skill-policy apply`.

## What `user-only` writes

For a skill named `foo`, `policy: "user-only"` updates `~/.agents/skills/foo` by:

1. Adding this exact suffix to the frontmatter description:

   ```text
   [skill should only be triggered manually]
   ```

2. Setting Claude policy in `SKILL.md` frontmatter:

   ```yaml
   disable-model-invocation: true
   ```

3. Setting Codex/OpenAI policy in `agents/openai.yaml`:

   ```yaml
   policy:
     allow_implicit_invocation: false
   ```

## What `default` writes

For `policy: "default"`, the tool:

1. Removes the user-only description suffix.
2. Removes `disable-model-invocation: true` from `SKILL.md` frontmatter.
3. Sets `agents/openai.yaml` to:

   ```yaml
   policy:
     allow_implicit_invocation: true
   ```

This is useful when an upstream skill ships as user-only but you want to force normal implicit invocation locally.

## Commands

### Interactive wizard

```bash
skill-policy
```

The wizard shows all skills under `~/.agents/skills`.

Controls:

- Type to filter skills.
- `↑` / `↓` to move.
- `Space` to cycle a skill: `unset → user-only → default → unset`.
- `Enter` to save the manifest and apply all manifest policies.
- `q` / `Esc` to exit without saving.

Rows show:

- the desired policy
- for `unset`, the current resolved behavior in dimmed parentheses, e.g. `unset (default)`
- whether the skill is `remote` or `personal`
- the skill name

### List skills

```bash
skill-policy list
```

Prints every skill with:

- desired policy
- for `unset`, the current resolved behavior in parentheses, e.g. `unset (default)`
- whether the skill is `remote` or `personal`
- skill name

### Apply saved policies

```bash
skill-policy apply
```

Applies only skills present in `~/.agents/.skill-policy-lock.json`. Manifest entries for skills that are no longer installed are ignored.

Use after updating remote skills:

```bash
npx skills update && skill-policy apply
```

## Remote vs personal skills

`skill-policy` does not convert remote skills into personal skills. It only reapplies policy overrides after remote updates.

A skill is shown as:

- `remote` if it exists in `~/.agents/.skill-lock.json`
- `personal` otherwise

Remote skills may still be overwritten by upstream updates. The point of this tool is to restore local policy choices afterward without manually editing each skill again.

## Dependency model

`~/dotfiles/bin/skill-policy` is a wrapper. If dependencies are missing, it runs:

```bash
npm --prefix ~/dotfiles/tools/skill-policy install --silent
```

Then it executes:

```bash
node ~/dotfiles/tools/skill-policy/src/cli.mjs
```

`node_modules` is intentionally ignored by git.
