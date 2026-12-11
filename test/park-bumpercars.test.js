// Park's drawn bumper cars (PARK.md: An attraction's contract): what's its own beside what test/park-rides.test.js
// holds every drawn ride to (its META, its box, the colour share, its stages at 1x, its seam, every seat full). Its
// lights: the fascia's bulbs and the crest's bolt while it's built and awake, after dark only, chasing while it runs,
// and the sparks at its poles only while it runs; its snow, in winter, never on the model's colour; and a chat with the
// bumper cars drawn whole under Field guide, now its arcade is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { drawnOf, groupDrawn } from '../public/themes/park/js/art.js';
import { boxOf } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const RIDE = DRAWN.bumpercars;
const [RED, BLUE] = ['#e9533d', '#3fa9f5'];
const BULBS = 4 * 9; // (nine along each side of the fascia)

const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); setModel(null); };

/** A canvas that draws nothing, keeping the fills it's given. */
const recorder = () => {
  const o = { fills: [] };
  return new Proxy(o, {
    get: (t, k) => (k === 'fill' ? () => o.fills.push(o.fillStyle) : k in t ? t[k] : () => ({ addColorStop() {} })),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** The glows the rink records, drawn as args say, in band, dark (0 day, 1 night). */
function glows(args, band, dark) {
  look('summer', dark);
  takeLights();
  RIDE.draw(recorder(), { ...args, band, seed: 0 });
  return takeLights();
}
/** The rink drawn at zoom 1 on a canvas its bake's size. */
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
const run = (phase) => ({ stage: 'open', state: 'run', phase });

test('park bumper cars: the META the Blender rink had, its loop half a lap (16 of its 32)', () => {
  const M = RIDE.META;
  assert.equal(M.kind, 'ride');
  assert.equal(M.run, 16);
  assert.equal(M.fps, 10);
  assert.equal(M.capacity, 8);
  assert.ok(M.height <= 3.6);
});

test('park bumper cars: its bulbs and bolt lit while built and awake, after dark only; never going up or asleep', () => {
  for (const args of [IDLE, { stage: 'open', state: 'loaded', phase: 0 }]) {
    assert.equal(glows(args, RED, 1).length, BULBS + 1, `${args.state}: every bulb and the bolt`);
    assert.equal(glows(args, RED, 0).length, 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1).length, 0, `${args.state}: asleep, all off`);
  }
  for (let s = 0; s < 8; s++) assert.equal(glows({ stage: s, state: 'idle', phase: 0 }, RED, 1).length, 0, `stage ${s}`);
  assert.equal(glows(run(3), SLEEP_GREY, 1).length, 0, 'asleep, even running: off');
  plain();
});

test('park bumper cars: running, its bulbs chase and its poles spark, by where the cars are, so the seam doesn\'t show', () => {
  const at = (p) => glows(run(p), RED, 1).map((g) => `${g.x.toFixed(1)},${g.y.toFixed(1)},${g.r}`).sort().join(' ');
  const big = (p) => glows(run(p), RED, 1).filter((g) => g.r !== 5).length; // (the bulbs' are 5 across)
  const bulbs = (p) => glows(run(p), RED, 1).filter((g) => g.r === 5).length;
  for (let p = 0; p < 16; p++) assert.ok(bulbs(p) < BULBS && bulbs(p) >= BULBS / 2, `phase ${p}: three bulbs in four on`);
  assert.notEqual(at(0), at(1), 'they move on a phase');
  assert.equal(at(16), at(0), 'and the phase after the last is the first');
  const sparking = Array.from({ length: 16 }, (_, p) => big(p) - 1); // (less the bolt)
  assert.ok(sparking.some((n) => n > 0), 'sparks while it runs');
  assert.equal(glows(IDLE, RED, 1).filter((g) => g.r !== 5).length, 1, 'none stood still: only the bolt');
  plain();
});

test('park bumper cars: snow in winter (its plinth, barrier, fascia, apron), never on the model\'s colour; none in summer', () => {
  const snowy = (season) => {
    look(season, 0);
    const c = recorder();
    setModel(RED);
    RIDE.draw(c, { ...IDLE, band: RED, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snowy('winter') >= 10, 'snow on it in winter');
  assert.equal(snowy('summer'), 0);
  look('winter', 0);
  assert.ok(differ(bake(IDLE, RED), bake(IDLE, BLUE)) >= 0.2, 'its colour still shows in winter');
  plain();
});

test('park bumper cars: yours drawn under Field guide; a chat\'s drawn whole, its arcade with it', () => {
  assert.equal(drawnOf('bumpercars', {}, DRAWN, 'fieldguide'), RIDE);
  assert.ok(groupDrawn('bumpercars'));
  assert.equal(drawnOf('bumpercars', { group: 'bumpercars' }, DRAWN, 'fieldguide'), RIDE);
  assert.equal(drawnOf('stall', { group: 'bumpercars', kind: 'games' }, DRAWN, 'fieldguide'), DRAWN.stall);
  assert.equal(drawnOf('bumpercars', { group: 'bumpercars' }, DRAWN, 'blender'), null);
});
