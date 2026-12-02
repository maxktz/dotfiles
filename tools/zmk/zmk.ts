// zmk: read and change a ZMK keyboard's keymap over Bluetooth, the way ZMK Studio does, with the
// layout kept as a file in dotfiles (corne.keymap.json next to this script). See README.md.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable, Writable } from "node:stream";
import { call_rpc, create_rpc_connection } from "@zmkfirmware/zmk-studio-ts-client";
import type { GetBehaviorDetailsResponse, BehaviorParameterValueDescription } from "@zmkfirmware/zmk-studio-ts-client/behaviors";
import type { BehaviorBinding, Keymap } from "@zmkfirmware/zmk-studio-ts-client/keymap";
import { keyName, keyValue } from "./keys";

const DIR = dirname(new URL(import.meta.url).pathname);
const FILE = process.env.ZMK_KEYMAP ?? join(DIR, "corne.keymap.json");
const BRIDGE = join(DIR, "ble", "zmk-ble");

// ZMK's own short names for the behaviors Studio lists by display name.
const CODES: Record<string, string> = {
  "Key Press": "kp", "Mod-Tap": "mt", "Layer-Tap": "lt", "Momentary Layer": "mo", "Toggle Layer": "tog",
  "To Layer": "to", "Transparent": "trans", "None": "none", "Bluetooth": "bt", "Output Selection": "out",
  "Reset": "sys_reset", "Bootloader": "bootloader", "Key Toggle": "kt", "Sticky Key": "sk", "Sticky Layer": "sl",
  "Caps Word": "caps_word", "Key Repeat": "key_repeat", "Grave/Escape": "gresc", "Mouse Key Press": "mkp",
  "External Power": "ext_power", "Studio Unlock": "studio_unlock", "Soft Off": "soft_off",
  "Mouse Move": "mmv", "Mouse Scroll": "msc", "RGB Underglow": "rgb_ug", "Backlight": "bl",
};
const code = (displayName: string) =>
  CODES[displayName] ?? displayName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const constName = (name: string) => name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
const layerToken = (name: string, i: number) => (/^[A-Za-z][\w-]*$/.test(name) ? name : String(i));

// ---------- connection ----------

type Rpc = (req: any) => Promise<any>;

async function connect(): Promise<{ rpc: Rpc; close: () => void }> {
  if (!existsSync(BRIDGE)) throw new Error(`missing ${BRIDGE}; build it with ${join(DIR, "ble", "build")}`);
  const child = spawn(BRIDGE, process.env.ZMK_DEVICE ? [process.env.ZMK_DEVICE] : [], { stdio: ["pipe", "pipe", "pipe"] });
  let err = "";
  await new Promise<void>((resolve, reject) => {
    child.stderr.on("data", (d) => {
      err += d;
      if (err.includes("ready")) resolve();
    });
    child.on("exit", () => reject(new Error((err.match(/error: .*/)?.[0] ?? `Bluetooth bridge exited: ${err.trim()}`))));
    setTimeout(() => reject(new Error("timed out connecting to the keyboard (is it on and connected to this Mac?)")), 20000);
  });
  const conn = create_rpc_connection({
    label: "ble",
    abortController: new AbortController(),
    readable: Readable.toWeb(child.stdout) as ReadableStream<Uint8Array>,
    writable: Writable.toWeb(child.stdin) as WritableStream<Uint8Array>,
  });
  const rpc: Rpc = async (req) => {
    const r = await Promise.race([
      call_rpc(conn, req),
      new Promise((_, rej) => setTimeout(() => rej(new Error("keyboard didn't answer in 10 s")), 10000)),
    ]);
    return r;
  };
  return { rpc, close: () => child.stdin.end() };
}

