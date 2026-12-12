// Warcraft Town's bake cache (spec §18): its sums. The bake key, the zoom step a look is baked
// at, the stand-in rule (the same look at another step, else the nearest phase, else the silhouette: never a blank),
// the 64 MB cache's accounting and eviction, the crop, and the queue spreading bakes over frames. (What it draws and
// how long it takes is measured in the browser: public/themes/wc3town/test-bake.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { inkZoom, lineWidth } from '../public/fieldguide/ink.js';
import { projection, mapPoint, placeOf, squarePx, LINE } from '../public/solid/solid-math.js';
import {
  STEPS, CACHE_BYTES, IN_VIEW_FRAMES, CACHE_CEILING, BUDGET_MS, PART, FRAME_SOLIDS, stepFor, lineAt, lookParts, lookOf, loopOf, bakeKey, bakedSeason, phaseGap,
  BakeCache, BakeQueue, localBounds, projectBounds, cropPlace, massBox,
} from '../public/solid/bake-math.js';

test('wc3town bake: Park\'s limits and the 3D bake\'s sizes', () => {
  assert.deepEqual(STEPS, [0.5, 1, 2, 3]);
  assert.equal(CACHE_BYTES, 64 * 1024 * 1024);
  assert.equal(BUDGET_MS, 4);
  assert.equal(PART, 40);
  assert.ok(FRAME_SOLIDS >= PART);
});

test('wc3town bake: the step at or over the view\'s zoom, never under it, topping out at 3', () => {
  const cases = [[0.25, 0.5], [0.5, 0.5], [0.51, 1], [0.8, 1], [1, 1], [1.0000001, 1], [1.3, 2], [1.6, 2], [2, 2], [2.2, 3], [2.6, 3], [3, 3], [4, 3]];
  for (const [z, s] of cases) assert.equal(stepFor(z), s, `zoom ${z}`);
  for (let z = 0.3; z <= 3; z += 0.01) assert.ok(stepFor(z) >= z - 1e-6, `zoom ${z.toFixed(2)}: scaled down, never up`);
  assert.equal(stepFor(0), 1, 'no zoom: 1');
  assert.equal(stepFor(NaN), 1);
});

test('wc3town bake: a step\'s line is Field guide\'s at that zoom', () => {
  for (const z of [...STEPS, 0.8, 1.45, 2.6]) {
    inkZoom(z);
    assert.ok(Math.abs(lineAt(z, LINE) - lineWidth(LINE)) < 1e-12, `zoom ${z}`);
  }
  inkZoom(1);
});

test('wc3town bake: the key holds subject, band, zoom step, stage, phase, facing and season', () => {
  const p = { subject: 'tower', band: '#2a5cff', stage: '3-5', phase: 2, facing: 'ne', season: 'winter' };
  const k = bakeKey(p, 2, 1);
  assert.equal(k, 'tower|#2a5cff|3-5|2|ne|winter@2x1');
  // each part tells looks apart
  const differ = [{ subject: 'castle' }, { band: '#e01f1f' }, { stage: '3-6' }, { phase: 3 }, { facing: 'sw' }, { season: '' }];
  for (const d of differ) assert.notEqual(bakeKey({ ...p, ...d }, 2, 1), k, JSON.stringify(d));
  assert.notEqual(bakeKey(p, 3, 1), k, 'the step');
  assert.notEqual(bakeKey(p, 2, 2), k, 'the screen\'s density');
  assert.equal(bakeKey(p, 2, 3), bakeKey(p, 2, 2), 'density to 2, as squarePx');
  // a still look: no phase, no facing, no season
  assert.equal(bakeKey({ subject: 'castle', band: '#2a5cff' }, 1), 'castle|#2a5cff||0||@1x1');
  // only winter changes a baked look (§17.4)
  for (const s of ['spring', 'summer', 'autumn', '', undefined]) assert.equal(bakedSeason(s), '');
  assert.equal(bakeKey({ ...p, season: 'autumn' }, 2), bakeKey({ ...p, season: 'summer' }, 2));
  assert.equal(lookOf(p), 'tower|#2a5cff|3-5|2|ne|winter');
  assert.equal(loopOf(p), loopOf({ ...p, phase: 7 }), 'a loop\'s phases share it');
  assert.notEqual(loopOf(p), loopOf({ ...p, band: '#000000' }));
  assert.throws(() => bakeKey({ band: 'x' }, 1), /subject/);
  assert.throws(() => bakeKey({ subject: 'a|b' }, 1), /\|/);
  assert.throws(() => bakeKey({ subject: 'a', stage: 'x@y' }, 1), /@/);
  assert.throws(() => bakeKey({ subject: 'a', phase: 1.5 }, 1), /phase/);
  assert.throws(() => bakeKey({ subject: 'a', phase: -1 }, 1), /phase/);
  assert.throws(() => bakeKey({ subject: 'a' }, 1.3), /step/);
  assert.deepEqual(lookParts({ subject: 'a', stage: 3 }), { subject: 'a', band: '', stage: '3', phase: 0, facing: '', season: '' });
});

