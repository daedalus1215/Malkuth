// Japan's river banks (public/themes/japan/banks.js): stone in Edo's town and earth in its country; Sengoku's earth,
// with stone only beside a ward (below its keep).
import test from 'node:test';
import assert from 'node:assert/strict';

const { landOf, noLand } = await import('../public/townflow/country.js');
const { RIVER } = await import('../public/townflow/river.js');
const { stoneAt } = await import('../public/themes/japan/banks.js');

test('banks: stone beside a ward in both eras; beside a suburb in Edo only; earth out in the country', () => {
  const cell = 12;
  const ward = { ox: (RIVER + 1) * cell - 4, oy: 2 * cell - 4 }; // (a ward in the cell just past the river's, two cells down)
  landOf({ plots: new Map([['/w', ward]]), slots: [[RIVER - 1, 0]], allTime: { '/w': 3.6e6 }, cell });
  const by = (cj) => cj * cell; // (a row in cell row cj)
  assert.equal(stoneAt(by(2), 'sengoku'), true, 'Sengoku: below the keep');
  assert.equal(stoneAt(by(2), 'edo'), true, 'Edo: in town');
  assert.equal(stoneAt(by(0), 'edo'), true, 'Edo: beside a suburb (and the park round the square)');
  assert.equal(stoneAt(by(5), 'edo'), false, 'Edo: the country, earth');
  assert.equal(stoneAt(by(5), 'sengoku'), false, 'Sengoku: earth');
  noLand();
  assert.equal(stoneAt(0, 'edo'), true, 'no land known: all town');
  assert.equal(stoneAt(0, 'sengoku'), false);
});