async function unlocked(rpc: Rpc) {
  const locked = async () => (await rpc({ core: { getLockState: true } })).core.getLockState !== 1;
  if (!(await locked())) return;
  console.error("Keyboard is locked: press Lower + B on the Corne to unlock (waiting up to 2 min)...");
  spawn("osascript", ["-e", 'display notification "Press Lower + B to unlock the keyboard" with title "zmk"'], { stdio: "ignore" });
  for (const deadline = Date.now() + 120000; Date.now() < deadline; ) {
    await new Promise((r) => setTimeout(r, 1000));
    if (!(await locked())) return;
  }
  throw new Error("still locked after 2 min; gave up");
}

// ---------- behaviors and bindings as text ----------

type Behaviors = Map<number, GetBehaviorDetailsResponse>;

async function behaviors(rpc: Rpc): Promise<Behaviors> {
  const ids: number[] = (await rpc({ behaviors: { listAllBehaviors: true } })).behaviors.listAllBehaviors.behaviors;
  const out: Behaviors = new Map();
  for (const id of ids) out.set(id, (await rpc({ behaviors: { getBehaviorDetails: { behaviorId: id } } })).behaviors.getBehaviorDetails);
  return out;
}

function paramText(d: BehaviorParameterValueDescription, v: number, km: Keymap): string | undefined {
  if (d.nil) return v === 0 ? "" : undefined;
  if (d.constant !== undefined) return d.constant === v ? constName(d.name) : undefined;
  if (d.range) return v >= d.range.min && v <= d.range.max ? String(v) : undefined;
  if (d.hidUsage) return keyName(v);
  if (d.layerId) {
    const i = km.layers.findIndex((l) => l.id === v);
    return i < 0 ? undefined : layerToken(km.layers[i].name, i);
  }
  return undefined;
}

function paramValue(d: BehaviorParameterValueDescription, t: string | undefined, km: Keymap): number | undefined {
  if (d.nil) return t === undefined ? 0 : undefined;
  if (t === undefined) return undefined;
  if (d.constant !== undefined) return constName(d.name) === t.toUpperCase() || String(d.constant) === t ? d.constant : undefined;
  if (d.range) {
    const n = Number(t);
    return Number.isInteger(n) && n >= d.range.min && n <= d.range.max ? n : undefined;
  }
  if (d.hidUsage) {
    try { return keyValue(t); } catch { return undefined; }
  }
  if (d.layerId) {
    const i = km.layers.findIndex((l, i) => l.name.toLowerCase() === t.toLowerCase() || String(i) === t);
    return i < 0 ? undefined : km.layers[i].id;
  }
  return undefined;
}

function bindingText(b: BehaviorBinding, bs: Behaviors, km: Keymap): string {
  const beh = bs.get(b.behaviorId);
  if (!beh) return `&unknown_${b.behaviorId} ${b.param1} ${b.param2}`;
  const head = "&" + code(beh.displayName);
  if (!beh.metadata.length) return head;
  for (const set of beh.metadata) {
    const p1 = set.param1.length ? set.param1.map((d) => paramText(d, b.param1, km)).find((x) => x !== undefined) : b.param1 === 0 ? "" : undefined;
    if (p1 === undefined) continue;
    const p2 = set.param2.length ? set.param2.map((d) => paramText(d, b.param2, km)).find((x) => x !== undefined) : b.param2 === 0 ? "" : undefined;
    if (p2 === undefined) continue;
    return [head, p1, p2].filter(Boolean).join(" ");
  }
  return `${head} ${b.param1} ${b.param2}`;
}

