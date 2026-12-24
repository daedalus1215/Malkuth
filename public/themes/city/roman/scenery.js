// Roman's ways, suburbs and country (R37–R38, R45–R47): no street lamps; milestones, street fountains, herms,
// umbrella pines and cypresses; a crossroads shrine (compitum) at each insula's main-way corner; tile-roofed houses
// and walled gardens in the suburbs; tomb monuments lining the lanes out of town; the country with a villa rustica,
// vineyards, olive groves, centuriated strips, oxen and sheep.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls } from '../../../fieldguide/japan.js';
import { stamp } from '../js/sprites.js';
import { decorAt as cityDecorAt, BLOOMS } from '../js/scenery.js';
import { plotScenery as cityPlot } from '../js/block.js';
import { zoneOf } from '../../../townflow/stores.js';
import { lotPower } from '../../../townflow/power.js';
import { landmarkScenery, earned } from './landmarks.js';
import { worksOf, worksAt, yardOf, drawYard, cypress, roundTree } from './yards.js';

const M = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const lookKey = () => `${Math.round(darkness() * 32)}|${mat('tile')}${mat('leaf')}${mat('plaster')}`;
const once = (ctx, key, gx, gy, bounds, draw) => { const [x, y] = iso(gx, gy); stamp(ctx, `r|${key}|${lookKey()}`, [x + bounds[0], y + bounds[1], x + bounds[2], y + bounds[3]], draw); };

/** A Roman tree: an umbrella pine or a cypress, s its size. */
function tree(ctx, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  const pine = hash2(Math.round(gx * 7), Math.round(s * 13)) < 0.6;
  const q = Math.round(s * 20) / 20;
  stamp(ctx, `r|tree|${pine}|${q}|${lookKey()}`, [x - 18 * q, y - 38 * q, x + 18 * q, y + 6 * q], (c) => {
    softShadow(c, x + 4 * q, y, 11 * q, 4 * q, 0.28 * (1 - darkness() * 0.6));
    c.fillStyle = M('trunk');
    c.fillRect(x - 1.3 * q, y - 14 * q, 2.6 * q, 14 * q);
    if (pine) {
      ellipse(c, x - 4 * q, y - 26 * q, 15 * q, 5.2 * q, M('leaf'));
      ellipse(c, x + 3 * q, y - 29 * q, 12 * q, 4.8 * q, M('leaf'));
      ellipse(c, x - 3 * q, y - 29 * q, 9 * q, 3.2 * q, M('leafLight'));
      for (const dx of [-8, 0, 8]) { c.fillStyle = M('trunk'); c.fillRect(x + dx * q - 0.6, y - 24 * q, 1.2, 10 * q); }
    } else {
      ellipse(c, x, y - 21 * q, 4.4 * q, 15 * q, M('leaf'));
      ellipse(c, x - 1 * q, y - 23 * q, 2.4 * q, 10 * q, M('leafLight'));
    }
  });
}

/** A street fountain at (gx, gy) (also at an aqueduct-fed insula's door). */
function fountain(ctx, gx, gy, t = 0) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = M('travertine');
  ctx.fillRect(x - 6, y - 5, 12, 5);
  ctx.beginPath(); ctx.ellipse(x, y - 5, 7, 3.2, 0, 0, Math.PI * 2); ctx.fillStyle = M('marble'); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - 5, 5, 2.1, 0, 0, Math.PI * 2); ctx.fillStyle = dim('#6d9ab8'); ctx.fill();
  ctx.fillStyle = M('bronze'); ctx.fillRect(x - 4, y - 16, 2, 11);
  for (let i = 0; i < 3; i++) {
    const r = (t * 0.9 + i / 3) % 1;
    ellipse(ctx, x - 2, y - 12 + r * 7, 1.2, 2, `rgba(210,238,250,${0.7 * (1 - r)})`);
  }
}

