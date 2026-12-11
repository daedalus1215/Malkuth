// The civic buildings: what an agent is on a block zoned civic (zones.js) in place of a tower (skyline.js), or anywhere
// it's chosen for one (Change look). The town's own, not the responders' stations (which it has already). Five kinds,
// each its own (sets.js draws and measures them as the works are):
//   a town hall: stone floors round a court, its clock tower over the entrance, the flag on top;
//   a library: a long reading room under a pitched roof, tall arched windows, its portico, lamps either side;
//   a school: brick wings round its playground, the bell turret, the netball court marked out;
//   a hospital: a white tower over its podium, the red cross on its face, the helipad on the roof, ambulances;
//   a museum: a colonnade of columns under a pediment, the dome over its hall, banners down its front.
// Each grows with the tokens its agent's used, on the towers' curve: the town hall two storeys to five (its tower ever
// over it), the library two to four, the school two to four, the hospital four to sixteen (the tall one), the museum
// two to three under its dome, which grows. While its agent works there's life about it: the children out in the
// playground, the helicopter's rotor turning and the ambulance's light flashing, visitors on the museum's steps, the
// flag flying; the town hall's clock keeps the real time always.
import { iso, poly, ellipse, glow, faceCols, quadOnY, quadOnX, shade } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK, HOUR } from './light.js';
import { drum } from './works.js';
import { zoneSet, paint, storeys, pane, windowsY, windowsX, storeyWindows, doorY, gable, tree, lawn, paving, hedge, topOf } from './sets.js';

const S = 11; // (a storey, in pixels: a tower's)
const STONE = '#e6dcc6';

/** A line from a to b ([gx, gy, z] each) in col. */
function line(ctx, a, b, col, k = 1) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  stroke(ctx, col, k);
}
/** A flag on a staff from (gx, gy, z), hh tall, in col: flying out while its agent works, hanging at rest. */
function flag(ctx, P, gx, gy, z, hh, col) {
  const [fx, fy] = iso(gx, gy, z);
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - hh); stroke(ctx, paint(P, '#6b6f76'), 0.6);
  const out = P.life > 0.3 ? 9 : 3, flap = Math.sin(P.t * 4 + P.seed) * 1.5 * P.life;
  poly(ctx, [[fx, fy - hh], [fx + out, fy - hh + 1.5 + flap], [fx + out * 0.9, fy - hh + 5 + flap], [fx, fy - hh + 6]], paint(P, col));
  return [fx, fy - hh];
}
/** Figures over [x0, y0, x1, y1] on the ground: k of them, wandering while its agent works. */
function people(ctx, P, [x0, y0, x1, y1], k, cols) {
  if (P.life < 0.3) return;
  for (let i = 0; i < k; i++) {
    const a = P.t * 0.4 + i * 2.4 + P.seed;
    const gx = x0 + (x1 - x0) * (0.5 + 0.42 * Math.sin(a * 0.7 + i)), gy = y0 + (y1 - y0) * (0.5 + 0.42 * Math.cos(a * 0.5 + i * 1.3));
    const [px, py] = iso(gx, gy);
    ctx.fillStyle = paint(P, cols[i % cols.length]);
    ctx.fillRect(px - 1, py - 5, 2, 3.6);
    ellipse(ctx, px, py - 6, 1, 1, paint(P, '#e2b08a'));
  }
}
/** A column at (gx, gy) from z0 up hh: a drum in stone, its capital. */
function column(ctx, P, gx, gy, z0, hh, r = 0.035) {
  drum(ctx, gx, gy, z0, z0 + hh, r, r * 0.9, paint(P, STONE));
  box(ctx, gx - r * 1.4, gy - r * 1.4, r * 2.8, r * 2.8, 1.5, faceCols(paint(P, STONE)), z0 + hh);
}

// ---------- the town hall ----------