const img = (p, step, bytes = 100, extra = {}) => ({ ...lookParts(p), step, bytes, ...extra });
const put = (c, p, step, bytes) => c.set(bakeKey(p, step), img(p, step, bytes));

test('wc3town bake: the cache counts its bytes and drops the least recently used past its cap', () => {
  const gone = [];
  const c = new BakeCache(1000, (e) => gone.push(e.key));
  const a = { subject: 'a' }, b = { subject: 'b' }, d = { subject: 'd' }, e = { subject: 'e' };
  put(c, a, 1, 400); put(c, b, 1, 400);
  assert.equal(c.bytes, 800); assert.equal(c.size, 2); assert.equal(c.evictions, 0);
  assert.ok(c.get(bakeKey(a, 1)), 'a used: now b is the oldest');
  put(c, d, 1, 400);
  assert.deepEqual(gone, [bakeKey(b, 1)]);
  assert.equal(c.bytes, 800); assert.equal(c.evictions, 1);
  assert.equal(c.get(bakeKey(b, 1)), undefined);
  // the one just kept is never the one thrown out, even past the cap by itself
  put(c, e, 1, 5000);
  assert.ok(c.has(bakeKey(e, 1)));
  assert.equal(c.size, 1); assert.equal(c.bytes, 5000); assert.equal(c.evictions, 3);
  assert.equal(c.peak, 5000);
  // kept again under the same key: replaced, not counted twice
  put(c, e, 1, 300);
  assert.equal(c.bytes, 300); assert.equal(c.size, 1);
  // another season's or density's dropped by retain, not counted as evictions
  put(c, { subject: 'w', season: 'winter' }, 1, 100);
  c.retain((x) => x.season === '');
  assert.equal(c.size, 1); assert.equal(c.evictions, 3); assert.equal(c.bytes, 300);
  c.clear(); assert.equal(c.size, 0); assert.equal(c.bytes, 0);
});

test('wc3town bake: a zoom sweep\'s worth of looks stays under 64 MB, evicting the oldest steps', () => {
  const c = new BakeCache();
  // thirteen looks at four steps, each image 3 MB: 156 MB asked of a 64 MB cache
  for (const s of STEPS) for (let i = 0; i < 13; i++) put(c, { subject: `t${i}` }, s, 3 * 2 ** 20);
  assert.ok(c.bytes <= CACHE_BYTES, `${c.bytes / 2 ** 20} MB`);
  assert.equal(c.size, 21);
  assert.equal(c.evictions, 52 - 21);
  assert.ok([...c.map.values()].every((e) => e.step >= 2), 'the oldest (the smallest steps here) went first');
});

test('wc3town bake: what was drawn in the last IN_VIEW_FRAMES frames stays, the cache going over its cap meanwhile', () => {
  const gone = [];
  const c = new BakeCache(1000, (e) => gone.push(e.key), { inView: IN_VIEW_FRAMES });
  const a = { subject: 'a' }, b = { subject: 'b' }, d = { subject: 'd' };
  c.frame = 10;
  put(c, a, 1, 400); put(c, b, 1, 400);
  c.frame = 11; // (a close view at dpr 2: both on screen, and a third look in it asks for room)
  c.get(bakeKey(a, 1)); c.get(bakeKey(b, 1));
  put(c, d, 1, 400);
  assert.deepEqual(gone, [], 'nothing on screen is thrown out');
  assert.equal(c.bytes, 1200); assert.equal(c.evictions, 0); assert.equal(c.peak, 1200);
  // a is still drawn; b has left the view: once it's been out of it for IN_VIEW_FRAMES frames, it's the one to go
  c.frame = 11 + IN_VIEW_FRAMES - 1;
  c.get(bakeKey(a, 1));
  c.grow(bakeKey(d, 1), 0); // (anything that trims)
  assert.deepEqual(gone, [], `b was drawn ${IN_VIEW_FRAMES - 1} frames ago: still in view`);
  c.frame = 11 + IN_VIEW_FRAMES;
  c.get(bakeKey(a, 1)); c.get(bakeKey(d, 1));
  c.grow(bakeKey(d, 1), 0);
  assert.deepEqual(gone, [bakeKey(b, 1)]);
  assert.equal(c.bytes, 800); assert.equal(c.evictions, 1);
});

