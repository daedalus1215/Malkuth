// The works: what an agent is on an industrial block (zones.js) in place of a tower (skyline.js), or anywhere it's
// chosen for one (Change look). Five kinds, each its own:
//   a factory: a pale hall under a ribbed sawtooth roof, its brick chimney at the back;
//   a power station: its cooling tower, its flue stack, its turbine hall;
//   a refinery: its storage tanks, its column with platforms up it, its flare stack;
//   a grain mill: a row of silos under their head-house, the conveyor up to it from the intake shed;
//   a depot: its high-bay store, its stacks of containers, a gantry crane over them.
// Each rises with the tokens its agent's used, on the towers' curve (tower.js: storeysFor): its chimney, its stack, its
// column, its silos or its store go up, to a little over the tallest tower's roof at the top, and its halls a little.
// While the agent works its stacks smoke, its cooling tower steams, its flare burns, its furnace windows glow and the
// crane and the conveyor run; idle, a wisp; asleep, it's cold and grey. Its band, in its model's colour, goes round its
// stack, its tanks or its store; skyline.js puts its harness's sign on the face this says and its beacon on its top.
// A project's own headquarters on an industrial block is a works office: a sawtooth shed with an office in front.
import { iso, hash, hash2, clamp, poly, ellipse, glow, faceCols, quadOnY, quadOnX, castShadow, shade } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke, ribs as inkRibs } from '../../../fieldguide/ink.js';
import { DARK, mix } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { LOW, TALL, HQ, zOf, line, airCon, vent, floodlight } from './tower.js';
import { earned, drawSpire, spireShadow } from './landmarks.js';

const RX = 32 * Math.SQRT2; // (a circle of radius 1 on the ground, on the screen: its half width)
const RY = 16 * Math.SQRT2; // (and its half height)
const TOP = zOf(TALL) + 12; // (how high a works' tallest part reaches at its peak: a little over the tallest tower's roof)
/** How far up its curve a works with n "storeys" is (storeysFor's n): 0 at LOW, 1 at TALL. */
const growth = (n) => clamp((n - LOW) / (TALL - LOW), 0, 1);
/** A part that rises from lo with nothing used to TOP at the peak, g of the way. */
const riseTo = (lo, g) => lo + (TOP - lo) * g;
const paint = (P, c) => dim(P.tone(c));

// ---------- the pieces ----------

/**
 * A round section standing at (cx, cy) from z0 to z1, its radius r0 at the foot and r1 at the top, in col (shaded
 * round it, lit from the left): just the face toward you, between the front of its rim at each end, so sections and
 * bands stack. cap: its top's colour, if it's the top. Returns the middle of its top on the screen.
 */
function drum(ctx, cx, cy, z0, z1, r0, r1, col, cap = null) {
  const [bx, by] = iso(cx, cy, z0);
  const [tx, ty] = iso(cx, cy, z1);
  const w = Math.max(r0, r1) * RX;
  const g = ctx.createLinearGradient(bx - w, 0, bx + w, 0);
  g.addColorStop(0, shade(col, 0.76));
  g.addColorStop(0.32, shade(col, 0.95));
  g.addColorStop(0.7, shade(col, 0.7));
  g.addColorStop(1, shade(col, 0.56));
  ctx.beginPath();
  ctx.moveTo(tx - r1 * RX, ty);
  ctx.lineTo(bx - r0 * RX, by);
  ctx.ellipse(bx, by, r0 * RX, r0 * RY, 0, Math.PI, 0, true); // (the front of its foot)
  ctx.lineTo(tx + r1 * RX, ty);
  ctx.ellipse(tx, ty, r1 * RX, r1 * RY, 0, 0, Math.PI, false); // (and of its top, back)
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, col, 0.8);
  if (cap) {
    ellipse(ctx, tx, ty, r1 * RX, r1 * RY, cap);
    stroke(ctx, col, 0.8);
  }
  return [tx, ty];
}

/**
 * A round stack from the ground at (cx, cy) up to h, tapering from r0 to r1, in col, banded near its top in band (a
 * tall one twice), dark inside its top. Returns its top on the screen. from: where it shows from (it goes up through a
 * roof that high).
 */
function stack(ctx, cx, cy, h, r0, r1, col, band, from = 0) {
  const rAt = (z) => r0 + (r1 - r0) * (z / h);
  const bands = h > 120 ? [h - 12, h - 34] : [h - 10];
  const cuts = [from, ...bands.flatMap((z) => [z, z + 5]).sort((a, b) => a - b), h];
  let top = null;
  for (let i = 0; i < cuts.length - 1; i++) {
    const [z0, z1] = [cuts[i], cuts[i + 1]];
    if (z1 <= z0) continue;
    const isBand = bands.includes(z0);
    top = drum(ctx, cx, cy, z0, z1, rAt(z0), rAt(z1), isBand ? band : col, i === cuts.length - 2 ? shade(col, 0.32) : null);
  }
  return top;
}

