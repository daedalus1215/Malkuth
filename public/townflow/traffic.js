// Town flow's traffic and ways (spec §2.3): the lanes, a car's way about the streets, how many there are for the agents
// at work (the rush), the buses for the stops you've built and the lorries for the yards, the queue at a level crossing
// with its barriers down, the responders driving in to a call and parking by the building, and the traffic held
// behind one while it's there. The sheet hands in its
// roster (useRoster): for each vehicle its speed, its paints, its length, which ways it uses, whether it's lit at night,
// and its drawing (the sheet's own). Moved from City's traffic.js and emergency.js, unchanged. And the traffic held at a
// zebra while someone's crossing it (the people on foot are walks.js's).
import { hash, hash2, clamp } from '../draw.js';
import { calls } from '../responders.js';
import { kerbsOf, spotFor } from './kerbs.js';

const CELL = 12;
/**
 * The roster: { car: { speed, paints, quiet, perBusy, most, perCells, half, ways, lit }, lorry: { most, half, bed, ways,
 * lit }, bus: { wait, gap, most, slow, pull, half, ways, lit }, call: { rush: its pace in, or a kind -> one map, moved,
 * half: kind -> half its length, box: (point) -> its building's box, ways, lit, blocks: how much of the road a call
 * holds the traffic on, 'lane' (the default) or 'street', or a kind -> one map (callHolds), from: optional, (agent,
 * stop, b) -> where along its stop's lane a responder sets out (and walks back to: walkCall), null for the map's edge
 * }, walker: optional, { speed, quiet, perBusy, most, perCells, ways: 'paths', crossing: 'zebra' (the default) or 'gap',
 * lit } (walks.js: none, nobody walks; crossing, how it crosses a street) };
 * each its draw too, for the sheet.
 */
let R = null;
/** The sheet's roster, from now on. */
const useRoster = (roster) => { R = roster; };
const roster = () => R;

/**
 * How many cars there should be, with busy agents at work, on a map of bounds b (as many to a cell, up to thrice); or
 * of another of the roster's that keeps the same numbers (entry: its quiet, perBusy, most and perCells: the walkers').
 */
function carsFor(busy, b, entry = R.car) {
  const { quiet, perBusy, most, perCells } = entry;
  return Math.round(clamp(quiet + perBusy * busy, quiet, most) * landScale(b, perCells));
}
/** How many times the cars a map of bounds b has for its land: 1 for perCells cells or fewer, as many to a cell past that, up to 3. */
const landScale = (b, perCells) => (b ? clamp(((b.maxX - b.minX + 1) * (b.maxY - b.minY + 1)) / (CELL * CELL * perCells), 1, 3) : 1);
/** How many lorries, with works on the map and of them at work. */
const lorriesFor = (works, busy) => (works ? clamp(1 + busy, 1, R.lorry.most) : 0);

/** n of a noun ([one, many]): "one bus", "14 cars". */
const nOf = (n, [one, many]) => `${n === 1 ? 'one' : n} ${n === 1 ? one : many}`;
/** A count said plainly: a whole number as it is, else to a tenth (Human's walkers are fewer after dark). */
const numSaid = (v) => (Number.isInteger(v) ? String(v) : (Math.round(v * 10) / 10).toFixed(1));
/** n of a noun as a sentence starts: "One bus", "14 cars", "No lorries". */
const nCap = (n, noun) => (n ? nOf(n, noun).replace(/^one/, 'One') : `No ${noun[1]}`);
/**
 * The Traffic card: how many there are on the ways, and why, in a sheet's words (w: words.js's traffic). now:
 * { busy: agents at work, bounds: the map's, stops: how many stops a bus calls at, yards: how many yards a lorry calls
 * at, works: [works on the map, of them at work], calls: { fire, police }: responders on their calls }. Its lines: the
 * rush (a few on a quiet day, more for each agent at work, more for the land), the buses for the stops, the lorries
 * for the works and the yards, and the responders out. { title, lines }.
 */
