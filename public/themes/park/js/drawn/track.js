// A drawn coaster's track (Field guide; PARK.md: An attraction's contract), shared by the coaster and the dinosaur
// coaster: each adds only its cars' look and its centrepiece. Not a subject (it isn't in drawn/index.js): what a track
// ride's drawing is made of, from the rides prototype's (prototype/park-rides's proto-rides/track.js).
//
// A track is a closed curve through a plan's points (tiles across from the ride's middle, pixels up), laid evenly along
// its length, so where a car is is just how far round it is (u: 0 to 1 is once round). It's drawn as pieces sorted
// back to front (short runs of rail, the supports under it, the cars, the station, whatever the ride stands in it), so
// a train goes behind the track where it should and in front where it should: the painter's order the ferris wheel
// gets from back rim, cabins, front rim, done piece by piece. City's rail is the model: ties under two rails, every
// part outlined in a darker shade of its own colour. Every colour is the caller's, through dim().
//
// Pieces are { d, draw(ctx) }: d is how near the eye it is (depth()), and drawItems() draws them, the far ones first.
// The track and its frames are worked out once a plan (track()), not once a frame.
import { iso, faceCols, ellipse, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, inkOf, lineWidth, stroke } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { rider } from './riders.js';

/** Pixels up to a tile across (the ferris wheel's): what makes a slope, or a car on it, its true shape. */
const ZT = 43;
/** How near the eye a point is (tiles across, pixels up; larger is nearer), as the pieces are sorted. */
const depth = (x, y, z = 0) => x + y + z / 58;
/** Point p ([gx, gy, z]) moved k along the tile vector v (its up part in tiles, so turned to pixels). */
const off = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k * ZT];
/** Where point p ([gx, gy, z]) is on the screen. */
const at = (p) => iso(p[0], p[1], p[2]);

const BULB = '#ffd98a'; // (a bulb lit: the ferris wheel's warm amber)
const BULB_OFF = '#5a4024'; // (and off: its dark glass)

// ---------- the track's shape ----------

// a Catmull-Rom spline's point between b and c (a and d on either side), t of the way, in as many parts as they have
// (the dinosaur coaster's long-neck runs one through its points and their widths)
const spline = (a, b, c, d, t) => b.map((_, i) => 0.5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t * t * t));
// how far apart two points are, along the track (up counted in tiles)
const span = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / ZT);

/**
 * A closed track through plan ([[gx, gy, z], ...] from the ride's middle, round the way the train goes), n points
 * evenly along it: { n, pts, total (its length, tiles), frames (each point's: frameAt) }.
 */
function makeTrack(plan, n = 120) {
  const m = plan.length;
  const dense = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < 24; j++) dense.push(spline(plan[(i - 1 + m) % m], plan[i], plan[(i + 1) % m], plan[(i + 2) % m], j / 24));
  }
  const run = [0];
  for (let k = 1; k <= dense.length; k++) run.push(run[k - 1] + span(dense[k - 1], dense[k % dense.length]));
  const total = run[dense.length];
  const pts = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / n) * total;
    while (run[k + 1] < s) k++;
    const f = (s - run[k]) / (run[k + 1] - run[k] || 1);
    const a = dense[k];
    const b = dense[(k + 1) % dense.length];
    pts.push(a.map((v, c) => v + (b[c] - v) * f));
  }
  const T = { n, pts, total };
  T.frames = pts.map((_, i) => frameAt(T, i / n));
  return T;
}

/**
 * Where u (how far round, wrapping) is on track T: its point p, and its frame there: fw (along it, the way the train
 * goes), sd (to its left, level) and up (square to both), unit vectors in tiles; and d, its depth.
 */
