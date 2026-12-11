// The haunted house, drawn (Field guide; PARK.md: An attraction's contract): a chat's ghost train and the one you
// build yourself (the park's white), from take B of the rides prototype (prototype/park-rides' haunted.js, the
// owner's pick). A long boarded shed behind a tall false front, its top stepped up to a gable, painted with a
// face: two round eyes (its windows) under lids in the model's colour, a toothy grin over its two doors, a moon on its
// peak. A scalloped canopy in the model's colour over the platform in front, bulbs along its edge; a U of track out of
// the right door, round the platform and in at the left, three cars of two on it; a dead tree, two jack-o'-lanterns,
// and the booth and the queue rails at the front. Flat faces, outlined in a darker shade of their own colour; every
// colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the footings along where the front will stand (1); the slab (2); the frame's posts to half
// height, a scaffold before them (3); the frame up to the gable's steps, the crane over it (4); the shed, the false
// front and its face, the doors, the track and the cars, all still white where the colour will go (5); the livery: the
// front's trim, the lids, the cars and the canopy in the model's colour (6); the bulbs, the tree, the pumpkins, the
// front hoarding down (7). Open, the hoarding's gone and it stands on a paved apron behind its booth and rails.
//
// The run loop (run: 16) takes the cars once round: out of the right door, round the U, in at the left and on through
// the house to the right door again, so its last phase runs on into its first and every car (and its riders) is back
// where it started. Riders vanish inside: a car in the house is drawn before the shed's walls go up round it, so it's
// there (every seat full in run, as the contract has it) but hidden, as a ghost train's riders are. In loaded the cars
// stand at the left door, full, boarding. The ghost rises over the shed's right end and bobs while it runs.
//
// Lit while it's built and awake (idle, loaded, run): its windows (the face's eyes), as its -lit strip's, flickering
// while it runs (each eye by its own hash of the run's step, so the seam doesn't show), steady when it stands; the
// jack-o'-lanterns' faces; the moon; the canopy's bulbs; and the ghost while it's out. Each through lit() and its glow
// recorded (light()). Off while it's going up and while it's asleep (the caller's SLEEP_GREY). Snow lies on the shed's
// roof, the slab and the apron in winter, never on the model's colour (the canopy, the cars).
//
// Simplified from the Blender house: one shed and its false front in place of a crooked two-storey house with a
// leaning tower (take B's own reading); a loop of 16 phases (the Blender strip's 32 at the same fps): the cars go round
// in two seconds, as take B had them. Nothing cut from take B.
import { iso, clamp, faceCols, ellipse, hash, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 8, run: 16, capacity: 6, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 4,
  height: 2.0, // (tiles over its footprint's back corner: the crane's top at stage 4; the gable's peak is lower)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const X0 = -1.05; // the shed's sides and back, and the false front's plane (FY)
const X1 = 1.05;
const Y0 = -1.2;
const FY = -0.15;
const WALL = 30; // (the shed's walls, over the slab)
const SLAB = 3;
// the false front's outline, across it (from the middle) and up it: stepped up to a gable
const FRONT = [[-1.05, 0], [-1.05, 54], [-0.8, 54], [-0.8, 66], [-0.45, 66], [-0.45, 80], [0, 96], [0.45, 80], [0.45, 66],
  [0.8, 66], [0.8, 54], [1.05, 54], [1.05, 0]];
const EYES = [-0.32, 0.32]; // (across the front: its two windows)
const EYE_Z = 62;
const DOORS = [-0.73, 0.47]; // (across the front, each door's left edge: in at the left, out at the right)
const DOOR = { w: 0.26, h: 20 };
const CANOPY = { z: 34, front: 1.0, half: 1.0, posts: 0.9 };
const BULBS = 9;
// the track: out of the right door, round the U before the platform, in at the left; on through the house, unseen
const OUT = [[0.6, FY + 0.02], [0.6, 0.7], [-0.6, 0.7], [-0.6, FY + 0.02]];
const IN = [[-0.6, FY + 0.02], [-0.6, -0.75], [0.6, -0.75], [0.6, FY + 0.02]];
const LOOP = [...OUT, ...IN.slice(1)];
const CARS = 3;
const SEATS = 2; // (a car's: capacity is CARS × SEATS)
const CAR = { w: 0.18, len: 0.36, h: 4, rim: 1.8, rider: 10 };

const CONCRETE = '#d2cfc7';
const CREAM = '#f4efe4';
const PLY = '#e2c896';
const TIMBER = '#9b6b43';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const SHED = '#5a5068';
const ROOF = '#4a4258';
const BOARD = '#3f3552'; // (the false front's paint)
const CAR_BODY = '#4a4258';
const GLASS_ON = '#f6dc7a'; // (a window lit: an eye)
const GLASS_OFF = '#3a3350';
const PUPIL = '#7a2a1a';
const DARK = '#1a1622'; // (a doorway, a pupil unlit)
const BONE = '#e6ece0'; // (the grin and its teeth, the ghost)
const MOON = '#f3eac0';
const BULB = '#ffd98a';
const BULB_OFF = '#5a4024';
const PUMPKIN = '#e4942c';
const STEM = '#5f7a3a';
const BARK = '#5a4636';
const STEEL = '#6c7078';
const WHITE = '#f2ead8'; // (the park's white, for a ride drawn with no band; and the livery's before it's painted)
const TAU = Math.PI * 2;

/** A box's colours in the model's colour, kept bare of snow. */
const model = (c) => ({ ...faceCols(c), model: true });

// ---------- the site (as the ferris wheel's) ----------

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
  const wood = faceCols(dim('#c89a5a'));
  box(ctx, 0.55, -1.38, 0.6, 0.15, 3, wood);
  box(ctx, 0.6, -1.36, 0.5, 0.12, 2.5, wood, 3);
  box(ctx, 1.1, -0.95, 0.28, 0.28, 5, faceCols(dim('#9aa3ad')));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(dim(band)), 12);
}
/** The footings along where the false front will stand, and its back corners'. */
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (let i = 0; i <= 4; i++) box(ctx, X0 + i * 0.525 - 0.07, FY - 0.07, 0.14, 0.14, 1.5, pad);
  for (const x of [X0, X1]) box(ctx, x - 0.07, Y0 - 0.07, 0.14, 0.14, 1.5, pad);
}
/** The shed's frame: posts along the front (to half height at 3; at 4, up to the gable's steps) and along the back. */
function frame(ctx, st) {
  const c = dim(TIMBER);
  for (let i = 0; i <= 4; i++) {
    const x = X0 + i * 0.525;
    beam(ctx, iso(x, Y0, SLAB), iso(x, Y0, WALL), 1.4, c);
    beam(ctx, iso(x, FY, SLAB), iso(x, FY, st === 3 ? 34 : 86 - Math.abs(i - 2) * 12), 1.6, c);
  }
  line(ctx, [iso(X0, FY, WALL), iso(X1, FY, WALL), iso(X1, Y0, WALL)], 1.4, c);
}
/** A scaffold tower at (x, y), w × d, h high. */
function scaffold(ctx, x, y, h, w, d) {
  const pole = dim('#b9b2a4');
  const xs = [x - w / 2, x + w / 2];
  const ys = [y - d / 2, y + d / 2];
  for (const a of xs) for (const b of ys) beam(ctx, iso(a, b, 4), iso(a, b, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], w, d, 1.2, faceCols(dim('#b48a55')), h);
}
/** The crane at the back right, its jib over the false front's peak and a load of boards on its hook. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 112;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, dim('#c19629'));
  const end = [0, FY];
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], 98), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.08, end[1] - 0.08, 0.16, 0.16, 5, faceCols(dim('#9aa3ad')), 93);
}

// ---------- the house ----------

/** A sloped roof from the rect [x0, x1] × [y0, y1] at z0 up to that rect inset by ins at z1; its slopes take snow. */
function roof(ctx, x0, y0, x1, y1, z0, ins, z1, c) {
  const C = faceCols(c);
  const front = [iso(x0, y1, z0), iso(x1, y1, z0), iso(x1 - ins, y1 - ins, z1), iso(x0 + ins, y1 - ins, z1)];
  const side = [iso(x1, y0, z0), iso(x1, y1, z0), iso(x1 - ins, y1 - ins, z1), iso(x1 - ins, y0 + ins, z1)];
  const top = [iso(x0 + ins, y0 + ins, z1), iso(x1 - ins, y0 + ins, z1), iso(x1 - ins, y1 - ins, z1), iso(x0 + ins, y1 - ins, z1)];
  for (const [pts, f] of [[front, C.left], [side, C.right], [top, C.top]]) {
    inkPoly(ctx, pts, f);
    snowy(ctx, pts, { fill: f });
  }
}
/** The shed behind the front: plain boarded walls on the slab, its roof. */
function shed(ctx) {
  box(ctx, X0, Y0, X1 - X0, FY - Y0, WALL, faceCols(dim(SHED)), SLAB);
  roof(ctx, X0 - 0.04, Y0 - 0.04, X1 + 0.04, FY, SLAB + WALL, 0.35, SLAB + WALL + 11, dim(ROOF));
}
/** A doorway in the false front, its frame in c (the model's colour, once it's painted), its inside dark. */
function door(ctx, u, c) {
  box(ctx, u - 0.04, FY, DOOR.w + 0.08, 0.02, DOOR.h + 3, c, SLAB);
  box(ctx, u, FY + 0.005, DOOR.w, 0.02, DOOR.h, faceCols(dim(DARK)), SLAB);
}
/** Whether eye i is lit at run step k: flickering while it runs (by its own hash of the step), both on standing. */
const flicker = (i, k, running) => (running ? hash(`haunted eye ${i}|${k}`) % 100 > 30 : true);
/** An eye on the false front at u across: a round window lit or dark, its lid over it (once painted), its pupil. */
function eye(ctx, u, on, lid) {
  const p = iso(u, FY + 0.01, EYE_Z + SLAB);
  ellipse(ctx, p[0], p[1], 7, 7.5, on ? lit(GLASS_ON) : dim(GLASS_OFF));
  ctx.beginPath();
  ctx.ellipse(p[0], p[1], 7, 7.5, 0, 0, TAU);
  stroke(ctx, dim(CREAM), 1);
  if (on) light(p, 12, alpha(GLASS_ON, 0.55));
  if (lid) {
    ctx.beginPath();
    ctx.ellipse(p[0], p[1], 7.6, 8.2, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.closePath();
    ctx.fillStyle = lid;
    ctx.fill();
    stroke(ctx, lid, 0.8);
  }
  ellipse(ctx, p[0] + 1.2, p[1] + 1.5, 2.2, 2.6, on ? dim(PUPIL) : dim(DARK));
}
/**
 * The false front: the board on its stepped outline, its rim and its sill (white till it's painted, c), the face (its
 * eyes lit as on(i) says, lids in the model's colour once painted), the grin, the doors, the moon on its peak.
 */
function falseFront(ctx, trim, painted, on, moonOn) {
  inkPoly(ctx, FRONT.map(([u, z]) => iso(u, FY, z + SLAB)), dim(faceCols(BOARD).left));
  line(ctx, FRONT.slice(1, -1).map(([u, z]) => iso(u, FY + 0.01, z + SLAB)), 3.2, trim);
  line(ctx, [iso(X0, FY + 0.01, 8), iso(X1, FY + 0.01, 8)], 2.4, trim);
  EYES.forEach((u, i) => eye(ctx, u, on(i), painted ? trim : null));
  // the grin: a curve, its teeth hanging from it
  const bone = dim(BONE);
  const m0 = iso(-0.45, FY + 0.01, 40);
  const m1 = iso(0.45, FY + 0.01, 40);
  ctx.beginPath();
  ctx.moveTo(...m0);
  ctx.quadraticCurveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2 + 10, ...m1);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = bone;
  ctx.stroke();
  for (let t = 0; t < 5; t++) {
    const u = -0.32 + t * 0.16;
    const p = iso(u, FY + 0.01, 38 - 5 * (1 - (u / 0.45) ** 2));
    inkPoly(ctx, [[p[0] - 1.8, p[1] - 1], [p[0] + 1.8, p[1] - 1], [p[0], p[1] + 3]], bone, bone, 0.5);
  }
  for (const u of DOORS) door(ctx, u, painted ? model(trim) : faceCols(trim));
  const mp = iso(0, FY + 0.01, 90);
  ellipse(ctx, mp[0], mp[1], 4, 4, moonOn ? lit(MOON) : dim(MOON));
  if (moonOn) light(mp, 9, alpha(MOON, 0.45));
}
/** The track's U before the platform: its bed, and its two rails. */
function track(ctx) {
  line(ctx, OUT.map(([x, y]) => iso(x, y, 0.5)), 6, dim('#8f8a84'));
  const rail = dim('#5c5c66');
  for (const o of [-0.05, 0.05]) {
    // (each rail o across from the bed's middle, to the left of its way along)
    const pts = OUT.map((p, i) => {
      const a = OUT[Math.max(0, i - 1)];
      const b = OUT[Math.min(OUT.length - 1, i + 1)];
      const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
      const n = Math.hypot(vx, vy) || 1;
      return iso(p[0] - (vy / n) * o, p[1] + (vx / n) * o, 1);
    });
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = rail;
    ctx.stroke();
  }
}

