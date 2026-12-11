import test from 'node:test';
import assert from 'node:assert/strict';
import { KIND, HALF, ROOM, CLEAR, kerbsOf, spotFor, flashOf, haloOf, drawCall } from '../public/themes/city/js/emergency.js';
import { CALLS, RUSH, SIREN_QUIET, SPEED, stepCalls, driveCall, rushing, takenOn, onStreets, holds, laneOf, busAt, PULL, see, trafficItems, TRAFFIC } from '../public/themes/city/js/traffic.js';
import { stationAt } from '../public/themes/city/js/skyline.js';
import { towerBox } from '../public/themes/city/js/sites.js';
import { adoptItems, syncItems, placeItem, showItems, setWall, busStops, siteAt, layItems } from '../public/themes/city/js/build.js';
import { lines } from '../public/themes/city/js/rail.js';
import { resetTrains } from '../public/themes/city/js/train.js';
import { CUES, LOUD, SIREN_LEN, sound } from '../public/themes/city/js/sound.js';
import { setTickets } from '../public/tickets.js';
import { iso } from '../public/draw.js';
import city from '../public/themes/city.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };

// (the fire engines and police cars, on a map from -40 to 40, at the towers of a block with its corner at (8, 8): its
// streets past it are the column and the row at 18 and 19, their near lanes' lines at 18.5)
const B = { minX: -40, maxX: 40, minY: -40, maxY: 40 };
const OX = 8;
/** The point of station i's tower on the block (the world's e.gx, e.gy). */
const point = (i) => { const { at } = stationAt(i); return [OX + at[0], OX + at[1]]; };
/** Agents for stepCalls: id -> { kind, gx, gy }, from [id, state, station]. */
const agents = (list) => new Map(list.map(([id, vs, i]) => { const [gx, gy] = point(i); return [id, { kind: KIND[vs] ?? null, gx, gy }]; }));
const along = (c) => (c.dir === 'E' || c.dir === 'W' ? c.x : c.y);
/** Steps state on for secs seconds (dt at a time) with agents; returns each vehicle as it arrived. */
function run(state, list, secs, dt = 0.1, caps = null) {
  const arrived = [];
  for (let i = Math.round(secs / dt); i > 0; i--) {
    stepCalls(state, dt, B, list, caps);
    arrived.push(...state.arrived);
  }
  return arrived;
}

test('emergency: a fire engine for an error, a police car for one waiting on you, nothing for the rest', () => {
  assert.deepEqual(KIND, { error: 'fire', blocked: 'police' });
  for (const vs of ['thinking', 'tool', 'responding', 'done', 'idle', 'asleep', 'rested']) assert.equal(KIND[vs], undefined, vs);
});

test("emergency: it parks on the near lane of the street in front of its tower that's nearer, by the tower's middle", () => {
  for (let i = 0; i < 10; i++) {
    const [gx, gy] = point(i);
    const [x0, y0, x1, y1] = towerBox({ gx, gy });
    const [near, other] = kerbsOf(gx, gy);
    assert.notEqual(near.dir, other.dir, 'the street along x and the one along y');
    for (const k of [near, other]) {
      assert.equal(k.lane, 18.5, '(the near lane of the street at 18 and 19: heading W along x, S along y)');
      assert.equal(k.lane, laneOf(k.dir, 1));
      assert.equal(k.kerb, -1, '(its kerb toward the block)');
      assert.deepEqual(k.span, [8, 18], 'the stretch of it along the block, between the junctions');
    }
    const far = (k) => (k.dir === 'W' ? 18 - y1 : 18 - x1);
    assert.ok(far(near) <= far(other), `station ${i}: the nearer street first`);
    assert.equal(near.at, near.dir === 'W' ? (x0 + x1) / 2 : (y0 + y1) / 2, 'by the middle of the tower');
  }
  for (let i = 0; i < 10; i++) { // then, for when those are full, across the street: the far lanes, at the far kerb
    const ks = kerbsOf(...point(i));
    assert.equal(ks.length, 4);
    for (const [k, o] of [[ks[2], ks[0]], [ks[3], ks[1]]]) {
      assert.deepEqual([k.dir, k.lane, k.kerb, k.at, k.span], [{ W: 'E', S: 'N' }[o.dir], 19.5, 1, o.at, o.span]);
      assert.equal(k.lane, laneOf(k.dir, 1), "(the far lane's line)");
    }
  }
  const [back] = kerbsOf(...point(0)); // (at the back of the block, by its right side)
  assert.equal(back.dir, 'S');
  const [front] = kerbsOf(...point(6)); // (at the front)
  assert.equal(front.dir, 'W');
  // and a tower on a block elsewhere, its streets at -6 and -5 past it
  const [k] = kerbsOf(-16 + 5.7, -16 + 9.65);
  assert.deepEqual([k.dir, k.lane, k.span], ['W', -5.5, [-16, -6]]);
});

