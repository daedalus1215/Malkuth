// The zone sets: what an agent is on a block zoned residential, commercial, harbor or civic (zones.js) in place of a
// tower, each set its own module (homes.js, …) handing zoneSet its five kinds. Each is drawn, measured and shadowed
// the way the works are (works.js): from its corner, inside a tower's footprint (skyline.js FOOT), growing on the
// towers' curve (tower.js storeysFor, works.js growth), in the field guide's ink, dimmed and greyed asleep, its windows
// lit after dark as its agent is. skyline.js puts its harness's sign on the face it says and its beacon on its top.
// And the pieces the sets share: windows lit one by one, a pitched roof, a mansard, a chimney, a tree, a lawn, a hedge.
import { iso, hash2, poly, ellipse, faceCols, quadOnY, quadOnX, castShadow, shade } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK, mix } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { growth } from './works.js';

/** A colour as this building shows it: greyed asleep, dimmed with the dusk. */
const paint = (P, c) => dim(P.tone(c));

/**
 * A set over its kinds, { name: { title, draw(ctx, x, y, P), top(g), shadows(g) } } (as works.js WORKS): its names,
 * whether a kind is one of its, drawing one, how high it reaches and its shadows, and each one's title.
 */
function zoneSet(KINDS) {
  const NAMES = Object.keys(KINDS);
  const first = KINDS[NAMES[0]];
  const has = (kind) => Object.hasOwn(KINDS, kind || '');
  const of = (kind) => KINDS[kind] || first;
  /**
   * One with its corner at (x, y): kind, n (storeysFor's), accent (its band's colour), seed, lit (how many of its
   * windows are lit after dark, 0–1), asleep, busy, vs (its agent's state), t. { top, beacon, face, faceZ }.
   */
  function draw(ctx, { x, y, kind, n, accent = '#f6c343', seed = 0, lit = 0.3, asleep = false, busy = false, vs = 'idle', t = 0 }) {
    const P = {
      g: growth(n), accent, seed, lit, asleep, busy, t, vs,
      tone: asleep ? (c) => mix(c, '#7d838d', 0.55) : (c) => c,
      life: asleep || vs === 'rested' ? 0 : busy ? 1 : vs === 'idle' ? 0.18 : 0.4, // (at work, all of it; done or wanting you, some; idle, a little; done with, none)
    };
    return of(kind).draw(ctx, x, y, P);
  }
  const top = (kind, n) => of(kind).top(growth(n));
  function shadow(ctx, kind, x, y, n, a) {
    for (const [sx, sy, w, d, h] of of(kind).shadows(growth(n))) castShadow(ctx, x + sx, y + sy, w, d, h, a);
  }
  const titles = Object.fromEntries(NAMES.map((k) => [k, KINDS[k].title]));
  return { KINDS, NAMES, has, draw, top, shadow, titles };
}

// ---------- the pieces ----------

/** Storeys from lo to hi, g of the way, whole. */
const storeys = (lo, hi, g) => Math.round(lo + (hi - lo) * g);

/** Window i's glass: lit after dark as its agent is (by the window), dark glass after dark otherwise, sky by day. */
function pane(P, i) {
  if (P.asleep) return dim(P.tone('#5b6470'));
  if (DARK > 0.3) return hash2(i, P.seed) < P.lit ? '#ffd98a' : dim('#3c4656', 0.4);
  return dim('#a9cfe6');
}
/** A row of k windows on the face toward +y (at y), u0 to u1 along x, z0 to z1; i0: the first's number (which are lit). */
function windowsY(ctx, P, y, u0, u1, k, z0, z1, i0 = 0, gap = 0.36) {
  const cw = (u1 - u0) / k;
  for (let i = 0; i < k; i++) quadOnY(ctx, y, u0 + (i + gap / 2) * cw, u0 + (i + 1 - gap / 2) * cw, z0, z1, pane(P, i0 + i));
}
/** And on the face toward +x (at x), v0 to v1 along y. */
function windowsX(ctx, P, x, v0, v1, k, z0, z1, i0 = 0, gap = 0.36) {
  const cw = (v1 - v0) / k;
  for (let i = 0; i < k; i++) quadOnX(ctx, x, v0 + (i + gap / 2) * cw, v0 + (i + 1 - gap / 2) * cw, z0, z1, pane(P, i0 + i));
}
/**
 * The windows of a block fp ([x0, y0, x1, y1]) on both faces you see, storeys s0..s1 (each h high, the first from z0),
 * kY across the +y face and kX across the +x; each window wh of its storey's height, from its sill at sill.
 */
function storeyWindows(ctx, P, fp, { z0 = 0, s0 = 0, s1, h, kY, kX, wh = 0.5, sill = 0.25, inset = 0.06 }) {
  for (let s = s0; s < s1; s++) {
    const z = z0 + s * h;
    windowsY(ctx, P, fp[3], fp[0] + inset, fp[2] - inset, kY, z + h * sill, z + h * (sill + wh), s * 31);
    windowsX(ctx, P, fp[2], fp[1] + inset, fp[3] - inset, kX, z + h * sill, z + h * (sill + wh), s * 31 + 17);
  }
}

/** A door on the +y face (at y), u0 to u1 along x, hh high, in col. */
const doorY = (ctx, y, u0, u1, hh, col) => quadOnY(ctx, y, u0, u1, 0, hh, col);

/**
 * A pitched roof over block fp at height h, rising r to its ridge, along x (its gable toward +x) or along y (toward
 * +y); in roof, its gable end in the wall's colour. o: how far it overhangs. Returns the ridge's height.
 */
