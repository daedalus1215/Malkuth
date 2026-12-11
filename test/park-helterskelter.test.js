// The helter-skelter drawn (PARK.md: An attraction's contract): what test/park-rides.test.js doesn't hold every
// ride to. Its lights (the bunting's bulbs and the portholes: on while it's built and awake, after dark only), its snow
// (in winter, never on the model's colour), its mats (every one carried two on by the loop, a rider on each, loaded at
// the slide's head) and what its run loop costs the bake cache at zoom 2, against the wheel's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { stampBaked, clearBaked, baked } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const HS = DRAWN.helterskelter;
const RED = '#e9533d';
const OPEN = ['idle', 'loaded', 'run'].map((state) => ({ stage: 'open', state, phase: state === 'run' ? 5 : 0 }));

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };
// a canvas that draws nothing, keeping the fills it's given
const recorder = () => {
  const o = { fills: [] };
  return new Proxy(o, {
    get: (t, k) => (k === 'fill' ? () => o.fills.push(o.fillStyle) : k in t ? t[k] : () => ({ addColorStop() {} })),
    set: (t, k, v) => ((t[k] = v), true),
  });
};

test('park helter-skelter: drawn, a ride, in the contract\'s terms', () => {
  assert.ok(HS, 'listed in drawn/index.js');
  assert.equal(HS.META.kind, 'ride');
  assert.equal(HS.META.capacity, 6);
  assert.equal(HS.META.run, 12, 'its loop: two mats on');
  assert.ok(HS.META.height <= 3.6);
});

test('park helter-skelter: its bunting\'s bulbs and portholes lit while built and awake, after dark only', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    HS.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN) {
    assert.equal(glows(args, RED, 1), 9, `${args.state}: six bulbs and three portholes at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, all off`);
  }
  for (let stage = 0; stage < 8; stage++) assert.equal(glows({ stage, state: 'idle' }, RED, 1), 0, `stage ${stage}: off going up`);
  plain();
});

test('park helter-skelter: snow on its base, deck, apron and mats in winter, never on the model\'s colour; none in summer', () => {
  const caps = (season, band) => {
    look(season, 0);
    const c = recorder();
    setModel(band);
    HS.draw(c, { stage: 'open', state: 'idle', band, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(caps('winter', RED) >= 4, 'snow on it in winter');
  assert.equal(caps('summer', RED), 0);
  // the model's colour stays bare (its booth's roof, the only one of its faces that looks up): whatever the band, the
  // same caps, none of them on it
  assert.equal(caps('winter', '#3fa9f5'), caps('winter', RED), 'the band never changes where snow lies');
  plain();
});

test('park helter-skelter: every mat carries a rider in loaded and run; the loop carries them two mats on', () => {
  look('summer', 0);
  riderCount();
  HS.draw(recorder(), { stage: 'open', state: 'loaded', band: RED, seed: 0 });
  assert.equal(riderCount(), 6, 'loaded: a rider on each mat, at the head');
  // half the loop is one mat on: a phase run / 2 shows its mats where the next ones were, so not as at 0
  const at = (phase) => {
    const c = new Raster(240, 260);
    const g = c.getContext();
    g.setTransform(1, 0, 0, 1, 120, 200);
    HS.draw(g, { stage: 'open', state: 'run', phase, band: RED, seed: 0 });
    return c.data;
  };
  const same = (a, b) => a.every((v, i) => v === b[i]);
  assert.ok(same(at(0), at(HS.META.run)), 'the loop closes');
  assert.ok(!same(at(0), at(HS.META.run / 2)), 'a mat on, its riders are the other look');
  plain();
});

test('park helter-skelter: its run loop baked at zoom 2 holds no more of the cache than the wheel\'s', () => {
  const was = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = Raster;
  const loop = (name) => {
    const mod = DRAWN[name];
    clearBaked(1e9);
    const ctx = new Raster(4, 4).getContext();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    for (let phase = 0; phase < mod.META.run; phase++) stampBaked(ctx, mod, name, { frame: `run${phase}`, stage: 'open', state: 'run', phase }, 0, 0, RED);
    return baked().bytes;
  };
  try {
    look('summer', 0);
    const [hs, wheel] = [loop('helterskelter'), loop('ferris')];
    assert.ok(hs <= wheel, `${(hs / 2 ** 20).toFixed(1)} MB a colour, the wheel's ${(wheel / 2 ** 20).toFixed(1)}`);
  } finally {
    globalThis.OffscreenCanvas = was;
    clearBaked();
    plain();
  }
});
