// Matter's pieces (public/themes/matter/js/pieces.js, #179): eight a scale, the same slots (size, price) at every
// scale, each one's counterpart at the other two scales by direct, none in City; a menu of eight, cheapest first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tablesOf, ownKinds, catalogOf, stirFrom, stirring, burstAt } from '../public/themes/matter/js/pieces.js';

test('matter pieces: each scale has eight, on the same slots, each the others\' counterpart', () => {
  const T = { dust: tablesOf('dust'), cells: tablesOf('cells'), atoms: tablesOf('atoms') };
  for (const [s, t] of Object.entries(T)) {
    assert.equal(Object.keys(t.kinds).length, 8, s);
    assert.deepEqual(t.counterparts, {}, `${s}: no City piece`);
    for (const k of Object.keys(t.kinds)) assert.match(t.does[k], /^Looks: /);
  }
  // the prism is the vacuole is the ion, the same size and price
  assert.equal(T.cells.direct['matter.dust'].prism, 'vacuole');
  assert.equal(T.atoms.direct['matter.cells'].vacuole, 'ion');
  assert.equal(T.dust.direct['matter.atoms'].coil, 'shaft');
  assert.deepEqual([T.dust.kinds.shaft.size, T.dust.kinds.shaft.price], [T.atoms.kinds.coil.size, T.atoms.kinds.coil.price]);
  // the landmark: the galaxy is the embryo is the fusion torus, three squares a side
  assert.equal(T.cells.direct['matter.dust'].galaxy, 'embryo');
  assert.equal(T.atoms.direct['matter.cells'].embryo, 'tokamak');
  assert.deepEqual([T.dust.kinds.galaxy.size, T.cells.kinds.embryo.size, T.atoms.kinds.tokamak.size], [3, 3, 3]);
});

test('matter pieces: City\'s build rules take them with their sheet; the menu is eight, cheapest first', () => {
  const own = ownKinds('atoms');
  assert.deepEqual(Object.keys(own), ['matter.atoms:ion', 'matter.atoms:orbital', 'matter.atoms:emitter', 'matter.atoms:catalyst', 'matter.atoms:globe', 'matter.atoms:coil', 'matter.atoms:ring', 'matter.atoms:tokamak']);
  const menu = catalogOf('dust', 100);
  assert.deepEqual(menu.map((c) => [c.title, c.price, c.afford]), [['Prism', 60, true], ['Mirror shard', 80, true], ['Lens', 100, true], ['Dust eddy', 140, false], ['Aurora', 180, false], ['Sunshaft', 220, false], ['Comet', 260, false], ['Spiral galaxy', 400, false]]);
});

test('matter pieces: an agent near a piece that finishes or errs bursts it, for a moment; first sight, far off or Particles Off: none', () => {
  const BUSY = new Set(['thinking', 'tool']);
  const real = performance.now;
  let now = 0;
  performance.now = () => now;
  try {
    const world = (vs, pos = [3, 3]) => ({ ents: new Map([['a', { gx: pos[0], gy: pos[1], pos, a: { vs } }]]) });
    const frame = (w, level) => { now += 50; stirFrom(w, BUSY, level); };
    const reset = () => { now += 1e6; stirFrom({ ents: new Map() }, BUSY); };

    reset();
    frame(world('idle'));
    assert.equal(burstAt([2, 2], 2), null, 'first sight is no event');
    frame(world('thinking'));
    assert.equal(burstAt([2, 2], 2), null, 'starting work is no event');
    frame(world('idle'));
    assert.deepEqual({ ...burstAt([2, 2], 2), k: 0 }, { k: 0, err: false }, 'finishing bursts a piece near it');
    assert.equal(burstAt([30, 30], 2), null, 'but not one far off');
    assert.ok(stirring(), 'the map keeps going while it bursts');
    now += 2000;
    assert.equal(burstAt([2, 2], 2), null, 'and it is over in a moment');

    reset();
    frame(world('idle'));
    frame(world('error'));
    assert.equal(burstAt([2, 2], 2).err, true, 'an error bursts it too, as an error');

    reset();
    frame(world('thinking'), 'off');
    frame(world('idle'), 'off');
    assert.equal(burstAt([2, 2], 2), null, 'Particles Off: no bursts');
  } finally {
    performance.now = real;
  }
});
