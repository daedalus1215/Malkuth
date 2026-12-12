// Human's Buildings row in 3D (spec §7, §4, §18): the waystone, market stall, tavern, village green, Altar of
// Kings, stone footbridge, signal beacon, barracks, tournament lists and church, the prototype's ?view=pieces models
// (prototype/race-agent, prototype-race-inked.html PUT) built with the kit (kit.js), baked once per look through Warcraft
// Town's bake cache (bakery.js) and laid on the map like a sprite; what moves is buildings-plan.js's, drawn live over it.
// Baked by day; the night is one multiply as it's drawn (spec §11.1), so neither dusk nor dawn re-bakes them. A zoom
// under way bakes nothing till it settles (heldZoom). Each is built facing +y (the footbridge running along y) and
// baked turned to the side it faces (its street) or runs.
//
// The tavern's regulars are the figures' peasant, stood at its door (figures.js).
import { seg, at, AXES } from '../../../solid/solid.js';
import { UNIT as U } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook } from './bakery.js';
import { figures } from './figures.js';
import { HUMAN } from './human-figures.js';
import { coloursIn, SQUARES, ALLIANCE, lookName, massOf, psiOf, facingOf } from './buildings-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The prototype's helpers beyond the kit's, putting into frame f on S. */
function more(S, f, K) {
  const { cyl3, box3, prism3 } = K;
  /** A box from A to B (its length; points from P3), w across and t thick (renderer units): a plank, an awning, a rafter. */
  const slab = (A, B, w, t, m, ink = true, across = null) => {
    const y = unit(sub(B, A));
    let x = across || (Math.abs(y[2]) > 0.9 ? [1, 0, 0] : cross([0, 0, 1], y));
    x = unit(sub(x, y.map((v) => v * dot(x, y))));
    const z = cross(x, y);
    f.put(S.G.box, m, at([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], [x, y, z], [w, len(sub(B, A)), t]), ink);
  };
  /** A board standing on its edge from A to B (h high, t thick): a sign's arm. */
  const board = (A, B, h, t, m, ink = true) => slab(A, B, h, t, m, ink, [0, 0, 1]);
  /** A gabled roof over [x0, x1] × [y0, y1] from z, h high, its ridge along x (or y), its gable ends in wall. */
  const roof3 = (x0, y0, x1, y1, z, h, m, alongY = false, wall = null) => {
    if (!alongY) prism3(P3(x0, (y0 + y1) / 2, z), P3(x1, (y0 + y1) / 2, z), ((y1 - y0) / 2) * U, h, m);
    else prism3(P3((x0 + x1) / 2, y0, z), P3((x0 + x1) / 2, y1, z), ((x1 - x0) / 2) * U, h, m);
    if (!wall) return;
    const e = 0.07;
    if (!alongY) prism3(P3(x0 + e, (y0 + y1) / 2, z), P3(x1 - e, (y0 + y1) / 2, z), ((y1 - y0) / 2 - e) * U, h - 1.5, wall, false);
    else prism3(P3((x0 + x1) / 2, y0 + e, z), P3((x0 + x1) / 2, y1 - e, z), ((x1 - x0) / 2 - e) * U, h - 1.5, wall, false);
  };
  /** Half-timbering on a box's four sides (posts, rails), just proud of its plaster. */
  const timbers3 = (x0, y0, w, d, z0, z1, m = 'beam') => {
    const e = 0.012, n = Math.max(2, Math.round(w / 0.25)), nd = Math.max(2, Math.round(d / 0.25));
    for (let i = 0; i <= n; i++) { const u = x0 + (i / n) * (w - 0.04); box3(u, y0 + d - e, 0.04, 0.024, z0, z1 - z0, m, false); box3(u, y0 - e, 0.04, 0.024, z0, z1 - z0, m, false); }
    for (let i = 0; i <= nd; i++) { const u = y0 + (i / nd) * (d - 0.04); box3(x0 + w - e, u, 0.024, 0.04, z0, z1 - z0, m, false); box3(x0 - e, u, 0.024, 0.04, z0, z1 - z0, m, false); }
    for (const z of [z0, (z0 + z1) / 2, z1 - 1.4]) { box3(x0 - e, y0 + d - e, w + 2 * e, 0.024, z, 1.4, m, false); box3(x0 + w - e, y0 - e, 0.024, d + 2 * e, z, 1.4, m, false); box3(x0 - e, y0 - e, w + 2 * e, 0.024, z, 1.4, m, false); box3(x0 - e, y0 - e, 0.024, d + 2 * e, z, 1.4, m, false); }
  };
  /** An arched window on a face looking along +y (x along it) or along +x (y along it); its candle is drawn live. */
  const winY3 = (x, y, z, w = 0.1, h = 8, m = 'slit') => { box3(x, y - 0.01, w, 0.025, z, h, m, false); f.put(S.G.cyl, m, seg(P3(x + w / 2, y - 0.01, z + h), P3(x + w / 2, y + 0.015, z + h), [0, 0, 1], (w / 2) * U, (w / 2) * U), false); };
  const winX3 = (x, y, z, w = 0.1, h = 8, m = 'slit') => { box3(x - 0.01, y, 0.025, w, z, h, m, false); f.put(S.G.cyl, m, seg(P3(x - 0.01, y + w / 2, z + h), P3(x + 0.015, y + w / 2, z + h), [0, 0, 1], (w / 2) * U, (w / 2) * U), false); };
  const ball = (x, y, z, r, m, ink = true) => f.put(S.G.sphere, m, at(P3(x, y, z), AXES, [r, r, r]), ink);
  const crate3 = (x, y, z = 0, s = 0.14) => box3(x - s / 2, y - s / 2, s, s, z, s * 45, 'plank');
  const tree3 = (x, y, h = 30, r = 0.32, seed = 0) => { cyl3(x, y, 0.05, 0.04, 0, h * 0.45, 'oak'); ball(x, y, h * 0.62, r * U, seed % 2 ? 'leaf' : 'leafl'); ball(x - 0.1, y + 0.08, h * 0.5, r * U * 0.7, 'leaf'); ball(x + 0.1, y - 0.06, h * 0.82, r * U * 0.6, 'leafl'); };
  const post3 = (x, y, h, r = 0.03, m = 'oak') => cyl3(x, y, r, r, 0, h, m);
  const cone = (A, B, r, m, ink = true) => f.put(S.G.cone, m, seg(A, B, [1, 0, 0], r, r), ink);
  return { slab, board, roof3, timbers3, winY3, winX3, ball, crate3, tree3, post3, cone };
}

