import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spreadRides, spreadTownsOnce, SPREAD_VERSION } from '../lib/park-spread.js';

const takes = ([x, y]) => [x - 2, y - 2, x + 5, y + 5];
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const clashes = (rides) => {
  const v = Object.values(rides);
  let n = 0;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (overlaps(takes(v[i]), takes(v[j]))) n++;
  return n;
};

test('a clump of rides 2 to 3 tiles apart opens out so no two grounds overlap', () => {
  const rides = {};
  for (const [i, x] of [-16, -14, -11, -9].entries()) for (const [j, y] of [7, 10, 12, 15].entries()) rides[`k${i}${j}`] = [x, y];
  assert.ok(clashes(rides) > 0);
  const { rides: out, moved } = spreadRides(rides);
  assert.equal(clashes(out), 0);
  assert.ok(moved > 0);
  assert.deepEqual(Object.keys(out).sort(), Object.keys(rides).sort());
});

test('neighbours keep their order: the one further left stays further left', () => {
  const { rides: out } = spreadRides({ a: [0, 20], b: [2, 20], c: [4, 20] });
  assert.ok(out.a[0] < out.b[0] && out.b[0] < out.c[0]);
});

test('a ride already clear of the rest stays where it is', () => {
  const { rides: out, moved } = spreadRides({ lone: [30, 30], a: [0, 20], b: [2, 20] });
  assert.deepEqual(out.lone, [30, 30]);
  assert.equal(clashes(out), 0);
  assert.ok(moved >= 1);
});

test('spread rides keep off the square and what you have built', () => {
  const items = [{ kind: 'fountain', at: [14, 14] }, { kind: 'carousel', at: [20, 8] }];
  const { rides: out } = spreadRides({ a: [8, 8], b: [10, 8], c: [12, 8] }, items, (k) => k === 'carousel');
  for (const p of Object.values(out)) {
    assert.ok(!overlaps(takes(p), [-4, -4, 5, 5]));
    assert.ok(!overlaps(takes(p), [14, 14, 16, 16]));
    assert.ok(!overlaps(takes(p), takes([20, 8])));
  }
});

test('the town is spread once, then left alone', () => {
  const towns = { rides: { a: [0, 20], b: [2, 20] }, park: { items: {} } };
  const once = spreadTownsOnce(towns);
  assert.equal(once.parkSpread, SPREAD_VERSION);
  assert.equal(clashes(once.rides), 0);
  const moved = { ...once, rides: { ...once.rides, b: [1, 20] } };
  assert.equal(spreadTownsOnce(moved), moved);
});
