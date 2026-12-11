// The City's landmarks: a project's block earns a statue, a clock arch, a garden court and a spire on its
// headquarters with all the agent time spent on it, and the moment it does there are fireworks over it and a stadium
// cheers. What they look like is checked in a real browser; these check the thresholds, where each stands (never
// behind a tower), that each draws by day and at night, and the moment one's earned.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIERS, PLACES, HOUR_MS, earned, landmarksOf, underLandmark, landmarkScenery, watch, drawShows, drawSpire, SHOWS, SEEN }
  from '../public/themes/city/js/landmarks.js';
import { plotScenery } from '../public/themes/city/js/block.js';
import { SLOTS, FOOT } from '../public/themes/city/js/skyline.js';
import { HQ, KIND_NAMES, drawBuilding, drawPlotShadow } from '../public/themes/city/js/tower.js';
import { drawWorksOffice } from '../public/themes/city/js/works.js';
import { adoptItems, syncItems, placeItem, showItems, setWall, hear, cheering } from '../public/themes/city/js/build.js';
import { CUES } from '../public/themes/city/js/sound.js';
import { update } from '../public/themes/city/js/light.js';
import { setTickets } from '../public/tickets.js';
import { iso, hash } from '../public/draw.js';
import city from '../public/themes/city.js';
import park from '../public/themes/park.js';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };

const H = HOUR_MS;
// a canvas that draws nothing, and keeps what it was asked to fill with (fillStyle, at each fill or fillRect)
const recorder = () => {
  const o = { globalAlpha: 1, fills: [] };
  return new Proxy(o, {
    get: (t, k) => {
      if (k in t) return t[k];
      if (k === 'fill' || k === 'fillRect') return () => t.fills.push(t.fillStyle);
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 40 });
      return () => {};
    },
    set: (t, k, v) => ((t[k] = v), true),
  });
};
/** Runs f with the clock at hour h (light.js reads the hour off the clock: its darkness, for everything drawn). */
function atHour(h, f) {
  const Real = Date;
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.parse(`2026-11-27T${String(h).padStart(2, '0')}:00:00`)])); } };
  try { update(); } finally { globalThis.Date = Real; }
  try { f(); } finally { update(); }
}

test('city landmarks: earned at 10, 25, 60 and 120 hours of agent time on the project, all told; the card says what next', () => {
  assert.deepEqual(TIERS.map((t) => [t.name, t.hours]), [['Statue', 10], ['Clock arch', 25], ['Garden court', 60], ['Spire', 120]]);
  for (const [h, n] of [[0, 0], [9.99, 0], [10, 1], [24.9, 1], [25, 2], [59.9, 2], [60, 3], [119.9, 3], [120, 4], [9000, 4]]) assert.equal(earned(h * H), n, `${h} h`);
  assert.equal(earned(undefined), 0, 'no time yet: none');
  assert.deepEqual(landmarksOf('/p', { allTimeMs: 0 }), { have: [], next: { name: 'Statue', ms: 10 * H } });
  assert.deepEqual(landmarksOf('/p', { allTimeMs: 30 * H }), { have: ['Statue', 'Clock arch'], next: { name: 'Garden court', ms: 30 * H } });
  assert.deepEqual(landmarksOf('/p', { allTimeMs: 600 * H }), { have: ['Statue', 'Clock arch', 'Garden court', 'Spire'], next: null });
  assert.equal(typeof city.landmarksOf, 'function', "the city's lot card has a Landmarks row");
  assert.equal(park.landmarksOf, undefined, "the park's doesn't");
  assert.equal(city.drawAir, drawShows, 'the fireworks are in the air, over everything standing');
});

test("city landmarks: each stands on the block's front, clear of every tower's place, and no tower's ever in front of one", () => {
  const towers = SLOTS.map(([x, y]) => [x, y, x + FOOT, y + FOOT]);
  const overlaps = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
  const span = ([x0, y0, x1, y1]) => [x0 - y1, x1 - y0]; // (across the screen: x - y, from its left corner to its right)
  const p = { key: '/p/one', ox: 0, oy: 0, ents: [] };
  const depth = Object.fromEntries(landmarkScenery(p, 3).map((s) => [s.kind, s.d]));
  const hq = [HQ[0], HQ[1], HQ[0] + HQ[2], HQ[1] + HQ[3]];
  for (const [id, b] of Object.entries(PLACES)) {
    assert.ok(b[0] >= 0 && b[1] >= 0 && b[2] <= 10 && b[3] <= 10, `${id}: on the block`);
    assert.ok(!overlaps(b, hq, 0.3), `${id}: clear of the headquarters`);
    for (const [i, t] of towers.entries()) {
      assert.ok(!overlaps(b, t, 0.08), `${id}: clear of tower place ${i}`);
      const [a0, a1] = span(b);
      const [b0, b1] = span(t);
      if (a0 < b1 && b0 < a1) assert.ok(depth[id] > t[0] + t[1] + FOOT, `${id}: in front of tower place ${i}, which it's across the screen from`);
    }
    for (const [other, c] of Object.entries(PLACES)) if (other !== id) assert.ok(!overlaps(b, c, 0.15), `${id} and ${other}: apart`);
  }
});

