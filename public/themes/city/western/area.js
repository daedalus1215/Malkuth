// Western's group Area (W17): a packed-dirt square with a split-rail fence, a hitching rail and water trough, a tall
// guidon/flagpole in the group's colour, and a wooden notice board.
import { iso, hash, ellipse, poly, glow, alpha, rr } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { CELL } from '../js/streets.js';

const T = (n) => dim(mat(n));

function drawWesternArea(ctx, lot, o = {}) {
  const [ox, oy] = [lot.ox, lot.oy];
  const size = lot.size || 10;
  const [x0, y0, x1, y1] = [ox + 1.2, oy + 1.2, ox + size - 1.2, oy + size - 1.2];
  // packed-dirt square
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim('#c6aa7a'));
  ctx.strokeStyle = alpha(dim('#8a6a4a'), 0.5); ctx.lineWidth = 1; ctx.stroke();
  // split-rail fence around edge
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.1;
  for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]]) {
    for (const h of [2.5, 5]) { ctx.beginPath(); ctx.moveTo(...iso(ax, ay, h)); ctx.lineTo(...iso(bx, by, h)); ctx.stroke(); }
  }
  // posts
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x0, y1, x1, y1], [x0, y0, x0, y1]]) {
      const px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
      ctx.beginPath(); ctx.moveTo(...iso(px, py, 0)); ctx.lineTo(...iso(px, py, 7)); ctx.stroke();
    }
  }
  // hitching rail and water trough
  const hx = x0 + 1.2, hy = y1 - 1.2;
  for (const off of [0, 0.8]) { ctx.beginPath(); ctx.moveTo(...iso(hx + off, hy, 0)); ctx.lineTo(...iso(hx + off, hy, 6)); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(...iso(hx, hy, 5)); ctx.lineTo(...iso(hx + 0.8, hy, 5)); ctx.stroke();
  // trough
  poly(ctx, [iso(hx + 1.2, hy - 0.2), iso(hx + 2.4, hy - 0.2), iso(hx + 2.4, hy + 0.25), iso(hx + 1.2, hy + 0.25)], T('timber'));
  poly(ctx, [iso(hx + 1.28, hy - 0.12, 2.5), iso(hx + 2.32, hy - 0.12, 2.5), iso(hx + 2.32, hy + 0.17, 2.5), iso(hx + 1.28, hy + 0.17, 2.5)], dim('#6d9ab8'));

  // guidon/flagpole
  const fx = x0 + 1.0, fy = y0 + 1.0;
  const [px, py] = iso(fx, fy, 0);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 58); ctx.stroke();
  const col = lot.color || '#a44836';
  const wave = Math.sin((o.t || 0) * 2.2) * 2;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(px, py - 56); ctx.lineTo(px + 18 + wave, py - 52); ctx.lineTo(px + 12 + wave, py - 48); ctx.lineTo(px + 18 + wave, py - 44); ctx.lineTo(px, py - 42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.8; ctx.stroke();

  // notice board
  const nx = x1 - 1.4, ny = y0 + 0.8;
  for (const off of [0, 0.6]) { ctx.beginPath(); ctx.moveTo(...iso(nx + off, ny, 0)); ctx.lineTo(...iso(nx + off, ny, 14)); ctx.stroke(); }
  poly(ctx, [iso(nx - 0.1, ny - 0.05, 14), iso(nx + 0.7, ny - 0.05, 14), iso(nx + 0.7, ny + 0.05, 7), iso(nx - 0.1, ny + 0.05, 7)], T('boardwalk'));
  ctx.fillStyle = alpha('#f2e6c8', 0.85);
  const [bx, by] = iso(nx + 0.3, ny - 0.06, 13);
  ctx.fillRect(bx - 2, by - 3, 10, 3); ctx.fillRect(bx - 1, by + 1, 8, 3);
  if (darkness() > 0.3) glow(ctx, px, py - 20, 18, alpha('#ffb86a', 0.12 * darkness()));
}

export { drawWesternArea };
