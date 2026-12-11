// The gate (PARK.md: The gate): the park's way in, and the avenue from it to the square.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, ellipse, poly } from '../../../draw.js';
import { dim, lit } from '../../../fieldguide/dim.js';
import { BOUNDS, GROUND, GROUND_GEN } from './map.js';
import { S, sprite } from './sprites.js';
import { overlaps } from './placement.js';
import { itemBox, ITEMS_V, wall, HIDE_ITEMS } from './items.js';
import { RAIL_R, TRAIN_CARS, CAR_GAP, railway, railBands, trainAt } from './railway.js';
import { tileKey, index, walkSquares, walkOpen } from './walkways.js';
import { NOW } from './tick.js';
import { dirOf } from './agents.js';
import { CROWD_MAX, CROWDS, rng, inside, GUEST_COLORS } from './crowd.js';
import { Heap } from './ways.js';
import { TRAVEL, pathTo, byFountain } from './visitors.js';
import { BOUND_D } from './boundary.js';
import { drawCarry } from './carry.js';
import { RAIN, umbrella } from './rain.js';
import { pool } from './night.js';
import { fieldGuide } from './art.js';
import { drawGuestFigure, guestPoints, turnedAway } from './people.js';

// ---------- the gate: the park's way in, and the avenue from it to the square (PARK.md: The gate) ----------
//
// The gate (3 squares across) stands by the middle of the map's front-left edge (+y), on its rim, in
// the park's wall (PARK.md: The wall), which runs up to its towers either side; or the nearest place along it that's
// clear. An avenue of brick paving runs in from it to the square: straight in (over the line at a level crossing, on
// the line's straight, and a way past it), then the shortest way round the areas, the chats' rides and what you've
// built that turns the fewest times (layGate). Both are laid again when
// what they're laid round changes (the map's edges, its ground, what you've built, the line), and nothing can be
// built on them or the gate. A trickle of guests comes in from the edge, through the gate and on to an area by the
// square and its fountain (stepGate); some of the guests going home leave the same way. They wait at the crossing
// while the train goes over (crossingShut).
const GATE_TURN = 4;           // what a turn costs the avenue, in squares: it'll go a few further to turn less
const GATE_IN = 3;             // squares straight in from the gate (or from the line, if it crosses it) before it may turn
const GATE_TRIES = 14;         // places along the edge to try, nearest the middle first
const ARRIVE_EVERY = [8, 20];  // seconds between guests coming in at the gate
const BY_GATE = 0.5;           // of the guests going home, how many leave by the gate (the rest at their area's door)
const AVENUE_TONES = ['#c08a6a', '#b87f60', '#c79474']; // (a warm brick, the park's own: not your walkways' stone)
const SHUT_AHEAD = 4;          // tiles the train is off the crossing, coming, when its lights start
let GATE = null;               // the gate and its avenue as laid (gateway), with what they were laid from
let GATE_T = null;             // when the next guest comes in at the gate (NOW's clock)
const GATE_RAND = rng(hash('gate'));

/**
 * The gate and its avenue, laid for map edges B, ground (x, y) -> its kind (the world's squares), the line rail (or
 * null) and blocked(x, y) (something of yours there): { at: [x, y] (its middle square, on the rim), edge (the edge's
 * row: the gate's), squares (the avenue's, from the gate in), cross ([x, y]: the square where the avenue crosses the
 * line, or null), s (that point's way along the line), lamps ([[x, y]]: along it) }; or null, if there's nowhere it'll
 * go.
 */
