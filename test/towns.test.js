// The town kept on the server: what each page sends merged in, the newest word on each winning.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeTowns, emptyTowns } from '../lib/towns.js';

test('towns: rally points are set and cleared', () => {
  let r = mergeTowns(emptyTowns(), { rally: { '/a': [3, -4] } });
  assert.deepEqual(r.towns.rally, { '/a': [3, -4] });
  r = mergeTowns(r.towns, { rally: { '/a': null } });
  assert.deepEqual(r.towns.rally, {});
});

test('towns: what isn\'t a town is turned away', () => {
  const t = emptyTowns();
  assert.equal(mergeTowns(t, { rally: { '/a': ['x', 1] } }).changed, false);
  assert.equal(mergeTowns(t, null).changed, false);
});

test('towns: where a moved lot stands is kept, one lot to a spot', () => {
  let r = mergeTowns(emptyTowns(), { slots: { '/a': 5 } });
  assert.deepEqual(r.towns.slots, { '/a': 5 });
  r = mergeTowns(r.towns, { slots: { '/b': 5 } });
  assert.deepEqual(r.towns.slots, { '/b': 5 }, 'the spot is the newcomer\'s');
  assert.equal(mergeTowns(r.towns, { slots: { '/b': 5 } }).changed, false);
  assert.equal(mergeTowns(r.towns, { slots: { '/c': -1 } }).changed, false);
  assert.equal(mergeTowns(r.towns, { slots: { '/c': 'x' } }).changed, false);
  r = mergeTowns(r.towns, { slots: { '/b': null } });
  assert.deepEqual(r.towns.slots, {});
});

test('towns: where the park\'s rides were put; null puts one back in its slot', () => {
  const t = mergeTowns(emptyTowns(), { rides: { 'claude:a': [12, 4], 'claude:b': [1.5, 2], 'claude:c': 'x', 'claude:d': [3, 4, 1], 'claude:e': [3, 4, 2] } }).towns;
  assert.deepEqual(t.rides, { 'claude:a': [12, 4], 'claude:d': [3, 4, 1] }, 'only whole tiles go in, with a free ride\u2019s 1');
  assert.equal(mergeTowns(t, { rides: { 'claude:a': [12, 4] } }).changed, false);
  assert.deepEqual(mergeTowns(t, { rides: { 'claude:d': [3, 4] } }).towns.rides['claude:d'], [3, 4], 'the 1 lets go');
  assert.deepEqual(mergeTowns(t, { rides: { 'claude:a': null } }).towns.rides, { 'claude:d': [3, 4, 1] });
});

test('towns: where a building was put on purpose, on any block; free only as true', () => {
  const t = mergeTowns(emptyTowns(), { sites: {
    'claude:a': { lot: '/other', at: [1, 4], kind: 'brick', crown: 'dome', seed: 7, free: true },
    'claude:b': { lot: '/p', at: [1, 4], kind: 'brick', free: false },
    'claude:c': { lot: 'area:g1', at: [5.3, 0.7] },
  } }).towns;
  assert.deepEqual(t.sites['claude:a'], { lot: '/other', at: [1, 4], kind: 'brick', crown: 'dome', seed: 7, free: true });
  assert.equal('claude:b' in t.sites, false, 'free as anything but true is no site');
  assert.deepEqual(t.sites['claude:c'], { lot: 'area:g1', at: [5.3, 0.7] }, 'an area\u2019s block may host one');
});

test('towns: which attraction each park ride is; null puts it back', () => {
  const t = mergeTowns(emptyTowns(), { kinds: { 'claude:a': 'ferris', 'claude:b': 'Not A Ride!', 'claude:c': 3 } }).towns;
  assert.deepEqual(t.kinds, { 'claude:a': 'ferris' }, 'only sprite names go in');
  assert.equal(mergeTowns(t, { kinds: { 'claude:a': 'ferris' } }).changed, false);
  assert.deepEqual(mergeTowns(t, { kinds: { 'claude:a': 'octopus' } }).towns.kinds, { 'claude:a': 'octopus' });
  assert.deepEqual(mergeTowns(t, { kinds: { 'claude:a': null } }).towns.kinds, {});
});

