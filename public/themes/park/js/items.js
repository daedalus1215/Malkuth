// Your park (PARK.md: Your park): what you've built that no chat stands for, and the tickets it costs.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, hash2, poly } from '../../../draw.js';
import { dim } from '../../../fieldguide/dim.js';
import { BOUNDS } from './map.js';
import { RIDES, rideAt } from './buildings.js';
import { S, ensure, sprite } from './sprites.js';
import { PLACED, keepPlaced, RIDE_SINK, HELD, placedOf, takes, overlaps } from './placement.js';
import { TRAIN, ringLines, sideOfSpot, stationSide, snapStation, railFor, railway, onRail, trainOf, trainStep,
  trainInfo, trainCars, drawRail, setTrain } from './railway.js';
import { tileKey, index, clash, newId, walkSiteAt, walkwayOf, walkTile, drawWalkGhost } from './walkways.js';
import { NOW, setNow } from './tick.js';
import { rideMeta, ENTS } from './rides.js';
import { TRAVEL, stepTravel } from './visitors.js';
import { onGate, GATE_WHY, gateDrawables, stepGate, drawGuest } from './gate.js';
import { BOUND_WHY, boundaryDrawables, onBoundary, boundDepth } from './boundary.js';
import { SEASON } from './seasons.js';
import { setTickets } from '../../../tickets.js';
import { itemStore } from '../../../items.js';

// ---------- your park: what you've built that no chat stands for (PARK.md: Your park) ----------
//
// Scenery and rides of your own, paid for in tickets (public/tickets.js: one balance with the city's buildings,
// earned by the work, taken in by what you've built, less what stands now). A chat's ride wears its signs (its name,
// its bubble, its rings, its arcade of stalls) and moves with its turns; nothing you build wears any of them, so the
// work stays easy to read.
// what each costs, how big it is (tiles a side), and how it's drawn: a scenery sprite's frame (or its first, of
// frames of them, played at fps), or a ride's; block: guests walk round it, not through it; laid: put down a square at
// a time, a drag laying a run of them, and drawn on the ground (a walkway: Walkways, below)
const SCENERY = {
  walkway: { title: 'Walkway', price: 2, laid: true }, // (a square's: guests walk faster on it)
  oak: { title: 'Oak tree', price: 5, sprite: 'tree', frame: 'oak' },
  pine: { title: 'Pine tree', price: 5, sprite: 'tree', frame: 'pine' },
  bush: { title: 'Bush', price: 5, sprite: 'bush', frame: 'bush' },
  bench: { title: 'Bench', price: 5, sprite: 'bench', frame: 'bench' },
  lamp: { title: 'Lamp', price: 5, sprite: 'lamp', frame: 'lit0' },
  flowers: { title: 'Flower bed', price: 10 },
  restrooms: { title: 'Restrooms', price: 20, sprite: 'restrooms', frame: 'restrooms', block: true },
  photobooth: { title: 'Photo stand', price: 30, sprite: 'photobooth', frame: 'photobooth', frames: 12, fps: 4 }, // (its flash, every 3 s)
  picnic: { title: 'Picnic lawn', price: 40, size: 2, sprite: 'picnic', frame: 'picnic' }, // (walked onto, to its blankets)
  garden: { title: 'Garden', price: 50, size: 2, sprite: 'garden', frame: 'garden', block: true },
  fountain: { title: 'Fountain', price: 60, size: 2, sprite: 'fountain', block: true },
  pond: { title: 'Pond', price: 80, size: 2, sprite: 'pond', frame: 'pond', block: true },
  foodcourt: { title: 'Food court', price: 100, size: 2, sprite: 'foodcourt', frame: 'foodcourt' }, // (walked into, to its carts)
  bandstand: { title: 'Bandstand', price: 120, size: 2, sprite: 'bandstand', frame: 'bandstand', block: true },
  lake: { title: 'Lake', price: 140, size: 3, sprite: 'lake', frame: 'lake', frames: 16, fps: 4, block: true },
  fireworks: { title: 'Fireworks stand', price: 150, sprite: 'fireworks', frame: 'fireworks' },
  maze: { title: 'Hedge maze', price: 160, size: 3, sprite: 'maze', frame: 'maze', frames: 24, fps: 6, block: true },
  swanboats: { title: 'Swan boats', price: 200, size: 3, sprite: 'swanboats', frame: 'swanboats', frames: 24, fps: 4, block: true },
  station: { title: 'Railway station', price: 250, size: 2, sprite: 'station', frame: 'station', block: true }, // (and its line, and a train: The railway)
};
const RIDE_PRICE = 300;
const RIDE_PAINT = '#f2ead8'; // (yours are in the park's own white: no chat's model colour is)
const isRideKind = (kind) => !SCENERY[kind]; // (what isn't scenery is a ride: known before the sprites are in)
const RIDE_TITLES = {
  bumpercars: 'Bumper cars', carousel: 'Carousel', coaster: 'Roller coaster', dinocoaster: 'Dinosaur coaster', droptower: 'Drop tower',
  ferris: 'Ferris wheel', haunted: 'Haunted house', helterskelter: 'Helter-skelter', logflume: 'Log flume', octopus: 'Octopus splash pad',
  pirateship: 'Pirate ship', swing: 'Swing ride', teacups: 'Teacups',
};
const titleOf = (kind) => SCENERY[kind]?.title || RIDE_TITLES[kind] || S.meta?.[kind]?.title || kind.replace(/^./, (c) => c.toUpperCase());
const priceOf = (kind) => SCENERY[kind]?.price ?? RIDE_PRICE;
const sizeOf = (kind) => SCENERY[kind]?.size || (isRideKind(kind) ? 3 : 1);
/** The ground an item takes: its own square, and for a ride the hedge round it as well (a ride's arcade's room). */
const itemBox = (it) => (isRideKind(it.kind) ? takes(it.at) : [it.at[0], it.at[1], it.at[0] + sizeOf(it.kind), it.at[1] + sizeOf(it.kind)]);

