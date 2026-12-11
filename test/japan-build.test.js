// Japan's Build menu (public/themes/japan/build.js): each era's pieces, built, turned and taken down under it on City's
// rules, kept as the kind built as; a City footbridge (and in Sengoku City's supply pieces) kept, not drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-japan-build-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { setTickets } = await import('../public/tickets.js');
const japan = THEMES.japan;
const ground = () => 'grass';
const ctx = (item) => ({ plots: new Map(), ground, item });

for (const era of ['edo', 'sengoku']) {
  test(`${era}: its menu, its rows, cheapest first; each built, turned and taken down`, () => {
    setTickets({ prompts: 100000, tools: 100000 });
    B.adoptItems({ items: {} }, {});
    japan.setEra(era);
    setTheme('japan');
    const menu = japan.catalog();
    const rows = era === 'edo' ? [null, 'Trades', 'Aqueduct'] : [null, 'Trades'];
    assert.deepEqual([...new Set(menu.map((c) => c.group))], rows);
    for (const g of rows) { const p = menu.filter((c) => c.group === g).map((c) => c.price); assert.deepEqual(p, [...p].sort((a, b) => a - b), `${g || 'Buildings'} cheapest first`); }
    assert.ok(menu.every((c) => c.kind.startsWith(`japan.${era}:`)));
    assert.ok(menu.some((c) => /Sumo/.test(c.title)), 'the stadium is its sumo ring or ground');
    let x = 20;
    for (const c of menu.filter((m) => !m.group && !/footbridge/i.test(m.title))) { // (its footbridge: over the river, below)
      const spot = japan.siteAt(null, [23.5, 23.5], ctx({ kind: c.kind })); // (each taken down before the next: the same lawn)
      assert.equal(spot.ok, true, `${c.title} can go up (${spot.why || ''})`);
      const id = japan.placeItem({ kind: c.kind }, spot.spot);
      assert.ok(id, `${c.title} built`);
      assert.equal(B.STORE.items.get(id).kind, c.kind, 'kept as built');
      assert.equal(japan.itemInfo(id).title, c.title, 'named as the era has it');
      if (japan.itemInfo(id).turns) { japan.turnItem(id); assert.equal(B.STORE.items.get(id).kind, c.kind, 'turned, still its own kind'); }
      assert.equal(japan.removeItem(id), true, `${c.title} taken down`);
      x += 4;
    }
  });
}

test('each era\'s footbridge: over the river only, refused over a street; a City one over the river drawn as the era\'s', async () => {
  const { setRiver, channelAt } = await import('../public/townflow/river.js');
  setRiver(true);
  const y = 14;
  const [a] = channelAt(y);
  for (const [era, kind, title] of [['edo', 'japan.edo:taikobashi', 'Taiko-bashi · humped footbridge'], ['sengoku', 'japan.sengoku:plankbridge', 'Plank footbridge']]) {
    B.adoptItems({ items: { 'item:r': { kind: 'bridge', at: [a - 1, y], side: 1, built: 1 } } }, {});
    japan.setEra(era);
    setTheme('japan');
    assert.equal(japan.itemInfo('item:r').title, title, 'City\'s over the river: the era\'s');
    assert.deepEqual(B.hiddenItems(), []);
    B.adoptItems({ items: {} }, {});
    assert.match(japan.siteAt(null, [30.5, 20.5], ctx({ kind })).why, /crosses the river/, 'not over a street');
    const r = japan.siteAt(null, [a + 1, y + 0.5], ctx({ kind }));
    assert.equal(r.ok, true, r.why);
    const id = japan.placeItem({ kind }, r.spot);
    assert.equal(B.STORE.items.get(id).kind, kind, 'kept as built');
    setTheme('city');
    assert.equal(B.ITEMS.get(id).kind, 'bridge', 'City\'s footbridge in City');
  }
  setTheme('city');
  assert.ok(B.siteAt(null, [30.5, 20.5], ctx({ kind: 'bridge' })).ok, 'City\'s still go over a street');
  setRiver(false);
});

