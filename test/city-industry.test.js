// The City's industrial pieces to build: a water tower turned for its band's colour, a gasholder whose bell
// rises with the agents at work, and a container yard where lorries call from the street it faces, to be loaded by
// its crane. What they look like is checked in a real browser; these check how they behave, and that each draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/themes/city.js'; // (City's sheet known, as in the app: what each piece does, on its card)
import { ITEMS, adoptItems, syncItems, siteAt, placeItem, turnItem, removeItem, itemInfo, busStops, yardStops, drawItem,
  underItem, hear, setWall as setCityWall } from '../public/themes/city/js/build.js';
import { BANDS, bandOf, atWork, levelFor, gasLevel, FRAME_H, LIFT, craneAt, YARD_CALLS, NEXT, cargoOf, stackOf, REST, HOIST,
  BED, DROP, GIRDER, YARD_WAIT, YARD_GAP } from '../public/themes/city/js/industry.js';
import { stepBuses, callYards, bedOf, busAt, drawLorry, see, trafficItems, YARD } from '../public/themes/city/js/traffic.js';
import { frameOf, unframe } from '../public/themes/city/js/frame.js';
import { update } from '../public/themes/city/js/light.js';
import { landOf, noLand } from '../public/themes/city/js/country.js';
import { chooseZone } from '../public/themes/city/js/zones.js';
import { setTickets } from '../public/tickets.js';
import { adoptItems as adoptPark, setWall as setParkWall } from '../public/themes/park/js/items.js';

// (a map of lawn from -40 to 40, the civic square paved, as the city build tests have it; the clocks stopped)
const ground = (x, y) => (Math.abs(x) > 40 || Math.abs(y) > 40 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const ctx = (item) => ({ plots: new Map([[block.key, block]]), ground, item });
const T0 = Date.parse('2026-11-27T12:00:00');
const B = { minX: -40, maxX: 40, minY: -40, maxY: 40 };
function fresh() {
  setCityWall(() => T0);
  setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: 2000 });
  syncItems(() => {});
  atWork(0);
  YARD_CALLS.clear();
  NEXT.clear();
}
const world = (states) => ({ ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: id } }])) });

// a canvas that draws nothing, and counts what it was asked to fill and stroke
const recorder = () => {
  const o = { globalAlpha: 1, fills: 0, strokes: 0 };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => t.fills++;
      if (k === 'stroke') return () => t.strokes++;
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** Runs f with the clock at hour h (light.js reads the hour off the clock: its darkness, for everything drawn). */
function atHour(h, f) {
  const Real = Date;
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.parse(`2026-11-27T${String(h).padStart(2, '0')}:00:00`)])); } };
  try { update(); } finally { globalThis.Date = Real; }
  try { f(); } finally { update(); }
}

test("city industry: a water tower's band is the colour you turn it to; moved, it keeps it", () => {
  fresh();
  const id = placeItem({ kind: 'watertower' }, [20, 20]);
  assert.equal(ITEMS.get(id).side, 0, 'it starts red');
  assert.equal(bandOf(0), BANDS[0]);
  const seen = [bandOf(ITEMS.get(id).side)];
  for (let i = 0; i < 4; i++) { assert.ok(turnItem(id)); seen.push(bandOf(ITEMS.get(id).side)); }
  assert.deepEqual(seen, [...BANDS, BANDS[0]], 'red, blue, green, gold, and round to red');
  turnItem(id);
  placeItem({ id }, [25, 21]);
  assert.equal(ITEMS.get(id).side, 1, 'moved: still blue');
  const info = itemInfo(id);
  assert.ok(info.turns && /colour/.test(info.turnTip) && /turn it/.test(info.says));
});

test("city industry: a gasholder's bell rises with the agents at work, slowly, and settles as they stop", () => {
  fresh();
  assert.ok(Math.abs(levelFor(0) - 0.08) < 1e-9, 'never quite empty');
  for (let n = 0; n < 12; n++) assert.ok(levelFor(n + 1) > levelFor(n), 'fuller with each more at work');
  assert.ok(levelFor(6) > 0.85 && levelFor(50) <= 1);
  let t = 0;
  assert.equal(gasLevel('g', t, 0), levelFor(0), 'a new one: where it should be straight away');
  for (; t < 3; t += 0.1) gasLevel('g', t, 6);
  const early = gasLevel('g', t, 6);
  assert.ok(early > levelFor(0) && early < (levelFor(0) + levelFor(6)) / 2, `rising, slowly: ${early.toFixed(2)} after 3 s`);
  for (; t < 60; t += 0.1) gasLevel('g', t, 6);
  assert.ok(Math.abs(gasLevel('g', t, 6) - levelFor(6)) < 0.01, 'and up, in a minute');
  for (let t1 = t + 60; t < t1; t += 0.1) gasLevel('g', t, 0);
  assert.ok(gasLevel('g', t, 0) < 0.12, 'settling again as they stop');
  t += 300;
  const after = gasLevel('g', t, 6);
  assert.ok(after < 0.25, `a long gap between frames (a hidden tab) doesn't jump it: ${after.toFixed(2)}`);
  // the world's agents at work, as hear has them
  hear(world({ a: 'tool', b: 'thinking', c: 'idle', d: 'done' }));
  assert.equal(gasLevel('ghost', 0), levelFor(2), 'two at work');
  // its bell fits its frame at its fullest
  assert.ok(8 + LIFT * 2 + 4 < FRAME_H);
});

