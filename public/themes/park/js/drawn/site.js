// A drawn ride's building site and its way in (PARK.md: An attraction's contract, Stages): what every ride's stages
// are built on, so each goes up the same way (the ferris wheel's first). Not a subject (it isn't in
// drawn/index.js): the parts a ride's drawing calls. The plot's earth, the hoarding round it (its far sides first, its
// near ones over the ride), the pile of materials, the sign in the model's colour, a scaffold tower and the crane; and,
// once it's open, a paved apron and an entrance (a booth and the queue's rails). back() and front() put the usual
// site round a ride's parts at a stage, for a ride that needs nothing more (the teacups'); ground() and pads() are
// the plot's earth or apron and the footing pads poured at stage 1.
//
// Everything is drawn round the ride's middle at the origin, in tiles across and pixels up as iso() takes them, its
// plot ±1.45 tiles each way. Flat faces outlined in a darker shade of their own colour; every colour through dim().
import { iso, faceCols, shade } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';

const CREAM = '#f4efe4';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const E = 1.45; // (the plot's half-width, in tiles)

/** A box's colours in the model's colour, kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });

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
/** The plot's ground: earth while it's a site, the pit (dug, at stage 1) in it; a paved apron once it's open. */
function ground(ctx, st, dug = [-1.1, -1.1, 1.1, 1.1]) {
  if (st >= 8) return patch(ctx, -E, -E, E, E, dim(APRON), true);
  patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  if (st === 1) patch(ctx, ...dug, dim(DUG));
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
/** The grey footing pads poured at stage 1, round (gx, gy) pairs given, the far ones first. */
function pads(ctx, at) {
  const pad = faceCols(dim('#a9a6a0'));
  for (const [x, y] of [...at].sort((p, q) => p[0] + p[1] - q[0] - q[1])) box(ctx, x - 0.1, y - 0.1, 0.2, 0.2, 1.6, pad);
}
/** A scaffold tower h high, its middle at (x, y), w along gx and d along gy: four poles, a rail every 14px, a deck. */
function scaffold(ctx, h, { x = 0, y = 0, w = 0.6, d = 1.0 } = {}) {
  const pole = dim('#b9b2a4');
  const xs = [x - w / 2, x + w / 2];
  const ys = [y - d / 2, y + d / 2];
  for (const a of xs) for (const b of ys) beam(ctx, iso(a, b, 4), iso(a, b, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], w, d, 1.2, faceCols(dim('#b48a55')), h); // (its deck)
}
/**
 * The crane at the back right: its mast top px high, its jib out to end ([gx, gy]) and what it's lifting (a block of
 * fittings) on its hook at hook px up.
 */
function crane(ctx, { top = 124, hook = 60, end = [-0.2, -0.2] } = {}) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], hook + 5), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.08, end[1] - 0.08, 0.16, 0.16, 5, faceCols(dim('#9aa3ad')), hook);
}
/** The entrance at the front left, once it's open: a booth with a roof in the model's colour, and the queue's rails. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

/**
 * The site at stage st (0–7, or 8 once open) round a ride's parts: back(st) before them (its ground, the hoarding's far
 * sides, the materials till 4), front(st, band) after (the hoarding's near sides till 7, and the sign, while it's a site).
 */
const back = (ctx, st, dug) => {
  ground(ctx, st, dug);
  if (st < 8) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
};
const front = (ctx, st, band) => {
  if (st >= 8) return;
  if (st < 7) hoarding(ctx, 'front');
  sign(ctx, band);
};

export { CREAM, model, patch, ground, hoarding, materials, sign, pads, scaffold, crane, entrance, back, front };
