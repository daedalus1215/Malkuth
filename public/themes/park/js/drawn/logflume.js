// The log flume, drawn (Field guide; PARK.md: An attraction's contract): a chat's flume and the one you build yourself
// (the park's white), from the rides prototype's take A, "Sawmill flume" (prototype/park-rides' logflume.js). A
// trough on timber trestles, its walls white and its rim in the model's colour, climbs the left of the plot and along
// the back to the top at the back right, then drops down the right into a splash pool at the front; hollowed logs in
// the model's colour ride it. Inside the loop a sawmill turns its waterwheel, pines round it; the station's canopy, in
// the model's colour, stands behind the front straight, the booth and the queue rails at the front left, and three
// watchers stand at a rail by the pool to be soaked. Flat faces, outlined in a darker shade of their own colour; every
// colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the trestles' footings in and the pool's pit dug (1); the pool's ring, the station's platform and
// the mill's slab (2); the trestles and the mill's walls half up, a scaffold beside them (3); full height, the mill's
// roof on, the crane over it (4); the trough, in raw wood (5); the livery: the trough painted, its rim in the model's
// colour and the water in, the logs, the station's canopy and the waterwheel (6); the pines, the mill's log pile, the
// watchers' rail and the canopy's bulbs, the front hoarding down (7). Open, it stands on a paved apron.
//
// The run loop (run: 12) carries three logs a third of the way round, each into the next one's place, so its last
// phase runs on into its first: the logs, a third of a lap apart, carry the same two riders each (riders.js: a seat
// numbered by its place in its log), the waterwheel's eight paddles turn a quarter round and the water's streaks run
// on whole. That's simplified from the prototype's 32 (each log once round with its own riders, over the cap's 36
// and the bake's memory): the riders repeat every log instead, and the loop's a third the memory. It runs
// at the Blender flume's fps, a lap in 36 phases (its strip's run). The splash goes up as each log hits the pool.
// Every seat's full in loaded and run: two riders a log, sat, facing the way it goes; the watchers stand by the pool
// only while there's a ride to watch (loaded and run). Also simplified: no arms up down the drop, nor for a soaked
// watcher (the Figure has no such pose); the spray's what reads.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs along the station canopy's front (the Blender flume
// had no -lit strip: these are take A's), each its own warm colour once it's dark (lit()) and its glow recorded
// (light()). Off while it's going up and asleep (the caller's SLEEP_GREY). Snow lies on its apron, the station's
// platform, the pool's rim, the mill's slab and roof and the booth in winter, never on the model's colour nor water.
import { iso, clamp, faceCols, ellipse, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, stroke, inkOf, inkPoly, lineWidth } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { figure } from '../../../../fieldguide/figure.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider, SHIRTS } from './riders.js';
import { pine } from './tree.js';

const META = {
  kind: 'ride', fps: 8, run: 12, capacity: 6, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 2.4, // (tiles over its footprint's back corner: the crane's top at stage 4; open, the trough's top)
};

// ---------- the flume's course (tiles across, pixels up, as iso() takes them) ----------
const ZT = 43; // pixels up to a tile across (as the ferris wheel's: a slope looks its true shape)
// the trough's line, round from the station: along the front, up the left and the back, the drop down the right
const PLAN = [[0.3, 0.98, 4], [-0.55, 0.98, 4], [-1.05, 0.75, 5], [-1.12, 0.0, 8], [-0.95, -0.85, 14], [0.0, -1.1, 42],
  [0.72, -1.05, 74], [1.08, -0.75, 80], [1.12, -0.3, 76], [1.06, 0.28, 24], [0.92, 0.72, 4]];