test('emergency: several on one street park nose to tail, clear of the stops and crossings and the ends of the stretch', () => {
  const kerbs = [{ dir: 'W', lane: 18.5, kerb: -1, at: 13, span: [8, 18] }, { dir: 'S', lane: 18.5, kerb: -1, at: 13, span: [8, 18] }];
  const parked = [];
  const taken = (dir, lane) => parked.filter((p) => p.dir === dir && p.lane === lane).map((p) => [p.at - p.half, p.at + p.half]);
  for (let n = 0; n < 10; n++) { // (more than its eight squares of kerb take)
    const kind = n % 2 ? 'police' : 'fire';
    const s = spotFor(kerbs, HALF[kind], taken);
    parked.push({ ...s, half: HALF[kind] });
  }
  const along = parked.filter((p) => p.dir === 'W').sort((a, b) => a.at - b.at);
  assert.equal(parked[0].at, 13, 'the first right by the tower');
  for (let i = 1; i < along.length; i++) assert.ok(along[i].at - along[i].half >= along[i - 1].at + along[i - 1].half + ROOM - 1e-9, 'none over another');
  for (const p of parked) assert.ok(p.at - p.half >= 8 + CLEAR - 1e-9 && p.at + p.half <= 18 - CLEAR + 1e-9, 'off the zebras by the junctions');
  assert.ok(parked.some((p) => p.dir === 'S'), 'and once the street in front is full, on the other');
  // a stop or a crossing there: it parks past it, on whichever side is nearer the tower
  const s = spotFor(kerbs, HALF.fire, (dir) => (dir === 'W' ? [[12.2, 13.4]] : []));
  assert.deepEqual([s.dir, s.at], ['W', 13.4 + ROOM + HALF.fire], 'just past it: nearer the tower than just short of it');
  const t = spotFor(kerbs, HALF.fire, (dir) => (dir === 'W' ? [[12.6, 13.8]] : []));
  assert.equal(t.at, 12.6 - ROOM - HALF.fire, 'just short of it, the nearer');
  // and a little room left between, even where the tower's middle would just clear it
  assert.equal(spotFor(kerbs, HALF.fire, () => [[13.6, 14.5]]).at, 13.6 - ROOM - HALF.fire);
  // no room anywhere: by the tower all the same
  const full = spotFor(kerbs, HALF.fire, () => [[8, 18]]);
  assert.deepEqual([full.dir, full.at], ['W', 13]);
});

test('emergency: one comes in from the edge, fast, to the kerb by the tower, and waits there as long as the error lasts', () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'tool', 6]]));
  assert.equal(state.fleet.length, 0, 'at work: none');
  stepCalls(state, 0.1, B, agents([['a', 'error', 6]]));
  const [c] = state.fleet;
  assert.equal(c.kind, 'fire');
  assert.equal(c.id, 'a');
  assert.equal(c.dir, 'W');
  assert.ok(c.x >= B.maxX, 'coming on at the edge of the map, upstream');
  assert.equal(c.y, 18.5, 'along its lane');
  assert.equal(c.heard, false, 'its siren yet to be heard');
  assert.equal(rushing(), false, '(CALLS, the city\'s own, has none)');
  const x0 = c.x;
  stepCalls(state, 1, B, agents([['a', 'error', 6]]));
  assert.ok(Math.abs(x0 - c.x - RUSH) < 1e-9, `faster than the cars (${RUSH} squares a second, they ${SPEED})`);
  const arrived = run(state, agents([['a', 'error', 6]]), 40);
  assert.deepEqual(arrived, [c], 'it gets there, once');
  const [k] = kerbsOf(...point(6));
  assert.equal(c.x, k.at, 'by the tower');
  assert.equal(c.pull, 1, 'pulled in to the kerb');
  assert.deepEqual(busAt(c), [k.at, 18.5 - PULL], '(drawn over by it)');
  run(state, agents([['a', 'error', 6]]), 3 * 3600, 5);
  assert.deepEqual([state.fleet.length, c.x, c.leaving], [1, k.at, false], 'hours later, still there');
});

