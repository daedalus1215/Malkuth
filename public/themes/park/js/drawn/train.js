// The train, drawn (Field guide; PARK.md: The railway), from its Blender model, as it was: a little green steam engine
// and three open carriages, each car a frame of its strip, in the four ways a line runs (the last figure: 0 heading +x,
// 1 +y, 2 -x, 3 -y, as railway.js carDir has them). Its origin is the car's middle, on the line.
//
// The engine (engine0..3): a red frame on its wheels, a green boiler banded in gold with its dome and its chimney at
// the front (its steam is the park's, let out from just there: railway.js drawSteam), the cab at the back under a
// black roof. A carriage: a red frame and its wheels, low sides round two seats, posts up to a canopy in red and white
// stripes; who's aboard sat in it, the shared Figure (riders.js), filled from the front: car two riders, carhalf one,
// carempty none. Its riders are by its seat and the draw's seed (the carriage's place in the train), never the clock,
// so a rider rides round the park the same.
//
// Flat faces, outlined; every colour through dim(). Nothing on it lights (its strip had no -lit). Snow on its canopies
// and the cab's roof in winter, carried round with it.
import { iso, faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { rider } from './riders.js';

const DIRS = [0, 1, 2, 3];
const META = {
  kind: 'scenery', height: 0.9,
  frames: ['car', 'carempty', 'carhalf', 'engine'].flatMap((k) => DIRS.map((d) => `${k}${d}`)),
};

const RED = '#c8463c';
const WHITE = '#f4efe4';
const GREEN = '#3d7a4a';
const BLACK = '#2c3038';
const GOLD = '#e2a93a';
const WHEEL = '#9c2f28';
const WOOD = '#8a5a34';
const GLASS = '#a9c4d4';

// a car's length along the line and its width (tiles: a half of each), and heights (pixels): its frame, its floor,
// its sides, its canopy; a carriage's seats (along it), its riders' height
const CAR = { a: 0.42, b: 0.21, frame: [3, 6.5], floor: 6.5, side: 11, canopy: 33, seats: [0.16, -0.16], rider: 17 };
// the engine: its cab (from its back to a), its boiler (from there to its front: middle height and radius in pixels),
// its chimney and its dome (along it)
const ENGINE = { cab: -0.06, boiler: { z: 13, r: 5.6, front: 0.38 }, chimney: 0.28, dome: 0.06, roof: 27 };

/** The way a car heading d runs on the map, and across it (to its left). */
const heading = (d) => [[1, 0], [0, 1], [-1, 0], [0, -1]][((d % 4) + 4) % 4];
/** (a along the car, b across it) on the map, for a car heading d. */
function on(d, a, b) {
  const [hx, hy] = heading(d);
  return [a * hx - b * hy, a * hy + b * hx];
}
const P = (d, a, b, z = 0) => iso(...on(d, a, b), z);
/** A box in a car's terms (a0..a1 along it, b0..b1 across), h high from z: ink.js's box on the map. */
function part(ctx, d, a0, a1, b0, b1, h, c, z = 0) {
  const [p, q] = [on(d, a0, b0), on(d, a1, b1)];
  box(ctx, Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]), h, c, z);
}
/** How far toward you (+x and +y on the map) a point a along a car heading d is: to order what's drawn. */
const near = (d, a) => { const [x, y] = on(d, a, 0); return x + y; };

/** The wheels and the frame: two wheels down each side, those on the near side over the frame's foot. */
function chassis(ctx, d) {
  const wheel = (a, b) => {
    const [x, y] = P(d, a, b, 2.6);
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = dim(WHEEL);
    ctx.fill();
    stroke(ctx, dim(WHEEL));
  };
  const toward = (b) => { const [x, y] = on(d, 0, b); return x + y; };
  const sides = [CAR.b - 0.02, -CAR.b + 0.02].sort((u, v) => toward(u) - toward(v)); // (the far side's first)
  wheel(-0.26, sides[0]); wheel(0.26, sides[0]);
  part(ctx, d, -CAR.a, CAR.a, -CAR.b + 0.03, CAR.b - 0.03, CAR.frame[1] - CAR.frame[0], faceCols(dim(BLACK)), CAR.frame[0]);
  wheel(-0.26, sides[1]); wheel(0.26, sides[1]);
}

