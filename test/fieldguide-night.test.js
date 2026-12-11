// Field guide's night and snow: each theme's tints, what's lit, the glows a drawing records, and snow on what
// faces up. What it looks like (City the same) is checked in a real browser; these check the rules and the state.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rgb, faceCols } from '../public/draw.js';
import { box, inkZoom } from '../public/fieldguide/ink.js';
import { setDarkness, setTint, tintOf, tintAt, dim, lit, LIT_AT, light, takeLights,
  drawLights } from '../public/fieldguide/dim.js';
import { setSnow, snow, setModel, snowLies, snowy, frontEdges } from '../public/fieldguide/snow.js';
import { update } from '../public/themes/city/js/light.js';

const CITY_NIGHT = [0.34, 0.4, 0.6];
const hex = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

// a canvas that draws nothing, and keeps each fill's and stroke's colour, and each glow's
const recorder = () => {
  const o = { fills: [], strokes: [], gradients: [] };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill') return () => t.fills.push(t.fillStyle);
      if (k === 'stroke') return () => t.strokes.push(t.strokeStyle);
      if (k === 'createRadialGradient') return () => ({ addColorStop: (at, c) => t.gradients.push(c) });
      if (k === 'getTransform') return () => null;
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
// Field guide as City leaves it: its tint, by day, no snow
const reset = () => { setTint(CITY_NIGHT); setDarkness(0); setSnow(null); setModel(null); takeLights(); };

test("field guide night: City's tint is the one dim had, and a theme's own tints replace it", () => {
  reset();
  setDarkness(1);
  const f = CITY_NIGHT.map((n) => 1 - (1 - n) * 1);
  assert.equal(dim('#c0c0c0'), hex(rgb('#c0c0c0').map((x, i) => x * f[i])), "City's night, as before");
  setDarkness(1, 1);
  assert.equal(dim('#c0c0c0'), hex(rgb('#c0c0c0').map((x, i) => x * f[i])), 'no dusk tint: warmth does nothing');
  setTint(tintOf('#808080'), tintOf('#ff8000'));
  setDarkness(1, 0);
  assert.equal(dim('#ffffff'), '#808080', "a theme's own night");
  setDarkness(0, 1);
  assert.equal(dim('#ffffff'), '#ff8000', 'and its dusk, at its warmest');
  setDarkness(0, 0);
  assert.equal(dim('#123456'), '#123456', 'by day: as it is');
  setDarkness(1);
  assert.equal(dim('rgba(255,255,255,0.5)'), 'rgba(128,128,128,0.5)', 'an rgba colour: its alpha kept');
  reset();
});

test('field guide night: City sets its tint, its darkness and no snow each frame, whatever was set before', () => {
  setTint(tintOf('#808080'), tintOf('#ff8000'));
  setSnow('#ffffff');
  update();
  assert.deepEqual(tintAt(1), CITY_NIGHT.map((n) => 1 - (1 - n) * 1), "City's night");
  assert.deepEqual(tintAt(0.5, 1), tintAt(0.5, 0), 'no dusk tint');
  assert.equal(snow(), null, 'no snow');
  reset();
});

test('field guide night: lit is the lit colour once dark enough and on, dim otherwise', () => {
  reset();
  for (const [dark, on, want] of [[0, true, 'day'], [0, false, 'day'], [1, true, 'lit'], [1, false, 'dim'], [LIT_AT - 0.01, true, 'dim'], [LIT_AT, true, 'lit']]) {
    setDarkness(dark);
    const got = lit('#ffd27a', on);
    if (want === 'day') assert.equal(got, '#ffd27a', `by day (${on ? 'on' : 'off'}): as it is`);
    if (want === 'lit') assert.equal(got, '#ffd27a', `dark ${dark}, on: lit, its own colour`);
    if (want === 'dim') assert.equal(got, dim('#ffd27a'), `dark ${dark}, ${on ? 'on' : 'off'}: dimmed`);
    if (want === 'dim') assert.notEqual(got, '#ffd27a');
  }
  reset();
});

test('field guide night: a drawing records its glows after dark, drawn after with glow() as strong as the dark', () => {
  reset();
  light([1, 2], 10, '#ffcc88');
  assert.deepEqual(takeLights(), [], 'none by day');
  setDarkness(0.8);
  light([1, 2], 10, '#ffcc88');
  light([3, 4], 5, 'rgba(255,0,0,0.5)');
  const lights = takeLights();
  assert.deepEqual(lights.map((l) => [l.x, l.y, l.r, l.colour, l.a]), [[1, 2, 10, '#ffcc88', 0.8], [3, 4, 5, 'rgba(255,0,0,0.5)', 0.8]]);
  assert.deepEqual(takeLights(), [], 'taken: gone');
  const ctx = recorder();
  ctx.globalAlpha = 1;
  drawLights(ctx, lights, 100, 50, 2);
  assert.deepEqual(ctx.gradients.filter((c) => c !== 'rgba(0,0,0,0)'), ['#ffcc88', 'rgba(255,0,0,0.5)'], 'each a glow');
  assert.equal(ctx.globalAlpha, 1, 'its alpha back as it was');
  reset();
});

test('field guide snow: off unless set; on up-facing neutral faces only, never the model\'s colour', () => {
  reset();
  assert.equal(snowLies({ up: true }), false, 'none unless the theme sets it');
  setSnow('#eef3f7');
  assert.equal(snowLies({ up: true, fill: '#9aa3ad' }), true, 'a neutral top');
  assert.equal(snowLies({ up: false, fill: '#9aa3ad' }), false, 'not on a side');
  for (const mark of ['model', 'figure', 'water', 'lit', 'bare']) assert.equal(snowLies({ fill: '#9aa3ad', [mark]: true }), false, `not on ${mark}`);
  setModel('#d8453a');
  assert.equal(snowLies({ fill: '#d8453a' }), false, "not on the model's colour");
  const C = faceCols('#d8453a');
  for (const k of ['top', 'left', 'right']) assert.equal(snowLies({ fill: C[k] }), false, `nor its ${k} face's shade`);
  setDarkness(1);
  assert.equal(snowLies({ fill: dim(C.top) }), false, 'nor dimmed at night');
  assert.equal(snowLies({ fill: '#9aa3ad' }), true, 'but on the rest');
  setModel(null);
  assert.equal(snowLies({ fill: '#d8453a' }), true, 'no model now: neutral');
  reset();
});

test("field guide snow: a box's top wears a cap, outlined, with a lip; City (no snow) draws as it did", () => {
  reset();
  inkZoom(1);
  const plain = recorder();
  box(plain, 0, 0, 1, 1, 1, faceCols('#9aa3ad'));
  setSnow('#eef3f7');
  const capped = recorder();
  box(capped, 0, 0, 1, 1, 1, faceCols('#9aa3ad'));
  assert.deepEqual(capped.fills.slice(0, plain.fills.length), plain.fills, 'the box as it was');
  assert.ok(capped.fills.includes('#eef3f7'), `then the cap (${capped.fills})`);
  assert.equal(capped.fills.length, plain.fills.length + 2, 'and its lip');
  assert.ok(capped.strokes.length > plain.strokes.length, 'both outlined');
  const band = recorder();
  setModel('#d8453a');
  box(band, 0, 0, 1, 1, 1, faceCols('#d8453a'));
  assert.equal(band.fills.length, plain.fills.length, "the model's colour: bare");
  setModel(null);
  const bare = recorder();
  box(bare, 0, 0, 1, 1, 1, { ...faceCols('#9aa3ad'), bare: true });
  assert.equal(bare.fills.length, plain.fills.length, 'marked bare: bare');
  const band2 = recorder();
  box(band2, 0, 0, 1, 1, 1, { ...faceCols('#9aa3ad'), top: null });
  assert.ok(!band2.fills.includes('#eef3f7'), 'a band (no top): none');
  setDarkness(1);
  const night = recorder();
  assert.equal(snowy(night, [[0, 0], [10, 5], [0, 10], [-10, 5]]), true, 'a roof marked snowy');
  assert.ok(night.fills.includes(dim('#eef3f7')), 'dimmed at night');
  reset();
});

test("field guide snow: a cap's lip hangs from the edges that face you", () => {
  const [T, R, B, L] = [[0, 0], [10, 5], [0, 10], [-10, 5]]; // (a box's top: its back corner, right, front, left)
  assert.deepEqual(frontEdges([T, R, B, L]), [[R, B], [B, L]]);
  assert.deepEqual(frontEdges([L, B, R, T]), [[L, B], [B, R]], 'either way round');
});
