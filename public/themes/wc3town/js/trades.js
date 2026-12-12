// Human's Trades pieces in 3D (spec §7, §4, §18): the banner pole, the farm, the lumber mill and the
// blacksmith, built with the kit (kit.js), baked once per look through Warcraft Town's bake cache (bakery.js) and laid
// on the map like a sprite; what moves is trades-plan.js's, drawn live over it. Baked by day; the night is one
// multiply as it's drawn (spec §11.1), so neither dusk nor dawn re-bakes them. A zoom under way bakes nothing till it
// settles; while a piece's new look bakes (the farm's stooks piled higher, the banner turned), its last stays up.
//
// The lumber mill turns to face the street its carts call from (the bake's facing); the blacksmith's smith is the
// figures' peasant, hammering (figures.js).
import { seg } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook } from './bakery.js';
import { figures } from './figures.js';
import { HUMAN } from './human-figures.js';
import { coloursIn, SQUARES, STOOKS, ANVIL, SAW, bannerOf, lookName, massOf, psiOf, smithAt } from './trades-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/** A timber-framed wall's posts round [x0, y0, w, d], h high (the castle's half-timber, as posts at the corners and between). */
function posts(box3, x0, y0, w, d, h, every = 0.3) {
  const at = new Set();
  for (let u = 0; u <= w + 1e-6; u += Math.min(every, w)) { at.add(`${x0 + u},${y0}`); at.add(`${x0 + u},${y0 + d}`); }
  for (let v = 0; v <= d + 1e-6; v += Math.min(every, d)) { at.add(`${x0},${y0 + v}`); at.add(`${x0 + w},${y0 + v}`); }
  for (const k of at) { const [x, y] = k.split(',').map(Number); box3(x - 0.02, y - 0.02, 0.04, 0.04, 0, h, 'beam', false); }
  for (const z of [h * 0.5, h - 1.2]) { box3(x0 - 0.01, y0 + d - 0.01, w + 0.02, 0.02, z, 1.2, 'beam', false); box3(x0 + w - 0.01, y0 - 0.01, 0.02, d + 0.02, z, 1.2, 'beam', false); }
}
/** A log lying from (x0, y0, z) to (x1, y1, z), radius r squares, its sawn ends showing. */
function log(S, f, x0, y0, x1, y1, z, r) {
  f.put(S.G.cyl, 'log', seg(P3(x0, y0, z), P3(x1, y1, z), [0, 0, 1], r * UNIT, r * UNIT));
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (const [x, y, s] of [[x0, y0, -1], [x1, y1, 1]]) f.put(S.G.cyl, 'cut', seg(P3(x + ux * s * 0.004, y + uy * s * 0.004, z), P3(x + ux * s * 0.012, y + uy * s * 0.012, z), [0, 0, 1], r * 0.86 * UNIT, r * 0.86 * UNIT), false);
}
/** A gabled roof over [x0, y0, w, d] at eaves z, h high, its ridge along x (or y: alongY), its gable ends in wall. */
function gable(K, x0, y0, w, d, z, h, roof, wall, alongY = false) {
  const { prism3 } = K;
  if (alongY) {
    prism3(P3(x0 + w / 2, y0 - 0.06, z), P3(x0 + w / 2, y0 + d + 0.06, z), (w / 2 + 0.06) * UNIT, h, roof);
    prism3(P3(x0 + w / 2, y0 - 0.01, z), P3(x0 + w / 2, y0 + d + 0.01, z), (w / 2 - 0.01) * UNIT, h - 1, wall, false);
  } else {
    prism3(P3(x0 - 0.06, y0 + d / 2, z), P3(x0 + w + 0.06, y0 + d / 2, z), (d / 2 + 0.06) * UNIT, h, roof);
    prism3(P3(x0 - 0.01, y0 + d / 2, z), P3(x0 + w + 0.01, y0 + d / 2, z), (d / 2 - 0.01) * UNIT, h - 1, wall, false);
  }
}

/** The banner pole: a stone plinth, a tall pole, its banner (in the colour it's turned to) on a crossbar, a gold finial. */
export function putBannerPole(S, f) {
  const K = kit(S, f), { cyl3, box3, ball } = K;
  box3(-0.22, -0.22, 0.44, 0.44, 0, 4, 'plinth');
  box3(-0.15, -0.15, 0.3, 0.3, 4, 4, 'stone');
  cyl3(0, 0, 0.035, 0.026, 8, 82, 'beam');
  for (const z of [10, 30]) cyl3(0, 0, 0.042, 0.042, z, z + 1.5, 'iron', false);
  box3(-0.015, -0.02, 0.03, 0.4, 74, 1.6, 'beam');
  box3(-0.008, 0.03, 0.016, 0.33, 42, 32, 'banner');
  box3(-0.012, 0.03, 0.024, 0.33, 42, 2, 'gold', false);
  box3(-0.012, 0.03, 0.024, 0.33, 72, 2, 'gold', false);
  ball(0.012, 0.195, 59, 2.6, 'gold', false);
  ball(0, 0, 83.5, 2.2, 'gold');
}

/** The farm: a thatched barn, a wheatfield, a haystack, a wattle fence; its stooks, n of them, in the stubble. */
export function putFarm(S, f, n) {
  const K = kit(S, f), { cyl3, box3 } = K;
  box3(-0.95, -0.95, 1.9, 1.9, 0, 0.8, 'stubble', false);
  for (let i = 0; i < 6; i++) box3(0.12, -0.9 + i * 0.13, 0.8, 0.09, 0.8, 4.5, 'wheat', false); // (the wheat still standing, in rows)
  box3(-0.88, -0.88, 0.9, 0.7, 0, 18, 'plaster');
  posts(box3, -0.88, -0.88, 0.9, 0.7, 18);
  box3(-0.5, -0.19, 0.24, 0.025, 0, 12, 'beam', false); // (its door)
  gable(K, -0.88, -0.88, 0.9, 0.7, 18, 15, 'thatch', 'plaster');
  cyl3(-0.55, 0.5, 0.2, 0.18, 0, 7, 'hay'); cyl3(-0.55, 0.5, 0.18, 0.01, 7, 19, 'hay'); // (a haystack)
  for (let u = -0.92; u < 0; u += 0.16) box3(u, 0.9, 0.03, 0.03, 0, 6, 'log', false); // (a wattle fence along the front)
  box3(-0.93, 0.895, 0.93, 0.02, 2, 2.5, 'log', false);
  for (const [x, y] of STOOKS.slice(0, n)) { cyl3(x, y, 0.095, 0.02, 0.8, 14, 'hay'); cyl3(x, y, 0.06, 0.055, 7, 8.4, 'beam', false); }
}

/** The lumber mill, facing +y (the street its carts come from): the mill shed, the saw bench, logs behind, planks at the front. */
export function putLumberMill(S, f) {
  const K = kit(S, f), { cyl3, box3 } = K;
  box3(-0.95, -0.95, 1.9, 1.9, 0, 0.6, 'earth', false);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) log(S, f, -0.85, -0.86 + row * 0.055 + i * 0.11, 0.65, -0.86 + row * 0.055 + i * 0.11, 0.6 + 3.2 + row * 5.6, 0.052); // (the logs, piled)
  box3(-0.78, -0.42, 1.15, 0.76, 0, 20, 'timber');
  posts(box3, -0.78, -0.42, 1.15, 0.76, 20, 0.29);
  box3(-0.5, 0.335, 0.42, 0.02, 0, 15, 'beam', false); // (its great door)
  gable(K, -0.78, -0.42, 1.15, 0.76, 20, 15, 'shingle', 'timber');
  for (const [x, y] of [[0.42, 0.12], [0.9, 0.12], [0.42, 0.5], [0.9, 0.5]]) box3(x - 0.025, y - 0.025, 0.05, 0.05, 0, 17, 'beam'); // (the saw's lean-to)
  box3(0.36, 0.06, 0.6, 0.5, 17, 1.4, 'shingle');
  box3(0.48, 0.24, 0.3, 0.14, 0, 7, 'plank'); // (the saw bench, a log on it)
  log(S, f, 0.53, 0.1, 0.53, 0.5, 8.6, 0.04);
  f.put(S.G.cyl, 'blade', seg(P3(SAW[0] - 0.008, SAW[1], SAW[2]), P3(SAW[0] + 0.008, SAW[1], SAW[2]), [0, 0, 1], 0.09 * UNIT, 0.09 * UNIT));
  for (const [x, y, k] of [[-0.88, 0.5, 3], [-0.42, 0.55, 2]]) for (let j = 0; j < k; j++) box3(x, y, 0.38, 0.3, 0.6 + j * 2.6, 2.4, 'plank'); // (planks stacked for the carts)
  cyl3(0.2, 0.7, 0.1, 0.1, 0, 2, 'log'); // (a chopping block)
}

