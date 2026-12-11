// Your railway (PARK.md: The railway): a station you build, and a train round the park on its own line.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, clamp, poly } from '../../../draw.js';
import { BOUNDS } from './map.js';
import { S, sprite } from './sprites.js';
import { overlaps } from './placement.js';
import { ITEMS, wall, HIDE_ITEMS } from './items.js';
import { NOW } from './tick.js';
import { CUES } from './fireworks.js';

// ---------- your railway: a station you build, and a train round the park on its own line (PARK.md: The railway) ----------
//
// Build a station and a line is laid round the park, RAIL_IN tiles in from the map's edge, its corners rounded; a train
// runs it, once round and then a stop at the station, on a timetable by the time of day, so every page has it in the
// same place. The station only goes on the line (its ghost snaps to it, and shows the line it would lay), on the line's
// inside. The side it's on runs past it whatever the map does after (a new area growing it); the other three keep to
// the map's edges. Nothing else of yours goes on the line, nor a chat's ride; lamps and wild trees give way to it.

const RAIL_IN = 2;        // the line's tiles, this far in from the map's edge
const RAIL_R = 1.5;       // its corners' radius, in tiles
const RAIL_W = 0.45;      // half its width, for what's in its way (exactly its row of tiles)
const TRAIN_V = 2;        // tiles a second, at speed
const TRAIN_ACCEL = 2;    // seconds getting up to it, and slowing to a stop
const TRAIN_DWELL = 8;    // seconds at the station, each time round
const TRAIN_CARS = 4;     // the engine and three carriages
const TRAIN_CAP = 2 * (TRAIN_CARS - 1); // its riders: two to a carriage
const TRAIN_BOARD = 3;    // seconds a full load takes to get off at the station (and on), one at a time
const TRAIN_CALL = 15;    // seconds before it's due in that its station calls for riders
const CAR_GAP = 1.05;     // tiles from one car's middle to the next's
let RAIL = null;          // the line as laid (railway), kept till what it's laid from changes
let WHISTLED = null;      // the trip the train last whistled leaving on
let TRAIN = null;         // who's aboard as this page has it, a ride's load for the crowd to board (trainOf)

const stationOf = () => { for (const [id, it] of ITEMS) if (it.kind === 'station') return [id, it]; return null; };
/** The line's sides with no station to say otherwise (their middles, in tiles): { x0, x1, y0, y1 }. */
const ringLines = (b) => ({ x0: b.minX + RAIL_IN + 0.5, x1: b.maxX - RAIL_IN + 0.5, y0: b.minY + RAIL_IN + 0.5, y1: b.maxY - RAIL_IN + 0.5 });
/**
 * A station's top corner on side of lines at u along it (side 0: the front left, +y; 1: the front right, +x; 2: the
 * back right, -y; 3: the back left, -x), on the line's inside, the line running along its outer edge.
 */
const stationSpot = (L, side, u) => [[Math.round(u - 1), L.y1 - 2.5], [L.x1 - 2.5, Math.round(u - 1)], [Math.round(u - 1), L.y0 + 0.5], [L.x0 + 0.5, Math.round(u - 1)]][side];
/** Which side of the line (as the map has it now) a station at spot stands on, or null for none. */
function sideOfSpot(spot) {
  if (!BOUNDS) return null;
  const L = ringLines(BOUNDS);
  const side = [spot[1] === L.y1 - 2.5, spot[0] === L.x1 - 2.5, spot[1] === L.y0 + 0.5, spot[0] === L.x0 + 0.5].indexOf(true);
  return side < 0 ? null : side;
}
/** What a station put at spot keeps of where it is ({ side }), so its line runs past it after the map's changed. */
const stationSide = (kind, spot, was) => (kind === 'station' ? { side: sideOfSpot(spot) ?? was ?? 0 } : {});

/** Where a station goes for the pointer at at: the nearest side of the line, clear of its corners. { spot, side, lines, ok, why } */
function snapStation(at, id) {
  const spot0 = [Math.round(at[0] - 1), Math.round(at[1] - 1)];
  if (!BOUNDS) return { spot: spot0, ok: false, why: 'Not yet' };
  const st = stationOf();
  if (st && st[0] !== id) return { spot: spot0, ok: false, why: 'The park has its station' };
  const L = ringLines(BOUNDS);
  const d = [Math.abs(at[1] - L.y1), Math.abs(at[0] - L.x1), Math.abs(at[1] - L.y0), Math.abs(at[0] - L.x0)];
  const side = d.indexOf(Math.min(...d));
  const [lo, hi] = side % 2 ? [L.y0, L.y1] : [L.x0, L.x1];
  if (hi - lo < 2 * RAIL_R + 4) return { spot: spot0, ok: false, why: 'The park is too small for a railway' };
  const u = clamp(side % 2 ? at[1] : at[0], lo + RAIL_R + 1.5, hi - RAIL_R - 1.5);
  return { spot: stationSpot(L, side, u), side, lines: L, ok: true };
}

