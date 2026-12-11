// Park's wall, gate and railway drawn in Field guide (PARK.md: Scenery's contract, The railway, The gate, The
// wall): the boundary (its brick walls, railings and piers), the gate, the station and the train, each its own module
// in drawn/ held to scenery's contract and drawn one subject at a time under Field guide; the station turned to the
// side of the line it's on; the train's riders the shared Figure, two to a carriage, filled as the park says; the gate
// lit after dark as its -lit strip was (and nothing else of theirs, as they had none); snow on them only in winter,
// the gate's tubs in the season's greens. What they look like is checked in a real browser.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import { drawnOf, frameArgs, NAMES } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { riderCount } from '../public/themes/park/js/drawn/riders.js';
import { setSeasonNow, SEASONS } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';
import { SCENERY } from '../public/themes/park/js/items.js';
import { iso } from '../public/draw.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const GROUP = ['boundary', 'gate', 'station', 'train'];

// a canvas that draws nothing, keeps each fill's colour and every point it's given (where it lands, after the
// translates it's under)
const recorder = () => {
  const o = { fills: [], points: [], m: [1, 0, 1, 0], stack: [], globalAlpha: 1 };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    translate: (x, y) => { o.m[1] += o.m[0] * x; o.m[3] += o.m[2] * y; },
    scale: (a, b) => { o.m[0] *= a; o.m[2] *= b; },
    moveTo: at, lineTo: at,
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    fill: () => o.fills.push(o.fillStyle),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, {
    get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** What drawing subject name's frame leaves on a recorder, as the look is now. */
const drawn = (name, frame, more = {}) => {
  const c = recorder();
  const mod = DRAWN[name];
  mod.draw(c, { ...frameArgs(name, frame, META[name], mod.META), ...more });
  return c;
};
const look = (season, dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const plain = () => { setDarkness(0); setSnow(null); takeLights(); riderCount(); };
const key = (c) => String(c).toLowerCase();
const has = (c, cs) => c.fills.map(key).some((f) => cs.map(key).includes(f));

test('park railway drawn: the wall, the gate, the station and the train each have a module, to scenery\'s contract', () => {
  for (const n of GROUP) {
    const M = DRAWN[n]?.META;
    assert.ok(M, `${n}: not in drawn/index.js`);
    assert.equal(M.kind, 'scenery', n);
    assert.deepEqual([...M.frames].sort(), [...META[n].frames].sort(), `${n}: its frames, its strip's`);
    assert.ok(NAMES.includes(n) || Object.values(SCENERY).some((s) => s.sprite === n), `${n}: a name the park draws by`);
    // under Field guide drawn on its own, as soon as it has a drawing; under Blender, its strip
    assert.equal(drawnOf(n, {}, DRAWN, 'fieldguide'), DRAWN[n], n);
    assert.equal(drawnOf(n, {}, DRAWN, 'blender'), null, n);
  }
  assert.equal(DRAWN.station.META.size, SCENERY.station.size, 'the station: 2 squares a side, as you build it');
  assert.equal(DRAWN.gate.META.size, 3, 'the gate: 3 across');
});

test('park railway drawn: the station turns to the side of the line it\'s on, each side its own way', () => {
  look('summer');
  for (const s of [0, 1, 2, 3]) assert.deepEqual(frameArgs('station', `station${s}`, META.station, DRAWN.station.META), { frame: `station${s}`, facing: s });
  const ways = [0, 1, 2, 3].map((s) => JSON.stringify(drawn('station', `station${s}`).points));
  assert.equal(new Set(ways).size, 4);
  plain();
});

test('park railway drawn: the train\'s riders are Figures, sat two to a carriage, filled as the park says', () => {
  look('summer');
  riderCount();
  for (const d of [0, 1, 2, 3]) {
    for (const [k, n] of [['car', 2], ['carhalf', 1], ['carempty', 0], ['engine', 0]]) {
      drawn('train', `${k}${d}`);
      assert.equal(riderCount(), n, `${k}${d}`);
    }
  }
  // each carriage its own riders (the draw's seed: its place in the train); the same carriage the same, every time
  const shirts = (seed) => drawn('train', 'car0', { seed }).fills.map(key).join();
  assert.equal(shirts(1), shirts(1));
  assert.notEqual(shirts(1), shirts(2));
  // and each way the line runs drawn its own way
  assert.equal(new Set([0, 1, 2, 3].map((d) => JSON.stringify(drawn('train', `engine${d}`).points))).size, 4);
  plain();
});

test('park railway drawn: a run of wall is a tile long, half a square either way of its middle, so a run joins up', () => {
  look('summer');
  for (const [frame, along] of [['wall0', 0], ['wall1', 1], ['rail0', 0], ['rail1', 1]]) {
    const xs = drawn('boundary', frame).points.map(([x]) => x);
    const [a, b] = [iso(...(along ? [0, -0.5] : [-0.5, 0])), iso(...(along ? [0, 0.5] : [0.5, 0]))];
    const [lo, hi] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
    // (its faces end where the tile does; only a coping's lip or a cap's line reaches a little past)
    assert.ok(Math.min(...xs) >= lo - 4 && Math.max(...xs) <= hi + 4, `${frame}: ${Math.min(...xs)}..${Math.max(...xs)} in ${lo}..${hi}`);
    assert.ok(Math.min(...xs) <= lo + 0.5 && Math.max(...xs) >= hi - 0.5, `${frame}: runs the tile's length`);
  }
  plain();
});

test('park railway drawn: the gate lights after dark (its bulbs chasing, its windows and lamps), by day none; the rest never', () => {
  look('summer', 0);
  takeLights();
  for (const f of DRAWN.gate.META.frames) drawn('gate', f);
  assert.equal(takeLights().length, 0, 'no glow by day');
  look('summer', 1);
  const a = drawn('gate', 'gate0');
  const glowA = takeLights();
  assert.ok(glowA.length >= 4, 'its lamps, its ticket windows and its bulbs');
  drawn('gate', 'gate1');
  const glowB = takeLights();
  assert.notDeepEqual(glowA.map((l) => [l.x, l.y]), glowB.map((l) => [l.x, l.y]), 'its bulbs chase round, frame to frame');
  assert.ok(has(a, ['#fff0c2']), 'its glass lit, undimmed');
  for (const n of ['boundary', 'station', 'train']) {
    for (const f of DRAWN[n].META.frames) drawn(n, f);
    assert.equal(takeLights().length, 0, `${n}: nothing lit (its strip had no -lit)`);
  }
  plain();
});

test('park railway drawn: snow on them only in winter; the gate\'s tubs in the season\'s greens', () => {
  const snow = [PALETTE.swap.winter.snow];
  for (const season of SEASONS) {
    look(season);
    for (const n of GROUP) {
      for (const f of DRAWN[n].META.frames) {
        const c = drawn(n, f);
        if (season === 'winter') assert.ok(has(c, snow), `${n} ${f}: snow on it in winter`);
        else assert.ok(!has(c, snow), `${n} ${f}: no snow in ${season}`);
      }
    }
  }
  look('summer');
  assert.ok(has(drawn('gate', 'gate0'), PALETTE.swap.summer.leaf), 'its tubs green in summer');
  look('autumn');
  assert.ok(has(drawn('gate', 'gate0'), PALETTE.swap.autumn.leaf), 'and turning in autumn');
  plain();
});
