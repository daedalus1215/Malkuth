// The park's wall, drawn (Field guide; PARK.md: The wall): a tile of it a frame, as its Blender strip's (boundary.js
// lays them round the map's rim, on the Field guide rim). wall0 and wall1, along the two back edges (along x, along
// y): a brick wall, its courses staggered, under a stone coping. rail0 and rail1, along the two edges toward you:
// iron railings with gold tips on a low brick wall under its coping, so what's behind them shows through. pier: a
// brick pier under a stone cap and a ball, at the corners and every few squares along.
//
// A tile's origin is its middle on the wall's line, and it runs half a square either way along it, so a run of them
// joins up: its faces have their lines along the run, never across its ends, so the joins don't show. Only the faces
// toward you are drawn (the +y face of a run along x, the +x face of one along y), as only those are ever seen. Flat
// faces, outlined; every colour through dim(). Snow on its coping and the piers' caps in winter. Nothing on it lights.
import { iso, faceCols, shade } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, beam, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { ball } from './arcade.js';

const META = { kind: 'scenery', height: 1, frames: ['pier', 'rail0', 'rail1', 'wall0', 'wall1'] };
const BRICK = '#b0644a';
const STONE = '#d4cbb8';
const IRON = '#2f343c';
const GOLD = '#e2a93a';
// a run's heights (pixels) and thickness (tiles across it): the back wall, and the railings' low wall and bars
const WALL = { h: 22, t: 0.16, cope: 2.6, over: 0.03 };
const LOW = { h: 6, t: 0.14, cope: 1.8, over: 0.025 };
const BARS = { top: 22, rail: [9.5, 19], every: 0.125, w: 0.9 };
const PIER = { w: 0.3, h: 30, cap: 3, over: 0.04, ball: 3.2 };

/** Where (u along a run, v across it toward you) is on the map, for a run along x (along 0) or along y (1). */
const at = (along, u, v) => (along ? [v, u] : [u, v]);
const P = (along, u, v, z) => iso(...at(along, u, v), z);

/**
 * A length of wall in a run: u from -0.5 to 0.5, v across it from -t/2 to t/2, z0 to z1 high, in c (a box's colours):
 * its top and its face toward you, filled, with their lines along the run only. Returns its top's corners.
 */
function run(ctx, along, t, z0, z1, c) {
  const [b0, b1] = [-t / 2, t / 2];
  const face = [P(along, -0.5, b1, z1), P(along, 0.5, b1, z1), P(along, 0.5, b1, z0), P(along, -0.5, b1, z0)];
  const top = [P(along, -0.5, b0, z1), P(along, 0.5, b0, z1), P(along, 0.5, b1, z1), P(along, -0.5, b1, z1)];
  const fill = (pts, col) => {
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
  };
  fill(face, along ? c.right : c.left);
  fill(top, c.top);
  ctx.beginPath(); // (its lines: along the top's back edge, its near edge, and the foot of its face)
  for (const [p, q] of [[top[0], top[1]], [face[0], face[1]], [face[3], face[2]]]) { ctx.moveTo(...p); ctx.lineTo(...q); }
  stroke(ctx, c.left);
  return top;
}

/** The courses of bricks down a run's face (v at its face), from z0 to z1: mortar lines, every other course staggered. */
function courses(ctx, along, v, z0, z1, fill) {
  const H = 3.2; // (a course, in pixels)
  const L = 0.125; // (a brick, along the run)
  ctx.beginPath();
  let row = 0;
  for (let z = z0 + H; z < z1 - 0.8; z += H, row++) {
    ctx.moveTo(...P(along, -0.5, v, z));
    ctx.lineTo(...P(along, 0.5, v, z));
  }
  row = 0;
  for (let z = z0; z < z1 - 0.8; z += H, row++) {
    for (let u = -0.5 + (row % 2 ? L / 2 : L); u < 0.5 - 0.01; u += L) {
      ctx.moveTo(...P(along, u, v, z));
      ctx.lineTo(...P(along, u, v, Math.min(z + H, z1)));
    }
  }
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = fill;
  ctx.stroke();
}

