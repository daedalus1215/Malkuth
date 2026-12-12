// Human's hitching rail in 3D (spec §12.1, §18): the rail before a castle and the saddled horses tied at it, each
// baked once per look through Warcraft Town's bake cache (bakery.js) and laid on the map like a sprite. A look is the
// piece (hitch-plan.js lookName: the rail, or a horse in its coat) and its palette, baked by day; the night is one
// multiply as it's drawn (§11.1). Every look goes to the bake cache as a parts object through its keys(), never as a
// key built by hand. A horse takes no snow (season.js BARE: coat, mane, tack); its rail does.
import { seg, at, AXES } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom } from './bakery.js';
import { SQUARE, coloursOf, lookName, massOf } from './hitch-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };
const rod = (S, f, a, b, r, m, ink = true, ref = [0, 0, 1]) => f.put(S.G.cyl, m, seg(a, b, ref, r, r), ink);

/** The rail: two oak posts and a rail across them, along x round its middle. */
export function putRail(S, f) {
  const { cyl3 } = kit(S, f);
  for (const u of [-0.62, 0.62]) { cyl3(u, 0, 0.024, 0.02, 0, 8.6, 'timber'); cyl3(u, 0, 0.026, 0.026, 8.6, 9, 'oak', false); }
  f.put(S.G.cyl, 'timber', seg(P3(-0.68, 0, 7.4), P3(0.68, 0, 7.4), [0, 0, 1], 0.018 * UNIT, 0.9));
}

/**
 * A saddled horse tied at the rail, standing along y round its middle, its head over the rail toward +y (the rail
 * 0.25 squares before it): its legs and hooves, its barrel, its neck and head, its mane and tail, a saddle on a cloth,
 * and its rein down to the rail.
 */
export function putHorse(S, f) {
  const { box3, ball } = kit(S, f);
  for (const [x, y] of [[-0.022, -0.1], [0.022, -0.1], [-0.022, 0.08], [0.022, 0.08]]) {
    box3(x - 0.011, y - 0.011, 0.022, 0.022, 1, 5.8, 'coat', false);
    box3(x - 0.013, y - 0.013, 0.026, 0.026, 0, 1.2, 'hoof', false);
  }
  f.put(S.G.cyl, 'coat', seg(P3(0, -0.12, 8.9), P3(0, 0.1, 8.9), [0, 0, 1], 0.044 * UNIT, 2.4)); // (its barrel)
  f.put(S.G.sphere, 'coat', at(P3(0, -0.12, 9.1), AXES, [0.045 * UNIT, 0.05 * UNIT, 2.5])); // (its rump)
  f.put(S.G.sphere, 'coat', at(P3(0, 0.1, 9.1), AXES, [0.043 * UNIT, 0.045 * UNIT, 2.5])); // (its chest)
  f.put(S.G.cyl, 'coat', seg(P3(0, 0.1, 10), P3(0, 0.17, 14.8), [1, 0, 0], 2.2, 1.6)); // (its neck)
  f.put(S.G.taper(0.65), 'coat', seg(P3(0, 0.162, 15.4), P3(0, 0.262, 11.8), [1, 0, 0], 1.9, 1.5)); // (its head, its muzzle down)
  ball(0, 0.264, 11.7, 1.1, 'muzzle', false);
  for (const x of [-0.014, 0.006]) box3(x, 0.148, 0.008, 0.012, 15.3, 2.2, 'coat', false); // (its ears)
  rod(S, f, P3(0, 0.083, 11.4), P3(0, 0.152, 16), 0.9, 'mane', false, [1, 0, 0]); // (its mane)
  f.put(S.G.taper(1.3), 'mane', seg(P3(0, -0.15, 10.2), P3(0, -0.18, 4.8), [1, 0, 0], 1, 1), false); // (its tail)
  box3(-0.05, -0.05, 0.1, 0.09, 10.5, 1.2, 'cloth', false); // (the saddle cloth, the saddle, its cantle)
  box3(-0.036, -0.042, 0.072, 0.07, 11.3, 1.4, 'tack');
  box3(-0.03, -0.048, 0.06, 0.014, 12.3, 1.3, 'tack', false);
  rod(S, f, P3(0, 0.258, 12), P3(0.008, 0.252, 7.8), 0.25, 'tack', false, [1, 0, 0]); // (its rein, tied at the rail)
}

const LOOKS = new Map(); // (a look's id → { parts, keys, put, colours, mass, sq })

/** Draws piece pc (hitch-plan.js piecesOf's) where it stands, in palette: its bake, or false (its stand-in's to draw). */
export function drawPiece(ctx, pc, { palette = 'A' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, stage = lookName(pc, palette);
  let l = LOOKS.get(stage);
  if (!l) {
    if (LOOKS.size > 100) LOOKS.clear();
    const colours = coloursOf(palette, pc.coat);
    ensure(S, colours);
    const mass = massOf(pc), parts = { subject: 'hitch', band: '', stage, phase: 0 };
    l = { parts, keys: bk.keys(parts), put: pc.kind === 'rail' ? (f) => putRail(S, f) : (f) => putHorse(S, f), colours, sq: SQUARE[pc.kind], mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })) };
    LOOKS.set(stage, l);
  }
  return bk.look(ctx, l.keys, { wx: pc.gx, wy: pc.gy, ...l.sq, zoom: heldZoom(zoomOf(ctx)), put: l.put, colours: l.colours, shade: nightShade(), mass: l.mass() });
}