test("towns: the look chosen for a city tower (its kind, its crown, or both); bad ones refused; null puts it back", () => {
  const t = mergeTowns(emptyTowns(), { looks: {
    'claude:a': { kind: 'brick', crown: 'dome' },
    'claude:b': { crown: 'spire' },
    'claude:c': { kind: 'Brick!' }, // (not a name)
    'claude:d': { kind: 'glass', colour: 'red' }, // (not a part of a look)
    'claude:e': {},
    'claude:f': 'brick',
    'claude:g': ['brick'],
    'claude:h': { kind: 3 },
    [`claude:${'x'.repeat(300)}`]: { kind: 'glass' },
  } }).towns;
  assert.deepEqual(t.looks, { 'claude:a': { kind: 'brick', crown: 'dome' }, 'claude:b': { crown: 'spire' } });
  assert.equal(mergeTowns(t, { looks: { 'claude:a': { crown: 'dome', kind: 'brick' } } }).changed, false, '(the same look, its parts in another order)');
  assert.deepEqual(mergeTowns(t, { looks: { 'claude:a': { kind: 'stone' } } }).towns.looks['claude:a'], { kind: 'stone' }, 'the whole look is replaced');
  assert.deepEqual(mergeTowns(t, { looks: { 'claude:a': null } }).towns.looks, { 'claude:b': { crown: 'spire' } });
  assert.deepEqual(mergeTowns({ ...emptyTowns(), looks: undefined }, { looks: { 'claude:a': { kind: 'deco' } } }).towns.looks, { 'claude:a': { kind: 'deco' } }, '(a town saved before there were looks)');
  // capped, as the rides are: a page gone wrong can't fill the file, though one already kept still changes
  const full = { ...emptyTowns(), looks: Object.fromEntries(Array.from({ length: 4000 }, (_, i) => [`claude:${i}`, { kind: 'glass' }])) };
  assert.equal(mergeTowns(full, { looks: { 'claude:new': { kind: 'glass' } } }).changed, false);
  assert.deepEqual(mergeTowns(full, { looks: { 'claude:5': { kind: 'modern' } } }).towns.looks['claude:5'], { kind: 'modern' });
});

test('towns: the park\'s items go in; null demolishes one; the newest word wins', () => {
  const t = mergeTowns(emptyTowns(), { park: { items: {
    'item:a': { kind: 'bench', at: [3, 4], rev: 1 },
    'item:b': { kind: 'bench', at: [1.5, 2] }, // (not a whole tile)
    'item:Bad!': { kind: 'bench', at: [1, 2] }, // (not an id)
    'item:c': { kind: '../x', at: [1, 2] }, // (not a kind)
  } } }).towns;
  assert.deepEqual(Object.keys(t.park.items), ['item:a']);
  assert.equal(mergeTowns(t, { park: { items: { 'item:a': { kind: 'bench', at: [9, 9], rev: 0 } } } }).changed, false, 'an older word loses');
  assert.deepEqual(mergeTowns(t, { park: { items: { 'item:a': { kind: 'bench', at: [9, 9], rev: 2 } } } }).towns.park.items['item:a'].at, [9, 9]);
  assert.deepEqual(mergeTowns(t, { park: { items: { 'item:a': null } } }).towns.park.items, {});
});

test('towns: a park item keeps when it was built; what one taken down had taken in is kept, the first word standing', () => {
  let t = mergeTowns(emptyTowns(), { park: { items: { 'item:a': { kind: 'carousel', at: [3, 4], built: 1000, rev: 1000 }, 'item:b': { kind: 'bench', at: [1, 1], built: 'soon' } } } }).towns;
  assert.deepEqual(t.park.items, { 'item:a': { kind: 'carousel', at: [3, 4], built: 1000, rev: 1000 } }, 'a built that isn\'t a time is no item');
  t = mergeTowns(t, { park: { items: { 'item:a': null }, takings: { 'item:a': 45 } } }).towns;
  assert.deepEqual([t.park.items, t.park.takings], [{}, { 'item:a': 45 }]);
  assert.equal(mergeTowns(t, { park: { takings: { 'item:a': 46 } } }).changed, false, 'another page taking it down later doesn\'t count it again');
  for (const bad of [-1, 2.5, 'lots', null]) assert.equal(mergeTowns(t, { park: { takings: { 'item:z': bad } } }).changed, false, `${bad}`);
  assert.equal(mergeTowns(t, { park: { takings: { 'item:Bad!': 5 } } }).changed, false, 'not an id');
  const old = { ...emptyTowns(), park: { opened: '2026-11-22', items: {} } }; // (a memory.json from before takings)
  assert.deepEqual(mergeTowns(old, { park: { takings: { 'item:q': 7 } } }).towns.park, { opened: '2026-11-22', items: {}, takings: { 'item:q': 7 } });
});