const hallH = (g) => storeys(2, 5, g) * S;
function townhall(ctx, x, y, P) {
  const h = hallH(P.g);
  const s1 = h / S;
  const fp = [x + 0.1, y + 0.1, x + 1.7, y + 1.45];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(paint(P, STONE)));
  storeyWindows(ctx, P, fp, { s1, h: S, kY: 7, kX: 6, wh: 0.55, sill: 0.22, inset: 0.08 });
  box(ctx, fp[0] - 0.03, fp[1] - 0.03, fp[2] - fp[0] + 0.06, fp[3] - fp[1] + 0.06, 3, bandCols(paint(P, '#cfc3a8')), h - 1);
  poly(ctx, [iso(fp[0] + 0.25, fp[1] + 0.25, h + 2), iso(fp[2] - 0.25, fp[1] + 0.25, h + 2), iso(fp[2] - 0.25, fp[3] - 0.25, h + 2), iso(fp[0] + 0.25, fp[3] - 0.25, h + 2)], paint(P, '#a9b79a')); // (its court, seen from above)
  // its clock tower over the entrance, in the middle of its front
  const T = h + 34 + 20 * P.g;
  const tw = [fp[0] + 0.6, fp[3] - 0.36, fp[0] + 0.98, fp[3] + 0.02];
  box(ctx, tw[0], tw[1], tw[2] - tw[0], tw[3] - tw[1], T, faceCols(paint(P, STONE)));
  doorY(ctx, tw[3], tw[0] + 0.1, tw[2] - 0.1, 10, paint(P, '#3a2a22'));
  for (let s = 1; s < s1; s++) quadOnY(ctx, tw[3], tw[0] + 0.12, tw[2] - 0.12, s * S + 2, s * S + 8, pane(P, 500 + s));
  // the clock on its face: the real time
  const [cx, cy] = iso((tw[0] + tw[2]) / 2, tw[3], T - 9);
  ellipse(ctx, cx, cy, 5.5, 6, DARK > 0.3 && !P.asleep ? '#fff6d6' : paint(P, '#f4f1ea'));
  stroke(ctx, paint(P, '#2e3440'), 0.6);
  const hr = ((HOUR % 12) / 12) * Math.PI * 2, mn = ((HOUR % 1)) * Math.PI * 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(hr) * 2.8, cy - Math.cos(hr) * 3);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(mn) * 4.2, cy - Math.cos(mn) * 4.6);
  stroke(ctx, paint(P, '#2e3440'), 0.8);
  if (DARK > 0.3 && !P.asleep) glow(ctx, cx, cy, 12, 'rgba(255,240,190,0.35)');
  box(ctx, tw[0] - 0.02, tw[1] - 0.02, tw[2] - tw[0] + 0.04, tw[3] - tw[1] + 0.04, 2, bandCols(paint(P, P.accent)), T - 1);
  // its roof: a lead spire, the flag on its point
  const tc = [(tw[0] + tw[2]) / 2, (tw[1] + tw[3]) / 2], R = faceCols(paint(P, '#5d6b70'));
  const peak = iso(...tc, T + 18);
  inkPoly(ctx, [iso(tw[0], tw[3], T + 1), iso(tw[2], tw[3], T + 1), peak], R.left);
  inkPoly(ctx, [iso(tw[2], tw[1], T + 1), iso(tw[2], tw[3], T + 1), peak], R.right);
  const top = flag(ctx, P, ...tc, T + 18, 12, P.accent);
  people(ctx, P, [x + 0.2, y + 1.5, x + 1.6, y + 1.72], 4, ['#2f4f6f', '#7a2e2e', '#3a3f47']);
  return { top: top[1], beacon: [peak[0], peak[1] - 2], face: fp, faceZ: Math.max(h - 6, 14) };
}

// ---------- the library ----------

