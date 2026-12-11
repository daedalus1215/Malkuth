# Turns render.py's frames into the park theme's pixel-art strips.
#   python3 -I post.py <raw dir> <out dir> [model …] [--inline]
# With no models named, every one in the raw dir. Writes <out>/<name>.png, <name>-tint.png and <name>.json (its
# frames, anchor and its model's META), then sprites.json: every <name>.json in <out> together, which is what the page
# loads. (So models rendered on different boxes, or in different branches, each bring their own files, and
# sprites.json is put together again after: `python3 -I post.py --index <out>`.) --inline also writes sprites.js, the
# same with the pictures inlined, for test.html to open from disk.
# - frames are rendered at SS x the final size (raw/ss.txt); each final pixel is worked out from the SS x SS block
#   under it: solid when enough of the block is covered (so thin poles and rims stay unbroken), coloured with the
#   average of the covered part (so lines inside a sprite get in-between shades, as hand anti-aliasing does), while
#   the outer edge stays hard;
# - a palette per subject (a median cut over its frames), no dithering;
# - the remap parts become a grey ramp, written to a second "tint" strip the page colours at runtime;
# - a selective outline: the silhouette's edge pixels take a darker shade of themselves;
# - each subject's frames are cropped to the box they all fit in and laid side by side, with the ground point
#   under the model's origin given as the anchor in sprites.json (and sprites.js, the same with the pictures inlined);
# - each strip saved as an indexed PNG of exactly its own colours (the same pixels as RGBA, in well under half the
#   bytes: the swing's 276 KB, 105). `python3 -I post.py --repack <dir>` does that to strips already made (it checks
#   each comes back the same, pixel for pixel), for subjects with no raws on this box;
# - the snow pass (render.py: where snow settles, <frame>.snow.png), where a subject has one, as a third strip,
#   <name>-snow.png, in a ramp of snow's own shades by how lit it is, cropped as the strip is and only where it shows
#   (park.js draws it over the rest in winter), and `snow: true` in its json. `post.py --snow <raw> <out> [model …]`
#   makes just that, for strips already made: from render.py's --snow-only raws, put where the strip's anchor says.
# - the lit pass (render.py: where it shines of its own, <frame>.lit.png), as a fourth, <name>-lit.png: the strip's own
#   pixels there and nothing else (park.js draws it over the dark at night), and `lit: true` in its json, where anything
#   shines. `post.py --lit <raw> <out> [model …]` makes just that, from render.py's --lit-only raws.
import sys, os, json, re, base64, ast
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
INLINE = '--inline' in sys.argv
SNOW_ONLY = '--snow' in sys.argv
LIT_ONLY = '--lit' in sys.argv


def index(out):
    """sprites.json: every subject's own json in out, together."""
    meta = {}
    for f in sorted(os.listdir(out)):
        if f.endswith('.json') and f != 'sprites.json':
            with open(os.path.join(out, f)) as fh:
                meta[f[:-5]] = json.load(fh)
    with open(os.path.join(out, 'sprites.json'), 'w') as fh:
        json.dump(meta, fh, indent=1)
    return meta


def save(rgba, path):
    """A strip (h x w x 4, uint8) as an indexed PNG: a palette of exactly the colours it has, see-through first, so it
    decodes to the same pixels as an RGBA one would; RGBA if it has more colours than a palette holds."""
    flat = rgba.reshape(-1, 4)
    shown = flat[:, 3] > 0
    cols, which = np.unique(flat[shown], axis=0, return_inverse=True)
    if len(cols) > 255:
        Image.fromarray(rgba, 'RGBA').save(path, optimize=True)
        return
    ind = np.zeros(len(flat), np.uint8)
    ind[shown] = which.ravel() + 1
    im = Image.fromarray(ind.reshape(rgba.shape[:2]), 'P')
    im.putpalette([0, 0, 0] + cols[:, :3].ravel().tolist())
    im.save(path, optimize=True, transparency=bytes([0] + cols[:, 3].tolist()))


