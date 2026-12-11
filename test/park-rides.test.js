// Park's drawn rides (PARK.md: An attraction's contract): each ride's module held to the contract (its META, its
// frames inside its bake's box), the checklist as tests where it can be (every stage reads at 1x, the loop is
// seamless, the model's colour is at least a fifth of it, in any two colours; asleep grey reads as asleep), its riders
// and its lights, and the bake cache the rides are stamped from. The ferris wheel is the first; the pirate ship
// the next; the swing ride the first with a spin-up (META.spin: its phases from loaded into its run). Pixels are
// counted on
// test/raster.js's canvas; what it looks like is checked in a real browser (tools/profile/rides.mjs).
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Raster } from './raster.js';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow, setModel } from '../public/fieldguide/snow.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { SHIRTS, riderCount } from '../public/themes/park/js/drawn/riders.js';
import { setArt, drawnOf, frameArgs, drawDrawn } from '../public/themes/park/js/art.js';
import { spinFrame } from '../public/themes/park/js/rides.js';
import { boxOf, keyOf, stampBaked, clearBaked, baked, CAP } from '../public/themes/park/js/bake.js';
import { SLEEP_GREY } from '../public/themes/park/js/buildings.js';
import { GUEST_COLORS } from '../public/themes/park/js/crowd.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const RIDES = Object.keys(DRAWN).filter((n) => DRAWN[n].META?.kind === 'ride');
const [RED, BLUE, GREEN, YELLOW] = ['#e9533d', '#3fa9f5', '#4caf50', '#f2c230'];

/** The look: season, how dark (0 day, 1 night), and the snow as the park sets it for the season (frameNight). */
const look = (season = 'summer', dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); };

/** Ride name's frame (the contract's args) drawn at zoom 1 on a canvas its bake's size, as the bake draws it. */
function bake(name, args, band) {
  const mod = DRAWN[name];
  const [l, u, r, d] = boxOf(mod.META);
  const c = new Raster(Math.ceil(l + r), Math.ceil(u + d));
  const g = c.getContext();
  g.setTransform(1, 0, 0, 1, l, u);
  setModel(band);
  try { mod.draw(g, { ...args, band, seed: 0 }); } finally { setModel(null); }
  return c;
}
/** Of two bakes the same size: the drawn pixels (either's), and those that differ between them. */
function differ(a, b, tol = 30) {
  let solid = 0, diff = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const [sa, sb] = [a.data[i + 3] > 127, b.data[i + 3] > 127];
    if (!sa && !sb) continue;
    solid++;
    if (sa !== sb || Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]) > tol) diff++;
  }
  return { solid, diff, share: diff / (solid || 1) };
}
const OPEN = ['idle', 'loaded', 'run'].map((state) => ({ stage: 'open', state, phase: state === 'run' ? 3 : 0 }));
const STAGES = (n) => Array.from({ length: n }, (_, s) => ({ stage: s, state: 'idle', phase: 0 }));
/** Ride name's spin-up's phases, as the contract's args (none, if it hasn't one). */
const SPINS = (name) => Array.from({ length: DRAWN[name].META.spin || 0 }, (_, phase) => ({ stage: 'open', state: 'spin', phase }));

// a canvas that draws nothing but keeps every point it's given (where it lands), for what's drawn to be held to its box
const recorder = () => {
  const o = { points: [], fills: [], m: [1, 0, 1, 0], stack: [], images: [], globalAlpha: 1 };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    translate: (x, y) => { o.m[1] += o.m[0] * x; o.m[3] += o.m[2] * y; },
    scale: (a, b) => { o.m[0] *= a; o.m[2] *= b; },
    setTransform: (a, b, c, d, e, f) => { o.m = [a, e, d, f]; },
    getTransform: () => ({ a: o.m[0], b: 0, c: 0, d: o.m[2], e: o.m[1], f: o.m[3] }),
    moveTo: at, lineTo: at,
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    roundRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fillRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fill: () => o.fills.push(o.fillStyle),
    drawImage: (img, ...a) => o.images.push([img, ...a]),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, { get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) });
};

// ---------- the contract ----------