/** A carriage heading d with n riders (0 to 2) aboard, filled from the front; seed: which carriage it is. */
function carriage(ctx, d, n, seed) {
  chassis(ctx, d);
  const red = faceCols(dim(RED));
  const { a, b, floor, side, canopy } = CAR;
  // its floor and its sides: those turned away from you first, then its seats and riders, then those toward you
  part(ctx, d, -a, a, -b, b, 1.2, faceCols(dim(WOOD)), floor - 1.2);
  const walls = [
    { draw: () => part(ctx, d, -a, a, -b, -b + 0.04, side - floor, red, floor), at: on(d, 0, -b) },
    { draw: () => part(ctx, d, -a, a, b - 0.04, b, side - floor, red, floor), at: on(d, 0, b) },
    { draw: () => part(ctx, d, -a, -a + 0.04, -b, b, side - floor, red, floor), at: on(d, -a, 0) },
    { draw: () => part(ctx, d, a - 0.04, a, -b, b, side - floor, red, floor), at: on(d, a, 0) },
  ].sort((p, q) => (p.at[0] + p.at[1]) - (q.at[0] + q.at[1]));
  walls.slice(0, 2).forEach((w) => w.draw());
  // its seats, the farther first, and who's sat on each (the front seat filled first)
  const seats = CAR.seats.map((s, i) => ({ s, i })).sort((p, q) => near(d, p.s) - near(d, q.s));
  for (const { s, i } of seats) {
    part(ctx, d, s - 0.1, s - 0.05, -b + 0.05, b - 0.05, 6, faceCols(dim(WOOD)), floor);
    if (i < n) {
      const [x, y] = P(d, s + 0.02, 0, floor + 2);
      const [hx, hy] = heading(d);
      rider(ctx, x, y, 'train', i, { seed, height: CAR.rider, facing: Math.atan2(hy, hx) });
    }
  }
  walls.slice(2).forEach((w) => w.draw());
  // its posts at the corners, the canopy on them
  const posts = [[-a + 0.03, -b + 0.03], [a - 0.03, -b + 0.03], [-a + 0.03, b - 0.03], [a - 0.03, b - 0.03]];
  for (const [pa, pb] of posts) beam(ctx, P(d, pa, pb, side), P(d, pa, pb, canopy), 0.9, dim('#d9d2c2'));
  stripes(ctx, d, -a - 0.02, a + 0.02, -b - 0.03, b + 0.03, canopy, 5);
}

/** A striped canopy (red and white, across the car) a0..a1 along it, b0..b1 across, at z; snow on it in winter. */
function stripes(ctx, d, a0, a1, b0, b1, z, n) {
  part(ctx, d, a0, a1, b0, b1, 1.2, { ...faceCols(dim(RED)), top: null }, z);
  const top = [P(d, a0, b0, z + 1.2), P(d, a1, b0, z + 1.2), P(d, a1, b1, z + 1.2), P(d, a0, b1, z + 1.2)];
  for (let i = 0; i < n; i++) {
    const [u, v] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
    ctx.beginPath();
    for (const [k, [pa, pb]] of [[u, b0], [v, b0], [v, b1], [u, b1]].entries()) {
      const p = P(d, pa, pb, z + 1.2);
      if (k) ctx.lineTo(...p); else ctx.moveTo(...p);
    }
    ctx.closePath();
    ctx.fillStyle = dim(i % 2 ? WHITE : RED);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(...top[0]);
  for (const p of top.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, dim(RED));
  snowy(ctx, top);
}

/**
 * A barrel lying along a car heading d, from a0 to a1, its middle zc up and r pixels round: its side (lit along its top,
 * shaded below), and the end of it toward you, outlined. c its colour.
 */
function barrel(ctx, d, a0, a1, zc, r, c) {
  const rb = r / 40; // (its radius across, in tiles: 40 pixels up to a tile across, as the arcade's ZU)
  const ring = (a) => Array.from({ length: 16 }, (_, i) => {
    const t = (i / 16) * Math.PI * 2;
    return P(d, a, Math.cos(t) * rb, zc + Math.sin(t) * r);
  });
  const hull = (pts) => { // (the outline round both its ends: a convex hull, monotone chain)
    const s = [...pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
    const lo = [], hi = [];
    for (const p of s) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of s.reverse()) { while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)];
  };
  const C = faceCols(c, 1.12, 0.9, 0.7);
  inkPoly(ctx, hull([...ring(a0), ...ring(a1)]), C.left);
  // the light along its top
  beam(ctx, P(d, a0, 0, zc + r * 0.62), P(d, a1, 0, zc + r * 0.62), r * 0.5, C.top);
  const end = near(d, a1) > near(d, a0) ? a1 : a0; // (its end toward you)
  inkPoly(ctx, ring(end), C.right, C.left);
}

