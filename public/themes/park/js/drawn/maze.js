// A hedge maze, drawn (Field guide): a hedge maze of your own, three squares across, from its Blender model, as it was.
// Clipped hedges on a five by five maze (carved the same every time), on a sandy walk; its way in at the front (+y on
// the map, where guests wait: crowd.js itemGoal), a little statue in its middle, and two visitors (Field guide's
// Figure) finding their way in to it and back out, half a loop apart. Its frames as its Blender strip's, maze0 to
// maze23: where in that loop they are (its items play it at 6 a second).
//
// The hedges are greenery, in the season's swap: an evergreen's needles, as the hedge round a ride of yours is
// (hedge.js); clipped, so outlined, as what's built is. Snow on their tops and on the walk in winter.
import { iso, faceCols, hash2 } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { figure } from '../../../../fieldguide/figure.js';
import { ZU, C as CO, painter } from './arcade.js';
import { greensOf } from './tree.js';
import { drum, bead, slab } from './shapes.js';

const META = { kind: 'scenery', size: 3, height: 0.8, frames: Array.from({ length: 24 }, (_, i) => `maze${i}`) };
const RUN = 24;
const N = 5; // (cells a side)
const C = 0.56; // (a cell, in squares: a hedge and a walk)
const HALF = (C * N) / 2;
const [T, HIGH] = [0.12, 0.22 * ZU]; // (a hedge's thickness, and its height in pixels)
const WALK = '#ccb88a';
const IN = [Math.floor(N / 2), N - 1]; // (its way in: the middle of its front row, +y)
const MID = [Math.floor(N / 2), Math.floor(N / 2)];
const SHIRTS = [CO.red, CO.flower];

/** The maze: which walls are open (cell to its neighbour, as 'i,j|i,j' both ways), carved from its way in. */
function carve() {
  const open = new Set();
  const seen = new Set([IN.join()]);
  const stack = [IN];
  let n = 0;
  while (stack.length) {
    const [i, j] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b])
      .filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N && !seen.has(`${a},${b}`));
    if (!next.length) { stack.pop(); continue; }
    const c = next[Math.floor(hash2(n++, 7) * next.length)];
    open.add(`${i},${j}|${c}`).add(`${c}|${i},${j}`);
    seen.add(c.join());
    stack.push(c);
  }
  return open;
}
const OPEN = carve();
const isOpen = (a, b) => OPEN.has(`${a}|${b}`);

/** Cell (i, j)'s middle on the map (j 0 its back row, N - 1 its front). */
const centre = (i, j) => [-HALF + C * (i + 0.5), -HALF + C * (j + 0.5)];

/** The way from outside its way in to its middle, cell by cell: map points. */
function way() {
  const prev = new Map([[IN.join(), null]]);
  const q = [IN];
  while (q.length) {
    const c = q.shift();
    if (c.join() === MID.join()) break;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = [c[0] + a, c[1] + b];
      if (!prev.has(n.join()) && isOpen(c.join(), n.join())) { prev.set(n.join(), c); q.push(n); }
    }
  }
  const out = [];
  for (let c = MID; c; c = prev.get(c.join())) out.unshift(centre(...c));
  return [[centre(...IN)[0], HALF + 0.15], ...out];
}
const WAY = way();
const THERE_AND_BACK = [...WAY, ...WAY.slice(0, -1).reverse()];
const LENGTHS = THERE_AND_BACK.slice(1).reduce((L, p, k) => [...L, L[k] + Math.hypot(p[0] - THERE_AND_BACK[k][0], p[1] - THERE_AND_BACK[k][1])], [0]);

/** Where a visitor is u (0 to 1) of the way there and back: its point, and the way it's heading. */
function along(u) {
  const d = u * LENGTHS[LENGTHS.length - 1];
  let k = LENGTHS.findIndex((l, i) => i + 1 < LENGTHS.length && LENGTHS[i + 1] >= d);
  if (k < 0) k = LENGTHS.length - 2;
  const t = (d - LENGTHS[k]) / Math.max(1e-9, LENGTHS[k + 1] - LENGTHS[k]);
  const [[x0, y0], [x1, y1]] = [THERE_AND_BACK[k], THERE_AND_BACK[k + 1]];
  return [[x0 + (x1 - x0) * t, y0 + (y1 - y0) * t], Math.atan2(y1 - y0, x1 - x0)];
}

/** Its hedges, as painter's parts: the walls between its cells (and round it, but for its way in), and the clipped
 * posts where they meet, each a wall's length between two posts. */
function hedges(cols) {
  const parts = [];
  const P = T + 0.02;
  const add = (x0, y0, x1, y1, h) => parts.push({ x0, x1, y0, y1, z: 0, draw: (ctx) => slab(ctx, x0, y0, x1, y1, h, cols, 1.2) });
  for (let j = 0; j <= N; j++) { // (along x: between rows, and its back and front)
    for (let i = 0; i < N; i++) {
      if (j > 0 && j < N && isOpen(`${i},${j - 1}`, `${i},${j}`)) continue;
      if (j === N && i === IN[0]) continue; // (its way in)
      const y = -HALF + C * j;
      add(-HALF + C * i + P / 2, y - T / 2, -HALF + C * (i + 1) - P / 2, y + T / 2, HIGH);
    }
  }
  for (let i = 0; i <= N; i++) { // (along y: between columns, and its sides)
    for (let j = 0; j < N; j++) {
      if (i > 0 && i < N && isOpen(`${i - 1},${j}`, `${i},${j}`)) continue;
      const x = -HALF + C * i;
      add(x - T / 2, -HALF + C * j + P / 2, x + T / 2, -HALF + C * (j + 1) - P / 2, HIGH - 0.3);
    }
  }
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      const [x, y] = [-HALF + C * i, -HALF + C * j];
      add(x - P / 2, y - P / 2, x + P / 2, y + P / 2, HIGH + 0.8);
    }
  }
  return parts;
}

function draw(ctx, { frame = 'maze0' } = {}) {
  const f = Number(String(frame).replace(/\D/g, '') || 0) % RUN;
  slab(ctx, -HALF - 0.05, -HALF - 0.05, HALF + 0.05, HALF + 0.05, 1.2, WALK);
  const cs = greensOf('needle');
  const parts = hedges(faceCols(dim(cs[cs.length - 1]), 1.08, 0.86, 0.68));
  const [mx, my] = centre(...MID);
  parts.push({ x0: mx - 0.07, x1: mx + 0.07, y0: my - 0.07, y1: my + 0.07, z: 0, draw: (c) => {
    drum(c, mx, my, 0.07, 1.2, 0.14 * ZU, CO.stone, { n: 8 });
    bead(c, iso(mx, my, 0.2 * ZU), 2.2, dim(CO.gold));
  } });
  for (let k = 0; k < 2; k++) { // (the visitors, half a loop apart, walking)
    const [[x, y], heading] = along(((f / RUN) + k * 0.5) % 1);
    parts.push({ x0: x, x1: x, y0: y, y1: y, z: 0.5, draw: (c) => figure(c, ...iso(x, y, 1.2), {
      who: `maze ${k}`, kit: { top: SHIRTS[k] }, height: 17, pose: 'walk', phase: (f / RUN) * Math.PI * 2 * 8 + k * Math.PI, facing: heading,
    }) });
  }
  painter(ctx, parts);
}

export { META, draw };
