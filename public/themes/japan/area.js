// Japan's Area drawing, one for each era: its own edge, centrepiece on the hall's squares and sign (sign.js).
//   Edo: a kido gate at the corner hung with a hue noren; a hiroba with a notice post and a tall nobori in the hue.
//   Sengoku: a board fence with a hue banner; a jinmaku camp-curtain enclosure round a stool and a standard.
import { iso, poly, faceCols, ellipse, hslHex, glow, alpha } from '../../draw.js';
import { box, inkPoly, stroke } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, roof, nobori } from '../../fieldguide/japan.js';
import { signOf } from './sign.js';

const M = (name, k = 1) => dim(mat(name), k);
const P = (pts) => pts.map((p) => iso(...p));
const night = () => darkness() > 0.3;

function gateEdge(ctx, a, era) {
  const gx = a.ox + 9.2, gy = a.oy + 9.25;
  const edo = era === 'edo';
  // its timber posts and beam, with the era's little roof
  ctx.strokeStyle = M('timber');
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  for (const v of [0, 0.76]) { ctx.moveTo(...iso(gx, gy + v, 0)); ctx.lineTo(...iso(gx, gy + v, 19)); }
  ctx.moveTo(...iso(gx, gy - 0.08, 17)); ctx.lineTo(...iso(gx, gy + 0.84, 17));
  ctx.stroke();
  if (edo) {
    inkPoly(ctx, P([[gx - 0.1, gy - 0.14, 20], [gx + 0.1, gy - 0.14, 20], [gx + 0.1, gy + 0.9, 20], [gx - 0.1, gy + 0.9, 20]]), M('tile'), M('ridge'));
    // (its hue noren hung across the gate, four slit panels from the beam)
    const col = hslHex(a.hue, 60, 46);
    for (let i = 0; i < 4; i++) {
      const a0 = gy + 0.04 + i * 0.18, a1 = a0 + 0.155;
      inkPoly(ctx, P([[gx + 0.06, a0, 16.5], [gx + 0.06, a1, 16.5], [gx + 0.06, a1, 8.5], [gx + 0.06, a0, 8.5]]), dim(col), dim(col));
    }
    ctx.beginPath(); ctx.moveTo(...iso(gx + 0.06, gy, 17)); ctx.lineTo(...iso(gx + 0.06, gy + 0.8, 17)); ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 1.2; ctx.stroke();
  } else {
    // (a rough board fence in place of the noren)
    ctx.strokeStyle = M('darkwood');
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let v = -0.42; v < 0.92; v += 0.1) { ctx.moveTo(...iso(gx + 0.06, gy + v, 0)); ctx.lineTo(...iso(gx + 0.06, gy + v, 12)); }
    ctx.stroke();
    // (one hue banner tied to the corner post)
    const col = hslHex(a.hue, 62, 46);
    inkPoly(ctx, [iso(gx - 0.2, gy + 0.1, 22), iso(gx + 0.18, gy + 0.1, 22), iso(gx + 0.18, gy + 0.1, 13), iso(gx - 0.2, gy + 0.1, 13)], dim(col), dim(col));
  }
  if (!edo && night()) {
    const [fx, fy] = iso(gx - 0.25, gy + 1.0, 12);
    glow(ctx, fx, fy, 26, alpha('#ff8a3a', 0.55 * darkness()));
    ellipse(ctx, fx, fy - 2, 2, 3, '#ffb24a');
  }
}

function centreEdo(ctx, a, o) {
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  // (the hiroba: a raked pale gravel square)
  const [x0, y0, x1, y1] = [a.ox + 1.35, a.oy + 1.35, a.ox + 3.65, a.oy + 3.65];
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim(mat('paper'), 0.85));
  ctx.beginPath();
  for (const k of [0.25, 0.5, 0.75]) {
    const t = y0 + (y1 - y0) * k;
    ctx.moveTo(...iso(x0, t)); ctx.lineTo(...iso(x1, t));
  }
  stroke(ctx, dim(mat('cutStone'), 0.7), 0.4);
  // (the notice post: a little roofed board on its post)
  const px = a.ox + 1.95, py = a.oy + 2.7;
  box(ctx, px - 0.15, py - 0.12, 0.3, 0.24, 15, faceCols(M('timber')), 0);
  inkPoly(ctx, P([[px - 0.34, py - 0.14, 14], [px + 0.34, py - 0.14, 14], [px + 0.34, py - 0.14, 23], [px - 0.34, py - 0.14, 23]]), M('paper'), M('darkwood'));
  roof(ctx, [px - 0.3, py - 0.18, px + 0.3, py - 0.06], 23, 4, 0.06, 'tile');
  // (the tall nobori in the group's hue)
  nobori(ctx, a.ox + 3.25, a.oy + 3.25, 54, hslHex(a.hue, 64, 46), o.t || 0, 1);
  const [sx, sy] = iso(cx, cy);
  return { x0: sx - 50, y0: sy - 74, x1: sx + 42, y1: sy + 34 };
}

function centreSengoku(ctx, a, o) {
  const cx = a.ox + 2.5, cy = a.oy + 2.5;
  // (its earth-floored enclosure, a pale rectangular camp ground)
  const [x0, y0, x1, y1] = [a.ox + 1.25, a.oy + 1.25, a.ox + 3.75, a.oy + 3.75];
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim('#cdbb96'));
  // (the jinmaku curtains hung round the back and sides: dark blue-black cloth panels between posts)
  const cloth = M('blackBoard');
  for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x0, y0, x0, y1], [x1, y0, x1, y1]]) {
    inkPoly(ctx, P([[ax, ay, 0], [bx, by, 0], [bx, by, 13], [ax, ay, 13]]), cloth, M('darkwood'));
    for (let k = 0.25; k < 1; k += 0.25) {
      const ux = ax + (bx - ax) * k, uy = ay + (by - ay) * k;
      const [sx0, sy0] = iso(ux, uy, 0), [sx1, sy1] = iso(ux, uy, 13);
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.strokeStyle = M('clothMark'); ctx.lineWidth = 0.7; ctx.stroke();
    }
  }
  // (a low stool inside, and the standard on its pole in the group's hue)
  box(ctx, cx - 0.25, cy - 0.2, 0.5, 0.4, 4, faceCols(M('timber')), 0);
  ctx.strokeStyle = M('pole');
  ctx.lineWidth = 2;
  const [px, py] = iso(cx + 0.55, cy + 0.35, 0);
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 46); ctx.stroke();
  const wave = Math.sin((o.t || 0) * 2 + cx) * 2;
  inkPoly(ctx, [[px, py - 45], [px + 18, py - 42 + wave], [px + 12, py - 37 + wave * 0.6], [px + 18, py - 33 + wave], [px, py - 32]], dim(hslHex(a.hue, 62, 44)), dim(hslHex(a.hue, 62, 44)));
  const [sx, sy] = iso(cx, cy);
  return { x0: sx - 52, y0: sy - 64, x1: sx + 52, y1: sy + 38 };
}

function drawAreaFor(era) {
  const sign = signOf(era);
  return (ctx, a, o) => {
    if (o.part === 'edge') { gateEdge(ctx, a, era); return undefined; }
    if (o.part === 'centre') return era === 'edo' ? centreEdo(ctx, a, o) : centreSengoku(ctx, a, o);
    if (o.part === 'sign') return sign(ctx, { ox: a.ox, oy: a.oy }, { label: o.label, time: o.time });
    return undefined;
  };
}

export { drawAreaFor };
