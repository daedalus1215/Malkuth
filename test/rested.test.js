// Sessions done with (rested): the server keeps them, and the city and the park leave their buildings standing, where
// they stood, so the town builds up over the days.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A scratch state dir, set before lib/state.js reads it at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-rested-'));
process.env.XDG_STATE_HOME = tmp;
const { Memory } = await import('../lib/state.js');
const { mergeTowns, emptyTowns } = await import('../lib/towns.js');
const { setTheme } = await import('../public/world.js');
const { news } = await import('../public/world/news.js');
const { layout } = await import('../public/world/layout.js');
const { siteOf, adoptSites, clearSites, allSites } = await import('../public/themes/city/js/sites.js');
const { FOOT, SLOTS, blockClear, lookOf } = await import('../public/themes/city/js/skyline.js');
const { isStreet, inPark } = await import('../public/themes/city/js/streets.js');
const { adoptItems, siteAt: citySiteAt } = await import('../public/themes/city/js/build.js');
const { PLACED, adoptRides } = await import('../public/themes/park/js/placement.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = Date.parse('2026-11-27T12:00:00Z');
const agent = (n, over = {}) => ({ harness: 'claude', sessionId: `s${n}`, cwd: '/work/web', project: 'web', title: `Chat ${n}`, state: 'idle', activity: '', lastPrompt: 'do it', tokensUsed: 1000 * n, ...over });

// ---------- the server's memory ----------

test('rested: a session closed while malkuth watches is kept, with its tokens; one that never had a prompt is not', () => {
  const m = new Memory();
  m.observe([agent(1), agent(2, { lastPrompt: null, tokensUsed: null })], T);
  m.observe([], T + 1000);
  const v = m.restedView();
  assert.deepEqual(v.map((r) => r.key), ['claude:s1']);
  assert.equal(v[0].id, 'sleep:claude:s1', "a past session's id, as a sleeper's and History's");
  assert.equal(v[0].rested, true);
  assert.equal(v[0].asleep, true);
  assert.equal(v[0].tokensUsed, 1000, 'its tokens: its tower stands as tall as it grew');
  assert.equal(v[0].restedAt, T + 1000);
  assert.equal(v[0].title, 'Chat 1');
});

test('rested: put to rest, a sleeper is kept; asleep a week, one is too; resumed, it is live, not rested', () => {
  const m = new Memory();
  m.sleepers.set('claude:s3', { ...agent(3), key: 'claude:s3', sleptAt: T, reason: 'stopped' });
  m.sleepers.set('claude:s4', { ...agent(4), key: 'claude:s4', sleptAt: T - 8 * 86400e3, reason: 'stopped' });
  m.woken = true;
  assert.equal(m.dismiss('claude:s3', T), true);
  assert.equal(m.dismiss('claude:nope', T), false);
  m.observe([], T);
  assert.deepEqual(m.restedView().map((r) => r.key).sort(), ['claude:s3', 'claude:s4']);
  assert.equal(m.sleepers.size, 0, 'the week-old sleeper is rested, not just forgotten');
  m.observe([agent(3)], T + 5000); // (resumed)
  assert.deepEqual(m.restedView().map((r) => r.key), ['claude:s4']);
  assert.ok(!m.rested.has('claude:s3'), 'live again');
  m.observe([], T + 9000); // (and closed again: rested again)
  assert.ok(m.restedView().some((r) => r.key === 'claude:s3'));
});

test('rested: kept across a restart; taken down, it is gone; a rename reaches it', () => {
  const m = new Memory();
  m.observe([agent(5)], T);
  m.observe([], T + 1000);
  m.rename('claude:s5', 'the big refactor');
  m.save(T + 2000, true);
  const again = new Memory();
  assert.equal(again.restedView().find((r) => r.key === 'claude:s5')?.title, 'the big refactor');
  assert.equal(again.get('claude:s5')?.sessionId, 's5', 'found by key, to resume');
  assert.equal(again.demolish('claude:s5'), true);
  assert.equal(again.demolish('claude:s5'), false);
  assert.ok(!again.restedView().some((r) => r.key === 'claude:s5'));
});

test('rested: one asleep again (a reboot) shows as the sleeper, not twice', () => {
  const m = new Memory();
  m.observe([agent(6)], T);
  m.observe([], T + 1000);
  m.sleepers.set('claude:s6', { ...agent(6), key: 'claude:s6', sleptAt: T + 2000, reason: 'stopped' });
  assert.ok(!m.restedView().some((r) => r.key === 'claude:s6'));
  assert.ok(m.view().some((r) => r.key === 'claude:s6'));
});

// ---------- the town: where the city's towers stand ----------

test("rested: the town keeps where each finished tower stands, from its block's corner, and its look; null takes it down", () => {
  let t = mergeTowns(emptyTowns(), { sites: { 'claude:a': { lot: '/p/a', at: [5.3, 0.7], kind: 'glass', crown: 'dome', seed: 12 } } }).towns;
  assert.deepEqual(t.sites, { 'claude:a': { lot: '/p/a', at: [5.3, 0.7], kind: 'glass', crown: 'dome', seed: 12 } });
  for (const bad of [{ at: [1, 2] }, { lot: '/p', at: [1] }, { lot: '/p', at: [1, 2], kind: 'Not A Name' }, { lot: '/p', at: [1, 2], seed: 5000 }]) {
    assert.equal(mergeTowns(t, { sites: { 'claude:b': bad } }).changed, false, JSON.stringify(bad));
  }
  t = mergeTowns(t, { date: '2026-11-28', lots: {} }).towns;
  assert.ok(t.sites['claude:a'], 'a new day leaves them');
  assert.deepEqual(mergeTowns(t, { sites: { 'claude:a': null } }).towns.sites, {});
});

// ---------- the world: a session's place, kept as it comes back under another id ----------

/** A world of just what lays it out (the world's own methods), dressed in theme id. */
function world(id = 'city') {
  setTheme(id);
  return Object.assign({}, news, layout, { ents: new Map(), plots: new Map(), prefs: {}, lots: [], t: 0, fitted: true,
    wake() {}, fit() {}, roofFor: () => null });
}
const live = (n, over = {}) => ({ id: `claude:${n}`, key: `claude:s${n}`, harness: 'claude', cwd: '/p/a', lot: '/p/a', vs: 'idle', state: 'idle', startedAt: n, tokensUsed: 1000, ...over });
const done = (n, over = {}) => ({ ...live(n), id: `sleep:claude:s${n}`, rested: true, asleep: true, vs: 'rested', state: 'rested', ...over });
const spot = (w, id) => { const e = w.ents.get(id); return [+e.gx.toFixed(3), +e.gy.toFixed(3)]; }; // (a site is kept to a thousandth)
const corner = (w, id) => { const e = w.ents.get(id); return [e.gx - (FOOT / 2 - 0.5), e.gy - (FOOT + 0.25 - 0.5)]; };
const box = ([x, y]) => [x, y, x + FOOT, y + FOOT];
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('rested: a closed agent\'s tower stays where it stood, as it was, and is kept there for good', () => {
  clearSites();
  const w = world();
  w.setAgents([live(1), live(2), live(3)]);
  const was = spot(w, 'claude:2');
  const others = [spot(w, 'claude:1'), spot(w, 'claude:3')];
  const look = lookOf('claude:2', w.ents.get('claude:2').station, '/p/a', 'claude:s2');
  w.setAgents([live(1), live(3)]); // (closed: the agents' list has it no more)
  assert.ok(w.ents.has('claude:2'), 'for a moment it fades');
  w.setAgents([live(1), live(3), done(2)]); // (and the server's done with it)
  assert.ok(!w.ents.has('claude:2'), 'the one it was goes at once');
  assert.deepEqual(spot(w, 'sleep:claude:s2'), was, 'its tower stands where it stood');
  const s = siteOf('claude:s2');
  assert.equal(s.lot, '/p/a');
  assert.deepEqual([s.kind, s.crown], [look.kind, look.crown], 'its look, as it was');
  assert.deepEqual([spot(w, 'claude:1'), spot(w, 'claude:3')], others, 'and its neighbours stay put');
});

test('rested: on a fresh page, a finished tower stands at its site, and the agents\' towers keep clear of it', () => {
  clearSites();
  adoptSites({ 'claude:s9': { lot: '/p/a', at: SLOTS[0], kind: 'brick', crown: 'spire' } });
  const w = world();
  w.setAgents([live(1, { startedAt: 1 }), done(9, { startedAt: 5 }), live(2, { startedAt: 9 })]);
  const p = w.plots.get('/p/a');
  const round = (xy) => xy.map((v) => +v.toFixed(3));
  assert.deepEqual(round(corner(w, 'sleep:claude:s9')), round([p.ox + SLOTS[0][0], p.oy + SLOTS[0][1]]), 'at its site');
  const towers = [...w.ents.values()].map((e) => box(corner(w, e.id)));
  for (let i = 0; i < towers.length; i++) for (let j = i + 1; j < towers.length; j++) assert.ok(!overlaps(towers[i], towers[j]), `towers ${i} and ${j} apart`);
  assert.deepEqual(round(corner(w, 'claude:1')), round([p.ox + SLOTS[1][0], p.oy + SLOTS[1][1]]), 'the first agent takes the first place clear of it');
  assert.equal(lookOf('sleep:claude:s9', 1, '/p/a', 'claude:s9').kind, 'brick', 'the look it was left with');
});

test("rested: an agent's tower stays put when a neighbour that never had a prompt goes (no building of its own to leave)", () => {
  clearSites();
  const w = world();
  w.setAgents([live(1), live(2), live(3)]);
  const third = spot(w, 'claude:3');
  w.setAgents([live(1), live(3)]);
  w.t = 5; // (it's faded out by now)
  w.ents.delete('claude:2');
  w.layout();
  assert.deepEqual(spot(w, 'claude:3'), third);
});

test('rested: resumed, the agent goes back into its tower; gone on to a new session (/clear), the old one stays standing', () => {
  clearSites();
  const w = world();
  w.setAgents([live(1), live(2)]);
  w.setAgents([live(1)]);
  w.setAgents([live(1), done(2)]);
  const stood = spot(w, 'sleep:claude:s2');
  // resumed: a new process, the same session (its key once it registers)
  w.setAgents([live(1), live(7, { key: null })]);
  w.setAgents([live(1), live(7, { key: 'claude:s2' })]);
  assert.ok(!w.ents.has('sleep:claude:s2'));
  assert.deepEqual(spot(w, 'claude:7'), stood, 'back in its own tower');
  // /clear: the same agent, a new session; the old one done with
  const before = spot(w, 'claude:1');
  w.setAgents([live(1, { key: 'claude:s1b' }), live(7, { key: 'claude:s2' })]);
  w.setAgents([live(1, { key: 'claude:s1b' }), live(7, { key: 'claude:s2' }), done(1)]);
  assert.deepEqual(spot(w, 'sleep:claude:s1'), before, 'the old session\'s tower stands where it was');
  assert.notDeepEqual(spot(w, 'claude:1'), before, 'the agent, in its new session, goes up somewhere of its own');
  const towers = [...w.ents.values()].map((e) => box(corner(w, e.id)));
  for (let i = 0; i < towers.length; i++) for (let j = i + 1; j < towers.length; j++) assert.ok(!overlaps(towers[i], towers[j]), `towers ${i} and ${j} apart`);
});

test("rested: past a block's ten, its towers go up on the lawns round it: apart, off the streets, the park and other blocks", () => {
  clearSites();
  const w = world();
  const list = Array.from({ length: 30 }, (_, i) => done(i + 1, { startedAt: i + 1 }));
  w.setAgents([...list, live(99, { cwd: '/p/b', lot: '/p/b', startedAt: 99 })]);
  const blocks = [...w.plots.values()].map((p) => [p.ox, p.oy, p.ox + 10, p.oy + 10]);
  const towers = list.map((a) => box(corner(w, a.id)));
  const a = w.plots.get('/p/a');
  const onBlock = towers.filter(([x, y]) => x >= a.ox && y >= a.oy && x < a.ox + 10 && y < a.oy + 10);
  assert.equal(onBlock.length, 10, 'ten on its block');
  for (const [i, t] of towers.entries()) {
    for (let x = Math.floor(t[0]); x < Math.ceil(t[2]); x++) {
      for (let y = Math.floor(t[1]); y < Math.ceil(t[3]); y++) {
        assert.ok(!isStreet(x, y), `tower ${i} off the streets`);
        assert.ok(!inPark(x, y), `tower ${i} out of the park`);
      }
    }
    if (!onBlock.includes(t)) for (const b of blocks) assert.ok(!overlaps(t, b), `tower ${i} off every block`);
    for (let j = i + 1; j < towers.length; j++) assert.ok(!overlaps(t, towers[j]), `towers ${i} and ${j} apart`);
  }
  assert.equal(allSites().length, 30, 'each kept where it went up');
  // and no new block goes up over those out on the lawns, nor is anything built on one
  const out = towers.find((t) => !onBlock.includes(t));
  const [ci, cj] = [Math.round((out[0] + 4) / 12), Math.round((out[1] + 4) / 12)];
  assert.equal(typeof blockClear(ci * 12 - 4, cj * 12 - 4, '/p/new', w.plots), 'string');
  assert.equal(blockClear(a.ox, a.oy, '/p/a', w.plots), true, 'its own block is clear for it');
  adoptItems({ items: {} }, {});
  const r = citySiteAt(null, [out[0] + 0.9, out[1] + 0.9], { item: { kind: 'shop' }, plots: w.plots, ground: () => 'grass' });
  assert.equal(r.ok, false);
  assert.match(r.why, /tower/);
});

test("rested: a finished chat's ride stays where it stood in the park, put down there; a new chat's goes clear of it", () => {
  adoptRides({}, {});
  PLACED.clear();
  const w = world('park');
  w.setAgents([live(1), live(2)]);
  const was = spot(w, 'claude:2');
  w.setAgents([live(1)]);
  w.setAgents([live(1), done(2)]);
  assert.deepEqual(spot(w, 'sleep:claude:s2'), was, 'its ride stands where it stood');
  assert.ok(PLACED.has('claude:s2'), 'kept there, as one put down');
  // a fresh page: the finished ride first in the area's slots; the chats after it fill in round it
  const again = world('park');
  again.setAgents([done(2, { startedAt: 0 }), live(1, { startedAt: 1 }), live(3, { startedAt: 3 })]);
  assert.deepEqual(spot(again, 'sleep:claude:s2'), was);
  const rides = ['sleep:claude:s2', 'claude:1', 'claude:3'].map((id) => spot(again, id));
  assert.equal(new Set(rides.map((r) => r.join(','))).size, 3, 'no two on one spot');
});
