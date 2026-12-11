// The bumper cars, drawn (Field guide; PARK.md: An attraction's contract): a chat's rink and the one you build yourself
// (the park's white), from the rides prototype's take A (prototype/park-rides's proto-rides/bumpercars.js). A
// rink on a concrete plinth with a skirt in the model's colour, a rubber barrier round it banded in the model's
// colour, eight steel posts holding up an open grid roof, its fascia boards striped in the model's colour and white, a
// crest over the front with a lightning bolt on it; eight cars in the model's colour on rubber bumpers, each with a
// pole up to the grid. The ticket booth and the queue rail at its front left. Flat faces, outlined in a darker shade of
// their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, a footing for each post (1); the plinth and the rink's floor (2); the posts half up, a scaffold
// beside them (3); the posts at full height, the roof's grid and its fascia (bare) on them, the crane over it (4); the
// cars, bare (5); the colour going on: the cars, the fascia's stripes, the plinth's skirt, the crest (6); the barrier
// and the bulbs, the front hoarding down (7). Open, the hoarding's gone and it stands on a paved apron.
//
// The cars all drive one lap round the rink, a rounded square, an eighth of it apart, every other car weaving out where
// its neighbours weave in (two lanes), so they close in on each other and bump: a starburst between the two that come
// nearest, if they're near enough. The run loop (run: 16) is half the lap: each car ends it where the car four on began
// it, in the same lane, and the riders repeat every four cars (riders.js: a seat numbered by its car's place in four),
// so the loop's last phase runs on into its first. A pole sparks where it meets the grid, by where its car is on the
// lap, never which car, so the seam doesn't show. It drives as fast as the Blender rink's did (a lap in 32 phases),
// at its fps. Idle and loaded, the cars are parked in two rows facing the front. Every seat's full in loaded and run:
// one rider a car, sat facing the way it's going.
//
// Simplified from the Blender rink: half a lap's loop (16 phases, not 32: riders repeat every four cars), and the cars
// share a lap in two lanes rather than each its own loop; bumped cars aren't knocked round. Nothing's left out.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs along the fascia's top and the bolt on its crest, as
// its -lit strip's, each its own warm colour once it's dark (lit()) and its glow recorded (light()); the bulbs all on
// while it stands, chasing round while it runs; and, while it runs, the sparks at the poles and where cars bump. Off
// while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on its plinth's rim,
// its barrier, the white boards of its fascia, its booth and its apron in winter: never on the model's colour, nor on
// the rink under its roof.
import { iso, clamp, faceCols, ellipse, shade, alpha, hash } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, inkOf, lineWidth } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 10, run: 16, capacity: 8, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 1.5, // (tiles over its footprint's back corner: the back of the fascia, and the crane's top at stage 4)
};

// ---------- the rink's shape (tiles across, pixels up, as iso() takes them) ----------
const E = 1.3; // the rink's half width
const PLINTH = E + 0.08; // the plinth's
const FLOOR = 3; // the rink floor's height
const ROOF = 46; // the grid's
const FASCIA = 6; // the fascia's depth, over the grid
const POST = 1.24; // the posts', out from the middle
const POSTS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const CARS = 8;
const LAP = 32; // (phases a lap takes; the run loop is half of it: each car ends where the car four on began)
const SEATS = 4; // (riders repeat every SEATS cars: as many cars on as the loop carries each)
const BUMP = 0.375; // (cars nearer than this, middle to middle, are bumping: every fourth phase, somewhere new)
// a car, in tiles and pixels: its bumper's and its body's footprints (long, wide), their heights; its seat back's
const CAR = { len: 0.36, wid: 0.26, rubber: 2.6, body: [0.32, 0.22], bodyH: 3.2, back: 3.4, rider: 12 };
const BULBS = 8; // (a side's spans of bulbs: BULBS + 1 bulbs a side)
const STEEL = '#e4e1da';
const GRID = '#b9bcc2';
const DARKSTEEL = '#6c7078';
const CONCRETE = '#d2cfc7';
const RINK = '#6f737b';
const RUBBER = '#3a3b40';
const SEAT = '#2f3036';
const BARE = '#c9c6bf'; // (what's not painted yet: the cars and fascia before stage 6)
const CREAM = '#f4efe4';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const BULB = '#ffd98a'; // (a bulb lit: a warm amber)
const BULB_OFF = '#5a4024'; // (and off: its dark glass)
const BOLT = '#ffd94a'; // (the crest's lightning bolt, lit)
const SPARK = '#fff3a0';
const WHITE = '#f2ead8'; // (the park's white, for a rink drawn with no band)