const N = 120; // (points along it, evenly)
const LOGS = 3; // (logs on it, a third of a lap apart while it runs)
const SEATS = 2; // (riders a log)
const LOG = { l: 0.34, w: 0.17, h: 6, wall: 4, rider: 9 }; // (a log, in tiles and pixels; its near wall's height; a rider's)
const TROUGH = { w: 0.11, h: 6, chunk: 3 }; // (half its width, its walls' height; points a piece)
const STATION = [-0.8, -0.05, 0.55, 0.8]; // (its platform: x0, x1, y0, y1)
const MILL = [-0.05, -0.15]; // (the sawmill's middle)
const POOL = { at: [0.9, 0.8], r: 0.36 };
const PINES = [[-0.55, -0.6, 40], [0.55, -0.55, 46], [-0.6, 0.25, 34]]; // (where, and how tall)
const TRESTLE = { every: 4, min: 10, half: 0.11, spread: 0.3, ledger: 18, w: 1.4 };
const FLOW = 2; // (points the water's streaks run on a phase: two lengths of streak a loop)
const SPLASH = 0.08; // (of a lap: how long the splash lasts after a log hits the pool)

const WOOD = '#9a6b3f'; // (the trestles)
const RAW = '#c89a5a'; // (timber, unpainted)
const PAINT = '#ece6d6'; // (the trough's walls, painted)
const WATER = '#5fb7e8';
const FOAM = '#e8f6ff';
const BARK = '#6e4a2a'; // (a log's hollow, a waterwheel's)
const MILLWALL = '#b48a55';
const MILLROOF = '#7a5f3e';
const STEEL = '#9aa3ad';
const CONCRETE = '#d2cfc7';
const CREAM = '#f4efe4';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const BULB = '#ffd98a';
const BULB_OFF = '#5a4024';
const WHITE = '#f2ead8'; // (the park's white, for a flume drawn with no band)

/** A box's colours in the model's colour, kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });
/** How near the eye a point is (larger is nearer): across and down the map, height counting a little. */
const depth = (x, y, z = 0) => x + y + z / 58;
/** p moved along the tile vector v by k (its up part in tiles, turned to pixels). */
const off = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k * ZT];
const S = (p) => iso(p[0], p[1], p[2]);
const wrap = (u) => ((u % 1) + 1) % 1;

// ---------- the course, laid out once ----------

/** A point between four along a Catmull-Rom spline, t of the way from b to c. */
const spline = (a, b, c, d, t) => b.map((_, i) => 0.5 * (2 * b[i] + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t * t * t));
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / ZT);

/** The closed course through PLAN, N points evenly along it (so a log's place is a fraction of the way round). */
function course() {
  const m = PLAN.length;
  const dense = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < 24; j++) dense.push(spline(PLAN[(i - 1 + m) % m], PLAN[i], PLAN[(i + 1) % m], PLAN[(i + 2) % m], j / 24));
  const cum = [0];
  for (let k = 1; k <= dense.length; k++) cum.push(cum[k - 1] + dist(dense[k - 1], dense[k % dense.length]));
  const total = cum[dense.length];
  const pts = [];
  let k = 0;
  for (let i = 0; i < N; i++) {
    const s = (i / N) * total;
    while (cum[k + 1] < s) k++;
    const f = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    const [a, b] = [dense[k], dense[(k + 1) % dense.length]];
    pts.push(a.map((v, j) => v + (b[j] - v) * f));
  }
  return { pts, total };
}
const { pts: PTS, total: LAP } = course();

/** Where u (0 to 1, once round) is along the course: its point p, and fw (along), sd (to its left), up, in tiles. */
function at(u) {
  const f = wrap(u) * N;
  const i = Math.floor(f);
  const r = f - i;
  const [a, b] = [PTS[i % N], PTS[(i + 1) % N]];
  const p = a.map((v, j) => v + (b[j] - v) * r);
  const [q0, q1] = [PTS[(i - 1 + N) % N], PTS[(i + 2) % N]];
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
const FRAMES = PTS.map((_, i) => at(i / N));
/** The u nearest the tile (x, y) on the ground. */
function nearest(x, y) {
  let best = 0;
  let bd = Infinity;
  PTS.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] / ZT) ** 2 * 0.01; if (d < bd) [bd, best] = [d, i]; });
  return best / N;
}
const U_STATION = nearest(-0.15, 0.98); // (where the logs board)
const U_POOL = nearest(0.9, 0.78); // (where they hit the pool)
/** The trestles' places: every TRESTLE.every'th point at least TRESTLE.min up. */
const BENTS = FRAMES.filter((f, i) => i % TRESTLE.every === 0 && f.p[2] >= TRESTLE.min);