const libS = (g) => storeys(2, 4, g);
const libH = (g) => libS(g) * 13;
function library(ctx, x, y, P) {
  const s1 = libS(P.g), h = s1 * 13;
  const fp = [x + 0.14, y + 0.2, x + 1.66, y + 1.12];
  const brick = paint(P, '#b7745a');
  lawn(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  paving(ctx, P, fp[0] + 0.6, fp[3], fp[0] + 0.92, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(brick));
  // its tall windows, round-headed (an arch over each), the reading room's lamps lit after dark
  const k = 6, w = (fp[2] - fp[0] - 0.16) / k;
  for (let i = 0; i < k; i++) {
    const u0 = fp[0] + 0.08 + i * w + w * 0.2, u1 = u0 + w * 0.6;
    if (i === 2 || i === 3) continue;
    const glass = DARK > 0.3 && !P.asleep ? '#ffe0a0' : pane(P, i);
    quadOnY(ctx, fp[3], u0, u1, 4, h - 6, glass);
    const [ax, ay] = iso((u0 + u1) / 2, fp[3], h - 6);
    ctx.beginPath(); ctx.ellipse(ax, ay, (u1 - u0) * 22.6, 2.4, 0, Math.PI, 0); ctx.fillStyle = glass; ctx.fill();
  }
  windowsX(ctx, P, fp[2], fp[1] + 0.1, fp[3] - 0.1, 3, 4, h - 6, 80, 0.4);
  const ridge = gable(ctx, fp, h, 14, paint(P, '#5d6470'), brick, 'x');
  // its portico in front: four columns under a pediment, the steps up to it
  const po = [fp[0] + 0.5, fp[3], fp[0] + 1.02, fp[3] + 0.26];
  box(ctx, po[0] - 0.04, po[1], po[2] - po[0] + 0.08, po[3] - po[1] + 0.06, 3, faceCols(paint(P, STONE)));
  for (let i = 0; i < 4; i++) column(ctx, P, po[0] + 0.04 + i * ((po[2] - po[0] - 0.08) / 3), po[3] - 0.03, 3, h - 6);
  box(ctx, po[0] - 0.04, po[1], po[2] - po[0] + 0.08, po[3] - po[1] + 0.02, 3, faceCols(paint(P, STONE)), h - 3);
  inkPoly(ctx, [iso(po[0] - 0.04, po[3] + 0.02, h), iso(po[2] + 0.04, po[3] + 0.02, h), iso((po[0] + po[2]) / 2, po[3] + 0.02, h + 10)], faceCols(paint(P, STONE)).left);
  quadOnY(ctx, po[3] + 0.03, po[0] + 0.1, po[2] - 0.1, h - 2.5, h - 0.5, paint(P, P.accent)); // (its name over the door)
  for (const u of [po[0] - 0.14, po[2] + 0.14]) { // (its lamps)
    const [lx, ly] = iso(u, po[3] + 0.1);
    ctx.fillStyle = paint(P, '#2e3440'); ctx.fillRect(lx - 0.6, ly - 12, 1.2, 12);
    ellipse(ctx, lx, ly - 13, 1.8, 1.8, DARK > 0.3 && !P.asleep ? '#fff1c4' : paint(P, '#d8d4c8'));
    if (DARK > 0.3 && !P.asleep) glow(ctx, lx, ly - 13, 9, 'rgba(255,230,160,0.35)');
  }
  tree(ctx, P, x + 0.2, y + 1.5, 1.1);
  tree(ctx, P, x + 1.6, y + 1.5, 1);
  people(ctx, P, [po[0] - 0.1, po[3] + 0.06, po[2] + 0.1, y + 1.7], 3, ['#3a3f47', '#7b3f8c']);
  const [bx, by] = topOf(fp, ridge);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.max(h - 8, 12) };
}

// ---------- the school ----------

