// A bush, drawn (Field guide): a flowering shrub, its frame bush, wild about the park and one you build (and round a
// ride of yours, where there's no clipped hedge). Two round clumps of leaves, as City's shrubs are, unlined, in the
// season's greens; pink flowers on it in summer, blossom in spring, turning in autumn, and green under its snow in
// winter (an evergreen's needles then: PARK.md, Seasons).
import { ellipse, hash2 } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { SEASON } from '../seasons.js';
import { greenery } from '../palette.js';
import { greensOf, shadowAt, crownSnow } from './tree.js';

const META = { kind: 'scenery', height: 0.7, frames: ['bush'] };
const FLOWER = '#f24d73';

function draw(ctx, { seed = 0 } = {}) {
  const winter = SEASON === 'winter';
  const cs = greensOf(winter ? 'needle' : 'leaf');
  const [shade, light] = [cs[0], cs[cs.length - 1]];
  const body = cs[Math.floor((cs.length - 1) / 2)];
  shadowAt(ctx, 0, 0, 10, 0.3);
  ellipse(ctx, 0.8, -5, 10, 6.8, dim(shade));
  ellipse(ctx, -1, -6.2, 8.2, 5.4, dim(body));
  if (cs.length > 3) ellipse(ctx, 3.5, -6.5, 4.5, 3.2, dim(cs[cs.length - 2])); // (autumn's: a clump turning)
  ellipse(ctx, -3.6, -8.2, 3.8, 2.5, dim(light));
  const blooms = greenery('blossom', SEASON) || (SEASON === 'summer' ? [FLOWER] : null);
  if (blooms) {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.3 + hash2(i, seed) * 0.4;
      ellipse(ctx, Math.cos(a) * 6.5, -6 + Math.sin(a) * 3.6, 1.2, 1.1, dim(blooms[i % blooms.length]));
    }
  }
  crownSnow(ctx, -0.4, -6.2, 8.6, 5.6, seed);
}

export { META, draw };