test('wc3town bake: past CACHE_CEILING times the cap, what\'s in view goes too, least recently used first', () => {
  const gone = [];
  const c = new BakeCache(1000, (e) => gone.push(e.key), { inView: IN_VIEW_FRAMES });
  assert.equal(c.ceiling, 1000 * CACHE_CEILING);
  c.frame = 5;
  for (let i = 0; i < CACHE_CEILING * 2; i++) put(c, { subject: `s${i}` }, 1, 500); // (all of it on screen)
  assert.equal(c.bytes, c.ceiling);
  assert.deepEqual(gone, [], 'up to the ceiling exactly: nothing thrown out');
  put(c, { subject: 'one more' }, 1, 500);
  assert.deepEqual(gone, [bakeKey({ subject: 's0' }, 1)], 'the oldest in view, once past the ceiling');
  assert.ok(c.has(bakeKey({ subject: 'one more' }, 1)));
  assert.equal(c.bytes, c.ceiling);
});

test('wc3town bake: with no inView (the default), the cap is hard, as it always was', () => {
  const c = new BakeCache(1000);
  c.frame = 3;
  put(c, { subject: 'a' }, 1, 600); put(c, { subject: 'b' }, 1, 600);
  assert.equal(c.size, 1); assert.equal(c.evictions, 1);
});

test('wc3town bake: the stand-in is the same look at the nearest other step, larger on a tie', () => {
  const c = new BakeCache();
  const t = { subject: 'tower', band: 'blue', stage: 3 };
  assert.equal(c.standIn(t, 2), null, 'nothing baked: the silhouette');
  put(c, t, 0.5); put(c, t, 3);
  assert.equal(c.standIn(t, 2).step, 3, 'log-nearest');
  assert.equal(c.standIn(t, 1).step, 0.5);
  put(c, t, 2);
  assert.equal(c.standIn(t, 1).step, 2, 'a tie: the larger, scaled down');
  assert.notEqual(c.standIn(t, 2).step, 2, 'never itself');
  // another band, subject or stage never stands in
  const other = new BakeCache();
  put(other, { ...t, band: 'red' }, 1); put(other, { ...t, stage: 4 }, 1); put(other, { subject: 'castle', band: 'blue', stage: 3 }, 1);
  assert.equal(other.standIn(t, 1), null);
  assert.equal(other.standIn(t, 2), null);
});

test('wc3town bake: a phase not baked yet: the nearest phase of its loop already baked, never a blank', () => {
  const c = new BakeCache();
  const crystal = (phase) => ({ subject: 'crystal', band: '', phase });
  put(c, crystal(3), 1); put(c, crystal(20), 1); put(c, crystal(6), 2);
  assert.equal(c.standIn(crystal(5), 1, 24).phase, 6, 'nearest phase, whatever its step');
  assert.equal(c.standIn(crystal(4), 1, 24).phase, 3, 'a tie in phase: the same step');
  assert.equal(c.standIn(crystal(23), 1, 24).phase, 20, 'round the loop');
  assert.equal(c.standIn(crystal(1), 1, 24).phase, 3);
  const w = new BakeCache();
  put(w, crystal(2), 1); put(w, crystal(19), 1);
  assert.equal(w.standIn(crystal(23), 1, 24).phase, 2, 'the loop wraps: 23 is 3 from 2, 4 from 19');
  assert.equal(w.standIn(crystal(23), 1).phase, 19, 'not a loop: straight');
  // the same look at another step beats any other phase
  put(c, crystal(10), 3);
  assert.equal(c.standIn(crystal(10), 1, 24).step, 3);
  assert.equal(phaseGap(1, 23, 24), 2); assert.equal(phaseGap(1, 23), 22); assert.equal(phaseGap(5, 5, 24), 0);
  // every look asked for gets something: an image of its loop, or null for the silhouette (bake.js draws it)
  for (let ph = 0; ph < 24; ph++) assert.ok(c.standIn(crystal(ph), 1, 24) || c.has(bakeKey(crystal(ph), 1)));
});