const schoolS = (g) => storeys(2, 4, g);
const schoolH = (g) => schoolS(g) * S;
function school(ctx, x, y, P) {
  const s1 = schoolS(P.g), h = s1 * S;
  const brick = paint(P, '#c27d5c');
  const back = [x + 0.08, y + 0.08, x + 1.72, y + 0.62], side = [x + 0.08, y + 0.62, x + 0.6, y + 1.72];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  // its playground, the court marked out on it
  const yard = [x + 0.66, y + 0.7, x + 1.72, y + 1.72];
  poly(ctx, [iso(yard[0], yard[1]), iso(yard[2], yard[1]), iso(yard[2], yard[3]), iso(yard[0], yard[3])], paint(P, '#8d8f93'));
  ctx.beginPath();
  for (const [a, b] of [[[yard[0] + 0.12, yard[1] + 0.12], [yard[2] - 0.12, yard[1] + 0.12]], [[yard[2] - 0.12, yard[1] + 0.12], [yard[2] - 0.12, yard[3] - 0.12]], [[yard[2] - 0.12, yard[3] - 0.12], [yard[0] + 0.12, yard[3] - 0.12]], [[yard[0] + 0.12, yard[3] - 0.12], [yard[0] + 0.12, yard[1] + 0.12]], [[(yard[0] + yard[2]) / 2, yard[1] + 0.12], [(yard[0] + yard[2]) / 2, yard[3] - 0.12]]]) { ctx.moveTo(...iso(...a)); ctx.lineTo(...iso(...b)); }
  stroke(ctx, paint(P, '#f4f1ea'), 0.6);
  // its wings: the long one at the back, the other down the side
  for (const fp of [back, side]) {
    box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(brick));
    storeyWindows(ctx, P, fp, { s1, h: S, kY: Math.round((fp[2] - fp[0]) / 0.2), kX: Math.round((fp[3] - fp[1]) / 0.2), wh: 0.55, sill: 0.2, inset: 0.05 });
    box(ctx, fp[0] - 0.01, fp[1] - 0.01, fp[2] - fp[0] + 0.02, fp[3] - fp[1] + 0.02, 2, bandCols(paint(P, P.accent)), h - 2);
    poly(ctx, [iso(fp[0], fp[1], h), iso(fp[2], fp[1], h), iso(fp[2], fp[3], h), iso(fp[0], fp[3], h)], paint(P, '#a9a69f'));
  }
  doorY(ctx, back[3], x + 1.1, x + 1.26, 9, paint(P, P.accent));
  // its bell turret on the back wing
  const bt = [x + 1.08, y + 0.24, x + 1.28, y + 0.44];
  box(ctx, bt[0], bt[1], 0.2, 0.2, 12, faceCols(paint(P, '#f1ece2')), h);
  const peak = iso(bt[0] + 0.1, bt[1] + 0.1, h + 22), R = faceCols(paint(P, '#5d6470'));
  inkPoly(ctx, [iso(bt[0], bt[3], h + 12), iso(bt[2], bt[3], h + 12), peak], R.left);
  inkPoly(ctx, [iso(bt[2], bt[1], h + 12), iso(bt[2], bt[3], h + 12), peak], R.right);
  people(ctx, P, [yard[0] + 0.1, yard[1] + 0.1, yard[2] - 0.1, yard[3] - 0.1], 7, ['#c0392b', '#2f5d8a', '#d4a017', '#2e7d5b', '#7b3f8c']);
  tree(ctx, P, x + 1.62, y + 1.66, 0.9);
  return { top: peak[1], beacon: [peak[0], peak[1] - 2], face: back, faceZ: Math.max(h - 6, 12) };
}

// ---------- the hospital ----------

