import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, ITEMS, adoptItems, syncItems, catalog, siteAt, lotClear, placeItem, turnItem, removeItem, itemInfo, streetSide,
  showItems, underItem, setWall as setCityWall, builtItems } from '../public/themes/city/js/build.js';
import { setTickets } from '../public/tickets.js';
import { tickets as parkTickets, adoptItems as adoptPark, setWall as setParkWall } from '../public/themes/park/js/items.js';
import { isStreet } from '../public/themes/city/js/streets.js';

// (the city's building, tested where it is: no test bag. A map of lawn from -40 to 40, the civic square paved.)
const ground = (x, y) => (Math.abs(x) > 40 || Math.abs(y) > 40 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 }; // (the cell east of the middle's block)
const ctx = (item) => ({ plots: new Map([[block.key, block]]), ground, item });
const T0 = Date.parse('2026-11-27T12:00:00');
// (the time of day, stopped: the city's and the park's alike, since each counts the other's takings from its own)
const setWall = (f) => { setCityWall(f); setParkWall(f); };
function fresh(earned = 1000) {
  setWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: earned });
  const sent = [];
  syncItems((b) => sent.push(b));
  return sent;
}

test('city build: nine buildings to choose from, cheapest first, then the industrial row and the infrastructure row, with what you can afford of them', () => {
  fresh(0);
  const list = catalog();
  assert.deepEqual(list.map((c) => c.kind), ['busstop', 'shop', 'cafe', 'pocket', 'fountain', 'bridge', 'mast', 'station', 'stadium',
    'track', 'watertower', 'gasholder', 'yard', 'pylon', 'turbine', 'site', 'substation', 'nuclear']);
  assert.ok(list.every((c) => !c.ride && c.title));
  assert.deepEqual(list.filter((c) => c.laid).map((c) => c.kind), ['track'], '(the railway: laid a square at a time)');
  assert.deepEqual(list.map((c) => c.group), [...Array(9).fill(null), ...Array(4).fill('Industry'), ...Array(5).fill('Infrastructure')], '(the first nine: number keys 1 to 9)');
  assert.deepEqual(list.filter((c) => c.afford).map((c) => c.kind), ['busstop', 'shop', 'cafe', 'pocket', 'fountain', 'bridge', 'track', 'watertower', 'pylon', 'turbine'], 'a start of 100 tickets');
});

test('city build: on the lawns only: never a street, a footpath, the square, a block, or what you\'ve built', () => {
  fresh();
  const at = (kind, x, y) => siteAt(null, [x, y], ctx({ kind }));
  assert.equal(at('shop', 20.5, 20.5).ok, true, 'out in the suburbs');
  assert.equal(at('shop', 3.5, 3.5).ok, true, 'in the park round the square');
  assert.match(at('shop', 18.5, 20.5).why, /street/);
  assert.match(at('shop', 20.5, 6.5).why, /street/);
  assert.match(at('shop', 0.5, 4.5).why, /footpath/);
  assert.match(at('shop', 1.5, 1.5).why, /lawns/, 'the civic square');
  assert.match(at('shop', 12.5, 0.5).why, /one's block/);
  assert.match(at('shop', 60.5, 0.5).why, /edge/);
  assert.match(at('fountain', 18, 21).why, /street/, 'two squares a side: neither on the street');
  assert.equal(at('fountain', 21, 21).ok, true);
  assert.deepEqual(at('fountain', 21, 21).spot, [20, 20], 'its middle where you point');
  // the streets stay clear for the cars: no square anything stands on is one
  for (const kind of Object.keys(KINDS)) {
    for (let x = -30; x < 30; x += 0.5) {
      const r = at(kind, x, 9.3);
      if (!r.ok) continue;
      const n = KINDS[kind].size;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) assert.equal(isStreet(r.spot[0] + i, r.spot[1] + j), false, `${kind} at ${r.spot}`);
    }
  }
  // what you've built: nothing else on it; moved, it can go where it was
  const id = placeItem({ kind: 'cafe' }, [20, 20]);
  assert.match(at('shop', 20.5, 20.5).why, /Your café is there/);
  assert.match(at('pocket', 21, 21).why, /Your café/);
  assert.equal(siteAt(null, [20.5, 20.5], ctx({ id })).ok, true);
  assert.match(siteAt(null, [20, 20], { ...ctx(null) }).why, /Towers go up by themselves/, "a chat's tower: nothing to place");
});

