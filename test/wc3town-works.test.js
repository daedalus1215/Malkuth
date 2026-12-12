// Human's works and estate (docs/specs/warcraft-town.md §16): every works at every step and annex draws; each
// stays near the guard tower's apex and under the castle's keep; an industrial block hands out works by place (the
// two Kinds elsewhere); Change look runs through the five works both ways with no Change crown; the upgrade moment at
// 700K and 2M, once each, only when seen, cued behind Tier sound; the card names the works and the zones are Human's;
// the castle stays on an industrial lot, with its cinder yard and wagon yard; and the estate's pieces stand where City's
// estate's do, its braziers low on the ground. (How they look is checked in the browser:
// public/themes/wc3town/test-works.html.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-works-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const W = await import('../public/themes/wc3town/js/works-plan.js');
const T = await import('../public/themes/wc3town/js/tower-plan.js');
const C = await import('../public/themes/wc3town/js/castle-plan.js');
const EST = await import('../public/themes/wc3town/js/estate-plan.js');
const WY = await import('../public/themes/wc3town/js/ways-plan.js');
const { towerHooks, QUARTERS, quarterOf } = await import('../public/themes/wc3town.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const { estateDecor, landOf, noLand } = await import('../public/themes/city/js/country.js');
const { CUES } = await import('../public/townflow/sound.js');
const town = THEMES.wc3town;
const K = 1e3, M = 1e6;
const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** A 2D context that records every call (name and arguments) and every colour set; on a canvas 1600×1000 under m. */
function recorder(m = { a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) {
  const calls = [], fills = [];
  const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => m : k === 'measureText' ? () => ({ width: 10 }) : (...a) => { calls.push([k, a]); }),
    set: (o, k, v) => { if (k === 'fillStyle') fills.push(v); o[k] = v; return true; },
  });
  return { ctx, calls, fills };
}
const LADDER = [0, 10 * K, 20 * K, 40 * K, 59 * K, ...T.STEPS.slice(3), 140 * K, 620 * K, 699 * K, 1.5 * M, 3 * M];
const INDUSTRY = '/home/me/works', MARKET = '/home/me/market';
chooseZone(INDUSTRY, 'industry');

