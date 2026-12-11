// Town flow's counterparts (public/townflow/counterparts.js), with City and two small fake eras: era to era through
// City, a direct override, the footprint rule, the colour at the same position, and a hidden item that still takes up
// its ground and can be taken down from a list. Looks never translate (there's nothing here for them).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterparts } from '../public/townflow/counterparts.js';

const SHEETS = {
  city: { label: 'City', catalog: { cafe: { title: 'Café', size: 2, price: 50 }, pylon: { title: 'Pylon', size: 1, price: 15 }, tank: { title: 'Water tower', size: 1, price: 90 },
    stadium: { title: 'Stadium', size: 3, price: 300 } } },
  'fake.edo': { label: 'Edo', counterparts: { cafe: 'teahouse', pylon: null, tank: 'buckets', stadium: 'sumo' },
    catalog: { teahouse: { title: 'Teahouse', size: 2 }, buckets: { title: 'Fire buckets', size: 1 }, sumo: { title: 'Sumo ring', size: 2 }, well: { title: 'Well', size: 1 } },
    turnColours: { buckets: ['indigo', 'madder', 'persimmon', 'kariyasu'] } },
  'fake.sengoku': { label: 'Sengoku', counterparts: { cafe: 'tea', tank: 'poles', stadium: 'yard' },
    direct: { 'fake.edo': { well: 'spring' } },
    catalog: { tea: { title: 'Rough teahouse', size: 2 }, poles: { title: 'Drying poles', size: 1 }, yard: { title: 'Drill yard', size: 3 }, spring: { title: 'Spring', size: 1 } },
    turnColours: { poles: ['vermilion', 'gold', 'black', 'white'] } },
};
const C = counterparts(SHEETS);

test('era to era goes through City; a direct one overrides; City\'s from either', () => {
  assert.equal(C.kindIn('fake.edo:teahouse', 'fake.sengoku'), 'fake.sengoku:tea', 'teahouse -> café -> rough teahouse');
  assert.equal(C.kindIn('fake.edo:teahouse', 'city'), 'cafe');
  assert.equal(C.kindIn('cafe', 'fake.edo'), 'fake.edo:teahouse');
  assert.equal(C.kindIn('fake.edo:well', 'fake.sengoku'), 'fake.sengoku:spring', 'no City kind, but a direct one');
  assert.equal(C.kindIn('fake.edo:well', 'city'), null, 'and none in City');
  assert.equal(C.kindIn('pylon', 'fake.edo'), null);
  assert.equal(C.kindIn('fake.edo:teahouse', 'fake.edo'), 'fake.edo:teahouse', 'its own sheet: itself');
});

test('a counterpart takes the exact squares and side; one turned for colour, the colour at the same position', () => {
  const it = { kind: 'tank', at: [4, 7], side: 2, built: 1 };
  assert.deepEqual(C.show(it, 'fake.edo'), { kind: 'fake.edo:buckets', at: [4, 7], side: 2, built: 1, colour: 'persimmon' });
  assert.equal(C.show({ kind: 'fake.edo:buckets', at: [4, 7], side: 2 }, 'fake.sengoku').colour, 'black');
  assert.deepEqual(C.show({ kind: 'cafe', at: [1, 1], side: 3 }, 'fake.edo').side, 3, 'faces the same street');
});

test('one that can\'t fill the same squares, or has none, is kept, not drawn, with its own name and a note', () => {
  assert.deepEqual(C.show({ kind: 'stadium', at: [0, 0] }, 'fake.edo'), { hidden: true }, 'a 3 by 3 has a 2 by 2: not drawn');
  assert.equal(C.show({ kind: 'stadium', at: [0, 0] }, 'fake.sengoku').kind, 'fake.sengoku:yard', 'a 3 by 3 there: drawn');
  assert.equal(C.nameOf({ kind: 'pylon', at: [0, 0] }, 'fake.sengoku'), 'Pylon · not drawn in Sengoku');
  assert.equal(C.nameOf({ kind: 'cafe', at: [0, 0] }, 'fake.sengoku'), 'Rough teahouse', 'drawn: the showing sheet\'s name');
});

test('a hidden item takes up its ground in every sheet\'s placement, takes in its tickets, and is listed to take down', () => {
  const items = new Map([['item:a', { kind: 'pylon', at: [3, 3] }], ['item:b', { kind: 'cafe', at: [6, 6] }], ['item:c', { kind: 'stadium', at: [10, 0] }]]);
  assert.deepEqual(C.hiddenIn(items, 'fake.edo'), [{ id: 'item:a', name: 'Pylon · not drawn in Edo' }, { id: 'item:c', name: 'Stadium · not drawn in Edo' }]);
  const ground = C.groundOf(items);
  const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  assert.ok(ground.some((g) => overlaps(g, [3, 3, 4, 4])), 'the pylon\'s square, hidden in Edo: still taken');
  assert.ok(ground.some((g) => overlaps(g, [12, 2, 13, 3])), 'the stadium\'s three by three, all of it');
  assert.equal(C.priceOf('pylon'), 15, 'priced as its own, so it takes in as it stands');
  items.delete('item:a');
  assert.deepEqual(C.hiddenIn(items, 'fake.edo').map((h) => h.id), ['item:c'], 'taken down from the list: gone');
});

test('a footbridge\'s ground is its length along the way it runs, by its own entry or, an era\'s, its City piece\'s', () => {
  const C2 = counterparts({
    city: { label: 'City', catalog: { bridge: { title: 'Footbridge', size: 1, length: 4, price: 100 } } },
    'fake.edo': { label: 'Edo', counterparts: { bridge: 'humped' }, catalog: { humped: { title: 'Humped footbridge', size: 1 } } },
  });
  assert.deepEqual(C2.groundOf(new Map([['a', { kind: 'bridge', at: [5, 5], side: 1 }]])), [[5, 5, 9, 6]], 'side 1: along x');
  assert.deepEqual(C2.groundOf(new Map([['a', { kind: 'bridge', at: [5, 5], side: 0 }]])), [[5, 5, 6, 9]], 'else along y');
  assert.deepEqual(C2.groundOf(new Map([['a', { kind: 'fake.edo:humped', at: [5, 5], side: 1 }]])), [[5, 5, 9, 6]], "an era's, by its City piece's length");
  assert.deepEqual(C.groundOf(new Map([['a', { kind: 'cafe', at: [1, 1], side: 1 }]])), [[1, 1, 3, 3]], 'a square piece: n by n, whichever way');
});
