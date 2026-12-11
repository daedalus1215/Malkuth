// Traffic: cars driving the streets, a lane each way, going straight on or turning at each junction as each pleases
// (by its own seed: the same car takes the same way); more of them the more agents are at work, a rush hour while
// they're busy; headlights and tail lights after dark. The world draws them among the rest, each at its depth
// (parkItems, its hook for things of a theme's own that move). And buses, for the stops you've built (build.js:
// busStops): one for each, along its street from the edge of the map, pulling in to the kerb at the stop for a few
// seconds, then on and off the map, and the next along a little later. A bus pulling in where you can see it is heard
// (sound.js: its brakes' sigh and its bell), now and then. And lorries, where there are works (works.js): one about
// the streets while there are any, and one more for each works at work, driving as the cars do. And for each
// container yard you've built (industry.js), a flatbed lorry along the street it faces, as a stop's bus: it pulls in,
// waits while the yard's crane sets a container on it, and drives off with it; the next a while later, sooner while
// agents are at work. And the goods trains on the railway you've laid (train.js), stepped on with the traffic: at a
// level crossing whose barriers are down, the cars, buses and lorries coming to it wait at the line, one behind
// another, till it opens. The more land there is (country.js: the suburbs grow, the country round them), the more cars,
// as many to a cell of it; and only those on the screen are drawn. And a fire engine for each agent in error, a police
// car for each waiting on you (emergency.js): in from the edge, faster than the cars, its siren heard as it comes on
// the screen, to the kerb by the agent's tower; it waits there, its lights going, till the agent's state changes, and
// then drives off, its lights out. And people on foot (walkers.js): out on the blocks' pavements, the park's
// footpaths and the civic square (Town flow's paths, walks.js), as many as the cars' rule says over their own numbers,
// fewer after dark; crossing the streets at the zebras, where the traffic stops for them. And a few waiting at each
// stop a bus calls at (Town flow's waiting.js), who get on when it pulls in; and a crowd out of a stadium's gates as
// its cheer dies away, walking off along the pavements and thinning out (walks.js crowdOut). A click on a car, a bus
// or a lorry (whatever the sheet draws for it) opens the one Traffic card: how many there are, and why (Town flow's).
import { iso, hash, hash2, clamp, ellipse, glow, faceCols, quadOnX, quadOnY, softShadow } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { DARK, HOUR } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { CELL } from './streets.js';
import { BUSY } from './palette.js';
import { busStops, yardStops, itemInfo, stadiums, cheering } from './build.js';
import { stepTrains, closedCrossings, trainItems } from './train.js';
import { cue, heardAt } from './sound.js';
import { container } from './works.js';
import { YARD_CALLS, craneAt, cargoOf, DROP, BED, GIRDER } from './industry.js';
import { lines } from './rail.js';
import { KIND, HALF, drawCall } from './emergency.js';
import { callFor } from '../../../responders.js';
import { towerBox } from './sites.js';
import { onWear } from '../../../townflow/wear.js';
import { stepWalkers, walkersFor, walkerAt, crowdOut } from '../../../townflow/walks.js';
import { stepWaiting, waitingFor, waitingAt } from '../../../townflow/waiting.js';
import { drawWalker, SPEED as WALK } from './walkers.js';
import { useRoster, roster, HEAD, ALONG_X, SIGN, laneOf, streetOf, plan, spawn, drive, step, carsFor, lorriesFor, busFor, driveBus, stepBuses, STOP_SHORT, holds, callHolds, crossingHolds, busAt, bedOf, callOf,
  answer, driveCall, stepCalls, rushingIn, takenOn as flowTakenOn } from '../../../townflow/traffic.js';

const SPEED = 1.3;    // squares a second
const QUIET = 6;      // cars with no agent at work
const PER_BUSY = 3;   // and more for each one that is
const MOST = 30;
const CARS_CELLS = 16; // (those for a map of about four cells by four: a bigger one has more, as many to a cell, up to thrice)
const MOST_WALKERS = 40; // (people on foot: the cars' numbers, but at most this many on a map of about four cells by four)
const WAITING = 3; // (people waiting at a stop, to a square of its frontage: three at a bus stop, six at a station)
const CROWD = 10;  // (people out of a stadium as its cheer dies away, by day: fewer after dark, as the walkers)
const MOST_LORRIES = 8;
const PAINT = ['#c0392b', '#2e6fbf', '#e8e4da', '#2b2f36', '#d9a13b', '#5a8f4e', '#8c8f96', '#7d4f9e', '#e07b39'];

