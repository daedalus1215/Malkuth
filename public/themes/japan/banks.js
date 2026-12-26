// Japan's river banks (docs/specs/japan-theme.md §5.4), over City's grassy ones, a row of the river at a time:
//   Edo: dressed-stone embankments in town (beside a ward or a suburb), earth banks out in the country.
//   Sengoku: earth banks, with stone only below a keep (beside a ward).
// Drawn with the ground, so kept with it as one picture.
import { iso } from '../../draw.js';
import { dim } from '../../fieldguide/dim.js';
import { mat } from '../../fieldguide/japan.js';
import { HALF, WET, DIP, centreAt, riverIn } from '../city/js/river.js';
import { CELL } from '../city/js/streets.js';
import { landKnown, builtAt, townAt } from '../../townflow/country.js';

const STEP = 0.25; // (how finely along a row: round its bends)

/** Whether row y's banks are stone in era: beside a ward (any era), or a suburb too (Edo and Meiji). */
function stoneAt(y, era) {
  const urban = era === 'edo' || era === 'meiji';
  if (!landKnown()) return urban; // (no land known: all of it town)
  const x = centreAt(y + 0.5);
  for (const side of [-1, 1]) {
    const nx = x + side * CELL; // (the cell beside the river's, this side)
    if (townAt(nx, y)) return true;
    if (urban && builtAt(nx, y) != null) return true;
  }
  return false;
}

/** The era's banks over the river in map b (its ground's bounds), as the palette's ground has its earth. */
function drawBanks(g, b, era, G) {
  if (!riverIn(b)) return;
  const stone = { far: dim(mat('cutStone'), 0.9), near: dim(mat('cutStone')), joint: dim(mat('stoneJoint')) };
  const earth = { far: dim(G.rim), near: dim(G.bund[0]) };
  const joints = new Path2D();
  for (let y = b.minY; y <= b.maxY; y++) {
    const S = stoneAt(y, era);
    const C = S ? stone : earth;
    for (let k = 0; k < 1; k += STEP) {
      const [ya, yb] = [y + k, Math.min(y + k + STEP, b.maxY + 1)];
      if (ya >= yb) break;
      const [ca, cb] = [centreAt(ya), centreAt(yb)];
      const quad = (a, za, c, zc, fill) => {
        g.beginPath();
        for (const [px, py] of [iso(ca + a, ya, za), iso(ca + c, ya, zc), iso(cb + c, yb, zc), iso(cb + a, yb, za)]) g.lineTo(px, py);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      };
      quad(-HALF, 0, -WET, -DIP, C.far); // (the far bank, down to the water)
      quad(WET, -DIP, HALF, 0, C.near); // (the near bank, up from it)
      if (!S) continue;
      // its courses along, and the joints across them, staggered course to course
      for (const [a, za, c, zc] of [[-HALF, 0, -WET, -DIP], [WET, -DIP, HALF, 0]]) {
        for (const f of [1 / 3, 2 / 3]) {
          const [o, z] = [a + (c - a) * f, za + (zc - za) * f];
          joints.moveTo(...iso(ca + o, ya, z));
          joints.lineTo(...iso(cb + o, yb, z));
        }
        for (let r = 0; r < 3; r++) {
          if ((Math.round(k / STEP) + r) % 2) continue;
          const [f0, f1] = [r / 3, (r + 1) / 3];
          joints.moveTo(...iso(ca + a + (c - a) * f0, ya, za + (zc - za) * f0));
          joints.lineTo(...iso(ca + a + (c - a) * f1, ya, za + (zc - za) * f1));
        }
      }
    }
  }
  g.strokeStyle = stone.joint;
  g.lineWidth = 0.6;
  g.stroke(joints);
}

export { drawBanks, stoneAt };