test('emergency: once the state clears it turns its lights out and drives off the map, and goes', () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'idle', 6]]));
  run(state, agents([['a', 'blocked', 6]]), 40);
  const [c] = state.fleet;
  assert.deepEqual([c.kind, c.served, c.leaving], ['police', true, false]);
  const at = c.x;
  stepCalls(state, 0.1, B, agents([['a', 'thinking', 6]]));
  assert.equal(c.leaving, true, 'off its call');
  run(state, agents([['a', 'thinking', 6]]), 2);
  assert.ok(c.x < at, 'on along its lane, the way it was going');
  assert.ok(c.pull < 1, 'pulling out');
  run(state, agents([['a', 'thinking', 6]]), 60);
  assert.equal(state.fleet.length, 0, 'off the map: gone');
  // called off before it got there: on at the cars' pace, past its stop and away
  stepCalls(state, 0.1, B, agents([['a', 'error', 6]]));
  run(state, agents([['a', 'error', 6]]), 3);
  const [d] = state.fleet;
  run(state, agents([['a', 'idle', 6]]), 0.1);
  const was = d.x;
  run(state, agents([['a', 'idle', 6]]), 1);
  assert.ok(Math.abs(was - d.x - SPEED) < 0.02, 'at the cars\' pace, not crawling as by a stop');
  assert.equal(d.pull, 0);
  run(state, agents([['a', 'idle', 6]]), 80);
  assert.equal(state.fleet.length, 0, 'and away');
});

test('emergency: a state already on when the city first looks (the page just opened): its vehicle is there already, no siren', () => {
  const state = {};
  stepCalls(state, 0.1, B, new Map(), null, undefined, false); // (the server's first word yet to come)
  stepCalls(state, 0.1, B, new Map(), null, undefined, false);
  stepCalls(state, 0.1, B, agents([['a', 'blocked', 6], ['b', 'error', 0]]));
  assert.equal(state.fleet.length, 2);
  for (const c of state.fleet) {
    assert.equal(c.served, true, `${c.id}: parked`);
    assert.equal(c.pull, 1);
    assert.equal(c.heard, true, `${c.id}: no siren`);
    assert.equal(along(c), c.stop);
  }
  // the first step of all (the page just opened): the same
  const first = {};
  stepCalls(first, 0.1, B, agents([['a', 'error', 6]]));
  assert.equal(first.fleet[0].served, true);
});

test("emergency: a tower moved (its block moved): its vehicle's off, and another's there, by it where it is now", () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'idle', 6]]));
  run(state, agents([['a', 'error', 6]]), 40);
  const [was] = state.fleet;
  const moved = new Map([['a', { kind: 'fire', gx: point(6)[0] - 24, gy: point(6)[1] }]]);
  stepCalls(state, 0.1, B, moved);
  assert.equal(was.leaving, true, 'the old one off');
  const now = state.fleet.find((c) => !c.leaving);
  assert.deepEqual([now.served, now.heard], [true, true], 'the new one there already: its agent was in error all along');
  assert.equal(now.stop, kerbsOf(point(6)[0] - 24, point(6)[1])[0].at);
});

test("emergency: an agent first seen with no place on the map yet, already in error: there already once it's placed", () => {
  const state = {};
  stepCalls(state, 0.1, B, new Map([['a', { kind: 'fire', gx: null, gy: null }]]));
  assert.equal(state.fleet.length, 0, 'nowhere to go yet');
  stepCalls(state, 0.1, B, agents([['a', 'error', 6]]));
  assert.deepEqual([state.fleet[0].served, state.fleet[0].heard], [true, true]);
});

test('emergency: from an error to waiting on you, the fire engine goes and a police car comes', () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'tool', 6]]));
  run(state, agents([['a', 'error', 6]]), 40);
  const [fire] = state.fleet;
  stepCalls(state, 0.1, B, agents([['a', 'blocked', 6]]));
  assert.equal(fire.leaving, true);
  const police = state.fleet.find((c) => !c.leaving);
  assert.equal(police.kind, 'police');
  assert.equal(police.served, false, 'in from the edge, its siren going');
  assert.ok(police.x >= B.maxX);
});

test('emergency: none for an agent gone, asleep from last time, or not yet on the map', () => {
  const ents = new Map([
    ['gone', { gone: 3, gx: 14, gy: 17, a: { vs: 'error' } }],
    ['sleep:x', { gx: 14, gy: 17, a: { vs: 'asleep', asleep: true, state: 'blocked' } }],
    ['nowhere', { a: { vs: 'error' } }],
    ['live', { gx: 14, gy: 17, a: { vs: 'blocked' } }],
  ]);
  see({ bounds: B, fitted: true, ents });
  trafficItems(1); // (see's agents, stepped on by the city's own: CALLS)
  assert.deepEqual(CALLS.fleet.map((c) => c.id), ['live'], 'only the one live on the map');
  CALLS.fleet = [];
  CALLS.known = undefined;
});

