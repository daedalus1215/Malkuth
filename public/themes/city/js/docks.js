// The docks: what an agent is on a block zoned harbor (zones.js) in place of a tower (skyline.js), or anywhere it's
// chosen for one (Change look). Each stands on its own stretch of quay, its basin of water in front. Five kinds, each its
// own (sets.js draws and measures them as the works are):
//   a dock warehouse: brick floors of loading doors one over another, a hoist's jib at the top, a barge alongside;
//   a container crane: its portal over the quay, its boom out over a ship, the boxes stacked behind it;
//   a ferry terminal: a glazed hall under a curved roof, its gangway down to the ferry at the berth;
//   a lighthouse: a banded tower on the end of its mole, its lantern, the keeper's cottage at its foot;
//   a dry dock: a ship up on blocks in its dock, a gantry over it, the shipyard's shed beside.
// Each grows with the tokens its agent's used, on the towers' curve: the warehouse two storeys to six, the crane and
// the gantry and the lighthouse up toward the skyline (each under the tallest tower), the terminal and its ferry bigger.
// While its agent works the docks are busy: the jib and the crane's trolley swing boxes, the ferry's funnel smokes, the
// lighthouse's beam turns (after dark), sparks fly in the dry dock; the water ripples always.
import { iso, hash2, poly, ellipse, glow, faceCols, quadOnY, quadOnX, shade } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { container, CONTAINERS, drum, smoke, riseTo } from './works.js';
import { zoneSet, paint, storeys, pane, windowsY, windowsX, doorY, paving, topOf } from './sets.js';

const S = 11; // (a storey, in pixels: a tower's)
const QUAY = 1.22; // (where the quay's edge is, from the corner along y: the water beyond it)

/** A line in col from a to b ([gx, gy, z] each). */
function line(ctx, a, b, col, k = 1) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  stroke(ctx, col, k);
}

