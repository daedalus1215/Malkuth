// Human's ways and river in 3D (spec §14.1, §14.3, §4, §18): the brazier, the market square's cross, well and
// oaks, the stone arch bridge's two sides, the barges, and a harbour basin's lock and harbour light, built with the kit (kit.js), baked once per look through
// Warcraft Town's bake cache (bakery.js) and laid on the map like a sprite; what moves or shines is ways-plan.js's,
// drawn live over it. Baked by day; the night is one multiply as it's drawn (spec §11.1), so dusk never re-bakes them.
// A zoom under way bakes nothing till it settles.
//
// The brazier and the trees start from the prototype's (prototype/race-agent, prototype-race-inked.html: brazier(),
// tree3()); the bridge from its Stone footbridge (bridge()), flattened to the road's level so the traffic keeps its
// lanes over it, its arch on its face over the water; the well from its herb garden's (gardenB()).
import { at } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook, seasonOf } from './bakery.js';
import { coloursIn, SQUARES, massOf, bargeName, psiOfFacing, LOCK_HALF } from './ways-plan.js';
import { treeSeason } from './country-plan.js';
import { treeColoursIn } from './palettes.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };
const PARTS = Object.freeze({ tunic: '#6b7f4a', skin: '#e0b48a' }); // (the bargeman's)

/** A brazier: a stone foot, an iron stem, its bowl, the coals in it (the prototype's). */
export function putBrazier(S, f) {
  const { cyl3 } = kit(S, f);
  cyl3(0, 0, 0.14, 0.12, 0, 4, 'plinth');
  cyl3(0, 0, 0.05, 0.04, 4, 16, 'iron');
  cyl3(0, 0, 0.06, 0.16, 16, 22, 'iron');
  cyl3(0, 0, 0.13, 0.13, 21, 22, 'charcoal', false);
}

/** An oak (the prototype's tree3, broader): its trunk, and its crown in four balls of two greens. seed: which way it leans. */
export function putOak(S, f, seed = 0) {
  const { cyl3, ball } = kit(S, f), s = seed % 2 ? 1 : -1, h = 40, r = 0.4 * UNIT;
  cyl3(0, 0, 0.07, 0.05, 0, h * 0.5, 'bark');
  cyl3(0.04 * s, 0.02, 0.025, 0.02, h * 0.32, h * 0.6, 'bark', false); // (a bough)
  ball(0, 0, h * 0.66, r, 'leaf');
  ball(-0.14, 0.1, h * 0.52, r * 0.72, 'leaf');
  ball(0.13 * s, -0.1, h * 0.58, r * 0.66, 'leafl');
  ball(0.05, -0.04, h * 0.88, r * 0.6, 'leafl');
}

/** The market cross: three steps, a shaft, its head a cross with a gold boss. */
export function putCross(S, f) {
  const { cyl3, box3, ball } = kit(S, f);
  cyl3(0, 0, 0.42, 0.42, 0, 3, 'plinth');
  cyl3(0, 0, 0.31, 0.31, 3, 6, 'stone');
  cyl3(0, 0, 0.2, 0.2, 6, 9, 'plinth');
  box3(-0.09, -0.09, 0.18, 0.18, 9, 5, 'stone'); // (its socket)
  box3(-0.045, -0.045, 0.09, 0.09, 14, 24, 'stone');
  box3(-0.045, -0.19, 0.09, 0.38, 31, 5, 'stone'); // (the cross's arms, across the square to the view)
  box3(-0.045, -0.045, 0.09, 0.09, 38, 5, 'stone');
  ball(0.05, 0, 33.5, 2, 'gold', false);
}

