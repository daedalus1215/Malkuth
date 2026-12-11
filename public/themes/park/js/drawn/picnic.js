// A picnic lawn, drawn (Field guide): a picnic lawn of your own, two squares across (its frame picnic). A lawn mown in
// stripes of the season's grass, a shady oak at its back corner, and three checked blankets: one spread with plates and
// a bottle, one under a striped parasol (the free two: guests stop on them a while, crowd.js itemGoal), and one with
// two picnickers sitting by their basket (Field guide's Figure, sat). The lawn and the tree are unlined; the blankets,
// the basket and the parasol are outlined. Snow on the parasol in winter, the lawn snowed over (the season's grass).
import { iso, poly, ellipse, faceCols, rgb } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { figure } from '../../../../fieldguide/figure.js';
import { PALETTE, greenery } from '../palette.js';
import { SEASON } from '../seasons.js';
import { oak } from './tree.js';

const META = { kind: 'scenery', size: 2, height: 1.4, frames: ['picnic'] };
const E = 0.95; // (how far out its edge runs, squares from its middle)
const WHITE = '#f2efe6';
const GOLD = '#e2a93a';
const CRATE = '#b3803f';
// the blankets (where on the lawn, squares from its middle; how far turned; their check's colour), the free two first,
// where itemGoal sends guests: as the Blender model's, its y turned round to the map's
const BLANKETS = [[0.42, 0.42, 0.25, '#5381c7'], [-0.48, 0.36, -0.15, GOLD], [0.12, -0.3, -0.3, '#c74c45']];
const CHECK = 0.13; // (a check's side, squares: four by four of them)

/** c ('#rrggbb') lighter by f, as '#rrggbb' (dim takes only those). */
const lighter = (c, f) => '#' + rgb(c).map((v) => Math.min(255, Math.round(v * f)).toString(16).padStart(2, '0')).join('');

/** A point on blanket b, (u, v) squares from its middle along its own sides, on the map. */
const onBlanket = ([bx, by, turn], u, v) => [bx + u * Math.cos(turn) - v * Math.sin(turn), by + u * Math.sin(turn) + v * Math.cos(turn)];

/** A checked blanket: four by four squares, its colour and white, outlined round its edge. */
function blanket(ctx, b) {
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const [u0, v0] = [(i - 2) * CHECK, (j - 2) * CHECK];
      const pts = [[u0, v0], [u0 + CHECK, v0], [u0 + CHECK, v0 + CHECK], [u0, v0 + CHECK]].map(([u, v]) => iso(...onBlanket(b, u, v), 0.6));
      poly(ctx, pts, dim((i + j) % 2 ? b[3] : WHITE));
    }
  }
  const h = 2 * CHECK;
  const edge = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v]) => iso(...onBlanket(b, u, v), 0.6));
  ctx.beginPath();
  ctx.moveTo(edge[0][0], edge[0][1]);
  for (const p of edge.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  stroke(ctx, dim(b[3]), 0.7);
}

/** A striped parasol over (x, y): its pole, and a shallow cone in gold and white, outlined; snow on it in winter. */
function parasol(ctx, x, y) {
  beam(ctx, iso(x, y, 0), iso(x, y, 23), 1, dim(WHITE));
  const [rim, tip, r, n] = [19, 25, 0.33, 12];
  const A = iso(x, y, tip);
  const at = (k) => iso(x + Math.cos((k / n) * Math.PI * 2) * r, y + Math.sin((k / n) * Math.PI * 2) * r, rim);
  const order = [...Array(n).keys()].sort((p, q) => at(p + 0.5)[1] - at(q + 0.5)[1]); // (the far side first)
  for (const k of order) inkPoly(ctx, [A, at(k), at(k + 1)], dim(k % 2 ? WHITE : GOLD), dim(GOLD), 0.7);
  snowy(ctx, [...Array(n).keys()].map(at)); // (all of its top: a shallow cone, seen from above)
}

/** Plates and a bottle, on blanket b. */
function spread(ctx, b) {
  for (const [u, v] of [[-0.1, -0.08], [0.1, 0.06]]) {
    const [a, c] = iso(...onBlanket(b, u, v), 1);
    ellipse(ctx, a, c, 2.8, 1.4, dim(WHITE));
  }
  const p = onBlanket(b, 0.12, -0.12);
  beam(ctx, iso(...p, 1), iso(...p, 5), 1.6, dim('#4f8a3c'));
}

/** The basket, on blanket b, and its handle. */
function basket(ctx, b) {
  const [x, y] = onBlanket(b, 0.02, 0.14);
  box(ctx, x - 0.08, y - 0.055, 0.16, 0.11, 3.2, faceCols(dim(CRATE)), 0.6);
  ctx.beginPath();
  const [p, q, m] = [iso(x - 0.06, y, 3.8), iso(x + 0.06, y, 3.8), iso(x, y, 7)];
  ctx.moveTo(p[0], p[1]);
  ctx.quadraticCurveTo(m[0], m[1] - 2, q[0], q[1]);
  stroke(ctx, dim(CRATE), 0.9);
}

function draw(ctx, { seed = 0 } = {}) {
  const grass = greenery('grass', SEASON) || PALETTE.ground.grass;
  const mown = lighter(grass[1], 1.1); // (its stripes: the lawn's grass, and that a shade lighter where it's mown the other way)
  for (let k = 0; k < 5; k++) { // (the lawn, mown in stripes)
    const [x0, x1] = [-E + (k * 2 * E) / 5, -E + ((k + 1) * 2 * E) / 5];
    poly(ctx, [iso(x0, -E), iso(x1, -E), iso(x1, E), iso(x0, E)], dim(k % 2 ? grass[0] : mown));
  }
  oak(ctx, ...iso(-0.62, -0.62), 0.9, SEASON, 3); // (at its back corner: behind the rest)
  const [free, shade, sat] = BLANKETS;
  blanket(ctx, sat);
  // the two sitting there, facing each other, by their basket
  const who = [onBlanket(sat, -0.1, 0.05), onBlanket(sat, 0.12, -0.08)];
  const tops = ['#e86a92', '#4a6fa5'];
  who.forEach(([x, y], i) => {
    const [ox, oy] = who[1 - i];
    figure(ctx, ...iso(x, y, 0.6), { who: `picnic ${seed} ${i}`, kit: { top: tops[i] }, height: 22, pose: 'sit', facing: Math.atan2(oy - y, ox - x) });
  });
  basket(ctx, sat);
  blanket(ctx, shade);
  const [px, py] = onBlanket(shade, -0.12, -0.1);
  parasol(ctx, px, py);
  blanket(ctx, free);
  spread(ctx, free);
}

export { META, BLANKETS, draw };