test('park rides: each drawn ride keeps the contract\'s META, its runtime fields as sprites.json\'s', () => {
  assert.ok(RIDES.includes('ferris'), 'the ferris wheel is drawn');
  for (const n of RIDES) {
    const M = DRAWN[n].META;
    assert.ok(M.height > 0 && M.height <= 3.6, `${n}: height ${M.height}`);
    assert.ok(Number.isInteger(M.run) && M.run >= 1 && M.run <= 32, `${n}: run ${M.run}`);
    if (M.spin != null) assert.ok(Number.isInteger(M.spin) && M.spin >= 1 && M.spin <= 32, `${n}: spin ${M.spin}`);
    for (const f of ['fps', 'capacity', 'entrance', 'exit', 'board_secs']) assert.deepEqual(M[f], META[n][f], `${n}: ${f}`);
    // (the park counts a ride's frames by sprites.json's run till the Blender renders retire: the drawn loop goes into it)
    assert.equal(META[n].run % M.run, 0, `${n}: sprites.json's run ${META[n].run} isn't a whole number of ${M.run}`);
    for (const f of ['w', 'h', 'ax', 'ay', 'keep', 'snow', 'lit', 'colors', 'frames', 'size']) assert.equal(M[f], undefined, `${n}: ${f} is Blender's`);
  }
  assert.equal(DRAWN.ferris.META.run, 16);
  assert.equal(DRAWN.ferris.META.capacity, 16);
});

test('park rides: a Blender frame as the contract\'s arguments, its run phase in the drawn ride\'s own loop', () => {
  const M = DRAWN.ferris.META;
  assert.deepEqual(frameArgs('ferris', 'idle', META.ferris, M), { frame: 'idle', stage: 'open', state: 'idle', phase: 0 });
  assert.deepEqual(frameArgs('ferris', 'loaded', META.ferris, M), { frame: 'loaded', stage: 'open', state: 'loaded', phase: 0 });
  assert.deepEqual(frameArgs('ferris', 'stage4', META.ferris, M), { frame: 'stage4', stage: 4, state: 'idle', phase: 0 });
  assert.equal(frameArgs('ferris', 'run5', META.ferris, M).phase, 5);
  assert.equal(frameArgs('ferris', 'run21', META.ferris, M).phase, 5, 'sprites.json\'s 32 run frames, the drawn loop\'s 16 twice');
  assert.equal(frameArgs('ferris', 'run21', META.ferris).phase, 21, 'a Blender strip keeps its own');
});

test('park rides: everything each draws is inside its bake\'s box, every frame, by day and at night, summer and winter', () => {
  for (const n of RIDES) {
    const [l, u, r, d] = boxOf(DRAWN[n].META);
    for (const [season, dark] of [['summer', 0], ['winter', 1]]) {
      look(season, dark);
      const run = Array.from({ length: DRAWN[n].META.run }, (_, phase) => ({ stage: 'open', state: 'run', phase }));
      for (const args of [...STAGES(8), ...OPEN, ...run, ...SPINS(n)]) {
        const c = recorder();
        DRAWN[n].draw(c, { ...args, band: RED, seed: 0 });
        assert.ok(c.points.length, `${n} ${JSON.stringify(args)}: nothing drawn`);
        for (const [x, y] of c.points) assert.ok(x >= -l && x <= r && y >= -u && y <= d, `${n} ${JSON.stringify(args)}: (${x.toFixed(1)}, ${y.toFixed(1)}) out of its box`);
      }
    }
  }
  plain();
});

// ---------- the checklist ----------

test('park rides: the model\'s colour is at least a fifth of each ride, in red, blue, green and yellow; asleep grey is none of them', () => {
  look('summer', 0);
  for (const n of RIDES) {
    for (const args of OPEN) {
      const [r, b, g, y, grey] = [RED, BLUE, GREEN, YELLOW, SLEEP_GREY].map((c) => bake(n, args, c));
      for (const [p, q, what] of [[r, b, 'red, blue'], [g, y, 'green, yellow'], [r, g, 'red, green'], [b, y, 'blue, yellow']]) {
        const { share } = differ(p, q);
        assert.ok(share >= 0.2, `${n} ${args.state} (${what}): the model's colour is ${(share * 100).toFixed(0)}%`);
      }
      for (const [c, what] of [[r, 'red'], [b, 'blue'], [g, 'green'], [y, 'yellow']]) {
        assert.ok(differ(grey, c).share >= 0.2, `${n} ${args.state}: asleep grey reads as ${what}`);
      }
    }
  }
  plain();
});

test('park rides: every stage reads at 1x: each shows plainly more than the one before', () => {
  look('summer', 0);
  for (const n of RIDES) {
    const frames = [...STAGES(8), { stage: 'open', state: 'idle', phase: 0 }].map((a) => bake(n, a, RED));
    for (let s = 1; s < frames.length; s++) {
      const { diff } = differ(frames[s - 1], frames[s]);
      assert.ok(diff >= 150, `${n}: stage ${s === 8 ? 'open' : s} changes ${diff} pixels from the one before`);
    }
  }
  plain();
});