test("city build: tickets are the park's too: one balance, the same work earns both", () => {
  const sent = fresh(100); // (a start of 100, and 100 earned)
  assert.equal(parkTickets().have, 200);
  placeItem({ kind: 'fountain' }, [20, 20]);
  assert.equal(parkTickets().have, 120, 'built in the city: the park has that much less');
  assert.equal(catalog().find((c) => c.kind === 'mast').afford, true);
  adoptPark({ opened: '2026-11-20', items: { 'item:p1': { kind: 'pond', at: [3, 3], built: T0 } } });
  assert.equal(catalog().find((c) => c.kind === 'mast').afford, false, "and the park's pond is spent from the city's");
  assert.match(siteAt(null, [33.5, 33.5], ctx({ kind: 'mast' })).why, /costs 120 🎟 · you have 40/);
  assert.equal(placeItem({ kind: 'mast' }, [33, 33]), null);
  // it takes in as it stands, as the park's do
  setWall(() => T0 + 10 * 3600e3);
  assert.equal(itemInfo([...ITEMS.keys()][0]).takings, Math.floor(80 * Math.log1p(0.1)));
  assert.ok(sent.some((b) => b.city?.items));
});

test('city build: the first build opens the tickets (the server counts the work from then), once', () => {
  setWall(() => T0);
  adoptItems({}, {});
  setTickets({ prompts: 0, tools: 0 });
  const sent = [];
  syncItems((b) => sent.push(b));
  placeItem({ kind: 'busstop' }, [20, 20]);
  placeItem({ kind: 'busstop' }, [22, 20]);
  assert.deepEqual(sent.filter((b) => b.park), [{ park: { opened: '2026-11-27' } }]);
  // a town where the park opened first: nothing to say
  const later = fresh();
  placeItem({ kind: 'busstop' }, [20, 20]);
  assert.equal(later.filter((b) => b.park).length, 0);
});

test('city build: a shop faces the street it\'s by; R or Turn turns it; moved, it faces the street there', () => {
  const sent = fresh();
  assert.equal(streetSide([20, 17], 1), 0, 'the street at y 18: its +y side');
  assert.equal(streetSide([17, 20], 1), 1, 'at x 18: its +x side');
  assert.equal(streetSide([20, 20], 1), 2, 'at y 19 behind it: its back to you');
  assert.equal(streetSide([21, 22], 1), 0, 'none by it: toward you');
  assert.equal(streetSide([20, 22], 1), 3, 'at x 19 to its left, behind: its back to you');
  const id = placeItem({ kind: 'shop' }, [17, 20]);
  assert.equal(ITEMS.get(id).side, 1);
  assert.equal(placeItem({ kind: 'shop', side: 1 }, [21, 22]) && [...ITEMS.values()].pop().side, 1, 'turned as you placed it');
  assert.ok(turnItem(id));
  assert.equal(ITEMS.get(id).side, 2);
  assert.equal(itemInfo(id).turns, true);
  placeItem({ id }, [20, 17]);
  assert.equal(ITEMS.get(id).side, 0, 'moved by another street: facing that one');
  const pocket = placeItem({ kind: 'pocket' }, [32, 32]);
  assert.equal('side' in ITEMS.get(pocket), false, 'a pocket park has no front');
  assert.equal(turnItem(pocket), false);
  assert.deepEqual(sent.at(-1), { city: { items: { [pocket]: ITEMS.get(pocket) } } });
});

test('city build: taken down, its tickets come back and what it took in is kept', () => {
  const sent = fresh(0);
  const id = placeItem({ kind: 'shop' }, [20, 20]);
  assert.equal(parkTickets().have, 60);
  setWall(() => T0 + 100 * 3600e3);
  const took = Math.floor(40 * Math.log1p(1));
  assert.ok(removeItem(id));
  assert.equal(ITEMS.has(id), false);
  assert.deepEqual(sent.at(-1), { city: { items: { [id]: null }, takings: { [id]: took } } });
  assert.equal(removeItem(id), false);
  // the server's word back: its takings counted in the balance
  adoptItems({ items: {}, takings: { [id]: took } }, { park: { opened: '2026-11-20' } });
  assert.equal(parkTickets().have, 100 + took);
});

