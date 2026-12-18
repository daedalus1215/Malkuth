// Park's Area drawing (its garden): a low clipped hedge round the ground with a gate arch in the group's hue bunting,
// a bandstand with hue bunting on the hall's squares, and the park's own sign with the group's name and agent time.
import { iso, poly, ellipse, faceCols, hslHex } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim } from '../../../fieldguide/dim.js';
import { fieldGuide } from './art.js';
import { drawAreaSign } from './ground.js';
import { boardSign } from './grounds.js';

const HEDGE = ['#3f7434', '#5a9442'];

function edge(ctx, a, o) {
  const o0 = a.ox, o1 = a.oy;
  const seg = (x, y, w, d) => box(ctx, x, y, w, d, 7, faceCols(dim(HEDGE[0]), 1.15, 0.95, 0.78), 0);
  // (back, left, right, then the front halves with the gate's gap)
  seg(o0 + 0.3, o1 + 0.3, 9.4, 0.34);
  seg(o0 + 0.3, o1 + 0.3, 0.34, 9.4);
  seg(o0 + 9.36, o1 + 0.3, 0.34, 9.4);
  seg(o0 + 0.3, o1 + 9.36, 4.1, 0.34);
  seg(o0 + 5.6, o1 + 9.36, 4.1, 0.34);
  // (the gate arch: two posts and a beam, hung with hue bunting)
  const gx0 = o0 + 4.55, gx1 = o0 + 5.45, gy = o1 + 9.45;
  ctx.strokeStyle = dim('#7a5a3a');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...iso(gx0, gy, 0)); ctx.lineTo(...iso(gx0, gy, 21));
  ctx.moveTo(...iso(gx1, gy, 0)); ctx.lineTo(...iso(gx1, gy, 21));
  ctx.moveTo(...iso(gx0, gy, 21)); ctx.lineTo(...iso(gx1, gy, 21));
  ctx.stroke();
  const col = dim(hslHex(a.hue, 66, 50));
  for (let i = 0; i < 4; i++) {
    const u0 = gx0 + (gx1 - gx0) * (i / 4) + 0.02, u1 = gx0 + (gx1 - gx0) * ((i + 1) / 4) - 0.02;
    const [px, py] = iso(u0, gy, 20.5), [qx, qy] = iso(u1, gy, 20.5);
    inkPoly(ctx, [[px, py], [qx, qy], [(px + qx) / 2, (py + qy) / 2 + 6]], col, col);
  }
  void o;
}

function centre(ctx, a, o) {
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  const hue = dim(hslHex(a.hue, 66, 50));
  const ringPts = (r, z) => Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * Math.PI * 2 + Math.PI / 10; return iso(cx + Math.cos(t) * r, cy + Math.sin(t) * r, z); });
  // (its stone step and boarded deck)
  polygon(ctx, ringPts(1.25, 0), dim('#cfc6b2'));
  polygon(ctx, ringPts(1.15, 3), dim('#d9c9a8'));
  ctx.save();
  ctx.beginPath();
  ringPts(1.15, 3).forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.strokeStyle = dim('#a98f6a');
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
  // (posts in a ring, bunting in the group's hue between the front ones)
  const posts = Array.from({ length: 6 }, (_, i) => { const t = (i / 6) * Math.PI * 2 + Math.PI / 6; return [cx + Math.cos(t) * 0.92, cy + Math.sin(t) * 0.92]; });
  posts.sort((p, q) => (p[0] + p[1]) - (q[0] + q[1]));
  for (const [px, py] of posts) {
    const [sx, sy] = iso(px, py, 3);
    ctx.strokeStyle = dim('#f1e8d6');
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 20); ctx.stroke();
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const [p, q] = [posts[i], posts[i + 1]];
    const [sx, sy] = iso(p[0], p[1], 19), [qx, qy] = iso(q[0], q[1], 19);
    inkPoly(ctx, [[(sx + qx) / 2 - 2.4, (sy + qy) / 2 - 1], [(sx + qx) / 2 + 2.4, (sy + qy) / 2 - 1], [(sx + qx) / 2, (sy + qy) / 2 + 5]], hue, hue);
  }
  // (the roof: a low cream-and-hue cone over the deck, its little finial)
  const apex = iso(cx, cy, 34);
  const rim = ringPts(1.42, 23);
  for (let i = 0; i < rim.length; i++) {
    const p = rim[i], q = rim[(i + 1) % rim.length];
    const fill = i % 2 ? dim('#d8423a') : dim('#f1e4c4');
    inkPoly(ctx, [p, q, apex], fill, fill);
  }
  polygon(ctx, rim, null);
  ctx.save();
  ctx.strokeStyle = dim('#a83a30');
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = dim('#e2a93a');
  ctx.beginPath(); ctx.arc(apex[0], apex[1] - 4, 3, 0, Math.PI * 2); ctx.fill();
  // (a little spot for its tune after dark)
  if (o.t != null) { /* (static; no growth with hours) */ }
  const [sx, sy] = iso(cx, cy);
  return { x0: sx - 46, y0: sy - 52, x1: sx + 46, y1: sy + 28 };
}

function polygon(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}

function drawParkArea(ctx, a, o) {
  if (o.part === 'edge') { edge(ctx, a, o); return undefined; }
  if (o.part === 'centre') return centre(ctx, a, o);
  if (o.part === 'sign') return fieldGuide() ? drawAreaSign(ctx, { ox: a.ox, oy: a.oy }, { label: o.label, time: o.time }) : boardSign(ctx, { ox: a.ox, oy: a.oy }, { label: o.label, time: o.time });
  return undefined;
}

export { drawParkArea };
