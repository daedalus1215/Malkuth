// Human's suburbs, country and rim (docs/specs/warcraft-town.md §14.4–§14.6): four cottage kinds reused for every
// house, pines and oaks, farmsteads, sheep and cattle, stands of trees thickening toward the rim, a gold mine far out as
// scenery, and the rim's road ends with nothing modern under them. What they look like is checked in a real browser
// (public/themes/wc3town/test-country.html); these check where things go, that each draws with no WebGL, and the
// bake's rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-country-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} ellipse() {} bezierCurveTo() {} quadraticCurveTo() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const CY = await import('../public/themes/wc3town/js/country-plan.js');
const { setTint, setDarkness, drawNight } = await import('../public/fieldguide/dim.js');
const { landOf, noLand } = await import('../public/themes/city/js/country.js');

const town = THEMES.wc3town;
function counting() {
  const c = { calls: 0 };
  const ctx = new Proxy({ globalAlpha: 1, canvas: { width: 800, height: 600 } }, {
    get: (o, k) => (k in o ? o[k] : typeof k === 'string' && k !== 'then' ? (k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => { c.calls++; }) : undefined),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, c };
}

test('cottages: four kinds, each square always the same one, and every kind seen across a suburb', () => {
  assert.equal(CY.COTTAGES.length, 4);
  const seen = new Set();
  for (let x = -20; x < 20; x++) for (let y = -20; y < 20; y++) {
    const k = CY.cottageAt(x + 0.5, y + 0.5);
    assert.equal(CY.cottageAt(x + 0.5, y + 0.5), k);
    seen.add(k.id);
  }
  assert.equal(seen.size, 4);
  const names = new Set(CY.COTTAGES.flatMap((k) => [true, false].flatMap((fx) => [true, false].map((fy) => CY.cottageName(k, fx, fy)))));
  assert.equal(names.size, 16, 'baked once for each kind and way its fences are shared: reused for every cottage');
});

test('stands of trees: none well in from the rim, thicker the nearer it', () => {
  const b = { minX: -60, maxX: 60, minY: -60, maxY: 60 };
  const count = (edge) => { let n = 0; for (let i = 0; i < 400; i++) { const d = CY.standAt(b.maxX - edge, -100 + i, { ...b, minY: -200, maxY: 400 }); n += d ? [d].flat().length : 0; } return n; };
  assert.equal(count(8), 0, 'none eight squares in');
  assert.equal(count(7), 0);
  const near = [6, 4, 2, 1].map(count);
  for (let i = 1; i < near.length; i++) assert.ok(near[i] > near[i - 1], `thicker toward the rim: ${near}`);
  for (const t of [CY.standAt(59, 0, b)].flat().filter(Boolean)) assert.equal(t.type, 'tree');
});

test('trees: pines and oaks mixed, at three sizes', () => {
  const kinds = new Set(), ks = new Set();
  for (let i = 0; i < 200; i++) { const t = CY.treeAt(i * 0.37, i * 0.91, 0.75 + (i % 10) / 20); kinds.add(t.kind); ks.add(t.k); }
  assert.deepEqual([...kinds].sort(), ['oak', 'pine']);
  assert.deepEqual([...ks].sort(), [0.8, 1, 1.2]);
});

test('the gold mine: one, far out in clear country, at the rim\'s far corner; none with nowhere clear', () => {
  const b = { minX: -40, maxX: 40, minY: -40, maxY: 40 };
  const m = CY.mineSquare(b, () => true);
  assert.deepEqual(m, [35, -35]);
  const m2 = CY.mineSquare(b, (x, y) => x < 34);
  assert.ok(m2[0] + 1 < 34, 'on clear squares, all four');
  assert.equal(CY.mineSquare(b, () => false), null);
});

test('lit windows go through overNight; none by day', () => {
  setTint([0.3, 0.4, 0.6], null, 'multiply');
  setDarkness(1, 0);
  try {
    const { ctx, c } = counting();
    for (let i = 0; i < 6; i++) CY.drawCottageLights(ctx, i + 0.5, 2.5, CY.COTTAGES[i % 4], true, 'A');
    CY.drawFarmLights(ctx, 3, 3, true, 'B');
    CY.drawMineLights(ctx, 4, 4, 1, 'C');
    assert.equal(c.calls, 0, 'kept for over the night');
    drawNight(ctx);
    assert.ok(c.calls > 0);
  } finally { setDarkness(0, 0); }
  const { ctx, c } = counting();
  CY.drawCottageLights(ctx, 0.5, 0.5, CY.COTTAGES[0], true);
  assert.equal(c.calls, 0, 'by day, dark windows');
});

test("Human's sheet: City's houses, trees, palms, farms and beasts drawn as its own with no WebGL; the mine laid out in the country", () => {
  setTheme('wc3town');
  assert.notEqual(town.drawDecor, THEMES.city.drawDecor);
  const { ctx, c } = counting();
  for (const d of [
    { type: 'house', gx: 3.5, gy: 20.5, lit: true, fenceX: true, fenceY: false }, { type: 'tree', gx: 1.5, gy: 30.5, s: 1 }, { type: 'palm', gx: 0.5, gy: 0.5, s: 1 },
    { type: 'farm', gx: 31, gy: 31, lit: true }, { type: 'cow', gx: 33.5, gy: 30.5, turn: true }, { type: 'sheep', gx: 34.5, gy: 30.5 }, { type: 'goldmine', gx: 40, gy: -40 }, { type: 'shrub', gx: 2.5, gy: 22.5, s: 1 },
  ]) town.drawDecor(ctx, d, 1);
  assert.ok(c.calls > 0);
  const b = { minX: -30, maxX: 30, minY: -30, maxY: 30 };
  const count = () => { let n = 0; for (let x = b.minX; x <= b.maxX; x++) for (let y = b.minY; y <= b.maxY; y++) { const d = town.decorAt(x, y, true, { ...b }); for (const e of d ? [d].flat() : []) if (e.type === 'goldmine') n++; } return n; };
  assert.equal(count(), 0, 'no land known: all of it town, no country for a mine');
  const block = { key: '/p/one', ox: -4, oy: -4 };
  landOf({ plots: new Map([[block.key, block]]), slots: Array.from({ length: 49 }, (_, i) => [(i % 7) - 3, Math.floor(i / 7) - 3]), allTime: { all: 7.2e6 } });
  let mines;
  try { mines = count(); } finally { noLand(); }
  assert.equal(mines, 1, 'one gold mine');
  for (const kind of ['cottage', 'pine', 'oak', 'farmstead', 'sheep', 'cow', 'goldmine']) assert.ok(CY.massOf(kind, { kind: CY.COTTAGES[0] }).length && CY.SQUARES[kind], `${kind}: a stand-in and its bake's square`);
});

test('the rim: no pipes or cables under the roads, at most a stone drain', () => {
  const src = fs.readFileSync('public/themes/wc3town.js', 'utf8');
  const rim = src.slice(src.indexOf('function rimOf'), src.indexOf('// ---------- its traffic and responders'));
  assert.ok(rim.length > 100);
  for (const modern of ['#3d7fc4', '#e8b82e', '#ef7d2b', '#8a96a0']) assert.ok(!rim.includes(modern), `none of City's mains, gas or cables (${modern})`);
  assert.equal((rim.match(/rings\.add\(/g) || []).length, 2, 'one ring: the drain, its stone and its bore');
});

test("Human's sheet loads the country's 3D only with import(); country-plan.js loads no renderer; no night in a bake key", () => {
  const sheet = fs.readFileSync('public/themes/wc3town.js', 'utf8'), race = fs.readFileSync('public/themes/wc3town/human.js', 'utf8');
  assert.ok(!/^import[^;]*['"]\.\/(wc3town\/)?js\/country\.js/m.test(sheet + race));
  assert.match(race, /import\('\.\/js\/country\.js'\)/);
  const plan = fs.readFileSync('public/themes/wc3town/js/country-plan.js', 'utf8');
  assert.ok(!/solid\/|three|bakery|country\.js/.test(plan.split('\n').filter((l) => l.startsWith('import')).join('\n')));
  const src = fs.readFileSync('public/themes/wc3town/js/country.js', 'utf8');
  assert.ok(!/darkness\(\)|band:\s*dark/.test(src));
  assert.match(src, /shade: nightShade\(\)/);
  assert.match(src, /heldZoom\(zoomOf\(ctx\)\)/);
});