// ---------- the buses ----------

const BUS_WAIT = 4;     // seconds at its stop
const BUS_GAP = 15;     // seconds from one leaving the map to the next coming on
const MOST_BUSES = 6;
const SLOW = 1.6;       // squares from its stop it slows over, and pulls away over
const PULL = 0.26;      // how far over to the kerb it pulls in, at its stop

// ---------- waiting at a level crossing ----------

const CAR_HALF = 0.31;
const LORRY_HALF = 0.475;
const BUS_HALF = 0.55;
const BED_BACK = 0.155; // (a lorry's flatbed's middle: this far back from its own, behind its cab)

/**
 * The yards' lorries (state.buses, as stepBuses keeps them) as their yards see them (industry.js YARD_CALLS): each
 * waiting at its yard, how far through its wait, which lorry it is, where its flatbed is. One past the moment its
 * container's set down has it on: it drives off with it.
 */
function callYards(state) {
  YARD_CALLS.clear();
  for (const [id, L] of state.buses || []) {
    const p = callOf(L.bus);
    if (p == null) continue;
    YARD_CALLS.set(id, { p, n: L.bus.n, bed: bedOf(L.bus) });
    if (p >= DROP) L.bus.load = cargoOf(id, L.bus.n);
  }
}

// ---------- the fire engines and the police cars ----------

const RUSH = 3.2;       // squares a second, coming in to a call: faster than the cars
const SIREN_QUIET = 8;  // (seconds at least from one siren heard to the next)
const MOVED = 0.01;     // (how far an agent's point may shift before its vehicle's sent again, to where it is now)

/** Whether any's on its way in to a call (the world draws smoothly meanwhile: theme.lively). */
const rushing = () => rushingIn(CALLS.fleet);

/** A bus: its long body in the city's livery, its windows down the side, its sign lit; its wheels and lights. */
function drawBus(ctx, c) {
  const along = ALONG_X[c.dir];
  const [bx, by] = busAt(c);
  const [w, d] = along ? [1.1, 0.36] : [0.36, 1.1];
  const [x0, y0] = [bx - w / 2, by - d / 2];
  const [cx, cy] = iso(bx, by);
  softShadow(ctx, cx + 3, cy + 3, 30, 11, 0.32 * (1 - DARK * 0.5));
  for (const [wx, wy] of along ? [[x0 + 0.18, y0 + d], [x0 + w - 0.2, y0 + d]] : [[x0 + w, y0 + 0.18], [x0 + w, y0 + d - 0.2]]) ellipse(ctx, ...iso(wx, wy, 2.2), 2.8, 2.4, dim('#1d1f24'));
  const body = dim('#2a8c82', 0.7);
  box(ctx, x0, y0, w, d, 11, faceCols(body), 1.5);
  box(ctx, x0 + 0.02, y0 + 0.02, w - 0.04, d - 0.04, 1.2, faceCols(dim('#f4f1ea', 0.7)), 12.5); // (its roof)
  const lit = DARK > 0.35;
  const glass = lit ? '#ffe9b0' : DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  // its windows, a band down the side toward you, and its stripe under them
  if (along) {
    quadOnY(ctx, y0 + d, x0 + 0.06, x0 + w - 0.06, 6.5, 10.5, glass);
    quadOnY(ctx, y0 + d, x0 + 0.04, x0 + w - 0.04, 4, 5.2, dim('#f6c343', 0.7));
  } else {
    quadOnX(ctx, x0 + w, y0 + 0.06, y0 + d - 0.06, 6.5, 10.5, glass);
    quadOnX(ctx, x0 + w, y0 + 0.04, y0 + d - 0.04, 4, 5.2, dim('#f6c343', 0.7));
  }
  // its end toward you: the front (heading S or E: its sign lit, its headlights) or its back
  const front = c.dir === 'S' || c.dir === 'E';
  const lamp = front ? (lit ? '#fff4c8' : dim('#f1f1ea')) : (lit ? '#ff4a3a' : dim('#b8302a'));
  if (c.dir === 'S' || c.dir === 'N') {
    quadOnY(ctx, y0 + d, x0 + 0.04, x0 + w - 0.04, 9, 11.5, front ? (lit ? '#ffd34d' : dim('#3d434e')) : body);
    for (const u of [0.05, 0.25]) quadOnY(ctx, y0 + d, x0 + u, x0 + u + 0.06, 2.5, 4.5, lamp);
  } else {
    quadOnX(ctx, x0 + w, y0 + 0.04, y0 + d - 0.04, 9, 11.5, front ? (lit ? '#ffd34d' : dim('#3d434e')) : body);
    for (const u of [0.05, 0.25]) quadOnX(ctx, x0 + w, y0 + u, y0 + u + 0.06, 2.5, 4.5, lamp);
  }
  if (lit && front) { const [hx, hy] = HEAD[c.dir]; glow(ctx, ...iso(bx + hx * 0.9, by + hy * 0.9, 2), 32, `rgba(255,236,180,${0.5 * DARK})`, 0.55); }
}

