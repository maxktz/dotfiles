// Prototype dock: a floating menu of switches for a throwaway prototype.
// Framework-free and self-contained (shadow DOM, own styles, system font), so it looks and behaves the same in
// every app. Copy this file into the prototype folder as is; never restyle or rewrite it. Usage: DOCK.md.
//
//   const proto = createPrototype({ id: 'billing', before: true, options: [...], state: [...] });
//   proto.get('border')            current value of a switch (always a string)
//   proto.get('version')           'before' | 'after'
//   proto.subscribe(fn)            call fn after every change; returns an unsubscribe
//   proto.destroy()                remove the dock
//
// before (required): true when the prototype changes existing UI. Adds the Before preset: render the untouched
//   original while proto.get('version') === 'before'. false for something new.
// options: the design being prototyped. Saved into the current preset with Save.
// state:   what the prototype is looked at in (fake data, scrolled, empty, loading). Never part of a preset.
// presets: extra named combinations of options, only when the user asked for one.
//
// switch: { id, label, group?, values: [{ id, label }] | range: { min, max, step?, initial, unit? }, when? }
//   values: a segmented switch; the first value is the default. On/off is just two values.
//   when: { option, values }: shown only while another switch has one of these values, nested under it.
//   view (options only): the switch only shows or hides other rows of the dock (`when`). It stays beside the design
//     switches, but it isn't design: never saved, never counted as a change.
//   afterOnly (state only): dimmed under Before, when the original can't be put in that state.
// Every value is mirrored on <html> as `data-proto-<id>` (and `--proto-<id>: 12px` for ranges).