/** A Roman suburb house in its walled garden. */
function houseNow(ctx, d) {
  const { gx, gy } = d;
  const [x0, y0] = [gx - 0.36, gy - 0.3];
  const h = hash2(Math.round(gx * 3 + 1), Math.round(gy * 7 + 2));
  const wall = h < 0.4 ? M('stuccoWhite') : h < 0.75 ? M('romanOchre') : M('brick');
  softShadow(ctx, ...iso(gx, gy), 24, 8, 0.28 * (1 - darkness() * 0.6));
  // low garden wall, the path to the door
  box(ctx, x0 - 0.12, y0 - 0.12, 0.9, 0.08, 5, faceCols(M('travertine')));
  box(ctx, x0 - 0.12, y0 - 0.12, 0.08, 0.9, 5, faceCols(M('travertine')));
  walls(ctx, x0, y0, 0.75, 0.58, 0, 14, 'stuccoWhite', { posts: false });
  const W = faceCols(wall);
  ctx.fillStyle = wall;
  box(ctx, x0, y0, 0.75, 0.58, 14, W);
  roof(ctx, [x0, y0, x0 + 0.75, y0 + 0.58], 14, 9, 0.06, 'tile');
  const on = d.lit && lit();
  ctx.fillStyle = on ? '#ffd58a' : dim('#3a2c24');
  const [wx, wy] = iso(x0 + 0.45, y0 + 0.58, 6);
  ctx.fillRect(wx - 2, wy - 5, 4, 5);
  const [dx, dy] = iso(x0 + 0.16, y0 + 0.58, 0);
  ctx.fillStyle = M('darkwood'); ctx.fillRect(dx - 1.5, dy - 8, 3, 8);
  if (h > 0.55) cypress(ctx, gx + 0.45, gy - 0.25, 0.8);
}
function house(ctx, d) {
  const { gx, gy } = d;
  const on = d.lit && lit();
  once(ctx, `house|${d.roof || ''}|${on}|${hash2(Math.round(gx * 3 + 1), Math.round(gy * 7 + 2)) > 0.55}`, gx, gy, [-50, -56, 50, 26], (c) => houseNow(c, d));
  if (on) glow(ctx, ...iso(gx - 0.1, gy + 0.4, 8), 16, `rgba(255,205,130,${0.28 * darkness()})`);
}

