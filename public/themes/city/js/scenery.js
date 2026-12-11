// What stands about the city: little houses along the streets out on the lawns (a suburb, round the downtown), each in
// its garden with a white picket fence round it and a path to its door; trees, shrubs and flowers between them, the
// park's trees and palms in the middle, the street lights, and the civic square's clock tower (telling the time). The
// houses inked as the towers are (ink.js); the trees round, in three greens lit from the upper left, with no line. A
// suburb's houses go up as it's built (country.js); past the suburbs, the country's hedgerow trees, farms and beasts
// (farm.js draws those); and on a cell zoned industrial, the estate's lorries, containers and floodlights (estate.js).
import { iso, hash2, poly, rr, ellipse, glow, faceCols, quadOnY, quadOnX, softShadow } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { stamp } from './sprites.js';
import { DARK, HOUR } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { isStreet, inPark, isFootpath, byStreet } from './streets.js';
import { waterAt } from './river.js';
import { builtAt, upAt, fieldDecor, worksAt, estateDecor } from './country.js';
import { drawFarm, drawBeast } from './farm.js';
import { drawLorry, drawBoxes, drawFlood } from './estate.js';

const WALLS = ['#f7f4ee', '#f2e9d6', '#f5efe3', '#eaeff2', '#f0e6d4'];
const ROOFS = ['#c94a3b', '#b9553f', '#66798c', '#5a6a7b', '#a9432f']; // (red tile and slate)
const BLOOMS = ['#ff9ecf', '#ffd34d', '#f4f1ea', '#b892ff', '#ff7a5c'];

/** Whether a house would stand on square (x, y), its ground clear (decorAt's). */
const houseAt = (x, y) => !isStreet(x, y) && !isFootpath(x, y) && !inPark(x, y) && !waterAt(x, y) && hash2(x, y) < (byStreet(x, y) ? 0.42 : 0.03);
/** And whether it's up yet: its suburb built that far (country.js). */
const houseUp = (x, y) => houseAt(x, y) && upAt(x, y);

/**
 * What stands on a square of lawn, from its hash: null for nothing. Nothing on the streets; houses in rows along them
 * (and the odd one back from them), trees between; the park in the middle all trees and flowers. Houses and trees
 * only where the world says it's clear (not up against a block, the square or its paths).
 */
function decorAt(x, y, clear) {
  if (isStreet(x, y) || isFootpath(x, y) || waterAt(x, y)) return null; // (nor in the river)
  const h = hash2(x, y);
  const v = hash2(y, x);
  const tree = { type: 'tree', s: 0.75 + v * 0.5 };
  if (inPark(x, y)) return clear && h < 0.3 ? (h < 0.09 ? { type: 'palm', s: 0.85 + v * 0.35 } : tree) : h > 0.86 ? { type: 'flowers', c: BLOOMS[Math.floor(v * BLOOMS.length)] } : null;
  if (worksAt(x, y)) return estateDecor(x, y); // (an industrial estate: lorries, containers, floodlights)
  const built = builtAt(x, y);
  if (built == null) return fieldDecor(x, y, clear); // (out in the country)
  const kerb = byStreet(x, y);
  if (clear && houseAt(x, y)) {
    if (!upAt(x, y, built)) return null; // (its plot, not built on yet)
    // (its fence's two far sides, unless the house next door's garden has one there already)
    return { type: 'house', wall: WALLS[Math.floor(v * WALLS.length)], roof: ROOFS[Math.floor(hash2(x + 7, y) * ROOFS.length)], lit: hash2(x, y + 5) < 0.6,
      fenceX: !houseUp(x - 1, y), fenceY: !houseUp(x, y - 1) };
  }
  if (clear && h < (kerb ? 0.52 : 0.1)) return tree;
  if (h > 0.93) return { type: 'shrub', s: 0.7 + v * 0.5 };
  if (h > 0.89) return { type: 'flowers', c: BLOOMS[Math.floor(v * BLOOMS.length)] };
  return null;
}

const LEAF = ['#3f8a3c', '#58a845', '#8ccc5c']; // (a canopy's shade, its body and where the light catches it)
/**
 * A round canopy of radius r at (x, y) on the screen, in three greens: its shaded side down to the lower right, its body,
 * and the light on its upper left.
 */
