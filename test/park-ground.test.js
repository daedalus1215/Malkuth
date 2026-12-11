// The park's ground under Field guide (PARK.md: The ground): drawn as City's is, the walkways, the avenue and the
// water in its pass, laid again when they change; Field guide's rim in each sheet's own strata. What it looks like
// (and Blender's ground and City's rim the same as before) is checked in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TW } from '../public/draw.js';
import { setDarkness, setTint } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import { drawRim } from '../public/fieldguide/rim.js';
import { inkOf } from '../public/fieldguide/ink.js';
import { LAYERS } from '../public/themes/city/js/island.js';
import park from '../public/themes/park.js';
import { setArt, drawnOf, drawDrawn } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { adoptItems } from '../public/themes/park/js/items.js';
import { PALETTE } from '../public/themes/park/js/palette.js';
import { paintOf, paint, laidKey, waters, rimStyle, setRim, rimSheet, cut } from '../public/themes/park/js/ground.js';
import { setGround } from './park-setup.js';

// paths that keep what's drawn into them: each run's start (moveTo) and point
globalThis.Path2D ??= class { ops = []; moveTo(x, y) { this.ops.push(['M', x, y]); } lineTo(x, y) { this.ops.push(['L', x, y]); } closePath() {} };
const runs = (p) => p.ops.filter(([o]) => o === 'M').length;

// a canvas that draws nothing, and keeps each fill's colour
const recorder = () => {
  const o = { fills: [], strokes: [] };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => t.fills.push(t.fillStyle);
      if (k === 'stroke') return () => t.strokes.push(t.strokeStyle);
      if (k === 'measureText') return (s) => ({ width: s.length * 6 });
      if (k === 'getTransform') return () => null;
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};

// a map 4 squares a side: a path along y = 1 (x 0..3), the rest grass, each square its type's first colour
const COLOUR = { grass: '#5f9a3c', path: '#bda57c', yard: '#6aa645', deck: '#c9b48c', plaza: '#d2c6ac' };
function lay(type = (x, y) => (y === 1 ? 'path' : 'grass')) {
  const tiles = [];
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) tiles.push({ x, y, type: type(x, y), color: COLOUR[type(x, y)] });
  setGround(new Map(tiles.map((t) => [`${t.x},${t.y}`, t.type])));
  return tiles;
}
const reset = () => { setArt('blender'); setTint([0.34, 0.4, 0.6]); setDarkness(0); setSnow(null); adoptItems({ items: {} }); park.showItems(true); };

test('park ground: under Blender renders the world lays it a tile at a time; under Field guide it is drawn, a colour at a time', () => {
  reset();
  const tiles = lay();
  assert.equal(park.drawGround(recorder(), tiles), false, 'Blender renders: the world\'s tiles');
  setArt('fieldguide');
  const ctx = recorder();
  assert.equal(park.drawGround(ctx, tiles), true);
  for (const c of [COLOUR.grass, COLOUR.path]) assert.ok(ctx.fills.includes(c), `${c}: filled`);
  assert.equal(ctx.fills.filter((c) => c === COLOUR.grass).length, 1, 'all the grass in one fill');
  setDarkness(1);
  const night = recorder();
  park.drawGround(night, tiles);
  assert.ok(!night.fills.includes(COLOUR.grass), 'darkened after dark: it darkens itself');
  reset();
});

test('park ground: a kerb where the paving meets the grass, none along paving; a walkway is paving, kerbed', () => {
  reset();
  const tiles = lay();
  let P = paintOf(tiles);
  assert.equal(runs(P.kerbs), 4 * 2, 'each path square: its two sides on the grass');
  // a walkway out from the path at (1, 0): no kerb between them, a kerb round it
  adoptItems({ items: { w: { kind: 'walkway', at: [1, 0] } } });
  P = paintOf(tiles);
  assert.equal(P.kinds.get('1,0'), 'walk');
  assert.equal(runs(P.kerbs), 4 * 2 - 1 + 2, 'the path\'s side to it gone; its own two to the grass');
  park.showItems(false);
  assert.equal(paintOf(tiles).kinds.get('1,0'), 'grass', 'hidden with the rest of what you\'ve built');
  reset();
});

