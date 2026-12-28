import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Feed } from '../lib/feed.js';

test('Feed: push assigns monotonic seq and retains a window', () => {
  const f = new Feed(3);
  const a = f.push({ kind: 'user', text: 'a' });
  const b = f.push({ kind: 'assistant', text: 'b' });
  assert.equal(a.seq, 1);
  assert.equal(b.seq, 2);
  assert.equal(f.seq, 2);
  assert.deepEqual(f.since(0).map((e) => e.seq), [1, 2]);
  assert.deepEqual(f.since(1).map((e) => e.seq), [2]);
  assert.deepEqual(f.since(2).map((e) => e.seq), []);
});

test('Feed: since() is bounded and oldestSeq/gap track ring eviction', () => {
  const f = new Feed(3); // trims when length > max*1.25 (3.75) => keeps 3 after 5th push
  for (let i = 1; i <= 5; i++) f.push({ kind: 'user', text: String(i) });
  // Ring keeps the newest 3 (seq 3,4,5); seq 1-2 were evicted.
  assert.equal(f.seq, 5);
  assert.equal(f.oldestSeq(), 3);
  assert.equal(f.gap(0), false);
  assert.equal(f.gap(1), true);   // saw seq 1, but seq 2 was evicted (oldest is 3) => missed
  assert.equal(f.gap(2), false);  // saw seq 2, next retained is 3 => contiguous
  assert.equal(f.gap(3), false);
  assert.equal(f.gap(4), false);
  const events = f.since(1);
  assert.deepEqual(events.map((e) => e.seq), [3, 4, 5]); // retained window; caller uses gap()
});

test('Feed: epoch is a stable id until replaced by a new Feed', () => {
  const f = new Feed();
  const e = f.epoch;
  f.push({ kind: 'system', text: 'hi' });
  assert.equal(f.epoch, e);
  const g = new Feed();
  assert.notEqual(g.epoch, e);
  assert.equal(g.seq, 0);
  assert.deepEqual(g.since(0), []);
});

test('Feed: before() pages backward and hasBefore() reports older retained events', () => {
  const f = new Feed(100);
  for (let i = 1; i <= 5; i++) f.push({ kind: 'user', text: String(i) });
  // newest-first window returned in seq order
  assert.deepEqual(f.before(4, 2).map((e) => e.seq), [2, 3]);
  assert.deepEqual(f.before(6, 2).map((e) => e.seq), [4, 5]);
  assert.deepEqual(f.before(2, 10).map((e) => e.seq), [1]);
  assert.deepEqual(f.before(1, 10).map((e) => e.seq), []);
  assert.deepEqual(f.before(0, 10).map((e) => e.seq), []);
  assert.equal(f.hasBefore(3), true);
  assert.equal(f.hasBefore(1), false);
  assert.equal(f.hasBefore(6), true);
});

test('Feed: before() works after ring eviction', () => {
  const f = new Feed(3); // keeps newest 3 after 5th push (seq 3,4,5)
  for (let i = 1; i <= 5; i++) f.push({ kind: 'user', text: String(i) });
  assert.deepEqual(f.before(5, 10).map((e) => e.seq), [3, 4]);
  assert.deepEqual(f.before(4, 10).map((e) => e.seq), [3]);
  assert.deepEqual(f.before(3, 10).map((e) => e.seq), []);
  assert.equal(f.hasBefore(3), false); // 3 is the oldest retained
  assert.equal(f.hasBefore(4), true);
});

test('Feed: a newest-window bootstrap leaves older retained events pageable (hasMoreBefore on reset)', () => {
  const f = new Feed(4000);
  for (let i = 1; i <= 500; i++) f.push({ kind: 'user', text: String(i), t: i });
  // The feed route's reset/bootstrap response is since(0, 400): the newest window only.
  const events = f.since(0, 400);
  assert.equal(events.length, 400);
  assert.equal(events[0].seq, 101);
  // The server's hasMoreBefore on that response (first > oldest) must be true even though it was a reset.
  assert.equal(events[0].seq > f.oldestSeq(), true);
  assert.equal(f.hasBefore(events[0].seq), true);
  // …and the depth path reaches back from there.
  assert.deepEqual(f.before(events[0].seq, 3).map((e) => e.seq), [98, 99, 100]);
});
