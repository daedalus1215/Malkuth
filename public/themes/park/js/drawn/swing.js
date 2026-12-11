// The swing ride, drawn (Field guide; PARK.md: An attraction's contract): a chat's swing ride and the one you build
// yourself (the park's white), from the rides prototype's take A, "Striped umbrella" (prototype/park-rides'
// proto-rides/swing.js), as its Blender strip had it. A twelve-gore umbrella striped in the model's colour and white on
// a rim in the model's colour, a pennant on its top; under it a white column with the model's colour in stripes and
// rings, on a round deck skirted in the model's colour; twelve single chairs in the model's colour, each on two chains
// from the umbrella's underside. The ticket booth and the queue rails at its front. Flat faces and facets, outlined in a
// darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign and a pile of materials (0); dug, the
// footings in (1); the deck (2); the column half up, a scaffold beside it (3); full height, the sweeps the chairs will
// hang from, the crane over it (4); the chairs hung and the deck boarded (5); the livery: the umbrella and its rim, the
// stripes, the chairs in the model's colour (6); the bulbs round the rim, the front hoarding down (7). Open, it stands on
// a paved apron with its booth and rails.
//
// The run loop (run: 8) turns it two chairs round, so the loop's last phase runs on into its first: every part repeats
// every two chairs (the umbrella's gores in two colours, the column's stripes, the bulbs every one), and so do its
// riders (riders.js: a seat numbered by its chair's place in two). Simplified from the prototype's 16 phases (four chairs
// round, riders repeating every four) to 8, the speed the same (7.5° a phase, at its Blender fps), which halves its
// bakes; the detail's all kept. Running, the chairs fly out 38° on their chains and trail their hangers a little.
//
// Its spin-up (META.spin, PARK.md: Open): twelve phases from loaded into the run, the umbrella starting from still and
// coming up to speed, the chairs swinging out as it does (their angle with how fast it's turning, their trail too). It
// turns two chairs round over them, so its last runs on into the run's phase 0 and every seat keeps its rider.
//
// Every seat's full in loaded, its spin-up and run: one rider a chair, sat, facing in to the column. Their arms stay in
// their laps (the prototype raised them, flying; the Figure has no such pose).
//
// Lit while it's built and awake (idle, loaded, spinning up, run): the bulbs round the umbrella's rim and the one on
// its top, as its -lit strip's, each its own warm colour once it's dark (lit()) and its glow recorded (light()). Off
// while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on its deck, its
// apron and its booth in winter, never on the model's colour.
import { iso, clamp, faceCols, ellipse, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 8, run: 8, capacity: 12, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 5,
  spin: 12, // (its spin-up's phases, from loaded into run: PARK.md, Open)
  height: 2.8, // (tiles over its footprint's back corner: the pennant's top, and the crane's at stage 4)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const TAU = Math.PI * 2;
const PX = 45.25; // (pixels on the screen to a tile across, square to the view: a chain flown out reaches this far)
const DECK = 4; // the deck's height
const ZC = 84; // the umbrella's rim, its bottom edge's height
const RH = 0.88; // where the chains hang from, round the umbrella's underside
const RC = 0.98; // the umbrella's rim
const CH = 22; // the umbrella's height over its rim
const CL = 34; // a chain's length
const FLY = 0.66; // how far the chairs fly out at speed (radians from straight down: 38°)
const TRAIL = 0.12; // and how far a chair trails its hanger, round
const CHAIRS = 12;
const LOOP = 2; // (chairs the ride turns through in its run loop: its riders repeat every LOOP)
const SPIN_TURN = 2; // (and through its spin-up: a whole number of LOOPs, so a seat's rider comes out where it went in)
const RIDER = 12; // (a rider's height, standing: a little over the wheel's, as a chair shows all of them, not just heads)
const STEEL = '#e4e1da';
const CONCRETE = '#d2cfc7';
const CREAM = '#f4efe4';
const BOARDS = '#ece4d2'; // (the deck's top, boarded)
const PLY = '#e2c896';
const GOLD = '#e8c45a';
const CHAIN = '#5d626b';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const BULB = '#ffe7a6'; // (a bulb lit: a warm white)
const BULB_OFF = '#cfc6a8'; // (and off: its pale glass)
const WHITE = '#f2ead8'; // (the park's white, for a ride drawn with no band)

/** A colour ('#rrggbb') darker by k (at most 1), as '#rrggbb', so dim() and the ink take it. */
function tone(c, k) {
  const n = parseInt(c.slice(1, 7), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x * k).toString(16).padStart(2, '0')).join('');
}
/** The point on the screen r tiles out from the middle, angle t round it (from +x toward +y), z up. */
const at = (r, t, z) => iso(r * Math.cos(t), r * Math.sin(t), z);
/** Is angle t round the middle on its near half (toward you), past margin m? */
const near = (t, m = 0) => Math.cos(t) + Math.sin(t) > m;
/** A facet's shade by the way it faces (outward, at angle t): toward +x darkest, toward +y lighter. */
const facetK = (t) => 0.75 + 0.09 * (Math.sin(t) - Math.cos(t));
/** A box's colours in the model's colour, kept bare of snow. */
const model = (c) => ({ ...faceCols(c), model: true });