test('towns: a railway station keeps which side of the line it stands on, 0 to 3', () => {
  const t = mergeTowns(emptyTowns(), { park: { items: {
    'item:s': { kind: 'station', at: [3, 4], side: 2, rev: 1 }, 'item:t': { kind: 'station', at: [9, 9], side: 4 }, 'item:u': { kind: 'station', at: [9, 9], side: '1' },
  } } }).towns;
  assert.deepEqual(t.park.items, { 'item:s': { kind: 'station', at: [3, 4], side: 2, rev: 1 } });
});

test('towns: the park opens once, on the first day it\'s told', () => {
  let t = mergeTowns(emptyTowns(), { park: { opened: '2026-11-21' } }).towns;
  assert.equal(t.park.opened, '2026-11-21');
  assert.equal(mergeTowns(t, { park: { opened: '2026-11-25' } }).changed, false, 'a later word leaves it');
  assert.equal(mergeTowns(emptyTowns(), { park: { opened: 'soon' } }).changed, false);
});

test('towns: a page can\'t fill the park past its cap', () => {
  const items = Object.fromEntries(Array.from({ length: 520 }, (_, i) => [`item:x${i}`, { kind: 'tree', at: [i, 0] }]));
  assert.equal(Object.keys(mergeTowns(emptyTowns(), { park: { items } }).towns.park.items).length, 500);
});

test("towns: what you've built in the city goes in as the park's does, its own; the newest word wins", () => {
  const t = mergeTowns(emptyTowns(), { city: { items: {
    'item:a': { kind: 'shop', at: [20, 20], side: 1, built: 5, rev: 5 },
    'item:b': { kind: 'cafe', at: [1.5, 2] }, // (not whole squares)
    'thing:c': { kind: 'cafe', at: [3, 3] }, // (not an item's id)
  } } }).towns;
  assert.deepEqual(t.city.items, { 'item:a': { kind: 'shop', at: [20, 20], built: 5, side: 1, rev: 5 } });
  assert.deepEqual(t.park.items, {}, "the park's are its own");
  assert.equal(mergeTowns(t, { city: { items: { 'item:a': { kind: 'shop', at: [9, 9], rev: 4 } } } }).changed, false, 'an older word than the one kept');
  assert.deepEqual(mergeTowns(t, { city: { items: { 'item:a': { kind: 'shop', at: [9, 9], side: 0, rev: 6 } } } }).towns.city.items['item:a'].at, [9, 9]);
  const down = mergeTowns(t, { city: { items: { 'item:a': null }, takings: { 'item:a': 12 } } }).towns;
  assert.deepEqual([down.city.items, down.city.takings], [{}, { 'item:a': 12 }]);
  assert.deepEqual(mergeTowns(down, { city: { takings: { 'item:a': 30 } } }).towns.city.takings, { 'item:a': 12 }, 'the first word on its takings stands');
  // the day you first built: the city's first build opens it as the park's would, once
  assert.equal(mergeTowns(t, { park: { opened: '2026-11-27' } }).towns.park.opened, '2026-11-27');
  assert.deepEqual(mergeTowns({ ...emptyTowns(), city: undefined }, { city: { items: { 'item:z': { kind: 'mast', at: [1, 1] } } } }).towns.city.items, { 'item:z': { kind: 'mast', at: [1, 1] } }, '(a town saved before the city built)');
});

test('towns: where a chat\'s mote was put is kept by session, and let go of with null', () => {
  let r = mergeTowns(emptyTowns(), { motes: { 'claude:abc': '/home/me/proj', 'omp:x': 'area:g1', 'pi:y': 'box2:/srv/app' } });
  assert.equal(r.changed, true);
  assert.deepEqual(r.towns.motes, { 'claude:abc': '/home/me/proj', 'omp:x': 'area:g1', 'pi:y': 'box2:/srv/app' });
  assert.equal(mergeTowns(r.towns, { motes: { 'claude:abc': '/home/me/proj' } }).changed, false); // (the same: no change)
  r = mergeTowns(r.towns, { motes: { 'claude:abc': null } });
  assert.deepEqual(Object.keys(r.towns.motes).sort(), ['omp:x', 'pi:y']);
});

test('towns: a mote\'s place that isn\'t a lot or an Area is turned away', () => {
  const t = emptyTowns();
  for (const v of [42, '', 'industry', ['x'], { a: 1 }, 'x'.repeat(2000)]) assert.equal(mergeTowns(t, { motes: { 'claude:abc': v } }).changed, false);
  assert.equal(mergeTowns(t, { motes: ['/a'] }).changed, false);
});
