// The crowd (PARK.md: The crowd): each area's guests, where they go and what they do there.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { clamp } from '../../../draw.js';
import { rideAt, stallOpen, buildings } from './buildings.js';
import { overlaps } from './placement.js';
import { SCENERY, isRideKind, sizeOf, itemBox, ITEMS_V, ownStep, HIDE_ITEMS } from './items.js';
import { trainStep } from './railway.js';
import { PAVED_PACE, tileKey, keyTile, index, paved } from './walkways.js';
import { NOW } from './tick.js';
import { rideMeta, ENTS } from './rides.js';
import { routeFor } from './ways.js';
import { VISIT_AFTER, VISIT_CHANCE, BY_FOUNTAIN, TRAVEL, linkTo, arrive, elsewhere, visitRoute } from './visitors.js';
import { BY_GATE, GATE_RAND, gateway, gateHome } from './gate.js';
import { CARRY, carryOn } from './carry.js';

// ---------- the crowd ----------

// Each area has a crowd of guests (PARK.md: the crowd), every one steering each frame by boids (apart from those too
// close, along with those near, toward the middle of them) plus toward where it's going and away from what it can't
// walk on (the rides' decks and their arcades, the kiosk). A ride whose turn ends lets its riders off at its exit into
// the crowd, and they set off together; a ride that wants a load calls the nearest guests to queue at its entrance and
// board, and when the crowd can't spare them more walk in at the area's entrance (its corner nearest the square).
const AREA = 10; // an area's yard, in tiles (the world's PLOT)
const CROWD_MAX = 60; // guests an area holds before the oldest go home
// (what the guests wear: one each, picked at random)
const GUEST_COLORS = ['#e0623e', '#3f6fd8', '#2aa39a', '#9a4fd0', '#e6b422', '#d0507a', '#4aa84a', '#f6f0e2'];
const SEP = 0.35; // neighbours within, in tiles: separation, alignment, cohesion; and how near a wall is felt
const ALI = 1.0;
const COH = 1.4;
const WALL = 0.4;
const W_SEP = 1.6; // and how much each counts
const W_ALI = 0.6;
const W_COH = 0.4;
const W_GOAL = 1.0;
const W_WALL = 2.0;
const TURN = 4; // radians a second, at most
const CELL = 1.5; // the spatial hash's cells (at least COH, so a guest's neighbours are all in the 3 x 3 round its own)
const GAP = 0.25; // between guests in a queue
const ROW = 8; // queued guests to a row, before the line doubles back
const STAY = [480, 1200]; // seconds a guest stays before it goes home
const STRIDE = 10; // walk frames to a tile
const FACE = { 1: [1, 0], 2: [0, -1], 3: [-1, 0] }; // a stall's counter, by its facing
const CROWDS = new Map(); // by area key

