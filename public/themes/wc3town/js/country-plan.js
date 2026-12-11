// Human's suburbs and country (docs/specs/warcraft-town.md §14.4, §14.5): everything about them but their solids,
// so they can be worked out, tested and drawn as stand-ins without three.js. Their solids are country.js's, baked
// through the shared bake cache and laid on the map; the lit windows are drawn here, live, over the night's multiply.
// A first representation, to be tweaked.
//
//   Suburbs: cottages, whitewashed half-timber under thatch, each with a wattle fence, a vegetable plot and a woodpile,
//     in four kinds baked once each and reused for every cottage; where City's houses go up, cell by cell.
//   Country: thatched farmsteads (a farmhouse, a barn, a haystack) where City's farms are; sheep and cattle at grass;
//     City's hedgerows round the strip fields; stands of Lordaeron pine and oak, thickening toward the rim, as old
//     Warcraft's wilds do; and far out, in a rocky outcrop, a gold mine: scenery only, as tickets are called gold.
//
// Where each thing stands is City's (its decor: decorAt), with the stands of trees and the mine added out in the
// country; wc3town.js hands in what City knows of a square, as Warcraft Town's art reads no theme.
import { iso, hash2, glow, faceCols, softShadow, clamp } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/** The models' colours (palette A's; the named materials remapped by palette: palettes.js remapped). */
export const COLOURS = Object.freeze({
  plaster: '#f4f1ea', beam: '#8b5a36', timber: '#b58450', thatch: '#d6b25e', stone: '#e7e4dd', plinth: '#bdb8ad',
  darkstone: '#9b968c', shingle: '#a8a294', iron: '#4a4e57', gold: '#e6b53e', bark: '#6e4a2c', leaf: '#5f9f3c',
  leafl: '#79b84a', pine: '#3f6f3a', pinel: '#4f8445', wattle: '#9a7448', log: '#8a5a32', cut: '#e3bd84', soil: '#7d5434',
  cabbage: '#8cc25a', hay: '#ecc955', glass: '#5f7fa8', rock: '#8f8a80', rockl: '#a8a297', fleece: '#f2efe6',
  hide: '#8a5a3a', hoof: '#3b3a3a', ore: '#ffd75a', red: '#b8452f',
});
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/**
 * The four cottage kinds (each baked once, for each way its fence is shared): w, d its walls' size in squares; storeys;
 * along: its ridge along x (or y); chimney: which end; plot: its vegetable plot's side; door: where on its front.
 */
export const COTTAGES = Object.freeze([
  Object.freeze({ id: 'long', w: 0.56, d: 0.36, h: 15, along: 'x', chimney: -1, plot: 'right' }),
  Object.freeze({ id: 'square', w: 0.44, d: 0.42, h: 16, along: 'y', chimney: 1, plot: 'left' }),
  Object.freeze({ id: 'tall', w: 0.46, d: 0.36, h: 22, along: 'x', chimney: 1, plot: 'left', jetty: true }),
  Object.freeze({ id: 'byre', w: 0.62, d: 0.32, h: 13, along: 'x', chimney: -1, plot: 'right', byre: true }),
]);
/** Which kind stands at square (gx, gy). */
export const cottageAt = (gx, gy) => COTTAGES[Math.floor(hash2(Math.floor(gx) * 7 + 3, Math.floor(gy) * 11 + 5) * COTTAGES.length) % COTTAGES.length];
/** Its look's name: its kind and which far sides it fences (City's fenceX, fenceY: none where next door's does). */
export const cottageName = (kind, fx = true, fy = true) => `cottage.${kind.id}.${fx ? 1 : 0}${fy ? 1 : 0}`;
/** Its windows (in squares from the square's middle, and how high), lit after dark when d.lit. */
export function windowsOf(kind) {
  const y1 = kind.d / 2, x1 = kind.w / 2;
  return [[-x1 * 0.45, y1 + 0.01, 8], [x1 * 0.5, y1 + 0.01, 8], [x1 + 0.01, 0, 8]];
}

