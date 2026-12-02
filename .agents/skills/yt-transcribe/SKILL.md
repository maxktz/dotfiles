---
name: yt-transcribe
description: Get the transcript of a YouTube video from its captions with yt-dlp. Use when the user shares a YouTube link and wants a summary, notes, quotes, or the transcript itself, or wants to ingest/archive a video source.
---

# yt-transcribe

Guidance, not a rigid script. Adapt if something below stops working.

## Default path

Work in the scratchpad (or a temp dir). One yt-dlp call gets captions and metadata, with no cookies:

```bash
yt-dlp --no-warnings --skip-download --write-info-json \
  --write-subs --write-auto-subs --sub-langs "en,en-orig,en-US,en-GB,en-en" --sub-format json3 \
  -o "$DIR/%(id)s.%(ext)s" "<url>"
```

- Keep `--sub-langs` explicit. `en.*` also matches auto-translated tracks (`en-de`, ...) and
  triggers HTTP 429s. For other languages, swap the codes (e.g. `ru,ru-orig`).
- Prefer a manual track (`<id>.en.json3` when the info JSON lists `en` under `subtitles`) over
  `en-orig` (auto). Auto captions: treat names, numbers, and exact quotes as approximate.
- Useful info JSON fields: `title`, `channel`, `upload_date`, `duration_string`, `chapters`, `description`.

Convert json3 to text with a timestamp roughly every minute:

```bash
python3 - "$DIR/<id>.en-orig.json3" > "$DIR/<id>.txt" <<'EOF'
import json, sys
last = -60
for e in json.load(open(sys.argv[1]))["events"]:
    t = "".join(s.get("utf8", "") for s in e.get("segs") or []).strip()
    if not t: continue
    s = e.get("tStartMs", 0) // 1000
    if s - last >= 60:
        print(f"\n[{s//3600}:{s//60%60:02}:{s%60:02}]", end=" "); last = s
    print(t.replace("\n", " "), end=" ")
print()
EOF
```

Long videos produce long files. Read them in chunks; don't dump them into chat.

## If it fails

Try in roughly this order:

1. **JS challenge / "page needs to be reloaded" / missing formats or subs** → yt-dlp is probably
   stale. Update it, then retry: `pip3 install -U "yt-dlp[default,curl-cffi]"`.
2. **Sign-in / bot check / age-restricted / members-only** → retry with the user's Helium cookies:
   `--cookies-from-browser "chromium:$HOME/Library/Application Support/net.imput.helium/Default"`.
   This triggers a macOS keychain prompt for every yt-dlp call, so use it only when needed and in
   as few calls as possible.
3. **Still blocked** → try another client: `--extractor-args "youtube:player_client=web_safari"`
   (or `mweb`, `tv`).

If all of that fails or the video has no captions, tell the user what you tried and ask how to proceed.

## Saving as a source

If the user wants it saved, add frontmatter with the source facts (title, url, creator,
published, duration, captions manual/auto) plus whatever the destination's conventions
need. Don't invent tags.
