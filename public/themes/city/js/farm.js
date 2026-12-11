// The country's farms and beasts (country.js says where they are): a farm in its yard by the lane, its farmhouse, a red
// barn with a gambrel roof and its doors toward you, a silo with a domed top and round bales of hay; and cattle and
// sheep out at grass in the pastures. Inked as the town's buildings are (ink.js); each farm pre-drawn once for each of
// its looks (sprites.js), its windows' glow over it after dark.
import { iso, ellipse, glow, faceCols, quadOnY, quadOnX, softShadow, shade } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { stamp } from './sprites.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';

const RX = 32 * Math.SQRT2; // (a circle of radius 1 on the ground, on the screen: its half width, and its half height)
const RY = 16 * Math.SQRT2;
const WALL = '#efe3cc'; // (the farmhouse's stone, and its slate)
const SLATE = '#6f5547';
const BARN = '#b5432f';
const TRIM = '#f3efe6';
const TIN = '#59606a'; // (the barn's roof)
const SILO = '#d9d6cf';
const HAY = '#e0c26a';

/** An upright cylinder at (cx, cy) on the ground, from z0 to z1, radius r: shaded round, inked. Returns its top's middle. */
function cylinder(ctx, cx, cy, z0, z1, r, col) {
  const [bx, by] = iso(cx, cy, z0);
  const [tx, ty] = iso(cx, cy, z1);
  const g = ctx.createLinearGradient(bx - r * RX, 0, bx + r * RX, 0);
  g.addColorStop(0, shade(col, 0.78));
  g.addColorStop(0.35, shade(col, 0.98));
  g.addColorStop(1, shade(col, 0.6));
  ctx.beginPath();
  ctx.moveTo(tx - r * RX, ty);
  ctx.lineTo(bx - r * RX, by);
  ctx.ellipse(bx, by, r * RX, r * RY, 0, Math.PI, 0, true);
  ctx.lineTo(tx + r * RX, ty);
  ctx.ellipse(tx, ty, r * RX, r * RY, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, col, 0.8);
  return [tx, ty];
}