function canopy(ctx, x, y, r) {
  ellipse(ctx, x + r * 0.1, y + r * 0.08, r, r * 0.95, dim(LEAF[0]));
  ellipse(ctx, x - r * 0.1, y - r * 0.08, r * 0.86, r * 0.8, dim(LEAF[1]));
  ellipse(ctx, x - r * 0.36, y - r * 0.38, r * 0.4, r * 0.34, dim(LEAF[2]));
}

const SWAYS = 6; // (a tree's sway, in steps: each pre-drawn)
/** A tree, s its size, its canopy swayed over by sway. */
function treeNow(ctx, x, y, s, sway) {
  softShadow(ctx, x + 4 * s, y, 15 * s, 6 * s, 0.35 * (1 - DARK * 0.6));
  rr(ctx, x - 1.8 * s, y - 15 * s, 3.6 * s, 15 * s, 1.5 * s, dim('#7a5a40'));
  canopy(ctx, x + sway * 0.6, y - 27 * s, 12.5 * s);
}
/** A tree swaying a little in the breeze: pre-drawn (sprites.js) for each size, to a twentieth, and step of its sway. */
function drawTree(ctx, x, y, s, t, gx) {
  const k = Math.round(((Math.sin(t * 0.8 + gx) + 1) / 2) * (SWAYS - 1));
  const z = Math.round(s * 20) / 20;
  stamp(ctx, `tree|${z}|${k}|${Math.round(DARK * 32)}`, [x - 15 * z, y - 42 * z, x + 21 * z, y + 8 * z], (c) => treeNow(c, x, y, z, (k / (SWAYS - 1)) * 1.4 - 0.7));
}

/** A palm: its ringed trunk leaning, its fronds arching out from its top, a coconut or two. */
function drawPalm(ctx, x, y, s, t, gx) {
  softShadow(ctx, x + 8 * s, y, 13 * s, 5 * s, 0.3 * (1 - DARK * 0.6));
  const lean = (gx % 2 ? 1 : -1) * 7 * s;
  const [tx, ty] = [x + lean, y - 40 * s];
  ctx.lineCap = 'round';
  ctx.strokeStyle = dim('#a08462');
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.1, y - 24 * s, tx, ty);
  ctx.stroke();
  ctx.strokeStyle = dim('#7f6548');
  ctx.lineWidth = 0.8 * s;
  ctx.beginPath(); // (its rings)
  for (let k = 0.15; k < 0.95; k += 0.13) {
    const u = 1 - k;
    const px = u * u * x + 2 * u * k * (x + lean * 0.1) + k * k * tx;
    const py = u * u * y + 2 * u * k * (y - 24 * s) + k * k * ty;
    ctx.moveTo(px - 1.7 * s, py);
    ctx.lineTo(px + 1.7 * s, py);
  }
  ctx.stroke();
  const sway = Math.sin(t * 0.9 + gx) * 0.06;
  for (const [a, len, c] of [[-2.7, 17, 0], [-0.45, 17, 0], [-1.95, 15, 1], [-1.2, 14, 1], [-3.05, 13, 1], [-0.05, 13, 1], [-1.6, 11, 2]]) {
    const b = a + sway;
    const [ex, ey] = [tx + Math.cos(b) * len * s, ty + Math.sin(b) * len * s * 0.55 + 9 * s];
    const [mx, my] = [tx + Math.cos(b) * len * s * 0.5, ty + Math.sin(b) * len * s * 0.6 - 3 * s];
    const [nx, ny] = [-Math.sin(b) * 2.6 * s, Math.cos(b) * 2.6 * s];
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx + nx, my + ny, ex, ey);
    ctx.quadraticCurveTo(mx - nx, my - ny, tx, ty);
    ctx.fillStyle = dim(LEAF[c]);
    ctx.fill();
  }
  ellipse(ctx, tx - 1.5 * s, ty + 2 * s, 1.8 * s, 1.8 * s, dim('#6b4f2e'));
  ellipse(ctx, tx + 1.8 * s, ty + 2.4 * s, 1.7 * s, 1.7 * s, dim('#5e4428'));
}

const FENCE = 0.46; // (how far out each way from the house's square's middle its garden's fence runs)
const PICKET = 0.1; // (and how far apart its pickets)
/**
 * Pickets along the ground from (ax, ay) to (bx, by), less a gate's gap (along x, from g0 to g1), added to the path
 * pk; and their rails to rl.
 */
