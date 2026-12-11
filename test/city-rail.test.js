// The City's freight railway: track laid a square at a time across the lawns, as the park's walkways are,
// straight over a street at a level crossing, never branching; a goods train along each line of six squares or more,
// out of the shed at one end and into the shed at the other, now and then; the crossings' barriers down for it, the
// traffic waiting at the line. What it looks like is checked in a real browser; these check how it behaves.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/themes/city.js'; // (City's sheet known, as in the app: what each piece does, on its card)
import { ITEMS, TAKEN, adoptItems, syncItems, siteAt, layItems, placeItem, removeItem, removeItems, walkwayOf, groundItem, itemInfo,
  laysItem, catalog, showItems, underItem, lotClear, builtItems, setWall as setCityWall } from '../public/themes/city/js/build.js';
import { lines, lineAt, routeAt, trackAt, linksOf, MIN_TRAIN, drawTrack, drawRailGhost, trackV } from '../public/themes/city/js/rail.js';
import { stepTrains, TRAINS, ARMS, resetTrains, closedCrossings, armOf, closed, trainOf, trainItems, lineItems, makeUp,
  wagonsFor, DOOR, FIRST, GAP, APPROACH, ARM_S, MOST_WAGONS } from '../public/themes/city/js/train.js';
import { holds, drive, driveBus, laneOf, STOP_SHORT, SPEED } from '../public/themes/city/js/traffic.js';
import { update } from '../public/themes/city/js/light.js';
import { setTickets } from '../public/tickets.js';
import { adoptItems as adoptPark, setWall as setParkWall } from '../public/themes/park/js/items.js';
import { mergeTowns, emptyTowns } from '../lib/towns.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };

// (a map of lawn from -60 to 60, the civic square paved; a block in the cell east of the lawn cell 20..29 × 20..29;
// the streets on the world's grid: x or y 6 and 7 across every 12, so 18, 19, 30, 31 by that cell)
const ground = (x, y) => (Math.abs(x) > 60 || Math.abs(y) > 60 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 32, oy: 20 };
const ctx = (item, more = {}) => ({ plots: new Map([[block.key, block]]), ground, item, ...more });
const TRACK = { kind: 'track' };
const T0 = Date.parse('2026-11-27T12:00:00');
const HOUR = 3600e3;
let sent = [];
function fresh() {
  setCityWall(() => T0);
  setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: 4000 });
  sent = [];
  syncItems((p) => sent.push(p));
  showItems(true);
  resetTrains();
}
/** The squares from a to b, a straight run along x or y. */
const run = ([x0, y0], [x1, y1]) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + Math.sign(x1 - x0) * i, y0 + Math.sign(y1 - y0) * i]);
};
/** Track laid along stroke, as a drag lays it: siteAt's say, then layItems. The new ids. */
const lay = (stroke) => { const r = siteAt(null, [0, 0], ctx(TRACK, { stroke })); return r.ok ? layItems(TRACK, r.tiles) : []; };
const why = (stroke) => siteAt(null, [0, 0], ctx(TRACK, { stroke }));

// a canvas that draws nothing, and counts what it was asked to fill and stroke
const recorder = () => {
  const o = { globalAlpha: 1, fills: 0, strokes: 0 };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => t.fills++;
      if (k === 'stroke') return () => t.strokes++;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 40 });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
function atHour(h, f) {
  const Real = Date;
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.parse(`2026-11-27T${String(h).padStart(2, '0')}:00:00`)])); } };
  try { update(); } finally { globalThis.Date = Real; }
  try { f(); } finally { update(); }
}
/** Steps the trains on till cond, a tenth of a second at a time (at most s seconds): how long it took. */
function until(cond, s = 200, busy = 0) {
  for (let t = 0; t < s; t += 0.1) { if (cond()) return t; stepTrains(0.1, busy); }
  assert.fail('never happened');
}

// ---------- laying it ----------

test('city rail: in the Industry row, laid a square at a time (6 🎟 each), with what the menu says of it', () => {
  fresh();
  const c = catalog().find((x) => x.kind === 'track');
  assert.equal(c.group, 'Industry');
  assert.equal(c.laid, true);
  assert.equal(c.price, 6);
  assert.match(c.how, /Drag across the lawns/);
  assert.match(c.tip, /goods train/);
  assert.equal(laysItem(TRACK), true);
  assert.equal(laysItem({ kind: 'shop' }), false);
});