/** A tree's kind at (gx, gy): a pine or an oak, and its size (s, as City's decor has it) in one of three steps. */
export const treeAt = (gx, gy, s = 1) => ({ kind: hash2(Math.floor(gx * 3) + 1, Math.floor(gy * 3) + 7) < 0.5 ? 'pine' : 'oak', k: s < 0.9 ? 0.8 : s > 1.12 ? 1.2 : 1, seed: Math.floor(hash2(gx * 5, gy * 5) * 2) });

/**
 * The stands of pine and oak out in the country (x, y a square of it, b the map's bounds): trees on it or none, more
 * the nearer the rim: none seven squares or more in from it, a stand thickening to the rim. Each is { type: 'tree', s,
 * dx, dy } as City's decor has trees; up to three on a square.
 */
export function standAt(x, y, b) {
  const edge = Math.min(x - b.minX, b.maxX - x, y - b.minY, b.maxY - y);
  if (edge < 0) return null;
  const p = clamp((7 - edge) / 6, 0, 1) * 0.85; // (how likely a tree, by how near the rim)
  const out = [];
  for (let i = 0; i < 3; i++) {
    if (hash2(x * 5 + i * 17, y * 7 + i * 3) >= p * (i ? 0.6 : 1)) continue;
    out.push({ type: 'tree', s: 0.8 + hash2(y + i, x - i) * 0.45, dx: 0.2 + hash2(x + i * 9, y) * 0.6, dy: 0.2 + hash2(x, y + i * 13) * 0.6 });
  }
  return out.length ? (out.length === 1 ? out[0] : out) : null;
}

/**
 * Where the gold mine stands (its square), far out in the country of map b: the clear country square nearest the
 * rim's far corner, a little in (ok(x, y): it's country, clear, on no lane and in no river).
 */
export function mineSquare(b, ok) {
  const [cx, cy] = [b.maxX - 5, b.minY + 5];
  for (let r = 0; r <= 6; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const [x, y] = [cx + dx, cy + dy];
    if (ok(x, y) && ok(x + 1, y) && ok(x, y + 1) && ok(x + 1, y + 1)) return [x, y];
  }
  return null;
}

/** The bake's square for each (B: its half-size in map pixels; cy: how far up its middle is). */
export const SQUARES = Object.freeze({
  cottage: { B: 40, cy: -16 }, pine: { B: 50, cy: -34 }, oak: { B: 50, cy: -30 }, farmstead: { B: 110, cy: -24 },
  sheep: { B: 12, cy: -4 }, cow: { B: 14, cy: -5 }, goldmine: { B: 80, cy: -24 },
});

/** Its massing (squares from its anchor, pixels up): the bake's silhouette while a look bakes, the stand-in with no WebGL. */
export function massOf(kind, o = {}) {
  const b = (x, y, w, d, h, material, z = 0) => ({ x, y, w, d, z, h, material });
  switch (kind) {
    case 'cottage': { const c = o.kind || COTTAGES[0]; return [b(-c.w / 2, -c.d / 2, c.w, c.d, c.h, 'plaster'), b(-c.w / 2 - 0.04, -c.d / 2 - 0.04, c.w + 0.08, c.d + 0.08, 10, 'thatch', c.h)]; }
    case 'pine': return [b(-0.03, -0.03, 0.06, 0.06, 8, 'bark'), b(-0.2, -0.2, 0.4, 0.4, 40, 'pine', 7)];
    case 'oak': return [b(-0.05, -0.05, 0.1, 0.1, 20, 'bark'), b(-0.35, -0.35, 0.7, 0.7, 26, 'leaf', 18)];
    case 'farmstead': return [b(-1.9, -1.4, 0.9, 0.6, 18, 'plaster'), b(-1.9, -1.4, 0.9, 0.6, 12, 'thatch', 18), b(-0.4, -2.1, 1.1, 0.8, 20, 'timber'), b(-0.4, -2.1, 1.1, 0.8, 14, 'thatch', 20)];
    case 'sheep': return [b(-0.08, -0.05, 0.16, 0.1, 6, 'fleece', 2)];
    case 'cow': return [b(-0.12, -0.06, 0.24, 0.12, 7, 'hide', 3)];
    case 'goldmine': return [b(-0.9, -0.9, 1.8, 1.8, 22, 'rock'), b(-0.2, 0.8, 0.4, 0.15, 14, 'beam')];
    default: return [];
  }
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map. */
export function drawMass(ctx, cx, cy, mass, palette = 'A') {
  const C = coloursIn(palette);
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(C[m.material])), m.z);
}
/** A soft shadow on the ground at (cx, cy), r its reach in pixels; faint at night. */
export function drawShadow(ctx, cx, cy, r) {
  const [x, y] = iso(cx, cy);
  softShadow(ctx, x + r * 0.3, y, r, r * 0.42, 0.3 * (1 - darkness() * 0.7));
}

