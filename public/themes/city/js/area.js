// City's Area drawing (Town flow's area Core feature): the lot's own kerb (the shared ground's), a small paved square
// on the hall's squares with a tall flagpole and a large group pennant in the group's hue, and the lot's green-board
// sign showing the group's name and the area's agent time.
import { iso, poly, hslHex, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { drawSign } from './tower.js';

function centre(ctx, a, o) {
  const [x0, y0, x1, y1] = [a.ox + 1.35, a.oy + 1.35, a.ox + 3.65, a.oy + 3.65];
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim('#d8d2c4'));
  // (its paving slabs' seams)
  ctx.beginPath();
  for (const k of [0.33, 0.66]) {
    const t = y0 + (y1 - y0) * k;
    ctx.moveTo(...iso(x0, t)); ctx.lineTo(...iso(x1, t));
    const u = x0 + (x1 - x0) * k;
    ctx.moveTo(...iso(u, y0)); ctx.lineTo(...iso(u, y1));
  }
  stroke(ctx, dim('#b9b1a1'), 0.6);
  // (its stone step, its mast, ball finial, and the large group pennant)
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  box(ctx, cx - 0.34, cy - 0.34, 0.68, 0.68, 4, faceCols(dim('#cdc6b7')), 0);
  const [bx, by] = iso(cx, cy, 4);
  const top = by - 54;
  ctx.strokeStyle = dim('#3d434e');
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, top); ctx.stroke();
  ctx.fillStyle = dim('#d9b24a');
  ctx.beginPath(); ctx.arc(bx, top - 3, 2.8, 0, Math.PI * 2); ctx.fill();
  const wave = Math.sin((o.t || 0) * 2.4 + cx) * 2.4;
  const col = dim(hslHex(a.hue, 68, 48));
  inkPoly(ctx, [[bx + 1, top + 3], [bx + 31, top + 8 + wave], [bx + 27, top + 19 + wave * 0.5], [bx + 32, top + 31 + wave], [bx + 1, top + 27]], col, col);
  // (a pale stripe by the hoist)
  inkPoly(ctx, [[bx + 1, top + 3], [bx + 6, top + 4], [bx + 6, top + 27], [bx + 1, top + 27]], dim('#f4f1ea'), col);
  return { x0: bx - 34, y0: top - 12, x1: bx + 42, y1: by + 32 };
}

function drawCityArea(ctx, a, o) {
  if (o.part === 'centre') return centre(ctx, a, o);
  if (o.part === 'sign') return drawSign(ctx, { ox: a.ox, oy: a.oy }, { label: o.label, time: o.time });
  return undefined; // (the edge is the lot's own kerb, drawn by the shared ground, with no hue)
}

export { drawCityArea };
