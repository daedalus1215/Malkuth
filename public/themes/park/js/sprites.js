// The sprites: the strips rendered by tools/park-render, loaded from sprites.json, tinted and drawn; or, under the
// Field guide art style, a subject's drawn module in their place, where it has one (art.js). Under Field guide after
// dark a strip still drawn is a darkened copy of itself, one for the darkness step it is (night.js: no layer then).
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { BASE } from './buildings.js';
import { SEASON, snowOf, seasonal } from './seasons.js';
import { DARK, LITS, litOf, nightStep, darkTint } from './night.js';
import { NAMES, checkNames, fieldGuide, moduleOf, drawnOf, frameArgs, drawDrawn } from './art.js';
import { SCENERY } from './items.js';

// ---------- the sprites ----------

const S = { meta: null, base: {}, tint: {}, tinted: new Map(), seasonal: new Map(), snow: new Map(), lit: new Map(), dark: new Map(),
  darkStep: '', state: 'none' };

function ensure() {
  if (S.state !== 'none') return S.state === 'ready';
  S.state = 'loading';
  (async () => {
    const meta = await (await fetch(BASE + 'sprites.json')).json();
    // (every name the park draws by, drawn or in sprites.json: or it fails here, saying which, not as a blank later)
    checkNames([...NAMES, ...Object.values(SCENERY).map((sc) => sc.sprite).filter(Boolean)], meta);
    const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    await Promise.all(Object.keys(meta).map(async (s) => {
      meta[s].index = Object.fromEntries(meta[s].frames.map((f, i) => [f, i]));
      [S.base[s], S.tint[s]] = await Promise.all([load(`${BASE}${s}.png`), load(`${BASE}${s}-tint.png`)]);
    }));
    S.meta = meta;
    S.state = 'ready';
  })().catch((err) => { console.error('park sprites', err); S.error = err; S.state = 'failed'; });
  return false;
}

/** subject's tint strip, coloured (multiplied) with color; kept. */
function tinted(s, color) {
  const key = s + color;
  let c = S.tinted.get(key);
  if (c) return c;
  const t = S.tint[s];
  c = document.createElement('canvas');
  c.width = t.width;
  c.height = t.height;
  const g = c.getContext('2d');
  g.drawImage(t, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(t, 0, 0);
  S.tinted.set(key, c);
  return c;
}

/**
 * A strip (img, kept by key) as the dark has it now, under Field guide: multiplied by the night's tint, where it's
 * drawn; made once for the step, and only this step's kept. img itself by day, or under Blender renders.
 */
function darkened(img, key) {
  const step = nightStep();
  if (!step || !img || typeof document === 'undefined') return img;
  if (S.darkStep !== step) { S.dark.clear(); S.darkStep = step; }
  let c = S.dark.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = darkTint();
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);
  S.dark.set(key, c);
  return c;
}

/**
 * Draws frame of subject s with its anchor (the ground under the model's middle) at screen (x, y), its colour parts
 * in color, scaled by k. Returns its box on the screen, or null when the sprites aren't in yet. group: the ride of
 * the chat s is a part of (its ride, a stall, its trim, its arch), which is drawn only once that whole chat is (art.js);
 * seed: what a drawn subject's figures are picked by.
 */
function sprite(ctx, s, frame, x, y, color, k = 1, { group, seed } = {}) {
  const m = S.meta?.[s];
  const mod = fieldGuide() && moduleOf(s);
  if (mod) { // (under Field guide, and s has a drawing: so it's worth working out what frame is)
    const args = frameArgs(s, frame, m, mod.META);
    const drawn = drawnOf(s, { group, kind: s === 'stall' ? args.kind : undefined });
    if (drawn) return drawDrawn(ctx, drawn, args, x, y, color, k, seed, s);
  }
  if (!m) return null;
  const i = typeof frame === 'number' ? frame % m.frames.length : m.index[frame] ?? 0;
  const dx = Math.round(x - m.ax * k);
  const dy = Math.round(y - m.ay * k);
  const w = m.w * k;
  const h = m.h * k;
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const base = seasonal(s); // (a tree's, a hedge's: in the season's colours)
  ctx.drawImage(darkened(base || S.base[s], base ? `${s}|${SEASON}` : s), i * m.w, 0, m.w, m.h, dx, dy, w, h);
  if (color) ctx.drawImage(darkened(tinted(s, color), s + color), i * m.w, 0, m.w, m.h, dx, dy, w, h);
  const snow = SEASON === 'winter' && m.snow ? snowOf(s) : null; // (in winter: the snow on its roofs, over it all)
  if (snow) ctx.drawImage(darkened(snow, `${s}|snow`), i * m.w, 0, m.w, m.h, dx, dy, w, h);
  ctx.imageSmoothingEnabled = smooth;
  // (after dark: what shines of its own, to be lit again over the dark, where it was drawn: drawNight)
  if (m.lit && DARK.night > 0.02 && LITS.length < 600) { const lit = litOf(s); if (lit) LITS.push({ ctx, lit, sx: i * m.w, sw: m.w, sh: m.h, dx, dy, w, h, m: ctx.getTransform(), a: ctx.globalAlpha }); }
  return { x0: dx, y0: dy, x1: dx + w, y1: dy + h };
}

export { S, ensure, darkened, sprite };
