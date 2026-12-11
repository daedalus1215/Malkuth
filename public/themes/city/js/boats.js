// The boats on the river: small cargo boats, one about it always and one more for every two agents at work (as
// the cars are more with more at work), each with its wheelhouse at the stern and its load on deck, containers or a
// covered hold or a heap of sand. Each comes in at the river's back edge, keeps to its side going down it, turns
// round at the buoys short of the falls and comes back up on the other side and away off the map; the next comes in
// a while later. They follow its bends, their wake spreading behind them, lit after dark; under a bridge, its deck's
// over them (the world draws them below everything that stands: drawLow, before the bridges' decks).
import { iso, hash2, clamp, ellipse, glow, shade } from '../../../draw.js';
import { stroke } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { obox, oside } from './train.js';
import { DIP } from './river.js';
import { SPEED, LANE, MOST, SHORT, boatsFor, BOATS, boatAt as flowBoatAt, placeOf, stepBoats as flowStep, advanceBoats, resetBoats } from '../../../townflow/boats.js';

const PAINT = ['#2f4f6e', '#7a2e28', '#2f5d3f', '#26292f', '#8a5a26', '#4b3f6e'];
const LOAD = ['#c0392b', '#2e6fbf', '#d9a13b', '#5a8f4e', '#e07b39', '#8c8f96'];

/** A boat's look, City's: its paint, its load (containers, a covered hold, sand) and its colours, by its number. */
function dress(bt) {
  const r = (k) => hash2(bt.n * 131 + k, 557);
  return Object.assign(bt, { paint: PAINT[Math.floor(r(1) * PAINT.length)], load: Math.floor(r(2) * 3), col: LOAD[Math.floor(r(3) * LOAD.length)],
    two: r(4) < 0.5 ? LOAD[Math.floor(r(5) * LOAD.length)] : null });
}
/** Boat number n, at y along the river, heading down it (dir 1) or up (−1), as City dresses it. */
const boatAt = (n, y, dir) => flowBoatAt(n, y, dir, dress);
/** The boats (state) on dt seconds (Town flow's), each new one in City's look. */
const stepBoats = (state, dt, b, busy) => flowStep(state, dt, b, busy, dress);

/**
 * A ring of map points round P's middle, u along it and v across, from z0 to z1 up: its sides toward you shaded by
 * the way they face (as obox's), outlined, and its top. (A hull: its pointed bow.)
 */