/** A box's colours in c, marked the model's colour (kept bare of snow). */
const model = (c, top = true) => ({ ...(top ? faceCols(dim(c)) : bandCols(dim(c))), model: true });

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
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(band), 12);
}
/** A footing for each post. */
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (const [x, y] of POSTS) box(ctx, x * POST - 0.1, y * POST - 0.1, 0.2, 0.2, 1.6, pad);
}
/** A scaffold tower beside the rink's middle, h high. */
function scaffold(ctx, h) {
  const pole = dim('#b9b2a4');
  const xs = [-0.05, 0.45];
  const ys = [-0.5, 0.1];
  for (const x of xs) for (const y of ys) beam(ctx, iso(x, y, FLOOR), iso(x, y, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], 0.5, 0.6, 1.2, faceCols(dim('#b48a55')), h); // (its deck)
}
/** The crane at the back right, its jib over the rink and a bundle of the grid on its hook. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 90;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  const end = [0.1, 0.1];
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], ROOF + FASCIA + 12), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.2, end[1] - 0.06, 0.4, 0.12, 3, faceCols(dim(GRID)), ROOF + FASCIA + 9);
}

// ---------- the rink ----------

/** The plinth (its top's rim is all that shows of it, round the rink: snowy) and the rink's floor on it (bare). */
function plinth(ctx, band, painted) {
  box(ctx, -PLINTH, -PLINTH, 2 * PLINTH, 2 * PLINTH, FLOOR, faceCols(dim(CONCRETE)));
  inkPoly(ctx, [iso(-E, -E, FLOOR), iso(E, -E, FLOOR), iso(E, E, FLOOR), iso(-E, E, FLOOR)], dim(RINK), dim(RINK), 0.6);
  if (painted) box(ctx, -PLINTH, -PLINTH, 2 * PLINTH, 2 * PLINTH, 1.6, model(band, false), 0.8); // (its skirt)
}
/** The barrier round the rink's edge: its far two sides (back) or its near two (front), rubber banded in band. */
function barrier(ctx, side, band) {
  const t = 0.07;
  const rubber = faceCols(dim(RUBBER));
  const stripe = model(band, false);
  const run = (x, y, w, d) => {
    box(ctx, x, y, w, d, 3, rubber, FLOOR);
    box(ctx, x, y, w, d, 1.6, stripe, FLOOR + 1.4);
  };
  if (side === 'back') {
    run(-E, -E, 2 * E, t);
    run(-E, -E, t, 2 * E);
  } else {
    run(E - t, -E, t, 2 * E);
    run(-E, E - t, 2 * E, t);
  }
}
/** A post at (x, y) of POSTS, h high. */
function post(ctx, x, y, h) {
  beam(ctx, iso(x * POST, y * POST, FLOOR), iso(x * POST, y * POST, h), 1.8, dim(STEEL));
}
/**
 * One side of the fascia from (x0, y0) along gx (dx) or gy, the rink's width long: boards in turn the model's colour
 * and white (bare, all of them, till it's painted), the white boards' tops snowy.
 */
