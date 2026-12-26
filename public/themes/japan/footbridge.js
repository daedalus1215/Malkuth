// Each era's footbridge (docs/specs/japan-theme.md §5.5), over the river only, on City's footbridge's four squares:
// its ends on the banks (0 and 3), its middle two over the water. Drawn a square at a time, each at its own depth.
//   Edo: a taiko-bashi, humped timber on piles, railings rising over it with a giboshi capping each end post.
//   Sengoku: a plank footbridge, low and flat on its piles, a single rail along each side.
import { iso, poly, ellipse } from '../../draw.js';
import { dim } from '../../fieldguide/dim.js';
import { mat } from '../../fieldguide/japan.js';

const HUMP = 14; // (how high Edo's deck rises at its middle)
const LOW = 5; // (Sengoku's deck, all the way)
const [U0, U1] = [0.22, 0.78]; // (its sides, across its square)

/** The frame along it: map point u across (0 to 1) and v along (0 to 4), as City's footbridge's. */
const frameOf = ([x, y], side) => (side === 1 ? (u, v) => [x + v, y + u] : (u, v) => [x + u, y + v]);

/**
 * Part j of the era's footbridge at, running side's way (or all of it, j undefined: its ghost): its hit box.
 */
function footbridge(ctx, era, at, side, j) {
  if (j == null) { const hits = [0, 1, 2, 3].map((k) => footbridge(ctx, era, at, side, k)); return { x0: Math.min(...hits.map((h) => h.x0)), y0: Math.min(...hits.map((h) => h.y0)), x1: Math.max(...hits.map((h) => h.x1)), y1: Math.max(...hits.map((h) => h.y1)) }; }
  const P = frameOf(at, side);
  const pt = (u, v, z) => iso(...P(u, v), z);
  const line = (a, b) => { ctx.beginPath(); ctx.moveTo(...pt(...a)); ctx.lineTo(...pt(...b)); ctx.stroke(); };
  if (era === 'meiji') {
    // M25f: riveted iron lattice footbridge over the river on stone bank abutments
    const [v0, v1] = [j, j + 1];
    const zAt = (v) => (v <= 0.4 ? (v / 0.4) * 9 : v >= 3.6 ? ((4 - v) / 0.4) * 9 : 9);
    const iron = dim(mat('iron')), deckCol = dim('#626870');
    if (j === 1 || j === 2) {
      ctx.fillStyle = iron;
      for (const u of [U0 + 0.03, U1 - 0.03]) { const [px, py] = pt(u, v1, -4); ctx.fillRect(px - 1, py - 13, 2, 13); }
    } else {
      const va = j === 0 ? 0.36 : 3.64;
      poly(ctx, [pt(U0 - 0.04, va, 0), pt(U1 + 0.04, va, 0), pt(U1 + 0.04, va, 9), pt(U0 - 0.04, va, 9)], dim(mat('cutStone')));
    }
    const steps = 4;
    for (let k = 0; k < steps; k++) {
      const [a, b] = [v0 + k / steps, v0 + (k + 1) / steps];
      poly(ctx, [pt(U0, a, zAt(a)), pt(U1, a, zAt(a)), pt(U1, b, zAt(b)), pt(U0, b, zAt(b))], deckCol);
      poly(ctx, [pt(U1, a, zAt(a) - 2.2), pt(U1, b, zAt(b) - 2.2), pt(U1, b, zAt(b)), pt(U1, a, zAt(a))], iron);
    }
    for (const u of [U0, U1]) {
      ctx.strokeStyle = iron;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) { const v = v0 + k / steps; ctx[k ? 'lineTo' : 'moveTo'](...pt(u, v, zAt(v) + 7.5)); }
      ctx.stroke();
      ctx.lineWidth = 0.9;
      for (let k = 0; k < steps; k++) {
        const [a, b] = [v0 + k / steps, v0 + (k + 1) / steps];
        line([u, a, zAt(a)], [u, a, zAt(a) + 7.5]);
        line([u, a, zAt(a)], [u, b, zAt(b) + 7.5]);
        line([u, b, zAt(b)], [u, a, zAt(a) + 7.5]);
      }
      line([u, v1, zAt(v1)], [u, v1, zAt(v1) + 7.5]);
    }
    const [x, y] = pt(0.5, j + 0.5, 0);
    return { x0: x - 32, y0: y - 34, x1: x + 32, y1: y + 16 };
  }
  const edo = era === 'edo';
  const zAt = (v) => (edo ? HUMP * Math.sin((Math.PI * v) / 4) : v <= 0.25 || v >= 3.75 ? LOW * Math.min(v, 4 - v) * 4 : LOW);
  const [v0, v1] = [j, j + 1];
  const wood = dim(mat(edo ? 'timber' : 'board'));
  const dark = dim(mat('darkwood'));
  // its piles, under the deck where it's over the water (each square's near end)
  if (j === 1 || j === 2) {
    ctx.fillStyle = dark;
    for (const u of [U0 + 0.04, U1 - 0.04]) { const [px, py] = pt(u, v1, -4); ctx.fillRect(px - 1, py - zAt(v1) - 4, 2, zAt(v1) + 4); } // (down into the water)
  }
  // the deck: its top, in planks across, and its edge toward you
  const steps = 4;
  for (let k = 0; k < steps; k++) {
    const [a, b] = [v0 + k / steps, v0 + (k + 1) / steps];
    poly(ctx, [pt(U0, a, zAt(a)), pt(U1, a, zAt(a)), pt(U1, b, zAt(b)), pt(U0, b, zAt(b))], wood);
    poly(ctx, [pt(U1, a, zAt(a) - 2.5), pt(U1, b, zAt(b) - 2.5), pt(U1, b, zAt(b)), pt(U1, a, zAt(a))], dark);
  }
  ctx.strokeStyle = 'rgba(40,28,18,0.35)';
  ctx.lineWidth = 0.6;
  for (let k = 1; k < 5; k++) { const v = v0 + k / 5; line([U0, v, zAt(v)], [U1, v, zAt(v)]); }
  // its railings, either side: posts, a top rail (Edo's two, rising with the deck)
  const rail = (u) => {
    ctx.strokeStyle = edo ? wood : dark;
    ctx.lineWidth = 1.3;
    for (const v of [v0, v1]) if (edo || (v > 0 && v < 4)) line([u, v, zAt(v)], [u, v, zAt(v) + (edo ? 7 : 5)]);
    const top = edo ? 7 : 5;
    ctx.beginPath();
    for (let k = 0; k <= steps; k++) { const v = v0 + k / steps; ctx[k ? 'lineTo' : 'moveTo'](...pt(u, v, zAt(v) + top)); }
    if (edo) for (let k = 0; k <= steps; k++) { const v = v0 + k / steps; ctx[k ? 'lineTo' : 'moveTo'](...pt(u, v, zAt(v) + 3.5)); }
    ctx.stroke();
    if (edo) for (const v of [0, 4]) if (v === v0 || v === v1) { const [px, py] = pt(u, v, 8.5); ellipse(ctx, px, py, 1.8, 2, dim(mat('goldTrim'))); poly(ctx, [[px - 1, py - 1.5], [px, py - 4], [px + 1, py - 1.5]], dim(mat('goldTrim'))); }
  };
  rail(U0);
  rail(U1);
  const [x, y] = pt(0.5, j + 0.5, 0);
  return { x0: x - 32, y0: y - 16 - (edo ? HUMP + 12 : LOW + 10), x1: x + 32, y1: y + 16 };
}

export { footbridge };
