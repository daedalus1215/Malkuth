// What else stands on a block: street trees in their grates along the two edges toward you, and a little car park
// in front of the headquarters with a car for each agent's tower (up to three); all kept clear of the towers. On a
// block zoned industrial (zones.js) it's a lorry yard: a lorry at the loading bay for each agent's works. And the
// landmarks the project's earned with its all-time agent time (landmarks.js), where a street tree gives way to one.
// A block on the grid (power.js) has street lights all along its kerbs, lit after dark while the grid feeds it.
import { iso, hash, poly, ellipse, faceCols, quadOnY, quadOnX, softShadow } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { FOOT, slotOf } from './skyline.js';
import { zoneOf } from './zones.js';
import { canopy, drawLamp } from './scenery.js';
import { earned, underLandmark, landmarkScenery } from './landmarks.js';
import { lotPower } from './power.js';

const PAINT = ['#c0392b', '#2e6fbf', '#e8e4da', '#2b2f36', '#d9a13b', '#5a8f4e', '#8c8f96'];
const BAYS = [[0.9, 6.3], [2.1, 6.3], [3.3, 6.3]]; // (each bay's corner on the block; a car's 1 x 1.6 along y)
// a block on the grid's kerb lights, between its street trees and the world's at its corners (layout.js): along the
// two edges toward you, and the two away
const KERB = [[9.6, 3.85], [9.6, 6.35], [2.6, 9.6], [6.35, 9.6], [8.6, 9.6], [0.4, 3.4], [0.4, 6.6], [3.4, 0.4], [6.6, 0.4]];

/** The squares the block's agents' towers stand on: [x0, y0, x1, y1] each, on the block. */
const towersOf = (p) => (p.ents || []).filter((e) => e.gone == null && e.station != null).map((e) => {
  const [x, y] = slotOf(e.station);
  return [x, y, x + FOOT, y + FOOT];
});
/** Whether (x, y) on the block is under one of them, or within m of it. */
const underTower = (p, x, y, m = 0.35) => towersOf(p).some(([x0, y0, x1, y1]) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m);

function drawStreetTree(ctx, gx, gy, t) {
  const [x, y] = iso(gx, gy);
  poly(ctx, [iso(gx - 0.22, gy - 0.22), iso(gx + 0.22, gy - 0.22), iso(gx + 0.22, gy + 0.22), iso(gx - 0.22, gy + 0.22)], dim('#5d5a54'));
  softShadow(ctx, x + 5, y, 14, 6, 0.3 * (1 - DARK * 0.6));
  poly(ctx, [[x - 1.5, y], [x + 1.5, y], [x + 1.2, y - 15], [x - 1.2, y - 15]], dim('#7a5a40'));
  const sway = Math.sin(t * 0.8 + gx * 1.7) * 0.6;
  canopy(ctx, x + sway * 0.6, y - 24, 10);
}

/** A car in its bay, nose toward you: body, cabin with its glass, wheels. */
function drawCar(ctx, gx, gy, paint) {
  const [w, d] = [0.62, 1.2];
  const [x0, y0] = [gx + (1.2 - w) / 2, gy + 0.2]; // (in the middle of its bay, 1.2 across)
  const [cx, cy] = iso(x0 + w / 2, y0 + d / 2);
  softShadow(ctx, cx + 3, cy + 2, 22, 9, 0.35 * (1 - DARK * 0.5));
  const body = dim(paint);
  for (const [wx, wy] of [[x0 + w, y0 + 0.25], [x0 + w, y0 + d - 0.25], [x0 + 0.1, y0 + d]]) ellipse(ctx, ...iso(wx, wy, 2.5), 3, 2.6, dim('#1d1f24'));
  box(ctx, x0, y0, w, d, 6, faceCols(body), 2);
  const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  box(ctx, x0 + 0.06, y0 + 0.28, w - 0.12, d - 0.62, 5, { top: faceCols(body).top, left: glass, right: glass }, 8);
  quadOnY(ctx, y0 + d, x0 + 0.06, x0 + 0.18, 4, 6.5, dim('#f1f1ea')); // (its headlamps: off, it's parked)
  quadOnY(ctx, y0 + d, x0 + w - 0.18, x0 + w - 0.06, 4, 6.5, dim('#f1f1ea'));
  quadOnX(ctx, x0 + w, y0 + 0.1, y0 + 0.2, 4, 6, dim('#b8302a'));
}

