// The ferris wheel, drawn (Field guide; PARK.md: An attraction's contract): a chat's wheel and the one you build
// yourself (the park's white), from the prototype (prototype/ferris-city-style's proto-ferris.js). Two rims in the
// model's colour with their lattice, 16 spokes and 16 cabins on a wheel between two steel A-frames, on a concrete
// platform with a skirt in the model's colour; the operator's booth and the gate rails at its front. Flat faces,
// outlined in a darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the footings in (1); the platform (2); the A-frames half up, a scaffold beside them (3); full
// height, the hub on its axle, the crane over it (4); the rims and spokes (5); the cabins and the booth (6); the bulbs
// and the gate rails, the front hoarding down (7). Open, the hoarding's gone and it stands on a paved apron. The site's
// parts (the hoarding, the materials, the sign, the scaffold, the crane) are every ride's (site.js).
//
// The run loop (run: 16) turns the wheel two cabins round, so the loop's last phase runs on into its first: the
// wheel's parts all repeat every cabin, and its riders every two (riders.js: a seat numbered by its cabin's place in
// two). It turns as fast as the Blender wheel's did, at its fps. Every seat's full in loaded and run: one rider a
// cabin, sat, its head and shoulders over the side.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs round its front rim, as its -lit strip's, each its own
// warm colour once it's dark (lit()) and its glow recorded (light()); all of them on while it stands, chasing round
// while it runs (by where each is round the wheel, not which bulb it is, so the loop's seam doesn't show). Off while
// it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow lies on its platform, its
// apron, its cabins' roofs and its booth in winter, never on the model's colour.
import { iso, clamp, faceCols, ellipse, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkOf, lineWidth } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';
import { CREAM, model, patch, hoarding, materials, sign, scaffold, crane } from './site.js';

const META = {
  kind: 'ride', fps: 6, run: 16, capacity: 16, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 6,
  height: 2.6, // (tiles over its footprint's back corner: the rim's top, and the crane's at stage 4)
};

// ---------- the wheel's shape (tiles across, pixels up, as iso() takes them) ----------
const HUB = 72; // the axle's height
const R = 1.28; // the rim's radius, in tiles across
const ZT = 43; // pixels up to a tile across (so the rim is round)
const RIM = [-0.15, 0.15]; // the two rims' planes (gy from the middle): the axle runs along gy
const LEGS = [-0.34, 0.34]; // the A-frames', outside the rims
const FOOT = 0.88; // how far out along gx a leg's foot is
const CABINS = 16;
const STEP = (Math.PI * 2) / CABINS; // (a cabin's place round the wheel)
const LOOP = 2; // (cabins the wheel turns through in its run loop: its riders repeat every LOOP)
// a cabin, in pixels: its floor below its pin, its sides' height, its roof over its floor; its rider's height
const CAB = { hang: 17, side: 4, roof: 14, rider: 10 };
const STEEL = '#e4e1da';
const CONCRETE = '#d2cfc7';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const BULB = '#ffd98a'; // (a bulb lit: a warm amber)
const BULB_OFF = '#5a4024'; // (and off: its dark glass)
const WHITE = '#f2ead8'; // (the park's white, for a wheel drawn with no band)

const rimPt = (gy, a, r = R) => iso(r * Math.cos(a), gy, HUB + r * ZT * Math.sin(a));

// ---------- the parts ----------

