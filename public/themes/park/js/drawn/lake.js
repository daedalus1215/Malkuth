// The lake, drawn (Field guide): its water is ground (ground.js, in the ground pass, as City's river is); this puts
// on it only what moves, its ripples catching the light, drifting and fading in turn through its loop (as its Blender
// strip's 16 frames, at 4 a second: its frame is lake0 to lake15).
import { iso, hash2 } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { PALETTE } from '../palette.js';
import { WATER } from '../water.js';

const META = { kind: 'scenery', size: 3, height: 0.2, frames: Array.from({ length: 16 }, (_, i) => `lake${i}`) };
const LOOP = 16;

/** Where a loop is, from its frame ('lake7', or a number): 0 to 1. */
const phaseOf = (frame) => (Number(/(\d+)$/.exec(String(frame ?? 0))?.[1]) || 0) / LOOP;

/**
 * Ripples on water r squares round (its shore's, about), at the loop's point ph: n short strokes, well inside the
 * shore, each drifting a little and coming and going at its own point in the loop.
 */
function ripples(ctx, r, ph, n) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = dim(PALETTE.water.ripple, 0.8);
  ctx.lineWidth = 1.1;
  for (let i = 0; i < n; i++) {
    const t = (ph + hash2(i, 7)) % 1;
    const a = hash2(i, 3) * Math.PI * 2;
    const d = Math.sqrt(hash2(i, 5)) * r * 0.58;
    const [gx, gy] = [Math.cos(a) * d + t * 0.12, Math.sin(a) * d - t * 0.12];
    const len = 0.1 + hash2(i, 11) * 0.12;
    const [p, q] = [iso(gx - len, gy + len), iso(gx + len, gy - len)];
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.85;
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    ctx.lineTo(q[0], q[1]);
    ctx.stroke();
  }
  ctx.restore();
}

function draw(ctx, { frame } = {}) {
  ripples(ctx, WATER.lake.r, phaseOf(frame), 9);
}

export { META, phaseOf, ripples, draw };