// ---------- round things, in facets ----------

/** A ring of n points r tiles round the middle at height z, turned a. */
const ring = (r, z, n, a = 0) => Array.from({ length: n }, (_, i) => at(r, a + (i / n) * TAU, z));

/**
 * A drum of n flat facets round the middle (the deck, the column, the umbrella's rim): radius r0 at z0 to r1 at z1,
 * turned a; its near facets, each shaded by the way it faces, every `every`th in stripe (if given), outlined round
 * the side as a whole. top: its cap's colour, or none; snow: whether snow lies on that cap (a neutral top).
 */
function drum(ctx, r0, r1, z0, z1, fill, { n = 24, a = 0, top = null, snow = false, stripe = null, every = 2 } = {}) {
  const mid = (i) => a + ((i + 0.5) / n) * TAU;
  // (the near facets, in a run from the one at the left: the first whose neighbour before it is round the back)
  let s0 = 0;
  for (let i = 0; i < n; i++) if (near(mid(i), -1e-6) && !near(mid((i - 1 + n) % n), -1e-6)) { s0 = i; break; }
  let k = 0;
  while (k < n && near(mid((s0 + k) % n), -1e-6)) {
    const i = (s0 + k) % n;
    const c = tone(stripe && i % every === 0 ? stripe : fill, facetK(mid(i)));
    const t0 = a + (i / n) * TAU, t1 = a + ((i + 1) / n) * TAU;
    const P = [at(r0, t0, z0), at(r0, t1, z0), at(r1, t1, z1), at(r1, t0, z1)];
    ctx.beginPath();
    ctx.moveTo(...P[0]);
    for (const p of P.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 0.35; // (a hair of its own colour round it, so no seam shows between two facets)
    ctx.strokeStyle = c;
    ctx.stroke();
    k++;
  }
  if (k) { // (the side's line: along its near bottom edge, and back along its top)
    ctx.beginPath();
    for (let j = 0; j <= k; j++) { const p = at(r0, a + ((s0 + j) / n) * TAU, z0); if (j) ctx.lineTo(...p); else ctx.moveTo(...p); }
    for (let j = k; j >= 0; j--) ctx.lineTo(...at(r1, a + ((s0 + j) / n) * TAU, z1));
    ctx.closePath();
    stroke(ctx, fill);
  }
  if (top) {
    const P = ring(r1, z1, n, a);
    inkPoly(ctx, P, top);
    if (snow) snowy(ctx, P, { fill: top });
  }
}
/** A flat disc of n facets at z, turned a, outlined; snow: whether snow lies on it. */
function disc(ctx, r, z, fill, { n = 24, a = 0, snow = false } = {}) {
  const P = ring(r, z, n, a);
  inkPoly(ctx, P, fill);
  if (snow) snowy(ctx, P, { fill });
}
/**
 * A cone (the umbrella) of n gores from radius r at z to a point h over it, turned a; every `every`th gore in stripe.
 * Each gore shaded by the way it faces (lit from the upper left, as City's roofs), its near seams and its silhouette
 * inked.
 */
function cone(ctx, r, h, z, fill, { n = 12, a = 0, stripe = null, every = 2 } = {}) {
  const apex = iso(0, 0, z + h);
  const pts = ring(r, z, n, a);
  const colour = (i) => (stripe && i % every === 0 ? stripe : fill);
  // (back to front; a tie (a gore and its mirror) broken by x, so the order goes by where it is, not its number)
  const key = (i) => [Math.round((pts[i][1] + pts[(i + 1) % n][1]) * 1e3), pts[i][0] + pts[(i + 1) % n][0]];
  const order = [...pts.keys()].sort((p, q) => { const A = key(p), B = key(q); return A[0] - B[0] || A[1] - B[1]; });
  for (const i of order) {
    const sun = 0.5 + 0.5 * Math.cos(a + ((i + 0.5) / n) * TAU - Math.PI * 0.75);
    // (thresholds off the values a gore turned on the loop's 7.5° steps lands on, so no float's noise flips one)
    const c = tone(colour(i), sun > 0.6 ? 1 : sun > 0.28 ? 0.88 : 0.74);
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...pts[i]);
    ctx.lineTo(...pts[(i + 1) % n]);
    ctx.closePath();
    ctx.fillStyle = c;
    ctx.fill();
    ctx.lineWidth = 0.35;
    ctx.strokeStyle = c;
    ctx.stroke();
  }
  for (const i of order) { // (the seams down its near side)
    if (!near(a + (i / n) * TAU, -0.4)) continue;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...pts[i]);
    stroke(ctx, colour(i), 0.5);
  }
  // (its silhouette: from the apex out to its leftmost and rightmost points, a tie going to the nearer, and round its
  // near edge between, so it's the same at every turn)
  const L0 = pts.reduce((m, p) => (p[0] < m[0] - 1e-6 || (Math.abs(p[0] - m[0]) <= 1e-6 && p[1] > m[1]) ? p : m));
  const R0 = pts.reduce((m, p) => (p[0] > m[0] + 1e-6 || (Math.abs(p[0] - m[0]) <= 1e-6 && p[1] > m[1]) ? p : m));
  ctx.beginPath();
  ctx.moveTo(...apex);
  ctx.lineTo(...L0);
  for (const p of pts.filter((q) => q[1] >= Math.min(L0[1], R0[1]) - 0.01).sort((p, q) => p[0] - q[0])) ctx.lineTo(...p);
  ctx.lineTo(...R0);
  ctx.closePath();
  stroke(ctx, fill);
}

