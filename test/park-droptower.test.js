// Park's drop tower, drawn (PARK.md: An attraction's contract): what's its own beside what park-rides.test.js
// holds every drawn ride to (its META, its box, its stages, its seam, its colour share, every seat full). Its loop is
// one shot (up, held, dropped, a bounce, at rest again); its beacon is lit while it's built and awake, after dark only,
// blinking while it runs; snow lies on its pad and roofs in winter, never on its colour, and the pad's paint goes
// under it; and a chat with a drop tower is drawn, all of it, under Field guide. Pixels are counted on test/raster.js.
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
const tower = DRAWN.droptower;
const [RED, BLUE] = ['#e9533d', '#3fa9f5'];
const OPEN = ['idle', 'loaded', 'run'].map((state) => ({ stage: 'open', state, phase: state === 'run' ? 3 : 0 }));
const STAGES = Array.from({ length: 8 }, (_, stage) => ({ stage, state: 'idle', phase: 0 }));

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

// a canvas that draws nothing but keeps its fills, and where each of its points lands on the screen
const recorder = () => {
  const o = { points: [], fills: [] };
  const fns = {
    moveTo: (x, y) => o.points.push([x, y]), lineTo: (x, y) => o.points.push([x, y]),
    ellipse: (x, y) => o.points.push([x, y]), fill: () => o.fills.push(o.fillStyle),
  };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};
/** A frame drawn at zoom 1 on a canvas its bake's size, as the bake draws it. */
function bake(args, band) {
  const [l, u, r, d] = boxOf(tower.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { tower.draw(g, { ...args, band, seed: 0 }); } finally { setModel(null); }
  return c;
}
/** The share of drawn pixels that differ between two bakes the same size. */
function share(a, b, tol = 30) {
  let solid = 0, diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const [sa, sb] = [a.data[i + 3] > 127, b.data[i + 3] > 127];
    if (!sa && !sb) continue;
    solid++;
    if (sa !== sb || Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > tol) diff++;
  }
  return diff / (solid || 1);
}
/** How high up its drawing reaches (the top of what it drew, in pixels over its origin), in a frame. */
const reach = (args) => {
  const c = recorder();
  tower.draw(c, { ...args, band: RED, seed: 0 });
  return -Math.min(...c.points.map((p) => p[1]));
};

test('park droptower: its META, sprites.json\'s runtime fields, its loop 12 phases (half the strip\'s 24) and under the height cap', () => {
  const M = tower.META;
  assert.equal(M.kind, 'ride');
  assert.equal(M.run, 12);
  assert.equal(M.capacity, 12);
  assert.ok(M.height <= 3.6);
  for (const f of ['fps', 'capacity', 'entrance', 'exit', 'board_secs']) assert.deepEqual(M[f], SPRITES.droptower[f], f);
  assert.equal(frameArgs('droptower', 'run17', SPRITES.droptower, M).phase, 5, 'the strip\'s 24 run frames, the loop twice');
});

test('park droptower: one shot a loop: at rest at its ends, the seats shot up between, every seat full all the way round', () => {
  look('summer', 0);
  const run = (phase) => ({ stage: 'open', state: 'run', phase });
  const rest = bake({ stage: 'open', state: 'loaded', phase: 0 }, BLUE);
  assert.ok(share(rest, bake(run(0), BLUE)) < 0.02, 'phase 0 is at rest, as loaded is');
  assert.ok(share(rest, bake(run(tower.META.run - 1), BLUE)) < 0.02, 'and its last');
  assert.ok(share(rest, bake(run(3), BLUE)) > 0.1, 'shot up by its third');
  riderCount();
  for (let p = 0; p < tower.META.run; p++) {
    tower.draw(recorder(), { ...run(p), band: RED, seed: 0 });
    assert.equal(riderCount(), tower.META.capacity, `phase ${p}: every seat full`);
  }
  assert.ok(reach(STAGES[4]) > reach(STAGES[3]) + 40, 'stage 4 is its full height, over stage 3\'s half');
  plain();
});

test('park droptower: its beacon lit while it\'s built and awake, after dark only, blinking while it runs; never going up or asleep', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    tower.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN.slice(0, 2)) {
    assert.equal(glows(args, RED, 1), 1, `${args.state}: its beacon lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, off`);
  }
  const running = Array.from({ length: tower.META.run }, (_, phase) => glows({ stage: 'open', state: 'run', phase }, RED, 1));
  assert.ok(running.includes(0) && running.includes(1), `running: it blinks (${running.join('')})`);
  assert.equal(running[0], 1, 'on as the loop starts, as it stands');
  for (const args of STAGES) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park droptower: snow on its pad, apron and roofs in winter, its paint under it, its colour still showing; none in summer', () => {
  const fills = (season) => {
    look(season, 0);
    const c = recorder();
    setModel(RED);
    tower.draw(c, { stage: 'open', state: 'idle', band: RED, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase());
  };
  const snow = PALETTE.swap.winter.snow;
  const winter = fills('winter');
  assert.ok(winter.filter((f) => f === snow).length >= 4, 'snow on it in winter');
  assert.ok(!winter.includes('#f2c230'), 'the pad\'s hazard stripes under the snow');
  assert.equal(fills('summer').filter((f) => f === snow).length, 0);
  assert.ok(fills('summer').includes('#f2c230'), 'its stripes, in summer');
  look('winter', 0);
  assert.ok(share(bake(OPEN[0], RED), bake(OPEN[0], BLUE)) >= 0.2, 'its colour still a fifth of it in winter');
  plain();
});

test('park droptower: under Field guide a chat with a drop tower is drawn, all of it; yours as soon as its kind is', () => {
  assert.ok(groupDrawn('droptower'), 'the tower and its whole arcade');
  for (const part of ['droptower', 'trim', 'arch']) assert.equal(drawnOf(part, { group: 'droptower' }, DRAWN, 'fieldguide'), DRAWN[part], part);
  assert.equal(drawnOf('stall', { group: 'droptower', kind: 'games' }, DRAWN, 'fieldguide'), DRAWN.stall);
  assert.equal(drawnOf('droptower', {}, DRAWN, 'fieldguide'), tower, 'yours');
  assert.equal(drawnOf('droptower', { group: 'droptower' }, DRAWN, 'blender'), null, 'under Blender renders, the strip');
});
