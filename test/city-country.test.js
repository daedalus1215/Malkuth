// The city's land: its suburbs growing a cell at a time with all the agent time put in, and the country past them
// (fields, hedges, farms and lanes) out to the land's edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-country-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const { setTheme, SLOTS } = await import('../public/world.js');
const { news } = await import('../public/world/news.js');
const { layout } = await import('../public/world/layout.js');
const { HOURS_PER_CELL, STEPS, CROPS, landOf, capLand, noLand, builtAt, upAt, laneAt, fieldAt, farmOf, fieldDecor } = await import('../public/themes/city/js/country.js');
const { decorAt } = await import('../public/themes/city/js/scenery.js');
const { CELL, isStreet, groundOf, drawGround } = await import('../public/themes/city/js/streets.js');
const { wetAt } = await import('../public/themes/city/js/river.js');
const { TRAFFIC, QUIET, ROSTER, see, trafficItems } = await import('../public/themes/city/js/traffic.js');
const { iso } = await import('../public/draw.js');

const H = 3.6e6;
const block = (ci, cj) => ({ ox: ci * CELL - 4, oy: cj * CELL - 4 });
const plots = (...cells) => new Map(cells.map(([ci, cj], i) => [`/p/${i}`, block(ci, cj)]));
/** The land with these blocks, after this many hours of work all told: { 'ci,cj': how far built }. */
const land = (hours, cells = [[1, 0]]) => {
  const r = landOf({ plots: plots(...cells), slots: SLOTS, allTime: { '/p/0': hours * H } });
  return { ...r, at: Object.fromEntries(r.sig.split('|')[0].split(';').map((s) => { const [k, v] = s.split(':'); return [k, +v]; })) };
};
/** A cell's lawn squares (its ten by ten, between the streets). */
const lawnOf = (ci, cj) => { const out = []; for (let u = 0; u < 10; u++) for (let v = 0; v < 10; v++) out.push([ci * CELL - 4 + u, cj * CELL - 4 + v]); return out; };

test('country: a new city has the park, its blocks and one cell of suburb; then a cell more for every five hours of work', () => {
  assert.equal(HOURS_PER_CELL, 5);
  const at0 = land(0).at;
  assert.deepEqual(Object.keys(at0).sort(), ['0,0', '0,1', '1,0'].sort(), 'the park, the block, and the first suburb (the next slot)');
  assert.equal(at0['0,1'], 1, 'built up from the start');
  const at = land(7.5).at;
  assert.equal(at['1,1'], 1, 'the second, five hours in');
  assert.equal(at['-1,0'], 0.5, 'the third, half built at 7.5 h');
  assert.equal(at['0,-1'], undefined, 'and none past it');
  const at10 = land(10.1).at;
  assert.equal(at10['-1,0'], 1);
  assert.equal(at10['0,-1'], 0, 'just started: its streets laid, no houses yet');
  assert.equal(Object.keys(land(34, [[1, 0], [0, 1], [1, 1], [-1, 0]]).at).length, 1 + 4 + 8, 'about the hours a city has now: eight suburbs round four blocks');
});

test('country: the suburbs only grow, in the order the blocks take their places, past the blocks', () => {
  let was = {};
  for (let h = 0; h <= 80; h += 0.25) {
    const { at } = land(h, [[1, 0], [0, 1]]);
    for (const [k, v] of Object.entries(was)) assert.ok(at[k] >= v, `${k} at ${h} h: ${at[k]} ≥ ${v}`);
    for (const v of Object.values(at)) assert.equal(Math.round(v * STEPS), v * STEPS, 'a twentieth at a time');
    was = at;
  }
  const order = Object.keys(land(40, [[1, 0], [0, 1]]).at).filter((k) => !['0,0', '1,0', '0,1'].includes(k));
  const slots = SLOTS.map(([a, b]) => `${a},${b}`).filter((k) => !['1,0', '0,1'].includes(k));
  assert.deepEqual(order, slots.slice(0, order.length), 'in the slots\' order, skipping the blocks');
  // a block moved far out stays downtown, and the cell it left goes to the suburbs
  const far = land(0, [[1, 0], [5, 5]]).at;
  assert.equal(far['5,5'], 1);
  assert.equal(far['0,1'], 1, 'the first free slot is the first suburb');
});