// ---------- drawing pieces ----------

/** A run of screen points stroked w wide over its line, butt-ended (so the trough's pieces meet without a seam). */
function seg(ctx, pts, w, fill) {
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
/** A strip between two runs of screen points (a wall, the water), filled; outlined unless edge is false. */
function strip(ctx, A, B, fill, edge = true) {
  ctx.beginPath();
  ctx.moveTo(A[0][0], A[0][1]);
  for (const p of A.slice(1)) ctx.lineTo(p[0], p[1]);
  for (const p of [...B].reverse()) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) stroke(ctx, fill, 0.7);
}
/** n points round (x, y) at height z, r tiles out, on the ground's plane. */
const ring = (x, y, z, r, n = 24) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return iso(x + r * Math.cos(t), y + r * Math.sin(t), z); });

const EYE = [1, 1, 32 / ZT]; // (toward the eye, in tiles: a face turned this way shows)
/**
 * A box turned along a frame F ({ fw, sd, up }): its bottom's middle at p, l long, w wide, h pixels up. Only the faces
 * toward the eye, each in its shade of C ({ top, left, right }), outlined; with C.top null, its sides only (a band).
 */
function obox(ctx, p, F, l, w, h, C) {
  const { fw, sd, up } = F;
  const c = (a, b, e) => S(off(off(off(p, fw, (a * l) / 2), sd, (b * w) / 2), up, (e * h) / ZT));
  const faces = [
    [fw, [c(1, -1, 0), c(1, 1, 0), c(1, 1, 1), c(1, -1, 1)]],
    [fw.map((v) => -v), [c(-1, -1, 0), c(-1, 1, 0), c(-1, 1, 1), c(-1, -1, 1)]],
    [sd, [c(-1, 1, 0), c(1, 1, 0), c(1, 1, 1), c(-1, 1, 1)]],
    [sd.map((v) => -v), [c(-1, -1, 0), c(1, -1, 0), c(1, -1, 1), c(-1, -1, 1)]],
    [up, [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)]],
  ];
  for (const [nv, q] of faces) {
    if (nv[0] * EYE[0] + nv[1] * EYE[1] + nv[2] * EYE[2] <= 0) continue;
    const top = nv[2] > 0.6;
    if (top && !C.top) continue;
    inkPoly(ctx, q, top ? C.top : nv[1] > nv[0] ? C.left : C.right, C.left, 0.8);
  }
}

// ---------- the building site (as the ferris wheel's) ----------