/**
 * Smoke (or steam) off the top of a stack at (x, y) on the screen, k of it (0: none, 1: at full work): puffs rising,
 * growing as they go, drifting off on the wind and fading.
 */
function smoke(ctx, x, y, t, seed, k, { col = '#b9b6ae', size = 4, rise = 58, n = 7, rate = 0.22, drift = 0.75 } = {}) {
  if (k <= 0.01) return;
  const c = dim(col, 0.55);
  const was = ctx.globalAlpha;
  for (let i = 0; i < n; i++) {
    const ph = (t * rate + i / n + (seed % 89) / 89) % 1;
    const r = size * (0.7 + ph * 2.2);
    const sway = Math.sin(t * 0.6 + i * 2.3 + seed) * 2.5 * ph;
    ctx.globalAlpha = was * k * 0.72 * (1 - ph) * Math.min(1, ph * 6);
    ellipse(ctx, x + ph * rise * drift + sway, y - ph * rise, r, r * 0.82, c);
  }
  ctx.globalAlpha = was;
}

/** A flare's flame at (x, y) on the screen: k 1 at full work, a small pilot flame at 0.3; its glow, the more after dark. */
function flame(ctx, x, y, t, seed, k) {
  if (k <= 0) return;
  const f = 0.85 + 0.15 * Math.sin(t * 13 + seed) + 0.08 * Math.sin(t * 31 + seed * 2);
  const h = 18 * k * f;
  const w = 4.5 * Math.sqrt(k);
  const lean = Math.sin(t * 4 + seed) * 1.5 + h * 0.15;
  for (const [s, col] of [[1, '#ff7a1a'], [0.55, '#ffd35a']]) {
    ctx.beginPath();
    ctx.moveTo(x - w * s, y);
    ctx.quadraticCurveTo(x - w * s, y - h * s * 0.55, x + lean * s, y - h * s);
    ctx.quadraticCurveTo(x + w * s, y - h * s * 0.55, x + w * s, y);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  }
  glow(ctx, x, y - h * 0.4, 12 + 22 * k, `rgba(255,140,40,${(0.2 + 0.45 * DARK) * k})`);
}

/** A row of k windows on the face toward +y (at y), from u0 to u1 along x, between z0 and z1. */
function rowY(ctx, y, u0, u1, k, z0, z1, fill, gap = 0.34) {
  const cw = (u1 - u0) / k;
  for (let i = 0; i < k; i++) quadOnY(ctx, y, u0 + (i + gap / 2) * cw, u0 + (i + 1 - gap / 2) * cw, z0, z1, fill);
}
/** And on the face toward +x (at x), from v0 to v1 along y. */
function rowX(ctx, x, v0, v1, k, z0, z1, fill, gap = 0.34) {
  const cw = (v1 - v0) / k;
  for (let i = 0; i < k; i++) quadOnX(ctx, x, v0 + (i + gap / 2) * cw, v0 + (i + 1 - gap / 2) * cw, z0, z1, fill);
}

/** Its windows' colour: lit after dark as it works (hot: a furnace's orange, lit by day too, while it's busy). */
function glassOf(P, hot = false) {
  if (P.asleep) return dim(P.tone('#5b6470'));
  if (hot && P.busy) return DARK > 0.3 ? '#ffb347' : dim('#f0a24a', 0.5);
  return DARK > 0.3 && P.lit > 0.3 ? '#ffd98a' : dim('#a9cfe6');
}

/**
 * A hall over [x0, x1] × [y0, y1], h high, in wall, its band (if any) under the eaves, under a sawtooth roof of n
 * teeth in roof, their glazing (glass) toward +x. Returns the height of the teeth's tops.
 */
function sawHall(ctx, [x0, y0, x1, y1], h, wall, roof, glass, n, band = null) {
  const W = faceCols(wall);
  box(ctx, x0, y0, x1 - x0, y1 - y0, h, W);
  if (band) box(ctx, x0 - 0.02, y0 - 0.02, x1 - x0 + 0.04, y1 - y0 + 0.04, 3, faceCols(band), h - 3);
  const T = 7;
  const w = (x1 - x0) / n;
  const R = faceCols(roof);
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + i * w, x0 + (i + 1) * w];
    inkPoly(ctx, [iso(a, y0, h), iso(b, y0, h + T), iso(b, y1, h + T), iso(a, y1, h)], R.top, R.left);
    ctx.beginPath(); // (its ribbed sheeting, up the slope)
    for (let v = y0 + 0.09; v < y1 - 0.04; v += 0.09) { ctx.moveTo(...iso(a, v, h)); ctx.lineTo(...iso(b, v, h + T)); }
    stroke(ctx, R.top, 0.4);
    inkPoly(ctx, [iso(a, y1, h), iso(b, y1, h + T), iso(b, y1, h)], W.left);
    inkPoly(ctx, [iso(b, y0, h), iso(b, y1, h), iso(b, y1, h + T), iso(b, y0, h + T)], glass, R.left);
  }
  return h + T;
}

