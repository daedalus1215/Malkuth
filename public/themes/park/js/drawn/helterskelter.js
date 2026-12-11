// The helter-skelter, drawn (Field guide; PARK.md: An attraction's contract): a chat's helter-skelter and the one you
// build yourself (the park's white), from the rides prototype's take A (prototype/park-rides's
// proto-rides/helterskelter.js: "Striped tower, three turns"). A round tower in upright stripes of the model's colour
// and white on a round base, a wooden slide three times round it with a lip in the model's colour on posts, a gallery
// round its top under a striped pointed roof with a flag, portholes up its side, the door the riders climb in by, and
// bunting from the roof out to two masts; the booth and the queue rails at its front. Flat faces, outlined in a darker
// shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the tower's footing and the slide's posts' pads in (1); the base (2); the tower half up in white,
// a scaffold beside it (3); full height, the crane over it (4); the slide, its posts, the door and the gallery (5); the
// colour going on: the stripes, the slide's lip, the base's skirt, the portholes, the roof and its flag (6); the
// bunting, the front hoarding down (7). Open, the hoarding's gone and it stands on a paved apron, the mats piled at the
// slide's foot.
//
// Riders climb inside and slide down outside, each sat on a mat. Its six mats are a sixth of the slide apart (half a
// turn), and the run loop (run: 12) carries them two mats on, one turn: the loop's last phase runs on into its first,
// and the riders repeat every two mats (riders.js: a seat numbered by its mat's place in two, as the wheel's cabins
// are), so each look comes back to the same place. Simplified from take A, which ran every mat the whole slide (run:
// 32, each rider its own): this loop moves a mat 30 degrees round a phase (smoother than A's 34) in under half the bake
// (about 7 MB a colour at zoom 2, against A's 19 and the wheel's 8), at the cost of two looks of rider down the slide
// where it had six. At its fps (8) a mat takes four and a half seconds top to bottom, as the Blender strip's did.
// Loaded, every mat's waiting at the slide's head, a rider on each. None of A's detail is dropped.
//
// Lit while it's built and awake (idle, loaded, run): the bulbs along its bunting and its portholes, each its own warm
// colour once it's dark (lit()) and its glow recorded (light()). Its Blender strip has no -lit strip at all (its
// lookout's bulbs never shone); these are the lights take A drew. Off while it's going up and while it's asleep (the
// caller's SLEEP_GREY is how it knows). Snow lies on its base, its gallery's deck, its apron and its mats in winter,
// never on the model's colour, nor on the slide (the mats keep it worn).
import { iso, clamp, faceCols, ellipse, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 8, run: 12, capacity: 6, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 3.5, // (tiles over its footprint's back corner: the flag over its roof)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const TAU = Math.PI * 2;
const TOWER = { r: 0.4, top: 106, facets: 24, stripe: 2 }; // (its radius, height, facets round it, facets a stripe)
const BASE = { r: 1.25, h: 3 };
// the slide: from its head under the gallery to its foot, three times round between r0 and r1, in 54 pieces; its lip
const SLIDE = { r0: 0.4, r1: 0.74, head: 100, foot: 8, turns: 3, pieces: 54, lip: 4 };
const FOOT_A = Math.PI / 4 + 0.35; // (the angle round the tower its foot comes out at: front right)
const HEAD_A = FOOT_A - SLIDE.turns * TAU;
const MID = (SLIDE.r0 + SLIDE.r1) / 2; // (where a mat rides, across the slide)
const DOOR_A = Math.PI / 4 + 0.55; // (the door the riders climb in by, by the slide's foot)
const ROOF = { r: TOWER.r + 0.2, at: TOWER.top + 13, h: 30 };
const MASTS = [[-1.1, 0.55], [0.55, -1.1]]; // (the bunting's two, left and right)
const MAST_H = 58;
const MATS = 6; // (on the slide at once: one rider a mat)
const LOOP = 2; // (mats the run loop carries them on: its riders repeat every LOOP)
const RIDER = 11; // (a rider's height, standing: sat on its mat, about half that shows)
const STEEL = '#e4e1da';
const CONCRETE = '#d2cfc7';
const CREAM = '#f4efe4';
const PLY = '#e2c896';
const WOOD = '#d9a55e'; // (the slide, polished)
const MAT = '#b07a3c';
const DECK = ['#c89a5a', '#d9b27a']; // (the gallery's deck: its edge and its top)
const DOOR = '#5a4636';
const GLASS = '#9fc6dc'; // (a porthole, lit: its glass shows the light)
const BULB = '#ffd98a';
const BULB_OFF = '#5a4024';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const WHITE = '#f2ead8'; // (the park's white, for a helter-skelter drawn with no band)

/** A point at radius r tiles round the tower's axis, angle a, height z: on the screen. */
const at = (r, a, z) => iso(r * Math.cos(a), r * Math.sin(a), z);
/** How far an angle round the tower faces you (above 0: its near half). */
const near = (a) => Math.cos(a - Math.PI / 4);
/** The light on a face looking out at angle a (as box()'s faces: the left one 0.84, the right 0.66). */
const lightAt = (a) => 0.75 + 0.12 * Math.sin(a - Math.PI / 4);
/** Where on the slide a mat u (0 its head, 1 its foot) is: its angle round, its height. */
const down = (u) => [HEAD_A + u * SLIDE.turns * TAU, SLIDE.head - u * (SLIDE.head - SLIDE.foot)];
/** A box's colours in the model's colour, kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });

// ---------- shapes ----------

/** A filled shape (points on the screen), outlined in a shade of its own colour (k: its line's width). */
const shape = (ctx, pts, fill, k = 1) => inkPoly(ctx, pts, fill, fill, k);

/**
 * An upright faceted cylinder round the tower's axis, radius r, from z0 to z1, in n facets (the first starting at
 * angle a0): each facet's colour colOf(i) (dimmed), shaded by the way it faces; a line where the colour changes, and
 * round its outline. top: its top's colour, if it has one showing (snow lies on it, short of its edge, unless it's
 * the model's).
 */
function drum(ctx, r, z0, z1, n, colOf, { top = null, a0 = 0, model: bare = false } = {}) {
  const faces = [];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + (i / n) * TAU;
    const t1 = t0 + TAU / n;
    const m = (t0 + t1) / 2;
    if (near(m) > -0.05) faces.push({ i, t0, t1, m, c: colOf(i) });
  }
  faces.sort((a, b) => near(a.m) - near(b.m));
  ctx.lineWidth = 0.5;
  for (const f of faces) { // (each stroked in its own fill, so no seam shows between)
    ctx.beginPath();
    for (const p of [at(r, f.t0, z0), at(r, f.t1, z0), at(r, f.t1, z1), at(r, f.t0, z1)]) ctx.lineTo(p[0], p[1]);
    ctx.closePath();
    ctx.fillStyle = shade(f.c, lightAt(f.m));
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
  }
  for (const f of faces) { // (the line where a stripe changes colour)
    if (colOf((f.i + 1) % n) === f.c || near(f.t1) <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(...at(r, f.t1, z0));
    ctx.lineTo(...at(r, f.t1, z1));
    stroke(ctx, f.c, 0.6);
  }
  // its outline: the near half of its foot, up its right side, the near half of its top back, down its left
  const K = 24;
  ctx.beginPath();
  for (let k = 0; k <= K; k++) ctx.lineTo(...at(r, (3 * Math.PI) / 4 - (k / K) * Math.PI, z0));
  for (let k = 0; k <= K; k++) ctx.lineTo(...at(r, -Math.PI / 4 + (k / K) * Math.PI, z1));
  ctx.closePath();
  stroke(ctx, colOf(0));
  if (top) {
    const ring = Array.from({ length: n }, (_, i) => at(r, a0 + (i / n) * TAU, z1));
    shape(ctx, ring, top);
    // (its snow stops short of its edge, so the cap's lip lies on its own top, not over the model's colour)
    if (!bare) snowy(ctx, Array.from({ length: n }, (_, i) => at(r * 0.9, a0 + (i / n) * TAU, z1)), { fill: top });
  }
}

/** A pointed roof on the tower: a cone r round at z, h tall, in n gores, every other one in stripe. */
function cone(ctx, r, z, h, fill, stripe, n = 16) {
  const apex = iso(0, 0, z + h);
  const ring = Array.from({ length: n }, (_, i) => at(r, (i / n) * TAU, z));
  const C = faceCols(fill);
  const S = faceCols(stripe);
  const order = [...ring.keys()].sort((a, b) => ring[a][1] + ring[(a + 1) % n][1] - ring[b][1] - ring[(b + 1) % n][1]);
  for (const i of order) { // (from the back round to the front, so the near gores go over)
    const sun = 0.5 + 0.5 * Math.cos(((i + 0.5) / n) * TAU - Math.PI * 0.75); // (lit from the upper left)
    const c = i % 2 ? S : C;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...ring[i]);
    ctx.lineTo(...ring[(i + 1) % n]);
    ctx.closePath();
    ctx.fillStyle = sun > 0.5 ? c.top : sun > 0.2 ? c.left : c.right;
    ctx.fill();
  }
  // its outline, round its silhouette: up from its left edge to the tip, down to its right, back round its near rim
  const K = 20;
  ctx.beginPath();
  ctx.moveTo(...at(r, (3 * Math.PI) / 4, z));
  ctx.lineTo(...apex);
  for (let k = 0; k <= K; k++) ctx.lineTo(...at(r, -Math.PI / 4 + (k / K) * Math.PI, z));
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
/** The hoarding round the plot: its far two sides (back) or its near two (front), a gap at the front for the way in. */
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
    run(-e, e - 0.05, 0.62, 0.05);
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
/** Dug: the tower's footing in the middle, and a pad for each of the slide's posts round it. */
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    box(ctx, 0.95 * Math.cos(a) - 0.08, 0.95 * Math.sin(a) - 0.08, 0.16, 0.16, 1.5, pad);
  }
  box(ctx, -0.4, -0.4, 0.8, 0.8, 1.5, pad);
}
/** A scaffold tower beside the tower, h high. */
function scaffold(ctx, h) {
  const pole = dim('#b9b2a4');
  const xs = [0.37, 0.87];
  const ys = [-0.5, 0.3];
  for (const x of xs) for (const y of ys) beam(ctx, iso(x, y, 4), iso(x, y, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], xs[1] - xs[0], ys[1] - ys[0], 1.2, faceCols(dim('#b48a55')), h); // (its deck)
}
/** The crane at the back right, its jib over the tower's top and the gallery's deck on its hook. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 146;
  const hook = TOWER.top + 6;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  const end = [0.05, -0.05];
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], hook + 5), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.08, end[1] - 0.08, 0.16, 0.16, 5, faceCols(dim('#9aa3ad')), hook);
}

// ---------- the ride ----------

/** The base: a round plinth, its skirt in the model's colour once it's dressed (dressed), its top paved. */
function base(ctx, band, dressed) {
  const side = dressed ? dim(band) : dim(CONCRETE);
  drum(ctx, BASE.r, 0, BASE.h, 32, () => side, { top: faceCols(dim(CONCRETE)).top });
}
/** The tower, h high: plain white going up, striped once it's dressed; its top capped while it's half built. */
function tower(ctx, band, h, dressed, capped) {
  const [B, W] = [dim(band), dim(CREAM)];
  const colOf = (i) => (dressed && Math.floor(i / TOWER.stripe) % 2 === 0 ? B : W);
  drum(ctx, TOWER.r, BASE.h, h, TOWER.facets, colOf, { top: capped ? faceCols(dim(CONCRETE)).top : null, a0: Math.PI / 4 - Math.PI / TOWER.facets });
}
/** The door at its foot, by the slide's run-out. */
function door(ctx) {
  const r = TOWER.r + 0.01;
  shape(ctx, [at(r, DOOR_A - 0.22, BASE.h), at(r, DOOR_A + 0.22, BASE.h), at(r, DOOR_A + 0.22, 19), at(r, DOOR_A - 0.22, 19)], dim(DOOR));
}
/** The portholes up its front: dark frames, their glass lit while it's on. */
function portholes(ctx, on) {
  for (const [a, z] of [[Math.PI / 4 - 0.25, 40], [Math.PI / 4 + 0.3, 72], [Math.PI / 4 - 0.4, 92]]) {
    const p = at(TOWER.r + 0.01, a, z);
    ellipse(ctx, p[0], p[1], 2.4, 3, dim(DOOR));
    ellipse(ctx, p[0], p[1], 1.6, 2.2, lit(GLASS, on));
    if (on) light(p, 6, alpha(PALETTE.lights, 0.45));
  }
}
/** The gallery round its top: its deck, its posts and the near half of its rail. */
function gallery(ctx) {
  const z = TOWER.top;
  const r = TOWER.r + 0.12;
  drum(ctx, TOWER.r + 0.14, z - 1, z + 2, 24, () => dim(DECK[0]), { top: faceCols(dim(DECK[1])).top });
  const white = dim(CREAM);
  const posts = Array.from({ length: 12 }, (_, i) => (i / 12) * TAU);
  for (const a of [...posts.filter((a) => near(a) <= 0), ...posts.filter((a) => near(a) > 0)]) beam(ctx, at(r, a, z + 2), at(r, a, z + 14), 1, white);
  line(ctx, Array.from({ length: 13 }, (_, k) => at(r, -Math.PI / 4 + (k / 12) * Math.PI, z + 8)), 1, white);
}
/** The roof over the gallery, striped in the model's colour and white, its finial and its flag. */
function roof(ctx, band) {
  const B = dim(band);
  cone(ctx, ROOF.r, ROOF.at, ROOF.h, B, dim(CREAM));
  const tip = ROOF.at + ROOF.h;
  beam(ctx, iso(0, 0, tip), iso(0, 0, tip + 7), 0.8, dim('#6c7078'));
  shape(ctx, [iso(0, 0, tip + 7), iso(0.14, -0.14, tip + 5.5), iso(0, 0, tip + 4)], B);
}
/** A post up to the slide's outer edge, at angle a round it. */
function post(ctx, a) {
  beam(ctx, at(SLIDE.r1 + 0.02, a, BASE.h), at(SLIDE.r1 + 0.02, a, SLIDE.head - 4), 1.1, dim(STEEL));
}
const POSTS = Array.from({ length: 8 }, (_, i) => (i / 8) * TAU + Math.PI / 8);

