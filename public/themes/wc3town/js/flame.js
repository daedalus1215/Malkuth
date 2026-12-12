// Warcraft Town's flame in 3D (docs/specs/warcraft-town.md §5.2: one flame shared by every race; §18): three tongues
// licking up, baked in a loop of 8 through Warcraft Town's bake cache (bakery.js) and laid alight, with no night on
// it. Its flat stand-in, the smoke and where a building's flames sit are flame-plan.js's.
import { seg } from '../../../solid/solid.js';
import { viewState } from '../../../fieldguide/dim.js';
import { bakery, frameStart, zoomOf, heldZoom } from './bakery.js';
import { FLAME } from './flame-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/** One flame, phase p of its loop of 8: three tongues licking up. */
export function putFlame(S, f, p) {
  const ph = (p / 8) * Math.PI * 2;
  for (const [x, y, s, o] of [[0, 0, 1, 0], [-3.5, 2.5, 0.7, 2.1], [3, -2.5, 0.75, 4.2]]) {
    const h = 15 * s * (0.85 + 0.25 * Math.sin(ph + o)), lean = 2.2 * Math.sin(ph * 2 + o);
    f.put(S.G.cone, 'flame.o', seg([x, y, 0], [x + lean, y, h], [0, 1, 0], 4.2 * s, 4.2 * s));
    f.put(S.G.cone, 'flame.y', seg([x, y + 0.6, 0], [x + lean * 0.7, y + 0.6, h * 0.6], [0, 1, 0], 2.4 * s, 2.4 * s), false);
  }
}

const LOOKS = new Map(); // (a phase → its look: { keys, put })
const COLOURS = Object.freeze({ 'flame.o': FLAME['flame.o'], 'flame.y': FLAME['flame.y'] });
const FRAME = Object.freeze({ K: 1.5, psi: 0 }), SQ = Object.freeze({ B: 32, cy: -18 }); // (a flame a little over the prototype's size)

/** A flame at (wx, wy, z), flickering (t: seconds; ph: its own phase). Returns false with no WebGL. */
export function drawFlame(ctx, wx, wy, z, t, ph = 0) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const p = Math.floor(t * 10 + ph) % 8;
  let l = LOOKS.get(p);
  if (!l) {
    ensure(b.S, FLAME);
    l = { keys: b.bk.keys({ subject: 'flame', stage: 'part', phase: p }), put: (f) => putFlame(b.S, f, p) };
    LOOKS.set(p, l);
  }
  return b.bk.look(ctx, l.keys, { wx, wy, z, ...SQ, zoom: heldZoom(zoomOf(ctx)), put: l.put, colours: COLOURS, frame: FRAME, period: 8, shade: null, view: viewState(), mass: [] });
}
