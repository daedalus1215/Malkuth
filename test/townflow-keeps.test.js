// What a sheet keeps (spec §2.3): a sheet with keeps.railway false draws no track, lays none and runs no train, and its
// saved track is kept all the same, for a sheet that does keep one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptTrack, hasTrack, lines, keepRailway, railKept, railSiteAt } from '../public/townflow/rail.js';
import { drawTrack, RAIL_WORDS } from '../public/themes/city/js/rail.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} };

/** A canvas that writes down every call made on it. */
function recorder() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); return k === 'createLinearGradient' || k === 'createRadialGradient' ? { addColorStop() {} } : undefined; }),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, calls };
}

test('keeps.railway false: no track drawn, none laid, no train; the saved track kept', () => {
  adoptTrack([[1, [20, 22]], [2, [21, 22]], [3, [22, 22]], [4, [23, 22]], [5, [24, 22]], [6, [25, 22]]]);
  const ground = () => 'grass';
  const drawn = () => { const r = recorder(); drawTrack(r.ctx, null, () => true); return r.calls.length; };
  assert.equal(lines().length, 1);
  assert.ok(drawn() > 0, 'kept: drawn');
  keepRailway(false);
  assert.equal(railKept(), false);
  assert.equal(drawn(), 0, 'not drawn');
  assert.deepEqual(lines(), [], 'no line for a train to run on');
  const r = railSiteAt([[20, 24], [21, 24]], { ground, price: 5, words: RAIL_WORDS });
  assert.equal(r.ok, false);
  assert.equal(r.why, RAIL_WORDS.dropped);
  assert.equal(railSiteAt([[20, 22]], { ground, price: 5, up: true, words: RAIL_WORDS }).ok, false, 'nor taken up');
  assert.equal(hasTrack(22, 22), true, 'its saved track kept');
  keepRailway(true);
  assert.equal(lines().length, 1, 'worn again by a sheet that keeps one: there as it was');
  assert.ok(drawn() > 0);
});

test('keeps.supply false: no block powered; what\'s built of it kept, and powering again once worn by one that keeps it', async () => {
  const { strung, hearPower, keepSupply, powered, lotPower } = await import('../public/townflow/power.js');
  const node = (id, kind, x, y, n = 1) => ({ id, kind, box: [x, y, x + n, y + n], c: [x + n / 2, y + n / 2], g: kind === 'nuclear' ? {} : null, tap: false });
  const nodes = [node('n', 'nuclear', 0, 0, 3), node('p1', 'pylon', 4, 1), node('p2', 'pylon', 8, 1)];
  const net = { nodes, links: strung(nodes, 4) };
  const w = { plots: new Map([['/a', { key: '/a', ox: 10, oy: 0 }]]), ents: new Map() };
  const busy = new Set(['thinking']);
  keepSupply(true, { pylon: 4, substation: 8 });
  hearPower(w, net, () => false, busy);
  assert.equal(powered('/a'), true, 'kept: the plant lights it, down the pylons');
  keepSupply(false);
  hearPower(w, net, () => false, busy);
  assert.equal(powered('/a'), false);
  assert.equal(lotPower('/a').on, false);
  keepSupply(true);
  hearPower(w, net, () => false, busy);
  assert.equal(powered('/a'), true, 'the same net, kept all along');
});

test('keeps.seasons (the third): City, Edo and Sengoku keep none, so their themes take no Season and wear no snow', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  const { THEMES } = await import('../public/themes/index.js');
  const { SHEET: CITY } = await import('../public/themes/city.js');
  const { default: EDO } = await import('../public/themes/japan/edo.js');
  const { default: SENGOKU } = await import('../public/themes/japan/sengoku.js');
  const { seasonsKept, seasonNow } = await import('../public/townflow/seasons.js');
  for (const sheet of [CITY, EDO, SENGOKU]) assert.notEqual(sheet.keeps.seasons, true, `${sheet.id ?? 'city'}: keeps no seasons`);
  assert.equal(THEMES.city.setSeason, undefined, 'City: no Season section');
  for (const era of ['edo', 'sengoku']) {
    THEMES.japan.setEra(era);
    assert.equal(THEMES.japan.setSeason, undefined, `${era}: no Season section`);
    THEMES.japan.activate();
    assert.equal(seasonsKept(), false);
    assert.equal(seasonNow(), 'summer');
  }
});