test('country: the land reaches a cell past the last built one, all round', () => {
  const { bounds, at } = land(12, [[1, 0], [0, 1]]);
  const cells = Object.keys(at).map((k) => k.split(',').map(Number));
  const [ci0, ci1] = [Math.min(...cells.map((c) => c[0])), Math.max(...cells.map((c) => c[0]))];
  const [cj0, cj1] = [Math.min(...cells.map((c) => c[1])), Math.max(...cells.map((c) => c[1]))];
  assert.deepEqual(bounds, { minX: (ci0 - 1) * CELL - 4, maxX: (ci1 + 1) * CELL + 5, minY: (cj0 - 1) * CELL - 4, maxY: (cj1 + 1) * CELL + 5 });
  for (const x of [bounds.minX, bounds.maxX]) assert.ok(!isStreet(x, 0) && builtAt(x, 0 + 0) === null, 'its edge: country lawn, not a street');
});

test('country: downtown and the suburbs are built on; the country past them isn\'t; with no land known, it all is', () => {
  land(7.5);
  assert.equal(builtAt(0, 0), 1, 'the park');
  assert.equal(builtAt(10, 0), 1, 'a block');
  assert.equal(builtAt(-10, 0), 0.5, 'the suburb going up');
  assert.equal(builtAt(30, 30), null, 'out in the country');
  noLand();
  assert.equal(builtAt(30, 30), 1);
  assert.equal(laneAt(30, 30), false);
  assert.equal(fieldAt(30, 30), null);
});

test('country: a street between two cells of country is a lane; one with a suburb or a block on either side isn\'t', () => {
  land(0); // (the park, the block at 1,0, the suburb at 0,1)
  const B = CELL;
  assert.ok(laneAt(2 * B + 6, 5), 'between cells 2,0 and 3,0: both country');
  assert.ok(!laneAt(B + 6, 0), 'between the block and 2,0');
  assert.ok(!laneAt(0, B + 6), 'between the suburb and 0,2');
  assert.ok(!laneAt(B + 6, 6), 'a junction at the block\'s corner');
  assert.ok(laneAt(B + 6, B + 6), 'one with only cells not built on round it (1,1 is next in line, not begun)');
  assert.ok(laneAt(2 * B + 6, 2 * B + 6), 'a junction out in the country');
  assert.equal(groundOf({ x: 2 * B + 6, y: 5, type: 'grass', color: '#86c34b' })[0], 'lane');
  assert.equal(groundOf({ x: B + 6, y: 0, type: 'grass', color: '#86c34b' })[0], 'street');
  for (const [x, y] of lawnOf(3, 3)) assert.ok(['field', 'farmyard'].includes(groundOf({ x, y, type: 'grass', color: '#86c34b' })[0]), `${x},${y}`);
  land(10.1); // (the fifth cell, 0,-1, just begun: no houses, but its streets laid)
  assert.equal(builtAt(0, -10), 0);
  assert.ok(!laneAt(0, -18) && !laneAt(-6, -10), 'its streets are streets, kerbs and all');
  assert.ok(laneAt(0, -30), 'and past it, lanes');
});

