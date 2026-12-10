#!/usr/bin/env python3
"""把多張截圖拼成對照圖。
用法：sheet.py out.png [--h MAXH] [--scale S] [--cols N] [--title TEXT] [--label TEXT]... img1 img2 ..."""
import sys
from PIL import Image, ImageDraw, ImageFont
args = sys.argv[1:]
out = args.pop(0)
maxh = None; labels = []; imgs = []; gap = 28; bg = (232, 235, 239); scale = 1.0; cols = None; title = None; fsize = 30
while args:
    a = args.pop(0)
    if a == '--h': maxh = int(args.pop(0))
    elif a == '--label': labels.append(args.pop(0))
    elif a == '--gap': gap = int(args.pop(0))
    elif a == '--scale': scale = float(args.pop(0))
    elif a == '--cols': cols = int(args.pop(0))
    elif a == '--title': title = args.pop(0)
    elif a == '--font': fsize = int(args.pop(0))
    else: imgs.append(a)
def font(sz):
    for fp, idx in [('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', 3), ('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 3)]:
        try: return ImageFont.truetype(fp, sz, index=idx)
        except Exception: pass
    return ImageFont.load_default()
ims = []
for p in imgs:
    im = Image.open(p).convert('RGB')
    if maxh and im.height > maxh: im = im.crop((0, 0, im.width, maxh))
    if scale != 1.0: im = im.resize((round(im.width*scale), round(im.height*scale)), Image.LANCZOS)
    ims.append(im)
cols = cols or len(ims)
rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]
lab_h = round(fsize*1.9) if labels else 0
title_h = round(fsize*2.6) if title else 0
W = max(sum(i.width for i in r) + gap*(len(r)+1) for r in rows)
H = title_h + sum(max(i.height for i in r) + lab_h + gap for r in rows) + gap
sheet = Image.new('RGB', (W, H), bg)
d = ImageDraw.Draw(sheet)
if title: d.text((gap, gap), title, fill=(15, 20, 28), font=font(round(fsize*1.35)))
y = title_h + gap; k = 0
f = font(fsize)
for r in rows:
    x = gap
    for im in r:
        if labels and k < len(labels): d.text((x + 2, y), labels[k], fill=(30, 36, 46), font=f)
        d.rectangle([x-1, y+lab_h-1, x+im.width, y+lab_h+im.height], outline=(190, 196, 204))
        sheet.paste(im, (x, y + lab_h))
        x += im.width + gap; k += 1
    y += max(i.height for i in r) + lab_h + gap
sheet.save(out, optimize=True)
print('sheet', out, sheet.size)