test('park rides: the run loop is seamless: the phase after its last is its first again', () => {
  look('summer', 0);
  for (const n of RIDES) {
    const { run } = DRAWN[n].META;
    const at = (phase) => bake(n, { stage: 'open', state: 'run', phase }, BLUE);
    const [first, next, past] = [at(0), at(1), at(run)];
    const step = differ(first, next).diff;
    const seam = differ(first, past).diff;
    assert.ok(step > 40, `${n}: a phase moves it (${step} pixels)`);
    assert.ok(seam <= step * 0.1, `${n}: its seam shows (${seam} pixels changed, a phase changes ${step})`);
  }
  plain();
});

// ---------- riders and lights ----------

test('park rides: every seat full in loaded and run, the Figure sat; none in idle, nor going up', () => {
  look('summer', 0);
  for (const n of RIDES) {
    const { capacity, run } = DRAWN[n].META;
    riderCount();
    for (const args of [...STAGES(8), { stage: 'open', state: 'idle', phase: 0 }]) {
      DRAWN[n].draw(recorder(), { ...args, band: RED, seed: 0 });
      assert.equal(riderCount(), 0, `${n} ${JSON.stringify(args)}: riders`);
    }
    for (const args of [{ stage: 'open', state: 'loaded', phase: 0 }, ...Array.from({ length: run }, (_, phase) => ({ stage: 'open', state: 'run', phase })), ...SPINS(n)]) {
      DRAWN[n].draw(recorder(), { ...args, band: RED, seed: 0 });
      assert.equal(riderCount(), capacity, `${n} ${args.state} ${args.phase}: riders`);
    }
  }
  assert.deepEqual(SHIRTS, GUEST_COLORS, 'a rider wears a guest\'s shirt');
  plain();
});

test('park rides: lit while built and awake (idle, loaded, run), after dark only; never going up or asleep', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    DRAWN.ferris.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN) {
    assert.ok(glows(args, RED, 1) >= 8, `${args.state}: its bulbs lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, its bulbs off`);
  }
  assert.equal(glows({ stage: 'open', state: 'idle' }, RED, 1), 16, 'standing: every bulb on');
  assert.ok(glows({ stage: 'open', state: 'run', phase: 3 }, RED, 1) < 16, 'running: they chase');
  for (const args of STAGES(8)) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park rides: the pirate ship\'s skull lanterns and stern lantern lit while built and awake, its cannon\'s flash as it fires', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    DRAWN.pirateship.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN) {
    assert.equal(glows(args, RED, 1), 3, `${args.state}: the skull's two eyes and the stern lantern lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, all of it off`);
  }
  const fires = Array.from({ length: 24 }, (_, phase) => glows({ stage: 'open', state: 'run', phase }, RED, 1) > 3);
  assert.deepEqual(fires.flatMap((f, p) => (f ? [p] : [])), [5, 6, 7], 'the cannon fires over the top of the swing');
  for (const args of STAGES(8)) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park rides: snow on each ride\'s platform and roofs in winter, never on the model\'s colour; none in summer', () => {
  for (const n of RIDES) {
    const snowy = (season) => {
      look(season, 0);
      const c = recorder();
      setModel(RED);
      DRAWN[n].draw(c, { stage: 'open', state: 'idle', band: RED, seed: 0 });
      setModel(null);
      return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
    };
    assert.ok(snowy('winter') >= ({ ferris: 10, swing: 3, coaster: 3, dinocoaster: 3, octopus: 4 }[n] ?? 6), `${n}: snow on it in winter`); // (the ship: its apron, slab, deck, rock, barrels, booth; the swing ride: its deck, apron, booth; the coaster and the dinosaur coaster: their apron, station platform, booth; the splash pad: its rim, apron, lighthouse gallery, booth)
    assert.equal(snowy('summer'), 0, n);
  }
  // and none on the model's colour: in winter, what's in red is as much as in summer
  look('winter', 0);
  for (const n of RIDES) {
    const [w, b] = [bake(n, OPEN[0], RED), bake(n, OPEN[0], BLUE)];
    look('summer', 0);
    const [sw, sb] = [bake(n, OPEN[0], RED), bake(n, OPEN[0], BLUE)];
    look('winter', 0);
    const [win, sum] = [differ(w, b).diff, differ(sw, sb).diff];
    assert.ok(win >= sum * 0.97, `${n}: snow on its colour (${win} pixels in it in winter, ${sum} in summer)`);
  }
  plain();
});

// ---------- a run phase drawn as another ----------