function parseBinding(text: string, bs: Behaviors, km: Keymap): BehaviorBinding {
  const [head, ...args] = text.trim().split(/\s+/);
  const want = head.replace(/^&/, "").toLowerCase();
  const found = [...bs.values()].find((b) => code(b.displayName) === want || b.displayName.toLowerCase() === want);
  if (!found) throw new Error(`unknown behavior "${head}" (see: zmk behaviors)`);
  if (/^unknown_\d+$/.test(want) || (args.length && args.every((a) => /^\d+$/.test(a)) && !found.metadata.length)) {
    return { behaviorId: found.id, param1: Number(args[0] ?? 0), param2: Number(args[1] ?? 0) };
  }
  const sets = found.metadata.length ? found.metadata : [{ param1: [], param2: [] }];
  for (const set of sets) {
    const p1 = set.param1.length ? set.param1.map((d) => paramValue(d, args[0], km)).find((x) => x !== undefined) : args[0] === undefined ? 0 : undefined;
    if (p1 === undefined) continue;
    const rest = set.param1.length ? args[1] : args[0];
    const p2 = set.param2.length ? set.param2.map((d) => paramValue(d, rest, km)).find((x) => x !== undefined) : rest === undefined ? 0 : undefined;
    if (p2 === undefined) continue;
    if ((set.param1.length ? 1 : 0) + (set.param2.length ? 1 : 0) < args.length) continue;
    return { behaviorId: found.id, param1: p1, param2: p2 };
  }
  // Raw numbers always work: &kp 458756
  if (args.every((a) => /^\d+$/.test(a))) return { behaviorId: found.id, param1: Number(args[0] ?? 0), param2: Number(args[1] ?? 0) };
  throw new Error(`can't read "${text}" for ${found.displayName} (see: zmk behaviors)`);
}

// ---------- the file ----------

type Layer = { name: string; rows: string[][] };
type KeymapFile = { keyboard: string; layers: Layer[] };

async function rowSizes(rpc: Rpc, n: number): Promise<number[]> {
  // A new row starts where a key sits left of the previous one (keys are listed row by row).
  const pl = (await rpc({ keymap: { getPhysicalLayouts: true } })).keymap.getPhysicalLayouts;
  const keys = pl?.layouts?.[pl.activeLayoutIndex]?.keys ?? [];
  if (keys.length !== n) return [n];
  const sizes: number[] = [];
  keys.forEach((k: any, i: number) => {
    if (i === 0 || k.x < keys[i - 1].x) sizes.push(0);
    sizes[sizes.length - 1]++;
  });
  return sizes;
}

function chunk<T>(xs: T[], sizes: number[]): T[][] {
  let i = 0;
  return sizes.map((s) => xs.slice(i, (i += s)));
}

function format(f: KeymapFile): string {
  const q = (s: string) => JSON.stringify(s);
  const width = Math.max(...f.layers.flatMap((l) => l.rows.flat().map((s) => q(s).length)));
  const layers = f.layers.map((l) => {
    const rows = l.rows.map((r) => {
      const half = Math.ceil(r.length / 2);
      const cells = r.map((s, i) => (q(s) + (i < r.length - 1 ? "," : "")).padEnd(width + 1) + (i === half - 1 && r.length > 1 ? "   " : ""));
      return "        [" + cells.join(" ").trimEnd() + "]";
    });
    return `    {\n      "name": ${q(l.name)},\n      "rows": [\n${rows.join(",\n")}\n      ]\n    }`;
  });
  return `{\n  "keyboard": ${q(f.keyboard)},\n  "layers": [\n${layers.join(",\n")}\n  ]\n}\n`;
}

const readFile = (): KeymapFile => JSON.parse(readFileSync(FILE, "utf8"));

async function snapshot(rpc: Rpc) {
  const km: Keymap = (await rpc({ keymap: { getKeymap: true } })).keymap.getKeymap;
  const bs = await behaviors(rpc);
  const name = (await rpc({ core: { getDeviceInfo: true } })).core.getDeviceInfo.name;
  const sizes = await rowSizes(rpc, km.layers[0]?.bindings.length ?? 0);
  const file: KeymapFile = {
    keyboard: name,
    layers: km.layers.map((l) => ({ name: l.name, rows: chunk(l.bindings.map((b) => bindingText(b, bs, km)), sizes) })),
  };
  return { km, bs, file };
}

// ---------- commands ----------

