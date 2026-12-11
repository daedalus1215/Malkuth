// Docking the chats: columns, stacks, drops and heights (public/app/dock.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { columns, flatten, remove, zoneAt, zoneRect, place, heights } from '../public/app/dock.js';

const chat = (id, stack = false, h = 1) => ({ id, stack, h });
const ids = (seq) => columns(seq).map((c) => c.map((p) => p.id).join('/')).join(' | ');

test('a run cuts into columns by its stack flags', () => {
  const seq = [chat('a'), chat('b', true), chat('c'), chat('d', true), chat('e', true)];
  assert.equal(ids(seq), 'a/b | c/d/e');
  // a first chat that says it's stacked has nothing to stack under: a column of its own
  assert.equal(ids([chat('a', true), chat('b')]), 'a | b');
  const back = flatten(columns(seq));
  assert.deepEqual(back.map((p) => p.stack), [false, true, false, true, true]);
});

test('removing a chat: the one under it moves up into its place', () => {
  const [a, b, c] = [chat('a'), chat('b', true), chat('c')];
  const seq = remove([a, b, c], a);
  assert.equal(ids(seq), 'b | c');
  assert.equal(b.stack, false);
  assert.equal(ids(remove([chat('a'), chat('b', true), c], c)), 'a/b');
});

test('a drop on the left or right quarter: a column of its own on that side', () => {
  const [a, b, c] = [chat('a'), chat('b'), chat('c')];
  assert.equal(ids(place([a, b, c], c, a, 'left')), 'c | a | b');
  const [d, e, f] = [chat('d'), chat('e', true), chat('f')];
  // out of a stack, into a column right of its old one
  assert.equal(ids(place([d, e, f], d, e, 'right')), 'e | d | f');
  assert.equal(d.h, 1);
});

test('a drop on the top or bottom half: stacked there, taking half the target\'s height', () => {
  const [a, b, c] = [chat('a'), chat('b'), chat('c')];
  const seq = place([a, b, c], c, a, 'below');
  assert.equal(ids(seq), 'a/c | b');
  assert.equal(a.h, 0.5);
  assert.equal(c.h, 0.5);
  assert.equal(ids(place(seq, b, c, 'above')), 'a/b/c');
});

test('a drop on itself, or on a chat that\'s gone, changes nothing', () => {
  const [a, b] = [chat('a'), chat('b')];
  const seq = [a, b];
  assert.equal(place(seq, a, a, 'left'), seq);
  assert.equal(place(seq, a, chat('x'), 'left'), seq);
});

test('zones: quarters at the sides, halves in the middle', () => {
  const r = { left: 100, top: 0, width: 400, height: 800 };
  assert.equal(zoneAt(r, 120, 400), 'left');
  assert.equal(zoneAt(r, 480, 400), 'right');
  assert.equal(zoneAt(r, 300, 100), 'above');
  assert.equal(zoneAt(r, 300, 700), 'below');
  assert.deepEqual(zoneRect(r, 'right'), { left: 300, top: 0, width: 200, height: 800 });
  assert.deepEqual(zoneRect(r, 'below'), { left: 100, top: 400, width: 400, height: 400 });
});

test('heights share the column by weight, less the gaps, none under the min', () => {
  assert.deepEqual(heights([chat('a'), chat('b')], 808, 8), [400, 400]);
  assert.deepEqual(heights([chat('a', false, 3), chat('b', true, 1)], 808, 8), [600, 200]);
  // a sliver gets the min, the others share what's left by their weights
  assert.deepEqual(heights([chat('a', false, 0.05), chat('b', true, 1), chat('c', true, 1)], 1016, 8, 160), [160, 420, 420]);
  // too short for the mins: plain shares
  assert.deepEqual(heights([chat('a'), chat('b')], 208, 8, 160), [100, 100]);
});
