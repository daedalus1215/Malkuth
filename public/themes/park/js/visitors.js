// Visitors: a guest off to see another area, between one area's door and the next's.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { clamp, staircase } from '../../../draw.js';
import { HIDE_ITEMS } from './items.js';
import { railway } from './railway.js';
import { PAVED_PACE, tileKey, paved } from './walkways.js';
import { NOW } from './tick.js';
import { CROWD_MAX, STRIDE, CROWDS, nearest, guest, pickGoal } from './crowd.js';
import { gridOf, findWay } from './ways.js';
import { gateway, crossingShut } from './gate.js';

// ---------- visitors: a guest off to see another area, between one area's door and the next's ----------

const VISIT_AFTER = 60; // seconds in an area before a guest might go to see another
const VISIT_CHANCE = 0.1; // of the goals a guest picks after that, how many are another area
const BY_FOUNTAIN = 0.25; // of those, how many go by the square's fountain even where a walkway's the quicker way
const TRAVEL = []; // guests between areas: { x, y, to (its area's key), color, sp, ph, hx, hy }

/**
 * Where your walkways take a guest g of area A (crowd c) setting off for area key: the middle of the square of them
 * nearest that area's ground, of those that are on it too (its box, or a walkway of its own), if walking there is
 * quicker than out of the door, by the square and the fountain, and in at its door; or null.
 */
function linkTo(c, A, g, key) {
  const B = CROWDS.get(key)?.A;
  if (!B?.on?.size) return null;
  let at = null;
  let best = Infinity;
  for (const [x, y] of A.walks) {
    if (!B.on.has(tileKey(x, y))) continue;
    const d = nearest(B.box, x + 0.5, y + 0.5)[0];
    if (d < best) { best = d; at = [x + 0.5, y + 0.5]; }
  }
  if (!at) return null;
  const G = gridOf(c.key, A);
  const sq = ([x, y]) => [Math.floor(x), Math.floor(y)];
  const walk = findWay(G, sq([g.x, g.y]), sq(at));
  if (!walk) return null;
  const route = [A.door, ...visitRoute(A.door, B.door, () => 0.5)];
  let around = findWay(G, sq([g.x, g.y]), sq(A.door))?.cost ?? Math.hypot(A.door[0] - g.x, A.door[1] - g.y);
  for (let i = 1; i < route.length; i++) around += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]) / PAVED_PACE;
  return walk.cost < around ? at : null;
}

/** A guest v (a visitor, or one walked over) into area key's crowd at at, if it has room, off to somewhere there. */
function arrive(key, v, at) {
  const c = CROWDS.get(key);
  if (!c?.A || c.guests.length >= CROWD_MAX) return;
  const g = guest(c, at, 'roam');
  Object.assign(g, { color: v.color, sp: v.sp, ph: v.ph, holding: v.holding || null, visitor: true });
  pickGoal(c, c.A, g);
  c.guests.push(g);
}

/** Another area to go and see from crowd c (one still being drawn, with room), at random; or null. */
function elsewhere(c) {
  const others = [...CROWDS.values()].filter((o) => o !== c && o.A && NOW - o.t < 5 && o.guests.length < CROWD_MAX);
  return others.length ? others[Math.floor(c.rand() * others.length)].key : null;
}

// The way between two areas: the world's paths (each a staircase out from the middle of the square to the corner of its
// area nearest it, which is that area's door: world.js buildGround), and round the fountain in the square
const FOUNTAIN = [0.5, 0.5];
const RIM = 1.45; // (where visitors walk round it, and stop to look)

/** The world's path from the square's middle out to door, as it lays it, as the middle of each of its squares. */
function pathTo([dx, dy]) {
  return staircase(dx, dy).slice(1).map(([x, y]) => [x + 0.5, y + 0.5]);
}

/**
 * A visitor's way from one area's door to another's: in along its path to the square, round the fountain's rim (a
 * stop there, a few seconds, to look at it), and out along the other's path to its door. Points to walk to in turn,
 * the stop's with a third number, how long it stands there (seconds).
 */
function visitRoute(from, to, rand = Math.random) {
  if (![...from, ...to].every(Number.isFinite)) return []; // (a door that's no place: no way there, as with no door)
  return byFountain(from, pathTo(from).reverse(), pathTo(to), to, rand);
}

/**
 * A way across the square: in along inward (points, from from) to the fountain, round its rim (with the stop), and out
 * along outward to end (visitRoute's; the gate's, gateRoute's and gateHome's).
 */
