#!/usr/bin/env python3
"""Compose a review-comment card: the comment on top, then Current and Suggested screenshots side by side.

Example:
  compose.py --before before.png --after after.png --crop 1820,300,2940,1000 \
    --location tool-request.tsx:51 --comment-file comment.txt \
    --note "SettingsDescription swapped for Txt body-sm muted." --out review-14.png
"""
import argparse
import textwrap
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

FONTS = [
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/SFNS.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
BG, FG, MUTED, QUOTE = (22, 22, 24), (235, 235, 235), (150, 150, 155), (70, 70, 78)
MARK = (255, 176, 32)
MARGIN, GAP = 48, 40


def font(size: int, bold: bool = False):
    for path in FONTS:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size, index=1 if bold and path.endswith(".ttc") else 0)
            except OSError:
                continue
    return ImageFont.load_default()


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--before", required=True, help="screenshot of the current code")
    p.add_argument("--after", required=True, help="screenshot with the suggested change")
    p.add_argument("--out", required=True)
    p.add_argument("--crop", help="x0,y0,x1,y1 in screenshot pixels, applied to both images")
    p.add_argument("--location", required=True, help="file:line the comment is on")
    comment = p.add_mutually_exclusive_group(required=True)
    comment.add_argument("--comment", help="the review comment, verbatim")
    comment.add_argument("--comment-file", help="file holding the review comment, verbatim")
    p.add_argument("--note", default="", help="one line under the After image saying what was changed")
    p.add_argument("--before-label", default="Current")
    p.add_argument("--after-label", default="With the suggested change")
    p.add_argument("--wrap", type=int, default=105, help="comment wrap width in characters")
    p.add_argument(
        "--highlight",
        action="append",
        default=None,
        help="x0,y0,x1,y1 in crop coordinates to outline on both images (repeatable); "
        "'auto' (default) outlines where the images differ; 'none' turns it off",
    )
    a = p.parse_args()

    text = a.comment if a.comment is not None else Path(a.comment_file).read_text().strip()
    images = [Image.open(path).convert("RGB") for path in (a.before, a.after)]
    if images[0].size != images[1].size:
        raise SystemExit(f"before {images[0].size} and after {images[1].size} differ: capture both at the same viewport and scale")
    if a.crop:
        box = tuple(int(v) for v in a.crop.split(","))
        images = [im.crop(box) for im in images]
    w, h = images[0].size

    # Outline what changed so nobody has to play spot-the-difference.
    boxes = []
    for spec in a.highlight or ["auto"]:
        if spec == "none":
            boxes = []
            break
        if spec == "auto":
            diff = ImageChops.difference(*images).convert("L").point(lambda v: 255 if v > 24 else 0)
            if diff.getbbox():
                boxes.append(diff.getbbox())
        else:
            boxes.append(tuple(int(v) for v in spec.split(",")))
    for im in images:
        draw = ImageDraw.Draw(im)
        for x0, y0, x1, y1 in boxes:
            pad, width_px = max(4, round(w / 280)), max(3, round(w / 400))
            draw.rounded_rectangle(
                (max(0, x0 - pad), max(0, y0 - pad), min(w - 1, x1 + pad), min(h - 1, y1 + pad)),
                radius=pad * 2,
                outline=MARK,
                width=width_px,
            )

    # Text scales with the screenshots, so a wide crop doesn't shrink the comment to a footnote.
    k = max(1.0, w / 1120)
    title_f, body_f, label_f, note_f = font(round(30 * k), True), font(round(34 * k)), font(round(30 * k), True), font(round(28 * k))
    margin, gap = round(MARGIN * k), round(GAP * k)
    width = w * 2 + gap + 2 * margin

    def wrap(text: str, f, max_px: int) -> list[str]:
        out = []
        for para in text.splitlines() or [""]:
            line = ""
            for word in para.split(" "):
                trial = f"{line} {word}".strip()
                if line and f.getlength(trial) > max_px:
                    out.append(line)
                    line = word
                else:
                    line = trial
            out.append(line)
        return out

    lines = wrap(text, body_f, min(width - 2 * margin - round(26 * k), round(a.wrap * 17 * k)))
    note_lines = wrap(a.note, note_f, w) if a.note else []
    line_h, note_h = round(46 * k), round(38 * k)
    quote_top = margin + round(58 * k)
    labels_top = quote_top + len(lines) * line_h + round(40 * k)
    shots_top = labels_top + round(50 * k)
    height = shots_top + h + (round(20 * k) + len(note_lines) * note_h + round(30 * k) if note_lines else round(40 * k))

    card = Image.new("RGB", (width, height), BG)
    d = ImageDraw.Draw(card)
    d.text((margin, margin), f"Comment on {a.location}", fill=MUTED, font=title_f)
    d.rectangle((margin, quote_top - round(6 * k), margin + round(6 * k), quote_top + len(lines) * line_h), fill=QUOTE)
    for i, line in enumerate(lines):
        d.text((margin + round(26 * k), quote_top + i * line_h), line, fill=FG, font=body_f)
    right = margin + w + gap
    d.text((margin, labels_top), a.before_label, fill=FG, font=label_f)
    d.text((right, labels_top), a.after_label, fill=FG, font=label_f)
    card.paste(images[0], (margin, shots_top))
    card.paste(images[1], (right, shots_top))
    for i, line in enumerate(note_lines):
        d.text((right, shots_top + h + round(20 * k) + i * note_h), line, fill=MUTED, font=note_f)
    card.save(a.out)
    print(a.out)


if __name__ == "__main__":
    main()
