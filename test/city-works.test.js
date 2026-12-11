import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, zoneOf, zonesGen, adoptZones, syncZones, chooseZone } from '../public/themes/city/js/zones.js';
import { TOP, WORKS, WORKS_NAMES, isWorks, drawWorks, worksTop, worksShadow, drawWorksOffice, drawWorksOfficeShadow } from '../public/themes/city/js/works.js';
import { blockLook, lookOf, changeLook, lookHas, heightOf, LOOK_KINDS, drawStation, drawAgent, drawTowerShadows } from '../public/themes/city/js/skyline.js';
import { KIND_NAMES, PEAK, TALL, LOW, zOf, storeysFor } from '../public/themes/city/js/tower.js';
import { groundOf, backdropKey } from '../public/themes/city/js/streets.js';
import { plotScenery } from '../public/themes/city/js/block.js';
import { GROUND } from '../public/themes/city/js/palette.js';
import { emptyTowns, mergeTowns } from '../lib/towns.js';
import city from '../public/themes/city.js';

// a canvas that takes anything and draws nothing (what's drawn is looked at in a real browser)
const fakeCtx = () => new Proxy({ globalAlpha: 1 }, {
  get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
  set: (o, k, v) => ((o[k] = v), true),
});

test('city works: a block is downtown till it is zoned industrial; every page told, and back', () => {
  const sent = [];
  syncZones((b) => sent.push(b), { zones: {} });
  assert.deepEqual(ZONES.map((z) => z.id), ['downtown', 'industry', 'residential', 'commercial', 'harbor', 'civic']);
  assert.equal(zoneOf('/tmp/w1'), 'downtown');
  assert.equal(zoneOf(null), 'downtown');
  const g = zonesGen();
  assert.equal(chooseZone('/tmp/w1', 'industry'), true);
  assert.equal(zoneOf('/tmp/w1'), 'industry');
  assert.ok(zonesGen() > g, '(the ground is drawn again)');
  assert.deepEqual(sent.pop(), { zones: { '/tmp/w1': 'industry' } });
  assert.equal(chooseZone('/tmp/w1', 'industry'), false, '(already)');
  assert.equal(chooseZone('/tmp/w1', 'swamp'), false, '(not a zone)');
  assert.equal(chooseZone('/tmp/w1', 'downtown'), true);
  assert.deepEqual(sent.pop(), { zones: { '/tmp/w1': null } }, "downtown's the default: not kept");
  assert.equal(zoneOf('/tmp/w1'), 'downtown');
});

test("city works: the server's zones are every page's; a server that doesn't keep them yet leaves mine be", async () => {
  chooseZone('/tmp/w2', 'industry');
  assert.equal(adoptZones({ looks: {} }), false, '(an older server: no zones in its town at all)');
  assert.equal(zoneOf('/tmp/w2'), 'industry', 'mine stand');
  adoptZones({ zones: { '/tmp/w3': 'industry', '/tmp/w4': 'swamp', '/tmp/w5': 'downtown' } });
  assert.equal(zoneOf('/tmp/w2'), 'downtown', "once it's heard the server, the server's word is every page's");
  assert.equal(zoneOf('/tmp/w3'), 'industry');
  assert.equal(zoneOf('/tmp/w4'), 'downtown', '(not a zone: left out)');
  assert.equal(adoptZones({ zones: { '/tmp/w3': 'industry' } }), false, '(nothing new)');
  // a page that zoned a block before it heard the server: kept, and sent once it has
  const Z = await import('../public/townflow/stores.js?before-the-server'); // (City's zones are the town's, in Town flow's stores)
  Z.chooseZone('/tmp/mine', 'industry');
  Z.adoptZones({ zones: { '/tmp/theirs': 'industry' } });
  assert.equal(Z.zoneOf('/tmp/mine'), 'industry');
  const sent = [];
  Z.syncZones((b) => sent.push(b), { zones: { '/tmp/theirs': 'industry' } });
  assert.deepEqual(sent, [{ zones: { '/tmp/mine': 'industry' } }]);
});

test('city works: on an industrial block its agents are the five works, neighbours never alike; downtown, towers', () => {
  chooseZone('/tmp/ind', 'industry');
  const works = Array.from({ length: 5 }, (_, s) => blockLook(`claude:${s}`, s, '/tmp/ind').kind);
  assert.deepEqual([...works].sort(), [...WORKS_NAMES].sort(), 'five works on a block: five kinds');
  assert.ok(works.every(isWorks));
  const towers = Array.from({ length: 5 }, (_, s) => blockLook(`claude:${s}`, s, '/tmp/town').kind);
  assert.deepEqual([...towers].sort(), [...KIND_NAMES].sort(), 'downtown, as ever');
  assert.ok(!towers.some(isWorks));
  assert.deepEqual(WORKS_NAMES, ['factory', 'power', 'refinery', 'mill', 'depot']);
  assert.deepEqual(LOOK_KINDS.slice(0, KIND_NAMES.length + WORKS_NAMES.length), [...KIND_NAMES, ...WORKS_NAMES], 'Change look: the towers, then the works (then each zone set)');
});