/**
 * Ribs down a clad face toward +y (at y, x0 to x1) or toward +x (at x, y0 to y1), every step, z0 to z1: fine lines in a
 * shade of the face's colour (col; a mid grey's if not said).
 */
function ribs(ctx, face, at, a0, a1, z0, z1, step = 0.12, col = '#b8bec6') {
  inkRibs(ctx, face, at, a0, a1, z0, z1, col, step, 0.45);
}

/** A shipping container: [x0, x0 + w] × [y0, y0 + d] at height z, in its paint, ribbed down its long side. */
function container(ctx, x0, y0, w, d, z, col) {
  const H = 8;
  const C = faceCols(col);
  box(ctx, x0, y0, w, d, H, C, z);
  if (w > d) ribs(ctx, 'y', y0 + d, x0, x0 + w, z + 1, z + H - 1, 0.09, C.left);
  else ribs(ctx, 'x', x0 + w, y0, y0 + d, z + 1, z + H - 1, 0.09, C.right);
}
const CONTAINERS = ['#d2493a', '#3f86d6', '#e8b03f', '#6aa65a', '#f08a3c', '#8e62b0', '#a3a8ae', '#36a397'];
const ROOF = '#93a9bf'; // (the halls' ribbed metal roofs: a blue-grey)

// ---------- the five ----------

/** A factory: its chimney at the back, then its brick hall under a sawtooth roof, its windows a furnace's glow at work. */
function factory(ctx, x, y, P) {
  const brick = paint(P, '#c47c5e');
  const hc = riseTo(48, P.g);
  const top = stack(ctx, x + 1.42, y + 0.34, hc, 0.2, 0.13, brick, paint(P, P.accent));
  const fp = [x + 0.06, y + 0.62, x + 1.74, y + 1.74];
  const h = 20 + 10 * P.g;
  sawHall(ctx, fp, h, paint(P, '#dcd8d0'), paint(P, ROOF), glassOf(P, true), 4, paint(P, P.accent));
  rowY(ctx, fp[3], fp[0] + 0.08, fp[2] - 0.08, 5, 6, h - 6, glassOf(P, true));
  quadOnX(ctx, fp[2], fp[1] + 0.3, fp[1] + 0.78, 0, Math.min(15, h - 5), paint(P, '#8f98a3')); // (its loading door)
  for (let k = 0; k < 4; k++) quadOnX(ctx, fp[2], fp[1] + 0.3, fp[1] + 0.78, 2 + k * 3.4, 2.6 + k * 3.4, 'rgba(0,0,0,0.12)');
  rowX(ctx, fp[2], fp[1] + 0.86, fp[3] - 0.06, 1, 6, h - 6, glassOf(P, true));
  smoke(ctx, top[0], top[1] - 1, P.t, P.seed, P.smoke);
  return { top: top[1], beacon: [top[0], top[1] - 3], face: fp, faceZ: h };
}

/** A cooling tower at (cx, cy), h high: waisted, wide at its foot (its dark air inlet round it), its rim, dark inside. s: its girth, against a works'. */
function coolingTower(ctx, cx, cy, h, col, s = 1) {
  const [rb, rw, rt, uw] = [0.6 * s, 0.4 * s, 0.46 * s, 0.74];
  const rAt = (u) => (u < uw ? rw + (rb - rw) * ((uw - u) / uw) ** 2 : rw + (rt - rw) * ((u - uw) / (1 - uw)) ** 2);
  const N = 14;
  const side = (s) => Array.from({ length: N + 1 }, (_, i) => { const [px, py] = iso(cx, cy, (h * i) / N); return [px + s * rAt(i / N) * RX, py]; });
  const [L, R] = [side(-1), side(1)];
  const [bx, by] = iso(cx, cy, 0);
  const [tx, ty] = iso(cx, cy, h);
  const g = ctx.createLinearGradient(bx - rb * RX, 0, bx + rb * RX, 0);
  g.addColorStop(0, shade(col, 0.8));
  g.addColorStop(0.3, shade(col, 0.97));
  g.addColorStop(0.7, shade(col, 0.72));
  g.addColorStop(1, shade(col, 0.58));
  ctx.beginPath();
  ctx.moveTo(...L[N]);
  for (let i = N - 1; i >= 0; i--) ctx.lineTo(...L[i]);
  ctx.ellipse(bx, by, rb * RX, rb * RY, 0, Math.PI, 0, true);
  for (let i = 1; i <= N; i++) ctx.lineTo(...R[i]);
  ctx.ellipse(tx, ty, rt * RX, rt * RY, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, col, 0.8);
  drum(ctx, cx, cy, 0, 5, rb, rAt(5 / h), shade(col, 0.4)); // (the air inlet, its legs in the dark)
  ellipse(ctx, tx, ty, rt * RX, rt * RY, shade(col, 0.62));
  ellipse(ctx, tx, ty + rt * RY * 0.18, rt * RX * 0.88, rt * RY * 0.74, shade(col, 0.3)); // (inside)
  return [tx, ty, rt];
}