test('emergency: no cap: a whole block in trouble, every tower on it, each its own, none parked over another', () => {
  for (const mix of [(i) => (i % 3 ? 'blocked' : 'error'), () => 'error']) { // (fire engines the longest)
    const state = {};
    stepCalls(state, 0.1, B, agents([...Array(10).keys()].map((i) => [`a${i}`, 'idle', i])));
    const list = agents([...Array(10).keys()].map((i) => [`a${i}`, mix(i), i]));
    run(state, list, 60);
    assert.equal(state.fleet.length, 10, 'one for every agent in trouble');
    assert.ok(state.fleet.every((c) => c.served), 'all there');
    assert.equal(new Set(state.fleet.map((c) => c.id)).size, 10, 'one each');
    for (const c of state.fleet) {
      for (const o of state.fleet) {
        if (o === c || o.dir !== c.dir || o.lane !== c.lane) continue;
        assert.ok(Math.abs(o.stop - c.stop) >= HALF[o.kind] + HALF[c.kind] + ROOM - 1e-9, `${c.id} and ${o.id} nose to tail`);
      }
      assert.ok(c.stop - HALF[c.kind] >= 8 + CLEAR - 1e-9 && c.stop + HALF[c.kind] <= 18 - CLEAR + 1e-9, `${c.id}: along the block`);
    }
  }
});

test('emergency: a whole block in error with a bus stop and a crossing on each street: the rest across the street, none over another', () => {
  const taken = (dir, lane) => (lane === 18.5 ? [[12.4, 13.6], [9.8, 11.2]] : []); // (a stop and a crossing by the block)
  const state = {};
  stepCalls(state, 0.1, B, agents([...Array(10).keys()].map((i) => [`a${i}`, 'idle', i])), null, taken);
  const list = agents([...Array(10).keys()].map((i) => [`a${i}`, 'error', i]));
  for (let i = 0; i < 600; i++) stepCalls(state, 0.1, B, list, null, taken);
  assert.equal(state.fleet.length, 10);
  assert.ok(state.fleet.every((c) => c.served), 'all there');
  assert.ok(state.fleet.some((c) => c.kerb === 1) && state.fleet.some((c) => c.kerb === -1), 'by the block, and across the street');
  for (const c of state.fleet) {
    const [lo, hi] = [c.stop - HALF.fire, c.stop + HALF.fire];
    for (const [u, v] of taken(c.dir, c.lane)) assert.ok(hi + ROOM <= u + 1e-9 || lo - ROOM >= v - 1e-9, `${c.id}: clear of the stop and the crossing`);
    for (const o of state.fleet) {
      if (o !== c && o.dir === c.dir && o.lane === c.lane) assert.ok(Math.abs(o.stop - c.stop) >= 2 * HALF.fire + ROOM - 1e-9, `${c.id} and ${o.id}`);
    }
    assert.ok(lo >= 8 + CLEAR - 1e-9 && hi <= 18 - CLEAR + 1e-9, `${c.id}: along the block`);
    if (c.kerb === 1) assert.ok(c.dir === 'E' ? c.x <= c.stop && busAt(c)[1] > c.lane : busAt(c)[0] > c.lane, `${c.id}: in from the other way, at the far kerb`);
  }
});

test('emergency: one new on the map while the city looks, already in trouble (a session resumed): in from the edge, its siren to come', () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'tool', 6]]));
  stepCalls(state, 0.1, B, agents([['a', 'tool', 6], ['b', 'blocked', 7]]));
  const [c] = state.fleet;
  assert.equal(c.id, 'b');
  assert.deepEqual([c.served, c.heard, c.pull], [false, false, 0], 'on its way, not there already');
  assert.ok(c.x >= B.maxX, 'at the edge of the map');
  run(state, agents([['a', 'tool', 6], ['b', 'blocked', 7]]), 40);
  assert.equal(c.served, true, 'and there');
  // new with no place on the map yet: from the edge too, once it has one
  stepCalls(state, 0.1, B, new Map([['a', { kind: null, gx: 14, gy: 17 }], ['b', { kind: 'police', ...agents([['b', 'blocked', 7]]).get('b') }], ['n', { kind: 'fire', gx: null, gy: null }]]));
  stepCalls(state, 0.1, B, new Map([['a', { kind: null, gx: 14, gy: 17 }], ['b', { kind: 'police', ...agents([['b', 'blocked', 7]]).get('b') }], ['n', { kind: 'fire', gx: null, gy: null }]]));
  stepCalls(state, 0.1, B, agents([['a', 'tool', 6], ['b', 'blocked', 7], ['n', 'error', 0]]));
  const n = state.fleet.find((v) => v.id === 'n');
  assert.deepEqual([n.served, n.heard], [false, false], 'placed: in from the edge');
  assert.deepEqual([state.fleet.find((v) => v.id === 'b').served, state.news.size], [true, 0], '(b still parked; none waiting)');
  // called off before it had a place: none when it gets one
  stepCalls(state, 0.1, B, new Map([['m', { kind: 'fire', gx: null, gy: null }]]));
  stepCalls(state, 0.1, B, new Map([['m', { kind: null, gx: null, gy: null }]]));
  stepCalls(state, 0.1, B, agents([['m', 'idle', 3]]));
  assert.equal(state.fleet.filter((v) => v.id === 'm').length, 0);
  assert.equal(state.news.size, 0, '(nor any kept waiting for it)');
});