function layGate(B, ground, rail, blocked) {
  const edge = B.maxY;
  const mid = Math.floor((B.minX + B.maxX) / 2);
  const railY = rail ? Math.floor(rail.y1) : null; // (the line's front-left straight, along a row)
  const y = edge; // the gate's row: the rim's, in the wall
  const stop = Math.min(y, railY ?? Infinity) - GATE_IN; // (straight in from it, and over the line a way, if it's there)
  // where it may stand: in from the corners, and where it crosses the line, on its straight, clear of its curves
  const lo = Math.max(B.minX + 2, rail ? Math.ceil(rail.x0 + RAIL_R + 0.5) : -Infinity);
  const hi = Math.min(B.maxX - 2, rail ? Math.floor(rail.x1 - RAIL_R - 1.5) : Infinity);
  const open = (x, yy) => { const g = ground(x, yy); return (g === 'grass' || g === 'path' || g === 'plaza') && !blocked(x, yy); };
  const onLine = (x, yy) => !!rail && railBands(rail, 0.8).some((b) => x + 0.5 >= b[0] && x + 0.5 <= b[2] && yy + 0.5 >= b[1] && yy + 0.5 <= b[3]);
  // a chat's ride's front, the row before its deck, where its queue stands: kept clear too
  const front = (x, yy) => ground(x, yy - 1) === 'deck' && ground(x, yy) !== 'deck';
  for (let k = 0, tried = 0; k < 2 * GATE_TRIES && tried < 3; k++) {
    const x = mid + (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    if (x < lo || x > hi) continue;
    // the gate, and the way straight in from it (over the line)
    if (![x - 1, x, x + 1].every((gx) => open(gx, y))) continue;
    const lead = [];
    for (let yy = y - 1; yy >= stop; yy--) lead.push([x, yy]);
    if (!lead.every(([a, b]) => open(a, b) && !front(a, b))) continue;
    tried++;
    const way = avenueFrom(B, [x, stop], (a, b) => open(a, b) && !onLine(a, b) && !front(a, b) && b < stop + 1, ground);
    if (!way) continue;
    const squares = [...lead, ...way.slice(1)];
    const cross = railY != null ? [x, railY] : null;
    let s = null;
    if (cross) { const g = rail.segs[4]; s = g.s + (g.a[0] - (x + 0.5)); }
    const on = new Set(squares.map(([a, b]) => `${a},${b}`));
    const lampOk = (a, b) => open(a, b) && !onLine(a, b) && ground(a, b) === 'grass' && !on.has(`${a},${b}`) && Math.abs(b - y) > 1;
    return { at: [x, y], edge, squares, cross, s, lamps: avenueLamps([...lead, ...way.slice(1)], lampOk, cross) };
  }
  return null;
}

/**
 * The avenue's way from square a (heading in, -y) to the square (the plaza): the cheapest over the squares go(x, y)
 * lets it on, a square a step and a turn GATE_TURN more (A*, the way it's heading part of where it is). Its squares,
 * a first, the first of the plaza's last; or null.
 */
function avenueFrom(B, a, go, ground) {
  const w = B.maxX - B.minX + 1;
  const h = B.maxY - B.minY + 1;
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const id = (x, y, d) => ((y - B.minY) * w + (x - B.minX)) * 4 + d;
  const cost = new Float64Array(w * h * 4).fill(Infinity);
  const from = new Int32Array(w * h * 4).fill(-1);
  const est = (x, y) => Math.max(0, -2 - x, x - 2) + Math.max(0, -2 - y, y - 2); // (to the plaza, -2..2 each way)
  const heap = new Heap();
  const s0 = id(a[0], a[1], 0);
  cost[s0] = 0;
  heap.push(est(a[0], a[1]), s0);
  while (heap.size) {
    const s = heap.pop();
    const d = s & 3;
    const sq = s >> 2;
    const x = (sq % w) + B.minX;
    const y = Math.floor(sq / w) + B.minY;
    if (ground(x, y) === 'plaza') {
      const out = [];
      for (let t = s; t >= 0; t = from[t]) { const q = t >> 2; out.push([(q % w) + B.minX, Math.floor(q / w) + B.minY]); }
      return out.reverse();
    }
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (d + 2) % 4) continue; // (never back the way it came)
      const nx = x + DIRS[nd][0];
      const ny = y + DIRS[nd][1];
      if (nx < B.minX || nx > B.maxX || ny < B.minY || ny > B.maxY || !go(nx, ny)) continue;
      const c = cost[s] + 1 + (nd === d ? 0 : GATE_TURN);
      const n = id(nx, ny, nd);
      if (c >= cost[n]) continue;
      cost[n] = c;
      from[n] = s;
      heap.push(c + est(nx, ny), n);
    }
  }
  return null;
}

/** Lamps along the avenue's squares: every fourth, on its sides in turn, on the grass beside it (ok), not at a turn. */
function avenueLamps(squares, ok, cross) {
  const lamps = [];
  for (let i = 2, side = 1; i < squares.length - 2; i += 4, side = -side) {
    const [x, y] = squares[i];
    const [px, py] = squares[i - 1];
    const [nx, ny] = squares[i + 1];
    if (nx - x !== x - px || ny - y !== y - py) continue; // (a turn)
    if (cross && Math.abs(y - cross[1]) <= 1 && x === cross[0]) continue; // (the crossing's signs are there)
    const [dx, dy] = [nx - x, ny - y];
    const [sx, sy] = [-dy * side, dx * side]; // (beside it)
    if (!ok(x + sx, y + sy)) continue;
    lamps.push([x + 0.5 + sx * 0.62, y + 0.5 + sy * 0.62]);
  }
  return lamps;
}