/**
 * The slide's piece j (of SLIDE.pieces, from its head): its bed and its lip (the model's colour once it's dressed), in
 * the order that shows (the lip's behind the bed round the back, in front of it round the front), then the mats on it.
 */
function piece(ctx, j, band, dressed, mats, seed) {
  const M = SLIDE.pieces;
  const [a0, z0] = down(j / M);
  const [a1, z1] = down((j + 1) / M);
  const m = (a0 + a1) / 2;
  const { r0, r1 } = SLIDE;
  const bed = [at(r0, a0, z0), at(r1, a0, z0), at(r1, a1, z1), at(r0, a1, z1)];
  const lip = [at(r1, a0, z0 + SLIDE.lip), at(r1, a1, z1 + SLIDE.lip), at(r1, a1, z1 - 2.5), at(r1, a0, z0 - 2.5)];
  const bedFill = shade(dim(WOOD), 0.96);
  const lipFill = shade(dressed ? dim(band) : dim(WOOD), lightAt(m));
  if (near(m) > 0) { shape(ctx, bed, bedFill); shape(ctx, lip, lipFill); } else { shape(ctx, lip, lipFill); shape(ctx, bed, bedFill); }
  for (const mat of mats) if (Math.min(M - 1, Math.floor(mat.u * M)) === j) slider(ctx, mat, seed);
}
/** A rider on a mat partway down the slide (u, of it), heading round it, sat; its look by its seat (seed: the draw's). */
function slider(ctx, { u, seat }, seed) {
  const [a, z] = down(u);
  const [gx, gy] = [MID * Math.cos(a), MID * Math.sin(a)];
  const [tx, ty] = [-Math.sin(a), Math.cos(a)]; // (the way it's heading: round, the way the slide goes down)
  const [nx, ny] = [Math.cos(a), Math.sin(a)];
  const [l, w] = [0.12, 0.07];
  const c = (s, t) => iso(gx + tx * s + nx * t, gy + ty * s + ny * t, z + 1);
  shape(ctx, [c(-l, -w), c(l, -w), c(l, w), c(-l, w)], dim(MAT), 0.6);
  const [x, y] = iso(gx - tx * 0.04, gy - ty * 0.04, z + 1.5);
  rider(ctx, x, y, 'helterskelter', seat % LOOP, { seed, height: RIDER, facing: a + Math.PI / 2 });
}
/** The run-out at the slide's foot, down onto the base, and (open) the mats piled ready beside it. */
function runOut(ctx, open) {
  const [a, z] = down(1);
  const [tx, ty] = [-Math.sin(a), Math.cos(a)];
  const [nx, ny] = [Math.cos(a), Math.sin(a)];
  const g0 = [MID * nx, MID * ny];
  const g1 = [g0[0] + tx * 0.42, g0[1] + ty * 0.42];
  const h = (SLIDE.r1 - SLIDE.r0) / 2;
  shape(ctx, [iso(g0[0] - nx * h, g0[1] - ny * h, z), iso(g0[0] + nx * h, g0[1] + ny * h, z),
    iso(g1[0] + nx * h, g1[1] + ny * h, BASE.h + 1), iso(g1[0] - nx * h, g1[1] - ny * h, BASE.h + 1)], shade(dim(WOOD), 0.96));
  if (open) for (let k = 0; k < 3; k++) box(ctx, 0.55, 0.62, 0.2, 0.2, 1.2, faceCols(dim(MAT)), BASE.h + k * 1.3);
}
/** The bunting from the roof's eaves out and down to its two masts: pennants in the model's colour, bulbs between. */
function bunting(ctx, band, on) {
  const white = dim(CREAM);
  const cord = dim('#5c5c66');
  const B = dim(band);
  for (const [gx, gy] of MASTS) {
    beam(ctx, iso(gx, gy, BASE.h), iso(gx, gy, MAST_H), 1.2, white);
    const top = at(ROOF.r, Math.atan2(gy, gx), ROOF.at);
    const end = iso(gx, gy, MAST_H);
    const pts = Array.from({ length: 9 }, (_, k) => {
      const u = k / 8;
      return [top[0] + (end[0] - top[0]) * u, top[1] + (end[1] - top[1]) * u + Math.sin(u * Math.PI) * 10];
    });
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = cord;
    ctx.stroke();
    pts.slice(1, -1).forEach((p, k) => {
      if (k % 2 === 0) return shape(ctx, [[p[0] - 1.8, p[1]], [p[0] + 1.8, p[1]], [p[0], p[1] + 3.5]], B, 0.6);
      ellipse(ctx, p[0], p[1], 1.2, 1.2, on ? lit(BULB) : dim(BULB_OFF));
      if (on) light(p, 6, alpha(PALETTE.lights, 0.5));
    });
  }
}
/** The booth at the front left, its roof in the model's colour, and the queue rails along the front. */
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
 * Draws the helter-skelter, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state
 * ('idle', 'loaded', 'run'), phase (of the run: 0 to run, its mats carried LOOP on over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const dressed = st >= 6;
  const slide = st >= 5;
  // the mats: down the slide (run), or all waiting at its head (loaded), a rider on each
  const mats = [];
  if (open && state !== 'idle') {
    const go = state === 'run' ? ((Number(phase) || 0) / META.run) * (LOOP / MATS) : null;
    for (let i = 0; i < MATS; i++) mats.push({ u: go == null ? 0.02 + i * 0.045 : (go + i / MATS) % 1, seat: i });
  }
  // the ground: earth while it's a site (dug at 1), a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  if (st >= 2) {
    base(ctx, colour, dressed);
    if (st === 2) shape(ctx, Array.from({ length: 16 }, (_, i) => at(TOWER.r, (i / 16) * TAU, BASE.h)), dim('#bdb8ad'));
  }
  // round the back: the slide's far pieces and posts, behind the tower
  const front = [];
  if (slide) {
    for (let j = 0; j < SLIDE.pieces; j++) {
      if (near((down(j / SLIDE.pieces)[0] + down((j + 1) / SLIDE.pieces)[0]) / 2) > 0) front.push(j);
      else piece(ctx, j, colour, dressed, mats, seed);
    }
    for (const a of POSTS) if (near(a) <= 0) post(ctx, a);
  }
  // the tower, its door and portholes; the gallery and roof on top
  if (st >= 3) {
    const h = st === 3 ? TOWER.top / 2 : TOWER.top;
    tower(ctx, colour, h, dressed, st === 3);
    if (slide) door(ctx);
    if (dressed) portholes(ctx, on);
  }
  if (slide) gallery(ctx);
  if (dressed) roof(ctx, colour);
  // round the front: the slide's near pieces and posts, over the tower
  for (const j of front) piece(ctx, j, colour, dressed, mats, seed);
  if (slide) {
    for (const a of POSTS) if (near(a) > 0) post(ctx, a);
    runOut(ctx, open);
  }
  if (st >= 7) bunting(ctx, colour, on);
  if (st === 3) scaffold(ctx, 56);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  } else entrance(ctx, colour);
}

export { META, draw };
