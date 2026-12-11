// Landmarks: what a project's block earns with all the agent time spent on it since malkuth started keeping days (the
// world's lotInfo(key).allTimeMs), one at each of four thresholds (TIERS), and keeps. Not bought: earned. Each stands
// on its own block, so you can see which project earned it, along its front kerb, where no tower ever stands (a busy
// block's ten places for towers fill up, rested ones and all, and hide whatever's behind them): a garden court with a
// fountain in the front corner, a clock arch over the way in from the street, telling the time, and a bronze statue on
// its plinth, each in place of a street tree; and an observation spire on the headquarters' roof (tower.js and works.js
// draw that one, on their roofs). The first three come here as block scenery (block.js plotScenery).
//
// The moment one's earned (the threshold crossed with the page open, not one already there when it loads): fireworks
// over the block, and a stadium's crowd cheers it (build.js hear: its scoreboard has a star for it). The block's card
// says what it has and how long to the next (landmarksOf: the app's lot card).
import { iso, hash, clamp, ellipse, glow, faceCols, quadOnY, softShadow, castShadow } from '../../../draw.js';
import { box, bandCols, inkPoly, stroke, lineWidth } from '../../../fieldguide/ink.js';
import { DARK, mix } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { canopy, clockFace, BLOOMS } from './scenery.js';
import { stamp } from './sprites.js';
import { earnedOf, hasOf, landmarksIn, crossings } from '../../../townflow/ladder.js';
import { onWear } from '../../../townflow/wear.js';

const HOUR_MS = 3600e3;
// the four, in the order they're earned: at how many hours of agent time on the project, all told
const TIERS = [
  { id: 'statue', name: 'Statue', hours: 10 },
  { id: 'arch', name: 'Clock arch', hours: 25 },
  { id: 'garden', name: 'Garden court', hours: 60 },
  { id: 'spire', name: 'Spire', hours: 120 },
];
// where each on the ground stands on its block, from its corner: [x0, y0, x1, y1]. In the strip along its front, in
// front of the towers' places (skyline.js SLOTS: the nearest are back at y 8.2, or right of x 5.3), so none is ever
// behind one: the garden in the front corner; the arch in line with the headquarters' door; the statue beside it.
const PLACES = {
  garden: [0.15, 8.3, 1.65, 9.8],
  arch: [1.95, 9.05, 3.25, 9.45],
  statue: [3.48, 8.82, 4.16, 9.5],
};

// (when each is earned is Town flow's: public/townflow/ladder.js; which four, where, and how they look are City's)
/** How many of the four all-time agent time ms (on one project) has earned: 0 to 4. */
const earned = (ms) => earnedOf(TIERS, ms);
/** Whether a block with all-time agent time ms has landmark id. */
const has = (ms, id) => hasOf(TIERS, ms, id);
/**
 * What a block has earned, and the next (for its card): { have: [names], next: { name, ms: agent time still to go }
 * or null once it has all four }. lot: the world's lotInfo for it.
 */
function landmarksOf(key, lot) {
  return landmarksIn(TIERS, lot?.allTimeMs || 0);
}
/** Whether block-relative point (x, y) is under one of the landmarks block p has (n of them), within m: the trees give way. */
function underLandmark(n, x, y, m = 0.3) {
  return TIERS.slice(0, n).some((t) => {
    const b = PLACES[t.id];
    return b && x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
  });
}

// ---------- the statue ----------

const STONE = '#e2dacb';
const BRONZE = '#8d6a43';
const PATINA = '#73a491';

/** A filled ellipse with its line. */
function inkEllipse(ctx, x, y, rx, ry, fill, k = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  stroke(ctx, fill, k);
}

/** How dark it is, in the steps light.js dims by: what a pre-drawn piece is keyed by (sprites.js). */
const darkStep = () => Math.round(DARK * 32);

/**
 * The statue: a figure in bronze on a stone plinth, a lamp held up in one hand and a book under the other arm, a
 * brass plaque on the plinth's front; lit from below after dark, its lamp aglow. The same on every block: pre-drawn
 * (sprites.js), the light over it after.
 */
