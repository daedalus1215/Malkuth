// The towers. Every agent has one (themes/city/js/skyline.js), rising with the tokens it's used, from LOW storeys to
// TALL at PEAK; a project's own headquarters on its block is a low one of HQ storeys. Five kinds, each its own colour
// (pale blue glass, terracotta brick, cream stone, sage deco, white modern), each drawn the same way, in a field
// guide's inked linework (ink.js): a ground floor with a canopy over its door, its storeys a part at a time (a stone or
// deco tower set back toward its top), its windows with their mullions (and a glass one's floors lined, and the sky's
// sheen on it), a band in its own colour under the roof, and gravel on the roof with its plant: a stair housing, air
// conditioners, vents. And the steel frame of the storey going up, and the crane that raises it.
import { SANS, iso, hash, hash2, clamp, poly, rr, ellipse, glow, faceCols, quadOnY, quadOnX, castShadow } from '../../../draw.js';
import { box, inkOf, inkPoly, stroke, ribs, lineWidth } from '../../../fieldguide/ink.js';
import { DARK, mix } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { earned, drawSpire, spireShadow } from './landmarks.js';
import { stepOf } from '../../../townflow/ladder.js';

const LOBBY = 14;          // the ground floor's height, in pixels
const STOREY = 11;         // each storey's above it
const LOW = 3;             // the storeys a tower starts with
const TALL = 24;           // and the most it gets
const PEAK = 2e6;          // the tokens an agent's tower is at its tallest with
const HQ_STOREYS = 4;      // a project's headquarters
const HQ = [1, 1, 3, 3];   // where that stands on its block: x, y, w, d

// (each kind's walls, its ground floor, how its windows sit (inset from the face's edge, the margin between, the gap
// above and below), its glass by day (the face toward +y, toward +x, and the odd darker pane); floors: lines along
// its storeys; sheen: the sky's light across its glass)
const KINDS = {
  glass: { wall: '#b4c6d3', base: '#8796a3', inset: 0.12, margin: 0.04, gap: [1, 1], day: ['#cfe7f5', '#a9cfe7', '#93bdda'], floors: true, sheen: true },
  brick: { wall: '#cc8a6c', base: '#8f6655', inset: 0.08, margin: 0.22, gap: [3, 3], day: ['#bcd8ea', '#98bcd4', '#84a8c1'] },
  stone: { wall: '#ede5d3', base: '#b5a990', inset: 0.15, margin: 0.26, gap: [2, 3], day: ['#b8d4e6', '#95b7ce', '#81a2ba'], setback: 0.6 },
  deco: { wall: '#94b8aa', base: '#62807a', inset: 0.1, margin: 0.32, gap: [2, 2], day: ['#cbe3e8', '#a6c6cf', '#8fb0b9'], setback: 0.72, floors: true },
  modern: { wall: '#f6f7f8', base: '#a1aab4', inset: 0.08, margin: 0.06, gap: [3, 4], day: ['#c4e3f5', '#9dc8e5', '#85b3d4'], floors: true, sheen: true },
};
const KIND_NAMES = Object.keys(KINDS);
const kindOf = (key) => KIND_NAMES[hash(key || '') % KIND_NAMES.length];

/**
 * The storeys an agent's tower has with tokens used (the ground floor among them), and how far the next one is up
 * (0–1): LOW with none, TALL at PEAK and past it. It goes up fast at first and slower toward the top (by the square
 * root), so an agent's first hundred thousand tokens show.
 */
function storeysCurve(tokens) {
  const k = Math.sqrt(clamp((tokens || 0) / PEAK, 0, 1));
  const h = LOW + (TALL - LOW) * k;
  return k >= 1 ? { n: TALL, next: 0 } : { n: Math.floor(h), next: h - Math.floor(h) };
}
/** City's ladder, as Town flow takes a sheet's (public/townflow/ladder.js): a curve, its steps the storeys, TALL at the top. */
const LADDER = { curve: storeysCurve, top: TALL };
const storeysFor = (tokens) => stepOf(LADDER, tokens);

/** Its parts, one above another (a stone or deco tower's top set back): [first storey, last storey, inset]. */
function sections(K, n) {
  if (!K.setback || n < 8) return [[1, n - 1, K.inset]];
  const cut = Math.round(n * K.setback);
  return [[1, cut, K.inset], [cut + 1, n - 1, K.inset + 0.2]];
}
const zOf = (s) => LOBBY + (s - 1) * STOREY; // (the bottom of storey s; zOf(n) is the roof of an n-storey tower)