test('city rail: a line laid along a drag on the lawns, a square an item, each 6 🎟, as far as the tickets go', () => {
  fresh();
  const r = why(run([21, 22], [28, 22]));
  assert.equal(r.ok, true);
  assert.equal(r.n, 8);
  assert.equal(r.cost, 48);
  const ids = layItems(TRACK, r.tiles);
  assert.equal(ids.length, 8);
  assert.ok(ids.every((id) => ITEMS.get(id).kind === 'track'));
  assert.equal(sent.length, 1, 'the squares, at once');
  assert.equal(Object.keys(sent[0].city.items).length, 8);
  assert.equal(trackAt(24, 22), ids[3]);
  assert.ok(underItem(24, 22), 'a house or a tree there gives way');
  assert.equal(lotClear(20, 20), false, 'no block goes up over it');
  // the tickets: a start of 100 and 4000 tool calls, less what stands
  setTickets({ prompts: 0, tools: 0 });
  const short = why(run([21, 26], [29, 26]));
  assert.ok(short.tiles.some((t) => !t.ok && /Out of tickets/.test(t.why)), 'past what the tickets run to: not laid');
  assert.equal(short.n, Math.floor((100 - 48) / 6));
});

test('city rail: never on a block, the square, a footpath, a junction or something of yours; a shop never on the track', () => {
  fresh();
  assert.match(why([[33, 22]]).why, /one's block/);
  assert.match(why([[0, 0]]).why, /Only on the lawns/);
  assert.match(why([[0, 4]]).why, /footpath/);
  assert.match(why([[30, 30]]).why, /junction/);
  assert.match(why([[100, 0]]).why, /edge of the map/);
  assert.ok(placeItem({ kind: 'shop' }, [25, 25]));
  assert.match(why([[25, 25]]).why, /Your corner shop is there/);
  lay(run([21, 22], [24, 22]));
  assert.match(siteAt(null, [22.5, 22.5], ctx({ kind: 'shop' })).why, /Your freight railway is there/);
});

test("city rail: a line doesn't branch, nor run right beside another; it does go on from its end", () => {
  fresh();
  lay(run([21, 22], [28, 22]));
  assert.match(why([[24, 23]]).why, /doesn't branch/, 'off its side: a third square joined to one');
  const beside = why(run([22, 23], [26, 23]));
  assert.equal(beside.n, 0, 'right beside it, a square over: every square would join it');
  assert.equal(why([[21, 23]]).n, 1, 'but off its end, round a corner: on it goes');
  const on = why([[28, 22], [29, 22]]);
  assert.deepEqual(on.tiles.map((t) => !!(t.ok || t.paved)), [true, true]);
  assert.equal(on.tiles[0].paved, true, 'its end: track already, joined');
  layItems(TRACK, on.tiles);
  assert.equal(lines().length, 1);
  assert.equal(lines()[0].squares.length, 9);
  assert.equal(lay(run([21, 24], [26, 24])).length, 6, 'a square apart: a line of its own');
  assert.equal(lines().length, 2);
});

test('city rail: over a street only straight across both lanes, lawn to lawn; never along one, nor under a footbridge', () => {
  fresh();
  const half = why(run([24, 28], [24, 30]));
  assert.deepEqual(half.tiles.map((t) => t.ok), [true, true, false], 'into the street and no further: not that square');
  assert.match(half.tiles[2].why, /straight over the street/);
  const lanes = why(run([24, 29], [24, 31]));
  assert.deepEqual(lanes.tiles.map((t) => t.ok), [true, false, false], 'both lanes but not on to the lawn past them: not them');
  const along = why(run([22, 30], [25, 30]));
  assert.equal(along.n, 0, 'along a street: never');
  const over = why(run([24, 27], [24, 33]));
  assert.equal(over.n, 7);
  layItems(TRACK, over.tiles);
  const [line] = lines();
  assert.equal(line.crossings.length, 1);
  const [c] = line.crossings;
  assert.deepEqual([c.axis, c.k, c.a0, c.s0, c.s1], ['x', 2, 24, 3, 5], 'a street along x, the third from the middle, the track at x 24');
  assert.deepEqual(linksOf(24, 30), [0, 2], 'its squares on the street: joined over it, not along it');
  // a footbridge over the street: no crossing under it
  fresh();
  assert.ok(placeItem({ kind: 'bridge', side: 0 }, [26, 29]));
  assert.match(why(run([26, 27], [26, 33])).tiles.find((t) => !t.ok).why, /footbridge/);
});

// ---------- its lines, and the way along them ----------

test('city rail: a line is its squares end to end, the way along it straight over a square or round its corner', () => {
  fresh();
  lay([...run([21, 22], [25, 22]), ...run([25, 23], [25, 26])]);
  const [L] = lines();
  assert.equal(L.loop, false);
  assert.equal(L.squares.length, 9);
  assert.deepEqual(L.squares[0], [21, 22], 'from its end with the lowest key');
  assert.deepEqual(L.squares[8], [25, 26]);
  assert.ok(Math.abs(L.L - (8 + Math.PI / 4)) < 1e-9, 'eight squares straight and a quarter round one');
  let prev = routeAt(L, 0);
  assert.deepEqual(prev.slice(0, 2), [21, 22.5], 'from the edge of its first square');
  for (let s = 0.05; s <= L.L + 1e-9; s += 0.05) {
    const p = routeAt(L, s);
    assert.ok(Math.hypot(p[0] - prev[0], p[1] - prev[1]) <= 0.0501, `no jump at ${s.toFixed(2)}`);
    assert.ok(Math.abs(Math.hypot(p[2], p[3]) - 1) < 1e-9, 'its heading, a unit');
    prev = p;
  }
  assert.deepEqual(routeAt(L, L.L).slice(0, 2).map((v) => +v.toFixed(9)), [25.5, 27], 'to the edge of its last');
  assert.deepEqual(routeAt(L, -1).slice(0, 2), [20, 22.5], 'and past its ends, straight on out');
  assert.equal(lineAt(25, 24), L);
  assert.deepEqual(new Set(walkwayOf(L.ids[3])), new Set(L.ids), 'a square of it: its whole line');
});

test('city rail: a ring of track is a loop, the way round it closing on itself', () => {
  fresh();
  lay([...run([21, 21], [24, 21]), ...run([24, 22], [24, 24]), ...run([23, 24], [21, 24]), ...run([21, 23], [21, 22])]);
  const [L] = lines();
  assert.equal(L.loop, true);
  assert.equal(L.squares.length, 12);
  assert.ok(Math.abs(L.L - (8 + Math.PI)) < 1e-9, 'eight straights, four corners');
  const [a, b] = [routeAt(L, 0), routeAt(L, L.L)];
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9, 'round to where it started');
});

// ---------- taking it up ----------

test('city rail: a Ctrl-drag takes track up, a crossing whole; its tickets back, what it took in kept', () => {
  fresh();
  const ids = lay(run([24, 27], [24, 33]));
  const up = siteAt(null, [0, 0], ctx(TRACK, { stroke: [[24, 30]], up: true }));
  assert.equal(up.n, 2, 'one of a crossing\'s squares: both come up');
  assert.equal(up.cost, -12);
  assert.deepEqual(layItems(TRACK, up.tiles, { up: true }).length, 2);
  assert.equal(trackAt(24, 30), null);
  assert.equal(trackAt(24, 31), null);
  assert.equal(lines().length, 2, 'the line in two');
  // the card's Take up this square, on a crossing's: both again
  fresh();
  lay(run([24, 27], [24, 33]));
  assert.ok(removeItem(trackAt(24, 31)));
  assert.equal(trackAt(24, 30), null);
  // taken up a while after it was laid: what each took in, kept whole between them
  fresh();
  const two = lay([[21, 22], [22, 22]]);
  setCityWall(() => T0 + 115.25 * HOUR); // (each has taken in 4.6)
  assert.ok(removeItems(two));
  assert.equal(two.reduce((n, id) => n + (TAKEN.get(id) || 0), 0), 9, 'nine between them, not eight');
  assert.ok(ids.length);
});

test('city rail: a square of it, clicked, is its line\'s card: how long, its train, its crossings', () => {
  fresh();
  const ids = lay(run([24, 22], [24, 37]));
  const info = groundItem([24.5, 25.5]);
  assert.equal(info.id, ids[3]);
  assert.equal(info.laid, true);
  assert.equal(info.run.n, 16);
  assert.equal(info.run.price, 96);
  assert.match(info.says, /1 level crossing/);
  stepTrains(0.1, 0);
  assert.match(itemInfo(ids[0]).says, /goods train is due in 4 s/);
  fresh();
  const short = lay(run([21, 22], [24, 22]));
  assert.match(itemInfo(short[0]).says, /a line of 4: lay 2 more for a goods train/);
});

test('city rail: hidden (the view of the work alone), there is none: no track, no trains', () => {
  fresh();
  lay(run([21, 22], [28, 22]));
  const v = trackV();
  stepTrains(0.1, 0);
  assert.equal(TRAINS.size, 1);
  showItems(false);
  assert.equal(lines().length, 0);
  assert.equal(groundItem([24.5, 22.5]), null);
  assert.ok(trackV() > v, 'the ground laid again, without it');
  stepTrains(0.1, 0);
  assert.equal(TRAINS.size, 0);
  showItems(true);
  assert.equal(lines().length, 1);
});

// ---------- the trains ----------

test('city rail: a line of six or more has a goods train; out of its shed, end to end, into the other, and back next time', () => {
  fresh();
  lay(run([21, 22], [25, 22]));
  stepTrains(0.1, 0);
  assert.equal(TRAINS.size, 0, `five squares: too short (${MIN_TRAIN} at least)`);
  fresh();
  lay(run([21, 22], [30 - 1, 22])); // (nine squares)
  const [L] = lines();
  stepTrains(0.1, 0);
  const T = TRAINS.get(L.id);
  assert.equal(T.run, false);
  assert.ok(Math.abs(T.due - (FIRST - 0.1)) < 1e-9, 'its first, in a moment');
  assert.equal(trainItems().length, 0, 'in its shed');
  until(() => T.run);
  assert.equal(T.cars.length, 1 + wagonsFor(0), 'a diesel and two wagons, nobody at work');
  assert.equal(T.dir, 1);
  stepTrains(1, 0);
  assert.ok(trainItems().length >= 1, 'out of its shed');
  for (const it of trainItems()) {
    const s = it.d;
    assert.ok(s > 21 + 22 && s < 30 + 23, 'on the line');
  }
  const took = until(() => !T.run);
  assert.equal(T.dir, -1, 'next time, back the other way');
  assert.equal(T.due, GAP[0], `${GAP[0]} s to the next, nobody at work`);
  assert.ok(took > (L.L - 2 * DOOR) / 1.5, 'it took its time');
  assert.equal(trainItems().length, 0, 'into the far shed');
  // agents at work: the next sooner, and longer
  stepTrains(0.1, 3);
  assert.ok(T.due <= GAP[1], `${GAP[1]} s at most, while they work`);
  until(() => T.run, 60, 3);
  assert.equal(T.cars.length, 1 + 5);
  assert.equal(makeUp('x', 1, 50).cars.length, 1 + MOST_WAGONS, `${MOST_WAGONS} wagons at most`);
});

test('city rail: a loop\'s train stands at its halt, clear of its crossings, and goes once round', () => {
  fresh();
  lay([...run([21, 21], [27, 21]), ...run([27, 22], [27, 27]), ...run([26, 27], [21, 27]), ...run([21, 26], [21, 22])]);
  const [L] = lines();
  assert.equal(L.loop, true);
  stepTrains(0.1, 0);
  const T = TRAINS.get(L.id);
  assert.ok(T.cars.length >= 2);
  assert.ok(trainItems().length >= T.cars.length, 'standing on it, in view');
  const halt = T.r;
  until(() => T.run);
  until(() => !T.run);
  assert.equal(T.r, halt, 'back at its halt');
});

test('city rail: a crossing\'s barriers come down as a train comes, and lift once it\'s by; the traffic waits at the line', () => {
  fresh();
  lay(run([24, 22], [24, 37]));
  const [L] = lines();
  const [c] = L.crossings;
  assert.deepEqual([c.axis, c.k, c.a0, c.s0, c.s1], ['x', 2, 24, 8, 10]);
  const T = (stepTrains(0.1, 0), TRAINS.get(L.id));
  until(() => T.run);
  assert.equal(closed(c.id), false, 'out of its shed, far off: open');
  until(() => T.r + APPROACH > c.s0);
  stepTrains(0.1, 0);
  assert.equal(closed(c.id), true, 'coming: closed');
  assert.deepEqual(closedCrossings().map((x) => x.id), [c.id]);
  stepTrains(ARM_S, 0);
  assert.equal(armOf(c.id), 1, 'its barriers down');
  for (let i = 0; i < 40; i++) { stepTrains(0.05, 0); assert.equal(armOf(c.id), 1, 'and they stay down, every frame, as it passes'); }
  until(() => T.r - T.len > c.s1 + 0.5);
  stepTrains(ARM_S, 0);
  assert.equal(armOf(c.id), 0, 'by: up again');
  assert.equal(closed(c.id), false);
  // the traffic, coming to it closed: a street along x, the line over it at x 24 to 25
  const east = laneOf('E', 2);
  const west = laneOf('W', 2);
  const car = (dir, x, y, plan = { turn: null, at: 99 }) => ({ dir, x, y, plan });
  const first = car('E', 20, east);
  const second = car('E', 19.5, east);
  const past = car('E', 24.2, east);
  const turning = car('E', 15, east, { turn: 'S', at: 18.5 });
  const other = car('W', 28, west);
  const inJunction = car('E', 23.5, east); // (just turned in, a junction right by the crossing: over the line, not on the track)
  const caps = holds([c], [[first, 0.31], [second, 0.31], [past, 0.31], [turning, 0.31], [other, 0.31]]);
  assert.equal(holds([c], [[inJunction, 0.31]]).get(inJunction), 23.5, 'over the line but not on the track: it waits where it is');
  assert.equal(caps.get(first), 24 - STOP_SHORT - 0.31, 'the first: its front at the line');
  assert.ok(Math.abs(caps.get(second) - (caps.get(first) - 0.31 - 0.14 - 0.31)) < 1e-9, 'the next behind it');
  assert.equal(caps.has(past), false, 'on the crossing already: it goes on');
  assert.equal(caps.has(turning), false, 'turning off before it: it goes on');
  assert.equal(caps.get(other), 25 + STOP_SHORT + 0.31, 'coming the other way, at the line on its side');
  for (let i = 0; i < 100; i++) drive(first, 0.1, caps.get(first));
  assert.equal(first.x, caps.get(first), 'it stops there');
  assert.equal(first.dir, 'E');
  const bus = { bus: true, dir: 'E', x: 20, y: east, stop: 40, served: false, pause: 0, pull: 0, dwell: 4 };
  for (let i = 0; i < 100; i++) driveBus(bus, 0.1, caps.get(first));
  assert.equal(bus.x, caps.get(first), 'a bus too');
  drive(first, 1, null);
  assert.ok(Math.abs(first.x - (caps.get(first) + SPEED)) < 1e-9, 'open again: on it goes');
});

// ---------- kept on the server ----------

test('city rail: the server keeps track to the laid squares\' cap, apart from the buildings\'', () => {
  const items = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`item:s${i}`, { kind: 'shop', at: [i, 0] }]));
  let t = mergeTowns(emptyTowns(), { city: { items } }).towns;
  const track = Object.fromEntries(Array.from({ length: 3010 }, (_, i) => [`item:r${i}`, { kind: 'track', at: [i % 100, 1 + Math.floor(i / 100)] }]));
  t = mergeTowns(t, { city: { items: track } }).towns;
  const kinds = Object.values(t.city.items).map((it) => it.kind);
  assert.equal(kinds.filter((k) => k === 'shop').length, 500);
  assert.equal(kinds.filter((k) => k === 'track').length, 3000);
});

