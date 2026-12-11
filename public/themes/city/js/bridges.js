// The bridges over the river: where a street or a lane crosses it, a steel truss bridge, its deck at the street's
// level, so the traffic keeps its lanes over it (traffic.js knows nothing of it: its lanes just go on); and where the
// railway you've laid goes over it, a rail bridge, its track on a steel deck between low plate girders. The boats go
// under them. A truss bridge has a lantern on each girder, lit after dark, and its light in the water.
//
// The world draws what's below the ground's level each frame, under everything that stands (its drawLow): the
// river's ripples, the lanterns' light in it, the boats, and over them the bridges' decks, the track on the rail
// bridges, and the falls. The girders stand among the rest (parkItems), each at its depth, the cars on a deck between
// its far girder and its near one.
import { iso, poly, glow, quadOnY } from '../../../draw.js';
import { stroke, inkOf, lineWidth } from '../../../fieldguide/ink.js';
import { DARK } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { crossingsIn, waterAt, mouthOf, riverIn, viewOf, inView, rowsIn, drawRipples, drawFalls, DIP } from './river.js';
import { laneAt } from './country.js';
import { lines, laySquares, trackV } from './rail.js';
import { drawBoats } from './boats.js';
import { onWear } from '../../../townflow/wear.js';

const H = 19;          // (a truss's height over its deck: over a bus, and some)
const PANELS = 4;
const OVER = 0.12;     // (how far a deck reaches past the water onto the street either side)
const STEEL = '#55806c';
const DECK = '#4c5059'; // (a street's, over the water; a lane's is its tarmac)
const TARMAC = '#5d5f63';
const FASCIA = '#4a5d55';
const PLATE = '#5d6b78'; // (a rail bridge's girders)
const LAMP = '#ffe2a0';

let MAP = null; // (the map's edges: the world's bounds, as backdropKey last saw them)
let VIEW = null; // (what's on the screen, in the map's pixels, with a margin: [x0, y0, x1, y1], or null for all of it)
/** The map's edges, and what of it's on the screen, each frame (backdropKey). */
function seeBridges(w) {
  MAP = w?.bounds || MAP;
  VIEW = w?.screenToWorld && w.W ? [...w.screenToWorld(-120, -160), ...w.screenToWorld(w.W + 120, w.H + 160)] : null;
}

let BRIDGES = null; // (as of the map's last laying: its bounds are new each time, and the land with them)
/**
 * The truss bridges in map b: each { k, xa, xb (its deck's ends, along x), y0, y1 (its sides), lane (a country lane's)
 * }.
 */
function bridgesIn(b) {
  if (BRIDGES?.b === b) return BRIDGES.list;
  const list = crossingsIn(b).map(({ k, y, x }) => ({ k, xa: x - OVER, xb: x + 2 + OVER, y0: y, y1: y + 2, x, lane: laneAt(x, y) }));
  BRIDGES = { b, list };
  return list;
}

let SPANS = null; // (the rail bridges, as of the track's last laying: { v, key, list })
/**
 * The rail bridges: each run of track over the water along a row, { y, x0, x1 (its first and last squares), squares }.
 */
function railSpans() {
  const key = `${trackV()}|${MAP?.minY},${MAP?.maxY}`;
  if (SPANS?.key === key) return SPANS.list;
  const list = [];
  for (const line of lines()) {
    const wet = line.squares.filter(([x, y]) => waterAt(x, y)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const sq of wet) {
      const last = list[list.length - 1];
      if (last && last.y === sq[1] && last.x1 === sq[0] - 1) { last.x1 = sq[0]; last.squares.push(sq); }
      else list.push({ y: sq[1], x0: sq[0], x1: sq[0], squares: [sq] });
    }
  }
  SPANS = { key, list };
  return list;
}

/**
 * A truss bridge's deck: its road over the water (a street's markings down it), and its edge toward you, the steel
 * under it.
 */
function drawDeck(ctx, B) {
  const { xa, xb, y0, y1, x, lane } = B;
  quadOnY(ctx, y1, xa, xb, -5, 0, dim(FASCIA));
  poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], dim(lane ? TARMAC : DECK));
  const strips = new Path2D(); // (a walkway either side, by its girders)
  for (const [a, c] of [[y0, y0 + 0.16], [y1 - 0.16, y1]]) [iso(xa, a), iso(xb, a), iso(xb, c), iso(xa, c)].forEach(([px, py], i) => strips[i ? 'lineTo' : 'moveTo'](px, py));
  ctx.fillStyle = dim('#8d9097');
  ctx.fill(strips);
  if (!lane) { // (its centre line, dashed, as the street's)
    const p = new Path2D();
    for (const sx of [x, x + 1]) [iso(sx + 0.2, y0 + 0.97), iso(sx + 0.8, y0 + 0.97), iso(sx + 0.8, y0 + 1.03), iso(sx + 0.2, y0 + 1.03)].forEach(([px, py], i) => p[i ? 'lineTo' : 'moveTo'](px, py));
    ctx.fillStyle = dim('#f4f2ea', 0.6);
    ctx.fill(p);
  }
}

