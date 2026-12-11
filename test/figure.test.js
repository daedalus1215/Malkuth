// Field guide's Figure: one rig for every person drawn in Field guide, renderers plugged in. City's cafés are
// on it and look the same (checked here call for call against the café figure as it was, and in a real browser pixel
// for pixel); its poses, its continuous facing, its height, its attachment points, and that a sat figure can be baked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hash, rr, ellipse } from '../public/draw.js';
import { setDarkness, dim } from '../public/fieldguide/dim.js';
import { SKIN, HAIR, BASE, FRONT, POSES, bodyOf, kitOf, rig, place, points, figure, figureBox, clearBakes, bakes } from '../public/fieldguide/figure.js';
import { figure as cafeFigure } from '../public/themes/city/js/cafe.js';
import { HARNESS } from '../public/themes/city/js/palette.js';
import fs from 'node:fs';
import { THEMES } from '../public/themes/index.js';

// a canvas that draws nothing, and keeps each call with its arguments and the colours and alpha it was made with
const recorder = () => {
  const calls = [];
  const o = { calls, globalAlpha: 1, getTransform: () => ({ a: 2, b: 0, c: 0, d: 2, e: 10, f: 20 }) };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      return (...a) => calls.push([k, a.map((v) => (Array.isArray(v) ? [...v] : v)), t.fillStyle, t.strokeStyle, t.globalAlpha]);
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};

// City's café figure as it was before the Figure (public/themes/city/js/cafe.js as it stood then), to hold the cafés to
function cafeBefore(ctx, x, y, { harness, who = '', sit = 1, step = null, alpha = 1 }) {
  const H = HARNESS[harness] || HARNESS.claude;
  const h = hash(String(who));
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * alpha;
  const hip = 5 - 2 * sit;
  if (sit < 0.99) {
    const s = step == null ? 0 : Math.sin(step) * 0.9;
    rr(ctx, x - 1.6 + s, y - hip, 1.4, hip, 0.5, dim('#3d434e'));
    rr(ctx, x + 0.2 - s, y - hip, 1.4, hip, 0.5, dim('#2f343d'));
  }
  const bob = step == null ? 0 : Math.abs(Math.sin(step)) * 0.5;
  const top = y - hip - 5.5 - bob;
  rr(ctx, x - 2, top, 2, 5.5, [1.2, 0, 0, 0.6], dim(H.body));
  rr(ctx, x, top, 2, 5.5, [0, 1.2, 0.6, 0], dim(H.shade));
  ellipse(ctx, x, top - 2.1, 1.9, 2, dim(SKIN[h % SKIN.length]));
  ellipse(ctx, x, top - 3, 1.9, 1.15, dim(HAIR[(h >>> 4) % HAIR.length]));
  ctx.globalAlpha = was;
}

test("figure: City's café regulars are drawn just as they were, call for call", () => {
  for (const d of [0, 0.4, 1]) {
    setDarkness(d);
    for (const harness of ['claude', 'omp', 'pi', 'hermes', 'unknown']) {
      for (const sit of [0, 0.25, 0.99, 1]) {
        for (const step of [null, 0, 0.7, 2.2, 4.1, 17.3]) {
          for (const alpha of [1, 0.45]) {
            const a = recorder(), b = recorder();
            const o = { harness, who: `agent-${harness}-${step}`, sit, step, alpha };
            cafeBefore(a, 101.25, 57.5, o);
            cafeFigure(b, 101.25, 57.5, o);
            assert.deepEqual(b.calls, a.calls, JSON.stringify({ d, ...o }));
          }
        }
      }
    }
  }
  setDarkness(0);
});

test('figure: every pose rigs to a whole skeleton, its feet on the ground', () => {
  const body = bodyOf('x');
  for (const pose of POSES) {
    for (const phase of [0, 0.4, 1.1, 2.6, 9.3]) {
      const f = rig(body, { pose, phase });
      for (const k of ['pelvis', 'chest', 'head', 'shL', 'shR', 'elL', 'elR', 'handL', 'handR']) {
        assert.ok(f[k].every(Number.isFinite), `${pose} ${phase}: ${k}`);
      }
      assert.ok(f.head[2] > f.chest[2] && f.chest[2] > f.pelvis[2], `${pose}: head over chest over pelvis`);
      assert.ok(Math.min(f.feet[0][2], f.feet[1][2]) === 0, `${pose}: a foot down`);
    }
  }
  assert.equal(rig(body, { pose: 'nonsense' }).pose, 'stand', 'an unknown pose stands');
  const walk = [0, 1, 2, 3].map((p) => rig(body, { pose: 'walk', phase: p }).stride);
  assert.ok(new Set(walk.map((s) => Math.sign(Math.round(s * 10)))).size > 1, 'the walk strides one way, then the other');
  const swing = Array.from({ length: 40 }, (_, i) => rig(body, { pose: 'hammer', phase: i / 30 }));
  assert.ok(swing.some((f) => f.blow >= 0) && swing.some((f) => f.blow < 0), 'the hammer comes down, and goes up again');
  assert.ok(swing.every((f) => f.hammerHead), 'the hammer is in its hands throughout');
  const q = [0, 1, 2].map((p) => rig(body, { pose: 'queue', phase: p }).pelvis[1]);
  assert.ok(new Set(q).size > 1, 'in a queue it shifts from foot to foot');
});