// ---------- the building site ----------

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
  // (each side: its run of boards, a pale stripe along its top, and posts every half tile)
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
  const wood = faceCols(dim('#c89a5a'));
  box(ctx, 0.55, -1.25, 0.6, 0.3, 3, wood);
  box(ctx, 0.6, -1.2, 0.5, 0.22, 2.5, wood, 3);
  box(ctx, 0.95, -0.85, 0.32, 0.32, 5, faceCols(dim('#9aa3ad')));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(dim(band)), 12);
}
/** The footings poured at stage 1: one under the column, a ring of four round it. */
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  const P = [[0, 0], ...Array.from({ length: 4 }, (_, i) => [0.5 * Math.cos(0.2 + (i / 4) * TAU), 0.5 * Math.sin(0.2 + (i / 4) * TAU)])];
  P.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
  for (const [x, y] of P) box(ctx, x - 0.1, y - 0.1, 0.2, 0.2, 1.6, pad);
}
/** A scaffold tower beside the column, h high: four poles, its ledgers every 14px, a deck on top. */
function scaffold(ctx, h) {
  const pole = dim('#b9b2a4');
  const xs = [-0.65, -0.25];
  const ys = [-0.55, -0.05];
  for (const x of xs) for (const y of ys) beam(ctx, iso(x, y, DECK), iso(x, y, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], 0.4, 0.5, 1.2, faceCols(dim('#b48a55')), h); // (its deck)
}
/** The crane at the back right, its jib over the column and the umbrella's frame on its hook. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 140;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  beam(ctx, iso(base[0], base[1], top), iso(0, 0, top), 2.2, mast);
  beam(ctx, iso(0, 0, top), iso(0, 0, ZC + 11), 0.6, dim('#3c3c3c'));
  box(ctx, -0.08, -0.08, 0.16, 0.16, 5, faceCols(dim('#9aa3ad')), ZC + 6);
}

// ---------- the ride's parts ----------

/**
 * The deck: its side (concrete, then the model's colour), its top (bare, then boarded, the column's ring on it). Its
 * snow stops short of its edge, so the cap's lip lies on the deck's own top, not over the skirt's colour.
 */
