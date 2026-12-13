// Human's harbour basin (docs/specs/warcraft-town.md §16.8, The Harbour's basin): a block zoned harbor gets the castle's
// own basin, an L before its gate and down its side, the same however many agents come and go. Whatever stands there
// keeps its ground and the water goes round it; there are never puddles. Each harbour building bordering it turns its
// water side to it and keeps no strip of its own; off a harbour block it keeps its strip. At its mouth a lock and the
// harbour light, and two of the river's barges moored in it. It's laid with the ground, again only when what stands on
// the block changes. (How it looks is checked in the browser: the golden's zones shots, gamma being harbor there.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-basin-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} arc() {} ellipse() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { THEMES } = await import('../public/themes/index.js');
const { raceTown, dressed } = await import('../public/themes/wc3town.js');
const { HUMAN } = await import('../public/themes/wc3town/human.js');
const BS = await import('../public/themes/wc3town/js/basin-plan.js');
const WY = await import('../public/themes/wc3town/js/ways-plan.js');
const { HARBOUR } = await import('../public/themes/wc3town/js/harbour-plan.js');
const { PLACES } = await import('../public/themes/wc3town/js/landmarks-plan.js');
const { towersOf } = await import('../public/themes/city/js/block.js');
const { slotOf } = await import('../public/themes/city/js/skyline.js');
const { AT } = await import('../public/themes/city/js/sites.js');
const { chooseZone } = await import('../public/themes/city/js/zones.js');
const { setDarkness } = await import('../public/fieldguide/dim.js');
const town = THEMES.wc3town;
const ROOT = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
setDarkness(0);

const HARBOR = '/home/me/harbor', HOMES = '/home/me/residential';
chooseZone(HARBOR, 'harbor');
chooseZone(HOMES, 'residential');
/** Block key with agents at stations (each { id, station, a }), its corner at (ox, oy). */
const block = (key, stations = [], { ox = 0, oy = 0 } = {}) => ({ key, ox, oy, ents: stations.map((s) => ({ id: `${key}#${s}`, station: s, a: { tokensUsed: 300e3, key: `k${s}` } })) });
/** Its basin, as the town works it out (Build pieces: items, on the map). */
const basin = (p, items = []) => BS.basinOf(p, BS.keptOf(p, { towers: towersOf(p), landmarks: Object.values(PLACES), items }));
const centre = (i) => (i + 0.5) * BS.STEP;
const wetCells = (b) => { const out = []; for (let j = 0; j < BS.N; j++) for (let i = 0; i < BS.N; i++) if (BS.wetAt(b, i, j)) out.push([i, j]); return out; };
const inside = ([x0, y0, x1, y1], x, y) => x > x0 && x < x1 && y > y0 && y < y1;
/** A 2D context that records every colour filled or stroked with. */
function recorder() {
  const fills = [];
  const ctx = new Proxy({ canvas: { width: 1600, height: 1000 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' || k === 'createLinearGradient' || k === 'createPattern' ? () => ({ addColorStop() {} }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 800, f: 600 }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') fills.push(v); o[k] = v; return true; },
  });
  return { ctx, fills };
}

test("a harbour block gets the castle's basin: an L before its gate and down its side, the same however many agents come and go", () => {
  const none = basin(block(HARBOR));
  assert.ok(none.cells >= 150, `a basin (${none.cells} cells)`);
  assert.deepEqual(none.mouth, BS.MOUTH, 'its mouth open to the street');
  for (const [i, j] of wetCells(none)) assert.ok(BS.CASTLE_BASIN.some((r) => inside(r, centre(i), centre(j))), 'all of it in the castle\'s L');
  const arm = (r) => wetCells(none).filter(([i, j]) => inside(r, centre(i), centre(j))).length;
  assert.ok(arm(BS.CASTLE_BASIN[0]) > 40 && arm(BS.CASTLE_BASIN[1]) > 40, 'before the gate, and down the side');
  for (let n = 1; n <= 10; n++) assert.deepEqual(basin(block(HARBOR, Array.from({ length: n }, (_, i) => i))).water, none.water, `${n} agents: the same basin`);
});

