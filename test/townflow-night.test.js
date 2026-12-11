// Town flow: night as one multiply (docs/specs/warcraft-town.md §11.1, §2.1). A sheet's look may put the night on as
// one multiply over the whole map after it's drawn (nightBy: 'multiply'), with the lights on top, so what was baked
// by day darkens with the rest; City's way (each colour dimmed as it's drawn) is the default, and stays as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dim, setTint, setDarkness, nightBy, overNight, nightColour, drawNight, tintAt } from '../public/fieldguide/dim.js';
import { update, useLook, skyAt, nightAt, darkAt, duskAt } from '../public/townflow/light.js';
import { rgb } from '../public/draw.js';

const CITY = { night: [0.34, 0.4, 0.6], dusk: null, snow: null, sky: { day: ['#7dbde6', '#b8def2', '#e8f4f9'], dusk: ['#233062', '#8a5480', '#f2a160'], night: ['#050915', '#0c1430', '#1a2550'] } };
const MULTIPLY = { ...CITY, dusk: [0.8, 0.7, 0.72], nightBy: 'multiply' };

/** A canvas context that notes what's done to it. */
function fakeCtx() {
  const log = [];
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  return {
    log, canvas: { width: 40, height: 30 }, globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '#000',
    save() { log.push('save'); }, restore() { log.push('restore'); },
    getTransform() { return m; }, setTransform(x) { m = typeof x === 'object' ? x : { a: x }; },
    fillRect(x, y, w, h) { log.push(['fillRect', this.globalCompositeOperation, this.fillStyle, w, h]); },
  };
}

test('townflow night: City\'s way is the default, each colour dimmed as drawn, and drawNight does nothing', () => {
  setTint(CITY.night);
  setDarkness(1);
  assert.equal(nightBy(), 'colour');
  assert.notEqual(dim('#ffffff'), '#ffffff');
  const ctx = fakeCtx(); let ran = 0;
  overNight(ctx, () => ran++);
  assert.equal(ran, 1, 'a light is drawn at once');
  drawNight(ctx);
  assert.deepEqual(ctx.log, [], 'no multiply');
  setDarkness(0);
});

test('townflow night: as one multiply, colours drawn as by day, the night laid over everything, lights after it', () => {
  setTint(CITY.night, null, 'multiply');
  setDarkness(1);
  assert.equal(nightBy(), 'multiply');
  assert.equal(dim('#ffffff'), '#ffffff', 'no colour dimmed as drawn');
  assert.equal(nightColour(), '#' + tintAt(1).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''));
  const ctx = fakeCtx(); const seen = [];
  overNight(ctx, (c) => { seen.push(c.log.length); c.log.push('light'); });
  assert.equal(seen.length, 0, 'kept for after the night');
  drawNight(ctx);
  const at = ctx.log.findIndex((x) => Array.isArray(x) && x[0] === 'fillRect');
  assert.ok(at >= 0);
  assert.deepEqual(ctx.log[at], ['fillRect', 'multiply', nightColour(), 40, 30], 'one multiply over the whole canvas');
  assert.ok(ctx.log.indexOf('light') > at, 'the light on top of it');
  drawNight(ctx);
  assert.equal(ctx.log.filter((x) => x === 'light').length, 1, 'each light drawn once');
  // by day: nothing to lay over, and a light's drawn at once
  setDarkness(0);
  assert.equal(nightColour(), null);
  let ran = 0; overNight(fakeCtx(), () => ran++);
  assert.equal(ran, 1);
});

test('townflow night: another theme setting its tints (Park) puts City\'s way back', () => {
  setTint(CITY.night, null, 'multiply');
  setTint(CITY.night, null);
  assert.equal(nightBy(), 'colour');
});

test('townflow night: the look says how (update), and a dusk tint warms the night at dusk', () => {
  useLook(MULTIPLY); update();
  assert.equal(nightBy(), 'multiply');
  useLook(CITY); update();
  assert.equal(nightBy(), 'colour');
  assert.equal(duskAt(12), 0); assert.equal(duskAt(23), 0);
  assert.equal(duskAt(19.25), 1);
  assert.deepEqual(nightAt(23, MULTIPLY).map((v) => +v.toFixed(3)), [0.34, 0.4, 0.6]);
  assert.deepEqual(nightAt(19.25, MULTIPLY), MULTIPLY.dusk, 'halfway through dusk: the dusk tint');
});

test('townflow night: under the multiply the sky comes out in its own colours; City\'s sky is as it was', () => {
  useLook(CITY);
  const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
  for (const h of [12, 19, 23]) {
    const dark = darkAt(h), dusk = duskAt(h);
    assert.deepEqual(skyAt(h, CITY.sky), [0, 1, 2].map((i) => mix(mix(CITY.sky.day[i], CITY.sky.night[i], dark), CITY.sky.dusk[i], dusk * 0.85)), `City's sky at ${h}`);
  }
  useLook(MULTIPLY);
  for (const h of [12, 23, 19]) {
    useLook(CITY); const want = skyAt(h, CITY.sky);
    useLook(MULTIPLY); const drawn = skyAt(h, CITY.sky), f = nightAt(h, MULTIPLY);
    drawn.forEach((c, j) => rgb(c).forEach((v, i) => {
      const out = v * f[i], aim = rgb(want[j])[i];
      assert.ok(Math.abs(out - aim) <= 1.5 || (v >= 254.5 && out < aim), `sky ${j} at ${h}: ${out} for ${aim}`);
    }));
  }
  useLook(CITY);
});
