// The haunted house drawn: what's its own beside what test/park-rides.test.js holds every drawn ride to (its
// META, its box, its stages, its seam, its colour share, every seat full). Its windows (the face's eyes) flicker as it
// runs and stand lit when it doesn't; what else lights after dark (the moon, the canopy's bulbs, the jack-o'-lanterns,
// the ghost); its riders vanish inside the house, there but hidden; snow on its roof, never its canopy.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { boxOf } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const H = DRAWN.haunted;
const RED = '#e9533d';
const EYE = '#f6dc7a'; // (an eye lit, by day: its glass)

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

/** A canvas that draws nothing, keeping what it was asked to fill with (each fill's colour). */
const fills = () => {
  const o = { fills: [] };
  return new Proxy(o, {
    get: (t, k) => (k === 'fill' ? () => t.fills.push(String(t.fillStyle).toLowerCase()) : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** A frame of it baked at zoom 1, as the bake draws it. */
function bake(args, band = RED, seed = 0) {
  const [l, u, r, d] = boxOf(H.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { H.draw(g, { ...args, band, seed }); } finally { setModel(null); }
  return c;
}
const differ = (a, b) => {
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) + Math.abs(a.data[i + 3] - b.data[i + 3]) > 30) n++;
  }
  return n;
};
const run = (phase) => ({ stage: 'open', state: 'run', phase });

test('park haunted: take B\'s ghost train: a loop of 16 (once round), three cars of two, the Blender strip\'s fps', () => {
  assert.equal(H.META.run, 16);
  assert.equal(H.META.capacity, 6);
  assert.equal(H.META.fps, META.haunted.fps);
  assert.equal(META.haunted.run % H.META.run, 0);
  assert.ok(H.META.height <= 3.6);
});

test('park haunted: its eyes flicker as it runs, both lit as it stands; through lit(), so by day they\'re its glass', () => {
  look('summer', 0);
  const eyes = (args) => { const c = fills(); H.draw(c, { ...args, band: RED, seed: 0 }); return c.fills.filter((f) => f === EYE).length; };
  for (const state of ['idle', 'loaded']) assert.equal(eyes({ stage: 'open', state }), 2, `${state}: both eyes lit`);
  const counts = Array.from({ length: H.META.run }, (_, p) => eyes(run(p)));
  assert.ok(counts.some((n) => n < 2), `running, an eye goes out now and then (${counts})`);
  assert.ok(counts.some((n) => n === 2), 'and comes back');
  assert.equal(eyes(run(H.META.run)), counts[0], 'the flicker\'s seam');
  assert.equal(eyes({ stage: 'open', state: 'idle', band: SLEEP_GREY }), eyes({ stage: 'open', state: 'idle' }));
  const c = fills();
  H.draw(c, { stage: 'open', state: 'idle', band: SLEEP_GREY, seed: 0 });
  assert.equal(c.fills.filter((f) => f === EYE).length, 0, 'asleep: dark');
  for (let s = 0; s < 8; s++) assert.equal(eyes({ stage: s, state: 'idle' }), 0, `stage ${s}: dark`);
  plain();
});

test('park haunted: lit after dark while built and awake: its eyes, moon, bulbs and pumpkins; the ghost while it runs', () => {
  const glows = (args, band = RED, dark = 1) => {
    look('summer', dark);
    takeLights();
    H.draw(fills(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  const standing = 2 + 1 + 9 + 2; // (eyes, moon, bulbs, pumpkins)
  assert.equal(glows({ stage: 'open', state: 'idle' }), standing);
  assert.equal(glows({ stage: 'open', state: 'loaded' }), standing);
  for (let p = 0; p < H.META.run; p++) {
    const n = glows(run(p));
    assert.ok(n >= standing - 1 && n <= standing + 1, `phase ${p}: ${n} glows (an eye may be out; the ghost's out)`);
  }
  assert.equal(glows({ stage: 'open', state: 'idle' }, RED, 0), 0, 'none by day');
  assert.equal(glows({ stage: 'open', state: 'idle' }, SLEEP_GREY), 0, 'none asleep');
  for (let s = 0; s < 8; s++) assert.equal(glows({ stage: s, state: 'idle' }), 0, `stage ${s}: none going up`);
  plain();
});

test('park haunted: its riders vanish inside: every seat full, but a car in the house is hidden by its walls', () => {
  look('summer', 0);
  // a full car in the house is drawn (every seat full, as the contract has it) ...
  for (let p = 0; p < H.META.run; p++) {
    riderCount();
    H.draw(fills(), { ...run(p), band: RED, seed: 0 });
    assert.equal(riderCount(), 6);
  }
  // ... but hidden: riders drawn with another seed (other faces, other shirts) change fewer pixels at a phase with
  // fewer cars out of the house than at one with more
  const seen = (p) => differ(bake(run(p)), bake(run(p), RED, 7));
  const all = Array.from({ length: H.META.run }, (_, p) => seen(p));
  assert.ok(Math.min(...all) < Math.max(...all) * 0.75, `fewer riders show some phases than others (${all})`);
  plain();
});

test('park haunted: loaded, the cars stand full at the left door; idle, empty there', () => {
  look('summer', 0);
  const idle = bake({ stage: 'open', state: 'idle' });
  const loaded = bake({ stage: 'open', state: 'loaded' });
  assert.ok(differ(idle, loaded) > 100, 'its riders show');
  plain();
});

test('park haunted: snow on its roof and apron in winter, never on its canopy (the model\'s colour); none in summer', () => {
  const snow = (season) => {
    look(season, 0);
    const c = fills();
    setModel(RED);
    H.draw(c, { stage: 'open', state: 'idle', band: RED, seed: 0 });
    setModel(null);
    return c.fills.filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snow('winter') >= 4, `snow on it in winter (${snow('winter')})`);
  assert.equal(snow('summer'), 0);
  // the canopy in the model's colour: drawn in winter just as in summer, red
  look('winter', 0);
  const w = bake({ stage: 'open', state: 'idle' });
  look('summer', 0);
  const s = bake({ stage: 'open', state: 'idle' });
  const [l, u] = boxOf(H.META);
  const px = (c, x, y) => Array.from(c.data.slice(((Math.round(u + y)) * c.width + Math.round(l + x)) * 4, ((Math.round(u + y)) * c.width + Math.round(l + x)) * 4 + 3));
  // (a point on the canopy's top, clear of its edges: over the platform's middle)
  assert.deepEqual(px(w, 0, -16), px(s, 0, -16), 'its canopy bare');
  plain();
});