/** The quay and its basin across the front, from y0 (the quay's back) to QUAY (its edge), the water to y1; bollards. */
function quay(ctx, P, x, y, y0 = 1.0, y1 = 1.78) {
  const water = paint(P, DARK > 0.5 ? '#26465e' : '#4f86ab');
  poly(ctx, [iso(x + 0.04, y + QUAY), iso(x + 1.76, y + QUAY), iso(x + 1.76, y + y1), iso(x + 0.04, y + y1)], water);
  for (let i = 0; i < 6; i++) { // (its ripples)
    const ph = (P.t * 0.08 + i / 6 + (P.seed % 7) / 7) % 1;
    const [rx, ry] = iso(x + 0.2 + ((i * 0.37) % 1.4), y + QUAY + 0.1 + ph * (y1 - QUAY - 0.15));
    ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`;
    ctx.fillRect(rx - 4, ry, 8, 0.8);
  }
  paving(ctx, P, x + 0.04, y + y0, x + 1.76, y + QUAY);
  quadOnY(ctx, y + QUAY, x + 0.04, x + 1.76, -3, 0, paint(P, '#8f8a80')); // (its stone edge)
  for (const u of [0.25, 0.85, 1.45]) {
    const [bx, by] = iso(x + u, y + QUAY - 0.04);
    ctx.fillStyle = paint(P, '#2e3440');
    ctx.fillRect(bx - 1.2, by - 3, 2.4, 3);
  }
}

/** A hull at (gx, gy), w long along x and d wide, its deck at z over its waterline (wz), in col; returns its deck's corner. */
function hull(ctx, P, gx, gy, w, d, z, col, wz = 0) {
  const C = faceCols(paint(P, col));
  inkPoly(ctx, [iso(gx, gy + d, wz), iso(gx + w - 0.15, gy + d, wz), iso(gx + w, gy + d / 2, z), iso(gx + w - 0.15, gy + d, z), iso(gx, gy + d, z)], C.left);
  inkPoly(ctx, [iso(gx, gy, z), iso(gx + w - 0.15, gy, z), iso(gx + w, gy + d / 2, z), iso(gx + w - 0.15, gy + d, z), iso(gx, gy + d, z)], paint(P, '#b9a68a'));
  quadOnY(ctx, gy + d, gx, gx + w - 0.15, wz, wz + 1.5, paint(P, '#9a3a30')); // (its boot topping)
  return [gx, gy];
}

// ---------- the dock warehouse ----------

const wareH = (g) => storeys(2, 6, g) * S;
function warehouse(ctx, x, y, P) {
  const h = wareH(P.g);
  const s1 = h / S;
  const fp = [x + 0.1, y + 0.08, x + 1.7, y + 1.0];
  const brick = paint(P, '#9c5a43');
  quay(ctx, P, x, y);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(brick));
  const doors = [fp[0] + 0.5, fp[0] + 1.1];
  for (let s = 0; s < s1; s++) {
    const z = s * S;
    windowsY(ctx, P, fp[3], fp[0] + 0.06, doors[0] - 0.1, 2, z + 3, z + 8, s * 31, 0.4);
    windowsY(ctx, P, fp[3], doors[0] + 0.24, doors[1] - 0.1, 2, z + 3, z + 8, s * 31 + 4, 0.4);
    windowsY(ctx, P, fp[3], doors[1] + 0.24, fp[2] - 0.06, 1, z + 3, z + 8, s * 31 + 8, 0.4);
    windowsX(ctx, P, fp[2], fp[1] + 0.08, fp[3] - 0.08, 3, z + 3, z + 8, s * 31 + 11, 0.4);
    for (const u of doors) quadOnY(ctx, fp[3], u, u + 0.14, z + 1, z + 9, paint(P, '#4a3a2e')); // (its loading doors, one over another)
  }
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 3, bandCols(paint(P, P.accent)), h - 1);
  poly(ctx, [iso(fp[0], fp[1], h + 2), iso(fp[2], fp[1], h + 2), iso(fp[2], fp[3], h + 2), iso(fp[0], fp[3], h + 2)], paint(P, '#6d7480'));
  // the hoist's jib over the doors, its load going up and down while its agent works
  const jx = doors[0] + 0.07;
  box(ctx, jx - 0.05, fp[3] - 0.04, 0.1, 0.36, 2, faceCols(paint(P, '#3a3f47')), h - 4);
  const lift = P.life > 0.5 ? (Math.sin(P.t * 0.7 + P.seed) + 1) / 2 : 0.3;
  const lz = 4 + lift * (h - 16);
  line(ctx, [jx, fp[3] + 0.28, h - 4], [jx, fp[3] + 0.28, lz + 5], paint(P, '#2e3440'), 0.5);
  box(ctx, jx - 0.07, fp[3] + 0.21, 0.14, 0.14, 5, faceCols(paint(P, '#b58a5a')), lz); // (a crate)
  hull(ctx, P, x + 0.25, y + 1.36, 1.2, 0.26, 3, '#3d4a5a'); // (a barge alongside)
  for (let i = 0; i < 3; i++) box(ctx, x + 0.4 + i * 0.3, y + 1.4, 0.22, 0.18, 4, faceCols(paint(P, '#b58a5a')), 3);
  const [bx, by] = topOf(fp, h + 2);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.max(h - 6, 14) };
}

// ---------- the container crane ----------

const craneH = (g) => riseTo(46, g * 0.62);
function crane(ctx, x, y, P) {
  const H = craneH(P.g);
  quay(ctx, P, x, y);
  // the boxes stacked behind the quay, higher as it grows
  const tall = (i) => 1 + Math.floor(hash2(i * 13 + 1, P.seed) * (1 + 3 * P.g));
  const colourOf = (i, k) => paint(P, CONTAINERS[Math.floor(hash2(i * 7 + k, P.seed + 3) * CONTAINERS.length)]);
  for (let i = 0; i < 6; i++) {
    const cx = x + 0.12 + (i % 3) * 0.54, cy = y + 0.1 + Math.floor(i / 3) * 0.36;
    for (let k = 0; k < tall(i); k++) container(ctx, cx, cy, 0.48, 0.26, k * 8, colourOf(i, k));
  }
  // the ship at the berth, its deck stacked with boxes
  hull(ctx, P, x + 0.1, y + 1.34, 1.6, 0.38, 6, '#2f4f6f');
  for (let i = 0; i < 4; i++) for (let k = 0; k < 1 + (i % 2); k++) container(ctx, x + 0.2 + i * 0.32, y + 1.4, 0.28, 0.24, 6 + k * 8, colourOf(20 + i, k));
  // its portal: legs either side of the quay track, the boom out over the ship
  const yel = paint(P, '#e0a526'), C = faceCols(yel);
  const legs = [[x + 0.3, y + 0.92], [x + 0.3, y + 1.18], [x + 1.5, y + 0.92], [x + 1.5, y + 1.18]];
  for (const [lx, ly] of legs) line(ctx, [lx, ly, 0], [lx, ly, H], yel, 2.2);
  line(ctx, [x + 0.3, y + 0.92, H], [x + 1.5, y + 0.92, H], yel, 2);
  line(ctx, [x + 0.3, y + 1.18, H], [x + 1.5, y + 1.18, H], yel, 2);
  box(ctx, x + 0.75, y + 0.6, 0.3, 1.25, 4, C, H); // (its boom, from the back stay out over the water)
  box(ctx, x + 0.78, y + 0.62, 0.24, 0.24, 9, faceCols(paint(P, '#d6dbe0')), H + 4); // (its machinery house)
  line(ctx, [x + 0.9, y + 0.75, H + 13], [x + 0.9, y + 1.8, H + 4], yel, 0.8); // (its stays)
  line(ctx, [x + 0.9, y + 0.75, H + 13], [x + 0.9, y + 0.6, H + 4], yel, 0.8);
  // the trolley along the boom, its box on its ropes: swinging out and down at work
  const k = P.life > 0.5 ? (Math.sin(P.t * 0.35 + P.seed) + 1) / 2 : 0.3;
  const ty = y + 0.75 + k * 0.95, lz = P.life > 0.5 ? 14 + (1 - Math.abs(Math.sin(P.t * 0.7 + P.seed))) * (H - 30) : H - 16;
  box(ctx, x + 0.78, ty - 0.06, 0.24, 0.12, 3, faceCols(paint(P, '#3a3f47')), H - 3);
  line(ctx, [x + 0.9, ty, H - 3], [x + 0.9, ty, lz + 8], paint(P, '#2e3440'), 0.6);
  container(ctx, x + 0.76, ty - 0.12, 0.28, 0.24, lz, colourOf(30, 0));
  const [cx0, cy0] = iso(x + 0.9, y + 0.74, H + 13);
  return { top: cy0, beacon: [cx0, cy0 - 2], face: [x + 0.78, y + 0.62, x + 1.02, y + 0.86], faceZ: H + 11 };
}

// ---------- the ferry terminal ----------

const termS = (g) => storeys(1, 3, g);
const termH = (g) => termS(g) * 13 + 10;
function ferry(ctx, x, y, P) {
  const s1 = termS(P.g), h = s1 * 13;
  const fp = [x + 0.12, y + 0.12, x + 1.68, y + 0.92];
  quay(ctx, P, x, y, 0.92);
  // the hall: glazed, under its curved roof
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(paint(P, '#d2d9e0')));
  for (let s = 0; s < s1; s++) {
    quadOnY(ctx, fp[3], fp[0] + 0.05, fp[2] - 0.05, s * 13 + 2, s * 13 + 11, pane(P, s) === '#ffd98a' || DARK > 0.3 ? '#ffe4a8' : paint(P, '#bcdcef'));
    quadOnX(ctx, fp[2], fp[1] + 0.05, fp[3] - 0.05, s * 13 + 2, s * 13 + 11, DARK > 0.3 ? '#ffe4a8' : paint(P, '#a9cfe6'));
  }
  const R = faceCols(paint(P, '#c7ccd2'));
  const arc = (u) => h + Math.sin(u * Math.PI) * 10;
  const n = 10, pts = [], back = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, gx = fp[0] - 0.04 + u * (fp[2] - fp[0] + 0.08);
    pts.push(iso(gx, fp[3] + 0.04, arc(u)));
    back.push(iso(gx, fp[1] - 0.04, arc(u)));
  }
  inkPoly(ctx, [...back, ...pts.slice().reverse()], R.top);
  inkPoly(ctx, [iso(fp[0] - 0.04, fp[3] + 0.04, h), ...pts, iso(fp[2] + 0.04, fp[3] + 0.04, h)], R.left);
  quadOnY(ctx, fp[3] + 0.05, fp[0] + 0.3, fp[0] + 0.9, h - 5, h - 1, paint(P, P.accent)); // (its name)
  doorY(ctx, fp[3], fp[0] + 1.04, fp[0] + 1.2, 9, paint(P, '#3a3f47'));
  // the ferry at the berth, bigger as it grows; its funnel smoking while its agent works
  const L = 1.0 + 0.5 * P.g, bob = Math.sin(P.t * 0.8 + P.seed) * 0.6;
  hull(ctx, P, x + 0.12, y + 1.34, L, 0.36, 7 + bob, '#f4f1ea', bob);
  box(ctx, x + 0.3, y + 1.4, L * 0.6, 0.24, 7, faceCols(paint(P, '#f4f1ea')), 7 + bob);
  windowsY(ctx, P, y + 1.64, x + 0.34, x + 0.26 + L * 0.6, 6, 9 + bob, 12 + bob, 600, 0.3);
  box(ctx, x + 0.3 + L * 0.3, y + 1.46, 0.12, 0.12, 9, faceCols(paint(P, P.accent)), 14 + bob);
  const [fx, fy] = iso(x + 0.36 + L * 0.3, y + 1.52, 23 + bob);
  smoke(ctx, fx, fy, P.t, P.seed, P.life * 0.6, { size: 2.6, rise: 32, n: 5 });
  // its gangway from the hall down to the ferry's deck
  inkPoly(ctx, [iso(x + 1.2, fp[3], 8), iso(x + 1.32, fp[3], 8), iso(x + 1.32, y + 1.42, 6), iso(x + 1.2, y + 1.42, 6)], paint(P, '#9aa0a8'));
  const [bx, by] = iso((fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2, h + 10);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.max(h - 6, 8) };
}

// ---------- the lighthouse ----------

const lightH = (g) => riseTo(54, g * 0.55);
function lighthouse(ctx, x, y, P) {
  const H = lightH(P.g);
  const cx = x + 1.25, cy = y + 1.25;
  // the water round its mole, the mole's stones out to it
  const water = paint(P, DARK > 0.5 ? '#26465e' : '#4f86ab');
  poly(ctx, [iso(x + 0.04, y + 0.9), iso(x + 1.76, y + 0.04), iso(x + 1.76, y + 1.76), iso(x + 0.04, y + 1.76)], water);
  for (let i = 0; i < 6; i++) {
    const ph = (P.t * 0.08 + i / 6) % 1;
    const [rx, ry] = iso(x + 0.3 + ((i * 0.41) % 1.2), y + 1.0 + ph * 0.7);
    ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - ph)})`;
    ctx.fillRect(rx - 4, ry, 8, 0.8);
  }
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.0, y + 0.9);
  box(ctx, x + 0.5, y + 0.9, 0.4, 0.5, 3, faceCols(paint(P, '#a39d92'))); // (the mole)
  box(ctx, x + 0.9, y + 0.9, 0.7, 0.7, 4, faceCols(paint(P, '#a39d92')));
  // the keeper's cottage
  box(ctx, x + 0.14, y + 0.14, 0.62, 0.5, 12, faceCols(paint(P, '#f1ece2')));
  inkPoly(ctx, [iso(x + 0.1, y + 0.64, 12), iso(x + 0.8, y + 0.64, 12), iso(x + 0.8, y + 0.39, 22), iso(x + 0.1, y + 0.39, 22)], paint(P, '#9a3a30'));
  inkPoly(ctx, [iso(x + 0.76, y + 0.14, 12), iso(x + 0.76, y + 0.64, 12), iso(x + 0.76, y + 0.39, 22)], faceCols(paint(P, '#f1ece2')).right);
  quadOnY(ctx, y + 0.64, x + 0.24, x + 0.36, 3, 8, pane(P, 1));
  doorY(ctx, y + 0.64, x + 0.5, x + 0.6, 8, paint(P, '#2f4f6f'));
  // its tower, banded red and white, tapering to the gallery
  const r0 = 0.24, r1 = 0.15, bands = 6;
  for (let i = 0; i < bands; i++) {
    const z0 = 4 + (H - 4) * (i / bands), z1 = 4 + (H - 4) * ((i + 1) / bands);
    const rr = (z) => r0 + (r1 - r0) * ((z - 4) / (H - 4));
    drum(ctx, cx, cy, z0, z1, rr(z0), rr(z1), paint(P, i % 2 ? '#c0392b' : '#f4f1ea'), i === bands - 1 ? paint(P, '#3a3f47') : null);
  }
  // the gallery, the lantern, its cap
  drum(ctx, cx, cy, H, H + 2, r1 + 0.06, r1 + 0.06, paint(P, '#3a3f47'), paint(P, '#3a3f47'));
  const lit = !P.asleep && (DARK > 0.3 || P.life > 0.5);
  const [lx, ly] = drum(ctx, cx, cy, H + 2, H + 10, r1 - 0.02, r1 - 0.02, lit ? '#ffe9a0' : paint(P, '#bcdcef'));
  drum(ctx, cx, cy, H + 10, H + 13, r1, 0.02, paint(P, P.accent), paint(P, P.accent));
  if (lit) { // (its beam, going round)
    const a = P.t * 1.2 + P.seed;
    const [ex, ey] = iso(cx + Math.cos(a) * 1.6, cy + Math.sin(a) * 1.6, H + 6);
    ctx.beginPath();
    ctx.moveTo(lx, ly + 4);
    ctx.lineTo(ex - 6, ey);
    ctx.lineTo(ex + 6, ey);
    ctx.closePath();
    ctx.fillStyle = `rgba(255,240,180,${DARK > 0.3 ? 0.35 : 0.12})`;
    ctx.fill();
    glow(ctx, lx, ly + 4, 14 + 20 * DARK, `rgba(255,230,150,${0.25 + 0.4 * DARK})`);
  }
  const [tx, ty] = iso(cx, cy, H + 13);
  return { top: ty, beacon: [tx, ty - 2], face: [x + 0.14, y + 0.14, x + 0.76, y + 0.64], faceZ: 10 };
}

