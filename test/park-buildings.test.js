// Park's buildings drawn in Field guide (PARK.md: Scenery's contract): the kiosk (an area's hall), the bandstand,
// the food court, the restrooms, the photo stand, the fountain and the maze, each its own module in drawn/, drawn one
// subject at a time under Field guide. Scenery's contract itself (frames, size, height, the bake's box in every
// season) is checked for them with the rest in test/park-scenery.test.js; here, what's theirs: the fountain's shrubs
// and the maze's hedges in the season's swap, snow only in winter and never on the water, the kiosk lit while its
// chats work and in its area's colour, the photo stand's flash, and each loop moving. What they look like is checked
// in a real browser.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { faceCols } from '../public/draw.js';
import { setDarkness, setTint, takeLights, dim } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { setArt, drawnOf, frameArgs } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { greensOf } from '../public/themes/park/js/drawn/tree.js';
import { sprite } from '../public/themes/park/js/sprites.js';
import { setSeasonNow, SEASONS } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const BUILDINGS = ['kiosk', 'bandstand', 'foodcourt', 'restrooms', 'photobooth', 'fountain', 'maze'];

// a canvas that draws nothing, and keeps each fill's colour and every point it's given (as test/park-scenery's)
const recorder = () => {
  const o = { fills: [], points: [], m: [1, 0, 1, 0], stack: [], globalAlpha: 1 };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    translate: (x, y) => { o.m[1] += o.m[0] * x; o.m[3] += o.m[2] * y; },
    scale: (a, b) => { o.m[0] *= a; o.m[2] *= b; },
    getTransform: () => ({ a: o.m[0], b: 0, c: 0, d: o.m[2], e: o.m[1], f: o.m[3] }),
    moveTo: at, lineTo: at,
    quadraticCurveTo: (cx, cy, x, y) => at(x, y),
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    rect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    roundRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fillRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fill: () => o.fills.push(o.fillStyle),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, {
    get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** What drawing module name's frame leaves on a recorder, as the look is now (band: its model's colour, as
 * drawDrawn gives it). */
const drawn = (name, frame, band = null) => {
  const c = recorder();
  const mod = DRAWN[name];
  setModel(band);
  try { mod.draw(c, { ...frameArgs(name, frame, META[name], mod.META), band }); } finally { setModel(null); }
  return c;
};
/** The look: season, how dark (0 day, 1 night), and the snow as the park sets it for the season (frameNight). */
const look = (season, dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const key = (c) => String(c).toLowerCase();
const has = (c, cs) => c.fills.map(key).some((f) => cs.map(key).includes(f));
const SNOW = PALETTE.swap.winter.snow;
const reset = () => { setDarkness(0); setSnow(null); takeLights(); setSeasonNow('summer'); };

test('park buildings: each has its module, listed in drawn/index.js, scenery, and drawn on its own under Field guide', () => {
  for (const n of BUILDINGS) {
    assert.ok(DRAWN[n], `${n}: not in drawn/index.js`);
    assert.equal(typeof DRAWN[n].draw, 'function', `${n}: no draw`);
    assert.equal(DRAWN[n].META?.kind, 'scenery', `${n}: META.kind`);
    assert.ok(META[n], `${n}: its Blender strip stays, the fallback`);
    assert.equal(drawnOf(n, {}, DRAWN, 'fieldguide'), DRAWN[n], n);
    assert.equal(drawnOf(n, {}, DRAWN, 'blender'), null, n);
  }
  // the kiosk is an area's hall: three squares across (what's kept clear for it: placement.js, items.js)
  assert.equal(DRAWN.kiosk.META.size, 3);
});

test('park buildings: under Field guide, the park draws them by their names, with their frames as the park asks', () => {
  setArt('fieldguide');
  try {
    look('summer');
    // the hall, as grounds.js draws it (its frame by hallFrame, in its area's colour), and the square's fountain (by number)
    const hall = sprite(recorder(), 'kiosk', 'on3', 100, 200, '#3a7bd5');
    assert.ok(hall && hall.x0 < 100 && hall.x1 > 100 && hall.y0 < 120 && hall.y1 > 200, JSON.stringify(hall));
    const square = recorder();
    assert.ok(sprite(square, 'fountain', 2, 0, 0));
    assert.ok(square.points.length);
  } finally {
    setArt('blender');
    reset();
  }
});

test('park buildings: the fountain\'s shrubs and the maze\'s hedges take the season\'s swap', () => {
  const hedgeTop = (season) => faceCols(greensOf('needle', season).at(-1), 1.08, 0.86, 0.68).top;
  look('summer');
  assert.ok(drawn('maze', 'maze0').fills.includes(hedgeTop('summer')), 'the maze\'s hedges, in summer\'s needles');
  assert.ok(has(drawn('fountain', 'f0'), PALETTE.swap.summer.leaf), 'the fountain\'s shrubs in leaf');
  assert.ok(!has(drawn('fountain', 'f0'), PALETTE.swap.autumn.leaf.filter((c) => !PALETTE.swap.summer.leaf.includes(c))), 'not turning yet');
  look('autumn');
  assert.ok(has(drawn('fountain', 'f0'), PALETTE.swap.autumn.leaf), 'turning in autumn');
  assert.ok(has(drawn('kiosk', 'off0'), PALETTE.swap.autumn.leaf), 'and the kiosk\'s tubs');
  look('spring');
  assert.ok(has(drawn('fountain', 'f0'), PALETTE.swap.spring.blossom), 'blossom on them in spring');
  look('winter');
  assert.ok(drawn('maze', 'maze0').fills.includes(hedgeTop('winter')), 'the maze\'s hedges, in winter\'s needles');
  assert.ok(has(drawn('fountain', 'f0'), PALETTE.swap.winter.needle), 'the shrubs evergreen under their snow');
  reset();
});

test('park buildings: snow lies on each only in winter, never on the fountain\'s water', () => {
  for (const season of SEASONS.filter((s) => s !== 'winter')) {
    look(season);
    for (const n of BUILDINGS) for (const f of DRAWN[n].META.frames.slice(0, 2)) assert.ok(!has(drawn(n, f), [SNOW]), `${n} ${f}: no snow in ${season}`);
  }
  for (const dark of [0, 1]) {
    look('winter', dark);
    const snow = key(dim(SNOW)); // (dimmed at night, as everything is)
    for (const n of BUILDINGS) assert.ok(drawn(n, DRAWN[n].META.frames[0]).fills.map(key).includes(snow), `${n}: snow on it in winter${dark ? ', at night' : ''}`);
    // the pools are laid over the snow on the rims round them, never under it
    const fills = drawn('fountain', 'f0').fills.map(key);
    const pools = fills.flatMap((f, i) => (f === key(dim(PALETTE.water.water)) ? [i] : []));
    const snows = fills.flatMap((f, i) => (f === snow ? [i] : []));
    assert.equal(pools.length, 2, 'its two pools, the basin\'s and the bowl\'s');
    assert.ok(snows[0] < pools[0], 'the basin\'s rim snowed on, its pool over that');
    assert.ok(snows.some((i) => i > pools[0] && i < pools[1]), 'the bowl\'s rim snowed on, its pool over that');
  }
  reset();
});

test('park buildings: the kiosk lights while its chats work, after dark; its bulbs chase; off, nothing', () => {
  const WINDOW = '#ffcc6b';
  look('summer', 1);
  takeLights();
  const on = drawn('kiosk', 'on3');
  const lights = takeLights();
  assert.ok(lights.length > 10, 'its lamps, its fanlight and its bulbs glow');
  assert.ok(on.fills.map(key).includes(WINDOW), 'its windows lit, undimmed');
  const off = drawn('kiosk', 'off3');
  assert.equal(takeLights().length, 0, 'off: no glow');
  assert.ok(!off.fills.map(key).includes(WINDOW), 'off: its windows dark');
  // the chase: a bulb in every three dark, stepping along a frame (its lit bulbs' glows, where they are)
  const at = (f) => { drawn('kiosk', `on${f}`); return takeLights().map((l) => `${l.x.toFixed(1)},${l.y.toFixed(1)}`).sort().join(' '); };
  assert.notEqual(at(0), at(1));
  assert.equal(at(0), at(3), 'its chase steps round in three');
  look('summer', 0);
  drawn('kiosk', 'on3');
  assert.equal(takeLights().length, 0, 'by day, no glow');
  reset();
});

test('park buildings: the kiosk wears its area\'s colour, kept bare of snow', () => {
  const count = (c, band) => c.fills.filter((f) => key(f) === key(band)).length;
  look('summer');
  const red = drawn('kiosk', 'off0', '#d8423a');
  const blue = drawn('kiosk', 'off0', '#3a7bd5');
  assert.ok(count(blue, '#3a7bd5') > 10, 'its flags, its pennants, its awnings and its frieze in its area\'s colour');
  assert.equal(count(red, '#3a7bd5'), 0);
  look('winter');
  const snowed = drawn('kiosk', 'off0', '#3a7bd5');
  assert.equal(count(snowed, '#3a7bd5'), count(blue, '#3a7bd5'), 'the same in winter: none of it snowed over');
  assert.ok(has(snowed, [SNOW]), 'its forecourt and cornices are');
  reset();
});

test('park buildings: the photo stand\'s flash goes off on its loop\'s first frame, glowing after dark', () => {
  look('summer', 1);
  takeLights();
  drawn('photobooth', 'photobooth0');
  assert.equal(takeLights().length, 1, 'the flash');
  for (let i = 1; i < 12; i++) {
    drawn('photobooth', `photobooth${i}`);
    assert.equal(takeLights().length, 0, `photobooth${i}: no flash`);
  }
  reset();
});

test('park buildings: each loop moves (the kiosk\'s flag, the fountain\'s water, the maze\'s visitors)', () => {
  look('summer');
  const pts = (n, f) => JSON.stringify(drawn(n, f).points);
  assert.notEqual(pts('kiosk', 'off0'), pts('kiosk', 'off1'), 'its flag rippling');
  assert.notEqual(pts('fountain', 'f0'), pts('fountain', 'f1'), 'its water');
  assert.notEqual(pts('maze', 'maze0'), pts('maze', 'maze6'), 'its visitors on their way');
  assert.equal(pts('maze', 'maze0'), pts('maze', 'maze0'), 'and the same frame, the same');
  reset();
});
