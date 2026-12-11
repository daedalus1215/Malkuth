// Field guide's map views, laid on a picture: a town's ground, laid with the backdrop before any town's drawn, takes
// its town's tint after the fact, as one 'color' blend over its lot, which does to every pixel there what dim() does
// to a colour in the town (the tint at the colour's own luminance). Nothing here knows which view is on, or why a town
// is tinted: Town flow says (views.js).
import { iso } from '../draw.js';

/** A lot's outline on the map (its corner at grid (ox, oy), size squares a side): its four corners, as points. */
const lotOutline = (ox, oy, size) => [iso(ox, oy), iso(ox + size, oy), iso(ox + size, oy + size), iso(ox, oy + size)];

/** Lays a town's tint (tint: [r, g, b] 0–255, k: how strongly) over outline pts, at what's there's own luminance. */
function tintOver(ctx, pts, tint, k) {
  if (!tint || !(k > 0) || !pts?.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'color';
  ctx.globalAlpha = k;
  ctx.fillStyle = `rgb(${tint.map((v) => Math.round(v)).join(',')})`;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export { lotOutline, tintOver };