function trafficSays(now, w) {
  const { quiet, perBusy, most, perCells } = R.car;
  const busy = now.busy || 0;
  const scale = landScale(now.bounds, perCells);
  const cars = carsFor(busy, now.bounds);
  const whole = Number.isInteger(perBusy) || !Number.isInteger(perBusy * 2); // (half a one each: "3 more for every two")
  const work = whole ? `${numSaid(perBusy)} more ${busy === 1 ? 'for the one agent' : `for each ${busy ? `of the ${busy} agents` : 'agent'}`} at work`
    : `${perBusy * 2} more for every two agents at work (${busy} now)`;
  const capped = quiet + perBusy * busy > most ? `, ${most} at most` : '';
  const land = scale > 1 ? `; and ${numSaid(Math.round(scale * 10) / 10)} times that for the land, as many to a cell of it, up to 3 times` : '';
  const lines = [`${nCap(cars, w.car)}: ${numSaid(quiet)} ${w.quiet}, and ${work}${capped}${land}.${w.night ? ` ${w.night}` : ''}`];
  const buses = Math.min(now.stops || 0, R.bus.most);
  lines.push(buses ? `${nCap(buses, w.bus)}: one for each ${w.stop} facing ${w.ways}, ${R.bus.most} at most.`
    : `No ${w.bus[1]}: build ${w.stopA} facing ${w.ways} and one calls at it.`);
  const [works, worksBusy] = now.works || [0, 0];
  const yards = now.yards || 0;
  const atYards = yards ? `; and ${nOf(yards, w.yardCall)} calling at your ${nOf(yards, w.yard).replace(/^one /, '')}` : '';
  if (works) lines.push(`${nCap(lorriesFor(works, worksBusy), w.lorry)}: one while there are ${w.works} on the map, and one more for each of them at work (${worksBusy} now), ${R.lorry.most} at most${atYards}.`);
  else if (w.works) lines.push(`No ${w.lorry[1]}: they come with ${w.works}, an agent's building on ${w.industrial}${atYards}.`);
  else lines.push(yards ? `${nCap(yards, w.yardCall)}: one calling at each of your ${w.yard[1]}.` : `No ${w.lorry[1]}: build ${w.yardA || `a ${w.yard[0]}`} facing ${w.ways} and they call at it.`);
  const out = [['fire', 'in error'], ['police', 'waiting on you']].filter(([k]) => now.calls?.[k])
    .map(([k, why]) => `${nOf(now.calls[k], w[k])} at ${now.calls[k] === 1 ? 'an agent' : 'agents'} ${why}`);
  if (out.length) lines.push(`Out on a call: ${out.join('; ')}. Click one for its agent.`);
  return { title: w.title, lines };
}
/** Whether any responder's on its way in to a call (the world draws smoothly meanwhile). */
const rushingIn = (fleet) => (fleet || []).some((c) => !c.leaving && !c.served);

// the four ways a car can head: S and N along y (x across), E and W along x (y across)
const HEAD = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };
const ALONG_X = { E: true, W: true, S: false, N: false };
const SIGN = { E: 1, S: 1, W: -1, N: -1 };
const TURNS = { E: ['S', 'N'], W: ['S', 'N'], S: ['E', 'W'], N: ['E', 'W'] };
/**
 * The line of lane `dir` in street k (the street whose squares are CELL k + 6 and + 7 across): traffic heading S or E
 * keeps to the first lane's middle, N or W to the second's.
 */
const laneOf = (dir, k) => CELL * k + (dir === 'S' || dir === 'W' ? 6.5 : 7.5);
/** The street a lane's line is in. */
const streetOf = (v) => Math.floor((v - 6) / CELL);

const alongOf = (c) => (ALONG_X[c.dir] ? c.x : c.y);
const setAlong = (c, v) => { if (ALONG_X[c.dir]) c.x = v; else c.y = v; };

/**
 * Car c's plan for the next junction ahead of it: which (m, the street it crosses), and what it does there: straight
 * on (turn null), or turn to the way it'll head, at the point on its line where that lane is (at). Planned once it's a
 * square past the last one, so a car never turns twice in a junction.
 */
function plan(c) {
  const a = alongOf(c);
  const s = SIGN[c.dir];
  const m = s > 0 ? Math.floor((a + 1 - 7) / CELL) + 1 : Math.ceil((a - 1 - 7) / CELL) - 1;
  c.n = (c.n || 0) + 1;
  const r = hash2(c.seed * 131 + c.n, 977);
  const turn = r < 0.6 ? null : TURNS[c.dir][r < 0.8 ? 0 : 1];
  c.plan = { m, turn, at: turn ? laneOf(turn, m) : CELL * m + 7 + s }; // (straight on: past the junction's middle)
}

