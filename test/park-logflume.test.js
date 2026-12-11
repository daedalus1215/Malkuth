// Park's log flume, drawn (PARK.md: An attraction's contract): what's its own beside what park-rides.test.js
// holds every drawn ride to (its META, its box, its stages, its seam, its colour share, every seat full). Its loop is
// a third of a lap, its riders the same in every log, so phase run is phase 0 again (12 phases, going into the Blender
// strip's 36); the splash goes up as a log hits the pool, and only while it runs; the canopy's bulbs are lit while
// it's built and awake, after dark only; snow lies on its apron, platform, pool and roofs in winter, never on its
// colour; the watchers stand by the pool only while there's a ride to watch; and a chat with a log flume is drawn,
// all of it, under Field guide. Pixels are counted on test/raster.js.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { drawnOf, groupDrawn, frameArgs } from '../public/themes/park/js/art.js';
import { boxOf } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const SPRITES = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const flume = DRAWN.logflume;
const [RED, BLUE] = ['#e9533d', '#3fa9f5'];
const OPEN = ['idle', 'loaded', 'run'].map((state) => ({ stage: 'open', state, phase: state === 'run' ? 3 : 0 }));
const STAGES = Array.from({ length: 8 }, (_, stage) => ({ stage, state: 'idle', phase: 0 }));
const RUN = Array.from({ length: flume.META.run }, (_, phase) => ({ stage: 'open', state: 'run', phase }));

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

// a canvas that draws nothing but keeps its fills (and the alpha each was drawn at)
const recorder = () => {
  const o = { fills: [], globalAlpha: 1 };
  const fns = { fill: () => o.fills.push([o.fillStyle, o.globalAlpha]), createRadialGradient: () => ({ addColorStop() {} }) };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};
/** A frame drawn at zoom 1 on a canvas its bake's size, as the bake draws it. */
function bake(args, band) {
  const [l, u, r, d] = boxOf(flume.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { flume.draw(g, { ...args, band, seed: 0 }); } finally { setModel(null); }
  return c;
}
/** How many pixels differ between two bakes the same size. */
function differ(a, b, tol = 30) {
  let diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) + Math.abs(a.data[i + 3] - b.data[i + 3]) > tol) diff++;
  }
  return diff;
}
const FOAM = '#e8f6ff';
/** The spray's fills in a frame (foam, drawn see-through as it dies away). */
const sprayOf = (args) => {
  const c = recorder();
  flume.draw(c, { ...args, band: RED, seed: 0 });
  return c.fills.filter(([f]) => String(f).toLowerCase() === FOAM).length;
};

test('park log flume: its loop is a third of a lap, 12 phases, going into the Blender strip\'s 36; six riders, two a log', () => {
  assert.equal(flume.META.run, 12);
  assert.equal(SPRITES.logflume.run % flume.META.run, 0);
  assert.equal(flume.META.capacity, 6);
  assert.equal(frameArgs('logflume', 'run25', SPRITES.logflume, flume.META).phase, 1, 'the strip\'s run25: the loop\'s phase 1');
  look('summer', 0);
  riderCount();
  for (const args of RUN) {
    flume.draw(recorder(), { ...args, band: RED, seed: 0 });
    assert.equal(riderCount(), 6, `phase ${args.phase}`);
  }
  plain();
});

test('park log flume: each phase moves it on, and the loop closes on itself (run against 0, and 1 past it against 1)', () => {
  look('summer', 0);
  const at = (phase) => bake({ stage: 'open', state: 'run', phase }, BLUE);
  const step = differ(at(0), at(1));
  assert.ok(step > 100, `a phase moves the logs (${step} pixels)`);
  // (a few pixels' rounding, at most: a log a third of a lap on lands where the next one was)
  assert.ok(differ(at(0), at(12)) <= 10, 'phase 12 is phase 0');
  assert.ok(differ(at(1), at(13)) <= 10, 'and 13 is 1');
  plain();
});

test('park log flume: the splash goes up as a log hits the pool, only while it runs', () => {
  look('summer', 0);
  const splashes = RUN.map(sprayOf);
  assert.ok(splashes.some((n) => n > 0), 'a splash, some phase of the loop');
  assert.ok(splashes.some((n) => n === 0), 'and calm water between');
  for (const args of [...STAGES, ...OPEN.slice(0, 2)]) assert.equal(sprayOf(args), 0, `${args.stage} ${args.state}: no splash`);
  plain();
});

test('park log flume: the canopy\'s bulbs lit while built and awake, after dark only; never going up or asleep', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    flume.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN) {
    assert.equal(glows(args, RED, 1), 5, `${args.state}: its five bulbs lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, its bulbs off`);
  }
  for (const args of STAGES) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park log flume: snow on its apron, platform, pool and roofs in winter, never on its colour; none in summer', () => {
  const snow = PALETTE.swap.winter.snow;
  const caps = (season, band = RED) => {
    look(season, 0);
    const c = recorder();
    setModel(band);
    flume.draw(c, { stage: 'open', state: 'idle', band, seed: 0 });
    setModel(null);
    return c.fills.filter(([f]) => String(f).toLowerCase() === snow).length;
  };
  assert.ok(caps('winter') >= 6, `snow on it in winter (${caps('winter')})`);
  assert.equal(caps('summer'), 0);
  // its colour stays bare: the same caps whichever colour it is (none lies on the canopy, the booth's roof, the logs)
  assert.equal(caps('winter', BLUE), caps('winter', RED));
  look('winter', 0);
  const [red, blue] = [bake({ stage: 'open', state: 'idle', phase: 0 }, RED), bake({ stage: 'open', state: 'idle', phase: 0 }, BLUE)];
  assert.ok(differ(red, blue) > 1500, 'its colour shows through the winter');
  plain();
});

test('park log flume: the watchers stand by the pool while there\'s a ride to watch; not idle, nor asleep', () => {
  look('summer', 0);
  const fills = (args, band = RED) => { const c = recorder(); flume.draw(c, { ...args, band, seed: 0 }); return c.fills.length; };
  const [idle, loaded] = [fills(OPEN[0]), fills(OPEN[1])];
  riderCount();
  assert.ok(loaded > idle, 'loaded draws more than idle (its riders, its watchers)');
  // riders drawn with rider() are counted; the watchers aren't riders
  flume.draw(recorder(), { ...OPEN[1], band: RED, seed: 0 });
  assert.equal(riderCount(), 6);
  plain();
});

test('park log flume: a chat with a log flume is drawn, all of it, under Field guide; yours as soon as its kind is', () => {
  assert.ok(groupDrawn('logflume'));
  for (const part of ['logflume', 'stall', 'trim', 'arch']) {
    assert.equal(drawnOf(part, { group: 'logflume', kind: part === 'stall' ? 'games' : undefined }, DRAWN, 'fieldguide'), DRAWN[part], part);
    assert.equal(drawnOf(part, { group: 'logflume', kind: part === 'stall' ? 'games' : undefined }, DRAWN, 'blender'), null, `${part}: under Blender renders, the strip`);
  }
  assert.equal(drawnOf('logflume', {}, DRAWN, 'fieldguide'), flume);
});