// what stands, by id ({ kind, at, rev }), as the server has it (lib/towns.js: park); the day the park opened: Park
// flow's store of built items (public/items.js, below the flows: the city keeps its own the same way)
let OPENED = null;
let ITEMS_V = 0; // (ITEMS's version: one more each time what's in it changes, for what's worked out from it: index)
let wall = () => Date.now(); // (the time of day, not the world's clock: what's built counts from when it was)
let ITEM_SINK = null; // (the app's: posts to the server)
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const STORE = itemStore({
  key: 'park', priceOf, newId: () => newId(), clock: () => wall(), today: localDate,
  openedOf: (park) => park?.opened || null, onChange: () => { ITEMS_V++; }, onOpened: (v) => { OPENED = v; },
});
const ITEMS = STORE.items;
const TAKEN = STORE.taken; // what each item taken down had taken in, by its id, kept (lib/towns.js: park.takings)

/** What the server has ({ opened, items, takings }): taken as every page's word. True if anything changed. */
const adoptItems = (park) => STORE.adopt(park);
/** From now on, each item built, moved or taken down goes to sink. */
function syncItems(sink) { ITEM_SINK = sink; STORE.sync(sink); }
/** What item it has taken in so far, in tickets (not yet whole). */
const takingsOf = (it, now = wall()) => STORE.takingsOf(it, now);
/** What item it takes in an hour, as it is now. */
const rateOf = (it, now = wall()) => STORE.rateOf(it, now);
/** The tickets to spend (public/tickets.js), park and city together, by the park's clock. */
const tickets = () => STORE.tickets();

/** What you can build, cheapest first, each with whether you can afford it: [{ kind, title, price, ride, afford }]. */
function catalog() {
  if (!ensure()) return [];
  const have = tickets().have;
  const kinds = [...Object.keys(SCENERY).filter((k) => !SCENERY[k].sprite || S.meta?.[SCENERY[k].sprite]), ...RIDES().map((r) => r.kind)];
  return kinds.map((kind) => ({ kind, title: titleOf(kind), price: priceOf(kind), ride: isRideKind(kind), laid: !!SCENERY[kind]?.laid, afford: priceOf(kind) <= have }));
}