function fascia(ctx, x0, y0, dx, band, painted) {
  const n = 8;
  const len = 2 * E;
  for (let i = 0; i < n; i++) {
    const u = (len * i) / n;
    const w = len / n;
    const c = !painted ? faceCols(dim(BARE)) : i % 2 ? faceCols(dim(CREAM)) : model(band);
    if (dx) box(ctx, x0 + u, y0 - 0.04, w, 0.08, FASCIA, c, ROOF);
    else box(ctx, x0 - 0.04, y0 + u, 0.08, w, FASCIA, c, ROOF);
  }
}
/** The roof's open grid, at z: steel mesh, a third of a tile square. */
function grid(ctx, z) {
  const st = dim(GRID);
  ctx.beginPath();
  for (let u = -E + 0.325; u < E - 0.01; u += 0.325) {
    const [a, b, c, d] = [iso(u, -E, z), iso(u, E, z), iso(-E, u, z), iso(E, u, z)];
    ctx.moveTo(...a); ctx.lineTo(...b);
    ctx.moveTo(...c); ctx.lineTo(...d);
  }
  ctx.lineCap = 'butt';
  ctx.lineWidth = 0.7 + 2 * lineWidth(0.6);
  ctx.strokeStyle = inkOf(st);
  ctx.stroke();
  ctx.lineWidth = 0.7;
  ctx.strokeStyle = st;
  ctx.stroke();
}
/**
 * The bulbs along the fascia's top, all four sides: on (it's built and awake), each lit and its glow recorded; while
 * it runs (chase: its phase), three in four of them on, the dark one stepping along each phase. Off: dark glass.
 */
function bulbs(ctx, on, chase) {
  let n = 0;
  for (const [x0, y0, dx, dy] of [[-E, -E, 1, 0], [-E, -E, 0, 1], [E, -E, 0, 1], [-E, E, 1, 0]]) {
    for (let k = 0; k <= BULBS; k++) {
      const u = (2 * E * k) / BULBS;
      const p = iso(x0 + dx * u, y0 + dy * u, ROOF + FASCIA + 0.5);
      const shines = on && (chase == null || (chase + n) % 4 !== 0);
      ellipse(ctx, p[0], p[1], 1.1, 1.1, shines ? lit(BULB) : dim(BULB_OFF));
      if (shines) light(p, 5, alpha(PALETTE.lights, 0.5));
      n++;
    }
  }
}
/** The crest over the front: a board in the model's colour, a lightning bolt on it (lit, on). */
function crest(ctx, band, on) {
  const y = E;
  const z = ROOF + FASCIA;
  box(ctx, -0.3, y - 0.03, 0.6, 0.06, 12, model(band), z);
  const P = (u, h) => iso(u, y + 0.04, z + h);
  const bolt = [P(0.06, 11), P(-0.08, 5.5), P(0, 5.5), P(-0.07, 1), P(0.09, 7), P(0.01, 7), P(0.1, 11)];
  const c = on ? lit(BOLT) : dim(BOLT);
  inkPoly(ctx, bolt, c, c, 0.6);
  if (on) light(P(0.01, 6), 9, alpha(PALETTE.lights, 0.55));
}
/** A starburst at screen p, r across: a spark (lit, its glow recorded). */
function star(ctx, p, r) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push([p[0] + rr * Math.cos(a), p[1] + rr * Math.sin(a) * 0.8]);
  }
  ctx.beginPath();
  ctx.moveTo(...pts[0]);
  for (const q of pts.slice(1)) ctx.lineTo(...q);
  ctx.closePath();
  ctx.fillStyle = lit(SPARK);
  ctx.fill();
  light(p, r * 2.4, alpha(SPARK, 0.6));
}
/** The ticket booth at the front left, its roof in the model's colour, and the queue rail to its right. */
function booth(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.42;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the cars ----------

/** Where a car q of the way round the lap is (lane 0 or 1: weaving out or in), in tiles from the middle. */
function lapAt(q, lane) {
  const t = q * Math.PI * 2;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const w = 1 + 0.16 * Math.sin(3 * t + lane * Math.PI);
  return [0.8 * w * Math.sign(c) * Math.abs(c) ** 0.55, 0.76 * w * Math.sign(s) * Math.abs(s) ** 0.55];
}
/** Car i at phase (of the run): where it is, which way it's heading (a map angle), and its place on the lap (0–LAP). */
function driving(i, phase) {
  const step = (phase + (i * LAP) / CARS) % LAP; // (cars an eighth of the lap apart)
  const q = step / LAP;
  const lane = i % 2;
  const [x, y] = lapAt(q, lane);
  const [x2, y2] = lapAt(q + 0.01, lane);
  return { i, gx: x, gy: y, a: Math.atan2(y2 - y, x2 - x), step: Math.round(step) % LAP };
}
/** Car i parked (idle, loaded): two rows of four, facing the front, each turned a little. */
const parked = (i) => ({ i, gx: -0.75 + (i % 4) * 0.5, gy: i >= 4 ? 0.35 : -0.35, a: Math.PI / 2 + (i % 2 ? 0.2 : -0.2), step: -1 });
/** Whether a pole sparks with its car at step of the lap: by where it is, never which car (a quarter of the lap's places). */
const sparks = (step) => step >= 0 && hash(`bumpercars spark ${step}`) % 4 === 0;

/** A footprint (tile points round it): a len × wid rectangle at (gx, gy), its corners cut by cut, turned a. */
function pill(gx, gy, len, wid, a, cut = 0.35) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const [l, w] = [len / 2, wid / 2];
  const k = Math.min(l, w) * cut * 2;
  const P = [[l, w - k], [l - k, w], [-l + k, w], [-l, w - k], [-l, -w + k], [-l + k, -w], [l - k, -w], [l, -w + k]];
  return P.map(([u, v]) => [gx + u * c - v * s, gy + u * s + v * c]);
}
/**
 * An upright prism over foot (tile points round it, either way) from z, h high, its colours c ({ top, left, right }):
 * the sides that face you, each shaded by which way it looks (toward +gy as a box's left, +gx its right), back to
 * front, then its top. Every face outlined. For what turns any way (a car).
 */
