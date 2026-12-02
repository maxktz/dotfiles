#!/usr/bin/env python3
"""Print the bounding box where two screenshots differ, or "identical".

  diff.py before.png after.png [--crop x0,y0,x1,y1]
"""
import argparse

from PIL import Image, ImageChops

p = argparse.ArgumentParser()
p.add_argument("before")
p.add_argument("after")
p.add_argument("--crop", help="x0,y0,x1,y1 to compare only that region")
a = p.parse_args()
images = [Image.open(path).convert("RGB") for path in (a.before, a.after)]
if a.crop:
    box = tuple(int(v) for v in a.crop.split(","))
    images = [im.crop(box) for im in images]
bbox = ImageChops.difference(*images).getbbox()
print("identical" if bbox is None else f"differs in {bbox}")
