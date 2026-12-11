// Human's harbour: on a block in the
// quarter its agents are wharf storehouses, lighthouses, slips, customs houses and fish markets, by place, neighbours
// differing; each grows up the race's ladder (in scaffold to 60K, a level a step to 700K, its annexes at 700K and 2M),
// always under the guard tower's apex plus the works' margin; drawn flat with no WebGL, in every state, with its card's
// line and its picture in its panel; and the sheet says it's not a works (it sends out no wagons).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-harbour-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const { towerHooks, QUARTERS, quarterOf } = await import('../public/themes/wc3town.js');
const Q = await import('../public/themes/wc3town/js/quarters-plan.js');
const { HARBOUR: HOMES } = await import('../public/themes/wc3town/js/harbour-plan.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const town = THEMES.wc3town;
const K = 1e3, M = 1e6;
const TOKENS = [0, 10 * K, 30 * K, 50 * K, 60 * K, 300 * K, 600 * K, 700 * K, 1.2 * M, 2 * M, 9 * M];
const COTTAGES = '/home/me/harbour';

/** A 2D context that takes anything, counting what's filled. */
function recorder() {
  const n = { fill: 0 };
  const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'fill' || k === 'fillRect' ? () => { n.fill++; } : () => {}),
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, n };
}

test('Human harbour: five kinds, each its title and two annexes; the Harbour hands them out, Change look reaches them', () => {
  assert.deepEqual(HOMES.NAMES, ['wharfstore', 'lighthouse', 'slip', 'customs', 'fishmarket']);
  assert.equal(QUARTERS.harbor, HOMES);
  for (const k of HOMES.NAMES) {
    assert.ok(HOMES.TITLES[k]);
    assert.equal(HOMES.KINDS[k].annexes.length, 2);
    assert.equal(quarterOf(k), HOMES);
  }
  chooseZone(COTTAGES, 'harbor');
  const H = towerHooks({ palette: 'A' });
  const on = Array.from({ length: 10 }, (_, station) => H.kindOf({ id: `c${station}`, station, plotKey: COTTAGES, a: {} }));
  for (const k of on) assert.ok(HOMES.has(k), `a harbour building on a Harbour block (${k})`);
  assert.equal(new Set(on).size, 5, 'all five handed out in turn');
  for (let i = 1; i < on.length; i++) assert.notEqual(on[i], on[i - 1]);
});

test('Human harbour: each grows with its tokens and stays under the guard tower\'s apex (plus the margin), under the keep', () => {
  for (const kind of HOMES.NAMES) {
    let last = 0;
    for (const tk of TOKENS) {
      const g = HOMES.geomOf(HOMES.stageOf(tk, kind));
      assert.ok(g.apex >= last - 0.001, `${kind} at ${tk}: ${g.apex} ≥ ${last}`);
      assert.ok(g.apex <= Q.APEX_CAP, `${kind} at ${tk}: ${g.apex} under ${Q.APEX_CAP}`);
      assert.ok(g.parts.length > 3, `${kind}: its solids`);
      last = g.apex;
    }
    assert.ok(HOMES.geomOf(HOMES.stageOf(2 * M, kind)).apex > HOMES.geomOf(HOMES.stageOf(60 * K, kind)).apex, `${kind}: grows`);
    assert.ok(HOMES.geomOf(HOMES.stageOf(2 * M, kind)).parts.length > HOMES.geomOf(HOMES.stageOf(600 * K, kind)).parts.length, `${kind}: its annexes`);
  }
});

test('Human harbour: the card says what it is and what comes next', () => {
  assert.equal(HOMES.line(300 * K, 'lighthouse'), "Lighthouse · the keeper's cottage at 700K");
  assert.equal(HOMES.line(1 * M, 'wharfstore'), 'Wharf storehouse · a moored cog at 2M');
  assert.equal(HOMES.line(3 * M, 'fishmarket'), 'Fish market');
  assert.match(HOMES.line(10 * K, 'slip'), /^Shipwright's slip going up · its saw-pit shed at 700K$/);
  const e = { id: 'card', station: 0, plotKey: '/home/me/harbour', a: { tokensUsed: 800 * K, key: 'kcard' } };
  chooseZone('/home/me/harbour', 'harbor');
  assert.match(town.buildingLine(e), /^(Wharf storehouse|Lighthouse|Shipwright's slip|Customs house|Fish market) · .+ at 2M$/);
});

test('Human harbour: drawn flat (no WebGL) in every state and stage, its picture in its panel, its shadow; not a works', () => {
  for (const kind of HOMES.NAMES) for (const tk of TOKENS) for (const vs of ['tool', 'idle', 'asleep', 'error', 'rested']) {
    const { ctx, n } = recorder();
    const r = HOMES.drawAgent(ctx, 0, 0, { tokens: tk, vs, t: 3.2, team: '#e01f1f', kind, place: 'p1' });
    assert.ok(n.fill > 3 && Number.isFinite(r.top), `${kind} ${tk} ${vs}`);
  }
  chooseZone(COTTAGES, 'harbor');
  const { ctx } = recorder();
  const e = { id: 'm1', gx: 1, gy: 1, station: 0, plotKey: COTTAGES, a: { tokensUsed: 900 * K, key: 'km1' } };
  town.drawStation(ctx, e, { vs: 'tool', t: 1, band: '#e01f1f' });
  assert.equal(e.works, false, 'the harbour sends out no wagons');
  assert.ok(Number.isFinite(e.towerTop));
  town.drawPlotShadow?.(ctx, { key: COTTAGES, ox: 0, oy: 0, ents: [e] }, {});
  town.drawAgent(ctx, 0, 0, { agent: { id: 'm1', key: 'km1', vs: 'idle' }, t: 1 });
});

test('Human harbour: every solid stands on its own plot (within the works\' ±0.9 squares), at every stage', () => {
  for (const kind of HOMES.NAMES) for (const tk of TOKENS) {
    for (const p of HOMES.geomOf(HOMES.stageOf(tk, kind)).parts) {
      assert.ok(p.x >= -0.95 && p.y >= -0.95 && p.x + p.w <= 0.95 && p.y + p.d <= 0.95, `${kind} at ${tk}: a ${p.t} at ${[p.x, p.y, p.w, p.d].map((v) => v.toFixed(2))}`);
    }
  }
});