function prism(ctx, foot, z, h, c) {
  const n = foot.length;
  let area = 0;
  for (let i = 0; i < n; i++) area += foot[i][0] * foot[(i + 1) % n][1] - foot[(i + 1) % n][0] * foot[i][1];
  const sgn = area > 0 ? 1 : -1;
  const sides = [];
  for (let i = 0; i < n; i++) {
    const [p, q] = [foot[i], foot[(i + 1) % n]];
    const [nx, ny] = [sgn * (q[1] - p[1]), -sgn * (q[0] - p[0])]; // (its normal, out)
    if (nx + ny <= 0) continue; // (it looks away)
    sides.push({ p, q, left: ny > nx, depth: p[0] + p[1] + q[0] + q[1] });
  }
  sides.sort((u, v) => u.depth - v.depth);
  for (const { p, q, left } of sides) {
    const fill = left ? c.left : c.right;
    inkPoly(ctx, [iso(p[0], p[1], z + h), iso(q[0], q[1], z + h), iso(q[0], q[1], z), iso(p[0], p[1], z)], fill, c.left);
  }
  inkPoly(ctx, foot.map(([x, y]) => iso(x, y, z + h)), c.top, c.left);
}
/**
 * A car: its rubber bumper, its body (the model's colour, or bare), its seat back, its rider (full; seed: the draw's),
 * and its pole up to the roof (pole: the roof's height, once it's on), sparking where it meets the grid (spark).
 */
