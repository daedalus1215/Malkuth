// Town flow's theme (public/townflow/theme.js): a sheet's hooks, one group per core feature, put together as the theme
// the world wears; the flow's own parts (wear when chosen, words, states, voices, cues); and a sheet missing a core
// feature refused, since none is ever dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATURES, townTheme } from '../public/townflow/theme.js';
import { worn } from '../public/townflow/index.js';

const sheet = (over = {}) => ({
  id: 'test.one', label: 'Test', words: { lot: 'ward', short: { idle: 'resting' } }, labels: { done: 'Home' },
  states: { done: { color: '#fff', label: 'Finished' }, idle: { color: '#888', label: 'Idle' } },
  voices: { done: { len: 1, hush: true, play: () => {} } }, ambience: [], wear: () => {},
  features: Object.fromEntries(FEATURES.map((f) => [f, {}])), ...over,
});

test('the seventeen core features (the area the latest: areas §2.1), and a sheet without one is refused', () => {
  assert.equal(FEATURES.length, 17);
  assert.ok(FEATURES.includes('flag') && FEATURES.includes('area'));
  const s = sheet();
  delete s.features.river;
  assert.throws(() => townTheme(s), /no river/);
  const f = sheet();
  delete f.features.flag;
  assert.throws(() => townTheme(f), /no flag/);
  const a = sheet();
  delete a.features.area;
  assert.throws(() => townTheme(a), /no area/);
});

test('the theme: the sheet\'s hooks, its words over the flow\'s, its labels, and wear when it\'s chosen', () => {
  const draw = () => {};
  const t = townTheme(sheet({ features: { ...sheet().features, rim: { drawEdges: draw }, building: { keepsRested: true } } }));
  assert.equal(t.drawEdges, draw);
  assert.equal(t.keepsRested, true);
  assert.equal(t.copy.lot, 'ward');
  assert.equal(t.copy.ticketIcon, '🎟', 'the flow\'s, where it doesn\'t say');
  assert.deepEqual(t.copy.short, { working: 'working', needs: 'need you', idle: 'resting', error: 'error' });
  assert.equal(t.state.done.label, 'Home');
  assert.equal(t.state.idle.label, 'Idle');
  assert.equal(typeof t.sound, 'function');
  assert.deepEqual(t.cues(), []);
  t.activate();
  assert.equal(worn().id, 'test.one');
  assert.equal(t.keeps, undefined, 'the sheet\'s own settings stay with it');
});

test('Detail when zoomed out (Options): light leaves the shrubs and flower beds out, zoomed out past 0.45; full, or closer, draws them', () => {
  const drawn = [];
  const t = townTheme(sheet({ features: { ...sheet().features, shows: { drawDecor: (ctx, d) => drawn.push(d.type) }, pulse: { backdropKey: () => 'k' } } }));
  const at = (z) => t.backdropKey({ cam: { z } });
  const all = () => { drawn.length = 0; for (const type of ['house', 'tree', 'shrub', 'flowers']) t.drawDecor({}, { type }, 0); return [...drawn]; };
  t.setDetail('light');
  at(0.3);
  assert.deepEqual(all(), ['house', 'tree'], 'light, far: no shrubs or flowers');
  at(0.6);
  assert.deepEqual(all(), ['house', 'tree', 'shrub', 'flowers'], 'light, closer: all of it');
  t.setDetail('full');
  at(0.3);
  assert.deepEqual(all(), ['house', 'tree', 'shrub', 'flowers'], 'full: all of it');
  assert.equal(at(0.3), 'k', 'its backdrop key, as the sheet says');
});
