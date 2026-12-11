// Park's drawn octopus splash pad (PARK.md: An attraction's contract): what's its own beside what
// test/park-rides.test.js holds every drawn ride to (its META, its box, the colour share, its stages at 1x, its seam,
// every seat full). Its loop the wave's one period (8 of the Blender pool's 24); its kids, the Figure on its feet in
// the water, each the same kid in every phase; its one light, the lighthouse's lamp, while it's built and awake, after
// dark only, blinking while it runs; its snow, in winter, never on the model's colour nor on the water; and a chat with
// the splash pad drawn whole under Field guide, now its arcade is.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { drawnOf, groupDrawn } from '../public/themes/park/js/art.js';
import { boxOf } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { GUEST_COLORS } from '../public/themes/park/js/crowd.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const SPRITES = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const RIDE = DRAWN.octopus;
const [RED, BLUE] = ['#e9533d', '#3fa9f5'];
const WATER = '#7cc4ea';

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); setModel(null); };

/** A canvas that draws nothing, keeping the fills it's given and each rider's place as it's drawn. */
const recorder = () => {
  const o = { fills: [] };
  return new Proxy(o, {
    get: (t, k) => (k === 'fill' ? () => o.fills.push(o.fillStyle) : k in t ? t[k] : () => ({ addColorStop() {} })),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** The glows the pad records, drawn as args say, in band, dark (0 day, 1 night). */
function glows(args, band, dark) {
  look('summer', dark);
  takeLights();
  RIDE.draw(recorder(), { ...args, band, seed: 0 });
  return takeLights();
}
/** The pad drawn at zoom 1 on a canvas its bake's size. */
function bake(args, band) {
  const [l, u, r, d] = boxOf(RIDE.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { RIDE.draw(g, { ...args, band, seed: 0 }); } finally { setModel(null); }
  return c;
}
/** Of two bakes the same size, the share of the drawn pixels that differ. */
function differ(a, b, tol = 30) {
  let solid = 0, diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const [sa, sb] = [a.data[i + 3] > 127, b.data[i + 3] > 127];
    if (!sa && !sb) continue;
    solid++;
    if (sa !== sb || Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > tol) diff++;
  }
  return diff / (solid || 1);
}
const IDLE = { stage: 'open', state: 'idle', phase: 0 };
const LOADED = { stage: 'open', state: 'loaded', phase: 0 };
const run = (phase) => ({ stage: 'open', state: 'run', phase });

test('park octopus: the META the Blender pool had, its loop the wave\'s one period (8 of its 24)', () => {
  const M = RIDE.META;
  assert.equal(M.kind, 'ride');
  assert.equal(M.run, 8);
  assert.equal(SPRITES.octopus.run % M.run, 0);
  assert.equal(M.fps, 8);
  assert.equal(M.capacity, 10);
  assert.ok(M.height <= 3.6);
});

test('park octopus: its kids in the water, the same kids in every phase, every one there when it\'s full', () => {
  look('summer', 0);
  // (a kid's shirt is one of the crowd's, by the ride and its place: the shirts drawn are the same in every phase)
  const shirts = (args) => {
    const c = recorder();
    riderCount();
    RIDE.draw(c, { ...args, band: RED, seed: 0 });
    assert.equal(riderCount(), RIDE.META.capacity, `${args.state} ${args.phase}`);
    return c.fills.filter((f) => /^#/.test(f) && GUEST_COLORS.includes(f)).sort().join(' ');
  };
  const worn = shirts(LOADED);
  assert.ok(worn.length, 'shirts drawn');
  for (let p = 0; p < RIDE.META.run; p++) assert.equal(shirts(run(p)), worn, `phase ${p}: the same kids`);
  assert.ok(differ(bake(IDLE, RED), bake(LOADED, RED)) > 0.01, 'the kids show');
  plain();
});

test('park octopus: the lighthouse\'s lamp lit while built and awake, after dark only; blinking while it runs; never going up or asleep', () => {
  for (const args of [IDLE, LOADED]) {
    assert.equal(glows(args, RED, 1).length, 1, `${args.state}: its lamp`);
    assert.equal(glows(args, RED, 0).length, 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1).length, 0, `${args.state}: asleep, off`);
  }
  for (let s = 0; s < 8; s++) assert.equal(glows({ stage: s, state: 'idle', phase: 0 }, RED, 1).length, 0, `stage ${s}`);
  const on = Array.from({ length: RIDE.META.run }, (_, p) => glows(run(p), RED, 1).length);
  assert.deepEqual(on, [1, 1, 1, 1, 0, 0, 0, 0], 'four phases on, four off, as the Blender lamp blinked');
  assert.equal(glows(run(2), SLEEP_GREY, 1).length, 0, 'asleep, even running: off');
  plain();
});

test('park octopus: snow in winter (its rim, its apron, the booth), never on the model\'s colour nor the water; none in summer', () => {
  const fills = (season) => {
    look(season, 0);
    const c = recorder();
    setModel(RED);
    RIDE.draw(c, { ...IDLE, band: RED, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase());
  };
  const snow = PALETTE.swap.winter.snow;
  assert.ok(fills('winter').filter((f) => f === snow).length >= 3, 'snow on it in winter');
  assert.equal(fills('summer').filter((f) => f === snow).length, 0);
  assert.ok(fills('winter').includes(WATER), 'the water still shows in winter');
  look('winter', 0);
  assert.ok(differ(bake(IDLE, RED), bake(IDLE, BLUE)) >= 0.2, 'its colour still shows in winter');
  plain();
});

test('park octopus: the water sprays only while it runs, in a wave round the arms', () => {
  look('summer', 0);
  const [idle, loaded] = [bake(IDLE, BLUE), bake(LOADED, BLUE)];
  const phases = Array.from({ length: RIDE.META.run }, (_, p) => bake(run(p), BLUE));
  for (let p = 0; p < RIDE.META.run; p++) {
    assert.ok(differ(loaded, phases[p]) > 0.02, `phase ${p}: running differs from standing full`);
    assert.ok(differ(phases[p], phases[(p + 1) % RIDE.META.run]) > 0.01, `phase ${p}: the wave moves on`);
  }
  assert.ok(differ(idle, loaded) < differ(loaded, phases[0]), 'standing, no water flies');
  plain();
});

test('park octopus: yours drawn under Field guide; a chat\'s drawn whole, its arcade with it', () => {
  assert.equal(drawnOf('octopus', {}, DRAWN, 'fieldguide'), RIDE);
  assert.ok(groupDrawn('octopus'));
  assert.equal(drawnOf('octopus', { group: 'octopus' }, DRAWN, 'fieldguide'), RIDE);
  assert.equal(drawnOf('stall', { group: 'octopus', kind: 'games' }, DRAWN, 'fieldguide'), DRAWN.stall);
  assert.equal(drawnOf('octopus', { group: 'octopus' }, DRAWN, 'blender'), null);
});