/** A power station: its cooling tower steaming, its tall flue stack banded in its colour, its turbine hall in front. */
function power(ctx, x, y, P) {
  const conc = paint(P, '#dfdad0');
  const [tx, ty, rt] = coolingTower(ctx, x + 0.66, y + 0.66, 46 + 44 * P.g, conc);
  smoke(ctx, tx - 4, ty - 2, P.t, P.seed, P.smoke, { col: '#f3f3ef', size: rt * RX * 0.42, rise: 54, n: 6, rate: 0.11, drift: 0.55 });
  const top = stack(ctx, x + 1.5, y + 0.3, riseTo(60, P.g), 0.13, 0.09, paint(P, '#d9d4ca'), paint(P, P.accent));
  smoke(ctx, top[0], top[1] - 1, P.t, P.seed + 7, P.smoke * 0.5, { size: 2.6, rise: 40 });
  const fp = [x + 0.08, y + 1.3, x + 1.72, y + 1.74];
  const h = 22 + 8 * P.g;
  const hall = faceCols(paint(P, '#dcd7cc'));
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, hall);
  ribs(ctx, 'x', fp[2], fp[1], fp[3], 0, h - 3, 0.1, hall.right);
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 3, bandCols(paint(P, P.accent)), h - 3);
  rowY(ctx, fp[3], fp[0] + 0.1, fp[2] - 0.1, 6, 5, h - 6, glassOf(P), 0.5);
  rowX(ctx, fp[2], fp[1] + 0.06, fp[3] - 0.06, 1, 5, h - 6, glassOf(P), 0.5);
  box(ctx, fp[0] + 0.3, fp[1] + 0.1, fp[2] - fp[0] - 0.6, 0.24, 5, faceCols(paint(P, ROOF)), h); // (its roof's monitor)
  return { top: top[1], beacon: [top[0], top[1] - 3], face: fp, faceZ: h };
}

/** A refinery's storage tank at (cx, cy): squat and white, its band round it, its roof and vent. */
function tank(ctx, cx, cy, h, r, P) {
  const white = paint(P, '#ecebe6');
  drum(ctx, cx, cy, 0, h * 0.55, r, r, white);
  drum(ctx, cx, cy, h * 0.55, h * 0.55 + 4, r, r, paint(P, P.accent));
  const [tx, ty] = drum(ctx, cx, cy, h * 0.55 + 4, h, r, r, white, shade(white, 0.86));
  ellipse(ctx, tx, ty, r * RX * 0.55, r * RY * 0.55, shade(white, 0.78));
  rr0(ctx, tx - 1.5, ty - 4, 3, 4, paint(P, '#7d828c'));
}
const rr0 = (ctx, x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); };

/** Its column at (cx, cy), h high: platforms round it as it goes up, a ladder, its band near the top, its dome. */
function column(ctx, cx, cy, h, r, P) {
  const steel = paint(P, '#d5d8db');
  const deck = paint(P, '#5b616b');
  const decks = [];
  for (let z = 30; z < h - 16; z += 30) decks.push(z);
  let z0 = 0;
  for (const z of decks) {
    drum(ctx, cx, cy, z0, z, r, r, steel);
    drum(ctx, cx, cy, z, z + 1.8, r + 0.08, r + 0.08, deck, shade(deck, 1.25));
    z0 = z + 1.8;
  }
  drum(ctx, cx, cy, z0, h - 10, r, r, steel);
  drum(ctx, cx, cy, h - 10, h - 5, r, r, paint(P, P.accent));
  const [tx, ty] = drum(ctx, cx, cy, h - 5, h, r, r, steel, shade(steel, 1.05));
  ctx.beginPath();
  ctx.ellipse(tx, ty, r * RX, r * RX * 0.55, 0, Math.PI, 0, false); // (its dome)
  ctx.fillStyle = shade(steel, 0.9);
  ctx.fill();
  ctx.strokeStyle = shade(deck, 0.9);
  ctx.lineWidth = 0.8;
  const a = 1.75; // (the ladder: up its front, a little to the left)
  for (const off of [-0.03, 0.03]) line(ctx, [cx + Math.cos(a + off) * r, cy + Math.sin(a + off) * r, 0], [cx + Math.cos(a + off) * r, cy + Math.sin(a + off) * r, h - 5]);
  return [tx, ty - r * RX * 0.55];
}