/** How many lorries there should be, with works works on the map and busy of them at work. */

/** A lorry heading dir: its box behind in white with its stripe, its cab in front in its paint; its wheels, its lights. */
function drawLorry(ctx, c) {
  const along = ALONG_X[c.dir];
  const [L, W] = [0.95, 0.34];
  const s = SIGN[c.dir];
  const [cx, cy] = iso(c.x, c.y);
  softShadow(ctx, cx + 3, cy + 3, 26, 10, 0.32 * (1 - DARK * 0.5));
  const a0 = (along ? c.x : c.y) - L / 2;
  const [cab0, cab1] = s > 0 ? [a0 + L - 0.27, a0 + L] : [a0, a0 + 0.27];
  const [box0, box1] = s > 0 ? [a0, a0 + L - 0.31] : [a0 + 0.31, a0 + L];
  const across0 = (along ? c.y : c.x) - W / 2;
  const at = (u0, u1, v0 = across0, v1 = across0 + W) => (along ? [u0, v0, u1 - u0, v1 - v0] : [v0, u0, v1 - v0, u1 - u0]);
  const wheels = [box0 + 0.14, box1 - 0.12, (cab0 + cab1) / 2];
  for (const u of wheels) ellipse(ctx, ...iso(...(along ? [u, across0 + W] : [across0 + W, u]), 2.2), 2.6, 2.3, dim('#1d1f24'));
  const paint = dim(c.paint, 0.7);
  const parts = [
    { u: box0, draw: () => {
      const [x0, y0, w, d] = at(box0, box1);
      if (c.flat) { // (a yard's: its flatbed, with its container on, or coming down on it from the crane)
        box(ctx, x0, y0, w, d, BED - 2, faceCols(dim('#5d6470', 0.7)), 2);
        const [cx0, cy0, cw, cd] = at(box0 + 0.02, box1 - 0.02, across0 + 0.03, across0 + W - 0.03);
        const z = c.load ? BED : c.hang?.z;
        if (z == null) return;
        if (!c.load) { // (its ropes, up to the girder)
          ctx.strokeStyle = dim('#3d434e');
          ctx.lineWidth = 0.7;
          for (const k of [0.25, 0.75]) {
            const [px, py] = along ? [cx0 + cw * k, cy0 + cd / 2] : [cx0 + cw / 2, cy0 + cd * k];
            ctx.beginPath();
            ctx.moveTo(...iso(px, py, z + 9));
            ctx.lineTo(...iso(px, py, GIRDER));
            ctx.stroke();
          }
        }
        container(ctx, cx0, cy0, cw, cd, z, dim(c.load || c.hang.col));
        return;
      }
      box(ctx, x0, y0, w, d, 12, faceCols(dim('#eceae4', 0.7)), 2);
      if (along) quadOnY(ctx, y0 + d, x0 + 0.05, x0 + w - 0.05, 6, 9, paint);
      else quadOnX(ctx, x0 + w, y0 + 0.05, y0 + d - 0.05, 6, 9, paint);
    } },
    { u: cab0, draw: () => {
      const [x0, y0, w, d] = at(cab0, cab1);
      box(ctx, x0, y0, w, d, 8, faceCols(paint), 2);
      const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
      if (along) quadOnY(ctx, y0 + d, x0 + 0.04, x0 + w - 0.04, 6, 9.5, glass);
      else quadOnX(ctx, x0 + w, y0 + 0.04, y0 + d - 0.04, 6, 9.5, glass);
    } },
  ].sort((p, q) => p.u - q.u);
  for (const p of parts) p.draw();
  const front = c.dir === 'S' || c.dir === 'E';
  const lit = DARK > 0.35;
  const lamp = front ? (lit ? '#fff4c8' : dim('#f1f1ea')) : (lit ? '#ff4a3a' : dim('#b8302a'));
  const [x0, y0, w, d] = at(a0 + L - 0.01, a0 + L); // (its end toward you: its front heading S or E, else its back)
  if (c.dir === 'S' || c.dir === 'N') for (const u of [0.04, 0.24]) quadOnY(ctx, y0 + d, across0 + u, across0 + u + 0.06, 3, 5, lamp);
  else for (const u of [0.04, 0.24]) quadOnX(ctx, x0 + w, across0 + u, across0 + u + 0.06, 3, 5, lamp);
  if (lit) {
    const [hx, hy] = HEAD[c.dir];
    if (front) glow(ctx, ...iso(c.x + hx * 0.8, c.y + hy * 0.8, 2), 30, `rgba(255,236,180,${0.5 * DARK})`, 0.55);
    else glow(ctx, ...iso(c.x - hx * 0.5, c.y - hy * 0.5, 4), 11, `rgba(255,60,40,${0.65 * DARK})`);
  }
}