/** The pieces' solids, each round its footprint's middle, built facing +y. */
export const PUT = {
  waystone(S, f) {
    const K = kit(S, f), { box3 } = K, { board, ball, post3 } = more(S, f, K);
    box3(-0.34, -0.34, 0.68, 0.68, 0, 2, 'plinth');
    for (let i = 0; i < 6; i++) box3(-0.3 + (i % 3) * 0.2, -0.3 + Math.floor(i / 3) * 0.32, 0.18, 0.28, 2, 0.6, 'course', false);
    f.put(S.G.taper(0.75), 'stone', seg(P3(0.02, -0.05, 2), P3(0.02, -0.05, 40), [1, 0, 0], 0.15 * U, 0.11 * U)); // (the standing stone, tapering)
    ball(0.02, -0.05, 40, 0.11 * U, 'stone');
    box3(0.08, -0.08, 0.04, 0.06, 18, 14, 'team', false); box3(0.04, -0.06, 0.1, 0.02, 26, 2.5, 'team', false); // (its rune)
    box3(0.04, 0.03, 0.06, 0.04, 18, 14, 'gold', false);
    post3(-0.25, 0.22, 44); board(P3(-0.25, 0.22, 38), P3(0.05, 0.22, 36), 5, 2.5, 'plank'); board(P3(-0.25, 0.22, 31), P3(-0.25, -0.12, 30), 5, 2.5, 'plank'); // (the signpost)
    post3(0.3, 0.12, 12); post3(0.3, 0.38, 12); box3(0.28, 0.1, 0.04, 0.3, 10, 1.6, 'oak'); // (a hitching rail, where the cart stops)
    box3(-0.36, -0.36, 0.16, 0.16, 2, 5, 'stone'); // (a mounting block)
  },
  stall(S, f) {
    const K = kit(S, f), { box3, barrel3 } = K, { slab, ball, crate3 } = more(S, f, K);
    box3(-0.4, -0.38, 0.8, 0.76, 0, 1.5, 'plankd', false);
    for (const [x, y] of [[-0.36, -0.34], [0.32, -0.34], [-0.36, 0.3], [0.32, 0.3]]) box3(x, y, 0.04, 0.04, 0, y > 0 ? 30 : 38, 'oak');
    box3(-0.36, 0.12, 0.72, 0.22, 0, 14, 'plank'); box3(-0.38, 0.1, 0.76, 0.26, 14, 1.6, 'plankd'); // (the counter, at the front)
    for (let i = 0; i < 6; i++) { const x = -0.4 + i * 0.134; slab(P3(x + 0.067, -0.4, 40), P3(x + 0.067, 0.46, 28), 0.134 * U, 1.2, i % 2 ? 'white' : 'team'); } // (the striped awning)
    box3(-0.4, 0.44, 0.8, 0.02, 24, 4, 'team', false);
    for (let i = 0; i < 5; i++) ball(-0.28 + i * 0.07, 0.22, 17, 1.6, 'apple', false);
    for (let i = 0; i < 4; i++) ball(0.08 + i * 0.065, 0.2, 17.5, 2.1, 'cabbage', false);
    for (let i = 0; i < 3; i++) f.put(S.G.sphere, 'bread', at(P3(-0.28 + i * 0.1, 0.28, 16.5), AXES, [3, 1.6, 1.4]), false);
    crate3(-0.26, -0.22); crate3(-0.26, -0.22, 6.3, 0.12); crate3(0.2, -0.2); barrel3(0.36, 0.42);
  },
  tavern(S, f) {
    const K = kit(S, f), { box3, barrel3 } = K, { slab, roof3, timbers3, winY3, winX3 } = more(S, f, K);
    const x0 = -0.36, y0 = -0.34, w = 0.72, d = 0.62;
    box3(x0, y0, w, d, 0, 16, 'stone'); for (let z = 5; z < 16; z += 5) box3(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, z, 0.4, 'course', false);
    box3(x0 - 0.04, y0 - 0.04, w + 0.08, d + 0.08, 16, 20, 'plaster'); timbers3(x0 - 0.04, y0 - 0.04, w + 0.08, d + 0.08, 16, 36); // (its jettied upper storey)
    box3(x0 + 0.26, y0 + d, 0.16, 0.02, 0, 12, 'door', false);
    winY3(x0 + 0.06, y0 + d, 5, 0.12, 6); winY3(x0 + 0.5, y0 + d, 5, 0.12, 6); winY3(x0 + 0.1, y0 + d + 0.04, 22, 0.1, 7); winY3(x0 + 0.5, y0 + d + 0.04, 22, 0.1, 7);
    winX3(x0 + w, y0 + 0.2, 5, 0.12, 6); winX3(x0 + w + 0.04, y0 + 0.24, 22, 0.1, 7);
    winX3(x0, y0 + 0.2, 5, 0.12, 6); winX3(x0 - 0.04, y0 + 0.24, 22, 0.1, 7);
    box3(x0 + 0.52, y0 + 0.06, 0.13, 0.13, 30, 34, 'chim');
    roof3(x0 - 0.1, y0 - 0.1, x0 + w + 0.1, y0 + d + 0.1, 36, 26, 'thatch', false, 'plaster');
    slab(P3(x0 + w + 0.04, y0 + d - 0.05, 30), P3(x0 + w + 0.24, y0 + d - 0.05, 30), 0.8, 1.2, 'iron'); // (its sign on its bracket, a gold tankard on it)
    box3(x0 + w + 0.12, y0 + d - 0.065, 0.12, 0.03, 18, 11, 'team'); box3(x0 + w + 0.15, y0 + d - 0.035, 0.06, 0.01, 20.5, 6, 'gold', false);
    barrel3(x0 + w + 0.12, y0 + 0.16); barrel3(x0 + w + 0.1, y0 + 0.36);
    box3(x0 + 0.02, y0 + d + 0.1, 0.22, 0.07, 0, 4, 'oak'); // (a bench by its door)
  },
  beacon(S, f) {
    const K = kit(S, f), { box3, cyl3 } = K, { slab } = more(S, f, K);
    box3(-0.28, -0.28, 0.56, 0.56, 0, 4, 'plinth');
    box3(-0.18, -0.18, 0.36, 0.36, 4, 66, 'stone'); // (the post, square)
    for (let z = 10; z < 70; z += 6) box3(-0.185, -0.185, 0.37, 0.37, z, 0.5, 'course', false);
    for (const z of [26, 48]) { box3(0.17, -0.03, 0.02, 0.06, z, 7, 'slit', false); box3(-0.03, 0.17, 0.06, 0.02, z, 7, 'slit', false); }
    box3(-0.24, -0.24, 0.48, 0.48, 70, 4, 'stone'); // (its cap)
    for (const [x, y] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) slab(P3(x * 0.6, y * 0.6, 74), P3(x, y, 86), 1.4, 1.4, 'iron'); // (the brazier's legs)
    f.put(S.G.cyl, 'iron', seg(P3(0, 0, 80), P3(0, 0, 87), [1, 0, 0], 0.2 * U, 0.2 * U)); f.put(S.G.ring, 'iron', at(P3(0, 0, 87), AXES, [0.21 * U, 0.21 * U, 8]), false);
    cyl3(0, 0, 0.18, 0.18, 86, 87.5, 'charcoal', false);
    slab(P3(0.2, -0.22, 0), P3(0.2, -0.22, 70), 1, 1, 'oak'); slab(P3(0.2, 0.22, 0), P3(0.2, 0.22, 70), 1, 1, 'oak'); // (a ladder up it)
    for (let z = 6; z < 68; z += 6) slab(P3(0.205, -0.22, z), P3(0.205, 0.22, z), 0.8, 0.8, 'oak', false);
  },
  green(S, f) {
    const K = kit(S, f), { box3, cyl3 } = K, { ball, tree3 } = more(S, f, K);
    box3(-0.96, -0.96, 1.92, 1.92, 0, 1, 'grass', false);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; box3(Math.cos(a) * 0.45 - 0.05, Math.sin(a) * 0.45 - 0.05, 0.1, 0.1, 1, 0.5, 'plinth', false); } // (the dancers' ring of stones)
    cyl3(0, 0, 0.04, 0.03, 1, 82, 'white'); for (let z = 8; z < 80; z += 8) cyl3(0, 0, 0.042, 0.042, z, z + 2.5, 'team', false); // (the maypole, its spiral of blue)
    f.put(S.G.torus, 'leaf', at(P3(0, 0, 72), AXES, [0.12 * U, 0.12 * U, 6])); ball(0, 0, 84, 2.6, 'gold');
    tree3(-0.62, -0.6, 44, 0.3, 0); tree3(0.62, -0.68, 38, 0.26, 1); tree3(-0.7, 0.55, 36, 0.24, 1);
    for (const [x, y] of [[0.55, 0.62], [0.68, 0.38]]) { box3(x - 0.15, y - 0.04, 0.3, 0.08, 5, 1.5, 'oak'); box3(x - 0.13, y - 0.03, 0.03, 0.06, 1, 4, 'oak'); box3(x + 0.1, y - 0.03, 0.03, 0.06, 1, 4, 'oak'); }
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.75 + (i % 3) * 0.05; ball(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 2, 1.4, ['flower1', 'flower2', 'white'][i % 3], false); }
    box3(-0.98, -0.98, 1.96, 0.04, 1, 3, 'plankd'); box3(-0.98, -0.98, 0.04, 1.96, 1, 3, 'plankd'); // (a low rail along its back)
  },
  altar(S, f) {
    const K = kit(S, f), { box3, cyl3 } = K, { slab, ball, post3 } = more(S, f, K);
    for (const [s, z] of [[1.8, 0], [1.5, 4], [1.2, 8]]) { box3(-s / 2, -s / 2, s, s, z, 4, 'stone'); box3(-s / 2 - 0.005, -s / 2 - 0.005, s + 0.01, s + 0.01, z + 3.4, 0.6, 'course', false); }
    box3(-0.5, -0.5, 1, 1, 12, 1, 'white', false);
    for (const [x, y] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) { cyl3(x, y, 0.08, 0.08, 12, 14, 'plinth'); cyl3(x, y, 0.055, 0.05, 14, 52, 'white'); cyl3(x, y, 0.06, 0.085, 52, 56, 'gold'); box3(x - 0.09, y - 0.09, 0.18, 0.18, 56, 3, 'white'); }
    for (const [a, b] of [[[-0.48, -0.48], [0.48, -0.48]], [[-0.48, -0.48], [-0.48, 0.48]], [[0.48, -0.48], [0.48, 0.48]], [[-0.48, 0.48], [0.48, 0.48]]]) slab(P3(a[0], a[1], 60), P3(b[0], b[1], 60), 0.12 * U, 4, 'white');
    box3(-0.22, -0.16, 0.44, 0.32, 13, 12, 'white'); box3(-0.24, -0.18, 0.48, 0.36, 25, 2, 'gold'); box3(-0.2, 0.16, 0.4, 0.01, 14, 10, 'team', false);
    box3(-0.09, -0.07, 0.18, 0.14, 27, 2.5, 'team'); f.put(S.G.ring, 'gold', at(P3(0, 0, 31), AXES, [0.07 * U, 0.07 * U, 30])); // (the crown on its cushion)
    cyl3(0, 0, 0.07, 0.07, 29.5, 33, 'gold', false); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; ball(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 34, 0.9, 'gold', false); }
    box3(-0.14, -0.86, 0.28, 0.22, 12, 10, 'plinth'); cyl3(0, -0.75, 0.09, 0.07, 22, 42, 'white'); ball(0, -0.75, 46, 3.2, 'white'); cyl3(0, -0.75, 0.05, 0.05, 48, 51, 'gold'); // (a king's statue behind, his sword point down)
    slab(P3(0.06, -0.66, 23), P3(0.06, -0.66, 40), 0.8, 0.8, 'steel'); slab(P3(0.0, -0.66, 37), P3(0.12, -0.66, 37), 0.8, 0.8, 'gold');
    for (const x of [-0.75, 0.75]) { post3(x, -0.82, 64, 0.02, 'oak'); slab(P3(x, -0.8, 62), P3(x, -0.8, 34), 0.22 * U, 0.6, 'team'); box3(x - 0.04, -0.795, 0.08, 0.005, 48, 6, 'gold', false); }
    for (const x of [-0.72, 0.72]) { cyl3(x, 0.72, 0.05, 0.05, 0, 14, 'stone'); f.put(S.G.dome, 'iron', at(P3(x, 0.72, 17), [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [0.1 * U, 4, 0.1 * U])); } // (its braziers: their fire's live)
  },
  barracks(S, f) {
    const K = kit(S, f), { box3, cyl3, courses3, spikedCone3 } = K, { slab, board, roof3, timbers3, winY3, winX3, ball, post3, cone } = more(S, f, K);
    const x0 = -0.8, y0 = -0.6, w = 1.5, d = 1.0;
    box3(x0, y0, w, d, 0, 18, 'stone'); for (let z = 6; z < 18; z += 6) box3(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, z, 0.4, 'course', false);
    box3(x0, y0, w, d, 18, 18, 'plaster'); timbers3(x0, y0, w, d, 18, 36);
    roof3(x0 - 0.08, y0 - 0.08, x0 + w + 0.08, y0 + d + 0.08, 36, 30, 'team', false, 'plaster');
    box3(-0.2, y0 + d, 0.36, 0.02, 0, 16, 'door', false); f.put(S.G.cyl, 'door', seg(P3(-0.02, y0 + d, 16), P3(-0.02, y0 + d + 0.02, 16), [0, 0, 1], 0.18 * U, 0.18 * U), false); // (the great arched door)
    box3(-0.09, y0 + d + 0.02, 0.14, 0.01, 22, 10, 'team', false); box3(-0.07, y0 + d + 0.03, 0.1, 0.005, 26, 2, 'gold', false); // (a shield over it, crossed swords)
    for (const s of [-1, 1]) slab(P3(-0.02 - s * 0.14, y0 + d + 0.035, 20), P3(-0.02 + s * 0.14, y0 + d + 0.035, 34), 0.6, 0.6, 'steel', false);
    for (const u of [0.15, 1.15]) { winY3(x0 + u, y0 + d, 6, 0.1, 7); winY3(x0 + u, y0 + d, 24, 0.1, 7); }
    for (const u of [0.25, 0.65]) { winX3(x0 + w, y0 + u, 24, 0.1, 7); winX3(x0, y0 + u, 24, 0.1, 7); }
    cyl3(x0 + w, y0, 0.24, 0.22, 0, 52, 'stone'); courses3(x0 + w, y0, 0.24, 0.22, 0, 52); cyl3(x0 + w, y0, 0.22, 0.28, 52, 56, 'stone'); spikedCone3(x0 + w, y0, 0.32, 56, 30, 4); // (a round tower at its corner)
    post3(0.55, 0.75, 22); slab(P3(0.42, 0.75, 18), P3(0.68, 0.75, 18), 1.2, 1.2, 'oak'); ball(0.55, 0.75, 13, 3.4, 'straw'); ball(0.55, 0.75, 24, 2.4, 'straw'); // (a training dummy)
    box3(-0.75, 0.62, 0.5, 0.05, 14, 1.4, 'oak'); for (let i = 0; i < 5; i++) { slab(P3(-0.72 + i * 0.1, 0.66, 0), P3(-0.7 + i * 0.1, 0.62, 30), 0.6, 0.6, 'oak', false); cone(P3(-0.7 + i * 0.1, 0.62, 30), P3(-0.7 + i * 0.1, 0.62, 35), 1, 'steel', false); } // (a rack of spears)
    post3(0.9, -0.15, 34); board(P3(0.9, -0.15, 30), P3(0.9, 0.12, 30), 5, 2.4, 'plank'); // (where the cart stops)
  },
  church(S, f) {
    const K = kit(S, f), { box3, pyr3 } = K, { slab, roof3, winY3, winX3, tree3, cone } = more(S, f, K);
    const x0 = -0.42, y0 = -0.95, w = 0.84, d = 1.3, NH = 40;
    box3(x0, y0, w, d, 0, NH, 'stone'); for (let z = 6; z < NH; z += 6) box3(x0 - 0.004, y0 - 0.004, w + 0.008, d + 0.008, z, 0.4, 'course', false);
    for (let i = 0; i < 4; i++) { const y = y0 + 0.12 + i * 0.36; box3(x0 + w, y, 0.08, 0.1, 0, 28, 'stone'); box3(x0 - 0.08, y, 0.08, 0.1, 0, 28, 'stone'); } // (buttresses)
    for (let i = 0; i < 4; i++) { winX3(x0 + w, y0 + 0.26 + i * 0.36, 12, 0.1, 16); winX3(x0, y0 + 0.26 + i * 0.36, 12, 0.1, 16); } // (the lancets: their candles are live)
    for (const x of [-0.23, 0.13]) winY3(x, y0 - 0.004, 13, 0.1, 14); // (two in the nave's back wall)
    roof3(x0 - 0.08, y0 - 0.06, x0 + w + 0.08, y0 + d, NH, 40, 'team', true, 'stone');
    const tx = -0.28, ty = 0.35, tw = 0.56; // (its tower and spire, at the front)
    box3(tx, ty, tw, tw, 0, 70, 'stone'); for (let z = 6; z < 70; z += 6) box3(tx - 0.004, ty - 0.004, tw + 0.008, tw + 0.008, z, 0.4, 'course', false);
    box3(tx + 0.18, ty + tw, 0.2, 0.02, 0, 18, 'door', false); f.put(S.G.cyl, 'door', seg(P3(tx + 0.28, ty + tw, 18), P3(tx + 0.28, ty + tw + 0.02, 18), [0, 0, 1], 0.1 * U, 0.1 * U), false);
    f.put(S.G.cyl, 'gold', seg(P3(tx + 0.28, ty + tw - 0.002, 32), P3(tx + 0.28, ty + tw + 0.01, 32), [0, 0, 1], 0.1 * U, 0.1 * U), false); // (its rose window, gold-rimmed)
    f.put(S.G.cyl, 'slit', seg(P3(tx + 0.28, ty + tw + 0.004, 32), P3(tx + 0.28, ty + tw + 0.016, 32), [0, 0, 1], 0.08 * U, 0.08 * U), false);
    winY3(tx + 0.22, ty + tw, 50, 0.12, 10); winX3(tx + tw, ty + 0.22, 50, 0.12, 10); winX3(tx, ty + 0.22, 50, 0.12, 10);
    for (const x of [tx + 0.06, tx + 0.4]) winY3(x, ty + tw, 38, 0.1, 10);
    box3(tx - 0.04, ty - 0.04, tw + 0.08, tw + 0.08, 70, 4, 'stone');
    for (const [x, y] of [[tx, ty], [tx + tw, ty], [tx, ty + tw], [tx + tw, ty + tw]]) cone(P3(x, y, 74), P3(x, y, 86), 0.06 * U, 'stone'); // (pinnacles)
    pyr3(0, ty + tw / 2, tw - 0.08, 74, 76, 'team');
    slab(P3(0, ty + tw / 2, 150), P3(0, ty + tw / 2, 162), 0.8, 0.8, 'gold'); slab(P3(0, ty + tw / 2 - 0.05, 158), P3(0, ty + tw / 2 + 0.05, 158), 0.8, 0.8, 'gold'); // (its cross)
    for (let i = 0; i < 3; i++) box3(0.6, -0.6 + i * 0.3, 0.1, 0.03, 0, 7, 'plinth'); // (headstones)
    tree3(0.7, 0.75, 34, 0.24, 1);
  },
  lists(S, f) {
    const K = kit(S, f), { box3, cyl3 } = K, { slab, post3, cone } = more(S, f, K);
    box3(-1.45, -1.45, 2.9, 2.9, 0, 0.8, 'sand', false);
    box3(-1.15, -0.03, 2.3, 0.06, 0.8, 9, 'plank'); box3(-1.15, -0.035, 2.3, 0.07, 5, 3, 'team', false); // (the tilt, its cloth)
    for (let i = 0; i <= 8; i++) box3(-1.15 + i * 0.285, -0.04, 0.04, 0.08, 0.8, 10, 'oak');
    for (const s of [-1, 1]) { // (two stands, stepped, under striped canopies: the crowd's live)
      const y = s * 0.95;
      for (let r = 0; r < 3; r++) box3(-1.0, y + s * r * 0.14 - (s > 0 ? 0 : 0.14), 2.0, 0.14, 0, 4 + r * 5, 'plankd');
      for (const x of [-1.0, 0, 1.0]) post3(x, y + s * 0.45, 36);
      for (let i = 0; i < 8; i++) { const x = -1.0 + i * 0.25; slab(P3(x + 0.125, y + s * 0.5, 36), P3(x + 0.125, y - s * 0.05, 30), 0.25 * U, 1, i % 2 ? 'white' : 'team'); }
    }
    for (const x of [-1.25, 1.25]) { // (a striped pavilion at each end)
      f.put(S.G.cyl, 'white', seg(P3(x, 0, 0.8), P3(x, 0, 18), [1, 0, 0], 0.18 * U, 0.18 * U));
      for (let i = 0; i < 6; i++) cyl3(x, 0, 0.183, 0.183, 2 + i * 2.8, 3.4 + i * 2.8, i % 2 ? 'white' : 'team', false);
      cone(P3(x, 0, 18), P3(x, 0, 36), 0.22 * U, 'team');
    }
  },
  footbridge(S, f) { // (running along y, over the river: one stone arch humping over it, parapets along it)
    const K = kit(S, f), { box3 } = K, { slab, ball } = more(S, f, K);
    const prof = (y) => (Math.abs(y) < 0.5 ? 18 : 18 * (1 - (Math.abs(y) - 0.5) / 1.4)); // (the deck's height along it)
    for (let i = 0; i < 16; i++) {
      const ya = -1.9 + i * 0.2375, yb = ya + 0.2375, za = prof(ya) + 3, zb = prof(yb) + 3;
      slab(P3(0, ya, za - 3), P3(0, yb, zb - 3), 0.32 * 2 * U, 3, 'stone'); // (the deck)
      for (const s of [-1, 1]) slab(P3(s * 0.3, ya, za), P3(s * 0.3, yb, zb), 0.06 * U * 2, 5, 'stone'); // (the parapets)
    }
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI, y = -0.7 * Math.cos(a), z = 15 * Math.sin(a); box3(s * 0.31 - 0.03, y - 0.06, 0.06, 0.12, Math.max(0, z - 2), 3.4, 'plinth', false); } // (the arch's ring)
    for (const y of [-0.78, 0.78]) box3(-0.33, y - 0.08, 0.66, 0.16, 0, 15, 'stone'); // (its piers, on the banks)
    for (const y of [-1.9, 1.9]) for (const s of [-1, 1]) { box3(s * 0.3 - 0.06, y - 0.06, 0.12, 0.12, 3, 9, 'stone'); ball(s * 0.3, y, 13, 2, 'stone'); }
    for (const y of [-1.9, 1.9]) { box3(0.28, y - 0.015, 0.03, 0.03, 13, 3, 'iron', false); box3(0.27, y - 0.03, 0.06, 0.06, 16, 4, 'iron', false); } // (an iron lantern at each end: its light's live)
  },
};