/** A refinery: tanks as it grows (one, two, three), its column and flare stack, the pipes between, its control room. */
function refinery(ctx, x, y, P) {
  const n = 1 + (P.g > 0.3) + (P.g > 0.65);
  const th = 16 + 6 * P.g;
  const hc = riseTo(54, P.g) - 6;
  // the pipes along the ground, from each tank to the column
  const tanks = [[0.4, 0.4], [1.32, 1.32], [0.42, 0.98]].slice(0, n);
  ctx.strokeStyle = paint(P, '#8d949e');
  ctx.lineWidth = 1.6;
  for (const [px, py] of tanks) for (const z of [4, 7]) line(ctx, [x + px, y + py, z], [x + 1.25, y + 0.45, z]);
  let colTop = null;
  const parts = [
    ...tanks.map(([px, py]) => ({ d: px + py, draw: () => tank(ctx, x + px, y + py, th, 0.28, P) })),
    { d: 1.7, draw: () => { colTop = column(ctx, x + 1.25, y + 0.45, hc, 0.17, P); } },
    { d: 1.77, draw: () => {
      const hf = hc * 0.62 + 20;
      ctx.strokeStyle = paint(P, '#6b717b');
      ctx.lineWidth = 2;
      line(ctx, [x + 1.62, y + 0.15, 0], [x + 1.62, y + 0.15, hf]);
      ctx.lineWidth = 0.7;
      for (let z = 8; z < hf - 6; z += 12) line(ctx, [x + 1.55, y + 0.15, z], [x + 1.69, y + 0.15, z + 12]);
      const [fx, fy] = iso(x + 1.62, y + 0.15, hf);
      flame(ctx, fx, fy, P.t, P.seed, P.asleep ? 0 : P.busy ? 1 : 0.3);
    } },
    { d: 1.97, draw: () => {
      const fp = [x + 0.06, y + 1.3, x + 0.84, y + 1.74];
      box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], 15, faceCols(paint(P, '#e2ddd3')));
      box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 2.5, bandCols(paint(P, P.accent)), 12.5);
      rowX(ctx, fp[2], fp[1] + 0.06, fp[3] - 0.06, 2, 5, 11, glassOf(P));
    } },
  ].sort((a, b) => a.d - b.d);
  for (const p of parts) p.draw();
  smoke(ctx, colTop[0], colTop[1], P.t, P.seed, P.smoke * 0.5, { col: '#eeeeea', size: 3, rise: 36 });
  return { top: colTop[1], beacon: [colTop[0], colTop[1] - 2], face: [x + 0.06, y + 1.3, x + 0.84, y + 1.74], faceZ: 15 };
}

/** A grain mill: three silos in a row, their head-house over them, the conveyor up from its intake shed in front. */
function mill(ctx, x, y, P) {
  const conc = paint(P, '#e6e0d3');
  const hs = riseTo(40, P.g) - 20;
  for (const sx of [0.36, 0.9, 1.44]) {
    drum(ctx, x + sx, y + 0.5, 0, hs - 14, 0.25, 0.25, conc);
    drum(ctx, x + sx, y + 0.5, hs - 14, hs - 9, 0.25, 0.25, paint(P, P.accent));
    drum(ctx, x + sx, y + 0.5, hs - 9, hs, 0.25, 0.25, conc, shade(conc, 1.02));
  }
  // the head-house along their tops, its windows; and the leg's house over its end
  const metal = paint(P, '#c2cbd4');
  box(ctx, x + 0.16, y + 0.32, 1.5, 0.36, 11, faceCols(metal), hs);
  rowY(ctx, y + 0.68, x + 0.22, x + 1.6, 6, hs + 3, hs + 8, glassOf(P));
  box(ctx, x + 1.18, y + 0.34, 0.36, 0.32, 15, faceCols(metal), hs + 11);
  box(ctx, x + 1.16, y + 0.32, 0.4, 0.36, 2.5, faceCols(paint(P, P.accent)), hs + 23.5);
  // the conveyor gallery, from the intake shed's roof up to the head-house: grain going up it at work
  const [g0, g1] = [[x + 0.56, y + 1.18, 13], [x + 0.56, y + 0.68, hs + 3]];
  const gw = 0.16;
  const galley = faceCols(paint(P, '#8b8f96'));
  poly(ctx, [iso(g0[0], g0[1], g0[2] + 5), iso(g0[0] + gw, g0[1], g0[2] + 5), iso(g1[0] + gw, g1[1], g1[2] + 5), iso(g1[0], g1[1], g1[2] + 5)], galley.top);
  poly(ctx, [iso(g0[0] + gw, g0[1], g0[2]), iso(g0[0] + gw, g0[1], g0[2] + 5), iso(g1[0] + gw, g1[1], g1[2] + 5), iso(g1[0] + gw, g1[1], g1[2])], galley.right);
  if (P.busy && !P.asleep) {
    for (let i = 0; i < 6; i++) {
      const k = (P.t * 0.35 + i / 6) % 1;
      const [px, py] = iso(g0[0] + gw, g0[1] + (g1[1] - g0[1]) * k, g0[2] + (g1[2] - g0[2]) * k + 2.5);
      ellipse(ctx, px, py, 1.4, 1.2, dim('#e8c35a', 0.4));
    }
  }
  const fp = [x + 0.1, y + 1.12, x + 1.1, y + 1.72];
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], 14, faceCols(metal));
  ribs(ctx, 'y', fp[3], fp[0], fp[2], 0, 14, 0.12, faceCols(metal).left);
  quadOnX(ctx, fp[2], fp[1] + 0.12, fp[3] - 0.12, 0, 10, dim('#2e3238')); // (its open bay)
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 2.5, bandCols(paint(P, P.accent)), 11.5);
  const [ix, iy] = iso(fp[2], (fp[1] + fp[3]) / 2, 6);
  smoke(ctx, ix + 4, iy, P.t, P.seed, P.busy ? 0.6 : 0, { col: '#dccb9e', size: 2.4, rise: 18, n: 5, rate: 0.5 }); // (its dust)
  const [bx, by] = iso(x + 1.36, y + 0.5, hs + 26);
  return { top: by, beacon: [bx, by - 1], face: fp, faceZ: 14 };
}

