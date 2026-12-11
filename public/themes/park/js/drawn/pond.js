// The pond, drawn (Field guide): its water is ground (ground.js, in the ground pass, as City's river is); this puts
// on it what floats there, three lily pads, each notched and outlined, and a ripple or two (still, as its Blender
// strip is: its frame is always pond).
import { iso, hash2 } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { inkOf, lineWidth } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { WATER } from '../water.js';
import { ripples } from './lake.js';

const META = { kind: 'scenery', size: 2, height: 0.2, frames: ['pond'] };
const PADS = [[-0.32, 0.12, 9], [0.22, -0.26, 7], [0.3, 0.24, 5.5]]; // (each: where on the pond, squares from its middle; how wide, pixels)

function draw(ctx) {
  ripples(ctx, WATER.pond.r, 0.35, 3);
  const fill = dim(PALETTE.water.pad);
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = inkOf(fill);
  ctx.lineWidth = lineWidth(0.8);
  PADS.forEach(([gx, gy, w], i) => {
    const [x, y] = iso(gx, gy);
    const a = hash2(i, 13) * Math.PI * 2; // (its notch, a slice out of it toward its middle)
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.ellipse(x, y, w, w * 0.5, 0, a + 0.35, a - 0.35 + Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
  ctx.restore();
}

export { META, draw };