/** A new car: on a street in bounds b, heading one way or the other along it; n its number (its seed). */
function spawn(n, b, edge = false) {
  const r = (k) => hash2(n * 7919 + k, 4241);
  const dir = ['E', 'W', 'S', 'N'][Math.floor(r(1) * 4)];
  const [lo, hi] = ALONG_X[dir] ? [b.minY, b.maxY] : [b.minX, b.maxX]; // (the streets across: which one it's on)
  const k0 = Math.ceil((lo - 6) / CELL);
  const k1 = Math.floor((hi - 7) / CELL);
  const k = k1 >= k0 ? k0 + Math.floor(r(2) * (k1 - k0 + 1)) : 0;
  const [a0, a1] = ALONG_X[dir] ? [b.minX, b.maxX + 1] : [b.minY, b.maxY + 1]; // (and how far along it)
  const along = edge ? (SIGN[dir] > 0 ? a0 : a1) : a0 + r(3) * (a1 - a0);
  const c = { seed: n, dir, paint: R.car.paints[Math.floor(r(4) * R.car.paints.length)], x: 0, y: 0 };
  if (ALONG_X[dir]) [c.x, c.y] = [along, laneOf(dir, k)];
  else [c.x, c.y] = [laneOf(dir, k), along];
  plan(c);
  return c;
}

/** Car c on dt seconds: along its lane, turning where it planned to (cap: no further along it than that, waiting at a crossing). */
function drive(c, dt, cap = null) {
  let go = R.car.speed * dt;
  if (cap != null) go = Math.min(go, Math.max(0, (cap - alongOf(c)) * SIGN[c.dir]));
  for (let i = 0; i < 4 && go > 0; i++) {
    const s = SIGN[c.dir];
    const a = alongOf(c);
    const to = c.plan.at;
    const left = (to - a) * s; // (how far to the turn, or past the junction)
    if (left > go) { setAlong(c, a + s * go); return; }
    setAlong(c, to);
    go -= Math.max(0, left);
    if (c.plan.turn) c.dir = c.plan.turn;
    plan(c);
  }
}

const outOf = (c, b) => c.x < b.minX - 1 || c.x > b.maxX + 2 || c.y < b.minY - 1 || c.y > b.maxY + 2;
/**
 * Whether car c is on a lane off the land: turned at a junction just past its edge onto the street there, which runs
 * the length of the map outside it (the land stops a square short of the next street out, either side).
 */
const offLand = (c, b) => { const v = ALONG_X[c.dir] ? c.y : c.x; return ALONG_X[c.dir] ? v < b.minY || v > b.maxY + 1 : v < b.minX || v > b.maxX + 1; };

/**
 * The city's traffic (state: { cars, n }) on dt seconds, in bounds b, with busy agents at work: each car driven on;
 * one off the map (or off the land, turned onto the street past its edge) comes back in at an edge (or goes, if there are more than there should be now); and the first time,
 * about the streets, or as the work picks up, more, in from the edges. want: how many there should be (the lorries');
 * caps: how far along its lane each may go, for those waiting at a crossing (holds).
 */
function step(state, dt, b, busy, want = clamp(R.car.quiet + R.car.perBusy * busy, R.car.quiet, R.car.most), caps = null) {
  const first = !state.cars.length && !state.started;
  state.started = true;
  for (let i = state.cars.length - 1; i >= 0; i--) {
    const c = state.cars[i];
    drive(c, dt, caps?.get(c));
    if (!outOf(c, b) && !offLand(c, b)) continue;
    if (state.cars.length > want) state.cars.splice(i, 1);
    else state.cars[i] = spawn(state.n++, b, true);
  }
  while (state.cars.length < want) state.cars.push(spawn(state.n++, b, !first));
  return state;
}

/**
 * A bus for stop s (build.js: busStops), coming on at the edge of map b upstream of it; or for a yard (yardStops), a
 * lorry, the nth to call there (its paint, and the container it takes away: industry.js cargoOf).
 */
