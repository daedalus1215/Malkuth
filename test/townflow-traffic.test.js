// Town flow's traffic and ways (public/townflow/traffic.js, kerbs.js), with a roster that isn't City's: its speeds,
// counts and lengths are the sheet's; the lanes, the rush, the queue at a crossing and where a responder parks, the flow's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useRoster, step, carsFor, lorriesFor, laneOf, stepCalls, holds, callHolds, drive } from '../public/townflow/traffic.js';

const box = ({ gx, gy }) => [gx - 1, gy - 1, gx + 1, gy + 1];
const ROSTER = {
  car: { speed: 0.6, paints: ['#a33', '#3a3'], quiet: 2, perBusy: 1, most: 6, perCells: 16, half: 0.3, ways: 'streets', lit: true },
  lorry: { most: 3, half: 0.4, bed: 0.1, ways: 'streets', lit: false },
  bus: { wait: 6, gap: 20, most: 2, slow: 1.2, pull: 0.2, half: 0.5, ways: 'streets', lit: true },
  call: { rush: 1.5, moved: 0.01, half: { fire: 0.4, police: 0.3 }, box, ways: 'streets', lit: true },
};
const B = { minX: -16, maxX: 27, minY: -16, maxY: 27 };

test('how many: the sheet\'s quiet, per agent at work, at most, and more for a bigger map', () => {
  useRoster(ROSTER);
  assert.equal(carsFor(0, B), 2);
  assert.equal(carsFor(3, B), 5);
  assert.equal(carsFor(50, B), 6);
  assert.equal(carsFor(50, { minX: -60, maxX: 60, minY: -60, maxY: 60 }), 18, 'up to thrice, on a big map');
  assert.equal(lorriesFor(0, 0), 0);
  assert.equal(lorriesFor(2, 9), 3);
});

test('cars at the sheet\'s speed, in their lanes, painted from its paints', () => {
  useRoster(ROSTER);
  const s = step({ cars: [], n: 0 }, 0, B, 1);
  assert.equal(s.cars.length, 3);
  for (const c of s.cars) {
    assert.ok(ROSTER.car.paints.includes(c.paint));
    const lane = c.dir === 'E' || c.dir === 'W' ? c.y : c.x;
    assert.equal(lane, laneOf(c.dir, Math.floor((lane - 6) / 12)), 'on a lane\'s line');
  }
  const before = s.cars.map((c) => [c.x, c.y]);
  step(s, 0.5, B, 1);
  for (let i = 0; i < s.cars.length; i++) {
    const d = Math.abs(s.cars[i].x - before[i][0]) + Math.abs(s.cars[i].y - before[i][1]);
    assert.ok(d <= 0.6 * 0.5 + 1e-9, 'no faster than the sheet says');
  }
});

