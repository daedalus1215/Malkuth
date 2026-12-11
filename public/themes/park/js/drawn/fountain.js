// A fountain, drawn (Field guide): the square's fountain at the park's middle, and one of your own, two squares (its
// frames as its Blender strip's: f0 to f3, its water's loop), from its Blender model, as it was. A round stone basin
// 2.4 squares across, its pool; a pillar up out of it under a bowl, its own pool brimming; a spout over that, its jet
// rising and falling, its water spilling from the bowl to the pool below; little shrubs round the basin's rim,
// flowering. Stone outlined, water not; every colour through dim(). The shrubs are greenery, in the season's swap
// (shapes.js shrub). The water is never snowed on: in winter the snow lies on the basin's rim and the bowl's, round the
// water.
import { iso, ellipse } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { beam, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { SEASON } from '../seasons.js';
import { ZU, C } from './arcade.js';
import { lathe, drum, around, shrub } from './shapes.js';

const META = { kind: 'scenery', size: 2, height: 1.2, frames: ['f0', 'f1', 'f2', 'f3'] };
const STONE = '#b9b2a4';
const W = PALETTE.water;
// heights, in pixels: the basin's rim and its water; the pillar's top; the bowl's foot, its rim and its water; the spout's top
const [BASIN, POOL, BOWL, BOWL_TOP, BOWL_POOL, SPOUT] = [0.22 * ZU, 0.2 * ZU, 0.68 * ZU, 0.76 * ZU, 0.765 * ZU, 1.07 * ZU];
const BLOOMS = ['#f24d73', '#ffd34d', '#f08cb0'];
const SHRUBS = Array.from({ length: 6 }, (_, i) => -(i / 6) * Math.PI * 2 - 0.3); // (round the rim, as the model's: its y the map's -y)

/** A pool of water, r squares across at z: its water, its deep middle, a glint; never snowed on. */
function pool(ctx, r, z, phase) {
  ctx.beginPath();
  const pts = around(0, 0, r, z, 24);
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = dim(W.water);
  ctx.fill();
  const [x, y] = iso(0, 0, z);
  ellipse(ctx, x, y + r * 3, r * 28, r * 13, dim(W.deep));
  for (let k = 0; k < 3; k++) { // (rings spreading where the water falls)
    const s = ((phase + k * 1.33) % 4) / 4;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, r * (16 + s * 14), r * (8 + s * 7), 0, 0, Math.PI * 2);
    ctx.globalAlpha *= 1 - s;
    ctx.strokeStyle = dim(W.ripple);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    ctx.restore();
  }
}

/** The water spilling from the bowl's rim to the pool: falling drops, round it, on the near or far side. */
function spill(ctx, phase, near) {
  for (let i = 0; i < 8; i++) {
    const a = -(i / 8) * Math.PI * 2 - (phase / 4) * (Math.PI / 4);
    if (Math.cos(a) + Math.sin(a) >= 0 !== near) continue;
    const r = 0.6 + 0.05 * ((i + phase) % 2);
    const z = 0.55 * ZU - 0.08 * ZU * ((i + phase) % 4);
    beam(ctx, iso(r * Math.cos(a), r * Math.sin(a), z + 2.4), iso(r * Math.cos(a), r * Math.sin(a), z - 2.4), 0.9, dim(W.edge));
  }
}

/** The jet out of the spout, rising and falling with phase, and its spray falling back to the bowl. */
function jet(ctx, phase) {
  const h = (0.25 + 0.06 * Math.sin((phase / 4) * Math.PI * 2)) * ZU;
  const [p, q] = [iso(0, 0, SPOUT), iso(0, 0, SPOUT + h)];
  beam(ctx, p, q, 1.6, dim(W.edge));
  ctx.beginPath();
  for (const s of [-1, 1]) {
    for (const d of [0.22, 0.4]) {
      const end = iso(s * d * 0.7, -s * d * 0.7, BOWL_POOL + 2);
      ctx.moveTo(q[0], q[1]);
      ctx.quadraticCurveTo(q[0] + (end[0] - q[0]) * 0.5, q[1] - 3, end[0], end[1]);
    }
  }
  ctx.strokeStyle = dim(W.ripple);
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

function draw(ctx, { frame = 'f0' } = {}) {
  const phase = Number(String(frame).replace(/\D/g, '') || 0) % 4;
  drum(ctx, 0, 0, 1.2, 0, BASIN, STONE, { n: 16 });
  snowy(ctx, around(0, 0, 1.2, BASIN, 16), { fill: dim(STONE) }); // (its rim: the pool's drawn over the rest of it)
  pool(ctx, 1.08, POOL, phase);
  const shrubAt = (i) => {
    const a = SHRUBS[i];
    shrub(ctx, 1.2 * Math.cos(a), 1.2 * Math.sin(a), BASIN, 4.2, { bloom: BLOOMS[i % 3], seed: i, season: SEASON });
  };
  const back = (i) => Math.cos(SHRUBS[i]) + Math.sin(SHRUBS[i]) < 0;
  for (let i = 0; i < 6; i++) if (back(i)) shrubAt(i);
  spill(ctx, phase, false);
  drum(ctx, 0, 0, 0.32, POOL, BOWL, STONE, { n: 8 });
  lathe(ctx, 0, 0, BOWL - 1, [[0.28, 0], [0.55, BOWL_TOP - BOWL + 1]], [STONE], { n: 12 });
  snowy(ctx, around(0, 0, 0.55, BOWL_TOP, 12), { fill: dim(STONE) });
  pool(ctx, 0.48, BOWL_POOL, phase);
  drum(ctx, 0, 0, 0.08, BOWL_POOL, SPOUT, STONE, { n: 6 });
  jet(ctx, phase);
  spill(ctx, phase, true);
  for (let i = 0; i < 6; i++) if (!back(i)) shrubAt(i);
  // (the basin's near rim over the pool's edge, so the water sits in it)
  ctx.beginPath();
  const rim = around(0, 0, 1.2, BASIN, 16);
  ctx.moveTo(rim[0][0], rim[0][1]);
  for (const p of rim.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  stroke(ctx, dim(C.stone), 0.6);
}

export { META, draw };
