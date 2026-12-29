// Western's ways, suburbs and country (W37-W38, W45-W46): kerosene post lamps (no electric street lights), dirt and
// boardwalk decor, hitching rails and water troughs, a hitching rail at the main-way corner of each lot, clapboard
// houses behind board fences and cottonwoods in the suburbs, and farms, cattle and sheep out in the country. Agents
// stay storefronts; what stands where is City's (country.js, cityDecorAt, cityPlot), dressed in Western's materials.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { stamp } from '../js/sprites.js';
import { decorAt as cityDecorAt, drawDecor as cityDrawDecor, BLOOMS } from '../js/scenery.js';
import { plotScenery as cityPlot } from '../js/block.js';
import { underItem } from '../js/build.js';
import { zoneOf } from '../../../townflow/stores.js';
import { landmarkScenery, earned } from './landmarks.js';
import { worksOf, worksAt, yardOf, drawYard } from './yards.js';
import { drawFarm, drawBeast } from '../js/farm.js';
import { drawLorry, drawBoxes, drawFlood } from '../js/estate.js';

const M = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const lookKey = () => `${Math.round(darkness() * 32)}|${mat('leaf')}|${mat('boardwalk')}|${mat('timber')}`;

// Clapboard and adobe walls, shingle and barn-red roofs for suburb houses (W45: clapboard houses, board fences).
const WALLS = ['#efe2c8', '#d8c9a8', '#c9a37a', '#b79a74', '#e3d5b8'];
const ROOFS = ['#a44836', '#8a5a46', '#7a5a3e', '#8f4a38', '#6a5a48'];

function decorAt(x, y, clear) {
  const base = cityDecorAt(x, y, clear);
  if (!base) return null;
  if (base.type === 'house') {
    const h = Math.floor(hash2(x + 13, y + 7) * WALLS.length);
    const r = Math.floor(hash2(x + 3, y + 29) * ROOFS.length);
    return { ...base, wall: WALLS[h], roof: ROOFS[r] };
  }
  return base;
}

// board fence rails along a line on the ground from (ax, ay) to (bx, by)
function railFence(ctx, ax, ay, bx, by, gap = null) {
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.round(len / 0.42));
  const segOk = (t0, t1) => !gap || t1 <= gap[0] || t0 >= gap[1];
  ctx.strokeStyle = M('timber');
  ctx.lineWidth = 1.1;
  for (const z of [4, 8]) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      if (!segOk(t0, t1)) continue;
      ctx.moveTo(...iso(ax + (bx - ax) * t0, ay + (by - ay) * t0, z));
      ctx.lineTo(...iso(ax + (bx - ax) * t1, ay + (by - ay) * t1, z));
    }
    ctx.stroke();
  }
  ctx.strokeStyle = M('darkwood');
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (gap && t > gap[0] && t < gap[1]) continue;
    const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    ctx.moveTo(...iso(x, y, 0)); ctx.lineTo(...iso(x, y, 10));
  }
  ctx.stroke();
}

