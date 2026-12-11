// Human's Trades row (docs/specs/warcraft-town.md §7): the four pieces standing in for City's industry pieces,
// everything about them but their solids, so they can be worked out, tested and drawn as stand-ins without three.js.
// Their solids are trades.js's, baked through the shared bake cache and laid on the map; what moves is drawn here,
// live, over the bake. A first representation, to be tweaked.
//
// Each takes its City pair's squares, price and behaviour (Town flow's counterparts; City's zoning keeps them where
// City's go):
//   banner pole, for the water tower (1 square, 90 gold): turned for its colour, its banner red, blue, teal or purple
//     (the first four player colours) where the water tower's band is red, blue, green or gold;
//   farm, for the gasholder (2, 160): a thatched barn by a wheatfield, its stooks piling higher with each agent at work
//     as the gasholder's bell rises (City's gasLevel), one to eight;
//   lumber mill, for the container yard (2, 200): a timber mill facing the street its carts call from, logs at the
//     back, planks stacked at the front; sawdust flies while a cart loads;
//   blacksmith, for the construction site (2, 140): a stone forge and an open smithy, its smith hammering at the anvil,
//     sparks flying, the chimney smoking, while agents work; the forge glows always.
import { iso, hash, glow, castShadow, faceCols, clamp } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/** The pieces: own kind -> { city (its City pair), title, n (squares a side), turns (for its facing; paint: for its colour) }. */
export const TRADES = Object.freeze({
  bannerpole: Object.freeze({ city: 'watertower', title: 'Banner pole', n: 1, paint: true }),
  farm: Object.freeze({ city: 'gasholder', title: 'Farm', n: 2 }),
  lumbermill: Object.freeze({ city: 'yard', title: 'Lumber mill', n: 2, turns: true }),
  blacksmith: Object.freeze({ city: 'site', title: 'Blacksmith', n: 2 }),
});
/** The banner's colours by side (0–3): the game's first four player colours, at the water tower's bands' places. */
export const BANNERS = Object.freeze(['#e01f1f', '#2a5cff', '#1ce6b9', '#8a2bd6']);
export const bannerOf = (side) => BANNERS[(((side ?? 0) % 4) + 4) % 4];

/** Their colours (the castle's stone and timber, and the trades' own). */
export const COLOURS = Object.freeze({
  stone: '#e7e4dd', plinth: '#bdb8ad', darkstone: '#9b968c', plaster: '#efe9da', beam: '#8b5a36', timber: '#b58450',
  thatch: '#d6b25e', shingle: '#a8a294', iron: '#4a4e57', gold: '#e6b53e', log: '#8a5a32', cut: '#e3bd84', plank: '#c08a52',
  barrel: '#9a6a3c', wheat: '#e2c25a', stubble: '#b39a5e', earth: '#a88a62', hay: '#ecc955', ember: '#ff7a2a', soot: '#3a3530', blade: '#c6ccd4',
});

/** Their colours under palette (A, B or C: §11): the stone, timber, plaster, beams, shingle and thatch remapped. */
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/** The bake's square for each (B: its half-size in map pixels; cy: how far up its middle is). */
export const SQUARES = Object.freeze({ bannerpole: { B: 56, cy: -40 }, farm: { B: 84, cy: -22 }, lumbermill: { B: 84, cy: -26 }, blacksmith: { B: 84, cy: -26 } });
/** How tall each stands (map pixels to its top: its hit box, its shadow). */
export const APEX = Object.freeze({ bannerpole: 84, farm: 44, lumbermill: 46, blacksmith: 58 });

/** The stooks at gasholder level lv (City's gasLevel: 0.08 to 1): one to eight. */
export const stooksOf = (lv) => clamp(Math.round((lv || 0) * 8), 1, 8);
/** Where the stooks stand, in squares from the farm's middle, in the order they're piled. */
export const STOOKS = Object.freeze([[0.5, 0.45], [0.75, 0.45], [0.5, 0.7], [0.75, 0.7], [0.25, 0.45], [0.25, 0.7], [0.5, 0.2], [0.75, 0.2]]);

/** A side (0–3: +y, +x, -y, -x, City's) as the turn of a model built facing +y. */
export const psiOf = (side) => -((((side ?? 0) % 4) + 4) % 4) * (Math.PI / 2);
/** A point (u, v) in a model facing +y, turned to side: squares from its middle. */
export function turned(u, v, side) {
  const a = psiOf(side), c = Math.cos(a), s = Math.sin(a);
  return [u * c - v * s, u * s + v * c];
}

