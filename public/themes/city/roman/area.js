// Roman's Area (R17): a low marble kerb, a paved square with a tall vexillum standard in the group's hue, and the
// inscribed stone titulus as its sign.
import { iso, poly, ellipse, hslHex, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { drawSign } from './sign.js';

const T = (name) => dim(mat(name));

function edge(ctx, a) {
  const [x0, y0, x1, y1] = [a.ox + 1.05, a.oy + 1.05, a.ox + 3.95, a.oy + 3.95];
  const c = T('travertine');
  ctx.strokeStyle = c;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...iso(x0, y0, 1)); ctx.lineTo(...iso(x1, y0, 1)); ctx.lineTo(...iso(x1, y1, 1)); ctx.lineTo(...iso(x0, y1, 1));
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = T('stoneJoint');
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function centre(ctx, a, o) {
  const [x0, y0, x1, y1] = [a.ox + 1.35, a.oy + 1.35, a.ox + 3.65, a.oy + 3.65];
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], T('travertine'));
  ctx.beginPath();
  for (const k of [0.25, 0.5, 0.75]) {
    const t = y0 + (y1 - y0) * k;
    ctx.moveTo(...iso(x0, t)); ctx.lineTo(...iso(x1, t));
    const u = x0 + (x1 - x0) * k;
    ctx.moveTo(...iso(u, y0)); ctx.lineTo(...iso(u, y1));
  }
  stroke(ctx, T('stoneJoint'), 0.6);
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  // marble base, pole, crossbar and the square vexillum in the group's hue
  box(ctx, cx - 0.36, cy - 0.36, 0.72, 0.72, 4, faceCols(T('marble')), 0);
  box(ctx, cx - 0.24, cy - 0.24, 0.48, 0.48, 2, faceCols(T('travertine')), 4);
  const [bx, by] = iso(cx, cy, 6);
  const top = by - 58;
  ctx.strokeStyle = T('darkwood');
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by); ctx.lineTo(bx, top);
  ctx.moveTo(bx - 11, top + 4); ctx.lineTo(bx + 11, top + 4);
  ctx.stroke();
  ellipse(ctx, bx, top - 2, 2.6, 2.6, T('gold'));
  const wave = Math.sin((o.t || 0) * 2.4 + cx) * 1.8;
  const col = dim(hslHex(a.hue, 68, 48));
  inkPoly(ctx, [[bx - 10, top + 5], [bx + 10, top + 5], [bx + 10 + wave, top + 30], [bx - 10 + wave * 0.6, top + 30]], col, col);
  ctx.strokeStyle = dim(T('gold'));
  ctx.lineWidth = 1.2;
  for (const k of [10, 22]) {
    const [px, py] = [bx - 10 + (k > 20 ? 0 : 0), top + 5 + k];
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 20, py); ctx.stroke();
  }
  // a bronze eagle on the crossbar
  poly(ctx, [[bx - 5, top + 3], [bx, top - 2], [bx + 5, top + 3]], T('gold'));
  return { x0: bx - 30, y0: top - 12, x1: bx + 32, y1: by + 30 };
}

function drawRomanArea(ctx, a, o) {
  if (o.part === 'edge') { edge(ctx, a); return undefined; }
  if (o.part === 'centre') return centre(ctx, a, o);
  if (o.part === 'sign') return drawSign(ctx, { ox: a.ox, oy: a.oy }, { label: o.label, time: o.time });
  return undefined;
}

export { drawRomanArea };
