// The park's seasons (PARK.md: Seasons): the ground, the greenery and the air by the time of year.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import park from '../public/themes/park.js';
import { seasonOn, setSeason, seasonPixel, groundIn, hsv, SEASONS, yuleOn } from '../public/themes/park/js/seasons.js';
import { S } from '../public/themes/park/js/sprites.js';
import { setArt, DEFAULT_ART } from '../public/themes/park/js/art.js';
import { season } from './park-setup.js';


test('seasons: by the calendar, winter from December through February, spring from March, summer from June, autumn from September', () => {
  const on = (m) => seasonOn(new Date(2026, m, 15), 'calendar');
  assert.deepEqual(Array.from({ length: 12 }, (_, m) => on(m)), [
    'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter']);
  for (const s of SEASONS) assert.equal(seasonOn(new Date(2026, 6, 1), s), s, `always ${s}`);
});

test('seasons: the Options set it, and nonsense leaves it be', () => {
  setSeason({ season: 'winter' });
  assert.equal(season(), 'winter');
  setSeason({ season: 'monsoon', snow: 'sideways' });
  assert.equal(season(), 'winter');
  setSeason({ season: 'summer' });
  assert.equal(season(), 'summer');
});

test('seasons: the ground in each, its paths and decks kept (in winter the paths swept, but pale)', () => {
  const [summer, winter, autumn] = ['summer', 'winter', 'autumn'].map(groundIn);
  assert.equal(summer.grass[0], '#5f9a3c', 'summer: as it always was');
  assert.ok(hsv(...hex(winter.grass[0]))[2] > 0.85 && hsv(...hex(winter.grass[0]))[1] < 0.1, 'winter: snow');
  assert.ok(hsv(...hex(autumn.grass[0]))[0] < hsv(...hex(summer.grass[0]))[0], 'autumn: yellower');
  assert.deepEqual(winter.deck, summer.deck);
  assert.deepEqual(autumn.path, summer.path);
  assert.notDeepEqual(winter.path, summer.path);
});
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('seasons: greenery recoloured by what it is, and nothing that isn\'t green', () => {
  const leaf = [63, 122, 42]; // (an oak's leaves, lit)
  const shade = [40, 80, 30]; // (in its shade)
  const trunk = [110, 80, 50];
  const hue = (c) => hsv(...c)[0];
  for (const s of SEASONS) for (const mode of ['leaf', 'shrub', 'needle', 'grass']) assert.equal(seasonPixel(mode, s, ...trunk, false, 0.5), null, `${s} ${mode}: a trunk stays`);
  for (const mode of ['leaf', 'shrub', 'needle', 'grass']) assert.equal(seasonPixel(mode, 'summer', ...leaf, false, 0.5), null, 'summer: as it is');
  // autumn: an oak's and a bush's leaves turn, in clumps of red to gold; a pine and a hedge don't; a lawn yellows
  const turned = [0, 0.3, 0.6, 0.9].map((n) => hue(seasonPixel('leaf', 'autumn', ...leaf, false, n)));
  assert.ok(turned.every((h) => h >= 10 && h <= 50), `red to gold: ${turned}`);
  assert.equal(new Set(turned).size, 4, 'four colours, by the clump');
  assert.equal(seasonPixel('needle', 'autumn', ...leaf, false, 0.5), null);
  assert.ok(hue(seasonPixel('grass', 'autumn', ...leaf, false, 0.5)) < hue(leaf));
  // winter: snow on what's lit and on every top edge; an oak bare beneath it, a pine green
  const snow = (c) => c && hsv(...c)[1] < 0.1 && hsv(...c)[2] > 0.85;
  assert.ok(snow(seasonPixel('leaf', 'winter', ...leaf, false, 0.5)));
  assert.ok(snow(seasonPixel('needle', 'winter', ...shade, true, 0.5)), 'on its top edge');
  assert.equal(seasonPixel('needle', 'winter', ...shade, false, 0.5), null, 'green in its shade');
  const twig = seasonPixel('leaf', 'winter', ...shade, false, 0.5);
  assert.ok(hue(twig) < 40 && !snow(twig), 'an oak bare in its shade');
  const lawn = hsv(...seasonPixel('grass', 'winter', ...shade, false, 0.5));
  assert.ok(lawn[1] < 0.1 && lawn[2] > 0.75, 'a lawn snowed over (a little grey, in its shade)');
  // spring: blossom in clumps on an oak, fresher green elsewhere
  assert.ok(Math.abs(hue(seasonPixel('leaf', 'spring', ...leaf, false, 0.1)) - 338) < 4, 'blossom');
  assert.ok(hue(seasonPixel('leaf', 'spring', ...leaf, false, 0.9)) < hue(leaf), 'fresh leaves');
  assert.equal(seasonPixel('needle', 'spring', ...leaf, false, 0.1), null);
});