/** Where item ({ kind } new, or { id } moved) would go with its middle at grid point at: { spot, ok, why }. */
function itemSiteAt(at, { plots, ground, item, stroke, up }) {
  const moving = item.id ? ITEMS.get(item.id) : null;
  const kind = moving?.kind || item.kind;
  if (SCENERY[kind]?.laid) return walkSiteAt(stroke || [[Math.floor(at[0]), Math.floor(at[1])]], { plots, ground }, item.id, up);
  const n = sizeOf(kind);
  let spot = [Math.round(at[0] - n / 2), Math.round(at[1] - n / 2)];
  let line = null; // (a station's: the line it would lay, to be kept clear)
  if (kind === 'station') {
    const snap = snapStation(at, item.id);
    if (!snap.ok) return snap;
    ({ spot } = snap);
    line = railFor(snap.lines, snap.side, spot);
  }
  const mine = itemBox({ kind, at: spot });
  for (let x = mine[0]; x < mine[2]; x++) {
    for (let y = mine[1]; y < mine[3]; y++) {
      const g = ground(x, y);
      if (!g) return { spot, ok: false, why: 'Off the edge of the park' };
      if (g !== 'grass' && g !== 'yard') return { spot, ok: false, why: 'Only on the grass' };
    }
  }
  for (const p of plots.values()) {
    if (overlaps(mine, [p.ox + 1, p.oy + 1, p.ox + 4, p.oy + 5])) return { spot, ok: false, why: "That's the kiosk" };
    for (const o of p.ents || []) {
      if (o.gx == null || o.gone != null || o.station == null) continue;
      const [cx, cy] = rideAt(o);
      if (overlaps(mine, takes([cx - 1.5, cy - 1.5]))) return { spot, ok: false, why: "That's a chat's ride" };
      if (line && onRail(line, takes([cx - 1.5, cy - 1.5]))) return { spot, ok: false, why: "A chat's ride is in the way of the line" };
    }
  }
  const there = clash(mine, item.id);
  if (there) return { spot, ok: false, why: `Your ${titleOf(there.kind).toLowerCase()} is there` };
  const gate = onGate(mine);
  if (gate) return { spot, ok: false, why: GATE_WHY[gate] };
  if (line) {
    for (const [id, it] of ITEMS) if (id !== item.id && onRail(line, itemBox(it))) return { spot, ok: false, why: `Your ${titleOf(it.kind).toLowerCase()} is in the way of the line` };
  } else if (kind !== 'station' && railway() && onRail(railway(), mine)) return { spot, ok: false, why: "That's the railway" };
  if (onBoundary(mine)) return { spot, ok: false, why: BOUND_WHY };
  if (!moving && priceOf(kind) > tickets().have) return { spot, ok: false, why: cantBuild(item) };
  return { spot, ok: true };
}

/** Why item can't be built, if it's the tickets. */
function cantBuild(item) {
  const kind = item.id ? ITEMS.get(item.id)?.kind : item.kind;
  const { have } = tickets();
  return kind && priceOf(kind) > have ? `${titleOf(kind)} costs ${priceOf(kind)} 🎟 · you have ${have}` : "Can't put it there";
}

/**
 * Pins every chat's ride that hasn't a spot of its own where it stands now (kept with the town, as Move ride does),
 * so what you're about to build can't push it on to the next free slot. Done only as you build: a ride's spot is kept
 * once it matters, not for every chat there's ever been.
 */
function pinRides() {
  const pins = {};
  for (const e of ENTS.values()) {
    if (!e.a || e.gone != null || e.gx == null || e.station == null || placedOf(e)) continue;
    const [cx, cy] = rideAt(e);
    const spot = [Math.round(cx - 1.5), Math.round(cy - 1.5)];
    if (e.a.key) pins[e.a.key] = spot;
    else HELD.set(e.id, spot); // (a chat with no session yet: held till it has one, as a ride put down is)
  }
  if (!Object.keys(pins).length) return;
  for (const [k, v] of Object.entries(pins)) PLACED.set(k, v);
  keepPlaced();
  RIDE_SINK?.({ rides: pins });
}