/** A depot: its high-bay store, its stacks of containers (higher as it grows), the gantry crane lifting them at work. */
function depot(ctx, x, y, P) {
  const clad = paint(P, '#d2d9e0');
  const hb = riseTo(34, P.g);
  const fp = [x + 0.06, y + 0.06, x + 1.0, y + 1.06];
  const C = faceCols(clad);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], hb, C);
  ribs(ctx, 'y', fp[3], fp[0], fp[2], 0, hb, 0.12, C.left);
  ribs(ctx, 'x', fp[2], fp[1], fp[3], 0, hb, 0.12, C.right);
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 5, bandCols(paint(P, P.accent)), hb - 9);
  ctx.beginPath(); // (its roof's ribbed sheeting)
  for (let u = fp[0] + 0.1; u < fp[2] - 0.04; u += 0.1) { ctx.moveTo(...iso(u, fp[1], hb)); ctx.lineTo(...iso(u, fp[3], hb)); }
  stroke(ctx, C.top, 0.4);
  if (DARK > 0.3 && !P.asleep) rowX(ctx, fp[2], fp[1] + 0.06, fp[3] - 0.06, 1, hb - 15, hb - 12, glassOf(P), 0.1);
  for (const [u0, u1] of [[0.12, 0.42], [0.54, 0.84]]) {
    quadOnY(ctx, fp[3], fp[0] + u0, fp[0] + u1, 0, 12, paint(P, '#8f98a3')); // (its loading doors)
    for (let k = 0; k < 3; k++) quadOnY(ctx, fp[3], fp[0] + u0, fp[0] + u1, 2 + k * 3.3, 2.6 + k * 3.3, 'rgba(0,0,0,0.13)');
  }
  // the containers: under the crane along the right, and out in front
  const tall = (i) => 1 + Math.floor(hash2(i * 13 + 1, P.seed) * (1 + 3.4 * P.g));
  const colourOf = (i, k) => paint(P, CONTAINERS[Math.floor(hash2(i * 7 + k, P.seed + 3) * CONTAINERS.length)]);
  const right = [0.14, 0.52, 0.9].map((v, i) => ({ x: x + 1.12, y: y + v, w: 0.6, d: 0.3, i }));
  const front = [0.12, 0.52].map((u, i) => ({ x: x + u, y: y + 1.2, w: 0.32, d: 0.54, i: i + 3 }));
  const pile = (c) => { for (let k = 0; k < tall(c.i); k++) container(ctx, c.x, c.y, c.w, c.d, k * 8, colourOf(c.i, k)); };
  const yellow = dim(P.tone('#f2b705'), 0.7);
  const CH = 46;
  const legs = (yy) => {
    ctx.strokeStyle = yellow;
    ctx.lineWidth = 2;
    for (const xx of [1.08, 1.76]) line(ctx, [x + xx, y + yy, 0], [x + xx, y + yy, CH]);
    line(ctx, [x + 1.08, y + yy, CH], [x + 1.76, y + yy, CH]);
  };
  legs(0.06);
  for (const c of right) pile(c);
  legs(1.18);
  ctx.strokeStyle = yellow;
  ctx.lineWidth = 2.2;
  for (const xx of [1.08, 1.76]) line(ctx, [x + xx, y + 0.06, CH], [x + xx, y + 1.18, CH]);
  // its trolley along the girders, its load on its lines: going up and down at work, still at rest
  const k = P.busy && !P.asleep ? 0.5 + 0.45 * Math.sin(P.t * 0.4 + P.seed) : 0.5;
  const lift = P.busy && !P.asleep ? 14 + 10 * Math.sin(P.t * 0.9 + P.seed) : 30;
  const [ty, tx] = [y + 0.1 + 1.04 * k, x + 1.42];
  box(ctx, tx - 0.36, ty - 0.08, 0.72, 0.16, 4, faceCols(yellow), CH);
  ctx.strokeStyle = dim('#2e3440');
  ctx.lineWidth = 0.7;
  for (const dx of [-0.22, 0.22]) line(ctx, [tx + dx, ty, CH], [tx + dx, ty, lift + 8]);
  container(ctx, tx - 0.3, ty - 0.15, 0.6, 0.3, lift, colourOf(9, 0));
  for (const c of front) pile(c);
  const [bx, by] = iso((fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2, hb);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: hb - 9 };
}

