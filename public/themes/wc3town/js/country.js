// Human's suburbs and country in 3D (spec §14.4, §14.5, §4, §18): the four cottage kinds, the pine (and the
// ways' oak), the farmstead, sheep and cattle, and the gold mine in its outcrop, built with the kit (kit.js), baked once
// per look through Warcraft Town's bake cache (bakery.js) and laid on the map like a sprite, reused for every one of
// them; the lit windows are country-plan.js's, drawn live over it. Baked by day; the night is one multiply as it's
// drawn (spec §11.1), so dusk never re-bakes them. A zoom under way bakes nothing till it settles.
//
// The cottages and farmstead start from the prototype's half-timbering and roofs (prototype/race-agent,
// prototype-race-inked.html: timbers(), roof3()), thatched; the pine from its tree3, in tiers; the oak is ways.js's.
import { at, seg } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook, seasonOf } from './bakery.js';
import { putOak } from './ways.js';
import { coloursIn, SQUARES, massOf, cottageName, treeSeason } from './country-plan.js';
import { treeColoursIn } from './palettes.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };
const LEVEL = Object.freeze([[1, 0, 0], [0, 1, 0], [0, 0, 1]]);

/** Half-timbering on a box's sides [x0, y0, w, d] from z0 to z1: posts, a rail, a brace each bay, just proud of its plaster. */
function timbers(box3, x0, y0, w, d, z0, z1) {
  const e = 0.012, n = Math.max(2, Math.round(w / 0.16)), nd = Math.max(2, Math.round(d / 0.16));
  for (let i = 0; i <= n; i++) { const u = x0 + (i / n) * (w - 0.03); box3(u, y0 + d - e, 0.03, 0.02, z0, z1 - z0, 'beam', false); box3(u, y0 - e, 0.03, 0.02, z0, z1 - z0, 'beam', false); }
  for (let i = 0; i <= nd; i++) { const u = y0 + (i / nd) * (d - 0.03); box3(x0 + w - e, u, 0.02, 0.03, z0, z1 - z0, 'beam', false); box3(x0 - e, u, 0.02, 0.03, z0, z1 - z0, 'beam', false); }
  for (const z of [z0, (z0 + z1) / 2, z1 - 1.2]) { box3(x0 - e, y0 + d - e, w + 2 * e, 0.02, z, 1.2, 'beam', false); box3(x0 + w - e, y0 - e, 0.02, d + 2 * e, z, 1.2, 'beam', false); }
}
/** A thatched roof over [x0, y0, w, d] from eaves z, h high, its ridge along x (or y), its gable ends plastered. */
function thatch(K, x0, y0, w, d, z, h, alongY = false) {
  const { prism3 } = K, o = 0.05;
  if (alongY) { prism3(P3(x0 + w / 2, y0 - o, z), P3(x0 + w / 2, y0 + d + o, z), (w / 2 + o) * UNIT, h, 'thatch'); prism3(P3(x0 + w / 2, y0, z), P3(x0 + w / 2, y0 + d, z), (w / 2 - 0.01) * UNIT, h - 1, 'plaster', false); }
  else { prism3(P3(x0 - o, y0 + d / 2, z), P3(x0 + w + o, y0 + d / 2, z), (d / 2 + o) * UNIT, h, 'thatch'); prism3(P3(x0, y0 + d / 2, z), P3(x0 + w, y0 + d / 2, z), (d / 2 - 0.01) * UNIT, h - 1, 'plaster', false); }
}
/** A wattle fence from (ax, ay) to (bx, by): stakes and the woven hurdle between them. */
function wattle(box3, ax, ay, bx, by) {
  const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 0.15));
  for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; box3(x - 0.012, y - 0.012, 0.024, 0.024, 0, 6, 'log', false); }
  const [x0, x1] = [Math.min(ax, bx), Math.max(ax, bx)], [y0, y1] = [Math.min(ay, by), Math.max(ay, by)];
  box3(x0 - 0.008, y0 - 0.008, x1 - x0 + 0.016, y1 - y0 + 0.016, 1, 4, 'wattle', false);
}
/** A woodpile at (x, y): logs stacked along x, their cut ends showing. */
function woodpile(S, f, x, y, n = 3) {
  for (let r = 0; r < 2; r++) for (let i = 0; i < n - r; i++) {
    const yy = y + (i - (n - r - 1) / 2) * 0.05, z = 1.2 + r * 2.1;
    f.put(S.G.cyl, 'log', seg(P3(x - 0.09, yy, z), P3(x + 0.09, yy, z), [0, 0, 1], 0.022 * UNIT, 0.022 * UNIT));
    f.put(S.G.cyl, 'cut', seg(P3(x + 0.09, yy, z), P3(x + 0.094, yy, z), [0, 0, 1], 0.018 * UNIT, 0.018 * UNIT), false);
  }
}