function busFor(s, b, n = 1) {
  const along = SIGN[s.dir] > 0 ? (ALONG_X[s.dir] ? b.minX : b.minY) - 1 : (ALONG_X[s.dir] ? b.maxX : b.maxY) + 2;
  const c = { bus: true, dir: s.dir, x: 0, y: 0, stop: s.at, lane: s.lane, kerb: s.kerb, served: false, pause: 0, pull: 0, dwell: s.dwell ?? R.bus.wait };
  if (s.lorry) Object.assign(c, { lorry: true, yard: s.id, n, paint: R.car.paints[hash(`${s.id}:${n}`) % R.car.paints.length], load: null });
  if (ALONG_X[s.dir]) [c.x, c.y] = [along, s.lane];
  else [c.x, c.y] = [s.lane, along];
  return c;
}
/** Bus c on dt seconds: along its street, slowing to its stop and pulling in, waiting there, and away again. True as it gets to its stop. */
function driveBus(c, dt, cap = null) {
  const s = SIGN[c.dir];
  if (c.pause > 0) {
    c.pause -= dt;
    c.pull = Math.min(1, c.pull + dt * 2);
    return;
  }
  const off = (c.stop - alongOf(c)) * s; // (how far ahead its stop is: less than 0 once it's past)
  const k = c.served ? clamp(-off / R.bus.slow, 0.25, 1) : clamp(off / R.bus.slow, 0.25, 1); // (slow by its stop, either side)
  const go = Math.min(R.car.speed * k * dt, cap == null ? Infinity : Math.max(0, (cap - alongOf(c)) * s)); // (and no further than a crossing lets it)
  if (!c.served && off <= go) {
    setAlong(c, c.stop);
    c.served = true;
    c.pause = c.dwell ?? R.bus.wait;
    return true;
  }
  setAlong(c, alongOf(c) + s * go);
  if (c.served) c.pull = Math.max(0, c.pull - dt * 1.5);
  return false;
}
/**
 * The buses (state.buses: stop id -> { stop, bus, wait, n }) on dt seconds in map b, for stops (build.js: busStops,
 * or yardStops for the lorries): a stop taken down, its bus goes; a bus off the map, the next comes on R.bus.gap seconds
 * later (or the stop's own gap). Those that got to their stops on this step: state.arrived.
 */
function stepBuses(state, dt, b, stops, caps = null) {
  state.buses ??= new Map();
  state.arrived = [];
  const want = new Map(stops.slice(0, R.bus.most).map((s) => [s.id, s]));
  for (const id of [...state.buses.keys()]) if (!want.has(id)) state.buses.delete(id);
  for (const [id, s] of want) {
    let L = state.buses.get(id);
    if (!L || L.stop.dir !== s.dir || L.stop.at !== s.at || L.stop.lane !== s.lane) { // (new, or its stop moved)
      L = { stop: s, bus: null, wait: 0 };
      state.buses.set(id, L);
    }
    if (!L.bus) {
      L.wait -= dt;
      if (L.wait <= 0) L.bus = busFor(s, b, (L.n = (L.n || 0) + 1));
      continue;
    }
    if (driveBus(L.bus, dt, caps?.get(L.bus))) state.arrived.push(L.bus);
    if (L.bus.served && outOf(L.bus, b)) { L.bus = null; L.wait = s.gap ?? R.bus.gap; }
  }
  return state;
}
const STOP_SHORT = 0.3; // (how far short of the line the first one's front stops: its barrier's there)
const QUEUE = 9;        // (squares back from a crossing that the traffic queues for it)
const BETWEEN = 0.14;   // (from one waiting to the next)
/**
 * Queues vehicles ([vehicle, half its length]) heading dir on lane for a stop line at line, into caps (vehicle -> how far
 * along its lane it may go; the nearer kept if it's held twice): the first one's front at the line, the rest one behind
 * another, as they come, up to QUEUE squares back. One whose front is past edge already (on the track, alongside the
 * call) goes on; one turning off before the line goes on; one over the line but not past edge stops where it is.
 */
