# A contact sheet of a model's strip, its colour parts tinted, on grass, scaled up, with each frame's name under it.
#   python3 -I sheet.py <sprites dir> <model> <out.png> [--color #e0623e] [--scale 2] [--frames stage0,idle,…]
import sys, json, os
from PIL import Image, ImageDraw

args, opt, it = [], {}, iter(sys.argv[1:])
for a in it:
    if a.startswith('--'):
        opt[a[2:]] = next(it)
    else:
        args.append(a)
d, name, out = args
meta = json.load(open(os.path.join(d, f'{name}.json')))
base = Image.open(os.path.join(d, f'{name}.png')).convert('RGBA')
tint = Image.open(os.path.join(d, f'{name}-tint.png')).convert('RGBA')
color = tuple(int(opt.get('color', '#e0623e')[i:i + 2], 16) for i in (1, 3, 5))
k = int(opt.get('scale', 2))
want = opt['frames'].split(',') if 'frames' in opt else meta['frames']
w, h = meta['w'], meta['h']
sheet = Image.new('RGBA', (len(want) * (w + 8) * k, (h + 14) * k), (95, 154, 60, 255))
draw = ImageDraw.Draw(sheet)
for i, f in enumerate(want):
    j = meta['frames'].index(f)
    cell = base.crop((j * w, 0, (j + 1) * w, h))
    t = tint.crop((j * w, 0, (j + 1) * w, h))
    px, tp = cell.load(), t.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = tp[x, y]
            if a:
                px[x, y] = (r * color[0] // 255, g * color[1] // 255, b * color[2] // 255, 255)
    cell = cell.resize((w * k, h * k), Image.NEAREST)
    sheet.alpha_composite(cell, (i * (w + 8) * k, 0))
    draw.text((i * (w + 8) * k + 4, h * k + 2), f, fill=(255, 255, 255, 255))
sheet.save(out)