async function withKeyboard<T>(fn: (rpc: Rpc) => Promise<T>): Promise<T> {
  // The first request sometimes gets no answer (a lost indication right after connecting): reconnect and retry.
  let link = await connect();
  for (let attempt = 1; ; attempt++) {
    try {
      await link.rpc({ core: { getLockState: true } });
      break;
    } catch (e) {
      link.close();
      if (attempt === 3) throw e;
      link = await connect();
    }
  }
  const { rpc, close } = link;
  try {
    await unlocked(rpc);
    return await fn(rpc);
  } finally {
    close();
  }
}

async function pull() {
  await withKeyboard(async (rpc) => {
    const { file } = await snapshot(rpc);
    writeFileSync(FILE, format(file));
    console.log(`wrote ${FILE} (${file.layers.length} layers)`);
  });
}

async function push(dryRun: boolean) {
  const want = readFile();
  await withKeyboard(async (rpc) => {
    const { km, bs, file: have } = await snapshot(rpc);
    if (want.layers.length !== km.layers.length) throw new Error(`file has ${want.layers.length} layers, keyboard has ${km.layers.length}; add or remove layers in ZMK Studio, then zmk pull`);
    const changes: { layer: number; pos: number; from: string; to: string; binding: BehaviorBinding }[] = [];
    for (const [li, layer] of want.layers.entries()) {
      const keys = layer.rows.flat();
      const current = have.layers[li].rows.flat();
      if (keys.length !== current.length) throw new Error(`layer ${layer.name}: ${keys.length} keys in the file, ${current.length} on the keyboard`);
      if (layer.name !== km.layers[li].name) {
        if (!dryRun) await rpc({ keymap: { setLayerProps: { layerId: km.layers[li].id, name: layer.name } } });
        console.log(`layer ${li}: rename ${km.layers[li].name} -> ${layer.name}`);
      }
      keys.forEach((text, pos) => {
        const binding = parseBinding(text, bs, km);
        const old = km.layers[li].bindings[pos];
        if (old.behaviorId !== binding.behaviorId || old.param1 !== binding.param1 || old.param2 !== binding.param2) {
          changes.push({ layer: li, pos, from: current[pos], to: text, binding });
        }
      });
    }
    for (const c of changes) {
      console.log(`${want.layers[c.layer].name} key ${c.pos}: ${c.from} -> ${c.to}`);
      if (dryRun) continue;
      const r = (await rpc({ keymap: { setLayerBinding: { layerId: km.layers[c.layer].id, keyPosition: c.pos, binding: c.binding } } })).keymap.setLayerBinding;
      if (r !== 0) throw new Error(`keyboard refused ${c.to} (code ${r})`);
    }
    if (dryRun) return console.log(changes.length ? "(dry run, nothing changed)" : "no changes");
    const unsaved = (await rpc({ keymap: { checkUnsavedChanges: true } })).keymap.checkUnsavedChanges;
    if (unsaved) {
      const s = (await rpc({ keymap: { saveChanges: true } })).keymap.saveChanges;
      if (!s?.ok) throw new Error(`save failed (code ${s?.err})`);
    }
    console.log(changes.length ? "saved on the keyboard" : "no changes");
    // Re-read so the file is in the keyboard's own spelling.
    writeFileSync(FILE, format((await snapshot(rpc)).file));
  });
}

function findKey(f: KeymapFile, layerArg: string, keyArg: string): [number, number] {
  const li = f.layers.findIndex((l, i) => l.name.toLowerCase() === layerArg.toLowerCase() || String(i) === layerArg);
  if (li < 0) throw new Error(`no layer "${layerArg}" (layers: ${f.layers.map((l) => l.name).join(", ")})`);
  let pos: number;
  const rc = keyArg.match(/^r(\d+)c(\d+)$/i);
  if (/^\d+$/.test(keyArg)) pos = Number(keyArg);
  else if (rc) {
    const rows = f.layers[li].rows;
    pos = rows.slice(0, Number(rc[1]) - 1).reduce((a, r) => a + r.length, 0) + Number(rc[2]) - 1;
  } else {
    // A key named by what the base layer has there: "Z", "SPACE", "&mo 1".
    const base = f.layers[0].rows.flat();
    const t = keyArg.toUpperCase();
    pos = base.findIndex((b) => b.toUpperCase() === t || b.toUpperCase().split(/\s+/).slice(1).includes(t) || b.toUpperCase().split(/\s+/).pop() === t);
    if (pos < 0) throw new Error(`no key "${keyArg}" on ${f.layers[0].name}; use a position number or rNcM`);
  }
  if (pos < 0 || pos >= f.layers[li].rows.flat().length) throw new Error(`key ${keyArg} is out of range`);
  return [li, pos];
}