/** A cottage of kind c (country-plan.js COTTAGES) in its square, fenced on its two near sides and on its far ones where fx, fy. */
export function putCottage(S, f, c, fx = true, fy = true) {
  const K = kit(S, f), { box3, ball } = K, x0 = -c.w / 2, y0 = -c.d / 2, F = 0.46;
  box3(x0 - 0.02, y0 - 0.02, c.w + 0.04, c.d + 0.04, 0, 1.6, 'plinth', false);
  box3(x0, y0, c.w, c.d, 0, c.h, 'plaster');
  timbers(box3, x0, y0, c.w, c.d, 1.6, c.h);
  if (c.jetty) { box3(x0 - 0.03, y0 - 0.03, c.w + 0.06, c.d + 0.06, c.h * 0.5, 1.4, 'beam', false); }
  thatch(K, x0, y0, c.w, c.d, c.h, c.along === 'y' ? 14 : 13, c.along === 'y');
  const cx = c.along === 'y' ? 0 : c.chimney * (c.w / 2 - 0.06), cy = c.along === 'y' ? c.chimney * (c.d / 2 - 0.06) : 0;
  box3(cx - 0.05, cy - 0.05, 0.1, 0.1, c.h - 2, 15 + (c.along === 'y' ? 2 : 1), 'stone'); // (its chimney, stone)
  box3(-0.05, y0 + c.d - 0.005, 0.1, 0.02, 0, 9, 'timber', false); // (its door, on the front: +y)
  for (const [u, z] of [[x0 + c.w * 0.22, 6], [x0 + c.w * 0.78 - 0.07, 6]]) box3(u, y0 + c.d - 0.004, 0.07, 0.015, z, 4, 'glass', false);
  box3(x0 + c.w - 0.004, -0.035, 0.015, 0.07, 6, 4, 'glass', false);
  if (c.byre) { box3(x0 + c.w, y0 + 0.04, 0.2, c.d - 0.08, 0, 9, 'timber'); thatch(K, x0 + c.w, y0 + 0.04, 0.2, c.d - 0.08, 9, 6, true); }
  // its garden: the vegetable plot, the woodpile, the fence
  const px = c.plot === 'right' ? 0.12 : -0.4, py = 0.24;
  box3(px, py, 0.28, 0.16, 0, 0.8, 'soil', false);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) ball(px + 0.05 + i * 0.065, py + 0.04 + j * 0.08, 1.8, 1.6, 'cabbage', false);
  woodpile(S, f, c.plot === 'right' ? -0.3 : 0.3, 0.3);
  wattle(box3, -F, F, F, F); wattle(box3, F, -F, F, F);
  if (fx) wattle(box3, -F, -F, -F, F);
  if (fy) wattle(box3, -F, -F, F, -F);
}

/** A Lordaeron pine: its trunk, and its crown in three tiers, dark and light. */
export function putPine(S, f, seed = 0) {
  const { cyl3 } = kit(S, f), lean = seed ? 0.01 : -0.01;
  cyl3(0, 0, 0.045, 0.03, 0, 16, 'bark');
  for (const [z, r, h, m] of [[7, 0.24, 20, 'pine'], [18, 0.19, 18, 'pinel'], [29, 0.13, 17, 'pine']]) cyl3(lean * z * 0.1, 0, r, 0.01, z, z + h, m);
}

