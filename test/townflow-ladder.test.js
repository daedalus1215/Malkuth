// Town flow's ladders (public/townflow/ladder.js): growth by step table or curve, looks handed out by weight, and the
// landmarks earned with all-time agent time. Japan's numbers are the spec's (docs/specs/japan-theme.md §5.2, §3.6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepOf, cycleOf, earnedOf, hasOf, landmarksIn, crossings } from '../public/townflow/ladder.js';
import { storeysFor, LADDER } from '../public/themes/city/js/tower.js';

const EDO = { steps: [0, 15e3, 40e3, 70e3, 110e3, 170e3, 280e3] };
const SENGOKU = { steps: [0, 30e3, 70e3, 130e3, 250e3] };

test('a step table: the step reached, and how far to the next; past the last, nothing grows', () => {
  assert.deepEqual(stepOf(EDO, 0), { n: 1, next: 0 });
  assert.deepEqual(stepOf(EDO, 7.5e3), { n: 1, next: 0.5 });
  assert.deepEqual(stepOf(EDO, 15e3), { n: 2, next: 0 });
  assert.equal(stepOf(EDO, 109999).n, 4);
  assert.equal(stepOf(EDO, 200e3).n, 6);
  assert.deepEqual(stepOf(EDO, 280e3), { n: 7, next: 0 });
  assert.deepEqual(stepOf(EDO, 5e6), { n: 7, next: 0 });
  assert.equal(stepOf(SENGOKU, 150e3).n, 4);
  assert.deepEqual(stepOf(SENGOKU, null), { n: 1, next: 0 });
});

test('City\'s ladder is its curve, unchanged', () => {
  for (const t of [0, 1e3, 60e3, 500e3, 2e6, 9e6]) assert.deepEqual(stepOf(LADDER, t), storeysFor(t));
  assert.equal(storeysFor(2e6).next, 0);
});

test('with no weights, or all the same, looks go in their own order (City\'s, as ever)', () => {
  const names = ['glass', 'brick', 'stone', 'deco', 'modern'];
  assert.deepEqual(cycleOf(names), names);
  assert.deepEqual(cycleOf(names, { glass: 2, brick: 2, stone: 2, deco: 2, modern: 2 }), names);
});

test('weighted looks come up as often as their weight says, spread out so neighbours differ', () => {
  const edo = ['sake', 'rice', 'tea', 'timber', 'pottery', 'pagoda'];
  const c = cycleOf(edo, { sake: 11, rice: 11, tea: 11, timber: 11, pottery: 11, pagoda: 5 }); // (the pagoda 1 in 12)
  assert.equal(c.filter((k) => k === 'pagoda').length / c.length, 1 / 12);
  for (let i = 0; i < c.length; i++) assert.notEqual(c[i], c[(i + 1) % c.length], `stations ${i} and ${i + 1} differ`);
  const sengoku = cycleOf(['turret', 'plaster', 'namako', 'timber', 'pagoda'], { turret: 3, plaster: 3, namako: 3, timber: 3, pagoda: 4 }); // (1 in 4)
  assert.equal(sengoku.filter((k) => k === 'pagoda').length / sengoku.length, 1 / 4);
  for (let i = 0; i < sengoku.length; i++) assert.notEqual(sengoku[i], sengoku[(i + 1) % sengoku.length]);
  assert.deepEqual(cycleOf(['a', 'b'], { a: 0.5, b: 1.5 }).sort(), ['a', 'b', 'b', 'b'], 'fractional weights');
});

test('landmarks: earned at each sheet\'s hours, and only a crossing seen while looking is new', () => {
  const H = 3600e3;
  const tiers = [{ id: 'bell', name: 'Time bell', hours: 10 }, { id: 'gate', name: 'Lantern gate', hours: 25 }, { id: 'cherry', name: 'Weeping cherry', hours: 60 }, { id: 'keep', name: 'Gilded keep', hours: 120 }];
  assert.equal(earnedOf(tiers, 0), 0);
  assert.equal(earnedOf(tiers, 25 * H), 2);
  assert.equal(hasOf(tiers, 25 * H, 'gate'), true);
  assert.equal(hasOf(tiers, 25 * H, 'cherry'), false);
  assert.deepEqual(landmarksIn(tiers, 30 * H), { have: ['Time bell', 'Lantern gate'], next: { name: 'Weeping cherry', ms: 30 * H } });
  assert.equal(landmarksIn(tiers, 200 * H).next, null);
  const seen = new Map();
  const plots = new Map([['/a', { key: '/a' }], ['/b', { key: '/b' }]]);
  const ms = { '/a': 9 * H, '/b': 70 * H };
  assert.deepEqual(crossings(tiers, seen, plots, (k) => ({ allTimeMs: ms[k] })), [], 'the first look: nothing new');
  ms['/a'] = 11 * H;
  assert.deepEqual(crossings(tiers, seen, plots, (k) => ({ allTimeMs: ms[k] })).map(({ p, n }) => [p.key, n]), [['/a', 1]]);
});