/** The blacksmith: a stone forge house and its chimney, the hearth, the open smithy beside it, the anvil, a quench barrel. */
export function putBlacksmith(S, f) {
  const K = kit(S, f), { cyl3, box3, barrel3 } = K;
  box3(-0.95, -0.95, 1.9, 1.9, 0, 0.6, 'earth', false);
  box3(-0.88, -0.88, 0.88, 0.72, 0, 22, 'stone');
  gable(K, -0.88, -0.88, 0.88, 0.72, 22, 12, 'shingle', 'stone');
  box3(-0.59, -0.59, 0.2, 0.2, 0, 50, 'darkstone');
  box3(-0.62, -0.62, 0.26, 0.26, 47, 3, 'darkstone', false);
  box3(-0.46, -0.16, 0.32, 0.24, 0, 8, 'darkstone'); // (the hearth, out from the forge's front)
  box3(-0.43, -0.13, 0.26, 0.18, 8, 0.8, 'ember', false);
  for (const [x, y] of [[0.08, -0.75], [0.85, -0.75], [0.08, 0.2], [0.85, 0.2]]) box3(x - 0.025, y - 0.025, 0.05, 0.05, 0, 18, 'beam'); // (the smithy's posts)
  gable(K, 0.05, -0.78, 0.83, 1.01, 18, 8, 'shingle', 'beam', true);
  box3(ANVIL[0] - 0.06, ANVIL[1] - 0.05, 0.12, 0.1, 0, 4, 'log'); // (the anvil on its stump)
  box3(ANVIL[0] - 0.09, ANVIL[1] - 0.04, 0.18, 0.08, 4, 3, 'iron');
  f.put(S.G.cone, 'iron', seg(P3(ANVIL[0] + 0.09, ANVIL[1], 5.5), P3(ANVIL[0] + 0.16, ANVIL[1], 5.5), [0, 0, 1], 0.03 * UNIT, 0.03 * UNIT), false);
  barrel3(0.72, 0.42);
  box3(0.15, -0.7, 0.03, 0.4, 6, 9, 'beam', false); // (a rack of tools on the back wall)
  for (let i = 0; i < 4; i++) box3(0.17, -0.65 + i * 0.09, 0.02, 0.02, 7, 7, 'iron', false);
}