/** The well: a round stone kerb, the water in it, two posts, its windlass, a little thatched roof (the prototype's herb garden well). */
export function putWell(S, f) {
  const { cyl3, box3, prism3 } = kit(S, f);
  cyl3(0, 0, 0.2, 0.2, 0, 9, 'stone');
  cyl3(0, 0, 0.21, 0.21, 8, 9.5, 'plinth', false);
  cyl3(0, 0, 0.15, 0.15, 8.6, 9.2, 'water', false);
  for (const s of [-1, 1]) box3(s * 0.19 - 0.025, -0.025, 0.05, 0.05, 9, 15, 'beam');
  f.put(S.G.cyl, 'beam', at(P3(0, 0, 18), [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [1.4, 0.38 * UNIT, 1.4]), false); // (the windlass, across)
  box3(-0.03, -0.03, 0.06, 0.06, 12, 4, 'barrel', false); // (its bucket, wound up)
  prism3(P3(0, -0.3, 23), P3(0, 0.3, 23), 0.3 * UNIT, 9, 'thatch');
}

/** One side of a stone arch bridge, along x through its anchor: its parapet and coping, a pier at each end, a lantern on each. */
function putParapet(S, f) {
  const { cyl3, box3, pyr3 } = kit(S, f);
  box3(-0.9, -0.06, 1.8, 0.12, 0, 6, 'stone');
  box3(-0.92, -0.08, 1.84, 0.16, 6, 1.4, 'plinth', false);
  for (const x of [-1.02, 1.02]) {
    box3(x - 0.1, -0.1, 0.2, 0.2, 0, 10, 'stone');
    box3(x - 0.11, -0.11, 0.22, 0.22, 10, 1.2, 'plinth', false);
    cyl3(x, 0, 0.015, 0.015, 11, 12.5, 'iron', false); // (the lantern: iron, its glass, its cap)
    box3(x - 0.04, -0.04, 0.08, 0.08, 12.5, 4, 'glass');
    pyr3(x, 0, 0.11, 16.5, 2.5, 'iron');
  }
}
/** The bridge's far side. */
export function putBridgeFar(S, f) { putParapet(S, f); }
/** The bridge's near side: its parapet, and under it, on its face over the water, the arch: its spandrel and its ring of voussoirs. */
export function putBridgeNear(S, f) {
  putParapet(S, f);
  const { box3 } = kit(S, f), N = 18, X0 = -0.94, X1 = 0.94, low = -14;
  const arch = (x) => { const u = ((x - X0) / (X1 - X0)) * 2 - 1; return low + (Math.abs(u) > 1 ? 0 : 10 * Math.sqrt(1 - u * u)); }; // (its soffit: a round arch, low at the piers)
  for (let i = 0; i < N; i++) {
    const xa = X0 + (i / N) * (X1 - X0), xb = xa + (X1 - X0) / N, z = Math.max(arch(xa), arch(xb));
    box3(xa, 0.02, xb - xa, 0.07, z, -z, 'stone', false); // (the spandrel, from the arch up to the deck)
    box3(xa, 0.07, xb - xa, 0.03, z - 0.6, 2.6, 'plinth', false); // (a voussoir)
    box3(xa, -0.6, xb - xa, 0.62, z - 1.2, 1.2, 'darkstone', false); // (the arch's barrel, its underside going back into the shade)
  }
  for (const x of [-1.12, 0.94]) box3(x, -0.04, 0.18, 0.13, low, -low, 'stone'); // (the abutments)
}

/** A barge along +x (its bow): its hull, its cargo, a mast and a plain square sail or not, its bargeman at the stern. */
export function putBarge(S, f, o) {
  const { cyl3, box3, ball, barrel3 } = kit(S, f), c = Math.SQRT1_2;
  box3(-0.42, -0.15, 0.78, 0.3, 0, 4.5, 'hull');
  f.put(S.G.box, 'hull', at(P3(0.36, 0, 2.25), [[c, c, 0], [-c, c, 0], [0, 0, 1]], [0.21 * UNIT, 0.21 * UNIT, 4.5])); // (its bow, a point)
  box3(-0.44, -0.16, 0.8, 0.32, 4.5, 0.8, 'plank', false); // (its gunwale)
  if (o.cargo === 'barrels') for (const [x, y] of [[-0.15, -0.07], [-0.15, 0.07], [0.05, -0.07], [0.05, 0.07], [0.2, 0]]) barrel3(x, y, 2);
  else if (o.cargo === 'sacks') for (const [x, y, z] of [[-0.2, -0.07, 4], [-0.2, 0.07, 4], [0, -0.07, 4], [0, 0.07, 4], [-0.1, 0, 7], [0.18, 0, 4]]) f.put(S.G.sphere, 'sack', at(P3(x, y, z), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.09 * UNIT, 0.065 * UNIT, 2.6]));
  else for (let i = 0; i < 5; i++) { const y = -0.1 + (i % 3) * 0.1, z = 3 + (i > 2 ? 3.6 : 0) + 1.8; f.put(S.G.cyl, 'log', at(P3(-0.3, y + (i > 2 ? 0.05 : 0), z), [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [0.045 * UNIT, 0.6 * UNIT, 0.045 * UNIT])); }
  if (o.sail) {
    cyl3(0.1, 0, 0.018, 0.014, 4, 34, 'beam');
    box3(0.08, -0.22, 0.03, 0.44, 30, 1.4, 'beam', false); // (its yard)
    box3(0.11, -0.2, 0.012, 0.4, 13, 17, 'sail'); // (its sail, plain: never a team's)
  }
  cyl3(-0.34, 0, 0.045, 0.04, 4.5, 13, 'tunic'); // (the bargeman)
  ball(-0.34, 0, 15, 2.2, 'skin');
}

/** A harbour basin's lock across its mouth (along y; anchored a dip down, on the water): two timber gate leaves, closed,
 * a walkway along their tops, and their balance beams out over the quay. */
export function putLock(S, f) {
  const { box3 } = kit(S, f), h = LOCK_HALF;
  for (const [y0, y1] of [[-h, -0.02], [0.02, h]]) box3(-0.04, y0, 0.08, y1 - y0, 0, 7.5, 'timber');
  box3(-0.06, -h, 0.12, 2 * h, 7.5, 0.8, 'plank', false); // (the walkway over them)
  for (const s of [-1, 1]) box3(-0.34, s * (h - 0.06) - 0.025, 0.3, 0.05, 7, 1.6, 'beam'); // (the balance beams)
}
/** A harbour light on its pierhead: a stone post, an iron stem, its lantern (warm glass), an iron cap. */
export function putHarbourLight(S, f) {
  const { cyl3, box3 } = kit(S, f);
  cyl3(0, 0, 0.13, 0.11, 0, 9, 'stone');
  cyl3(0, 0, 0.03, 0.03, 9, 22, 'iron');
  box3(-0.06, -0.06, 0.12, 0.12, 22, 6, 'glass');
  cyl3(0, 0, 0.09, 0.001, 28, 32, 'iron');
}

const PUT = {
  brazier: (S, f) => putBrazier(S, f), cross: (S, f) => putCross(S, f), well: (S, f) => putWell(S, f), oak: (S, f, o) => putOak(S, f, o.seed),
  bridgeFar: (S, f) => putBridgeFar(S, f), bridgeNear: (S, f) => putBridgeNear(S, f), barge: (S, f, o) => putBarge(S, f, o),
  lock: (S, f) => putLock(S, f), harbourlight: (S, f) => putHarbourLight(S, f),
};

const LOOKS = new Map(); // (each look, worked out once: { keys, put, colours, frame, mass })
/**
 * Lays piece kind at map point (cx, cy) (its anchor; z: how far up, the barges' below the bank): o its options (an
 * oak's seed; a barge's cargo, sail and facing, 0–15), place (what it last showed stays up while a new look bakes). False
 * with no WebGL (the stand-in's drawn instead).
 */
export function drawPiece(ctx, kind, cx, cy, { o = {}, place = '', palette = 'A', z = 0 } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, facing = o.facing ?? 0, ts = treeSeason(kind, cx, cy, seasonOf()); // (an oak by the river: in its season, as the country's are)
  const name = `${palette}.${kind === 'barge' ? bargeName(o) : kind === 'oak' ? `oak${(o.seed || 0) % 2}` : kind}${ts.mark}`, id = `${name}|${facing}`;
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 400) LOOKS.clear();
    const own = { ...coloursIn(palette), ...PARTS }, colours = ts.mark ? treeColoursIn(own, palette, ts.season, ts.clump) : own;
    ensure(S, colours);
    const mass = massOf(kind, o);
    l = {
      keys: bk.keys({ subject: `ways.${kind}`, band: '', stage: name, facing: String(facing) }),
      put: (f) => PUT[kind](S, f, o), colours, frame: { K: 1, psi: psiOfFacing(facing) },
      mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })),
    };
    LOOKS.set(id, l);
  }
  return showLook(bk, ctx, `ways|${place || id}`, l, { wx: cx, wy: cy, z, ...SQUARES[kind], zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
