// Western's ways, suburbs and country (W37-W38, W45-W47): no electric street lights (oil/kerosene lamps), dirt/boardwalk
// decor, hitching rails and troughs, a hitching post at the main-way corner of each lot, western houses/yards in the
// suburbs, ranch/country scenery. Agents stay storefronts; scenery uses the same grid helpers as City.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, walls, roof } from '../../../fieldguide/japan.js';
import { stamp } from '../js/sprites.js';
import { decorAt as cityDecorAt, BLOOMS } from '../js/scenery.js';
import { plotScenery as cityPlot } from '../js/block.js';
import { zoneOf } from '../../../townflow/stores.js';
import { lotPower } from '../../../townflow/power.js';
import { landmarkScenery, earned } from './landmarks.js';
import { worksOf, worksAt, yardOf, drawYard } from './yards.js';
import { drawFarm, drawBeast } from '../js/farm.js';
import { drawLorry, drawBoxes, drawFlood } from '../js/estate.js';

const M = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const lookKey = () => `${Math.round(darkness() * 32)}|${mat('leaf')}`;

function shrub(ctx, x, y, s, t, gx) {
  softShadow(ctx, x, y, 10 * s, 4 * s, 0.2 * (1 - darkness() * 0.6));
  for (const [dx, dy, r, c] of [[-3, 5, 6, 'leaf'], [3, 6, 5, 'leafLight'], [0, 8, 5, 'leaf']]) ellipse(ctx, x + dx * s, y - dy * s, r * s, r * 0.55 * s, M(c));
}
function cottonwood(ctx, x, y, s, t, gx) {
  const sway = Math.sin(t * 0.6 + gx) * 1.5 * s;
  softShadow(ctx, x + 3 * s, y, 16 * s, 6 * s, 0.28 * (1 - darkness() * 0.6));
  ctx.fillStyle = M('trunk'); ctx.fillRect(x - 1.8 * s, y - 18 * s, 3.6 * s, 18 * s);
  for (const [dx, dy, r, c] of [[-6 + sway*0.3, 28, 10, 'leaf'], [6 + sway*0.3, 30, 9, 'leaf'], [0 + sway*0.5, 36, 8, 'leafLight'], [-2 + sway*0.2, 20, 7, 'leaf']]) ellipse(ctx, x + dx * s, y - dy * s, r * s, r * 0.58 * s, M(c));
}
function rr(ctx,x,y,w,h,r,f){ ctx.fillStyle=f; ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); ctx.fill(); }
function cactus(ctx, x, y, s) {
  ctx.fillStyle = dim('#6f8a4a');
  rr(ctx, x - 2 * s, y - 18 * s, 4 * s, 18 * s, 2, ctx.fillStyle);
  rr(ctx, x - 8 * s, y - 14 * s, 6 * s, 3 * s, 1.5, ctx.fillStyle);
  rr(ctx, x - 8 * s, y - 20 * s, 3 * s, 7 * s, 1.5, ctx.fillStyle);
  rr(ctx, x + 2 * s, y - 12 * s, 6 * s, 3 * s, 1.5, ctx.fillStyle);
  rr(ctx, x + 5 * s, y - 17 * s, 3 * s, 6 * s, 1.5, ctx.fillStyle);
}
function flowers(ctx, x, y, s, gx) {
  for (let i = 0; i < 4; i++) ellipse(ctx, x + (i - 1.5) * 3, y - 2 - (i % 2) * 2, 2.2, 2.2, dim(BLOOMS[(gx + i) % BLOOMS.length]));
  ellipse(ctx, x, y, 8, 3, M('leaf'));
}

// kerosene/oil lamp post
function drawLamp(ctx, x, y, _cell, i = 0) {
  const [px, py] = iso(x + 0.5, y + 0.5);
  stamp(ctx, `wlamp|${i & 1}|${lit() ? 1 : 0}|${lookKey()}`, [px - 12, py - 44, px + 12, py + 6], (c) => {
    softShadow(c, px, py + 1, 6, 2.5, 0.22);
    c.strokeStyle = M('iron'); c.lineWidth = 1.4; c.beginPath(); c.moveTo(px, py + 2); c.lineTo(px, py - 30); c.stroke();
    c.fillStyle = dim('#4a443e'); c.fillRect(px - 3, py - 35, 6, 7);
    if (lit()) { glow(c, px, py - 31, 34, alpha(mat('lampLight') || '#ffb86a', 0.45 * darkness())); ellipse(c, px, py - 31, 1.8, 2.8, '#ffd28a'); }
    else { ellipse(c, px, py - 31, 1.4, 2.2, dim('#8a7a5a')); }
  });
}
function decorAt(x, y, clear) {
  const base = cityDecorAt(x, y, clear);
  if (!base) return null;
  if (base.type === 'house') return { ...base, style: 'western' };
  return base;
}