/**
 * The five, each with what it's called (as its panel says it), how it's drawn, how high its tallest part is with
 * growth g, and the blocks its shadow is cast from: [x, y, w, d, h] each, from its corner.
 */
const WORKS = {
  factory: { title: 'a factory', draw: factory, top: (g) => riseTo(48, g), shadows: (g) => [[0.06, 0.62, 1.68, 1.12, 27 + 10 * g], [1.28, 0.2, 0.28, 0.28, riseTo(48, g)]] },
  power: { title: 'a power station', draw: power, top: (g) => riseTo(60, g), shadows: (g) => [[0.16, 0.16, 1, 1, 46 + 44 * g], [1.4, 0.2, 0.2, 0.2, riseTo(60, g)], [0.08, 1.3, 1.64, 0.44, 22 + 8 * g]] },
  refinery: { title: 'a refinery', draw: refinery, top: (g) => riseTo(54, g), shadows: (g) => [[1.1, 0.3, 0.3, 0.3, riseTo(54, g)], [0.12, 0.12, 0.56, 0.56, 22], [1.04, 1.04, 0.56, 0.56, 22]] },
  mill: { title: 'a grain mill', draw: mill, top: (g) => riseTo(40, g) + 6, shadows: (g) => [[0.12, 0.26, 1.56, 0.48, riseTo(40, g) - 9], [0.1, 1.12, 1, 0.6, 14]] },
  depot: { title: 'a depot', draw: depot, top: (g) => riseTo(34, g), shadows: (g) => [[0.06, 0.06, 0.94, 1, riseTo(34, g)], [1.08, 0.06, 0.68, 1.12, 30]] },
};
const WORKS_NAMES = Object.keys(WORKS);
const isWorks = (kind) => Object.hasOwn(WORKS, kind || '');

/**
 * A works with its corner at (x, y): kind (WORKS'), n (storeysFor's: how far it's grown), accent (its band's colour),
 * seed, lit (how many of its windows are lit after dark, 0–1), asleep, busy, vs (its agent's state), t. Returns where
 * its top is on the screen, its beacon's point there, and the face its sign goes on: { top, beacon, face, faceZ }.
 */
function drawWorks(ctx, { x, y, kind, n, accent = '#f6c343', seed = 0, lit = 0.3, asleep = false, busy = false, vs = 'idle', t = 0 }) {
  const W = WORKS[kind] || WORKS.factory;
  const P = {
    g: growth(n), accent, seed, lit, asleep, busy, t,
    tone: asleep ? (c) => mix(c, '#7d838d', 0.55) : (c) => c,
    smoke: asleep || vs === 'rested' ? 0 : busy ? 1 : vs === 'idle' ? 0.18 : 0.4, // (at work, at full; done or wanting you, some; idle, a wisp; done with, cold)
  };
  return W.draw(ctx, x, y, P);
}
/** How high a works of kind with n (storeysFor's) reaches, in pixels: for its shadow, its picture, what floats over it. */
const worksTop = (kind, n) => (WORKS[kind] || WORKS.factory).top(growth(n));
/** Its shadows on the ground, from its corner (x, y): a block's for each part, long by day. */
function worksShadow(ctx, kind, x, y, n, a) {
  for (const [sx, sy, w, d, h] of (WORKS[kind] || WORKS.factory).shadows(growth(n))) castShadow(ctx, x + sx, y + sy, w, d, h, a);
}

// ---------- a project's headquarters on an industrial block ----------