function pickets(pk, rl, ax, ay, bx, by, gap = null) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / PICKET));
  let open = false;
  for (let i = 0; i <= n; i++) {
    const [px, py] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
    if (gap && px > gap[0] && px < gap[1]) { open = true; continue; }
    const [p, q] = [iso(px, py, 0), iso(px, py, 5)];
    pk.moveTo(p[0], p[1]);
    pk.lineTo(q[0], q[1]);
  }
  for (const z of [1.6, 3.8]) {
    if (gap && open) {
      rl.moveTo(...iso(ax, ay, z)); rl.lineTo(...iso(gap[0], ay, z));
      rl.moveTo(...iso(gap[1], ay, z)); rl.lineTo(...iso(bx, by, z));
    } else {
      rl.moveTo(...iso(ax, ay, z)); rl.lineTo(...iso(bx, by, z));
    }
  }
}
/** A stretch of white picket fence: its rails, its pickets over them, with a grey line under to set them off the lawn. */
function drawFence(ctx, segs) {
  const pk = new Path2D();
  const rl = new Path2D();
  for (const s of segs) pickets(pk, rl, ...s);
  ctx.lineCap = 'round';
  ctx.strokeStyle = dim('#b9bec4');
  ctx.lineWidth = 2.2;
  ctx.stroke(pk);
  ctx.strokeStyle = dim('#c9cdd2');
  ctx.lineWidth = 0.9;
  ctx.stroke(rl);
  ctx.strokeStyle = dim('#ffffff');
  ctx.lineWidth = 1.3;
  ctx.stroke(pk);
}

/**
 * A little house in its garden, its gable along x: white or cream walls, a red or slate roof with its chimney, a
 * door with a window beside it toward you (lit at night if anyone's home), a path from the door to the gate, and
 * a white picket fence round it.
 */