test('city industry: a container yard faces the street, and lorries call at it, not buses', () => {
  fresh();
  const id = placeItem({ kind: 'yard' }, [20, 16]); // (two squares a side: the street along x at rows 18 and 19 in front, +y)
  assert.equal(ITEMS.get(id).side, 0);
  assert.deepEqual(busStops(), [], 'no buses');
  assert.deepEqual(yardStops(), [{ id, dir: 'W', at: 21, lane: 18.5, kerb: -1, size: 2, lorry: true, dwell: YARD_WAIT, gap: YARD_GAP[0] }]);
  atWork(3);
  assert.equal(yardStops()[0].gap, YARD_GAP[1], 'sooner while agents are at work');
  assert.match(itemInfo(id).says, /lorries call/);
  const off = placeItem({ kind: 'yard' }, [22, 22]); // (by no street)
  assert.equal(yardStops().length, 1);
  assert.match(itemInfo(off).says, /faces no street/);
  assert.match(itemInfo(id).turnTip, /face/);
});

test('city industry: a lorry pulls in at its yard, waits while the crane loads it, and drives off with its container', () => {
  fresh();
  const id = placeItem({ kind: 'yard' }, [20, 16]);
  const state = { cars: [] };
  const step = () => { stepBuses(state, 0.1, B, yardStops()); callYards(state); };
  step();
  const L = state.buses.get(id);
  assert.ok(L.bus.lorry && L.bus.x > 40 && L.bus.y === 18.5 && L.bus.load === null, 'on at the edge upstream, empty');
  let waited = 0;
  let loadedAt = null;
  for (let t = 0; t < 120 && !(L.bus.served && L.bus.pause <= 0); t += 0.1) {
    step();
    const call = YARD_CALLS.get(id);
    if (!call) { assert.ok(!L.bus.served || L.bus.pause <= 0); continue; }
    waited += 0.1;
    assert.equal(L.bus.x, 21, 'it waits at the middle of the yard\'s front');
    if (loadedAt == null && L.bus.load) loadedAt = call.p;
    if (call.p < DROP) assert.equal(L.bus.load, null, 'not loaded till the crane sets its container down');
  }
  assert.ok(Math.abs(waited - YARD_WAIT) < 0.25, `it waited ${waited.toFixed(1)} s`);
  assert.ok(loadedAt >= DROP && loadedAt < DROP + 0.02, 'loaded as the crane sets it down');
  assert.equal(L.bus.load, cargoOf(id, 1), 'with the first lorry\'s container');
  // its flatbed is under the crane's reach: out past the yard's front, under its girder, along its rails
  const f = frameOf([20, 16], 2, 0);
  const [u, v] = unframe(f, bedOf({ ...L.bus, pull: 1 }));
  assert.ok(u > 0.6 && u < 1.4 && v < 0 && v > -0.44, `its bed at u ${u.toFixed(2)}, v ${v.toFixed(2)}`);
  // off it goes with it, and the next comes on a gap later
  while (L.bus) step();
  assert.equal(YARD_CALLS.size, 0);
  let gap = 0;
  while (!L.bus) { step(); gap += 0.1; }
  assert.ok(Math.abs(gap - YARD_GAP[0]) < 0.25, `the next ${gap.toFixed(1)} s later`);
  assert.equal(L.bus.n, 2);
  removeItem(id);
  step();
  assert.equal(state.buses.size, 0, 'its yard taken down: its lorry goes');
});