/** A lorry in its bay, nose toward you: its box at the back in its paint, its cab, its wheels. */
function drawLorry(ctx, gx, gy, paint) {
  const [w, d] = [0.62, 1.38];
  const [x0, y0] = [gx + (1.2 - w) / 2, gy + 0.08];
  const [cx, cy] = iso(x0 + w / 2, y0 + d / 2);
  softShadow(ctx, cx + 4, cy + 3, 26, 11, 0.35 * (1 - DARK * 0.5));
  for (const [wx, wy] of [[x0 + w, y0 + 0.22], [x0 + w, y0 + 0.62], [x0 + w, y0 + d - 0.2], [x0 + 0.1, y0 + d]]) ellipse(ctx, ...iso(wx, wy, 2.6), 3, 2.6, dim('#1d1f24'));
  box(ctx, x0 + 0.02, y0, w - 0.04, d * 0.7, 13, faceCols(dim('#eceae4')), 3); // (its box)
  quadOnX(ctx, x0 + w - 0.02, y0 + 0.08, y0 + d * 0.7 - 0.08, 7, 10, dim(paint)); // (its stripe down the side)
  const cab = faceCols(dim(paint));
  box(ctx, x0, y0 + d * 0.72, w, d * 0.28, 10, cab, 2);
  const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  quadOnY(ctx, y0 + d, x0 + 0.06, x0 + w - 0.06, 7, 11, glass);
  quadOnX(ctx, x0 + w, y0 + d * 0.76, y0 + d - 0.06, 7, 11, glass);
  quadOnY(ctx, y0 + d, x0 + 0.05, x0 + 0.15, 3.5, 5.5, dim('#f1f1ea'));
  quadOnY(ctx, y0 + d, x0 + w - 0.15, x0 + w - 0.05, 3.5, 5.5, dim('#f1f1ea'));
}

/** The block's parking lines, flat on the ground. */
function drawBays(ctx, ox, oy) {
  ctx.strokeStyle = `rgba(245,242,232,${0.75 - DARK * 0.4})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= BAYS.length; i++) {
    const x = ox + BAYS[0][0] + i * 1.2 - 0.05;
    ctx.moveTo(...iso(x, oy + 6.3));
    ctx.lineTo(...iso(x, oy + 7.8));
  }
  ctx.stroke();
}

/**
 * The block's scenery, each piece at its own depth (the world's plotScenery), saying what it is (kind). lot: the
 * world's lotInfo for it (its all-time agent time: the landmarks it's earned).
 */
function plotScenery(p, lot) {
  const out = [];
  const o = p.ox + p.oy;
  const n = earned(lot?.allTimeMs);
  const trees = [[1.6, 9.45], [3.6, 9.45], [5.1, 9.45], [7.6, 9.45], [9.6, 2.6], [9.6, 5.1], [9.6, 7.6]].filter(([x, y]) => !underTower(p, x, y) && !underLandmark(n, x, y, 0.05));
  for (const [x, y] of trees) out.push({ kind: 'tree', at: [p.ox + x, p.oy + y], d: o + x + y, draw: (ctx, t) => drawStreetTree(ctx, p.ox + x, p.oy + y, t) }); // (at: where, for a sheet that draws its own)
  if (!BAYS.some(([x, y]) => underTower(p, x + 0.6, y + 0.8, 0.8))) {
    out.push({ kind: 'bays', d: o + 6, draw: (ctx) => drawBays(ctx, p.ox, p.oy) });
    const cars = Math.min(BAYS.length, (p.ents || []).filter((e) => e.gone == null && !e.a?.rested).length); // (one each for the block's agents: not those done with)
    const h = hash(p.key || '');
    const works = zoneOf(p.key) === 'industry';
    for (let i = 0; i < cars; i++) {
      const [bx, by] = BAYS[(i + h) % BAYS.length];
      const paint = PAINT[(h >>> (i * 3)) % PAINT.length];
      out.push(works ? { kind: 'lorry', d: o + bx + by + 1.4, draw: (ctx) => drawLorry(ctx, p.ox + bx, p.oy + by, paint) }
        : { kind: 'car', d: o + bx + by + 1.2, draw: (ctx) => drawCar(ctx, p.ox + bx, p.oy + by, paint) });
    }
  }
  const P = lotPower(p.key);
  if (P.on) {
    for (const [x, y] of KERB) {
      if (underTower(p, x, y, 0.3) || underLandmark(n, x, y, 0.05)) continue;
      const l = { gx: p.ox + x, gy: p.oy + y };
      out.push({ kind: 'lamp', d: o + x + y, draw: (ctx, t) => drawLamp(ctx, l, t, P.live) });
    }
  }
  out.push(...landmarkScenery(p, n));
  return out;
}

export { plotScenery, towersOf };
