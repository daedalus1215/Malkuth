// The drop tower, drawn (Field guide; PARK.md: An attraction's contract): a chat's and the one you build yourself (the
// park's white), as a space shot, the owner's pick of the rides prototype (prototype/park-rides's droptower.js,
// take B). A rocket in the model's colour, white bands round it, stands on a square launch pad: four fins round its
// foot, a white nose with a beacon on its tip. Twelve seats round a white saucer ride up and down it, riders facing
// out. A radar dish turns on the pad's back corner; the operator's booth and the queue rails are at its front. Flat
// faces, outlined in a darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign and a pile of materials (0); dug, the
// footing in (1); the launch pad (2); the rocket half up in bare concrete, a scaffold beside it (3); full height, its
// nose on, the crane over it (4); the saucer and the fins (5); the colour on: the rocket, its fins, the seats and the
// pad's skirt (6); the hazard stripes, the radar and the beacon, the front hoarding down (7). Open, the hoarding's
// gone and it stands on a paved apron.
//
// The run loop (run: 12) is one shot: at rest, shot up to the top in a puff of smoke, held, dropped, a bounce, settled
// at rest again, so its last phase runs on into its first. The seats don't go round, so each rider is in the same
// seat all the way round the loop. Every seat's full in loaded and run: one rider a seat, sat, facing out.
//
// Simplified from the prototype: 12 run phases, not 24, for the bake cache's memory (24 at zoom 2 is about twice the
// ferris wheel's 16): the loop is a two-second shot at the strip's 6 fps, where the strip's was four. The riders keep
// their hands in their laps (the Figure has no arms-up), and the beacon blinks by the run's phase, not the clock: on
// while it stands, every other pair of phases while it runs.
//
// Lit while it's built and awake (idle, loaded, run): the beacon on its nose, as its -lit strip's (lit(), its glow
// recorded with light()). Off while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows).
// Snow lies on its pad, its apron, the saucer's top and the booth's in winter, never on the model's colour; the pad's
// stripes and blast plate are paint, under the snow.
import { iso, clamp, faceCols, ellipse, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy, snowLies } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 6, run: 12, capacity: 12, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 5,
  height: 3.3, // (tiles over its footprint's back corner: the crane's top at stage 4, the beacon's once it's open)
};

// ---------- its shape (tiles across, pixels up, as iso() takes them) ----------
const TOP = 112; // the rocket's body's top (its nose over it)
const BODY = 0.22; // the rocket's radius
const SEAT_R = 0.5; // the seats' ring round it
const REST = 40; // the seats' height at rest (boarding), and at the top of the shot
const HIGH = 100;
const SEATS = META.capacity;
const RIDER = 13; // a rider's height, standing (sat, a little over half that: its head over its seat's back)
const STEEL = '#e4e1da';
const BARE = '#9aa3ad'; // (steel not yet painted)
const CONCRETE = '#d2cfc7';
const PLATE = '#bdbab3'; // (the blast plate round its foot)
const CREAM = '#f4efe4';
const DARKSTEEL = '#6c7078';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const HAZARD = ['#f2c230', '#34363d'];
const SMOKE = '#eef0f2';
const BEACON = '#ff3020'; // (lit: a red light, as the strip's)
const BEACON_OFF = '#5a1c16'; // (and off: its dark glass)
const WHITE = '#f2ead8'; // (the park's white, for a tower drawn with no band)

/** A box's colours in the model's colour, kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });

// ---------- round things ----------

/** n points round (gx, gy) at height z, r tiles out, from angle a0, on the ground's plane, on the screen. */
const ring = (gx, gy, z, r, n, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + (i / n) * Math.PI * 2;
  return iso(gx + r * Math.cos(a), gy + r * Math.sin(a), z);
});

/**
 * An upright cylinder round (gx, gy), r tiles, from z to z + h: the half of its side that faces you (from -45° round
 * to 135°, the silhouette's two edges), in its right and left faces' shades and outlined, then its top (top: its
 * colour, or null for a band round something). model: it's the model's colour (no snow on its top).
 */