// ---------- the cars ----------

const LENS = LOOP.slice(1).map((p, i) => Math.hypot(p[0] - LOOP[i][0], p[1] - LOOP[i][1]));
const ROUND = LENS.reduce((a, b) => a + b, 0);
const OUT_LEN = LENS.slice(0, OUT.length - 1).reduce((a, b) => a + b, 0);
/** Where on the loop v (0–1, from the right door round) is: { g: [gx, gy], dir: [dx, dy] (its way along), out }. */
function along(v) {
  let d = (((v % 1) + 1) % 1) * ROUND;
  const out = d <= OUT_LEN;
  for (let i = 0; i < LENS.length; i++) {
    if (d <= LENS[i] || i === LENS.length - 1) {
      const [a, b] = [LOOP[i], LOOP[i + 1]];
      const u = Math.min(1, d / LENS[i]);
      return { g: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], dir: [(b[0] - a[0]) / LENS[i], (b[1] - a[1]) / LENS[i]], out };
    }
    d -= LENS[i];
  }
}
/** Where car c is: running, at its phase (each a third of the way round from the next); standing, at the left door. */
function carAt(c, running, phase) {
  if (running) return along(phase / META.run + c / CARS);
  // (standing: the three nose to tail on the U's last leg and round its corner, the first at the left door)
  return along((OUT_LEN - 0.12 - c * (CAR.len + 0.1)) / ROUND);
}
/**
 * Car c at its place (q: along's), its body dark, its rim in c (the model's colour, once it's painted); its riders
 * sat in it, facing its way along, when it's full. Its riders are seats c × SEATS on: the same in every phase.
 */