test('park rides: a run phase a ride says is drawn as another (META.sameAs) is drawn the same, and baked once', () => {
  look('summer', 0);
  const same = RIDES.filter((n) => DRAWN[n].META.sameAs);
  assert.ok(same.includes('pirateship'), 'the pirate ship: its swing up drawn as its swing down');
  for (const n of same) {
    const M = DRAWN[n].META;
    const kept = new Set();
    for (let p = 0; p < M.run; p++) {
      const q = M.sameAs(p);
      kept.add(q);
      assert.ok(Number.isInteger(q) && q >= 0 && q < M.run, `${n}: phase ${p} drawn as ${q}`);
      assert.equal(M.sameAs(q), q, `${n}: ${q} is its own`);
      if (q !== p) assert.equal(differ(bake(n, { stage: 'open', state: 'run', phase: p }, RED), bake(n, { stage: 'open', state: 'run', phase: q }, RED), 0).diff, 0, `${n}: phase ${p} isn't drawn as ${q}`);
      const args = (phase) => ({ stage: 'open', state: 'run', phase, frame: `run${phase}` });
      assert.equal(keyOf(n, M, args(p), RED, 0, 2), keyOf(n, M, args(q), RED, 0, 2), `${n}: phase ${p} baked as ${q}`);
    }
    assert.ok(kept.size < M.run, `${n}: fewer bakes than phases`);
    if (n === 'pirateship') assert.equal(kept.size, 13, 'the ship: 13 of its 24');
    assert.notEqual(keyOf(n, M, { stage: 'open', state: 'loaded', phase: 0 }, RED, 0, 1), keyOf(n, M, { stage: 'open', state: 'run', phase: 0 }, RED, 0, 1));
  }
  plain();
});

// ---------- the teacups ----------

test('park rides: the teacups: its loop a third of a turn in 16 phases (each cup on to the next\'s place), its height its crane\'s', () => {
  const M = DRAWN.teacups.META;
  assert.equal(M.run, 16, 'sprites.json\'s 16, at its 8 a second');
  assert.equal(M.capacity, 6, 'three cups, two riders each');
  assert.ok(M.height <= 1.5, `low (${M.height}): only its crane stands taller than a tile`);
  // (the seam's held by the loop test: each cup's riders come back in the next cup's place, so they're alike)
  assert.equal(drawnOf('teacups', {}, DRAWN, 'fieldguide'), DRAWN.teacups, 'yours: drawn as soon as its kind is');
  assert.equal(drawnOf('teacups', { group: 'teacups' }, DRAWN, 'fieldguide'), DRAWN.teacups, 'a chat\'s: its arcade is drawn too');
});

