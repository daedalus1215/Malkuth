// The park's water under Field guide (PARK.md: The ground): the lake's, the pond's and the swan boats' pool's shape.
// They stay what you build (items.js: placed and priced as ever), but their water is ground, drawn in the ground pass
// the way City draws its river (ground.js); their drawn modules (drawn/lake.js, drawn/pond.js, drawn/swanboats.js) put
// only what moves or floats on it, over it. The lake and the pond have a natural shore, a bank of the season's grass;
// the swan boats' pool is round, in a stone coping (pool: true).
import { hash2 } from '../../../draw.js';

/**
 * What you build that's water, and how far its shore is from its middle (squares: its size, less a margin); pool: round
 * and edged in stone, not a shore.
 */
const WATER = { lake: { r: 1.32 }, pond: { r: 0.84 }, swanboats: { r: 1.2, pool: true } };
const N = 28; // (points round a shore)

/**
 * The shore of a water of kind's at its square at (its corner, as items.js keeps it), n squares a side, out k squares
 * further (a bank round it) or in (k < 0), or times scale (its deep middle): points on the map, round it, a little
 * irregular by where it is (a pool's, a true circle).
 */
function shoreOf(kind, at, n, { k = 0, scale = 1 } = {}) {
  const w = WATER[kind];
  if (!w) return [];
  const [cx, cy] = [at[0] + n / 2, at[1] + n / 2];
  const [s1, s2] = [hash2(at[0] * 7 + 1, at[1] * 3) * 6.28, hash2(at[1] * 5, at[0] * 11 + 2) * 6.28];
  return Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2;
    const wob = w.pool ? 0 : 0.07 * Math.sin(3 * a + s1) + 0.045 * Math.cos(5 * a + s2);
    const r = (w.r * (1 + wob) + k) * scale;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, a];
  });
}

/** Whether a point on a shore (its angle a) is on its far side, away from you (up the screen): -x and -y. */
const farSide = (a) => Math.cos(a) + Math.sin(a) < 0;

export { WATER, shoreOf, farSide };