/** A car at (x, y) heading dir: its body and cabin, its wheels, and its lights (lit after dark). */
function drawCar(ctx, c) {
  const along = ALONG_X[c.dir];
  const [w, d] = along ? [0.62, 0.32] : [0.32, 0.62];
  const [x0, y0] = [c.x - w / 2, c.y - d / 2];
  const [cx, cy] = iso(c.x, c.y);
  softShadow(ctx, cx + 2, cy + 2, 17, 7, 0.32 * (1 - DARK * 0.5));
  const body = dim(c.paint, 0.7);
  for (const [wx, wy] of along ? [[x0 + 0.12, y0 + d], [x0 + w - 0.12, y0 + d]] : [[x0 + w, y0 + 0.12], [x0 + w, y0 + d - 0.12]]) ellipse(ctx, ...iso(wx, wy, 2), 2.4, 2.1, dim('#1d1f24'));
  box(ctx, x0, y0, w, d, 5.5, faceCols(body), 1.5);
  const glass = DARK > 0.5 ? dim('#2b3a4c') : dim('#7fa6c2');
  const [cw, cd] = along ? [0.32, d - 0.06] : [w - 0.06, 0.32];
  box(ctx, c.x - cw / 2, c.y - cd / 2, cw, cd, 4, { top: faceCols(body).top, left: glass, right: glass }, 7);
  // its lights, on whichever end faces you: its front (heading S or E), else its back
  const front = c.dir === 'S' || c.dir === 'E';
  const lit = DARK > 0.35;
  const lamp = front ? (lit ? '#fff4c8' : dim('#f1f1ea')) : (lit ? '#ff4a3a' : dim('#b8302a'));
  const [hx, hy] = HEAD[c.dir];
  if (c.dir === 'S' || c.dir === 'N') for (const u of [0.05, 0.21]) quadOnY(ctx, y0 + d, x0 + u, x0 + u + 0.06, 3.5, 6, lamp);
  else for (const u of [0.05, 0.21]) quadOnX(ctx, x0 + w, y0 + u, y0 + u + 0.06, 3.5, 6, lamp);
  if (lit) {
    const [gx, gy] = iso(c.x + hx * 0.6, c.y + hy * 0.6, 2);
    if (front) glow(ctx, gx, gy, 30, `rgba(255,236,180,${0.5 * DARK})`, 0.55);
    else glow(ctx, ...iso(c.x - hx * 0.32, c.y - hy * 0.32, 4), 11, `rgba(255,60,40,${0.65 * DARK})`);
  }
}