function drawStatue(ctx, ox, oy) {
  const [x0, y0, x1, y1] = PLACES.statue;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  const [sx, sy] = iso(gx, gy);
  stamp(ctx, `lm-statue|${darkStep()}`, [sx - 27, sy - 68, sx + 34, sy + 14], (c) => statue(c, gx, gy));
  if (DARK > 0.3) {
    const [lx, ly] = iso(gx, gy, 18);
    glow(ctx, lx + 7.8, ly - 35, 16, `rgba(255,214,140,${0.55 * DARK})`); // (its lamp)
    glow(ctx, sx, sy - 26, 30, `rgba(255,236,190,${0.22 * DARK})`, 1.3); // (lit from below)
  }
}
/** The statue itself, its middle at map point (gx, gy). */
function statue(ctx, gx, gy) {
  const [sx, sy] = iso(gx, gy);
  const h = (PLACES.statue[2] - PLACES.statue[0]) / 2; // (half its step's width)
  softShadow(ctx, sx + 7, sy + 1, 24, 9, 0.3 * (1 - DARK * 0.6));
  const S = faceCols(dim(STONE));
  box(ctx, gx - h, gy - h, 2 * h, 2 * h, 3.5, S); // (its step)
  box(ctx, gx - h * 0.7, gy - h * 0.7, h * 1.4, h * 1.4, 12, S, 3.5); // (the plinth)
  box(ctx, gx - h * 0.84, gy - h * 0.84, h * 1.68, h * 1.68, 2.5, S, 15.5); // (its cornice)
  quadOnY(ctx, gy + h * 0.7, gx - 0.12, gx + 0.12, 7, 12, dim('#c9a23c')); // (its plaque)
  // the figure, on the cornice: facing you, its coat to the knee, the lamp held up on the right (k: its size)
  const [fx, fy] = iso(gx, gy, 18);
  const k = 1.4;
  const P = (dx, dy) => [fx + dx * k, fy + dy * k];
  const b = dim(BRONZE);
  const hi = dim(mix(BRONZE, '#d8b47a', 0.45)); // (where the light catches it)
  const pa = dim(PATINA);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  inkPoly(ctx, [P(-2.6, 0), P(-0.6, 0), P(-0.7, -5), P(-2.4, -5)], b); // (its legs)
  inkPoly(ctx, [P(0.6, 0), P(2.6, 0), P(2.4, -5), P(0.7, -5)], b);
  inkPoly(ctx, [P(-4.4, -4), P(4.4, -4), P(3.4, -14.5), P(-3.4, -14.5)], b); // (its coat)
  inkPoly(ctx, [P(-3.6, -5), P(-1.8, -5), P(-2, -13.5), P(-3.1, -13.5)], hi, b, 0.4); // (the light down its left)
  ctx.strokeStyle = b; // (the arm held up, to the lamp)
  ctx.lineWidth = 2.4 * k;
  ctx.beginPath(); ctx.moveTo(...P(2.8, -13.5)); ctx.lineTo(...P(5.2, -18)); ctx.lineTo(...P(5.6, -22.5)); ctx.stroke();
  inkPoly(ctx, [P(-6.4, -7.5), P(-3.4, -6.8), P(-3.2, -10.6), P(-6.2, -11.2)], dim('#6d5233'), b); // (the book)
  inkEllipse(ctx, ...P(0, -17.2), 2.5 * k, 2.7 * k, b, 0.8); // (its head)
  ellipse(ctx, ...P(-0.9, -18.2), 1.1 * k, 1 * k, hi);
  ellipse(ctx, ...P(1.6, -13.8), 1.6 * k, 0.9 * k, pa); // (verdigris on its shoulders)
  ellipse(ctx, ...P(-2.4, -13.9), 1.2 * k, 0.8 * k, pa);
  // the lamp: its cage, its cap, lit after dark
  const lit = DARK > 0.3;
  const L = (dx, dy) => P(5.6 + dx, -23 + dy);
  inkPoly(ctx, [L(-1.9, 0), L(1.9, 0), L(1.6, -4.2), L(-1.6, -4.2)], lit ? '#ffe2a0' : dim('#d9c48a'), b, 0.8);
  inkPoly(ctx, [L(-2.2, -4.2), L(2.2, -4.2), L(0, -6.4)], b, b, 0.8);
}

