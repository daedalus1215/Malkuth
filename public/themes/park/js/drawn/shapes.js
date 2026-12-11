// The park buildings' shapes, drawn (Field guide): what the kiosk, the bandstand, the food court, the restrooms, the
// photo stand, the fountain and the maze are made of, beside arcade.js's boxes and balls. Not a subject (it isn't in
// drawn/index.js), as arcade.js and riders.js aren't.
//
// The round things are turned (lathe): a profile turned round an upright axis, in stripes of its colours running up
// it, each face lit as a box's are (its top the lightest, down its left a shade, down its right the darkest), the
// faces turned from you left out, outlined round its silhouette and between its stripes. A cone (a turret's roof, the
// bandstand's, a parasol), a drum (a turret, a pillar, a basin), an onion dome are each one. Map points (x, y) are in
// squares from the subject's middle and z in pixels up (arcade.js's ZU to a Blender model's unit), as everywhere in
// drawn/.
import { iso, shade, faceCols, ellipse } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { stroke, inkPoly, box } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { greensOf, crownSnow } from './tree.js';

/** How a face whose outward normal is (nx, ny, nz) on the map is lit: 1 its top, 0.84 toward +y, 0.66 toward +x. */
function litBy(nx, ny, nz) {
  const h = Math.hypot(nx, ny) || 1;
  const side = 0.75 + 0.09 * (ny / h) - 0.09 * (nx / h);
  const up = Math.max(0, Math.min(1, nz));
  return up + (1 - up) * side;
}

/** The convex hull of screen points pts, round it (its silhouette, for what's convex). */
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return [...lo.slice(0, -1), ...hi.slice(0, -1)];
}

/** Strokes round closed path pts with the line for fill (k: its width). */
function ring(ctx, pts, fill, k = 1) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const q of pts.slice(1)) ctx.lineTo(q[0], q[1]);
  ctx.closePath();
  stroke(ctx, fill, k);
}

/**
 * A solid turned round an upright axis at (x, y), from z0 pixels up: prof is its profile, [[r (squares out), z
 * (pixels over z0)], ...] from its foot up; n faces round, the first at angle a0 (radians round from +x on the map);
 * cols, its stripes' colours ('#rrggbb', through dim()), one a face round in turn. Its faces turned from you are left
 * out, the rest drawn far first; its top, where its profile ends with r > 0, a lid in the first colour. Outlined
 * round its silhouette, and between its stripes where there's more than one colour (lines: false, not). Returns its
 * silhouette's points, for its snow (snowTop).
 */
function lathe(ctx, x, y, z0, prof, cols, { n = 12, a0 = 0, lines = true } = {}) {
  const P = (a, r, z) => iso(x + r * Math.cos(a), y + r * Math.sin(a), z0 + z);
  const faces = [];
  for (let k = 0; k < n; k++) {
    const [a, b] = [a0 + (k / n) * Math.PI * 2, a0 + ((k + 1) / n) * Math.PI * 2];
    const m = (a + b) / 2;
    for (let j = 0; j + 1 < prof.length; j++) {
      const [[r0, h0], [r1, h1]] = [prof[j], prof[j + 1]];
      // its normal: out round m, tipped up as the profile leans in (dr over dz, z in squares: ZU's 40 to one)
      const dr = r1 - r0, dz = (h1 - h0) / 40;
      const len = Math.hypot(dr, dz) || 1;
      const [nh, nz] = [dz / len, -dr / len];
      const pts = [P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1)];
      // (turned from you, left out: the camera looks down from +x +y, 30 degrees up)
      if ((Math.cos(m) + Math.sin(m)) * nh * 0.612 + nz * 0.5 < -1e-6) continue;
      const col = cols[k % cols.length];
      faces.push({ pts, d: Math.cos(m) * Math.max(r0, r1) + Math.sin(m) * Math.max(r0, r1) + (h0 + h1) / 80, fill: shade(dim(col), litBy(Math.cos(m) * nh, Math.sin(m) * nh, nz)), k });
    }
  }
  faces.sort((p, q) => p.d - q.d);
  for (const f of faces) {
    ctx.beginPath();
    ctx.moveTo(f.pts[0][0], f.pts[0][1]);
    for (const q of f.pts.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    ctx.lineWidth = 0.35; // (its own colour over the seams between its faces)
    ctx.strokeStyle = f.fill;
    ctx.stroke();
  }
  const [rTop, zTop] = prof[prof.length - 1];
  const lid = rTop > 0.004 ? Array.from({ length: n }, (_, k) => P(a0 + (k / n) * Math.PI * 2, rTop, zTop)) : null;
  if (lid) {
    ctx.beginPath();
    ctx.moveTo(lid[0][0], lid[0][1]);
    for (const q of lid.slice(1)) ctx.lineTo(q[0], q[1]);
    ctx.closePath();
    ctx.fillStyle = dim(cols[0]);
    ctx.fill();
  }
  const ink = shade(dim(cols[0]), 0.84);
  if (lines && cols.length > 1) { // (between its stripes, down its faces toward you)
    ctx.beginPath();
    for (const f of faces) {
      if (f.k % cols.length) continue;
      ctx.moveTo(f.pts[0][0], f.pts[0][1]);
      ctx.lineTo(f.pts[3][0], f.pts[3][1]);
    }
    stroke(ctx, ink, 0.55);
  }
  const all = [];
  for (let k = 0; k < 24; k++) for (const [r, z] of prof) all.push(P(a0 + (k / 24) * Math.PI * 2, r, z));
  const out = hull(all);
  ring(ctx, out, ink);
  if (lid) ring(ctx, lid, ink, 0.7);
  return out;
}