/**
 * Its look's name: what's baked differs by (the banner's colour; the farm's stooks). side: the mill's facing, as the
 * bake turns it (not in the name).
 */
export function lookName(kind, { side = 0, stooks = 1 } = {}) {
  if (kind === 'bannerpole') return `pole${(((side ?? 0) % 4) + 4) % 4}`;
  if (kind === 'farm') return `farm${stooks}`;
  return kind;
}

/**
 * Its massing, as a few boxes (squares across from its middle, pixels up, back to front): the bake's flat silhouette
 * while a look bakes, and the stand-in with no WebGL. material: a COLOURS name, or 'banner'.
 */
export function massOf(kind, { side = 0, stooks = 1 } = {}) {
  const b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  const r = (x, y, w, d, h, material, z = 0) => { // (a box in a model facing +y, turned to side)
    const [p, q] = turned(x + w / 2, y + d / 2, side), sw = side % 2 ? d : w, sd = side % 2 ? w : d;
    return b(p - sw / 2, q - sd / 2, sw, sd, h, material, z);
  };
  switch (kind) {
    case 'bannerpole': return [b(-0.22, -0.22, 0.44, 0.44, 6, 'plinth'), b(-0.04, -0.04, 0.08, 0.08, 78, 'beam', 6), b(-0.02, 0.05, 0.04, 0.3, 34, 'banner', 40)];
    case 'farm': return [
      b(-0.95, -0.95, 1.9, 1.9, 1, 'stubble'), b(-0.85, -0.85, 0.95, 0.75, 20, 'plaster'), b(-0.85, -0.85, 0.95, 0.75, 16, 'thatch', 20),
      ...STOOKS.slice(0, stooks).map(([x, y]) => b(x - 0.06, y - 0.06, 0.12, 0.12, 9, 'hay', 1)),
    ];
    case 'lumbermill': return [
      r(-0.9, -0.9, 1.8, 0.6, 8, 'log'), r(-0.75, -0.35, 1.2, 0.8, 22, 'timber'), r(-0.75, -0.35, 1.2, 0.8, 16, 'shingle', 22), r(0.55, 0.45, 0.35, 0.4, 7, 'plank'),
    ];
    case 'blacksmith': return [
      b(-0.85, -0.85, 0.85, 0.85, 24, 'stone'), b(-0.6, -0.6, 0.22, 0.22, 26, 'darkstone', 24), b(0.05, -0.75, 0.8, 0.9, 18, 'beam'), b(0.05, -0.75, 0.8, 0.9, 6, 'shingle', 18),
    ];
    default: return [];
  }
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map; banner: the banner's colour. */
export function drawMass(ctx, cx, cy, mass, banner = BANNERS[0], palette = 'A') {
  const C = coloursIn(palette);
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(m.material === 'banner' ? banner : C[m.material])), m.z);
}
/** Its shadow on the ground, faint at night. n: its squares a side. */
export function drawShadow(ctx, kind, cx, cy, n) {
  const w = kind === 'bannerpole' ? 0.4 : n * 0.8;
  castShadow(ctx, cx - w / 2, cy - w / 2, w, w, Math.min(60, APEX[kind] * 0.5), 0.22 * (1 - darkness() * 0.75));
}

// ---------- what moves, live over the bake ----------

const POLE = '#6b4a2e';
/** The pennant at the banner pole's top, stirring (id: its own phase). */
function pennant(ctx, x, y, colour, t, id) {
  const w = Math.sin(t * 5 + id) * 1.6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9); stroke(ctx, dim(POLE), 1.1);
  inkPoly(ctx, [[x, y - 9], [x + 14, y - 7 + w], [x, y - 4]], dim(colour), dim(colour), 0.7);
}
/** A chimney's smoke rising from (x, y) on the screen. */
function smoke(ctx, x, y, t, k = 1) {
  const a = ctx.globalAlpha, c = dim('#cfcac2');
  for (let i = 0; i < 4; i++) {
    const q = (t * 0.4 + i / 4) % 1;
    ctx.globalAlpha = a * 0.55 * k * (1 - q);
    ctx.beginPath(); ctx.arc(x + Math.sin(q * 5) * 3 + q * 8, y - q * 28, 2 + q * 5, 0, 7); ctx.fillStyle = c; ctx.fill();
  }
  ctx.globalAlpha = a;
}
/** Sparks off the anvil at (x, y) on the screen, a moment after the hammer lands (k: 0 at the strike to 1). */
function sparks(ctx, x, y, k, seed) {
  const a = ctx.globalAlpha;
  for (let i = 0; i < 7; i++) {
    const ang = -Math.PI / 2 + (((hash(`${seed}|${i}`) % 100) / 100) - 0.5) * 2.4, v = 9 + (hash(`${seed}|v${i}`) % 7);
    const px = x + Math.cos(ang) * v * k, py = y + Math.sin(ang) * v * k + 14 * k * k;
    ctx.globalAlpha = a * (1 - k);
    ctx.fillStyle = i % 2 ? '#ffd35a' : '#ff8a2a';
    ctx.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
  }
  ctx.globalAlpha = a;
}
/** Sawdust puffing from the saw at (x, y) on the screen. */
function sawdust(ctx, x, y, t) {
  const a = ctx.globalAlpha;
  for (let i = 0; i < 5; i++) {
    const q = (t * 1.3 + i / 5) % 1;
    ctx.globalAlpha = a * 0.6 * (1 - q);
    ctx.beginPath(); ctx.arc(x + q * 10 - 3 + Math.sin(i * 3) * 2, y - q * 8, 1 + q * 2.5, 0, 7); ctx.fillStyle = dim('#e9d3a8'); ctx.fill();
  }
  ctx.globalAlpha = a;
}

