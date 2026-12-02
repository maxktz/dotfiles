# zmk

The Corne Choc BT's keymap, edited over Bluetooth the way ZMK Studio does it, with the layout kept in
[`corne.keymap.json`](corne.keymap.json). No firmware builds: changes go live and are saved on the keyboard.

```sh
zmk pull                          # keyboard -> file (after editing in ZMK Studio)
zmk push [--dry-run]              # file -> keyboard, saved there
zmk set Number Z '&none'          # one key: layer (name or index), key, binding
zmk set SYMBOL r2c3 '&kp LS(N1)'  # key as row/column, or a position number
zmk show [layer]                  # print the file
zmk behaviors                     # what can be bound, and how to write it
```

- Keys are named by what the base layer has there (`Z`, `SPACE`), `rNcM`, or a position (0-based).
- Bindings use ZMK's spelling: `&kp A`, `&kp LC(Z)`, `&mt LCTRL ESC`, `&mo NUMBER`, `&bt SELECT_PROFILE 0`,
  `&trans`, `&none`. Key names are in [`keys.ts`](keys.ts).
- The keyboard must be unlocked for Studio access: the tool asks for Lower + B (and shows a notification)
  when it is locked. It stays unlocked for a while after that.
- Close ZMK Studio while using it. Only bindings the firmware already has can be set (no new combos or macros).
- After a push the file is rewritten in the keyboard's own spelling, so `git diff` shows what changed.

How it works: [`ble/main.swift`](ble/main.swift) (`zmk-ble`) finds the keyboard among the Mac's connected
Bluetooth devices and pipes bytes to ZMK Studio's RPC characteristic; [`zmk.ts`](zmk.ts) speaks the Studio
protocol over that pipe with `@zmkfirmware/zmk-studio-ts-client`. `bin/zmk` builds the bridge and installs
packages on first run. The bridge re-launches itself with macOS "responsibility" disclaimed, so Bluetooth
permission belongs to `zmk-ble` instead of whatever app started it.
