import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jumpTargetSeq, jumpSettled } from '../public/app/feedjump.js';

const rows = (...ts) => ts.map((t, i) => ({ seq: i + 1, t }));

test('jumpTargetSeq: the first rendered event at or after the moment (§9)', () => {
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 200), 2);
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 250), 3);
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 50), 1, 'before the window start lands on its first row');
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 400), null, 'past the tail: nothing yet');
  assert.equal(jumpTargetSeq([], 100), null);
  assert.equal(jumpTargetSeq(null, 100), null);
});

test('jumpSettled: settled when found, or when the depth path runs out (§3)', () => {
  assert.equal(jumpSettled(rows(100, 200), 200, true), true);
  assert.equal(jumpSettled(rows(100, 200), 500, true), false, 'keep paging back');
  assert.equal(jumpSettled(rows(100, 200), 500, false), true, 'oldest retained reached: stop');
  assert.equal(jumpSettled([], 500, false), true);
});