// City's roster (Town flow's traffic: useRoster): its cars, lorries, buses, and fire engines and police cars
const ROSTER = {
  car: { speed: SPEED, paints: PAINT, quiet: QUIET, perBusy: PER_BUSY, most: MOST, perCells: CARS_CELLS, half: CAR_HALF, ways: 'streets', lit: true, draw: (ctx, c) => drawCar(ctx, c) },
  lorry: { most: MOST_LORRIES, half: LORRY_HALF, bed: BED_BACK, ways: 'streets', lit: true, draw: (ctx, c) => drawLorry(ctx, c) },
  bus: { wait: BUS_WAIT, gap: BUS_GAP, most: MOST_BUSES, slow: SLOW, pull: PULL, half: BUS_HALF, ways: 'streets', lit: true, draw: (ctx, c) => drawBus(ctx, c) },
  call: { rush: RUSH, moved: MOVED, half: HALF, box: towerBox, ways: 'streets', lit: true, draw: drawCall },
  walker: { speed: WALK, quiet: QUIET, perBusy: PER_BUSY, most: MOST_WALKERS, perCells: CARS_CELLS, ways: 'paths', crossing: 'zebra', waiting: WAITING, crowd: CROWD, lit: false, draw: drawWalker },
};
useRoster(ROSTER);

/** @type {{ cars: any[], n: number }} */
const TRAFFIC = { cars: [], n: 0 };
const LORRIES = { cars: [], n: 50000 }; // (their own seeds: their own ways about)
const YARD = { cars: [] }; // (the lorries calling at the yards you've built: state.buses, one a yard at a time)
const CALLS = { fleet: [] }; // (the fire engines and police cars: stepCalls)
const WALKERS = { walkers: [], n: 0, crossing: [] }; // (people on foot: walks.js stepWalkers)
const STOPS = {}; // (people waiting at the stops: waiting.js stepWaiting)
let PLOTS = null; // (the blocks on the map: the pavements the walkers walk)
let CHEERED = false; // (whether a stadium's crowd was cheering, the last frame: as it dies away, a crowd comes out)
let AGENTS = new Map(); // (each live agent's call and point, as see() last found them: stepCalls)
let LOOKED = false; // (whether the world's had its first word from the server: the agents it opened on)
let heardSiren = -Infinity;
let lastT = null;
let BOUNDS = null;
let BUSY_NOW = 0;
let WORLD = null; // (its camera: where a bus pulling in is heard from)
const BUS_QUIET = 6; // (seconds at least from one bus heard to the next: six stops, and it'd be a lot)
let heardBus = -Infinity;
let WORKS_NOW = [0, 0]; // (works on the map, and of them at work)
let VIEW = null; // (what's on the screen, on the map, with a margin: [x0, y0, x1, y1], or null for all of it)
/**
 * What the world tells the city each frame (backdropKey has it): the map's edges, how many agents are at work, and
 * how many are works (skyline.js marks each as it's drawn) and at work.
 */
function see(w) {
  WORLD = w;
  BOUNDS = w.bounds || BOUNDS;
  PLOTS = w.plots || PLOTS;
  VIEW = w.screenToWorld && w.W ? [...w.screenToWorld(-80, -120), ...w.screenToWorld(w.W + 80, w.H + 120)] : null;
  let n = 0;
  const works = [0, 0];
  const agents = new Map();
  for (const [id, e] of w.ents?.entries?.() || []) {
    if (e.gone != null) continue;
    const vs = e.a?.vs || e.a?.state;
    const busy = BUSY.has(vs);
    if (busy) n++;
    if (e.works) { works[0]++; if (busy) works[1]++; }
    // (each live agent's, for the fire engines and police cars: not one asleep from last time)
    if (!e.a?.asleep) agents.set(e.id ?? id, { kind: callFor(KIND, vs), gx: e.gx, gy: e.gy });
  }
  BUSY_NOW = n;
  WORKS_NOW = works;
  AGENTS = agents;
  LOOKED = !!w.fitted;
}

/** Everything on the streets, each with half its length (what waits at a crossing: holds). */
const onStreets = () => [...TRAFFIC.cars.map((c) => [c, CAR_HALF]), ...LORRIES.cars.map((c) => [c, LORRY_HALF]),
  ...[...(TRAFFIC.buses?.values() || [])].filter((L) => L.bus).map((L) => [L.bus, BUS_HALF]),
  ...[...(YARD.buses?.values() || [])].filter((L) => L.bus).map((L) => [L.bus, LORRY_HALF]),
  ...CALLS.fleet.map((c) => [c, HALF[c.kind]])];

/** What's taken along lane (heading dir) already, where a fire engine or police car won't park: [[from, to]] (Town flow's). */
const takenOn = (dir, lane) => flowTakenOn(dir, lane, [...busStops(), ...yardStops()], lines());

/** How many agents are at work, as see() last counted them (the boats on the river: boats.js). */
const busyNow = () => BUSY_NOW;

