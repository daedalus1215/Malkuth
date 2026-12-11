// The pirate ship, drawn (Field guide; PARK.md: An attraction's contract): a chat's ship and the one you build yourself
// (the park's white), from the rides prototype's take A (prototype/park-rides' proto-rides/pirateship.js), as
// the owner picked it. A galleon on a V of arms from an axle between two steel A-frames, swinging there and
// back over a pool of sea on a concrete slab; round it the harbour today's Blender ship has: a skull rock at the front
// right with lanterns in its eyes, barrels on the quay, a black flag at the back and a cannon on the pier. The hull's
// stripe, its sails (three bands of four) and the slab's skirt carry the model's colour. Flat faces, outlined in a
// darker shade of their own colour; every colour through dim().
//
// Its stages go up as PARK.md's outline has them: the plot hoarded, a sign and a pile of materials (0); dug, the
// A-frames' footings in (1); the slab and its empty pool (2); the A-frames half up, a scaffold beside them (3); full
// height with the axle across, the crane over it (4); the ship hung on its arms, bare wood and canvas (5); the colour
// on (stripe, sails, skirt), the sea let in, the skull rock and the barrels (6); the flag, the cannon and the stern
// lantern, the front hoarding down (7). Open, the hoarding's gone and the booth and queue rail stand at the front.
//
// The run loop (run: 24, as the Blender strip's, at its fps) is one full swing there and back, θ = A·sin(2π·phase /
// run), so phase run is phase 0 again and every rider's back in their seat: no seat numbering is needed for the seam.
// The cannon fires (a flash and a puff of smoke) as the bow swings up toward it, over the top of the swing. Every seat's full in loaded and run:
// six benches across the ship, two riders each, sat upright on the deck, their heads and shoulders over the side.
//
// Lit while it's built and awake (idle, loaded, run): the lanterns in the skull's eyes and the cannon's flash, as its
// -lit strip has them, and the take's stern lantern; each its own warm colour once it's dark (lit()) and its glow
// recorded (light()). Off while it's going up and while it's asleep (the caller's SLEEP_GREY is how it knows). Snow
// lies on its apron, its slab, its deck, the skull's rock and the barrels in winter, never on the model's colour (the
// coping, the booth's roof) nor the sea.
//
// Simplified from the take: the riders' arms flung up at the top of a swing are left out (the Figure has no such
// pose). The run keeps all 24 phases (fewer would swing it faster than the Blender ship, as the park counts its frames
// by sprites.json's run and fps), but a swing looks the same going up as coming down, so the bake keeps the 13 that
// differ (META.sameAs): about 6 MB a colour at zoom 2, not 12. Added to the take, for the colour's fifth: a coping in
// the model's colour round the slab's top, as the Blender ship's base is trimmed.
import { iso, clamp, faceCols, ellipse, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { box, bandCols, beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { rider } from './riders.js';

const META = {
  kind: 'ride', fps: 10, run: 24, capacity: 12, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 5,
  height: 2.6, // (tiles over its footprint's back corner: the crane's top at stage 4, the bow at the top of a swing)
  // a swing is the same on its way up as on its way down: phase p is drawn as 12 - p is, so 13 bakes make the 24
  sameAs: (p) => { const a = ((Math.round(p) % 24) + 24) % 24; return Math.min(a, (36 - a) % 24); },
};

// ---------- the ship's shape ----------
// The ship hangs from an axle along gy, its length along gx, and swings in the gx-z plane. A point on it is (u, v): px
// along its length (+u the bow, toward +gx) and px up from the axle, at gy offset g (tiles); swing() turns it by θ and
// puts it on the map (ZT px to a tile across, as the ferris wheel's, so the swing is round).
const HUB = 92; // the axle's height
const ZT = 43; // pixels up to a tile across
const SWING = 0.7; // how far it swings each way (radians)
const LEGS = 0.7; // the A-frames' planes (gy, either side of the middle)
const FOOT = 1.12; // how far out along gx a leg's foot is
const ARM = 0.42; // the arms' planes (gy), inside the frames
const BEAM = 0.38; // the hull's half beam amidships (tiles)
// its gunwale, stern to bow (u → v), and its keel, bow to stern
const GUNWALE = [[-46, -20], [-42, -22], [-36, -34], [-22, -38], [0, -40], [22, -38], [33, -34], [40, -27], [46, -20]];
const KEEL = [[40, -36], [30, -56], [12, -64], [-12, -64], [-30, -56], [-40, -38]];
const ROWS = [-31, -19, -7, 7, 19, 31]; // its benches, along it (two riders each, either side of its middle)
const MASTS = [-25, 25];
const PORTS = [-26, -12, 12, 26];
const STRIPE = 16; // (the stripe's depth below the gunwale, px)
const RIDER = 12; // (a rider's height standing, px: sat, its head and shoulders show over the side)
const FIRES = [5, 6, 7]; // (the run's phases the cannon fires in: the bow up on its side, either side of the top)

const STEEL = '#e4e1da';
const AXLE = '#9aa3ad';
const CONCRETE = '#d2cfc7';
const CREAM = '#f4efe4';
const CANVAS = '#e8e0cc'; // (the sails, bare)
const WOOD = '#8a5634';
const WOOD_IN = '#b07a4c';
const DECK = '#c79a62';
const SPAR = '#6a4126';
const PORT = '#3a2a20';
const SEA = '#4f9fd4';
const FOAM = '#9fd2f0';
const DRY = '#8f979e'; // (the pool, empty)
const BONE = '#e6dfcc';
const ROCK = '#a49c8a';
const SOCKET = '#3a3430';
const EYE = '#ffb347'; // (a lantern in the skull's eye)
const FLASH = '#ffcf5a';
const SMOKE = '#eef0f2';
const LANTERN = '#fff1b8';
const PLY = '#e2c896';
const EARTH = PALETTE.strata[1].c; // (the subsoil, dug)
const DUG = '#86683f';
const APRON = PALETTE.ground.plaza[0];
const WHITE = '#f2ead8'; // (the park's white, for a ship drawn with no band)

/** The polyline P ([[u, v]...], u rising) read at u. */
function along(P, u) {
  for (let i = 1; i < P.length; i++) {
    if (u <= P[i][0]) {
      const [a, b] = [P[i - 1], P[i]];
      return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
    }
  }
  return P[P.length - 1][1];
}
/** The ship turned θ: (u, v, g) → { gx, gy, z, p } (p: on the screen). */
function swing(th) {
  const c = Math.cos(th);
  const s = Math.sin(th);
  return (u, v, g = 0) => {
    const gx = (u * c - v * s) / ZT;
    const z = HUB + u * s + v * c;
    return { gx, gy: g, z, p: iso(gx, g, z) };
  };
}
/** A filled shape (points on the screen), outlined in a shade of its fill. */
const shape = (ctx, pts, fill) => inkPoly(ctx, pts, fill);
/** A box's colours in the model's colour, kept bare of snow. */
const model = (band) => ({ ...faceCols(dim(band)), model: true });

// ---------- the ground and the site ----------

/** A flat patch of ground (no line: the ground has none), z up; snowy, if it's paving. */
function patch(ctx, x0, y0, x1, y1, fill, z = 0, face = null) {
  const P = [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)];
  ctx.beginPath();
  ctx.moveTo(...P[0]);
  for (const p of P.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (face) snowy(ctx, P, face);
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
  box(ctx, 0.95, -0.85, 0.32, 0.32, 5, faceCols(dim(AXLE)));
}
/** The sign at the front left: a post and a board in the model's colour. */
function sign(ctx, band) {
  const p = [-1.25, 1.42];
  beam(ctx, iso(p[0], p[1], 0), iso(p[0], p[1], 14), 1.4, dim('#7a6a58'));
  box(ctx, p[0] - 0.18, p[1] - 0.02, 0.4, 0.04, 7, model(band), 12);
}
function footings(ctx) {
  const pad = faceCols(dim('#a9a6a0'));
  for (const g of [-LEGS, LEGS]) for (const s of [-FOOT, FOOT]) box(ctx, s - 0.12, g - 0.1, 0.24, 0.2, 1.6, pad);
}
/** A scaffold tower beside the frame, h high. */
function scaffold(ctx, h) {
  const pole = dim('#b9b2a4');
  const xs = [-0.25, 0.25];
  const ys = [-0.45, 0.45];
  for (const x of xs) for (const y of ys) beam(ctx, iso(x, y, 4), iso(x, y, h), 1, pole);
  for (let z = 14; z <= h; z += 14) line(ctx, [iso(xs[0], ys[1], z), iso(xs[1], ys[1], z), iso(xs[1], ys[0], z)], 0.9, pole);
  box(ctx, xs[0], ys[0], 0.5, 0.9, 1.2, faceCols(dim('#b48a55')), h); // (its deck)
}
/** The crane at the back right, its jib over the axle, its hook just over it. */
function crane(ctx) {
  const mast = dim('#e6b333');
  const base = [1.15, -1.05];
  const top = 128;
  beam(ctx, iso(base[0], base[1], 0), iso(base[0], base[1], top), 3, mast);
  for (let z = 10; z < top; z += 12) beam(ctx, iso(base[0] - 0.05, base[1], z), iso(base[0] + 0.05, base[1], z + 10), 0.7, dim('#c49a2b'));
  beam(ctx, iso(base[0], base[1], top), iso(0, 0, top), 2.2, mast);
  beam(ctx, iso(0, 0, top), iso(0, 0, HUB + 13), 0.6, dim('#3c3c3c'));
  box(ctx, -0.08, -0.08, 0.16, 0.16, 5, faceCols(dim(AXLE)), HUB + 8);
}
/** The slab, its skirt in the model's colour once it's dressed, and the pool: dry, or the sea let in. */
function slab(ctx, band, st) {
  box(ctx, -1.4, -1.4, 2.8, 2.8, 3, faceCols(dim(CONCRETE)));
  if (st >= 6) box(ctx, -1.4, -1.4, 2.8, 2.8, 2.6, { ...bandCols(dim(band)), model: true }, 0.2);
  const sea = st >= 6;
  if (sea) { // (its coping round the top, in the model's colour, as the Blender ship's base is trimmed)
    const e = 1.4, w = 0.12, c = dim(band);
    for (const [x0, y0, x1, y1] of [[-e, -e, e, -e + w], [-e, -e, -e + w, e], [e - w, -e, e, e], [-e, e - w, e, e]]) patch(ctx, x0, y0, x1, y1, c, 3);
  }
  patch(ctx, -1.1, -0.55, 1.1, 0.55, dim(sea ? SEA : DRY), 3);
  if (sea) for (const [a, b] of [[-0.8, -0.25], [0.3, 0.1], [-0.2, 0.35], [0.7, -0.3]]) line(ctx, [iso(a, b, 3), iso(a + 0.18, b, 3)], 0.7, dim(FOAM));
}
/** The booth at the front left once it's open, its roof in the model's colour, and the queue rail. */
function entrance(ctx, band) {
  box(ctx, -1.4, 0.95, 0.34, 0.34, 10, faceCols(dim(CREAM)));
  box(ctx, -1.45, 0.9, 0.44, 0.44, 2.4, model(band), 10);
  const rail = dim(CREAM);
  const y = 1.38;
  for (let u = -0.9; u <= 0.001; u += 0.3) beam(ctx, iso(u, y, 0), iso(u, y, 6), 0.8, rail);
  beam(ctx, iso(-0.9, y, 6), iso(0, y, 6), 1, rail);
}

// ---------- the harbour ----------

/**
 * An upright drum (a barrel, the skull's rock): its near half, its two faces shaded as a box's are, outlined, and its
 * top (or none: top null). Snow lies on its top.
 */
function drum(ctx, cx, cy, r, h, fill, top = fill, z = 0, n = 12) {
  const C = faceCols(fill);
  const at = (a, zz) => iso(cx + r * Math.cos(a), cy + r * Math.sin(a), zz);
  // (the near half runs from -45° round to 135°: toward +x is the right face, toward +y the left)
  const half = (a0, a1, f) => {
    const pts = [];
    for (let i = 0; i <= n / 4; i++) pts.push(at(a0 + ((a1 - a0) * i) / (n / 4), z + h));
    for (let i = n / 4; i >= 0; i--) pts.push(at(a0 + ((a1 - a0) * i) / (n / 4), z));
    shape(ctx, pts, f);
  };
  half(-Math.PI / 4, Math.PI / 4, C.right);
  half(Math.PI / 4, (Math.PI * 3) / 4, C.left);
  if (top) {
    const lid = Array.from({ length: n }, (_, i) => at((i / n) * Math.PI * 2, z + h));
    shape(ctx, lid, faceCols(top).top);
    snowy(ctx, lid, { fill: top });
  }
}
/** The skull rock at the front right: a rock, the skull on it, its eyes' lanterns lit (on), or dark sockets. */
function skull(ctx, on) {
  const [gx, gy] = [1.12, 0.85];
  drum(ctx, gx, gy, 0.2, 8, dim(ROCK), dim(ROCK), 0, 16);
  const bone = dim(BONE);
  const [x, y] = iso(gx, gy, 18);
  ctx.beginPath();
  ctx.ellipse(x, y, 7.5, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = bone;
  ctx.fill();
  stroke(ctx, bone);
  shape(ctx, [[x - 4.5, y + 4], [x + 4.5, y + 4], [x + 3.5, y + 9], [x - 3.5, y + 9]], bone); // (its jaw)
  for (const dx of [-2.8, 2.8]) {
    ellipse(ctx, x + dx, y + 0.5, 2, 2.2, dim(SOCKET));
    if (on) {
      ellipse(ctx, x + dx, y + 0.8, 1.1, 1.1, lit(EYE));
      light([x + dx, y + 0.8], 6, alpha(PALETTE.lights, 0.5));
    }
  }
  for (const dx of [-2, 0, 2]) beam(ctx, [x + dx, y + 5.5], [x + dx, y + 8], 0.4, dim('#8f877a')); // (its teeth)
}
/** Barrels on the quay at the back left: two stood, one on them. */
function barrels(ctx) {
  const [gx, gy] = [-1.2, -1.15];
  for (const [dx, dy, z] of [[0, 0, 3], [0.22, 0.06, 3], [0.1, 0.02, 10]]) {
    drum(ctx, gx + dx, gy + dy, 0.1, 7, dim('#9a6a3c'), dim('#b9844e'), z);
    drum(ctx, gx + dx, gy + dy, 0.102, 1, dim('#4a4440'), null, z + 2); // (a hoop)
  }
}
/** The black flag at the back, its pole top px high. */
function flag(ctx) {
  const [gx, gy, top] = [0.35, -1.25, 84];
  beam(ctx, iso(gx, gy, 3), iso(gx, gy, top), 1.4, dim(SPAR));
  const p = (dx, z) => iso(gx - dx, gy + dx * 0.15, z);
  shape(ctx, [p(0, top - 1), p(0.42, top - 2), p(0.4, top - 16), p(0, top - 15)], dim('#26262b'));
  const c = p(0.2, top - 8.5);
  ellipse(ctx, c[0], c[1], 2, 2, dim(CREAM));
}
/** The cannon on the pier at the front: its wheels, its barrel; firing, a flash (lit) and a puff of smoke. */
function cannon(ctx, fire) {
  const [gx, gy] = [0.62, 1.12];
  for (const dy of [-0.06, 0.06]) {
    const c = iso(gx, gy + dy, 5);
    ellipse(ctx, c[0], c[1], 2.4, 2.4, dim('#5c4630'));
  }
  beam(ctx, iso(gx - 0.12, gy, 7), iso(gx + 0.18, gy - 0.12, 10), 3.4, dim('#3e4046'));
  if (fire) {
    const m = iso(gx + 0.26, gy - 0.18, 11);
    ellipse(ctx, m[0], m[1], 3.5, 3.5, lit(FLASH));
    light(m, 9, alpha(PALETTE.lights, 0.6));
    for (let i = 0; i < 3; i++) ellipse(ctx, m[0] + 4 + i * 4, m[1] - 3 - i * 3, 3 + i * 1.5, 2.5 + i, dim(SMOKE));
  }
}

// ---------- the rig and the ship ----------

/** An A-frame at gy: its two legs up to the axle, grown to k of its height, and its brace. */
function aFrame(ctx, gy, k) {
  const top = iso(0, gy, 4 + (HUB - 4) * k);
  const steel = dim(STEEL);
  for (const s of [-1, 1]) {
    const f = iso(s * FOOT, gy, 3);
    beam(ctx, f, [f[0] + (top[0] - f[0]) * k, f[1] + (top[1] - f[1]) * k], 2.4, steel);
  }
  if (k > 0.45) beam(ctx, iso(-FOOT * 0.75, gy, 4 + (HUB - 4) * 0.25), iso(FOOT * 0.75, gy, 4 + (HUB - 4) * 0.25), 1.3, steel);
}
/** The axle across the frames, and its cap on the near frame: the model's colour once it's dressed. */
function axle(ctx, cap) {
  beam(ctx, iso(0, -LEGS, HUB), iso(0, LEGS, HUB), 3.4, dim(AXLE));
  const c = iso(0, LEGS + 0.02, HUB);
  ctx.beginPath();
  ctx.ellipse(c[0], c[1], 3.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = cap;
  ctx.fill();
  stroke(ctx, cap);
}
/** The two arms at g, a V from the axle down to the hull, and their brace. */
function arms(ctx, R, g) {
  const steel = dim(STEEL);
  const [ua, vh] = [18, along(GUNWALE, 18)];
  beam(ctx, R(0, 0, g).p, R(-ua, vh, g).p, 2.2, steel);
  beam(ctx, R(0, 0, g).p, R(ua, vh, g).p, 2.2, steel);
  beam(ctx, R(-ua * 0.5, vh * 0.5, g).p, R(ua * 0.5, vh * 0.5, g).p, 1.1, steel);
}
/** A sail on a mast at u, from v0 (its foot) up to v1, g half wide, bellied toward the bow, in bands of cols. */
function sail(ctx, R, u, vDeck, v0, v1, g, cols) {
  const spar = dim(SPAR);
  beam(ctx, R(u, vDeck, 0).p, R(u, v1 + 4, 0).p, 1.6, spar);
  beam(ctx, R(u, v1, -g - 0.04).p, R(u, v1, g + 0.04).p, 1.2, spar);
  const bel = (v) => 4 * Math.sin(((v - v1) / (v0 - v1)) * Math.PI);
  const n = cols.length;
  for (let k = 0; k < n; k++) {
    const a = v1 + ((v0 - v1) * k) / n;
    const b = v1 + ((v0 - v1) * (k + 1)) / n;
    shape(ctx, [R(u + bel(a), a, -g).p, R(u + bel(a) + 1, a, 0).p, R(u + bel(a), a, g).p,
      R(u + bel(b), b, g).p, R(u + bel(b) + 1, b, 0).p, R(u + bel(b), b, -g).p], cols[k]);
  }
}
/** The stern lantern, at the top of the stern: lit (on), or its dark glass. */
function lantern(ctx, R, on) {
  const p = R(-46, -18, 0).p;
  ellipse(ctx, p[0], p[1], 1.4, 1.4, on ? lit(LANTERN) : dim('#cfc6a8'));
  if (on) light(p, 6, alpha(PALETTE.lights, 0.5));
}
/**
 * The ship turned as R has it: its far side (inside), its deck, its benches and riders (the far ones, then the masts
 * and sails, then the near ones), its near side, and, dressed, its stripe in the model's colour and its gun ports.
 * o: { band, dressed, full, seed, on, lantern }.
 */
function ship(ctx, R, o) {
  const [u0, u1] = [GUNWALE[0][0], GUNWALE[GUNWALE.length - 1][0]];
  const wid = (u) => BEAM * Math.sqrt(Math.max(0.05, 1 - ((u - (u0 + u1) / 2) / ((u1 - u0) / 2)) ** 2));
  const us = Array.from({ length: 17 }, (_, k) => u0 + ((u1 - u0) * k) / 16);
  const side = (s) => [...us.map((u) => R(u, along(GUNWALE, u), s * wid(u)).p), ...KEEL.map(([u, v]) => R(u, v, s * wid(u) * 0.45).p)];
  shape(ctx, side(-1), dim(WOOD_IN));
  const deck = [...us.map((u) => R(u, along(GUNWALE, u) - 5, -wid(u) * 0.9).p), ...[...us].reverse().map((u) => R(u, along(GUNWALE, u) - 5, wid(u) * 0.9).p)];
  shape(ctx, deck, dim(DECK));
  snowy(ctx, deck, { fill: DECK });
  // a row of benches and their riders, at g across the deck (the far, then the near), nearest the screen's front last
  const row = (g, s) => {
    const seats = ROWS.map((u, i) => ({ u, i, q: R(u, along(GUNWALE, u) - 5, g) })).sort((a, b) => a.q.gx - b.q.gx);
    for (const { u, i, q } of seats) {
      beam(ctx, R(u - 3, along(GUNWALE, u) - 6, g - 0.08).p, R(u - 3, along(GUNWALE, u) - 6, g + 0.08).p, 1.6, dim(SPAR));
      if (o.full) rider(ctx, q.p[0], q.p[1], 'pirateship', i * 2 + s, { seed: o.seed, height: RIDER });
    }
  };
  row(-0.1, 0);
  const cols = o.dressed ? [o.band, o.band, CREAM, o.band].map((c) => dim(c)) : Array(4).fill(dim(CANVAS));
  for (const u of MASTS) sail(ctx, R, u, along(GUNWALE, u) - 5, along(GUNWALE, u) + 2, -8, 0.22, cols);
  if (o.lantern) lantern(ctx, R, o.on);
  row(0.1, 1);
  shape(ctx, side(1), dim(WOOD));
  if (!o.dressed) return;
  const top = us.map((u) => R(u, along(GUNWALE, u), wid(u)).p);
  const bot = [...us].reverse().map((u) => R(u, along(GUNWALE, u) - STRIPE, wid(u) * 0.97).p);
  shape(ctx, [...top, ...bot], dim(o.band));
  line(ctx, us.map((u) => R(u, along(GUNWALE, u) - STRIPE - 1.5, wid(u) * 0.96).p), 1, dim(CREAM));
  for (const u of PORTS) {
    const v = along(GUNWALE, u) - STRIPE - 6;
    const g = wid(u) * 0.95;
    shape(ctx, [R(u - 2, v + 2, g).p, R(u + 2, v + 2, g).p, R(u + 2, v - 2, g).p, R(u - 2, v - 2, g).p], dim(PORT));
  }
}

// ---------- the whole ride ----------

/** How far it's swung (radians) at phase of its run: one swing there and back a loop. */
const swungAt = (phase) => SWING * Math.sin(((Number(phase) || 0) / META.run) * Math.PI * 2);

/**
 * Draws the ship, its footprint's middle at the origin, in zoom-1 pixels: stage (0–7, or 'open'), state ('idle',
 * 'loaded', 'run'), phase (of the run: 0 to run, one swing there and back over it), band (the model's colour;
 * SLEEP_GREY asleep), seed (its riders').
 */
function draw(ctx, { stage = 'open', state = 'idle', phase = 0, band, seed = 0 } = {}) {
  const colour = band || WHITE;
  const open = stage === 'open';
  const st = open ? 8 : clamp(Math.floor(Number(stage) || 0), 0, 7);
  const running = open && state === 'run';
  const on = open && colour !== SLEEP_GREY; // (lit: built and awake)
  const p = ((Math.round(Number(phase) || 0) % META.run) + META.run) % META.run;
  const R = swing(running ? swungAt(p) : 0);
  // the ground: earth while it's a site, a paved apron once it's open
  if (!open) patch(ctx, -1.42, -1.42, 1.42, 1.42, dim(EARTH));
  else patch(ctx, -1.45, -1.45, 1.45, 1.45, dim(APRON), 0, { fill: APRON });
  if (st === 1) patch(ctx, -1.1, -1.1, 1.1, 1.1, dim(DUG));
  if (!open) hoarding(ctx, 'back');
  if (st <= 4) materials(ctx);
  if (st === 1) footings(ctx);
  if (st >= 2) slab(ctx, colour, st);
  if (st >= 7) flag(ctx);
  if (st >= 6) barrels(ctx);
  const legK = st < 3 ? 0 : st === 3 ? 0.5 : 1;
  if (legK) aFrame(ctx, -LEGS, legK);
  if (st >= 4) axle(ctx, dim(st >= 6 ? colour : AXLE));
  if (st >= 5) {
    arms(ctx, R, -ARM);
    ship(ctx, R, { band: colour, dressed: st >= 6, full: open && state !== 'idle', seed, on, lantern: st >= 7 });
    arms(ctx, R, ARM);
    beam(ctx, iso(0, -ARM, HUB), iso(0, ARM, HUB), 3, dim(AXLE));
  }
  if (legK) aFrame(ctx, LEGS, legK);
  if (st >= 6) skull(ctx, on);
  if (st >= 7) cannon(ctx, running && on && FIRES.includes(p));
  if (st === 3) scaffold(ctx, 46);
  if (st === 4) crane(ctx);
  if (!open) {
    if (st < 7) hoarding(ctx, 'front');
    sign(ctx, colour);
  } else entrance(ctx, colour);
}

export { META, draw };