/** A flat patch of ground (no line: the ground has none); snowy, if it's paving. */
function patch(ctx, x0, y0, x1, y1, fill, paved = false) {
  const P = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  ctx.beginPath();
  ctx.moveTo(...P[0]);
  for (const p of P.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (paved) snowy(ctx, P, { fill });
}
/** The hoarding round the plot: its far two sides (back) or its near two (front). */
function hoarding(ctx, side) {
  const e = 1.45;
  const H = 10;
  const c = bandCols(dim(PLY));
  const cap = bandCols(dim(CREAM));
  const post = faceCols(dim('#7a5f3e'));
  const run = (x, y, w, d) => {
    box(ctx, x, y, w, d, H, c);
    box(ctx, x, y, w, d, 2, cap, H - 3);
    const n = Math.round(Math.max(w, d) / 0.5);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      box(ctx, x + (w > d ? u * w - 0.03 : -0.01), y + (w > d ? -0.01 : u * d - 0.03), 0.07, 0.07, H + 2, post);
    }
  };
  if (side === 'back') {
    run(-e, -e, 2 * e, 0.05);
    run(-e, -e, 0.05, 2 * e);
  } else {
    run(e - 0.05, -e, 0.05, 2 * e);
    run(-e, e - 0.05, 0.62, 0.05); // (a gap at the front left for the site's way in)
    run(-e + 0.98, e - 0.05, 2 * e - 0.98, 0.05);
  }
}
/** The pile of materials at the back right: timber, a crate of fittings. */
function materials(ctx) {
  const wood = faceCols(dim(RAW));
  box(ctx, 0.55, -1.25, 0.6, 0.3, 3, wood);
  box(ctx, 0.6, -1.2, 0.5, 0.22, 2.5, wood, 3);
  box(ctx, 0.95, -0.85, 0.32, 0.32, 5, faceCols(dim(STEEL)));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(band), 12);
}
/** A scaffold tower at (x, y), h high. */
function scaffold(ctx, x, y, h, w = 0.6, d = 1.0) {
  const pole = dim('#b9b2a4');
  const xs = [x - w / 2, x + w / 2];
  const ys = [y - d / 2, y + d / 2];
  for (const a of xs) for (const b of ys) beam(ctx, iso(a, b, 4), iso(a, b, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], w, d, 1.2, faceCols(dim(MILLWALL)), h);
}
/** The crane at the back right, its jib out over the back of the course and a timber on its hook. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 120;
  const hook = 78;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  const end = [0.6, -0.85];
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], hook + 3), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.22, end[1] - 0.04, 0.44, 0.08, 3, faceCols(dim(RAW)), hook);
}

// ---------- the flume's parts (each an item, drawn back to front: drawItems) ----------

/** A trestle under the course at F, k of its height up: two raked posts, ledgers and braces, a cap once it's whole. */
function trestle(ctx, F, k) {
  const col = dim(WOOD);
  const top = F.p[2] - 3;
  const zt = top * k;
  const { half: s, spread: sp, ledger, w } = TRESTLE;
  const pt = (q, z) => { const f = 1 + sp * (1 - z / top); return S([F.p[0] + F.sd[0] * q * f, F.p[1] + F.sd[1] * q * f, z]); };
  for (const q of [-s, s]) beam(ctx, pt(q, 0), pt(q, zt), w, col);
  let prev = 0;
  for (let z = ledger; z < zt - 2; z += ledger) {
    beam(ctx, pt(-s, z), pt(s, z), 0.8, col);
    beam(ctx, pt(-s, prev), pt(s, z), 0.6, col);
    prev = z;
  }
  if (k === 1) beam(ctx, pt(-s, zt), pt(s, zt), 1, col);
}
/** Grey pads where the trestles will stand. */
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (const F of [...BENTS].sort((a, b) => a.d - b.d)) box(ctx, F.p[0] - 0.07, F.p[1] - 0.07, 0.14, 0.14, 1.6, pad);
}
/**
 * A piece of trough over points idx (their frames F): its far wall's inside, the water (streaked by phase, as it runs
 * on down the course), its near wall's outside, and its two rims. o: { wall, rim (or null: the wall's own), water }.
 */
