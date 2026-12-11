// The homes: what an agent is on a block zoned residential (zones.js) in place of a tower (skyline.js), or anywhere
// it's chosen for one (Change look). Five kinds, each its own (sets.js draws and measures them as the works are):
//   rowhouses: a brick terrace of four under one slate roof, a chimney at each party wall, front gardens and paths;
//   flats: a walk-up block of yellow brick, its stair's tall windows up the middle, balconies, washing on the roof;
//   a tower block: a concrete slab, a balcony's line along each storey, its lift going up and down its core;
//   a villa: a white house under a terracotta roof in its garden, a garage and then a pool as it grows;
//   a mansion block: red brick over a stone ground floor, stone bands, a corner turret, a mansard with dormers.
// Each grows with the tokens its agent's used, on the towers' curve: the terrace from two storeys to four, the flats
// from three to seven, the tower block from four to twenty-two (near the tallest tower at the top), the mansion block
// from four to fourteen; the villa, two storeys to three, by what it gains round it. While its agent works there's
// life about it: the chimneys smoke, the washing blows, the lift runs, the pool ripples.
import { iso, hash2, poly, ellipse, faceCols, quadOnY, quadOnX, shade } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { smoke } from './works.js';
import { zoneSet, paint, storeys, pane, windowsY, windowsX, storeyWindows, doorY, gable, mansard, chimney, tree, lawn, paving, hedge, topOf } from './sets.js';

const S = 11; // (a storey, in pixels: a tower's)
const DOORS = ['#2f4f6f', '#7a2e2e', '#2f5d46', '#1f2328', '#c9a227', '#5b3f6e'];

/** A line between two points on the ground plane at heights, in col. */
function seam(ctx, a, b, col, k = 0.6) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  stroke(ctx, col, k);
}

// ---------- the terrace ----------

const rowH = (g) => storeys(2, 4, g) * S;
function rowhouses(ctx, x, y, P) {
  const h = rowH(P.g);
  const fp = [x + 0.08, y + 0.4, x + 1.72, y + 1.18];
  const brick = paint(P, '#b86e52');
  const C = faceCols(brick);
  lawn(ctx, P, x + 0.08, y + 0.04, x + 1.72, y + 0.4); // (the back gardens)
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, C);
  const w = (fp[2] - fp[0]) / 4;
  for (let i = 0; i < 4; i++) {
    const u0 = fp[0] + i * w;
    doorY(ctx, fp[3], u0 + w * 0.12, u0 + w * 0.34, 9, paint(P, DOORS[Math.floor(hash2(i, P.seed) * DOORS.length)]));
    quadOnY(ctx, fp[3], u0 + w * 0.48, u0 + w * 0.88, 3, 8, pane(P, i)); // (its front room's bay)
    for (let s = 1; s * S < h; s++) windowsY(ctx, P, fp[3], u0 + w * 0.08, u0 + w * 0.92, 2, s * S + 2, s * S + 8, s * 40 + i * 2);
    if (i) seam(ctx, [u0, fp[3], 0], [u0, fp[3], h], C.left);
  }
  for (let s = 0; s * S < h; s++) windowsX(ctx, P, fp[2], fp[1] + 0.1, fp[3] - 0.1, 2, s * S + 2, s * S + 8, 300 + s * 3);
  box(ctx, fp[0] - 0.01, fp[1] - 0.01, fp[2] - fp[0] + 0.02, fp[3] - fp[1] + 0.02, 2, bandCols(paint(P, P.accent)), h - 3); // (its string course, in its colour)
  const ridge = gable(ctx, fp, h, 13, paint(P, '#59606b'), brick, 'x');
  const ym = (fp[1] + fp[3]) / 2;
  let puff = null;
  for (let i = 1; i < 4; i++) {
    const top = chimney(ctx, fp[0] + i * w, ym, ridge - 4, 9, brick);
    if (i === 1 + (P.seed % 3)) puff = top;
  }
  if (puff) smoke(ctx, puff[0], puff[1], P.t, P.seed, P.life * 0.7, { size: 2.2, rise: 30, n: 5 });
  // the front gardens, a path to each door, a hedge along the pavement
  lawn(ctx, P, fp[0], fp[3], fp[2], y + 1.7);
  for (let i = 0; i < 4; i++) paving(ctx, P, fp[0] + i * w + w * 0.12, fp[3], fp[0] + i * w + w * 0.34, y + 1.7);
  hedge(ctx, P, 'y', y + 1.72, fp[0], fp[0] + w * 0.1, 4);
  for (let i = 0; i < 4; i++) hedge(ctx, P, 'y', y + 1.72, fp[0] + i * w + w * 0.36, fp[0] + (i + 1) * w + w * 0.1 - (i === 3 ? w * 0.1 : 0), 4);
  const [bx, by] = topOf(fp, ridge);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: h - 5 };
}

