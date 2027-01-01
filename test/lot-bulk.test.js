// What a lot holds, for taking buildings down and lots off the map (public/app/bulk.js): the chats working there and
// the sessions done with whose buildings still stand, counted whole — not as the theme draws them (Matter keeps only
// each lot's latest three) and not as the rail of boxes shows them (one box picked out hides the others' chats).
import test from 'node:test';
import assert from 'node:assert/strict';
import { lotKeyOf, lotHolds, lotsBulk } from '../public/app/bulk.js';

const LOT = '/work/web';
const OTHER = '/work/api';
const live = (id, lot = LOT) => ({ id, lot, name: id });
const rested = (key, lot = LOT) => ({ id: `sleep:${key}`, key, lot, name: key });
const drawn = (id, r = false, key = null) => ({ id, a: { rested: r, key } });
const byId = (recs) => (id) => recs.find((r) => r.id === id) || null;

test('a lot key falls back to the folder: the server gives a lot, an old record may not', () => {
  assert.equal(lotKeyOf({ lot: LOT, cwd: '/work/web/sub' }), LOT);
  assert.equal(lotKeyOf({ cwd: '/work/web/sub' }), '/work/web/sub');
  assert.equal(lotKeyOf(null), null);
});

test('what stands on a lot is counted whole, not as the theme drew it', () => {
  // Matter draws only the latest three of a lot's rested buildings; the rest still stand, and still have to go
  const rs = [rested('r1'), rested('r2'), rested('r3'), rested('r4')];
  const h = lotHolds(LOT, { drawn: [drawn('sleep:r3', true, 'r3')], rested: rs, lookup: byId(rs) });
  assert.deepEqual(h.standing.map((b) => b.id).sort(), ['sleep:r1', 'sleep:r2', 'sleep:r3', 'sleep:r4']);
  assert.deepEqual(h.live, []);
});

test('a live chat the map isn\'t drawing (the rail on another box) still keeps its lot from clearing', () => {
  const h = lotHolds(LOT, { drawn: [], agents: [live('opencode:1')], lookup: byId([live('opencode:1')]) });
  assert.equal(h.live.length, 1);
  assert.equal(h.live[0].id, 'opencode:1');
});

test('a sleeper counts as live too: its building stands, and it can be woken', () => {
  const s = rested('s1');
  const h = lotHolds(LOT, { drawn: [], sleepers: [{ ...s, lot: LOT }], lookup: byId([s]) });
  assert.equal(h.live.length, 1, 'asleep, not resting');
  assert.equal(h.standing.length, 0);
});

test('another lot\'s chats and buildings stay off it', () => {
  const rs = [rested('r1', OTHER)];
  const h = lotHolds(LOT, { drawn: [drawn('opencode:9')], agents: [live('opencode:9', OTHER)], rested: rs, lookup: byId(rs) });
  assert.deepEqual(h.live.map((a) => a.id), ['opencode:9'], 'drawn here, though its lot is elsewhere');
  assert.equal(h.standing.length, 0);
});

test('a live chat whose record went missing still counts as one', () => {
  const h = lotHolds(LOT, { drawn: [drawn('opencode:1')], lookup: () => null });
  assert.equal(h.live.length, 1);
  assert.equal(h.live[0].id, 'opencode:1');
});

test('the picked lots\' totals, and which of the menu\'s buttons are live', () => {
  const quiet = { key: 'a', live: [], standing: [] };
  const standingOnly = { key: 'b', live: [], standing: [{ id: 'sleep:b1' }, { id: 'sleep:b2' }] };
  const busy = { key: 'c', live: [{ id: 'opencode:1' }], standing: [{ id: 'sleep:c1' }] };
  const b = lotsBulk([quiet, standingOnly, busy]);
  assert.deepEqual(b, {
    lots: 3, empty: 1, standingOnly: 1, standingLots: 2, standingCount: 3, liveBlocked: 1,
    canClear: true, canDemolish: true, canForce: true,
  });
});

test('a lot a live chat is on: its buildings can be taken down, the lot can\'t be cleared', () => {
  const b = lotsBulk([{ key: 'c', live: [{ id: 'opencode:1' }], standing: [{ id: 'sleep:c1' }] }]);
  assert.equal(b.canDemolish, true, 'the resting building still goes');
  assert.equal(b.canClear, false, 'nothing empty to clear');
  assert.equal(b.canForce, false, 'a force clear never takes a lot a live chat is on');
  assert.equal(b.liveBlocked, 1);
  assert.equal(b.standingCount, 1);
});

test('no lots picked: nothing to do', () => {
  assert.deepEqual(lotsBulk([]), {
    lots: 0, empty: 0, standingOnly: 0, standingLots: 0, standingCount: 0, liveBlocked: 0,
    canClear: false, canDemolish: false, canForce: false,
  });
});