test('park rides: the teacups\' bulbs round its skirt lit while built and awake, after dark only; never going up or asleep', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    DRAWN.teacups.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of OPEN) {
    assert.ok(glows(args, RED, 1) >= 10, `${args.state}: its bulbs lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, its bulbs off`);
  }
  assert.equal(glows({ stage: 'open', state: 'run', phase: 3 }, RED, 1), glows({ stage: 'open', state: 'idle' }, RED, 1), 'they stand still, as the skirt does');
  for (const args of STAGES(8)) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park rides: snow on the teacups\' floor and saucers in winter, never on the model\'s colour; none in summer', () => {
  const snowy = (season, band = RED) => {
    look(season, 0);
    const c = recorder();
    setModel(band);
    DRAWN.teacups.draw(c, { stage: 'open', state: 'idle', band, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snowy('winter') >= 5, 'snow on it in winter');
  assert.equal(snowy('summer'), 0);
  // its colour still shows under the snow: the floor's marks, the teapot, the cups
  look('winter', 0);
  const [r, b] = [RED, BLUE].map((c) => bake('teacups', { stage: 'open', state: 'idle', phase: 0 }, c));
  assert.ok(differ(r, b).share >= 0.2, `its colour in winter: ${(differ(r, b).share * 100).toFixed(0)}%`);
  plain();
});

// ---------- the swing ride ----------

test('park rides: the swing ride\'s loop turns it two chairs round in 8 phases, a seat for each of its 12 riders', () => {
  const M = DRAWN.swing.META;
  assert.equal(M.run, 8);
  assert.equal(M.capacity, 12);
  assert.equal(M.spin, 12);
  assert.equal(M.fps, META.swing.fps);
  // (its 8 phases twice in sprites.json's 16)
  assert.equal(frameArgs('swing', 'run13', META.swing, M).phase, 5);
  assert.deepEqual(frameArgs('swing', 'spin4', META.swing, M), { frame: 'spin4', stage: 'open', state: 'spin', phase: 4 });
  assert.equal(frameArgs('swing', 'spin40', META.swing, M).phase, M.spin - 1, 'past its spin-up\'s last: its last');
});

test('park rides: the swing ride spins up from loaded into its run, its chairs swinging out as it comes up to speed', () => {
  look('summer', 0);
  const { spin } = DRAWN.swing.META;
  const at = (state, phase = 0) => bake('swing', { stage: 'open', state, phase }, BLUE);
  const loaded = at('loaded');
  const ups = Array.from({ length: spin }, (_, p) => at('spin', p));
  const run0 = at('run', 0);
  const step = differ(run0, at('run', 1)).diff; // (a phase of its run, at speed)
  assert.ok(differ(loaded, ups[0]).diff <= step * 0.1, 'its first phase is loaded, still');
  // how far out its chairs reach: the widest it draws at their height, under the umbrella's rim and over the deck
  const reach = (state, phase = 0) => {
    const c = recorder();
    DRAWN.swing.draw(c, { stage: 'open', state, phase, band: BLUE, seed: 0 });
    return Math.max(...c.points.filter(([, y]) => y > -75 && y < -50).map(([x]) => Math.abs(x)));
  };
  const reaches = Array.from({ length: spin }, (_, p) => reach('spin', p));
  assert.ok(reach('run') > reach('loaded') + 10, `running, its chairs fly out (${reach('loaded').toFixed(1)} to ${reach('run').toFixed(1)}px)`);
  assert.equal(reaches[0], reach('loaded'), 'its spin-up starts with them hanging');
  for (let p = 1; p < spin; p++) assert.ok(reaches[p] >= reaches[p - 1] - 1, `they swing out as it speeds up (phase ${p}: ${reaches.map((r) => r.toFixed(0))})`);
  assert.ok(reach('run') - reaches[spin - 1] < (reach('run') - reaches[0]) * 0.2, 'by its last, nearly all the way');
  const last = differ(ups[spin - 1], run0).diff;
  assert.ok(last <= step * 1.5, `its last runs on into the run's first (${last} pixels, a run's phase ${step})`);
  // (each phase moves it, more as it comes up to speed)
  const moves = ups.slice(1).map((u, p) => differ(ups[p], u).diff);
  assert.ok(moves.every((d) => d > 0), 'every phase moves it');
  assert.ok(moves[0] < moves[moves.length - 1], `it starts slow (${moves[0]} pixels) and comes up to speed (${moves[moves.length - 1]})`);
  plain();
});

test('park rides: a drawn ride with a spin-up starts its run with it, under Field guide only; a ride without one runs as it did', () => {
  const swing = { kind: 'swing', fps: META.swing.fps, run: META.swing.run };
  setArt('fieldguide');
  try {
    assert.equal(spinFrame(swing, 0), 'spin0');
    assert.equal(spinFrame(swing, 11.5 / swing.fps), 'spin11');
    assert.equal(spinFrame(swing, 12 / swing.fps), 'run0', 'its spin-up\'s last runs on into the run\'s first');
    assert.equal(spinFrame(swing, 31 / swing.fps), 'run3', 'round sprites.json\'s run');
    assert.equal(spinFrame({ kind: 'ferris', fps: 6, run: 32 }, 0), null, 'the wheel has none');
  } finally {
    setArt('blender');
  }
  assert.equal(spinFrame(swing, 0), null, 'Blender\'s strip has none');
});

test('park rides: a spin-up\'s phase not baked yet stands in with the nearest baked, or its loaded, never a blank', () => {
  const was = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = Raster;
  const calls = [];
  const mod = { META: DRAWN.swing.META, draw: (ctx, o) => { calls.push(o); DRAWN.swing.draw(ctx, o); } };
  const map = () => { const c = recorder(); c.setTransform(1, 0, 0, 1, 0, 0); return c; };
  const spin = (phase) => ({ frame: `spin${phase}`, stage: 'open', state: 'spin', phase });
  try {
    look('summer', 0);
    clearBaked(-1); // (out of time this frame, every frame, with nothing baked)
    stampBaked(map(), mod, 'swing', { frame: 'loaded', stage: 'open', state: 'loaded', phase: 0 }, 0, 0, RED);
    assert.equal(calls.length, 1, 'with nothing to stand in, baked anyway');
    const s = map();
    assert.equal(stampBaked(s, mod, 'swing', spin(4), 0, 0, RED), true);
    assert.equal(calls.length, 1, 'its loaded stood in');
    assert.equal(s.images.length, 1, 'laid down, not a blank');
    clearBaked(-1);
    stampBaked(map(), mod, 'swing', spin(6), 0, 0, RED);
    stampBaked(map(), mod, 'swing', { frame: 'loaded', stage: 'open', state: 'loaded', phase: 0 }, 0, 0, RED);
    assert.equal(calls.length, 3);
    stampBaked(map(), mod, 'swing', spin(4), 0, 0, RED);
    assert.equal(calls.length, 3, 'the nearest phase of its spin-up stood in');
  } finally {
    globalThis.OffscreenCanvas = was;
    clearBaked();
    plain();
  }
});

test('park rides: the swing ride lit while built and awake, after dark only: its rim\'s bulbs and its top\'s; never going up or asleep', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    DRAWN.swing.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights().length;
  };
  for (const args of [...OPEN, { stage: 'open', state: 'spin', phase: 5 }]) {
    assert.ok(glows(args, RED, 1) >= 6, `${args.state}: its bulbs lit at night`);
    assert.equal(glows(args, RED, 0), 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1), 0, `${args.state}: asleep, its bulbs off`);
  }
  for (const args of STAGES(8)) assert.equal(glows(args, RED, 1), 0, `stage ${args.stage}: off while it's going up`);
  plain();
});