/** A cone, r squares across its foot at z0 pixels, its tip at z1, in stripes of cols (n faces round). */
const cone = (ctx, x, y, r, z0, z1, cols, o = {}) => lathe(ctx, x, y, z0, [[r, 0], [0, z1 - z0]], cols, o);
/** A drum (round, or n-sided), r squares across, from z0 up to z1, coloured c, lidded. */
const drum = (ctx, x, y, r, z0, z1, c, o = {}) => lathe(ctx, x, y, z0, [[r, 0], [r, z1 - z0]], [c], o);

/**
 * Snow on a turned roof's upper part, as its silhouette from depth of the way down (0 its tip, 1 its foot): the
 * roof's tip (x, y, z1) and its foot's ring r across at z0. face: snowy()'s marks for it (its fill; model: kept bare).
 */
function snowCone(ctx, x, y, r, z0, z1, face = {}, depth = 0.6) {
  const [rr, zz] = [r * depth, z1 - (z1 - z0) * depth];
  const a = (k) => -Math.PI * 0.75 + (k / 16) * Math.PI * 2; // (from its back, round its right, to its front)
  const pts = Array.from({ length: 17 }, (_, k) => iso(x + rr * Math.cos(a(k)), y + rr * Math.sin(a(k)), zz));
  const tip = iso(x, y, z1);
  if (!snowy(ctx, hull([...pts, tip]), face)) return false;
  // (its slope down to the right in shade, as the roof under it is, so it keeps its point)
  ctx.save();
  ctx.globalAlpha *= 0.13;
  inkPoly(ctx, [tip, ...pts.slice(0, 9)], '#3c4a64', '#3c4a64', 0.001);
  ctx.restore();
  return true;
}

/** A flat n-sided ring of points r across at z (an octagon's top: a slab's, to snow on). */
const around = (x, y, r, z, n = 8, a0 = 0) => Array.from({ length: n }, (_, k) => iso(x + r * Math.cos(a0 + (k / n) * Math.PI * 2), y + r * Math.sin(a0 + (k / n) * Math.PI * 2), z));

/**
 * A little shrub at (x, y) on the map, z up, r pixels across: a clump of the season's leaves, unlined (as the bush
 * is), flowers on it in spring (blossom) and summer (bloom), turning in autumn, an evergreen's needles under its snow in
 * winter.
 */
function shrub(ctx, x, y, z, r, { bloom = '#f24d73', seed = 0, season } = {}) {
  const winter = season === 'winter';
  const cs = greensOf(winter ? 'needle' : 'leaf', season);
  const [p, q] = iso(x, y, z + r * 0.6);
  ellipse(ctx, p + r * 0.1, q + r * 0.06, r, r * 0.78, dim(cs[0]));
  ellipse(ctx, p - r * 0.12, q - r * 0.1, r * 0.8, r * 0.62, dim(cs[Math.floor((cs.length - 1) / 2)]));
  ellipse(ctx, p - r * 0.36, q - r * 0.34, r * 0.36, r * 0.26, dim(cs[cs.length - 1]));
  const blooms = season === 'spring' ? greensOf('blossom', season) : season === 'summer' ? [bloom] : null;
  if (blooms) {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + seed;
      ellipse(ctx, p + Math.cos(a) * r * 0.5, q + Math.sin(a) * r * 0.36 - r * 0.1, r * 0.2, r * 0.18, dim(blooms[i % blooms.length]));
    }
  }
  crownSnow(ctx, p - r * 0.05, q - r * 0.05, r * 0.85, r * 0.66, seed);
}

/** A tub (a stone pot) at (x, y), r squares across, h pixels high, a shrub in it (shrub's options, o). */
function tub(ctx, x, y, r, h, c, o = {}) {
  drum(ctx, x, y, r, 0, h, c, { n: 8, a0: Math.PI / 8 });
  shrub(ctx, x, y, h, r * 34, o);
}

/**
 * A pane on the face of a wall (a window, a door, a sign): on the face toward +x at x (face 'x'), or toward +y at y
 * (face 'y'); u its middle along the wall, w squares wide, z0 to z1 up; arched: a round top over it. Outlined.
 */
function pane(ctx, face, at, u, w, z0, z1, fill, { arched = false, ink = fill, k = 0.6 } = {}) {
  const on = (v, z) => (face === 'x' ? iso(at, v, z) : iso(v, at, z));
  const pts = [on(u - w / 2, z0), on(u + w / 2, z0)];
  if (arched) for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; pts.push(on(u + (w / 2) * Math.cos(a), z1 + (w / 2) * 40 * Math.sin(a))); }
  else pts.push(on(u + w / 2, z1), on(u - w / 2, z1));
  inkPoly(ctx, pts, fill, ink, k);
}

/** A ball, r pixels across, at screen point p in fill (already dimmed or lit), outlined. */
function bead(ctx, p, r, fill) {
  ctx.beginPath();
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (r >= 1.2) stroke(ctx, fill, 0.6);
}

/** A flat box's colours, in c (through dim()). */
const flat = (c, top = 1, left = 0.84, right = 0.66) => faceCols(dim(c), top, left, right);

/** A slab from (x0, y0) to (x1, y1) on the map, h pixels high from z: ink.js's box, in c. */
const slab = (ctx, x0, y0, x1, y1, h, c, z = 0) => box(ctx, x0, y0, x1 - x0, y1 - y0, h, typeof c === 'string' ? flat(c) : c, z);

export { litBy, hull, ring, lathe, cone, drum, snowCone, around, shrub, tub, pane, bead, flat, slab };