test('park ground: the lake and the pond are ground, laid with it; putting one down or taking it up lays it again', () => {
  reset();
  const tiles = lay(() => 'grass');
  const world = { groundGen: 1, tiles: undefined, bounds: { minX: 0, maxX: 3, minY: 0, maxY: 3 }, cam: { z: 1 } };
  setArt('fieldguide');
  const before = park.backdropKey(world);
  assert.equal(paintOf(tiles).water.length, 0);
  adoptItems({ items: { l: { kind: 'lake', at: [0, 0] }, b: { kind: 'bench', at: [3, 3] } } });
  assert.deepEqual(waters().map((it) => it.kind), ['lake'], 'water, not the bench');
  const lake = park.backdropKey(world);
  assert.notEqual(lake, before, 'the backdrop kept is drawn again');
  assert.equal(paintOf(tiles).water.length, 1, 'and its shapes worked out again');
  adoptItems({ items: { l: { kind: 'lake', at: [1, 0] }, b: { kind: 'bench', at: [3, 3] } } });
  assert.notEqual(park.backdropKey(world), lake, 'moved');
  const moved = park.backdropKey(world);
  adoptItems({ items: { b: { kind: 'bench', at: [3, 3] } } });
  assert.notEqual(park.backdropKey(world), moved, 'taken up');
  assert.equal(paintOf(tiles).water.length, 0);
  // and a walkway, laid or taken up
  const [key, none] = [laidKey(), park.backdropKey(world)];
  adoptItems({ items: { w: { kind: 'walkway', at: [2, 2] } } });
  assert.notEqual(laidKey(), key);
  const walk = park.backdropKey(world);
  assert.notEqual(walk, none, 'a walkway laid');
  assert.equal(paintOf(tiles).kinds.get('2,2'), 'walk');
  adoptItems({ items: {} });
  assert.notEqual(park.backdropKey(world), walk, 'and taken up');
  assert.equal(paintOf(tiles).kinds.get('2,2'), 'grass');
  reset();
});

test('park ground: the lake and the pond are drawn under Field guide, what moves on them over the water, their size clicked', () => {
  reset();
  for (const [kind, n] of [['lake', 3], ['pond', 2]]) {
    assert.equal(drawnOf(kind, {}, DRAWN, 'fieldguide'), DRAWN[kind], `${kind}: drawn`);
    assert.equal(drawnOf(kind, {}, DRAWN, 'blender'), null, `${kind}: its strip under Blender renders`);
    const box = drawDrawn(recorder(), DRAWN[kind], { frame: `${kind}3` }, 100, 50);
    assert.equal(box.x1 - box.x0, n * TW, `${kind}: its box ${n} squares across`);
  }
});

test("field guide rim: each sheet's own strata, its turf and what's cut through", () => {
  reset();
  const right = [{ x: 3, y: 0 }, { x: 3, y: 1 }];
  const left = [{ x: 0, y: 3 }, { x: 1, y: 3 }];
  const strata = [{ c: '#112233', deep: 5, wander: 0 }, { c: '#223344', deep: 20, wander: 4 }, { c: '#334455', deep: 60, wander: 10 }, { c: '#445566', deep: 120, wander: 20 }];
  const ctx = recorder();
  drawRim(ctx, [], left, { layers: strata, turfEdge: '#000000' }); // (the face in the light: its colours as they are)
  for (const { c } of strata) assert.ok(ctx.fills.includes(c), `${c}: a band of it`);
  assert.ok(!LAYERS.some(({ c }) => ctx.fills.includes(c)), "none of City's");
  // what's cut through: its beds in their colours, the buried rings asked for at its end
  const asked = [];
  const cutCtx = recorder();
  drawRim(cutCtx, right, left, { layers: strata, turfEdge: '#000000', cut: (f, u, depth) => (u === 1 && f.light === 1 ? { beds: [['#abcdef', 0, 3], ['#fedcba', 3, depth(1, u)]], off: true, end: true } : null),
    under: (rings, f, u) => asked.push(u) });
  assert.ok(cutCtx.fills.includes('#abcdef') && cutCtx.fills.includes('#fedcba'));
  assert.deepEqual(asked, [1]);
  // City's own, in its strata
  const city = recorder();
  drawRim(city, [], left, { layers: LAYERS, turfEdge: '#4e7f2c' });
  for (const { c } of LAYERS) assert.ok(city.fills.includes(c));
});