test('a City footbridge over a street kept, not drawn under Edo; City\'s supply pieces kept, not drawn under Sengoku', () => {
  B.adoptItems({ items: { 'item:b': { kind: 'bridge', at: [30, 30], built: 1 }, 'item:p': { kind: 'pylon', at: [40, 40], built: 1 } } }, {});
  japan.setEra('edo');
  setTheme('japan');
  assert.deepEqual(B.hiddenItems().map((h) => h.name), ['Footbridge · not drawn in Edo']);
  japan.setEra('sengoku');
  setTheme('japan');
  assert.deepEqual(B.hiddenItems().map((h) => h.name).sort(), ['Footbridge · not drawn in Sengoku', 'Pylon · not drawn in Sengoku']);
  setTheme('city');
  assert.deepEqual(B.hiddenItems(), [], 'all drawn in City');
});

test('a City power grid shows as the aqueduct under Edo, feeding the same wards; Edo\'s aqueduct kept, not drawn under Sengoku', async () => {
  const { hearPower, powered } = await import('../public/townflow/power.js');
  const infra = await import('../public/themes/city/js/infra.js');
  const now = Date.now();
  B.adoptItems({ items: {
    'item:n': { kind: 'nuclear', at: [20, -3], built: now },
    'item:p1': { kind: 'pylon', at: [24, -2], built: now },
    'item:w': { kind: 'japan.edo:wellhead', at: [28, -2], built: now },
  } }, {});
  const w = { plots: new Map([['/ward', { key: '/ward', ox: 32, oy: -4 }]]), ents: new Map() };
  const feeds = () => { hearPower(w, infra.grid(), () => false, new Set()); return powered('/ward'); };
  setTheme('city');
  const inCity = feeds();
  assert.equal(inCity, true, 'City: the plant feeds the block down its pylons');
  japan.setEra('edo');
  setTheme('japan');
  assert.equal(feeds(), inCity, 'Edo: the same wards fed');
  assert.deepEqual([...B.ITEMS.values()].map((it) => it.art).sort(), ['japan.edo:watergate', 'japan.edo:wellhead', 'japan.edo:wellhead'], 'drawn as the water gate and well-heads');
  japan.setEra('sengoku');
  setTheme('japan');
  assert.deepEqual(B.hiddenItems().map((h) => h.name).sort(), ['Nuclear plant · not drawn in Sengoku', 'Pylon · not drawn in Sengoku', 'Well-head · not drawn in Sengoku']);
  setTheme('city');
});

test("each era's own piece shows in the other (its form there), never in its menu; kept, not drawn in City", () => {
  const now = Date.now();
  B.adoptItems({ items: {
    'item:bath': { kind: 'japan.edo:bathhouse', at: [30, 30], built: now, side: 1 },
    'item:noh': { kind: 'japan.sengoku:noh', at: [40, 40], built: now },
  } }, {});
  japan.setEra('sengoku');
  setTheme('japan');
  assert.deepEqual(B.hiddenItems(), [], 'Sengoku: both drawn');
  assert.equal(B.ITEMS.get('item:bath').art, 'japan.sengoku:bathhouse', 'the bathhouse in its Sengoku form');
  assert.equal(B.ITEMS.get('item:bath').side, 1, 'turned as built');
  assert.equal(japan.itemInfo('item:bath').title, 'Furo-ya · bathhouse');
  assert.ok(!japan.catalog().some((c) => /bathhouse/i.test(c.title)), 'not in Sengoku\'s menu');
  japan.setEra('edo');
  setTheme('japan');
  assert.deepEqual(B.hiddenItems(), [], 'Edo: both drawn');
  assert.equal(B.ITEMS.get('item:noh').art, 'japan.edo:noh', 'the Noh stage in Edo\'s form');
  assert.ok(!japan.catalog().some((c) => /Noh/.test(c.title)), 'not in Edo\'s menu');
  setTheme('city');
  assert.deepEqual(B.hiddenItems().map((h) => h.name).sort(), ['Noh stage · not drawn in City', 'Sentō · bathhouse · not drawn in City']);
  assert.equal(B.STORE.items.get('item:bath').kind, 'japan.edo:bathhouse', 'kept as built');
});