test('country: a cell of country is two or three strips of fields, each one crop the one shade, ploughed or grazed', () => {
  land(0);
  let farms = 0;
  const sizes = new Set();
  for (let ci = -6; ci <= 6; ci++) {
    for (let cj = -6; cj <= 6; cj++) {
      if (builtAt(ci * CELL, cj * CELL) != null) continue;
      const strips = new Map();
      let yard = 0;
      for (const [x, y] of lawnOf(ci, cj)) {
        const f = fieldAt(x, y);
        if (wetAt(x, y)) { assert.equal(f, null, `${x},${y}: the river's, not a field`); continue; }
        assert.ok(f, `${x},${y} is in a field`);
        if (f.yard) { yard++; continue; }
        assert.ok(CROPS[f.crop], f.crop);
        const was = strips.get(f.strip);
        if (was) assert.deepEqual([was.crop, was.tone, was.along], [f.crop, f.tone, f.along], 'a strip is one field');
        else strips.set(f.strip, f);
      }
      assert.ok(strips.size >= 2 && strips.size <= 3, `${ci},${cj}: ${strips.size} fields`);
      sizes.add(strips.size);
      const farm = farmOf(ci, cj);
      assert.equal(yard, farm ? 16 : 0, 'a farm\'s yard is four squares by four');
      if (!farm) continue;
      farms++;
      assert.ok([0, 6].includes(farm.u0) && [0, 6].includes(farm.v0), 'in a corner, by the lane');
      const there = lawnOf(ci, cj).map(([x, y]) => fieldDecor(x, y, true)).filter((d) => d?.type === 'farm');
      assert.equal(there.length, 1, 'one farmhouse, barn and silo to a farm');
    }
  }
  assert.ok(farms > 20 && farms < 70, `a farm here and there (${farms} of the 160 or so cells)`);
  assert.deepEqual([...sizes].sort(), [2, 3], 'some cells in two fields, some in three');
});

test('country: no houses out in the country; a suburb\'s go up as it\'s built, until it has every one it would have had', () => {
  noLand();
  const all = lawnOf(-1, 0).filter(([x, y]) => decorAt(x, y, true)?.type === 'house').map(String);
  assert.ok(all.length > 10);
  const count = (h) => { land(h); return lawnOf(-1, 0).filter(([x, y]) => decorAt(x, y, true)?.type === 'house'); };
  assert.equal(count(5).length, 0, 'its turn not come');
  const half = count(7.5).map(String);
  assert.ok(half.length > all.length * 0.25 && half.length < all.length * 0.75, `half built: ${half.length} of ${all.length}`);
  assert.ok(half.every((h) => all.includes(h)), 'where the houses would be');
  assert.deepEqual(count(10).map(String), all, 'built: the same houses as ever');
  land(0);
  for (const [x, y] of lawnOf(3, 3)) assert.notEqual(decorAt(x, y, true)?.type, 'house', `${x},${y}`);
  // (a house's fence is shared with the one next door's only if that one's up)
  land(7.5);
  for (const [x, y] of lawnOf(-1, 0)) {
    const d = decorAt(x, y, true);
    if (d?.type !== 'house') continue;
    assert.equal(d.fenceX, decorAt(x - 1, y, true)?.type !== 'house', `${x},${y}'s fence`);
    assert.ok(upAt(x, y));
  }
});

test('country: the world lays the land out, to its edge, and lays it again as more time is put in', () => {
  setTheme('city');
  const w = Object.assign({}, news, layout, { ents: new Map(), plots: new Map(), prefs: {}, lots: [{ cwd: '/p/a' }, { cwd: '/p/b' }], t: 0, fitted: true,
    wake() {}, fit() {}, roofFor: () => null });
  w.layout();
  const small = { ...w.bounds };
  assert.ok(w.land.bounds.minX >= small.minX && w.land.bounds.maxX <= small.maxX, 'the land\'s inside the map');
  w.setDay({ date: '2026-11-28', work: {}, allTime: { '/p/a': 2 * H } });
  const gen = w.groundGen;
  w.setDay({ date: '2026-11-28', work: {}, allTime: { '/p/a': 2.1 * H } });
  assert.equal(w.groundGen, gen, 'a few minutes more: nothing new built, nothing laid again');
  w.setDay({ date: '2026-11-28', work: {}, allTime: { '/p/a': 40 * H, '/p/elsewhere': 20 * H } });
  assert.ok(w.groundGen > gen, 'sixty hours: laid again');
  assert.ok(w.bounds.maxX - w.bounds.minX > small.maxX - small.minX || w.bounds.maxY - w.bounds.minY > small.maxY - small.minY, 'the land\'s grown');
  const houses = w.decor.filter((d) => d.type === 'house').length;
  assert.ok(houses > 150, `the suburbs filled in (${houses} houses)`);
  assert.ok(w.decor.some((d) => d.type === 'farm'), 'and farms out past them');
  for (const d of w.decor.filter((d) => d.type === 'house')) assert.notEqual(builtAt(Math.floor(d.gx), Math.floor(d.gy)), null, 'no house in the country');
  w.layout(); // (laid out again, nothing changed: the ground stays as it was)
  const g2 = w.groundGen;
  w.layout();
  assert.equal(w.groundGen, g2);
});