function prism(ctx, P, pts, z0, z1, col, top) {
  const { cx, cy, ux, uy } = P;
  const at = ([u, v]) => [cx + ux * u - uy * v, cy + uy * u + ux * v];
  const C = pts.map(at);
  const [mx, my] = [C.reduce((a, p) => a + p[0], 0) / C.length, C.reduce((a, p) => a + p[1], 0) / C.length];
  for (let i = 0; i < C.length; i++) {
    const [a, b] = [C[i], C[(i + 1) % C.length]];
    let [nx, ny] = [b[1] - a[1], a[0] - b[0]];
    if (nx * ((a[0] + b[0]) / 2 - mx) + ny * ((a[1] + b[1]) / 2 - my) < 0) [nx, ny] = [-nx, -ny];
    if (nx + ny <= 1e-6) continue;
    const f = clamp(0.66 + (0.18 * ny) / (nx + ny), 0.6, 0.88);
    ctx.beginPath();
    [iso(...a, z0), iso(...b, z0), iso(...b, z1), iso(...a, z1)].forEach(([x, y], k) => ctx[k ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.fillStyle = shade(col, f);
    ctx.fill();
    stroke(ctx, col, 0.8);
  }
  ctx.beginPath();
  C.forEach((p, k) => ctx[k ? 'lineTo' : 'moveTo'](...iso(...p, z1)));
  ctx.closePath();
  ctx.fillStyle = top;
  ctx.fill();
  stroke(ctx, top, 0.8);
}

const HULL = [[-0.46, -0.16], [0.3, -0.16], [0.5, 0], [0.3, 0.16], [-0.46, 0.16]];
/** Boat b, at P: its wake on the water, its hull, its load and its wheelhouse (the further first), its lights. */
function drawBoat(ctx, b, P, moving) {
  const { cx, cy, ux, uy } = P;
  const at = (u, v, z) => iso(cx + ux * u - uy * v, cy + uy * u + ux * v, z);
  const w = -DIP; // (the water's surface)
  if (moving) { // (its wake, spreading behind it, and the wave off its bow)
    ctx.save();
    ctx.strokeStyle = dim('#e9f7f4', 0.7);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const s of [-1, 1]) { ctx.moveTo(...at(-0.44, 0.14 * s, w)); ctx.lineTo(...at(-1.05, 0.3 * s, w)); }
    ctx.moveTo(...at(0.36, -0.2, w));
    ctx.quadraticCurveTo(...at(0.56, 0, w), ...at(0.36, 0.2, w));
    ctx.stroke();
    ctx.restore();
  }
  ellipse(ctx, ...iso(cx, cy, w - 0.5), 17, 7, `rgba(16,40,46,${0.18 * (1 - DARK * 0.5)})`);
  const top = w + 3.5;
  const paint = dim(b.paint, 0.7);
  prism(ctx, P, HULL, w - 0.6, top, paint, dim(b.load === 2 ? '#9a8f7c' : '#8f969e', 0.7));
  // its load, and its wheelhouse at the stern: the one further from you first
  const parts = [
    { u: 0.08, draw: () => {
      if (b.load === 0) { // (containers: one long, or two short)
        if (b.two) { obox(ctx, P, -0.14, 0.07, 0.12, top, top + 5.5, dim(b.col)); obox(ctx, P, 0.09, 0.3, 0.12, top, top + 5.5, dim(b.two)); }
        else obox(ctx, P, -0.14, 0.3, 0.12, top, top + 5.5, dim(b.col));
      } else if (b.load === 1) obox(ctx, P, -0.14, 0.3, 0.13, top, top + 3.2, dim('#5f7a5a', 0.7)); // (its hold, covered)
      else { // (a heap of sand)
        const [x, y] = at(0.08, 0, top);
        ellipse(ctx, x, y - 1, 9, 4.2, dim('#d9bf86'));
        ellipse(ctx, x - 1.5, y - 2.4, 5, 2.4, dim('#e7d09c'));
      }
    } },
    { u: -0.31, draw: () => {
      const cab = dim('#ece8de', 0.7);
      obox(ctx, P, -0.42, -0.2, 0.125, top, top + 7, cab);
      const lit = DARK > 0.35;
      oside(ctx, P, 0.126, -0.4, -0.22, top + 4, top + 6, lit ? '#ffe9b0' : dim('#3b5266')); // (its windows, the side toward you)
      obox(ctx, P, -0.44, -0.18, 0.14, top + 7, top + 8, dim('#3d434e'));
      const [mx, my] = at(-0.3, 0, top + 8);
      ctx.strokeStyle = dim('#3d434e');
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx, my - 6);
      ctx.stroke();
      if (lit) {
        ellipse(ctx, mx, my - 6.5, 1.3, 1.3, '#fff6d8');
        glow(ctx, mx, my - 6, 12, `rgba(255,240,200,${0.4 * DARK})`);
        glow(ctx, ...at(-0.3, 0, top + 4), 16, `rgba(255,226,160,${0.25 * DARK})`, 0.6);
      }
    } },
  ].sort((p, q) => (ux + uy) * (p.u - q.u));
  for (const p of parts) p.draw();
}

/** The boats, on to time t and drawn (with busy agents at work, in map b; v: what's on screen). */
function drawBoats(ctx, t, b, busy, v, inView) {
  advanceBoats(t, b, busy, dress); // (Town flow moves them on; this draws them)
  const turnAt = b.maxY - SHORT;
  const list = BOATS.list.map((bt) => [bt, placeOf(bt, turnAt)]).filter(([, P]) => inView(v, P.cx, P.cy)).sort((p, q) => p[1].cx + p[1].cy - (q[1].cx + q[1].cy));
  for (const [bt, P] of list) {
    const fade = clamp((P.cy - b.minY) / 1.2, 0, 1); // (coming in at the back edge, or going off it)
    if (fade <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= fade;
    drawBoat(ctx, bt, P, true);
    ctx.restore();
  }
}

export { SPEED, LANE, MOST, SHORT, boatsFor, BOATS, boatAt, placeOf, stepBoats, drawBoat, drawBoats, resetBoats };