/** A villa rustica: tile-roofed farmhouse round a yard, a threshing floor, a cypress. */
function farmhouse(ctx, d) {
  const { gx, gy } = d;
  once(ctx, `farm|${d.lit && lit()}|${d.seed > 0.5}`, gx, gy, [-70, -72, 110, 62], (c) => farmhouseNow(c, d));
  if (d.lit && lit()) glow(ctx, ...iso(gx + 0.5, gy + 1.0, 6), 16, `rgba(255,205,130,${0.3 * darkness()})`);
}
function farmhouseNow(ctx, d) {
  const [gx, gy] = [d.gx - 0.2, d.gy - 0.2];
  walls(ctx, gx, gy, 1.5, 1.0, 0, 12, 'stuccoWhite', { n: 4, post: 'timber' });
  roof(ctx, [gx, gy, gx + 1.5, gy + 1.0], 12, 10, 0.12, 'tile');
  // walled courtyard and an olive press or threshing floor
  box(ctx, gx - 0.25, gy + 1.15, 1.9, 0.08, 5, faceCols(M('travertine')));
  box(ctx, gx - 0.25, gy, 0.08, 1.15, 5, faceCols(M('travertine')));
  poly(ctx, [iso(gx + 0.2, gy + 1.3), iso(gx + 1.2, gy + 1.3), iso(gx + 1.2, gy + 2.0), iso(gx + 0.2, gy + 2.0)], dim('#d8c48a'));
  cypress(ctx, gx + 1.8, gy - 0.1, 1.1);
  if (d.lit && lit()) { const [lx, ly] = iso(gx + 0.6, gy + 1.0, 6); ellipse(ctx, lx, ly, 1.8, 2.4, '#ffd58a'); }
}
function beast(ctx, d) {
  const { gx, gy } = d;
  const [x, y] = iso(gx, gy);
  if (d.type === 'sheep') {
    ellipse(ctx, x, y - 4, 3.4, 2.4, dim('#f0ebe0'));
    ellipse(ctx, x + 3, y - 5, 1.8, 1.6, dim('#d8d0c0'));
    ctx.strokeStyle = dim('#5a4a3a'); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x - 2, y); ctx.moveTo(x + 2, y - 2); ctx.lineTo(x + 2, y); ctx.stroke();
  } else { // an ox / plough beast
    box(ctx, gx - 0.24, gy - 0.1, 0.46, 0.2, 6, faceCols(dim('#6a5238')), 4);
    box(ctx, gx + 0.2, gy - 0.07, 0.13, 0.14, 4, faceCols(dim('#5a4430')), 7);
    ctx.strokeStyle = dim('#4a3828'); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x - 6, y - 6); ctx.moveTo(x + 5, y); ctx.lineTo(x + 5, y - 6); ctx.stroke();
  }
}
function estateDecor(ctx, d, t) {
  const { gx, gy } = d;
  const [x, y] = iso(gx, gy);
  if (d.type === 'flood') { // a brazier in place of a floodlight
    ctx.fillStyle = M('bronze'); ctx.fillRect(x - 1.2, y - 18, 2.4, 18);
    ellipse(ctx, x, y - 20, 4, 2, M('bronze'));
    if (lit()) { glow(ctx, x, y - 22, 26, alpha('#ff9a40', 0.6 * darkness())); ellipse(ctx, x, y - 23, 2, 3.2, '#ffc04a'); }
    return;
  }
  if (d.type === 'lorry') { // an ox cart in its bay
    box(ctx, gx - 0.28, gy - 0.15, 0.45, 0.3, 3, faceCols(dim('#a07a50')), 4);
    for (const v of [-0.15, 0.15]) { const [wx, wy] = iso(gx, gy + v, 2); ellipse(ctx, wx, wy, 2.5, 3.3, dim('#5a4030')); }
    box(ctx, gx + 0.2, gy - 0.06, 0.2, 0.12, 5, faceCols(dim('#6a5238')), 3);
    return;
  }
  // amphora stacks and bales
  for (let i = 0; i < (d.n || 2); i++) {
    const [px, py] = iso(gx - 0.2 + i * 0.22, gy, 2);
    ellipse(ctx, px, py - 4, 3, 5, dim('#b98f5a'));
    ellipse(ctx, px, py - 9, 1.3, 1, dim('#8a6440'));
  }
}

function compitum(ctx, gx, gy) {
  once(ctx, 'compitum', gx, gy, [-34, -44, 34, 34], (c) => {
    const [x, y] = iso(gx, gy);
    c.fillStyle = M('travertine');
    c.fillRect(x - 7, y - 3, 14, 5);
    c.fillStyle = M('marble');
    c.fillRect(x - 2.5, y - 13, 5, 11);
    poly(c, [[x - 8, y - 13], [x, y - 21], [x + 8, y - 13]], M('terracotta'));
    ellipse(c, x, y - 9, 2, 2, M('gold'));
    cypress(c, gx - 0.3, gy + 0.1, 0.8);
  });
}

