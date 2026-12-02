// HID usage names, as ZMK keymaps spell them. A Studio binding parameter for a key is
// (modifiers << 24) | (usage page << 16) | usage id.

const KEYBOARD: Record<number, string> = {};
const CONSUMER: Record<number, string> = {};

"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((c, i) => (KEYBOARD[0x04 + i] = c));
"1234567890".split("").forEach((c, i) => (KEYBOARD[0x1e + i] = "N" + c));
for (let i = 1; i <= 12; i++) KEYBOARD[0x39 + i] = "F" + i;
for (let i = 13; i <= 24; i++) KEYBOARD[0x68 + i - 13] = "F" + i;

Object.assign(KEYBOARD, {
  0x28: "RET", 0x29: "ESC", 0x2a: "BSPC", 0x2b: "TAB", 0x2c: "SPACE", 0x2d: "MINUS", 0x2e: "EQUAL",
  0x2f: "LBKT", 0x30: "RBKT", 0x31: "BSLH", 0x32: "NUHS", 0x33: "SEMI", 0x34: "SQT", 0x35: "GRAVE",
  0x36: "COMMA", 0x37: "DOT", 0x38: "FSLH", 0x39: "CAPS", 0x46: "PSCRN", 0x47: "SLCK", 0x48: "PAUSE_BREAK",
  0x49: "INS", 0x4a: "HOME", 0x4b: "PG_UP", 0x4c: "DEL", 0x4d: "END", 0x4e: "PG_DN",
  0x4f: "RIGHT", 0x50: "LEFT", 0x51: "DOWN", 0x52: "UP", 0x53: "KP_NUM",
  0x54: "KP_SLASH", 0x55: "KP_MULTIPLY", 0x56: "KP_MINUS", 0x57: "KP_PLUS", 0x58: "KP_ENTER",
  0x59: "KP_N1", 0x5a: "KP_N2", 0x5b: "KP_N3", 0x5c: "KP_N4", 0x5d: "KP_N5", 0x5e: "KP_N6",
  0x5f: "KP_N7", 0x60: "KP_N8", 0x61: "KP_N9", 0x62: "KP_N0", 0x63: "KP_DOT", 0x64: "NUBS",
  0x65: "K_APP", 0x67: "KP_EQUAL", 0x7f: "K_MUTE", 0x80: "K_VOL_UP", 0x81: "K_VOL_DN",
  0xe0: "LCTRL", 0xe1: "LSHFT", 0xe2: "LALT", 0xe3: "LGUI", 0xe4: "RCTRL", 0xe5: "RSHFT", 0xe6: "RALT", 0xe7: "RGUI",
});

Object.assign(CONSUMER, {
  0x30: "C_POWER", 0x32: "C_SLEEP", 0x40: "C_MENU", 0x6f: "C_BRI_UP", 0x70: "C_BRI_DN", 0x73: "C_BRI_MIN", 0x74: "C_BRI_MAX",
  0xb0: "C_PLAY", 0xb1: "C_PAUSE", 0xb3: "C_FF", 0xb4: "C_RW", 0xb5: "C_NEXT", 0xb6: "C_PREV", 0xb7: "C_STOP",
  0xb8: "C_EJECT", 0xcd: "C_PP", 0xe2: "C_MUTE", 0xe9: "C_VOL_UP", 0xea: "C_VOL_DN",
  0x183: "C_AL_MEDIA", 0x18a: "C_AL_MAIL", 0x192: "C_AL_CALC", 0x194: "C_AL_FILES", 0x221: "C_AC_SEARCH",
  0x223: "C_AC_HOME", 0x224: "C_AC_BACK", 0x225: "C_AC_FORWARD", 0x227: "C_AC_REFRESH", 0x29f: "C_AC_DESKTOP_SHOW_ALL_WINDOWS",
  0x2a2: "C_AC_DESKTOP_SHOW_ALL_APPLICATIONS",
});

// Common aliases accepted when writing (ZMK has many spellings for the same key).
const ALIASES: Record<string, string> = {
  ENTER: "RET", RETURN: "RET", ESCAPE: "ESC", BACKSPACE: "BSPC", SPC: "SPACE", DELETE: "DEL",
  LEFT_ARROW: "LEFT", RIGHT_ARROW: "RIGHT", UP_ARROW: "UP", DOWN_ARROW: "DOWN", PGUP: "PG_UP", PGDN: "PG_DN",
  SEMICOLON: "SEMI", SQUOTE: "SQT", APOS: "SQT", SINGLE_QUOTE: "SQT", COMMA: "COMMA", PERIOD: "DOT", SLASH: "FSLH",
  BACKSLASH: "BSLH", LBRC: "LBKT", RBRC: "RBKT", EQL: "EQUAL", GRV: "GRAVE",
  LCTL: "LCTRL", LSFT: "LSHFT", RCTL: "RCTRL", RSFT: "RSHFT", LCMD: "LGUI", RCMD: "RGUI", LOPT: "LALT", ROPT: "RALT",
  LEFT_COMMAND: "LGUI", RIGHT_COMMAND: "RGUI", LEFT_SHIFT: "LSHFT", RIGHT_SHIFT: "RSHFT",
  LEFT_CONTROL: "LCTRL", RIGHT_CONTROL: "RCTRL", LEFT_ALT: "LALT", RIGHT_ALT: "RALT",
  C_PLAY_PAUSE: "C_PP", C_VOLUME_UP: "C_VOL_UP", C_VOLUME_DOWN: "C_VOL_DN", C_NEXT_TRACK: "C_NEXT", C_PREV_TRACK: "C_PREV",
  C_BRIGHTNESS_INC: "C_BRI_UP", C_BRIGHTNESS_DEC: "C_BRI_DN",
};
for (let i = 0; i <= 9; i++) ALIASES[String(i)] = "N" + i;

const MODS: [string, number][] = [
  ["LC", 0x01], ["LS", 0x02], ["LA", 0x04], ["LG", 0x08], ["RC", 0x10], ["RS", 0x20], ["RA", 0x40], ["RG", 0x80],
];

export function keyName(value: number): string {
  const mods = (value >>> 24) & 0xff;
  const page = (value >>> 16) & 0xff;
  const id = value & 0xffff;
  let name = page === 7 ? KEYBOARD[id] : page === 0x0c ? CONSUMER[id] : undefined;
  name ??= `0x${((page << 16) | id).toString(16)}`;
  for (const [m, bit] of [...MODS].reverse()) if (mods & bit) name = `${m}(${name})`;
  return name;
}

const BY_NAME: Record<string, number> = {};
for (const [id, n] of Object.entries(KEYBOARD)) BY_NAME[n] = (7 << 16) | Number(id);
for (const [id, n] of Object.entries(CONSUMER)) BY_NAME[n] = (0x0c << 16) | Number(id);

export function keyValue(text: string): number {
  const t = text.trim().toUpperCase();
  const m = t.match(/^([LR][CSAG])\((.*)\)$/);
  if (m) {
    const bit = MODS.find(([n]) => n === m[1])![1];
    return (keyValue(m[2]) | (bit << 24)) >>> 0;
  }
  if (/^0X[0-9A-F]+$/.test(t)) return parseInt(t, 16);
  const v = BY_NAME[ALIASES[t] ?? t];
  if (v === undefined) throw new Error(`unknown key "${text}"`);
  return v;
}