function setInFile(f: KeymapFile, li: number, pos: number, text: string) {
  let i = pos;
  for (const row of f.layers[li].rows) {
    if (i < row.length) return void (row[i] = text);
    i -= row.length;
  }
}

function show(layerArg?: string) {
  const f = readFile();
  const layers = layerArg ? [f.layers[findKey(f, layerArg, "0")[0]]] : f.layers;
  for (const l of layers) {
    console.log(`== ${l.name}`);
    const w = Math.max(...l.rows.flat().map((s) => s.length));
    for (const r of l.rows) {
      const half = Math.ceil(r.length / 2);
      console.log(r.map((s, i) => s.padEnd(w) + (i === half - 1 ? "  |" : "")).join(" "));
    }
  }
}

const HELP = `zmk: the Corne's keymap, over Bluetooth (like ZMK Studio), kept in ${FILE}

  zmk pull                       read the keyboard's keymap into the file
  zmk push [--dry-run]           make the keyboard match the file, and save it there
  zmk set <layer> <key> <binding...>   change one key in the file and push it
                                 <layer>: name or index; <key>: position number, rNcM (row, column),
                                 or the base layer's key there (Z, SPACE)
                                 e.g. zmk set Number Z '&none'    zmk set 1 r3c2 '&kp LC(Z)'
  zmk show [layer]               print the file's layers
  zmk behaviors                  what the keyboard can bind (and how to write each)

Writes need the keyboard unlocked: press Lower + B when asked. Close ZMK Studio first.
Env: ZMK_DEVICE (part of the keyboard's Bluetooth name), ZMK_KEYMAP (another file).`;

const [cmd, ...args] = process.argv.slice(2);
try {
  if (cmd === "pull") await pull();
  else if (cmd === "push") await push(args.includes("--dry-run") || args.includes("-n"));
  else if (cmd === "set") {
    if (args.length < 3) throw new Error("usage: zmk set <layer> <key> <binding...>");
    const f = readFile();
    const [li, pos] = findKey(f, args[0], args[1]);
    const text = args.slice(2).join(" ");
    setInFile(f, li, pos, text.startsWith("&") ? text : "&" + text);
    writeFileSync(FILE, format(f));
    await push(false);
  } else if (cmd === "show") show(args[0]);
  else if (cmd === "behaviors") {
    await withKeyboard(async (rpc) => {
      for (const b of (await behaviors(rpc)).values()) {
        const sets = b.metadata.map((s) =>
          [s.param1, s.param2].map((ps) => ps.map((d) => (d.constant !== undefined ? constName(d.name) : d.range ? `${d.range.min}-${d.range.max}` : d.hidUsage ? "KEY" : d.layerId ? "LAYER" : d.nil ? "" : d.name)).filter(Boolean).join("|")).filter(Boolean).join(" "),
        );
        console.log(`&${code(b.displayName)}`.padEnd(16), b.displayName.padEnd(18), sets.filter(Boolean).join("  /  "));
      }
    });
  } else {
    console.log(HELP);
    if (cmd && cmd !== "help" && cmd !== "-h" && cmd !== "--help") process.exit(2);
  }
  process.exit(0);
} catch (e: any) {
  console.error("zmk: " + (e?.message ?? e));
  process.exit(1);
}
