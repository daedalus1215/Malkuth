// Pre-drawn pieces: something that looks the same from frame to frame (a house in its garden) is drawn once, at the
// map's zoom, into a sheet of them (an atlas), and stamped from there after that: one image drawn in place of its
// thirty-odd paths. Only sharp at one zoom: while the zoom is still changing (a wheel or a glide), a piece on the
// sheet is stamped stretched to the new zoom (one new to it, drawn straight onto the map), and once it's settled the
// sheet's emptied and drawn again at it.

import { viewKey } from '../../../fieldguide/dim.js';

const SIZE = 2048; // (the sheet's width and height, in device pixels)
const SETTLE_MS = 300;
const PAD = 1;
let sheet = null;
let g = null;
const AT = new Map(); // (what's on the sheet, by key: [x, y, w, h] there, in device pixels)
let scale = '';
let settleAt = 0;
let drawnAt = null; // (the zoom the sheet's pieces are drawn at: [a, d], the transform's scale; null, none)
let shelfX = 0; // (where the next goes: shelves of pieces, left to right, a new shelf under each full one)
let shelfY = 0;
let shelfH = 0;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function clear() {
  drawnAt = null;
  AT.clear();
  shelfX = shelfY = shelfH = 0;
  g?.clearRect(0, 0, SIZE, SIZE);
}
/** Room for a piece w × h on the sheet: where, or null when it's full (and it's emptied, for the next frame). */
function room(w, h) {
  if (shelfX + w > SIZE) {
    shelfX = 0;
    shelfY += shelfH;
    shelfH = 0;
  }
  if (shelfY + h > SIZE) {
    clear();
    return null;
  }
  const at = [shelfX, shelfY];
  shelfX += w;
  shelfH = Math.max(shelfH, h);
  return at;
}

/**
 * Draws a piece onto ctx: draw(c) paints it, at its place on the map, within bounds [x0, y0, x1, y1] (the map's
 * pixels); key says which it is, and every piece with that key must look the same, offset alike from its bounds.
 * Stamped from the sheet if it's there; put there first if the zoom's settled; otherwise just drawn.
 */
function stamp(ctx, key, [x0, y0, x1, y1], draw) {
  const vk = viewKey(); // (in a map view, a piece is kept as the view has it: Town flow's views.js)
  if (vk) key += vk;
  const m = ctx.getTransform?.();
  if (!m || m.b || m.c || typeof OffscreenCanvas === 'undefined') return draw(ctx);
  const k = `${m.a.toFixed(5)},${m.d.toFixed(5)}`;
  if (k !== scale) {
    scale = k;
    settleAt = now() + SETTLE_MS;
  }
  const settling = now() < settleAt;
  if (!settling && drawnAt && (drawnAt[0] !== m.a || drawnAt[1] !== m.d)) clear(); // (settled at a new zoom: drawn again at it)
  const dx = m.a * x0 + m.e;
  const dy = m.d * y0 + m.f;
  const W = Math.ceil(m.a * (x1 - x0)) + 2 * PAD;
  const H = Math.ceil(m.d * (y1 - y0)) + 2 * PAD;
  const cv = ctx.canvas;
  if (cv && (dx > cv.width || dy > cv.height || dx + W < 0 || dy + H < 0)) return; // (off the screen)
  let at = AT.get(key);
  if (at && drawnAt && (drawnAt[0] !== m.a || drawnAt[1] !== m.d)) { // (the zoom on the move: the piece as it was, stretched to it)
    const rx = m.a / drawnAt[0];
    const ry = m.d / drawnAt[1];
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(sheet, at[0], at[1], at[2], at[3], dx - PAD * rx, dy - PAD * ry, at[2] * rx, at[3] * ry);
    ctx.restore();
    return;
  }
  if (!at) {
    if (settling || W > 512 || H > 512) return draw(ctx);
    if (!sheet) {
      sheet = new OffscreenCanvas(SIZE, SIZE);
      g = sheet.getContext('2d');
    }
    const p = room(W, H);
    if (!p) return draw(ctx);
    g.save();
    g.beginPath();
    g.rect(p[0], p[1], W, H);
    g.clip();
    g.setTransform(m.a, 0, 0, m.d, p[0] + PAD - m.a * x0, p[1] + PAD - m.d * y0);
    draw(g);
    g.restore();
    AT.set(key, (at = [p[0], p[1], W, H]));
    drawnAt = [m.a, m.d];
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(sheet, at[0], at[1], at[2], at[3], Math.round(dx) - PAD, Math.round(dy) - PAD, at[2], at[3]);
  ctx.restore();
}

export { stamp };
