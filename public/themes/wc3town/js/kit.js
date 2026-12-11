// Warcraft Town's modelling kit (spec §4): the prototype's solid helpers (prototype/race-agent,
// prototype-race-inked.html: cyl3, box3, onDrum, courses3, merlons3, spikedCone3, pyr3, barrel3), putting solids into
// one frame of the shared renderer (public/solid/solid.js). Positions are in grid squares across and map pixels up,
// round the frame's anchor, as the prototype has them. Every Human model is built from these (the castle, and the
// towers and pieces as their slices come).
import { seg, at, AXES } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';

const N = 14; // (a round tower's faces)
/** A point in squares across and pixels up, in the renderer's units. */
export const P3 = (x, y, z) => [x * UNIT, y * UNIT, z];
const add = (p, v) => [p[0] + v[0], p[1] + v[1], p[2] + v[2]], mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k];

/** The helpers, putting into frame f on S (solid.js solids()). */
export function kit(S, f) {
  const pyramid = S.G.pyramid(), prism = S.G.prism();
  /** A round shaft at (x, y), radius r0 at its foot z0 and r1 at its top z1. */
  const cyl3 = (x, y, r0, r1, z0, z1, m, ink = true) => { if (z1 - z0 < 0.05 || r0 <= 0) return; f.put(S.G.taper(r1 / r0), m, seg(P3(x, y, z0), P3(x, y, z1), [1, 0, 0], r0 * UNIT, r0 * UNIT), ink); };
  /** A box from corner (x, y, z0), w by d across and h up. */
  const box3 = (x, y, w, d, z0, h, m, ink = true) => f.put(S.G.box, m, at(P3(x + w / 2, y + d / 2, z0 + h / 2), AXES, [w * UNIT, d * UNIT, h]), ink);
  /** A box on a round wall at angle a, facing out, its foot at z (a door, a slit); arched: a round top. */
  const onDrum = (x, y, r, a, z, hw, h, m, out = 1.2, arched = false) => {
    const fw = [Math.cos(a), Math.sin(a), 0], sd = [-Math.sin(a), Math.cos(a), 0], c = P3(x + r * fw[0], y + r * fw[1], z + h / 2);
    f.put(S.G.box, m, at(c, [fw, sd, [0, 0, 1]], [out * 2, hw * 2 * UNIT, h]), false);
    if (arched) f.put(S.G.cyl, m, seg(add(c, add(mul(fw, -out), [0, 0, h / 2])), add(c, add(mul(fw, out), [0, 0, h / 2])), [0, 0, 1], hw * UNIT, hw * UNIT), false);
  };
  /** Stone courses round a drum, every step pixels up. */
  const courses3 = (x, y, r0, r1, z0, z1, m = 'course', step = 6) => {
    for (let z = z0 + step; z < z1 - 1; z += step) { const r = (r0 + (r1 - r0) * ((z - z0) / (z1 - z0))) * UNIT + 0.1; f.put(S.G.hoop(), m, at(P3(x, y, z), AXES, [r, r, 14]), false); }
  };
  /** n merlons round a drum's top. */
  const merlons3 = (x, y, r, z, n = 7, m = 0.17, h = 7) => {
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2, fw = [Math.cos(a), Math.sin(a), 0];
      f.put(S.G.box, 'stone', at(P3(x + r * fw[0], y + r * fw[1], z + h / 2), [fw, [-fw[1], fw[0], 0], [0, 0, 1]], [5, m * UNIT, h])); }
  };
  /** A cone roof in the team colour, its eaves spiked, a gold ball on its tip. */
  const spikedCone3 = (x, y, re, ze, h, spike = 5) => {
    cyl3(x, y, re, 0.001, ze, ze + h, 'team');
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      f.put(S.G.cone, 'team', seg(P3(x + re * 0.92 * c, y + re * 0.92 * s, ze + 1.5), P3(x + (re + 0.04) * c, y + (re + 0.04) * s, ze - spike), [0, 0, 1], 0.11 * re * UNIT, 0.11 * re * UNIT), false); }
    f.put(S.G.sphere, 'gold', at(P3(x, y, ze + h + 1.5), AXES, [1.8, 1.8, 1.8]));
  };
  /** A square pyramid (a roof) on a side-square footprint round (x, y), from z0, h high. */
  const pyr3 = (x, y, side, z0, h, m) => f.put(pyramid, m, seg(P3(x, y, z0), P3(x, y, z0 + h), [1, 0, 0], (side / 2) * UNIT * Math.SQRT2, (side / 2) * UNIT * Math.SQRT2));
  /** A gabled ridge from A to B (points from P3), its half-width hw (renderer units) and h high. */
  const prism3 = (A, B, hw, h, m, ink = true) => f.put(prism, m, seg(A, B, [0, 0, -1], hw, h), ink);
  /** A ball of radius r (pixels). */
  const ball = (x, y, z, r, m, ink = true) => f.put(S.G.sphere, m, at(P3(x, y, z), AXES, [r, r, r]), ink);
  /** A barrel standing at (x, y). */
  const barrel3 = (x, y, z = 0) => { cyl3(x, y, 0.09, 0.09, z, z + 8, 'barrel'); cyl3(x, y, 0.095, 0.095, z + 1.5, z + 2.5, 'iron', false); cyl3(x, y, 0.095, 0.095, z + 5.5, z + 6.5, 'iron', false); };
  return { cyl3, box3, onDrum, courses3, merlons3, spikedCone3, pyr3, prism3, ball, barrel3 };
}