/** A truss: its chords, its end posts and its web, as beams in the plane at yg along its deck, from xa to xb. */
function truss(ctx, xa, xb, yg) {
  const e = (xb - xa) / PANELS;
  const bot = (i) => iso(xa + i * e, yg, 1);
  const top = (i) => iso(xa + i * e, yg, H);
  const p = new Path2D();
  const seg = (a, b) => { p.moveTo(...a); p.lineTo(...b); };
  seg(bot(0), bot(PANELS));
  seg(top(1), top(PANELS - 1));
  seg(bot(0), top(1));
  seg(bot(PANELS), top(PANELS - 1));
  for (let i = 1; i < PANELS; i++) seg(top(i), bot(i));
  for (let i = 1; i < PANELS / 2; i++) seg(top(i), bot(i + 1));
  for (let i = PANELS / 2 + 1; i < PANELS; i++) seg(top(i), bot(i - 1));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const col = dim(STEEL);
  ctx.strokeStyle = inkOf(col);
  ctx.lineWidth = 2.2 + 2 * lineWidth(0.6);
  ctx.stroke(p);
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.stroke(p);
  ctx.restore();
}
/** A lantern on a truss's top chord, at its middle: lit after dark. */
function lantern(ctx, x, y) {
  const [lx, ly] = iso(x, y, H + 3.5);
  const lit = DARK > 0.3;
  ctx.fillStyle = dim('#2f3338');
  ctx.fillRect(lx - 1.6, ly - 1, 3.2, 4.6);
  ctx.fillStyle = lit ? LAMP : dim('#d8d4c6');
  ctx.fillRect(lx - 1.1, ly + 0.2, 2.2, 2.6);
  if (lit) glow(ctx, lx, ly + 1.5, 20, `rgba(255,226,160,${0.45 * DARK})`);
}
/** Its far girder: behind the traffic on its deck. */
function drawFar(ctx, B) {
  truss(ctx, B.xa, B.xb, B.y0 + 0.06);
  lantern(ctx, (B.xa + B.xb) / 2, B.y0 + 0.06);
}
/** Its near girder, and the bracing across its top from the far one: in front of the traffic on it. */
function drawNear(ctx, B) {
  const { xa, xb, y0, y1 } = B;
  const e = (xb - xa) / PANELS;
  const [f, n] = [y0 + 0.06, y1 - 0.06];
  const p = new Path2D();
  for (let i = 1; i < PANELS; i++) { p.moveTo(...iso(xa + i * e, f, H)); p.lineTo(...iso(xa + i * e, n, H)); }
  for (let i = 1; i < PANELS - 1; i++) { // (crossed, between)
    p.moveTo(...iso(xa + i * e, f, H)); p.lineTo(...iso(xa + (i + 1) * e, n, H));
    p.moveTo(...iso(xa + i * e, n, H)); p.lineTo(...iso(xa + (i + 1) * e, f, H));
  }
  for (const [x0, x1] of [[xa, xa + e], [xb, xb - e]]) { // (a portal strut across each end, between its end posts)
    const x = x0 + (x1 - x0) * 0.72;
    p.moveTo(...iso(x, f, H * 0.72));
    p.lineTo(...iso(x, n, H * 0.72));
  }
  ctx.save();
  ctx.lineCap = 'round';
  const col = dim(STEEL);
  ctx.strokeStyle = inkOf(col);
  ctx.lineWidth = 1.4 + 2 * lineWidth(0.5);
  ctx.stroke(p);
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.4;
  ctx.stroke(p);
  ctx.restore();
  truss(ctx, xa, xb, n);
  lantern(ctx, (xa + xb) / 2, n);
}

/**
 * A rail bridge's deck: a steel plate under the track, its girder's deep face toward you; then its track, laid on it.
 */
