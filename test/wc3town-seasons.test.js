// Human's seasons (spec §17): all four by the calendar, each palette's swap on the ground and the trees, the
// buildings changing only in winter (the season in their bake key, the snow on them), never on team or project
// colours, figures or moving parts; the trees keyed by their own season; only the current season's images kept; no
// snow when the Options' Season is always summer; the swap before the night's multiply.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} };

const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const P = await import('../public/themes/wc3town/js/palettes.js');
const SE = await import('../public/themes/wc3town/js/season.js');
const CP = await import('../public/themes/wc3town/js/country-plan.js');
const W = await import('../public/themes/wc3town/js/weather.js');
const { lookParts, bakeKey, BakeCache } = await import('../public/solid/bake-math.js');
const { figureParts } = await import('../public/solid/figures-math.js');
const { PLAYER } = await import('../public/themes/wc3town/js/players.js');
const { THEMES } = await import('../public/themes/index.js');
const { default: wc3town, CITY_SIDE } = await import('../public/themes/wc3town.js');
const TF = await import('../public/townflow/seasons.js');
const { update } = await import('../public/townflow/light.js');
const { snow } = await import('../public/fieldguide/snow.js');
const { setTheme } = await import('../public/world.js');

const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const PALS = ['A', 'B', 'C'];
const TEAMS = [...Object.values(PLAYER)].map((c) => c.toLowerCase());

test('Human keeps seasons: all four, as sheet data; its theme takes the Options\' Season', () => {
  setTheme('wc3town');
  assert.match(read('public/themes/wc3town/human.js'), /keeps: \{ railway: false, supply: false, seasons: true \}/);
  assert.deepEqual(wc3town.seasons, SEASONS);
  assert.equal(typeof wc3town.setSeason, 'function');
  assert.equal(TF.seasonsKept(), true);
});