/** The farmstead (round City's farm's yard: its middle at the anchor): a thatched farmhouse, a barn, a haystack, a cart. */
export function putFarmstead(S, f) {
  const K = kit(S, f), { cyl3, box3 } = K;
  box3(-1.9, -1.4, 0.9, 0.6, 0, 18, 'plaster');
  timbers(box3, -1.9, -1.4, 0.9, 0.6, 1, 18);
  thatch(K, -1.9, -1.4, 0.9, 0.6, 18, 13);
  box3(-1.18, -1.2, 0.12, 0.12, 16, 14, 'stone');
  box3(-1.5, -0.8 - 0.005, 0.12, 0.02, 0, 10, 'timber', false);
  for (const u of [-1.78, -1.28]) box3(u, -0.8 - 0.004, 0.08, 0.015, 7, 4, 'glass', false);
  box3(-0.4, -2.1, 1.1, 0.8, 0, 20, 'timber'); // (the barn)
  thatch(K, -0.4, -2.1, 1.1, 0.8, 20, 16, true);
  box3(0, -1.3 - 0.004, 0.3, 0.015, 0, 14, 'beam', false);
  cyl3(1.3, -1.3, 0.22, 0.2, 0, 8, 'hay'); cyl3(1.3, -1.3, 0.2, 0.01, 8, 21, 'hay'); // (a haystack)
  cyl3(1.0, -0.7, 0.14, 0.13, 0, 6, 'hay'); cyl3(1.0, -0.7, 0.13, 0.01, 6, 14, 'hay');
  box3(-0.7, 0.6, 0.4, 0.24, 4, 5, 'timber'); // (a hay cart)
  for (const s of [-1, 1]) f.put(S.G.cyl, 'beam', seg(P3(-0.55, 0.72 + s * 0.14, 4), P3(-0.55, 0.72 + s * 0.16, 4), [1, 0, 0], 4, 4));
  cyl3(-0.5, 0.72, 0.12, 0.08, 9, 13, 'hay');
}

/** A sheep, grazing: its fleece, its dark head down at the grass, its legs. */
export function putSheep(S, f) {
  const { box3 } = kit(S, f);
  for (const [x, y] of [[-0.05, -0.03], [-0.05, 0.03], [0.05, -0.03], [0.05, 0.03]]) box3(x - 0.008, y - 0.008, 0.016, 0.016, 0, 3, 'hoof', false);
  f.put(S.G.sphere, 'fleece', at(P3(0, 0, 5.4), LEVEL, [0.1 * UNIT, 0.065 * UNIT, 3]));
  f.put(S.G.sphere, 'hoof', at(P3(0.1, 0, 3.6), LEVEL, [0.035 * UNIT, 0.028 * UNIT, 1.6]));
}
/** A cow, grazing: its body, its head down at the grass, its legs. */
export function putCow(S, f) {
  const { box3 } = kit(S, f);
  for (const [x, y] of [[-0.09, -0.04], [-0.09, 0.04], [0.08, -0.04], [0.08, 0.04]]) box3(x - 0.012, y - 0.012, 0.024, 0.024, 0, 4, 'hoof', false);
  box3(-0.12, -0.055, 0.24, 0.11, 4, 5, 'hide');
  box3(0.12, -0.03, 0.07, 0.06, 2.5, 3.6, 'hide');
  box3(0.12, -0.04, 0.02, 0.08, 6, 1, 'plaster', false); // (its horns, pale)
}