function drawHouse(ctx, d) {
  const [x0, y0, w, dd, h, r] = [d.gx - 0.34, d.gy - 0.3, 0.68, 0.56, 16, 12];
  const [x1, y1, ym] = [x0 + w, y0 + dd, (y0 + y0 + dd) / 2];
  const [g0, g1] = [d.gx - FENCE, d.gx + FENCE];
  const [f0, f1] = [d.gy - FENCE, d.gy + FENCE];
  const door = [x0 + 0.1, x0 + 0.25];
  // the path from the door to the gate, pale stone over the lawn
  poly(ctx, [iso(door[0] - 0.01, y1, 0), iso(door[1] + 0.01, y1, 0), iso(door[1] + 0.02, f1, 0), iso(door[0] - 0.02, f1, 0)], dim('#e6dfcf'));
  const back = [];
  if (d.fenceY !== false) back.push([g0, f0, g1, f0]);
  if (d.fenceX !== false) back.push([g0, f0, g0, f1]);
  if (back.length) drawFence(ctx, back);
  const [cx, cy] = iso(d.gx, d.gy);
  softShadow(ctx, cx + 6, cy + 2, 24, 8, 0.28 * (1 - DARK * 0.6));
  const wall = dim(d.wall);
  const W = faceCols(wall, 1, 0.95, 0.8);
  box(ctx, x0, y0, w, dd, h, W);
  const roof = dim(d.roof);
  const R = faceCols(roof, 1, 0.92, 0.72);
  // the chimney at the back, up through the roof's back slope
  box(ctx, x1 - 0.2, y0 + 0.02, 0.1, 0.1, r + 2, faceCols(dim('#c9bfb2')), h);
  // the roof: its back slope (mostly hidden), the gable end toward you on the right, the front slope
  const e = 0.05;
  inkPoly(ctx, [iso(x0 - e, y0 - e, h), iso(x1 + e, y0 - e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.right, R.left);
  inkPoly(ctx, [iso(x1, y0, h), iso(x1, y1, h), iso(x1, ym, h + r)], W.right, W.left);
  inkPoly(ctx, [iso(x0 - e, y1 + e, h), iso(x1 + e, y1 + e, h), iso(x1 + e, ym, h + r), iso(x0 - e, ym, h + r)], R.left);
  ctx.beginPath(); // (its tiles' courses)
  for (const k of [0.33, 0.66]) { ctx.moveTo(...iso(x0 - e, y1 + e - (y1 + e - ym) * k, h + r * k)); ctx.lineTo(...iso(x1 + e, y1 + e - (y1 + e - ym) * k, h + r * k)); }
  stroke(ctx, R.left, 0.45);
  quadOnY(ctx, y1, door[0], door[1], 0, 10, dim('#5f7a92'));
  const lit = d.lit && DARK > 0.25;
  const glass = lit ? '#ffd98a' : dim('#a9cfe6');
  quadOnY(ctx, y1, x0 + 0.36, x0 + 0.58, 5, 12, glass);
  quadOnX(ctx, x1, y0 + 0.17, y0 + 0.39, 5, 12, lit ? '#f7c86f' : dim('#93bcd6'));
  ctx.beginPath(); // (their frames)
  for (const [a, b] of [[x0 + 0.36, x0 + 0.58]]) {
    const pts = [iso(a, y1, 5), iso(b, y1, 5), iso(b, y1, 12), iso(a, y1, 12)];
    ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath();
    ctx.moveTo(...iso((a + b) / 2, y1, 5)); ctx.lineTo(...iso((a + b) / 2, y1, 12));
  }
  stroke(ctx, W.left, 0.6);
  // the fence's two near sides, the gate's gap in front at the path
  drawFence(ctx, [[g0, f1, g1, f1, [door[0] - 0.04, door[1] + 0.04]], [g1, f0, g1, f1]]);
}

function drawDecor(ctx, d, t) {
  const [x, y] = iso(d.gx, d.gy);
  if (d.type === 'tree') drawTree(ctx, x, y, d.s, t, d.gx);
  else if (d.type === 'palm') drawPalm(ctx, x, y, d.s, t, d.gx);
  else if (d.type === 'house') {
    // (the same every frame: pre-drawn, once for each of its looks, sprites.js; its window's glow over it, after dark)
    const lit = d.lit && DARK > 0.25;
    stamp(ctx, `house|${d.wall}|${d.roof}|${lit}|${d.fenceX}|${d.fenceY}|${Math.round(DARK * 32)}`, [x - 36, y - 42, x + 38, y + 22], (c) => drawHouse(c, d));
    if (lit) glow(ctx, ...iso(d.gx - 0.34 + 0.47, d.gy + 0.26, 8), 18, `rgba(255,210,130,${0.25 * DARK})`);
  }
  else if (d.type === 'farm') drawFarm(ctx, d);
  else if (d.type === 'cow' || d.type === 'sheep') drawBeast(ctx, d);
  else if (d.type === 'lorry') drawLorry(ctx, d);
  else if (d.type === 'boxes') drawBoxes(ctx, d);
  else if (d.type === 'flood') drawFlood(ctx, d);
  else if (d.type === 'shrub') { // (pre-drawn for each size, to a twentieth)
    const s = Math.round(d.s * 20) / 20;
    stamp(ctx, `shrub|${s}|${Math.round(DARK * 32)}`, [x - 10 * s, y - 12 * s, x + 12 * s, y + 6 * s], (c) => {
      softShadow(c, x + 2, y, 9 * s, 4 * s, 0.3 * (1 - DARK * 0.6));
      ellipse(c, x + 0.6 * s, y - 4 * s, 8 * s, 5.5 * s, dim(LEAF[0]));
      ellipse(c, x - 0.8 * s, y - 5 * s, 6.6 * s, 4.4 * s, dim(LEAF[1]));
      ellipse(c, x - 3 * s, y - 6.6 * s, 3 * s, 2 * s, dim(LEAF[2]));
    });
  } else {
    for (let i = 0; i < 3; i++) ellipse(ctx, x - 8 + i * 7, y - 2 + ((i * 5) % 3), 1.8, 1.8, dim(d.c, 0.7));
  }
}

/** A street light: a pole, an arm over the street and its lamp, which comes on at dusk and pools on the ground. */
function drawLamp(ctx, l, t, lit = true) {
  const [x, y] = iso(l.gx, l.gy);
  const on = lit && DARK > 0.2; // (lit: it has its power, after dark; a block's kerb lights while the grid feeds it, power.js)
  if (on) glow(ctx, x + 9, y + 2, 52, `rgba(255,214,140,${0.16 * DARK})`, 0.5);
  ctx.strokeStyle = dim('#3d434e');
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 46);
  ctx.quadraticCurveTo(x, y - 52, x + 9, y - 52);
  ctx.stroke();
  rr(ctx, x + 4, y - 53, 11, 4, 2, dim('#3d434e'));
  ellipse(ctx, x + 9.5, y - 48.5, 4, 1.6, on ? '#fff1c4' : dim('#c9cdd4'));
  if (on) glow(ctx, x + 9.5, y - 46, 26, `rgba(255,220,150,${0.35 * DARK * (0.92 + 0.08 * Math.sin(t * 2 + l.gx))})`);
}

/** A face of the clock, on the side facing +y (along x) or +x (along y), centred at (cx, cy) on the screen. */
function clockFace(ctx, cx, cy, side, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, side === 'y' ? 0.5 : -0.5, 0, 1, 0, 0); // (the face's plane: across it, and up)
  const lit = DARK > 0.3;
  ellipse(ctx, 0, 0, r + 1.5, r + 1.5, dim('#2e3440'));
  ellipse(ctx, 0, 0, r, r, lit ? '#fff3c8' : dim('#f3efe4'));
  const h = HOUR % 12;
  ctx.strokeStyle = '#1f232b';
  ctx.lineCap = 'round';
  for (const [a, len, lw] of [[(h / 12) * Math.PI * 2, r * 0.55, 1.6], [((HOUR % 1) * Math.PI * 2), r * 0.82, 1.1]]) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  if (lit) glow(ctx, cx, cy, 22, `rgba(255,236,180,${0.3 * DARK})`);
}