// What you build that you can turn to face another way (a bench: to a path, the lake, a ride), keeping which way it
// faces as side (0 to 3: +y, +x, -y, -x on the map, as a station's sides go). R while you place it; Turn in its menu.
const TURNS = new Set(['bench']);
/** Which way something you built (or are placing) faces: its side, or the front's. */
const sideOf = (item) => item.side ?? (item.id ? ITEMS.get(item.id)?.side : null) ?? 0;
/** Turns something you built a quarter round (its menu: Turn): whether it did. */
function turnItem(id) {
  const it = ITEMS.get(id);
  if (!it || !TURNS.has(it.kind)) return false;
  STORE.set(id, { ...it, side: ((it.side ?? 0) + 1) % 4, rev: wall() });
  return true;
}

/** Builds item ({ kind }) at spot, or moves it ({ id }) there. Returns its id, or null. */
function placeItem(item, spot) {
  pinRides();
  if (item.id) {
    const it = ITEMS.get(item.id);
    if (!it) return null;
    const moved = { kind: it.kind, at: spot, built: it.built ?? it.rev, ...stationSide(it.kind, spot, it.side), ...(TURNS.has(it.kind) ? { side: sideOf(item) } : {}), rev: wall() }; // (moving it keeps what it's taken in, and which way it faces unless it's turned on the way)
    STORE.set(item.id, moved);
    return item.id;
  }
  if ((!SCENERY[item.kind] && !RIDES().some((r) => r.kind === item.kind)) || priceOf(item.kind) > tickets().have) return null;
  return STORE.put({ kind: item.kind, at: spot, ...stationSide(item.kind, spot), ...(TURNS.has(item.kind) ? { side: sideOf(item) } : {}) });
}

/** Takes item id down; its tickets come back, and what it took in is kept. */
const removeItem = (id) => STORE.remove(id);
/** An item as the app shows it: { id, kind, title, price, ride, takings (whole tickets so far), rate (an hour, now) }. */
const itemInfo = (id) => {
  const it = ITEMS.get(id);
  if (!it) return null;
  const info = { id, kind: it.kind, title: titleOf(it.kind), price: priceOf(it.kind), ride: isRideKind(it.kind), takings: Math.floor(takingsOf(it)), rate: rateOf(it), ...(TURNS.has(it.kind) ? { turns: true, side: it.side ?? 0 } : {}) };
  if (info.ride) { // (where its run is: wait, board, run or off; and how long till its next, waiting)
    const L = OWN.get(id)?.load;
    info.going = L?.phase || 'wait';
    info.next = Math.ceil(OWN_PERIOD - (ownClock(id) % OWN_PERIOD));
  }
  if (it.kind === 'station') info.train = trainInfo(); // (its train: who's aboard, and when it's in)
  if (!SCENERY[it.kind]?.laid) return info;
  // (a walkway's square: and the walkway it's part of, every square joined to it edge to edge)
  const run = walkwayOf(id).map((w) => ITEMS.get(w));
  return { ...info, laid: true, run: { n: run.length, price: run.length * priceOf(it.kind), takings: Math.floor(run.reduce((n, w) => n + takingsOf(w), 0)), rate: run.reduce((n, w) => n + rateOf(w), 0) } };
};

