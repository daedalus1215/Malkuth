// The shared figures' sums (public/solid/figures-math.js), used by Japan's modelled people: a facing snaps to the
// nearest of four, any angle round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FACINGS, facingIndex, facingAngle, heading } from '../public/solid/figures-math.js';

test('solid figures: 4 facings, any angle snaps to the nearest', () => {
  assert.equal(FACINGS, 4);
  const T = 2 * Math.PI;
  for (let i = 0; i < FACINGS; i++) {
    assert.equal(facingIndex(facingAngle(i)), i);
    assert.equal(facingIndex(facingAngle(i) + 0.3), i, 'a little off');
    assert.equal(facingIndex(facingAngle(i) - 0.3 + 5 * T), i, 'turns round');
    assert.equal(facingIndex(facingAngle(i) - 7 * T), i, 'negative');
  }
  assert.equal(facingIndex(Math.PI / 4 + 1e-6), 1, 'past halfway: the next');
  assert.equal(facingIndex(NaN), 0);
  // heading: walking along the map's x looks along it, along y a quarter round
  assert.equal(facingIndex(heading(1, 0)), 0);
  assert.equal(facingIndex(heading(0, 1)), 1);
  assert.equal(facingIndex(heading(-1, 0)), 2);
  assert.equal(facingIndex(heading(0, -1)), 3);
});