/**
 * The windows of storeys s0..s1 on the two faces you see, grouped by colour so each colour is filled once; a mullion
 * down the middle of each, and (floors) a fine line along each storey, each drawn in one stroke.
 */
function drawWindows(ctx, K, [x0, y0, x1, y1], s0, s1, seed, litK, tone) {
  const paths = new Map();
  const bars = new Path2D();
  const add = (c, pts) => {
    let p = paths.get(c);
    if (!p) paths.set(c, (p = new Path2D()));
    p.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]);
    p.closePath();
  };
  for (let s = s0; s <= s1; s++) {
    const za = zOf(s) + K.gap[0];
    const zb = zOf(s) + STOREY - K.gap[1];
    for (const face of [0, 1]) { // (0: the face toward +y, lower left; 1: toward +x, lower right)
      const [a0, a1] = face ? [y0, y1] : [x0, x1];
      const cols = Math.max(2, Math.round((a1 - a0) * 1.4));
      const cw = (a1 - a0) / cols;
      for (let c = 0; c < cols; c++) {
        const u0 = a0 + (c + K.margin) * cw;
        const u1 = a0 + (c + 1 - K.margin) * cw;
        const h = hash2(s * 31 + c + face * 7, seed);
        const col = h < litK ? (hash2(seed, s * 5 + c + face) < 0.55 ? '#ffd98a' : '#d9ecff') : dim(tone(K.day[h > 0.9 ? 2 : face]));
        add(col, face ? [iso(x1, u0, za), iso(x1, u1, za), iso(x1, u1, zb), iso(x1, u0, zb)]
          : [iso(u0, y1, za), iso(u1, y1, za), iso(u1, y1, zb), iso(u0, y1, zb)]);
        const um = (u0 + u1) / 2;
        const [p, q] = face ? [iso(x1, um, za), iso(x1, um, zb)] : [iso(um, y1, za), iso(um, y1, zb)];
        bars.moveTo(p[0], p[1]);
        bars.lineTo(q[0], q[1]);
      }
    }
  }
  for (const [c, p] of paths) {
    ctx.fillStyle = c;
    ctx.fill(p);
  }
  ctx.lineWidth = lineWidth(0.5);
  ctx.strokeStyle = dim(tone('#f4f7f9'));
  ctx.stroke(bars);
  if (K.floors) { // (its floors' edges, a fine line round the two faces at each storey)
    ctx.beginPath();
    for (let s = s0 + 1; s <= s1; s++) {
      const z = zOf(s);
      const [a, b, c] = [iso(x0, y1, z), iso(x1, y1, z), iso(x1, y0, z)];
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
    }
    stroke(ctx, dim(tone(K.wall)), 0.45);
  }
}

/** The sky caught in a glass tower's face toward +y: two pale streaks across it, slanting up to the right. */
function drawSheen(ctx, [x0, , x1, y1], z0, z1) {
  if (DARK > 0.6) return;
  ctx.fillStyle = `rgba(255,255,255,${0.2 * (1 - DARK)})`;
  const h = z1 - z0;
  const w = x1 - x0;
  for (const [a, b] of [[0.12, 0.3], [0.38, 0.46]]) {
    ctx.beginPath();
    const pts = [iso(x0 + w * a, y1, z0 + h * 0.15), iso(x0 + w * b, y1, z0 + h * 0.15), iso(x0 + w * (b + 0.28), y1, z0 + h * 0.85), iso(x0 + w * (a + 0.28), y1, z0 + h * 0.85)];
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.fill();
  }
}

/** A line from one point on the map (gx, gy, z) to another. */
function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(...iso(...a));
  ctx.lineTo(...iso(...b));
  ctx.stroke();
}

/**
 * A tower with footprint [x, x+w] × [y, y+d]: kind (KINDS'), n storeys, accent (its band's colour), seed (which of
 * its windows are lit), lit (how many are, after dark, 0–1), asleep (greyed, its windows dark), power (its block's
 * on the grid, power.js: after dark its lobby's glazed all along, lit, its light out on the pavement). Returns its
 * roof: { z, fp: [x0, y0, x1, y1] }.
 */