test('every works at every step and annex renders: its plan, its massing drawn on a canvas, its stage its own look', () => {
  for (const w of W.WORKS) {
    const names = new Set();
    for (const tokens of LADDER) {
      const st = W.stageOf(tokens, w), g = W.geomOf(st), mass = W.massOf(st, g);
      assert.ok(Number.isFinite(g.apex) && g.apex > 0 || tokens === 0, `${w} at ${tokens}: an apex`);
      for (const m of mass) assert.match(W.coloursOf('A', '#e01f1f')[m.material], /^#[0-9a-f]{6}$/, `${w}: ${m.material}`);
      const { ctx, calls } = recorder();
      const r = W.drawAgentWorks(ctx, 0, 0, { tokens, vs: 'tool', t: 3, team: '#e01f1f', works: w, place: `${w}${tokens}` });
      assert.ok(calls.length > 0 && Number.isFinite(r.top), `${w} at ${tokens} draws`);
      names.add(W.lookName(st));
    }
    assert.equal(W.stageOf(700 * K, w).annex, 1, `${w}: an annex at 700K`);
    assert.equal(W.stageOf(2 * M, w).annex, 2, `${w}: another at 2M`);
    assert.equal(W.stageOf(699 * K, w).annex, 0);
    assert.equal(W.stageOf(2 * M - 1, w).annex, 1);
    assert.ok(names.size >= LADDER.length - 2, `${w}: each step its own look (${names.size})`);
    // the moment's annex rising in sixths: a look of its own each
    const up = new Set([0, 1, 2, 3, 4, 5].map((u) => W.lookName(W.stageOf(2 * M, w), 'A', u)));
    assert.equal(up.size, 6);
  }
});

test('the works ladder: built in scaffold to 60K, its rising part a step at 220K, 380K, 540K and 700K, each going up in sixths', () => {
  for (const w of W.WORKS) {
    assert.deepEqual([0, 20 * K, 40 * K].map((t) => W.stageOf(t, w).floors), [0, 1, 2], 'its yard in thirds');
    assert.equal(W.stageOf(59 * K, w).built, false);
    assert.deepEqual([60 * K, 220 * K, 380 * K, 540 * K, 700 * K, 2 * M].map((t) => W.stageOf(t, w).rise), [0, 1, 2, 3, 4, 4]);
    const tops = [60 * K, 220 * K, 380 * K, 540 * K, 700 * K].map((t) => W.geomOf(W.stageOf(t, w)).riserTop);
    for (let i = 1; i < tops.length; i++) assert.ok(tops[i] > tops[i - 1], `${w}: its rising part grows at each step`);
    for (let i = 0; i < 6; i++) assert.equal(W.stageOf(220 * K + (i + 0.5) * (160 * K / 6), w).part, i);
    assert.ok(W.geomOf(W.stageOf(300 * K, w)).going, 'the step going up, in its scaffold');
    assert.equal(W.geomOf(W.stageOf(1.5 * M, w)).going, null, 'nothing going up past 700K');
    assert.deepEqual([0, 699 * K, 700 * K, 2 * M].map(W.tierOf), [0, 0, 1, 2], "its tiers are the tower's (the moment's)");
  }
});

test('a works tops out near the guard tower\'s apex, and always under the castle\'s keep', () => {
  const keeps = Array.from({ length: C.VARIANTS }, (_, n) => C.geomOf(C.specOf('whole', 0, C.variantOf(null, n))).apex);
  const lowest = Math.min(...keeps);
  assert.ok(lowest >= 190, `the keep's lowest seeded apex (${lowest})`);
  for (const w of W.WORKS) {
    let top = 0;
    for (const tokens of LADDER) {
      const a = W.geomOf(W.stageOf(tokens, w)).apex;
      assert.ok(a <= T.GUARD_APEX + W.MARGIN, `${w} at ${tokens}: ${a} ≤ the guard tower's ${T.GUARD_APEX.toFixed(1)} + ${W.MARGIN}`);
      assert.ok(a < lowest, `${w} at ${tokens}: under the keep`);
      top = Math.max(top, a);
    }
    assert.ok(top >= T.GUARD_APEX - 15, `${w}: near the guard tower at the top (${top})`);
  }
});

test('an industrial block hands out works by place, neighbours differing; any other block the two Kinds', () => {
  const H = towerHooks({ palette: 'A' });
  const on = (plot) => Array.from({ length: 10 }, (_, station) => H.kindOf({ id: `x${station}`, station, plotKey: plot, a: {} }));
  const works = on(INDUSTRY), kinds = on(MARKET);
  for (const k of works) assert.ok(W.isWorks(k), `a works on an industrial block (${k})`);
  assert.equal(new Set(works).size, 5, 'all five handed out in turn');
  for (let i = 1; i < works.length; i++) assert.notEqual(works[i], works[i - 1], `stations ${i - 1} and ${i}`);
  for (const k of kinds) assert.ok(T.KINDS.includes(k), `a tower Kind elsewhere (${k})`);
  // the sheet sets e.works for a works (the traffic's), not for a tower
  const { ctx } = recorder();
  const e = { id: 'w1', gx: 1, gy: 1, station: 0, plotKey: INDUSTRY, a: { tokensUsed: 300 * K, key: 'kw1' } };
  town.drawStation(ctx, e, { vs: 'tool', t: 1, band: '#e01f1f' });
  assert.equal(e.works, true);
  const f = { id: 't1', gx: 1, gy: 1, station: 0, plotKey: MARKET, a: { tokensUsed: 300 * K, key: 'kt1' } };
  town.drawStation(ctx, f, { vs: 'tool', t: 1, band: '#e01f1f' });
  assert.equal(f.works, false);
});

test('Change look steps cannon → arcane → foundry → workshop → brewery → windmill → storehouse → each quarter\'s → round, Shift back; no Change crown', () => {
  const H = towerHooks({ palette: 'A' });
  const ORDER = ['cannon', 'arcane', ...W.WORKS, ...Object.values(QUARTERS).flatMap((q) => q.NAMES)], N = ORDER.length;
  assert.deepEqual(ORDER.slice(0, 7), ['cannon', 'arcane', 'foundry', 'workshop', 'brewery', 'windmill', 'storehouse']);
  const e = { id: 'cl', station: 0, plotKey: MARKET, a: { key: 'session-cl' } };
  const start = H.kindOf(e), i0 = ORDER.indexOf(start);
  const forward = [], back = [];
  for (let i = 0; i < N; i++) { const r = H.changeLook(e, 'kind', 1); forward.push(H.kindOf(e)); assert.equal(r.works, W.isWorks(r.name) || !!quarterOf(r.name)); }
  assert.deepEqual(forward, ORDER.map((_, i) => ORDER[(i0 + 1 + i) % N]), 'forward through them all, and round');
  for (let i = 0; i < N; i++) { H.changeLook(e, 'kind', -1); back.push(H.kindOf(e)); }
  assert.deepEqual(back, ORDER.map((_, i) => ORDER[(i0 - 1 - i + 2 * N) % N]), 'Shift: back');
  for (let i = 0; i < N; i++) { H.changeLook(e, 'kind', 1); assert.equal(H.lookHas(e, 'crown'), false, `no Change crown (${H.kindOf(e)})`); }
  const r = H.changeLook({ id: 'cl2', station: 1, plotKey: MARKET, a: { key: 'session-cl2' } }, 'kind', 1);
  assert.ok(r.title);
});

test('the upgrade moment on a works: at 700K and at 2M once each while seen, one for a jump, none seen first; cued behind Tier sound', () => {
  const ctx = recorder().ctx;
  const draw = (e, t) => town.drawStation(ctx, e, { vs: 'tool', t, band: '#e01f1f' });
  const upgraded = () => CUES.filter((c) => c.kind === 'upgraded').length;
  CUES.length = 0;
  const e = { id: 'up-1', gx: 1, gy: 1, station: 0, plotKey: INDUSTRY, a: { tokensUsed: 699 * K, key: 'ku1' } };
  draw(e, 100); e.a.tokensUsed = 700 * K; for (const t of [101, 103, 105.2, 105.5, 107]) draw(e, t);
  assert.equal(upgraded(), 1, 'once at 700K');
  e.a.tokensUsed = 2 * M; for (const t of [110, 112, 114.2, 114.5, 116]) draw(e, t);
  assert.equal(upgraded(), 2, 'once more at 2M');
  for (const t of [120, 125, 130]) draw(e, t);
  assert.equal(upgraded(), 2, 'and no more');
  CUES.length = 0;
  const j = { id: 'up-jump', gx: 1, gy: 1, station: 1, plotKey: INDUSTRY, a: { tokensUsed: 600 * K, key: 'ku2' } };
  draw(j, 200); j.a.tokensUsed = 2.5 * M; for (const t of [201, 203, 205.2, 205.5, 207]) draw(j, t);
  assert.equal(upgraded(), 1, 'a jump across both: one moment');
  CUES.length = 0;
  const first = { id: 'up-first', gx: 1, gy: 1, station: 2, plotKey: INDUSTRY, a: { tokensUsed: 2 * M, key: 'ku3' } };
  for (const t of [300, 302, 305, 306]) draw(first, t);
  assert.equal(upgraded(), 0, 'a works seen first just stands');
  // off the screen: none
  const far = recorder({ a: 1, b: 0, c: 0, d: 1, e: -90000, f: 0 }).ctx, g = { id: 'up-far', gx: 1, gy: 1, station: 3, plotKey: INDUSTRY, a: { tokensUsed: 699 * K, key: 'ku4' } };
  town.drawStation(far, g, { vs: 'tool', t: 400, band: '#e01f1f' }); g.a.tokensUsed = 700 * K;
  for (const t of [401, 403, 405.5]) town.drawStation(far, g, { vs: 'tool', t, band: '#e01f1f' });
  assert.equal(upgraded(), 0, 'skipped off the screen');
  // behind Tier sound
  kept.set('malkuth.wc3town.tierSound', 'false');
  const h = { id: 'up-quiet', gx: 1, gy: 1, station: 4, plotKey: INDUSTRY, a: { tokensUsed: 699 * K, key: 'ku5' } };
  draw(h, 500); h.a.tokensUsed = 700 * K; for (const t of [501, 503, 505.5]) draw(h, t);
  assert.equal(upgraded(), 0, 'not with Tier sound off');
  kept.delete('malkuth.wc3town.tierSound');
});

test('the card names the works and what comes below 2M; the block\'s zones read Market quarter and Works quarter', () => {
  assert.equal(W.worksLine(300 * K, 'foundry'), 'Foundry · a second furnace at 700K');
  assert.equal(W.worksLine(1.2 * M, 'windmill'), 'Windmill · a stone granary at 2M');
  assert.equal(W.worksLine(2 * M, 'storehouse'), 'Storehouse');
  assert.match(W.worksLine(10 * K, 'brewery'), /^Brewery going up · a second vat house at 700K$/);
  for (const w of W.WORKS) assert.equal(W.worksLine(3 * M, w), w[0].toUpperCase() + w.slice(1));
  const e = { id: 'card', station: 0, plotKey: INDUSTRY, a: { tokensUsed: 800 * K, key: 'kcard' } };
  assert.match(town.buildingLine(e), /^(Foundry|Workshop|Brewery|Windmill|Storehouse) · .+ at 2M$/);
  assert.match(town.buildingLine({ id: 'card2', station: 0, plotKey: MARKET, a: { tokensUsed: 800 * K, key: 'kcard2' } }), /^Guard tower · becomes /);
  assert.deepEqual(town.zones.map((z) => [z.id, z.label]), [['downtown', 'Market quarter'], ['industry', 'Works quarter'],
    ['residential', 'Cottage quarter'], ['commercial', 'Merchant quarter'], ['harbor', 'Harbour'], ['civic', 'Temple quarter']]);
  assert.deepEqual(THEMES.city.zones.map((z) => z.label), ['Downtown', 'Industrial', 'Residential', 'Commercial', 'Harbor', 'Civic'], "City's own words unchanged");
});

test('the castle stays on an industrial lot: never swapped, its ward and yard packed earth and cinders, a wagon yard by its gate', () => {
  const p = { key: INDUSTRY, ox: 0, oy: 0, ents: [] }, q = { key: MARKET, ox: 0, oy: 0, ents: [] };
  const a = recorder(), b = recorder();
  const hi = town.drawBuilding(a.ctx, p, { t: 1, lot: { allTimeMs: 0 } }), hm = town.drawBuilding(b.ctx, q, { t: 1, lot: { allTimeMs: 0 } });
  assert.deepEqual([hi.y0, hi.x0, hi.x1], [hm.y0, hm.x0, hm.x1], 'the same castle, whatever the zone');
  const o = { ...C.specOf('whole', 0, C.variantOf(INDUSTRY)), works: true }, g = C.geomOf(o);
  assert.match(C.lookName(o), /w$/, 'its own look on an industrial lot');
  assert.doesNotMatch(C.lookName({ ...o, works: false }), /w$/);
  assert.ok(C.massOf(o, g).filter((m) => m.material === 'canvas').length >= 2, 'two or three supply wagons in its silhouette');
  assert.ok(C.WAGONS.length >= 2 && C.WAGONS.length <= 3);
  for (const w of C.WAGONS) assert.ok(w.y > g.R, 'outside the gate');
  // its yard: drawn on its ground in packed earth, only on an industrial lot
  const ys = recorder(), ym = recorder();
  town.drawPlotShadow(ys.ctx, p, { lot: { allTimeMs: 0 } }); town.drawPlotShadow(ym.ctx, q, { lot: { allTimeMs: 0 } });
  assert.ok(ys.fills.includes(C.CINDER.A[0]), 'packed earth on an industrial lot');
  assert.ok(!ym.fills.includes(C.CINDER.A[0]), 'flagstones as ever elsewhere');
  const src = read('public/themes/wc3town/js/castle.js');
  assert.match(src, /o\.works \? 'cinder'/, 'its ward in cinders');
  // City's lorry yard: its lorries and bays left out on an industrial block (the castle's wagon yard stands for them),
  // and no hitching rail there either; elsewhere City's car park is a hitching rail, a horse for each car (§12.1)
  const busy = (key) => ({ key, ox: 0, oy: 0, ents: [1, 2, 3].map((i) => ({ id: `s${i}`, a: {} })) });
  const kinds = (key) => town.plotScenery(busy(key), { allTimeMs: 0 }).map((x) => x.kind);
  assert.ok(!kinds(INDUSTRY).some((k) => ['lorry', 'bays', 'rail', 'horse'].includes(k)), 'no lorries on an industrial block, and no hitching rail');
  const city = THEMES.city.plotScenery(busy(MARKET), { allTimeMs: 0 }).map((x) => x.kind);
  assert.deepEqual(kinds(MARKET), [...city.filter((k) => k !== 'car' && k !== 'bays'), 'horse', 'horse', 'horse', 'rail'], "City's elsewhere, its car park a hitching rail");
});

test('the estate is a wagon yard: each of City\'s estate pieces in its place, one for one; its braziers low, on the ground', () => {
  let n = 0;
  const kinds = new Set();
  landOf({ plots: new Map(), slots: Array.from({ length: 289 }, (_, i) => [(i % 17) - 8, Math.floor(i / 17) - 8]), allTime: { all: 1e12 } }); // (land known, as City's tests have it)
  for (let x = -40; x < 40; x++) for (let y = -40; y < 40; y++) {
    const d = estateDecor(x, y);
    if (!d) continue;
    n++;
    const pc = EST.pieceOf({ ...d, gx: x + d.dx, gy: y + d.dy });
    assert.ok(pc, `City's ${d.type} at ${x},${y} has its piece`);
    assert.equal(pc.kind, EST.FROM_CITY[d.type]);
    kinds.add(pc.kind);
    if (d.type === 'boxes') assert.equal(pc.n, d.n, 'as high as its stack');
  }
  noLand();
  assert.ok(n > 100);
  assert.deepEqual([...kinds].sort(), ['brazier', 'goods', 'wagon']);
  assert.deepEqual(EST.FROM_CITY, { lorry: 'wagon', boxes: 'goods', flood: 'brazier' });
  // low braziers: on the ground, under the street braziers on their posts (§16.6: never taken for the beacon)
  const br = EST.massOf(EST.pieceOf({ type: 'flood', gx: 0, gy: 0 }));
  assert.equal(Math.min(...br.map((m) => m.z)), 0, 'standing on the ground');
  assert.ok(Math.max(...br.map((m) => m.z + m.h)) <= 8, 'low');
  assert.ok(EST.APEX.brazier < WY.APEX.brazier / 2, 'well under a street brazier');
  // oxen at a trough with some wagons, and the four goods
  const wagons = Array.from({ length: 60 }, (_, i) => EST.pieceOf({ type: 'lorry', along: 'x', back: true, gx: i, gy: 3 }));
  assert.ok(wagons.some((w) => w.ox) && wagons.some((w) => !w.ox));
  assert.deepEqual(new Set([0, 1, 2, 3].map((p) => EST.pieceOf({ type: 'boxes', n: 2, paint: p, along: 'x', gx: 0, gy: 0 }).goods)), new Set(EST.GOODS));
  // its ground: City's hardstanding laid over in packed earth (its yellow bays and fence under it)
  const g = recorder(), tiles = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
  assert.equal(EST.drawGround(g.ctx, tiles, (t) => (t.x < 2 ? 'estate' : 'lawn')), 2);
  assert.ok(g.fills.includes(C.CINDER.A[0]));
  assert.match(read('public/themes/wc3town.js'), /EST\.drawGround\(g, tiles, kindOf, palette\)/, "laid with Human's ground");
  // the sheet draws them, not City's (its floodlight's mast 52 high, its lorries' cabs)
  for (const type of ['flood', 'lorry', 'boxes']) {
    const r = recorder();
    town.drawDecor(r.ctx, { type, gx: 3.5, gy: 3.5, along: 'y', back: false, n: 2, paint: 1 }, 1);
    assert.ok(r.calls.length > 0, `${type} drawn`);
    assert.ok(!r.calls.some(([k, a]) => k === 'fillRect' && a[2] === 12 && a[3] === 5), `${type}: not City's floodlight lamp (its 12 × 5 head)`);
  }
});

test('lights over the night: a works\' furnace and lamp, the estate\'s braziers, all through overNight', () => {
  for (const f of ['public/themes/wc3town/js/works-plan.js', 'public/themes/wc3town/js/estate-plan.js']) {
    const src = read(f);
    for (const m of src.matchAll(/\bglow\(/g)) {
      const before = src.slice(Math.max(0, m.index - 400), m.index);
      assert.match(before, /overNight\(ctx, \(c\) =>[^]*$/, `${f}: a glow over the night`);
    }
  }
});

test('three.js comes only when a works or an estate piece is drawn; the plans read no renderer; looks go to keys() as parts', () => {
  const src = read('public/themes/wc3town.js'), race = read('public/themes/wc3town/human.js');
  assert.match(race, /\bimport\(\s*['"]\.\/js\/works\.js['"]\s*\)/);
  assert.match(race, /\bimport\(\s*['"]\.\/js\/estate\.js['"]\s*\)/);
  assert.doesNotMatch(src + race, /^import[^;]*from\s*['"][^'"]*(\.\/(wc3town\/)?js\/(works|estate)\.js)/m);
  for (const f of ['works-plan.js', 'estate-plan.js']) assert.doesNotMatch(read(`public/themes/wc3town/js/${f}`), /from\s*['"][^'"]*(solid\/|three|kit\.js|bakery\.js)/, `${f} reads no renderer`);
  for (const f of ['works.js', 'estate.js']) {
    const s = read(`public/themes/wc3town/js/${f}`);
    assert.match(s, /bk\.keys\(parts\)/, `${f}: its looks through keys(parts)`);
    assert.match(s, /parts = \{ subject: '(works|estate)', band: [^,]+, stage, phase: 0 \}/, `${f}: a parts object`);
    assert.doesNotMatch(s, /bakeKey|@\$\{|`\$\{[^`]*\}\|\$\{[^`]*\}@/, `${f}: no key built by hand`);
  }
});
