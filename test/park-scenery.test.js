// Park's scenery drawn in Field guide (PARK.md: Scenery's contract): the planting and street furniture (tree,
// bush, hedge, garden, picnic lawn, bench, lamp), each its own module in drawn/ held to scenery's contract, drawn one
// subject at a time under Field guide; greenery in the season's swap, snow in winter, the lamp lit after dark; and the
// bake they're stamped from. What they look like is checked in a real browser (tools/profile/scenery.mjs times them).
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { setDarkness, setTint, takeLights } from '../public/fieldguide/dim.js';
import { setSnow } from '../public/fieldguide/snow.js';
import { setArt, drawnOf, frameArgs, drawDrawn } from '../public/themes/park/js/art.js';
import { DRAWN } from '../public/themes/park/js/drawn/index.js';
import { SCENERY, TURNS } from '../public/themes/park/js/items.js';
import { sprite } from '../public/themes/park/js/sprites.js';
import { setSeasonNow, SEASONS } from '../public/themes/park/js/seasons.js';
import { PALETTE, snowIn } from '../public/themes/park/js/palette.js';
import { NIGHT_TINT, DUSK_TINT } from '../public/themes/park/js/night.js';
import { boxOf, stampBaked, clearBaked, baked, LOOKS } from '../public/themes/park/js/bake.js';

const META = JSON.parse(fs.readFileSync(new URL('../public/themes/park/sprites.json', import.meta.url), 'utf8'));
const PLANTING = ['tree', 'bush', 'hedge', 'garden', 'picnic', 'bench', 'lamp'];
const SCENERY_DRAWN = Object.keys(DRAWN).filter((n) => DRAWN[n].META?.kind === 'scenery');