/**
 * What's on the ways now, for the Traffic card (Town flow's trafficSays): how many agents are at work, the map's
 * bounds, how many stops a bus calls at and yards a lorry does, the works on the map (and at work), and the
 * responders on their calls.
 */
function trafficNow() {
  const calls = { fire: 0, police: 0 };
  for (const c of CALLS.fleet) if (!c.leaving && c.kind in calls) calls[c.kind]++;
  return { busy: BUSY_NOW, bounds: BOUNDS, stops: busStops().length, yards: yardStops().length, works: WORKS_NOW, calls };
}
/** A click on a car, a bus or a lorry (whatever the sheet draws for it): the one Traffic card, for all of them. */
const TRAFFIC_CARD = Object.freeze({ traffic: true });
/** The box a click on one at map point (x, y) takes, half wide either side (for the world's hits). */
function trafficHit(x, y, half) {
  const [sx, sy] = iso(x, y);
  return { x0: sx - half, y0: sy - 20, x1: sx + half, y1: sy + 6, item: TRAFFIC_CARD };
}

/** The cars and the buses, driven on to time t, for the world to draw among the rest (its parkItems). */
function trafficItems(t) {
  if (!BOUNDS) return [];
  const dt = lastT == null ? 0 : clamp(t - lastT, 0, 0.25);
  lastT = t;
  stepTrains(dt, BUSY_NOW, t);
  const shut = closedCrossings();
  const streets = onStreets();
  const caps = callHolds(CALLS.fleet, streets, shut.length ? holds(shut, streets) : new Map()); // (held at a closed crossing, and behind a responder at its call)
  if (WALKERS.crossing.length) crossingHolds(WALKERS.crossing, streets, caps); // (and at a zebra someone's crossing)
  step(TRAFFIC, dt, BOUNDS, BUSY_NOW, carsFor(BUSY_NOW, BOUNDS), caps); // (as many as Town flow says, for those at work and the map's size)
  step(LORRIES, dt, BOUNDS, 0, lorriesFor(...WORKS_NOW), caps);
  stepBuses(TRAFFIC, dt, BOUNDS, busStops(), caps);
  stepBuses(YARD, dt, BOUNDS, yardStops(), caps);
  callYards(YARD);
  stepCalls(CALLS, dt, BOUNDS, AGENTS, caps, takenOn, LOOKED);
  const R = roster(); // (the worn sheet's: City's, or an era's on City's traffic)
  if (R.walker) stepWalkers(WALKERS, dt, PLOTS, walkersFor(carsFor(BUSY_NOW, BOUNDS, R.walker), DARK, HOUR), R.walker.speed, streets, laneOf, R.walker.crossing); // (none on its roster: nobody walking)
  else if (WALKERS.walkers.length) Object.assign(WALKERS, { walkers: [], crossing: [] });
  const cheer = !!cheering();
  if (CHEERED && !cheer && R.walker?.crowd && WALKERS.paths) for (const s of stadiums()) crowdOut(WALKERS, PLOTS, s, walkersFor(R.walker.crowd, DARK, HOUR), R.walker.speed, t);
  CHEERED = cheer;
  if (R.walker) stepWaiting(STOPS, dt, [...TRAFFIC.buses.values()].map((L) => L.stop), (s) => waitingFor(s, R.walker.waiting, DARK, HOUR), TRAFFIC.arrived); // (at the stops a bus calls at)
  else STOPS.stops?.clear();
  for (const c of CALLS.fleet) { // (one coming in to a call: its siren, heard the moment it comes on the screen, once)
    if (c.heard || c.leaving) continue;
    const at = heardAt(WORLD, c.x, c.y);
    if (!at.seen) { if (c.served) c.heard = true; continue; } // (there before it was ever seen: not now)
    c.heard = true;
    if (t - heardSiren < SIREN_QUIET) continue;
    heardSiren = t;
    cue(c.kind, at, c.seed % 1000);
  }
  for (const c of TRAFFIC.arrived) { // (one pulling in where you can see it: its brakes and bell, now and then)
    const at = heardAt(WORLD, ...busAt(c));
    if (!at.seen || t - heardBus < BUS_QUIET) continue;
    heardBus = t;
    cue('bus', at, Math.round(c.stop * 7 + c.lane));
  }
  // (each on the screen: those off it go on unseen)
  const seen = (c) => { if (!VIEW) return true; const [x, y] = iso(c.x, c.y); return x > VIEW[0] && x < VIEW[2] && y > VIEW[1] && y < VIEW[3]; };
  const out = TRAFFIC.cars.filter(seen).map((c) => ({ d: c.x + c.y, draw: (ctx) => { R.car.draw(ctx, c); return trafficHit(c.x, c.y, 14); } })); // (a click on any: the Traffic card)
  for (const c of LORRIES.cars) if (seen(c)) out.push({ d: c.x + c.y, draw: (ctx) => { R.lorry.draw(ctx, c); return trafficHit(c.x, c.y, 18); } });
  for (const L of TRAFFIC.buses.values()) if (L.bus) { const c = L.bus; const [bx, by] = busAt(c); out.push({ d: bx + by, draw: (ctx) => { R.bus.draw(ctx, c); return trafficHit(bx, by, 22); } }); }
  for (const L of YARD.buses.values()) { // (the yards' lorries: drawn pulled in, with what the crane's setting down on them)
    const c = L.bus;
    if (!c) continue;
    const [bx, by] = busAt(c);
    const p = callOf(c);
    const crane = p == null ? null : craneAt(p);
    const hang = crane?.load === 'lorry' ? { z: crane.z, col: cargoOf(c.yard, c.n) } : null;
    out.push({ d: bx + by, draw: (ctx) => { R.lorry.draw(ctx, { ...c, x: bx, y: by, flat: true, hang }); return trafficHit(bx, by, 18); } });
  }
  const zoom = WORLD?.cam?.z || 1;
  for (const c of CALLS.fleet) { // (on a call, its lights going, and a click on it picks out its agent; off it, lights out)
    if (!seen(c)) continue;
    const [bx, by] = busAt(c);
    out.push({ d: bx + by, draw: (ctx, tt) => { const hit = R.call.draw(ctx, { ...c, x: bx, y: by, on: !c.leaving }, tt ?? t, zoom); return c.leaving ? null : hit; } });
  }
  if (R.walker && WALKERS.paths) for (const w of WALKERS.walkers) { // (people on foot, those on the screen)
    const [x, y] = walkerAt(w, WALKERS.paths);
    if (seen({ x, y })) out.push({ d: x + y, draw: (ctx) => R.walker.draw(ctx, w, x, y) });
  }
  if (R.walker) for (const p of waitingAt(STOPS, busAt)) if (seen(p)) out.push({ d: p.x + p.y, draw: (ctx) => R.walker.draw(ctx, p.w, p.x, p.y) }); // (and those waiting at the stops)
  for (const it of trainItems()) { // (the goods trains, a car at a time; a click on one, its line's card)
    const id = it.line.ids.find(Boolean);
    out.push({ d: it.d, draw: (ctx, tt) => { const hit = it.draw(ctx, tt); return hit && id ? { ...hit, item: itemInfo(id) } : hit; } });
  }
  return out;
}