function queueFor(caps, dir, lane, line, edge, vehicles) {
  const s = SIGN[dir];
  const q = [];
  for (const [c, half] of vehicles) {
    if (c.dir !== dir || Math.abs((ALONG_X[dir] ? c.y : c.x) - lane) > 0.45) continue;
    const a = alongOf(c);
    if ((edge - a) * s - half < -0.02) continue; // (its front's on the track: it clears it)
    const ahead = (line - a) * s - half; // (from its front to the line)
    if (ahead > QUEUE) continue;
    if (c.plan?.turn && (c.plan.at - a) * s < (line - a) * s) continue; // (it turns off before it gets there)
    q.push([ahead, c, half, a]);
  }
  q.sort((p, r) => p[0] - r[0]);
  let front = line;
  for (const [, c, half, a] of q) {
    const cap = s > 0 ? Math.max(a, front - half) : Math.min(a, front + half); // (never back: over the line, where it is)
    const was = caps.get(c);
    caps.set(c, was == null ? cap : s > 0 ? Math.min(was, cap) : Math.max(was, cap));
    front = cap - s * (half + BETWEEN);
  }
  return caps;
}
/**
 * How far along its lane each of vehicles ([vehicle, half its length]) may go, for those coming to a crossing that's
 * closed (train.js closedCrossings: { axis, k, a0 }): the first up to the line, the rest one behind another, as
 * they come. One on the crossing already, or turning off before it, goes on; one over the line but not yet on the
 * track (just turned in at a junction right by it) stops where it is. A Map, vehicle -> its cap.
 */
function holds(crossings, vehicles, caps = new Map()) {
  for (const x of crossings) {
    for (const dir of x.axis === 'x' ? ['E', 'W'] : ['S', 'N']) {
      const s = SIGN[dir];
      const edge = s > 0 ? x.a0 : x.a0 + 1; // (the track's near side)
      queueFor(caps, dir, laneOf(dir, x.k), edge - s * STOP_SHORT, edge, vehicles);
    }
  }
  return caps;
}
const ZEBRA_SHORT = 0.35; // (how far short of a zebra's middle the first one's front stops: its stripes, and a little more)
/**
 * The traffic held at the zebras in use (walks.js stepWalkers' crossing, each { along: the axis its street runs
 * along, k: the street, at: where along it the stripes are }): on both lanes of its street, the first short of the
 * stripes, the rest queued behind (queueFor). One already over the line goes on. Into caps, as holds() gives them.
 */
function crossingHolds(crossings, vehicles, caps = new Map()) {
  for (const x of crossings) {
    for (const dir of x.along === 'y' ? ['S', 'N'] : ['E', 'W']) {
      const line = x.at - SIGN[dir] * ZEBRA_SHORT;
      queueFor(caps, dir, laneOf(dir, x.k), line, line, vehicles);
    }
  }
  return caps;
}
const OPPOSITE = { E: 'W', W: 'E', S: 'N', N: 'S' };
/** A call's pace in (squares/s): the roster's, for its kind. */
const rushOf = (kind) => (typeof R.call.rush === 'object' ? R.call.rush[kind] ?? 1 : R.call.rush);
/**
 * The traffic held for the responders at their calls: each one parked at its call (served, not leaving) closes
 * its stretch of lane, its length and a little more, and the traffic coming up behind it queues as at a closed
 * crossing (queueFor). The roster's call.blocks says how much of the road a call takes: 'lane', its own lane (the
 * default: a vehicle at the kerb), or 'street', both lanes across (the oncoming traffic waits short of it too); either
 * one for every kind, or a kind -> one map. The responders themselves aren't held (vehicles that are in fleet are left
 * out): one on its way in to another call, or leaving, goes through. Into caps, as holds() gives them; a Map.
 */