/** The farmhouse: two storeys of stone, its gable along x, a slate roof and chimney, its door and windows toward you. */
function farmhouse(ctx, x0, y0, lit) {
  const [w, d, h, r] = [1.05, 0.78, 25, 13];
  const [x1, y1, ym] = [x0 + w, y0 + d, y0 + d / 2];
  const W = faceCols(dim(WALL), 1, 0.95, 0.8);
  box(ctx, x0, y0, w, d, h, W);
  const R = faceCols(dim(SLATE), 1, 0.92, 0.72);
  box(ctx, x0 + 0.12, y0 + 0.08, 0.14, 0.14, h + r + 3, faceCols(dim('#bfb3a3'))); // (its chimney, through the back slope)
  const e = 0.06;
  inkPoly(ctx, [iso(x0 - e, y0 - e, h), iso(x1 + e, y0 - e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.right, R.left);
  inkPoly(ctx, [iso(x1, y0, h), iso(x1, y1, h), iso(x1, ym, h + r)], W.right, W.left);
  inkPoly(ctx, [iso(x0 - e, y1 + e, h), iso(x1 + e, y1 + e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.left);
  const glass = lit && DARK > 0.25 ? '#ffd98a' : dim('#a9cfe6');
  quadOnY(ctx, y1, x0 + 0.44, x0 + 0.62, 0, 11, dim('#5d4a3e')); // (its door)
  for (const [a, z] of [[0.14, 4], [0.76, 4], [0.14, 15], [0.45, 15], [0.76, 15]]) quadOnY(ctx, y1, x0 + a, x0 + a + 0.16, z, z + 7, glass);
  quadOnX(ctx, x1, y0 + 0.3, y0 + 0.48, 15, 22, lit && DARK > 0.25 ? '#f7c86f' : dim('#93bcd6'));
}

/** The barn: red boards, white at the corners, a gambrel roof along y, its gable end and big doors toward you. */
function barn(ctx, x0, y0) {
  const [w, d, h, r] = [1.4, 1.1, 19, 17];
  const [x1, y1] = [x0 + w, y0 + d];
  const B = faceCols(dim(BARN), 1, 0.95, 0.78);
  box(ctx, x0, y0, w, d, h, B);
  const R = faceCols(dim(TIN), 1, 0.94, 0.74);
  const e = 0.07;
  const [k0, xm, k1] = [x0 + w * 0.17, x0 + w / 2, x1 - w * 0.17]; // (its knees, and its ridge)
  const [zk, zr] = [h + r * 0.55, h + r];
  const slope = (a, za, b, zb, fill) => inkPoly(ctx, [iso(a, y0 - e, za), iso(b, y0 - e, zb), iso(b, y1 + e, zb), iso(a, y1 + e, za)], fill, R.left);
  slope(x0 - e, h - 1, k0, zk, R.left); // (the far side's, over the top)
  slope(k0, zk, xm, zr, R.top);
  slope(xm, zr, k1, zk, R.right);
  slope(k1, zk, x1 + e, h - 1, R.right);
  inkPoly(ctx, [iso(x0, y1, h), iso(k0, y1, zk), iso(xm, y1, zr), iso(k1, y1, zk), iso(x1, y1, h)], B.left);
  // its doors (white-framed, braced), and the loft door over them
  const [d0, d1] = [xm - 0.3, xm + 0.3];
  quadOnY(ctx, y1, d0, d1, 0, 13, dim('#8f3322'));
  ctx.beginPath();
  for (const [a, b] of [[d0, d1]]) {
    for (const [p, q] of [[iso(a, y1, 0), iso(b, y1, 13)], [iso(b, y1, 0), iso(a, y1, 13)], [iso(xm, y1, 0), iso(xm, y1, 13)]]) { ctx.moveTo(...p); ctx.lineTo(...q); }
    const box4 = [iso(a, y1, 0), iso(b, y1, 0), iso(b, y1, 13), iso(a, y1, 13)];
    ctx.moveTo(...box4[0]); for (const p of box4.slice(1)) ctx.lineTo(...p); ctx.closePath();
  }
  ctx.strokeStyle = dim(TRIM);
  ctx.lineWidth = 1.3;
  ctx.stroke();
  quadOnY(ctx, y1, xm - 0.13, xm + 0.13, h + 1, h + 9, dim('#8f3322'));
  for (const [a, b] of [[x0, x0 + 0.05], [x1 - 0.05, x1]]) quadOnY(ctx, y1, a, b, 0, h, dim(TRIM)); // (its white corners)
  quadOnX(ctx, x1, y1 - 0.05, y1, 0, h, shade(dim(TRIM), 0.85));
}

/** A silo: a tall pale drum, banded, with a grey dome on it. */
function silo(ctx, cx, cy) {
  const [r, h] = [0.3, 46];
  softShadow(ctx, ...iso(cx + 0.3, cy + 0.2), 22, 9, 0.28 * (1 - DARK * 0.6));
  const [tx, ty] = cylinder(ctx, cx, cy, 0, h, r, dim(SILO));
  ctx.beginPath();
  for (const z of [12, 24, 36]) { const [bx, by] = iso(cx, cy, z); ctx.ellipse(bx, by, r * RX, r * RY, 0, 0, Math.PI, false); }
  ctx.strokeStyle = shade(dim(SILO), 0.72);
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.beginPath(); // (its dome)
  ctx.ellipse(tx, ty, r * RX, r * RX * 0.7, 0, Math.PI, 0, false);
  ctx.ellipse(tx, ty, r * RX, r * RY, 0, 0, Math.PI, false);
  ctx.fillStyle = dim('#9aa3ad');
  ctx.fill();
  stroke(ctx, dim('#9aa3ad'), 0.8);
}

/** A round bale of hay, lying on its side along x. */
function bale(ctx, gx, gy) {
  const [x, y] = iso(gx, gy, 5);
  const [x2, y2] = iso(gx + 0.3, gy, 5);
  ctx.beginPath();
  ctx.moveTo(x, y - 5); ctx.lineTo(x2, y2 - 5); ctx.lineTo(x2, y2 + 5); ctx.lineTo(x, y + 5); ctx.closePath();
  ctx.fillStyle = shade(dim(HAY), 0.86);
  ctx.fill();
  stroke(ctx, dim(HAY), 0.6);
  ellipse(ctx, x2, y2, 3.6, 5.2, dim(HAY));
  stroke(ctx, dim(HAY), 0.6);
  ellipse(ctx, x2, y2, 1.6, 2.4, shade(dim(HAY), 0.8));
}

/** The farm in its yard, d at its middle: the farmhouse at the back left, the barn at the back right, its silo, bales. */
function drawFarmNow(ctx, d) {
  const [cx, cy] = [d.gx, d.gy];
  softShadow(ctx, ...iso(cx - 1.05, cy - 0.55), 34, 13, 0.3 * (1 - DARK * 0.6));
  softShadow(ctx, ...iso(cx + 0.55, cy - 1), 40, 15, 0.3 * (1 - DARK * 0.6));
  farmhouse(ctx, cx - 1.75, cy - 1.15, d.lit);
  barn(ctx, cx - 0.25, cy - 1.8);
  silo(ctx, cx + 1.55, cy - 1.5);
  for (const [a, b] of [[-1.25, 0.75], [-0.8, 1.05], [-0.25, 0.95]]) bale(ctx, cx + a, cy + b);
}
/** A farm, pre-drawn (sprites.js) once for each look; its windows' glow over it after dark. */
function drawFarm(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  const lit = d.lit && DARK > 0.25;
  stamp(ctx, `farm|${lit}|${Math.round(DARK * 32)}`, [x - 120, y - 112, x + 100, y + 56], (c) => drawFarmNow(c, d));
  if (lit) glow(ctx, ...iso(d.gx - 1.2, d.gy - 0.37, 14), 30, `rgba(255,210,130,${0.25 * DARK})`);
}

/** A cow (black and white, or brown) or a sheep, grazing, d.turn the way it faces. */
function drawBeast(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  const s = d.turn ? -1 : 1;
  softShadow(ctx, x + 1, y + 1, 8, 3, 0.3 * (1 - DARK * 0.6));
  if (d.type === 'sheep') {
    for (const [a, b] of [[-2.5, 0], [2.2, 0]]) { ctx.fillStyle = dim('#3b3a3a'); ctx.fillRect(x + a - 0.6, y - 3 + b, 1.2, 3); }
    ellipse(ctx, x, y - 5, 5.2, 3.6, dim('#f4f1ea'));
    stroke(ctx, dim('#d9d4c8'), 0.6);
    ellipse(ctx, x + s * 5.2, y - 5.6, 1.9, 1.6, dim('#3b3a3a'));
    return;
  }
  const brown = d.gx * 7 % 2 < 1;
  const coat = brown ? '#8a5a3a' : '#f2efe8';
  for (const a of [-3.4, -1.8, 2, 3.4]) { ctx.fillStyle = dim(brown ? '#5e3c26' : '#2f2f33'); ctx.fillRect(x + a - 0.6, y - 4, 1.2, 4); }
  ellipse(ctx, x, y - 6, 6, 3.2, dim(coat));
  stroke(ctx, dim(coat), 0.6);
  if (!brown) for (const [a, b, r] of [[-2, -6.5, 1.8], [1.8, -5.4, 1.4]]) ellipse(ctx, x + a, y + b, r, r * 0.8, dim('#2f2f33'));
  ellipse(ctx, x + s * 6.2, y - 4.6, 2.1, 1.7, dim(brown ? '#6e4630' : '#2f2f33')); // (its head, down at the grass)
}

export { drawFarm, drawBeast };
