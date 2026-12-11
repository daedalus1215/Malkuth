// Human's castle in 3D (spec §12, §4, §18): its solids (the prototype's castlePut, prototype/race-agent,
// prototype-race-inked.html), baked once per look through Warcraft Town's bake cache (bakery.js) in parts, and laid on
// the map like a sprite; what moves is castle-plan.js's, drawn live over it. A look is the castle's variant and ring
// (castle-plan.js lookName) and its colour, baked by day; the night is one multiply as it's drawn (spec §11.1), so
// neither dusk nor dawn re-bakes it. A zoom under way bakes nothing till it settles.
//
// While a castle's new look bakes (the night's band moved on, a ring landed, its colour changed), the look it last
// showed stays up, so it never drops back to its flat massing once it's been seen.
import { seg } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook } from './bakery.js';
import { coloursIn, SQUARE, windowsOf, massOf, lookName, WAGONS, YARD_GOODS } from './castle-plan.js';

/** The castle's solids, round its middle: everything that doesn't move (castle-plan.js drawLive does the rest). */
export function putCastle(S, f, o, g) {
  const { cyl3, box3, onDrum, courses3, merlons3, spikedCone3, pyr3, prism3, barrel3 } = kit(S, f);
  const { R, kw, KH, kz0, kx, ky, kz, RH, TW, TR } = g, TH = 18;
  box3(-R + 0.05, -R + 0.05, 2 * R - 0.1, 2 * R - 0.1, 0, 0.6, o.palisade ? 'turf' : o.works ? 'cinder' : 'yard', false); // (on an industrial lot, packed earth and cinders: §16.5)
  if (o.motte) cyl3(-0.55, -0.55, 0.78, 0.58, 0, 8, 'turf');
  if (o.palisade) { // stakes round the ward, a timber gate
    for (let i = 0; i < 4; i++) for (let u = -R; u < R; u += 0.09) {
      const [x, y] = [[u, -R], [R, u], [u, R], [-R, u]][i];
      if (i === 2 && Math.abs(u) < 0.2) continue;
      cyl3(x, y, 0.035, 0.035, 0, 13, 'log'); f.put(S.G.cone, 'log', seg(P3(x, y, 13), P3(x, y, 17), [1, 0, 0], 0.035 * UNIT, 0.035 * UNIT), false);
    }
    for (const x of [-0.22, 0.22]) box3(x - 0.04, R - 0.04, 0.08, 0.08, 0, 22, 'oak');
    box3(-0.24, R - 0.04, 0.48, 0.08, 18, 3, 'oak');
  }
  const wallX = (xa, xb, y) => { box3(xa, y - 0.1, xb - xa, 0.2, 0, TH, 'stone'); box3(xa - 0.01, y - 0.11, xb - xa + 0.02, 0.22, TH - 2, 2, 'plinth'); for (let u = xa + 0.04; u < xb - 0.08; u += 0.24) box3(u, y + 0.04, 0.12, 0.06, TH, 5, 'stone'); };
  const wallY = (ya, yb, x) => { box3(x - 0.1, ya, 0.2, yb - ya, 0, TH, 'stone'); box3(x - 0.11, ya - 0.01, 0.22, yb - ya + 0.02, TH - 2, 2, 'plinth'); for (let u = ya + 0.04; u < yb - 0.08; u += 0.24) box3(x + 0.04, u, 0.06, 0.12, TH, 5, 'stone'); };
  if (o.wall) { wallX(-R + 0.15, R - 0.15, -R); wallY(-R + 0.15, R - 0.15, -R); wallY(-R + 0.15, R - 0.15, R); wallX(-R + 0.15, -0.42, R); wallX(0.42, R - 0.15, R); }
  const tower = (x, y, r, h, roof = true) => {
    cyl3(x, y, r + 0.04, r + 0.03, 0, 3, 'plinth'); cyl3(x, y, r, r * 0.92, 3, h, 'stone'); courses3(x, y, r, r * 0.92, 3, h);
    for (const z of [h * 0.38, h * 0.7]) for (let j = 0; j < 3; j++) onDrum(x, y, r * (1 - 0.08 * (z / h)), Math.PI / 4 + (j - 1) * 0.9, z, 0.03, 4, 'slit', 1, true);
    const rr = r * 0.92; cyl3(x, y, rr, rr + 0.06, h, h + 3, 'stone'); cyl3(x, y, rr + 0.06, rr + 0.06, h + 3, h + 7, 'stone'); cyl3(x, y, rr + 0.066, rr + 0.066, h + 4, h + 5.5, 'team', false);
    if (roof) spikedCone3(x, y, rr + 0.1, h + 7, 22 + r * 10, 4); else merlons3(x, y, rr + 0.01, h + 7, 7, 0.07, 4);
  };
  if (o.towers) for (const [x, y] of [[-R, -R], [R, -R], [-R, R], [R, R]]) tower(x, y, TR, TW);
  // the keep: plinth, walls in courses, a corbelled parapet, its roof (high, or tiered), its turrets
  box3(kx - 0.04, ky - 0.04, kw + 0.08, kw + 0.08, kz0, 5, 'plinth'); box3(kx, ky, kw, kw, kz0 + 5, KH - 5, 'stone');
  for (let z = kz0 + 11; z < kz - 2; z += 6) box3(kx - 0.005, ky - 0.005, kw + 0.01, kw + 0.01, z, 0.4, 'course', false);
  box3(kx - 0.06, ky - 0.06, kw + 0.12, kw + 0.12, kz, 5, 'stone');
  for (let u = kx; u < kx + kw; u += 0.2) for (const [a, b] of [[u, ky - 0.06], [u, ky + kw], [kx - 0.06, u], [kx + kw, u]]) box3(a, b, a === u ? 0.1 : 0.06, a === u ? 0.06 : 0.1, kz + 5, 5, 'stone');
  const [kcx, kcy] = g.kc;
  if (o.roofed && g.roof === 'high') pyr3(kcx, kcy, kw - 0.16, kz + 5, RH, 'team');
  if (o.roofed && g.roof === 'tiered') { box3(kx + 0.17, ky + 0.17, kw - 0.34, kw - 0.34, kz + 5, 16, 'stone'); pyr3(kcx, kcy, kw - 0.26, kz + 21, RH - 16, 'team'); }
  if (o.turrets) for (const [x, y] of [[kx, ky], [kx + kw, ky], [kx, ky + kw], [kx + kw, ky + kw]]) { cyl3(x, y, 0.13, 0.12, kz - 12, kz + 14, 'stone'); spikedCone3(x, y, 0.17, kz + 14, 18, 3); }
  // the clock tower: stone foot, half-timbered, its face (the hands are live), a team roof
  if (o.clock) {
    const { tx, ty, tw } = g.clock;
    box3(tx, ty, tw, tw, 0, 8, 'stone'); box3(tx, ty, tw, tw, 8, 38, 'plaster');
    for (const u of [0, tw - 0.04]) { box3(tx + u, ty + tw - 0.01, 0.04, 0.02, 8, 38, 'beam', false); box3(tx + tw - 0.01, ty + u, 0.02, 0.04, 8, 38, 'beam', false); }
    box3(tx - 0.03, ty - 0.03, tw + 0.06, tw + 0.06, 46, 2, 'beam');
    f.put(S.G.cyl, 'clock', seg(P3(tx + tw / 2, ty + tw - 0.01, 37), P3(tx + tw / 2, ty + tw + 0.03, 37), [0, 0, 1], 5.5, 5.5));
    pyr3(tx + tw / 2, ty + tw / 2, tw + 0.1, 48, 24, 'team');
  }
  // the great hall: stone foot, half-timbered plaster, grey shingles, a team porch gable over its door, its dormers, its chimney
  if (o.hall) {
    const { x0, y0, w, d } = g.hall;
    box3(x0, y0, w, d, 0, 8, 'stone'); box3(x0, y0, w, d, 8, 18, 'plaster');
    for (let i = 0; i <= 5; i++) box3(x0 + (i / 5) * (w - 0.04), y0 + d - 0.01, 0.04, 0.02, 8, 18, 'beam', false);
    for (let i = 0; i <= 3; i++) box3(x0 + w - 0.01, y0 + (i / 3) * (d - 0.04), 0.02, 0.04, 8, 18, 'beam', false);
    box3(x0 + 0.4 * w, y0 + d, 0.2, 0.02, 0, 12, 'door', false);
    prism3(P3(x0 + 0.4 * w + 0.1, y0 + d - 0.04, 13), P3(x0 + 0.4 * w + 0.1, y0 + d + 0.2, 13), 0.17 * UNIT, 8, 'team');
    box3(g.chim[0], g.chim[1], 0.13, 0.13, 0, 50, 'chim'); box3(g.chim[0] - 0.015, g.chim[1] - 0.015, 0.16, 0.16, 50, 2.5, 'chim');
    prism3(P3(x0 - 0.06, y0 + d / 2, 26), P3(x0 + w + 0.06, y0 + d / 2, 26), (d / 2 + 0.06) * UNIT, 22, 'shingle');
    prism3(P3(x0 - 0.01, y0 + d / 2, 26), P3(x0 + w + 0.01, y0 + d / 2, 26), (d / 2 - 0.01) * UNIT, 21, 'plaster', false);
    for (let i = 0; i < o.dormers; i++) { const dx = x0 + w * (o.dormers === 1 ? 0.55 : [0.22, 0.62][i]), dy = y0 + d * 0.62; box3(dx, dy, 0.2, 0.16, 31, 8, 'plaster'); pyr3(dx + 0.1, dy + 0.08, 0.26, 39, 9, 'team'); }
  }
  // the windows, lit (by day too: warm glass; after dark their glow is live)
  for (const [x, y, z, face, w, h] of windowsOf(o, g)) { if (face === 'y') box3(x, y, w, 0.02, z, h, 'lit', false); else box3(x, y, 0.02, w, z, h, 'lit', false); }
  // the gatehouse (its arch dark: the portcullis is live), and the barrel cart outside it
  if (o.gate && o.wall) {
    const { gx0, gy0, gw, gd, GH } = g.gate;
    tower(-0.42, R, 0.18, 24, false); tower(0.42, R, 0.18, 24, false);
    box3(gx0, gy0, gw, gd, 0, GH, 'stone'); box3(gx0 - 0.02, gy0 - 0.02, gw + 0.04, gd + 0.04, GH, 3, 'stone');
    box3(gx0 + 0.18, gy0 + gd, gw - 0.36, 0.02, 0, 10, 'slit', false);
    f.put(S.G.cyl, 'slit', seg(P3(0, gy0 + gd, 10), P3(0, gy0 + gd + 0.02, 10), [0, 0, 1], (gw / 2 - 0.18) * UNIT, 5), false);
    for (let u = gx0; u < gx0 + gw; u += 0.16) box3(u, gy0 + gd - 0.08, 0.1, 0.06, GH + 3, 5, 'stone');
    for (const s of [-1, 1]) box3(s * 0.24 - 0.015, gy0 + gd, 0.03, 0.03, 13, 3, 'iron', false); // (the torches' brackets)
  }
  if (o.works) { wagonYard(S, f, kit(S, f)); return; } // (an industrial lot: its wagon yard, §16.5)
  for (const [bx, by] of [[0.72, R + 0.42], [0.92, R + 0.36]]) barrel3(bx, by);
  box3(0.5, R + 0.3, 0.12, 0.3, 4, 3, 'plank');
}