/** The gate and its avenue as they're laid now (laying them again if what they're laid round has changed), or null. */
function gateway() {
  if (!BOUNDS || !GROUND) return null;
  const rail = railway();
  // (looked at for every tree, every frame: what it's laid from, by which of each it is, not by a key made each time)
  if (GATE?.b !== BOUNDS || GATE.gen !== GROUND_GEN || GATE.v !== ITEMS_V || GATE.rail !== rail || GATE.ground !== GROUND) {
    // (what's in the way: everything you've built but your walkways, which it runs over)
    const boxes = index().others.map(([, it]) => itemBox(it));
    const blocked = (x, y) => boxes.some((b) => overlaps([x, y, x + 1, y + 1], b));
    const g = layGate(BOUNDS, (x, y) => GROUND.get(`${x},${y}`), rail, blocked);
    const set = new Set();
    if (g) for (const [x, y] of g.squares) set.add(tileKey(x, y));
    // (the backdrop's key: the same while the avenue is, whatever else changed in what it's laid from)
    const sig = g ? hash(`${g.at}|${g.squares.join(';')}`) : 0;
    GATE = { b: BOUNDS, gen: GROUND_GEN, v: ITEMS_V, rail, ground: GROUND, sig, set, ...(g || {}) };
  }
  return GATE.at ? GATE : null;
}
/** The squares the gate stands on: [x0, y0, x1, y1]. */
const gateBox = (G) => [G.at[0] - 1, G.at[1], G.at[0] + 2, G.at[1] + 1];
/** What of the gate and its avenue is on box (tiles): 'gate', 'avenue' or null. */
function onGate(box) {
  const G = gateway();
  if (!G) return null;
  if (overlaps(box, gateBox(G))) return 'gate';
  for (let x = Math.floor(box[0]); x < Math.ceil(box[2]); x++) {
    for (let y = Math.floor(box[1]); y < Math.ceil(box[3]); y++) if (G.set.has(tileKey(x, y)) && overlaps(box, [x, y, x + 1, y + 1])) return 'avenue';
  }
  return null;
}
const GATE_WHY = { gate: "That's the park's gate", avenue: "That's the avenue to the gate" };
/** The gate's depth among what's drawn: with the wall's front (boundaryOf), by its middle. */
const gateDepth = (gx, gy) => BOUND_D + gx + gy + 1;
/** Whether a wild tree, a bush or a lamp of the world's at (gx, gy) is on the gate, its avenue or a lamp of its (it gives way). */
function byGate(gx, gy) {
  const G = GATE?.at ? GATE : null; // (as laid this frame: backdropKey lays it first, and this is asked of every tree)
  if (!G) return false;
  const [x, y] = [Math.floor(gx), Math.floor(gy)];
  return G.set.has(tileKey(x, y)) || inside([G.at[0] - 1.2, G.at[1] - 0.2, G.at[0] + 2.2, G.at[1] + 1.2], gx, gy)
    || G.lamps.some(([lx, ly]) => Math.abs(lx - gx) < 0.6 && Math.abs(ly - gy) < 0.6);
}

/** The avenue, laid on the ground (its squares that aren't the park's paving already), and the crossing's boards. */
function drawAvenue(ctx, visible) {
  const G = gateway();
  if (!G) return;
  const mine = G.squares.filter(([x, y]) => { const t = GROUND.get(`${x},${y}`); return t !== 'path' && t !== 'plaza' && visible(...iso(x + 0.5, y + 0.5)); });
  walkSquares(ctx, mine, (x, y) => G.set.has(tileKey(x, y)) || walkOpen(x, y) || y > G.edge || (x >= G.at[0] - 1 && x <= G.at[0] + 1 && y === G.at[1]), AVENUE_TONES);
}
/** Where the avenue crosses the line: boards across it, between the rails and either side, over the sleepers. */
function drawCrossing(ctx, G, rail) {
  if (!G.cross || !rail) return;
  const [x] = G.cross;
  const y1 = rail.y1;
  ctx.save();
  for (const [a, b] of [[-0.42, -0.21], [-0.13, 0.13], [0.21, 0.42]]) {
    poly(ctx, [iso(x + 0.04, y1 + a), iso(x + 0.96, y1 + a), iso(x + 0.96, y1 + b), iso(x + 0.04, y1 + b)], '#8a6a44');
    ctx.strokeStyle = 'rgba(60,40,20,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const u of [0.35, 0.65]) { const [p, q] = iso(x + u, y1 + a); const [r, s] = iso(x + u, y1 + b); ctx.moveTo(p, q); ctx.lineTo(r, s); }
    ctx.stroke();
  }
  ctx.restore();
}