function drawRailDeck(ctx, S) {
  const [xa, xb, y] = [S.x0 - 0.05, S.x1 + 1.05, S.y];
  quadOnY(ctx, y + 0.92, xa, xb, -7, 0, dim(PLATE));
  const ribs = new Path2D();
  for (let x = xa + 0.2; x < xb - 0.1; x += 0.25) { ribs.moveTo(...iso(x, y + 0.92, -6.5)); ribs.lineTo(...iso(x, y + 0.92, -0.5)); }
  ctx.strokeStyle = inkOf(dim(PLATE));
  ctx.lineWidth = lineWidth(0.6);
  ctx.stroke(ribs);
  poly(ctx, [iso(xa, y + 0.08), iso(xb, y + 0.08), iso(xb, y + 0.92), iso(xa, y + 0.92)], dim('#7b8590'));
  laySquares(ctx, S.squares);
}
/** One of its plate girders, low, either side of the track: at yg along it, its face toward you. */
function drawPlate(ctx, S, yg) {
  const [xa, xb] = [S.x0 - 0.05, S.x1 + 1.05];
  const col = dim(PLATE);
  ctx.beginPath();
  [iso(xa, yg, 0), iso(xb, yg, 0), iso(xb, yg, 6), iso(xa, yg, 6)].forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
  ctx.closePath();
  ctx.fillStyle = col;
  ctx.fill();
  stroke(ctx, col, 0.8);
  ctx.beginPath(); // (its stiffeners, and its top flange catching the light)
  for (let x = xa + 0.25; x < xb - 0.1; x += 0.25) { ctx.moveTo(...iso(x, yg, 0.5)); ctx.lineTo(...iso(x, yg, 5.5)); }
  stroke(ctx, col, 0.5);
  ctx.beginPath();
  ctx.moveTo(...iso(xa, yg, 6));
  ctx.lineTo(...iso(xb, yg, 6));
  ctx.strokeStyle = dim('#a9b4bf');
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * The lanterns' light in the water, after dark: under each near girder's (where its reflection is, straight below it
 * on the screen), a soft column of it, broken by the ripples into a few bright flecks that shiver.
 */
function drawGlints(ctx, t, list) {
  if (DARK < 0.3) return;
  ctx.save();
  for (const B of list) {
    const [lx, ly] = iso((B.xa + B.xb) / 2, B.y1 - 0.06, -(H + 3.5) - 2 * DIP);
    glow(ctx, lx, ly, 7, `rgba(255,222,150,${0.4 * DARK})`, 2.2);
    ctx.fillStyle = `rgba(255,236,190,${0.7 * DARK})`;
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.9 + i / 4 + B.k * 0.37) % 1; // (each fleck drifting down the column, and gone)
      const w = (2.6 - Math.abs(k - 0.5) * 3) * (0.7 + 0.3 * Math.sin(t * 4.3 + i * 2.1));
      if (w > 0.2) ctx.fillRect(lx - w + Math.sin(t * 2.2 + i * 1.3) * 0.9, ly - 9 + k * 18, w * 2, 1);
    }
  }
  ctx.restore();
}

/**
 * What's below the ground's level, each frame (the world's drawLow), on to time t with busy agents at work: the
 * river's ripples, the lanterns' light in it, the boats; then over them the bridges' decks and the track on the
 * rail bridges; and the falls' white water.
 */
// what the bridges and boats look like: City's, unless a sheet on City's river wears its own (useBridges)
const CITY_STYLE = { glints: (ctx, t, list) => drawGlints(ctx, t, list), boats: (...a) => drawBoats(...a), deck: (ctx, B) => drawDeck(ctx, B),
  far: (ctx, B) => drawFar(ctx, B), near: (ctx, B) => drawNear(ctx, B) };
let STYLE = CITY_STYLE;
/** A sheet's bridges and boats (any of glints, boats, deck, far, near; the rest City's), or City's again (none). */
const useBridges = (style = null) => { STYLE = style ? { ...CITY_STYLE, ...style } : CITY_STYLE; };

function drawLow(ctx, t, busy) {
  if (!MAP) return;
  const v = viewOf(ctx);
  const rows = rowsIn(MAP, v);
  const list = bridgesIn(MAP).filter((B) => inView(v, (B.xa + B.xb) / 2, B.y0 + 1));
  drawRipples(ctx, t, rows);
  STYLE.glints(ctx, t, list);
  if (riverIn(MAP)) STYLE.boats(ctx, t, MAP, busy, v, inView); // (on, on the screen or not: only those on it drawn)
  for (const B of list) STYLE.deck(ctx, B);
  for (const S of railSpans()) if (inView(v, (S.x0 + S.x1) / 2 + 0.5, S.y + 0.5)) drawRailDeck(ctx, S);
  drawFalls(ctx, t, mouthOf(MAP), v);
}

/**
 * The girders, for the world to draw among the rest (the theme's parkItems): each a truss's two, a rail bridge's two
 * plates; those on the screen.
 */
function bridgeItems() {
  if (!MAP) return [];
  const out = [];
  for (const B of bridgesIn(MAP)) {
    if (!inView(VIEW, (B.xa + B.xb) / 2, B.y0 + 1)) continue;
    out.push({ d: B.xa + B.y0, draw: (ctx) => { STYLE.far(ctx, B); return null; } });
    out.push({ d: B.xb + B.y1, draw: (ctx) => { STYLE.near(ctx, B); return null; } });
  }
  for (const S of railSpans()) {
    if (!inView(VIEW, (S.x0 + S.x1) / 2 + 0.5, S.y + 0.5)) continue;
    out.push({ d: S.x0 + S.y + 0.1, draw: (ctx) => { drawPlate(ctx, S, S.y + 0.1); return null; } });
    out.push({ d: S.x1 + 1 + S.y + 0.9, draw: (ctx) => { drawPlate(ctx, S, S.y + 0.9); return null; } });
  }
  return out;
}

export { H, OVER, useBridges, seeBridges, bridgesIn, railSpans, drawDeck, drawLow, bridgeItems };

onWear(() => { MAP = VIEW = BRIDGES = SPANS = null; }); // (worn again: the bridges worked out afresh)