function frameAt(T, u) {
  const { n, pts } = T;
  const f = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(f);
  const r = f - i;
  const a = pts[i % n];
  const b = pts[(i + 1) % n];
  const p = a.map((v, c) => v + (b[c] - v) * r);
  const q0 = pts[(i - 1 + n) % n];
  const q1 = pts[(i + 2) % n];
  let fw = [q1[0] - q0[0], q1[1] - q0[1], (q1[2] - q0[2]) / ZT];
  const l = Math.hypot(...fw) || 1;
  fw = fw.map((v) => v / l);
  const h = Math.hypot(fw[0], fw[1]) || 1;
  const sd = [-fw[1] / h, fw[0] / h, 0];
  let up = [-fw[0] * fw[2], -fw[1] * fw[2], fw[0] * fw[0] + fw[1] * fw[1]];
  const lu = Math.hypot(...up) || 1;
  up = up.map((v) => v / lu);
  return { p, fw, sd, up, d: depth(...p) };
}

const TRACKS = new Map();
/** The track through plan, n points along it, made once (key: the ride's name for it). */
function track(key, plan, n = 120) {
  if (!TRACKS.has(key)) TRACKS.set(key, makeTrack(plan, n));
  return TRACKS.get(key);
}
/** How far round T is the point nearest the tile (x, y) on the ground (a station's middle, say). */
function nearestU(T, x, y) {
  let best = 0;
  let bd = Infinity;
  T.pts.forEach((p, i) => {
    const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] / ZT) ** 2 * 0.01;
    if (d < bd) [bd, best] = [d, i];
  });
  return best / T.n;
}

// ---------- the rails ----------

/** A run of points on the screen stroked w wide over its line, square-ended (so the runs butt up without a seam). */
function run(ctx, pts, w, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  ctx.lineWidth = w + 2 * lineWidth();
  ctx.strokeStyle = inkOf(fill);
  ctx.stroke();
  ctx.lineWidth = w;
  ctx.strokeStyle = fill;
  ctx.stroke();
}

/**
 * The track as pieces, a short run of it each (chunk points long): o { rail (its colour), railW, gauge (half the
 * rails' spacing, tiles), spine (the colour of the beam under the rails, or none), spineW, tie (the ties' colour), tieW,
 * every (a tie every so many points) }.
 */
