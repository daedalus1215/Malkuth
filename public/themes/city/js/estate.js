// What stands on an industrial estate (a cell zoned industrial: country.js says where): lorries parked in its bays,
// box trailers with their cabs to the yard; stacks of shipping containers down its middle; a floodlight on a mast at
// two corners, lit after dark. Inked as the town's buildings are (ink.js); the lorries and containers pre-drawn once
// for each of their looks (sprites.js).
import { iso, glow, faceCols, quadOnX, quadOnY, softShadow } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { stamp } from './sprites.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';

const CABS = ['#c0392b', '#2e6fbf', '#e8e4da', '#d9a13b', '#5a8f4e', '#7d4f9e'];
const BOXES = ['#b5432f', '#2f6f9f', '#d9a13b', '#4f8a5b', '#8c8f96', '#c66a2b'];
const TRAILER = '#eceae4';

/** A lorry parked at d (a square's middle): its trailer along d.along, its cab toward the yard (away from its bay's back). */
function lorryNow(ctx, d) {
  const sign = d.back ? 1 : -1; // (its cab toward + along x or y, or toward −)
  const along = d.along === 'x';
  const part = (a0, a1, w, h, col) => { // (from a0 to a1 along its length, w across, h high)
    const [l0, l1] = [Math.min(a0, a1), Math.max(a0, a1)];
    if (along) box(ctx, d.gx + l0, d.gy - w / 2, l1 - l0, w, h, col);
    else box(ctx, d.gx - w / 2, d.gy + l0, w, l1 - l0, h, col);
  };
  const [cx, cy] = iso(d.gx, d.gy);
  softShadow(ctx, cx + 3, cy + 2, 22, 8, 0.3 * (1 - DARK * 0.6));
  const trailer = () => part(-0.42 * sign, 0.18 * sign, 0.3, 14, faceCols(dim(TRAILER), 1, 0.95, 0.78));
  const cab = () => {
    const C = faceCols(dim(CABS[d.paint % CABS.length]), 1, 0.92, 0.74);
    part(0.22 * sign, 0.43 * sign, 0.28, 10, C);
    const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
    const f = d.gy + 0.43 * sign;
    if (!along && sign > 0) quadOnY(ctx, f, d.gx - 0.1, d.gx + 0.1, 5, 9, glass); // (its windscreen, where it faces you)
    if (along && sign > 0) quadOnX(ctx, d.gx + 0.43, d.gy - 0.1, d.gy + 0.1, 5, 9, glass);
  };
  if (sign > 0) { trailer(); cab(); } else { cab(); trailer(); } // (the nearer drawn over the farther)
}
/** A parked lorry, pre-drawn for each way round and paint. */
function drawLorry(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  stamp(ctx, `elorry|${d.along}|${d.back}|${d.paint % CABS.length}|${Math.round(DARK * 32)}`, [x - 30, y - 34, x + 32, y + 18], (c) => lorryNow(c, d));
}

/** A stack of d.n containers at d, along d.along, each its own colour from d.paint. */
function boxesNow(ctx, d) {
  const along = d.along === 'x';
  const [cx, cy] = iso(d.gx, d.gy);
  softShadow(ctx, cx + 3, cy + 2, 24, 9, 0.3 * (1 - DARK * 0.6));
  for (let i = 0; i < d.n; i++) {
    const col = dim(BOXES[(d.paint + i * 2) % BOXES.length]);
    const C = faceCols(col, 1, 0.92, 0.74);
    if (along) box(ctx, d.gx - 0.42, d.gy - 0.17, 0.84, 0.34, 10, C, i * 10);
    else box(ctx, d.gx - 0.17, d.gy - 0.42, 0.34, 0.84, 10, C, i * 10);
  }
}
/** A stack of containers, pre-drawn for each height, colouring and way round. */
function drawBoxes(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  stamp(ctx, `eboxes|${d.n}|${d.paint % BOXES.length}|${d.along}|${Math.round(DARK * 32)}`, [x - 34, y - 26 - 10 * d.n, x + 34, y + 20], (c) => boxesNow(c, d));
}

/** A floodlight on its mast at d: its lamps lit after dark, pooling on the yard. */
function drawFlood(ctx, d) {
  const [x, y] = iso(d.gx, d.gy);
  if (DARK > 0.2) glow(ctx, x, y + 2, 70, `rgba(255,236,190,${0.2 * DARK})`, 0.5);
  ctx.strokeStyle = dim('#6b7280');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 52);
  ctx.stroke();
  ctx.fillStyle = DARK > 0.2 ? '#fff4d6' : dim('#d7dbe0');
  ctx.fillRect(x - 6, y - 56, 12, 5);
  ctx.strokeStyle = dim('#4b5563');
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x - 6, y - 56, 12, 5);
  if (DARK > 0.2) glow(ctx, x, y - 53, 14, `rgba(255,244,214,${0.6 * DARK})`);
}

export { drawLorry, drawBoxes, drawFlood };