export { ROSTER, TRAFFIC, LORRIES, YARD, CALLS, WALKERS, STOPS, MOST_WALKERS, WAITING, CROWD, RUSH, SIREN_QUIET, answer, driveCall, stepCalls, rushing, takenOn, onStreets, SPEED, QUIET, PER_BUSY, MOST, CARS_CELLS, MOST_LORRIES, BUS_WAIT, BUS_GAP, MOST_BUSES, PULL, BUS_QUIET, laneOf, streetOf, plan,
  spawn, drive, step, lorriesFor, busFor, driveBus, stepBuses, busAt, bedOf, callOf, callYards, holds, STOP_SHORT, drawLorry, see, busyNow, trafficItems, trafficNow, TRAFFIC_CARD };

// (worn again: the streets empty, the first word heard again, as on a fresh page)
onWear(() => {
  for (const [s, init] of [[TRAFFIC, { cars: [], n: 0 }], [LORRIES, { cars: [], n: 50000 }], [YARD, { cars: [] }], [CALLS, { fleet: [] }], [WALKERS, { walkers: [], n: 0, crossing: [] }], [STOPS, {}]]) {
    for (const k of Object.keys(s)) delete s[k];
    Object.assign(s, init);
  }
  AGENTS = new Map();
  LOOKED = false;
  heardSiren = heardBus = -Infinity;
  lastT = BOUNDS = WORLD = VIEW = PLOTS = null;
  CHEERED = false;
  BUSY_NOW = 0;
  WORKS_NOW = [0, 0];
});