test('park rides: snow on the swing ride\'s deck, apron and booth in winter, never on the model\'s colour; none in summer', () => {
  const snowy = (season) => {
    look(season, 0);
    const c = recorder();
    setModel(RED);
    DRAWN.swing.draw(c, { stage: 'open', state: 'loaded', band: RED, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase()).filter((f) => f === PALETTE.swap.winter.snow).length;
  };
  assert.ok(snowy('winter') >= 3, 'snow on it in winter');
  assert.equal(snowy('summer'), 0);
  plain();
});

// ---------- which wheel is drawn ----------

test('park rides: your own pirate ship is drawn under Field guide, and a chat\'s, its arcade drawn', () => {
  assert.equal(drawnOf('pirateship', {}, DRAWN, 'fieldguide'), DRAWN.pirateship);
  for (const part of ['pirateship', 'stall', 'trim', 'arch']) {
    const kind = part === 'stall' ? 'games' : undefined;
    assert.equal(drawnOf(part, { group: 'pirateship', kind }, DRAWN, 'fieldguide'), DRAWN[part], `a chat's ${part}`);
    assert.equal(drawnOf(part, { group: 'pirateship', kind }, DRAWN, 'blender'), null, `${part}: under Blender renders, the strip`);
  }
  assert.equal(DRAWN.pirateship.META.run, 24, 'one swing there and back, as the Blender strip\'s');
  assert.equal(DRAWN.pirateship.META.capacity, 12);
});

test('park rides: your own wheel is drawn under Field guide; a chat\'s once its whole group is (the arcade is)', () => {
  assert.equal(drawnOf('ferris', {}, DRAWN, 'fieldguide'), DRAWN.ferris, 'yours: as soon as its kind is drawn');
  assert.equal(drawnOf('ferris', { group: 'ferris' }, DRAWN, 'fieldguide'), DRAWN.ferris, 'a chat\'s: its arcade is drawn too');
  assert.equal(drawnOf('ferris', {}, DRAWN, 'blender'), null);
  // with its arcade not all drawn (no arch, say), the chat's group stays Blender
  const { arch, ...noArch } = DRAWN;
  assert.ok(arch);
  assert.equal(drawnOf('ferris', { group: 'ferris' }, noArch, 'fieldguide'), null);
  // drawn, its box is its footprint and its height over it (where the bubble floats)
  setArt('fieldguide');
  try {
    look('summer', 0);
    const box = drawDrawn(recorder(), DRAWN.ferris, { stage: 'open', state: 'idle', phase: 0 }, 100, 200, '#f2ead8');
    assert.equal(box.x1 - box.x0, 3 * 64);
    assert.equal(box.y1, 200 + 48);
    assert.equal(box.y0, 200 - 48 - DRAWN.ferris.META.height * 32);
  } finally {
    setArt('blender');
    plain();
  }
});

// ---------- the bake cache ----------

test('park rides: baked by the contract\'s key: never which chat, so every chat\'s wheel in a colour is one bake', () => {
  const M = DRAWN.ferris.META;
  const args = { stage: 'open', state: 'run', phase: 3, frame: 'run3' };
  assert.equal(keyOf('ferris', M, args, RED, 0.3, 1), keyOf('ferris', M, args, RED, 0.9, 1), 'seed isn\'t in it');
  for (const other of [{ ...args, phase: 4 }, { ...args, state: 'loaded' }, { ...args, stage: 7 }]) assert.notEqual(keyOf('ferris', M, other, RED, 0, 1), keyOf('ferris', M, args, RED, 0, 1));
  assert.notEqual(keyOf('ferris', M, args, BLUE, 0, 1), keyOf('ferris', M, args, RED, 0, 1));
  assert.notEqual(keyOf('ferris', M, args, RED, 0, 2), keyOf('ferris', M, args, RED, 0, 1));
  const stall = { kind: 'stall' };
  assert.notEqual(keyOf('stall', stall, { kind: 'icecream', stage: 2, facing: 1 }, RED, 0, 1), keyOf('stall', stall, { kind: 'icecream', stage: 2, facing: 2 }, RED, 0, 1), 'a stall\'s facing');
  assert.notEqual(keyOf('stall', stall, { kind: 'hotdog', stage: 2, facing: 1 }, RED, 0, 1), keyOf('stall', stall, { kind: 'icecream', stage: 2, facing: 1 }, RED, 0, 1), 'and its kind');
});

test('park rides: stamped from the bake, cut to what it drew; out of time, the nearest phase baked stands in, or idle, never a blank', () => {
  const was = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = Raster;
  const calls = [];
  const mod = { META: DRAWN.ferris.META, draw: (ctx, o) => { calls.push(o); DRAWN.ferris.draw(ctx, o); } };
  const map = () => { const c = recorder(); c.setTransform(1, 0, 0, 1, 0, 0); return c; };
  const run = (phase) => ({ frame: `run${phase}`, stage: 'open', state: 'run', phase });
  try {
    look('summer', 0);
    clearBaked(1e9);
    const a = map();
    assert.equal(stampBaked(a, mod, 'ferris', run(3), 50, 60, RED, 1, 0.42), true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].seed, 0, 'an attraction drawn with seed 0');
    assert.equal(a.images.length, 1);
    const [l, u, r, d] = boxOf(mod.META);
    assert.ok(baked().bytes < (l + r) * (u + d) * 4 * 0.8, `cut down to what it drew (${baked().bytes} bytes)`);
    stampBaked(map(), mod, 'ferris', run(3), 50, 60, RED, 1, 0.77);
    assert.equal(calls.length, 1, 'another chat\'s wheel in red: the same bake');
    // out of time this frame: the nearest phase that's baked stands in
    clearBaked(-1);
    stampBaked(map(), mod, 'ferris', run(3), 0, 0, RED);
    assert.equal(calls.length, 2, 'with nothing to stand in, baked anyway');
    assert.equal(baked().forced, 1);
    const s = map();
    assert.equal(stampBaked(s, mod, 'ferris', run(5), 0, 0, RED), true);
    assert.equal(calls.length, 2, 'phase 5 not baked: phase 3 stands in');
    assert.equal(baked().stood, 1);
    assert.equal(s.images.length, 1, 'laid down, not a blank');
    stampBaked(map(), mod, 'ferris', run(14), 0, 0, RED); // (round the loop: 3 is nearer 14 than any other baked)
    assert.equal(calls.length, 2);
    // loaded, out of time, stands in its idle, once that's baked
    stampBaked(map(), mod, 'ferris', { frame: 'idle', stage: 'open', state: 'idle', phase: 0 }, 0, 0, RED);
    assert.equal(calls.length, 3);
    stampBaked(map(), mod, 'ferris', { frame: 'loaded', stage: 'open', state: 'loaded', phase: 0 }, 0, 0, RED);
    assert.equal(calls.length, 3, 'idle stood in for loaded');
    // a colour with nothing baked: baked anyway
    stampBaked(map(), mod, 'ferris', run(5), 0, 0, BLUE);
    assert.equal(calls.length, 4);
    // at night: another look, its glows drawn over the stamp
    look('summer', 1);
    clearBaked(1e9);
    const n = map();
    stampBaked(n, mod, 'ferris', { frame: 'idle', stage: 'open', state: 'idle', phase: 0 }, 0, 0, RED);
    assert.ok(n.points.length >= 16, 'its bulbs\' glows drawn over it');
    assert.equal(takeLights().length, 0, 'none left over');
  } finally {
    globalThis.OffscreenCanvas = was;
    clearBaked();
    plain();
  }
});