def repack(d):
    """Every strip in d saved again by save(), kept only if it reads back the same pixels (where they show)."""
    seen = lambda a: np.where(a[..., 3:] > 0, a, 0)  # (a see-through pixel's colour is nothing)
    for f in sorted(os.listdir(d)):
        if not f.endswith('.png'):
            continue
        path = os.path.join(d, f)
        before = os.path.getsize(path)
        a = np.asarray(Image.open(path).convert('RGBA')).copy()
        tmp = path + '.tmp.png'
        save(a, tmp)
        if not np.array_equal(seen(a), seen(np.asarray(Image.open(tmp).convert('RGBA')))) or os.path.getsize(tmp) >= before:
            os.remove(tmp)
            print(f'{f}: kept as it was')
            continue
        os.replace(tmp, path)
        print(f'{f}: {before // 1024} KB -> {os.path.getsize(path) // 1024} KB')


if '--index' in sys.argv:
    print(sorted(index(ARGS[0])))
    sys.exit(0)
if '--repack' in sys.argv:
    repack(ARGS[0])
    sys.exit(0)
RAW, OUT = ARGS[0], ARGS[1]
COLORS = 32     # colours in each subject's palette, besides the grey ramp
GREYS = 7       # shades in the remap ramp
COVER = 0.34    # how much of a pixel's block must be covered for it to be solid
EDGE = 0.55     # how dark the outline shade is


def model_meta(name):
    """A model's META, read from its file (no Blender needed: it's a plain dict)."""
    try:
        tree = ast.parse(open(os.path.join(HERE, 'models', f'{name}.py')).read())
    except OSError:
        return {}
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(getattr(t, 'id', None) == 'META' for t in node.targets):
            return ast.literal_eval(node.value)
    return {}


def scale(subject):
    for f in (f'{RAW}/{subject}/ss.txt', f'{RAW}/ss.txt'):
        try:
            return int(open(f).read())
        except OSError:
            pass
    return 1