/** The line laid from lines, its station on side at spot: { x0, x1, y0, y1, side, segs, length, stop }. */
function railFor(lines, side, spot) {
  const L = { ...lines };
  if (side === 0) L.y1 = spot[1] + 2.5; else if (side === 1) L.x1 = spot[0] + 2.5; else if (side === 2) L.y0 = spot[1] - 0.5; else L.x0 = spot[0] - 0.5;
  const { x0, x1, y0, y1 } = L;
  const R = RAIL_R;
  // round it the one way (+x along the back right, +y down the front right, back along the front left, up the back
  // left): straight sides and quarter-circle corners, each with where along the line it starts (s)
  const segs = [];
  const line = (a, b) => segs.push({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
  const arc = (c, a0) => segs.push({ c, a0, len: (R * Math.PI) / 2 });
  line([x0 + R, y0], [x1 - R, y0]); arc([x1 - R, y0 + R], -Math.PI / 2);
  line([x1, y0 + R], [x1, y1 - R]); arc([x1 - R, y1 - R], 0);
  line([x1 - R, y1], [x0 + R, y1]); arc([x0 + R, y1 - R], Math.PI / 2);
  line([x0, y1 - R], [x0, y0 + R]); arc([x0 + R, y0 + R], Math.PI);
  let length = 0;
  for (const g of segs) { g.s = length; length += g.len; }
  // where the engine stops: the train's middle along the platform, the station's side's straight (0: the front left's)
  const g = segs[[4, 2, 0, 6][side]];
  const mid = [spot[0] + 1, spot[1] + 1];
  const along = ((mid[0] - g.a[0]) * (g.b[0] - g.a[0]) + (mid[1] - g.a[1]) * (g.b[1] - g.a[1])) / g.len;
  const stop = (g.s + clamp(along, 0, g.len) + ((TRAIN_CARS - 1) * CAR_GAP) / 2) % length;
  return { ...L, side, segs, length, stop };
}

/** The line as it's laid now, or null (no station, or no map yet). */
function railway() {
  const st = stationOf();
  if (!st || !BOUNDS) return null;
  const it = st[1];
  const key = `${BOUNDS.minX},${BOUNDS.maxX},${BOUNDS.minY},${BOUNDS.maxY}|${it.at}|${it.side ?? 0}`;
  if (RAIL?.key !== key) RAIL = { ...railFor(ringLines(BOUNDS), it.side ?? 0, it.at), key };
  return RAIL;
}

/** The point s along rail (wrapping round): { x, y, h (which way it runs there, radians) }. */
function railPoint(rail, s) {
  s = ((s % rail.length) + rail.length) % rail.length;
  let g = rail.segs[rail.segs.length - 1];
  for (const seg of rail.segs) if (s < seg.s + seg.len) { g = seg; break; }
  const u = s - g.s;
  if (g.a) {
    const k = g.len ? u / g.len : 0;
    return { x: g.a[0] + (g.b[0] - g.a[0]) * k, y: g.a[1] + (g.b[1] - g.a[1]) * k, h: Math.atan2(g.b[1] - g.a[1], g.b[0] - g.a[0]) };
  }
  const a = g.a0 + u / RAIL_R;
  return { x: g.c[0] + RAIL_R * Math.cos(a), y: g.c[1] + RAIL_R * Math.sin(a), h: a + Math.PI / 2 };
}

/** The line's four straights' strips, for what's in its way: [x0, y0, x1, y1] each. */
const railBands = (r, w = RAIL_W) => [[r.x0 - w, r.y0 - w, r.x1 + w, r.y0 + w], [r.x1 - w, r.y0 - w, r.x1 + w, r.y1 + w],
  [r.x0 - w, r.y1 - w, r.x1 + w, r.y1 + w], [r.x0 - w, r.y0 - w, r.x0 + w, r.y1 + w]];
/** Whether box (tiles) is on rail's line. */
const onRail = (rail, box) => railBands(rail).some((b) => overlaps(box, b));
/** Whether a lamp, tree or bush at (gx, gy) stands on the line (it gives way). */
const onLine = (gx, gy) => { const r = HIDE_ITEMS ? null : railway(); return !!r && railBands(r, 0.8).some((b) => gx >= b[0] && gx <= b[2] && gy >= b[1] && gy <= b[3]); };

/**
 * Where the train is at t (seconds, the time of day's): its engine s along rail, whether it's moving, which trip it's
 * on, and how long since it left. A trip: from the station, getting up to speed, once round, slowing to a stop there.
 */
function trainAt(rail, t) {
  const v = TRAIN_V;
  const a = TRAIN_ACCEL;
  const run = rail.length / v + a;
  const P = run + TRAIN_DWELL;
  const trip = Math.floor(t / P);
  const p = t - trip * P;
  if (p < TRAIN_DWELL) return { s: rail.stop, moving: false, trip, since: null };
  const tau = p - TRAIN_DWELL;
  const d = tau < a ? (v * tau * tau) / (2 * a) : tau < run - a ? (v * a) / 2 + v * (tau - a) : rail.length - (v * (run - tau) ** 2) / (2 * a);
  return { s: (rail.stop + d) % rail.length, moving: true, trip, since: tau };
}
// Guests ride the train (PARK.md: The railway). As it comes in, its station calls for riders: guests about it queue
// at its front door. At the station, who's aboard gets off there first, then the queue gets on, one at a time, till
// it's full or its doors close; it leaves on time, full or not, and the rest go back to the crowd. The area whose
// ground the station's on does the walking (boardAndUnload, as for a ride); a station on no area's ground has no
// crowd, and its train fills and empties as it goes (tripLoad), as does a trip under way when the page opened.

/** A trip's riders when no crowd boarded it: 2 to TRAIN_CAP, the same in every page. */
const tripLoad = (trip) => 2 + (hash(`train:${trip}`) % (TRAIN_CAP - 1));
/** A station's front door, on the park's side (door), the way out from it into the park (n) and along it (t). */
function stationDoor(it) {
  const [x, y] = it.at;
  const side = it.side ?? 0;
  const n = [[0, -1], [-1, 0], [0, 1], [1, 0]][side];
  return { door: [[x + 1, y - 0.3], [x - 0.3, y + 1], [x + 1, y + 2.3], [x + 2.3, y + 1]][side], n, t: [-n[1], n[0]] };
}
/** The train's riders for station id (it), as the crowd boards them: { id 'train', train, door, n, t, load }. */
function trainOf(id, it) {
  if (TRAIN?.stn !== id) {
    const rail = railway();
    const at = rail ? trainAt(rail, wall() / 1000) : null;
    // (the page just opened: a trip under way has riders aboard, and they'll get off at the station)
    TRAIN = { id: 'train', train: true, stn: id, seen: null, crowd: null,
      load: { riders: at?.moving ? tripLoad(at.trip) : 0, out: 0, calling: false, callAt: 0, doors: !at?.moving, stop: null } };
  }
  return Object.assign(TRAIN, stationDoor(it));
}
/**
 * The train's riders a step on, by where it is on its timetable (from its area's crowd, crowd true, or with none about
 * it): its next stop near, its station calls for riders, and who's aboard will get off there; at the station, its
 * doors are open (L.doors) till just before it leaves, and then the call's over.
 */
function trainStep(o, crowd) {
  const L = o.load;
  const rail = railway();
  if (!rail) return Object.assign(L, { calling: false, out: 0 });
  const t = wall() / 1000;
  const at = trainAt(rail, t);
  const P = rail.length / TRAIN_V + TRAIN_ACCEL + TRAIN_DWELL;
  const into = t - at.trip * P; // (seconds into this trip: its wait at the station first)
  L.doors = !at.moving;
  if (!crowd) return Object.assign(L, { riders: tripLoad(at.trip), out: 0, calling: false, stop: null });
  const stop = at.moving ? at.trip + 1 : at.trip; // the stop it's at, or coming in to
  if (L.stop !== stop && (at.moving ? P - into : 0) <= Math.min(TRAIN_CALL, P - TRAIN_DWELL - 1)) {
    Object.assign(L, { stop, out: L.riders, calling: true, callAt: NOW });
  }
  if (at.moving ? L.stop !== stop : into > TRAIN_DWELL - 0.5) L.calling = false; // (gone, or its doors closing)
  return L;
}
/** The station's word on its train, for its menu: { aboard, due (seconds till it's in; 0 at the station) }. */
function trainInfo() {
  const rail = railway();
  if (!rail) return null;
  const t = wall() / 1000;
  const at = trainAt(rail, t);
  const P = rail.length / TRAIN_V + TRAIN_ACCEL + TRAIN_DWELL;
  return { aboard: TRAIN ? TRAIN.load.riders : at.moving ? tripLoad(at.trip) : 0, due: at.moving ? Math.ceil(P - (t - at.trip * P)) : 0 };
}

/** A car's sprite frame for heading h: the nearest of the four ways a line runs (0: +x, 1: +y, 2: -x, 3: -y). */
const carDir = (h) => ((Math.round(h / (Math.PI / 2)) % 4) + 4) % 4;

/** The train, for the world to draw among the rest: a drawable for each car. */
function trainCars() {
  const rail = HIDE_ITEMS ? null : railway();
  if (!rail || !S.meta?.train) return [];
  const at = trainAt(rail, wall() / 1000);
  // (a whistle as it leaves: only just leaving, so a page opened mid-trip doesn't)
  if (at.moving && at.since < 1 && WHISTLED !== at.trip) { WHISTLED = at.trip; CUES.push({ kind: 'train-whistle', seed: at.trip }); }
  const out = [];
  // (who's aboard, the carriages filled from the front: two, one or nobody in each)
  const aboard = TRAIN ? TRAIN.load.riders : at.moving ? tripLoad(at.trip) : 0;
  const idx = S.meta.train.index || {};
  for (let i = 0; i < TRAIN_CARS; i++) {
    const p = railPoint(rail, at.s - i * CAR_GAP);
    const dir = carDir(p.h);
    const k = ['carempty', 'carhalf', 'car'][clamp(aboard - 2 * (i - 1), 0, 2)];
    const frame = !i ? `engine${dir}` : idx[k + dir] != null ? k + dir : `car${dir}`; // (a strip from before: always two)
    out.push({ d: p.x + p.y + 0.3, frame, draw: (ctx) => { const [x, y] = iso(p.x, p.y); sprite(ctx, 'train', frame, x, y, undefined, 1, { seed: i }); return null; } }); // (seed: its riders, drawn, by which car it is)
  }
  return out;
}

/** The engine's steam: puffs from its chimney, each left where it was let out, rising, spreading and fading. */
function drawSteam(ctx) {
  const rail = HIDE_ITEMS ? null : railway();
  if (!rail || !S.meta?.train) return;
  const now = wall() / 1000;
  const LIFE = 1.6;
  ctx.save();
  for (let k = 0; k < 7; k++) {
    const age = ((now / LIFE + k / 7) % 1) * LIFE;
    const at = trainAt(rail, now - age);
    const p = railPoint(rail, at.s + 0.28); // (its chimney, at the engine's front)
    const [x, y] = iso(p.x, p.y);
    const f = age / LIFE;
    ctx.fillStyle = `rgba(240,240,236,${(at.moving ? 0.6 : 0.3) * (1 - f)})`;
    ctx.beginPath();
    ctx.arc(x + f * 6, y - 26 - f * 22, 2.5 + f * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The line, laid on the ground: a gravel bed, sleepers across it, two rails along (ghost: green or red, see-through). */
function drawRail(ctx, rail, { ghost } = {}) {
  const step = 0.25;
  const n = Math.ceil(rail.length / step);
  // (its points, worked out once for each laying: while the camera moves, the ground's drawn every frame)
  const pts = rail.samples || (rail.samples = Array.from({ length: n + 2 }, (_, i) => railPoint(rail, i * step)));
  const at = (i, off) => { const p = pts[i]; return iso(p.x - Math.sin(p.h) * off, p.y + Math.cos(p.h) * off); };
  ctx.save();
  if (ghost != null) ctx.globalAlpha *= 0.7;
  for (let i = 0; i < n; i++) { // the bed
    poly(ctx, [at(i, -0.42), at(i + 1, -0.42), at(i + 1, 0.42), at(i, 0.42)], ghost == null ? '#a39a8a' : ghost ? '#8fd98f' : '#e08a80');
  }
  if (ghost == null) {
    ctx.strokeStyle = '#5d3d22'; // the sleepers
    ctx.lineWidth = 2.5;
    for (let i = 0; i < n; i += 2) {
      const [a, b] = at(i, -0.32);
      const [c, d] = at(i, 0.32);
      ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    }
    for (const [off, col] of [[-0.17, '#7d858e'], [0.17, '#7d858e'], [-0.15, '#c9d0d6'], [0.19, '#c9d0d6']]) { // the rails, lit along an edge
      ctx.strokeStyle = col;
      ctx.lineWidth = col === '#7d858e' ? 2 : 0.8;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) { const [x, y] = at(i, off); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }
  ctx.restore();
}

// (set from the other modules: what's imported can't be assigned to)
const setRail = (v) => (RAIL = v);
const setTrain = (v) => (TRAIN = v);

export { RAIL_R, TRAIN_DWELL, TRAIN_CARS, TRAIN_CAP, TRAIN_BOARD, TRAIN_CALL, CAR_GAP, TRAIN, ringLines,
  sideOfSpot, stationSide, snapStation, railFor, railway, railPoint, railBands, onRail, onLine, trainAt, tripLoad,
  stationDoor, trainOf, trainStep, trainInfo, trainCars, drawSteam, drawRail, setRail, setTrain };