const hospH = (g) => storeys(4, 16, g) * S;
function hospital(ctx, x, y, P) {
  const h = hospH(P.g);
  const pod = [x + 0.08, y + 0.08, x + 1.72, y + 1.5];
  const fp = [x + 0.24, y + 0.2, x + 1.36, y + 1.0];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  const white = paint(P, '#f2f1ec');
  box(ctx, pod[0], pod[1], pod[2] - pod[0], pod[3] - pod[1], 2 * S, faceCols(white));
  for (const z of [3, S + 3]) {
    windowsY(ctx, P, pod[3], pod[0] + 0.06, pod[2] - 0.06, 8, z, z + 6, z * 7, 0.3);
    windowsX(ctx, P, pod[2], pod[1] + 0.06, pod[3] - 0.06, 7, z, z + 6, z * 7 + 3, 0.3);
  }
  poly(ctx, [iso(pod[0] + 0.02, pod[1] + 0.02, 2 * S), iso(pod[2] - 0.02, pod[1] + 0.02, 2 * S), iso(pod[2] - 0.02, pod[3] - 0.02, 2 * S), iso(pod[0] + 0.02, pod[3] - 0.02, 2 * S)], paint(P, '#bfbdb6'));
  // its emergency entrance: the canopy, an ambulance under it, its light flashing while its agent works
  inkPoly(ctx, [iso(pod[0] + 1.0, pod[3], 12), iso(pod[0] + 1.5, pod[3], 12), iso(pod[0] + 1.5, pod[3] + 0.22, 11), iso(pod[0] + 1.0, pod[3] + 0.22, 11)], paint(P, '#c0392b'));
  box(ctx, pod[0] + 1.08, pod[3] + 0.02, 0.28, 0.13, 6, faceCols(white));
  quadOnY(ctx, pod[3] + 0.15, pod[0] + 1.08, pod[0] + 1.36, 2.5, 3.5, paint(P, '#c0392b'));
  if (P.life > 0.3 && !P.asleep) {
    const [ax, ay] = iso(pod[0] + 1.22, pod[3] + 0.08, 7);
    ellipse(ctx, ax, ay, 1.4, 1.2, Math.sin(P.t * 10) > 0 ? '#3b82f6' : '#e04a3a');
    glow(ctx, ax, ay, 8, 'rgba(120,160,255,0.3)');
  }
  // its tower of wards
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(white), 2 * S);
  storeyWindows(ctx, P, fp, { z0: 2 * S, s1: h / S, h: S, kY: 6, kX: 4, wh: 0.5, sill: 0.25, inset: 0.06 });
  const top = 2 * S + h;
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 3, bandCols(paint(P, P.accent)), top - 1);
  // the red cross on its face, lit after dark
  const cz = top - 14;
  const red = DARK > 0.3 && !P.asleep ? '#ff4d4d' : paint(P, '#d33a2f');
  quadOnX(ctx, fp[2] + 0.01, fp[1] + 0.3, fp[1] + 0.5, cz - 3, cz + 3, red);
  quadOnX(ctx, fp[2] + 0.01, fp[1] + 0.37, fp[1] + 0.43, cz - 9, cz + 9, red);
  if (DARK > 0.3 && !P.asleep) { const [gx, gy] = iso(fp[2], fp[1] + 0.4, cz); glow(ctx, gx, gy, 16, 'rgba(255,80,80,0.3)'); }
  // the helipad on its roof, a helicopter on it, its rotor turning while its agent works
  const [hx, hy] = iso((fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2, top + 2);
  box(ctx, fp[0] + 0.12, fp[1] + 0.1, fp[2] - fp[0] - 0.24, fp[3] - fp[1] - 0.2, 2, faceCols(paint(P, '#6d7480')), top);
  ellipse(ctx, hx, hy, 18, 9, paint(P, '#4f5660'));
  ctx.fillStyle = paint(P, '#f4f1ea');
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('H', hx - 3.2, hy + 3);
  box(ctx, (fp[0] + fp[2]) / 2 - 0.1, (fp[1] + fp[3]) / 2 - 0.05, 0.2, 0.1, 5, faceCols(paint(P, '#d4a017')), top + 2);
  const a = P.life > 0.3 ? P.t * 9 : 0.6;
  for (const k of [0, Math.PI / 2]) {
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(a + k) * 14, hy - 8 + Math.sin(a + k) * 6);
    ctx.lineTo(hx - Math.cos(a + k) * 14, hy - 8 - Math.sin(a + k) * 6);
    stroke(ctx, paint(P, '#2e3440'), 0.8);
  }
  return { top: hy - 10, beacon: [hx, hy - 10], face: pod, faceZ: 2 * S - 3 };
}

// ---------- the museum ----------

