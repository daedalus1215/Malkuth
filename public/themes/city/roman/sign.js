// Roman's sign at the street (City's block sign, in the era's own): an inscribed marble tablet (titulus) on two stone
// posts, the project's name and its agent time. It stands where City's sign always stands, so it's clicked there.
import { SANS, iso, clamp } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';

function drawSign(ctx, p, { label, time }) {
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 24, 68, 290);
  const [l, r] = [x - w / 2, x + w / 2];
  const top = 46;
  ctx.fillStyle = dim(mat('travertine'));
  ctx.fillRect(l + 8, y - top, 4, top);
  ctx.fillRect(r - 12, y - top, 4, top);
  // the marble tablet, its moulded frame and a chiselled line
  ctx.fillStyle = dim(mat('marble'), 0.9);
  ctx.fillRect(l, y - 46, w, 23);
  ctx.strokeStyle = dim(mat('stoneJoint'));
  ctx.lineWidth = 1.2;
  ctx.strokeRect(l + 1, y - 45, w - 2, 21);
  ctx.strokeStyle = dim('#7d6a58');
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(l + 4, y - 27);
  ctx.lineTo(r - 4, y - 27);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = x - (lw + tw) / 2;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = dim('#3b2c22');
  ctx.fillText(label, tx, y - 34.5);
  if (time) {
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = dim('#8f3a28');
    ctx.fillText(time, tx + lw, y - 34);
  }
  ctx.textAlign = 'start';
  return { x0: l, y0: y - top, x1: r, y1: y - 20 };
}

export { drawSign };