function drum(ctx, gx, gy, r, h, fill, { z = 0, top = fill, n = 24, model: m = false } = {}) {
  const half = Math.max(8, Math.round(n / 2));
  const at = (i, zz) => {
    const a = -Math.PI / 4 + (Math.PI * i) / half;
    return iso(gx + r * Math.cos(a), gy + r * Math.sin(a), zz);
  };
  // (in two flat tones, as a box's faces: the right half of what faces you, then the left)
  const C = faceCols(fill);
  const halfSide = (i0, i1, colour) => {
    ctx.beginPath();
    ctx.moveTo(...at(i0, z + h));
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(...at(i, z + h));
    for (let i = i1; i >= i0; i--) ctx.lineTo(...at(i, z));
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  const mid = Math.round(half / 2);
  halfSide(0, mid, C.right);
  halfSide(mid, half, C.left);
  ctx.beginPath();
  ctx.moveTo(...at(0, z + h));
  for (let i = 0; i <= half; i++) ctx.lineTo(...at(i, z));
  ctx.lineTo(...at(half, z + h));
  if (!top) for (let i = half - 1; i >= 0; i--) ctx.lineTo(...at(i, z + h)); // (a band's top edge too: no top over it)
  stroke(ctx, C.left);
  if (!top) return;
  const T = ring(gx, gy, z + h, r, n);
  const tc = faceCols(top).top;
  inkPoly(ctx, T, tc, top);
  snowy(ctx, T, { fill: tc, model: m });
}

/**
 * A cone (the nose) on a ring r tiles round (gx, gy) at z, h pixels up to its point, in n gores lit by which way each
 * faces; stripe: every other gore in that colour. Outlined round its silhouette only.
 */
function cone(ctx, gx, gy, r, h, fill, { z = 0, n = 16, stripe = null } = {}) {
  const apex = iso(gx, gy, z + h);
  const pts = ring(gx, gy, z, r, n);
  const C = faceCols(fill);
  const S = stripe ? faceCols(stripe) : null;
  const order = [...pts.keys()].sort((a, b) => pts[a][1] - pts[b][1]); // (the far gores first)
  for (const i of order) {
    const [p, q] = [pts[i], pts[(i + 1) % n]];
    const facing = 0.5 + 0.5 * Math.cos(((i + 0.5) / n) * Math.PI * 2 - Math.PI * 0.75);
    const c = S && i % 2 ? S : C;
    ctx.beginPath();
    ctx.moveTo(...apex);
    ctx.lineTo(...p);
    ctx.lineTo(...q);
    ctx.closePath();
    ctx.fillStyle = facing > 0.5 ? c.top : facing > 0.2 ? c.left : c.right;
    ctx.fill();
  }
  const left = pts.reduce((a, p) => (p[0] < a[0] ? p : a));
  const right = pts.reduce((a, p) => (p[0] > a[0] ? p : a));
  const near = pts.filter((p) => p[1] >= Math.min(left[1], right[1]) - 0.01).sort((a, b) => a[0] - b[0]);
  ctx.beginPath();
  ctx.moveTo(...apex);
  ctx.lineTo(...left);
  for (const p of near) ctx.lineTo(...p);
  ctx.lineTo(...right);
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
/** The hoarding round the plot: its far two sides (back) or its near two (front), with a gap for the site's way in. */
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
    run(-e, e - 0.05, 0.62, 0.05);
    run(-e + 0.98, e - 0.05, 2 * e - 0.98, 0.05);
  }
}
/** The pile of materials at the back right: timber, a crate of fittings. */
function materials(ctx) {
  const wood = faceCols(dim('#c89a5a'));
  box(ctx, 0.55, -1.25, 0.6, 0.3, 3, wood);
  box(ctx, 0.6, -1.2, 0.5, 0.22, 2.5, wood, 3);
  box(ctx, 0.95, -0.85, 0.32, 0.32, 5, faceCols(dim(BARE)));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(band), 12);
}
/** A scaffold tower beside the rocket, h high. */
function scaffold(ctx, h) {
  const pole = dim('#b9b2a4');
  const xs = [0.35, 0.75];
  const ys = [0.1, 0.6];
  for (const x of xs) for (const y of ys) beam(ctx, iso(x, y, 4), iso(x, y, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], 0.4, 0.5, 1.2, faceCols(dim('#b48a55')), h);
}
/** The crane at the back right, its jib over the rocket and its hook just over the nose. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 156;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, shade(mast, 0.8));
  const end = [-0.05, -0.05];
  beam(ctx, iso(base[0], base[1], top), iso(end[0], end[1], top), 2.2, mast);
  beam(ctx, iso(end[0], end[1], top), iso(end[0], end[1], TOP + 42), 0.6, dim('#3c3c3c'));
  box(ctx, end[0] - 0.08, end[1] - 0.08, 0.16, 0.16, 5, faceCols(dim(BARE)), TOP + 37);
}

// ---------- the ride ----------

const ease = (u) => u * u * (3 - 2 * u);
/**
 * Through the loop (p, 0 to 1): the seats' height, from REST shot up to HIGH, held, dropped, bounced, settled; and
 * how much smoke there is (0 to 1). At rest at both ends, so the loop's seamless.
 */