/** A supply wagon at (x, y), along x: its bed and canvas tilt on four spoked wheels, its shafts down to the ground. */
export function wagon3(S, f, { box3, cyl3 }, x, y) {
  for (const u of [-0.1, 0.1]) for (const v of [-0.085, 0.085]) f.put(S.G.cyl, 'oak', seg(P3(x + u, y + v - 0.01, 3.5), P3(x + u, y + v + 0.01, 3.5), [1, 0, 0], 3.5, 3.5));
  box3(x - 0.15, y - 0.075, 0.3, 0.15, 4, 3, 'plank');
  f.put(S.G.cyl, 'canvas', seg(P3(x - 0.14, y, 8), P3(x + 0.14, y, 8), [0, 0, 1], 0.075 * UNIT, 7));
  for (const v of [-0.04, 0.04]) f.put(S.G.cyl, 'oak', seg(P3(x + 0.15, y + v, 4.5), P3(x + 0.34, y + v, 0.6), [0, 0, 1], 0.7, 0.7));
}
/** The wagon yard outside the gate (§16.5): its wagons, barrels and a stack of seasoned timber. */
function wagonYard(S, f, K) {
  for (const w of WAGONS) wagon3(S, f, K, w.x, w.y);
  for (const [bx, by] of YARD_GOODS.barrels) K.barrel3(bx, by);
  const { x, y, w, d } = YARD_GOODS.timber;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) f.put(S.G.cyl, 'log', seg(P3(x, y + (j + i * 0.5) * (d / 3) - d / 3, 1.6 + i * 3), P3(x + w, y + (j + i * 0.5) * (d / 3) - d / 3, 1.6 + i * 3), [0, 0, 1], 1.6, 1.6));
}

