// A hedge, drawn (Field guide): a square's length of clipped hedge, for the ring round a ride of yours (PARK.md: Your
// park: it says "yours, not a chat's"). Its frames as its Blender strip's: hedge0 runs along x, hedge1 along y (its
// facing, 0 or 1). A clipped block, outlined as what's built is, in an evergreen's needles all year (PARK.md: Seasons),
// a few flowers along its face toward you in spring and summer, and snow on its top in winter (ink.js box).
import { iso, ellipse, faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box } from '../../../../fieldguide/ink.js';
import { SEASON } from '../seasons.js';
import { greenery } from '../palette.js';
import { greensOf } from './tree.js';

const META = { kind: 'scenery', height: 0.5, frames: ['hedge0', 'hedge1'], facings: 2 };
const [LONG, WIDE, HIGH] = [1, 0.42, 13]; // (squares along it, so a run of them joins up, and across it; pixels high)
const FLOWER = '#f24d73';

function draw(ctx, { facing = 0 } = {}) {
  const cs = greensOf('needle');
  const along = facing % 2 === 0;
  const [w, d] = along ? [LONG, WIDE] : [WIDE, LONG];
  box(ctx, -w / 2, -d / 2, w, d, HIGH, faceCols(dim(cs[cs.length - 1]), 1.08, 0.86, 0.68));
  if (SEASON === 'winter' || SEASON === 'autumn') return;
  const blooms = greenery('blossom', SEASON) || [FLOWER];
  [-0.3, 0, 0.3].forEach((u, i) => { // (its flowers, on the face toward you: +y along x, +x along y)
    const [x, y] = along ? iso(u, d / 2, 8) : iso(w / 2, u, 8);
    ellipse(ctx, x, y, 1.3, 1.1, dim(blooms[i % blooms.length]));
  });
}

export { META, draw };