function byFountain(from, inward, outward, to, rand) {
  const off = ([x, y]) => Math.hypot(x - FOUNTAIN[0], y - FOUNTAIN[1]) > RIM + 0.4; // (clear of the rim)
  inward = inward.filter(off);
  outward = outward.filter(off);
  const angle = ([x, y]) => Math.atan2(y - FOUNTAIN[1], x - FOUNTAIN[0]);
  const a0 = angle(inward[inward.length - 1] || from);
  let turn = angle(outward[0] || to) - a0;
  turn = ((turn + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; // (the short way round)
  const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.6));
  const rim = Array.from({ length: steps + 1 }, (_, k) => {
    const a = a0 + (turn * k) / steps;
    return [FOUNTAIN[0] + RIM * Math.cos(a), FOUNTAIN[1] + RIM * Math.sin(a)];
  });
  rim[0] = [...rim[0], 3 + rand() * 4]; // (the stop: where it first comes to the fountain)
  return [...inward, ...rim, ...outward, to.slice()];
}

let TRAVEL_T = 0;
/**
 * The visitors a step on: along their way (visitRoute) to their area's door, standing a while at the fountain on the
 * way, and in there, one of its crowd (if it has room).
 */
function stepTravel() {
  const dt = clamp(NOW - TRAVEL_T, 0, 0.1);
  TRAVEL_T = NOW;
  // (the crossing, shut while the train goes over: those coming to it wait, one behind another, either side; those
  // on it go on over)
  const G = TRAVEL.length ? gateway() : null;
  const shut = !!G?.cross && crossingShut(G, HIDE_ITEMS ? null : railway());
  const near = (x, y, m = 0.75) => Math.abs(y - G.cross[1] - 0.5) < m && Math.abs(x - G.cross[0] - 0.5) < 1;
  for (let i = TRAVEL.length - 1; i >= 0; i--) {
    const v = TRAVEL[i];
    const c = v.out ? null : CROWDS.get(v.to); // (one going home by the gate is no area's)
    if (!v.out && (!c?.A || NOW - c.t > 5)) { TRAVEL.splice(i, 1); continue; } // (that area's gone)
    if (NOW < (v.until || 0)) continue; // (stopped at the fountain, looking at it; or at the crossing)
    const route = v.route || [];
    const k = v.i || 0;
    const last = !route.length || k >= route.length - 1;
    const next = route.length ? route[Math.min(k, route.length - 1)] : c.A.door;
    if (!last && Math.hypot(next[0] - v.x, next[1] - v.y) < 0.3) {
      if (next[2] && !v.waited) { // (there: it stands and looks, facing the fountain)
        v.waited = true;
        v.until = NOW + next[2];
        [v.hx, v.hy] = [FOUNTAIN[0] - v.x, FOUNTAIN[1] - v.y];
        continue;
      }
      v.i = k + 1;
      continue;
    }
    const [tx, ty] = [next[0] - v.x, next[1] - v.y];
    const d = Math.hypot(tx, ty);
    if (d < 0.3 && last) {
      TRAVEL.splice(i, 1);
      if (!v.out) arrive(v.to, v, c.A.door.slice()); // (or out through the gate, and gone)
      continue;
    }
    const step = Math.min(d, v.sp * (paved(v.x, v.y) ? PAVED_PACE : 1) * dt); // (the paths are paving: quicker)
    if (shut && !near(v.x, v.y)) {
      const side = v.y > G.cross[1] + 0.5 ? 1 : -1; // (outside the line, or in)
      const ahead = TRAVEL.filter((w) => w !== v && w.held === side).length;
      if (near(v.x + (tx / d) * step, v.y + (ty / d) * step, 0.75 + 0.32 * ahead)) {
        [v.hx, v.hy] = [tx / d, ty / d];
        v.held = side;
        v.until = NOW + 0.25; // (standing at the line, looking along it; again in a moment)
        continue;
      }
    }
    v.held = 0;
    v.x += (tx / d) * step;
    v.y += (ty / d) * step;
    v.hx = tx / d;
    v.hy = ty / d;
    v.ph += step * STRIDE;
  }
}

export { VISIT_AFTER, VISIT_CHANCE, BY_FOUNTAIN, TRAVEL, linkTo, arrive, elsewhere, pathTo, visitRoute, byFountain,
  stepTravel };