/** A cottage's windows at (gx, gy), lit after dark (lit: City's d.lit), over the night. */
export function drawCottageLights(ctx, gx, gy, kind, lit, palette = 'A') {
  const dark = darkness();
  if (!lit || dark < 0.25) return;
  for (const [u, v, z] of windowsOf(kind)) {
    if (hash2(gx * 13 + u * 7, gy * 3 + v * 5) > 0.7) continue; // (not every window lit)
    const [x, y] = iso(gx + u, gy + v, z);
    overNight(ctx, (c) => { glow(c, x, y, 9, lightOf(palette, 0.55 * dark)); c.fillStyle = lightOf(palette, 0.9); c.fillRect(x - 1, y - 1.5, 2, 3); });
  }
}
/** A farmstead's windows, lit after dark, over the night. */
export function drawFarmLights(ctx, gx, gy, lit, palette = 'A') {
  const dark = darkness();
  if (!lit || dark < 0.25) return;
  for (const [u, v, z] of [[-1.6, -0.8, 9], [-1.25, -0.8, 9]]) {
    const [x, y] = iso(gx + u, gy + v, z);
    overNight(ctx, (c) => { glow(c, x, y, 12, lightOf(palette, 0.55 * dark)); c.fillStyle = lightOf(palette, 0.9); c.fillRect(x - 1, y - 1.5, 2, 3); });
  }
}
/** The gold mine's lantern at its mouth after dark, and the glint of gold in its cart by day, over the night. */
export function drawMineLights(ctx, gx, gy, t, palette = 'A') {
  const dark = darkness(), [x, y] = iso(gx - 0.32, gy + 0.98, 16);
  if (dark > 0.05) overNight(ctx, (c) => glow(c, x, y, 22, lightOf(palette, 0.6 * dark)));
  const k = (Math.sin(t * 2.3 + gx) + 1) / 2, [gx2, gy2] = iso(gx + 0.42, gy + 1.08, 7);
  if (k > 0.8) overNight(ctx, (c) => glow(c, gx2, gy2, 5, `rgba(255,236,150,${(k - 0.8) * 3})`)); // (a glint in the ore)
}

/**
 * A tree's season (§17.4; season: the models', bakery.js seasonOf): its own, not the bake cache's (which keeps
 * only winter, for the buildings), as a tree-only stage after its name ('~autumn.2': season.js stageSeason), so a tree
 * bakes again each season and the others' go. An autumn pine's needles are its clump's pick (the squares round it in
 * threes): gold and orange in clumps, some still green.
 */
export function treeSeason(kind, cx, cy, season = 'summer') {
  if ((kind !== 'pine' && kind !== 'oak') || season === 'summer') return { mark: '', season: 'summer', clump: 0 };
  const clump = kind === 'pine' && season === 'autumn' ? Math.floor(hash2(Math.floor(cx / 3) + 11, Math.floor(cy / 3) + 5) * 4) : 0;
  return { mark: `~${season}${clump ? `.${clump}` : ''}`, season, clump };
}