test('city landmarks: on the block as earned, each a piece of its scenery, and the street trees give way to them', () => {
  const p = { key: '/p/one', ox: -16, oy: -4, ents: [], roof: '#3f7fbf' };
  const kinds = (h) => plotScenery(p, { allTimeMs: h * H }).map((s) => s.kind);
  const count = (list, k) => list.filter((x) => x === k).length;
  const none = kinds(0);
  assert.equal(count(none, 'tree'), 7, 'none earned: all seven street trees');
  assert.ok(!none.some((k) => ['statue', 'arch', 'garden'].includes(k)));
  assert.deepEqual(['statue', 'arch', 'garden'].map((k) => count(kinds(10), k)), [1, 0, 0]);
  assert.deepEqual(['statue', 'arch', 'garden'].map((k) => count(kinds(25), k)), [1, 1, 0]);
  assert.deepEqual(['statue', 'arch', 'garden'].map((k) => count(kinds(120), k)), [1, 1, 1], 'the spire is on the headquarters: not here');
  assert.equal(count(kinds(10), 'tree'), 6, 'the statue takes a street tree\'s place');
  assert.equal(count(kinds(60), 'tree'), 5, 'and the garden another\'s');
  // no tree left standing in one
  const trees = [[1.6, 9.45], [3.6, 9.45], [5.1, 9.45], [7.6, 9.45], [9.6, 2.6], [9.6, 5.1], [9.6, 7.6]];
  const left = trees.filter(([x, y]) => !underLandmark(4, x, y, 0.05));
  for (const [x, y] of left) for (const [id, b] of Object.entries(PLACES)) assert.ok(!(x > b[0] - 0.2 && x < b[2] + 0.2 && y > b[1] - 0.2 && y < b[3] + 0.2), `the tree at ${x},${y} clear of the ${id}`);
});

test('city landmarks: each draws, by day and at night, on a block anywhere on the map; the spire on every kind of headquarters', () => {
  for (const hour of [13, 22]) {
    atHour(hour, () => {
      for (const [ox, oy] of [[8, 8], [-16, -4], [-28, -28]]) {
        const p = { key: `/p/${ox},${oy}`, name: 'one', ox, oy, ents: [], roof: '#3f7fbf' };
        for (const s of landmarkScenery(p, 3)) {
          const ctx = recorder();
          s.draw(ctx, 12.3);
          assert.ok(ctx.fills.length > 10, `${s.kind} at ${hour}:00: drawn`);
          assert.ok(ctx.fills.every((f) => typeof f === 'string' || (f && typeof f === 'object')), `${s.kind} at ${hour}:00 (${ox},${oy}): every fill a colour`);
        }
      }
      // the spire on a headquarters of each kind, and on a works office: drawn with it, its hit box taller
      const seen = new Set();
      for (let i = 0; seen.size < KIND_NAMES.length && i < 400; i++) {
        const p = { key: `/p/hq${i}`, name: 'hq', ox: 8, oy: 8, ents: [], roof: '#c0563a' };
        const without = recorder();
        const a = drawBuilding(without, p, { t: 1, lot: { allTimeMs: 0 } });
        const withSpire = recorder();
        const b = drawBuilding(withSpire, p, { t: 1, lot: { allTimeMs: 120 * H } });
        const kind = KIND_NAMES[hash(p.key) % KIND_NAMES.length];
        if (seen.has(kind)) continue;
        seen.add(kind);
        assert.ok(withSpire.fills.length > without.fills.length + 10, `a ${kind} headquarters: its spire drawn`);
        assert.ok(b.y0 < a.y0 - 30, `a ${kind} headquarters: its hit box up round its spire`);
        drawPlotShadow(recorder(), p, { lot: { allTimeMs: 120 * H } });
      }
      assert.equal(seen.size, KIND_NAMES.length, 'every kind tried');
      const p = { key: '/p/works', name: 'works', ox: 8, oy: 8, ents: [], roof: '#c0563a' };
      const plain = recorder();
      drawWorksOffice(plain, p, { t: 1, lot: { allTimeMs: 0 } });
      const tall = recorder();
      drawWorksOffice(tall, p, { t: 1, lot: { allTimeMs: 600 * H } });
      assert.ok(tall.fills.length > plain.fills.length + 10, 'a works office: its spire drawn');
      assert.ok(drawSpire(recorder(), 0, 0, 47, '#c0563a', 1) > 47 + 60, 'the spire: well over its roof');
    });
  }
});