function shot(p) {
  if (p < 0.08) return { z: REST, smoke: 0 };
  if (p < 0.2) { const u = (p - 0.08) / 0.12; return { z: REST + (HIGH - REST) * Math.sin((u * Math.PI) / 2), smoke: 1 - u * 0.5 }; }
  if (p < 0.3) return { z: HIGH, smoke: 0.4 };
  if (p < 0.42) { const u = (p - 0.3) / 0.12; return { z: HIGH - (HIGH - REST) * 0.7 * u * u, smoke: 0.2 }; }
  if (p < 0.6) { const u = (p - 0.42) / 0.18; return { z: REST + (HIGH - REST) * (0.3 + 0.25 * Math.sin(u * Math.PI)), smoke: 0 }; }
  if (p < 0.9) { const u = (p - 0.6) / 0.3; return { z: REST + (HIGH - REST) * 0.3 * (1 - ease(u)), smoke: 0 }; }
  return { z: REST, smoke: 0 };
}

/** The launch pad: concrete, its skirt in the model's colour once it's painted, the stripes and blast plate on it. */
function pad(ctx, band, st) {
  box(ctx, -1.25, -1.25, 2.5, 2.5, 4, faceCols(dim(CONCRETE)));
  if (st >= 6) box(ctx, -1.25, -1.25, 2.5, 2.5, 3, { ...bandCols(dim(band)), model: true }, 0.5);
  // (paint: under the snow, if it lies on the pad)
  if (snowLies({ fill: faceCols(dim(CONCRETE)).top })) return;
  if (st >= 7) {
    const n = 10;
    for (const [x0, y0, dx, dy] of [[-0.95, 0.85, 1, 0], [0.85, -0.95, 0, 1]]) {
      for (let i = 0; i < n; i++) {
        const [u0, u1] = [(i / n) * 1.9, ((i + 1) / n) * 1.9];
        const P = [[u0, 0], [u1, 0], [u1, 0.12], [u0, 0.12]].map(([u, w]) => iso(x0 + dx * u + dy * w, y0 + dy * u + dx * w, 4));
        ctx.beginPath();
        ctx.moveTo(...P[0]);
        for (const q of P.slice(1)) ctx.lineTo(...q);
        ctx.closePath();
        ctx.fillStyle = dim(HAZARD[i % 2]);
        ctx.fill();
      }
    }
  }
  inkPoly(ctx, ring(0, 0, 4, 0.7, 28), dim(PLATE));
}
/** The radar dish on the pad's back corner, turned a (radians): a mast, a white dish, its feed in the model's colour. */
function radar(ctx, band, a) {
  const [gx, gy] = [-1.0, -1.0];
  beam(ctx, iso(gx, gy, 4), iso(gx, gy, 18), 1.6, dim(DARKSTEEL));
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const r = 0.18;
  const dish = Array.from({ length: 14 }, (_, i) => {
    const u = (i / 14) * Math.PI * 2;
    return iso(gx - r * Math.cos(u) * s * 0.9 + 0.04 * c, gy + r * Math.cos(u) * c * 0.9 + 0.04 * s, 22 + r * 32 * Math.sin(u));
  });
  inkPoly(ctx, dish, dim(CREAM));
  const feed = iso(gx + 0.12 * c, gy + 0.12 * s, 22);
  beam(ctx, iso(gx + 0.04 * c, gy + 0.04 * s, 22), feed, 0.7, dim(DARKSTEEL));
  ellipse(ctx, feed[0], feed[1], 1.2, 1.2, dim(band));
}
/** The four fins round its foot, on the diagonals: those behind it (far) or in front (near). */
function fins(ctx, fill, which) {
  for (const a of [0.25, 0.75, 1.25, 1.75].map((k) => k * Math.PI)) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    if ((which === 'near') !== (c + s >= -0.01)) continue;
    const at = (r, z) => iso(r * c, r * s, z);
    inkPoly(ctx, [at(BODY - 0.02, 6), at(BODY - 0.02, 32), at(0.72, 4)], fill);
  }
}
/** The rocket's body from z0 to z1: the model's colour with white bands round it once painted, bare concrete before. */
function body(ctx, band, z0, z1, painted) {
  if (z1 <= z0) return;
  const c = painted ? dim(band) : dim(CONCRETE);
  drum(ctx, 0, 0, BODY, z1 - z0, c, { z: z0, n: 20, model: painted });
  if (!painted) return;
  for (let z = 30; z < TOP - 6; z += 26) {
    const [a, b] = [Math.max(z, z0), Math.min(z + 4, z1)];
    if (b > a) drum(ctx, 0, 0, BODY + 0.005, b - a, dim(CREAM), { z: a, n: 20, top: null });
  }
}
/** Its nose: a white collar, a white cone striped once painted, its tip in the model's colour; the beacon once fitted. */
function nose(ctx, band, st, beacon) {
  drum(ctx, 0, 0, BODY + 0.02, 4, dim(CREAM), { z: TOP, n: 20 });
  cone(ctx, 0, 0, BODY + 0.02, 30, dim(CREAM), { z: TOP + 4, stripe: st >= 6 ? dim(STEEL) : null });
  if (st >= 6) cone(ctx, 0, 0, 0.09, 9, dim(band), { z: TOP + 25, n: 10 });
  if (st >= 7) {
    const p = iso(0, 0, TOP + 36);
    ellipse(ctx, p[0], p[1], 1.6, 1.6, beacon ? lit(BEACON) : dim(BEACON_OFF));
    if (beacon) light(p, 9, alpha(BEACON, 0.55));
  }
}
/** The saucer the seats are on, at the seats' height z: white, ringed in the model's colour once painted. */
function saucer(ctx, band, z, painted) {
  drum(ctx, 0, 0, 0.44, 4, dim(CREAM), { z: z - 5, n: 28 });
  drum(ctx, 0, 0, 0.45, 2, painted ? dim(band) : dim(STEEL), { z: z - 3, n: 28, top: null, model: painted });
}

