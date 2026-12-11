// Town flow's people waiting at the stops (public/townflow/waiting.js): a few gather at each stop a bus calls at,
// on the pavement in front of it facing the street, as many as the sheet's walker says to a square of its frontage
// (fewer after dark, one in the small hours), and get on when the bus pulls in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waitingFor, placeAt, stepWaiting, waitingAt, BOARD, GATHER } from '../public/townflow/waiting.js';
import { IN, HANDFUL } from '../public/townflow/walks.js';

const STOP = { id: 'a', dir: 'W', at: 20.5, lane: 18.5, kerb: -1, size: 1 }; // (a bus stop below a street along x)
const STATION = { id: 'b', dir: 'E', at: 21, lane: 19.5, kerb: 1, size: 2 }; // (a station above one)
const busAt = (c) => [c.x, c.y];

test('how many: the walker\'s number to a square of frontage, fewer after dark, one in the small hours, none with no number', () => {
  assert.equal(waitingFor(STOP, 3, 0, 12), 3);
  assert.equal(waitingFor(STATION, 3, 0, 12), 6);
  assert.equal(waitingFor(STATION, 3, 1, 23), 2, 'a third after dark');
  assert.equal(waitingFor(STOP, 3, 1, 23), 1, 'never none while there\'s a number');
  assert.equal(waitingFor(STATION, 3, 0, 3), 1);
  assert.ok(1 <= HANDFUL);
  assert.equal(waitingFor(STOP, 1, 0, 12), 1, 'a kago takes one');
  assert.equal(waitingFor(STOP, 0, 0, 12), 0);
  assert.equal(waitingFor(STOP, undefined, 0, 12), 0);
});

test('where: on the pavement in front of the stop, IN over the kerb, spread along its front, facing the street', () => {
  const [x, y, dir] = placeAt(STOP, 0, 1);
  assert.equal(x, 20.5);
  assert.ok(Math.abs(y - (18 - IN)) < 1e-9, 'just in over the kerb, on its side');
  assert.equal(dir, 'S', 'facing the street');
  const xs = [0, 1, 2].map((i) => placeAt(STOP, i, 3)[0]);
  assert.ok(xs[0] < xs[1] && xs[1] < xs[2]);
  assert.ok(xs[0] >= 20 && xs[2] <= 21, 'along its own front');
  const [, y2, dir2] = placeAt(STATION, 0, 6);
  assert.ok(Math.abs(y2 - (20 + IN)) < 1e-9);
  assert.equal(dir2, 'N');
  const ends = [0, 1, 2, 3, 4, 5].map((i) => placeAt(STATION, i, 6)[0]);
  assert.ok(ends.every((x) => x < 20 || x > 22), 'beside a station, never across its front (its board)');
  assert.equal(ends.filter((x) => x < 20).length, 3, 'as many either side');
  assert.ok(ends.every((x) => x > 19 && x < 23), 'close by');
  const across = placeAt({ ...STOP, dir: 'S', at: 3, lane: 6.5, kerb: -1 }, 0, 1);
  assert.deepEqual([across[0].toFixed(2), across[1], across[2]], [(6 - IN).toFixed(2), 3, 'E'], 'a street along y');
});

test('they gather between buses, there already on a fresh page, and get on as one pulls in', () => {
  const s = {};
  stepWaiting(s, 0, [STOP, STATION], (st) => waitingFor(st, 3, 0, 12));
  assert.equal(s.stops.get('a').people.length, 3, 'there already');
  assert.equal(s.stops.get('b').people.length, 6);
  const bus = { dir: STOP.dir, lane: STOP.lane, stop: STOP.at, x: 20.5, y: 18.5 };
  stepWaiting(s, 0.1, [STOP, STATION], (st) => waitingFor(st, 3, 0, 12), [bus]);
  assert.ok(s.stops.get('a').people.every((p) => p.board != null), 'all getting on');
  assert.ok(s.stops.get('b').people.every((p) => p.board == null), 'not at the station: its bus isn\'t there');
  const mid = waitingAt(s, busAt).filter((p) => p.y < 19 && p.y > 17);
  assert.ok(mid.some((p) => p.y > 18 - IN + 1e-6), 'stepping over to it');
  for (let t = 0; t < BOARD + 0.2; t += 0.1) stepWaiting(s, 0.1, [STOP, STATION], (st) => waitingFor(st, 3, 0, 12));
  assert.equal(s.stops.get('a').people.filter((p) => p.board == null).length <= 1, true, 'on and gone');
  for (let t = 0; t < 3 * GATHER[1]; t += 0.1) stepWaiting(s, 0.1, [STOP, STATION], (st) => waitingFor(st, 3, 0, 12));
  assert.equal(s.stops.get('a').people.length, 3, 'gathered again, by the next');
  assert.ok(waitingAt(s, busAt).every((p) => p.w.wait && p.w.k > 0), 'standing, waiting');
});

test('fewer wanted (dark coming on), the last come go; a stop taken down, its people with it; the same seed gathers the same', () => {
  const run = () => {
    const s = {};
    stepWaiting(s, 0, [STATION], () => 6);
    for (let t = 0; t < 2; t += 0.1) stepWaiting(s, 0.1, [STATION], () => 2);
    return s;
  };
  const s = run();
  const left = s.stops.get('b').people.filter((p) => p.board == null);
  assert.equal(left.length, 0 + 2, 'two stay');
  stepWaiting(s, 0.1, [], () => 2);
  assert.equal(s.stops.size, 0);
  assert.deepEqual(waitingAt(run(), busAt), waitingAt(run(), busAt));
});
