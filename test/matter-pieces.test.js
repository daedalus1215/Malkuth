// Matter's pieces (public/themes/matter/js/pieces.js, #179): four a scale, the same slots (size, price) at every
// scale, each one's counterpart at the other two scales by direct, none in City; a menu of four, cheapest first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tablesOf, ownKinds, catalogOf } from '../public/themes/matter/js/pieces.js';

test('matter pieces: each scale has four, on the same slots, each the others\' counterpart', () => {
  const T = { dust: tablesOf('dust'), cells: tablesOf('cells'), atoms: tablesOf('atoms') };
  for (const [s, t] of Object.entries(T)) {
    assert.equal(Object.keys(t.kinds).length, 4, s);
    assert.deepEqual(t.counterparts, {}, `${s}: no City piece`);
    for (const k of Object.keys(t.kinds)) assert.match(t.does[k], /^Looks: /);
  }
  // the prism is the vacuole is the ion, the same size and price
  assert.equal(T.cells.direct['matter.dust'].prism, 'vacuole');
  assert.equal(T.atoms.direct['matter.cells'].vacuole, 'ion');
  assert.equal(T.dust.direct['matter.atoms'].coil, 'shaft');
  assert.deepEqual([T.dust.kinds.shaft.size, T.dust.kinds.shaft.price], [T.atoms.kinds.coil.size, T.atoms.kinds.coil.price]);
});

test('matter pieces: City\'s build rules take them with their sheet; the menu is four, cheapest first', () => {
  const own = ownKinds('atoms');
  assert.deepEqual(Object.keys(own), ['matter.atoms:ion', 'matter.atoms:emitter', 'matter.atoms:catalyst', 'matter.atoms:coil']);
  const menu = catalogOf('dust', 100);
  assert.deepEqual(menu.map((c) => [c.title, c.price, c.afford]), [['Prism', 60, true], ['Lens', 100, true], ['Dust eddy', 140, false], ['Sunshaft', 220, false]]);
});