test('a responder comes in for an agent in trouble, parks by its building, and the queue holds at a closed crossing', () => {
  useRoster(ROSTER);
  const state = { fleet: [] };
  const agents = new Map([['a', { kind: null, gx: 3, gy: 3 }]]);
  stepCalls(state, 0, B, agents, null, () => [], true); // (seen first all right; then in error)
  agents.set('a', { kind: 'fire', gx: 3, gy: 3 });
  stepCalls(state, 0, B, agents, null, () => [], true);
  assert.equal(state.fleet.length, 1);
  const c = state.fleet[0];
  assert.equal(c.served, false, 'in from the edge');
  for (let i = 0; i < 400 && !c.served; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(c.served, true, 'parked');
  assert.ok(Math.abs(c.stop - 3) < 3, 'by its building');
  const car = { dir: 'E', x: 10, y: laneOf('E', 0), plan: null };
  const caps = holds([{ axis: 'x', k: 0, a0: 12 }], [[car, 0.3]]);
  assert.ok(caps.get(car) <= 12 - 0.3, 'held short of the track');
});

// ---------- the traffic held behind a responder at its call ----------

/** A responder parked at its call: heading W on the near lane of the street along x at row 0 (kerb -1), stopped at x 5. */
const parkedAt = (over = {}) => ({ id: 'a', kind: 'fire', dir: 'W', lane: laneOf('W', 0), kerb: -1, stop: 5, x: 5, y: laneOf('W', 0), served: true, leaving: false, ...over });
const carAt = (dir, along, over = {}) => ({ dir, x: along, y: laneOf(dir, 0), plan: null, ...over });

test('a responder at its call holds the traffic behind it in its lane: the first short of it, the rest queued behind', () => {
  useRoster(ROSTER);
  const c = parkedAt(); // (its stretch: 5 ± 0.4, coming from the east its near end at 5.4)
  const first = carAt('W', 7), second = carAt('W', 7.5), far = carAt('W', 30);
  const caps = callHolds([c], [[c, 0.4], [first, 0.3], [second, 0.3], [far, 0.3]]);
  assert.ok(caps.get(first) >= 5.4 + 0.3 - 1e-9, `the first waits short of it (${caps.get(first)})`);
  assert.ok(caps.get(second) >= caps.get(first) + 0.6 - 1e-9, 'the next behind the first, not in it');
  assert.equal(caps.has(far), false, 'one far back is not held yet');
  assert.equal(caps.has(c), false, 'nor the responder itself');
});

test('who goes on: one already alongside, one turning off before it, the oncoming lane (lane), the responders', () => {
  useRoster(ROSTER);
  const c = parkedAt();
  const alongside = carAt('W', 5.2), turning = carAt('W', 8, { plan: { turn: 'S', at: 7 } }), oncoming = carAt('E', 3);
  const other = { ...parkedAt({ id: 'b', served: false, stop: -10 }), x: 8 }; // (another responder, on its way in past it)
  const caps = callHolds([c, other], [[alongside, 0.3], [turning, 0.3], [oncoming, 0.3], [other, 0.4]]);
  for (const [v, why] of [[alongside, 'alongside it already'], [turning, 'turning off first'], [oncoming, 'the other lane'], [other, 'another responder']]) assert.equal(caps.has(v), false, why);
});

test("blocks: 'street' holds the oncoming lane too, short of the stretch's other end; a leaving responder holds none", () => {
  useRoster({ ...ROSTER, call: { ...ROSTER.call, blocks: { fire: 'street', police: 'lane' } } });
  const c = parkedAt();
  const oncoming = carAt('E', 3); // (heading E on the far lane: from the west the stretch's near end is 4.6)
  assert.ok(callHolds([c], [[oncoming, 0.3]]).get(oncoming) <= 4.6 - 0.3 + 1e-9, 'held short of it');
  assert.equal(callHolds([parkedAt({ kind: 'police' })], [[oncoming, 0.3]]).has(oncoming), false, "police: 'lane' only");
  assert.equal(callHolds([parkedAt({ leaving: true })], [[carAt('W', 7), 0.3]]).size, 0, 'leaving: the road opens');
  useRoster(ROSTER);
});

test('driven: a car comes up behind a responder, waits there while it stays, and goes on once it leaves', () => {
  useRoster(ROSTER);
  const c = parkedAt(), car = carAt('W', 9);
  car.plan = { turn: null, at: -30 };
  for (let i = 0; i < 200; i++) drive(car, 0.1, callHolds([c], [[car, 0.3]]).get(car));
  assert.ok(Math.abs(car.x - (5.4 + 0.3 + 0.14)) < 0.05, `waiting behind it (${car.x.toFixed(2)})`);
  c.leaving = true;
  for (let i = 0; i < 20; i++) drive(car, 0.1, callHolds([c], [[car, 0.3]]).get(car));
  assert.ok(car.x < 5, 'and on, once it pulls away');
});

test('no car turns off along the street just past the land\'s edge, to walk the length of it off the map', () => {
  useRoster(ROSTER);
  // (the land as country.js lays it: from a lawn's last square out to the square before the next street, either side)
  const L = { minX: -16, maxX: 29, minY: -16, maxY: 29 };
  const s = { cars: [], n: 0 };
  for (let i = 0; i < 4000; i++) {
    step(s, 0.25, L, 4);
    for (const c of s.cars) {
      const across = c.dir === 'E' || c.dir === 'W' ? c.y : c.x;
      const [lo, hi] = c.dir === 'E' || c.dir === 'W' ? [L.minY, L.maxY + 1] : [L.minX, L.maxX + 1];
      assert.ok(across >= lo && across <= hi, `car ${c.seed} heading ${c.dir} on a lane at ${across}, off the land (${lo} to ${hi})`);
    }
  }
});

// ---------- responders that walk from a place of their own (Warcraft Town's castle gate and barracks) ----------

test('a roster\'s call.from: the responder sets out from that point on its lane, at its kind\'s pace, and walks back there when it\'s called off', () => {
  const homes = [];
  useRoster({ ...ROSTER, call: { ...ROSTER.call, rush: { fire: 2, police: 1 }, from: (a, stop) => { homes.push([a.kind, stop.dir]); return stop.at - 4 * (stop.dir === 'E' || stop.dir === 'S' ? 1 : -1); } } });
  const state = { fleet: [] };
  const agents = new Map([['a', { kind: null, gx: 3, gy: 3 }]]);
  stepCalls(state, 0, B, agents, null, () => [], true);
  agents.set('a', { kind: 'fire', gx: 3, gy: 3 });
  stepCalls(state, 0, B, agents, null, () => [], true);
  const c = state.fleet[0];
  assert.deepEqual(homes, [['fire', c.dir]], 'asked where it sets out from, once');
  const along = () => (c.dir === 'E' || c.dir === 'W' ? c.x : c.y);
  assert.equal(along(), c.from, 'not from the edge: from its own place');
  assert.equal(Math.abs(c.from - c.stop), 4);
  stepCalls(state, 0.5, B, agents, null, () => [], true);
  assert.ok(Math.abs(Math.abs(along() - c.from) - 1) < 1e-9, 'at its kind\'s pace: 2 squares/s');
  assert.equal(c.way, c.dir, 'heading for its call');
  for (let i = 0; i < 40 && !c.served; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(c.served, true, 'there');
  assert.deepEqual(state.arrived, [c], 'and it says so as it gets there');
  agents.set('a', { kind: null, gx: 3, gy: 3 }); // (its trouble over)
  stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(c.leaving, true);
  assert.notEqual(c.way, c.dir, 'back the way it came');
  for (let i = 0; i < 100 && state.fleet.length; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(state.fleet.length, 0, 'gone once it\'s home, on the map');
});

test('call.from also behind its stop the other way: it walks whichever way its call is', () => {
  useRoster({ ...ROSTER, call: { ...ROSTER.call, from: (a, stop) => stop.at + 3 * (stop.dir === 'E' || stop.dir === 'S' ? 1 : -1) } });
  const state = { fleet: [] };
  const agents = new Map([['a', { kind: null, gx: 3, gy: 3 }]]);
  stepCalls(state, 0, B, agents, null, () => [], true);
  agents.set('a', { kind: 'police', gx: 3, gy: 3 });
  stepCalls(state, 0, B, agents, null, () => [], true);
  const c = state.fleet[0];
  stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.notEqual(c.way, c.dir, 'its call behind it on its lane: it walks back along it');
  for (let i = 0; i < 100 && !c.served; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(c.served, true);
  assert.equal(c.dir === 'E' || c.dir === 'W' ? c.x : c.y, c.stop);
});

test('one already there when the town is first looked at is parked; called off, it walks home all the same', () => {
  useRoster({ ...ROSTER, call: { ...ROSTER.call, from: (a, stop) => stop.at - 2 * (stop.dir === 'E' || stop.dir === 'S' ? 1 : -1) } });
  const state = { fleet: [] };
  const agents = new Map([['a', { kind: 'fire', gx: 3, gy: 3 }]]);
  stepCalls(state, 0, B, agents, null, () => [], false);
  const c = state.fleet[0];
  assert.equal(c.served, true, 'there already');
  agents.set('a', { kind: null, gx: 3, gy: 3 });
  stepCalls(state, 0, B, agents, null, () => [], true);
  for (let i = 0; i < 100 && state.fleet.length; i++) stepCalls(state, 0.1, B, agents, null, () => [], true);
  assert.equal(state.fleet.length, 0);
});