// ---------- the clock arch ----------

/**
 * The clock arch over the way in from the street: two stone piers, a round arch between them, the project's colour
 * in a band along its top, and a clock (the city's own time) in an attic over it under a copper cap. Pre-drawn for
 * each colour (sprites.js); its shadow, the clock's face and the lamps on its piers after dark drawn over it.
 */
function drawArch(ctx, ox, oy, accent) {
  const [ax0, ay0, ax1] = PLACES.arch;
  const [x0, x1] = [ox + ax0, ox + ax1];
  const [y0, y1] = [oy + ay0 + 0.05, oy + ay0 + 0.35];
  const xm = (x0 + x1) / 2;
  castShadowOf(ctx, x0, y0, x1 - x0, y1 - y0, 40);
  const [cx, cy] = iso(xm, (y0 + y1) / 2);
  stamp(ctx, `lm-arch|${accent}|${darkStep()}`, [cx - 31, cy - 78, cx + 31, cy + 17], (c) => arch(c, x0, x1, y0, y1, accent));
  clockFace(ctx, ...iso(xm, y1 - 0.02, 50.5), 'y', 4.6);
  if (DARK > 0.3) for (const px of [x0 + PIER / 2, x1 - PIER / 2]) { // (a lamp on each pier's front)
    const [lx, ly] = iso(px, y1 + 0.02, 22);
    ellipse(ctx, lx, ly, 1.6, 2, '#ffe6a8');
    glow(ctx, lx, ly, 12, `rgba(255,220,150,${0.5 * DARK})`);
  }
}
const PIER = 0.28; // (a pier's width)
/** The arch itself, from x0 to x1, y0 to y1 on the map (but its clock's face). */
function arch(ctx, x0, x1, y0, y1, accent) {
  const xm = (x0 + x1) / 2;
  const S = faceCols(dim(STONE));
  const P = PIER;
  for (const px of [x0, x1 - P]) {
    box(ctx, px - 0.03, y0 - 0.03, P + 0.06, y1 - y0 + 0.06, 4, S); // (its base)
    box(ctx, px, y0, P, y1 - y0, 24, S, 4);
    box(ctx, px - 0.02, y0 - 0.02, P + 0.04, y1 - y0 + 0.04, 2, S, 28); // (where the arch springs)
  }
  // over the piers: the span, its front cut in a round arch from the piers' inner edges
  const [a, b] = [x0 + P, x1 - P];
  box(ctx, x0, y0, x1 - x0, y1 - y0, 12, S, 30);
  const curve = [];
  for (let i = 0; i <= 10; i++) {
    const u = a + ((b - a) * i) / 10;
    curve.push(iso(u, y1, 22 + 8 * Math.sin((Math.PI * i) / 10)));
  }
  inkPoly(ctx, [iso(a, y1, 30.5), ...curve, iso(b, y1, 30.5)], S.left);
  box(ctx, x0 - 0.02, y0 - 0.02, x1 - x0 + 0.04, y1 - y0 + 0.04, 3, bandCols(dim(accent)), 35); // (its band, the project's colour)
  box(ctx, x0 - 0.03, y0 - 0.03, x1 - x0 + 0.06, y1 - y0 + 0.06, 2, S, 42); // (its cornice)
  // the attic with the clock, and its cap
  const [c0, c1] = [xm - 0.3, xm + 0.3];
  box(ctx, c0, y0 + 0.02, c1 - c0, y1 - y0 - 0.04, 13, S, 44);
  const cu = faceCols(dim(mix(accent, '#7fb0a4', 0.7))); // (copper gone green, a hint of the project's colour)
  const [T, R, B, L, A] = [iso(c0, y0 + 0.02, 57), iso(c1, y0 + 0.02, 57), iso(c1, y1 - 0.02, 57), iso(c0, y1 - 0.02, 57), iso(xm, (y0 + y1) / 2, 66)];
  inkPoly(ctx, [T, R, A], cu.top, cu.left);
  inkPoly(ctx, [L, T, A], cu.top, cu.left);
  inkPoly(ctx, [R, B, A], cu.right, cu.left);
  inkPoly(ctx, [B, L, A], cu.left);
  ctx.strokeStyle = dim('#c9a23c');
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(A[0], A[1] - 6); ctx.stroke();
}