function drawTower(ctx, { x, y, w, d, kind, n, accent, seed, lit = 0.3, asleep = false, power = false }) {
  const K = KINDS[kind] || KINDS.glass;
  const tone = asleep ? (c) => mix(c, '#7d838d', 0.55) : (c) => c;
  const litK = asleep || DARK <= 0.15 ? 0 : lit * Math.min(1, DARK * 1.4);
  // the ground floor: glazed doors toward you, lit inside after dark, a canopy over them
  box(ctx, x, y, w, d, LOBBY, faceCols(dim(tone(K.base))));
  const inside = DARK > 0.25 && !asleep ? '#ffe3a0' : dim(tone('#b4d8ee'));
  const door = [x + w * 0.38, x + w * 0.62];
  if (power && !asleep && DARK > 0.25) lobby(ctx, x, y, w, d);
  quadOnY(ctx, y + d, door[0], door[1], 0, LOBBY - 4, inside);
  if (w >= 2.5) for (const [a, b] of [[0.08, 0.28], [0.72, 0.92]]) quadOnY(ctx, y + d, x + w * a, x + w * b, 3, LOBBY - 3, inside);
  ctx.beginPath(); // (the doors' frames)
  for (const u of [door[0], (door[0] + door[1]) / 2, door[1]]) { ctx.moveTo(...iso(u, y + d, 0)); ctx.lineTo(...iso(u, y + d, LOBBY - 4)); }
  stroke(ctx, dim(tone(K.base)), 0.6);
  // the storeys, a part at a time (each drawn whole before the one set back on top of it)
  let fp = [x, y, x + w, y + d];
  for (const [s0, s1, inset] of sections(K, n)) {
    fp = [x + inset, y + inset, x + w - inset, y + d - inset];
    if (s1 < s0) continue;
    box(ctx, fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1], (s1 - s0 + 1) * STOREY, faceCols(dim(tone(K.wall))), zOf(s0));
    drawWindows(ctx, K, fp, s0, s1, seed, litK, tone);
    if (K.sheen && !asleep) drawSheen(ctx, fp, zOf(s0), zOf(s1 + 1));
  }
  box(ctx, door[0] - w * 0.04, y + d, door[1] - door[0] + w * 0.08, 0.24, 1.6, faceCols(dim(tone('#e9edf0'))), LOBBY - 4.5); // (the canopy)
  const z = zOf(n);
  // a band under the roof in its own colour, and the roof: gravel inside its parapet
  box(ctx, fp[0] - 0.03, fp[1] - 0.03, fp[2] - fp[0] + 0.06, fp[3] - fp[1] + 0.06, 3, faceCols(dim(tone(accent))), z - 3);
  inkPoly(ctx, [iso(fp[0] + 0.06, fp[1] + 0.06, z), iso(fp[2] - 0.06, fp[1] + 0.06, z), iso(fp[2] - 0.06, fp[3] - 0.06, z), iso(fp[0] + 0.06, fp[3] - 0.06, z)], dim(tone('#c3c6ca')), dim(tone('#c3c6ca')), 0.6);
  return { z, fp };
}

/** A lobby lit by the grid, after dark: its ground floor glazed along both faces you see, lit, and a pool of its light out on the pavement. */
function lobby(ctx, x, y, w, d) {
  const lamp = '#ffe9b8';
  quadOnY(ctx, y + d, x + w * 0.06, x + w * 0.94, 2, LOBBY - 3, lamp);
  quadOnX(ctx, x + w, y + d * 0.08, y + d * 0.92, 2, LOBBY - 3, lamp);
  ctx.beginPath(); // (its mullions)
  for (let k = 1; k < 6; k++) { const u = x + w * (0.06 + (0.88 * k) / 6); ctx.moveTo(...iso(u, y + d, 2)); ctx.lineTo(...iso(u, y + d, LOBBY - 3)); }
  for (let k = 1; k < 5; k++) { const v = y + d * (0.08 + (0.84 * k) / 5); ctx.moveTo(...iso(x + w, v, 2)); ctx.lineTo(...iso(x + w, v, LOBBY - 3)); }
  stroke(ctx, '#c9a15a', 0.5);
  const [px, py] = iso(x + w * 0.75, y + d * 0.75);
  glow(ctx, px, py + 10, 26 + 14 * Math.max(w, d), `rgba(255,214,140,${0.24 * DARK})`, 0.5);
}

