// Japan's other zones (public/themes/japan/yards.js): a ward zoned residential, commercial,
// harbor or civic shows its zone in the yard round the keep, one of the era's five pieces for it by the ward's seed,
// where an industrial ward's works stand; its agents and its keep as ever. Each piece draws without throwing, by day,
// after dark and through time; the card's Zone row says so in the era's words.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-japan-yards-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { chooseZone } = await import('../public/townflow/stores.js');
const { YARD_ZONES, YARDS, yardOf, drawYard } = await import('../public/themes/japan/yards.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const japan = THEMES.asia;
const ERAS = Object.keys(YARDS);

/** A 2D context that takes anything, counting what's filled or stroked. */
function recorder() {
  const n = { ink: 0 };
  const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : ['fill', 'fillRect', 'stroke'].includes(k) ? () => { n.ink++; } : () => {}),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, n };
}

test('Japan yards: five pieces for each new zone, each its own, in every era that has them', () => {
  for (const era of ERAS) for (const z of YARD_ZONES) {
    assert.equal(YARDS[era][z].length, 5, `${era} ${z}`);
    assert.equal(new Set(YARDS[era][z]).size, 5);
  }
  assert.equal(yardOf({ key: '/w' }, 'edo', 'downtown'), null, 'downtown: the keep only');
  assert.equal(yardOf({ key: '/w' }, 'edo', 'industry'), null, "industry: works.js's");
});

test('Japan yards: a ward\'s piece is by its seed, steady, and wards differ', () => {
  for (const era of ERAS) for (const z of YARD_ZONES) {
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      const p = { key: `/home/me/ward${i}` }, y = yardOf(p, era, z);
      assert.deepEqual(yardOf(p, era, z), y, 'the same every time');
      assert.ok(YARDS[era][z].includes(y.kind));
      seen.add(y.kind);
    }
    assert.ok(seen.size >= 4, `${era} ${z}: wards differ (${[...seen]})`);
  }
});

test('Japan yards: every piece draws, by day and after dark, through time', () => {
  for (const era of ERAS) for (const z of YARD_ZONES) for (const kind of YARDS[era][z]) for (const dark of [0, 0.8]) {
    setDarkness(dark);
    for (const t of [0, 3.7, 41]) {
      const { ctx, n } = recorder();
      drawYard(ctx, 12.15, 16.65, kind, era, t);
      assert.ok(n.ink > 4, `${era} ${kind} (dark ${dark}, t ${t}): drawn`);
    }
  }
  setDarkness(0);
});

test('Japan yards: a zoned ward\'s scenery has its piece where works stand; downtown and industry as before', () => {
  const p = { key: '/home/me/yardward', ox: 12, oy: 12, roof: '#c0563a' };
  for (const era of ERAS) {
    japan.setEra(era);
    setTheme('japan');
    for (const z of YARD_ZONES) {
      chooseZone(p.key, z);
      const s = japan.plotScenery(p, { allTimeMs: 0 });
      const yard = s.filter((x) => x.kind === 'yard');
      assert.equal(yard.length, 1, `${era} ${z}: one piece`);
      assert.ok(!s.some((x) => x.kind === 'works'), 'no works');
      assert.ok(s.some((x) => x.kind === (era === 'meiji' ? 'postbox' : 'kido')), era === 'meiji' ? 'Meiji: postbox and telegraph pole (no kido)' : 'its kido as ever');
      const { ctx, n } = recorder(); yard[0].draw(ctx, 2); assert.ok(n.ink > 4);
    }
    chooseZone(p.key, 'industry');
    assert.ok(japan.plotScenery(p, {}).some((x) => x.kind === 'works') && !japan.plotScenery(p, {}).some((x) => x.kind === 'yard'), `${era} industry: its works`);
    chooseZone(p.key, 'downtown');
    assert.ok(!japan.plotScenery(p, {}).some((x) => x.kind === 'yard' || x.kind === 'works'), `${era} downtown: the keep only`);
  }
  setTheme('city');
});

test('Japan yards: the card\'s Zone row says the yard, in the era\'s words: never that its agents change', () => {
  for (const era of ERAS) {
    japan.setEra(era);
    setTheme('japan');
    const zones = japan.zones;
    assert.deepEqual(zones.map((z) => z.id), ['downtown', 'industry', 'residential', 'commercial', 'harbor', 'civic']);
    for (const z of zones.filter((Z) => YARD_ZONES.includes(Z.id))) {
      assert.match(z.says, /^its yard is /, `${era} ${z.id}: "${z.says}"`);
      assert.match(z.title, /Its agents stay/);
    }
  }
  setTheme('city');
});