// ---------- the garden court ----------

const HEDGE = '#4f8f45';
const GRAVEL = '#ece3cc';
const WATER = '#7cc3e0';

/**
 * The garden court: a gravelled square inside clipped hedges, open in the middle of each side; a flower bed in each
 * corner, a little tree at the back, and a fountain in the middle: a round basin, a bowl on its pedestal, water arcing
 * out of it and rings spreading on the basin. Lit from the basin after dark. The garden's the same on every block:
 * pre-drawn (sprites.js), its fountain over it.
 */
function drawGarden(ctx, ox, oy, t) {
  const [gx0, gy0, gx1, gy1] = PLACES.garden;
  const [x0, y0, x1, y1] = [ox + gx0, oy + gy0, ox + gx1, oy + gy1];
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const [sx, sy] = iso(cx, cy);
  stamp(ctx, `lm-garden|${darkStep()}`, [sx - 50, sy - 44, sx + 50, sy + 27], (c) => garden(c, x0, y0, x1, y1));
  fountainWater(ctx, cx, cy, 1.2, t);
}
/** The garden but its fountain's water, from (x0, y0) to (x1, y1) on the map. */
function garden(ctx, x0, y0, x1, y1) {
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  box(ctx, x0, y0, x1 - x0, y1 - y0, 1.2, faceCols(dim(GRAVEL))); // (its floor, a kerb's height up)
  const H = faceCols(dim(HEDGE));
  const [w, g, z] = [0.16, 0.2, 1.2]; // (a hedge's thickness, half the way in through it, its foot)
  const hedges = (side) => { // (each side's two lengths, either side of the way in)
    if (side === 'back-y') return [[x0, y0, cx - g - x0, w], [cx + g, y0, x1 - cx - g, w]];
    if (side === 'back-x') return [[x0, y0 + w, w, cy - g - y0 - w], [x0, cy + g, w, y1 - cy - g - w]];
    if (side === 'front-x') return [[x1 - w, y0 + w, w, cy - g - y0 - w], [x1 - w, cy + g, w, y1 - cy - g - w]];
    return [[x0, y1 - w, cx - g - x0, w], [cx + g, y1 - w, x1 - cx - g, w]];
  };
  for (const s of ['back-y', 'back-x']) for (const [hx, hy, hw, hd] of hedges(s)) box(ctx, hx, hy, hw, hd, 4.5, H, z);
  // the beds, in the corners inside the hedges
  const bed = 0.32;
  for (const [j, [bx, by]] of [[x0 + w, y0 + w], [x1 - w - bed, y0 + w], [x0 + w, y1 - w - bed], [x1 - w - bed, y1 - w - bed]].entries()) {
    box(ctx, bx + 0.03, by + 0.03, bed - 0.06, bed - 0.06, 1.5, faceCols(dim('#7a5a40')), z);
    for (let i = 0; i < 4; i++) {
      const [px, py] = iso(bx + 0.09 + (i % 2) * 0.14, by + 0.09 + (i >> 1) * 0.14, z + 3);
      ellipse(ctx, px, py, 1.9, 1.6, dim(BLOOMS[(i + j * 2) % BLOOMS.length], 0.7));
    }
  }
  // a little tree at the back corner, over its bed
  const [tx, ty] = iso(x0 + w + bed / 2, y0 + w + bed / 2, z);
  ctx.fillStyle = dim('#7a5a40');
  ctx.fillRect(tx - 1, ty - 12, 2, 10);
  canopy(ctx, tx, ty - 17, 7.5);
  fountain(ctx, cx, cy, z);
  for (const s of ['front-x', 'front-y']) for (const [hx, hy, hw, hd] of hedges(s)) box(ctx, hx, hy, hw, hd, 4.5, H, z);
}