/** The gold mine: a rocky outcrop, its mouth facing +y in a timber frame, rails out of it, an ore cart heaped with gold, a lantern. */
export function putGoldMine(S, f) {
  const K = kit(S, f), { cyl3, box3, ball } = K;
  for (const [x, y, z, r, m] of [[-0.4, -0.4, 6, 0.7, 'rock'], [0.35, -0.5, 4, 0.55, 'rockl'], [-0.55, 0.25, 3, 0.45, 'rockl'], [0.4, 0.2, 2, 0.42, 'rock'], [0, -0.1, 12, 0.5, 'rockl'], [0.6, -0.1, 1, 0.3, 'rock']]) {
    f.put(S.G.puff, m, at(P3(x, y, z), LEVEL, [r * UNIT, r * 0.9 * UNIT, r * 30]));
  }
  box3(-0.22, 0.62, 0.44, 0.06, 0, 15, 'darkstone', false); // (the mouth, dark)
  box3(-0.17, 0.66, 0.34, 0.02, 0, 12, 'iron', false);
  for (const x of [-0.24, 0.2]) box3(x, 0.66, 0.05, 0.05, 0, 15, 'beam'); // (its frame)
  box3(-0.28, 0.65, 0.56, 0.07, 14, 2.4, 'beam');
  for (const x of [-0.08, 0.08]) box3(x - 0.01, 0.7, 0.02, 0.6, 0, 0.8, 'iron', false); // (the rails)
  for (let i = 0; i < 4; i++) box3(-0.12, 0.74 + i * 0.15, 0.24, 0.03, 0, 0.5, 'log', false);
  box3(0.3, 0.95, 0.24, 0.16, 2, 5, 'timber'); // (the ore cart)
  for (const [u, v] of [[0.35, 1.0], [0.42, 1.06], [0.48, 1.0], [0.38, 1.08]]) ball(u, v, 7.4, 2, 'ore', false);
  cyl3(-0.32, 0.98, 0.015, 0.015, 0, 17, 'beam'); // (a lantern on a post)
  box3(-0.35, 0.95, 0.06, 0.06, 14, 3.5, 'glass');
  box3(-0.31, 0.6, 0.05, 0.05, 15, 5, 'gold', false); // (a gold-capped marker over the mouth)
}

const PUT = {
  cottage: (S, f, o) => putCottage(S, f, o.kind, o.fx, o.fy), pine: (S, f, o) => putPine(S, f, o.seed), oak: (S, f, o) => putOak(S, f, o.seed),
  farmstead: (S, f) => putFarmstead(S, f), sheep: (S, f) => putSheep(S, f), cow: (S, f) => putCow(S, f), goldmine: (S, f) => putGoldMine(S, f),
};
const nameOf = (kind, o) => (kind === 'cottage' ? cottageName(o.kind, o.fx, o.fy) : kind === 'pine' || kind === 'oak' ? `${kind}${o.seed || 0}.${o.k || 1}` : kind);

const LOOKS = new Map(); // (each look, worked out once: { keys, put, colours, frame, mass })
/**
 * Lays piece kind at map point (cx, cy): o its options (a cottage's kind and fences; a tree's seed and size k; a beast's
 * turn), place (what it last showed stays up while a new look bakes; '' for the many reused at once). False with no
 * WebGL (the stand-in's drawn instead).
 */
export function drawCountry(ctx, kind, cx, cy, { o = {}, place = '', palette = 'A' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const ts = treeSeason(kind, cx, cy, seasonOf()), facing = o.turn ? 1 : 0, name = `${palette}.${nameOf(kind, o)}${ts.mark}`, id = `${name}|${facing}`, { S, bk } = b;
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 400) LOOKS.clear();
    const colours = ts.mark ? treeColoursIn(coloursIn(palette), palette, ts.season, ts.clump) : coloursIn(palette);
    ensure(S, colours);
    const mass = massOf(kind, o);
    l = {
      keys: bk.keys({ subject: `country.${kind}`, band: '', stage: name, facing: String(facing) }),
      put: (f) => PUT[kind](S, f, o), colours, frame: { K: o.k || 1, psi: facing ? Math.PI / 2 : 0 },
      mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })),
    };
    LOOKS.set(id, l);
  }
  return showLook(bk, ctx, `country|${place || id}`, l, { wx: cx, wy: cy, ...SQUARES[kind], zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