/** Whether the crossing is shut: the train on it, or coming up to it (SHUT_AHEAD), at t (seconds, the day's). */
function crossingShut(G, rail, t = wall() / 1000) {
  if (!G?.cross || !rail) return false;
  const at = trainAt(rail, t);
  const ahead = (((G.s - at.s) % rail.length) + rail.length) % rail.length; // (how far on the crossing is)
  const behind = rail.length - ahead;
  return (at.moving && ahead < SHUT_AHEAD) || ahead < 0.6 || behind < (TRAIN_CARS - 1) * CAR_GAP + 0.8;
}

/** A crossing's sign by the line: a post, a cross of white boards edged in red, two lamps flashing while it's shut. */
function crossbuck(ctx, gx, gy, shut, t) {
  const [x, y] = iso(gx, gy);
  ellipse(ctx, x, y, 3, 1.3, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = dim('#3c3c40');
  ctx.fillRect(Math.round(x) - 1, Math.round(y) - 30, 2, 30);
  ctx.fillRect(Math.round(x) - 6, Math.round(y) - 16, 12, 2);
  for (const k of [-1, 1]) {
    const on = shut && (Math.floor(t * 2.5) + (k > 0 ? 1 : 0)) % 2 === 0;
    ctx.fillStyle = on ? lit('#ff4430') : dim('#5c1e18'); // (its lamp, lit after dark)
    ctx.beginPath();
    ctx.arc(Math.round(x) + 5 * k, Math.round(y) - 13, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (on) pool(ctx, x + 5 * k, y - 13, 'signal');
  }
  for (const [w, col] of [[4, '#b8322a'], [2.2, '#f4f1ea']]) {
    ctx.strokeStyle = dim(col);
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 37); ctx.lineTo(x + 7, y - 27);
    ctx.moveTo(x - 7, y - 27); ctx.lineTo(x + 7, y - 37);
    ctx.stroke();
  }
}

/** The gate, its avenue's lamps and the crossing's signs, for the world to draw among the rest. */
function gateDrawables() {
  const G = gateway();
  if (!G || !S.meta?.gate) return [];
  const [gx, gy] = G.at;
  const out = [{ d: gateDepth(gx, gy), draw: (ctx, t) => {
    const [x, y] = iso(gx + 0.5, gy + 0.5);
    sprite(ctx, 'gate', Math.floor(t * (S.meta.gate.fps || 6)) % (S.meta.gate.run || 12), x, y);
    pool(ctx, x, y + 4, 'lamp', 1.2);
    return null;
  } }];
  for (const [lx, ly] of G.lamps) {
    out.push({ d: lx + ly, draw: (ctx) => { const [x, y] = iso(lx, ly); sprite(ctx, 'lamp', 'lit0', x, y); pool(ctx, x, y, 'lamp'); return null; } });
  }
  const rail = HIDE_ITEMS ? null : railway();
  if (G.cross && rail) {
    const [cx, cy] = G.cross;
    for (const [bx, by] of [[cx - 0.2, cy + 1.25], [cx + 1.2, cy - 0.25]]) { // (either side of the line, either side of the way)
      out.push({ d: bx + by, draw: (ctx) => { crossbuck(ctx, bx, by, crossingShut(G, rail), wall() / 1000); return null; } });
    }
  }
  return out;
}

/** The way through the gate and along the avenue to the square: each square's middle, the gate's first. */
const gateWay = (G) => [[G.at[0] + 0.5, G.at[1] + 0.5], ...G.squares.map(([a, b]) => [a + 0.5, b + 0.5])];
/** The way in from the map's edge (G) through the gate to door, by the avenue, the square and its fountain: points. */
function gateRoute(G, door, rand) {
  const way = gateWay(G);
  return byFountain(way[way.length - 1], way, pathTo(door), door, rand);
}
/** And out: from door, by the square and its fountain, down the avenue, through the gate and off the map's edge. */
function gateHome(G, door, rand) {
  const way = gateWay(G).reverse();
  return byFountain(door, pathTo(door).reverse(), way, [G.at[0] + 0.5 + (rand() - 0.5) * 0.5, G.edge + 0.9], rand);
}

/**
 * The gate a step on: now and then (ARRIVE_EVERY), a guest comes in through it, off to one of the areas being drawn
 * with room for it (the busier, the likelier: a share for each of its rides), along the avenue (gateRoute).
 */
function stepGate() {
  const G = gateway();
  if (!G) return;
  if (GATE_T == null || GATE_T > NOW + ARRIVE_EVERY[1]) GATE_T = NOW + 2; // (a page just opened, or a clock gone back)
  if (NOW < GATE_T) return;
  GATE_T = NOW + ARRIVE_EVERY[0] + GATE_RAND() * (ARRIVE_EVERY[1] - ARRIVE_EVERY[0]);
  const open = [...CROWDS.values()].filter((c) => c.A && NOW - c.t < 5 && c.guests.length < CROWD_MAX - 10);
  if (!open.length) return;
  let r = GATE_RAND() * open.reduce((n, c) => n + 1 + c.A.rides.length, 0);
  const c = open.find((o) => (r -= 1 + o.A.rides.length) < 0) || open[open.length - 1];
  const [x] = G.at;
  TRAVEL.push({ x: x + 0.5 + (GATE_RAND() - 0.5) * 0.5, y: G.edge + 0.9, to: c.key, color: GUEST_COLORS[Math.floor(GATE_RAND() * GUEST_COLORS.length)],
    sp: 0.5 + GATE_RAND() * 0.3, ph: GATE_RAND() * 4, hx: 0, hy: -1, route: gateRoute(G, c.A.door, GATE_RAND), i: 0, until: 0 });
}

/**
 * A guest (or a visitor) where it is: its shadow and its figure, walking or standing (under Field guide, the Figure:
 * people.js, what it carries and its umbrella at its hands and head).
 */
function drawGuest(ctx, g, moving = g.moving) {
  const [x, y] = iso(g.x, g.y);
  if (fieldGuide() && offScreen(ctx, x, y)) return; // (the world draws every guest in the park, each frame)
  ellipse(ctx, x, y, 5, 2, 'rgba(0,0,0,0.22)');
  if (fieldGuide()) {
    if (g.holding && turnedAway(g)) drawCarry(ctx, g, x, y, null, moving, 'hand', guestPoints(g, x, y, moving)); // (behind it)
    const at = drawGuestFigure(ctx, g, x, y, moving);
    if (g.holding) drawCarry(ctx, g, x, y, null, moving, at.away ? 'over' : 'all', at);
    if (RAIN > 0.2) umbrella(ctx, g, x, y, null, moving, at);
    return;
  }
  const dir = dirOf([g.hx, g.hy]);
  const away = dir === 1 || dir === 2; // (its back to you: what's in its hand, behind it)
  if (g.holding && away) drawCarry(ctx, g, x, y, dir, moving, 'hand');
  sprite(ctx, 'guest', moving ? `walk${dir}_${Math.floor(g.ph) % 4}` : `stand${dir}`, x, y, g.color);
  if (g.holding) drawCarry(ctx, g, x, y, dir, moving, away ? 'over' : 'all');
  if (RAIN > 0.2) umbrella(ctx, g, x, y, dir, moving);
}

/** Whether a guest with its feet at (x, y) on the map is off the canvas, all of it (its balloon, its umbrella too). */
function offScreen(ctx, x, y) {
  const m = ctx.getTransform?.();
  const c = ctx.canvas;
  if (!m || !c) return false;
  const sx = x * m.a + y * m.c + m.e, sy = x * m.b + y * m.d + m.f, k = Math.hypot(m.a, m.b);
  return sx < -24 * k || sx > c.width + 24 * k || sy < -12 * k || sy > c.height + 48 * k;
}

// (set from the other modules: what's imported can't be assigned to)
const setGate = (v) => (GATE = v);
const setGateT = (v) => (GATE_T = v);

export { GATE_IN, BY_GATE, SHUT_AHEAD, GATE, GATE_RAND, layGate, gateway, onGate, GATE_WHY, gateDepth, byGate,
  drawAvenue, drawCrossing, crossingShut, gateDrawables, gateRoute, gateHome, stepGate, drawGuest, setGate, setGateT };