/** The blacksmith's anvil and forge mouth, in squares from its middle: [x, y, z]. */
export const ANVIL = Object.freeze([0.45, -0.05, 7]);
export const FORGE = Object.freeze([-0.3, 0.02, 8]);
/** Where the blacksmith's smith stands to hammer (figures.js): map point, facing the anvil. */
export const smithAt = (cx, cy) => ({ wx: cx + ANVIL[0], wy: cy + ANVIL[1] + 0.3, z: 0, pose: 'hammer', facing: -Math.PI / 2 });
/** The hammer's loop: how far into its swing at t (0–1: the rig's hammer pose, 0.75 a second), and when it lands. */
export const swingAt = (t, off = 0) => (((t * 0.75 + off) % 1) + 1) % 1;
const LANDS = 0.6;

/** The lumber mill's saw, in squares from its middle (facing +y). */
export const SAW = Object.freeze([0.55, 0.3, 9]);

/**
 * What moves on a piece, over its bake, at (cx, cy) on the map: kind; t (seconds); busy (agents at work); loading (a
 * cart's at the mill); side; id (its own phase); night (0–1, how dark).
 */
export function drawLive(ctx, kind, cx, cy, { t = 0, busy = false, loading = false, side = 0, id = '', palette = 'A' } = {}) {
  const seed = hash(String(id)) % 97, dark = darkness();
  if (kind === 'bannerpole') {
    const [x, y] = iso(cx, cy, 84);
    pennant(ctx, x, y, bannerOf(side), t, seed);
    return;
  }
  if (kind === 'lumbermill') {
    const [u, v] = turned(SAW[0], SAW[1], side), [x, y] = iso(cx + u, cy + v, SAW[2] + 3);
    if (loading || busy) sawdust(ctx, x, y, t + seed);
    if (dark > 0.3) { const [u2, v2] = turned(-0.1, 0.48, side), [lx, ly] = iso(cx + u2, cy + v2, 16); overNight(ctx, (c) => glow(c, lx, ly, 18, lightOf(palette, 0.55 * dark))); } // (its door lantern, over the night)
    return;
  }
  if (kind === 'blacksmith') {
    const [fx, fy] = iso(cx + FORGE[0], cy + FORGE[1], FORGE[2]);
    const fl = 0.75 + 0.25 * Math.sin(t * 9 + seed) * Math.sin(t * 5.3);
    overNight(ctx, (c) => glow(c, fx, fy, busy ? 22 : 14, `rgba(255,128,48,${(busy ? 0.55 : 0.3) * fl * (0.5 + 0.5 * dark)})`)); // (the forge, always: over the night)
    const [sx, sy] = iso(cx - 0.49, cy - 0.49, 50);
    if (busy) {
      smoke(ctx, sx, sy, t + seed);
      const f = swingAt(t, seed / 97);
      if (f >= LANDS && f < LANDS + 0.2) { const [ax, ay] = iso(cx + ANVIL[0], cy + ANVIL[1], ANVIL[2] + 2); sparks(ctx, ax, ay, (f - LANDS) / 0.2, `${id}|${Math.floor(t * 0.75)}`); }
    } else smoke(ctx, sx, sy, t + seed, 0.35);
  }
}

/** Its hit box on the map: [x0, y0, x1, y1] round its middle (cx, cy), n squares a side. */
export function hitOf(kind, cx, cy, n) {
  const [x, y] = iso(cx, cy);
  return { x0: x - n * 32, y0: y - n * 16 - APEX[kind], x1: x + n * 32, y1: y + n * 16 };
}