function railItems(T, o) {
  const { n, frames } = T;
  const chunk = o.chunk || 4;
  const items = [];
  for (let i0 = 0; i0 < n; i0 += chunk) {
    const idx = [];
    for (let i = i0; i <= Math.min(i0 + chunk, n); i++) idx.push(i % n);
    const F = idx.map((i) => frames[i]);
    items.push({ d: F[F.length >> 1].d + 0.01, draw: (ctx) => rails(ctx, F, idx, o) });
  }
  return items;
}
function rails(ctx, F, idx, o) {
  const g = o.gauge ?? 0.065;
  if (o.spine) run(ctx, F.map((f) => at(off(f.p, f.up, -0.07))), o.spineW || 2.4, o.spine);
  // the ties across under them, as one path (each a beam, outlined)
  const every = o.every || 2;
  const ties = [];
  for (let k = 0; k < F.length; k++) {
    if (idx[k] % every) continue;
    const f = F[k];
    const mid = off(f.p, f.up, -0.02);
    ties.push([at(off(mid, f.sd, g * 1.35)), at(off(mid, f.sd, -g * 1.35))]);
  }
  if (ties.length) {
    ctx.beginPath();
    for (const [p, q] of ties) {
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = (o.tieW || 1.1) + 2 * lineWidth();
    ctx.strokeStyle = inkOf(o.tie);
    ctx.stroke();
    ctx.lineWidth = o.tieW || 1.1;
    ctx.strokeStyle = o.tie;
    ctx.stroke();
  }
  // the two rails, the far one first
  const left = F.map((f) => at(off(f.p, f.sd, g)));
  const right = F.map((f) => at(off(f.p, f.sd, -g)));
  for (const r of F[0].sd[0] + F[0].sd[1] > 0 ? [right, left] : [left, right]) run(ctx, r, o.railW || 1.4, o.rail);
}

// ---------- what holds it up ----------

/** The points of T a support stands under: every `every`th (from offset), at least min up, unless skipped. */
function supportPoints(T, o) {
  const out = [];
  for (let i = o.offset || 0; i < T.n; i += o.every || 6) {
    const f = T.frames[i];
    if (f.p[2] < (o.min ?? 10)) continue;
    if (o.skip && o.skip(f, i)) continue;
    out.push(f);
  }
  return out;
}
/**
 * The supports under the track as pieces: o { kind: 'post' (a column), 'twin' (two columns, a crossbar) or 'trestle'
 * (a timber bent: two legs splayed out at the foot, ledgers up it, braces across), col (its colour), w (a leg's width),
 * half (a twin's or a bent's half-width, tiles), spread (how far a bent's legs splay, at the foot), ledger (pixels
 * between a bent's ledgers), brace (its braces: they go on once it's at full height), k (how much of it is up: a
 * stage's half), every, min, offset, skip (as supportPoints) }.
 */
function supportItems(T, o) {
  return supportPoints(T, o).map((f) => ({ d: depth(f.p[0], f.p[1]) + 0.005, draw: (ctx) => support(ctx, f, o) }));
}
function support(ctx, f, o) {
  const k = o.k ?? 1;
  const top = f.p[2] - (o.under ?? 3);
  const zt = top * k;
  const col = o.col;
  // (a point s across the track from under it, z up, its legs splayed by spread at the foot)
  const pt = (s, z, spread = 0) => {
    const w = s * (1 + spread * (1 - z / top));
    return iso(f.p[0] + f.sd[0] * w, f.p[1] + f.sd[1] * w, z);
  };
  if (o.kind === 'post') {
    beam(ctx, pt(0, 0), pt(0, zt), o.w || 2, col);
  } else if (o.kind === 'twin') {
    const s = o.half || 0.08;
    for (const q of [-s, s]) beam(ctx, pt(q, 0), pt(q, zt), o.w || 1.4, col);
    if (k === 1) beam(ctx, pt(-s, zt), pt(s, zt), 1.2, col);
    if (zt > 34) beam(ctx, pt(-s, zt * 0.5), pt(s, zt * 0.5), 0.9, col);
  } else {
    const s = o.half || 0.09;
    const sp = o.spread ?? 0.6;
    for (const q of [-s, s]) beam(ctx, pt(q, 0, sp), pt(q, zt, sp), o.w || 1.2, col);
    const step = o.ledger || 15;
    let below = 0;
    for (let z = step; z < zt - 2; z += step) {
      beam(ctx, pt(-s, z, sp), pt(s, z, sp), 0.8, col);
      if (o.brace) beam(ctx, pt(-s, below, sp), pt(s, z, sp), 0.6, col);
      below = z;
    }
    if (k === 1) beam(ctx, pt(-s, zt, sp), pt(s, zt, sp), 1, col);
  }
}
/** The grey pads poured where the supports will stand (a ride's stage 1), the far ones first. */
function footings(ctx, T, o) {
  const pad = faceCols(dim('#a9a6a0'));
  const pads = supportPoints(T, o).map((f) => f.p).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
  for (const p of pads) box(ctx, p[0] - 0.07, p[1] - 0.07, 0.14, 0.14, 1.6, pad);
}

// ---------- the trains ----------

const EYE = [1, 1, 32 / ZT]; // (toward the eye, in tiles: a face looking this way is seen)
/**
 * A box turned to a frame F (fw, sd, up): its bottom's middle at p, l long along fw, w wide across, h pixels up. Only
 * its faces toward the eye, each a shade of c's (faceCols-like: { top, left, right }, plus model), outlined; top: its
 * top face's own colour (a seat's well).
 */
function obox(ctx, p, F, l, w, h, c, top = null) {
  const { fw, sd, up } = F;
  const pt = (a, b, e) => at(off(off(off(p, fw, (a * l) / 2), sd, (b * w) / 2), up, (e * h) / ZT));
  const back = fw.map((v) => -v);
  const right = sd.map((v) => -v);
  const faces = [
    [fw, [pt(1, -1, 0), pt(1, 1, 0), pt(1, 1, 1), pt(1, -1, 1)]],
    [back, [pt(-1, -1, 0), pt(-1, 1, 0), pt(-1, 1, 1), pt(-1, -1, 1)]],
    [sd, [pt(-1, 1, 0), pt(1, 1, 0), pt(1, 1, 1), pt(-1, 1, 1)]],
    [right, [pt(-1, -1, 0), pt(1, -1, 0), pt(1, -1, 1), pt(-1, -1, 1)]],
    [up, [pt(-1, -1, 1), pt(1, -1, 1), pt(1, 1, 1), pt(-1, 1, 1)]],
  ];
  for (const [nv, q] of faces) {
    if (nv[0] * EYE[0] + nv[1] * EYE[1] + nv[2] * EYE[2] <= 0) continue;
    const fill = nv[2] > 0.6 ? top || c.top : nv[1] > nv[0] ? c.left : c.right;
    ctx.beginPath();
    ctx.moveTo(q[0][0], q[0][1]);
    for (const s of q.slice(1)) ctx.lineTo(s[0], s[1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    stroke(ctx, c.left, 0.8);
  }
}

/**
 * A train on T as pieces: its cars behind u (the front car's middle), gap apart (in u). o: { ride (the subject, for its
 * riders), seed, cars, seats (a car's, along it), riders (full or empty), seatOf(car, k) (the seat a rider sits in:
 * who it is, so a ride can repeat its riders where its loop needs), body(car) (a car's colour, dimmed: faceCols plus
 * model), chassis (its colour), l, w, h (a car's size: tiles, tiles, pixels), lift (pixels its floor's over the rail),
 * height (a rider's, px), arms(F) (whether its riders throw their arms up there), head(ctx, F, p, l, w, h) (the front
 * car's nose) }.
 */
function trainItems(T, u, gap, o) {
  const items = [];
  for (let c = 0; c < (o.cars || 3); c++) {
    const F = frameAt(T, u - c * gap);
    items.push({ d: F.d + 0.04, draw: (ctx) => car(ctx, F, c, o) });
  }
  return items;
}
function car(ctx, F, c, o) {
  const { l = 0.24, w = 0.16, h = 6 } = o;
  const p = off(F.p, F.up, (o.lift ?? 1.5) / ZT);
  const body = o.body(c);
  obox(ctx, p, F, l, w, h * 0.55, faceCols(o.chassis));
  const floor = off(p, F.up, (h * 0.35) / ZT);
  obox(ctx, floor, F, l, w, h * 0.6, body, dim('#3c3c44'));
  if (o.riders) {
    // its seats along it, the far ones first; its riders sat in them, facing the way it goes
    const seats = o.seats || 1;
    const at0 = [];
    for (let k = 0; k < seats; k++) at0.push([k, off(floor, F.fw, seats === 1 ? -l * 0.08 : (k / (seats - 1) - 0.5) * l * 0.55)]);
    at0.sort((a, b) => depth(...a[1]) - depth(...b[1]));
    const facing = Math.atan2(F.fw[1], F.fw[0]);
    const arms = o.arms ? o.arms(F) : false;
    for (const [k, q] of at0) {
      const [x, y] = at(off(q, F.up, (h * 0.15) / ZT));
      rider(ctx, x, y, o.ride, o.seatOf ? o.seatOf(c, k) : c * seats + k, { seed: o.seed, height: o.height || 11, facing, arms });
    }
  }
  // its front lip (a lap bar), in its colour, so its riders sit down in it
  obox(ctx, off(floor, F.fw, l * 0.42), F, l * 0.16, w, h * 0.95, body);
  if (c === 0 && o.head) o.head(ctx, F, floor, l, w, h);
}

// ---------- the station ----------

/**
 * The station at the track's front straight, x0–x1 across and y0–y1 deep (tiles from the ride's middle), at stage st
 * (8 once open), as one piece: its concrete platform (from 2), its skirt in the model's colour and a canopy on four
 * posts over it (6; o.roof: the canopy's height; o.canopy false: none), bulbs along its front edge (7) lit once it's
 * open and awake (on). band: the model's colour (dimmed by the caller: its faces are marked as the model's). o.hut: a
 * thatched hut's roof on poles in place of the canopy (the dinosaur coaster's). The train stands in front of it.
 */
function stationItems(st, band, x0, x1, y0, y1, o = {}) {
  return [{ d: depth((x0 + x1) / 2, y1), draw: (ctx) => station(ctx, st, band, x0, x1, y0, y1, o) }];
}
function station(ctx, st, band, x0, x1, y0, y1, o) {
  const model = (c) => ({ ...c, model: true });
  box(ctx, x0, y0, x1 - x0, y1 - y0, 6, faceCols(dim('#d2cfc7')));
  if (st >= 6) box(ctx, x0, y0, x1 - x0, y1 - y0, 2.2, model(bandCols(band)), 0.8);
  if (st < 6 || o.canopy === false) return;
  const zr = o.roof || 24;
  const corners = [[x0 + 0.05, y0 + 0.04], [x1 - 0.05, y0 + 0.04], [x0 + 0.05, y1 - 0.04], [x1 - 0.05, y1 - 0.04]];
  if (o.hut) {
    for (const [px, py] of corners) beam(ctx, iso(px, py, 6), iso(px, py, zr), 1.4, dim('#8a5a3a'));
    const r = Math.min(x1 - x0, y1 - y0) / 2 + 0.08;
    const n = Math.max(1, Math.round((x1 - x0) / (y1 - y0)));
    for (let i = 0; i < n; i++) hutRoof(ctx, x0 + ((x1 - x0) * (i + 0.5)) / n, (y0 + y1) / 2, r, zr, band);
    if (st >= 7) for (let i = 0; i <= 3; i++) bulb(ctx, iso(x0 + ((x1 - x0) * i) / 3, y1 + 0.12, zr - 1), o.on);
    return;
  }
  const cream = dim('#f4efe4');
  for (const [px, py] of corners) beam(ctx, iso(px, py, 6), iso(px, py, zr), 1.2, cream);
  box(ctx, x0 - 0.06, y0 - 0.06, x1 - x0 + 0.12, y1 - y0 + 0.12, 2.6, model(faceCols(band)), zr);
  box(ctx, x0 - 0.06, y0 - 0.06, x1 - x0 + 0.12, y1 - y0 + 0.12, 1.1, bandCols(cream), zr);
  if (st >= 7) for (let i = 0; i <= 4; i++) bulb(ctx, iso(x0 + ((x1 - x0) * i) / 4, y1 + 0.06, zr + 0.6), o.on);
}
/** A square thatched roof (a hut's), its eaves at z: four faces up to a point, a band in the model's colour round them. */
function hutRoof(ctx, x, y, r, z, band) {
  const apex = iso(x, y, z + r * 40);
  const P = [iso(x - r, y - r, z), iso(x + r, y - r, z), iso(x + r, y + r, z), iso(x - r, y + r, z)];
  const C = faceCols(dim('#d9b77a'));
  // (the far faces first, toward -y and -x; then the near ones)
  for (const [i, j, fill] of [[0, 1, C.top], [3, 0, C.top], [1, 2, C.right], [2, 3, C.left]]) {
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...P[i]);
    ctx.lineTo(...P[j]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    stroke(ctx, C.left);
  }
  box(ctx, x - r, y - r, 2 * r, 2 * r, 2.6, { ...bandCols(band), model: true }, z - 2.6);
  box(ctx, x - 0.04, y - 0.04, 0.08, 0.08, 4, { ...faceCols(band), model: true }, z + r * 40 - 2);
}

/** A bulb at screen point p: lit and glowing once it's dark (on: built and awake, and not chased off); dark glass, off. */
function bulb(ctx, p, on, r = 1.2) {
  ellipse(ctx, p[0], p[1], r, r, on ? lit(BULB) : dim(BULB_OFF));
  if (on) light(p, 6, alpha(PALETTE.lights, 0.5));
}

/** Draws pieces back to front. */
function drawItems(ctx, items) {
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.draw(ctx);
}

export { ZT, depth, off, at, spline, makeTrack, frameAt, track, nearestU, railItems, supportItems, footings, obox,
  trainItems, stationItems, hutRoof, bulb, drawItems };
