// A building's own frame: where what you've built (build.js, industry.js) draws its parts, as it faces. Map point u
// runs along its front, left to right as you face it, and v back from it; these draw boxes, quads, slabs and lines in
// that frame, so one drawing serves all four ways it can be turned.
import { iso, poly, quadOnY, quadOnX } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';

/**
 * Its frame: map point u along its front (0 to n, left to right as you face it) and v back from it (0 at the front,
 * n at the back), for one of n squares at [x, y] facing side.
 */
function frameOf([x, y], n, side) {
  if (side === 1) return (u, v) => [x + n - v, y + n - u];
  if (side === 2) return (u, v) => [x + n - u, y + v];
  if (side === 3) return (u, v) => [x + v, y + u];
  return (u, v) => [x + u, y + n - v];
}
/** A box in the frame, [u0, u1] along its front and [v0, v1] back from it, h high from z. */
function fbox(ctx, f, u0, v0, u1, v1, h, C, z = 0) {
  const [a, b] = [f(u0, v0), f(u1, v1)];
  const [x0, y0] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  box(ctx, x0, y0, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), h, C, z);
}
/** A quad on its face v back from its front (u0 to u1 along it, z0 to z1 up), where that face is toward you. */
function onFace(ctx, f, side, v, u0, u1, z0, z1, fill) {
  if (side > 1) return; // (the face is away from you)
  const [a, b] = [f(u0, v), f(u1, v)];
  if (side === 0) quadOnY(ctx, a[1], Math.min(a[0], b[0]), Math.max(a[0], b[0]), z0, z1, fill);
  else quadOnX(ctx, a[0], Math.min(a[1], b[1]), Math.max(a[1], b[1]), z0, z1, fill);
}
/** A flat quad on the ground (or at height z) in the frame. */
const fslab = (ctx, f, u0, v0, u1, v1, fill, z = 0) => poly(ctx, [iso(...f(u0, v0), z), iso(...f(u1, v0), z), iso(...f(u1, v1), z), iso(...f(u0, v1), z)], fill);
/** A line in the frame, from (u, v, z) to (u, v, z). */
function fline(ctx, f, [u0, v0, z0], [u1, v1, z1]) {
  ctx.beginPath();
  ctx.moveTo(...iso(...f(u0, v0), z0));
  ctx.lineTo(...iso(...f(u1, v1), z1));
  ctx.stroke();
}

/** Where map point (gx, gy) is in frame f: [u, v] (its frame is square on to the map, so this undoes it). */
function unframe(f, [gx, gy]) {
  const o = f(0, 0);
  const [U, V] = [f(1, 0), f(0, 1)];
  const [dx, dy] = [gx - o[0], gy - o[1]];
  return [dx * (U[0] - o[0]) + dy * (U[1] - o[1]), dx * (V[0] - o[0]) + dy * (V[1] - o[1])];
}

export { frameOf, unframe, fbox, onFace, fslab, fline };