const FLOOD_H = 2.2 * STOREY; // (how far down its faces a crown's floodlights wash)
/**
 * Floodlights up a building's crown, after dark (its block on the grid: power.js): its roof [x0, y0, x1, y1] at z,
 * the crown over it reaching crown higher. The two faces you see washed with light from its roofline h down, a
 * glow up over the crown, and the lamps along its parapet.
 */
function floodlight(ctx, [x0, y0, x1, y1], z, crown = 0, h = Math.min(FLOOD_H, z - LOBBY)) {
  if (DARK <= 0.3) return;
  const k = Math.min(1, (DARK - 0.3) * 2.5);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const face of [[[x0, y1], [x1, y1]], [[x1, y1], [x1, y0]]]) {
    const [[ax, ay], [bx, by]] = face;
    const [, top] = iso(ax, ay, z);
    const [, foot] = iso(ax, ay, z - h);
    const g = ctx.createLinearGradient(0, foot, 0, top);
    g.addColorStop(0, 'rgba(255,226,170,0)');
    g.addColorStop(1, `rgba(255,226,170,${0.3 * k})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (const [px, py, pz] of [[ax, ay, z - h], [bx, by, z - h], [bx, by, z], [ax, ay, z]]) ctx.lineTo(...iso(px, py, pz));
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const [cx, cy] = iso((x0 + x1) / 2, (y0 + y1) / 2, z + crown * 0.45);
  glow(ctx, cx, cy, 18 + 22 * Math.max(x1 - x0, y1 - y0) + crown * 0.35, `rgba(255,236,196,${0.34 * k})`, 1 + Math.min(1, crown / 40));
  for (const [u, v] of [[x0, y1], [(x0 + x1) / 2, y1], [x1, y1], [x1, (y0 + y1) / 2], [x1, y0]]) { // (its lamps, on the parapet)
    const [lx, ly] = iso(u, v, z + 0.5);
    ellipse(ctx, lx, ly, 1.3, 0.8, '#fff6dc');
  }
}

/** An air conditioner on a roof at (x, y), z: a pale box, its fan's grille on top. */
function airCon(ctx, x, y, z, tone = (c) => c) {
  box(ctx, x, y, 0.3, 0.22, 4, faceCols(dim(tone('#dfe3e7'))), z);
  const [fx, fy] = iso(x + 0.15, y + 0.11, z + 4);
  ellipse(ctx, fx, fy, 3.2, 1.6, dim(tone('#7b848e')));
}
/** A vent on a roof: a little pipe, its cap. */
function vent(ctx, x, y, z, tone = (c) => c) {
  const [vx, vy] = iso(x, y, z);
  const c = dim(tone('#a9b0b8'));
  ctx.fillStyle = c;
  ctx.fillRect(vx - 1.2, vy - 5, 2.4, 5);
  ellipse(ctx, vx, vy - 5.5, 2.2, 1.1, dim(tone('#c9ced3')));
}
/** A stair housing on a roof: a little box with its door toward you. */
function stairHouse(ctx, x, y, z, tone = (c) => c) {
  box(ctx, x, y, 0.38, 0.32, 8, faceCols(dim(tone('#d9dcdf'))), z);
  quadOnY(ctx, y + 0.32, x + 0.12, x + 0.26, z, z + 6, dim(tone('#8a939c')));
}
/**
 * What stands on a tower's roof (fp, at height z) beside its crown, behind it toward the top corner and out to the
 * two side corners: a stair housing, an air conditioner or two, vents (by seed). Nothing where the crown takes the roof.
 */
function drawPlant(ctx, crown, [x0, y0, x1, y1], z, seed, tone) {
  if (crown === 'helipad' || crown === 'garden' || crown === 'pyramid' || crown === 'stepped') return;
  stairHouse(ctx, x0 + 0.12, y0 + 0.12, z, tone);
  if (hash2(seed, 3) < 0.7) airCon(ctx, x1 - 0.42, y0 + 0.12, z, tone);
  airCon(ctx, x0 + 0.12, y1 - 0.36, z, tone);
  if (hash2(seed, 5) < 0.6) vent(ctx, x1 - 0.2, y0 + 0.55, z, tone);
}

/** The next storey going up: a steel frame on the roof, as far up as the work on it has got. */
function drawFrame(ctx, [x0, y0, x1, y1], z, k) {
  const h = STOREY * k;
  ctx.strokeStyle = dim('#c0563a', 0.7);
  ctx.lineWidth = 1.6;
  const xm = (x0 + x1) / 2;
  const ym = (y0 + y1) / 2;
  for (const [px, py] of [[x0, y0], [xm, y0], [x1, y0], [x0, ym], [x0, y1], [xm, y1], [x1, y1], [x1, ym]]) line(ctx, [px, py, z], [px, py, z + h]);
  if (k > 0.85) {
    ctx.lineWidth = 2;
    for (const [a, b] of [[[x0, y0], [x1, y0]], [[x0, y0], [x0, y1]], [[x0, y1], [x1, y1]], [[x1, y0], [x1, y1]]]) line(ctx, [...a, z + h], [...b, z + h]);
  }
}

/** A tower crane on the roof (its mast's corner at mx, my), its jib (reach tiles long) slewing to and fro. */
function drawCrane(ctx, mx, my, z, t, seed, reach = 2.6) {
  const H = 50;
  const yellow = dim('#f2b705', 0.7);
  ctx.strokeStyle = yellow;
  ctx.lineWidth = 1.3;
  const m = 0.13;
  for (const [px, py] of [[mx, my], [mx + m, my], [mx + m, my + m], [mx, my + m]]) line(ctx, [px, py, z], [px, py, z + H]);
  ctx.lineWidth = 0.8;
  for (let i = 0; i < H - 6; i += 6) {
    line(ctx, [mx, my + m, z + i], [mx + m, my + m, z + i + 6]);
    line(ctx, [mx + m, my, z + i], [mx + m, my + m, z + i + 6]);
  }
  // (across the view: end on to you, a jib's just a line)
  const a = -Math.PI / 4 + 0.75 * Math.sin(t * 0.09 + seed);
  const [cx, cy, cz] = [mx + m / 2, my + m / 2, z + H];
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  const back = reach * 0.3;
  ctx.lineWidth = 1.6;
  line(ctx, [cx - dx * back, cy - dy * back, cz], [cx + dx * reach, cy + dy * reach, cz]);
  line(ctx, [cx - dx * back, cy - dy * back, cz + 4], [cx + dx * reach, cy + dy * reach, cz + 2]);
  ctx.lineWidth = 0.8;
  for (let k = -back + 0.1; k < reach - 0.1; k += 0.3) line(ctx, [cx + dx * k, cy + dy * k, cz], [cx + dx * (k + 0.3), cy + dy * (k + 0.3), cz + 3]);
  line(ctx, [cx, cy, cz + 12], [cx + dx * reach, cy + dy * reach, cz + 2]);
  line(ctx, [cx, cy, cz + 12], [cx - dx * back, cy - dy * back, cz + 4]);
  const [wx, wy] = iso(cx - dx * back * 0.9, cy - dy * back * 0.9, cz);
  rr(ctx, wx - 4, wy - 2, 8, 6, 1, dim('#7d828c')); // (the counterweight)
  // the trolley out along it, the hook's line down, and a beam swinging a little on it
  const k = 0.55 + 0.15 * Math.sin(t * 0.2 + seed);
  const [tx, ty] = [cx + dx * reach * k, cy + dy * reach * k];
  const swing = Math.sin(t * 1.1 + seed) * 0.05;
  ctx.strokeStyle = dim('#2e3440');
  ctx.lineWidth = 0.8;
  line(ctx, [tx, ty, cz], [tx + swing, ty, cz - 26]);
  ctx.strokeStyle = dim('#c0563a', 0.7);
  ctx.lineWidth = 2.4;
  line(ctx, [tx + swing - 0.22 * dy, ty + 0.22 * dx, cz - 27], [tx + swing + 0.22 * dy, ty - 0.22 * dx, cz - 27]);
  const [px, py] = iso(cx, cy, cz);
  rr(ctx, px - 3, py - 1, 6, 5, 1, yellow);
  if (DARK > 0.3 && Math.sin(t * 3 + seed) > 0) {
    ellipse(ctx, px, py - 10, 1.8, 1.8, '#ff4a3a');
    glow(ctx, px, py - 10, 10, `rgba(255,60,40,${0.5 * DARK})`);
  }
}

/**
 * What's on a headquarters' roof: a plant room and mast, a water tank (brick), or a copper crown (stone, deco). With a
 * spire (spire: a landmark earned, landmarks.js), no mast or finial: returns where the spire rises from, [gx, gy, z].
 */
function drawRoof(ctx, kind, [x0, y0, x1, y1], z, accent, t, seed, spire = false) {
  const [w, d] = [x1 - x0, y1 - y0];
  if (kind === 'glass' || kind === 'modern') {
    // its plant room, clad in ribbed metal, its roof's mast; air conditioners round it
    airCon(ctx, x0 + 0.15, y0 + 0.15, z);
    airCon(ctx, x1 - 0.5, y0 + 0.15, z);
    const pr = [x0 + w * 0.3, y0 + d * 0.25, x0 + w * 0.7, y0 + d * 0.7];
    const clad = dim('#b9c3cc');
    box(ctx, pr[0], pr[1], pr[2] - pr[0], pr[3] - pr[1], 9, faceCols(clad), z);
    ribs(ctx, 'y', pr[3], pr[0], pr[2], z, z + 9, faceCols(clad).left, 0.09);
    ribs(ctx, 'x', pr[2], pr[1], pr[3], z, z + 9, faceCols(clad).right, 0.09);
    airCon(ctx, x0 + 0.15, y1 - 0.4, z);
    vent(ctx, x1 - 0.25, y1 - 0.3, z);
    if (spire) return [x0 + w * 0.5, y0 + d * 0.475, z + 9]; // (from the plant room's roof)
    const [ax, ay] = iso(x0 + w * 0.5, y0 + d * 0.45, z + 9);
    ctx.strokeStyle = dim('#5d6470');
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 26); ctx.stroke();
    if (DARK > 0.3 && Math.sin(t * 2.2 + seed) > -0.2) {
      ellipse(ctx, ax, ay - 27, 1.8, 1.8, '#ff4a3a');
      glow(ctx, ax, ay - 27, 10, `rgba(255,60,40,${0.45 * DARK})`);
    }
  } else if (kind === 'brick') {
    stairHouse(ctx, x1 - 0.6, y0 + 0.15, z);
    airCon(ctx, x0 + 0.2, y1 - 0.45, z);
    airCon(ctx, x1 - 0.5, y1 - 0.45, z);
    const [tx, ty] = [x0 + w * 0.35, y0 + d * 0.35];
    ctx.strokeStyle = dim('#4a3a2c');
    ctx.lineWidth = 1.4;
    for (const [lx, ly] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]) line(ctx, [tx + lx, ty + ly, z], [tx + lx, ty + ly, z + 10]);
    const [cx, cy] = iso(tx, ty, z + 10);
    const wood = dim('#7a5a3c');
    rr(ctx, cx - 11, cy - 16, 22, 16, 2, wood);
    ellipse(ctx, cx, cy, 11, 4, faceCols(wood).right);
    ctx.strokeStyle = dim('#3d434e');
    ctx.lineWidth = 1;
    for (const k of [0.3, 0.65]) { ctx.beginPath(); ctx.moveTo(cx - 11, cy - 16 * k); ctx.lineTo(cx + 11, cy - 16 * k); ctx.stroke(); }
    poly(ctx, [[cx - 12, cy - 16], [cx, cy - 25], [cx + 12, cy - 16]], dim('#5a4636'));
    if (spire) return [x0 + w * 0.68, y0 + d * 0.62, z]; // (in front of the tank)
  } else {
    const [T, R, B, L, A] = [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z), iso((x0 + x1) / 2, (y0 + y1) / 2, z + 30)];
    const cu = dim(mix(accent, '#7fb0a4', 0.65)); // (copper gone green, with a hint of the project's colour)
    inkPoly(ctx, [T, R, A], faceCols(cu).top, faceCols(cu).left);
    inkPoly(ctx, [L, T, A], faceCols(cu).top, faceCols(cu).left);
    inkPoly(ctx, [R, B, A], faceCols(cu).right, faceCols(cu).left);
    inkPoly(ctx, [B, L, A], faceCols(cu).left);
    if (spire) return [(x0 + x1) / 2, (y0 + y1) / 2, z + 24]; // (out of the crown's top)
    ctx.strokeStyle = dim('#c9a23c');
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(A[0], A[1] - 14); ctx.stroke();
  }
  return null;
}

/** Where the spire on a headquarters' roof rises from, its roof as drawRoof has it (for its shadow): [gx, gy, z]. */
function spireAt(p) {
  const K = KINDS[kindOf(p.key)] || KINDS.glass;
  const kind = kindOf(p.key);
  const [x0, y0, x1, y1] = [p.ox + HQ[0] + K.inset, p.oy + HQ[1] + K.inset, p.ox + HQ[0] + HQ[2] - K.inset, p.oy + HQ[1] + HQ[3] - K.inset];
  const z = zOf(HQ_STOREYS);
  if (kind === 'glass' || kind === 'modern') return [(x0 + x1) / 2, y0 + (y1 - y0) * 0.475, z + 9];
  if (kind === 'brick') return [x0 + (x1 - x0) * 0.68, y0 + (y1 - y0) * 0.62, z];
  return [(x0 + x1) / 2, (y0 + y1) / 2, z + 24];
}

/**
 * A project's headquarters on its block: low, the same every day, banded and awninged in the project's colour; with
 * an observation spire on its roof once the project's earned it (lot: the world's lotInfo, its all-time agent time).
 * On the grid (power: power.js), after dark, more of its windows are lit, its lobby too, and floodlights up its roof.
 */
function drawBuilding(ctx, p, { t, lot, power = false }) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const kind = kindOf(p.key);
  const seed = hash(p.key || '') % 997;
  const accent = p.roof || '#c0563a';
  const { z, fp } = drawTower(ctx, { x, y, w, d, kind, n: HQ_STOREYS, accent, seed, lit: power ? 0.85 : 0.45, power });
  inkPoly(ctx, [iso(x + w * 0.32, y + d, LOBBY - 1), iso(x + w * 0.68, y + d, LOBBY - 1), iso(x + w * 0.68, y + d + 0.36, LOBBY - 5), iso(x + w * 0.32, y + d + 0.36, LOBBY - 5)], dim(accent)); // (its awning, in its colour)
  ctx.beginPath(); // (and its posts)
  for (const u of [0.34, 0.66]) { ctx.moveTo(...iso(x + w * u, y + d + 0.34, 0)); ctx.lineTo(...iso(x + w * u, y + d + 0.34, LOBBY - 5)); }
  stroke(ctx, dim('#c9ced3'), 1.4);
  const spire = earned(lot?.allTimeMs) >= 4;
  const from = drawRoof(ctx, kind, fp, z, accent, t, seed, spire);
  const top = from ? drawSpire(ctx, ...from, accent, t, seed) : z + 40;
  if (power) floodlight(ctx, fp, z, kind === 'glass' || kind === 'modern' ? 9 : kind === 'brick' ? 24 : 30);
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(x + w / 2, y + d / 2, top);
  return { x0: hx - 100, y0: ty, x1: hx + 100, y1: hy + 30 };
}

/** The headquarters' shadow on its block: long by day, faint at night; and its spire's, if it has one. */
function drawPlotShadow(ctx, p, o) {
  const i = (KINDS[kindOf(p.key)] || KINDS.glass).inset;
  castShadow(ctx, p.ox + HQ[0] + i, p.oy + HQ[1] + i, HQ[2] - 2 * i, HQ[3] - 2 * i, zOf(HQ_STOREYS), 0.3 * (1 - DARK * 0.75));
  if (earned(o?.lot?.allTimeMs) >= 4) spireShadow(ctx, ...spireAt(p));
}

/** The block's sign at the kerb: the project's name and its agent time today. Returns its hit box. */
function drawSign(ctx, p, { label, time }) {
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 22, 60, 280);
  ctx.fillStyle = dim('#5d6470');
  ctx.fillRect(x - w / 2 + 9, y - 24, 2.5, 24);
  ctx.fillRect(x + w / 2 - 11.5, y - 24, 2.5, 24);
  rr(ctx, x - w / 2, y - 43, w, 21, 3, dim('#1f5a45', 0.5));
  ctx.strokeStyle = dim('#f4f1ea', 0.5);
  ctx.lineWidth = 1.2;
  rr(ctx, x - w / 2 + 2, y - 41, w - 4, 17, 2);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = x - (lw + tw) / 2;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = '#f4f1ea';
  ctx.fillText(label, tx, y - 32);
  if (time) {
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(time, tx + lw, y - 31.5);
  }
  ctx.textAlign = 'start';
  return { x0: x - w / 2, y0: y - 45, x1: x + w / 2, y1: y - 20 };
}

export {
  LOBBY, STOREY, LOW, TALL, PEAK, HQ_STOREYS, HQ, KINDS, KIND_NAMES, kindOf, storeysFor, LADDER, sections, zOf, line,
  drawTower, drawFrame, drawCrane, drawRoof, drawPlant, airCon, vent, stairHouse, drawBuilding, drawPlotShadow, drawSign, spireAt, floodlight, lobby,
};