const CSS = `
*, *::before, *::after { box-sizing: border-box; }
.wrap {
  position: relative;
  --fg: 255, 255, 255;
  --bg: rgba(36, 36, 38, 0.68);
  --pill: rgba(255, 255, 255, 0.16);
  --ink: #111;
  --edge: 0 0 0 1px rgba(255, 255, 255, 0.1) inset, 0 0 0 0.5px rgba(0, 0, 0, 0.4), 0 10px 32px rgba(0, 0, 0, 0.32);
  font: 11px/1 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  color: rgba(var(--fg), 0.92);
  -webkit-font-smoothing: antialiased;
  user-select: none;
  -webkit-user-select: none;
}
.wrap[data-tone='light'] {
  --fg: 0, 0, 0;
  --bg: rgba(250, 250, 250, 0.72);
  --pill: rgba(255, 255, 255, 0.95);
  --ink: #fff;
  --edge: 0 0 0 1px rgba(255, 255, 255, 0.5) inset, 0 0 0 0.5px rgba(0, 0, 0, 0.18), 0 10px 32px rgba(0, 0, 0, 0.14);
}
.dock {
  background: var(--bg);
  -webkit-backdrop-filter: blur(28px) saturate(1.8);
  backdrop-filter: blur(28px) saturate(1.8);
  box-shadow: var(--edge);
}
.dock, .pill { cursor: grab; }
.wrap[data-dragging] .dock, .wrap[data-dragging] .pill, .wrap[data-dragging] button { cursor: grabbing; }
.dock {
  display: flex;
  flex-direction: column;
  width: max-content;
  min-width: 248px;
  max-width: min(340px, var(--proto-max-w, 340px));
  max-height: var(--proto-max-h, 100vh);
  padding: 4px;
  border-radius: 12px;
  overflow: hidden;
}
button { all: unset; box-sizing: border-box; cursor: pointer; }
.pill {
  display: grid; place-items: center;
  width: 28px; height: 28px;
  border-radius: 50%;
  background: rgba(37, 84, 190, 0.55); color: rgba(255, 255, 255, 0.85);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.14) inset, 0 2px 8px rgba(0, 0, 0, 0.25);
}
.pill:hover { background: rgba(37, 84, 190, 0.8); color: #fff; }
.pill svg { width: 14px; height: 14px; stroke-width: 1.1; }
button:focus-visible, input:focus-visible { outline: 2px solid rgba(var(--fg), 0.45); outline-offset: 1px; }

.bar { display: flex; align-items: center; gap: 2px; }
.title { padding-left: 6px; font-size: 9.5px; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; color: rgba(var(--fg), 0.42); }
.grow { flex: 1; min-width: 8px; }
[inert] { opacity: 0.32; pointer-events: none; }
button[disabled] { opacity: 0.3; pointer-events: none; }
.presets button { position: relative; height: 20px; padding: 0 10px; font-weight: 500; }
.presets button[data-unsaved='peek']::after { background: transparent !important; box-shadow: 0 0 0 1px #f5a524 inset; }
.icon[data-on] { background: rgba(var(--fg), 0.16); color: rgba(var(--fg), 1); }
.presets button[data-unsaved]::after { content: ''; position: absolute; top: 3px; right: 3px; width: 4px; height: 4px; border-radius: 50%; background: #f5a524; }
.save { height: 22px; padding: 0 9px; border-radius: 7px; background: rgba(var(--fg), 0.9); color: var(--ink); font-weight: 600; }
.save:hover { background: rgba(var(--fg), 1); }
.save[disabled] { background: rgba(var(--fg), 0.12); color: rgba(var(--fg), 0.9); }
.icon { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 7px; color: rgba(var(--fg), 0.55); }
.icon:hover { color: rgba(var(--fg), 1); background: rgba(var(--fg), 0.08); }
svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }

.body { min-height: 0; overflow: auto; margin: 4px -4px -4px; border-top: 1px solid rgba(var(--fg), 0.08); }
.design { padding: 4px 8px 6px 10px; }
.design > .group:first-child, .states > .group { margin-top: 0; border-top: 0; padding-top: 6px; }
.states { padding: 2px 8px 8px 10px; background: rgba(var(--fg), 0.05); }
.design + .states { border-top: 1px solid rgba(var(--fg), 0.08); }
.undo svg { width: 9px; height: 9px; }
.group {
  margin-top: 4px; padding: 8px 0 4px;
  border-top: 1px solid rgba(var(--fg), 0.08);
  font-size: 9.5px; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase;
  color: rgba(var(--fg), 0.42);
}
.row { display: flex; align-items: center; gap: 6px; min-height: 26px; }
.label { flex: none; width: 96px; color: rgba(var(--fg), 0.62); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.row[data-depth='1'] .label { padding-left: 10px; }
.row[data-depth='2'] .label { padding-left: 20px; }
.row[data-depth] .label { color: rgba(var(--fg), 0.5); }
.label[data-changed]::after {
  content: ''; display: inline-block; width: 5px; height: 5px; margin-left: 5px;
  border-radius: 50%; background: #f5a524; vertical-align: 1px;
}
.control { display: flex; flex: 1; align-items: center; gap: 6px; min-width: 0; }
.seg { display: inline-flex; flex-wrap: wrap; padding: 2px; border-radius: 8px; background: rgba(var(--fg), 0.07); }
.seg button { height: 18px; padding: 0 8px; border-radius: 6px; color: rgba(var(--fg), 0.6); white-space: nowrap; }
.seg button:hover { color: rgba(var(--fg), 1); }
.seg button[data-active] { background: var(--pill); color: rgba(var(--fg), 1); box-shadow: 0 1px 2px rgba(0, 0, 0, 0.18); }
input[type='range'] { -webkit-appearance: none; appearance: none; flex: 1; min-width: 80px; height: 22px; margin: 0; background: transparent; cursor: pointer; }
input[type='range']::-webkit-slider-runnable-track { height: 3px; border-radius: 2px; background: rgba(var(--fg), 0.2); }
input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; margin-top: -4.5px; border-radius: 50%; background: rgb(var(--fg)); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35); }
input[type='range']::-moz-range-track { height: 3px; border-radius: 2px; background: rgba(var(--fg), 0.2); }
input[type='range']::-moz-range-thumb { width: 12px; height: 12px; border: 0; border-radius: 50%; background: rgb(var(--fg)); }
input[type='number'] {
  all: unset; box-sizing: border-box; width: 38px; height: 20px; padding: 0 5px; border-radius: 6px;
  background: rgba(var(--fg), 0.07); font: inherit; font-variant-numeric: tabular-nums; text-align: right; cursor: text;
  -moz-appearance: textfield;
}
input[type='number']::-webkit-inner-spin-button { display: none; }
.unit { width: 14px; color: rgba(var(--fg), 0.45); }
.undo { flex: none; display: grid; place-items: center; width: 18px; height: 18px; border-radius: 6px; color: rgba(var(--fg), 0.55); }
.undo:hover { color: rgba(var(--fg), 1); background: rgba(var(--fg), 0.08); }
.undo[data-hidden] { visibility: hidden; }
`;