test('wc3town bake: a look\'s image is cropped to its solids projected, outline and all', () => {
  const at = { B: 100, cy: -70 }, px = squarePx(100, 2, 1), P = projection(at);
  const unit = { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] };
  // a 20 × 20 × 40 box standing on the anchor
  const M = [20, 0, 0, 0, 0, 20, 0, 0, 0, 0, 40, 0, 0, 0, 20, 1];
  const [x0, y0, x1, y1] = projectBounds([{ ...unit, M }], P, px, 0);
  // every corner, placed on the map, lands inside; the box is tight
  const sq = placeOf(at), toPx = (q) => [((q[0] - sq.x) / sq.w) * px, ((q[1] - sq.y) / sq.h) * px];
  const xs = [], ys = [];
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? 10 : -10, i & 2 ? 10 : -10, i & 4 ? 40 : 0], [x, y] = toPx(mapPoint(at, p));
    xs.push(x); ys.push(y);
  }
  assert.equal(x0, Math.floor(Math.min(...xs))); assert.equal(x1, Math.ceil(Math.max(...xs)));
  assert.equal(y0, Math.floor(Math.min(...ys))); assert.equal(y1, Math.ceil(Math.max(...ys)));
  const m = projectBounds([{ ...unit, M }], P, px, 4);
  assert.deepEqual(m, [x0 - 4, y0 - 4, x1 + 4, y1 + 4], 'grown for the outline');
  assert.deepEqual(projectBounds([{ ...unit, M: [500, 0, 0, 0, 0, 500, 0, 0, 0, 0, 500, 0, 0, 0, 0, 1] }], P, px), [0, 0, px, px], 'within the square');
  assert.deepEqual(projectBounds([], P, px), [0, 0, 1, 1], 'nothing: a pixel');
  const lb = localBounds([{ ...unit, M }]);
  assert.deepEqual(lb, { min: [-10, -10, 0], max: [10, 10, 40] });
  // where the crop goes, in map pixels, and what it costs
  const c = cropPlace([40, 60, 140, 260], 400, 100);
  assert.deepEqual(c, { sx: 40, sy: 60, sw: 100, sh: 200, ox: 20, oy: 30, w: 50, h: 100, bytes: 100 * 200 * 4 });
});

/** Runs the queue's frames until it's empty (or n frames), as bake.js's run() does: each frame's steps. */
function frames(q, n = 100, ask = () => {}) {
  const out = [];
  for (let now = 1; now <= n && q.size; now++) {
    ask(now);
    const steps = []; let left = q.frame, s;
    while ((s = q.next(left, now))) { steps.push(s); q.done(s); left -= s.cost; }
    out.push(steps);
  }
  return out;
}

test('wc3town bake: a castle-sized look is baked in parts of 40 solids, one a frame, then copied out', () => {
  const q = new BakeQueue();
  q.add('castle', 523, 0);
  const f = frames(q, 100, (now) => q.seen('castle', now));
  assert.equal(f.length, 15, '14 parts and the finish');
  f.forEach((steps) => assert.equal(steps.length, 1, 'one step a frame'));
  const parts = f.flat().filter((s) => s.kind === 'part');
  assert.equal(parts.length, 14);
  assert.deepEqual(parts.map((s) => [s.from, s.to]), Array.from({ length: 14 }, (_, i) => [i * 40, Math.min(523, i * 40 + 40)]));
  assert.ok(parts.every((s, i) => s.first === (i === 0)), 'the target cleared once, at the first part: its depth kept between');
  assert.ok(parts.every((s) => s.cost <= PART));
  assert.equal(f.at(-1)[0].kind, 'finish');
});