function deck(ctx, st, band) {
  const top = dim(st >= 5 ? BOARDS : '#bdbab2');
  drum(ctx, 1.36, 1.36, 0, DECK, st >= 6 ? band : dim(CONCRETE), { n: 32, top });
  snowy(ctx, ring(1.24, DECK, 32), { fill: top });
  if (st >= 5) {
    disc(ctx, 0.42, DECK, dim('#8a6a4a'));
    disc(ctx, 0.3, DECK, dim(BOARDS), { snow: true });
  }
}
/** The column from the deck up to top: its collar, its shaft (white, striped and ringed in the model's colour, dressed). */
function column(ctx, st, band, top, rot) {
  const dressed = st >= 6;
  const steel = dim(STEEL);
  drum(ctx, 0.2, 0.2, DECK, DECK + 6, dressed ? band : steel, { n: 12, top: dressed ? band : steel });
  drum(ctx, 0.13, 0.13, DECK + 6, top, dressed ? dim(CREAM) : steel, { n: 12, a: rot, stripe: dressed ? band : null });
  if (dressed) for (let z = DECK + 14; z < top - 6; z += 12) drum(ctx, 0.135, 0.135, z, z + 5, band, { n: 12 });
}
/** The sweeps the chairs hang from (stages 4 and 5): out from the column's top to the rim, and the ring under them. */
function sweeps(ctx, rot) {
  const steel = dim(STEEL);
  const top = iso(0, 0, ZC);
  for (let i = 0; i < CHAIRS; i++) beam(ctx, top, at(RC, rot + (i / CHAIRS) * TAU, ZC - 2), 1, steel);
  line(ctx, ring(RH, ZC - 2, 24), 1, steel, true);
}
/** The umbrella, turned rot: its rim in the model's colour, the bulbs round it (once it's finished), its striped gores, the pennant. */
function umbrella(ctx, st, band, rot, on) {
  drum(ctx, RC, RC, ZC - 4, ZC + 2, band, { n: 24, a: rot });
  if (st >= 7) {
    for (let i = 0; i < CHAIRS; i++) {
      const t = rot + ((i + 0.5) / CHAIRS) * TAU;
      if (near(t, -0.1)) bulb(ctx, at(RC + 0.01, t, ZC - 1), on, 1.1);
    }
  }
  cone(ctx, RC + 0.05, CH, ZC + 2, band, { n: 12, a: rot, stripe: dim(CREAM) });
  const ap = iso(0, 0, ZC + 2 + CH);
  beam(ctx, ap, [ap[0], ap[1] - 9], 1.2, dim(GOLD));
  inkPoly(ctx, [[ap[0] + 0.6, ap[1] - 9], [ap[0] + 6.5, ap[1] - 7.5], [ap[0] + 0.6, ap[1] - 6]], band);
  if (st >= 7) bulb(ctx, [ap[0], ap[1] - 1], on, 1.3);
}
/** A bulb at screen p: on (it's built and awake), lit once it's dark and its glow recorded; off, its pale glass. */
function bulb(ctx, p, on, r) {
  ellipse(ctx, p[0], p[1], r, r, on ? lit(BULB) : dim(BULB_OFF));
  if (on) light(p, 6, alpha(PALETTE.lights, 0.5));
}
/** Where chair i is at turn (chairs turned round), flown out by fly (radians from straight down), trailing by lag. */
function chairAt(i, turn, fly, lag) {
  const ah = ((i + turn) / CHAIRS) * TAU; // (its hanger, round the umbrella)
  const a = ah - lag; // (the chair, trailing it)
  const r = RH + (CL * Math.sin(fly)) / PX;
  return { a, ah, gx: r * Math.cos(a), gy: r * Math.sin(a), z: ZC - 2 - CL * Math.cos(fly) };
}
/**
 * Chair i, at P (chairAt): its two chains up to its hangers, its seat in colour ('#rrggbb'; model: the model's colour),
 * its rider (who: its seat's number and the seed, in a full load; facing in to the column) and the back on its outer
 * side, where that faces you.
 */
