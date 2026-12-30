// The building drag (docs/specs/chat-list.md §7–§9, world/lift.js): a chat's building held still 350 ms lifts, with
// the selection wherever it stands; let go on any lot's ground (any zone) or the lawns round one it moves there
// (kept as a site on that block, all or nothing for a set), on another chat's building the two are grouped (the drop
// rules), where it can't go, or Esc, it goes back, silently. Each sheet's move: the flow's for City and Japan, the
// ride's for Park; and a move undone.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-drag-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme, getTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { lift, dropRule, dropWords, HOLD_MS } = await import('../public/world/lift.js');
const { groups } = await import('../public/world/groups.js');
const { placement } = await import('../public/townflow/placement.js');

// a made-up sheet's placement (the flow's rules): four slots on a block, buildings two squares a side
const sites = new Map();
const P = placement({
  slots: [[1, 1], [4, 1], [1, 4], [4, 4]], foot: 2, at: [1, 1], cell: 14, lawn: [0.5, 4.5], rings: 2,
  siteOf: (k) => sites.get(k), keepSite: (k, s) => sites.set(k, s), siteBoxes: () => [], allSites: () => sites,
  itemBoxes: () => [], itemsClear: () => true, riverCell: () => false, lookOf: () => ({ kind: 'a', crown: 'x', seed: 1 }),
});
const WORDS = { nokey: 'K', far: 'F', here: 'H', taken: 'T' };

/** City worn, its move hooks swapped for the made-up sheet's (restored after). */
function wearSheet(t) {
  setTheme('city');
  const th = getTheme();
  const was = Object.fromEntries(['agentSiteAt', 'moveAgent', 'agentFootprint', 'agentPlaceOf', 'restoreAgentPlace'].map((k) => [k, th[k]]));
  Object.assign(th, {
    agentSiteAt: (e, at, plots, o = {}) => P.moveSite(e, at, o.block || plots.get(e.plotKey), plots, WORDS, o.skip),
    moveAgent: (e, spot, plots, block, o) => P.moveTo(e, spot, block || plots.get(e.plotKey), o),
    agentFootprint: (e) => P.footprintOf(e),
    agentPlaceOf: (e) => sites.get(e.a.key) || null,
    restoreAgentPlace: (e, place) => (place ? sites.set(e.a.key, place) : sites.delete(e.a.key)),
  });
  t.after(() => Object.assign(th, was));
}

/**
 * A world as far as the drag goes: lot /p at the corner (a, b, c in its first three slots), lot /q off to the right
 * (d), what's under each screen point by hits (screen points are map points here).
 */
function worldOf({ selected = null, picked = null, groupList = [] } = {}) {
  const w = { ents: new Map(), plots: new Map(), selected, group: picked ? new Set(picked) : null, hooks: {}, cv: { dataset: {} },
    calls: [], under: [], lifts: 0, holding: null, lift: null, hovered: null, t: 0 };
  for (const [k, f] of Object.entries({ ...groups, ...lift })) w[k] = f;
  const p = { key: '/p', ox: 0, oy: 0, ents: [] };
  const q = { key: '/q', ox: 14, oy: 0, ents: [] };
  w.plots.set('/p', p).set('/q', q);
  for (const [id, plot, gx, gy, more = {}] of [['a', p, 2, 2], ['b', p, 5, 2], ['c', p, 2, 5], ['d', q, 16, 2]]) {
    const e = { id, plotKey: plot.key, gx, gy, station: plot.ents.length, gone: null, a: { key: `k${id}`, ...more } };
    w.ents.set(id, e);
    plot.ents.push(e);
  }
  w.wake = () => {};
  w.layout = () => w.calls.push(['layout']);
  w.screenToGrid = (x, y) => [x, y];
  w.hitAt = (x, y) => w.under.find((h) => Math.hypot(h.x - x, h.y - y) < 0.5) || null;
  w.siteCtx = () => ({});
  w.groupOfKey = new Map();
  w.groupsOnMap = 'always';
  w.setGroups(groupList);
  w.hooks = {
    onHover: () => {},
    onDropOn: (ids, target, rule) => w.calls.push(['drop', ids, target, rule.kind]),
    onMovedSet: (ids, was) => w.calls.push(['moved', ids, was]),
  };
  return w;
}