/** A wall's coping (or a low wall's), over a run t across, its top at z: stone, a touch wider; snow on it in winter. */
function coping(ctx, along, t, z, h) {
  const top = run(ctx, along, t, z, z + h, faceCols(dim(STONE), 1.05, 0.86, 0.7));
  snowy(ctx, top);
}

/** The back wall along x (along 0) or y (1). */
function wall(ctx, along) {
  const brick = faceCols(dim(BRICK), 1, 0.86, 0.7);
  run(ctx, along, WALL.t, 0, WALL.h, brick);
  courses(ctx, along, WALL.t / 2, 0, WALL.h, dim(shade(BRICK, 1.22)));
  coping(ctx, along, WALL.t + 2 * WALL.over, WALL.h, WALL.cope);
}

/** The railings along x (along 0) or y (1), on their low wall. */
function railings(ctx, along) {
  const brick = faceCols(dim(BRICK), 1, 0.86, 0.7);
  run(ctx, along, LOW.t, 0, LOW.h, brick);
  courses(ctx, along, LOW.t / 2, 0, LOW.h, dim(shade(BRICK, 1.22)));
  coping(ctx, along, LOW.t + 2 * LOW.over, LOW.h, LOW.cope);
  const iron = dim(IRON);
  const foot = LOW.h + LOW.cope;
  for (const z of BARS.rail) beam(ctx, P(along, -0.5, 0, z), P(along, 0.5, 0, z), 1, iron); // (its two rails)
  for (let u = -0.5 + BARS.every / 2; u < 0.5; u += BARS.every) {
    beam(ctx, P(along, u, 0, foot), P(along, u, 0, BARS.top), BARS.w, iron);
    const tip = P(along, u, 0, BARS.top + 1);
    ctx.beginPath(); // (its gold tip, a little spearhead)
    ctx.moveTo(tip[0] - 0.9, tip[1] + 0.6);
    ctx.lineTo(tip[0], tip[1] - 1.6);
    ctx.lineTo(tip[0] + 0.9, tip[1] + 0.6);
    ctx.closePath();
    ctx.fillStyle = dim(GOLD);
    ctx.fill();
    stroke(ctx, dim(GOLD), 0.6);
  }
}

/** A pier: brick, under a stone cap and a ball. */
function pier(ctx) {
  const w = PIER.w;
  box(ctx, -w / 2, -w / 2, w, w, PIER.h, faceCols(dim(BRICK), 1, 0.86, 0.7));
  ctx.beginPath(); // (its courses, on its two faces toward you)
  for (let z = 3.2; z < PIER.h - 0.5; z += 3.2) {
    ctx.moveTo(...iso(-w / 2, w / 2, z)); ctx.lineTo(...iso(w / 2, w / 2, z)); ctx.lineTo(...iso(w / 2, -w / 2, z));
  }
  ctx.lineWidth = 0.45;
  ctx.strokeStyle = dim(shade(BRICK, 1.22));
  ctx.stroke();
  const c = w + 2 * PIER.over;
  box(ctx, -c / 2, -c / 2, c, c, PIER.cap, faceCols(dim(STONE), 1.05, 0.86, 0.7), PIER.h);
  const top = PIER.h + PIER.cap;
  box(ctx, -0.07, -0.07, 0.14, 0.14, 1.4, { ...faceCols(dim(STONE), 1.05, 0.86, 0.7), bare: true }, top);
  ball(ctx, iso(0, 0, top + 1.4 + PIER.ball), PIER.ball, STONE);
}

function draw(ctx, { frame = 'wall0' } = {}) {
  if (frame === 'pier') return pier(ctx);
  const along = frame.endsWith('1') ? 1 : 0;
  if (frame.startsWith('rail')) railings(ctx, along);
  else wall(ctx, along);
}

export { META, WALL, LOW, PIER, draw };
