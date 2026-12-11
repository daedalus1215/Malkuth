// City's docks: on a block zoned harbor its agents are dock warehouses, container cranes,
// ferry terminals, lighthouses and dry docks in place of towers, neighbours never alike; any agent can be one, chosen; each
// grows with its agent's tokens, draws in every state without throwing, and casts its shadow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseZone, syncZones } from '../public/themes/city/js/zones.js';
import { DOCKS as HOMES } from '../public/themes/city/js/docks.js';
import { blockLook, lookOf, changeLook, lookHas, heightOf, LOOK_KINDS, SETS, setOf, drawStation, drawAgent, drawTowerShadows } from '../public/themes/city/js/skyline.js';
import { KIND_NAMES, TALL, LOW, zOf, storeysFor } from '../public/themes/city/js/tower.js';

/** A canvas that takes anything, counting what's filled. */
function fakeCtx() {
  const n = { fill: 0 };
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get: (o, k) => (k in o ? o[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'fill' || k === 'fillRect' ? () => { n.fill++; } : () => {}),
    set: (o, k, v) => ((o[k] = v), true),
  });
  return { ctx, n };
}
const TOKENS = [0, 5e4, 3e5, 8e5, 2e6, 9e6];

test('city docks: five kinds, each with its title; the residential zone hands them out, Change look reaches them', () => {
  assert.deepEqual(HOMES.NAMES, ['warehouse', 'crane', 'ferry', 'lighthouse', 'drydock']);
  assert.equal(SETS.harbor, HOMES);
  for (const k of HOMES.NAMES) {
    assert.ok(HOMES.titles[k], k);
    assert.ok(LOOK_KINDS.includes(k), `${k}: in Change look`);
    assert.equal(setOf(k), HOMES);
  }
  assert.equal(setOf('glass'), null);
});

test('city docks: on a residential block its agents are the five docks, neighbours never alike; downtown, towers', () => {
  syncZones(() => {}, { zones: {} });
  chooseZone('/tmp/hbr', 'harbor');
  const homes = Array.from({ length: 5 }, (_, s) => blockLook(`claude:${s}`, s, '/tmp/hbr').kind);
  assert.deepEqual([...homes].sort(), [...HOMES.NAMES].sort(), 'five docks on a block: five kinds');
  for (let s = 0; s < 4; s++) assert.notEqual(homes[s], homes[s + 1], 'neighbours differ');
  assert.ok(KIND_NAMES.includes(blockLook('claude:0', 0, '/tmp/downtown').kind));
});

test('city docks: any agent can be one, chosen; a dock has no crown to choose', () => {
  const e = { id: 'claude:93', station: 2, plotKey: '/tmp/town11', a: { key: 'claude:s-93' } };
  let r;
  for (let i = 0; i < LOOK_KINDS.length && !HOMES.has((r = changeLook(e, 'kind'))?.name); i++);
  assert.ok(HOMES.has(r.name), 'stepped on into the docks');
  assert.equal(r.works, true, '(its panel: "It is now …", not "Its tower")');
  assert.equal(lookHas(e, 'crown'), false);
  assert.ok(HOMES.has(lookOf(e.id, 2, '/tmp/town11', e.a.key).kind));
});

test("city docks: each grows with its agent's tokens, the crane and the lighthouse tall, never over the works' ceiling", () => {
  for (const kind of HOMES.NAMES) {
    let last = 0;
    for (const tk of TOKENS) {
      const h = HOMES.top(kind, storeysFor(tk).n);
      assert.ok(h >= last, `${kind} at ${tk}: ${h} ≥ ${last}`);
      last = h;
    }
    assert.ok(HOMES.top(kind, TALL) > HOMES.top(kind, LOW), `${kind} grows`);
    assert.ok(HOMES.top(kind, TALL) <= zOf(TALL) + 40, `${kind}: under the skyline's top`);
  }
  for (const k of ['crane', 'lighthouse']) assert.ok(HOMES.top(k, TALL) >= 150, `${k}: tall`);
  assert.ok(HOMES.top('ferry', TALL) < 60, 'the terminal stays low');
  assert.equal(heightOf({ tokensUsed: 2e6 }, { kind: 'crane' }), HOMES.top('crane', storeysFor(2e6).n));
});

test('city docks: each draws in every state, by day and asleep, returning its sign\'s face and its beacon', () => {
  for (const kind of HOMES.NAMES) {
    for (const n of [LOW, 8, 10, 17, TALL]) {
      for (const [vs, busy, asleep] of [['working', true, false], ['idle', false, false], ['asleep', false, true], ['rested', false, false]]) {
        const { ctx, n: c } = fakeCtx();
        const r = HOMES.draw(ctx, { x: 0, y: 0, kind, n, accent: '#3b82f6', seed: 41, lit: 0.6, asleep, busy, vs, t: 12.5 });
        assert.ok(c.fill > 10, `${kind}: drawn`);
        assert.equal(r.face.length, 4);
        assert.ok(Number.isFinite(r.faceZ) && r.faceZ > 0, `${kind}: its sign's height`);
        assert.ok(r.beacon.every(Number.isFinite) && Number.isFinite(r.top), `${kind}: its beacon`);
      }
    }
    const { ctx, n: c } = fakeCtx();
    HOMES.shadow(ctx, kind, 0, 0, TALL, 0.3);
    assert.ok(c.fill > 0, `${kind}: its shadow`);
  }
});

test('city docks: the skyline draws a dock where its agent stands, its shadow too, and its picture', () => {
  chooseZone('/tmp/hbr2', 'harbor');
  const e = { id: 'claude:d1', station: 0, plotKey: '/tmp/hbr2', gx: 3, gy: 3, a: { key: 'claude:s-d1', tokensUsed: 4e5, harness: 'claude' } };
  const { ctx } = fakeCtx();
  const hit = drawStation(ctx, e, { vs: 'working', t: 3, band: '#e07a5f' });
  assert.ok(Number.isFinite(hit.y0) && e.works === false, 'clickable; a dock sends out no lorries');
  drawTowerShadows(ctx, { ents: [e] });
  drawAgent(ctx, 0, 0, { agent: { id: 'claude:d1', key: 'claude:s-d1', tokensUsed: 4e5, vs: 'idle' }, t: 1 });
});