function westernHouse(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  const nightWin = lit() && d.lit;
  stamp(ctx, `w|house|${d.wall}|${d.roof}|${d.fenceX}|${d.fenceY}|${nightWin}|${lookKey()}`, [x - 38, y - 44, x + 40, y + 26], (c) => {
    const x0 = d.gx - 0.37, y0 = d.gy - 0.32, w = 0.74, dd = 0.64, h = 14, r = 9;
    const x1 = x0 + w, y1 = y0 + dd, ym = y0 + dd / 2;
    const g0 = d.gx - 0.46, g1 = d.gx + 0.46, f0 = d.gy - 0.45, f1 = d.gy + 0.45;
    if (d.fenceY !== false) railFence(c, g0, f0, g1, f0);
    if (d.fenceX !== false) railFence(c, g0, f0, g0, f1);
    // path to the gate, packed dirt
    poly(c, [iso(d.gx - 0.06, y1, 0), iso(d.gx + 0.08, y1, 0), iso(d.gx + 0.08, f1, 0), iso(d.gx - 0.06, f1, 0)], dim('#cbb58f'));
    softShadow(c, x + 5, y + 2, 22, 7, 0.26 * (1 - darkness() * 0.6));
    const W = faceCols(dim(d.wall || '#efe2c8'), 1, 0.9, 0.76);
    box(c, x0, y0, w, dd, h, W, 0);
    // chimney
    box(c, x1 - 0.18, y0 + 0.08, 0.1, 0.1, r + 2, faceCols(M('brickFront')), h - 2);
    // gable board roof along x
    const R = faceCols(dim(d.roof || '#8a5a46'), 1, 0.92, 0.75);
    const e = 0.06;
    inkPoly(c, [iso(x0 - e, y0 - e, h), iso(x1 + e, y0 - e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.right, R.left);
    inkPoly(c, [iso(x1, y0, h), iso(x1, y1, h), iso(x1, ym, h + r)], W.left, W.left);
    inkPoly(c, [iso(x0 - e, y1 + e, h), iso(x1 + e, y1 + e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.left, R.left);
    c.beginPath();
    for (const k of [0.33, 0.66]) { c.moveTo(...iso(x0 - e, y1 + e - (y1 + e - ym) * k, h + r * k)); c.lineTo(...iso(x1 + e, y1 + e - (y1 + e - ym) * k, h + r * k)); }
    stroke(c, dim(d.roof || '#8a5a46'), 0.45);
    // boardwalk stoop, door and windows (skewed onto the faces)
    box(c, x0 + 0.02, y1, 0.42, 0.2, 2, faceCols(M('boardwalk')), 0);
    quadOnY(c, y1, x0 + 0.12, x0 + 0.28, 2, 11, dim('#5a3a26'));
    const glass = nightWin ? '#ffd080' : dim('#8f9498');
    quadOnY(c, y1, x0 + 0.38, x0 + 0.6, 5, 11, glass);
    quadOnX(c, x1, y0 + 0.18, y0 + 0.46, 5, 11, nightWin ? '#ffcf8a' : dim('#8a8f8a'));
    if (nightWin) glow(c, ...iso(x0 + 0.49, y1 + 0.1, 8), 14, alpha('#ffb86a', 0.3 * darkness()));
    // near board fences, with the gate gap by the path
    if (d.fenceY !== false) railFence(c, g0, f1, g1, f1, [0.36, 0.6]);
    if (d.fenceX !== false) railFence(c, g1, f0, g1, f1, [0.68, 0.92]);
  });
}

function cottonwood(ctx, x, y, s, t, gx) {
  const k = Math.round(((Math.sin(t * 0.7 + gx) + 1) / 2) * 4);
  const z = Math.round(s * 20) / 20;
  stamp(ctx, `w|tree|${z}|${k}|${lookKey()}`, [x - 18 * z, y - 42 * z, x + 20 * z, y + 8 * z], (c) => {
    const sway = (k / 4 - 0.5) * 3 * z;
    softShadow(c, x + 4 * z, y, 15 * z, 5.5 * z, 0.26 * (1 - darkness() * 0.6));
    c.fillStyle = M('trunk');
    c.fillRect(x - 1.7 * z, y - 18 * z, 3.4 * z, 18 * z);
    for (const [dx, dy, r, col] of [[-6, 24, 10, 'leaf'], [6, 25, 9, 'leaf'], [0, 33, 10, 'leafLight'], [-2, 18, 7, 'leaf']]) {
      ellipse(c, x + (dx * s + sway * 0.3) * z, y - dy * z, r * z, r * 0.6 * z, M(col));
    }
  });
}

function shrub(ctx, x, y, s) {
  softShadow(ctx, x, y, 9 * s, 4 * s, 0.2 * (1 - darkness() * 0.6));
  for (const [dx, dy, r, col] of [[-3, 4, 6, 'leaf'], [3, 5, 5, 'leafLight'], [0, 7, 5, 'leaf']]) ellipse(ctx, x + dx * s, y - dy * s, r * s, r * 0.55 * s, M(col));
}

function drawLamp(ctx, l) {
  if (!l || underItem(l.gx, l.gy)) return;
  const [px, py] = iso(l.gx, l.gy);
  const on = darkness() > 0.25;
  if (on) {
    glow(ctx, px + 4, py + 1, 44, alpha('#ffb86a', 0.22 * darkness()), 0.5); // amber pool on the dust
    glow(ctx, px + 4, py - 23, 22, alpha(mat('lampLight') || '#ffb86a', 0.4 * darkness()));
  }
  // timber post with iron cross-arm and a hanging oil lantern (no electric street light)
  ctx.strokeStyle = M('darkwood');
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px, py - 28);
  ctx.moveTo(px, py - 27); ctx.lineTo(px + 6, py - 27);
  ctx.stroke();
  ctx.strokeStyle = M('iron');
  ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(px + 4, py - 27); ctx.lineTo(px + 4, py - 25); ctx.stroke();
  ctx.fillStyle = dim('#3a3530');
  ctx.fillRect(px + 1.5, py - 25, 5, 6);
  ctx.fillStyle = on ? '#ffd28a' : dim('#8a7a5a');
  ctx.fillRect(px + 2.4, py - 23.8, 3.2, 3.8);
}

function drawDecor(ctx, d, t) {
  if (!d || d.gx == null || underItem(d.gx, d.gy)) return;
  const [px, py] = iso(d.gx, d.gy);
  if (d.type === 'house') return westernHouse(ctx, d);
  if (d.type === 'palm' || d.type === 'tree') return cottonwood(ctx, px, py, d.s || 1, t || 0, d.gx);
  if (d.type === 'shrub') return shrub(ctx, px, py, d.s || 1);
  if (d.type === 'flowers') {
    ellipse(ctx, px, py, 7, 3, M('leaf'));
    for (let i = 0; i < 3; i++) ellipse(ctx, px - 4 + i * 4, py - 2 + ((i * 5) % 3), 1.8, 1.8, dim(d.c || BLOOMS[i % BLOOMS.length], 0.8));
    return;
  }
  if (d.type === 'farm') return drawFarm(ctx, d);
  if (d.type === 'cow' || d.type === 'sheep') return drawBeast(ctx, d);
  if (d.type === 'lorry') return drawLorry(ctx, d);
  if (d.type === 'boxes') return drawBoxes(ctx, d);
  if (d.type === 'flood') return drawFlood(ctx, d);
  return cityDrawDecor(ctx, d, t);
}

function drawCenter() { /* no civic clock tower in Western: the county courthouses stand on the blocks */ }

function plotScenery(p, lot) {
  const out = (cityPlot(p, lot) || [])
    .filter((s) => !['car', 'lorry', 'bays', 'lamp', 'statue', 'arch', 'garden'].includes(s.kind))
    .map((s) => (s.kind === 'tree'
      ? { ...s, draw: (ctx, t) => { const [gx, gy] = s.at || [p.ox + 0.5, p.oy + 0.5]; const [px, py] = iso(gx, gy); cottonwood(ctx, px, py, 0.9, t || 0, gx); } }
      : s));
  out.push(...landmarkScenery(p, earned(lot?.allTimeMs)));
  // zone piece: frontier works on a mine lot, else its zone's yard piece, in the lot's works corner (as Roman)
  const zone = zoneOf(p.key);
  const kind = zone === 'industry' ? worksOf(p) : yardOf(p, zone);
  const [wx, wy] = worksAt(p);
  if (kind) out.push({ kind: 'yard', d: wx + wy + 1.6, draw: (ctx, t) => drawYard(ctx, wx, wy, kind, t || 0) });
  // hitching rail and water trough at the lot's main-way corner
  const hx = p.ox + 8.6, hy = p.oy + 9.35;
  out.push({ kind: 'hitch', d: hx + hy + 0.6, draw: (ctx) => {
    ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 1.4; ctx.beginPath();
    for (const u of [0, 0.9]) { ctx.moveTo(...iso(hx + u, hy, 0)); ctx.lineTo(...iso(hx + u, hy, 8)); }
    ctx.moveTo(...iso(hx, hy, 7)); ctx.lineTo(...iso(hx + 0.9, hy, 7));
    ctx.stroke();
    box(ctx, hx + 0.15, hy + 0.18, 0.6, 0.24, 4, faceCols(M('boardwalk')), 0);
    poly(ctx, [iso(hx + 0.2, hy + 0.22, 4), iso(hx + 0.7, hy + 0.22, 4), iso(hx + 0.7, hy + 0.38, 4), iso(hx + 0.2, hy + 0.38, 4)], dim('#5f8ea0'));
  } });
  return out;
}

export { decorAt, drawDecor, drawLamp, drawCenter, plotScenery };
