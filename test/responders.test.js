// The responders' rules, below every flow (public/responders.js): agent states in, calls out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, callFor } from '../public/responders.js';

const TABLE = { error: 'fire', blocked: 'police' };
const agents = (list) => new Map(list.map(([id, state, gx = 1, gy = 1]) => [id, { kind: callFor(TABLE, state), gx, gy }]));
/** Sends a responder to each call returned (as a flow would), and returns the calls. */
function step(state, list, opt) {
  const out = calls(state, agents(list), opt);
  for (const [id, a, fresh] of out) state.fleet.push({ id, kind: a.kind, gx: a.gx, gy: a.gy, leaving: false, fresh });
  return out;
}

test('a sheet\'s table says who is sent for which state', () => {
  assert.equal(callFor(TABLE, 'error'), 'fire');
  assert.equal(callFor(TABLE, 'blocked'), 'police');
  assert.equal(callFor(TABLE, 'tool'), null);
  assert.equal(callFor(null, 'error'), null);
});

test('an error and a wait each get one responder, once', () => {
  const s = {};
  const out = step(s, [['a', 'error'], ['b', 'blocked'], ['c', 'tool']]);
  assert.deepEqual(out.map(([id, a]) => [id, a.kind]), [['a', 'fire'], ['b', 'police']]);
  assert.equal(step(s, [['a', 'error'], ['b', 'blocked'], ['c', 'tool']]).length, 0, 'already answered');
});

test('one already in trouble when the town is first looked at is there already; one that comes on later is fresh', () => {
  const s = {};
  step(s, [['a', 'tool']], { looked: false }); // (the server's first word yet to come)
  const first = step(s, [['a', 'error']]); // (the first look: a was already in error)
  assert.equal(first[0][2], false);
  const later = step(s, [['a', 'error'], ['b', 'tool']]);
  assert.equal(later.length, 0);
  const fresh = step(s, [['a', 'error'], ['b', 'blocked']]);
  assert.deepEqual(fresh.map(([id, , f]) => [id, f]), [['b', true]]);
});

test('recovery, a new kind of trouble, leaving, or moving calls the responder off', () => {
  const s = {};
  step(s, [['a', 'error'], ['b', 'error'], ['c', 'blocked'], ['d', 'error', 1, 1]]);
  const out = step(s, [['a', 'tool'], ['b', 'blocked'], ['d', 'error', 4, 1]]); // (c is gone)
  const off = s.fleet.filter((r) => r.leaving).map((r) => r.id).sort();
  assert.deepEqual(off, ['a', 'b', 'c', 'd']);
  assert.deepEqual(out.map(([id, a]) => [id, a.kind]), [['b', 'police'], ['d', 'fire']], 'b and d each get a new one');
});

test('nothing is sent to an agent with no point on the map', () => {
  const s = {};
  assert.equal(calls(s, new Map([['a', { kind: 'fire', gx: null, gy: 1 }]])).length, 0);
});