// ---------- the flats ----------

const flatsH = (g) => storeys(3, 7, g) * S;
function flats(ctx, x, y, P) {
  const h = flatsH(P.g);
  const s1 = h / S;
  const fp = [x + 0.22, y + 0.22, x + 1.58, y + 1.42];
  const brick = paint(P, '#cfa676');
  const C = faceCols(brick);
  paving(ctx, P, x + 0.1, y + 0.1, x + 1.7, y + 1.7);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, C);
  const mid = (fp[0] + fp[2]) / 2;
  for (let s = 0; s < s1; s++) {
    const z = s * S;
    windowsY(ctx, P, fp[3], fp[0] + 0.06, mid - 0.12, 2, z + 3, z + 8, s * 31);
    windowsY(ctx, P, fp[3], mid + 0.12, fp[2] - 0.06, 2, z + 3, z + 8, s * 31 + 5);
    windowsX(ctx, P, fp[2], fp[1] + 0.06, fp[3] - 0.06, 3, z + 3, z + 8, s * 31 + 9);
    if (s) quadOnY(ctx, fp[3], mid - 0.06, mid + 0.06, z - 3, z + 8, pane(P, s * 31 + 20)); // (the stair's, tall, between landings)
    if (s && s % 2 === (P.seed % 2)) box(ctx, fp[0] + 0.12, fp[3], 0.32, 0.08, 2, faceCols(paint(P, '#8a8f96')), z); // (a balcony)
  }
  doorY(ctx, fp[3], mid - 0.08, mid + 0.08, 9, paint(P, '#2e3440'));
  inkPoly(ctx, [iso(mid - 0.14, fp[3], 10), iso(mid + 0.14, fp[3], 10), iso(mid + 0.14, fp[3] + 0.12, 9), iso(mid - 0.14, fp[3] + 0.12, 9)], paint(P, P.accent)); // (its canopy)
  box(ctx, fp[0] - 0.02, fp[1] - 0.02, fp[2] - fp[0] + 0.04, fp[3] - fp[1] + 0.04, 3, bandCols(paint(P, P.accent)), h); // (its parapet)
  poly(ctx, [iso(fp[0] + 0.02, fp[1] + 0.02, h + 3), iso(fp[2] - 0.02, fp[1] + 0.02, h + 3), iso(fp[2] - 0.02, fp[3] - 0.02, h + 3), iso(fp[0] + 0.02, fp[3] - 0.02, h + 3)], paint(P, '#b9b7b0'));
  box(ctx, fp[0] + 0.2, fp[1] + 0.2, 0.26, 0.26, 8, faceCols(paint(P, '#9aa0a8')), h + 3); // (the water tank)
  // the washing on its line across the roof, blowing while its agent works
  const [ax, ay] = iso(fp[0] + 0.7, fp[1] + 0.35, h + 9), [cx, cy] = iso(fp[2] - 0.15, fp[3] - 0.4, h + 9);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(cx, cy); stroke(ctx, paint(P, '#6b6f76'), 0.5);
  const cloth = ['#f4f1ea', '#7fa6c2', '#e07a5f', '#f2cc8f'];
  for (let i = 0; i < 4; i++) {
    const f = (i + 0.6) / 4.4, px = ax + (cx - ax) * f, py = ay + (cy - ay) * f;
    const sway = Math.sin(P.t * 3 + i * 1.7 + P.seed) * 2.2 * P.life;
    poly(ctx, [[px - 2, py], [px + 2, py], [px + 2 + sway, py + 4.5], [px - 2 + sway, py + 4.5]], paint(P, cloth[i]));
  }
  const [bx, by] = topOf(fp, h + 3);
  return { top: by - 10, beacon: [bx, by - 2], face: fp, faceZ: Math.min(h - 6, 30) };
}