// A ride of yours runs on its own timetable (PARK.md: Your park), never stalling or building: every OWN_PERIOD seconds
// (its own time in it, by its id and the time of day, so every page calls it at once) it calls the guests about it to
// queue at its gate and board, runs OWN_RUN seconds, and lets them off; Run it now (its menu) starts one straight away.
// The crowd of the area it's in does the walking (boardAndUnload, as for a chat's ride); one in no crowd's ground fills
// and empties as it goes (its riders are in its pictures).
const OWN_PERIOD = 150;
const OWN_RUN = 40;
const OWN_WAIT = 20; // seconds past its board_secs it waits on its queue for the rest before it runs with who's aboard
const OWN = new Map(); // each ride of yours as the crowd has it, by item id: { id ('own:' + its id), own, kind, at, load }
const ownClock = (id) => wall() / 1000 + (hash(id) % OWN_PERIOD);
/** A ride of yours, with its run: { phase (wait, board, run, off), since, slot, riders, out, calling, callAt, now }. */
function ownOf(id, it) {
  let o = OWN.get(id);
  if (!o) {
    // (the page just opened: the ride as its timetable has it, mid-run and full, or waiting for its next)
    const ph = ownClock(id) % OWN_PERIOD;
    const run = ph < OWN_RUN;
    o = { id: `own:${id}`, own: id, seen: null, load: { phase: run ? 'run' : 'wait', since: NOW - (run ? ph : 0), slot: Math.floor(ownClock(id) / OWN_PERIOD),
      riders: run ? rideMeta({ own: id, kind: it.kind }).cap : 0, out: 0, calling: false, callAt: 0, now: false } };
    OWN.set(id, o);
  }
  o.kind = it.kind;
  o.at = it.at;
  return o;
}
/**
 * A ride of yours a step on (from its area's crowd, crowd true, or with none about it): its time come (or Run it now),
 * it calls for riders, and runs once full or once it's waited long enough; its run over, it lets them off.
 */
function ownStep(o, crowd) {
  const L = o.load;
  const { cap, board } = rideMeta(o);
  const slot = Math.floor(ownClock(o.own) / OWN_PERIOD);
  if (L.phase === 'wait' && (L.now || slot > L.slot)) Object.assign(L, { phase: 'board', since: NOW, calling: true, callAt: NOW });
  if (L.phase !== 'wait') L.slot = slot; // (a call that came round mid-run is let go)
  L.now = false;
  if (L.phase === 'board') {
    if (!crowd) L.riders = cap;
    if (L.riders >= cap || NOW - L.since >= board + OWN_WAIT) {
      L.calling = false;
      Object.assign(L, L.riders > 0 ? { phase: 'run', since: NOW } : { phase: 'wait', since: NOW });
    }
  } else if (L.phase === 'run' && NOW - L.since >= OWN_RUN) Object.assign(L, { phase: 'off', since: NOW, out: L.riders });
  if (L.phase === 'off') {
    if (!crowd) Object.assign(L, { riders: 0, out: 0 });
    if (L.out <= 0 && L.riders <= 0) Object.assign(L, { phase: 'wait', since: NOW });
  }
}
/** Runs a ride of yours now (its menu: Run it now), rather than at its time: whether it's off (not already going). */
function runItem(id) {
  const it = ITEMS.get(id);
  if (!it || !isRideKind(it.kind)) return false;
  const o = ownOf(id, it);
  if (o.load.phase !== 'wait') return false;
  o.load.now = true;
  ownStep(o, o.seen != null && NOW - o.seen <= 1);
  return true;
}
function ownRideFrame(id, kind, t) {
  const r = RIDES().find((x) => x.kind === kind) || { fps: 8, run: 16 };
  const L = OWN.get(id)?.load;
  if (!L) return 'loaded'; // (its ghost, while you place it)
  if (L.phase === 'run') return `run${Math.floor((t - L.since) * r.fps) % r.run}`;
  return L.riders > 0 ? 'loaded' : 'idle';
}
// the hedge round a ride of yours: a bush every tile of its edge, open at the middle of its front for the gate
const hedgeOf = ([x, y]) => {
  const out = [];
  // (each [x, y, along y]: the back and front rows run along x, the sides along y)
  for (let i = -1; i <= 3; i++) out.push([x + i, y - 1, false], [x + i, y + 3, false]);
  for (let i = 0; i <= 2; i++) out.push([x - 1, y + i, true], [x + 3, y + i, true]);
  return out.filter(([hx, hy]) => !(hy === y + 3 && hx === x + 1)).map(([hx, hy, ay]) => [hx + 0.5, hy + 0.5, ay]);
};

