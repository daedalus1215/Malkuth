// The swan boats drawn in Field guide (PARK.md: Scenery's contract): their pool is water laid with the ground
// (round, in a stone coping), the carousel and its six swans drawn on it by their own module; a rider in every swan,
// the loop seamless, never snowed on while on the water, darkened after dark and nothing lit. What they look like is
// checked in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shade } from '../public/draw.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import park from '../public/themes/park.js';
import { setArt, drawnOf, frameArgs } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { adoptItems, SCENERY } from '../public/themes/park/js/items.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';
import { WATER, shoreOf } from '../public/themes/park/js/water.js';
import { paintOf } from '../public/themes/park/js/ground.js';
import { setGround } from './park-setup.js';

globalThis.Path2D ??= class { ops = []; moveTo(x, y) { this.ops.push(['M', x, y]); } lineTo(x, y) { this.ops.push(['L', x, y]); } closePath() {} };

// a canvas that draws nothing, keeps each fill's colour and every point it's given
const recorder = () => {
  const o = { fills: [], strokes: [], points: [] };
  const at = (x, y) => o.points.push([x, y]);
  const fns = {
    moveTo: at, lineTo: at,
    quadraticCurveTo: (cx, cy, x, y) => at(x, y),
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    fill: () => o.fills.push(o.fillStyle),
    stroke: () => o.strokes.push(o.strokeStyle),
    measureText: (s) => ({ width: s.length * 6 }),
    getTransform: () => null,
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, {
    get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
const swans = DRAWN.swanboats;
const drawn = (frame) => { const c = recorder(); swans.draw(c, { frame }); return c; };
const look = (season, dark = 0) => { setSeasonNow(season); setTint(NIGHT_TINT, DUSK_TINT); setDarkness(dark, 0); setSnow(snowIn(season)); };
const reset = () => { setArt('blender'); setSeasonNow('summer'); setDarkness(0); setSnow(null); adoptItems({ items: {} }); park.showItems(true); };
const key = (c) => String(c).toLowerCase();

test('park swan boats: their module, listed, drawn under Field guide as soon as it lands; their strip under Blender', () => {
  assert.ok(swans, 'in drawn/index.js');
  assert.equal(swans.META.kind, 'scenery');
  assert.equal(swans.META.size, SCENERY.swanboats.size);
  assert.equal(swans.META.frames.length, SCENERY.swanboats.frames, 'a frame for each of its strip\'s');
  assert.equal(drawnOf('swanboats', {}, DRAWN, 'fieldguide'), swans);
  assert.equal(drawnOf('swanboats', {}, DRAWN, 'blender'), null);
  assert.deepEqual(frameArgs('swanboats', 'swanboats7', null, swans.META), { frame: 'swanboats7' }, 'it doesn\'t turn: no facing');
});

test('park swan boats: their pool is water laid with the ground, round, in a stone coping; snowed over in winter', () => {
  reset();
  assert.ok(WATER.swanboats?.pool, 'water, and a pool');
  const r = shoreOf('swanboats', [0, 0], 3).map(([x, y]) => Math.hypot(x - 1.5, y - 1.5));
  assert.ok(Math.max(...r) - Math.min(...r) < 1e-9, 'a true circle');
  assert.ok(Math.max(...r) < 1.5 - 0.14, 'its coping inside its footprint');
  const tiles = [];
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) tiles.push({ x, y, type: 'grass', color: '#5f9a3c' });
  setGround(new Map(tiles.map((t) => [`${t.x},${t.y}`, t.type])));
  adoptItems({ items: { s: { kind: 'swanboats', at: [0, 0] } } });
  const [W] = paintOf(tiles).water;
  assert.ok(W?.pool, 'laid with the ground, as a pool');
  assert.ok(W.stones.ops.filter(([o]) => o === 'M').length >= 12, 'its coping in stones');
  setArt('fieldguide');
  const day = recorder();
  park.drawGround(day, tiles);
  assert.ok(day.fills.includes(PALETTE.water.water), 'its water');
  look('winter');
  const winter = recorder();
  park.drawGround(winter, tiles);
  assert.ok(winter.fills.map(key).includes(key(snowIn('winter'))), 'the coping under snow');
  reset();
});

test('park swan boats: six swans, a rider in each, in every frame', () => {
  look('summer');
  riderCount();
  for (const f of swans.META.frames) {
    drawn(f);
    assert.equal(riderCount(), 6, `${f}: every swan full`);
  }
});

test('park swan boats: the loop is seamless, its last frame running on into its first', () => {
  look('summer');
  const shape = (c) => JSON.stringify([c.points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).sort(), [...c.fills].sort()]);
  // half a turn on (its loop's end), the six swans are where they were, the riders in each place the same
  assert.equal(shape(drawn('swanboats24')), shape(drawn('swanboats0')));
  assert.notEqual(shape(drawn('swanboats1')), shape(drawn('swanboats0')), 'and it does go round');
});

test('park swan boats: never snowed on while on the water; only the jetty\'s boards take snow', () => {
  look('winter');
  const snow = key(snowIn('winter'));
  for (const f of ['swanboats0', 'swanboats9', 'swanboats17']) {
    assert.equal(drawn(f).fills.map(key).filter((c) => c === snow).length, 1, `${f}: one cap of snow, the jetty's`);
  }
  look('summer');
  assert.ok(!drawn('swanboats0').fills.map(key).includes(snow), 'none in summer');
  setSnow(null);
});

test('park swan boats: darkened after dark, and nothing on them lit (their strip had no lit parts)', () => {
  look('summer', 0);
  const white = shade('#f5f2ea', 1); // (a swan's top, as faceCols gives it)
  assert.ok(drawn('swanboats0').fills.includes(white), 'white swans by day');
  look('summer', 1);
  takeLights();
  const night = drawn('swanboats0');
  assert.ok(!night.fills.includes(white), 'darkened at night');
  assert.equal(takeLights().length, 0, 'no glows');
  setDarkness(0);
});