test('whatever stands there keeps its ground, and the water goes round it', () => {
  const lm = Object.values(PLACES), items = [[2.2, 5.0, 3.0, 5.6], [4.4, 1.5, 5.0, 2.4]]; // (a Build piece in each arm, on the map)
  for (const n of [0, 4, 10]) {
    const p = block(HARBOR, Array.from({ length: n }, (_, i) => i)), b = basin(p, items), towers = towersOf(p);
    for (const [i, j] of wetCells(b)) {
      const x = centre(i), y = centre(j), at = `${n} agents, water at (${x}, ${y})`;
      for (const r of [BS.KEPT.castle, BS.KEPT.forecourt, BS.KEPT.bays, ...BS.KEPT.kerbs]) assert.ok(!inside(r, x, y), `${at}: not under the castle, its forecourt, the hitching rail or the kerbs`);
      for (const r of towers) assert.ok(!inside(r, x, y), `${at}: not under a building`);
      for (const r of lm) assert.ok(!inside(r, x, y), `${at}: not on a landmark's place`);
      for (const r of items) assert.ok(!inside(r, x, y), `${at}: not under a Build piece`);
    }
    assert.ok(b.cells > 60, `${n} agents: water round them (${b.cells} cells)`);
  }
  const moved = block(HARBOR, [0], { ox: 20, oy: -10 }), b = basin(moved, [[22.2, -5.0, 23.0, -4.4]]); // (a Build piece on a block elsewhere on the map)
  for (const [i, j] of wetCells(b)) assert.ok(!inside([2.2, 5.0, 3.0, 5.6], centre(i), centre(j)), 'its piece keeps its ground there too');
});

test('never puddles: every piece at least a square and a half, and nowhere narrower than three quarters of a square', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 60; k++) {
    const items = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => { const x = rnd() * 5, y = rnd() * 6.5, w = 0.4 + rnd() * 1.2, d = 0.4 + rnd() * 1.2; return [x, y, x + w, y + d]; });
    const b = basin(block(HARBOR, [0, 2, 4]), items);
    for (const list of BS.piecesOfWater(b.water)) assert.ok(list.length >= 24, `layout ${k}: a piece of ${list.length} cells`);
    for (const [i, j] of wetCells(b)) {
      let held = false; // (in some 3×3 of water: no strip narrower than three cells)
      for (let a = i - 2; a <= i && !held; a++) for (let c = j - 2; c <= j && !held; c++) {
        let all = true;
        for (let u = a; u < a + 3 && all; u++) for (let v = c; v < c + 3 && all; v++) all = BS.wetAt(b, u, v);
        held = all;
      }
      assert.ok(held, `layout ${k}: cell (${i}, ${j}) in a strip under three cells wide`);
    }
  }
});

test("a harbour building bordering the basin turns its water side to it; one that doesn't stands on dry ground", () => {
  const p = block(HARBOR, Array.from({ length: 10 }, (_, i) => i)), b = basin(p);
  const face = (s) => { const [x, y] = slotOf(s); return BS.faceOf(b, [x, y, x + 1.8, y + 1.8]); };
  for (let s = 0; s < 10; s++) {
    const [x, y] = slotOf(s);
    if (x < 1 || (x > 2 && x < 4)) assert.equal(face(s), 1, `station ${s} (before the front basin): its water side to -y`);
    else if (x > 5 && x < 6 && y < 6) assert.equal(face(s), 0, `station ${s} (beside the side basin): to -x, as it's built`);
    else if (x > 7) assert.equal(face(s), null, `station ${s} (the far column): dry ground`);
  }
});