/** The seats round the saucer, by angle: those behind the rocket (far) and in front (near), each back to front. */
const SEAT_AT = Array.from({ length: SEATS }, (_, i) => {
  const a = Math.PI / SEATS + (i / SEATS) * Math.PI * 2;
  return { i, a, c: Math.cos(a), s: Math.sin(a) };
}).sort((p, q) => p.c + p.s - (q.c + q.s));
const FAR = SEAT_AT.filter((p) => p.c + p.s < 0);
const NEAR = SEAT_AT.filter((p) => p.c + p.s >= 0);

/**
 * A seat at its angle round the saucer, its pan at height z: its back in the model's colour toward the rocket, a white
 * headrest, a footrest; its rider (full: it's loaded or running) sat facing out. A far seat's back hides its rider's;
 * a near seat's rider is in front of its back.
 */
function seat(ctx, band, p, z, full, seed, near) {
  const [gx, gy] = [SEAT_R * p.c, SEAT_R * p.s];
  const [bx, by] = [(SEAT_R - 0.09) * p.c, (SEAT_R - 0.09) * p.s];
  const back = () => {
    box(ctx, bx - 0.06, by - 0.06, 0.12, 0.12, 8, model(band), z - 2);
    box(ctx, bx - 0.065, by - 0.065, 0.13, 0.13, 1.6, faceCols(dim(CREAM)), z + 6);
  };
  const sitter = () => {
    const [x, y] = iso(gx + 0.04 * p.c, gy + 0.04 * p.s, z - 3);
    rider(ctx, x, y, 'droptower', p.i, { seed, height: RIDER, facing: p.a });
  };
  if (near) back();
  if (full) sitter();
  if (!near) back();
  beam(ctx, iso(gx, gy, z - 3), iso(gx + 0.05 * p.c, gy + 0.05 * p.s, z - 3), 1.2, dim(DARKSTEEL));
}
/**
 * The smoke billowing round its foot as it's shot up (k: how much, 0 to 1): its puffs behind the rocket (far) or in
 * front (near), each outlined in a shade of itself.
 */