/** A flower bed: a patch of soil with blooms, the colours by where it is (dimmed after dark under Field guide). */
function flowerBed(ctx, [x, y]) {
  const winter = SEASON === 'winter';
  poly(ctx, [iso(x + 0.1, y + 0.1), iso(x + 0.9, y + 0.1), iso(x + 0.9, y + 0.9), iso(x + 0.1, y + 0.9)], dim(winter ? '#e4ebf0' : '#6b4a2a')); // (under the snow, in winter)
  const [a0, b0] = iso(x, y);
  if (winter) return { x0: a0 - 34, y0: b0 - 8, x1: a0 + 34, y1: b0 + 34 };
  // (autumn's are chrysanthemums, in its colours)
  const cs = SEASON === 'autumn' ? ['#e07a2a', '#f0b43a', '#b8452a', '#d9a02e', '#a8442e'] : ['#ff6f91', '#ffd34d', '#ffffff', '#b892ff', '#ff8a3d'];
  for (let i = 0; i < 9; i++) {
    const [px, py] = iso(x + 0.25 + (i % 3) * 0.25, y + 0.25 + Math.floor(i / 3) * 0.25);
    ctx.fillStyle = dim('#3f7a2a');
    ctx.fillRect(Math.round(px - 1), Math.round(py - 3), 2, 3);
    ctx.fillStyle = dim(cs[Math.floor(hash2(x * 7 + i, y) * cs.length)]);
    ctx.fillRect(Math.round(px - 2), Math.round(py - 6), 4, 3);
  }
  const [a, b] = iso(x, y);
  return { x0: a - 34, y0: b - 8, x1: a + 34, y1: b + 34 };
}

/** One item, drawn at its spot: its hit box. */
function drawItem(ctx, kind, at, t, { id = '', color, side } = {}) {
  const n = sizeOf(kind);
  const [x, y] = iso(at[0] + n / 2, at[1] + n / 2);
  if (isRideKind(kind)) return sprite(ctx, kind, ownRideFrame(id, kind, t), x, y, color ?? RIDE_PAINT);
  if (kind === 'flowers') return flowerBed(ctx, at);
  if (SCENERY[kind]?.laid) { walkTile(ctx, at[0], at[1]); return null; }
  const sc = SCENERY[kind];
  if (!sc) return null;
  const frame = sc.sprite === 'fountain' ? Math.floor(t * 6) % 4 : sc.frames ? `${sc.frame}${Math.floor(t * sc.fps) % sc.frames}`
    : kind === 'station' ? `station${side ?? sideOfSpot(at) ?? 0}`
      : TURNS.has(kind) && S.meta[sc.sprite]?.index[`${sc.frame}${side ?? 0}`] != null ? `${sc.frame}${side ?? 0}` : sc.frame; // (a strip from before it turned: as it was)
  return sprite(ctx, sc.sprite, frame, x, y, color);
}