test('a turned building is its solids turned, a look of its own; on dry ground, no water or quay of its own', () => {
  const bboxOf = (g) => g.parts.reduce(([a, b, c, d], q) => [Math.min(a, q.x), Math.min(b, q.y), Math.max(c, q.x + q.w), Math.max(d, q.y + q.d)], [9, 9, -9, -9]);
  const near = (u, v) => u.every((x, i) => Math.abs(x - v[i]) < 1e-9);
  for (const kind of HARBOUR.NAMES) for (const tokens of [10e3, 300e3, 800e3, 3e6]) {
    const st = HARBOUR.stageOf(tokens, kind), g = HARBOUR.geomOf(st);
    assert.ok(g.parts.some((q) => q.m === 'water'), `${kind} ${tokens}: its strip of water, as built`);
    const dry = HARBOUR.geomOf({ ...st, strip: false });
    assert.ok(!dry.parts.some((q) => q.m === 'water'), `${kind} ${tokens}: none of its own by the basin`);
    assert.ok(dry.parts.length < g.parts.length, 'and no quay');
    for (const turn of [1, 2, 3]) {
      const t = HARBOUR.geomOf({ ...st, turn, strip: false }), d = bboxOf(HARBOUR.geomOf({ ...st, strip: false })), tb = bboxOf(t);
      const want = turn === 1 ? [-d[3], d[0], -d[1], d[2]] : turn === 2 ? [-d[2], -d[3], -d[0], -d[1]] : [d[1], -d[2], d[3], -d[0]];
      assert.ok(near(tb, want), `${kind} ${tokens} turned ${turn}: its solids turned (${tb} for ${want})`);
      assert.equal(t.parts.length, dry.parts.length, 'the same solids');
      assert.ok(Math.abs(t.apex - dry.apex) < 1e-9, 'as tall');
      for (const q of t.parts) assert.ok(q.x >= -0.95 && q.y >= -0.95 && q.x + q.w <= 0.95 && q.y + q.d <= 0.95, `${kind} turned ${turn}: on its own plot`);
    }
    assert.equal(HARBOUR.lookName(st, 'B'), HARBOUR.lookName({ ...st, turn: 0, strip: true }, 'B'), 'as built: the look it always was');
    const names = new Set([HARBOUR.lookName(st), HARBOUR.lookName({ ...st, strip: false }), ...[1, 2, 3].map((turn) => HARBOUR.lookName({ ...st, turn, strip: false }))]);
    assert.equal(names.size, 5, `${kind} ${tokens}: a look of its own for each way it stands`);
  }
});

test('on a harbour block a harbour building is drawn with no strip, turned to the basin; anywhere else, as built', () => {
  const asked = [];
  const harbor = new Proxy(HUMAN.modules.quarters.harbor, { get: (t, k) => (k === 'drawAgent' ? (ctx, cx, cy, o, m) => { asked.push(o); return t.drawAgent(ctx, cx, cy, o, m); } : Reflect.get(t, k)) });
  const spied = raceTown({ ...HUMAN, id: 'wc3town.basintest', label: 'Basin test', race: { label: 'Basin test', faction: 'none' }, modules: { ...HUMAN.modules, quarters: { ...HUMAN.modules.quarters, harbor } } });
  const f = dressed(spied.sheet).features, ctx = recorder().ctx;
  const station = (p, s) => { const [x, y] = slotOf(s); return { id: `${p.key}#${s}`, station: s, gx: p.ox + x + AT[0], gy: p.oy + y + AT[1], plotKey: p.key, plot: p, a: { tokensUsed: 300e3, key: `k${s}` } }; };
  const p = block(HARBOR, Array.from({ length: 10 }, (_, i) => i));
  for (const [s, turn] of [[0, 0], [8, 1], [9, 1], [1, 0]]) {
    asked.length = 0;
    f.building.drawStation(ctx, station(p, s), { vs: 'idle', t: 1 });
    assert.equal(asked.length, 1, `station ${s}: one of the harbour's`);
    assert.equal(asked[0].strip, false, `station ${s}: no strip of its own`);
    assert.equal(asked[0].turn, turn, `station ${s}: turned ${turn}`);
  }
  const elsewhere = block(HOMES, [0]);
  asked.length = 0;
  f.building.drawStation(ctx, station(elsewhere, 0), { vs: 'idle', t: 1 });
  assert.equal(asked.length, 0, 'a residential block hands out homes');
  // (off a harbour block by Change look, it keeps its strip: drawn with neither, so as built)
  assert.equal(HARBOUR.lookName(HARBOUR.stageOf(300e3, 'wharfstore')), HARBOUR.lookName({ ...HARBOUR.stageOf(300e3, 'wharfstore'), turn: 0, strip: true }));
});