// ---------- drawing ----------

test('city rail: its track, its sheds, buffers and barriers, and its trains draw, by day and by night', () => {
  fresh();
  lay(run([24, 22], [24, 37]));
  lay(run([21, 22], [22, 22]).concat([[22, 23], [22, 24]])); // (a short one, round a corner: buffer stops)
  stepTrains(0.1, 0);
  until(() => TRAINS.get(lines().find((l) => l.squares.length > 6).id).run);
  stepTrains(3, 0);
  for (const h of [13, 22]) {
    atHour(h, () => {
      const g = recorder();
      drawTrack(g, null, () => true);
      assert.equal(g.fills, 3, 'ballast, panels, sleepers: each kind at once');
      assert.ok(g.strokes >= 2, 'its rails');
      const ghost = recorder();
      drawRailGhost(ghost, why(run([28, 22], [28, 26])), 6);
      assert.ok(ghost.fills > 5);
      const by = lineItems();
      assert.equal(by.length, 2 + 2 + 2, 'two sheds, two buffer stops, two barriers');
      for (const it of by) it.draw(recorder(), 1.5);
      const trains = trainItems();
      assert.ok(trains.length >= 2);
      for (const it of trains) { const r = recorder(); it.draw(r, 1.5); assert.ok(r.fills > 5, 'a car'); }
      assert.ok(builtItems().length >= by.length, 'the world draws them with what you\'ve built');
    });
  }
});
