// Human's industrial estate in 3D (spec §16.6, §18): its supply wagons, oxen at their troughs, stacks of goods
// and low braziers, baked once per look through Warcraft Town's bake cache (bakery.js) and laid on the map like
// sprites; a brazier's fire is estate-plan.js's, live over it. A look is the piece (estate-plan.js lookName: its kind,
// goods, oxen, the way it faces) and its palette, baked by day; the night is one multiply as it's drawn (§11.1). Every
// look goes to the bake cache as a parts object through its keys(), never as a key built by hand.
import { seg, at, AXES } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom } from './bakery.js';
import { SQUARE, coloursOf, lookName, massOf } from './estate-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };
const shaft = (S, f, a, b, r, m, ink = true) => f.put(S.G.cyl, m, seg(a, b, [0, 0, 1], r, r), ink);

/** A piece's solids round its middle, along +x (its turn is the frame's). */
export function putPiece(S, f, pc) {
  const K = kit(S, f), { box3, cyl3 } = K;
  if (pc.kind === 'wagon') { // (a supply wagon in its bay: spoked wheels, a plank bed, a canvas tilt, its shafts down)
    for (const u of [-0.2, 0.2]) for (const v of [-0.15, 0.15]) shaft(S, f, P3(u, v - 0.015, 4.5), P3(u, v + 0.015, 4.5), 4.5, 'oak');
    box3(-0.3, -0.14, 0.6, 0.28, 4.5, 3.5, 'plank');
    f.put(S.G.cyl, 'canvas', seg(P3(-0.28, 0, 9), P3(0.28, 0, 9), [0, 0, 1], 0.14 * UNIT, 9));
    for (const u of [-0.24, 0, 0.24]) f.put(S.G.cyl, 'oak', seg(P3(u - 0.01, 0, 9), P3(u + 0.01, 0, 9), [0, 0, 1], 0.145 * UNIT, 9.3), false);
    for (const v of [-0.07, 0.07]) shaft(S, f, P3(0.3, v, 5.5), P3(0.62, v, 0.6), 0.8, 'oak');
    if (pc.ox) { // (its oxen unhitched, at a trough beside it)
      box3(-0.26, 0.24, 0.48, 0.12, 0, 4.5, 'timber'); box3(-0.24, 0.26, 0.44, 0.08, 3.5, 1.2, 'water', false);
      box3(-0.14, 0.4, 0.28, 0.12, 4, 6, 'ox');
      for (const u of [-0.11, 0.09]) for (const v of [0.41, 0.49]) box3(u, v, 0.03, 0.03, 0, 4.5, 'ox', false);
      box3(-0.24, 0.41, 0.1, 0.1, 6.5, 4.5, 'ox');
      for (const v of [0.4, 0.51]) shaft(S, f, P3(-0.21, v, 10.5), P3(-0.19, v + (v > 0.45 ? 0.04 : -0.04), 13), 0.5, 'horn', false);
    }
  } else if (pc.kind === 'goods') { // (a stack down the middle, n high)
    for (let i = 0; i < pc.n; i++) {
      const z = i * 9;
      if (pc.goods === 'crates') for (const u of [-0.24, 0.02]) box3(u, -0.14, 0.24, 0.28, z, 9, 'crate');
      else if (pc.goods === 'barrels') for (const u of [-0.24, -0.08, 0.08, 0.24]) for (const v of [-0.07, 0.07]) { cyl3(u, v, 0.075, 0.075, z, z + 8.5, 'barrel'); cyl3(u, v, 0.08, 0.08, z + 2, z + 3, 'iron', false); }
      else if (pc.goods === 'stone') for (const u of [-0.32, -0.1, 0.12]) box3(u + (i % 2) * 0.05, -0.15, 0.2, 0.3, z, 8.5, i % 2 ? 'darkstone' : 'stone');
      else for (const v of [-0.12, 0, 0.12]) shaft(S, f, P3(-0.36, v + (i % 2) * 0.06 - 0.03, z + 4), P3(0.36, v + (i % 2) * 0.06 - 0.03, z + 4), 4.2, 'log');
    }
    if (pc.goods === 'timber') for (const u of [-0.3, 0.3]) box3(u - 0.02, -0.2, 0.04, 0.4, 0, 1.6, 'oak', false); // (its bearers)
  } else { // (a low brazier on the ground: a stone ring, an iron bowl on it, embers)
    cyl3(0, 0, 0.13, 0.12, 0, 4, 'plinth');
    cyl3(0, 0, 0.09, 0.11, 4, 7, 'iron');
    f.put(S.G.dome, 'ember', at(P3(0, 0, 6.5), AXES, [0.09 * UNIT, 0.09 * UNIT, 1.5]), false);
  }
}

const LOOKS = new Map(); // (a look's id → { parts, keys, put, colours, mass, frame, sq })

/** Draws estate piece pc (estate-plan.js pieceOf) at map point (gx, gy), in palette: its bake, or what stands in. */
export function drawPiece(ctx, pc, gx, gy, { palette = 'A' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, stage = lookName(pc, palette);
  let l = LOOKS.get(stage);
  if (!l) {
    if (LOOKS.size > 200) LOOKS.clear();
    const colours = coloursOf(palette);
    ensure(S, colours);
    const flat = { ...pc, turn: 0 }, mass = massOf(pc), parts = { subject: 'estate', band: '', stage, phase: 0 };
    l = { parts, keys: bk.keys(parts), put: (f) => putPiece(S, f, flat), colours, frame: { psi: (pc.turn * Math.PI) / 2 }, sq: SQUARE[pc.kind], mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })) };
    LOOKS.set(stage, l);
  }
  return bk.look(ctx, l.keys, { wx: gx, wy: gy, ...l.sq, zoom: heldZoom(zoomOf(ctx)), put: l.put, colours: l.colours, frame: l.frame, shade: nightShade(), mass: l.mass() });
}