// ---------- the tower block ----------

const slabH = (g) => storeys(4, 22, g) * S;
function towerblock(ctx, x, y, P) {
  const h = slabH(P.g);
  const s1 = h / S;
  const fp = [x + 0.22, y + 0.5, x + 1.42, y + 1.22];
  const core = [fp[2], fp[1] + 0.12, fp[2] + 0.3, fp[3] - 0.12];
  const concrete = paint(P, '#c6c3bb');
  const C = faceCols(concrete);
  lawn(ctx, P, x + 0.06, y + 0.06, x + 1.74, y + 1.74);
  paving(ctx, P, fp[0] + 0.45, fp[3], fp[0] + 0.65, y + 1.74);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, C);
  for (let s = 0; s < s1; s++) {
    const z = s * S;
    windowsY(ctx, P, fp[3], fp[0] + 0.05, fp[2] - 0.05, 5, z + 3, z + 8, s * 31, 0.24);
    windowsX(ctx, P, fp[2], fp[1] + 0.04, core[1] - 0.01, 1, z + 3, z + 8, s * 31 + 9, 0.3);
    if (s) quadOnY(ctx, fp[3] + 0.04, fp[0], fp[2], z, z + 2, paint(P, '#9a978f')); // (its balconies' line)
  }
  doorY(ctx, fp[3], fp[0] + 0.48, fp[0] + 0.62, 9, paint(P, '#2e3440'));
  // its core up the end: a stripe in its colour, and the lift's light going up and down while its agent works
  box(ctx, core[0], core[1], core[2] - core[0], core[3] - core[1], h + 9, faceCols(paint(P, '#b3b0a8')));
  quadOnX(ctx, core[2], core[1] + 0.1, core[3] - 0.1, 0, h + 9, paint(P, P.accent));
  const k = P.life > 0.5 ? (Math.sin(P.t * 0.35 + P.seed) + 1) / 2 : (P.seed % 7) / 7;
  const lz = 2 + k * (h - 8);
  quadOnY(ctx, core[3], core[0] + 0.08, core[2] - 0.08, lz, lz + 6, P.asleep ? dim1(P) : DARK > 0.3 ? '#ffd98a' : paint(P, '#e8e4da'));
  poly(ctx, [iso(fp[0] + 0.02, fp[1] + 0.02, h), iso(fp[2] - 0.02, fp[1] + 0.02, h), iso(fp[2] - 0.02, fp[3] - 0.02, h), iso(fp[0] + 0.02, fp[3] - 0.02, h)], paint(P, '#a9a69f'));
  box(ctx, fp[0] + 0.3, fp[1] + 0.12, 0.4, 0.3, 8, faceCols(paint(P, '#b3b0a8')), h); // (the lift's motor room)
  const [ex, ey] = iso(fp[0] + 0.5, fp[1] + 0.27, h + 8);
  if (s1 >= 12 && DARK > 0.3 && !P.asleep && Math.sin(P.t * 3) > 0) ellipse(ctx, ex, ey - 2, 1.6, 1.6, '#ff4a3a'); // (its aircraft light)
  tree(ctx, P, x + 0.2, y + 1.55, 0.9);
  tree(ctx, P, x + 1.55, y + 1.55, 1);
  const [bx, by] = topOf(fp, h + 8);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: Math.min(h - 6, 44) };
}
const dim1 = (P) => paint(P, '#5b6470');

// ---------- the villa ----------

