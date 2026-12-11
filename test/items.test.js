// Built items below the flows (public/items.js): one store each for Park flow and Town flow, the same rules for both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemStore } from '../public/items.js';
import { setTickets } from '../public/tickets.js';

const H = 3600e3;
let now = Date.UTC(2026, 5, 15, 12);
let n = 0;
/** A store over a kinds table (price by kind), its sends written down. */
function make(key, prices, opts = {}) {
  const sent = [];
  const s = itemStore({ key, priceOf: (k) => prices[k] ?? 0, newId: () => `item:t${++n}`, clock: () => now, keeps: (it) => it?.kind in prices && Array.isArray(it.at), ...opts });
  s.sync((b) => sent.push(b));
  return { s, sent };
}

test('put, move, turn and remove: each kept and sent where the server keeps them', () => {
  setTickets({ prompts: 1000, tools: 1000 });
  const { s, sent } = make('test-a', { bench: 5, lake: 140 });
  s.adopt({ items: {}, takings: {} }, { park: { opened: '2026-06-01' } });
  const id = s.put({ kind: 'bench', at: [3, 4], side: 1 });
  assert.deepEqual(Object.keys(s.items.get(id)), ['kind', 'at', 'built', 'side', 'rev'], 'in the order the server keeps them');
  assert.deepEqual(sent.at(-1), { 'test-a': { items: { [id]: { kind: 'bench', at: [3, 4], built: now, side: 1, rev: now } } } });
  s.set(id, { ...s.items.get(id), side: 2 });
  assert.equal(s.items.get(id).side, 2);
  assert.equal(sent.at(-1)['test-a'].items[id].side, 2);
  assert.equal(s.remove(id), true);
  assert.equal(s.items.has(id), false);
  assert.equal(s.remove(id), false);
});

test('the day you first built is kept once, and sent as the park\'s', () => {
  const { s, sent } = make('test-b', { cafe: 50 });
  s.adopt({ items: {} }, { park: { opened: null } });
  assert.equal(s.opened, null);
  s.put({ kind: 'cafe', at: [0, 0] });
  assert.equal(s.opened, '2026-06-15');
  assert.deepEqual(sent[0], { park: { opened: '2026-06-15' } });
  s.put({ kind: 'cafe', at: [2, 0] });
  assert.equal(sent.filter((b) => b.park).length, 1, 'only the first time');
});

test('what an item takes in is kept when it comes down, whole', () => {
  const { s, sent } = make('test-c', { stadium: 300 });
  s.adopt({ items: {} }, {});
  const id = s.put({ kind: 'stadium', at: [0, 0] });
  now += 48 * H;
  const due = Math.floor(s.takingsOf(s.items.get(id)));
  assert.ok(due > 0);
  s.remove(id);
  assert.equal(s.taken.get(id), due);
  assert.deepEqual(sent.at(-1)['test-c'].takings, { [id]: due });
});

test('laying a run stops where the tickets run out; taking it up loses no fraction', () => {
  setTickets({ prompts: 3, tools: 0 });
  const { s } = make('test-d', { walkway: 2 });
  s.adopt({ items: {} }, {});
  const have = s.tickets().have;
  const ids = s.lay('walkway', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]);
  assert.equal(ids.length, Math.min(6, Math.floor(have / 2)));
  setTickets({ prompts: 1000, tools: 1000 });
  const more = s.lay('walkway', [[0, 1], [1, 1], [2, 1]]);
  now += 30 * H;
  const each = more.map((id) => s.takingsOf(s.items.get(id)));
  const whole = Math.floor(each.reduce((a, b) => a + b, 0));
  s.removeMany([...more, more[0]]); // (the same twice: counted once)
  assert.equal(more.reduce((t, id) => t + (s.taken.get(id) || 0), 0), whole);
});

test('only this store\'s kinds are taken from the server, and both stores are in the one balance', () => {
  setTickets({ prompts: 1000, tools: 1000 });
  const park = make('test-park', { oak: 5 });
  const city = make('test-city', { cafe: 50 });
  park.s.adopt({ items: { 'item:p': { kind: 'oak', at: [0, 0], built: now }, 'item:x': { kind: 'cafe', at: [1, 1] } } }, {});
  city.s.adopt({ items: { 'item:c': { kind: 'cafe', at: [0, 0], built: now } } }, {});
  assert.deepEqual([...park.s.items.keys()], ['item:p']);
  const before = park.s.tickets().have;
  assert.equal(city.s.tickets().have, before, 'one balance');
  city.s.put({ kind: 'cafe', at: [4, 4] });
  assert.equal(park.s.tickets().have, before - 50, 'a cafe bought under one is spent under the other');
});
