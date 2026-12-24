// Roman's headquarters (R18–R20): a basilica on every insula, a long colonnaded hall with a clerestory, red-tile roof
// and a pediment toward the street, the project's colour hanging as a banner between its front columns. On an
// industrial insula it is a collegium: a guild hall of brick with a portico and a small courtyard. At 120 h the
// basilica is crowned with gilded roof tiles and a gilded quadriga on its pediment.
import { iso, hash, ellipse, poly, glow, alpha, castShadow, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, base as stoneBase } from '../../../fieldguide/japan.js';
import { HQ } from '../js/tower.js';
import { earned } from './landmarks.js';
import { tree, fountain } from './scenery.js';
import { lotPower } from '../../../townflow/power.js';

const T = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const formOf = (key) => {
  const h = hash(String(key || ''));
  return { cols: [6, 8, 10][h % 3], apse: ((h >> 3) & 1) === 1, seed: h % 997 };
};

function drawBasilica(ctx, p, { t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#8f3a2b';
  const { cols, apse } = formOf(p.key);
  const S = faceCols(T('marble'));
  const podiumTop = stoneBase(ctx, [x, y, x + w, y + d], 0, 9, 'cut', 0.14);
  const [x0, y0, x1, y1] = [podiumTop[0] + 0.12, podiumTop[1] + 0.12, podiumTop[2] - 0.12, podiumTop[3] - 0.12];
  const z0 = 9;
  // front steps
  for (let i = 0; i < 3; i++) box(ctx, x + w / 2 - 0.5 + i * 0.05, y + d + i * 0.06, 1.0 - i * 0.1, 0.16, 2, faceCols(T('travertine')), 7 - i * 2);
  // apse at the back
  if (apse) {
    const [ax, ay] = iso(x + w / 2, y0 + 0.1, z0 + 10);
    ellipse(ctx, ax, ay, 20, 12, S.left);
    ellipse(ctx, ax, ay - 4, 18, 8, T('terracotta'));
  }
  // main hall: walls, clerestory, red tile roof
  const hall = [x0, y0, x1, y1 - 0.28];
  const h = 24;
  walls(ctx, hall[0], hall[1], hall[2] - hall[0], hall[3] - hall[1], z0, h, 'marble', { posts: false });
  // clerestory windows
  const nWin = 5;
  for (let i = 0; i < nWin; i++) {
    const u0 = hall[0] + 0.18 + (i / nWin) * (hall[2] - hall[0] - 0.36);
    const u1 = u0 + (hall[2] - hall[0] - 0.36) / nWin * 0.55;
    const win = lit() && ((i + (p.key?.length || 0)) % 3 === 0) ? '#ffd58a' : dim('#53687a');
    poly(ctx, [iso(u0, hall[3], z0 + 19), iso(u1, hall[3], z0 + 19), iso(u1, hall[3], z0 + 23), iso(u0, hall[3], z0 + 23)], win);
  }
  // portico columns across the front (+y face)
  const colTop = z0 + 18;
  for (let i = 0; i < cols; i++) {
    const u = hall[0] + 0.08 + (i / (cols - 1)) * (hall[2] - hall[0] - 0.16);
    const [px, py] = iso(u, y1 - 0.02, z0);
    const col = i % 2 ? T('marble') : T('travertine');
    ctx.fillStyle = col;
    ctx.fillRect(px - 1.6, py - colTop, 3.2, colTop);
    ctx.fillStyle = dim(col, 1.15);
    ctx.fillRect(px - 2.4, py - colTop, 4.8, 2.2);
    ctx.fillRect(px - 2.4, py - 2, 4.8, 2);
  }
  // entablature and pediment toward the street
  box(ctx, hall[0], hall[3] - 0.12, hall[2] - hall[0], 0.3, 4, faceCols(T('travertine')), colTop);
  const pedZ = colTop + 4;
  const [lx, ly] = iso(hall[0] - 0.05, hall[3], pedZ);
  const [mx, my] = iso((hall[0] + hall[2]) / 2, hall[3], pedZ + 12);
  const [rx, ry] = iso(hall[2] + 0.05, hall[3], pedZ);
  inkPoly(ctx, [[lx, ly], [mx, my], [rx, ry]], T('marble'));
  ctx.strokeStyle = T('stoneJoint');
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(mx, my); ctx.lineTo(rx, ry); ctx.stroke();
  const top = roof(ctx, [hall[0], hall[1], hall[2], hall[3]], z0 + h, 10, 0.22, 'tile');
  // banner in the project's colour between front columns
  const [bx, by] = iso(hall[0] + 0.42, hall[3] + 0.02, colTop - 2);
  poly(ctx, [[bx, by], [bx + 8, by + 4], [bx + 8, by + 20], [bx, by + 16]], dim(accent));
  if (crowned) { // gilded roof tiles and quadriga on the pediment
    ctx.strokeStyle = T('gold');
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(...iso(top.R1[0], top.R1[1], top.zr)); ctx.lineTo(...iso(top.R2[0], top.R2[1], top.zr)); ctx.stroke();
    quadriga(ctx, mx, my - 2, accent);
  }
  // braziers at the steps after dark
  if (lit()) {
    for (const u of [x + 0.55, x + w - 0.55]) {
      const [fx, fy] = iso(u, y + d + 0.3, 8);
      glow(ctx, fx, fy, 22, alpha('#ffb460', 0.5 * darkness()));
      ellipse(ctx, fx, fy, 2, 3, '#ffcf7a');
    }
  }
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(x + w / 2, y + d / 2, top.zr + 12);
  return { x0: hx - 110, y0: ty, x1: hx + 110, y1: hy + 32 };
}

function quadriga(ctx, x, y, accent) {
  const gold = T('gold');
  // four horses in a row and the chariot behind them
  for (let i = 0; i < 4; i++) {
    const dx = -16 + i * 9;
    ellipse(ctx, x + dx, y - 6, 3, 4.4, gold);
    ctx.fillStyle = gold;
    ctx.fillRect(x + dx - 1, y - 4, 2, 7);
    ellipse(ctx, x + dx, y - 11, 1.8, 2.2, gold);
  }
  poly(ctx, [[x - 8, y - 2], [x + 8, y - 2], [x + 6, y - 10], [x - 6, y - 10]], gold);
  ellipse(ctx, x - 11, y - 2, 3.2, 3.2, dim(accent));
  ellipse(ctx, x + 11, y - 2, 3.2, 3.2, dim(accent));
}

function drawCollegium(ctx, p, { t = 0 } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#8f3a2b';
  const S = faceCols(T('brick'));
  stoneBase(ctx, [x + 0.15, y + 0.3, x + w - 0.15, y + d - 0.35], 0, 5, 'cut', 0.08);
  // courtyard wall
  walls(ctx, x + 0.2, y + 1.85, 2.2, 0.12, 5, 8, 'brick', { posts: false, n: 5 });
  box(ctx, x + 1.1, y + 1.95, 0.5, 0.16, 12, faceCols(T('timber')));
  // guild hall at the back
  const hall = [x + 0.35, y + 0.35, x + w - 0.35, y + 1.75];
  walls(ctx, hall[0], hall[1], hall[2] - hall[0], hall[3] - hall[1], 5, 22, 'brick', { n: 4, post: 'timber' });
  for (let i = 0; i < 4; i++) {
    const [px, py] = iso(hall[0] + 0.25 + i * 0.55, hall[3], 12);
    ctx.fillStyle = lit() ? '#ffd58a' : dim('#3a2c24');
    ctx.fillRect(px - 3, py - 7, 6, 7);
  }
  const r = roof(ctx, hall, 27, 7, 0.12, 'tile');
  // portico across the front and a small bell
  for (let i = 0; i < 4; i++) {
    const u = hall[0] + 0.15 + i * 0.68;
    const [px, py] = iso(u, hall[3] + 0.25, 5);
    ctx.fillStyle = T('travertine');
    ctx.fillRect(px - 1.4, py - 20, 2.8, 20);
  }
  box(ctx, hall[0] + 0.12, hall[3] + 0.16, hall[2] - hall[0] - 0.24, 0.2, 3, faceCols(T('travertine')), 25);
  // brazier and a guild banner
  const [bx, by] = iso(x + 2.55, y + 2.5, 5);
  ctx.fillStyle = T('bronze'); ctx.fillRect(bx - 2.2, by - 16, 4.4, 16);
  poly(ctx, [[bx - 6, by - 16], [bx + 6, by - 16], [bx + 5, by - 30], [bx - 5, by - 30]], dim(accent));
  if (lit()) { glow(ctx, bx, by - 16, 22, alpha('#ffb460', 0.45 * darkness())); ellipse(ctx, bx, by - 18, 2.4, 3.4, '#ffcf7a'); }
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(x + w / 2, y + d / 2, r.zr + 12);
  return { x0: hx - 100, y0: ty, x1: hx + 100, y1: hy + 30 };
}

function hqShadow(ctx, p, industrial) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  castShadow(ctx, x, y, w, d, industrial ? 40 : 62, 0.26 * (1 - darkness() * 0.75));
}

function plotScenery(p, lot, { cityPlot, agentShadows } = {}) {
  const out = (cityPlot ? cityPlot(p, lot) || [] : [])
    .filter((s) => !['car', 'lorry', 'bays', 'lamp', 'statue', 'arch', 'garden'].includes(s.kind))
    .map((s) => (s.kind === 'tree' ? { ...s, draw: (ctx, t) => { const [gx, gy] = s.at || [p.ox + 0.5, p.oy + 0.5]; tree(ctx, gx, gy, 0.9); } } : s));
  const n = earned(lot?.allTimeMs);
  out.push(...landmarkScenery(p, n));
  if (lotPower(p.key).on) {
    const [gx, gy] = [p.ox + HQ[0] + HQ[2] + 0.35, p.oy + HQ[1] + HQ[3] - 0.35];
    out.push({ kind: 'fountain', d: gx + gy, draw: (ctx, t) => fountain(ctx, gx, gy, t || 0) });
  }
  return out;
}

import { landmarkScenery } from './landmarks.js';

export { drawBasilica, drawCollegium, hqShadow, plotScenery, quadriga };