test('the drop rules: the dragged chat ends up wherever the target is; never a merge', () => {
  const A = { id: 'g1', name: 'Review pass' };
  const B = { id: 'g2', name: 'Docs' };
  assert.deepEqual(dropRule([null], A), { kind: 'join', group: A, moving: [0] }, 'into its group');
  assert.deepEqual(dropRule([B], A), { kind: 'join', group: A, moving: [0] }, 'leaving its own');
  assert.deepEqual(dropRule([B], null), { kind: 'new', moving: [0] }, 'a new group of the two, out of its own');
  assert.deepEqual(dropRule([A], A), { kind: 'none', group: A }, 'both in it already: nothing');
  assert.deepEqual(dropRule([A, null], A).moving, [1], 'of a set, only those not in it yet');
  assert.equal(dropWords(dropRule([null], A), 1), 'Joins Review pass');
  assert.equal(dropWords(dropRule([null], null), 1), 'A new group of the two');
  assert.equal(dropWords(dropRule([null, B], null), 2), 'A new group of the 3');
  assert.equal(dropWords(dropRule([A], A), 1), 'Already in Review pass');
});

test('the hold: 350 ms still on a chat\'s building lifts it; let go sooner, or moved, it doesn\'t', (t) => {
  wearSheet(t);
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const w = worldOf();
  assert.ok(w.holdStart('a', 2, 2));
  mock.timers.tick(HOLD_MS - 1);
  assert.equal(w.lift, null, 'not yet');
  w.holdEnd(); // (let go: the click it always was)
  mock.timers.tick(10);
  assert.equal(w.lift, null);
  w.holdStart('a', 2, 2);
  mock.timers.tick(HOLD_MS);
  assert.deepEqual(w.lift.ids, ['a'], 'held: lifted, alone (not in the selection)');
  assert.equal(w.cv.dataset.cursor, 'grabbing');
  assert.equal(w.lifts, 1);
  // what can't be lifted: one done with, one with no session yet, one going
  const v = worldOf();
  v.ents.get('a').a.rested = true;
  v.ents.get('b').a.key = null;
  v.ents.get('c').gone = 3;
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => v.liftable(id)), [false, false, false, true]);
  assert.equal(v.holdStart('a', 2, 2), false);
});

test('lifted with the selection: the selected ones come too, on any lot', (t) => {
  wearSheet(t);
  const w = worldOf({ selected: 'a', picked: ['a', 'b', 'd'] });
  w.beginLift('b', 5, 2);
  assert.deepEqual(w.lift.ids, ['b', 'a', 'd'], 'b lifted, a and d with it, across lots');
  const v = worldOf({ selected: 'a', picked: ['a', 'b'] });
  v.beginLift('c', 2, 5);
  assert.deepEqual(v.lift.ids, ['c'], 'one not in the selection lifts alone');
});

test('dropped on its lot\'s ground: moved, kept as a site, with Undo putting it back on its station', (t) => {
  wearSheet(t);
  sites.clear();
  const w = worldOf();
  w.beginLift('c', 2, 5);
  w.liftTo(5, 5); // (slot [4, 4]: free)
  assert.equal(w.lift.ok, true, 'green');
  w.dropLift(5, 5);
  assert.equal(w.lift, null);
  assert.deepEqual(sites.get('kc'), { lot: '/p', at: [4, 4], kind: 'a', crown: 'x', seed: 1 }, 'kept where it was dropped');
  const [, ids, was] = w.calls.find(([k]) => k === 'moved');
  assert.deepEqual([ids, was], [['c'], [['c', null]]], 'it had no site: Undo puts it on its station');
  w.putBack(was);
  assert.equal(sites.has('kc'), false);
});

