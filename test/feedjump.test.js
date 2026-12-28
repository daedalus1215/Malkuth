import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jumpTargetSeq, jumpSettled, jumpNeedsPaging } from '../public/app/feedjump.js';

const rows = (...ts) => ts.map((t, i) => ({ seq: i + 1, t }));

test('jumpTargetSeq: the first rendered event at or after the moment (§9)', () => {
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 200), 2);
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 250), 3);
  // Before the window: returns the first row, but that is not a hit — jumpNeedsPaging says page back.
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 50), 1);
  assert.equal(jumpNeedsPaging(rows(100, 200, 300), 50, true), true);
  assert.equal(jumpNeedsPaging(rows(100, 200, 300), 50, false), false);
  assert.equal(jumpTargetSeq(rows(100, 200, 300), 400), null, 'past the tail: nothing yet');
  assert.equal(jumpTargetSeq([], 100), null);
  assert.equal(jumpTargetSeq(null, 100), null);
});

test('jumpSettled: settled when found, when paging back can no longer reach it, or past the tail (§3/§9)', () => {
  assert.equal(jumpSettled(rows(100, 200), 200, true), true);
  assert.equal(jumpSettled(rows(100, 200), 150, true), true);
  // Moment older than the window: keep paging while older events remain, settle at the oldest retained.
  assert.equal(jumpSettled(rows(100, 200), 50, true), false, 'before the window: keep paging back');
  assert.equal(jumpSettled(rows(100, 200), 50, false), true, 'oldest retained reached: stop');
  // Moment past the rendered tail: paging back cannot help, so the jump settles on the nearest row.
  assert.equal(jumpSettled(rows(100, 200), 500, true), true, 'past the tail: settled');
  assert.equal(jumpSettled(rows(100, 200), 500, false), true);
  assert.equal(jumpSettled([], 500, true), false, 'nothing rendered yet and more may come');
  assert.equal(jumpSettled([], 500, false), true);
});