test('city works: any agent can be a works, chosen; a works has no crown to choose', () => {
  syncZones(() => {}, { zones: {} });
  const e = { id: 'claude:77', station: 1, plotKey: '/tmp/town2', a: { key: 'claude:s-77' } };
  assert.equal(lookHas(e, 'crown'), true, 'a tower: its crown');
  let r;
  for (let i = 0; i < LOOK_KINDS.length && !(r = changeLook(e, 'kind'))?.works; i++);
  assert.equal(r.works, true, 'stepped on into the works');
  assert.ok(isWorks(lookOf(e.id, 1, '/tmp/town2', e.a.key).kind), 'a works downtown');
  assert.match(r.title, /^a /, `(its panel says "It is now ${r.title}")`);
  assert.equal(lookHas(e, 'crown'), false);
  assert.equal(lookHas(e, 'kind'), true);
  // and on an industrial block, a tower: chosen
  chooseZone('/tmp/ind2', 'industry');
  const f = { id: 'claude:78', station: 0, plotKey: '/tmp/ind2', a: { key: 'claude:s-78' } };
  assert.equal(lookHas(f, 'crown'), false);
  for (let i = 0; i < LOOK_KINDS.length && changeLook(f, 'kind')?.works; i++);
  assert.ok(KIND_NAMES.includes(lookOf(f.id, 0, '/tmp/ind2', f.a.key).kind), 'a tower in the industrial zone');
  assert.equal(lookHas(f, 'crown'), true);
});

test("city works: each rises with its agent's tokens, to a little over the tallest tower at two million", () => {
  for (const kind of WORKS_NAMES) {
    let last = 0;
    for (let t = 0; t <= PEAK; t += 100e3) {
      const h = worksTop(kind, storeysFor(t).n);
      assert.ok(h >= last, `${kind} never comes down (${t})`);
      last = h;
    }
    assert.ok(worksTop(kind, LOW) < 80, `${kind} starts low (${worksTop(kind, LOW)})`);
    assert.ok(worksTop(kind, TALL) >= zOf(TALL), `${kind} at its peak stands with the tallest towers`);
    assert.ok(worksTop(kind, TALL) <= TOP + 10);
    assert.equal(worksTop(kind, TALL + 5), worksTop(kind, TALL), 'never past its peak');
  }
  const a = { tokensUsed: PEAK };
  assert.equal(heightOf(a, { kind: 'factory' }), worksTop('factory', TALL));
  assert.equal(heightOf(a, { kind: 'glass' }), zOf(TALL), "a tower's, its roof");
  assert.equal(heightOf(a), zOf(TALL));
});

test('city works: every works draws at any size, at work, idle or asleep; its sign on its face, its beacon on its top', () => {
  for (const kind of WORKS_NAMES) {
    for (const n of [LOW, 10, TALL]) {
      for (const [vs, busy, asleep] of [['tool', true, false], ['idle', false, false], ['asleep', false, true], ['done', false, false]]) {
        const r = drawWorks(fakeCtx(), { x: 3, y: 4, kind, n, accent: '#3fa9f5', seed: 42, lit: 0.5, vs, busy, asleep, t: 12.3 });
        assert.ok(Number.isFinite(r.top) && r.beacon.every(Number.isFinite), `${kind} ${n} ${vs}`);
        assert.equal(r.face.length, 4);
        assert.ok(r.faceZ > 0);
      }
    }
    worksShadow(fakeCtx(), kind, 3, 4, 12, 0.3);
    assert.equal(typeof WORKS[kind].title, 'string');
  }
  // and through the world's hooks: its station, its picture in its panel, its shadow
  chooseZone('/tmp/ind3', 'industry');
  const e = { id: 'claude:5', station: 2, plotKey: '/tmp/ind3', gx: 10, gy: 10, a: { key: 'claude:s-5', tokensUsed: 4e5, harness: 'claude' } };
  const box = drawStation(fakeCtx(), e, { vs: 'tool', t: 3, band: '#3fa9f5' });
  assert.ok(box.y1 > box.y0);
  assert.equal(e.works, true, '(marked, for the lorries)');
  drawAgent(fakeCtx(), 0, 0, { agent: { ...e.a, id: e.id, vs: 'idle' }, t: 1 });
  drawTowerShadows(fakeCtx(), { ents: [e] });
});