test("its pieces: two of the river's barges moored in it, the lock across its mouth and the harbour light, on a harbour block only", () => {
  const kinds = (p) => town.plotScenery(p, { allTimeMs: 0 }).map((x) => x.kind);
  const k = kinds(block(HARBOR, [0, 1, 2]));
  assert.equal(k.filter((x) => x === 'boat').length, 2, 'two moored barges');
  assert.ok(k.includes('lock') && k.includes('harbourlight'), 'the lock and the harbour light at its mouth');
  for (const x of town.plotScenery(block(HARBOR, [0, 1, 2]), { allTimeMs: 0 })) x.draw(recorder().ctx, 3); // (each draws: its stand-in, with no WebGL)
  const off = kinds(block(HOMES, [0, 1, 2]));
  for (const x of ['boat', 'lock', 'harbourlight']) assert.ok(!off.includes(x), `a residential block: no ${x}`);
  const ps = BS.piecesOf(block(HARBOR), basin(block(HARBOR)));
  const lock = ps.find((x) => x.kind === 'lock'), light = ps.find((x) => x.kind === 'harbourlight');
  assert.equal(lock.gx, BS.MOUTH.x, 'the lock across its mouth');
  assert.ok(Math.abs(lock.half - WY.LOCK_HALF) < 1e-9, 'reaching across it');
  assert.ok(light.gy < BS.MOUTH.y0 && Math.abs(light.gx - BS.MOUTH.x) < 1e-9, 'the harbour light on its pierhead');
  for (const kind of ['lock', 'harbourlight']) {
    assert.ok(WY.massOf(kind).length > 0 && WY.SQUARES[kind] && WY.APEX[kind] > 0, `${kind}: a ways piece, baked as theirs are`);
  }
  for (const b of ps.filter((x) => x.kind === 'barge')) assert.ok(BS.wetAt(basin(block(HARBOR)), Math.floor((b.gx - 0) / BS.STEP), Math.floor(b.gy / BS.STEP)), 'each barge on the water');
  assert.notDeepEqual(BS.piecesOf(block('/home/me/a'), basin(block('/home/me/a'))).filter((x) => x.kind === 'barge'), BS.piecesOf(block('/home/me/zz'), basin(block('/home/me/zz'))).filter((x) => x.kind === 'barge'), 'moored where the block has them');
});

test('laid with the ground, in the river\'s colours; laid again only when what stands on the block changes', () => {
  const p = block(HARBOR, [0, 2]), w = { plots: new Map([[p.key, p]]), cam: { z: 1 } }, bounds = { minX: 0, maxX: 10, minY: 0, maxY: 10 };
  const k1 = town.backdropKey(w), k2 = town.backdropKey(w);
  assert.equal(k1, k2, 'the same while nothing moves');
  setDarkness(0); // (the key's asked as the clock has it: by day, here)
  const { ctx, fills } = recorder();
  town.drawGround(ctx, [], bounds);
  assert.ok(fills.includes('#3e9fa8'), "its water, the river's (palette A)");
  assert.ok(fills.includes(WY.WAYS.A.quay) && fills.includes(WY.WAYS.A.quayFace), "its coping and walls, the river's quay");
  p.ents.push({ id: 'late', station: 9, a: {} });
  assert.equal(town.backdropKey(w), k1, 'an agent in a slot clear of it: the same basin, the same ground');
  assert.notEqual(basin(p, [[2.2, 5.0, 3.0, 5.6]]).key, basin(p).key, 'a Build piece in it: its water changed, laid again');
  const homes = block(HOMES, [0]), w2 = { plots: new Map([[homes.key, homes]]), cam: { z: 1 } };
  town.backdropKey(w2);
  setDarkness(0);
  const r = recorder();
  town.drawGround(r.ctx, [], bounds);
  assert.ok(!r.fills.includes(WY.WAYS.A.quayFace), 'no harbour block: no basin');
});

test("a race with no basin module digs none: no water, no lock or light, and its harbour buildings keep their strips", () => {
  const { basin: _, ...modules } = HUMAN.modules;
  const bare = raceTown({ ...HUMAN, id: 'wc3town.nobasin', label: 'No basin', race: { label: 'No basin', faction: 'none' }, modules });
  const worn = dressed(bare.sheet), kinds = worn.features.headquarters.plotScenery(block(HARBOR, [0, 1]), { allTimeMs: 0 }).map((x) => x.kind);
  for (const x of ['boat', 'lock', 'harbourlight']) assert.ok(!kinds.includes(x), `no ${x}`);
});

test("the map key: a harbour light at the mouth of a harbour block's basin", () => {
  const row = town.mapKey().flatMap((s) => s.rows).find((r) => /lit windows/i.test(r.sign));
  assert.match(row.says, /harbour light burns at the mouth of a harbour block's basin/);
});

test('basin-plan.js reads no renderer; the lock and the light are the ways\' own 3D, loaded as theirs are', () => {
  assert.doesNotMatch(read('public/themes/wc3town/js/basin-plan.js'), /from\s*['"][^'"]*(solid\/|three|kit\.js|bakery\.js)/);
  assert.match(read('public/themes/wc3town/human.js'), /import \* as basin from '\.\/js\/basin-plan\.js'/);
  const ways = read('public/themes/wc3town/js/ways.js');
  assert.match(ways, /lock: \(S, f\) => putLock\(S, f\)/);
  assert.match(ways, /harbourlight: \(S, f\) => putHarbourLight\(S, f\)/);
});
