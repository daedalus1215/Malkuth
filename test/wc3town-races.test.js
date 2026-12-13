// Warcraft Town's race seam (docs/specs/warcraft-town.md §2): a race reaches the theme only through its sheet
// (wc3town/human.js), and raceTown builds its town from the modules the sheet hands in, the same for every race. Here
// a second race, built from Human's modules under a test id and never listed among the races, is dressed and drawn:
// every hook draws through the modules it was handed, its pieces are its own, its settings are kept as its own, and
// putting it on tells the bake cache another race is worn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-races-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} ellipse() {} bezierCurveTo() {} quadraticCurveTo() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { raceTown, dressed } = await import('../public/themes/wc3town.js');
const { HUMAN } = await import('../public/themes/wc3town/human.js');
const { townTheme } = await import('../public/townflow/theme.js');
const { raceWanted } = await import('../public/themes/wc3town/js/worn.js');
const { BakeCache, BakeQueue } = await import('../public/solid/bake-math.js');
const keys = await import('../public/themes/wc3town/keys.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');

const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** A 2D context that takes every call and does nothing; on a canvas 1600×1000 under transform m (the camera). */
const ctxAt = (m = { a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) => new Proxy({ canvas: { width: 1600, height: 1000 } }, {
  get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => m : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
  set: (o, k, v) => { o[k] = v; return true; },
});

// ---------- a second race, made of Human's modules, each recording what's asked of it ----------

const CALLED = new Set();
/** Module m (a namespace, or a quarter's set), each of its functions recording its call as `${name}.${fn}`. */
const spy = (name, m) => new Proxy(m, { get(t, k) { const v = Reflect.get(t, k); return typeof v === 'function' ? (...a) => { CALLED.add(`${name}.${String(k)}`); return v.apply(t, a); } : v; } });
/** Function f, recording its call as name. */
const fn = (name, f) => (...a) => { CALLED.add(name); return f(...a); };
const M = HUMAN.modules;
const TEST = {
  ...HUMAN,
  id: 'wc3town.test',
  label: 'Test',
  race: { label: 'Test', faction: 'none' },
  modules: {
    ...M,
    tower: spy('tower', M.tower), works: spy('works', M.works), hall: spy('hall', M.hall), palettes: spy('palettes', M.palettes),
    quarters: Object.fromEntries(Object.entries(M.quarters).map(([z, q]) => [z, spy(`quarters.${z}`, q)])),
    ways: spy('ways', M.ways), country: spy('country', M.country), estate: spy('estate', M.estate), landmarks: spy('landmarks', M.landmarks),
    carpark: spy('carpark', M.carpark), basin: spy('basin', M.basin),
    pieces: { buildings: spy('buildings', M.pieces.buildings), trades: spy('trades', M.pieces.trades) },
    roster: fn('roster', M.roster), voices: fn('voices', M.voices), ambience: fn('ambience', M.ambience), key: fn('key', M.key), does: fn('does', M.does),
    signs: { thinking: fn('signs.thinking', M.signs.thinking) },
  },
};
const town = raceTown(TEST);

test('a second race is built by raceTown from the modules it hands in, under its own id, and never listed', () => {
  assert.equal(town.sheet.id, 'wc3town.test');
  for (const f of ['roster', 'voices', 'ambience', 'key', 'does']) assert.ok(CALLED.has(f), `its ${f} made from its own module`);
  assert.equal(town.sheet.ladder, M.tower.LADDER, "its towers' ladder, its tower module's");
  assert.deepEqual(town.sheet.music, [], 'its music, its own (none)');
  assert.deepEqual(THEMES.wc3town.races().map((r) => r.id), ['human'], 'only built races are offered: the Race row stays hidden');
});

test('dressed and drawn, every hook draws through the modules it was handed', () => {
  const worn = dressed(town.sheet), f = worn.features, ctx = ctxAt();
  const e = { id: 'busy', gx: 1, gy: 1, station: 0, plotKey: '/home/me/t', plot: { key: '/home/me/t' }, a: { tokensUsed: 300e3, key: 'k-busy' } };
  f.building.drawStation(ctx, e, { vs: 'tool', t: 3 });
  assert.ok(CALLED.has('tower.drawAgentTower'), 'its agent building: its tower module');
  f.shows.drawOverlay(ctx, e, { vs: 'thinking', t: 3, a: { title: 'x' }, zoom: 1 });
  assert.ok(CALLED.has('signs.thinking'), 'its thinking mark, its own');
  f.headquarters.drawBuilding(ctx, { key: '/home/me/t', ox: 0, oy: 0 }, { t: 3, lot: { allTimeMs: 0 } });
  assert.ok(CALLED.has('hall.specOf') && CALLED.has('hall.drawLive'), 'its castle: its hall module');
  assert.ok(town.buildingsArt(ctx, 'wc3town.test:church', [4, 4], 3, { id: 'c' }), 'its own church drawn');
  assert.ok(CALLED.has('buildings.drawLive'), 'by its Buildings pieces module');
  assert.ok(town.tradesArt(ctx, 'wc3town.test:farm', [8, 8], 3, { id: 'f', n: 2 }), 'its own farm drawn');
  assert.ok(CALLED.has('trades.drawLive'), 'by its Trades pieces module');
  assert.equal(town.buildingsArt(ctx, 'wc3town.human:church', [4, 4], 3, { id: 'c' }), null, "Human's church is Human's to draw");
  assert.equal(town.tradesArt(ctx, 'wc3town.human:farm', [8, 8], 3, { id: 'f', n: 2 }), null, "and Human's farm");
  assert.equal(worn.hallWord({ allTimeMs: 0 }), 'castle', 'its hall in its own words');
  const block = { key: '/home/me/t', ox: 0, oy: 0, ents: [{ id: 'a', a: {} }] };
  for (const x of f.headquarters.plotScenery(block, { allTimeMs: 0 })) x.draw(ctx, 3);
  assert.ok(CALLED.has('carpark.piecesOf') && CALLED.has('carpark.drawCarpark'), "what stands in City's car park: its carpark module");
  chooseZone('/home/me/t-harbor', 'harbor');
  for (const x of f.headquarters.plotScenery({ key: '/home/me/t-harbor', ox: 0, oy: 0, ents: [] }, { allTimeMs: 0 })) x.draw(ctx, 3);
  assert.ok(CALLED.has('basin.basinOf') && CALLED.has('basin.piecesOf'), "a harbour block's basin: its basin module");
});

test("a race with nothing for City's car park shows nothing there: never City's bays and cars", () => {
  const { carpark, ...modules } = M;
  const bare = raceTown({ ...HUMAN, id: 'wc3town.bare', label: 'Bare', race: { label: 'Bare', faction: 'none' }, settings: HUMAN.settings.filter((s) => s.key !== 'carpark'), modules });
  const worn = dressed(bare.sheet), block = { key: '/home/me/t', ox: 0, oy: 0, ents: [1, 2].map((i) => ({ id: `b${i}`, a: {} })) };
  const kinds = worn.features.headquarters.plotScenery(block, { allTimeMs: 0 }).map((x) => x.kind);
  assert.ok(kinds.includes('tree'), "City's trees, as ever");
  for (const k of ['bays', 'car', 'lorry', 'rail', 'horse']) assert.ok(!kinds.includes(k), `no ${k}`);
});

test("its settings are its sheet's, each with its default, kept as its own", () => {
  assert.equal(keys.setting('test', 'palette'), 'A');
  assert.equal(keys.setting('test', 'celebration'), 'light');
  assert.equal(keys.keep('test', 'palette', 'C'), true);
  assert.equal(keys.setting('test', 'palette'), 'C');
  assert.equal(keys.setting('human', 'palette'), 'A', "Human's own, untouched");
  assert.equal(kept.get('malkuth.wc3town.test.palette'), '"C"');
  assert.equal(keys.keep('test', 'palette', 'Z'), false, 'not one of its choices: not kept');
  assert.throws(() => keys.setting('test', 'era'), /no Warcraft Town setting/);
  keys.keep('test', 'palette', 'A');
});

test('putting a race on tells the bake cache which race is worn; another race worn, it forgets every image', () => {
  setTheme('wc3town');
  assert.equal(raceWanted(), 'wc3town.human');
  townTheme(dressed(town.sheet), {}).activate();
  assert.equal(raceWanted(), 'wc3town.test');
  setTheme('wc3town');
  assert.equal(raceWanted(), 'wc3town.human', 'Human worn again');
  assert.match(read('public/themes/wc3town/js/bakery.js'), /if \(raceWanted\(\) !== WORN\) \{ WORN = raceWanted\(\); BK\.forget\(\); SHOWN\.clear\(\); \}/, 'each frame\'s baking: another race worn, the cache and what each place showed forgotten');
  assert.match(read('public/solid/bake.js'), /forget\(\) \{ cache\.clear\(\); queue\.clear\(\); \}/);
  const cache = new BakeCache(1e6);
  cache.set('a', { subject: 'tower', bytes: 100 }); cache.set('b', { subject: 'works', bytes: 200 });
  cache.clear();
  assert.equal(cache.size, 0); assert.equal(cache.bytes, 0);
  const queue = new BakeQueue({ whole: 10 });
  queue.add('small', 5, 1); queue.add('big', 999, 1); queue.big = queue.jobs.get('big');
  queue.clear();
  assert.equal(queue.size, 0); assert.equal(queue.big, null, 'the big one under way dropped too');
});

test("wc3town.js imports nothing of Human's but its sheet; the theme's own pieces are shared by every race", () => {
  const importsOf = (src) => [...src.matchAll(/^import[^;]*?from\s*'([^']+)'/gm)].map((m) => m[1]);
  const theme = importsOf(read('public/themes/wc3town.js')).filter((p) => p.startsWith('./wc3town/'));
  const SHARED = ['keys.js', 'js/players.js', 'js/signs.js', 'js/ladder.js', 'js/shows.js', 'js/weather.js', 'js/season.js', 'js/worn.js'];
  assert.deepEqual(theme.map((p) => p.slice('./wc3town/'.length)).sort(), [...SHARED, 'human.js'].sort(), 'its sheet, and what every race shares');
  const human = importsOf(read('public/themes/wc3town/human.js')).map((p) => p.replace(/^\.\//, ''));
  for (const f of human) if (!['js/coin.js', 'js/players.js'].includes(f)) assert.ok(!SHARED.includes(f), `${f}: Human's own`);
  assert.doesNotMatch(read('public/themes/wc3town.js'), /import\(\s*['"]\.\/wc3town\//, 'no 3D loaded but from a sheet');
  for (const f of [...SHARED.filter((s) => s.startsWith('js/')), 'js/flame.js', 'js/flame-plan.js', 'js/figures.js']) {
    const own = importsOf(read(`public/themes/wc3town/${f}`)).filter((p) => /-plan\.js$|human/.test(p) && !/flame-plan/.test(p));
    assert.deepEqual(own, [], `${f} reads nothing of Human's`);
  }
});