function chair(ctx, P, colour, isModel, who) {
  const tx = -Math.sin(P.a), ty = Math.cos(P.a); // (round the ride, along the seat)
  const w = 0.07;
  // (the chains: a fine dark line each, no ink round it: at 1x a chain is a hair, not a beam)
  ctx.beginPath();
  for (const [s, d] of [[1, -0.025], [-1, 0.025]]) {
    ctx.moveTo(...at(RH, P.ah + d, ZC - 2));
    ctx.lineTo(...iso(P.gx + s * tx * w, P.gy + s * ty * w, P.z + 2));
  }
  ctx.lineWidth = 0.8;
  ctx.lineCap = 'round';
  ctx.strokeStyle = dim(CHAIN);
  ctx.stroke();
  box(ctx, P.gx - 0.065, P.gy - 0.065, 0.13, 0.13, 2.2, isModel ? model(colour) : faceCols(colour), P.z);
  if (who) {
    const [x, y] = iso(P.gx, P.gy, P.z - 0.8); // (its feet a little under the seat, so it sits on it)
    rider(ctx, x, y, 'swing', who.seat, { seed: who.seed, height: RIDER, facing: P.a + Math.PI });
  }
  if (near(P.a, -0.2)) { // (its back, on its outer side)
    const ox = Math.cos(P.a) * 0.07, oy = Math.sin(P.a) * 0.07;
    const p = iso(P.gx + ox + tx * 0.06, P.gy + oy + ty * 0.06, P.z + 1);
    const q = iso(P.gx + ox - tx * 0.06, P.gy + oy - ty * 0.06, P.z + 1);
    inkPoly(ctx, [p, q, [q[0], q[1] - 5], [p[0], p[1] - 5]], tone(colour, 0.9));
  }
}
/** The ticket booth at the front left, its roof in the model's colour, and the queue's rails along the front. */
function booth(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.001; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- its motion ----------

/**
 * How far round it's turned (in chairs), how far its chairs fly out and how far they trail: stood (idle, loaded), in
 * its spin-up's phase (0 to spin), or in its run's (0 to run: LOOP chairs round over it). Its spin-up comes up to
 * speed as the square root of its time (quickly at first, then easing in), so it turns SPIN_TURN chairs round over its
 * phases and leaves them at the run's own speed; the chairs fly out with the square of its speed, as they would.
 */
function motion(state, phase) {
  const p = Number(phase) || 0;
  if (state === 'run') return { turn: (p * LOOP) / META.run, fly: FLY, lag: TRAIL };
  if (state === 'spin') {
    const u = clamp(p / META.spin, 0, 1);
    return { turn: SPIN_TURN * u ** 1.5 - SPIN_TURN, fly: FLY * u, lag: TRAIL * u };
  }
  return { turn: 0, fly: 0, lag: 0 };
}

// ---------- the whole ride ----------

/**
 * Draws the swing ride, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'spin', 'run'), phase (of the run: 0 to run, LOOP chairs round over it; of the spin-up, 0 to spin), band
 * (the model's colour; SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const c = dim(colour);
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const { turn, fly, lag } = open ? motion(state, phase) : motion('idle');
  const rot = (turn / CHAIRS) * TAU;
  const full = open && state !== 'idle';
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  // the ground: earth while it's a site (dug at 1), a paved apron once it's open; the hoarding's back, the materials
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  if (st >= 2) deck(ctx, st, c);
  // the chairs, back to front: those behind the column, the column, those in front of it, then the umbrella over all
  const chairs = [];
  if (st >= 5) {
    const seat = st >= 6 ? c : dim(STEEL);
    for (let i = 0; i < CHAIRS; i++) {
      const P = chairAt(i, turn, fly, lag);
      chairs.push({ d: P.gx + P.gy, f: () => chair(ctx, P, seat, st >= 6, full ? { seat: i % LOOP, seed } : null) });
    }
    chairs.sort((p, q) => p.d - q.d);
  }
  for (const ch of chairs) if (ch.d < 0) ch.f();
  if (st >= 3) column(ctx, st, c, st === 3 ? 44 : ZC, rot);
  for (const ch of chairs) if (ch.d >= 0) ch.f();
  if (st === 3) scaffold(ctx, 42);
  if (st === 4 || st === 5) sweeps(ctx, rot);
  if (st === 4) crane(ctx);
  if (st >= 6) umbrella(ctx, st, c, rot, on);
  if (open) booth(ctx, c);
  else {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  }
}

export { META, draw };