function gable(ctx, fp, h, r, roof, wall, along = 'x', o = 0.04) {
  const [x0, y0, x1, y1] = [fp[0] - o, fp[1] - o, fp[2] + o, fp[3] + o];
  const R = faceCols(roof), W = faceCols(wall);
  if (along === 'x') {
    const ym = (fp[1] + fp[3]) / 2;
    inkPoly(ctx, [iso(x0, y0, h), iso(x1, y0, h), iso(x1, ym, h + r), iso(x0, ym, h + r)], R.top);
    inkPoly(ctx, [iso(fp[2], fp[1], h), iso(fp[2], fp[3], h), iso(fp[2], ym, h + r)], W.right);
    inkPoly(ctx, [iso(x0, y1, h), iso(x1, y1, h), iso(x1, ym, h + r), iso(x0, ym, h + r)], R.left);
  } else {
    const xm = (fp[0] + fp[2]) / 2;
    inkPoly(ctx, [iso(x0, y0, h), iso(x0, y1, h), iso(xm, y1, h + r), iso(xm, y0, h + r)], R.top);
    inkPoly(ctx, [iso(fp[0], fp[3], h), iso(fp[2], fp[3], h), iso(xm, fp[3], h + r)], W.left);
    inkPoly(ctx, [iso(x1, y0, h), iso(x1, y1, h), iso(xm, y1, h + r), iso(xm, y0, h + r)], R.right);
  }
  return h + r;
}

/** A mansard over block fp at h: steep slate sides r high, in to a flat top inset in; dormers (k a face) in its sides. */
function mansard(ctx, P, fp, h, r, roof, k = 3, inset = 0.14) {
  const [x0, y0, x1, y1] = fp;
  const C = faceCols(roof);
  const top = [x0 + inset, y0 + inset, x1 - inset, y1 - inset];
  inkPoly(ctx, [iso(x0, y1, h), iso(x1, y1, h), iso(top[2], top[3], h + r), iso(top[0], top[3], h + r)], C.left);
  inkPoly(ctx, [iso(x1, y0, h), iso(x1, y1, h), iso(top[2], top[3], h + r), iso(top[2], top[1], h + r)], C.right);
  poly(ctx, [iso(top[0], top[1], h + r), iso(top[2], top[1], h + r), iso(top[2], top[3], h + r), iso(top[0], top[3], h + r)], shade(roof, 0.9));
  stroke(ctx, roof, 0.6);
  const mid = (a, b) => (a + b) / 2;
  const yd = mid(y1, top[3]), xd = mid(x1, top[2]);
  const cw = (x1 - x0 - 0.2) / k, ch = (y1 - y0 - 0.2) / k;
  for (let i = 0; i < k; i++) {
    const u = x0 + 0.1 + (i + 0.5) * cw, v = y0 + 0.1 + (i + 0.5) * ch;
    box(ctx, u - 0.06, yd - 0.04, 0.12, 0.08, r * 0.55, faceCols(paint(P, '#ece6da')), h + r * 0.2);
    quadOnY(ctx, yd + 0.04, u - 0.04, u + 0.04, h + r * 0.28, h + r * 0.62, pane(P, 900 + i));
    box(ctx, xd - 0.04, v - 0.06, 0.08, 0.12, r * 0.55, faceCols(paint(P, '#ece6da')), h + r * 0.2);
    quadOnX(ctx, xd + 0.04, v - 0.04, v + 0.04, h + r * 0.28, h + r * 0.62, pane(P, 950 + i));
  }
  return h + r;
}

/** A chimney stack at (gx, gy) from z up hh, in col, its pots on top. Returns its top on the screen. */
function chimney(ctx, gx, gy, z, hh, col, w = 0.1) {
  box(ctx, gx - w / 2, gy - w / 2, w, w, hh, faceCols(col), z);
  const [px, py] = iso(gx, gy, z + hh);
  ctx.fillStyle = shade(col, 0.55);
  ctx.fillRect(px - 2, py - 3, 1.6, 3);
  ctx.fillRect(px + 0.6, py - 3, 1.6, 3);
  return [px, py - 3];
}

/** A tree at (gx, gy), s its size (1: a street tree's), in leaf (or bare, after dark only dim). */
function tree(ctx, P, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = paint(P, '#6b4f3a');
  ctx.fillRect(x - 1, y - 9 * s, 2, 9 * s);
  const leaf = paint(P, hash2(gx * 7, gy * 13) > 0.5 ? '#5f8f4e' : '#6f9c55');
  ellipse(ctx, x, y - 13 * s, 7 * s, 6 * s, leaf);
  ellipse(ctx, x - 2.4 * s, y - 15 * s, 3.4 * s, 2.8 * s, shade(leaf, 1.12));
  stroke(ctx, leaf, 0.5);
}

/** A lawn over [x0, y0, x1, y1], flat on the ground. */
function lawn(ctx, P, x0, y0, x1, y1, col = '#8fb36a') {
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], paint(P, col));
}
/** Paving over [x0, y0, x1, y1]. */
const paving = (ctx, P, x0, y0, x1, y1) => lawn(ctx, P, x0, y0, x1, y1, '#cfcac0');

/** A hedge along y = gy from x0 to x1 (or along x = gx, from y0 to y1: face 'x'), hh high. */
function hedge(ctx, P, face, at, a0, a1, hh = 4, w = 0.07) {
  const C = faceCols(paint(P, '#4f7d43'));
  if (face === 'y') box(ctx, a0, at - w, a1 - a0, w, hh, C);
  else box(ctx, at - w, a0, w, a1 - a0, hh, C);
}

/** The middle of block fp's top, at h, on the screen: where its beacon goes. */
const topOf = (fp, h) => iso((fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2, h);

export { zoneSet, paint, storeys, pane, windowsY, windowsX, storeyWindows, doorY, gable, mansard, chimney, tree, lawn, paving, hedge, topOf };