// ---------- ways ----------
function middle(ctx, t) {
  // the forum's middle: a round shrine of the city's guardian and a cypress, in place of City's clock tower
  const [cx, cy] = iso(0.5, 0.5);
  softShadow(ctx, cx + 24, cy + 6, 54, 18, 0.3 * (1 - darkness() * 0.6));
  box(ctx, 0, 0, 1, 1, 10, faceCols(M('travertine')));
  ctx.fillStyle = M('marble');
  ctx.fillRect(cx - 24, cy - 52, 48, 42);
  ctx.fillStyle = dim(M('marble'), 0.92);
  ctx.fillRect(cx + 8, cy - 52, 16, 42);
  // columns round the front
  for (let i = 0; i < 5; i++) {
    const [px, py] = iso(0.05 + i * 0.225, 1.0, 10);
    ctx.fillStyle = M('marble'); ctx.fillRect(px - 1.8, py - 34, 3.6, 34);
    ctx.fillRect(px - 2.6, py - 34, 5.2, 2.4);
  }
  tile(ctx, cx - 30, cy - 70, 60, 20, M('terracotta'));
  const [tx, ty] = iso(0.5, 0.5, 76);
  ellipse(ctx, tx, ty, 3.4, 3.8, M('gold'));
  cypress(ctx, 2.2, 2.0, 1.7);
  cypress(ctx, -0.3, 2.4, 1.4);
}
function tile(ctx, x, y, w, h, fill) {
  poly(ctx, [[x + 5, y], [x + w - 5, y], [x + w, y + h], [x, y + h]], fill);
  ctx.strokeStyle = M('ridge'); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + w - 5, y); ctx.stroke();
}

// ---------- the hooks ----------
function plotScenery(p, lot) {
  const out = (cityPlot(p, lot) || [])
    .filter((s) => !['car', 'lorry', 'bays', 'lamp', 'statue', 'arch', 'garden'].includes(s.kind))
    .map((s) => (s.kind === 'tree' ? { ...s, draw: (ctx, t) => { const [gx, gy] = s.at || [p.ox + 0.5, p.oy + 0.5]; tree(ctx, gx, gy, 0.85); } } : s));
  out.push({ kind: 'compitum', d: p.ox + p.oy + 10.5, draw: (ctx) => compitum(ctx, p.ox + 10.6, p.oy + 9.2) });
  const z = zoneOf(p.key);
  const [wx, wy] = worksAt(p);
  if (z === 'industry') out.push({ kind: 'works', d: wx + wy + 1.6, draw: (ctx, t) => drawYard(ctx, wx, wy, worksOf(p), t || 0) });
  else {
    const y = yardOf(p, z);
    if (y) out.push({ kind: 'yard', d: wx + wy + 1.6, draw: (ctx, t) => drawYard(ctx, wx, wy, y, t || 0) });
  }
  out.push(...landmarkScenery(p, earned(lot?.allTimeMs)));
  if (lotPower(p.key).on) { // the aqueduct reaches the insula: a street fountain at its door
    const [gx, gy] = [p.ox + 4.55, p.oy + 10.1];
    out.push({ kind: 'fountain', d: gx + gy, draw: (ctx, t) => fountain(ctx, gx, gy, t || 0) });
  }
  return out;
}

function drawDecor(ctx, d, t) {
  const [x, y] = iso(d.gx, d.gy);
  if (d.type === 'tree' || d.type === 'palm') return tree(ctx, d.gx, d.gy, d.s || 1);
  if (d.type === 'house') return house(ctx, d);
  if (d.type === 'farm') return farmhouse(ctx, d);
  if (d.type === 'cow' || d.type === 'sheep') return beast(ctx, d);
  if (d.type === 'flood' || d.type === 'lorry' || d.type === 'boxes') return estateDecor(ctx, d, t);
  if (d.type === 'shrub') {
    softShadow(ctx, x + 2, y, 8 * (d.s || 1), 4 * (d.s || 1), 0.25 * (1 - darkness() * 0.6));
    ellipse(ctx, x, y - 5 * (d.s || 1), 7 * (d.s || 1), 5 * (d.s || 1), M('leaf'));
    ellipse(ctx, x - 2, y - 7 * (d.s || 1), 4 * (d.s || 1), 3 * (d.s || 1), M('leafLight'));
    return;
  }
  for (let i = 0; i < 3; i++) ellipse(ctx, x - 8 + i * 7, y - 2 + ((i * 5) % 3), 1.8, 1.8, dim(d.c || BLOOMS[0], 0.7));
}

const drawLamp = () => {};
const decorAt = cityDecorAt;
const drawCenter = middle;
export { decorAt, drawDecor, drawLamp, drawCenter, plotScenery, tree, fountain, compitum, house, farmhouse };