/** A small seeded random number source (mulberry32), so an area's crowd comes out the same way each time. */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const inside = (b, x, y) => x > b[0] && x < b[2] && y > b[1] && y < b[3];
/** How far (x, y) is from box b, and the nearest point of it: [d, px, py] (d 0 inside). */
function nearest(b, x, y) {
  const px = clamp(x, b[0], b[2]);
  const py = clamp(y, b[1], b[3]);
  return [Math.hypot(x - px, y - py), px, py];
}
/** Does the segment (ax, ay)-(bx, by) cross box b grown by m (Liang-Barsky)? */
function crosses(b, ax, ay, bx, by, m) {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const sides = [-dx, ax - (b[0] - m), dx, b[2] + m - ax, -dy, ay - (b[1] - m), dy, b[3] + m - ay];
  for (let i = 0; i < 8; i += 2) {
    const p = sides[i];
    const q = sides[i + 1];
    if (p === 0) { if (q < 0) return false; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

/**
 * An area's ground, as its guests see it: box (where they keep to: its yard, and round its rides wherever they were
 * put), blocks (what they can't walk on: the kiosk, every ride's deck there, its own or another area's), door (where
 * they come in and go home), rides (its own chats'), items (what you've built there to visit). And your walkways
 * (walksOf): walks, the squares of them in it or joined to it; on, those squares' keys; annex, the ground round what's
 * at the far end of one; bounds, all of it (offBox: whether a point outside the box is on it).
 */
function areaOf(p) {
  const rides = (p.ents || []).filter((e) => e.gx != null && e.gone == null);
  let [x0, y0, x1, y1] = [p.ox, p.oy, p.ox + AREA, p.oy + AREA];
  for (const e of rides) {
    const [cx, cy] = rideAt(e);
    x0 = Math.min(x0, cx - 3.2);
    y0 = Math.min(y0, cy - 3.2);
    x1 = Math.max(x1, cx + 3.2);
    y1 = Math.max(y1, cy + 3);
  }
  // what you've built near it is its guests' to visit (PARK.md: Your park): the area reaches out to take it in
  const items = [];
  for (const [id, it] of index().others) { // (not the walkways: a square of one isn't somewhere to go, nor does it stretch the area)
    if (HIDE_ITEMS) break;
    const b = itemBox(it);
    if (b[2] < x0 - 4 || b[0] > x1 + 4 || b[3] < y0 - 4 || b[1] > y1 + 4) continue;
    items.push({ id, ...it });
    x0 = Math.min(x0, b[0] - 1);
    y0 = Math.min(y0, b[1] - 1);
    x1 = Math.max(x1, b[2] + 1);
    y1 = Math.max(y1, b[3] + 2);
  }
  const box = [x0 + 0.15, y0 + 0.15, x1 - 0.15, y1 - 0.15];
  // your walkways out of it, and what's out at the end of them (PARK.md: Walkways): its guests' too
  const out = walksOf(p.key, box, new Set(items.map((it) => it.id)));
  for (const [id, it] of out.far) items.push({ id, ...it });
  const reach = out.bounds;
  const blocks = [[p.ox + 1, p.oy + 1, p.ox + 4, p.oy + 4]]; // the kiosk
  for (const it of items) { // (a fountain, a flower bed and a ride of yours inside its hedge can't be walked through)
    const [x, y] = it.at;
    if (isRideKind(it.kind)) blocks.push([x - 0.6, y - 0.6, x + 3.6, y + 3.6]);
    else if (SCENERY[it.kind]?.block) { const n = sizeOf(it.kind); blocks.push([x + 0.1, y + 0.1, x + n - 0.1, y + n - 0.1]); }
    else if (it.kind === 'flowers') blocks.push([x + 0.1, y + 0.1, x + 0.9, y + 0.9]);
  }
  for (const e of new Set([...rides, ...ENTS.values()])) {
    if (e.gx == null || e.gone != null) continue;
    const [cx, cy] = rideAt(e);
    const deck = [cx - 2.5, cy - 2.5, cx + 2.5, cy + 1.5]; // the ride, and the arcade round its sides and back
    if (deck[0] < reach[2] && reach[0] < deck[2] && deck[1] < reach[3] && reach[1] < deck[3]) blocks.push(deck);
  }
  const door = [clamp(0, p.ox, p.ox + AREA - 1) + 0.5, clamp(0, p.oy, p.oy + AREA - 1) + 0.5];
  return { rides, box, blocks, door, items, walks: out.walks, on: out.on, annex: out.annex, bounds: reach };
}

const WALK_REACH = 30; // squares of walkway past an area's box its guests will walk out along
const AREA_WALKS = new Map(); // by area key: walksOf's, till its box or your walkways change
/**
 * Your walkways as an area's guests have them (box: its ground; near: the ids of what you've built it takes in
 * already). walks: every walkway square in the box or joined to one that is (or to one touching it), edge to edge,
 * out to WALK_REACH squares past it; on: their keys; far: what you've built beside one of them outside the box
 * ([id, it]: somewhere to go out to); annex: the ground round each of those, where a guest stands to see it; bounds:
 * the box and all of that.
 */
function walksOf(key, box, near) {
  const k = `${ITEMS_V}|${HIDE_ITEMS}|${box.join()}`;
  const was = AREA_WALKS.get(key);
  if (was?.k === k) return was;
  const out = { k, walks: [], on: new Set(), far: [], annex: [], bounds: box };
  const { walks, others } = index();
  if (!HIDE_ITEMS && walks.size) {
    // out from the squares in it or touching it, a square at a time; inside the box doesn't count toward the reach
    const touch = [box[0] - 1, box[1] - 1, box[2] + 1, box[3] + 1];
    const depth = new Map();
    const queue = [];
    for (const t of walks.keys()) {
      const [x, y] = keyTile(t);
      if (overlaps([x, y, x + 1, y + 1], touch)) { depth.set(t, inside(box, x + 0.5, y + 0.5) ? 0 : 1); queue.push(t); }
    }
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i];
      const [x, y] = keyTile(t);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = tileKey(x + dx, y + dy);
        if (!walks.has(n)) continue;
        const d = inside(box, x + dx + 0.5, y + dy + 0.5) ? 0 : depth.get(t) + 1;
        if (d > WALK_REACH || depth.get(n) <= d) continue;
        depth.set(n, d);
        queue.push(n);
      }
    }
    out.on = new Set(depth.keys());
    out.walks = [...out.on].map(keyTile);
    // what's out at the end of them (beside a square of one outside the box), and the ground round it
    const outside = out.walks.filter(([x, y]) => !inside(box, x + 0.5, y + 0.5));
    for (const [id, it] of outside.length ? others : []) {
      if (near.has(id)) continue;
      const b = itemBox(it);
      if (!outside.some(([x, y]) => overlaps([x, y, x + 1, y + 1], [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1]))) continue;
      out.far.push([id, it]);
      out.annex.push([b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 2]);
    }
    let [x0, y0, x1, y1] = box;
    for (const [x, y] of outside) { x0 = Math.min(x0, x - 0.15); y0 = Math.min(y0, y - 0.15); x1 = Math.max(x1, x + 1.15); y1 = Math.max(y1, y + 1.15); }
    for (const b of out.annex) { x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
    out.bounds = [x0, y0, x1, y1];
  }
  AREA_WALKS.set(key, out);
  return out;
}

/**
 * Whether (x, y), outside an area's box, is on its ground still: on a walkway joined to it (a little either side of
 * one, so the corner between two squares of a staircase can be got past), or by what's out at the end of one.
 */
function offBox(A, x, y) {
  if (!A.on?.size) return false;
  if (A.annex.some((b) => inside(b, x, y))) return true;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const on = (a, b) => A.on.has(tileKey(a, b));
  return on(ix, iy) || (x - ix < 0.15 && on(ix - 1, iy)) || (x - ix > 0.85 && on(ix + 1, iy))
    || (y - iy < 0.15 && on(ix, iy - 1)) || (y - iy > 0.85 && on(ix, iy + 1));
}

/** Where a guest goes to enjoy something you built, and how long it stays: [goal, linger], or null for nothing to do. */
function itemGoal(c, it) {
  const [x, y] = it.at;
  const r = c.rand;
  if (it.kind === 'bench') { // a sit, on the side it faces, looking out that way
    const j = (r() - 0.5) * 0.3;
    const side = it.side ?? 0;
    return [[[x + 0.5 + j, y + 1.15], [x + 1.15, y + 0.5 + j], [x + 0.5 + j, y - 0.15], [x - 0.15, y + 0.5 + j]][side], 10 + r() * 15, [[0, 1], [1, 0], [0, -1], [-1, 0]][side]];
  }
  if (it.kind === 'fountain' || it.kind === 'pond') { const a = r() * Math.PI * 2; return [[x + 1 + Math.cos(a) * 1.35, y + 1 + Math.sin(a) * 1.35], 4 + r() * 8]; }
  if (it.kind === 'bandstand') { const a = Math.PI * (0.1 + r() * 0.8); return [[x + 1 + Math.cos(a) * 1.6, y + 1 + Math.sin(a) * 1.6], 15 + r() * 25]; } // (round its front, listening)
  if (it.kind === 'flowers') return [[x + 0.5 + (r() - 0.5) * 0.6, y + 1.25], 2 + r() * 4];
  if (it.kind === 'restrooms') return [[x + 0.5 + (r() - 0.5) * 0.4, y + 1.2], 5 + r() * 8]; // (waiting at its doors)
  if (it.kind === 'garden') { // a stroll round it, stopping to look
    const side = Math.floor(r() * 4);
    const u = 0.2 + r() * 1.6;
    return [[[x + u, y - 0.3], [x + 2.3, y + u], [x + u, y + 2.3], [x - 0.3, y + u]][side], 4 + r() * 8];
  }
  if (it.kind === 'foodcourt') return [[x + (r() < 0.5 ? 0.5 : 1.5) + (r() - 0.5) * 0.3, y + 0.72 + r() * 0.15], 6 + r() * 10]; // (at a cart's counter)
  if (it.kind === 'lake') return [[x + 0.3 + r() * 2.4, y + 3.2], 6 + r() * 12]; // (on its front shore, looking out)
  if (it.kind === 'maze') return [[x + 1.5 + (r() - 0.5) * 0.6, y + 3.15], 4 + r() * 8]; // (at its way in)
  // (on one of its two free blankets, a while: the model's BLANKETS, front and left)
  if (it.kind === 'picnic') { const [bx, by] = r() < 0.5 ? [1.42, 1.42] : [0.52, 1.36]; return [[x + bx + (r() - 0.5) * 0.2, y + by + (r() - 0.5) * 0.2], 15 + r() * 20]; }
  if (it.kind === 'photobooth') return [[x + 0.6 + (r() - 0.5) * 0.24, y + 0.45], 4 + r() * 4]; // (posing before the backdrop)
  if (it.kind === 'station') { // (at its door on the park's side, the line's on the other: by its side)
    const u = (r() - 0.5) * 0.5;
    return [[[x + 1 + u, y - 0.3], [x - 0.3, y + 1 + u], [x + 1 + u, y + 2.3], [x + 2.3, y + 1 + u]][it.side ?? 0], 6 + r() * 6];
  }
  if (it.kind === 'swanboats') return [[x + 1.5 + (r() - 0.5) * 0.35, y + 3.1 + r() * 0.15], 6 + r() * 6]; // (waiting at its jetty's gate)
  if (isRideKind(it.kind)) return [[x - 0.4 + r() * 3.8, y + 4.2 + r() * 0.5], 3 + r() * 8]; // at its gate, to watch it go
  return null;
}
const walkable = (A, x, y) => (inside(A.box, x, y) || offBox(A, x, y)) && !A.blocks.some((b) => inside(b, x, y));

/** Where to head for on the way from (x, y) to goal: straight there, or round the corner of what's in the way. */
function via(A, x, y, goal) {
  for (const b of A.blocks) {
    if (inside(b, x, y) || inside(b, goal[0], goal[1])) continue;
    const m = clamp(nearest(b, x, y)[0] - 0.05, 0, 0.2);
    if (!crosses(b, x, y, goal[0], goal[1], m)) continue;
    let best = null;
    let bd = Infinity;
    const corners = [[b[0] - 0.45, b[1] - 0.45], [b[2] + 0.45, b[1] - 0.45], [b[2] + 0.45, b[3] + 0.45], [b[0] - 0.45, b[3] + 0.45]];
    corners.forEach(([cx, cy], i) => {
      if (Math.hypot(cx - x, cy - y) < 0.3 || crosses(b, x, y, cx, cy, m)) return; // (not the corner it's at)
      // the way on from that corner: straight there, or on round the next corner
      let on = Math.hypot(goal[0] - cx, goal[1] - cy);
      if (crosses(b, cx, cy, goal[0], goal[1], 0.2)) {
        on = Math.min(...[corners[(i + 1) % 4], corners[(i + 3) % 4]].map(([nx, ny]) => Math.hypot(nx - cx, ny - cy) + Math.hypot(goal[0] - nx, goal[1] - ny)));
      }
      const d = Math.hypot(cx - x, cy - y) + on;
      if (d < bd) { bd = d; best = [cx, cy]; }
    });
    if (best) return best;
  }
  return goal;
}

/** Somewhere a guest can stand in the area, picked at random (near (x, y), within r, if given). */
function spotIn(c, A, near, r = 0) {
  for (let i = 0; i < 12; i++) {
    const [x, y] = near
      ? [near[0] + (c.rand() * 2 - 1) * r, near[1] + (c.rand() * 2 - 1) * r]
      : [A.box[0] + c.rand() * (A.box[2] - A.box[0]), A.box[1] + c.rand() * (A.box[3] - A.box[1])];
    if (walkable(A, x, y)) return [x, y];
  }
  return near && walkable(A, near[0], near[1]) ? near.slice() : A.door.slice();
}

function guest(c, [x, y], mode) {
  const a = c.rand() * Math.PI * 2;
  return {
    x, y, hx: Math.cos(a), hy: Math.sin(a), sp: 0.5 + c.rand() * 0.3, mode, goal: null, wp: null, wpT: 0, linger: 0,
    ride: null, qi: 0, color: GUEST_COLORS[Math.floor(c.rand() * GUEST_COLORS.length)], born: NOW,
    stay: STAY[0] + c.rand() * (STAY[1] - STAY[0]), ph: c.rand() * 4, moving: false, stuck: 0, gone: false,
  };
}

/** Where a guest goes next, and how long it stays there: a stall's counter (buying), the front of a ride, anywhere. */
function pickGoal(c, A, g) {
  carryOn(c, g); // (what it bought at the counter it stood at, now in its hand; what's eaten up, gone)
  g.face = null;
  g.mode = 'roam';
  g.ride = null;
  g.wp = null;
  g.wpT = 0;
  g.stuck = 0;
  g.route = null;
  g.routeTo = null;
  g.link = null;
  if (NOW - g.born > g.stay) { // time to go home
    g.mode = 'leave';
    g.goal = A.door;
    return;
  }
  // now and then, a guest who's been here a while goes to see another area: out of the door, over to its door
  const away = NOW - g.born > VISIT_AFTER && c.rand() < VISIT_CHANCE && elsewhere(c);
  if (away) {
    g.mode = 'leave';
    g.travel = away;
    g.goal = A.door;
    // (or, where your walkways join this area's ground to that one's and it's quicker, along them, into it where they
    // meet it; now and then by the fountain anyway, to see it)
    if (A.walks.length && c.rand() >= BY_FOUNTAIN) {
      const at = linkTo(c, A, g, away);
      if (at) { g.goal = at; g.link = true; }
    }
    return;
  }
  const r = c.rand();
  const e = A.rides.length ? A.rides[Math.floor(c.rand() * A.rides.length)] : null;
  let goal = null;
  if (e && r < 0.35) {
    const stalls = buildings(e, e.a?.vs || e.a?.state).stalls;
    const st = stalls[Math.floor(c.rand() * stalls.length)];
    if (st) {
      const [cx, cy] = rideAt(e);
      const f = FACE[st.at[2]] || [0, 1];
      goal = [cx + st.at[0] + f[0] * 0.85 + (c.rand() - 0.5) * 0.3, cy + st.at[1] + f[1] * 0.85 + (c.rand() - 0.5) * 0.3];
      g.linger = 3 + c.rand() * 5;
      if (st.stage === stallOpen() && st.kind in CARRY) g.buying = st.kind; // (what it'll come away with: carryOn)
    }
  } else if (e && r < 0.6) { // to the front of a ride, to watch it go round
    const [cx, cy] = rideAt(e);
    goal = [cx - 1.4 + c.rand() * 2.8, cy + 2.2 + c.rand() * 0.7];
    g.linger = 2 + c.rand() * 6;
  }
  if (!goal && A.items?.length && c.rand() < 0.45) { // something you built: a sit on a bench, a look at the fountain
    const [to, linger, face] = itemGoal(c, A.items[Math.floor(c.rand() * A.items.length)]) || [];
    if (to) { goal = to; g.linger = linger; g.face = face || null; }
  }
  if (!goal && A.walks?.length && c.rand() < 0.3) { // a stroll along one of your walkways
    const [x, y] = A.walks[Math.floor(c.rand() * A.walks.length)];
    goal = [x + 0.3 + c.rand() * 0.4, y + 0.3 + c.rand() * 0.4];
    g.linger = 0.5 + c.rand() * 2;
  }
  if (!goal || !walkable(A, goal[0], goal[1])) {
    goal = spotIn(c, A);
    g.linger = 1 + c.rand() * 5;
    g.buying = null; // (not at a counter after all)
  }
  g.goal = goal;
}

/** A guest let go from a queue (its ride stopped calling): back to the crowd. */
function release(c, A, g) {
  pickGoal(c, A, g);
}

/** A queue's place i, back from the ride's entrance along its front: a line that doubles back every ROW. */
function queueSpot(e, i) {
  const [cx, cy] = rideAt(e);
  const { ent } = rideMeta(e);
  const row = Math.floor(i / ROW);
  const col = i % ROW;
  const k = row % 2 ? ROW - 1 - col : col;
  if (e.train) return [cx + ent[0] - e.t[0] * k * GAP + e.n[0] * row * 0.3, cy + ent[1] - e.t[1] * k * GAP + e.n[1] * row * 0.3]; // (along its front, out from it)
  return [cx + ent[0] - k * GAP, cy + ent[1] + row * 0.3];
}

/** Each ride's riders off and on: unloading out of the exit, and the queue at the entrance boarding. */
function boardAndUnload(c, A, dt) {
  const here = new Set();
  for (const e of [...A.rides, ...(A.own || []), ...(A.train ? [A.train] : [])]) {
    if (e.own) ownStep(e, true); // (a ride of yours: its timetable a step on)
    if (e.train) trainStep(e, true); // (the train: where it is on its own)
    const L = e.load;
    if (!L) continue;
    here.add(e.id);
    const { cap, exit, board } = rideMeta(e);
    const each = board / cap; // one rider's turn at the gate
    const [cx, cy] = rideAt(e);
    let s = c.rides.get(e.id);
    if (!s) c.rides.set(e.id, (s = { q: [], out: 0, in: 0, walkIn: 0, goal: null }));
    const q = s.q;
    // off they get, one after another, and set off together, for the same place (the train's: once it's in)
    const [ax, ay, ox, oy] = e.train ? [...e.t, ...e.n] : [1, 0, 0, 1]; // (along its front, and out from it)
    if (L.out > 0 && (!e.train || L.doors)) {
      if (!s.goal) { const u = (c.rand() - 0.3) * 4; const v = 1 + c.rand() * 3; s.goal = spotIn(c, A, [cx + exit[0] + ax * u + ox * v, cy + exit[1] + ay * u + oy * v], 1); }
      s.out += dt;
      while (s.out >= each && L.out > 0) {
        s.out -= each;
        L.out--;
        L.riders = Math.max(0, L.riders - 1);
        const w = (c.rand() - 0.5) * 0.2;
        const g = guest(c, [cx + exit[0] + ax * w + ox * 0.05, cy + exit[1] + ay * w + oy * 0.05], 'roam');
        g.hx = ox;
        g.hy = oy;
        g.goal = [s.goal[0] + (c.rand() - 0.5) * 0.8, s.goal[1] + (c.rand() - 0.5) * 0.8];
        g.linger = 2 + c.rand() * 4;
        c.guests.push(g);
      }
    } else {
      s.out = 0;
      s.goal = null;
    }
    if (!L.calling) {
      for (const g of q) release(c, A, g);
      q.length = 0;
      s.in = 0;
      continue;
    }
    // the guest at the head of the queue takes its seat
    const head = q[0];
    const [hx, hy] = queueSpot(e, 0);
    if (head && head.mode === 'queue' && Math.hypot(head.x - hx, head.y - hy) < 0.15 && (!e.train || (L.doors && L.out <= 0))) { // (the train: in, and its riders off)
      s.in += dt;
      if (s.in >= each) {
        s.in = 0;
        q.shift();
        head.gone = true;
        L.riders++;
        if (L.riders >= cap) {
          L.calling = false;
          for (const g of q) release(c, A, g);
          q.length = 0;
          continue;
        }
      }
    }
    // short of guests: the nearest that are free come, and the rest walk in from the area's entrance
    let need = cap - L.riders + (e.train ? L.out : 0) - q.length; // (the train's riders getting off at this stop leave their seats)
    if (need <= 0) continue;
    const free = c.guests.filter((g) => !g.gone && (g.mode === 'roam' || g.mode === 'stay'));
    const spare = c.guests.length >= CROWD_MAX ? free.length : Math.max(0, free.length - 3);
    if (spare) {
      const [ex, ey] = queueSpot(e, 0);
      free.sort((a, b) => Math.hypot(a.x - ex, a.y - ey) - Math.hypot(b.x - ex, b.y - ey));
      for (const g of free.slice(0, Math.min(need, spare))) {
        g.mode = 'call';
        g.ride = e.id;
        g.wp = null;
        g.wpT = 0;
        g.stuck = 0;
        q.push(g);
        need--;
      }
    }
    s.walkIn -= dt;
    if (need > 0 && s.walkIn <= 0 && c.guests.length < CROWD_MAX * 1.5) {
      s.walkIn = 0.45;
      const g = guest(c, spotIn(c, A, A.door, 0.3), 'call');
      g.ride = e.id;
      q.push(g);
      c.guests.push(g);
    }
  }
  // a ride gone (closed, moved to another area): its queue goes back to the crowd
  for (const [id, s] of c.rides) {
    if (here.has(id)) continue;
    for (const g of s.q) release(c, A, g);
    c.rides.delete(id);
  }
  for (const s of c.rides.values()) s.q.forEach((g, i) => { g.qi = i; });
}

/** Every guest a step on: boids and its goal, round what's in its way; queued ones stand in line. */
function moveCrowd(c, A, dt) {
  const grid = new Map();
  const cellOf = (x, y) => (Math.floor(x / CELL) + 32768) * 65536 + (Math.floor(y / CELL) + 32768);
  for (const g of c.guests) {
    if (g.gone) continue;
    const k = cellOf(g.x, g.y);
    const list = grid.get(k);
    if (list) list.push(g);
    else grid.set(k, [g]);
  }
  const rides = new Map([...A.rides, ...(A.own || []), ...(A.train ? [A.train] : [])].map((e) => [e.id, e]));
  for (const g of c.guests) {
    if (g.gone) continue;
    if (g.mode === 'stay') {
      g.moving = false;
      if ((g.linger -= dt) <= 0) pickGoal(c, A, g);
      continue;
    }
    const e = g.ride && rides.get(g.ride);
    if ((g.mode === 'call' || g.mode === 'queue') && !e) { release(c, A, g); continue; }
    const target = e ? queueSpot(e, g.qi) : g.goal || A.door;
    const tx = target[0] - g.x;
    const ty = target[1] - g.y;
    const td = Math.hypot(tx, ty);
    // in line: straight to its place in it, and still there
    if (g.mode === 'queue' || (g.mode === 'call' && td < 0.6)) {
      g.mode = 'queue';
      const step = Math.min(td, g.sp * 0.8 * dt);
      g.moving = step > 1e-3;
      if (g.moving) {
        g.x += (tx / td) * step;
        g.y += (ty / td) * step;
        g.hx = tx / td;
        g.hy = ty / td;
        g.ph += step * STRIDE;
      } else {
        [g.hx, g.hy] = g.qi === 0 ? [0, -1] : [1, 0]; // facing up the line, the head facing the ride
      }
      continue;
    }
    // arrived
    if (td < 0.3) {
      if (g.mode === 'leave') {
        if (g.travel && g.link) arrive(g.travel, g, [g.x, g.y]); // (walked over: into that area's crowd here)
        else if (g.travel) {
          const to = CROWDS.get(g.travel)?.A?.door;
          TRAVEL.push({ x: g.x, y: g.y, to: g.travel, color: g.color, sp: g.sp, ph: g.ph, hx: g.hx, hy: g.hy, holding: g.holding,
            route: to ? visitRoute([g.x, g.y], to, c.rand) : [], i: 0, until: 0 });
        } else if (gateway() && GATE_RAND() < BY_GATE) { // (home, out by the gate: PARK.md, The gate)
          TRAVEL.push({ x: g.x, y: g.y, to: null, out: true, color: g.color, sp: g.sp, ph: g.ph, hx: g.hx, hy: g.hy, holding: g.holding,
            route: gateHome(gateway(), [g.x, g.y], GATE_RAND), i: 0, until: 0 });
        }
        g.gone = true;
        continue;
      }
      if (g.mode === 'roam') { g.mode = 'stay'; g.moving = false; if (g.face) [g.hx, g.hy] = g.face; continue; } // (a bench: looking out the way it faces)
    }
    // its way: along your walkways, if that's quicker (routeFor); else straight there, round what's in the way
    const way = A.walks.length ? routeFor(c, A, g, target) : null;
    if (way) {
      while (g.ri < way.length && Math.hypot(way[g.ri][0] - g.x, way[g.ri][1] - g.y) < 0.45) if (++g.ri === way.length) g.wpT = 0;
    }
    if (way && g.ri < way.length) g.wp = way[g.ri];
    else if ((g.wpT -= dt) <= 0 || (g.wp && Math.hypot(g.wp[0] - g.x, g.wp[1] - g.y) < 0.3)) {
      g.wp = via(A, g.x, g.y, target);
      g.wpT = 0.4 + c.rand() * 0.3;
    }
    const to = g.wp || target;
    let gx = to[0] - g.x;
    let gy = to[1] - g.y;
    const gd = Math.hypot(gx, gy) || 1;
    let vx = (gx / gd) * W_GOAL;
    let vy = (gy / gd) * W_GOAL;
    // the boids: apart from those too close, along with those near (walking), toward the middle of those near
    let sx = 0;
    let sy = 0;
    let ax = 0;
    let ay = 0;
    let na = 0;
    let mx = 0;
    let my = 0;
    let nm = 0;
    const flock = g.mode !== 'call'; // (one called to a queue keeps only out of others' way)
    const ix = Math.floor(g.x / CELL);
    const iy = Math.floor(g.y / CELL);
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const list = grid.get((ix + i + 32768) * 65536 + (iy + j + 32768));
        if (!list) continue;
        for (const o of list) {
          if (o === g) continue;
          const dx = g.x - o.x;
          const dy = g.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d >= COH) continue;
          if (d < SEP && d > 1e-6) {
            sx += (dx / d) * (1 - d / SEP);
            sy += (dy / d) * (1 - d / SEP);
          }
          if (!flock || o.mode === 'queue' || o.mode === 'call') continue;
          if (d < ALI && o.moving) { ax += o.hx; ay += o.hy; na++; }
          mx += o.x;
          my += o.y;
          nm++;
        }
      }
    }
    vx += W_SEP * sx;
    vy += W_SEP * sy;
    if (na) { vx += (W_ALI * ax) / na; vy += (W_ALI * ay) / na; }
    if (nm) { vx += (W_COH * (mx / nm - g.x)) / COH; vy += (W_COH * (my / nm - g.y)) / COH; }
    // and away from the walls: what it can't walk on, and the edge of the area
    for (const b of A.blocks) {
      const [d, px, py] = nearest(b, g.x, g.y);
      if (d > 1e-6 && d < WALL) {
        vx += (W_WALL * (g.x - px) / d) * (1 - d / WALL);
        vy += (W_WALL * (g.y - py) / d) * (1 - d / WALL);
      }
    }
    // (not where a walkway leads on out of it, nor out on one: walkable keeps it on the walkway there)
    const [b0, b1, b2, b3] = A.box;
    if (inside(A.box, g.x, g.y) || !offBox(A, g.x, g.y)) {
      if (g.x - b0 < WALL && !offBox(A, b0 - 0.1, g.y)) vx += W_WALL * (1 - (g.x - b0) / WALL);
      if (b2 - g.x < WALL && !offBox(A, b2 + 0.1, g.y)) vx -= W_WALL * (1 - (b2 - g.x) / WALL);
      if (g.y - b1 < WALL && !offBox(A, g.x, b1 - 0.1)) vy += W_WALL * (1 - (g.y - b1) / WALL);
      if (b3 - g.y < WALL && !offBox(A, g.x, b3 + 0.1)) vy -= W_WALL * (1 - (b3 - g.y) / WALL);
    }
    // turned toward all that, no faster than TURN
    const cur = Math.atan2(g.hy, g.hx);
    let da = Math.atan2(vy, vx) - cur;
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    const ang = cur + clamp(da, -TURN * dt, TURN * dt);
    g.hx = Math.cos(ang);
    g.hy = Math.sin(ang);
    const slow = to === target && td < 0.6 ? Math.max(0.4, td / 0.6) : 1; // easing in as it gets there
    // quicker on paving (a walkway of yours, the park's paths), getting into its stride over a third of a second
    const pace = paved(g.x, g.y) ? PAVED_PACE : 1;
    g.pace = g.pace == null ? pace : g.pace + clamp(pace - g.pace, -3 * dt, 3 * dt);
    const step = g.sp * g.pace * (flock ? 1 : 1.3) * clamp(Math.hypot(vx, vy), 0.3, 1) * slow * dt; // (called to a ride: in a hurry)
    let nx = g.x + g.hx * step;
    let ny = g.y + g.hy * step;
    // never onto what it can't walk on (sliding along it instead); one caught there (a ride put down on it) walks off
    if (walkable(A, g.x, g.y) && !walkable(A, nx, ny)) {
      if (walkable(A, nx, g.y)) ny = g.y;
      else if (walkable(A, g.x, ny)) nx = g.x;
      else { nx = g.x; ny = g.y; }
    }
    const moved = Math.hypot(nx - g.x, ny - g.y);
    g.x = nx;
    g.y = ny;
    g.ph += moved * STRIDE;
    g.moving = moved > 1e-4;
    // stuck (in a corner, in a crush): somewhere else, or another way round
    g.stuck = moved < step * 0.25 ? g.stuck + dt : Math.max(0, g.stuck - dt);
    if (g.stuck > 2.5) {
      g.route = null; // (its way along the walkway's blocked: straight there, from now on)
      if (g.mode === 'roam') pickGoal(c, A, g);
      else { g.wp = spotIn(c, A, [g.x, g.y], 1.2); g.wpT = 1.5; g.stuck = 0; }
    }
  }
  // gone (boarded, or home): out of the pool; and past its size, the oldest go home
  let n = 0;
  for (const g of c.guests) if (!g.gone) c.guests[n++] = g;
  c.guests.length = n;
  let staying = c.guests.filter((g) => g.mode !== 'leave').length;
  for (const g of c.guests) {
    if (staying <= CROWD_MAX) break;
    if (g.mode === 'roam' || g.mode === 'stay') {
      g.born = -Infinity;
      pickGoal(c, A, g);
      staying--;
    }
  }
}

export { CROWD_MAX, GUEST_COLORS, STRIDE, CROWDS, rng, inside, nearest, areaOf, WALK_REACH, itemGoal, walkable, spotIn,
  guest, pickGoal, queueSpot, boardAndUnload, moveCrowd };