test('country: the ground\'s shapes are worked out once each time it\'s laid, and drawn from that', () => {
  land(0);
  const tiles = [];
  for (let x = -16; x < 30; x++) for (let y = -16; y < 30; y++) tiles.push({ x, y, type: 'grass', color: '#86c34b' });
  const calls = { fill: 0, stroke: 0 };
  const g = { fill() { calls.fill++; }, stroke() { calls.stroke++; }, save() {}, restore() {}, set fillStyle(v) {}, set strokeStyle(v) {}, set lineWidth(v) {}, set lineCap(v) {}, set lineJoin(v) {} };
  assert.equal(drawGround(g, tiles), true);
  assert.ok(calls.fill < 40, `a fill a colour, not a square (${calls.fill} for ${tiles.length} squares)`);
  const n = calls.fill;
  drawGround(g, tiles);
  assert.equal(calls.fill, 2 * n, 'the same again');
});

test('country: more land, more cars, as many to a cell (up to three times as many); only those on the screen are drawn', (t) => {
  const { walker } = ROSTER; // (the cars alone: nobody on foot in the park)
  delete ROSTER.walker;
  t.after(() => { ROSTER.walker = walker; });
  const cars = (b, view = {}) => {
    TRAFFIC.cars.length = 0;
    TRAFFIC.started = false;
    see({ bounds: b, ents: new Map(), cam: { z: 1 }, ...view });
    trafficItems(0);
    const out = trafficItems(0.016);
    return { n: TRAFFIC.cars.length, drawn: out.length };
  };
  const span = (cells) => ({ minX: -cells * 6, maxX: cells * 6 - 1, minY: -cells * 6, maxY: cells * 6 - 1 });
  assert.equal(cars(span(4)).n, QUIET, 'four cells by four: as it was');
  assert.equal(cars(span(6)).n, Math.round(QUIET * 36 / 16), 'six by six');
  assert.equal(cars(span(12)).n, QUIET * 3, 'never more than three times');
  const W = 1600;
  const Hh = 1000;
  const view = { W, H: Hh, screenToWorld: (sx, sy) => [sx - W / 2, sy - Hh / 2] }; // (zoomed in on the middle)
  const r = cars(span(12), view);
  const on = TRAFFIC.cars.filter((c) => { const [x, y] = iso(c.x, c.y); return x > -W / 2 - 80 && x < W / 2 + 80 && y > -Hh / 2 - 120 && y < Hh / 2 + 120; });
  assert.ok(on.length > 0 && on.length < r.n, `some on the screen, some off (${on.length} of ${r.n})`);
  assert.equal(r.drawn, on.length, 'those on it drawn, and only those');
  assert.ok(cars(span(12)).drawn >= QUIET * 3, 'with no screen known, all of them');
});

test('country: the land can be capped (Options: Land): the suburbs stop at so many, the rest as it was; uncapped, it grows again', () => {
  const grown = land(100);
  assert.ok(Object.keys(grown.at).length > 2 + 6, 'a hundred hours: well past six suburbs');
  capLand(6);
  try {
    const capped = land(100);
    assert.equal(Object.keys(capped.at).length, 2 + 6, 'the park and the block, and six suburbs');
    for (const [k, v] of Object.entries(capped.at)) assert.equal(grown.at[k], v, `${k} as it was`);
    assert.ok(capped.bounds.maxX - capped.bounds.minX < grown.bounds.maxX - grown.bounds.minX || capped.bounds.maxY - capped.bounds.minY < grown.bounds.maxY - grown.bounds.minY, 'the land smaller');
    assert.notEqual(capped.sig, grown.sig, 'laid again');
  } finally { capLand(Infinity); }
  assert.deepEqual(land(100).at, grown.at, 'uncapped: as it was');
});