function westernHouse(ctx, x, y, d) {
  const [px, py] = iso(x + 0.5, y + 0.5);
  const wall = dim(d.wall || '#efe2c8');
  const roofC = dim(d.roof || '#8a5a46');
  stamp(ctx, `whouse|${wall}|${roofC}|${lit() && d.lit ? 1 : 0}|${lookKey()}`, [px - 24, py - 42, px + 24, py + 10], (c) => {
    softShadow(c, px, py + 1, 16, 7, 0.2);
    box(c, x + 0.1, y + 0.1, 0.8, 0.7, 16, faceCols(wall), 0);
    roof(c, [x + 0.08, y + 0.08, x + 0.92, y + 0.82], 16, 8, 0.14, 'board');
    // porch
    box(c, x + 0.18, y + 0.8, 0.64, 0.14, 2, faceCols(M('boardwalk')), 0);
    c.strokeStyle = M('darkwood'); c.lineWidth = 1; for (const u of [0.22, 0.78]) { c.beginPath(); c.moveTo(...iso(x+u,y+0.9,2)); c.lineTo(...iso(x+u,y+0.9,10)); c.stroke(); }
    const [dxp, dyp] = iso(x + 0.5, y + 0.82, 2); c.fillStyle = dim('#4a3428'); c.fillRect(dxp - 2.2, dyp - 7, 4.4, 7);
    const [wx, wy] = iso(x + 0.75, y + 0.82, 8); c.fillStyle = lit() && d.lit ? alpha(mat('shoji') || '#ffd080', 0.9) : dim('#3a2a20'); c.fillRect(wx - 2, wy - 2.5, 4, 4);
    if (lit() && d.lit) glow(c, wx, wy, 10, alpha('#ffb86a', 0.2 * darkness()));
  });
}

function drawDecor(ctx, x, y, d, t) {
  const [px, py] = iso(x + 0.5, y + 0.5);
  if (!d) return;
  if (d.type === 'house') return westernHouse(ctx, x, y, d);
  if (d.type === 'palm' || d.type === 'tree') return cottonwood(ctx, px, py, d.s || 1, t, x * 7 + y * 13);
  if (d.type === 'cactus') return cactus(ctx, px, py, d.s || 1);
  if (d.type === 'shrub') return shrub(ctx, px, py, d.s || 1, t, x * 7 + y * 13);
  if (d.type === 'flowers') return flowers(ctx, px, py, 1, x + y);
  // farm/country fallbacks
  if (d.type === 'orchard' || d.type === 'crop' || d.type === 'hay' || d.type === 'wagon') return drawFarm(ctx, px, py, d, t, x * 7 + y * 13);
  if (d.type === 'cow' || d.type === 'horse' || d.type === 'sheep') return drawBeast(ctx, px, py, d, t, x * 7 + y * 13);
  if (d.type === 'lorry' || d.type === 'crane') return drawLorry(ctx, px, py, d, t, x * 7 + y * 13);
  if (d.type === 'boxes' || d.type === 'drums') return drawBoxes(ctx, px, py, d, t, x * 7 + y * 13);
  if (d.type === 'flood') return drawFlood(ctx, px, py, d, t, x * 7 + y * 13);
}

function drawCenter(ctx, t) { /* no civic clock tower in western; keep space calm */ }

function plotScenery(p, lot) {
  const items = [];
  const tier = earned(lot?.allTimeMs || 0);
  for (const s of landmarkScenery(p, tier)) items.push(s);
  // yard piece by zone
  const zone = zoneOf(p.key);
  const y = zone === 'industry' ? worksOf(p) : yardOf(p, zone);
  if (y) {
    const at = zone === 'industry' ? worksAt(p) : [p.ox + 0.55, p.oy + 4.9];
    items.push({ kind: 'yard', d: at[0] + at[1], draw: (ctx, tt) => drawYard(ctx, at[0], at[1], y, tt || 0, hash2(p.ox, p.oy)) });
  }
  // main-way corner hitching post
  items.push({ kind: 'hitch', d: p.ox + p.oy + 18.8, draw: (ctx) => {
    const x = p.ox + 9.1, y = p.oy + 0.4;
    ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(...iso(x, y, 0)); ctx.lineTo(...iso(x, y, 10)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(...iso(x - 0.18, y, 8)); ctx.lineTo(...iso(x + 0.18, y, 8)); ctx.stroke();
  } });
  return items;
}

export { decorAt, drawDecor, drawLamp, drawCenter, plotScenery };