test('on another project\'s lot it moves there, kept on that block free; Undo puts it back', (t) => {
  wearSheet(t);
  sites.clear();
  const w = worldOf();
  w.beginLift('c', 2, 5);
  w.liftTo(16, 5); // (lot /q's [1, 4] slot: free)
  assert.equal(w.lift.ok, true, 'green on /q, though c is /p\u2019s');
  w.dropLift(16, 5);
  assert.deepEqual(sites.get('kc'), { lot: '/q', at: [1, 4], kind: 'a', crown: 'x', seed: 1, free: true }, 'kept on /q, on purpose');
  const [, ids, was] = w.calls.find(([k]) => k === 'moved');
  assert.deepEqual([ids, was], [['c'], [['c', null]]]);
  w.putBack(was);
  assert.equal(sites.has('kc'), false);
});

test('on red it goes back silently: where another stands, far off; Esc likewise', (t) => {
  wearSheet(t);
  sites.clear();
  const w = worldOf();
  w.beginLift('c', 2, 5);
  w.liftTo(5, 2); // (b's slot)
  assert.deepEqual([w.lift.ok, w.lift.why], [false, 'T']);
  w.liftTo(200, 200); // (off every lot and its lawns)
  assert.deepEqual([w.lift.ok, w.lift.why], [false, 'F']);
  w.dropLift(200, 200);
  assert.deepEqual(w.calls, [], 'no move, no toast');
  assert.equal(sites.size, 0);
  w.beginLift('c', 2, 5);
  assert.equal(w.cancelLift(), true);
  assert.equal(w.cancelLift(), false, 'nothing lifted now');
  assert.deepEqual(w.calls, []);
});

test('a set lands together or not at all, each kept as its own site, its arrangement kept', (t) => {
  wearSheet(t);
  sites.clear();
  const w = worldOf({ selected: 'a', picked: ['a', 'b'] });
  w.beginLift('a', 2, 2);
  w.liftTo(2, 5); // (a to [1, 4], b to [4, 4]: c stands on [1, 4])
  assert.equal(w.lift.ok, false, 'c is in the way of one of them: none moves');
  w.plots.get('/p').ents.pop(); // (c's gone from the lot: the way is clear)
  w.liftTo(2, 5);
  assert.equal(w.lift.ok, true);
  w.dropLift(2, 5);
  assert.deepEqual([sites.get('ka').at, sites.get('kb').at], [[1, 4], [4, 4]]);
  // a set moved onto its own ground: a to where b stood is free, since b is lifted with it
  sites.clear();
  const v = worldOf({ selected: 'b', picked: ['b', 'c'] });
  v.plots.get('/p').ents.shift(); // (a's gone from the lot)
  v.beginLift('c', 2, 5);
  v.liftTo(2, 2); // (c to [1, 1], b to [4, -2]: off its places)
  assert.equal(v.lift.ok, false);
  sites.clear();
});

