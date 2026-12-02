# The Dock

The dock is the floating menu the user works a prototype with. It ships with this skill as a ready file. **Copy it; never rewrite, restyle, or re-implement it.** If it needs a fix, fix it in the skill folder, not in the app's copy.

```bash
cp ~/.agents/skills/prototype/proto-dock.js ~/.agents/skills/prototype/proto-dock.d.ts <prototype folder>/
cp ~/.agents/skills/prototype/use-proto.ts <prototype folder>/                      # React only
cp ~/.agents/skills/prototype/harness.example.tsx <prototype folder>/harness.tsx   # React: start from this
```

Start from [harness.example.tsx](harness.example.tsx) and fill it in. It shows everything below in one file.

## Four decisions, in this order

**1. `before`: does the prototype change UI that exists today?** Required; the dock refuses to start without it.

- `before: true`: the dock shows `Before | After`. While `proto.get('version') === 'before'`, render the **untouched original component**, ignoring every option. Don't rebuild "today" out of option values.
- `before: false`: something new, nothing to compare with.
- Before and After are never a switch, a switch value, or a preset you declare. The dock logs an error if a switch is named like one ("Version", "Current", "Final").

**2. `options`: the design being prototyped.** Everything the user asked to compare, or that you want them to judge, is one switch each: a direction, a color, a border, a size. These are what Save stores.

**3. `state`: what the prototype is looked at in.** Fake data and conditions: empty, loading, long text, scrolled, narrow container. The test: *would this ship, or is it only what we're looking at?* Only what we're looking at goes in `state`. State switches are never saved, sit in their own "State" section, and stay usable under Before. Wire them into the original too when that's cheap; when it isn't, set `afterOnly: true` so the switch dims under Before instead of doing nothing.

**4. `presets`: leave it out.** Add one only when the user asks for a named combination. Your recommendation is the first value of each option.

## A switch

`{ id, label, group?, values | range, when? }`, with ids short, plain, and unique across `options` and `state`.

- `values: [{ id, label }, …]`: a segmented switch. On/off is two values; there are no checkboxes. **The first value is the default: your recommended pick.**
- `range: { min, max, step?, initial, unit? }`: a slider plus a number box (unit defaults to `px`).
- `group` (options only): consecutive options with the same group share a small header. Group by the part of the UI they change.
- `view: true` (options only): the switch only tucks other rows away ("Extras: Hidden | Shown"); their values apply either way. Pair it with `when`. Never saved.
- `when: { option, values }`: shown only while another switch has one of those values, nested under it. Declare it right after its parent.
- One question per switch. Never one switch whose values are combinations ("Gray + border", "Gray, no border").

## Reading values (always strings)

| Where | How |
| --- | --- |
| React | `useProto(proto, 'radius')`, `useProto(proto, 'version')` |
| Anything else | `proto.get('radius')`, and `proto.subscribe(render)` to re-render on change |
| CSS only | mirrored on `<html>`: `[data-proto-card='off'] …`, `[data-proto-version='before'] …`, `var(--proto-radius)` |

`createPrototype` is safe during server rendering (it returns the defaults and no dock). Call it once at module scope. For a single HTML file opened from disk, paste the file into a `<script type="module">` and drop the `export` keyword.

## What the user does with it

Changing a design switch lights up **Save**, which stores the change into the current preset (After). The **compare** icon (`C`) flips the page between their unsaved changes and what is saved. **Reset** discards unsaved changes; pressed again, it returns to what you proposed. `B` flips Before/After, `H` minimises the dock. They can drag it to any corner, pinch-zoom without it moving or resizing, and copy the URL to share exactly what they see.

## Verify

In a browser, with a clean console (no `[proto-dock]` errors): flip every option and every state switch and confirm the page changes; with `before`, confirm Before is the real original and the state switches still work there; change something, Save, reload.