const musS = (g) => (g >= 0.6 ? 3 : 2);
const domeR = (g) => 0.32 + 0.16 * g;
const musH = (g) => musS(g) * 14 + 8 + domeR(g) * 46 + 14;
function museum(ctx, x, y, P) {
  const s1 = musS(P.g), h = s1 * 14;
  const fp = [x + 0.12, y + 0.12, x + 1.68, y + 1.28];
  paving(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, faceCols(paint(P, STONE)));
  windowsX(ctx, P, fp[2], fp[1] + 0.12, fp[3] - 0.12, 4, h * 0.3, h * 0.75, 90, 0.5);
  box(ctx, fp[0] - 0.03, fp[1] - 0.03, fp[2] - fp[0] + 0.06, fp[3] - fp[1] + 0.06, 3, bandCols(paint(P, '#cfc3a8')), h - 1);
  // the dome over its hall: its drum, the dome, the lantern
  const [dx, dy] = [(fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2 - 0.1], r = domeR(P.g);
  drum(ctx, dx, dy, h + 2, h + 8, r + 0.04, r + 0.04, paint(P, STONE), paint(P, STONE));
  const [cx, cy] = iso(dx, dy, h + 8);
  const rx = r * 45, ry = r * 22.6, dh = r * 46;
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  const copper = paint(P, '#6fa592');
  g.addColorStop(0, shade(copper, 0.95)); g.addColorStop(0.4, shade(copper, 1.08)); g.addColorStop(1, shade(copper, 0.7));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI);
  ctx.bezierCurveTo(cx - rx, cy - dh * 0.9, cx - rx * 0.3, cy - dh, cx, cy - dh);
  ctx.bezierCurveTo(cx + rx * 0.3, cy - dh, cx + rx, cy - dh * 0.9, cx + rx, cy);
  ctx.fillStyle = g; ctx.fill();
  stroke(ctx, copper, 0.8);
  box(ctx, dx - 0.05, dy - 0.05, 0.1, 0.1, 8, faceCols(paint(P, STONE)), h + 8 + dh);
  // its colonnade across the front, the pediment over it, the steps up, the banners in its colour
  const co = [fp[0] + 0.2, fp[3], fp[2] - 0.2, fp[3] + 0.28];
  box(ctx, co[0] - 0.06, co[1], co[2] - co[0] + 0.12, 0.34, 3, faceCols(paint(P, STONE)));
  const n = 6;
  for (let i = 0; i < n; i++) column(ctx, P, co[0] + i * ((co[2] - co[0]) / (n - 1)), co[3] - 0.02, 3, h - 6, 0.04);
  box(ctx, co[0] - 0.06, co[1], co[2] - co[0] + 0.12, co[3] - co[1] + 0.02, 4, faceCols(paint(P, STONE)), h - 3);
  inkPoly(ctx, [iso(co[0] - 0.06, co[3] + 0.02, h + 1), iso(co[2] + 0.06, co[3] + 0.02, h + 1), iso((co[0] + co[2]) / 2, co[3] + 0.02, h + 15)], faceCols(paint(P, STONE)).left);
  for (const i of [1, 3]) {
    const u = co[0] + (i + 0.5) * ((co[2] - co[0]) / (n - 1));
    quadOnY(ctx, co[3] - 0.04, u - 0.05, u + 0.05, 6, h - 8, paint(P, P.accent));
  }
  people(ctx, P, [co[0], co[3] + 0.08, co[2], y + 1.72], 5, ['#3a3f47', '#2f5d8a', '#c0392b', '#d4a017']);
  const [tx, ty] = iso(dx, dy, h + 16 + dh);
  return { top: ty, beacon: [tx, ty - 2], face: fp, faceZ: Math.max(h - 6, 12) };
}

/** The five, each with its title, how it's drawn, how high it reaches with growth g, and its shadows' blocks. */
const CIVIC = zoneSet({
  townhall: { title: 'a town hall', draw: townhall, top: (g) => hallH(g) + 34 + 20 * g + 30, shadows: (g) => [[0.1, 0.1, 1.6, 1.35, hallH(g)], [0.7, 1.09, 0.38, 0.38, hallH(g) + 34 + 20 * g]] },
  library: { title: 'a library', draw: library, top: (g) => libH(g) + 14, shadows: (g) => [[0.14, 0.2, 1.52, 0.92, libH(g) + 7]] },
  school: { title: 'a school', draw: school, top: (g) => schoolH(g) + 22, shadows: (g) => [[0.08, 0.08, 1.64, 0.54, schoolH(g)], [0.08, 0.62, 0.52, 1.1, schoolH(g)]] },
  hospital: { title: 'a hospital', draw: hospital, top: (g) => hospH(g) + 2 * S + 12, shadows: (g) => [[0.08, 0.08, 1.64, 1.42, 2 * S], [0.24, 0.2, 1.12, 0.8, hospH(g) + 2 * S]] },
  museum: { title: 'a museum', draw: museum, top: (g) => musH(g), shadows: (g) => [[0.12, 0.12, 1.56, 1.16, musS(g) * 14], [0.6, 0.4, 0.6, 0.6, musH(g) - 6]] },
});

export { CIVIC };
export default CIVIC;