test('emergency: a session asleep from last time, resumed while you look, waiting on you: its police car comes back, siren and all', async () => {
  await import('../public/world.js'); // (first: news.js and world.js import each other)
  const { news } = await import('../public/world/news.js');
  CALLS.fleet = [];
  CALLS.known = undefined;
  CUES.splice(0);
  let n = 0; // (its clock before the siren tests' own: the quiet gap after a siren is the city's, as is the clock)
  const [x, y] = iso(...point(6));
  const w = { ents: new Map(), t: 0, fitted: false, bounds: B, W: 1600, H: 1000, cam: { x, y, z: 0.4 }, wake() {}, fit() {},
    layout() { for (const e of this.ents.values()) if (e.gx == null) [e.gx, e.gy] = point(6 + n++); } }; // (each its own place)
  const say = (list) => news.setAgents.call(w, list);
  const heard = [];
  const look = (from, secs) => { for (let t = from; t < from + secs; t += 0.1) { see(w); trafficItems(t); heard.push(...CUES.splice(0).map((q) => q.kind)); } };
  look(1000, 0.5); // (the page waiting on the server's first word)
  say([{ id: 'sleep:k', key: 'k', asleep: true, vs: 'asleep', state: 'blocked' }, { id: 'claude:1', key: 'j', state: 'tool', vs: 'tool' }]);
  look(1000.5, 30);
  assert.equal(CALLS.fleet.length, 0, 'asleep: none');
  // resumed: the live session under its new id, in the sleeper's place, waiting on you
  say([{ id: 'claude:2', key: 'k', state: 'blocked', vs: 'blocked' }, { id: 'claude:1', key: 'j', state: 'tool', vs: 'tool' }]);
  assert.deepEqual([w.ents.has('sleep:k'), w.ents.get('claude:2').gx], [false, point(6)[0]], "(it took the sleeper's place)");
  look(1030.5, 0.2);
  const [c] = CALLS.fleet;
  assert.deepEqual([c.id, c.kind, c.served], ['claude:2', 'police', false], 'in from the edge');
  look(1030.7, 40);
  assert.equal(c.served, true, 'by its tower');
  assert.deepEqual(heard, ['police'], 'its siren, as it came on the screen');
  // and on a page that opens on it already waiting: there already, no siren
  CALLS.fleet = [];
  CALLS.known = undefined;
  w.ents.clear();
  w.fitted = false;
  look(1100, 0.5);
  say([{ id: 'claude:2', key: 'k', state: 'blocked', vs: 'blocked' }]);
  look(1100.5, 5);
  assert.deepEqual([CALLS.fleet.length, CALLS.fleet[0].served], [1, true]);
  assert.deepEqual(heard, ['police'], 'no siren for it');
  CALLS.fleet = [];
});

test('emergency: one coming in to a call waits at a level crossing whose barriers are down, as the rest do', () => {
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'idle', 6]]));
  stepCalls(state, 0.1, B, agents([['a', 'error', 6]]));
  const [c] = state.fleet;
  const x = { axis: 'x', k: 1, a0: 25 }; // (track across the street at x 25, upstream of the tower)
  for (let s = 0; s < 20; s++) stepCalls(state, 0.1, B, agents([['a', 'error', 6]]), holds([x], [[c, HALF.fire]]));
  assert.ok(c.x >= 26 + 0.3 + HALF.fire - 1e-9, `it waits at the line (${c.x.toFixed(2)})`);
  assert.equal(c.served, false);
  run(state, agents([['a', 'error', 6]]), 30);
  assert.equal(c.served, true, 'and once it opens, on in');
});