/** What you've built, for the world to draw in among the rest: [{ d, draw(ctx, t) -> hit with its item }]. */
function parkItems(t) {
  if (!ensure()) return [];
  if (t != null) setNow(t); // (the world's clock, as tick has it: a park with no chats has no tick)
  const out = [];
  stepGate();
  stepTravel();
  for (const v of TRAVEL) out.push({ d: boundDepth(v.x, v.y, v.x + v.y + 0.05), draw: (ctx) => { drawGuest(ctx, v, NOW >= v.until); return null; } });
  out.push(...gateDrawables(), ...boundaryDrawables()); // (the park's own: there when what you've built is hidden)
  if (HIDE_ITEMS) return out;
  for (const id of OWN.keys()) if (!ITEMS.has(id)) OWN.delete(id); // (taken down)
  if (TRAIN && !ITEMS.has(TRAIN.stn)) setTrain(null);
  for (const [id, it] of index().others) { // (walkways are laid on the ground: drawOnGround)
    const n = sizeOf(it.kind);
    if (isRideKind(it.kind)) { const o = ownOf(id, it); if (o.seen == null || NOW - o.seen > 1) ownStep(o, false); } // (no crowd about it has it)
    if (it.kind === 'station') { const o = trainOf(id, it); if (o.seen == null || NOW - o.seen > 1) trainStep(o, false); } // (nor its train)
    const info = itemInfo(id);
    out.push({ d: it.at[0] + it.at[1] + n, draw: (ctx, t) => { const h = drawItem(ctx, it.kind, it.at, t, { id, side: it.side }); return h && { ...h, item: info }; } });
    if (isRideKind(it.kind)) {
      const clipped = !!S.meta?.hedge;
      for (const [hx, hy, ay] of hedgeOf(it.at)) {
        out.push({ d: hx + hy, draw: (ctx) => { const [a, b] = iso(hx, hy); if (clipped) sprite(ctx, 'hedge', ay ? 'hedge1' : 'hedge0', a, b); else sprite(ctx, 'bush', 'bush', a, b + 2, null, 0.8); return null; } });
      }
    }
  }
  out.push(...trainCars());
  return out;
}
let HIDE_ITEMS = false;
/** Shows what you've built, or hides it for a view of the work alone. */
function showItems(on) { HIDE_ITEMS = !on; }
/** Whether a lamp, tree or bush at (gx, gy) stands where you've built something (it gives way). */
const underItem = (gx, gy) => {
  const { walks, others } = index();
  if (walks.has(tileKey(Math.floor(gx), Math.floor(gy)))) return true;
  return others.some(([, it]) => { const b = itemBox(it); return gx >= b[0] && gx < b[2] && gy >= b[1] && gy < b[3]; });
};

/** While placing something of yours: its ground, and it, faint, green where it can go. */
function drawItemGhost(ctx, item, spot, ok, res = null) {
  if (!ensure()) return;
  const kind = item.id ? ITEMS.get(item.id)?.kind : item.kind;
  if (!kind) return;
  if (SCENERY[kind]?.laid) return drawWalkGhost(ctx, res?.tiles ? res : { tiles: [{ at: spot, ok }], n: ok ? 1 : 0, ok });
  const b = itemBox({ kind, at: spot });
  ctx.save();
  ctx.beginPath();
  [iso(b[0], b[1]), iso(b[2], b[1]), iso(b[2], b[3]), iso(b[0], b[3])].forEach(([a, c], i) => ctx[i ? 'lineTo' : 'moveTo'](a, c));
  ctx.closePath();
  ctx.fillStyle = ok ? 'rgba(110,230,120,0.22)' : 'rgba(240,90,80,0.22)';
  ctx.fill();
  ctx.setLineDash([8, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha *= 0.6;
  if (kind === 'station' && BOUNDS) { const side = sideOfSpot(spot); if (side != null) drawRail(ctx, railFor(ringLines(BOUNDS), side, spot), { ghost: ok }); }
  drawItem(ctx, kind, spot, 0, { color: ok ? undefined : '#c04040', side: TURNS.has(kind) ? sideOf(item) : undefined });
  ctx.restore();
}

// (set from the other modules: what's imported can't be assigned to)
const setOpened = (v) => STORE.setOpened(v);
const setItemsV = (v) => (ITEMS_V = v);
const setWall = (v) => (wall = v);

export { SCENERY, isRideKind, titleOf, priceOf, sizeOf, itemBox, ITEMS, OPENED, TAKEN, ITEMS_V, wall, ITEM_SINK,
  localDate, adoptItems, syncItems, setTickets, STORE, takingsOf, tickets, catalog, itemSiteAt, cantBuild, pinRides, TURNS,
  turnItem, placeItem, removeItem, itemInfo, OWN_PERIOD, OWN_RUN, OWN_WAIT, OWN, ownOf, ownStep, runItem, ownRideFrame,
  parkItems, HIDE_ITEMS, showItems, underItem, drawItemGhost, setOpened, setItemsV, setWall };
