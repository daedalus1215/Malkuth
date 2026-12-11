// Park's coaster, drawn (PARK.md: An attraction's contract), and the track it shares with the dinosaur coaster
// (drawn/track.js). test/park-rides.test.js holds it to the contract with every drawn ride (its META, its box, its
// stages, its seamless loop, its colour share, its riders); this holds it to what's its own: its two trains half a lap
// apart carrying the same riders (so its loop is half a lap), its riders' arms up down the drop, its lights (the lift's
// lamps chasing, the station's bulbs) and its snow; and the track's shape (closed, laid evenly, its frames square).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { PLAN } from '../public/themes/park/js/drawn/coaster.js';
import { makeTrack, frameAt, nearestU, ZT } from '../public/themes/park/js/drawn/track.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const coaster = DRAWN.coaster;
const RED = '#e9533d';
const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

// a canvas that draws nothing but keeps what's filled and stroked, in what colour, and the line's width
const recorder = () => {
  const o = { fills: [], strokes: [] };
  const fns = {
    fill: () => o.fills.push(o.fillStyle),
    stroke: () => o.strokes.push([o.strokeStyle, o.lineWidth]),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};
const run = (phase) => ({ stage: 'open', state: 'run', phase });

test('park coaster: on the contract, a wooden out-and-back: 6 riders, its loop half a lap (run 16) at the Blender coaster\'s fps', () => {
  assert.ok(coaster, 'the coaster is drawn');
  assert.equal(coaster.META.kind, 'ride');
  assert.equal(coaster.META.run, 16);
  assert.equal(coaster.META.fps, 10);
  assert.equal(coaster.META.capacity, 6);
  assert.ok(coaster.META.height <= 3.6);
});

test('park coaster: the track is closed and laid evenly, its frames square, wherever round it you ask', () => {
  const T = makeTrack(PLAN, 132);
  assert.equal(T.pts.length, 132);
  const step = (i) => {
    const [a, b] = [T.pts[i], T.pts[(i + 1) % T.n]];
    return Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / ZT);
  };
  const steps = T.pts.map((_, i) => step(i));
  const mean = T.total / T.n;
  for (const s of steps) assert.ok(Math.abs(s - mean) < mean * 0.08, `a step of ${s.toFixed(4)} against ${mean.toFixed(4)}`);
  for (const u of [0, 0.13, 0.5, 0.77, 0.999]) {
    const { fw, sd, up } = frameAt(T, u);
    for (const v of [fw, sd, up]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    assert.ok(Math.abs(dot(fw, sd)) < 1e-9 && Math.abs(dot(fw, up)) < 1e-9 && Math.abs(dot(sd, up)) < 1e-9);
    assert.deepEqual(frameAt(T, u + 1).p, frameAt(T, u).p, 'u wraps round');
  }
  // the plan's own points are on it, the highest the crest
  assert.ok(Math.max(...T.pts.map((p) => p[2])) >= 100);
  const front = T.pts[Math.round(nearestU(T, -0.35, 0.95) * T.n) % T.n];
  assert.ok(front[2] < 12 && front[1] > 0.8, 'the station on the low front straight');
});

test('park coaster: two trains carry the same three riders, so half a lap round is where it began', () => {
  look('summer', 0);
  const fills = (args) => { const c = recorder(); coaster.draw(c, { ...args, band: RED, seed: 0 }); return c.fills; };
  assert.deepEqual(fills(run(16)), fills(run(0)), 'phase run is phase 0 again, to the fill');
  assert.notDeepEqual(fills(run(8)), fills(run(0)));
  riderCount();
  coaster.draw(recorder(), { ...run(5), band: RED, seed: 0 });
  assert.equal(riderCount(), 6);
  plain();
});

test('park coaster: riders throw their arms up going down a drop, and only then', () => {
  look('summer', 0);
  // (an arm up is a sleeve stroked 1.3/12 of a rider's height wide: the Figure draws no other stroke that wide sat)
  const arms = (phase) => {
    const c = recorder();
    coaster.draw(c, { ...run(phase), band: RED, seed: 0 });
    return c.strokes.filter(([, w]) => Math.abs(w - (1.3 * 11) / 12) < 1e-9).length;
  };
  const all = Array.from({ length: 16 }, (_, p) => arms(p));
  assert.ok(all.some((n) => n > 0), 'some phase has a train on a drop');
  assert.ok(all.some((n) => n === 0), 'and some has none');
  const c = recorder();
  coaster.draw(c, { stage: 'open', state: 'loaded', band: RED, seed: 0 });
  assert.equal(c.strokes.filter(([, w]) => Math.abs(w - (1.3 * 11) / 12) < 1e-9).length, 0, 'not sat in the station');
  plain();
});

test('park coaster: its lamps and the station\'s bulbs lit while built and awake, after dark; chasing up the lift as it runs', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    coaster.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  const idle = { stage: 'open', state: 'idle' };
  const all = glows(idle, RED, 1);
  assert.ok(all >= 12, `standing: ${all} lights`);
  assert.equal(glows({ stage: 'open', state: 'loaded' }, RED, 1), all, 'loaded: every one on');
  assert.equal(glows(idle, RED, 0), 0, 'none by day');
  assert.equal(glows(idle, SLEEP_GREY, 1), 0, 'none asleep');
  for (let s = 0; s < 8; s++) assert.equal(glows({ stage: s, state: 'idle' }, RED, 1), 0, `stage ${s}: off going up`);
  const running = Array.from({ length: 16 }, (_, p) => glows(run(p), RED, 1));
  for (const n of running) assert.ok(n < all && n > all / 2, `running: some off in turn (${n} of ${all})`);
  assert.equal(glows(run(16), RED, 1), running[0], 'its chase as seamless as its loop');
  plain();
});

test('park coaster: snow on its apron, its station\'s platform and its booth in winter, never the model\'s colour; none in summer', () => {
  const snow = (season) => {
    look(season, 0);
    const c = recorder();
    setModel(RED);
    coaster.draw(c, { stage: 'open', state: 'idle', band: RED, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snow('winter') >= 3, 'snow on it in winter');
  assert.equal(snow('summer'), 0);
  plain();
});
