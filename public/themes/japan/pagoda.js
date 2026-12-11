// The pagoda (docs/specs/japan-theme.md §5.2): a kind in both of Japan's eras, always among Change look's, never the top
// step of another's ladder. One ladder in both, five tiers (at 0, 30K, 70K, 130K and 250K tokens), and always its sōrin,
// so Change crown is off for it. How often a block hands one out is each era's (1 in 12 in Edo, 1 in 4 in Sengoku);
// what it's made of is the palette's (Field guide's materials).
import { iso, alpha, glow } from '../../draw.js';
import { darkness } from '../../fieldguide/dim.js';
import { walls, skirt, roof, sorin, frame, scaffold, chochin, stoneLantern } from '../../fieldguide/japan.js';
import { stepOf } from '../../townflow/ladder.js';
import { FOOT } from '../city/js/sites.js';

const LADDER = { steps: [0, 30e3, 70e3, 130e3, 250e3] };
const TIER = 17; // (a tier's height: its walls, then its skirt roof)
const WALL = 11; // (its walls', under the skirt)
const STEP = 0.13; // (how far in each tier above is)

/**
 * A pagoda with its top corner at (x, y) on the map: o { tokens (its tiers, by the ladder), band (the agent's colour,
 * on its first tier's rail), busy (a tier going up shows its frame in scaffolding), t, seed }. Its hit box on the screen.
 */
function drawPagoda(ctx, x, y, { tokens = 0, band = '#b8402e', busy = false, t = 0, seed = 0 } = {}) {
  const { n, next } = stepOf(LADDER, tokens);
  const fp = [x + 0.1, y + 0.1, x + FOOT - 0.1, y + FOOT - 0.1];
  let z = 0;
  let inner = fp;
  for (let i = 0; i < n; i++) {
    const s = STEP * i;
    const [x0, y0, x1, y1] = [fp[0] + s, fp[1] + s, fp[2] - s, fp[3] - s];
    walls(ctx, x0, y0, x1 - x0, y1 - y0, z, WALL, 'plaster', { n: 2 });
    if (i === 0) { // (the agent's colour: a rail round its first tier)
      ctx.strokeStyle = band;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(...iso(x0 - 0.05, y1 + 0.05, z + 4)); ctx.lineTo(...iso(x1 + 0.05, y1 + 0.05, z + 4)); ctx.lineTo(...iso(x1 + 0.05, y0 - 0.05, z + 4));
      ctx.stroke();
    }
    inner = [x0 + STEP, y0 + STEP, x1 - STEP, y1 - STEP];
    if (i < n - 1) skirt(ctx, [x0, y0, x1, y1], inner, z + WALL, z + TIER, 0.24, 'tile');
    z += TIER;
  }
  const last = STEP * (n - 1);
  const top = roof(ctx, [fp[0] + last, fp[1] + last, fp[2] - last, fp[3] - last], z - TIER + WALL, 10, 0.24, 'tile');
  const [cx, cy] = [(fp[0] + fp[2]) / 2, (fp[1] + fp[3]) / 2];
  const tip = sorin(ctx, cx, cy, top.zr, 16 + 2 * n);
  if (busy && next > 0) { // (the next tier's frame on its roof, in scaffolding)
    const s = STEP * n;
    const box = [fp[0] + s, fp[1] + s, fp[2] - s, fp[3] - s];
    frame(ctx, box, top.zr - 4, WALL, next);
    scaffold(ctx, box, top.zr - 4, top.zr - 4 + WALL * next, t, seed);
  }
  // temple lanterns: one under its first eaves, lit after dark, and a stone lantern by its door
  const [lx, ly] = iso(fp[2] - 0.2, fp[3] + 0.05, WALL);
  chochin(ctx, lx, ly, { col: '#c8a24a', k: 0.8 });
  stoneLantern(ctx, fp[2] + 0.25, fp[3] - 0.3, 12);
  if (darkness() > 0.3) glow(ctx, ...iso(cx, cy, 2), 40, alpha('#ffd890', 0.25 * darkness()));
  const [ax] = iso(fp[0], fp[3]);
  const [bx] = iso(fp[2], fp[1]);
  const [, by] = iso(fp[2], fp[3]);
  return { x0: ax, y0: tip[1], x1: bx, y1: by };
}

export { LADDER, drawPagoda };