function smoke(ctx, k, which) {
  if (k <= 0) return;
  const fill = dim(SMOKE);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    if ((which === 'near') !== (Math.cos(a) + Math.sin(a) >= 0)) continue;
    const r = 0.55 + 0.25 * k;
    const [x, y] = iso(r * Math.cos(a), r * Math.sin(a), 6 + 4 * k);
    ctx.beginPath();
    ctx.ellipse(x, y, 6 * k + 2.5, 4 * k + 1.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    stroke(ctx, fill);
  }
}
/** The operator's booth at the front left, its roof in the model's colour, and the queue rails along the front. */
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
 * Draws the tower, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, one shot over it), band (the model's colour; SLEEP_GREY asleep),
 * seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const ph = running ? ((Number(phase) || 0) % META.run + META.run) % META.run : 0;
  const now = shot(ph / META.run);
  const awake = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const beacon = awake && (!running || ph % 4 < 2);
  const painted = st >= 6;
  const full = open && state !== 'idle';
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), true);
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) box(ctx, -0.3, -0.3, 0.6, 0.6, 1.6, faceCols(dim('#a9a6a0'))); // (its footing)
  if (st >= 2) pad(ctx, colour, st);
  if (st >= 7) radar(ctx, colour, (ph / META.run) * Math.PI * 2 + 0.6);
  const top = st < 3 ? 0 : st === 3 ? 56 : TOP;
  const z = st >= 5 ? now.z : 0;
  const fin = painted ? dim(colour) : dim(BARE);
  if (st >= 5) fins(ctx, fin, 'far');
  if (running) smoke(ctx, now.smoke, 'far');
  if (painted) for (const p of FAR) seat(ctx, colour, p, z, full, seed, false);
  if (st >= 5) {
    body(ctx, colour, 4, z - 4, painted);
    saucer(ctx, colour, z, painted);
    body(ctx, colour, z - 1, top, painted);
  } else if (top) body(ctx, colour, 4, top, false);
  if (st >= 4) nose(ctx, colour, st, st >= 7 && beacon);
  if (st >= 5) fins(ctx, fin, 'near');
  if (running) smoke(ctx, now.smoke, 'near');
  if (painted) for (const p of NEAR) seat(ctx, colour, p, z, full, seed, true);
  if (st === 3) scaffold(ctx, 50);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  } else entrance(ctx, colour);
}

export { META, draw };