test('wc3town bake: a frame bakes at most its solids; small looks whole, beside the big look\'s one part', () => {
  const q = new BakeQueue({ frame: 120, part: 40 });
  q.add('castle', 523, 0);
  const towers = Array.from({ length: 12 }, (_, i) => `tower${i}`);
  for (const t of towers) q.add(t, 62, 0);
  const f = frames(q, 100, (now) => { q.seen('castle', now); for (const t of towers) q.seen(t, now); });
  for (const steps of f) {
    assert.ok(steps.reduce((a, s) => a + s.cost, 0) <= 120, 'within the frame\'s solids');
    assert.ok(steps.filter((s) => s.kind !== 'whole').length <= 1, 'one part of the big look a frame');
  }
  assert.ok(f.flat().filter((s) => s.kind === 'whole').length === 12);
  assert.equal(f.flat().filter((s) => s.kind === 'finish').length, 1);
  assert.ok(f.length <= 16, `${f.length} frames: the towers ride along beside the castle`);
});

test('wc3town bake: one big look at a time in the render target; a look the view left is dropped', () => {
  const q = new BakeQueue();
  q.add('castleA', 200, 0); q.add('castleB', 200, 0);
  let s = q.next(q.frame, 1); assert.equal(s.key, 'castleA'); q.done(s);
  assert.equal(q.next(q.frame - s.cost, 1), null, 'B waits: the target holds A');
  // A is no longer asked for: dropped when its turn comes, and B starts
  q.seen('castleB', 2); q.seen('castleB', 3);
  s = q.next(q.frame, 3);
  assert.equal(s.key, 'castleB'); assert.ok(s.first);
  assert.ok(!q.has('castleA')); assert.equal(q.dropped, 1);
  assert.equal(q.big, null, 'the target is free for B');
  q.done(s); assert.equal(q.big.key, 'castleB');
  // a look over the frame's budget alone is big; a whole one bigger than what's left waits for the next frame
  const r = new BakeQueue({ frame: 120 });
  assert.equal(r.add('x', 121, 0).big, true); assert.equal(r.add('y', 120, 0).big, false);
  const w = new BakeQueue({ frame: 120 });
  w.add('a', 100, 1); w.add('b', 100, 1); w.add('c', 20, 1);
  const f = frames(w, 5, (now) => ['a', 'b', 'c'].forEach((k) => w.seen(k, now)));
  assert.deepEqual(f.map((st) => st.map((x) => x.key)), [['a', 'c'], ['b']]);
});

test('wc3town bake: a look with no silhouette of its own stands in as one box round most of its volume, in its main colour', () => {
  const unit = { min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] };
  const boxAt = (c, s, material) => ({ ...unit, material, M: [s[0], 0, 0, 0, 0, s[1], 0, 0, 0, 0, s[2], 0, c[0], c[1], c[2], 1] });
  const tower = [
    boxAt([0, 0, 30], [50, 50, 60], 'stone'),             // the drum
    ...Array.from({ length: 30 }, (_, i) => boxAt([25, 0, 5 + i], [2, 3, 4], 'slit')), // many small dark slits
    boxAt([80, -80, 60], [40, 1, 1], 'wood'),               // a bolt sticking far out
    boxAt([0, 0, 75], [56, 56, 30], 'team'),                // the roof
  ];
  const m = massBox(tower);
  assert.equal(m.material, 'stone', 'by volume, not by count');
  assert.deepEqual(m.min, [-28, -28, 0]); assert.deepEqual(m.max, [28, 28, 90], 'the bolt left out');
  assert.equal(massBox([]), null);
});

test('wc3town bake: a tinted copy grows its look in the cache, which drops the least recently used to stay under its cap', () => {
  const dropped = [];
  const c = new BakeCache(1000, (e) => dropped.push(e.key));
  c.set('a', { subject: 'a', bytes: 300, step: 1, phase: 0 });
  c.set('b', { subject: 'b', bytes: 300, step: 1, phase: 0 });
  c.set('c', { subject: 'c', bytes: 300, step: 1, phase: 0 });
  c.grow('c', 50);
  assert.equal(c.bytes, 950);
  assert.equal(c.get('c').bytes, 350);
  c.grow('b', 200); // (b, used before c: a goes)
  assert.deepEqual(dropped, ['a']);
  assert.equal(c.bytes, 850);
  assert.equal(c.evictions, 1);
  c.grow('nope', 10);
  assert.equal(c.bytes, 850);
  c.grow('c', 900); // (over the cap on its own: everything else goes, never it)
  assert.deepEqual(dropped, ['a', 'b']);
  assert.ok(c.has('c'));
  assert.equal(c.peak, 1250);
});