test('figure: sitting down lowers it from standing to the seat, and its hands go to its lap', () => {
  const body = bodyOf('x');
  const stand = rig(body, { pose: 'stand' }), half = rig(body, { pose: 'sit', sit: 0.5 }), sat = rig(body, { pose: 'sit' });
  assert.deepEqual([stand.hip, half.hip, sat.hip], [5, 4, 3]);
  assert.equal(sat.sit, 1, 'sit, no amount given: right down');
  assert.ok(sat.handL[0] > stand.handL[0], 'its hands forward, in its lap');
  assert.ok(sat.feet[0][0] > stand.feet[0][0], 'its feet out in front of the seat');
});

test('figure: it faces any way round, turning smoothly, its face to you at FRONT and its back away', () => {
  const body = bodyOf('x');
  let last = null;
  for (let i = 0; i <= 64; i++) {
    const f = rig(body, { pose: 'stand', facing: (i / 64) * Math.PI * 2 });
    const p = place(f, f.handR, 0, 0, 22);
    if (last) assert.ok(Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.5, `step ${i}: no jump`);
    last = p;
  }
  const front = rig(body, { pose: 'walk', phase: 0.4, facing: FRONT });
  assert.ok(Math.abs(place(front, front.head, 0, 0)[0]) < 1e-9, 'facing you, its head is over its feet');
  const draw = (facing) => {
    const c = recorder();
    figure(c, 0, 0, { who: 'x', facing, pose: 'stand' });
    return c.calls.filter(([k]) => k === 'ellipse').map(([, a]) => a[3]); // (the heights of its head and hair)
  };
  const [, hairFront] = draw(FRONT), [, hairBack] = draw(FRONT + Math.PI);
  assert.ok(hairBack > hairFront, 'from behind, its hair covers its head');
});

test('figure: each theme passes its height, and the whole figure scales with it', () => {
  const body = bodyOf('x');
  const f = rig(body, { pose: 'hammer', phase: 0.3, facing: 1 });
  const small = points(f, 0, 0, BASE), park = points(f, 0, 0, 22);
  for (const k of ['handL', 'handR', 'head', 'hammer']) {
    assert.ok(Math.abs(park[k][0] - small[k][0] * (22 / BASE)) < 1e-9 && Math.abs(park[k][1] - small[k][1] * (22 / BASE)) < 1e-9, k);
  }
  const box = (h) => {
    const c = recorder();
    figure(c, 0, 0, { who: 'x', height: h, pose: 'stand' });
    return Math.min(...c.calls.filter(([k]) => k === 'roundRect').map(([, a]) => a[1]));
  };
  assert.ok(Math.abs(box(22) / box(12) - 22 / 12) < 1e-9, 'its top as high again as the height asks');
});

test('figure: its hands and head are attachment points, where it holds things and a hat or umbrella sits', () => {
  const body = bodyOf('x');
  for (const pose of POSES) {
    const f = rig(body, { pose, phase: 0.5 });
    const p = points(f, 100, 200, 22);
    assert.ok(p.head[1] < p.handL[1] && p.head[1] < p.handR[1], `${pose}: its head over its hands`);
    assert.ok(p.head[1] < 200 - 22 * 0.9, `${pose}: the top of its head near its height`);
  }
  const carried = rig(body, { pose: 'walk', phase: 1, holds: 'hammer' });
  assert.ok(carried.hammerHead, 'a hammer carried, over its shoulder');
  assert.ok(!rig(body, { pose: 'walk', phase: 1 }).hammerHead, 'none, empty-handed');
  const c = recorder();
  figure(c, 0, 0, { who: 'x', pose: 'hammer', phase: 0.2, kit: { holds: 'hammer' } });
  assert.ok(c.calls.some(([k]) => k === 'stroke'), 'hammering, its arms are drawn');
  const d = recorder();
  figure(d, 0, 0, { who: 'x', pose: 'walk' });
  assert.ok(!d.calls.some(([k]) => k === 'stroke'), "empty-handed, the café figure's look: no arms");
});

test('figure: every colour it wears goes through dim', () => {
  setDarkness(1);
  const kit = { top: '#3366cc', vest: '#d6f53b', hat: '#f2c230', holds: 'hammer' };
  const body = bodyOf('y');
  const raw = new Set([kit.top, kitOf(kit).shade, kit.vest, kit.hat, ...kitOf(kit).legs, body.skin, body.hair, '#8a5a32', '#7d8490', '#e9ecef']);
  for (const pose of POSES) {
    const c = recorder();
    figure(c, 0, 0, { body, kit, pose, phase: 0.7, height: 22 });
    const used = c.calls.filter(([k]) => k === 'fill' || k === 'stroke').map(([k, , fill, stroke]) => (k === 'fill' ? fill : stroke));
    assert.ok(used.length > 4, pose);
    for (const u of used) assert.ok(!raw.has(u), `${pose}: ${u} drawn as it is by day, at night`);
  }
  setDarkness(0);
  assert.equal(dim('#3366cc'), '#3366cc');
});