test('park rides: the cache keeps under its cap, least recently used dropped first', () => {
  const was = globalThis.OffscreenCanvas;
  // (a canvas of the size asked, painted all over, so a bake is its whole box)
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return recorder(); } };
  try {
    look('summer', 0);
    clearBaked(1e9);
    const mod = { META: DRAWN.ferris.META, draw() {} };
    const z = recorder(); z.setTransform(4, 0, 0, 4, 0, 0); // (zoom 4: big bakes)
    for (let p = 0; p < 200; p++) stampBaked(z, mod, 'ferris', { stage: 'open', state: 'run', phase: p, frame: `run${p}` }, 0, 0, RED);
    assert.ok(baked().bytes <= CAP, `${baked().bytes} bytes kept`);
    assert.ok(baked().n < 200, 'some dropped');
    const kept = baked().n;
    stampBaked(z, mod, 'ferris', { stage: 'open', state: 'run', phase: 199, frame: 'run199' }, 0, 0, RED);
    assert.equal(baked().made, 200, 'the last used is still kept');
    assert.equal(baked().n, kept);
  } finally {
    globalThis.OffscreenCanvas = was;
    clearBaked();
    plain();
  }
});

// ---------- the carousel ----------

test('park rides: the carousel\'s bulbs (its rim\'s, and its top\'s) lit while built and awake, after dark; chasing while it runs', () => {
  const glows = (args, band, dark) => {
    look('summer', dark);
    takeLights();
    DRAWN.carousel.draw(recorder(), { ...args, band, seed: 0 });
    return takeLights();
  };
  const standing = glows({ stage: 'open', state: 'idle' }, RED, 1).length;
  assert.ok(standing >= 8, `standing: its near bulbs and its top's lit (${standing})`);
  assert.equal(glows({ stage: 'open', state: 'loaded' }, RED, 1).length, standing, 'loaded: the same');
  for (const args of OPEN) {
    assert.equal(glows(args, RED, 0).length, 0, `${args.state}: no glow by day`);
    assert.equal(glows(args, SLEEP_GREY, 1).length, 0, `${args.state}: asleep, its bulbs off`);
  }
  for (const args of STAGES(8)) assert.equal(glows(args, RED, 1).length, 0, `stage ${args.stage}: off while it's going up`);
  const { run } = DRAWN.carousel.META;
  for (let phase = 0; phase < run; phase++) {
    const n = glows({ stage: 'open', state: 'run', phase }, RED, 1).length;
    assert.ok(n > 2 && n < standing, `running, phase ${phase}: two on, two off (${n} of ${standing})`);
  }
  // (the chase is seamless too: phase run's glows are phase 0's)
  const at = (phase) => glows({ stage: 'open', state: 'run', phase }, RED, 1).map((l) => `${l.x.toFixed(2)},${l.y.toFixed(2)}`).sort();
  assert.deepEqual(at(run), at(0));
  plain();
});