/** The engine heading d: its frame and wheels, then its cab and boiler, the farther first. */
function engine(ctx, d) {
  chassis(ctx, d);
  const { a, b } = CAR;
  const green = dim(GREEN);
  const cab = () => {
    part(ctx, d, -a + 0.02, ENGINE.cab, -b + 0.01, b - 0.01, ENGINE.roof - 1.5 - CAR.frame[1], faceCols(green), CAR.frame[1]);
    // its windows, down both sides and at its back (those toward you show)
    for (const s of [-1, 1]) {
      const bb = s * (b - 0.005);
      const [x, y] = on(d, 0, s);
      if (x + y <= 0) continue;
      inkPoly(ctx, [P(d, -0.3, bb, 16), P(d, -0.12, bb, 16), P(d, -0.12, bb, 22), P(d, -0.3, bb, 22)], dim(GLASS), green);
    }
    part(ctx, d, -a - 0.02, ENGINE.cab + 0.04, -b - 0.03, b + 0.03, 1.6, faceCols(dim(BLACK)), ENGINE.roof - 1.5);
  };
  const front = () => {
    const { z, r, front: f } = ENGINE.boiler;
    part(ctx, d, ENGINE.cab, f + 0.03, -b + 0.04, b - 0.04, 1.5, faceCols(dim(RED)), CAR.frame[1]); // (its footplate)
    barrel(ctx, d, ENGINE.cab, f, z, r, green);
    const turn = on(d, 0, 1)[0] + on(d, 0, 1)[1] > 0 ? -1 : 1; // (round over its top to its side toward you)
    for (const at of [0.12, 0.26]) { // (gold bands round it, over its top and down the side toward you)
      const pts = Array.from({ length: 9 }, (_, i) => {
        const t = Math.PI / 2 + turn * (i / 8) * Math.PI * 0.85;
        return P(d, at, Math.cos(t) * (r / 40) * 1.04, z + Math.sin(t) * r * 1.04);
      });
      line(ctx, pts, 0.9, dim(GOLD));
    }
    const top = z + r;
    // its dome, gold, and its chimney at the front, black with a flared top
    const [dx, dy] = P(d, ENGINE.dome, 0, top + 1.6);
    ctx.beginPath();
    ctx.ellipse(dx, dy, 2.6, 2.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = dim(GOLD);
    ctx.fill();
    stroke(ctx, dim(GOLD));
    part(ctx, d, ENGINE.chimney - 0.05, ENGINE.chimney + 0.05, -0.05, 0.05, 25 - top + 1, faceCols(dim(BLACK)), top - 1);
    part(ctx, d, ENGINE.chimney - 0.07, ENGINE.chimney + 0.07, -0.07, 0.07, 2, { ...faceCols(dim(BLACK)), bare: true }, 24);
    // the buffer beam across its front, red
    part(ctx, d, f + 0.01, f + 0.04, -b, b, 2, faceCols(dim(RED)), CAR.frame[0] + 1);
  };
  if (near(d, -a) < near(d, a)) { cab(); front(); } else { front(); cab(); }
}

function draw(ctx, { frame = 'car0', seed = 0 } = {}) {
  const m = /^(engine|carempty|carhalf|car)(\d)$/.exec(frame) || [null, 'car', '0'];
  const d = Number(m[2]);
  if (m[1] === 'engine') return engine(ctx, d);
  carriage(ctx, d, { car: 2, carhalf: 1, carempty: 0 }[m[1]], seed);
}

export { META, CAR, draw };
