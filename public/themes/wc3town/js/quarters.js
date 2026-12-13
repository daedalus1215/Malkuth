// Human's quarters in 3D: a quarter's build (quarters-plan.js) put as solids, baked once per
// look through Warcraft Town's bake cache (bakery.js) and laid on the map like a sprite, as the works are (works.js); what
// moves is quarters-plan.js's, drawn live over it. A look is the building's stage (quarters-plan.js lookName), its
// palette and its team, baked by day; the night (and asleep, darker) is one multiply as it's drawn (§11.1). Every look
// goes to the bake cache as a parts object through its keys() ({ subject: 'quarter', band, stage, phase }), never as a
// key built by hand. While a building's new look bakes, the look it last showed stays up.
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, mulShade, heldZoom, showLook } from './bakery.js';
import { ASLEEP } from './tower-plan.js';
import { SQUARE } from './works-plan.js';
import { coloursOf } from './quarters-plan.js';

export { drawFlame, drawPeasant } from './tower.js'; // (the shared flame as the tower draws it, and its peasant)

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/** A putter (quarters-plan.js's build interface) over the kit, into frame f on S. */
function putter(S, f) {
  const K = kit(S, f);
  return {
    box: (x, y, w, d, z, h, m, ink = true) => K.box3(x, y, w, d, z, h, m, ink),
    cyl: (x, y, r0, r1, z0, z1, m, ink = true) => K.cyl3(x, y, r0, r1, z0, z1, m, ink),
    gable: (x0, y0, w, d, z, h, m, alongY = false) => {
      if (alongY) K.prism3(P3(x0 + w / 2, y0 - 0.04, z), P3(x0 + w / 2, y0 + d + 0.04, z), (w / 2 + 0.05) * UNIT, h, m);
      else K.prism3(P3(x0 - 0.04, y0 + d / 2, z), P3(x0 + w + 0.04, y0 + d / 2, z), (d / 2 + 0.05) * UNIT, h, m);
    },
    pyr: (x, y, side, z0, h, m) => K.pyr3(x, y, side, z0, h, m),
    ball: (x, y, z, r, m) => K.ball(x, y, z, r, m),
    barrel: (x, y, z = 0) => K.barrel3(x, y, z),
  };
}

/** Puts set's building at stage st as solids into frame f on S: on its plinth (the bake's, and the bake bench's). */
export function putQuarter(S, f, set, st) {
  const P = putter(S, f);
  P.box(-0.88, -0.88, 1.76, 1.76, 0, 0.5, 'plinth', false);
  set.put(P, st);
}

const LOOKS = new Map(); // (a look's id → { parts, keys, put, colours, mass })

/**
 * Draws set's building at stage st (geometry g) at map point (cx, cy) on ctx, its foot there, in palette and team: its
 * baked look, darkened by the night (and asleep), or what stands in while it bakes. Returns false with no WebGL (the
 * caller draws it flat), else what the bake cache did.
 */
export function drawQuarter(ctx, cx, cy, set, st, g, { palette = 'A', team, place, asleep = false }) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, stage = set.lookName(st, palette), id = `${stage}|${team}`;
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 600) LOOKS.clear();
    const colours = coloursOf(palette, team);
    ensure(S, colours);
    const mass = set.massOf(g), parts = { subject: 'quarter', band: team, stage, phase: 0 };
    l = { parts, keys: bk.keys(parts), put: (f) => putQuarter(S, f, set, st), colours, mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material] || '#c8c2b6') })) };
    LOOKS.set(id, l);
  }
  const shade = asleep ? mulShade(nightShade(), ASLEEP) : nightShade();
  return showLook(bk, ctx, `quarter|${place}`, l, { wx: cx, wy: cy, ...SQUARE, zoom: heldZoom(zoomOf(ctx)), shade });
}
