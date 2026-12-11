// The City's field-guide art pass: linework in a shade of each thing's own colour, houses in fenced gardens,
// palms in the park, a building site round a tower going up, and the houses pre-drawn once a zoom (sprites.js). What
// it looks like is checked in a real browser; these check what can go wrong without one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rgb, shade, faceCols } from '../public/draw.js';
import { inkOf, inkZoom, lineWidth, box } from '../public/fieldguide/ink.js';
import { KINDS } from '../public/themes/city/js/tower.js';
import { decorAt, drawDecor } from '../public/themes/city/js/scenery.js';
import { inPark } from '../public/themes/city/js/streets.js';
import { BANDS } from '../public/themes/city/js/palette.js';
import { drawAgent } from '../public/themes/city/js/skyline.js';
import { stamp } from '../public/themes/city/js/sprites.js';

// (towers' windows are drawn as paths: one that takes them and draws nothing, where there's no canvas)
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };

const parse = (c) => (c[0] === '#' ? rgb(c) : c.match(/[\d.]+/g).slice(0, 3).map(Number));
const luma = (c) => { const [r, g, b] = parse(c); return 0.299 * r + 0.587 * g + 0.114 * b; };

// a canvas that draws nothing, and keeps what it was asked to fill and stroke, in what
const recorder = (extra = {}) => {
  const fills = [];
  const strokes = [];
  const o = { globalAlpha: 1, fills, strokes, ...extra };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => fills.push(t.fillStyle);
      if (k === 'stroke') return () => strokes.push(t.strokeStyle);
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};

test("city art: a building's line is a darker shade of its own colour, never black", () => {
  const fills = [...Object.values(KINDS).flatMap((K) => [K.wall, K.base, ...K.day]), ...BANDS, '#f6f7f8', '#c94a3b', '#66798c', '#f39a2b'];
  for (const c of fills) {
    for (const f of [c, faceCols(c).left, faceCols(c).right]) {
      const ink = inkOf(f);
      assert.ok(luma(ink) < luma(f) - 10, `${f}: its line ${ink} darker`);
      assert.ok(luma(ink) > 24, `${f}: its line ${ink} not black`);
    }
  }
  // the reddest stays red, the bluest blue
  const [r, , b] = parse(inkOf('#c94a3b'));
  assert.ok(r > b * 1.5, 'a red roof: a dark red line');
  const [r2, , b2] = parse(inkOf('#3fa9f5'));
  assert.ok(b2 > r2 * 1.5, 'a blue band: a dark blue line');
});

test('city art: the line keeps about the same width on the screen, zoomed in or out', () => {
  for (const z of [0.4, 0.75, 1, 1.6, 2.6]) {
    inkZoom(z);
    const px = lineWidth() * z;
    assert.ok(px >= 0.69 && px <= 1.71, `at ${z}: ${px.toFixed(2)} px`);
  }
  inkZoom(1);
});

test("city art: a box is inked round its edge; a band with no top doesn't line across the roof it's under", () => {
  const ctx = recorder();
  box(ctx, 0, 0, 1, 1, 10, faceCols('#b4c6d3'));
  assert.deepEqual(ctx.fills.length, 3, 'its three faces');
  assert.deepEqual(ctx.strokes, [inkOf(faceCols('#b4c6d3').left)], "one line, in its left face's shade");
  const band = recorder();
  box(band, 0, 0, 1, 1, 3, { ...faceCols('#f6c343'), top: null });
  assert.equal(band.fills.length, 2, 'a band: its two near faces');
  const tiny = recorder();
  box(tiny, 0, 0, 0.04, 0.04, 1, faceCols('#b4c6d3'));
  assert.equal(tiny.strokes.length, 0, 'too small to line');
});

test("city art: houses in a row share a fence between their gardens; one on its own is fenced all round", () => {
  let shared = 0;
  let houses = 0;
  for (let x = -40; x < 40; x++) for (let y = -40; y < 40; y++) {
    const d = decorAt(x, y, true);
    if (d?.type !== 'house') continue;
    houses++;
    const left = decorAt(x - 1, y, true)?.type === 'house';
    const back = decorAt(x, y - 1, true)?.type === 'house';
    assert.equal(d.fenceX, !left, `${x},${y}: its fence toward -x`);
    assert.equal(d.fenceY, !back, `${x},${y}: its fence toward -y`);
    shared += left + back;
  }
  assert.ok(houses > 100 && shared > 20, `rows of houses (${shared} fences shared, of ${houses} houses)`);
});

test('city art: palms grow in the park, and only there', () => {
  let palms = 0;
  for (let x = -40; x < 40; x++) for (let y = -40; y < 40; y++) {
    const d = decorAt(x, y, true);
    if (d?.type !== 'palm') continue;
    palms++;
    assert.ok(inPark(x, y), `${x},${y}`);
  }
  assert.ok(palms >= 2, `${palms} palms`);
  const ctx = recorder();
  drawDecor(ctx, { type: 'palm', s: 1, gx: 0.5, gy: 0.5 }, 0);
  assert.ok(ctx.fills.length >= 7, 'its fronds');
});

