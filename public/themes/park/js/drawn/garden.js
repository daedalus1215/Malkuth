// A garden, drawn (Field guide): a garden of your own, two squares across (its frame garden). A lawn in the season's
// grass, gravel walks crossing it, a low box hedge round it (open at its front, +y, for the walk), four beds of
// flowers in rows (chrysanthemums in autumn, under the snow in winter), a sundial on a plinth in the middle and clipped
// topiary in pots at its back corners. What's built is outlined; the lawn, the walks and the topiary aren't (the
// ground and the planting get no line). Guests stroll round it (crowd.js itemGoal).
import { iso, poly, ellipse, faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam } from '../../../../fieldguide/ink.js';
import { PALETTE, swapIn, greenery } from '../palette.js';
import { SEASON } from '../seasons.js';
import { greensOf, crownSnow } from './tree.js';

const META = { kind: 'scenery', size: 2, height: 0.6, frames: ['garden'] };
const DIRT = '#6b4a2a';
const STONE = '#b8b2a6';
const GOLD = '#e2a93a';
const POT = '#b5653a';
const BLOOMS = { spring: ['#ff6f91', '#ffd34d', '#d8263f', '#ffffff'], summer: ['#f24d73', '#f2ad26', '#d8263f', '#f4f1ea'],
  autumn: ['#e07a2a', '#f0b43a', '#b8452a', '#d9a02e'] };
const E = 0.95; // (how far out its edge runs, squares from its middle)
const HEDGE = 5; // (pixels high)

/** A flat square on the ground, [x0, x1] × [y0, y1], filled c (dimmed): unlined, as the ground is. */
const flat = (ctx, x0, y0, x1, y1, c, z = 0) => poly(ctx, [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)], dim(c));

/** A clipped topiary in its pot at (x, y): two balls of needles on a terracotta pot, snow on them in winter. */
function topiary(ctx, x, y) {
  box(ctx, x - 0.08, y - 0.08, 0.16, 0.16, 4.5, faceCols(dim(POT)));
  const cs = greensOf('needle');
  for (const [z, r] of [[9, 5], [15.5, 3.6]]) {
    const [a, b] = iso(x, y, z);
    ellipse(ctx, a + r * 0.1, b + r * 0.08, r, r * 0.95, dim(cs[0]));
    ellipse(ctx, a - r * 0.3, b - r * 0.32, r * 0.45, r * 0.38, dim(cs[cs.length - 1]));
    crownSnow(ctx, a, b, r * 0.9, r * 0.85, z);
  }
}

/** A bed at (qx, qy): its earth, three rows of three plants, each in flower (none in winter: under the snow). */
function bed(ctx, qx, qy, q) {
  box(ctx, qx - 0.31, qy - 0.31, 0.62, 0.62, 2, faceCols(dim(DIRT)));
  const blooms = BLOOMS[SEASON];
  if (!blooms) return;
  const leaf = greensOf('leaf', SEASON === 'autumn' ? 'summer' : SEASON);
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      const [a, b] = iso(qx - 0.2 + i * 0.2, qy - 0.2 + j * 0.2, 3);
      ellipse(ctx, a, b, 2.6, 1.8, dim(leaf[1]));
      ellipse(ctx, a, b - 1.4, 1.5, 1.2, dim(blooms[(q + i + j) % blooms.length]));
    }
  }
}

function draw(ctx) {
  const grass = greenery('grass', SEASON) || PALETTE.ground.grass;
  const path = swapIn(SEASON).ground?.path?.[1] || PALETTE.ground.plaza[1];
  const leaf = greensOf('needle');
  const hedge = faceCols(dim(leaf[leaf.length - 1]), 1.08, 0.86, 0.68);
  flat(ctx, -E, -E, E, E, grass[1]);
  flat(ctx, -E, -0.13, E, 0.13, path); // (the walks, crossing)
  flat(ctx, -0.13, -E, 0.13, E, path);
  // the hedge's far sides (the back, -y; the left, -x), then what's in it back to front, then its near sides
  box(ctx, -0.97, -0.97, 1.94, 0.1, HEDGE, hedge);
  box(ctx, -0.97, -0.87, 0.1, 1.84, HEDGE, hedge);
  const inside = [
    ...[[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, y], q) => [x + y, () => bed(ctx, x, y, q)]),
    [0, () => { // (the sundial: its plinth, its column, its dial and its gnomon)
      box(ctx, -0.12, -0.12, 0.24, 0.24, 3, faceCols(dim(STONE)));
      box(ctx, -0.06, -0.06, 0.12, 0.12, 10, faceCols(dim(STONE)), 3);
      const [a, b] = iso(0, 0, 13.6);
      ellipse(ctx, a, b, 4.2, 2.1, dim(GOLD));
      beam(ctx, iso(-0.06, 0, 13.8), iso(0.05, 0, 16.5), 0.8, dim('#2c3038'));
    }],
    ...[[-0.75, -0.75], [0.75, -0.75]].map(([x, y]) => [x + y + 0.01, () => topiary(ctx, x, y)]),
  ].sort((p, q) => p[0] - q[0]);
  for (const [, f] of inside) f();
  box(ctx, 0.87, -0.87, 0.1, 1.84, HEDGE, hedge);
  box(ctx, -0.97, 0.87, 0.82, 0.1, HEDGE, hedge); // (the front, open in the middle for the walk)
  box(ctx, 0.15, 0.87, 0.82, 0.1, HEDGE, hedge);
}

export { META, draw };