const BASIN = 0.34 * 32 * Math.SQRT2; // (a fountain's basin's radius on the screen, across)
const waterOf = () => (DARK > 0.3 ? mix(WATER, '#bfe8ff', 0.35) : dim(WATER, 0.6));
/** A fountain's stone and still water, at map point (gx, gy), z up: its basin, the water in it, its bowl on a pedestal. */
function fountain(ctx, gx, gy, z) {
  const [fx, fy] = iso(gx, gy, z);
  const R = BASIN;
  const stone = dim(STONE);
  const side = faceCols(stone).left;
  const water = waterOf();
  ellipse(ctx, fx, fy, R, R / 2, side);
  ctx.fillStyle = side;
  ctx.fillRect(fx - R, fy - 4, R * 2, 4);
  ctx.beginPath(); // (its wall's line: round its front, and up its two sides)
  ctx.moveTo(fx - R, fy - 4);
  ctx.lineTo(fx - R, fy);
  ctx.ellipse(fx, fy, R, R / 2, 0, Math.PI, 0, true);
  ctx.lineTo(fx + R, fy - 4);
  stroke(ctx, side);
  inkEllipse(ctx, fx, fy - 4, R, R / 2, stone, 0.8);
  ellipse(ctx, fx, fy - 4.3, R - 2.4, R / 2 - 1.4, water);
  ctx.fillStyle = side; // (its pedestal and bowl)
  ctx.fillRect(fx - 1.6, fy - 12, 3.2, 8);
  ctx.beginPath();
  ctx.rect(fx - 1.6, fy - 12, 3.2, 8);
  stroke(ctx, side, 0.7);
  inkEllipse(ctx, fx, fy - 12.5, 5.5, 2.4, stone, 0.7);
  ellipse(ctx, fx, fy - 12.8, 4.2, 1.6, water);
}
/**
 * A fountain's water as it plays (t): rings spreading on the basin (behind its pedestal at the back), arcs out of the
 * bowl all round down into the basin, the jet up out of the middle and its drops falling; lit after dark.
 */