test('city art: a house is drawn the same either way: straight onto the map, or stamped from the sheet', () => {
  const d = { type: 'house', wall: '#f7f4ee', roof: '#c94a3b', lit: false, fenceX: true, fenceY: false, gx: 3.5, gy: 7.5 };
  const ctx = recorder();
  drawDecor(ctx, d, 0); // (no OffscreenCanvas here: straight onto the map)
  assert.ok(ctx.fills.includes(shade('#c94a3b', 0.92)), 'its red roof');
  assert.ok(ctx.fills.includes(shade('#f7f4ee', 0.95)), 'its white walls');
  assert.ok(ctx.strokes.includes('#ffffff'), 'its white pickets');
});

test('city art: a tower going up stands in its building site (hoarding, an orange cabin, cones); finished, none', () => {
  const agent = (state, tokensUsed) => ({ id: 'claude:x', key: 'k', harness: 'claude', state, vs: state, tokensUsed });
  const cabin = faceCols('#f39a2b').left;
  const going = recorder();
  drawAgent(going, 0, 0, { agent: agent('tool', 2e5), t: 0 });
  assert.ok(going.fills.includes(cabin), 'at work, storeys to go: its site cabin');
  const idle = recorder();
  drawAgent(idle, 0, 0, { agent: agent('idle', 2e5), t: 0 });
  assert.ok(!idle.fills.includes(cabin), 'idle: no site');
  const top = recorder();
  drawAgent(top, 0, 0, { agent: agent('tool', 3e6), t: 0 });
  assert.ok(!top.fills.includes(cabin), 'at its tallest: done building');
});

test('city art: a piece is pre-drawn once a zoom, after the zoom has settled; while zooming, stretched; settled again, drawn again', () => {
  let T = 1000;
  const was = Object.getOwnPropertyDescriptor(performance, 'now');
  Object.defineProperty(performance, 'now', { value: () => T, configurable: true, writable: true });
  const sheets = [];
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this.ctx = recorder({ getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }); sheets.push(this); } getContext() { return this.ctx; } };
  try {
    let m = { a: 2, b: 0, c: 0, d: 2, e: 100, f: 50 };
    const blits = [];
    const map = recorder({ canvas: { width: 1600, height: 1000 }, getTransform: () => m, drawImage: (...a) => blits.push(a) });
    const drawn = [];
    const draw = (c) => drawn.push(c);
    const B = [0, 0, 60, 50];
    stamp(map, 'a', B, draw);
    assert.deepEqual(drawn, [map], "a new zoom: drawn straight onto the map (it's still settling)");
    T += 400;
    stamp(map, 'a', B, draw);
    assert.equal(drawn.length, 2);
    assert.notEqual(drawn[1], map, 'settled: drawn once onto the sheet');
    assert.equal(blits.length, 1, '…and stamped from it');
    stamp(map, 'a', [10, 10, 70, 60], draw);
    assert.equal(drawn.length, 2, 'the same look elsewhere: stamped, not drawn');
    assert.equal(blits.length, 2);
    assert.deepEqual(blits[1].slice(5, 7), [Math.round(2 * 10 + 100) - 1, Math.round(2 * 10 + 50) - 1], 'where it goes, on whole pixels');
    stamp(map, 'b', B, draw);
    assert.equal(drawn.length, 3, 'another look: drawn once more');
    stamp(map, 'a', [2000, 0, 2060, 50], draw);
    assert.equal(blits.length, 3, 'off the screen: nothing');
    m = { ...m, a: 2.2, d: 2.2 };
    const n = drawn.length;
    stamp(map, 'a', B, draw);
    assert.equal(drawn.length, n, 'zooming: one on the sheet not drawn again…');
    assert.deepEqual(blits.at(-1).slice(5, 9), [100 - 1.1, 50 - 1.1, blits[0][3] * 1.1, blits[0][4] * 1.1], '…but stamped stretched to the new zoom');
    stamp(map, 'c', B, draw);
    assert.equal(drawn.at(-1), map, 'zooming: a look new to the sheet, straight onto the map');
    T += 400;
    stamp(map, 'a', B, draw);
    assert.equal(drawn.length, n + 2, 'settled at the new zoom: drawn again, onto the sheet');
    assert.notEqual(drawn.at(-1), map);
    assert.equal(blits.at(-1)[3], Math.ceil(2.2 * 60) + 2, '…at the new zoom, unstretched');
    assert.equal(sheets.length, 1, 'one sheet, kept');
  } finally {
    delete globalThis.OffscreenCanvas;
    if (was) Object.defineProperty(performance, 'now', was);
  }
});