test('each season in each palette has its swap (summer: the palette as it stands), on the ground and the trees', () => {
  const trees = { leaf: '#000001', leafl: '#000002', pine: '#000003', pinel: '#000004', team: '#2a5cff' };
  for (const id of PALS) {
    assert.deepEqual(P.swapOf(id, 'summer'), {}, `${id}: summer is as it stands`);
    assert.equal(P.groundMapIn(id, 'summer', CITY_SIDE).size, P.groundMap(id, CITY_SIDE).size, `${id}: summer's ground is the palette's`);
    assert.equal(P.treeColoursIn(trees, id, 'summer'), trees);
    for (const s of ['spring', 'autumn', 'winter']) {
      const sw = P.swapOf(id, s);
      assert.match(sw.grass, /^#[0-9a-f]{6}$/, `${id} ${s}: its grass`);
      assert.match(sw.leaf, /^#[0-9a-f]{6}$/);
      assert.ok(P.groundMapIn(id, s, CITY_SIDE).size > 5, `${id} ${s}: the ground turned`);
      const t = P.treeColoursIn(trees, id, s, 1);
      assert.notEqual(t.leaf, trees.leaf, `${id} ${s}: the leaves turned`);
      assert.notEqual(t.pine, trees.pine, `${id} ${s}: the needles turned`);
      assert.equal(t.team, trees.team, 'a team colour, never');
    }
    assert.match(P.swapOf(id, 'spring').blossom, /^#/, `${id}: blossom in spring`);
    assert.equal(P.swapOf(id, 'autumn').needles.length, 4, `${id}: autumn pines in clumps`);
    assert.match(P.swapOf(id, 'winter').snow, /^#/, `${id}: winter's snow`);
    assert.equal(P.lookOf(id).snow, P.swapOf(id, 'winter').snow, 'the look carries it, for Town flow to lay in winter');
  }
  const [c, a] = [P.swapOf('C', 'winter'), P.swapOf('A', 'winter')];
  const blue = (h) => { const [r, , b] = h.match(/\w\w/g).map((x) => parseInt(x, 16)); return b - r; };
  assert.ok(blue(c.snow) > blue(a.snow), "Silverpine's snow bluer");
  const sat = (h) => { const v = h.match(/\w\w/g).map((x) => parseInt(x, 16)); return Math.max(...v) - Math.min(...v); };
  assert.ok(sat(c.leaf) < sat(a.leaf) + 8, "and its winter greyer");
});

test('team and project colours are never in a swap: not on the ground, not in a swap\'s colours, bare in the bake', () => {
  for (const id of PALS) for (const s of SEASONS) {
    const sw = P.swapOf(id, s);
    for (const k of Object.keys(sw)) assert.ok(['grass', 'leaf', 'leafl', 'needle', 'needles', 'blossom', 'ground', 'snow'].includes(k), `${id} ${s}: ${k}`);
    const m = P.groundMapIn(id, s, CITY_SIDE);
    for (const [from, to] of m) { assert.ok(!TEAMS.includes(from), `${id} ${s}: ${from}`); assert.ok(!TEAMS.includes(to.toLowerCase()), `${id} ${s}: to ${to}`); }
  }
  for (const k of ['team', 'banner', 'lit', 'water', 'glass', 'crystal']) assert.ok(SE.BARE.includes(k), `${k} never takes snow`);
});

test('the river never freezes; the cobbles and tracks go dark in winter, the yards white', () => {
  for (const id of PALS) {
    const m = P.groundMapIn(id, 'winter', CITY_SIDE), summer = P.groundMapIn(id, 'summer', CITY_SIDE), water = CITY_SIDE.river.slice(3);
    for (const c of water) assert.equal(m.get(c), summer.get(c), `${id}: the river's water, open (as in summer)`);
    const path0 = (P.paletteOf(id).ground.path || CITY_SIDE.path)[0];
    const lum = (h) => h.match(/\w\w/g).reduce((s, x) => s + parseInt(x, 16), 0);
    const to = m.get(CITY_SIDE.path[0]) ?? CITY_SIDE.path[0];
    if (id !== 'B') assert.ok(lum(to) < lum(path0), `${id}: the paths darker`);
    assert.ok(lum(m.get(CITY_SIDE.grass[0])) > lum(CITY_SIDE.grass[0]), `${id}: the grass under snow`);
  }
});

test('the bake key carries winter for a building in winter, and nothing in spring, summer or autumn', () => {
  const castle = { subject: 'castle', band: '#2a5cff', stage: 'k0Rr3' };
  const key = (s) => bakeKey(lookParts(SE.partsIn(castle, s)), 1, 1);
  assert.match(key('winter'), /winter/);
  for (const s of ['spring', 'summer', 'autumn']) assert.equal(key(s), key('summer'), `${s}: the summer bake`);
  assert.notEqual(key('winter'), key('summer'));
});

test('figures and moving parts never carry a season: they take no snow', () => {
  const fig = figureParts({ kind: 'peasant', pose: 'walk', phase: 2, facing: 3 }, '#e01f1f');
  assert.equal(SE.partsIn(fig, 'winter'), fig);
  assert.equal(SE.seasonless(fig), true);
  const cannon = { subject: 'cannon', stage: 'part', phase: 4 };
  assert.equal(SE.partsIn(cannon, 'winter'), cannon);
  assert.equal(lookParts(SE.partsIn(fig, 'winter')).season, '');
});

test('the trees\' keys differ by season (their own stage), an autumn pine\'s by its clump; buildings\' don\'t', () => {
  const marks = SEASONS.map((s) => CP.treeSeason('pine', 4, 4, s).mark);
  assert.equal(marks[1], '', 'summer: the tree as it was');
  assert.equal(new Set(marks).size, 4, 'each season its own');
  for (const s of SEASONS) assert.equal(CP.treeSeason('cottage', 4, 4, s).mark, '', 'a cottage: never');
  const clumps = new Set();
  for (let x = 0; x < 60; x += 3) clumps.add(CP.treeSeason('pine', x, 7, 'autumn').clump);
  assert.ok(clumps.size >= 3, 'gold, orange and green in clumps');
  assert.equal(CP.treeSeason('pine', 0.2, 0.4, 'autumn').clump, CP.treeSeason('pine', 1.1, 1.9, 'autumn').clump, 'neighbours share a clump');
  for (const s of SEASONS) {
    const stage = `A.pine0.1${CP.treeSeason('pine', 4, 4, s).mark}`;
    assert.doesNotThrow(() => lookParts({ subject: 'country.pine', stage }), 'a stage the bake key takes');
    assert.equal(SE.stageSeason(stage), s === 'summer' ? '' : s);
  }
});

test('when the season turns, only its images are kept (bk.season and the trees\' own)', () => {
  const cache = new BakeCache(1e9);
  const put = (subject, stage, season) => { const p = lookParts({ subject, stage, season }); cache.set(bakeKey(p, 1, 1), { bytes: 10, ...p, step: 1 }); };
  put('castle', 'k0', ''); put('castle', 'k0', 'winter'); put('country.pine', 'A.pine0.1', ''); put('country.pine', 'A.pine0.1~autumn', '');
  put('country.pine', 'A.pine0.1~spring', ''); put('country.pine', 'A.pine0.1~winter', 'winter');
  const kept = (s) => { const c = new BakeCache(1e9); for (const [k, e] of cache.map) c.set(k, e); c.retain(SE.keepFor(s)); return [...c.map.values()].map((e) => `${e.stage}|${e.season}`).sort(); };
  assert.deepEqual(kept('winter'), ['A.pine0.1~winter|winter', 'k0|winter']);
  assert.deepEqual(kept('autumn'), ['A.pine0.1', 'A.pine0.1~autumn', 'k0'].map((s) => `${s}|`).sort());
  assert.deepEqual(kept('summer'), ['A.pine0.1|', 'k0|']);
  assert.match(read('public/themes/wc3town/js/bakery.js'), /BK\.season\(SEASON\)/, 'bk.season called as it turns');
});

test('every model\'s look goes through bk.keys(parts): the season joins them in one place (bakery.js)', () => {
  const dir = path.join(ROOT, 'public/themes/wc3town/js');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js') && x !== 'bakery.js')) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.doesNotMatch(src, /bakeKey\(|season:\s*'winter'/, `${f}: no key by hand, no season of its own`);
  }
  assert.match(read('public/themes/wc3town/js/bakery.js'), /keys: \(parts\) => seasonal\(keys, parts\)/);
});

test('the Options\' Season always summer: no snow on Human; winter: the palette\'s snow', () => {
  setTheme('wc3town');
  wc3town.setSeason({ season: 'summer' });
  update(P.lookOf('A'));
  assert.equal(snow(), null);
  assert.equal(TF.seasonNow(), 'summer');
  wc3town.setSeason({ season: 'winter', snow: 'falling' });
  update(P.lookOf('C'));
  assert.equal(snow(), P.swapOf('C', 'winter').snow);
  assert.match(wc3town.backdropKey({ cam: { z: 1 }, plots: new Map(), groundGen: 1 }), /\|winter$/, 'its ground laid again in winter');
  wc3town.setSeason({ season: 'calendar' });
  setTheme('city');
  update();
  assert.equal(snow(), null, 'City: none, whatever the season');
});

test('what drifts down: petals, leaves, snow falling (none when it only lies, none in summer, none for less motion)', () => {
  const n = (s, o = {}) => W.specksOf(s, 3, 1600, 1000, { calm: false, ...o }).length;
  assert.equal(n('summer'), 0);
  assert.ok(n('spring') > 20 && n('autumn') > 20 && n('winter') > 100);
  assert.equal(n('winter', { falls: false }), 0, 'In winter: snow lies, none falls');
  assert.equal(n('autumn', { calm: true }), 0, 'reduced motion: nothing drifts');
  for (const s of W.specksOf('autumn', 1, 1600, 1000, { calm: false })) assert.ok(W.LEAVES.includes(s.c), 'the old theme\'s four leaf colours');
  assert.deepEqual([...W.LEAVES], ['#c4622a', '#d98a2c', '#e2b244', '#a8452a']);
});

test('night order: the swap, then the night\'s one multiply, then the lights; no seasonal night tint', () => {
  const drawing = read('public/world/drawing.js');
  assert.ok(drawing.indexOf('theme.drawAir?.(ctx)') < drawing.indexOf('theme.drawLight?.(ctx'), 'what drifts (drawAir) under the multiply (drawLight)');
  for (const id of PALS) {
    const l = P.lookOf(id);
    assert.equal(l.nightBy, 'multiply');
    assert.deepEqual(l.night, P.PALETTES[id].night, 'the night is the palette\'s in every season');
  }
  const src = read('public/themes/wc3town.js');
  assert.match(src, /drawWeather\(ctx, seasonNow\(\)/, 'the weather drawn in drawAir');
  assert.match(src, /recoloured\(g, map\(\)\)/, 'the ground drawn in the season\'s colours, as it\'s laid');
});