/**
 * A works office: a sawtooth shed at the back (its loading doors, its chimney), its office in front, in the project's
 * colour. On the grid (power: power.js), after dark, all its windows are lit, its ground floor, and floodlights up its front.
 */
function drawWorksOffice(ctx, p, { t, lot, power = false }) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = dim(p.roof || '#c0563a');
  const seed = hash(p.key || '') % 997;
  const brick = dim('#c47c5e');
  const lit = DARK > 0.3;
  const glass = lit ? '#ffd98a' : dim('#a9cfe6');
  const shed = [x, y, x + w, y + 2.05];
  const wall = dim('#d6dbe0');
  const roof = sawHall(ctx, shed, 24, wall, dim(ROOF), glass, 6, accent);
  ribs(ctx, 'x', x + w, y, y + 2.05, 0, 21, 0.1, faceCols(wall).right); // (its cladding)
  for (const [v0, v1] of [[0.2, 0.85], [1.15, 1.8]]) {
    quadOnX(ctx, x + w, y + v0, y + v1, 0, 16, dim('#8f98a3'));
    for (let k = 0; k < 4; k++) quadOnX(ctx, x + w, y + v0, y + v1, 2 + k * 3.6, 2.6 + k * 3.6, 'rgba(0,0,0,0.13)');
  }
  const top = stack(ctx, x + 2.55, y + 0.4, 70, 0.17, 0.12, brick, accent, roof - 2);
  smoke(ctx, top[0], top[1] - 1, t, seed, 0.3);
  // the office: two storeys of stone, its windows, its band and the awning over its door
  const of = [x + 0.12, y + 2.05, x + w - 0.12, y + d];
  box(ctx, of[0], of[1], of[2] - of[0], of[3] - of[1], 27, faceCols(dim('#ede5d3')));
  for (const z of [4, 16]) rowY(ctx, of[3], of[0] + 0.1, of[2] - 0.1, 7, z, z + 6, lit && (power || hash2(z, seed) > 0.3) ? '#ffd98a' : dim('#a9cfe6'));
  for (const z of [4, 16]) rowX(ctx, of[2], of[1] + 0.08, of[3] - 0.08, 2, z, z + 6, glass);
  box(ctx, of[0] - 0.02, of[1] - 0.02, of[2] - of[0] + 0.04, of[3] - of[1] + 0.04, 3, bandCols(accent), 24);
  poly(ctx, [iso(of[0] + 0.06, of[1] + 0.06, 27), iso(of[2] - 0.06, of[1] + 0.06, 27), iso(of[2] - 0.06, of[3] - 0.06, 27), iso(of[0] + 0.06, of[3] - 0.06, 27)], dim('#c3c6ca')); // (its roof: gravel)
  airCon(ctx, of[0] + 0.25, of[1] + 0.2, 27);
  airCon(ctx, of[2] - 0.7, of[1] + 0.2, 27);
  vent(ctx, of[2] - 0.3, of[3] - 0.25, 27);
  if (power && lit) floodlight(ctx, of, 27, 0, 22);
  inkPoly(ctx, [iso(x + w * 0.38, y + d, 12), iso(x + w * 0.62, y + d, 12), iso(x + w * 0.62, y + d + 0.3, 8), iso(x + w * 0.38, y + d + 0.3, 8)], accent);
  const peak = earned(lot?.allTimeMs) >= 4 ? drawSpire(ctx, ...officeSpire(p), p.roof || '#c0563a', t, seed) : 80; // (a landmark earned: landmarks.js)
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(x + w / 2, y + d / 2, Math.max(80, peak));
  return { x0: hx - 100, y0: ty, x1: hx + 100, y1: hy + 30 };
}
/** Where a works office's spire rises from, on its office's roof: [gx, gy, z]. */
const officeSpire = (p) => [p.ox + HQ[0] + 1.45, p.oy + HQ[1] + 2.52, 27];
/** Its shadow: the shed's, the office's and the chimney's (and its spire's, if it has one). */
function drawWorksOfficeShadow(ctx, p, o) {
  const [x, y] = [p.ox + HQ[0], p.oy + HQ[1]];
  const a = 0.3 * (1 - DARK * 0.75);
  castShadow(ctx, x, y, HQ[2], 2.05, 30, a);
  castShadow(ctx, x + 0.12, y + 2.05, HQ[2] - 0.24, HQ[3] - 2.05, 27, a);
  castShadow(ctx, x + 2.42, y + 0.27, 0.26, 0.26, 70, a);
  if (earned(o?.lot?.allTimeMs) >= 4) spireShadow(ctx, ...officeSpire(p));
}

export {
  TOP, WORKS, WORKS_NAMES, CONTAINERS, container, isWorks, growth, riseTo, drum, stack, smoke, flame, drawWorks, worksTop, worksShadow,
  drawWorksOffice, drawWorksOfficeShadow, coolingTower,
};