test("city build: a new project's block goes up where you haven't built; the houses and lights where you have give way", () => {
  fresh();
  assert.equal(lotClear(20, 20), true);
  placeItem({ kind: 'busstop' }, [25, 29]);
  assert.equal(lotClear(20, 20), false, 'its cell (the block from 20, 20 to 30, 30) is built on');
  assert.equal(lotClear(32, 20), true);
  assert.equal(underItem(25.5, 29.5), true);
  assert.equal(underItem(24.5, 29.5), false);
  showItems(false);
  assert.equal(underItem(25.5, 29.5), false, 'what you built hidden: the houses are back');
  assert.deepEqual(builtItems(), []);
  showItems(true);
  assert.equal(builtItems().length, 2, '(its ground, and it)');
});

test('city build: what the server has is every page\'s; kinds this page doesn\'t know are left out', () => {
  fresh();
  const changed = adoptItems({ items: { 'item:a': { kind: 'cafe', at: [20, 20], side: 1 }, 'item:b': { kind: 'castle', at: [30, 30] } } }, { park: { opened: '2026-11-20' } });
  assert.equal(changed, true);
  assert.deepEqual([...ITEMS.keys()], ['item:a']);
  assert.equal(adoptItems({ items: { 'item:a': { kind: 'cafe', at: [20, 20], side: 1 } } }, { park: { opened: '2026-11-20' } }), false);
});

import { footOf, boxOf, busStops, hear, cheering } from '../public/themes/city/js/build.js';
import { laneOf, stepBuses, busAt, BUS_WAIT, BUS_GAP, PULL } from '../public/themes/city/js/traffic.js';

