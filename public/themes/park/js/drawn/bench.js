// A bench, drawn (Field guide): a park bench you build, its frames as its Blender strip's, one for each way it faces
// (bench0 to bench3, its facing: 0 its seat to the front, +y on the map, and each next a quarter turn round, as the
// park's sides go: 1 +x, 2 -y, 3 -x; PARK.md: Your park, Turning a bench). Two iron legs, a slatted wooden seat and its
// back, outlined; snow on the seat in winter (ink.js box).
import { iso, faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, stroke } from '../../../../fieldguide/ink.js';
import { snow } from '../../../../fieldguide/snow.js';
import { shadowAt } from './tree.js';

const META = { kind: 'scenery', height: 0.5, frames: ['bench0', 'bench1', 'bench2', 'bench3'], facings: 4 };
const WOOD = '#a8703f';
const IRON = '#3a3f47';
// which way each facing looks, on the map
const FACES = [[0, 1], [1, 0], [0, -1], [-1, 0]];

/**
 * A box given in the bench's own terms (u along it, v toward the way it faces, each from its middle; its size along
 * and across), at its place on the map for facing: draws it with ink.js's box.
 */
function part(ctx, facing, u, v, lu, lv, h, c, z) {
  const [fx, fy] = FACES[facing];
  const [ax, ay] = [Math.abs(fy), Math.abs(fx)]; // (along it: x when it faces along y, and so on)
  const [cx, cy] = [u * ax + v * fx, u * ay + v * fy];
  const [w, d] = [lu * ax + lv * ay, lu * ay + lv * ax];
  box(ctx, cx - w / 2, cy - d / 2, w, d, h, c, z);
}

function draw(ctx, { facing = 0 } = {}) {
  const f = ((facing % 4) + 4) % 4;
  shadowAt(ctx, 0, 0, 12, 0.25);
  const wood = faceCols(dim(WOOD), 1.1, 0.9, 0.72);
  const iron = faceCols(dim(IRON));
  for (const u of [-0.25, 0.25]) part(ctx, f, u, 0, 0.04, 0.22, 6, iron, 0);
  const back = () => part(ctx, f, 0, -0.11, 0.62, 0.035, 5.5, wood, 7);
  const seat = () => {
    part(ctx, f, 0, 0, 0.62, 0.2, 1.4, wood, 6);
    if (snow()) return; // (its slats, unless they're under the snow)
    ctx.beginPath();
    for (const v of [-0.035, 0.035]) {
      const [fx, fy] = FACES[f];
      const [ax, ay] = [Math.abs(fy), Math.abs(fx)];
      const p = iso(-0.3 * ax + v * fx, -0.3 * ay + v * fy, 7.4);
      const q = iso(0.3 * ax + v * fx, 0.3 * ay + v * fy, 7.4);
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q[0], q[1]);
    }
    stroke(ctx, wood.top, 0.5);
  };
  if (f === 0 || f === 1) { back(); seat(); } // (its back behind its seat, as you look: or in front of it)
  else { seat(); back(); }
}

export { META, draw };
