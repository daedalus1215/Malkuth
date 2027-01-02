// The kit Matter's pieces are drawn with (js/pieces.js, js/art/*.js): where a piece sits, its hit box, glows, pools,
// bolts and blobs, the scales' colours, and the burst every piece shows when an agent near it finishes or errs.
import { iso } from '../../../../draw.js';
export const TAU = Math.PI * 2;
export const mid = (at, n) => iso(at[0] + n / 2, at[1] + n / 2);
export const hitOf = (at, n, tall) => { const [x, y] = mid(at, n); return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 }; };
export const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export const glow = (ctx, x, y, r, c, a) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};
/** Its ground: a faint pool of the scale's colour over its squares. */
export function pool(ctx, at, n, c, a) {
  const [x, y] = mid(at, n);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.5);
  glow(ctx, 0, 0, n * 30, c, a);
  ctx.restore();
}
export const lit = (ctx, f) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; f(); ctx.restore(); };
export const SPECTRUM = [[255, 80, 80], [255, 170, 60], [255, 240, 90], [90, 230, 120], [80, 170, 255], [170, 110, 255]];
export const WARM = [255, 214, 150];
export const PLUM = [236, 120, 190];
export const RED = [255, 96, 110];
export const SIGNAL = [255, 170, 80];
export const ICE = [150, 215, 255];
export const CYAN = [110, 240, 255];

export const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
export const hash = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A jagged bolt from (x1, y1) to (x2, y2): seed picks its shape (change it to make it flicker), jag how far it strays. */
export function bolt(ctx, x1, y1, x2, y2, seed, jag) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const n = 7;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const off = (hash(seed, i) - 0.5) * jag * Math.sin(Math.PI * u);
    ctx.lineTo(x1 + (x2 - x1) * u - off * 0.4, y1 + (y2 - y1) * u + off);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
/** A soft wobbling closed blob round (x, y), r its radius, squash its height over its width. */
export function blobPath(ctx, x, y, r, t, seed, amp, squash = 0.92) {
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const ang = (i / 28) * TAU;
    const rr = r * (1 + amp * Math.sin(ang * 3 + t * 1.6 + seed) + amp * 0.6 * Math.sin(ang * 5 - t * 1.1 + seed * 2));
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr * squash;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** A burst round a piece (an agent near it finished, or erred): a flash at its heart, a shockwave across the ground and
 * sparks flung out, in the scale's colour (red for an error, shaking). */
export function flourish(ctx, at, n, tall, b, c, q, a0) {
  const [x, y] = mid(at, n);
  const k = b.k;
  const col = b.err ? RED : c;
  const shake = b.err ? Math.sin(k * 60) * 3 * (1 - k) : 0;
  const hx = x + shake;
  const hy = y - tall * 0.45;
  ctx.globalAlpha = a0 * (1 - k) ** 2; // (the flash)
  glow(ctx, hx, hy, 20 + 40 * k, col, 0.6);
  glow(ctx, hx, hy, 6 + 6 * (1 - k), [255, 255, 255], 0.9);
  for (let i = 0; i < 2; i++) { // (the shockwave, two rings)
    const kk = Math.max(0, k - i * 0.15);
    const r = n * 24 * (0.3 + 1.8 * kk);
    ctx.globalAlpha = a0 * (1 - kk) * 0.8;
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 2.2 - i;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU); ctx.stroke();
  }
  const m = Math.round(16 * q); // (sparks flung out, falling)
  for (let i = 0; i < m; i++) {
    const ang = (i / m) * TAU + hash(i, 5);
    const sp = 30 + 40 * hash(i, 6);
    const px = hx + Math.cos(ang) * sp * k;
    const py = hy + Math.sin(ang) * sp * k * 0.7 + 40 * k * k;
    ctx.globalAlpha = a0 * (1 - k);
    glow(ctx, px, py, 2.6, col, 0.95);
  }
}
