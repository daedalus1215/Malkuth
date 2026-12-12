// Human's Trades row (docs/specs/warcraft-town.md §7): the banner pole, farm, lumber mill and blacksmith, each its
// City industry piece's counterpart (its squares, price and behaviour), built, turned, charged and taken down under
// Human on City's rules; the banner's turn keeps the water tower's colour position. What they look like is checked in
// a real browser (public/themes/wc3town/test-trades.html); these check how they behave, and that each draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-trades-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { setTickets } = await import('../public/tickets.js');
const { shownBy } = await import('../public/townflow/index.js');
const { landOf, noLand } = await import('../public/themes/city/js/country.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const { levelFor } = await import('../public/themes/city/js/industry.js');
const { BANDS } = await import('../public/themes/city/js/industry.js');
const TR = await import('../public/themes/wc3town/js/trades-plan.js');
const { tradesArt } = await import('../public/themes/wc3town.js');

const town = THEMES.wc3town;
const ground = (x, y) => (Math.abs(x) > 40 || Math.abs(y) > 40 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const ctx = (item) => ({ plots: new Map([[block.key, block]]), ground, item });
// (heavy pieces go on industrial land: a cell zoned industrial, the land all built up round it, as City's tests have it)
const estate = (on = true) => {
  if (on) landOf({ plots: ctx({}).plots, slots: Array.from({ length: 289 }, (_, i) => [(i % 17) - 8, Math.floor(i / 17) - 8]), allTime: { all: 1e12 } });
  chooseZone('cell:2,1', on ? 'industry' : 'downtown');
  if (!on) noLand();
};
const PAIRS = { bannerpole: ['watertower', 1, 90], farm: ['gasholder', 2, 160], lumbermill: ['yard', 2, 200], blacksmith: ['site', 2, 140] };

test("Human's Build menu: the Trades row, each piece its City pair's squares and price, cheapest first", () => {
  setTickets({ prompts: 100000, tools: 100000 });
  B.adoptItems({ items: {} }, {});
  setTheme('wc3town');
  const menu = town.catalog().filter((c) => c.group === 'Trades'); // (after the Buildings row: test/wc3town-buildings.test.js)
  assert.deepEqual(menu.map((c) => c.kind), ['bannerpole', 'blacksmith', 'farm', 'lumbermill'].map((k) => `wc3town.human:${k}`));
  assert.ok(menu.every((c) => c.group === 'Trades'), "in the Trades row (not Works: that's an agent's building on an industrial lot)");
  for (const c of menu) {
    const [city, n, price] = PAIRS[c.kind.split(':')[1]];
    assert.equal(c.price, price, `${c.title} costs its ${city}'s price in gold`);
    assert.equal(B.sizeOf(B.ruleOf(c.kind)), n, `${c.title} takes its ${city}'s squares`);
    assert.equal(B.ruleOf(c.kind), city, `${c.title} keeps its ${city}'s rules (its zoning, its behaviour)`);
  }
});

test('each piece places, turns, removes and charges gold, kept as built', () => {
  setTickets({ prompts: 0, tools: 100000 });
  B.adoptItems({ items: {} }, {});
  setTheme('wc3town');
  estate();
  try {
    for (const c of town.catalog().filter((x) => x.group === 'Trades')) {
      const spot = town.siteAt(null, [21, 15], ctx({ kind: c.kind }));
      assert.equal(spot.ok, true, `${c.title} can go up on industrial land (${spot.why || ''})`);
      const before = B.tickets().have;
      const id = town.placeItem({ kind: c.kind }, spot.spot);
      assert.ok(id, `${c.title} built`);
      assert.equal(before - B.tickets().have, c.price, `${c.title} charged ${c.price} gold`);
      assert.equal(B.STORE.items.get(id).kind, c.kind, 'kept as built');
      assert.equal(town.itemInfo(id).title, c.title, 'named as Human has it');
      if (town.itemInfo(id).turns) { const s0 = B.STORE.items.get(id).side ?? 0; town.turnItem(id); assert.equal(B.STORE.items.get(id).side, (s0 + 1) % 4, `${c.title} turned`); assert.equal(B.STORE.items.get(id).kind, c.kind); }
      assert.equal(town.removeItem(id), true, `${c.title} taken down`);
    }
  } finally { estate(false); }
});

test("the banner's turn keeps the water tower's colour position: red, blue, teal, purple where it's red, blue, green, gold", () => {
  const F = shownBy();
  assert.equal(BANDS.length, 4);
  for (const side of [0, 1, 2, 3]) {
    const s = F.show({ kind: 'watertower', at: [3, 4], side }, 'wc3town.human');
    assert.equal(s.kind, 'wc3town.human:bannerpole', "City's water tower is Human's banner pole");
    assert.equal(s.colour, TR.BANNERS[side], `side ${side}`);
    assert.equal(TR.bannerOf(side), TR.BANNERS[side]);
    const back = F.show({ kind: 'wc3town.human:bannerpole', at: [3, 4], side }, 'city');
    assert.deepEqual([back.kind, back.side], ['watertower', side], "and back under City, the same side: City's band there");
  }
  assert.deepEqual(TR.BANNERS, ['#e01f1f', '#2a5cff', '#1ce6b9', '#8a2bd6'], "the game's first four player colours");
  for (const [own, [city]] of Object.entries(PAIRS)) {
    assert.equal(F.show({ kind: city, at: [0, 0], side: 1 }, 'wc3town.human').kind, `wc3town.human:${own}`);
    assert.equal(F.show({ kind: `wc3town.human:${own}`, at: [0, 0], side: 1 }, 'japan.edo').hidden ?? false, false, `${own} goes on to Edo through City`);
  }
  assert.equal(F.show({ kind: 'pylon', at: [0, 0] }, 'wc3town.human').hidden, true, "City's infrastructure kept, not drawn, under Human");
});

test("the farm's stooks pile higher with each agent at work, one to eight, as the gasholder's bell rises", () => {
  let last = 0;
  for (let busy = 0; busy <= 20; busy++) { const n = TR.stooksOf(levelFor(busy)); assert.ok(n >= last && n >= 1 && n <= 8, `${busy}: ${n}`); last = n; }
  assert.equal(TR.stooksOf(levelFor(0)), 1, 'none at work: one');
  assert.equal(TR.stooksOf(levelFor(20)), 8, 'a crowd: eight');
  assert.ok(TR.stooksOf(levelFor(1)) > 1 && TR.stooksOf(levelFor(3)) > TR.stooksOf(levelFor(1)), 'each agent shows');
  assert.deepEqual(TR.massOf('farm', { stooks: 5 }).filter((m) => m.material === 'hay').length, 5);
  assert.notEqual(TR.lookName('farm', { stooks: 4 }), TR.lookName('farm', { stooks: 5 }), 'a stook more is a new look');
});

test('the lumber mill turns to face its street; the banner pole turns for colour only; the night is never in a look', () => {
  for (const side of [0, 1, 2, 3]) {
    const [u, v] = TR.turned(0, 1, side), want = [[0, 1], [1, 0], [0, -1], [-1, 0]][side]; // (its front: City's sides, +y, +x, -y, -x)
    assert.ok(Math.abs(u - want[0]) < 1e-9 && Math.abs(v - want[1]) < 1e-9, `side ${side}: ${u},${v}`);
    assert.equal(TR.lookName('lumbermill', { side }), 'lumbermill', 'one look, baked turned');
    assert.equal(TR.lookName('bannerpole', { side }), `pole${side}`);
  }
  const src = fs.readFileSync('public/themes/wc3town/js/trades.js', 'utf8');
  assert.ok(!/darkness\(\)|band:\s*dark/.test(src), "no night in a bake key: it's the multiply");
  assert.match(src, /shade: nightShade\(\)/);
  assert.match(src, /heldZoom\(zoomOf\(ctx\)\)/, 'a zoom under way bakes nothing');
});

test('each draws, every way it faces, at work or not, placed or a ghost, with no WebGL (the stand-in); others are left to City', () => {
  let calls = 0;
  const ctx2 = new Proxy({ globalAlpha: 1, canvas: { width: 800, height: 600 } }, {
    get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k !== 'then' ? (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { calls++; }) : undefined),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  for (const own of Object.keys(PAIRS)) for (const side of [0, 1, 2, 3]) for (const id of ['item:a', '']) for (const t of [0, 0.7, 3.3]) {
    const n = PAIRS[own][1], hit = tradesArt(ctx2, `wc3town.human:${own}`, [4, 6], t, { id, side, n });
    assert.ok(hit && hit.y0 < hit.y1 && hit.x0 < hit.x1, `${own} side ${side}: its hit box`);
  }
  assert.ok(calls > 0, 'it drew');
  assert.equal(tradesArt(ctx2, 'busstop', [0, 0], 0, { n: 1 }), null, "not Human's: City's drawing");
});

test("Human's sheet loads the Trades pieces' 3D only with import(); trades-plan.js loads no renderer", () => {
  const sheet = fs.readFileSync('public/themes/wc3town.js', 'utf8'), race = fs.readFileSync('public/themes/wc3town/human.js', 'utf8');
  assert.ok(!/^import[^;]*['"]\.\/(wc3town\/)?js\/trades\.js/m.test(sheet + race), 'no static import of trades.js');
  assert.match(race, /import\('\.\/js\/trades\.js'\)/);
  const plan = fs.readFileSync('public/themes/wc3town/js/trades-plan.js', 'utf8');
  assert.ok(!/solid\/|three|bakery|trades\.js/.test(plan.split('\n').filter((l) => l.startsWith('import')).join('\n')));
});