test("city works: an industrial block's headquarters is a works office; its paving concrete, its works' aprons darker", async () => {
  const p = { key: '/tmp/ind4', ox: 20, oy: 8, roof: '#c0563a', ents: [] };
  chooseZone(p.key, 'industry');
  const hit = city.drawBuilding(fakeCtx(), p, { t: 1 });
  assert.ok(hit.x1 > hit.x0 && hit.y1 > hit.y0);
  city.drawPlotShadow(fakeCtx(), p);
  drawWorksOffice(fakeCtx(), p, { t: 2 });
  drawWorksOfficeShadow(fakeCtx(), p);
  const w = { groundGen: 1, plots: new Map([[p.key, p], ['/tmp/town4', { key: '/tmp/town4', ox: 32, oy: 8 }]]) };
  const k1 = backdropKey(w);
  const yard = (x, y) => groundOf({ x, y, type: 'yard', color: GROUND.yard[0] });
  assert.ok(GROUND.concrete.includes(yard(22, 10)[1]), 'on it: concrete');
  assert.ok(GROUND.apron.includes(groundOf({ x: 26, y: 12, type: 'deck', color: GROUND.deck[0] })[1]));
  assert.equal(yard(34, 10)[1], GROUND.yard[0], 'the downtown block next door: as it was');
  assert.equal(groundOf({ x: 22, y: 10, type: 'grass', color: '#6aa84f' })[0], 'lawn');
  chooseZone(p.key, 'downtown');
  const k2 = backdropKey(w);
  assert.notEqual(k2, k1, 'zoned again: the ground is laid again');
  assert.equal(yard(22, 10)[1], GROUND.yard[0]);
  assert.equal(city.zoneOf(p.key), 'downtown');
  for (const f of ['chooseZone', 'lookHas']) assert.equal(typeof city[f], 'function', f);
  const flow = await import('../public/townflow/index.js'); // (the zones come and go with the town through Town flow, whichever sheet's showing)
  for (const f of ['adoptTown', 'syncTown']) assert.equal(typeof flow[f], 'function', f);
});

test("city works: an industrial block's car park is a lorry yard, a lorry for each agent (up to three)", () => {
  const ents = (n) => Array.from({ length: n }, (_, station) => ({ station }));
  const p = { key: '/tmp/ind5', ox: 10, oy: 20, ents: ents(2) };
  chooseZone(p.key, 'industry');
  const kinds = plotScenery(p).map((s) => s.kind);
  assert.equal(kinds.filter((k) => k === 'lorry').length, 2);
  assert.equal(kinds.filter((k) => k === 'car').length, 0);
  for (const s of plotScenery(p)) s.draw(fakeCtx(), 1);
  assert.equal(plotScenery({ ...p, ents: ents(5) }).filter((s) => s.kind === 'lorry').length, 3);
  assert.equal(plotScenery({ ...p, key: '/tmp/town5' }).filter((s) => s.kind === 'car').length, 2, 'downtown: cars');
});

test('city works: lorries on the streets while there are works, one more for each at work, in their lanes', async () => {
  const { step, lorriesFor, MOST_LORRIES, see, trafficItems } = await import('../public/themes/city/js/traffic.js');
  assert.equal(lorriesFor(0, 0), 0, 'no works: no lorries');
  assert.equal(lorriesFor(3, 0), 1);
  assert.equal(lorriesFor(3, 2), 3);
  assert.equal(lorriesFor(40, 40), MOST_LORRIES);
  const b = { minX: -30, maxX: 41, minY: -30, maxY: 41 };
  const s = { cars: [], n: 50000 };
  step(s, 0, b, 0, 0);
  assert.equal(s.cars.length, 0);
  step(s, 0.1, b, 0, 3);
  assert.equal(s.cars.length, 3);
  for (const c of s.cars) {
    const across = c.dir === 'E' || c.dir === 'W' ? c.y : c.x;
    const m = ((across % 12) + 12) % 12;
    assert.ok(Math.abs(m - (c.dir === 'S' || c.dir === 'W' ? 6.5 : 7.5)) < 1e-9, `lorry ${c.seed} heading ${c.dir} in its lane`);
    const along = c.dir === 'E' || c.dir === 'W' ? c.x : c.y;
    assert.ok(along <= b.minX || along >= b.maxX + 1, 'a lorry that comes later comes in from the edge, not out of nowhere');
  }
  // drawn among the traffic, as the works at work call for them
  see({ bounds: b, ents: new Map([['a', { works: true, a: { vs: 'tool' } }], ['b', { works: true, a: { vs: 'idle' } }], ['c', { a: { vs: 'tool' } }]]) });
  trafficItems(0);
  const items = trafficItems(0.1);
  for (const it of items) it.draw(fakeCtx());
  const { LORRIES } = await import('../public/themes/city/js/traffic.js');
  assert.equal(LORRIES.cars.length, 2, 'one about, and one for the works at work');
});

test('towns: what each block is zoned for is kept, outlasts the day, and only zones there are', () => {
  let t = mergeTowns(emptyTowns(), { date: 'd1', zones: { '/home/me/app': 'industry', '/tmp/x': 'swamp', '/tmp/y': 'downtown' } }).towns;
  assert.deepEqual(t.zones, { '/home/me/app': 'industry' });
  t = mergeTowns(t, { date: 'd2' }).towns;
  assert.deepEqual(t.zones, { '/home/me/app': 'industry' }, 'a new day leaves them');
  assert.equal(mergeTowns(t, { zones: { '/home/me/app': 'industry' } }).changed, false);
  t = mergeTowns(t, { zones: { '/home/me/app': null } }).towns;
  assert.deepEqual(t.zones, {}, 'downtown again');
  assert.equal(mergeTowns(t, { zones: ['industry'] }).changed, false, '(not a map of them)');
  assert.deepEqual(emptyTowns().zones, {});
});