test('city build: a footbridge goes over the street you point at, its stairs on the lawn either side, never a junction', () => {
  fresh();
  const at = (x, y, item = { kind: 'bridge' }) => ({ ...siteAt(null, [x, y], ctx(item)), side: item.side });
  // the street along x at rows 18 and 19: pointing on it, or by it, the bridge spans it, square on, along y
  for (const [x, y] of [[20.5, 18.4], [20.5, 19.6], [20.9, 17.2]]) {
    const r = at(x, y);
    assert.deepEqual([r.ok, r.spot, r.side], [true, [20, 17], 0], `pointing at ${x}, ${y}`);
  }
  assert.deepEqual(at(23.5, 21).spot, [23, 17], 'by it, a little way off');
  // the street along y at columns 18 and 19: along x
  const r = at(18.6, 21.5);
  assert.deepEqual([r.ok, r.spot, r.side], [true, [17, 21], 1]);
  assert.deepEqual(footOf('bridge', 0), [1, 4]);
  assert.deepEqual(footOf('bridge', 1), [4, 1]);
  assert.match(at(18.5, 18.5).why, /junction/, 'at a crossroads its stairs would be in the street');
  assert.match(at(24.5, 24).why, /point at one/, 'nowhere near a street');
  assert.match(at(12.5, 6.5).why, /one's block/, "its stairs can't be on a block");
  // put up: it runs the way it was found to, and takes its four squares; the street under it's still the street
  const item = { kind: 'bridge' };
  const s = siteAt(null, [20.5, 18.5], ctx(item));
  const id = placeItem(item, s.spot);
  assert.equal(ITEMS.get(id).side, 0);
  assert.deepEqual(boxOf(ITEMS.get(id)), [20, 17, 21, 21]);
  assert.match(at(20.5, 18.5).why, /Your footbridge is there/, 'another over it');
  assert.match(siteAt(null, [20.5, 20.4], ctx({ kind: 'busstop' })).why, /Your footbridge/, '(nothing on its stairs)');
  assert.equal(itemInfo(id).turns, undefined, "it doesn't turn: it goes the way the street makes it");
  // moving it: over another street, the way that one goes
  const moving = { id };
  const m = siteAt(null, [30.5, 33], ctx(moving));
  assert.deepEqual([m.ok, m.spot], [true, [29, 33]]);
  placeItem(moving, m.spot);
  assert.deepEqual([ITEMS.get(id).at, ITEMS.get(id).side], [[29, 33], 1]);
});

test('city build: a car under a footbridge is drawn before its deck, one past it after', () => {
  fresh();
  const item = { kind: 'bridge' };
  placeItem(item, siteAt(null, [20.5, 18.5], ctx(item)).spot); // (over the street along x at rows 18 and 19, at x 20)
  const parts = builtItems().filter((p) => p.d > 20 + 17);
  const deck = parts.map((p) => p.d).sort((a, b) => a - b).slice(1, 3); // (its squares 1 and 2: over the street)
  for (const dir of ['W', 'E']) {
    const y = laneOf(dir, 1);
    const under = [20.5 + 0.6, 20.5, 20.5 - 0.6].map((x) => x + y); // (a car's middle anywhere its body's under the deck)
    const d = deck[dir === 'W' ? 0 : 1];
    for (const c of under) assert.ok(c < d, `a car heading ${dir} under it (${c}) before its deck (${d})`);
    assert.ok(21.25 + y > d, `one past it (${21.25 + y}) after`);
  }
});

test('city build: buses stop at the stops by a street: along its lane, pulled in to the kerb, then on, and the next later', () => {
  fresh();
  const stop = placeItem({ kind: 'busstop' }, [20, 17]); // (by the street along x at rows 18 and 19: it faces +y)
  placeItem({ kind: 'busstop' }, [22, 22]); // (by no street: no buses)
  const stops = busStops();
  assert.deepEqual(stops, [{ id: stop, dir: 'W', at: 20.5, lane: 18.5, kerb: -1, size: 1 }]);
  assert.equal(stops[0].lane, laneOf('W', 1), "its street's lane past it");
  const b = { minX: -40, maxX: 40, minY: -40, maxY: 40 };
  const state = { cars: [], n: 0 };
  stepBuses(state, 0.1, b, stops);
  const L = state.buses.get(stop);
  assert.ok(L.bus && L.bus.x > 40 && L.bus.y === 18.5, 'on at the edge upstream, in its lane');
  let waited = 0;
  let t = 0;
  for (; t < 120 && !(L.bus?.served && L.bus.pause <= 0 && L.bus.x < 19); t += 0.1) {
    stepBuses(state, 0.1, b, stops);
    if (L.bus.pause > 0) { waited += 0.1; assert.equal(L.bus.x, 20.5, 'it waits at its stop'); }
    assert.equal(L.bus.y, 18.5, 'it keeps its lane');
  }
  assert.ok(Math.abs(waited - BUS_WAIT) < 0.25, `it waited ${waited.toFixed(1)} s`);
  assert.ok(t < 120, 'and went on');
  // while it waits, it's pulled in toward the kerb by the stop
  const at = { ...L.bus, pause: 1, pull: 1 };
  assert.deepEqual(busAt(at), [at.x, 18.5 - PULL]);
  // off the map: gone, and the next comes on BUS_GAP seconds later
  while (L.bus) stepBuses(state, 0.1, b, stops);
  let gap = 0;
  while (!L.bus) { stepBuses(state, 0.1, b, stops); gap += 0.1; }
  assert.ok(Math.abs(gap - BUS_GAP) < 0.25, `the next ${gap.toFixed(1)} s later`);
  // its stop taken down: its bus goes
  removeItem(stop);
  stepBuses(state, 0.1, b, busStops());
  assert.equal(state.buses.size, 0);
});

test("city build: a station's a stop too, at the middle of its front", () => {
  fresh();
  const id = placeItem({ kind: 'station' }, [20, 20]); // (two squares a side: the street along x at row 19 behind it, -y)
  assert.equal(ITEMS.get(id).side, 2);
  assert.deepEqual(busStops(), [{ id, dir: 'E', at: 21, lane: 19.5, kerb: 1, size: 2 }]);
});

test("city build: a stadium's crowd cheers when an agent finishes, not for one already done", () => {
  fresh();
  const world = (states) => ({ ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: `agent ${id}` } }])) });
  hear(world({ a: 'done', b: 'tool' }));
  assert.equal(cheering(), null, "one done when the page opened: no cheer");
  hear(world({ a: 'done', b: 'thinking' }));
  assert.equal(cheering(), null);
  hear(world({ a: 'done', b: 'done' }));
  assert.equal(cheering().name, 'agent b');
  setWall(() => T0 + 6e3);
  assert.ok(cheering().k > 0.4 && cheering().k < 0.6, 'dying away');
  setWall(() => T0 + 13e3);
  assert.equal(cheering(), null, 'and over');
});
