// Guests carry what they bought (PARK.md: The crowd): a guest that stands at an open stall's counter comes away with
// what it sells, eats it up (or keeps it, a balloon), and now and then lets a balloon go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildings } from '../public/themes/park/js/buildings.js';
import { stepCrowd, CARRY, LOOSE, carryOn } from '../public/themes/park/js/carry.js';
import { CROWDS } from '../public/themes/park/js/crowd.js';
import { ENTS } from '../public/themes/park/js/rides.js';
import { S } from '../public/themes/park/js/sprites.js';
import { tick } from '../public/themes/park/js/tick.js';
import { setClock } from './park-setup.js';



test('carry: guests come away from the stalls with what they sell; food is eaten up, a balloon kept or let go', () => {
  const frames = ['stage0', 'stage1', 'stage2', 'stage3', 'idle', 'loaded', 'run0', 'run1'];
  S.meta = {
    carousel: { kind: 'ride', fps: 8, run: 2, capacity: 4, entrance: [-0.6, 1.75], exit: [0.7, 1.75], board_secs: 2, frames, index: Object.fromEntries(frames.map((f, i) => [f, i])) },
    stall: { kind: 'stall', stages: 4, frames: [], index: {}, kinds: ['icecream', 'balloons', 'tickets'], by_tool: { web: 'balloons', agent: 'tickets' }, food: ['icecream'] },
  };
  S.state = 'ready';
  CROWDS.clear();
  ENTS.clear();
  LOOSE.length = 0;
  const p = { key: '/tmp/carry-test', ox: 4, oy: 4, ents: [] };
  const e = { id: 'c', gx: 11, gy: 7.6, seed: 0, a: { key: 'c', startedAt: 1, vs: 'idle' }, prompts: [] };
  p.ents.push(e);
  e.plot = p;
  ENTS.set(e.id, e);
  const now = Date.now();
  // (its ride from before today, and three of today's turns: two on the web, a balloon stall each, and one that only
  // talked, ice cream; then one that ran agents, tickets, which sell nothing to carry)
  tick(e, 0, { prompts: [now - 4e5, now - 3e5, now - 2e5, now - 1e5], tools: ['web', 'web', null, 'agent'], vs: 'idle' });
  const kinds = buildings(e, 'idle').stalls.map((st) => st.kind);
  assert.deepEqual(kinds, ['balloons', 'balloons', 'icecream', 'tickets']);
  const seen = new Map(); // what's been carried, and by whom
  const eaten = new Set();
  let t = 0;
  for (; t < 600; t += 0.05) {
    setClock(t);
    for (const g of stepCrowd(p).guests) {
      if (!g.holding) { if (seen.has(g)) eaten.add(seen.get(g)); continue; }
      seen.set(g, g.holding.kind);
      assert.ok(CARRY[g.holding.kind] !== undefined && g.holding.kind !== 'tickets', `${g.holding.kind}: something a stall sells`);
      if (g.holding.until != null) assert.ok(g.holding.until > g.holding.at, 'eaten up in a while');
    }
  }
  const carried = new Set(seen.values());
  assert.ok(carried.size >= 2 && [...carried].every((k) => ['balloons', 'icecream'].includes(k)), `what the stalls sell: ${[...carried]}`);
  assert.ok(eaten.has('icecream'), 'an ice cream eaten up');
});

test('carry: what a guest bought is in its hand when it leaves the counter, not before, and a balloon goes one day', () => {
  setClock(100);
  const c = { key: '/tmp/carry-one' };
  const g = { x: 5, y: 5, mode: 'call', buying: 'balloons' };
  carryOn(c, g);
  assert.equal(g.holding, undefined, 'called away before it got to the counter: nothing');
  g.buying = 'balloons';
  g.mode = 'stay';
  carryOn(c, g);
  assert.equal(g.holding.kind, 'balloons');
  assert.equal(g.holding.until, null, 'kept');
  // an ice cream, eaten up in its time
  const h = { x: 5, y: 5, mode: 'stay', buying: 'icecream' };
  carryOn(c, h);
  assert.ok(h.holding.until >= 130 && h.holding.until <= 150, `${h.holding.until}`);
  setClock(151);
  h.mode = 'roam';
  carryOn(c, h);
  assert.equal(h.holding, null, 'eaten');
  // each time it sets off somewhere new, now and then, a balloon slips away and floats off
  LOOSE.length = 0;
  let n = 0;
  while (g.holding && n++ < 500) { g.mode = 'roam'; carryOn(c, g); }
  assert.equal(g.holding, null, 'let go');
  assert.ok(n > 1, 'not straight away');
  assert.equal(LOOSE.length, 1);
});