// ---------- the dry dock ----------

const gantryH = (g) => riseTo(40, g * 0.5);
function drydock(ctx, x, y, P) {
  const H = gantryH(P.g);
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  // the shipyard's shed behind
  box(ctx, x + 0.12, y + 0.08, 1.0, 0.55, 22, faceCols(paint(P, '#b5bcc4')));
  quadOnY(ctx, y + 0.63, x + 0.3, x + 0.7, 0, 16, paint(P, '#6d7480'));
  windowsX(ctx, P, x + 1.12, y + 0.14, y + 0.58, 2, 8, 16, 70, 0.3);
  quadOnY(ctx, y + 0.64, x + 0.15, x + 1.1, 18, 21, paint(P, P.accent));
  // the dock: a basin cut into the quay, stepped sides, the ship on its blocks
  const d = [x + 0.12, y + 0.7, x + 1.68, y + 1.62];
  poly(ctx, [iso(d[0], d[1]), iso(d[2], d[1]), iso(d[2], d[3]), iso(d[0], d[3])], paint(P, '#6d6a63'));
  quadOnY(ctx, d[1], d[0], d[2], -10, 0, paint(P, '#8f8a80')); // (its far wall, seen down into)
  quadOnX(ctx, d[0], d[1], d[3], -10, 0, paint(P, '#a39d92'));
  for (const u of [0.3, 0.7, 1.1]) box(ctx, x + u, y + 1.05, 0.08, 0.2, 3, faceCols(paint(P, '#8a6a4a')), -8); // (its blocks)
  const L = 1.0 + 0.3 * P.g;
  hull(ctx, P, x + 0.2, y + 0.98, L, 0.32, 10, '#8a3a32', -6);
  box(ctx, x + 0.3, y + 1.04, 0.3, 0.2, 9, faceCols(paint(P, '#f4f1ea')), 10); // (its bridge)
  // the gantry over the dock on its rails, its hook; running at work
  const yel = paint(P, '#e0a526');
  const gu = P.life > 0.5 ? x + 0.35 + (Math.sin(P.t * 0.2 + P.seed) + 1) / 2 * 0.9 : x + 0.8;
  for (const gy of [d[1] - 0.06, d[3] + 0.06]) line(ctx, [gu, gy, 0], [gu, gy, H], yel, 2);
  box(ctx, gu - 0.06, d[1] - 0.1, 0.12, d[3] - d[1] + 0.2, 4, faceCols(yel), H);
  const hz = P.life > 0.5 ? 16 + (Math.sin(P.t * 0.6) + 1) / 2 * (H - 30) : H - 14;
  line(ctx, [gu, y + 1.14, H], [gu, y + 1.14, hz], paint(P, '#2e3440'), 0.6);
  box(ctx, gu - 0.05, y + 1.09, 0.1, 0.1, 3, faceCols(paint(P, '#3a3f47')), hz - 3);
  if (P.life > 0.5) for (let i = 0; i < 5; i++) { // (sparks off the welding)
    const ph = (P.t * 1.5 + i / 5) % 1;
    const [sx, sy] = iso(x + 0.9 + Math.sin(i * 2.7) * 0.1 * ph, y + 1.3, 10 + ph * 8);
    ctx.fillStyle = `rgba(255,${200 - ph * 100},80,${1 - ph})`;
    ctx.fillRect(sx - 0.6, sy - 0.6, 1.2, 1.2);
  }
  const [bx, by] = iso(gu, (d[1] + d[3]) / 2, H + 4);
  return { top: by, beacon: [bx, by - 2], face: [x + 0.12, y + 0.08, x + 1.12, y + 0.63], faceZ: 14 };
}