test('emergency: they wait at a crossing with the rest of the traffic; a crossing is no place to park', () => {
  CALLS.fleet = [];
  CALLS.known = undefined;
  see({ bounds: B, fitted: true, ents: new Map([['a', { gx: point(6)[0], gy: point(6)[1], a: { vs: 'error' } }]]) });
  trafficItems(5000);
  const [c] = CALLS.fleet;
  assert.ok(onStreets().some(([v, half]) => v === c && half === HALF.fire), 'among those a closed crossing holds');
  CALLS.fleet = [];
  // track across the street along x at rows 30 and 31, at x 24: its crossing taken on both lanes
  setWall(() => Date.parse('2026-11-27T12:00:00'));
  adoptItems({}, { park: { opened: '2026-11-20' } });
  setTickets({ prompts: 0, tools: 4000 });
  syncItems(() => {});
  showItems(true);
  resetTrains();
  const plots = new Map([['/p/one', { key: '/p/one', name: 'one', ox: 32, oy: 20 }]]);
  const r = siteAt(null, [0, 0], { plots, ground: () => 'grass', item: { kind: 'track' }, stroke: Array.from({ length: 16 }, (_, i) => [24, 22 + i]) });
  assert.ok(r.ok, r.why);
  layItems({ kind: 'track' }, r.tiles);
  assert.deepEqual(lines()[0].crossings.map((x) => [x.axis, x.k, x.a0]), [['x', 2, 24]]);
  for (const dir of ['W', 'E']) assert.ok(takenOn(dir, laneOf(dir, 2)).some(([u, v]) => u < 24 && v > 25), `${dir}: its barriers' squares`);
  assert.deepEqual(takenOn('S', laneOf('S', 2)), [], '(not the street along y)');
  const s = spotFor([{ dir: 'W', lane: laneOf('W', 2), kerb: -1, at: 24.5, span: [20, 30] }], HALF.police, takenOn);
  assert.ok(s.at + HALF.police <= 23.8 || s.at - HALF.police >= 25.2, `parked clear of it (${s.at})`);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  resetTrains();
});

test("emergency: it won't park over a bus stop", () => {
  setWall(() => Date.parse('2026-11-27T12:00:00'));
  adoptItems({}, { park: { opened: '2026-11-20' } });
  setTickets({ prompts: 0, tools: 1000 });
  syncItems(() => {});
  showItems(true);
  const [k] = kerbsOf(...point(6));
  placeItem({ kind: 'busstop' }, [Math.floor(k.at), 17]); // (by the street in front, its buses stopping right by the tower)
  const [stop] = busStops();
  assert.deepEqual([stop.dir, stop.lane], ['W', 18.5]);
  assert.ok(takenOn('W', 18.5).some(([u, v]) => u <= stop.at && v >= stop.at), 'taken');
  const state = {};
  stepCalls(state, 0.1, B, agents([['a', 'error', 6]]), null, takenOn);
  const [c] = state.fleet;
  assert.ok(Math.abs(c.stop - stop.at) >= HALF.fire + 0.55 + ROOM - 1e-9, `clear of it (${c.stop} by ${stop.at})`);
  // and so in the city, as it draws them
  CALLS.fleet = [];
  CALLS.known = undefined;
  see({ bounds: B, fitted: true, ents: new Map([['a', { gx: point(6)[0], gy: point(6)[1], a: { vs: 'error' } }]]) });
  trafficItems(6000);
  assert.equal(CALLS.fleet[0].stop, c.stop);
  CALLS.fleet = [];
  adoptItems({}, { park: { opened: '2026-11-20' } });
});

// a canvas that takes anything and keeps the colours it's given (what's drawn is looked at in a real browser)
const fakeCtx = (fills = []) => new Proxy({ globalAlpha: 1 }, {
  get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: (_, c) => fills.push(c) }) : () => {}),
  set: (o, k, v) => { if (k === 'fillStyle') fills.push(v); o[k] = v; return true; },
});