function car(ctx, c, q, rim, full, seed) {
  const [gx, gy] = q.g;
  const across = Math.abs(q.dir[0]) > Math.abs(q.dir[1]);
  const [w, d] = across ? [CAR.len, CAR.w] : [CAR.w, CAR.len];
  // (its seats' tops kept bare: a car stands under the canopy, and the snow would read as a white car)
  const body = { ...faceCols(dim(CAR_BODY)), bare: true };
  box(ctx, gx - w / 2, gy - d / 2, w, d, CAR.h, full ? { ...body, top: dim(DARK) } : body, 1);
  if (full) {
    const facing = Math.atan2(q.dir[1], q.dir[0]);
    // (its seats front to back along its way; the far one first)
    const seats = Array.from({ length: SEATS }, (_, i) => {
      const u = ((i + 0.5) / SEATS - 0.5) * CAR.len * 0.9;
      return { i, gx: gx + q.dir[0] * u, gy: gy + q.dir[1] * u };
    }).sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
    for (const s of seats) {
      const [x, y] = iso(s.gx, s.gy, 2);
      rider(ctx, x, y, 'haunted', c * SEATS + s.i, { seed, height: CAR.rider, facing });
    }
  }
  box(ctx, gx - w / 2, gy - d / 2, w, d, CAR.rim, rim, CAR.h - 0.6);
}
/** The cars that are where at (inside: in the house, unseen; else out on the U), back to front. */
function cars(ctx, inside, running, phase, rim, full, seed) {
  const qs = [];
  for (let c = 0; c < CARS; c++) {
    const q = carAt(c, running, phase);
    if (q.out !== inside) qs.push({ c, q });
  }
  qs.sort((a, b) => a.q.g[0] + a.q.g[1] - (b.q.g[0] + b.q.g[1]));
  for (const { c, q } of qs) car(ctx, c, q, rim, full, seed);
}