test('over another chat\'s building: grouped by the rules, the label saying how; halls, landmarks, the ended aren\'t targets', (t) => {
  wearSheet(t);
  const w = worldOf({ groupList: [{ id: 'g1', name: 'Review pass', hue: 140, members: ['kd'] }] });
  w.under = [{ x: 16, y: 2, id: 'd' }, { x: 9, y: 9, plot: w.plots.get('/p'), hall: true }, { x: 8, y: 8, plot: w.plots.get('/p') },
    { x: 5, y: 2, id: 'b' }];
  w.beginLift('a', 2, 2);
  w.liftTo(16, 2);
  assert.deepEqual([w.lift.target, w.lift.label], ['d', 'Joins Review pass'], 'across lots: grouping is allowed');
  w.liftTo(5, 2);
  assert.deepEqual([w.lift.target, w.lift.label], ['b', 'A new group of the two']);
  w.liftTo(9, 9);
  assert.deepEqual([w.lift.target, w.lift.why], [null, 'The headquarters isn\'t a chat']);
  w.liftTo(8, 8);
  assert.equal(w.lift.why, 'A landmark isn\'t a chat');
  w.ents.get('b').a.rested = true;
  w.liftTo(5, 2);
  assert.deepEqual([w.lift.target, w.lift.why], [null, 'Its session has ended']);
  w.liftTo(16, 2);
  w.dropLift(16, 2);
  assert.deepEqual(w.calls, [['drop', ['a'], 'd', 'join']], 'the app groups them; the building stays where it stood');
  const v = worldOf({ groupList: [{ id: 'g1', name: 'Review pass', hue: 140, members: ['ka', 'kb'] }] });
  v.under = [{ x: 5, y: 2, id: 'b' }];
  v.beginLift('a', 2, 2);
  v.liftTo(5, 2);
  assert.deepEqual([v.lift.target, v.lift.why], [null, 'Already in Review pass']);
  v.dropLift(5, 2);
  assert.deepEqual(v.calls, [], 'both in the same group: nothing');
});

test('the flow\'s move: the rest of a lifted set stands nowhere; a building\'s footprint where it stands', () => {
  sites.clear();
  const p = { key: '/p', ox: 0, oy: 0, ents: [] };
  const e = { id: 'x', station: 0, plotKey: '/p', gx: 2, gy: 2, a: { key: 's1' } };
  const o = { id: 'y', station: 1, plotKey: '/p', gx: 5, gy: 2, a: { key: 's2' } };
  p.ents.push(e, o);
  const plots = new Map([['/p', p]]);
  assert.equal(P.moveSite(e, [5, 2], p, plots, WORDS).why, 'T');
  const r = P.moveSite(e, [5, 2], p, plots, WORDS, new Set([o]));
  assert.deepEqual([r.ok, r.spot, r.box], [true, [4, 1], [4.05, 1.05, 5.95, 2.95]], 'o is lifted with it');
  sites.set('s2', { lot: '/p', at: [4, 1] });
  assert.equal(P.moveSite(e, [5, 2], p, plots, WORDS, new Set([o])).ok, true, 'nor does its site');
  assert.deepEqual(P.footprintOf(e), { spot: [1, 1], foot: 2 });
  sites.clear();
});

test('every sheet moves a chat\'s building: the town sheets by the flow, Park its ride; and puts it back', async () => {
  for (const id of ['city', 'japan', 'park']) {
    setTheme(id);
    const th = getTheme();
    for (const k of ['agentSiteAt', 'moveAgent', 'agentFootprint', 'agentPlaceOf', 'restoreAgentPlace']) assert.equal(typeof th[k], 'function', `${id} ${k}`);
  }
  // Park: its ride, kept in its ride record; Undo takes it off again
  const { PLACED } = await import('../public/themes/park/js/placement.js');
  setTheme('park');
  const th = getTheme();
  const e = { id: 'r', station: 0, plotKey: '/p', gx: 30, gy: 30, gone: null, a: { key: 'kr' } };
  const plots = new Map([['/p', { key: '/p', ox: 60, oy: 60, ents: [e] }]]);
  const ground = () => 'grass';
  assert.deepEqual(th.agentFootprint(e), { spot: [29, 27.4], foot: 3 });
  assert.equal(th.agentSiteAt(e, [30.5, 28.9], plots, { ground }).why, 'It stands there already');
  const r = th.agentSiteAt(e, [40.5, 40.5], plots, { ground });
  assert.deepEqual([r.ok, r.spot, r.foot], [true, [39, 39], 3]);
  const was = th.agentPlaceOf(e);
  assert.equal(was, null);
  assert.ok(th.moveAgent(e, r.spot, plots));
  assert.deepEqual(PLACED.get('kr'), [39, 39]);
  th.restoreAgentPlace(e, was);
  assert.equal(PLACED.has('kr'), false);
  setTheme('city');
});