test("park rim: the island's cut-away in the park's earth under its turf in the season, the plain one switchable", () => {
  reset();
  assert.equal(rimStyle(), 'island', 'the default');
  setRim('plain');
  assert.equal(rimStyle(), 'plain');
  setRim('cliff'); // (not a rim: let be)
  assert.equal(rimStyle(), 'plain');
  setRim('island');
  const sheet = rimSheet('autumn');
  assert.equal(sheet.layers[0].c, PALETTE.swap.autumn.rim[1], 'its turf, the season\'s');
  assert.deepEqual(sheet.layers.slice(1), PALETTE.strata, 'over the park\'s own earth');
  setSnow(PALETTE.swap.winter.snow);
  assert.equal(rimSheet('winter').layers[0].c, PALETTE.swap.winter.snow, 'under the snow in winter');
  setSnow(null);
  // drawn under Field guide only, and only the island: the plain one, a picture of tiles as ever
  setArt('fieldguide');
  const island = recorder();
  park.drawEdges(island, [{ x: 3, y: 0 }], [{ x: 0, y: 3 }]);
  setRim('plain');
  const plain = recorder();
  park.drawEdges(plain, [{ x: 3, y: 0 }], [{ x: 0, y: 3 }]);
  assert.ok(island.fills.includes(PALETTE.strata[2].c), 'the island: its strata');
  assert.ok(!plain.fills.includes(PALETTE.strata[2].c), 'plain: none');
  setRim('island');
  reset();
});

test('park rim: paving that runs off the edge is cut through, on its sand; grass is not', () => {
  reset();
  const tiles = lay((x, y) => (x === 1 ? 'path' : 'grass')); // (a path down x = 1, off the map's +y side)
  paintOf(tiles);
  const f = { light: 1, sq: (u) => [u, 3] };
  const c = cut(f, 1, () => 13);
  assert.ok(c?.off);
  assert.equal(c.beds[0][0], PALETTE.ground.path[0], 'the path, in its colour');
  assert.equal(c.beds[1][2], 13, 'its sand down through the topsoil');
  assert.equal(cut(f, 2, () => 13), null, 'grass');
  assert.equal(paint().kinds.get('1,3'), 'path');
  // in the season's colour, as the ground has it (winter's path, not the summer's)
  const winter = PALETTE.swap.winter.ground.path[0];
  paintOf(lay((x) => (x === 1 ? 'path' : 'grass')).map((t) => (t.type === 'path' ? { ...t, color: winter } : t)));
  assert.equal(cut(f, 1, () => 13).beds[0][0], winter, 'the path in the season');
  reset();
});

test("park ground: an area's sign under Field guide is the park's own, not Blender renders' wooden board", () => {
  reset();
  setArt('fieldguide');
  const ctx = recorder();
  const box = park.drawSign(ctx, { key: '/a', ox: 0, oy: 0 }, { label: 'malkuth', time: ' · 4m' });
  assert.ok(box.x1 > box.x0 && box.y1 > box.y0);
  assert.ok(ctx.strokes.includes(inkOf('#7a5a3c')), 'its board outlined in a shade of itself');
  assert.ok(!ctx.strokes.includes('#3e2b1c'), "not the wooden board's line");
  reset();
});
