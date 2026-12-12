// Human's agent building, the tower (docs/specs/warcraft-town.md §5): the ladder's steps (built to 60K, a storey
// at 220K, 380K and 540K, guard at 700K, cannon 7 or arcane 8 at 2M), a top tier never shorter than the one before,
// cannon or arcane by place so neighbours differ, Change look between them and no Change crown, the three palettes,
// the upgrade moment (seen only on the screen, once, cued at its end), and that three.js is loaded only when it's
// drawn. (How it looks is checked in the browser: public/themes/wc3town/test-tower.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-tower-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const T = await import('../public/themes/wc3town/js/tower-plan.js');
const { momentOf } = await import('../public/themes/wc3town/js/ladder.js');
const { towerHooks } = await import('../public/themes/wc3town.js');
const { stepOf } = await import('../public/townflow/ladder.js');
const { CUES } = await import('../public/townflow/sound.js');
const town = THEMES.wc3town;
const K = 1e3, M = 1e6;

/** A 2D context that takes every call and does nothing; on a canvas 1600×1000 under transform m (the camera). */
const ctxAt = (m = { a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) => new Proxy({ canvas: { width: 1600, height: 1000 } }, {
  get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => m : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
  set: (o, k, v) => { o[k] = v; return true; },
});

test('tower ladder: built in scaffold to 60K, a storey at 220K, 380K and 540K, guard at 700K, the top at 2M', () => {
  assert.deepEqual(T.STEPS, [0, 20 * K, 40 * K, 60 * K, 220 * K, 380 * K, 540 * K, 700 * K, 2 * M]);
  for (let tokens = 0; tokens <= 2.2 * M; tokens += 7 * K) assert.deepEqual(T.stepAt(tokens), stepOf(T.LADDER, tokens), `Town flow's step table, at ${tokens}`);
  const at = (tokens, kind) => { const s = T.stageOf(tokens, kind); return [s.kind, s.storeys, s.roofed]; };
  assert.deepEqual(at(0), ['scout', 0, false]);
  assert.deepEqual(at(20 * K), ['scout', 1, false]);
  assert.deepEqual(at(40 * K), ['scout', 2, false]);
  assert.deepEqual(at(60 * K - 1), ['scout', 2, false]);
  assert.deepEqual(at(60 * K), ['scout', 3, true], 'finished at 60K: a scout tower of 3 storeys');
  assert.deepEqual(at(220 * K), ['scout', 4, true]);
  assert.deepEqual(at(380 * K), ['scout', 5, true]);
  assert.deepEqual(at(540 * K), ['scout', 6, true]);
  assert.deepEqual(at(700 * K, 'arcane'), ['guard', 7, true], 'the guard tower keeps all 7');
  assert.deepEqual(at(2 * M, 'cannon'), ['cannon', 7, true], 'the cannon keeps 7 (the prototype dropped it to 6)');
  assert.deepEqual(at(2 * M, 'arcane'), ['arcane', 8, true], 'the arcane one more');
  assert.deepEqual(at(50 * M, 'cannon'), ['cannon', 7, true], 'past 2M nothing grows');
  assert.deepEqual([0, 699 * K, 700 * K, 2 * M - 1, 2 * M].map(T.tierOf), [0, 0, 1, 1, 2]);
});

test('tower ladder: the storey going up stands in scaffold in sixths, to 700K, and each sixth is its own look', () => {
  for (let i = 0; i < 6; i++) assert.equal(T.stageOf(220 * K + (i + 0.5) * (160 * K / 6)).part, i);
  assert.equal(T.stageOf(10 * K).part, 3, 'the first storey half up at 10K');
  assert.equal(T.stageOf(699 * K).part, 5, 'up to 700K');
  assert.equal(T.stageOf(1.5 * M).part, 0, 'the guard tower has nothing going up');
  const names = new Set();
  for (let tokens = 0; tokens <= 2.1 * M; tokens += 2 * K) names.add(T.lookName(T.stageOf(tokens, 'cannon')));
  assert.ok(names.size >= 29 && names.size <= 45, `about 29 looks over a tower's life (${names.size})`);
});

test('a top tier is never shorter than the one before it (guard ~156; the cannon\'s gun platform raised)', () => {
  const apex = (tokens, kind) => T.geomOf(T.stageOf(tokens, kind)).apex;
  for (const kind of T.KINDS) {
    let last = 0;
    for (const tokens of [60 * K, 220 * K, 380 * K, 540 * K, 700 * K, 2 * M]) { const a = apex(tokens, kind); assert.ok(a >= last, `${kind} at ${tokens}: ${a} ≥ ${last}`); last = a; }
  }
  assert.ok(Math.abs(T.GUARD_APEX - 156) < 6, `the guard tower's apex about 156 (${T.GUARD_APEX})`);
  assert.ok(apex(2 * M, 'cannon') >= T.GUARD_APEX, 'the cannon tower at least as high as the guard');
  assert.ok(Math.abs(apex(2 * M, 'arcane') - 160) < 6, 'the arcane tower about 160');
  assert.ok(apex(2 * M, 'cannon') < 195, 'under the castle\'s keep (195)');
});

test('every step renders in all three palettes: each its own colours and its own look', () => {
  const stone = new Set(['A', 'B', 'C'].map((p) => T.coloursOf(p, '#e01f1f').stone));
  assert.equal(stone.size, 3);
  for (const p of ['A', 'B', 'C']) {
    const c = T.coloursOf(p, '#2a5cff');
    assert.equal(c.team, '#2a5cff');
    for (const tokens of T.STEPS) for (const kind of T.KINDS) {
      const st = T.stageOf(tokens, kind), g = T.geomOf(st);
      assert.ok(T.lookName(st, p).startsWith(`${p}.`));
      for (const m of T.massOf(st, g)) assert.match(c[m.material], /^#[0-9a-f]{6}$/, `${m.material} in palette ${p}`);
    }
  }
});

test('cannon or arcane by place: neighbours on a block differ, Change look steps from one to the other, no Change crown', () => {
  const H = towerHooks({ palette: 'A' });
  for (const plot of ['/home/me/a', '/home/me/b']) {
    const kinds = Array.from({ length: 10 }, (_, station) => H.kindOf({ id: `x${station}`, station, plotKey: plot, a: {} }));
    for (let i = 1; i < kinds.length; i++) assert.notEqual(kinds[i], kinds[i - 1], `stations ${i - 1} and ${i} on ${plot}`);
  }
  const e = { id: 'agent-1', station: 0, plotKey: '/home/me/a', a: { key: 'session-1' } };
  const was = H.kindOf(e);
  const r = H.changeLook(e, 'kind', 1);
  assert.equal(r.works, false);
  assert.notEqual(H.kindOf(e), was, 'Change look: the other Kind');
  assert.match(r.title, /^(cannon|arcane) tower$/);
  H.changeLook(e, 'kind', -1);
  assert.equal(H.kindOf(e), was, 'and Shift back (the five works follow the Kinds: test/wc3town-works.test.js)');
  assert.equal(H.lookHas(e, 'crown'), false, 'Change crown is off for Human');
  assert.equal(T.towerLine(1.5 * M, 'arcane'), 'Guard tower · becomes an arcane tower at 2M');
  assert.equal(T.towerLine(2 * M, 'cannon'), 'Cannon tower');
});

test("a tower's team colour is its block's castle colour, whatever its model (§11.2)", async () => {
  const { castleColour, PLAYER } = await import('../public/themes/wc3town/js/players.js');
  const e = (plotKey, model, roof) => ({ id: `${plotKey}-${model}`, station: 0, plotKey, plot: roof ? { key: plotKey, roof } : null, a: { model } });
  const byProject = towerHooks({ palette: 'A', colour: 'project' });
  for (const plot of ['/home/me/a', '/home/me/b', '/home/me/c']) {
    const want = castleColour('project', plot);
    assert.equal(byProject.teamOf(e(plot, 'claude-opus-5-5')), want, `${plot}: its castle's`);
    assert.equal(byProject.teamOf(e(plot, 'claude-haiku-5-5')), want, `${plot}: the same for another model`);
  }
  assert.equal(towerHooks({ palette: 'A', colour: 'red' }).teamOf(e('/home/me/a', 'x')), PLAYER.red, 'one colour for all your towns');
  assert.equal(towerHooks({ palette: 'A', colour: 'hue' }).teamOf(e('/home/me/a', 'x', '#123456')), '#123456', "City's free hue: its project's");
});

test('the upgrade moment: only when a tier is crossed on the screen; first seen, it just stands; one moment for a jump', () => {
  const seen = new Map();
  assert.equal(momentOf(seen, 'a', 1, 0), null, 'first seen at its tier: no moment');
  assert.equal(momentOf(seen, 'a', 1, 1), null);
  const m0 = momentOf(seen, 'a', 2, 10);
  assert.deepEqual([m0.since, m0.rise, m0.cue], [0, 0, false], 'crossed: the new top starts up in its scaffold');
  const rises = [0.5, 1.4, 2.1, 2.8, 3.5, 3.9].map((s) => momentOf(seen, 'a', 2, 10 + s).rise);
  assert.deepEqual(rises, [...rises].sort((x, y) => x - y), 'in sixths, upward');
  assert.equal(rises.at(-1), 5);
  const off = momentOf(seen, 'a', 2, 14.1);
  assert.deepEqual([off.rise, off.cue], [null, true], 'at about 4 s the scaffold comes off, and the cue');
  assert.equal(momentOf(seen, 'a', 2, 14.3).cue, false, 'cued once');
  assert.equal(momentOf(seen, 'a', 2, 15.1), null, 'about 5 s in all');
  // off the screen: it just stands at the new tier
  momentOf(seen, 'b', 0, 0);
  assert.equal(momentOf(seen, 'b', 1, 1, false), null);
  assert.equal(momentOf(seen, 'b', 1, 2, true), null, 'not played late, once it comes into view');
  // across both tiers in one update: one moment, to the top
  momentOf(seen, 'c', 0, 0);
  assert.ok(momentOf(seen, 'c', 2, 1));
  assert.equal(seen.get('c').tier, 2);
});

test('the sheet draws each agent\'s tower: every state, every step; the moment\'s cue placed from the tower, behind Tier sound', () => {
  assert.notEqual(town.drawStation, THEMES.city.drawStation);
  assert.notEqual(town.drawOverlay, THEMES.city.drawOverlay);
  const ctx = ctxAt();
  for (const vs of ['thinking', 'tool', 'responding', 'blocked', 'error', 'done', 'asleep', 'idle', 'rested']) {
    for (const tokens of [...T.STEPS, 3 * M]) {
      const e = { id: `${vs}-${tokens}`, gx: 1, gy: 1, station: 1, plotKey: '/home/me/a', a: { tokensUsed: tokens, key: `k-${vs}` } };
      const hit = town.drawStation(ctx, e, { vs, t: 3, band: '#e01f1f' });
      assert.ok(hit.y0 < hit.y1 && Number.isFinite(e.towerTop), `${vs} at ${tokens}`);
      town.drawOverlay(ctx, e, { vs, t: 3, a: e.a, selected: false, hovered: false, zoom: 1 });
    }
  }
  town.drawAgent(ctx, 0, 0, { agent: { id: 'p', key: 'k', vs: 'tool', tokensUsed: 10 }, t: 1, band: '#2a5cff' });
  town.drawPlotShadow(ctx, { key: '/home/me/a', ox: 0, oy: 0, ents: [{ gx: 1, gy: 1, id: 'x', station: 0, plotKey: '/home/me/a', a: { tokensUsed: 2 * M } }] }, {});
  // the cue at the end of the moment
  CUES.length = 0;
  const e = { id: 'crossing', gx: 1, gy: 1, station: 0, plotKey: '/home/me/a', a: { tokensUsed: 699 * K, key: 'kc' } };
  const at = (t) => town.drawStation(ctx, e, { vs: 'tool', t, band: '#e01f1f' });
  at(100); e.a.tokensUsed = 700 * K; at(101); at(103); at(105.2); at(105.5);
  assert.equal(CUES.filter((c) => c.kind === 'upgraded').length, 1, '"Upgrade complete", once');
  assert.ok(Math.abs(CUES[0].pan) <= 0.6, 'panned from the tower');
  CUES.length = 0;
  kept.set('malkuth.wc3town.tierSound', 'false');
  const f = { ...e, id: 'crossing-2', a: { tokensUsed: 699 * K, key: 'kd' } };
  const at2 = (t) => town.drawStation(ctx, f, { vs: 'tool', t, band: '#e01f1f' });
  at2(200); f.a.tokensUsed = 2 * M; at2(201); at2(205.5);
  assert.equal(CUES.length, 0, 'behind the Tier sound setting');
  kept.delete('malkuth.wc3town.tierSound');
  // off the screen: no moment, no cue
  const far = ctxAt({ a: 1, b: 0, c: 0, d: 1, e: -90000, f: 0 }), g = { ...e, id: 'far', a: { tokensUsed: 699 * K, key: 'kf' } };
  town.drawStation(far, g, { vs: 'tool', t: 300, band: '#e01f1f' }); g.a.tokensUsed = 700 * K;
  for (const t of [301, 303, 305.5]) town.drawStation(far, g, { vs: 'tool', t, band: '#e01f1f' });
  assert.equal(CUES.length, 0, 'skipped off the screen');
});

test('three.js comes only when a tower\'s drawn: Human\'s sheet loads tower.js by import(), the plan reads no renderer', () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town.js'), 'utf8'), race = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town/human.js'), 'utf8');
  assert.match(race, /\bimport\(\s*['"]\.\/js\/tower\.js['"]\s*\)/);
  assert.doesNotMatch(src + race, /^import[^;]*from\s*['"][^'"]*(\.\/(wc3town\/)?js\/tower\.js|bakery\.js|kit\.js|solid\/)/m);
  const planSrc = fs.readFileSync(path.join(import.meta.dirname, '../public/themes/wc3town/js/tower-plan.js'), 'utf8');
  assert.doesNotMatch(planSrc, /from\s*['"][^'"]*(solid\/|three|kit\.js|bakery\.js)/, 'the plan reads no renderer');
});