const villaS = (g) => (g >= 0.75 ? 3 : 2);
const villaH = (g) => villaS(g) * 12 + 16;
function villa(ctx, x, y, P) {
  const s1 = villaS(P.g), h = s1 * 12;
  const fp = [x + 0.3, y + 0.28, x + 1.22, y + 1.02];
  const render = paint(P, '#efe9dc');
  const C = faceCols(render);
  lawn(ctx, P, x + 0.04, y + 0.04, x + 1.76, y + 1.76, '#9cc06f');
  if (P.g >= 0.35) { // (its pool, as it grows: rippling while its agent works)
    const pool = [x + 1.28, y + 1.12, x + 1.68, y + 1.66];
    paving(ctx, P, pool[0] - 0.05, pool[1] - 0.05, pool[2] + 0.05, pool[3] + 0.05);
    poly(ctx, [iso(pool[0], pool[1]), iso(pool[2], pool[1]), iso(pool[2], pool[3]), iso(pool[0], pool[3])], paint(P, DARK > 0.5 ? '#2d6d8a' : '#5fb7d6'));
    for (let i = 0; i < 3 * (P.life > 0.3 ? 1 : 0); i++) {
      const [rx, ry] = iso(pool[0] + 0.1 + ((P.t * 0.1 + i * 0.3) % 0.25), pool[1] + 0.12 + i * 0.14);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(rx - 3, ry, 6, 0.8);
    }
  }
  paving(ctx, P, fp[0] + 0.36, fp[3], fp[0] + 0.52, y + 1.76); // (the path to its door)
  if (P.g >= 0.6) { // (a garage, and the drive to it)
    paving(ctx, P, x + 1.26, y + 0.98, x + 1.7, y + 1.08);
    box(ctx, x + 1.26, y + 0.46, 0.44, 0.5, 11, faceCols(render));
    quadOnY(ctx, y + 0.96, x + 1.32, x + 1.64, 0, 8, paint(P, '#a8a39a'));
    poly(ctx, [iso(x + 1.27, y + 0.47, 11), iso(x + 1.69, y + 0.47, 11), iso(x + 1.69, y + 0.95, 11), iso(x + 1.27, y + 0.95, 11)], paint(P, '#b9b7b0'));
  }
  tree(ctx, P, x + 0.16, y + 0.2, 1.1); // (behind it)
  if (P.g >= 0.2) tree(ctx, P, x + 1.62, y + 0.2, 1);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h, C);
  storeyWindows(ctx, P, fp, { s1, h: 12, kY: 3, kX: 3, wh: 0.5, sill: 0.25, inset: 0.08 });
  doorY(ctx, fp[3], fp[0] + 0.38, fp[0] + 0.5, 9, paint(P, P.accent));
  box(ctx, fp[0] - 0.01, fp[1] - 0.01, fp[2] - fp[0] + 0.02, fp[3] - fp[1] + 0.02, 1.5, bandCols(paint(P, P.accent)), h - 2);
  const ridge = gable(ctx, fp, h, 16, paint(P, '#c0613e'), render, 'y', 0.06);
  const top = chimney(ctx, fp[0] + 0.22, fp[1] + 0.2, ridge - 9, 9, paint(P, '#d8d0c0'));
  smoke(ctx, top[0], top[1], P.t, P.seed, P.life * 0.5, { size: 2, rise: 26, n: 5 });
  hedge(ctx, P, 'y', y + 1.76, x + 0.04, fp[0] + 0.34, 4);
  hedge(ctx, P, 'y', y + 1.76, fp[0] + 0.54, x + 1.24, 4);
  hedge(ctx, P, 'x', x + 1.76, y + 0.04, y + 0.96, 4);
  tree(ctx, P, x + 0.16, y + 1.45, 1.2);
  const [bx, by] = topOf(fp, ridge);
  return { top: by, beacon: [bx, by - 2], face: fp, faceZ: h - 4 };
}

// ---------- the mansion block ----------

