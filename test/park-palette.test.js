// Park's palette and its night under Field guide (PARK.md: Palette, Night): one palette in Japan's shape, the
// seasons' colours as they were, and Field guide told the park's clock, tints and snow each frame. What it looks like
// (under Field guide as under the layer, at day, dusk, night and in winter) is checked in a real browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, tintAt, nightTint, dim } from '../public/fieldguide/dim.js';
import { setSnow, snow, setModel } from '../public/fieldguide/snow.js';
import { setArt } from '../public/themes/park/js/art.js';
import { NIGHT_TINT, DUSK_TINT, warmthOf, nightAt, frameNight, nightStep, darkTint, daylit, STEPS,
  setDaylight } from '../public/themes/park/js/night.js';
import { PALETTE, swapIn, greenery, snowIn } from '../public/themes/park/js/palette.js';
import { groundIn, SKIES, RIMS, SEASONS } from '../public/themes/park/js/seasons.js';
import { THEME_GROUND } from '../public/themes/park/js/console.js';

// Field guide as City leaves it: its tint, by day, no snow
const reset = () => { setTint([0.34, 0.4, 0.6]); setDarkness(0); setSnow(null); setModel(null); };

test("park palette: one, in Japan's shape, and the seasons' colours as they were", () => {
  for (const k of ['ground', 'swap', 'night', 'dusk', 'sky', 'lights']) assert.ok(PALETTE[k], k);
  assert.deepEqual(Object.keys(PALETTE.sky), ['day', 'dusk', 'night']);
  for (const s of SEASONS) {
    const sw = swapIn(s);
    for (const role of ['leaf', 'needle', 'grass']) assert.ok(greenery(role, s)?.length, `${s}: ${role}`);
    assert.ok('blossom' in sw, `${s}: blossom (or none)`);
    assert.equal(sw.rim.length, 2, `${s}: its rim`);
  }
  assert.ok(greenery('blossom', 'spring')?.length, 'blossom in spring');
  assert.equal(snowIn('winter'), PALETTE.swap.winter.snow);
  for (const s of ['spring', 'summer', 'autumn']) assert.equal(snowIn(s), null, `no snow in ${s}`);
  // (what the seasons had before the palette, the same)
  assert.equal(THEME_GROUND, PALETTE.ground);
  assert.deepEqual(groundIn('summer'), THEME_GROUND);
  assert.deepEqual(groundIn('winter').path, ['#cbbfa8', '#c6b9a1', '#cfc3ad']);
  assert.deepEqual(SKIES.summer, ['#6fb6ea', '#bfe3f5']);
  assert.deepEqual(RIMS.autumn, ['#728a35', '#7d943b']);
});

test("park night: Field guide's tints are the layer's, at every hour", () => {
  setTint(NIGHT_TINT, DUSK_TINT);
  const mix = (a, b, k) => a + (b - a) * k;
  for (const h of [12, 18.5, 19.2, 20, 22, 6, 6.3]) {
    const { night, warm } = nightAt(h);
    const layer = [[62, 80, 146], [255, 190, 140]].reduce((NB, D) => [0, 1, 2].map((i) => mix(mix(255, NB[i], night * 0.85), D[i], warm * 0.45 * (1 - night * 0.6))));
    const fg = tintAt(night, warmthOf(night, warm)).map((v) => v * 255);
    fg.forEach((v, i) => assert.ok(Math.abs(v - layer[i]) < 1e-9, `${h}:00, channel ${i}: ${v} against ${layer[i]}`));
  }
  reset();
});

test('park night: under Field guide, Field guide is told the step and the snow; under Blender renders, day and none', () => {
  const Real = Date;
  const at = (h, season, art) => {
    globalThis.Date = class extends Real { getHours() { return Math.floor(h); } getMinutes() { return (h % 1) * 60; } };
    setArt(art);
    try { return frameNight(season); } finally { globalThis.Date = Real; }
  };
  setDaylight('clock');
  assert.equal(at(23, 'winter', 'blender'), '', 'Blender renders: the layer does the dark');
  assert.equal(nightTint().join(), '1,1,1', 'Field guide: day');
  assert.equal(snow(), null, 'and no snow');
  assert.equal(darkTint(), null, 'nothing darkened');
  assert.equal(at(23, 'winter', 'fieldguide'), `${STEPS - 1}.0`, 'Field guide at night: the last step');
  assert.deepEqual(nightTint(), NIGHT_TINT, "the park's night at its darkest");
  assert.equal(snow(), PALETTE.swap.winter.snow, "winter's snow");
  assert.ok(darkTint().startsWith('rgb('), 'the strips darkened');
  assert.equal(daylit(() => [nightStep(), darkTint(), snow(), dim('#ffffff')].join()), ',,,#ffffff', 'the portrait: by day');
  assert.equal(nightStep(), `${STEPS - 1}.0`, 'and back to the night after');
  assert.equal(at(12, 'summer', 'fieldguide'), '0.0', 'midday: the first step');
  assert.equal(nightStep(), '', 'nothing to darken');
  assert.equal(snow(), null, 'no snow in summer');
  const dusk = at(19.5, 'autumn', 'fieldguide').split('.').map(Number);
  assert.ok(dusk[0] > 0 && dusk[0] < STEPS - 1 && dusk[1] > 0, `dusk: between, and warm (${dusk})`);
  setDaylight('day');
  assert.equal(at(23, 'summer', 'fieldguide'), '0.0', 'always day: day');
  setDaylight('clock');
  setArt('blender');
  at(12, 'summer', 'blender');
  reset();
});
