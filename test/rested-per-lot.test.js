// The sessions done with a theme keeps on its map: all of them, or each lot's latest few (app/rested.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fewestRested } from '../public/app/rested.js';

const r = (id, lot, restedAt) => ({ id, lot, restedAt });
const ids = (list) => list.map((x) => x.id).sort();

test('no cap keeps every one', () => {
  const all = [r('a', 'x', 1), r('b', 'x', 2)];
  assert.equal(fewestRested(all, null), all);
});

test("each lot keeps its latest few, and the one selected stays whatever", () => {
  const all = [r('x1', 'x', 1), r('x2', 'x', 2), r('x3', 'x', 3), r('x4', 'x', 4), r('y1', 'y', 9)];
  assert.deepEqual(ids(fewestRested(all, 2)), ['x3', 'x4', 'y1']);
  assert.deepEqual(ids(fewestRested(all, 2, 'x1')), ['x1', 'x3', 'x4', 'y1']);
  assert.deepEqual(ids(fewestRested(all, 0)), []);
});

test('with hundreds in one lot, only the few are kept', () => {
  const all = Array.from({ length: 550 }, (_, i) => r(`s${i}`, i % 10 ? 'home' : 'wiki', i));
  const kept = fewestRested(all, 3);
  assert.equal(kept.length, 6);
  assert.deepEqual(ids(kept.filter((x) => x.lot === 'home')), ['s547', 's548', 's549']);
});