const manH = (g) => storeys(4, 14, g) * S;
function mansion(ctx, x, y, P) {
  const h = manH(P.g);
  const s1 = h / S;
  const fp = [x + 0.14, y + 0.14, x + 1.6, y + 1.6];
  const brick = paint(P, '#a9563f'), stone = paint(P, '#ddd3bf');
  paving(ctx, P, x + 0.06, y + 0.06, x + 1.74, y + 1.74);
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], S + 2, faceCols(stone)); // (its stone ground floor)
  box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], h - S - 2, faceCols(brick), S + 2);
  storeyWindows(ctx, P, fp, { s1, h: S, kY: 5, kX: 5, wh: 0.52, sill: 0.24, inset: 0.1 });
  const SC = faceCols(stone);
  for (let s = 3; s < s1; s += 3) { // (its stone bands, round the two faces you see)
    quadOnY(ctx, fp[3], fp[0], fp[2], s * S, s * S + 1.6, SC.left);
    quadOnX(ctx, fp[2], fp[1], fp[3], s * S, s * S + 1.6, SC.right);
  }
  box(ctx, fp[0] - 0.03, fp[1] - 0.03, fp[2] - fp[0] + 0.06, fp[3] - fp[1] + 0.06, 3, bandCols(paint(P, P.accent)), h - 1); // (its cornice, in its colour)
  doorY(ctx, fp[3], fp[0] + 0.62, fp[0] + 0.82, 10, paint(P, '#3a2a22'));
  const roof = mansard(ctx, P, fp, h + 2, 14, paint(P, '#5d6470'), 4);
  chimney(ctx, fp[0] + 0.4, fp[1] + 0.4, roof, 7, brick, 0.14);
  chimney(ctx, fp[2] - 0.4, fp[1] + 0.4, roof, 7, brick, 0.14);
  // the turret on its front corner: a storey over the cornice, under a pointed cap
  const t0 = [fp[2] - 0.32, fp[3] - 0.32, fp[2] + 0.04, fp[3] + 0.04];
  box(ctx, t0[0], t0[1], 0.36, 0.36, h + 14, faceCols(brick));
  for (let s = 1; s < s1 + 1; s++) {
    quadOnY(ctx, t0[3], t0[0] + 0.1, t0[2] - 0.1, s * S + 3, s * S + 8, pane(P, 700 + s));
    quadOnX(ctx, t0[2], t0[1] + 0.1, t0[3] - 0.1, s * S + 3, s * S + 8, pane(P, 750 + s));
  }
  const cap = iso((t0[0] + t0[2]) / 2, (t0[1] + t0[3]) / 2, h + 34);
  const R = faceCols(paint(P, '#4f6b6a'));
  inkPoly(ctx, [iso(t0[0], t0[3], h + 14), iso(t0[2], t0[3], h + 14), cap], R.left);
  inkPoly(ctx, [iso(t0[2], t0[1], h + 14), iso(t0[2], t0[3], h + 14), cap], R.right);
  tree(ctx, P, x + 0.08, y + 1.7, 0.9);
  const [bx, by] = topOf(fp, roof);
  return { top: Math.min(by, cap[1]), beacon: [cap[0], cap[1] - 2], face: fp, faceZ: Math.min(h - 8, 40) };
}

/** The five, each with its title, how it's drawn, how high it reaches with growth g, and its shadows' blocks. */
const HOMES = zoneSet({
  rowhouses: { title: 'rowhouses', draw: rowhouses, top: (g) => rowH(g) + 23, shadows: (g) => [[0.08, 0.4, 1.64, 0.78, rowH(g) + 8]] },
  flats: { title: 'walk-up flats', draw: flats, top: (g) => flatsH(g) + 11, shadows: (g) => [[0.22, 0.22, 1.36, 1.2, flatsH(g) + 3]] },
  towerblock: { title: 'a tower block', draw: towerblock, top: (g) => slabH(g) + 9, shadows: (g) => [[0.22, 0.5, 1.5, 0.72, slabH(g) + 6]] },
  villa: { title: 'a villa', draw: villa, top: (g) => villaH(g), shadows: (g) => [[0.3, 0.28, 0.92, 0.74, villaH(g) - 6], ...(g >= 0.6 ? [[1.26, 0.46, 0.44, 0.5, 11]] : [])] },
  mansion: { title: 'a mansion block', draw: mansion, top: (g) => manH(g) + 34, shadows: (g) => [[0.14, 0.14, 1.46, 1.46, manH(g) + 10], [1.28, 1.28, 0.36, 0.36, manH(g) + 24]] },
});

export { HOMES };
export default HOMES;