test("city landmarks: the moment one's earned, fireworks over its block; none for what a block had when the page opened", () => {
  SHOWS.splice(0);
  const times = { '/w/a': 30 * H, '/w/b': 0 };
  const plots = new Map(Object.keys(times).map((key, i) => [key, { key, name: key.slice(3), ox: i * 12 - 4, oy: -4 }]));
  const w = { t: 100, date: null, plots, lotInfo: (k) => ({ allTimeMs: times[k] || 0 }), woken: 0, wake() { this.woken++; } };
  assert.deepEqual(watch(w), [], "the day's not in yet: nothing");
  assert.equal(SEEN.has('/w/a'), false, 'and nothing kept: every block has none till it is');
  w.date = '2026-11-27';
  assert.deepEqual(watch(w), [], 'first seen: it has what it has, no fireworks');
  assert.equal(SHOWS.length, 0);
  times['/w/a'] = 59 * H;
  assert.deepEqual(watch(w), [], 'more time, no new landmark');
  times['/w/a'] = 61 * H;
  assert.deepEqual(watch(w), [{ key: '/w/a', name: 'a', landmark: 'Garden court', n: 3 }], 'the garden court earned');
  assert.ok(SHOWS.length >= 5, 'rockets');
  const [cx, cy] = iso(plots.get('/w/a').ox + 4.5, plots.get('/w/a').oy + 4.5);
  assert.ok(SHOWS.every((s) => Math.abs(s.to[0] - cx) < 160 && s.to[1] < cy - 150), 'bursting high over its block');
  assert.deepEqual(watch(w), [], 'once');
  assert.ok(w.woken > 0, 'the map kept smooth while they go up');
  times['/w/b'] = 600 * H; // (a lot joined onto it, say: from none to all four at once)
  assert.deepEqual(watch(w), [{ key: '/w/b', name: 'b', landmark: 'Spire', n: 4 }], 'several at once: one moment, for the last');
  plots.set('/w/c', { key: '/w/c', name: 'c', ox: 20, oy: -4 });
  times['/w/c'] = 600 * H;
  assert.deepEqual(watch(w), [], 'a block that comes onto the map with landmarks: none');
  // they go up, burst and are gone
  for (let t = 100; t < 112; t += 0.1) { w.t = t; watch(w); drawShows(recorder()); }
  assert.equal(SHOWS.length, 0, 'all gone after');
});

test('city landmarks: a stadium cheers a landmark earned, a star on its scoreboard', () => {
  const T0 = Date.parse('2026-11-27T12:00:00');
  setWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  setTickets({ prompts: 0, tools: 1000 });
  syncItems(() => {});
  showItems(true);
  CUES.splice(0);
  const times = { '/s/a': 20 * H };
  const plots = new Map([['/s/a', { key: '/s/a', name: 'alpha', ox: 8, oy: -4 }]]);
  const w = { t: 50, date: '2026-11-27', plots, lotInfo: (k) => ({ allTimeMs: times[k] }), wake() {}, ents: new Map(),
    bounds: { minX: -40, maxX: 40, minY: -40, maxY: 40 }, W: 1600, H: 1000, cam: { ...(([x, y]) => ({ x, y }))(iso(21.5, 21.5)), z: 1 } };
  hear(w);
  assert.equal(cheering(), null, 'nothing earned: no cheer');
  times['/s/a'] = 26 * H;
  setWall(() => T0 + 1e3);
  hear(w);
  assert.equal(cheering()?.mark, '★', 'no stadium, but its scoreboard would say so');
  assert.deepEqual(CUES.splice(0).map((c) => c.kind), [], 'no stadium: no crowd heard');
  placeItem({ kind: 'stadium' }, [20, 20]);
  times['/s/a'] = 61 * H;
  setWall(() => T0 + 60e3);
  hear(w);
  const c = cheering();
  assert.deepEqual([c?.name, c?.mark], ['alpha', '★'], 'the project, with a star');
  assert.deepEqual(CUES.splice(0).map((x) => x.kind), ['cheer'], 'and the crowd heard');
  SHOWS.splice(0);
});
