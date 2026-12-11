// A food court, drawn (Field guide): a food court of your own, two squares across (its frame foodcourt), from its
// Blender model, as it was. A paved square; two food carts along its back (one striped red, one gold), their counters
// toward you under their awnings, their wares on top; three tables under striped parasols, folk eating at two of them
// (Field guide's Figure, sat), and a bin. Guests walk in to the carts' counters (crowd.js itemGoal). Outlined, every
// colour through dim(). Snow on its paving, the carts' tops and the parasols in winter.
import { iso } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { beam, inkPoly } from '../../../../fieldguide/ink.js';
import { figure } from '../../../../fieldguide/figure.js';
import { ZU, C } from './arcade.js';
import { cone, drum, snowCone, bead, flat, slab } from './shapes.js';

const META = { kind: 'scenery', size: 2, height: 1, frames: ['foodcourt'] };
const BLUE = '#3a5a9a';
const BIN = '#3f6b3a';
const E = 0.95; // (its paving's edge, squares from its middle)
// the carts: where (along the back), their awnings' stripe
const CARTS = [[-0.5, -0.62, C.red], [0.5, -0.62, C.gold]];
// the tables: where, their parasols' colour, and how many sit at them; the folk's shirts
const TABLES = [[-0.45, 0.15, C.red, 2], [0.45, 0.25, BLUE, 1], [0, 0.68, C.gold, 0]];
const SHIRTS = [C.red, BLUE, C.gold, C.flower, '#5f9a3c', C.orange];
const CHAIRS = [-Math.PI / 4, Math.PI * 0.75]; // (either side of a table, as the model's: its y the map's -y)

/** A food cart at (x, y): its body, its top, its window toward you, its striped awning out over it on two posts. */
function cart(ctx, x, y, stripe) {
  const [y0, y1] = [y - 0.17, y + 0.17];
  slab(ctx, x - 0.3, y0, x + 0.3, y1, 14.4, { ...flat(C.cream), top: null }, 2.4);
  slab(ctx, x - 0.31, y0 - 0.01, x + 0.31, y1 + 0.01, 1.6, C.darkwood, 16.4);
  inkPoly(ctx, [iso(x - 0.22, y1, 8.8), iso(x + 0.22, y1, 8.8), iso(x + 0.22, y1, 15.2), iso(x - 0.22, y1, 15.2)], dim(C.black), dim(C.black), 0.5);
  for (const [k, c] of [[0, C.orange], [1, C.flower], [2, C.gold]]) bead(ctx, iso(x - 0.12 + k * 0.12, y + 0.13, 19.2), 1.3, dim(c));
  for (const d of [-0.22, 0.22]) beam(ctx, iso(x + d, y + 0.32, 14), iso(x + d, y + 0.32, 21.6), 0.8, dim(C.steel));
  // the awning: six stripes across, out from over its top to past its counter, sloping down to the front
  const [ya, yb, za, zb] = [y + 0.12, y + 0.36, 23.4, 18.6];
  for (let k = 0; k < 6; k++) {
    const [u0, u1] = [x - 0.33 + k * 0.11, x - 0.33 + (k + 1) * 0.11];
    inkPoly(ctx, [iso(u0, ya, za), iso(u1, ya, za), iso(u1, yb, zb), iso(u0, yb, zb)], dim(k % 2 ? C.white : stripe), dim(stripe), 0.5);
  }
}

/** A chair at (x, y), its back away from the table at (tx, ty); and its diner, sat in it, if who. */
function chair(ctx, x, y, tx, ty, who) {
  const [ox, oy] = [Math.sign(x - tx) * 0.05, Math.sign(y - ty) * 0.05];
  slab(ctx, x - 0.06, y - 0.06, x + 0.06, y + 0.06, 1.2, C.wood, 6.4);
  beam(ctx, iso(x + ox, y + oy, 6.4), iso(x + ox, y + oy, 12), 1.6, dim(C.wood));
  if (who) figure(ctx, ...iso(x, y, 1.6), { who: who.name, kit: { top: who.top }, height: 20, pose: 'sit', facing: Math.atan2(ty - y, tx - x) });
}

/** A table at (x, y): its chairs, its folk, its top and its leg, something to eat, and its parasol over it. */
function table(ctx, x, y, shade, diners, t) {
  const seats = CHAIRS.map((a, k) => ({ k, x: x + 0.24 * Math.cos(a), y: y + 0.24 * Math.sin(a) }));
  const sat = (s) => (s.k < diners ? { name: `foodcourt ${t} ${s.k}`, top: SHIRTS[(s.k + t * 2) % SHIRTS.length] } : null);
  const [far, near] = [...seats].sort((p, q) => p.x + p.y - (q.x + q.y));
  chair(ctx, far.x, far.y, x, y, sat(far));
  beam(ctx, iso(x, y, 1.6), iso(x, y, 11), 1, dim(C.steel));
  drum(ctx, x, y, 0.16, 10.4, 11.4, C.white, { n: 12 });
  bead(ctx, iso(x + 0.05, y + 0.03, 12.4), 1.2, dim(C.cream));
  chair(ctx, near.x, near.y, x, y, sat(near));
  beam(ctx, iso(x, y, 11.4), iso(x, y, 29), 0.9, dim(C.white));
  cone(ctx, x, y, 0.3, 28.8, 33.6, [shade, C.white], { n: 12 });
  snowCone(ctx, x, y, 0.3, 28.8, 33.6, { fill: dim(shade) }, 0.9);
}

function draw(ctx) {
  slab(ctx, -E, -E, E, E, 1.6, C.paving);
  ctx.beginPath(); // (its paving's pattern)
  for (let i = 0; i < 4; i++) { const [p, q] = [iso(-E, 0.7 - i * 0.47, 1.6), iso(E, 0.7 - i * 0.47, 1.6)]; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
  ctx.strokeStyle = dim(C.stone);
  ctx.lineWidth = 0.5;
  ctx.stroke();
  for (const [x, y, c] of CARTS) cart(ctx, x, y, c);
  const order = TABLES.map((tb, t) => [tb, t]).sort(([a], [b]) => a[0] + a[1] - (b[0] + b[1]));
  for (const [[x, y, c, n], t] of order) table(ctx, x, y, c, n, t);
  drum(ctx, 0.85, 0.85, 0.06, 1.6, 0.22 * ZU, BIN, { n: 8 });
}

export { META, draw };