test('emergency: its lights take turns; a police car throws blue and red, a fire engine red; out, none', () => {
  const seen = new Set();
  for (let t = 0; t < 2; t += 0.05) seen.add(flashOf(t, 3));
  assert.deepEqual([...seen].sort(), [0, 1], 'both halves, in turn');
  const halos = new Set();
  for (let t = 0; t < 2; t += 0.05) halos.add(haloOf('police', t, 3));
  assert.deepEqual([...halos].sort(), ['blue', 'red']);
  for (let t = 0; t < 2; t += 0.05) assert.equal(haloOf('fire', t, 3), 'red');
  for (const kind of ['fire', 'police']) {
    for (const dir of ['E', 'W', 'S', 'N']) {
      const on = [];
      const hit = drawCall(fakeCtx(on), { id: 'a', kind, dir, x: 10, y: 10, seed: 1, on: true }, 0.2, 1);
      const off = [];
      drawCall(fakeCtx(off), { id: 'a', kind, dir, x: 10, y: 10, seed: 1, on: false }, 0.2, 1);
      assert.ok(on.some((c) => /^rgba\((255,64|70,120)/.test(c)), `${kind} heading ${dir}: its glow`);
      assert.ok(!off.some((c) => /^rgba\((255,64|70,120)/.test(c)), `${kind} heading ${dir}: lights out, none`);
      assert.equal(on.includes('rgb(200,50,43)'), kind === 'fire', `${kind}: red${kind === 'fire' ? '' : ', not'}`); // (the tops of its boxes: '#c8322b')
      assert.equal(on.includes('rgb(238,240,242)') && on.includes('#2650b8'), kind === 'police', `${kind}: white with a blue band${kind === 'police' ? '' : ', not'}`);
      const [cx, cy] = iso(10, 10);
      assert.equal(hit.id, 'a', 'a click on it: its agent');
      assert.ok(hit.x0 < cx && hit.x1 > cx && hit.y0 < cy - 8 && hit.y1 > cy, 'round it');
    }
  }
});

test('emergency: its glow stays a dozen pixels and more across on the screen, however far out you look', () => {
  for (const zoom of [1.25, 0.55, 0.2, 0.15]) {
    const radii = [];
    const ctx = new Proxy({ globalAlpha: 1 }, {
      get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' ? (...a) => { radii.push(a[5]); return { addColorStop() {} }; } : () => {}),
      set: (o, k, v) => ((o[k] = v), true),
    });
    drawCall(ctx, { id: 'a', kind: 'fire', dir: 'W', x: 10, y: 10, seed: 1, on: true }, 0.2, zoom);
    const R = Math.max(...radii);
    assert.ok(R * zoom >= 12, `zoom ${zoom}: ${(R * zoom).toFixed(1)} px`);
    assert.ok(R >= 44, '(and close up, round it on the street)');
  }
});

test('emergency: the city draws them; a click on one on a call picks out its agent, on one leaving nothing', () => {
  CALLS.fleet = [];
  CALLS.known = undefined;
  TRAFFIC.cars = [];
  const w = (vs) => ({ bounds: B, fitted: true, ents: new Map([['a', { gx: point(6)[0], gy: point(6)[1], a: { vs } }]]) });
  see(w('tool'));
  trafficItems(2000);
  see(w('error'));
  trafficItems(2000.1);
  for (let t = 2000.2; t < 2040; t += 0.1) trafficItems(t);
  const [c] = CALLS.fleet;
  assert.equal(c.served, true);
  const mine = (items) => items.filter((it) => Math.abs(it.d - (busAt(c)[0] + busAt(c)[1])) < 1e-9);
  const [item] = mine(trafficItems(2040.1));
  const hit = item.draw(fakeCtx(), 2040.1);
  assert.equal(hit.id, 'a');
  see(w('idle'));
  const [gone] = mine(trafficItems(2040.2));
  assert.equal(gone.draw(fakeCtx(), 2040.2), null, 'leaving: not its agent');
  CALLS.fleet = [];
});

test('emergency: its siren is heard as it comes on the screen, once; not off it; not two at once', () => {
  CALLS.fleet = [];
  CALLS.known = undefined;
  CUES.splice(0);
  const [gx, gy] = point(6);
  const at = (z = 1, [cx, cy] = [gx, gy]) => { const [x, y] = iso(cx, cy); return { W: 1600, H: 1000, cam: { x, y, z } }; };
  const w = (states, view) => ({ bounds: B, fitted: true, ...view, ents: new Map(states.map(([id, vs, i]) => [id, { gx: point(i)[0], gy: point(i)[1], a: { vs } }])) });
  const play = (states, view, from, secs) => {
    see(w(states, view));
    const heard = [];
    for (let t = from; t < from + secs; t += 0.1) {
      trafficItems(t);
      for (const q of CUES.splice(0)) heard.push({ ...q, t });
    }
    return heard;
  };
  play([['a', 'idle', 6]], at(), 3000, 0.2);
  const heard = play([['a', 'error', 6]], at(), 3000.2, 40);
  assert.deepEqual(heard.map((q) => q.kind), ['fire'], 'its wail, once');
  const [c] = CALLS.fleet;
  assert.ok(heard[0].t > 3000.3, 'not as it comes on at the edge, off the screen, but as it comes on it');
  assert.ok(Math.abs(heard[0].pan) > 0.2, 'from where it is: the edge of the screen');
  assert.equal(c.served, true);
  // looking elsewhere: none
  play([['b', 'idle', 0]], at(1, [-30, -30]), 3100, 0.2);
  assert.deepEqual(play([['b', 'blocked', 0]], at(1, [-30, -30]), 3100.2, 40), [], 'off the screen: not heard');
  assert.deepEqual(play([['b', 'blocked', 0]], at(1, point(0)), 3140.2, 2), [], 'nor when you look over at it, parked there since');
  // two at once: the first heard, the next only after a while
  CALLS.fleet = [];
  CALLS.known = undefined;
  const view = at(0.3);
  play([['a', 'idle', 6], ['b', 'idle', 7]], view, 3200, 0.2);
  const two = play([['a', 'blocked', 6], ['b', 'blocked', 7]], view, 3200.2, 40);
  assert.equal(two.length, 1, `one: the other within ${SIREN_QUIET} s`);
  assert.equal(two[0].kind, 'police', "a police car's own");
  assert.ok(two[0].near < 0.5, 'zoomed out: further off');
  CALLS.fleet = [];
});

test('emergency: while one is on its way in, the world draws smoothly (theme.lively); parked, not', async () => {
  const { setTheme, LIVE_MS, IDLE_MS } = await import('../public/world.js');
  const { loop } = await import('../public/world/loop.js');
  setTheme('city');
  // (the world's frame pacing, with nothing else going on: its agent's tower in error, which by itself isn't smooth)
  const world = { selected: null, hovered: null, lastLook: 'null|null|0', t: 100, ents: new Map([['a', { gone: null, born: 0, particles: [], a: { vs: 'error' } }]]) };
  CALLS.fleet = [];
  CALLS.known = undefined;
  assert.equal(city.lively, rushing);
  const [gx, gy] = point(6);
  see({ bounds: B, fitted: true, ents: new Map([['a', { gx, gy, a: { vs: 'idle' } }]]) });
  trafficItems(4000);
  assert.equal(rushing(), false);
  assert.equal(loop.pace.call(world), IDLE_MS);
  see({ bounds: B, fitted: true, ents: new Map([['a', { gx, gy, a: { vs: 'error' } }]]) });
  trafficItems(4000.1);
  assert.equal(rushing(), true);
  assert.equal(loop.pace.call(world), LIVE_MS, 'smooth while it comes in');
  for (let t = 4000.2; t < 4040; t += 0.1) trafficItems(t);
  assert.equal(rushing(), false, 'there');
  assert.equal(loop.pace.call(world), IDLE_MS, 'and once it is, the world at its own pace again');
  CALLS.fleet = [];
});

/** An AudioContext of our own that keeps what's made on it (as city-sound.test.js's). */
function fakeAudio() {
  const nodes = [];
  const param = (value) => {
    const p = { value, moves: [] };
    for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'setTargetAtTime']) p[k] = (v, t) => { p.moves.push([v, t]); return p; };
    p.exponentialRampToValueAtTime = (v, t) => { if (!(v > 0)) throw new RangeError(`an exponential ramp to ${v}`); p.moves.push([v, t]); return p; };
    return p;
  };
  const node = (kind, extra = {}) => {
    const n = { kind, outs: [], connect: (o) => { n.outs.push(o); return o; }, ...extra };
    nodes.push(n);
    return n;
  };
  const source = (kind, extra) => node(kind, { start(t) { this.from = t; }, stop(t) { this.to = t; }, ...extra });
  const audio = {
    currentTime: 10, sampleRate: 8000,
    destination: node('destination'),
    createGain: () => node('gain', { gain: param(1) }),
    createOscillator: () => source('oscillator', { frequency: param(440), type: 'sine' }),
    createBiquadFilter: () => node('filter', { frequency: param(350), Q: param(1) }),
    createStereoPanner: () => node('panner', { pan: param(0) }),
    createBufferSource: () => source('buffer', { buffer: null, loop: false }),
    createBuffer: (ch, len) => { const d = new Float32Array(len); return { length: len, getChannelData: () => d }; },
  };
  return { audio, nodes };
}
const reaches = (n, dest, seen = new Set()) => n === dest || (!seen.has(n) && (seen.add(n), n.outs.some((o) => reaches(o, dest, seen))));