/** The five, each with its title, how it's drawn, how high it reaches with growth g, and its shadows' blocks. */
const DOCKS = zoneSet({
  warehouse: { title: 'a dock warehouse', draw: warehouse, top: (g) => wareH(g) + 2, shadows: (g) => [[0.1, 0.08, 1.6, 0.92, wareH(g) + 2]] },
  crane: { title: 'a container crane', draw: crane, top: (g) => craneH(g) + 13, shadows: (g) => [[0.75, 0.6, 0.3, 1.2, craneH(g) + 4], [0.12, 0.1, 1.6, 0.62, 8 + 24 * g]] },
  ferry: { title: 'a ferry terminal', draw: ferry, top: (g) => termH(g), shadows: (g) => [[0.12, 0.12, 1.56, 0.8, termH(g) - 4]] },
  lighthouse: { title: 'a lighthouse', draw: lighthouse, top: (g) => lightH(g) + 13, shadows: (g) => [[1.1, 1.1, 0.3, 0.3, lightH(g) + 13], [0.14, 0.14, 0.62, 0.5, 18]] },
  drydock: { title: 'a dry dock', draw: drydock, top: (g) => gantryH(g) + 4, shadows: (g) => [[0.12, 0.08, 1.0, 0.55, 22], [0.7, 0.6, 0.2, 1.1, gantryH(g)]] },
});

export { DOCKS };
export default DOCKS;