function callHolds(fleet, vehicles, caps = new Map()) {
  const own = new Set(fleet);
  const others = vehicles.filter(([v]) => !own.has(v));
  for (const c of fleet) {
    if (!c.served || c.leaving) continue;
    const half = R.call.half[c.kind] ?? 0.5;
    const lo = c.stop - half - BETWEEN, hi = c.stop + half + BETWEEN; // (its stretch, with room to stand)
    const blocks = typeof R.call.blocks === 'object' ? R.call.blocks?.[c.kind] : R.call.blocks;
    const lanes = [[c.dir, c.lane]];
    if (blocks === 'street') lanes.push([OPPOSITE[c.dir], c.lane - c.kerb]); // (the other lane of its street: across, away from its kerb)
    for (const [dir, lane] of lanes) {
      const edge = SIGN[dir] > 0 ? lo : hi; // (the near end of its stretch, coming that way: the line, and past it, alongside)
      queueFor(caps, dir, lane, edge, edge, others);
    }
  }
  return caps;
}
/** Where bus c is drawn: on its lane, or over toward the kerb at its stop. */
const busAt = (c) => (ALONG_X[c.dir] ? [c.x, c.y + c.kerb * R.bus.pull * c.pull] : [c.x + c.kerb * R.bus.pull * c.pull, c.y]);
/** The middle of yard lorry c's flatbed, on the map: where the yard's crane sets its container. */
function bedOf(c) {
  const [bx, by] = busAt(c);
  const s = SIGN[c.dir];
  return ALONG_X[c.dir] ? [bx - s * R.lorry.bed, by] : [bx, by - s * R.lorry.bed];
}
/** How far through its wait at its yard lorry c is (0 as it pulls in, to 1), or null if it isn't waiting there. */
const callOf = (c) => (c?.served && c.pause > 0 ? clamp(1 - c.pause / c.dwell, 0, 1) : null);
/**
 * The vehicle answering agent id's call (a: { kind, gx, gy }, see's), to park at stop (emergency.js spotFor): fresh,
 * one coming on at the edge of map b upstream of it, its siren still to be heard; else (the call was already on when
 * the city first saw the agent) parked there already, its siren long since gone. With the roster's call.from, it
 * sets out from there instead (c.from: along its lane), and walks back to it when it's called off (walkCall).
 */
function answer(id, a, stop, b, fresh) {
  const c = { id, kind: a.kind, seed: hash(String(id)), gx: a.gx, gy: a.gy, dir: stop.dir, stop: stop.at, lane: stop.lane, kerb: stop.kerb,
    x: 0, y: 0, served: !fresh, pull: fresh ? 0 : 1, leaving: false, heard: !fresh };
  const home = R.call.from ? R.call.from(a, stop, b) : null;
  if (home != null) c.from = home;
  const along = !fresh ? stop.at : home != null ? home : SIGN[stop.dir] > 0 ? (ALONG_X[stop.dir] ? b.minX : b.minY) - 1 : (ALONG_X[stop.dir] ? b.maxX : b.maxY) + 2;
  if (ALONG_X[stop.dir]) [c.x, c.y] = [along, stop.lane];
  else [c.x, c.y] = [stop.lane, along];
  return c;
}
/**
 * Vehicle c on dt seconds: on its call, in fast, slowing for its stop, and pulling in to the kerb, then waiting there;
 * off it (c.leaving), pulling out and away at the cars' pace (or, called off before it got there, straight on). cap:
 * how far a crossing lets it go. True as it gets to its stop.
 */
function driveCall(c, dt, cap = null) {
  if (!c.leaving && c.served) { c.pull = Math.min(1, c.pull + dt * 2); return false; }
  const s = SIGN[c.dir];
  const off = (c.stop - alongOf(c)) * s; // (how far ahead its stop is: less than 0 once it's past)
  let go = c.leaving ? R.car.speed * (c.served ? clamp(-off / R.bus.slow, 0.25, 1) : 1) * dt : rushOf(c.kind) * clamp(off / (R.bus.slow * 1.5), 0.2, 1) * dt;
  if (cap != null) go = Math.min(go, Math.max(0, (cap - alongOf(c)) * s));
  if (!c.leaving && off <= go) {
    setAlong(c, c.stop);
    c.served = true;
    return true;
  }
  setAlong(c, alongOf(c) + s * go);
  if (c.leaving) c.pull = Math.max(0, c.pull - dt * 1.5);
  return false;
}
/**
 * Responder c on foot from a place of its own (c.from, the roster's call.from) on dt seconds: along its lane to its
 * stop, whichever way that is, at its kind's pace (c.way: the way it's heading); there, off the road onto the lot
 * (c.pull, 0 to 1 over 1/WALK_ON s: the sheet draws where to) and standing by; called off, back along its lane to
 * where it set out, at half that (c.home once it's there). On foot, it isn't held at a crossing. True as it gets to
 * its stop.
 */