// a canvas that draws nothing, keeps each fill's and stroke's colour, and every point it's given (where it lands, after
// the translates and scales it's under), for what's drawn to be held to its box
const recorder = () => {
  const o = { fills: [], strokes: [], points: [], images: [], m: [1, 0, 1, 0], stack: [], globalAlpha: 1 };
  const at = (x, y) => o.points.push([o.m[0] * x + o.m[1], o.m[2] * y + o.m[3]]);
  const fns = {
    save: () => o.stack.push([...o.m]),
    restore: () => { o.m = o.stack.pop() || [1, 0, 1, 0]; },
    translate: (x, y) => { o.m[1] += o.m[0] * x; o.m[3] += o.m[2] * y; },
    scale: (a, b) => { o.m[0] *= a; o.m[2] *= b; },
    setTransform: (a, b, c, d, e, f) => { o.m = [a, e, d, f]; },
    getTransform: () => ({ a: o.m[0], b: 0, c: 0, d: o.m[2], e: o.m[1], f: o.m[3] }),
    moveTo: at, lineTo: at,
    quadraticCurveTo: (cx, cy, x, y) => at(x, y),
    ellipse: (x, y, rx, ry) => { at(x - rx, y - ry); at(x + rx, y + ry); },
    arc: (x, y, r) => { at(x - r, y - r); at(x + r, y + r); },
    rect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    roundRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fillRect: (x, y, w, h) => { at(x, y); at(x + w, y + h); },
    fill: () => o.fills.push(o.fillStyle),
    stroke: () => o.strokes.push(o.strokeStyle),
    drawImage: (img, ...a) => o.images.push([img, ...a]),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(o, {
    get: (t, k) => (k in fns ? fns[k] : k in t ? t[k] : () => {}),
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** What drawing module name's frame leaves on a recorder, as the look is now. */
const drawn = (name, frame, more = {}) => {
  const c = recorder();
  const mod = DRAWN[name];
  mod.draw(c, { ...frameArgs(name, frame, META[name], mod.META), ...more });
  return c;
};
/** The look: season, how dark (0 day, 1 night), and the snow as the park sets it for the season (frameNight). */
const look = (season, dark = 0) => {
  setSeasonNow(season);
  setTint(NIGHT_TINT, DUSK_TINT);
  setDarkness(dark, 0);
  setSnow(snowIn(season));
};
const key = (c) => String(c).toLowerCase();

test('park scenery: each of the planting and street furniture has its module, listed in drawn/index.js', () => {
  for (const n of PLANTING) {
    assert.ok(DRAWN[n], `${n}: not in drawn/index.js`);
    assert.equal(typeof DRAWN[n].draw, 'function', `${n}: no draw`);
    assert.equal(DRAWN[n].META?.kind, 'scenery', `${n}: META.kind`);
  }
});

test('park scenery: each module keeps scenery\'s contract (its frames as its strip\'s, its footprint and facing as scenery has them)', () => {
  for (const n of SCENERY_DRAWN) {
    const M = DRAWN[n].META;
    assert.ok(M.height > 0 && M.height <= 3.6, `${n}: height ${M.height}`);
    // every frame the park asks for, drawn: its Blender strip's frames, no more and no fewer
    assert.deepEqual([...M.frames].sort(), [...META[n].frames].sort(), `${n}: META.frames`);
    // its footprint as what you build of it has it
    for (const sc of Object.values(SCENERY)) if (sc.sprite === n) assert.equal(M.size ?? 1, sc.size ?? 1, `${n}: size`);
    // and no ride's or stall's fields
    for (const f of ['run', 'capacity', 'entrance', 'exit', 'board_secs', 'kinds']) assert.equal(M[f], undefined, `${n}: ${f}`);
  }
  assert.equal(DRAWN.bench.META.facings, 4, 'a bench turns a quarter at a time');
  assert.ok(TURNS.has('bench'));
  assert.equal(DRAWN.hedge.META.facings, 2, 'a hedge runs along x or along y');
  assert.deepEqual(frameArgs('bench', 'bench3', META.bench, DRAWN.bench.META), { frame: 'bench3', facing: 3 });
  assert.deepEqual(frameArgs('hedge', 'hedge1', META.hedge, DRAWN.hedge.META), { frame: 'hedge1', facing: 1 });
  assert.deepEqual(frameArgs('tree', 'pine', META.tree, DRAWN.tree.META), { frame: 'pine' }, 'one that doesn\'t turn has no facing');
  assert.deepEqual(frameArgs('lake', 'lake12', META.lake, DRAWN.lake.META), { frame: 'lake12' }, 'nor does the lake');
});

test('park scenery: under Field guide each is drawn on its own, as soon as it has a drawing; under Blender, none', () => {
  for (const n of PLANTING) {
    assert.equal(drawnOf(n, {}, DRAWN, 'fieldguide'), DRAWN[n], n);
    assert.equal(drawnOf(n, {}, DRAWN, 'blender'), null, n);
  }
  // one subject at a time: with only the tree drawn, the tree's drawing, the bandstand its Blender strip
  assert.equal(drawnOf('tree', {}, { tree: DRAWN.tree }, 'fieldguide'), DRAWN.tree);
  assert.equal(drawnOf('bandstand', {}, { tree: DRAWN.tree }, 'fieldguide'), null);
  setArt('fieldguide');
  try {
    look('summer');
    // sprite() draws the drawing (the bench, turned as its frame says) and gives its box
    const boxes = [0, 1, 2, 3].map((f) => { const c = recorder(); const b = sprite(c, 'bench', `bench${f}`, 100, 200); return [b, JSON.stringify(c.points)]; });
    for (const [b] of boxes) assert.ok(b && b.x0 < 100 && b.x1 > 100 && b.y0 < 200 && b.y1 > 200, JSON.stringify(b));
    assert.equal(new Set(boxes.map(([, p]) => p)).size, 4, 'each way round drawn its own way');
  } finally {
    setArt('blender');
    setSnow(null);
  }
});

test('park scenery: everything each draws is inside its bake\'s box, in every season, by day and at night', () => {
  for (const n of SCENERY_DRAWN) {
    const [l, u, r, d] = boxOf(DRAWN[n].META);
    for (const season of SEASONS) {
      for (const dark of [0, 1]) {
        look(season, dark);
        for (const frame of DRAWN[n].META.frames) {
          const c = drawn(n, frame);
          assert.ok(c.points.length, `${n} ${frame}: nothing drawn`);
          for (const [x, y] of c.points) assert.ok(x >= -l && x <= r && y >= -u && y <= d, `${n} ${frame} ${season}: (${x.toFixed(1)}, ${y.toFixed(1)}) out of [${-l}, ${-u}, ${r}, ${d}]`);
        }
      }
    }
  }
  takeLights();
  setDarkness(0);
  setSnow(null);
});

test('park scenery: greenery takes the season\'s swap; snow lies only in winter', () => {
  const has = (c, cs) => c.fills.map(key).some((f) => cs.map(key).includes(f));
  look('autumn');
  assert.ok(has(drawn('tree', 'oak'), PALETTE.swap.autumn.leaf), 'an oak turns in autumn');
  assert.ok(!has(drawn('tree', 'oak'), PALETTE.swap.summer.leaf.filter((c) => !PALETTE.swap.autumn.leaf.includes(c))), 'none of summer\'s green');
  look('spring');
  assert.ok(has(drawn('tree', 'oak'), PALETTE.swap.spring.blossom), 'blossom on it in spring');
  assert.ok(has(drawn('bush', 'bush'), PALETTE.swap.spring.leaf));
  look('summer');
  assert.ok(has(drawn('tree', 'pine'), PALETTE.swap.summer.needle));
  assert.ok(has(drawn('garden', 'garden'), PALETTE.swap.summer.grass), 'the garden\'s lawn');
  assert.ok(has(drawn('picnic', 'picnic'), [PALETTE.swap.summer.grass[0]]), 'the picnic lawn\'s');
  for (const n of PLANTING) for (const f of DRAWN[n].META.frames) assert.ok(!has(drawn(n, f), [PALETTE.swap.winter.snow]), `${n} ${f}: no snow in summer`);
  look('winter');
  for (const [n, f] of [['tree', 'oak'], ['tree', 'pine'], ['bush', 'bush'], ['hedge', 'hedge0'], ['garden', 'garden'], ['picnic', 'picnic'], ['bench', 'bench0'], ['lamp', 'lit0']]) {
    assert.ok(has(drawn(n, f), [PALETTE.swap.winter.snow]), `${n} ${f}: snow on it in winter`);
  }
  assert.ok(has(drawn('tree', 'oak'), PALETTE.swap.winter.leaf), 'an oak bare in winter');
  setSnow(null);
});

test('park scenery: the lamp lights after dark, its glass its own colour and its glow recorded; by day neither', () => {
  look('summer', 0);
  takeLights();
  const day = drawn('lamp', 'lit0');
  assert.equal(takeLights().length, 0, 'no glow by day');
  look('summer', 1);
  const night = drawn('lamp', 'lit0');
  const lights = takeLights();
  assert.equal(lights.length, 1, 'its lantern\'s glow');
  assert.ok(lights[0].y < -30 && Math.abs(lights[0].x) < 1, 'up at its lantern');
  const glass = '#fff0c2';
  assert.ok(night.fills.map(key).includes(glass), 'its glass lit, undimmed');
  assert.ok(day.fills.map(key).includes(glass), 'by day the same glass');
  // and drawn through drawDrawn, the glow is drawn over it
  const c = recorder();
  drawDrawn(c, DRAWN.lamp, { frame: 'lit0' }, 0, 0, null);
  assert.equal(takeLights().length, 0, 'taken and drawn');
  setDarkness(0);
  setSnow(null);
});

// ---------- the bake ----------

// a canvas the bake can make, in node: a recorder its size
class FakeCanvas { constructor(w, h) { this.width = w; this.height = h; this.ctx = recorder(); } getContext() { return this.ctx; } }

test('park scenery: baked once a look and stamped after; a new look (darker, a season) bakes again; glows go over the stamp', () => {
  const was = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = FakeCanvas;
  try {
    clearBaked(1e9);
    look('summer');
    let draws = 0;
    const mod = { META: DRAWN.lamp.META, draw: (ctx, o) => { draws++; DRAWN.lamp.draw(ctx, o); } };
    const map = () => { const c = recorder(); c.setTransform(2, 0, 0, 2, 10, 20); return c; };
    const a = map();
    assert.equal(stampBaked(a, mod, 'lamp', { frame: 'lit0' }, 50, 60, null), true);
    assert.equal(draws, 1);
    assert.equal(a.images.length, 1, 'stamped');
    assert.ok(a.images[0][0] instanceof FakeCanvas);
    const [, x, y] = a.images[0];
    const [l, u] = boxOf(mod.META);
    assert.ok(Math.abs((x * 2 + 10) - Math.round(50 * 2 + 10 - l * 2)) < 1e-9 && Math.abs((y * 2 + 20) - Math.round(60 * 2 + 20 - u * 2)) < 1e-9, 'its origin where it falls, on a whole pixel');
    const b = map();
    stampBaked(b, mod, 'lamp', { frame: 'lit0' }, 80, 30, null);
    assert.equal(draws, 1, 'the same look: stamped from its bake');
    look('summer', 1);
    const n = map();
    stampBaked(n, mod, 'lamp', { frame: 'lit0' }, 80, 30, null);
    assert.equal(draws, 2, 'darker: baked again');
    assert.ok(n.points.length, 'its glow drawn over the stamp');
    stampBaked(map(), mod, 'lamp', { frame: 'lit0' }, 80, 30, null);
    assert.equal(draws, 2);
    look('winter', 1);
    stampBaked(map(), mod, 'lamp', { frame: 'lit0' }, 80, 30, null);
    assert.equal(draws, 3, 'in winter: baked again, with its snow');
    assert.ok(baked().looks <= LOOKS, 'only the looks last used kept');
    // a zoom to a quarter: another bake; a scale that rounds the same: the same
    const z = recorder(); z.setTransform(3, 0, 0, 3, 0, 0);
    stampBaked(z, mod, 'lamp', { frame: 'lit0' }, 0, 0, null);
    assert.equal(draws, 4);
    const z2 = recorder(); z2.setTransform(3.05, 0, 0, 3.05, 0, 0);
    stampBaked(z2, mod, 'lamp', { frame: 'lit0' }, 0, 0, null);
    assert.equal(draws, 4);
    // a frame out of time to bake: drawn live, never a blank
    clearBaked(-1);
    const live = map();
    assert.equal(stampBaked(live, mod, 'lamp', { frame: 'lit0' }, 0, 0, null), false);
    let lived = 0;
    drawDrawn(map(), { META: mod.META, draw: () => lived++ }, { frame: 'lit0' }, 0, 0, null, 1, 0, 'lamp');
    assert.equal(lived, 1, 'drawDrawn draws it live');
  } finally {
    globalThis.OffscreenCanvas = was;
    clearBaked();
    setDarkness(0);
    setSnow(null);
    takeLights();
  }
});

test('park scenery: with no canvas to bake on (or a turned map), drawn live', () => {
  clearBaked();
  let n = 0;
  const mod = { META: DRAWN.bush.META, draw: () => n++ };
  assert.equal(stampBaked(recorder(), mod, 'bush', { frame: 'bush' }, 0, 0, null), false);
  drawDrawn(recorder(), mod, { frame: 'bush' }, 0, 0, null, 1, 0, 'bush');
  assert.equal(n, 1);
});