def frames(subject):
    names = [f[:-4] for f in os.listdir(f'{RAW}/{subject}')
             if f.endswith('.png') and not f.endswith(('.mask.png', '.snow.png', '.lit.png'))]
    key = lambda n: [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', n)]
    return sorted(names, key=key)


def blocks(a):
    """(H*SS, W*SS, ...) -> (H, W, SS*SS, ...)"""
    H, W = a.shape[0] // SS, a.shape[1] // SS
    a = a[:H * SS, :W * SS].reshape(H, SS, W, SS, *a.shape[2:]).swapaxes(1, 2)
    return a.reshape(H, W, SS * SS, *a.shape[4:])


def shrink(rgba, mask):
    """One frame at SS -> (rgb float (H, W, 3), solid bool (H, W), remap bool (H, W))."""
    rgb = blocks(rgba[..., :3].astype(np.float32))
    cov = blocks(rgba[..., 3] >= 128)
    rem = blocks(mask >= 128) & cov
    n = cov.sum(-1)
    solid = n >= max(1, round(COVER * SS * SS))
    nrem = rem.sum(-1)
    remap = solid & (nrem * 2 >= n)
    # average over the subpixels of the part the pixel belongs to (remap or not)
    pick = np.where(remap[..., None], rem, cov & ~rem)
    k = np.maximum(pick.sum(-1), 1)[..., None]
    col = (rgb * pick[..., None]).sum(-2) / k
    return col, solid, remap


# snow, from its shade to full sun (lit flat, as a roof's top is, it's SNOW_LIT in the pass); and its outline, where
# it's the sprite's edge
SNOW = np.array([[0x97, 0xa9, 0xc2], [0xb7, 0xc5, 0xd7], [0xd3, 0xdd, 0xe9], [0xe8, 0xee, 0xf5], [0xf8, 0xfb, 0xfd]], np.float32)
SNOW_STEPS = (0.55, 0.75, 0.92, 1.06)  # (where each shade gives way to the next, as a part of SNOW_LIT)
SNOW_LIT = 194.0
SNOW_EDGE = np.array([0x81, 0x95, 0xb0], np.float32)
SNOW_COVER = 0.45  # how much of a pixel's block must be snow


def snow_strip(s, x0, y0, w, h, names, shows):
    """s's snow strip, (h, w * frames, 4) uint8: each frame's snow pass made into pixels, cropped at (x0, y0) as its
    strip is and only where the strip shows (shows: its alpha > 0, the same shape); None without a pass for each frame."""
    paths = [f'{RAW}/{s}/{n}.snow.png' for n in names]
    if not all(os.path.exists(p) for p in paths):
        return None
    ss = scale(s)
    out = np.zeros((h, w * len(names), 4), np.uint8)
    for i, p in enumerate(paths):
        a = np.asarray(Image.open(p).convert('RGBA'))
        H, W = a.shape[0] // ss, a.shape[1] // ss
        a = a[:H * ss, :W * ss].reshape(H, ss, W, ss, 4).swapaxes(1, 2).reshape(H, W, ss * ss, 4)
        cov = a[..., 3] >= 128
        n = cov.sum(-1)
        lum = ((a[..., :3].astype(np.float32) @ np.array([0.3, 0.59, 0.11], np.float32)) * cov).sum(-1) / np.maximum(n, 1)
        crop = (slice(y0, y0 + h), slice(x0, x0 + w))
        here = shows[:, i * w:(i + 1) * w]
        snowy = (n >= max(1, round(SNOW_COVER * ss * ss)))[crop] & here
        col = SNOW[np.searchsorted(SNOW_STEPS, lum[crop] / SNOW_LIT)]
        col[snowy & edges(here)] = SNOW_EDGE
        out[:, i * w:(i + 1) * w, :3] = np.where(snowy[..., None], col, 0).astype(np.uint8)
        out[:, i * w:(i + 1) * w, 3] = np.where(snowy, 255, 0)
    return out


LIT_COVER = 0.25  # how much of a pixel's block must shine for it to be lit (less than snow's: a bulb is a pixel or two)


def lit_strip(s, x0, y0, w, h, names, sheet):
    """s's lit strip, (h, w * frames, 4) uint8: the strip's own pixels (sheet) where each frame's lit pass shines,
    cropped as the strip is, and nothing elsewhere (park.js draws it over the dark at night); None where the pass wasn't
    run (no lit.txt) or nothing shines in any frame."""
    if not os.path.exists(f'{RAW}/{s}/lit.txt'):
        return None
    ss = scale(s)
    shows = sheet[..., 3] > 0
    out = np.zeros((h, w * len(names), 4), np.uint8)
    for i, n in enumerate(names):
        p = f'{RAW}/{s}/{n}.lit.png'
        if not os.path.exists(p):
            continue  # (nothing lit in that frame)
        a = np.asarray(Image.open(p).convert('RGBA'))[..., 3] >= 128
        H, W = a.shape[0] // ss, a.shape[1] // ss
        n_on = a[:H * ss, :W * ss].reshape(H, ss, W, ss).swapaxes(1, 2).reshape(H, W, ss * ss).sum(-1)
        cols = slice(i * w, (i + 1) * w)
        on = (n_on >= max(1, round(LIT_COVER * ss * ss)))[y0:y0 + h, x0:x0 + w] & shows[:, cols]
        out[:, cols][on] = sheet[:, cols][on]
    return out if out[..., 3].any() else None


def lit_only(subjects):
    """--lit: each subject's lit strip from its lit pass (render.py --lit-only), beside the strip already made, and
    lit: true in its json (or none, where nothing shines)."""
    for s in subjects:
        with open(f'{OUT}/{s}.json') as fh:
            m = json.load(fh)
        first = next((f'{RAW}/{s}/{n}.lit.png' for n in m['frames'] if os.path.exists(f'{RAW}/{s}/{n}.lit.png')), None)
        sheet = np.asarray(Image.open(f'{OUT}/{s}.png').convert('RGBA'))
        if first:
            a = Image.open(first)
            W, H = a.size[0] // scale(s), a.size[1] // scale(s)
            strip = lit_strip(s, W // 2 - m['ax'], H // 2 - m['ay'], m['w'], m['h'], m['frames'], sheet)
        else:
            strip = None
        if strip is None:
            m.pop('lit', None)
            if os.path.exists(f'{OUT}/{s}-lit.png'):
                os.remove(f'{OUT}/{s}-lit.png')
        else:
            save(strip, f'{OUT}/{s}-lit.png')
            m['lit'] = True
        with open(f'{OUT}/{s}.json', 'w') as fh:
            json.dump(m, fh, indent=1)
        print(f'{s}: {0 if strip is None else (strip[..., 3] > 0).sum()} lit pixels')
    index(OUT)


def edges(solid):
    p = np.pad(solid, 1)
    out = ~p[:-2, 1:-1] | ~p[2:, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]
    return solid & out


def snow_only(subjects):
    """--snow: each subject's snow strip from its snow pass, beside the strip already made (cropped where its anchor
    says: the render's middle is the anchor), and snow: true in its json."""
    for s in subjects:
        with open(f'{OUT}/{s}.json') as fh:
            m = json.load(fh)
        first = f'{RAW}/{s}/{m["frames"][0]}.snow.png'
        if not os.path.exists(first):
            continue  # (one render.py leaves without: SNOWLESS)
        a = np.asarray(Image.open(first))
        W, H = a.shape[1] // scale(s), a.shape[0] // scale(s)
        shows = np.asarray(Image.open(f'{OUT}/{s}.png').convert('RGBA'))[..., 3] > 0
        strip = snow_strip(s, W // 2 - m['ax'], H // 2 - m['ay'], m['w'], m['h'], m['frames'], shows)
        if strip is None:
            print(f'{s}: no snow pass for every frame')
            continue
        save(strip, f'{OUT}/{s}-snow.png')
        m['snow'] = True
        with open(f'{OUT}/{s}.json', 'w') as fh:
            json.dump(m, fh, indent=1)
        print(f'{s}: {(strip[..., 3] > 0).sum()} snow pixels')
    index(OUT)


if LIT_ONLY:
    lit_only(ARGS[2:] or sorted(d for d in os.listdir(RAW) if os.path.isfile(f'{RAW}/{d}/lit.txt') and os.path.exists(f'{OUT}/{d}.json')))
    sys.exit(0)

if SNOW_ONLY:
    snow_only(ARGS[2:] or sorted(d for d in os.listdir(RAW) if os.path.isdir(f'{RAW}/{d}') and os.path.exists(f'{OUT}/{d}.json')))
    sys.exit(0)

# (every subject with pictures: one with only its snow pass, from --snow-only, is post.py --snow's)
subjects = ARGS[2:] or sorted(d for d in os.listdir(RAW) if os.path.isdir(f'{RAW}/{d}') and frames(d))
shrunk = {}
for s in subjects:
    SS = scale(s)  # (each subject at its own: a preview's 1x beside a final 3x)
    shrunk[s] = [(n, *shrink(np.asarray(Image.open(f'{RAW}/{s}/{n}.png').convert('RGBA')),
                              np.asarray(Image.open(f'{RAW}/{s}/{n}.mask.png').convert('L'))))
                 for n in frames(s)]

def palette(s):
    """A subject's palette: a median cut over every solid pixel of its frames that isn't a remap part. (One palette
    for all of them gave the big rides every colour and left the trees' greens to go brown.)"""
    sample = np.concatenate([col[solid & ~remap] for _, col, solid, remap in shrunk[s]]).astype(np.uint8)
    strip = Image.fromarray(sample.reshape(1, -1, 3), 'RGB')
    # the colours its META says to keep, whatever the cut makes of them: a few pixels of something that glows (a
    # jack-o'-lantern's orange) are too few for a cut over every frame, and go to whatever they're nearest
    keep = [[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in model_meta(s).get('keep', [])]
    n = min(model_meta(s).get('colors', COLORS) - len(keep), max(2, len(np.unique(sample.reshape(-1, 3), axis=0))))
    cut = np.array(strip.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
                   .getpalette()[:n * 3], dtype=np.float32).reshape(-1, 3)
    return np.concatenate([cut, np.array(keep, np.float32).reshape(-1, 3)])


def nearest(col, pal):
    d = ((col[..., None, :] - pal) ** 2).sum(-1)
    return pal[d.argmin(-1)]


os.makedirs(OUT, exist_ok=True)
meta = {}
for s in subjects:
    H, W = shrunk[s][0][2].shape
    pal = palette(s)
    box = None
    done = []
    for name, col, solid, remap in shrunk[s]:
        base = np.zeros((H, W, 4), np.float32)
        tint = np.zeros((H, W, 4), np.float32)
        lum = (col @ np.array([0.3, 0.59, 0.11], np.float32)) / 255
        grey = 24 + np.round(np.minimum(1, lum * 1.35) * (GREYS - 1)) / (GREYS - 1) * 220
        base[..., :3] = np.where(remap[..., None], grey[..., None], nearest(col, pal))
        base[..., 3] = np.where(solid, 255, 0)
        tint[..., :3] = grey[..., None]
        tint[..., 3] = np.where(remap, 255, 0)
        e = edges(solid)
        base[e, :3] *= EDGE
        tint[e, :3] *= EDGE
        base[~solid] = 0
        tint[~remap] = 0
        ys, xs = np.nonzero(solid)
        if len(ys):
            bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
            box = bb if box is None else (min(box[0], bb[0]), min(box[1], bb[1]), max(box[2], bb[2]), max(box[3], bb[3]))
        done.append((name, base.astype(np.uint8), tint.astype(np.uint8)))
    x0, y0, x1, y1 = (int(v) for v in box)
    w, h = x1 - x0, y1 - y0
    sheet = np.zeros((h, w * len(done), 4), np.uint8)
    tsheet = np.zeros((h, w * len(done), 4), np.uint8)
    for i, (_, base, tint) in enumerate(done):
        sheet[:, i * w:(i + 1) * w] = base[y0:y1, x0:x1]
        tsheet[:, i * w:(i + 1) * w] = tint[y0:y1, x0:x1]
    save(sheet, f'{OUT}/{s}.png')
    save(tsheet, f'{OUT}/{s}-tint.png')
    snow = snow_strip(s, x0, y0, w, h, [n for n, *_ in done], sheet[..., 3] > 0)
    if snow is not None:
        save(snow, f'{OUT}/{s}-snow.png')
    lit = lit_strip(s, x0, y0, w, h, [n for n, *_ in done], sheet)
    if lit is not None:
        save(lit, f'{OUT}/{s}-lit.png')
    # the render's middle is the ground point under the model's origin
    meta[s] = {**model_meta(s), 'w': w, 'h': h, 'ax': W // 2 - x0, 'ay': H // 2 - y0, 'frames': [n for n, *_ in done],
               **({'snow': True} if snow is not None else {}), **({'lit': True} if lit is not None else {})}
    with open(f'{OUT}/{s}.json', 'w') as f:
        json.dump(meta[s], f, indent=1)

every = index(OUT)
if INLINE:
    urls = {}
    for s in every:
        for suffix in ('', '-tint'):
            with open(f'{OUT}/{s}{suffix}.png', 'rb') as f:
                urls[s + suffix] = 'data:image/png;base64,' + base64.b64encode(f.read()).decode()
    with open(f'{OUT}/sprites.js', 'w') as f:
        f.write('window.SPRITES = ' + json.dumps({'meta': every, 'urls': urls}) + ';\n')
print({s: (m['w'], m['h'], len(m['frames']), f"{scale(s)}x") for s, m in meta.items()})
