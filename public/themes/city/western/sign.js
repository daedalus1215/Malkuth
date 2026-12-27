// Western's sign at the street (City's block sign): a painted wooden board on two posts, the project's name and its
// agent time. It stands where City's sign always stands, so it's clicked there.
import { SANS, iso, clamp } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';

function drawSign(ctx, p, { label, time }) {
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 24, 70, 290);
  const [l, r] = [x - w / 2, x + w / 2];
  const top = 44;
  ctx.fillStyle = dim(mat('darkwood'));
  ctx.fillRect(l + 8, y - top, 4, top);
  ctx.fillRect(r - 12, y - top, 4, top);
  // painted wooden board
  ctx.fillStyle = dim(mat('boardwalk'));
  ctx.fillRect(l, y - 46, w, 24);
  ctx.strokeStyle = dim(mat('timber'));
  ctx.lineWidth = 1.2;
  ctx.strokeRect(l + 1, y - 45, w - 2, 22);
  ctx.strokeStyle = dim('#6a4a2e');
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(l + 4, y - 27); ctx.lineTo(r - 4, y - 27); ctx.stroke();
  ctx.fillStyle = '#2f2418';
  ctx.textBaseline = 'middle';
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText(label, l + 6, y - 35, w - (tw ? tw + 18 : 12));
  if (time) { ctx.textAlign = 'right'; ctx.font = `600 11px ${SANS}`; ctx.fillText(time, r - 6, y - 35); ctx.textAlign = 'start'; }
  return { x0: l, y0: y - 46, x1: r, y1: y - 20 };
}
export { drawSign };