test('seasons: the season turning lays the ground again in its colours, once', () => {
  const world = { groundGen: 1, tileList: [], bounds: { minX: -10, maxX: 10, minY: -10, maxY: 10 }, tiles: new Map(), laid: null,
    buildGround() { this.groundGen++; this.laid = park.ground; } };
  setSeason({ season: 'summer' });
  world.laid = park.ground; // (as the world laid it, when the page opened)
  park.backdropKey(world);
  assert.equal(world.groundGen, 1, 'laid in summer already: left be');
  setSeason({ season: 'winter' });
  const key = park.backdropKey(world);
  assert.equal(world.groundGen, 2, 'laid again');
  assert.equal(world.laid.grass[0], groundIn('winter').grass[0]);
  assert.match(key, /winter/, 'and the backdrop kept is drawn again');
  park.backdropKey(world);
  assert.equal(world.groundGen, 2, 'once');
  setSeason({ season: 'summer' });
});

test('seasons: snow lies on the rides, the halls, the stalls and the rest in winter, a strip the size of each one\'s', () => {
  const dir = new URL('../public/themes/park/', import.meta.url);
  const meta = JSON.parse(fs.readFileSync(new URL('sprites.json', dir), 'utf8'));
  const size = (f) => { const b = fs.readFileSync(new URL(f, dir)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; }; // (a PNG's IHDR)
  for (const [s, m] of Object.entries(meta)) {
    if (!m.snow) continue;
    assert.deepEqual(size(`${s}-snow.png`), size(`${s}.png`), `${s}: its snow strip, frame for frame`);
  }
  for (const s of ['kiosk', 'stall', 'restrooms', 'yuletree']) assert.ok(meta[s].snow, `${s}: snow on it`);
  for (const [s, m] of Object.entries(meta)) if (m.kind === 'ride') assert.ok(m.snow, `${s}: snow on its roofs`);
  for (const s of ['tree', 'bush', 'hedge', 'maze', 'garden', 'picnic', 'guest', 'staff']) assert.ok(!meta[s].snow, `${s}: recoloured, or a person: none`);
});

test('seasons: the square\'s Christmas tree, from December to Twelfth Night, or all winter when winter\'s chosen', () => {
  setSeason({ season: 'calendar' });
  const on = (y, m, d) => yuleOn(new Date(y, m, d, 12));
  assert.deepEqual([on(2026, 10, 30), on(2026, 11, 1), on(2026, 11, 25), on(2027, 0, 6), on(2027, 0, 7), on(2027, 1, 14)],
    [false, true, true, true, false, false]);
  setSeason({ season: 'winter' });
  assert.ok(on(2026, 6, 1), 'winter chosen: there for a look');
  setSeason({ season: 'summer' });
  assert.ok(!on(2026, 11, 25), 'summer chosen: no tree');
  setSeason({ season: 'calendar' });
});

test('seasons: the square in winter has its tree, with its snow on it; in summer its fountain, no snow', () => {
  const kept = { state: S.state, meta: S.meta, base: S.base };
  const strip = (name) => ({ name, complete: true, naturalWidth: 10, width: 40, height: 10 });
  const m = (frames, o = {}) => ({ w: 10, h: 10, ax: 5, ay: 9, frames, index: Object.fromEntries(frames.map((f, i) => [f, i])), ...o });
  S.state = 'ready';
  S.meta = { fountain: m(['f0', 'f1', 'f2', 'f3'], { snow: true }), yuletree: m(['lit0', 'lit1', 'lit2', 'lit3'], { snow: true, fps: 2 }) };
  S.base = { fountain: strip('fountain'), yuletree: strip('yuletree') };
  S.snow.set('fountain', strip('fountain-snow'));
  S.snow.set('yuletree', strip('yuletree-snow'));
  const drawn = [];
  const ctx = { imageSmoothingEnabled: true, drawImage: (img) => drawn.push(img.name) };
  setArt('blender'); // (the square's Blender strips and their snow; no canvas here to draw them live)
  try {
    setSeason({ season: 'winter' });
    park.drawCenter(ctx, 0);
    assert.deepEqual(drawn, ['yuletree', 'yuletree-snow']);
    drawn.length = 0;
    setSeason({ season: 'summer' });
    park.drawCenter(ctx, 0);
    assert.deepEqual(drawn, ['fountain']);
  } finally {
    Object.assign(S, kept);
    S.snow.clear();
    setSeason({ season: 'calendar' });
    setArt(DEFAULT_ART);
  }
});
