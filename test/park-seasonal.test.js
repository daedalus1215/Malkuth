// Park's seasonal scenery drawn in Field guide (PARK.md: Scenery's contract): the square's yule tree, its lights
// twinkling and lit after dark, and the fireworks stand, the shows' rockets going up from its mouths. Each its own
// module in drawn/, held to scenery's contract (test/park-scenery.test.js holds every drawn piece of scenery to its box
// and its frames). What they look like is checked in a real browser.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import { setArt, drawnOf, frameArgs } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { BULBS, STAR, bulbOn } from '../public/themes/park/js/drawn/yuletree.js';
import { MOUTH } from '../public/themes/park/js/drawn/fireworks.js';
import { sprite } from '../public/themes/park/js/sprites.js';
import { setSeasonNow } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));

// a canvas that draws nothing, and keeps each fill's colour and every point it's given, where it lands
const recorder = () => {
  const o = { fills: [], points: [], m: [1, 0, 1, 0], stack: [], globalAlpha: 1 };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    translate: (x, y) => { o.m[1] += o.m[0] * x; o.m[3] += o.m[2] * y; },
    scale: (a, b) => { o.m[0] *= a; o.m[2] *= b; },
    getTransform: () => ({ a: o.m[0], b: 0, c: 0, d: o.m[2], e: o.m[1], f: o.m[3] }),
    moveTo: at, lineTo: at,
    quadraticCurveTo: (cx, cy, x, y) => at(x, y),
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    fillRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fill: () => o.fills.push(String(o.fillStyle).toLowerCase()),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, {
    get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
const drawn = (name, frame) => {
  const c = recorder();
  DRAWN[name].draw(c, frameArgs(name, frame, META[name], DRAWN[name].META));
  return c;
};
const look = (season, dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const done = () => { takeLights(); setDarkness(0); setSnow(null); setSeasonNow('summer'); };

test('park seasonal: the yule tree and the fireworks stand have their modules, drawn under Field guide only', () => {
  for (const n of ['yuletree', 'fireworks']) {
    assert.equal(DRAWN[n]?.META?.kind, 'scenery', `${n}: in drawn/index.js, as scenery`);
    assert.deepEqual(DRAWN[n].META.frames, META[n].frames, `${n}: its strip's frames`);
    assert.equal(drawnOf(n, {}, DRAWN, 'fieldguide'), DRAWN[n]);
    assert.equal(drawnOf(n, {}, DRAWN, 'blender'), null);
  }
  assert.equal(DRAWN.yuletree.META.size, 2, 'the yule tree stands in the square\'s fountain, its footprint the fountain\'s');
});

test('park seasonal: the yule tree\'s bulbs and star light after dark, each glow recorded; by day none', () => {
  look('winter', 0);
  takeLights();
  drawn('yuletree', 'lit0');
  assert.equal(takeLights().length, 0, 'no glow by day');
  look('winter', 1);
  const night = drawn('yuletree', 'lit0');
  const lights = takeLights();
  for (const c of BULBS) assert.ok(night.fills.includes(c), `a ${c} bulb lit, its own colour`);
  assert.ok(night.fills.includes(STAR), 'the star lit');
  assert.ok(lights.length >= 15, `a glow for each bulb that's on, and the star's (${lights.length})`);
  const top = Math.min(...lights.map((l) => l.y));
  assert.ok(top < -80, 'the star\'s glow at the tip');
  done();
});

test('park seasonal: the yule tree twinkles: a different quarter of its bulbs dark each frame', () => {
  for (let n = 0; n < 40; n++) {
    const on = [0, 1, 2, 3].filter((f) => bulbOn(n, f));
    assert.equal(on.length, 3, `bulb ${n} dark one frame in four`);
  }
  for (let f = 0; f < 4; f++) {
    const dark = Array.from({ length: 40 }, (_, n) => !bulbOn(n, f)).filter(Boolean).length;
    assert.equal(dark, 10, `frame ${f}: a quarter dark`);
  }
  look('winter', 1);
  const glows = [0, 1, 2, 3].map((f) => { drawn('yuletree', `lit${f}`); return takeLights().map((l) => `${l.x},${l.y}`).join(' '); });
  assert.equal(new Set(glows).size, 4, 'each frame lit its own way');
  done();
});

test('park seasonal: snow on both in winter, never in summer', () => {
  const snow = PALETTE.swap.winter.snow;
  look('summer');
  for (const n of ['yuletree', 'fireworks']) assert.ok(!drawn(n, META[n].frames[0]).fills.includes(snow), `${n}: no snow in summer`);
  look('winter');
  for (const n of ['yuletree', 'fireworks']) assert.ok(drawn(n, META[n].frames[0]).fills.includes(snow), `${n}: snow in winter`);
  // the tree in the needles' winter greens
  assert.ok(PALETTE.swap.winter.needle.some((c) => drawn('yuletree', 'lit0').fills.includes(c)), 'its needles in the season\'s swap');
  done();
});

test('park seasonal: the fireworks stand\'s tallest mouth is where a show\'s rockets go up from', () => {
  look('summer');
  const c = drawn('fireworks', 'fireworks');
  const top = Math.min(...c.points.map(([, y]) => y));
  assert.ok(top <= -MOUTH && top > -MOUTH - 6, `its top (${top.toFixed(1)}) at its mouth, ${MOUTH} up`);
  const src = fs.readFileSync(new URL('../public/themes/park/js/fireworks.js', import.meta.url), 'utf8');
  assert.match(src, /from: \[fx, fy - MOUTH\]/, 'a show\'s rockets leave from it');
  done();
});

test('park seasonal: sprite() draws the yule tree\'s frame by number (as the square does), its box up to the star', () => {
  setArt('fieldguide');
  try {
    look('winter', 1);
    const frames = [0, 1].map((i) => { const c = recorder(); const box = sprite(c, 'yuletree', i, 100, 200); takeLights(); return { c, box }; });
    for (const { box } of frames) assert.ok(box && box.y0 < 200 - 84 && box.x0 < 100 - 32 && box.x1 > 100 + 32, JSON.stringify(box));
  } finally {
    setArt('blender');
    done();
  }
});