const PUT = { bannerpole: (S, f) => putBannerPole(S, f), farm: (S, f, o) => putFarm(S, f, o.stooks), lumbermill: (S, f) => putLumberMill(S, f), blacksmith: (S, f) => putBlacksmith(S, f) };

const LOOKS = new Map(); // (each look, worked out once: { keys, put, colours, frame, mass })
let F = null;
/**
 * Lays Trades piece kind at (cx, cy) on the map (its middle): side (its turn: the banner's colour, the mill's
 * facing), stooks (the farm's), place (its id: what it last showed stays up while a new look bakes). False with no
 * WebGL (the stand-in's drawn instead).
 */
export function drawTrade(ctx, kind, cx, cy, { side = 0, stooks = 1, place = '', palette = 'A' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, o = { side, stooks }, name = `${palette}.${lookName(kind, o)}`, facing = kind === 'lumbermill' ? ((side % 4) + 4) % 4 : 0;
  const id = `${name}|${facing}`;
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 200) LOOKS.clear();
    const colours = { ...coloursIn(palette), banner: bannerOf(side) };
    ensure(S, colours);
    const mass = massOf(kind, o);
    l = {
      keys: bk.keys({ subject: `trade.${kind}`, band: kind === 'bannerpole' ? colours.banner : '', stage: name, facing: String(facing) }),
      put: (f) => PUT[kind](S, f, o), colours, frame: { K: 1, psi: psiOf(facing) },
      mass: () => mass.map((m) => ({ ...m, hex: dim(m.material === 'banner' ? colours.banner : colours[m.material]) })),
    };
    LOOKS.set(id, l);
  }
  return showLook(bk, ctx, `trade|${place}`, l, { wx: cx, wy: cy, ...SQUARES[kind], zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}

/** The blacksmith's smith at the anvil, hammering (figures.js), at its middle (cx, cy); off: its own phase. */
export function drawSmith(ctx, cx, cy, t, off = 0) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  F ??= figures(b.S, b.bk, HUMAN);
  return F.draw(ctx, { kind: 'peasant', ...smithAt(cx, cy), t, off, team: '#7a5233' }, { zoom: heldZoom(zoomOf(ctx)) });
}