/** The civic square's clock tower, its planters and benches. */
function drawCenter(ctx, t) {
  const stone = dim('#e2dacb');
  const brick = dim('#c47c5e');
  // planters at the square's four sides, beside where the footpaths come in
  for (const [px, py] of [[-1.7, 1.3], [2.1, -1.1], [1.3, -1.7], [-1.1, 2.1]]) {
    box(ctx, px - 0.3, py - 0.3, 0.6, 0.6, 7, faceCols(stone));
    ellipse(ctx, ...iso(px, py, 11), 13, 7, dim(LEAF[1]));
    for (let i = 0; i < 4; i++) ellipse(ctx, ...iso(px - 0.15 + (i % 2) * 0.3, py - 0.1 + (i >> 1) * 0.2, 13), 1.8, 1.8, dim(BLOOMS[(i + Math.round(px + 2)) % BLOOMS.length], 0.7));
  }
  const [cx, cy] = iso(0.5, 0.5);
  softShadow(ctx, cx + 20, cy + 4, 46, 16, 0.3 * (1 - DARK * 0.6));
  box(ctx, -0.1, -0.1, 1.2, 1.2, 8, faceCols(stone)); // (the plinth)
  box(ctx, 0.08, 0.08, 0.84, 0.84, 62, faceCols(brick), 8); // (the shaft)
  for (const z of [26, 48]) box(ctx, 0.05, 0.05, 0.9, 0.9, 2.5, faceCols(stone), z); // (its string courses)
  box(ctx, 0, 0, 1, 1, 24, faceCols(stone), 70); // (the clock stage)
  clockFace(ctx, ...iso(0.5, 1, 82), 'y', 8);
  clockFace(ctx, ...iso(1, 0.5, 82), 'x', 8);
  // its copper roof, gone green, and a spire with a vane
  const [T, R, B, L, A] = [iso(-0.06, -0.06, 94), iso(1.06, -0.06, 94), iso(1.06, 1.06, 94), iso(-0.06, 1.06, 94), iso(0.5, 0.5, 124)];
  const cu = dim('#7fb5a6');
  inkPoly(ctx, [T, R, A], faceCols(cu).top, faceCols(cu).left);
  inkPoly(ctx, [L, T, A], faceCols(cu).top, faceCols(cu).left);
  inkPoly(ctx, [R, B, A], faceCols(cu).right, faceCols(cu).left);
  inkPoly(ctx, [B, L, A], faceCols(cu).left);
  ctx.strokeStyle = dim('#3d434e');
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(A[0], A[1]);
  ctx.lineTo(A[0], A[1] - 12);
  ctx.stroke();
  const vane = Math.sin(t * 0.3) * 4;
  poly(ctx, [[A[0], A[1] - 12], [A[0] + vane + 5, A[1] - 10], [A[0], A[1] - 8]], dim('#c9a23c'));
}

export { decorAt, drawDecor, drawLamp, drawCenter, canopy, clockFace, LEAF, BLOOMS };