function fountainWater(ctx, gx, gy, z, t) {
  const [fx, fy] = iso(gx, gy, z);
  const R = BASIN;
  ctx.lineWidth = lineWidth(0.6);
  for (let k = 0; k < 2; k++) {
    const u = (t * 0.45 + k * 0.5) % 1;
    const rx = 4 + u * (R - 7);
    const gap = Math.asin(Math.min(1, 2 / rx)); // (where it'd cross the pedestal: behind it)
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - u)})`;
    ctx.beginPath();
    ctx.ellipse(fx, fy - 4.3, rx, rx / 2, 0, -Math.PI / 2 + gap, (3 * Math.PI) / 2 - gap);
    ctx.stroke();
  }
  ctx.lineCap = 'round';
  const jet = 5 + 0.8 * Math.sin(t * 5.3);
  ctx.strokeStyle = 'rgba(225,245,255,0.85)';
  ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(fx, fy - 13); ctx.lineTo(fx, fy - 13 - jet); ctx.stroke();
  ctx.lineWidth = lineWidth(0.9);
  ctx.strokeStyle = 'rgba(220,242,255,0.75)';
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const [ex, ey] = [fx + Math.cos(a) * (R * 0.55), fy - 4.3 + Math.sin(a) * (R * 0.55) / 2];
    ctx.moveTo(fx + Math.cos(a) * 4, fy - 13 + Math.sin(a) * 1.6);
    ctx.quadraticCurveTo(fx + Math.cos(a) * R * 0.38, fy - 17 + Math.sin(a) * 2, ex, ey);
  }
  ctx.stroke();
  ctx.beginPath(); // (drops, falling off the jet)
  for (let i = 0; i < 5; i++) {
    const u = (t * 1.3 + i / 5) % 1;
    const a = i * 2.4;
    const [dx, dy] = [fx + Math.cos(a) * u * 5, fy - 13 - jet + u * u * 10];
    ctx.moveTo(dx + 0.7, dy);
    ctx.arc(dx, dy, 0.7, 0, Math.PI * 2);
  }
  ctx.fillStyle = 'rgba(235,248,255,0.9)';
  ctx.fill();
  if (DARK > 0.3) glow(ctx, fx, fy - 6, R + 8, `rgba(150,215,255,${0.3 * DARK})`, 0.6);
}

// ---------- the spire (on the headquarters' roof: tower.js and works.js) ----------

const CONCRETE = '#eef0f1';
const SPIRE_H = 96; // (from the roof to its mast's tip)
/**
 * An observation spire rising from a roof at map point (gx, gy), height z: a tapering white shaft, a round deck of
 * glass near its top banded in the project's colour (lit inside after dark), and a mast on it with its red light.
 */
function drawSpire(ctx, gx, gy, z, accent, t, seed = 0) {
  const C = faceCols(dim(CONCRETE));
  box(ctx, gx - 0.2, gy - 0.2, 0.4, 0.4, 5, C, z); // (its footing)
  const [z0, z1] = [z + 5, z + 66];
  const [a0, a1] = [0.13, 0.07];
  inkPoly(ctx, [iso(gx - a0, gy + a0, z0), iso(gx + a0, gy + a0, z0), iso(gx + a1, gy + a1, z1), iso(gx - a1, gy + a1, z1)], C.left);
  inkPoly(ctx, [iso(gx + a0, gy + a0, z0), iso(gx + a0, gy - a0, z0), iso(gx + a1, gy - a1, z1), iso(gx + a1, gy + a1, z1)], C.right, C.left);
  const lit = DARK > 0.3;
  for (let k = 0; k < 5; k++) { // (the lift's windows, up its face)
    const [wx, wy] = iso(gx, gy + a0 - (a0 - a1) * (k / 5), z0 + 8 + k * 11);
    ctx.fillStyle = lit && (k + seed) % 3 ? '#ffd98a' : dim('#a9c6da');
    ctx.fillRect(wx - 1, wy - 3, 2, 3);
  }
  // the deck: a drum of glass on a flared skirt, its roof ringed in the project's colour
  const [dx, dy] = iso(gx, gy, z1);
  const rx = 0.34 * 32 * Math.SQRT2;
  const ry = rx / 2;
  const glass = lit ? '#ffe3a0' : dim('#b4d8ee');
  inkPoly(ctx, [[dx - 4, dy + 6], [dx + 4, dy + 6], [dx + rx * 0.92, dy], [dx - rx * 0.92, dy]], C.right, C.left, 0.8); // (its skirt)
  ellipse(ctx, dx, dy, rx * 0.92, ry * 0.92, C.left);
  ellipse(ctx, dx, dy - 1, rx, ry, glass);
  ctx.fillStyle = glass;
  ctx.fillRect(dx - rx, dy - 8, rx * 2, 7);
  ctx.beginPath(); // (its mullions, round the half toward you)
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const mx = dx + Math.cos(a) * rx;
    const my = Math.sin(a) * ry;
    ctx.moveTo(mx, dy - 8 + my);
    ctx.lineTo(mx, dy - 1 + my);
  }
  stroke(ctx, dim('#d9dee3'), 0.6);
  const ring = dim(accent);
  ctx.fillStyle = ring;
  ctx.fillRect(dx - rx - 0.5, dy - 11, rx * 2 + 1, 3);
  ellipse(ctx, dx, dy - 8, rx + 0.5, ry + 0.5, ring);
  inkEllipse(ctx, dx, dy - 11, rx * 0.96, ry * 0.96, C.top, 0.8);
  if (lit) glow(ctx, dx, dy - 4, rx + 12, `rgba(255,220,150,${0.35 * DARK})`, 0.6);
  // its mast, and the light on top
  const top = z1 + 11 + (SPIRE_H - 77);
  const [mx0, my0] = iso(gx, gy, z1 + 11);
  ctx.strokeStyle = dim('#8a929c');
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(mx0, my0); ctx.lineTo(mx0, my0 - (top - z1 - 11)); ctx.stroke();
  if (DARK > 0.3 && Math.sin(t * 2.4 + seed) > -0.3) {
    const [, ly] = iso(gx, gy, top);
    ellipse(ctx, mx0, ly, 1.8, 1.8, '#ff4a3a');
    glow(ctx, mx0, ly, 11, `rgba(255,60,40,${0.5 * DARK})`);
  }
  return z + SPIRE_H;
}
/** The spire's shadow, from a roof at height z. */
const spireShadow = (ctx, gx, gy, z) => castShadow(ctx, gx - 0.1, gy - 0.1, 0.2, 0.2, z + SPIRE_H - 20, 0.22 * (1 - DARK * 0.75));
const castShadowOf = (ctx, x, y, w, d, h) => castShadow(ctx, x, y, w, d, h, 0.22 * (1 - DARK * 0.75));

// ---------- on the block ----------

/**
 * The landmarks block p has on the ground (n of them, from its lot's all-time agent time), each a piece at its own
 * depth (the world's plotScenery: block.js puts them in with the rest).
 */
function landmarkScenery(p, n) {
  const out = [];
  const o = p.ox + p.oy;
  const accent = p.roof || '#c0563a';
  const at = (id) => { const [x0, , x1, y1] = PLACES[id]; return o + (x0 + x1) / 2 + y1; }; // (its middle's front)
  if (n >= 1) out.push({ kind: 'statue', d: at('statue'), draw: (ctx) => drawStatue(ctx, p.ox, p.oy) });
  if (n >= 2) out.push({ kind: 'arch', d: at('arch'), draw: (ctx) => drawArch(ctx, p.ox, p.oy, accent) });
  if (n >= 3) out.push({ kind: 'garden', d: at('garden') - 0.4, draw: (ctx, t) => drawGarden(ctx, p.ox, p.oy, t) });
  return out;
}

// ---------- the moment one's earned: fireworks over the block ----------

const SEEN = new Map(); // (each block's landmarks as last seen on this page: a block first seen just has them)
const SHOWS = []; // (rockets: { from, to (on the screen, the map's pixels), t0, seed })
let NOW = 0;
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A seeded random number from 0 to 1, a new one each call. */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Rockets up from round block p's headquarters, bursting high over it, one after another. */
function launch(p, at) {
  if (reduceMotion()) return;
  const seed = hash(`${p.key}:${at}`);
  const r = rng(seed);
  const [cx, cy] = iso(p.ox + 4.5, p.oy + 4.5);
  for (let i = 0; i < 9; i++) {
    const [fx, fy] = iso(p.ox + 1 + r() * 8, p.oy + 1 + r() * 8);
    SHOWS.push({ from: [fx, fy], to: [cx + (r() - 0.5) * 240, cy - 200 - r() * 120], t0: NOW + i * 0.42 + r() * 0.2, seed: seed + i * 97 });
  }
}

/**
 * Each frame (build.js hear): each block's landmarks as the world has its all-time agent time now. One just earned
 * sets off fireworks over its block; the list of them is returned ({ key, name: the project's, landmark, n }) for a
 * stadium to cheer. Nothing till the day's in from the server (before that every block has none).
 */
function watch(w) {
  NOW = w?.t ?? NOW;
  if (SHOWS.length) w?.wake?.(); // (smooth while they're up)
  if (!w?.date || !w.plots) return [];
  const out = [];
  for (const { p, n } of crossings(TIERS, SEEN, w.plots, (k) => w.lotInfo(k))) {
    out.push({ key: p.key, name: p.name, landmark: TIERS[n - 1].name, n }); // (n: which of the four, for a sheet's own name: news.js)
    launch(p, n);
  }
  return out;
}

const SPARKS = ['#ffd34d', '#ff6f91', '#7fd4ff', '#b892ff', '#ffffff', '#ff8a3d', '#7ae07a'];
let SPARKS_NOW = SPARKS; // (a sheet on City's fireworks may have its own colours: useSparks)
/** The fireworks' colours from now on (none: City's). */
const useSparks = (list = null) => { SPARKS_NOW = list || SPARKS; };
/** The show's clock, as watch() last had it (for a sheet's own celebration). */
const showsNow = () => NOW;
/** '#rrggbb' at opacity a, as rgba(). */
const alphaOf = (c, a) => `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},${a})`;
const RISE = 1.1; // (seconds a rocket's going up)
const BURST = 1.8; // (and its sparks last)
/** What's in the air (the world's drawAir, over all that stands): each rocket going up, then its burst falling and fading. */
function drawShows(ctx) {
  if (!SHOWS.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = SHOWS.length - 1; i >= 0; i--) {
    const s = SHOWS[i];
    const age = NOW - s.t0;
    if (age < 0) continue;
    if (age > RISE + BURST) { SHOWS.splice(i, 1); continue; }
    const r = rng(s.seed);
    const [c1, c2] = [SPARKS_NOW[Math.floor(r() * SPARKS_NOW.length)], SPARKS_NOW[Math.floor(r() * SPARKS_NOW.length)]];
    if (age < RISE) { // (going up, its trail behind it)
      for (let k = 0; k < 6; k++) {
        const u = clamp(age / RISE - k * 0.035, 0, 1);
        const x = s.from[0] + (s.to[0] - s.from[0]) * u;
        const y = s.from[1] + (s.to[1] - s.from[1]) * (1 - (1 - u) ** 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = k ? `rgba(255,210,140,${0.5 - k * 0.08})` : '#fff3c4';
        ctx.fillRect(x - 1, y - 1, k ? 2 : 3, k ? 2 : 3);
      }
      continue;
    }
    const b = age - RISE;
    const fade = 1 - b / BURST;
    const speed = 120 + r() * 60;
    const at = (a, v, tt) => {
      const d = (v * (1 - Math.exp(-tt * 2.2))) / 2.2;
      return [s.to[0] + Math.cos(a) * d, s.to[1] + Math.sin(a) * d * 0.85 + 20 * tt * tt];
    };
    // (a glow round it, so it shows by day over the busy ground, as well as by night)
    glow(ctx, s.to[0], s.to[1] + 10 * b * b, speed * 0.42 * (1 - Math.exp(-b * 2.2)) + 10, alphaOf(c1, 0.3 * fade));
    const n = 44;
    for (let k = 0; k < n; k++) {
      if (fade < 0.35 && (k + Math.floor(b * 20)) % 3 === 0) continue; // (twinkling out)
      const inner = k % 3 === 0; // (a ring inside the first, in the other colour)
      const a = (k / n) * Math.PI * 2 + r() * 0.15;
      const v = speed * (inner ? 0.5 : 0.82 + 0.18 * Math.sin(k * 7.3));
      const [x, y] = at(a, v, b);
      const [px, py] = at(a, v, Math.max(0, b - 0.14));
      const c = inner ? c2 : c1;
      ctx.globalAlpha = Math.max(0, fade) * 0.8;
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = fade > 0.85 ? '#fffbe8' : c;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    if (b < 0.12) { // (the flash)
      ctx.globalAlpha = 1 - b / 0.12;
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath(); ctx.arc(s.to[0], s.to[1], 14, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export {
  HOUR_MS, TIERS, PLACES, earned, has, landmarksOf, underLandmark, landmarkScenery, drawStatue, drawArch, drawGarden,
  drawSpire, spireShadow, SPIRE_H, watch, drawShows, SHOWS, SEEN, useSparks, showsNow,
};

onWear(() => { SEEN.clear(); SHOWS.length = 0; NOW = 0; }); // (worn again: what's been seen, as on a fresh page; no rockets up)
