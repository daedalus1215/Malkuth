// City under Town flow's counterparts: another sheet's items in the town (a kind with its sheet) are kept in the one
// store, drawn as their City counterpart where they have one on the same squares, else kept, not drawn: still taking
// up their ground in City's placement, still taking in, listed to take down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, HIDDEN, STORE, adoptItems, siteAt, lotClear, hiddenItems, removeHidden, KINDS } from '../public/themes/city/js/build.js';
import { knowSheet } from '../public/townflow/index.js';
import { setTickets } from '../public/tickets.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
import '../public/themes/city.js'; // (City's sheet: its kinds, the middle of every counterpart table)

const ground = () => 'grass';
const ctx = (item) => ({ plots: new Map(), ground, item });

test('another sheet\'s items: its counterpart drawn, the rest kept not drawn but holding their ground', () => {
  setTickets({ prompts: 1000, tools: 1000 });
  const cafe = KINDS.cafe;
  knowSheet('fake.edo', { label: 'Edo', counterparts: { cafe: 'teahouse' },
    catalog: { teahouse: { title: 'Teahouse', size: cafe.size, price: cafe.price }, well: { title: 'Well', size: 1, price: 20 } } });
  const now = Date.now();
  adoptItems({ items: {
    'item:t': { kind: 'fake.edo:teahouse', at: [20, 20], built: now },
    'item:w': { kind: 'fake.edo:well', at: [33, 33], built: now },
    'item:c': { kind: 'cafe', at: [24, 20], built: now },
  } }, {});
  assert.equal(STORE.items.size, 3, 'all kept in the one store');
  assert.equal(ITEMS.get('item:t').kind, 'cafe', 'the teahouse, in City: a café');
  assert.deepEqual(ITEMS.get('item:t').at, [20, 20]);
  assert.equal(ITEMS.get('item:c'), STORE.items.get('item:c'), 'City\'s own: as they are');
  assert.equal(ITEMS.has('item:w'), false, 'the well: not drawn');
  assert.equal(HIDDEN.has('item:w'), true);
  assert.deepEqual(hiddenItems(), [{ id: 'item:w', name: 'Well · not drawn in City' }]);
  const there = siteAt(null, [33.5, 33.5], ctx({ kind: 'shop' }));
  assert.equal(there.ok, false);
  assert.match(there.why, /Well · not drawn in City is kept there/);
  assert.equal(lotClear(26, 26), false, 'no block over it either');
  assert.equal(removeHidden('item:w'), true, 'taken down from the list');
  assert.equal(STORE.items.has('item:w'), false);
  assert.deepEqual(hiddenItems(), []);
  assert.equal(siteAt(null, [33.5, 33.5], ctx({ kind: 'shop' })).ok, true, 'its ground free again');
});