test("emergency: the sirens: a fire engine's wail sweeps, a police car's two notes take turns; heard from where it is, and stop", () => {
  for (const kind of ['fire', 'police']) {
    const { audio, nodes } = fakeAudio();
    sound(audio, kind, { pan: 0.3, near: 0.5, seed: 4 });
    const oscs = nodes.filter((n) => n.kind === 'oscillator');
    assert.ok(oscs.length >= 2, kind);
    for (const o of oscs) {
      assert.ok(reaches(o, audio.destination), `${kind}: heard`);
      assert.ok(o.from === 10 && o.to > 10 + SIREN_LEN - 0.01 && o.to < 10 + SIREN_LEN + 0.1, `${kind}: for ${SIREN_LEN} s, and stops`);
      const fs = o.frequency.moves.map(([f]) => f);
      assert.ok(Math.max(...fs) > 900 && Math.min(...fs) < 750, `${kind}: up and down (${Math.min(...fs)}–${Math.max(...fs)} Hz)`);
    }
    const [o] = oscs;
    const ramps = o.frequency.moves.length;
    if (kind === 'fire') assert.ok(ramps >= 4 && ramps <= 6, 'a wail: a few long sweeps');
    else assert.ok(ramps >= 6, 'hi-lo: a note at a time');
    assert.equal(nodes.find((n) => n.kind === 'panner').pan.value, 0.3, 'from where it is on the screen');
    assert.ok(nodes.some((n) => n.kind === 'gain' && n.gain.value === LOUD[kind] * 0.5), 'as near as it is');
    assert.ok(LOUD[kind] < LOUD.cheer, 'under the cheer');
  }
});
