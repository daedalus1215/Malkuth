// Park's dinosaur coaster, drawn (PARK.md: An attraction's contract). test/park-rides.test.js holds it to the
// contract with every drawn ride (its META, its box, its stages, its seamless loop, its colour share, its riders); this
// holds it to what's its own: its two trains of two half a lap apart carrying the same riders (so its loop is half a
// lap), its riders' arms up down the drops, its long-neck (bones at 4, skin at 6, nodding as it runs), its lights (the
// long-neck's eye, the hut's bulbs) and its snow. The track it shares with the coaster is test/park-coaster.test.js's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { PLAN } from '../public/themes/park/js/drawn/dinocoaster.js';
import { makeTrack, nearestU } from '../public/themes/park/js/drawn/track.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const dino = DRAWN.dinocoaster;
const RED = '#e9533d';
const SKIN = '#7f9fc2';
const BONE = '#efe6cf';
const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

// a canvas that draws nothing but keeps what's filled and stroked, in what colour, the line's width, and where it goes
const recorder = () => {
  const o = { fills: [], strokes: [], points: [] };
  const fns = {
    fill: () => o.fills.push(o.fillStyle),
    stroke: () => o.strokes.push([o.strokeStyle, o.lineWidth]),
    moveTo: (x, y) => o.points.push([x, y]),
    lineTo: (x, y) => o.points.push([x, y]),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};
const run = (phase) => ({ stage: 'open', state: 'run', phase });
const drawn = (args, band = RED) => { const c = recorder(); dino.draw(c, { ...args, band, seed: 0 }); return c; };
const stroked = (c, colour) => c.strokes.filter(([s]) => String(s).toLowerCase() === colour).length;

test('park dinosaur coaster: on the contract: 8 riders, its loop half a lap (run 16) at the Blender strip\'s fps', () => {
  assert.ok(dino, 'the dinosaur coaster is drawn');
  assert.equal(dino.META.kind, 'ride');
  assert.equal(dino.META.run, 16);
  assert.equal(dino.META.fps, 10);
  assert.equal(dino.META.capacity, 8);
  assert.ok(dino.META.height <= 3.6);
});

test('park dinosaur coaster: a low loop round the long-neck, the station on its front, its crest at the back', () => {
  const T = makeTrack(PLAN, 120);
  const at = (x, y) => T.pts[Math.round(nearestU(T, x, y) * T.n) % T.n];
  assert.ok(at(-0.3, 0.98)[2] < 12, 'the station on the low front');
  assert.ok(at(0, -0.98)[2] >= Math.max(...T.pts.map((p) => p[2])) - 1, 'its crest at the back');
  assert.ok(Math.max(...T.pts.map((p) => p[2])) < 40, 'low: the long-neck is what stands tall');
});

test('park dinosaur coaster: two trains carry the same four riders, so half a lap round is where it began', () => {
  look('summer', 0);
  assert.deepEqual(drawn(run(16)).fills, drawn(run(0)).fills, 'phase run is phase 0 again, to the fill');
  assert.notDeepEqual(drawn(run(8)).fills, drawn(run(0)).fills);
  riderCount();
  drawn(run(5));
  assert.equal(riderCount(), 8);
  plain();
});

test('park dinosaur coaster: riders throw their arms up going down a drop, and only then', () => {
  look('summer', 0);
  // (an arm up is a sleeve stroked 1.3/12 of a rider's height wide: the Figure draws no other stroke that wide sat)
  const arms = (args) => drawn(args).strokes.filter(([, w]) => Math.abs(w - (1.3 * 11) / 12) < 1e-9).length;
  const all = Array.from({ length: 16 }, (_, p) => arms(run(p)));
  assert.ok(all.some((n) => n > 0), 'some phase has a train on a drop');
  assert.ok(all.some((n) => n === 0), 'and some has none');
  assert.equal(arms({ stage: 'open', state: 'loaded' }), 0, 'not sat in the station');
  plain();
});

test('park dinosaur coaster: the long-neck goes up as bones at 4, its skin on at 6; it nods as the train runs', () => {
  look('summer', 0);
  for (let s = 0; s < 8; s++) {
    const c = drawn({ stage: s, state: 'idle' });
    const [bone, skin] = [stroked(c, BONE), stroked(c, SKIN)];
    if (s < 3) assert.equal(bone + skin, 0, `stage ${s}: no long-neck yet`);
    else if (s < 6) assert.ok(bone > 0 && skin === 0, `stage ${s}: bones (${bone}), no skin`);
    else assert.ok(skin > 0, `stage ${s}: skinned`);
  }
  assert.ok(stroked(drawn({ stage: 4, state: 'idle' }), BONE) > stroked(drawn({ stage: 3, state: 'idle' }), BONE), 'its ribs, neck and tail at 4, over its legs at 3');
  // its head: highest at no phase in particular, but it moves over the loop and comes back
  const top = (args) => Math.min(...drawn(args).points.map(([, y]) => y));
  const tops = Array.from({ length: 16 }, (_, p) => top(run(p)));
  assert.ok(Math.max(...tops) - Math.min(...tops) >= 4, `it nods (its top from ${Math.min(...tops).toFixed(1)} to ${Math.max(...tops).toFixed(1)})`);
  assert.equal(top(run(16)), tops[0], 'its nod as seamless as its loop');
  assert.equal(top({ stage: 'open', state: 'idle' }), top({ stage: 'open', state: 'loaded' }), 'stood, it holds still');
  plain();
});

test('park dinosaur coaster: the long-neck\'s eye and the hut\'s bulbs lit while built and awake, after dark', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    drawn(args, band);
    return takeLights().length;
  };
  const idle = { stage: 'open', state: 'idle' };
  assert.equal(glows(idle, RED, 1), 5, 'its eye and the hut\'s four bulbs');
  assert.equal(glows({ stage: 'open', state: 'loaded' }, RED, 1), 5);
  for (let p = 0; p < 16; p += 5) assert.equal(glows(run(p), RED, 1), 5, `running (${p}): all on`);
  assert.equal(glows(idle, RED, 0), 0, 'none by day');
  assert.equal(glows(idle, SLEEP_GREY, 1), 0, 'none asleep');
  for (let s = 0; s < 8; s++) assert.equal(glows({ stage: s, state: 'idle' }, RED, 1), 0, `stage ${s}: off going up`);
  plain();
});

test('park dinosaur coaster: snow on its apron, its station\'s platform and its booth in winter, never the model\'s colour; none in summer', () => {
  const snow = (season) => {
    look(season, 0);
    setModel(RED);
    const c = drawn({ stage: 'open', state: 'idle' });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snow('winter') >= 3, 'snow on it in winter');
  assert.equal(snow('summer'), 0);
  plain();
});