function troughPiece(ctx, F, idx, o, phase) {
  const { w, h } = TROUGH;
  const lift = (f, s, z) => S(off(off(f.p, f.sd, s), f.up, z / ZT));
  const near = F[0].sd[0] + F[0].sd[1] > 0 ? -1 : 1; // (which wall is nearer the eye)
  const farW = F.map((f) => lift(f, -near * w, h));
  const nearW = F.map((f) => lift(f, near * w, h));
  const C = faceCols(o.wall);
  strip(ctx, farW, F.map((f) => lift(f, -near * w, 0)), C.right);
  if (o.water) {
    strip(ctx, F.map((f) => lift(f, -near * w * 0.8, h * 0.45)), F.map((f) => lift(f, near * w * 0.8, h * 0.45)), o.water, false);
    ctx.beginPath();
    for (let k = 0; k < F.length - 1; k++) {
      if ((((Math.floor((idx[k] - FLOW * phase) / 3)) % 2) + 2) % 2) continue;
      const a = lift(F[k], 0.02 * ((idx[k] % 3) - 1), h * 0.45);
      const b = lift(F[k + 1], 0.02 * ((idx[k] % 3) - 1), h * 0.45);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = dim(FOAM);
    ctx.stroke();
  }
  strip(ctx, nearW, F.map((f) => lift(f, near * w, 0)), C.left);
  seg(ctx, nearW, o.rim ? 1.8 : 1.1, o.rim || C.top);
  seg(ctx, farW, o.rim ? 1.8 : 1.1, o.rim || C.top);
}
/** The trough as items, a piece every TROUGH.chunk points. */
function troughItems(o, phase) {
  const items = [];
  for (let i0 = 0; i0 < N; i0 += TROUGH.chunk) {
    const idx = [];
    for (let i = i0; i <= i0 + TROUGH.chunk; i++) idx.push(i % N);
    const F = idx.map((i) => FRAMES[i]);
    items.push({ d: F[F.length >> 1].d + 0.01, draw: (ctx) => troughPiece(ctx, F, idx, o, phase) });
  }
  return items;
}
/**
 * A log at u: a hollowed log in the model's colour, its bow and stern raised; full, its two riders sat in it facing
 * the way it goes, the log's near side over their laps (seed: the draw's).
 */
function logItem(u, band, full, seed) {
  const F = at(u);
  return { d: F.d + 0.05, draw: (ctx) => {
    const { l, w, h } = LOG;
    const p = off(F.p, F.up, 1.6 / ZT);
    const body = model(band);
    obox(ctx, p, F, l, w, h, { ...body, top: dim(BARK) });
    if (full) {
      const facing = Math.atan2(F.fw[1], F.fw[0]);
      const seats = [-0.18, 0.16].map((a, seat) => ({ seat, q: off(off(p, F.fw, l * a), F.up, 2 / ZT) }));
      seats.sort((a, b) => depth(...a.q) - depth(...b.q));
      for (const { seat, q } of seats) rider(ctx, ...S(q), 'logflume', seat, { seed, height: LOG.rider, facing });
      obox(ctx, p, F, l, w, LOG.wall + 1.6, { ...body, top: null });
    }
    for (const e of [-1, 1]) obox(ctx, off(p, F.fw, (e * l) / 2), F, 0.035, w * 0.9, h + 1.5, body);
  } };
}
/** Where the logs are: bunched at the station, stopped; a third of a lap apart while it runs, phase of the way on. */
function logPlaces(state, phase) {
  return Array.from({ length: LOGS }, (_, k) => (state === 'run'
    ? U_STATION + 0.02 + (phase / META.run - k) / LOGS
    : U_STATION + 0.02 - (k * 0.36) / LAP));
}
/** The splash now (0 to 1): biggest as a log hits the pool, dying away after. */
function splashOf(us) {
  let k = 0;
  for (const u of us) { const d = wrap(u - U_POOL); if (d < SPLASH) k = Math.max(k, 1 - d / SPLASH); }
  return k;
}
/** The splash pool: a concrete ring, snowy; its pit grey till the water's in (stage 6). */
function pool(ctx, st) {
  const [x, y] = POOL.at;
  const { r } = POOL;
  const C = faceCols(dim(CONCRETE));
  const top = ring(x, y, 3, r);
  // its side, the near half: from the left round the front to the right
  const n = top.length;
  const side = [];
  for (let i = 0; i <= n / 2; i++) side.push(top[(n / 8 + i) % n]);
  const bot = ring(x, y, 0, r);
  for (let i = n / 2; i >= 0; i--) side.push(bot[(n / 8 + i) % n]);
  inkPoly(ctx, side, C.left);
  inkPoly(ctx, top, C.top);
  snowy(ctx, top, { fill: C.top });
  inkPoly(ctx, ring(x, y, 2.4, r * 0.86), st >= 6 ? dim(WATER) : dim('#8f8a80'));
}
/** The spray thrown up from the pool, k (0 to 1) how big: a fan of foam and drops, over toward the watchers. */
function spray(ctx, k) {
  if (k <= 0.02) return;
  const [x, y] = POOL.at;
  const dir = [-0.3, 0.95];
  const foam = dim(FOAM);
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 1.4);
  const c = iso(x, y, 4);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.35;
    const dx = dir[0] * Math.cos(a) - dir[1] * Math.sin(a);
    const dy = dir[0] * Math.sin(a) + dir[1] * Math.cos(a);
    const e = iso(x + dx * 0.35 * k, y + dy * 0.35 * k, 4 + 22 * k * (1 - Math.abs(i) / 5));
    line(ctx, [c, [(c[0] + e[0]) / 2, Math.min(c[1], e[1]) - 6 * k], e], 1.8, foam);
    ellipse(ctx, e[0], e[1] + 2, 1.4, 1.4, foam);
  }
  ellipse(ctx, c[0], c[1] - 2, 9 * k, 4 * k, foam);
  ctx.restore();
}
/** The station behind the front straight: its platform (a skirt in the model's colour from 6), its canopy from 6. */
function station(ctx, st, band, on) {
  const [x0, x1, y0, y1] = STATION;
  box(ctx, x0, y0, x1 - x0, y1 - y0, 6, faceCols(dim(CONCRETE)));
  if (st < 6) return;
  box(ctx, x0, y0, x1 - x0, y1 - y0, 2.2, { ...bandCols(dim(band)), model: true }, 0.8);
  const zr = 20;
  for (const [px, py] of [[x0 + 0.05, y0 + 0.04], [x1 - 0.05, y0 + 0.04], [x0 + 0.05, y1 - 0.04], [x1 - 0.05, y1 - 0.04]]) beam(ctx, iso(px, py, 6), iso(px, py, zr), 1.2, dim(CREAM));
  box(ctx, x0 - 0.06, y0 - 0.06, x1 - x0 + 0.12, y1 - y0 + 0.12, 2.6, model(band), zr);
  box(ctx, x0 - 0.06, y0 - 0.06, x1 - x0 + 0.12, y1 - y0 + 0.12, 1.1, bandCols(dim(CREAM)), zr);
  if (st >= 7) bulbs(ctx, on);
}
/** The bulbs along the canopy's front: on (it's built and awake), each lit and its glow recorded; off, dark glass. */
function bulbs(ctx, on) {
  const [x0, x1, , y1] = STATION;
  for (let i = 0; i <= 4; i++) {
    const p = iso(x0 + ((x1 - x0) * i) / 4, y1 + 0.06, 20.6);
    ellipse(ctx, p[0], p[1], 1.2, 1.2, on ? lit(BULB) : dim(BULB_OFF));
    if (on) light(p, 6, alpha(PALETTE.lights, 0.5));
  }
}
/** A gabled roof over [x, x+w] × [y, y+d] at z, its ridge along x, h high; snowy. */
function gable(ctx, x, y, w, d, z, h) {
  const C = faceCols(dim(MILLROOF));
  const r0 = iso(x, y + d / 2, z + h), r1 = iso(x + w, y + d / 2, z + h);
  const a = iso(x, y + d, z), b = iso(x + w, y + d, z), e = iso(x + w, y, z);
  const back = [iso(x, y, z), e, r1, r0];
  const front = [a, b, r1, r0];
  inkPoly(ctx, back, C.top);
  snowy(ctx, back, { fill: C.top });
  inkPoly(ctx, front, C.left);
  snowy(ctx, front, { fill: C.left });
  inkPoly(ctx, [b, e, r1], faceCols(dim(MILLWALL)).right, C.left);
}
/** The waterwheel on the mill's +x side, upright along the map's y: a rim and eight paddles, turned a (radians). */
function waterwheel(ctx, x, y, r, z, a0) {
  const R = r * ZT;
  const pt = (a, k = 1) => iso(x, y + r * k * Math.cos(a), z + R * k * Math.sin(a) * 0.9);
  inkPoly(ctx, [iso(x - 0.02, y - r - 0.1, 0), iso(x - 0.02, y + r + 0.1, 0), iso(x - 0.02, y + r + 0.1, 3), iso(x - 0.02, y - r - 0.1, 3)], dim(WATER));
  line(ctx, Array.from({ length: 24 }, (_, i) => pt((i / 24) * Math.PI * 2)), 1.6, dim(MILLROOF), true);
  for (let i = 0; i < 8; i++) {
    const a = a0 + (i / 8) * Math.PI * 2;
    beam(ctx, pt(a, 0.1), pt(a, 1.12), 1.1, dim(MILLROOF));
  }
  ellipse(ctx, ...iso(x, y, z), 1.5, 1.5, dim('#5a4a3a'));
}
/** The sawmill: its slab (2), its walls half up (3) and whole (4) under its roof, its wheel (6), its log pile (7). */
function mill(ctx, st, turn) {
  const [mx, my] = MILL;
  box(ctx, mx - 0.3, my - 0.22, 0.6, 0.44, 2, faceCols(dim(CONCRETE)));
  if (st >= 3) box(ctx, mx - 0.28, my - 0.2, 0.56, 0.4, st === 3 ? 10 : 20, faceCols(dim(MILLWALL)), 2);
  if (st >= 4) gable(ctx, mx - 0.32, my - 0.24, 0.64, 0.48, 22, 12);
  if (st >= 6) waterwheel(ctx, mx + 0.33, my + 0.02, 0.2, 12, turn);
  if (st >= 7) { // (the log pile at its front: two logs down, one across them)
    const wood = faceCols(dim('#a87a4a'));
    box(ctx, mx - 0.22, my + 0.3, 0.36, 0.08, 3.5, wood);
    box(ctx, mx - 0.22, my + 0.4, 0.36, 0.08, 3.5, wood);
    box(ctx, mx - 0.19, my + 0.35, 0.36, 0.08, 3.5, wood, 3.5);
  }
}
/** The watchers' rail by the pool and, while there's a ride to watch, three watchers at it, facing the splash. */
function watchers(ctx, watching) {
  const [x, y] = [0.95, 1.32];
  const rail = dim(CREAM);
  for (let i = 0; i <= 3; i++) beam(ctx, iso(x + i * 0.12, y - i * 0.12, 0), iso(x + i * 0.12, y - i * 0.12, 7), 0.8, rail);
  beam(ctx, iso(x, y, 7), iso(x + 0.36, y - 0.36, 7), 1, rail);
  if (!watching) return;
  for (let i = 2; i >= 0; i--) {
    const [gx, gy] = [x + 0.14 + i * 0.12, y - i * 0.12 + 0.1];
    const who = `logflume watcher ${i}`;
    const facing = Math.atan2(POOL.at[1] - gy, POOL.at[0] - gx);
    figure(ctx, ...iso(gx, gy), { who, kit: { top: SHIRTS[(i * 3 + 1) % SHIRTS.length] }, height: 10, facing, renderer: 'flat' });
  }
}
/** The booth at the front left, its roof in the model's colour, and the queue's rails. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the whole ride ----------

/**
 * Draws the flume, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, the logs carried a third of a lap over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? Number(phase) || 0 : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const full = open && state !== 'idle';
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, 0.55, 0.45, 1.25, 1.15, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  const items = [];
  if (st >= 2) {
    items.push({ d: depth(...POOL.at) - 0.4, draw: (g) => pool(g, st) });
    items.push({ d: depth((STATION[0] + STATION[1]) / 2, STATION[3]), draw: (g) => station(g, st, colour, on) });
    items.push({ d: depth(...MILL) + 0.3, draw: (g) => mill(g, st, (-ph / META.run) * (Math.PI / 2)) });
  }
  if (st >= 3) for (const F of BENTS) items.push({ d: depth(F.p[0], F.p[1]) + 0.005, draw: (g) => trestle(g, F, st === 3 ? 0.5 : 1) });
  if (st >= 5) {
    const painted = st >= 6;
    items.push(...troughItems({ wall: dim(painted ? PAINT : RAW), rim: painted ? dim(colour) : null, water: painted ? dim(WATER) : null }, ph));
  }
  const us = logPlaces(running ? 'run' : 'stopped', ph);
  if (st >= 6) for (const u of us) items.push(logItem(u, colour, full, seed));
  if (running) {
    const k = splashOf(us);
    items.push({ d: depth(POOL.at[0], POOL.at[1], 30), draw: (g) => spray(g, k) });
  }
  if (st >= 7) {
    for (const [x, y, h] of PINES) items.push({ d: depth(x, y), draw: (g) => pine(g, ...iso(x, y), h / 46) });
    items.push({ d: depth(1.0, 1.25), draw: (g) => watchers(g, full) });
  }
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.draw(ctx);
  if (st === 3) scaffold(ctx, 0.75, -0.5, 42);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  } else entrance(ctx, colour);
}

export { META, draw };