const LOOKS = new Map(); // (each look, worked out once: { keys, put, colours, frame, mass })
let F = null;
/**
 * Lays Buildings piece kind at (cx, cy) on the map (its middle): side (the way it faces, or the footbridge runs), place
 * (its id: what it last showed stays up while a new look bakes), palette, team (its nearest castle's colour). False
 * with no WebGL (the stand-in's drawn instead).
 */
export function drawBuilding(ctx, kind, cx, cy, { side = 0, place = '', palette = 'A', team = ALLIANCE } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, facing = facingOf(kind, side), name = `${palette}.${lookName(kind)}`, id = `${name}|${facing}|${team}`;
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 400) LOOKS.clear(); // (a look per team now: up to eight of each)
    const colours = { ...coloursIn(palette), team };
    ensure(S, colours);
    const mass = massOf(kind, { side });
    l = {
      keys: bk.keys({ subject: `bldg.${kind}`, band: team, stage: name, facing: String(facing) }),
      put: (f) => PUT[kind](S, f), colours, frame: { K: 1, psi: psiOf(facing) },
      mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material] || colours.stone) })),
    };
    LOOKS.set(id, l);
  }
  return showLook(bk, ctx, `bldg|${place}`, l, { wx: cx, wy: cy, ...SQUARES[kind], zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}

/** The tavern's regulars at its door (buildings-plan.js drinkersAt: [{ wx, wy, facing, team, k }]), stood, k their fade in or out. */
export function drawRegulars(ctx, folk, t) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  F ??= figures(b.S, b.bk, HUMAN);
  const zoom = heldZoom(zoomOf(ctx)), a = ctx.globalAlpha;
  for (const p of folk) {
    ctx.globalAlpha = a * Math.max(0, Math.min(1, p.k ?? 1));
    F.draw(ctx, { kind: 'peasant', pose: 'stand', wx: p.wx, wy: p.wy, z: 0, facing: p.facing, t, off: 0, team: p.team || '#d9a24a' }, { zoom });
  }
  ctx.globalAlpha = a;
  return true;
}
