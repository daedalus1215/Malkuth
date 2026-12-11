// The octopus splash pad, drawn (Field guide; PARK.md: An attraction's contract): a chat's splash pad and the one you
// build yourself (the park's white), from the rides prototype's take A (prototype/park-rides's
// proto-rides/octopus.js: "the seaside pool, the lighthouse behind"). A round paddling pool with a cream rim, a big
// friendly octopus in the model's colour sprawled in the middle of it: a faceted head with a face on its near side, and
// eight arms, each a string of beads curling out across the water and turned up at its tip to a nozzle. A lighthouse
// stands on the pool's back rim, white with red bands; a beach umbrella in the model's colour and a lifebuoy on a post
// dress its front and right, the ticket booth and the queue rail at its front left. Flat faces, outlined in a darker
// shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign in the model's colour and a pile of
// materials (0); dug, the trenches for the pipes out to each arm (1); the pool, filled (2); the lighthouse half up, the
// octopus's arms half out and the stub of its head, bare grey, a scaffold beside them (3); the head whole, the arms
// out, the lighthouse at full height, the crane over it (4); the lighthouse's lamp room and cap (5); the colour going
// on: the octopus, its face, the lighthouse's bands (6); the umbrella, the lifebuoy and the fittings round the rim, the
// front hoarding down (7). Open, the hoarding's gone and it stands on a paved apron, the water rippling.
//
// No seats: its riders are kids splashing in the pool among the arms, capacity of them, each the Figure on its feet
// (riders.js, sit: 0) facing the octopus, standing where it always stands. Running, the arms spray arcs of water out
// over the pool, pulsing in a wave that goes round the arms once a loop, the head spouts over everyone, the ripples
// swell and the kids hop, each in its own time.
//
// Simplified from the Blender pool (24 phases) and the prototype's (16): the run loop is the wave's one true period,
// 8 phases (run: 8: the prototype's 16 were its wave twice), so it bakes a third of the Blender strip's frames; at the
// Blender pool's fps the wave goes round in a second. The Blender pool's coral, dune grass and treasure chest are left
// out, as the prototype left them. Nothing else is.
//
// Lit while it's built and awake (idle, loaded, run): the lighthouse's lamp, as its -lit strip's, its own warm colour
// once it's dark (lit()) and its glow recorded (light()); on while it stands, blinking while it runs (four phases on,
// four off, as the Blender lamp blinked). Off while it's going up and while it's asleep (the caller's SLEEP_GREY is how
// it knows). Snow lies on the pool's rim, the apron, the lighthouse's gallery and the booth in winter, never on the
// model's colour, and never on the water.
import { iso, clamp, faceCols, ellipse, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 8, run: 8, capacity: 10, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 3,
  height: 2.1, // (tiles over its footprint's back corner: the lighthouse's cap, and the crane's top at stage 4)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const TAU = Math.PI * 2;
const O = [0.05, 0.05]; // the octopus's middle
const POOL = { r: 1.3, rim: 3, water: 1.16, z: 2.6 }; // the pool: its rim's radius and height, the water's radius and level
const LH = [0.3, -1.12]; // the lighthouse, on the pool's back rim
const LH_TOP = 78; // its tower's height (its gallery, lamp room and cap over it)
const ARMS = 8;
const BEADS = 11; // (an arm's beads, past the first)
const HEAD = [[0.42, 3], [0.53, 14], [0.56, 26], [0.5, 38], [0.36, 47], [0.16, 52], [0, 53]]; // (the head's rings: radius, height)
const KID = 12; // (a kid's height, px: about half a guest's)
const STEEL = '#6c7078';
const CREAM = '#f4efe4';
const RIM = '#e9e2d0';
const WATER = '#7cc4ea';
const SPRAY = '#bfe8fa';
const FOAM = '#ffffff';
const RIPPLE = '#d4f0fb';
const FITTING = '#e9f7ff';
const BARE = '#b9b6ae'; // (the octopus before stage 6, and its head's stub)
const BAND = '#d24b3c'; // (the lighthouse's bands and cap)
const LAMP = '#fff1b8'; // (its lamp, lit)
const GLASS = '#cfe3ea'; // (and off)
const BUOY = '#e9533d';
const PIPE = '#6e5536';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const WHITE = '#f2ead8'; // (the park's white, for a pool drawn with no band)

// ---------- round things ----------

/** A point round (gx, gy): r tiles out at angle a, z pixels up. */
const round = (gx, gy, r, a, z) => iso(gx + r * Math.cos(a), gy + r * Math.sin(a), z);
/** How far toward you a way round faces (> 0: the near half). */
const near = (a) => Math.cos(a - Math.PI / 4);
/** The light on a face turned toward a (as box()'s: its left face 0.84, its right 0.66). */
const litAt = (a) => 0.75 + 0.12 * Math.sin(a - Math.PI / 4);
/** n points round (gx, gy), r out, z up. */
const ring = (gx, gy, r, z, n) => Array.from({ length: n }, (_, i) => round(gx, gy, r, (i / n) * TAU, z));

/**
 * A drum (a pool's rim, a gallery): its side from z to z + h, its near half in the shade of its left face, and its top;
 * snowy, if the top's paving (snow: its marks for snowy()).
 */
function drum(ctx, gx, gy, r, h, fill, z = 0, n = 32, snow = null) {
  const C = faceCols(fill);
  const side = [];
  for (let i = 0; i <= n / 2; i++) side.push(round(gx, gy, r, -Math.PI / 4 + (i / (n / 2)) * Math.PI, z + h));
  for (let i = n / 2; i >= 0; i--) side.push(round(gx, gy, r, -Math.PI / 4 + (i / (n / 2)) * Math.PI, z));
  inkPoly(ctx, side, C.left);
  const top = ring(gx, gy, r, z + h, n);
  inkPoly(ctx, top, C.top);
  if (snow) snowy(ctx, top, { fill: C.top, ...snow });
}
/**
 * An upright cylinder of n facets (a tower, a lamp room) from z0 to z1, facet i in colourOf(i) ('#rrggbb'), each
 * shaded by the way it faces; outlined round its silhouette and where its colour changes.
 */
function cylinder(ctx, gx, gy, r, z0, z1, n, colourOf) {
  const faces = [];
  for (let i = 0; i < n; i++) {
    const [a0, a1] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    const m = (a0 + a1) / 2;
    if (near(m) > -0.05) faces.push({ i, a0, a1, m, c: colourOf(i) });
  }
  faces.sort((a, b) => near(a.m) - near(b.m));
  for (const f of faces) {
    ctx.beginPath();
    for (const p of [round(gx, gy, r, f.a0, z0), round(gx, gy, r, f.a1, z0), round(gx, gy, r, f.a1, z1), round(gx, gy, r, f.a0, z1)]) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = shade(f.c, litAt(f.m));
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; // (sealing the seams between facets)
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  for (const f of faces) { // (a line where its colour changes)
    if (colourOf((f.i + 1) % n) === f.c || near(f.a1) <= 0) continue;
    ctx.beginPath();
    ctx.moveTo(...round(gx, gy, r, f.a1, z0));
    ctx.lineTo(...round(gx, gy, r, f.a1, z1));
    stroke(ctx, f.c, 0.6);
  }
  silhouette(ctx, gx, gy, r, z0, r, z1, colourOf(0));
}
/** The outline round an upright round thing: from its foot's near half (r0, at z0) up its sides to its top's far half. */
function silhouette(ctx, gx, gy, r0, z0, r1, z1, ink, sides = []) {
  const K = 20;
  ctx.beginPath();
  for (let k = 0; k <= K; k++) ctx.lineTo(...round(gx, gy, r0, (3 * Math.PI) / 4 - (k / K) * Math.PI, z0));
  for (const [r, z] of sides) ctx.lineTo(...round(gx, gy, r, -Math.PI / 4, z));
  if (r1 > 0.01) for (let k = 0; k <= K; k++) ctx.lineTo(...round(gx, gy, r1, -Math.PI / 4 - (k / K) * Math.PI, z1));
  else ctx.lineTo(...round(gx, gy, 0, 0, z1));
  for (const [r, z] of [...sides].reverse()) ctx.lineTo(...round(gx, gy, r, (3 * Math.PI) / 4, z));
  ctx.closePath();
  stroke(ctx, ink);
}
/** A faceted dome (the octopus's head): rings [radius, z] from its foot up, n facets, in c ('#rrggbb'). */
function dome(ctx, gx, gy, rings, n, c) {
  const quads = [];
  for (let k = 0; k < rings.length - 1; k++) {
    const [[r0, z0], [r1, z1]] = [rings[k], rings[k + 1]];
    const up = (r0 - r1) / Math.max(1, (z1 - z0) / 30); // (how much the band faces up)
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      const m = (a0 + a1) / 2;
      if (near(m) < -0.35 && up < 0.2) continue; // (round its back, hidden)
      quads.push({
        pts: [round(gx, gy, r0, a0, z0), round(gx, gy, r0, a1, z0), round(gx, gy, r1, a1, z1), round(gx, gy, r1, a0, z1)],
        f: Math.min(1, litAt(m) + Math.min(0.2, up * 0.6)), d: near(m) + k * 0.01,
      });
    }
  }
  quads.sort((a, b) => a.d - b.d);
  for (const q of quads) {
    ctx.beginPath();
    for (const p of q.pts) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = shade(c, q.f);
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  const [rt, zt] = rings[rings.length - 1];
  silhouette(ctx, gx, gy, rings[0][0], rings[0][1], rt, zt, c, rings.slice(1, -1));
}
/** A cone (a cap, an umbrella) from a ring r out at z up to its point h over it, in n gores (every other in stripe). */
function cone(ctx, gx, gy, r, h, fill, z = 0, n = 8, stripe = null) {
  const apex = iso(gx, gy, z + h);
  const pts = ring(gx, gy, r, z, n);
  const [C, S] = [faceCols(fill), stripe ? faceCols(stripe) : null];
  for (const i of [...pts.keys()].sort((a, b) => pts[a][1] - pts[b][1])) { // (back gores first)
    const light = 0.5 + 0.5 * Math.cos(((i + 0.5) / n) * TAU - Math.PI * 0.75);
    const cc = S && i % 2 ? S : C;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...pts[i]);
    ctx.lineTo(...pts[(i + 1) % n]);
    ctx.closePath();
    ctx.fillStyle = light > 0.5 ? cc.top : light > 0.2 ? cc.left : cc.right;
    ctx.fill();
  }
  // (its outline, round its silhouette: its point, its rim's leftmost, its near side, its rightmost)
  const left = pts.reduce((a, p) => (p[0] < a[0] ? p : a));
  const right = pts.reduce((a, p) => (p[0] > a[0] ? p : a));
  ctx.beginPath();
  ctx.moveTo(...apex);
  ctx.lineTo(...left);
  for (const p of pts.filter((p) => p[1] >= Math.min(left[1], right[1]) - 0.01).sort((a, b) => a[0] - b[0])) ctx.lineTo(...p);
  ctx.lineTo(...right);
  ctx.closePath();
  stroke(ctx, fill);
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
  const wood = faceCols(dim('#c89a5a'));
  box(ctx, 0.55, -1.25, 0.6, 0.3, 3, wood);
  box(ctx, 0.6, -1.2, 0.5, 0.22, 2.5, wood, 3);
  box(ctx, 0.95, -0.85, 0.32, 0.32, 5, faceCols(dim('#9aa3ad')));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, { ...faceCols(dim(band)), model: true }, 12);
}
/** The trenches dug for the pipes out to each arm, from the middle. */
function trenches(ctx) {
  const c = dim(PIPE);
  for (let i = 0; i < ARMS; i++) {
    const a = (i / ARMS) * TAU + Math.PI / 8;
    line(ctx, [iso(...O, 0.5), round(...O, 1.0, a, 0.5)], 2, c);
  }
}
/** A scaffold tower at (x, y), h high, w by d. */
function scaffold(ctx, x, y, h, w, d) {
  const pole = dim('#b9b2a4');
  const xs = [x - w / 2, x + w / 2];
  const ys = [y - d / 2, y + d / 2];
  for (const a of xs) for (const b of ys) beam(ctx, iso(a, b, 4), iso(a, b, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], w, d, 1.2, faceCols(dim('#b48a55')), h);
}
/** The crane at the back right, its jib out over the octopus and its hook over the head going on. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 110;
  const hook = 66;
  beam(ctx, iso(...base, 0), iso(...base, top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  beam(ctx, iso(...base, top), iso(...O, top), 2.2, mast);
  beam(ctx, iso(...O, top), iso(...O, hook + 5), 0.6, dim('#3c3c3c'));
  box(ctx, O[0] - 0.08, O[1] - 0.08, 0.16, 0.16, 5, faceCols(dim('#9aa3ad')), hook);
}

// ---------- the pool and the lighthouse ----------

/** The pool: its rim, the water, the fittings round it (stage 7 on), the ripples once it's open (swelling: run's). */
function pool(ctx, st, swell) {
  drum(ctx, 0, 0, POOL.r, POOL.rim, dim(RIM), 0, 40, {});
  inkPoly(ctx, ring(0, 0, POOL.water, POOL.z, 40), dim(WATER));
  if (st >= 7) for (let i = 0; i < 8; i++) {
    const p = round(0, 0, 1.2, (i / 8) * TAU, 2.8);
    ellipse(ctx, p[0], p[1], 1.4, 0.9, dim(FITTING));
  }
  if (st < 8) return;
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * 0.5;
  for (const k of [0.55, 0.85]) {
    const pts = ring(...O, k + swell, 2.7, 32);
    ctx.beginPath();
    for (const p of pts) ctx.lineTo(...p);
    ctx.closePath();
    ctx.strokeStyle = dim(RIPPLE);
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.globalAlpha = was;
}
/** The lighthouse at the back, as far up as stage st has it; its lamp shining or not. */
function lighthouse(ctx, st, shines) {
  const top = st < 3 ? 0 : st === 3 ? 30 : st === 4 ? 60 : LH_TOP;
  if (!top) return null;
  const white = dim(CREAM);
  cylinder(ctx, ...LH, 0.2, 0, top, 12, () => white);
  if (st >= 6) for (let z = 10; z < top - 8; z += 22) cylinder(ctx, ...LH, 0.205, z, z + 10, 12, () => dim(BAND));
  if (st < 5) return null;
  drum(ctx, ...LH, 0.26, 2.5, dim(STEEL), top, 16, {}); // (its gallery)
  cylinder(ctx, ...LH, 0.15, top + 2.5, top + 11, 8, () => (shines ? lit(LAMP) : dim(GLASS)));
  cone(ctx, ...LH, 0.2, 7, dim(BAND), top + 11, 8);
  return iso(...LH, top + 7); // (where its lamp is)
}

// ---------- the octopus ----------

/** A bead of an arm: a circle in c ('#rrggbb'), its underside shaded, outlined. */
function bead(ctx, x, y, r, c) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = c;
  ctx.fill();
  stroke(ctx, c, 0.8);
  if (r <= 2.2) return;
  ctx.beginPath();
  ctx.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.closePath();
  ctx.fillStyle = shade(c, 0.82);
  ctx.fill();
}
/** The eight arms, reach of the way out (0–1): each its beads (where on the screen, how big) and where it turns up. */
function arms(reach) {
  const out = [];
  for (let i = 0; i < ARMS; i++) {
    const b = (i / ARMS) * TAU + Math.PI / 8;
    const beads = [];
    for (let k = 0; k <= BEADS; k++) {
      const u = (k / BEADS) * reach;
      const r = 0.34 + 0.8 * u;
      const a = b + 0.9 * u * u; // (curling as it goes)
      const z = 4 + 2.5 * Math.sin(Math.PI * u) + (u > 0.82 ? (u - 0.82) * 45 : 0); // (its tip turned up)
      beads.push({ g: [O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)], z, w: 5.2 * (1 - u) + 1.7 });
    }
    out.push({ i, beads, d: near(b + 0.5) });
  }
  return out;
}
/** An arc of water from screen point a to b, h px high at its top: a run of drops, k of its full force (0 none). */
function spray(ctx, a, b, h, k, n = 9) {
  if (k < 0.08) return;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * h * u * (1 - u)];
  });
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * 0.75;
  line(ctx, pts, 1.2 + k, dim(SPRAY));
  ctx.globalAlpha = was;
  for (let i = 1; i < n; i += 2) ellipse(ctx, pts[i][0], pts[i][1], 1.1, 1.1, dim(FOAM));
  ctx.globalAlpha = was * 0.6;
  ellipse(ctx, b[0], b[1], 3 + 2 * k, 1.4 + k, dim(FOAM)); // (its splash)
  ctx.globalAlpha = was;
}
/** An arm, its beads from the middle out (or, behind the head, from its tip in), and its arc of water at force k. */
function arm(ctx, A, c, k) {
  const order = A.d > 0 ? A.beads : [...A.beads].reverse();
  for (const p of order) {
    const q = iso(...p.g, p.z);
    bead(ctx, q[0], q[1] - p.w * 0.6, p.w, c);
  }
  if (k == null) return;
  const t = A.beads[A.beads.length - 1];
  const from = iso(...t.g, t.z + 3);
  const [dx, dy] = [t.g[0] - O[0], t.g[1] - O[1]];
  const to = iso(t.g[0] + dx * (0.1 + 0.25 * k), t.g[1] + dy * (0.1 + 0.25 * k), POOL.z);
  spray(ctx, from, to, 6 + 22 * k, k);
}
/** Its face, on the head's near side: its eyes (z up, the head r round there), its cheeks, its smile. */
function face(ctx, r, z) {
  for (const d of [-0.33, 0.33]) {
    const p = round(...O, r, Math.PI / 4 + d, z);
    ellipse(ctx, p[0], p[1], 3.6, 4.4, dim(FOAM));
    ctx.beginPath();
    ctx.ellipse(p[0], p[1], 3.6, 4.4, 0, 0, TAU);
    stroke(ctx, dim('#a0b0b8'), 0.6);
    ellipse(ctx, p[0] + 0.4, p[1] + 0.6, 2, 2.6, dim('#2a2f3a'));
    ellipse(ctx, p[0] + 1, p[1] - 0.4, 0.7, 0.7, dim(FOAM));
    const cheek = round(...O, r, Math.PI / 4 + d * 1.5, z - 7);
    const was = ctx.globalAlpha;
    ctx.globalAlpha = was * 0.45;
    ellipse(ctx, cheek[0], cheek[1], 2.4, 1.4, dim('#ff7a8a'));
    ctx.globalAlpha = was;
  }
  const m = round(...O, r, Math.PI / 4, z - 8);
  ctx.beginPath();
  ctx.arc(m[0], m[1] - 2, 3, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = dim('#3a2430');
  ctx.stroke();
}
/** The kids in the pool (capacity of them), each where it always stands, hop px up, facing the octopus. */
function kids(phase, running) {
  return Array.from({ length: META.capacity }, (_, i) => {
    const a = (i / META.capacity) * TAU + 0.5;
    const r = i % 2 ? 0.98 : 0.72;
    const g = [O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)];
    const hop = running ? 2.2 * Math.max(0, Math.sin(TAU * (phase / META.run + i * 0.37))) : 0;
    return { i, g, hop, d: g[0] + g[1] - O[0] - O[1], facing: a + Math.PI };
  });
}
function kid(ctx, K, seed) {
  const [x, y] = iso(...K.g, POOL.z + K.hop);
  rider(ctx, x, y, 'octopus', K.i, { seed, height: KID, facing: K.facing, sit: 0 });
}