test('park rides: snow on the carousel\'s white gores and its apron in winter, never on the model\'s colour; none in summer', () => {
  const fills = (season, band) => {
    look(season, 0);
    const c = recorder();
    setModel(band);
    DRAWN.carousel.draw(c, { stage: 'open', state: 'idle', band, seed: 0 });
    setModel(null);
    return c.fills.map((f) => String(f).toLowerCase());
  };
  const snow = PALETTE.swap.winter.snow;
  const winter = fills('winter', RED);
  assert.ok(winter.filter((f) => f === snow).length >= 8, 'snow on it in winter: the canopy\'s white gores, the apron');
  assert.equal(fills('summer', RED).filter((f) => f === snow).length, 0);
  // in a model's colour the same as its stripes' white, the canopy is all the model's colour: none lies on its gores (nor the booth)
  const caps = winter.filter((f) => f === snow).length;
  const allModel = fills('winter', '#f4efe4').filter((f) => f === snow).length;
  assert.ok(caps - allModel >= 8, `its 8 white gores capped (${caps} caps; ${allModel} with the canopy all its colour)`);
  plain();
});

test('park rides: the carousel turns two horses round a loop; its riders sit astride, one a horse, the same in every phase', () => {
  const M = DRAWN.carousel.META;
  assert.equal(M.run, 16);
  assert.equal(M.capacity, 8);
  assert.ok(M.height <= 3.6);
  // a chat's carousel is drawn with its arcade; your own as soon as it's drawn
  assert.equal(drawnOf('carousel', {}, DRAWN, 'fieldguide'), DRAWN.carousel);
  assert.equal(drawnOf('carousel', { group: 'carousel' }, DRAWN, 'fieldguide'), DRAWN.carousel);
  assert.equal(drawnOf('carousel', { group: 'carousel' }, DRAWN, 'blender'), null);
  assert.equal(frameArgs('carousel', 'run9', META.carousel, M).phase, 9);
});