const ICONS = {
  hide: 'M2 5h6',
  switches: 'M1 3h3.2M7 3h2M1 7h2M5.8 7H9M4.2 3a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0M3 7a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
  compare: 'M1.5 3.4h6.2M5.9 1.6l1.8 1.8-1.8 1.8M8.5 6.6H2.3M4.1 4.8L2.3 6.6l1.8 1.8',
  reset: 'M2.3 5.2a2.8 2.8 0 1 0 .8-2.2M2.2 1.4v1.9h1.9',
};

function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter(c => c != null && c !== false));
  return el;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 10 10');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

/** Light or dark, from what the page actually paints behind the dock (not the OS setting). */
let toneCtx;
function pageTone() {
  const ctx = (toneCtx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
  for (const el of [document.body, document.documentElement]) {
    if (!ctx || !el) continue;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    if (a > 128) return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140 ? 'light' : 'dark';
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function createPrototype({ id, before, options = [], state: stateOptions = [], presets: extraPresets = [] }) {
  const def = o => (o.range ? String(o.range.initial) : o.values[0].id);
  const all = [...options.map(o => ({ ...o, kind: o.view ? 'state' : 'look' })), ...stateOptions.map(o => ({ ...o, kind: 'state', group: undefined }))];
  if (typeof window === 'undefined') {
    // Server render: defaults only, no dock.
    const get = optionId => (optionId === 'version' ? 'after' : def(all.find(o => o.id === optionId)));
    return { get, getDefault: get, subscribe: () => () => {}, destroy() {} };
  }
  if (typeof before !== 'boolean') {
    throw new Error('[proto-dock] pass `before: true` (the prototype changes existing UI; render the untouched original for the Before preset) or `before: false` (something new).');
  }
  const KEY = `proto-dock:${id}`;
  const MARGIN = 16;
  const byId = new Map(all.map(o => [o.id, o]));
  const unit = o => o.range.unit ?? 'px';
  const RESERVED = /^(before|after|current|today|original|old|new|final|version)$/i;
  for (const o of all) {
    if (RESERVED.test(o.id) || RESERVED.test(o.label) || o.values?.some(v => RESERVED.test(v.label)))
      console.error(`[proto-dock] "${o.label}" looks like a before/after switch. Before and After are presets (\`before: true\`), never a switch or a value.`);
  }
  if (byId.size !== all.length) console.error('[proto-dock] switch ids must be unique across options and state.');

  /** Only known switches of that kind, valid values, and never a default: store what differs. */
  const normalize = (vals, kind) => {
    const out = {};
    for (const o of all) {
      const v = vals?.[o.id];
      if (o.kind !== kind || v == null || String(v) === def(o)) continue;
      if (o.values ? o.values.some(x => x.id === v) : v !== '' && !Number.isNaN(Number(v))) out[o.id] = String(v);
    }
    return out;
  };
  const same = (a, b) => options.every(o => (a[o.id] ?? def(o)) === (b[o.id] ?? def(o)));

  const presets = [
    before && { id: 'before', name: 'Before' },
    { id: 'after', name: before ? 'After' : 'Proposed', values: {} },
    ...extraPresets.filter(p => p.id !== 'before' && p.id !== 'after').map(p => ({ ...p, values: normalize(p.values, 'look') })),
  ].filter(Boolean);
  const preset = presetId => presets.find(p => p.id === presetId);

  // ---- state ----
  // saved: what Save stored per preset. work: unsaved changes per preset. st: state switches.
  let state = { preset: 'after', last: 'after', saved: {}, work: {}, st: {}, hidden: false, corner: 'br' };
  try {
    state = { ...state, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {}
  if (!preset(state.preset)) state.preset = 'after';
  if (!preset(state.last) || state.last === 'before') state.last = 'after';

  const isBefore = () => state.preset === 'before';
  /** The preset whose values apply: under Before, the one you came from. */
  const pid = () => (isBefore() ? state.last : state.preset);
  const original = p => preset(p).values;
  const savedOf = p => state.saved[p] ?? original(p);
  const valuesOf = p => state.work[p] ?? savedOf(p);
  const get = optionId => {
    if (optionId === 'version') return isBefore() ? 'before' : 'after';
    const o = byId.get(optionId);
    return (o.kind === 'state' ? state.st : peek ? savedOf(pid()) : valuesOf(pid()))[optionId] ?? def(o);
  };
  const setWork = (p, vals) => {
    if (same(vals, savedOf(p))) delete state.work[p];
    else state.work[p] = vals;
  };

  // A link wins over what was stored: ?proto=after~radius.16~scroll.middle
  const encode = () =>
    [state.preset, ...Object.entries({ ...(isBefore() ? {} : valuesOf(state.preset)), ...state.st }).map(([k, v]) => `${encodeURIComponent(k)}.${encodeURIComponent(v)}`)].join('~');
  const fromUrl = new URLSearchParams(location.search).get('proto');
  if (fromUrl !== null) {
    const parts = fromUrl.split('~');
    const pairs = Object.fromEntries(parts.filter(p => p.includes('.')).map(p => [p.slice(0, p.indexOf('.')), p.slice(p.indexOf('.') + 1)]));
    const target = parts.find(p => !p.includes('.') && preset(p));
    if (target) state.preset = target;
    if (!isBefore()) {
      state.last = state.preset;
      setWork(state.preset, normalize(pairs, 'look'));
    }
    state.st = normalize(pairs, 'state');
  }

  const listeners = new Set();
  // Compare: the page shows what is saved; the menu keeps showing the unsaved changes, locked. Not stored.
  let peek = false;
  const compare = () => {
    if (!dirty()) return;
    peek = !peek;
    commit();
  };
  const dirty = () => !isBefore() && !!state.work[state.preset];
  const modified = () => !isBefore() && !same(savedOf(state.preset), original(state.preset));

  const setOption = (optionId, value) => {
    const o = byId.get(optionId);
    if (o.kind === 'state') state.st = normalize({ ...state.st, [optionId]: value }, 'state');
    else if (isBefore() || peek) return;
    else setWork(state.preset, normalize({ ...valuesOf(state.preset), [optionId]: value }, 'look'));
    commit();
  };
  const select = presetId => {
    if (presetId === state.preset) return compare();
    peek = false;
    state.preset = presetId;
    if (presetId !== 'before') state.last = presetId;
    commit();
  };
  const save = () => {
    if (!dirty()) return;
    const p = state.preset;
    if (same(state.work[p], original(p))) delete state.saved[p];
    else state.saved[p] = state.work[p];
    delete state.work[p];
    peek = false;
    commit();
  };
  /** First press drops unsaved changes; with none, goes back to what the agent proposed. */
  const reset = () => {
    if (dirty()) delete state.work[state.preset];
    else if (modified()) delete state.saved[state.preset];
    else return;
    peek = false;
    commit();
  };

  // ---- side effects of a change ----
  const root = document.documentElement;
  function commit() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
    const params = new URLSearchParams(location.search);
    params.delete('proto');
    const enc = encode();
    const search = [params.toString(), enc !== 'after' && `proto=${enc}`].filter(Boolean).join('&');
    const url = location.pathname + (search ? `?${search}` : '') + location.hash;
    if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, '', url);
    root.setAttribute('data-proto-version', get('version'));
    for (const o of all) {
      root.setAttribute(`data-proto-${o.id}`, get(o.id));
      if (o.range) root.style.setProperty(`--proto-${o.id}`, get(o.id) + unit(o));
    }
    render();
    for (const fn of listeners) fn();
  }

  // ---- dock ----
  const registry = (window.__protoDocks ??= new Map());
  registry.get(id)?.destroy(); // hot reload: one dock per id
  const host = h('div', { 'data-proto-dock': id });
  host.style.cssText =
    'all:initial;position:fixed;left:0;top:0;z-index:2147483647;pointer-events:auto;transform-origin:0 0;';
  const shadow = host.attachShadow({ mode: 'open' });
  const wrap = h('div', { class: 'wrap' });
  shadow.append(h('style', null, CSS), wrap);

  const labelOf = (o, v) => (o.range ? v + unit(o) : (o.values.find(x => x.id === v)?.label ?? v));
  const describe = p => {
    if (p.id === 'before') return 'The page as it is today';
    const vals = valuesOf(p.id);
    const changes = options.filter(o => vals[o.id] !== undefined).map(o => `${o.label}: ${labelOf(o, vals[o.id])}`);
    return [...(changes.length ? changes : ['Every switch at its first value']), ...(state.work[p.id] ? ['Unsaved changes: click again or press C to compare with saved'] : [])].join('\n');
  };

  // Which rows exist follows your edits, never the saved values shown while comparing, so the menu holds still.
  const edited = optionId => {
    const o = byId.get(optionId);
    return (o.kind === 'state' ? state.st : valuesOf(pid()))[optionId] ?? def(o);
  };
  const isShown = o => !o.when || (byId.has(o.when.option) && isShown(byId.get(o.when.option)) && o.when.values.includes(edited(o.when.option)));
  const depth = o => (o.when && byId.get(o.when.option) ? 1 + depth(byId.get(o.when.option)) : 0);

  let dock = null;
  let bodyKey = null;
  let body = null;
  let design = null;
  let rows = new Map();

  function buildBar() {
    const idle = !dirty() && !modified();
    return h(
      'div',
      { class: 'bar' },
      presets.length > 1
        ? h(
            'div',
            { class: 'seg presets', role: 'group', 'aria-label': 'Presets' },
            presets.map((p, i) =>
              h(
                'button',
                {
                  'data-active': p.id === state.preset,
                  'data-unsaved': state.work[p.id] ? (peek && p.id === state.preset ? 'peek' : 'on') : null,
                  'aria-pressed': String(p.id === state.preset),
                  title: `${describe(p)}\n\nKey ${i + 1}${before ? ', B flips Before' : ''}`,
                  onclick: () => select(p.id),
                },
                p.name,
              ),
            ),
          )
        : h('span', { class: 'title' }, 'Prototype'),
      h('span', { class: 'grow' }),
      h(
        'button',
        {
          class: 'icon',
          disabled: !dirty(),
          'data-on': peek,
          'aria-label': 'Compare with saved (C)',
          'aria-pressed': String(peek),
          title: peek ? 'Showing what is saved. Back to your changes (C)' : 'Compare your changes with what is saved (C)',
          onclick: compare,
        },
        icon('compare'),
      ),
      h('button', { class: 'save', disabled: !dirty(), title: `Save these changes into ${preset(pid()).name}`, onclick: save }, 'Save'),
      h(
        'button',
        {
          class: 'icon',
          disabled: idle,
          'aria-label': 'Reset',
          title: dirty() ? 'Discard unsaved changes' : modified() ? `Back to the proposed ${preset(pid()).name}` : 'Nothing to reset',
          onclick: reset,
        },
        icon('reset'),
      ),
      h(
        'button',
        {
          class: 'icon',
          'aria-label': 'Minimise (H)',
          title: 'Minimise (H)',
          onclick: () => {
            state.hidden = true;
            commit();
          },
        },
        icon('hide'),
      ),
    );
  }

  function buildRow(o) {
    const ref = { seg: new Map() };
    ref.label = h('span', { class: 'label', title: o.label }, o.label);
    let control;
    if (o.range) {
      const attrs = { min: o.range.min, max: o.range.max, step: o.range.step ?? 1 };
      ref.range = h('input', { type: 'range', 'aria-label': o.label, ...attrs, oninput: e => setOption(o.id, e.target.value) });
      ref.number = h('input', {
        type: 'number',
        'aria-label': `${o.label} (${unit(o)})`,
        ...attrs,
        oninput: e => {
          const n = Number(e.target.value);
          if (e.target.value !== '' && n >= o.range.min && n <= o.range.max) setOption(o.id, String(n));
        },
        onkeydown: e => e.stopPropagation(),
        onblur: e => (e.target.value = get(o.id)),
      });
      control = [ref.range, ref.number, h('span', { class: 'unit' }, unit(o))];
    } else {
      control = h(
        'div',
        { class: 'seg', role: 'group', 'aria-label': o.label },
        o.values.map(v => {
          const b = h('button', { onclick: () => setOption(o.id, v.id) }, v.label);
          ref.seg.set(v.id, b);
          return b;
        }),
      );
    }
    // State switches have nothing to go back to: no undo.
    ref.undo = o.kind === 'look' && h('button', { class: 'undo', 'aria-label': `Undo ${o.label}`, onclick: () => setOption(o.id, savedOf(state.preset)[o.id] ?? def(o)) }, icon('reset'));
    ref.row = h('div', { class: 'row', 'data-depth': depth(o) || null }, ref.label, h('div', { class: 'control' }, control), ref.undo);
    rows.set(o.id, ref);
    return ref.row;
  }

  function buildBody(list) {
    rows = new Map();
    const looks = list.filter(o => o.kind === 'look' || o.view);
    const states = list.filter(o => o.kind === 'state' && !o.view);
    design = looks.length
      ? h(
          'div',
          { class: 'design' },
          looks.flatMap((o, i) => [o.group && o.group !== looks[i - 1]?.group && h('div', { class: 'group' }, o.group), buildRow(o)]),
        )
      : null;
    return h(
      'div',
      { class: 'body' },
      design,
      states.length > 0 && h('div', { class: 'states' }, h('div', { class: 'group' }, 'State'), states.map(buildRow)),
    );
  }

  function syncBody() {
    design?.toggleAttribute('inert', isBefore() || peek);
    for (const [optionId, ref] of rows) {
      const o = byId.get(optionId);
      // The menu always shows your edits; comparing only changes the page.
      const v = edited(optionId);
      if (o.kind === 'look') {
        const from = savedOf(pid())[optionId] ?? def(o);
        const changed = !isBefore() && v !== from;
        ref.label.toggleAttribute('data-changed', changed);
        ref.undo.toggleAttribute('data-hidden', !changed);
        ref.undo.title = `Back to ${labelOf(o, from)}`;
      } else {
        ref.row.toggleAttribute('inert', isBefore() && !!o.afterOnly);
      }
      for (const [valueId, b] of ref.seg) {
        b.toggleAttribute('data-active', valueId === v);
        b.setAttribute('aria-pressed', String(valueId === v));
      }
      if (ref.range && ref.range.value !== v) ref.range.value = v;
      if (ref.number && shadow.activeElement !== ref.number) ref.number.value = v;
    }
  }

  function render() {
    wrap.setAttribute('data-tone', pageTone());
    if (state.hidden) {
      dock = bodyKey = body = null;
      if (wrap.querySelector('.pill')) return;
      wrap.replaceChildren(
        h(
          'button',
          {
            class: 'pill',
            'aria-label': 'Show prototype switches (H)',
            title: 'Show the switches of this prototype (H)',
            onclick: () => {
              state.hidden = false;
              commit();
            },
          },
          icon('switches'),
        ),
      );
      return;
    }
    const list = all.filter(isShown);
    const key = list.map(o => o.id).join('|');
    if (!dock || !dock.isConnected) {
      dock = h('div', { class: 'dock', role: 'group', 'aria-label': 'Prototype switches' }, h('div'));
      wrap.replaceChildren(dock);
      bodyKey = body = null;
    }
    dock.firstChild.replaceWith(buildBar());
    // Rows are rebuilt only when the set of visible switches changes, and never moved otherwise, so a slider
    // keeps its drag and focus while its value changes.
    if (key !== bodyKey) {
      body?.remove();
      body = list.length ? buildBody(list) : null;
      if (body) dock.append(body);
      bodyKey = key;
    }
    syncBody();
  }

  // ---- placement: a corner of the visual viewport, same size on screen at any pinch-zoom ----
  const vv = window.visualViewport;
  const view = () =>
    vv
      ? { x: vv.offsetLeft, y: vv.offsetTop, w: vv.width, h: vv.height, s: vv.scale }
      : { x: 0, y: 0, w: innerWidth, h: innerHeight, s: 1 };
  let drag = { dx: 0, dy: 0 };
  function place() {
    const v = view();
    const right = state.corner[1] === 'r';
    const bottom = state.corner[0] === 'b';
    const m = MARGIN / v.s;
    const x = (right ? v.x + v.w - m : v.x + m) + drag.dx;
    const y = (bottom ? v.y + v.h - m : v.y + m) + drag.dy;
    host.style.setProperty('--proto-max-w', `${v.w * v.s - MARGIN * 2}px`);
    host.style.setProperty('--proto-max-h', `${v.h * v.s - MARGIN * 2}px`);
    host.style.transform = `translate(${x}px,${y}px) scale(${1 / v.s}) translate(${right ? '-100%' : '0%'},${bottom ? '-100%' : '0%'})`;
  }

  // ---- events ----
  const inDock = node => node === host;
  const realTarget = e => e.composedPath()[0];
  const isField = el => el instanceof Element && !!el.closest('input, textarea, select, [contenteditable]');
  let press = null;

  // Dismiss shield: presses and focus that start in the dock never reach the page's popovers, menus and
  // dialogs, so they stay open while the dock is used. Runs on the window's capture phase, before any library.
  const shield = e => {
    if (!inDock(e.target)) return;
    e.stopPropagation();
    const target = realTarget(e);
    if (isField(target)) return;
    if (e.type === 'mousedown') e.preventDefault(); // keep the page's focus and selection
    if (e.type === 'pointerdown' && e.button === 0) press = { x: e.clientX, y: e.clientY, moved: false };
  };
  const shieldFocusOut = e => {
    if (inDock(e.relatedTarget)) e.stopPropagation();
  };
  const onMove = e => {
    if (!press) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.moved && Math.hypot(dx, dy) < 4) return;
    press.moved = true;
    wrap.setAttribute('data-dragging', '');
    host.style.transition = 'none';
    drag = { dx, dy };
    place();
  };
  const swallowClick = e => {
    e.stopPropagation();
    e.preventDefault();
  };
  const onUp = () => {
    if (!press) return;
    const moved = press.moved;
    press = null;
    if (!moved) return;
    wrap.removeAttribute('data-dragging');
    // The drag ends with a click on whatever was grabbed: drop it.
    window.addEventListener('click', swallowClick, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', swallowClick, true), 0);
    // Snap to the nearest corner: jump there, offset back to where it was dropped, then ease the offset out.
    const v = view();
    const before = host.getBoundingClientRect();
    const cx = before.left + before.width / 2 - v.x;
    const cy = before.top + before.height / 2 - v.y;
    state.corner = (cy > v.h / 2 ? 'b' : 't') + (cx > v.w / 2 ? 'r' : 'l');
    drag = { dx: 0, dy: 0 };
    place();
    const after = host.getBoundingClientRect();
    drag = { dx: before.left - after.left, dy: before.top - after.top };
    place();
    void host.offsetWidth;
    host.style.transition = 'transform 260ms cubic-bezier(0.2, 0.9, 0.3, 1)';
    drag = { dx: 0, dy: 0 };
    place();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  };
  const onKey = e => {
    // A slider keeps focus after a drag and doesn't take letters, so the keys still work on it.
    const target = realTarget(e);
    if ((isField(target) && target.type !== 'range') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'h' || e.key === 'H') {
      state.hidden = !state.hidden;
      commit();
      return;
    }
    if (before && (e.key === 'b' || e.key === 'B')) return select(isBefore() ? state.last : 'before');
    if (e.key === 'c' || e.key === 'C') return compare();
    const p = presets[parseInt(e.key, 10) - 1];
    if (p && presets.length > 1) select(p.id);
  };
  const retone = () => wrap.setAttribute('data-tone', pageTone());

  const shieldTypes = ['pointerdown', 'mousedown', 'touchstart', 'focusin'];
  for (const type of shieldTypes) window.addEventListener(type, shield, true);
  window.addEventListener('focusout', shieldFocusOut, true);
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  window.addEventListener('resize', place);
  vv?.addEventListener('resize', place);
  vv?.addEventListener('scroll', place);
  document.addEventListener('keydown', onKey);
  host.addEventListener('transitionend', () => (host.style.transition = ''));
  const themeWatch = new MutationObserver(retone);
  themeWatch.observe(root, { attributes: true });
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  scheme.addEventListener('change', retone);

  const mount = () => {
    document.body.append(host);
    themeWatch.observe(document.body, { attributes: true });
    place();
    commit();
  };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });

  const api = {
    get,
    getDefault: optionId => (optionId === 'version' ? 'after' : def(byId.get(optionId))),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    destroy() {
      for (const type of shieldTypes) window.removeEventListener(type, shield, true);
      window.removeEventListener('focusout', shieldFocusOut, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('resize', place);
      vv?.removeEventListener('resize', place);
      vv?.removeEventListener('scroll', place);
      document.removeEventListener('keydown', onKey);
      scheme.removeEventListener('change', retone);
      themeWatch.disconnect();
      host.remove();
      root.removeAttribute('data-proto-version');
      for (const o of all) {
        root.removeAttribute(`data-proto-${o.id}`);
        root.style.removeProperty(`--proto-${o.id}`);
      }
      if (registry.get(id) === api) registry.delete(id);
    },
  };
  registry.set(id, api);
  return api;
}
