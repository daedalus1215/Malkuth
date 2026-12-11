// Town flow's people waiting at the stops: a few gather at each stop a bus calls at (City's bus stops and
// stations; Edo's kago stands and post-station offices, Sengoku's inns), standing on the pavement in front of it, and
// get on when the bus pulls in. The waiting is the flow's, the same under every sheet; who waits, and how they look,
// is the sheet's (its roster's walker, drawn standing: its waiting, how many to a square of a stop's frontage). A
// sheet whose roster has no walker has nobody waiting.
//
// Nothing here but numbers, as walks.js: no clock, the same seed gathers the same way.
import { hash2, clamp } from '../draw.js';
import { IN, AFTER_DARK, SMALL_HOURS, FADE } from './walks.js';

const GATHER = [3, 8];   // (seconds from one coming to wait to the next, by its seed: the queue's full by the next bus)
const BOARD = 1.2;       // (seconds to step over to the bus and on)
const ROOM = 0.26;       // (from one waiting to the next, along the kerb, at most)
const BESIDE = 0.14;     // (the first beside a wide stop: this far out past its end)

/**
 * How many should be waiting at most at stop s ({ size: its frontage, in squares }), with per of them to a square of
 * it (the walker's waiting), by the hour h and how dark it is (0 by day to 1): fewer after dark, as the walkers, and
 * one at most through the small hours.
 */
function waitingFor(s, per, dark, h) {
  if (!per) return 0;
  const most = Math.max(1, Math.round(per * (s.size || 1)));
  if (h >= SMALL_HOURS[0] && h < SMALL_HOURS[1]) return Math.min(1, most);
  return Math.max(1, Math.round(most * (1 - (1 - AFTER_DARK) * clamp(dark, 0, 1))));
}

/**
 * Where the ith of n waiting at stop s stands: on the pavement (IN from the kerb, as walks.js's), facing the street. At
 * a stop a square wide, in front of it, spread along it; at a wider one (a station, whose front a sheet may hang a
 * board on), either side of it, outward from its ends, so its front's never hidden. [x, y, dir].
 */
function placeAt(s, i, n) {
  const size = s.size || 1;
  let along;
  if (size <= 1) along = s.at + (i - (n - 1) / 2) * Math.min(ROOM, (size * 0.8) / Math.max(1, n));
  else { const side = i % 2 ? 1 : -1, j = i >> 1; along = s.at + side * (size / 2 + BESIDE + j * ROOM * 0.8); }
  const across = s.lane + s.kerb * (0.5 + IN); // (from its lane's middle over the kerb, and IN onto the pavement)
  const alongX = s.dir === 'E' || s.dir === 'W';
  const face = s.kerb > 0 ? (alongX ? 'N' : 'W') : alongX ? 'S' : 'E'; // (toward the street, from the kerb)
  return alongX ? [along, across, face] : [across, along, face];
}

/**
 * The people waiting (state.stops: stop id -> { stop, people: [{ seed, k, board, at? }], next, n }) on dt seconds, for
 * the stops a bus calls at (stops: traffic.js stepBuses' own), most(s): how many may wait at s now, and the buses that
 * have just pulled in (arrived: stepBuses' state.arrived): those waiting there get on, stepping over to it and gone
 * as it waits. Between buses, one comes every GATHER seconds or so till there are most; one too many goes (fades).
 * A stop taken down, its people go with it.
 */
function stepWaiting(state, dt, stops, most, arrived = []) {
  state.stops ??= new Map();
  const first = !state.started; // (the first time: there already, as the walkers)
  state.started = true;
  const want = new Map(stops.map((s) => [s.id, s]));
  for (const id of [...state.stops.keys()]) if (!want.has(id)) state.stops.delete(id);
  for (const [id, s] of want) {
    let Q = state.stops.get(id);
    if (!Q || Q.stop.at !== s.at || Q.stop.lane !== s.lane || Q.stop.dir !== s.dir) { // (new, or its stop moved)
      Q = { stop: s, people: [], next: 0, n: 0, seed: Math.floor(hash2(s.at * 31 + s.lane, 7) * 1e6) };
      state.stops.set(id, Q);
    }
    Q.stop = s;
    const bus = arrived.find((c) => c.dir === s.dir && c.lane === s.lane && c.stop === s.at);
    if (bus) { // (all on; the next to wait comes a while after)
      for (const p of Q.people) if (p.board == null) { p.board = 0; p.bus = bus; }
      Q.next = GATHER[1];
    }
    const m = most(s);
    for (let i = Q.people.length - 1; i >= 0; i--) {
      const p = Q.people[i];
      if (p.board != null) { p.board += dt / BOARD; if (p.board >= 1) Q.people.splice(i, 1); continue; }
      p.k = Math.min(1, p.k + dt / FADE);
    }
    const staying = Q.people.filter((p) => p.board == null);
    for (let i = staying.length - 1; i >= m; i--) { const p = staying[i]; p.board = 0; p.bus = null; } // (too many now: the last come go)
    if (first) { while (Q.people.length < m) Q.people.push({ seed: Q.seed + Q.n++, k: 1 }); continue; }
    Q.next -= dt;
    if (Q.next <= 0 && staying.length < m) {
      Q.people.push({ seed: Q.seed + Q.n++, k: 0 });
      Q.next = GATHER[0] + (GATHER[1] - GATHER[0]) * hash2(Q.seed, Q.n);
    }
  }
  return state;
}

/**
 * Each of those waiting, where they're to be drawn: [{ w (as walks.js's: seed, dir, wait, k), x, y }]. One getting on
 * steps over toward its bus (busAt: where the bus is drawn), fading as it goes; one going for want of room fades
 * where it stands.
 */
function waitingAt(state, busAt) {
  const out = [];
  for (const Q of state.stops?.values() || []) {
    const staying = Q.people.filter((p) => p.board == null);
    Q.people.forEach((p) => {
      const i = staying.indexOf(p);
      const [x0, y0, dir] = placeAt(Q.stop, i < 0 ? (p.i ?? 0) : i, i < 0 ? (p.of ?? 1) : staying.length);
      if (i >= 0) { p.i = i; p.of = staying.length; }
      if (p.board == null) { out.push({ w: { seed: p.seed, dir, wait: true, k: p.k }, x: x0, y: y0 }); return; }
      const [bx, by] = p.bus ? busAt(p.bus) : [x0, y0];
      const u = p.bus ? Math.min(1, p.board * 1.6) : 0; // (over to it, then on)
      const [x, y] = [x0 + (bx - x0) * u * 0.8, y0 + (by - y0) * u * 0.8];
      out.push({ w: { seed: p.seed, dir, wait: !p.bus, k: p.k * (1 - p.board) }, x, y });
    });
  }
  return out;
}

export { GATHER, BOARD, ROOM, BESIDE, waitingFor, placeAt, stepWaiting, waitingAt };