const WALK_ON = 0.7;
function walkCall(c, dt) {
  if (!c.leaving && c.served) { c.pull = Math.min(1, c.pull + dt * WALK_ON); return false; }
  const to = c.leaving ? c.from : c.stop;
  const a = alongOf(c), d = to - a, go = rushOf(c.kind) * (c.leaving ? 0.5 : 1) * dt;
  if (d) c.way = Math.sign(d) === SIGN[c.dir] ? c.dir : OPPOSITE[c.dir];
  c.pull = c.leaving ? Math.max(0, c.pull - dt * 1.5) : 0;
  if (Math.abs(d) > go) { setAlong(c, a + Math.sign(d) * go); return false; }
  setAlong(c, to);
  if (c.leaving) { c.home = true; return false; }
  c.served = true;
  return true;
}
/**
 * The fire engines and police cars (state.fleet) on dt seconds in map b, for agents (id -> { kind: emergency.js KIND's
 * for its state, or null; gx, gy: its point }, as see() last found them). A vehicle whose agent's call is over (its
 * state's changed, it's gone, or it's moved) is off, lights out, and goes once it's off the map; each agent with a call
 * and none answering it gets one, parked by its tower clear of the rest (takenOn(dir, lane): [[from, to]] along that
 * lane taken already: the stops, the crossings). One whose call came on while the city was looking (looked: the world
 * has had its first word from the server) comes in from the edge, its siren going: its state's changed, or it's new
 * on the map already in trouble (a session resumed, under its new id). One already on when the city first looked (the
 * page just opened) is there already. Those that got to their stops on this step: state.arrived.
 */
function stepCalls(state, dt, b, agents, caps = null, takenOn = () => [], looked = true) {
  state.arrived = [];
  // (when each is sent and called off: the responders' rules, below every flow, public/responders.js)
  const answering = calls(state, agents, { looked, moved: R.call.moved });
  const parked = (dir, lane) => state.fleet.filter((c) => !c.leaving && c.dir === dir && c.lane === lane).map((c) => [c.stop - R.call.half[c.kind], c.stop + R.call.half[c.kind]]);
  for (const [id, a, fresh] of answering) {
    const stop = spotFor(kerbsOf(R.call.box({ gx: a.gx, gy: a.gy })), R.call.half[a.kind], (dir, lane) => [...takenOn(dir, lane), ...parked(dir, lane)]);
    state.fleet.push(answer(id, a, stop, b, fresh));
  }
  for (let i = state.fleet.length - 1; i >= 0; i--) {
    const c = state.fleet[i];
    if (c.from != null ? walkCall(c, dt) : driveCall(c, dt, caps?.get(c))) state.arrived.push(c);
    if (c.leaving && (c.home || outOf(c, b))) state.fleet.splice(i, 1);
  }
  return state;
}

/** What's taken along lane (heading dir) already, where a responder won't park (stops: the bus stops and yards; lines: the railway's): [[from, to]]. */
function takenOn(dir, lane, stops, lines) {
  const out = [];
  for (const s of stops) if (s.dir === dir && s.lane === lane) out.push([s.at - (s.lorry ? R.lorry.half : R.bus.half), s.at + (s.lorry ? R.lorry.half : R.bus.half)]);
  for (const l of lines) {
    for (const x of l.crossings) if ((x.axis === 'x') === ALONG_X[dir] && laneOf(dir, x.k) === lane) out.push([x.a0 - 0.2, x.a0 + 1.2]); // (a level crossing: its barriers)
  }
  return out;
}

export { CELL, useRoster, roster, HEAD, ALONG_X, SIGN, TURNS, laneOf, streetOf, alongOf, setAlong, plan, spawn, drive, outOf, step, carsFor, lorriesFor, landScale, trafficSays,
  busFor, driveBus, stepBuses, STOP_SHORT, QUEUE, BETWEEN, ZEBRA_SHORT, holds, callHolds, crossingHolds, queueFor, busAt, bedOf, callOf, answer, driveCall, walkCall, stepCalls, rushingIn, takenOn };