test("figure: a sat figure can be baked: the same each time, the clock unread, within its box", () => {
  const Real = Date, perf = globalThis.performance;
  globalThis.Date = class extends Real { static now() { throw new Error('read the clock'); } };
  globalThis.performance = { now() { throw new Error('read the clock'); } };
  try {
    for (const facing of [0, FRONT, 2, 4]) {
      const once = () => { const c = recorder(); figure(c, 50, 80, { who: 'rider', kit: { top: '#c94a3b' }, pose: 'sit', facing, height: 22 }); return c.calls; };
      const a = once();
      assert.deepEqual(once(), a, 'the same twice');
      const [l, u, r, d] = figureBox(22);
      for (const [k, args] of a) {
        if (k !== 'roundRect' && k !== 'ellipse') continue;
        assert.ok(args[0] >= 50 - l && args[0] <= 50 + r && args[1] >= 80 - u && args[1] <= 80 + d, `${k} ${args} in its box`);
      }
    }
  } finally {
    globalThis.Date = Real;
    globalThis.performance = perf;
  }
});

test('figure: one renderer, flat: no Park figures setting (City, Japan and Park stay 2D)', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /o-figures-wrap/);
  for (const [id, theme] of Object.entries(THEMES)) assert.equal(theme.setFigures, undefined, `${id} has no figures setting`);
  const Real = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return recorder(); } };
  try {
    clearBakes(1e9);
    const c = recorder();
    figure(c, 0, 0, { who: 'x', baked: true, renderer: 'flat' });
    assert.equal(bakes(), 1, "a figure that names the flat renderer is baked as the flat one's are");
  } finally {
    clearBakes();
    globalThis.OffscreenCanvas = Real;
  }
});

test('figure: a crowd is baked by step, each step drawn once and laid down after, on the screen\'s pixel', () => {
  const Real = globalThis.OffscreenCanvas;
  const made = [];
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; this.ctx = recorder(); made.push(this); } getContext() { return this.ctx; } };
  try {
    clearBakes(1e9);
    const kit = { top: '#c94a3b' };
    const draw = (c, phase, x = 40.3) => figure(c, x, 50.6, { who: 'g1', kit, height: 22, pose: 'walk', phase, facing: 1, baked: true });
    const a = recorder();
    draw(a, 0.1);
    assert.equal(bakes(), 1, 'baked once');
    assert.ok(made[0].ctx.calls.some(([k]) => k === 'roundRect'), 'drawn flat into its image');
    const [, args] = a.calls.find(([k]) => k === 'drawImage');
    assert.ok(Number.isInteger(args[1] * 2 + 10) && Number.isInteger(args[2] * 2 + 20), 'on a whole pixel of the screen');
    const b = recorder();
    draw(b, 0.1 + 0.05, 90);
    assert.equal(bakes(), 1, 'the same step, elsewhere: not baked again');
    draw(recorder(), 0.1 + Math.PI);
    assert.equal(bakes(), 2, 'half a stride on: another step');
    kit.top = '#3366cc';
    draw(recorder(), 0.1);
    assert.equal(bakes(), 3, 'its kit changed: baked again in it');
    for (let i = 0; i < 5; i++) figure(recorder(), 40, 50, { who: 'g1', kit: { top: '#3366cc', legs: ['#3d434e', '#2f343d'] }, height: 22, pose: 'walk', phase: 0.1, facing: 1, baked: true });
    assert.equal(bakes(), 4, 'a kit made afresh each frame, saying the same: baked once');
    figure(recorder(), 40, 50, { body: { ...bodyOf('g1') }, kit: { top: '#3366cc' }, height: 22, pose: 'walk', phase: 0.1, facing: 1, baked: true });
    assert.equal(bakes(), 4, 'its body passed as a copy, the same looks: the same bake');
    const p = draw(recorder(), 0.1);
    assert.ok(p.handL && p.head, 'the figure as baked, for its attachment points');
    setDarkness(1);
    draw(recorder(), 0.1);
    assert.equal(bakes(), 5, 'at night: baked again, dimmed');
    setDarkness(0);
    clearBakes(0);
    const live = recorder();
    figure(live, 0, 0, { who: 'g2', kit, pose: 'walk', baked: true });
    figure(live, 0, 0, { who: 'g3', kit, pose: 'walk', baked: true });
    assert.ok(live.calls.some(([k]) => k === 'roundRect'), "past the frame's time for baking, drawn live");
  } finally {
    globalThis.OffscreenCanvas = Real;
    clearBakes();
  }
});