function car(ctx, { i, gx, gy, a }, { body, full, seed, pole, spark }) {
  const [ca, sa] = [Math.cos(a), Math.sin(a)];
  prism(ctx, pill(gx, gy, CAR.len, CAR.wid, a), FLOOR, CAR.rubber, faceCols(dim(RUBBER)));
  const z = FLOOR + CAR.rubber;
  prism(ctx, pill(gx, gy, CAR.body[0], CAR.body[1], a, 0.45), z, CAR.bodyH, body);
  const back = pill(gx - 0.11 * ca, gy - 0.11 * sa, 0.06, 0.18, a, 0.2);
  const seat = faceCols(dim(SEAT));
  const backFirst = ca + sa >= 0; // (heading away from you, the seat back's behind its rider)
  if (backFirst) prism(ctx, back, z + CAR.bodyH, CAR.back, seat);
  if (full) {
    const [fx, fy] = iso(gx + 0.02 * ca, gy + 0.02 * sa, z + 1);
    rider(ctx, fx, fy, 'bumpercars', i % SEATS, { seed, height: CAR.rider, facing: a });
  }
  if (!backFirst) prism(ctx, back, z + CAR.bodyH, CAR.back, seat);
  if (pole) {
    const [px, py] = [gx - 0.15 * ca, gy - 0.15 * sa];
    beam(ctx, iso(px, py, z + CAR.bodyH), iso(px, py, pole), 0.7, dim(DARKSTEEL));
    if (spark) star(ctx, iso(px, py, pole), 2.6);
  }
}
/** Where two cars are bumping (the nearest two, if they're nearer than BUMP), as a tile point; else null. */
function bumping(cars) {
  let best = null;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const d = Math.hypot(cars[i].gx - cars[j].gx, cars[i].gy - cars[j].gy);
      if (d < BUMP && (!best || d < best.d)) best = { d, gx: (cars[i].gx + cars[j].gx) / 2, gy: (cars[i].gy + cars[j].gy) / 2 };
    }
  }
  return best;
}

// ---------- the whole ride ----------

/**
 * Draws the rink, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, the cars half a lap round over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? Math.round(Number(phase) || 0) : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const painted = st >= 6;
  const roof = st >= 4;
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.25, -1.25, 1.25, 1.25, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st === 1) footings(ctx);
  if (st >= 2) plinth(ctx, colour, painted);
  if (st <= 4) materials(ctx); // (on the plinth, once it's down)
  if (st >= 7) barrier(ctx, 'back', colour);
  if (roof) {
    fascia(ctx, -E, -E, 1, colour, painted);
    fascia(ctx, -E, -E, 0, colour, painted);
  }
  // the posts and the cars, back to front
  const postH = st < 3 ? 0 : st === 3 ? 22 : ROOF;
  const items = [];
  if (postH) for (const [x, y] of POSTS) items.push({ d: (x + y) * POST, draw: () => post(ctx, x, y, postH) });
  const cars = st >= 5 ? Array.from({ length: CARS }, (_, i) => (running ? driving(i, ph) : parked(i))) : [];
  const body = painted ? model(colour) : faceCols(dim(BARE));
  for (const c of cars) {
    const o = { body, full: open && state !== 'idle', seed, pole: roof ? ROOF : 0, spark: running && on && sparks(c.step) };
    items.push({ d: c.gx + c.gy, draw: () => car(ctx, c, o) });
  }
  items.sort((u, v) => u.d - v.d);
  for (const it of items) it.draw();
  const bump = running && on ? bumping(cars) : null;
  if (bump) star(ctx, iso(bump.gx, bump.gy, 10), 4.5);
  if (st >= 7) barrier(ctx, 'front', colour);
  if (roof) {
    grid(ctx, ROOF + 1);
    fascia(ctx, E, -E, 0, colour, painted);
    fascia(ctx, -E, E, 1, colour, painted);
  }
  if (st >= 7) bulbs(ctx, on, running ? ph : null);
  if (painted) crest(ctx, colour, on);
  if (st === 3) scaffold(ctx, 40);
  if (st === 4) crane(ctx);
  if (open) booth(ctx, colour);
  else {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  }
}

export { META, draw };