test('city industry: the crane lifts the next container off the middle stack, runs it out over the lorry, sets it down and comes back', () => {
  assert.deepEqual(craneAt(null), { k: 0, z: REST, load: null }, 'resting on the next one out');
  assert.equal(REST, (stackOf('any', 1, 1) - 1) * 8, 'the middle stack\'s top');
  assert.ok(HOIST >= 3 * 8 + 1 && HOIST + 8 <= GIRDER, 'lifted clear of the tallest stack, under its girder');
  let was = craneAt(0);
  const loads = [was.load];
  for (let p = 0.005; p <= 1.0001; p += 0.005) {
    const c = craneAt(Math.min(p, 1));
    assert.ok(Math.abs(c.z - was.z) < 4 && Math.abs(c.k - was.k) < 0.06, `no jumps (at ${p.toFixed(3)})`);
    if (c.load !== loads.at(-1)) loads.push(c.load);
    was = c;
  }
  assert.deepEqual(loads, ['crane', 'lorry', null], 'lifted, set down on the lorry, and back empty');
  assert.ok(Math.abs(craneAt(DROP - 1e-6).z - BED) < 0.01, 'set down on the bed');
  assert.ok(craneAt(0.5).k === 1 && craneAt(0.1).k === 0);
  assert.deepEqual(craneAt(1), craneAt(null), 'and back where it rests');
});

// (heavy pieces go on industrial land; these put them on a cell zoned industrial, the land all built up round it)
const estate = (ci, cj, on = true) => {
  if (on) landOf({ plots: ctx({}).plots, slots: Array.from({ length: 289 }, (_, i) => [(i % 17) - 8, Math.floor(i / 17) - 8]), allTime: { all: 1e12 } });
  chooseZone(`cell:${ci},${cj}`, on ? 'industry' : 'downtown');
  if (!on) noLand();
};

test('city industry: they go on the lawns as the rest do, and the houses where they stand give way', () => {
  fresh();
  estate(2, 1); // (the gasholder's on industrial land: zoning.js)
  assert.equal(siteAt(null, [21, 19], ctx({ kind: 'yard' })).ok, false, 'not on the street');
  assert.match(siteAt(null, [13, 1], ctx({ kind: 'gasholder' })).why, /one's block/);
  assert.ok(siteAt(null, [21, 15], ctx({ kind: 'gasholder' })).ok);
  placeItem({ kind: 'gasholder' }, [20, 14]);
  assert.ok(underItem(21, 15) && !underItem(22, 15));
  assert.match(siteAt(null, [21, 15], ctx({ kind: 'watertower' })).why, /Your gasholder/);
  estate(2, 1, false);
});

test('city industry: every piece draws, every way it faces, by day and by night, placed or a ghost, with a lorry calling or not', () => {
  for (const hour of [12, 22]) {
    atHour(hour, () => {
      for (const kind of ['watertower', 'gasholder', 'yard']) {
        for (const side of [0, 1, 2, 3]) {
          for (const id of ['item:a', 'ghost']) {
            for (const p of [null, 0.05, 0.3, 0.45, 0.7, 0.95]) {
              YARD_CALLS.clear();
              if (p != null) YARD_CALLS.set(id, { p, n: 3, bed: frameOf([20, 20], 2, side)(1.15, -0.24) });
              const c = recorder();
              const hit = drawItem(c, kind, [20, 20], 7.5, { id, side });
              assert.ok(Object.values(hit).every(Number.isFinite), `${kind}: a hit box`);
              assert.ok(c.fills > 6 && c.strokes > 10, `${kind} facing ${side} at ${hour}:00 drew (${c.fills} fills)`);
            }
          }
        }
      }
      // a yard's lorry: empty, with a container coming down on it, and loaded
      for (const [load, hang] of [[null, null], [null, { z: 20, col: '#3f86d6' }], ['#d2493a', null]]) {
        for (const dir of ['E', 'W', 'N', 'S']) {
          const c = recorder();
          drawLorry(c, { dir, x: 5, y: 5, paint: '#c0392b', flat: true, load, hang });
          assert.ok(c.fills > 4);
        }
      }
    });
  }
  YARD_CALLS.clear();
});

test("city industry: the yards' lorries are in the traffic the world draws", () => {
  fresh();
  const id = placeItem({ kind: 'yard' }, [20, 16]);
  see({ bounds: B, ents: new Map(), cam: { z: 1 } });
  trafficItems(0);
  for (let t = 0.1; t < 60 && !YARD_CALLS.has(id); t += 0.1) trafficItems(t);
  assert.ok(YARD_CALLS.has(id), 'one calls');
  const items = trafficItems(60.1);
  const at = busAt(YARD.buses.get(id).bus);
  assert.ok(items.some((o) => Math.abs(o.d - (at[0] + at[1])) < 0.01), 'drawn where it waits');
  removeItem(id);
  trafficItems(60.2);
  assert.equal(YARD.buses.size, 0);
});