// ---------- the platform and the grounds ----------

/** The canopy over the platform: posts, a sloped top and a scalloped valance in the model's colour; its bulbs (once
 * they're up: bulbsOn, whether they're lit). */
function canopy(ctx, c, bulbsOn) {
  const { z, front, half, posts } = CANOPY;
  for (const gx of [-posts, posts]) beam(ctx, iso(gx, front - 0.05, 2), iso(gx, front - 0.05, z), 1.4, dim(STEEL));
  const C = faceCols(c);
  inkPoly(ctx, [iso(-half, FY, z + 8), iso(half, FY, z + 8), iso(half, front, z), iso(-half, front, z)], C.top);
  for (let i = 0; i < 10; i++) {
    const a = iso(-half + i * 0.2, front, z);
    const b = iso(-half + (i + 1) * 0.2, front, z);
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, -0.3, Math.PI - 0.3);
    ctx.closePath();
    ctx.fillStyle = C.left;
    ctx.fill();
    stroke(ctx, c, 0.7);
  }
  if (bulbsOn == null) return;
  for (let i = 0; i < BULBS; i++) {
    const p = iso(-half + 0.05 + (i * (2 * half - 0.1)) / (BULBS - 1), front, z - 2);
    ellipse(ctx, p[0], p[1], 1.1, 1.1, bulbsOn ? lit(BULB) : dim(BULB_OFF));
    if (bulbsOn) light(p, 6, alpha(PALETTE.lights, 0.5));
  }
}
/** A dead tree at (gx, gy), h high: its trunk and four bare branches. */
function deadTree(ctx, gx, gy, h) {
  const c = dim(BARK);
  beam(ctx, iso(gx, gy, 0), iso(gx, gy, h), 2.2, c);
  for (const [z, dx, dy] of [[h * 0.6, -9, -8], [h * 0.75, 8, -10], [h * 0.9, -5, -9], [h, 6, -5]]) {
    const p = iso(gx, gy, z);
    beam(ctx, p, [p[0] + dx, p[1] + dy], 1, c);
  }
}
/** A jack-o'-lantern at (gx, gy), its face lit when on. */
function pumpkin(ctx, gx, gy, on) {
  const p = iso(gx, gy, 0);
  const c = dim(PUMPKIN);
  ctx.beginPath();
  ctx.ellipse(p[0], p[1] - 2.4, 3.2, 2.5, 0, 0, TAU);
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx, c, 0.7);
  beam(ctx, [p[0], p[1] - 4.8], [p[0] + 0.6, p[1] - 6.2], 0.7, dim(STEM));
  ellipse(ctx, p[0], p[1] - 2.2, 1.2, 0.7, on ? lit('#ffd36a') : dim('#7a4a1c'));
  if (on) light([p[0], p[1] - 2.2], 6, alpha('#ffb347', 0.5));
}
/** The ghost at screen p: a sheet with a wavy hem and two eyes, glowing after dark. */
function ghost(ctx, p, s = 0.9) {
  const [x, y] = p;
  const c = lit('#eef6e6');
  ctx.beginPath();
  ctx.arc(x, y - 6 * s, 4.5 * s, Math.PI, 0);
  ctx.lineTo(x + 4.5 * s, y + 2 * s);
  for (let i = 0; i <= 4; i++) ctx.lineTo(x + 4.5 * s - i * 2.25 * s, y + (i % 2 ? 0 : 2) * s);
  ctx.closePath();
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx, dim('#c9d3c2'), 0.8);
  for (const dx of [-1.6, 1.6]) ellipse(ctx, x + dx * s, y - 6 * s, 0.9 * s, 1.3 * s, dim('#2a2f3a'));
  light([x, y - 4 * s], 10, alpha('#eef6e6', 0.4));
}
/** The booth at the front left and the queue's rails (as the ferris wheel's), its roof in the model's colour. */
function entrance(ctx, c) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(c), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the whole ride ----------