// ---------- the dressing ----------

/** A beach umbrella at the front right in the model's colour, and a lifebuoy on a post at the right. */
function dressing(ctx, band) {
  const u = [1.1, 0.85];
  beam(ctx, iso(...u, 0), iso(...u, 22), 0.9, dim(CREAM));
  cone(ctx, ...u, 0.26, 7, dim(band), 20, 8, dim(WHITE));
  const post = [1.32, -0.3];
  const r = iso(...post, 6);
  beam(ctx, iso(...post, 0), r, 1, dim('#8a6a48'));
  ctx.beginPath();
  ctx.ellipse(r[0], r[1] + 3, 3.2, 3.2, 0, 0, TAU);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = dim(BUOY);
  ctx.stroke();
}
/** The entrance at the front left once it's open: the booth, its roof in the model's colour, and the queue rail. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, { ...faceCols(dim(band)), model: true }, 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.01; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the whole ride ----------

/**
 * Draws the splash pad, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state
 * ('idle', 'loaded', 'run'), phase (of the run: 0 to run, the wave once round the arms over it), band (the model's
 * colour; SLEEP_GREY asleep), seed (its kids').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? Number(phase) || 0 : 0;
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const body = dim(st >= 6 ? colour : BARE);
  const wave = (i) => (running ? 0.5 + 0.5 * Math.cos(TAU * (ph / META.run + i / ARMS)) : 0);
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) trenches(ctx);
  if (st >= 2) pool(ctx, st, running ? 0.08 * Math.sin((TAU * ph) / META.run) : 0);
  const lamp = lighthouse(ctx, st, on && (!running || Math.floor(ph / 4) % 2 === 0));
  if (lamp && on && (!running || Math.floor(ph / 4) % 2 === 0)) light(lamp, 12, alpha(PALETTE.lights, 0.55));
  // the octopus: its arms behind its head, the kids behind it, its head, then its near arms and the kids before it
  const reach = st < 3 ? 0 : st === 3 ? 0.55 : 1;
  const A = reach ? arms(reach) : [];
  const K = open && state !== 'idle' ? kids(ph, running) : [];
  const sprays = open; // (its nozzles: a stage-open arm sprays, by the wave; idle and loaded, k 0: none)
  for (const a of A.filter((a) => a.d <= 0).sort((p, q) => p.d - q.d)) arm(ctx, a, body, sprays ? wave(a.i) : null);
  for (const k of K) if (k.d < -0.1) kid(ctx, k, seed);
  if (st === 3) cylinder(ctx, ...O, 0.3, 0, 14, 12, () => dim(BARE)); // (the head's stub)
  if (st >= 4) {
    dome(ctx, ...O, HEAD, 14, body);
    if (st >= 6) face(ctx, 0.55, 23);
    if (open) { // (the spout on its head, pulsing opposite the wave's start)
      const k = wave(ARMS / 2);
      const top = iso(...O, 53);
      for (const s of [-1, 1]) spray(ctx, top, [top[0] + s * (10 + 8 * k), top[1] + 30], 6 + 10 * k, k, 7);
    }
  }
  for (const a of A.filter((a) => a.d > 0).sort((p, q) => p.d - q.d)) arm(ctx, a, body, sprays ? wave(a.i) : null);
  for (const k of K) if (k.d >= -0.1) kid(ctx, k, seed);
  if (st >= 7) dressing(ctx, colour);
  if (st === 3) scaffold(ctx, -0.55, -0.55, 28, 0.4, 0.5);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  } else entrance(ctx, colour);
}

export { META, draw };