const COLS = new Map();
/** The castle's colours by day under palette, its team's among them. */
function coloursOf(team, palette) {
  const id = `${palette}|${team}`;
  let c = COLS.get(id);
  if (!c) { if (COLS.size > 64) COLS.clear(); c = { ...coloursIn(palette), team }; COLS.set(id, c); }
  return c;
}

const LOOKS = new Map(); // (a look's id → { keys, put, colours, mass })

/**
 * Draws castle o (castle-plan.js specOf), its geometry g (geomOf), coloured team, at map point (cx, cy) on ctx: its
 * baked look, darkened by the night, or what stands in while it bakes (the look it last showed on that block, key;
 * else its flat massing). Returns false with no WebGL (the caller draws the stand-in), else what the bake cache did.
 */
export function drawCastle(ctx, cx, cy, o, g, team, key, palette = 'A') {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, name = `${palette}.${lookName(o)}`, id = `${name}|${team}`; // (the palette's in its look: its materials are baked in)
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 400) LOOKS.clear();
    for (const [m, h] of Object.entries(coloursIn(palette))) if (!S.has(m)) S.material(m, h);
    if (!S.has('team')) S.material('team', team);
    const colours = coloursOf(team, palette);
    const mass = massOf(o, g).map((m) => ({ ...m, day: colours[m.material] }));
    l = { keys: bk.keys({ subject: 'castle', band: team, stage: name }), put: (f) => putCastle(S, f, o, g), colours, mass: () => mass.map((m) => ({ ...m, hex: dim(m.day) })) }; // (the silhouette, in the night's colours)
    LOOKS.set(id, l);
  }
  return showLook(bk, ctx, `castle|${key}`, l, { wx: cx, wy: cy, ...SQUARE, zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