/**
 * Draws the haunted house, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state
 * ('idle', 'loaded', 'run'), phase (of the run: 0 to run, the cars once round), band (the model's colour; SLEEP_GREY
 * asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const k = running ? ((Math.round(Number(phase) || 0) % META.run) + META.run) % META.run : 0; // (the run's step)
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const full = open && state !== 'idle';
  const painted = st >= 6;
  const trim = dim(painted ? colour : WHITE);
  const rim = painted ? { ...bandCols(trim), model: true } : bandCols(trim);
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.15, -1.25, 1.15, 0.2, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  if (st >= 2) box(ctx, X0 - 0.05, Y0 - 0.05, X1 - X0 + 0.1, FY - Y0 + 0.1, SLAB, faceCols(dim(CONCRETE)));
  if (st >= 7) deadTree(ctx, -1.25, 0.2, 40);
  if (st === 3 || st === 4) frame(ctx, st);
  if (st >= 5) {
    cars(ctx, true, running, k, rim, full, seed); // (in the house: its walls go up round them)
    shed(ctx);
    falseFront(ctx, trim, painted, (i) => on && flicker(i, k, running), on);
    track(ctx);
  }
  if (painted) canopy(ctx, trim, st >= 7 ? on : null);
  if (st >= 5) cars(ctx, false, running, k, rim, full, seed);
  if (st >= 7) {
    pumpkin(ctx, 1.15, 0.4, on);
    pumpkin(ctx, -1.1, 0.6, on);
  }
  if (running) ghost(ctx, iso(0.9, -0.2, 70 + 4 * Math.sin((TAU * k) / META.run)));
  if (st === 3) scaffold(ctx, 0.2, 0.2, 42, 0.5, 0.4);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  }
  if (open) entrance(ctx, dim(colour));
}

export { META, draw };