function platform(ctx, band) {
  box(ctx, -1.35, -0.62, 2.7, 1.24, 4, faceCols(dim(CONCRETE)));
  box(ctx, -1.35, -0.62, 2.7, 1.24, 2.2, { ...bandCols(dim(band)), model: true }, 0.6); // (its skirt)
}
/** An A-frame at gy (its two legs up to the axle), grown to k of its height. */
function aFrame(ctx, gy, k = 1) {
  const top = iso(0, gy, 4 + (HUB - 4) * k);
  const steel = dim(STEEL);
  for (const s of [-1, 1]) {
    const f = iso(s * FOOT, gy, 4);
    beam(ctx, f, [f[0] + (top[0] - f[0]) * k, f[1] + (top[1] - f[1]) * k], 2.6, steel);
  }
  if (k > 0.45) beam(ctx, iso(-FOOT * 0.62, gy, 4 + (HUB - 4) * 0.38), iso(FOOT * 0.62, gy, 4 + (HUB - 4) * 0.38), 1.4, steel);
}
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (const gy of LEGS) for (const s of [-1, 1]) box(ctx, s * FOOT - 0.12, gy - 0.1, 0.24, 0.2, 1.6, pad);
}
/** A rim at gy: its ring, its inner ring and the lattice between, in the model's colour, turned phi. */
function rim(ctx, gy, band, phi) {
  const N = 40;
  const pts = (r) => Array.from({ length: N }, (_, i) => rimPt(gy, (i / N) * Math.PI * 2, r));
  const c = dim(band);
  line(ctx, pts(R), 2.6, c, true);
  line(ctx, pts(R * 0.86), 1.3, c, true);
  const zig = [];
  for (let i = 0; i < 32; i++) zig.push(rimPt(gy, phi + (i / 32) * Math.PI * 2, i % 2 ? R : R * 0.86));
  line(ctx, zig, 0.7, c, true);
}
function spokes(ctx, gy, phi) {
  const steel = dim(STEEL);
  ctx.beginPath();
  const h = iso(0, gy, HUB);
  for (let i = 0; i < CABINS; i++) {
    const p = rimPt(gy, phi + i * STEP, R * 0.97);
    ctx.moveTo(h[0], h[1]);
    ctx.lineTo(p[0], p[1]);
  }
  ctx.lineCap = 'butt';
  ctx.lineWidth = 0.9 + 2 * lineWidth(0.7);
  ctx.strokeStyle = inkOf(steel);
  ctx.stroke();
  ctx.lineWidth = 0.9;
  ctx.strokeStyle = steel;
  ctx.stroke();
}
function hub(ctx, band) {
  beam(ctx, iso(0, LEGS[0], HUB), iso(0, LEGS[1], HUB), 3.2, dim('#9aa3ad'));
  const pts = Array.from({ length: 12 }, (_, i) => rimPt(RIM[1] + 0.01, (i / 12) * Math.PI * 2, 0.14));
  line(ctx, pts, 0.1, dim(band), true);
  ctx.fillStyle = dim(band);
  ctx.fill();
}
/** The cabins, hanging upright from their pins, turned phi; a rider sat in each when it's full (seed: the draw's). */
function cabins(ctx, band, phi, full, seed) {
  const body = model(band);
  const side = { ...bandCols(dim(band)), model: true };
  const roof = faceCols(dim(CREAM));
  const inside = { top: dim('#5a4a3c'), left: body.left, right: body.right, model: true };
  const hanger = dim('#6c7078');
  for (let i = 0; i < CABINS; i++) {
    const a = phi + i * STEP;
    const gx = R * Math.cos(a);
    const pinZ = HUB + R * ZT * Math.sin(a);
    const z = pinZ - CAB.hang;
    beam(ctx, iso(gx, 0, pinZ), iso(gx, 0, z + CAB.roof), 0.8, hanger);
    // its floor, the posts at its back, the rider, then its sides over the rider's lap (empty: its sides and floor)
    box(ctx, gx - 0.09, -0.11, 0.18, 0.22, CAB.side, full ? inside : body, z);
    for (const dx of [-0.09, 0.09]) beam(ctx, iso(gx + dx, -0.11, z + CAB.side), iso(gx + dx, -0.11, z + CAB.roof), 0.5, hanger);
    if (full) {
      const [fx, fy] = iso(gx, 0.02, z + 0.5);
      rider(ctx, fx, fy, 'ferris', i % LOOP, { seed, height: CAB.rider });
      box(ctx, gx - 0.09, -0.11, 0.18, 0.22, CAB.side, side, z);
    }
    box(ctx, gx - 0.11, -0.13, 0.22, 0.26, 1.6, roof, z + CAB.roof);
  }
}
/**
 * The bulbs round the front rim, turned phi: on (it's built and awake), each lit, and its glow recorded; while it runs
 * (chase: its phase, of the run), they chase round, by where each is. Off: dark glass.
 */
function bulbs(ctx, phi, on, chase) {
  for (let i = 0; i < CABINS; i++) {
    const a = phi + (i + 0.5) * STEP;
    const p = rimPt(RIM[1] + 0.02, a, R);
    const shines = on && (chase == null || Math.sin(6 * a + (Math.PI * 2 * 4 * chase) / META.run) > -0.35);
    ellipse(ctx, p[0], p[1], 1.3, 1.3, shines ? lit(BULB) : dim(BULB_OFF));
    if (shines) light(p, 7, alpha(PALETTE.lights, 0.5));
  }
}
function booth(ctx, band) {
  box(ctx, -1.4, 0.62, 0.38, 0.38, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.57, 0.48, 0.48, 2.4, model(band), 10);
}
function gateRails(ctx, band) {
  const rail = dim(CREAM);
  const y = 1.3;
  for (const [a, b] of [[-1.0, -0.25], [0.35, 1.1]]) {
    for (let u = a; u <= b + 0.01; u += (b - a) / 3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
    beam(ctx, iso(a, y, 6), iso(b, y, 6), 1, rail);
  }
  box(ctx, -0.22, y - 0.02, 0.5, 0.04, 2, { ...bandCols(dim(band)), model: true }, 6);
}

// ---------- the whole ride ----------

/**
 * Draws the wheel, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, the wheel turned LOOP cabins round over it), band (the model's
 * colour; SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const phi = running ? (Number(phase) || 0) * (LOOP * STEP) / META.run : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -0.9, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.1, -0.5, 1.1, 0.5, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  if (st >= 2) platform(ctx, colour);
  const legK = st < 3 ? 0 : st === 3 ? 0.5 : 1;
  if (legK) aFrame(ctx, LEGS[0], legK);
  if (st >= 5) rim(ctx, RIM[0], colour, phi);
  if (st >= 6) cabins(ctx, colour, phi, open && state !== 'idle', seed);
  if (st >= 4) hub(ctx, colour);
  if (st >= 5) {
    spokes(ctx, RIM[1], phi);
    rim(ctx, RIM[1], colour, phi);
  }
  if (legK) aFrame(ctx, LEGS[1], legK);
  if (st === 3) scaffold(ctx, 42);
  if (st === 4) crane(ctx, { hook: HUB + 9 });
  if (st >= 7) bulbs(ctx, phi, on, running ? Number(phase) || 0 : null);
  if (st >= 6) booth(ctx, colour);
  if (st >= 7) gateRails(ctx, colour);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  }
}

export { META, draw };
