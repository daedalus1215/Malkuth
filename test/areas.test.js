// Areas (docs/specs/areas.md): a group's optional place on the map. Its record, shared slots, placement (on the
// block and spilling onto the lawns), key-follow and forgetting; each Town sheet's drawing, Map key row and Park's
// garden word; and the gestures: whole-area lift-and-drop, rearranging inside, dragging off to stand anywhere in
// its group still, placing on an area's ground without joining, and clicking the sign or centrepiece for the group menu.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-areas-')));
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { SLOTS } = await import('../public/slots.js');
const { Groups, MEMBER_KEEP_MS } = await import('../lib/groups.js');
const { Memory } = await import('../lib/state.js');
const { placement } = await import('../public/townflow/placement.js');
const { setTheme, getTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { groupItems } = await import('../public/chatmenu.js');
const { lift } = await import('../public/world/lift.js');
const { areas: areaParts } = await import('../public/world/areas.js');
const { groups: groupParts } = await import('../public/world/groups.js');
const { input } = await import('../public/world/input.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = 1_800_000_000_000;
const ag = (id, key, cwd = '/p', startedAt = T - 1000) => ({ id, key, cwd, startedAt });
const viewArea = (g) => g.view().find((x) => x.id === g.list[0].id)?.area;

test('areas: kept on the group, allocated the next free SLOTS cell, moved, given up; one slot list with lots', () => {
  const g = new Groups();
  const a = g.create('Squad', [ag('c:1', 'k1'), ag('c:2', 'k2')], T);
  assert.equal('area' in g.view()[0], false, 'a group without one is as today');
  assert.deepEqual(g.giveArea(a.id, [0, 1]), { slot: 2, sites: {} }, 'the next free cell against the lots kept');
  assert.equal(g.areaSlotTaken(2), true);
  assert.equal(g.giveArea(a.id, []), null, 'one area at most');
  assert.equal(g.moveArea(a.id, 1, [0, 1]), null, 'not onto a lot’s cell');
  assert.deepEqual(g.moveArea(a.id, 5, [0, 1]), { slot: 5, sites: {} });
  assert.equal(g.setAreaSites(a.id, { k1: [5.3, 0.7], k2: [7.8, 0.7], nope: [1, 1] }), true);
  assert.deepEqual(viewArea(g), { slot: 5, sites: { k1: [5.3, 0.7], k2: [7.8, 0.7] } }, 'only members’ places kept');
  assert.deepEqual(g.take('k1'), true);
  assert.equal('k1' in g.areaSiteOf('k2') || false, false);
  assert.deepEqual(viewArea(g).sites, { k2: [7.8, 0.7] }, 'taking a chat out removes its place');
  assert.equal(g.giveUpArea(a.id), true);
  assert.equal('area' in g.view()[0], false);
  assert.equal(g.giveUpArea(a.id), false);
  assert.deepEqual(g.giveArea(a.id, [0, 1]), { slot: 2, sites: {} }, 'the freed cell is the next free again');
  g.remove(a.id);
  const b = g.create('Next', [ag('c:3', 'k3')], T);
  g.giveArea(b.id, [0, 1]);
  assert.equal(g.list.find((x) => x.id === b.id).area.slot, 2, 'a broken-up group frees its area slot');
  // all cells taken: refused (null; the route says No free cell for an area)
  const full = new Groups([{ id: 'f', name: 'Full', hue: 0, members: [{ key: 'k', cwd: '/p', at: T }], area: { slot: 0, sites: {} } }]);
  assert.equal(full.giveArea('f', []), null);
  const c = full.create('New', [ag('c:9', 'k9')], T);
  assert.equal(full.giveArea(c.id, Array.from({ length: SLOTS.length }, (_, i) => i)), null);
  // saved and read back with its area
  const back = new Groups(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back.view(), g.view());
});

test('areas: places follow the chat across /clear and a folder restart, and go when a member is forgotten', () => {
  const g = new Groups();
  const a = g.create('Squad', [ag('c:1', 'old', '/repo')], T);
  g.giveArea(a.id, []);
  g.setAreaSites(a.id, { old: [5.3, 0.7] });
  const moved = [];
  g.observe([ag('c:1', 'old', '/repo')], [], T, (from, to) => moved.push([from, to]));
  g.observe([ag('c:1', 'new', '/repo')], [], T + 1, (from, to) => moved.push([from, to]));
  assert.deepEqual(moved, [['old', 'new']]);
  assert.deepEqual(g.areaSiteOf('new'), [5.3, 0.7], '/clear under the same pid');
  g.observe([], ['new'], T + 2);
  g.observe([ag('c:2', 'next', '/repo', T + 3)], ['new'], T + 4, (from, to) => moved.push([from, to]));
  assert.deepEqual(g.areaSiteOf('next'), [5.3, 0.7], 'a new session in the member’s folder');
  assert.equal(g.areaSiteOf('new'), null);
  g.observe([], [], T + 4 + MEMBER_KEEP_MS + 1);
  assert.equal(g.byId(a.id).members.length, 0, 'forgotten after 60 days');
  assert.deepEqual(g.byId(a.id).area.sites, {}, 'its place goes with it; the empty area stays');
  assert.ok(g.byId(a.id).area, 'an area with no members stays until given up');
  // the town-side follow (a /clear under one pid, lib/state.js followSite) moves it too
  const m = new Memory();
  const mid = m.groups.create('M', [ag('c:1', 'k1', '/r')], T).id;
  m.groups.giveArea(mid, []);
  m.groups.setAreaSites(mid, { k1: [2.5, 3.5] });
  m.followSite('k1', 'k2');
  assert.deepEqual(m.groups.list.find((x) => x.id === mid).area.sites, { k2: [2.5, 3.5] });
});

test('areas: the flow’s placement serves an area’s block as a lot’s: sites on the group, spill to the lawns, lot Site untouched', () => {
  const sites = new Map();
  let keptSites = 0;
  const P = placement({
    slots: [[1, 1], [4, 1]], foot: 2, at: [1, 1], cell: 14, lawn: [0.5, 4.5], rings: 2,
    siteOf: (k) => sites.get(k), keepSite: (k, s) => { keptSites++; sites.set(k, s); }, siteBoxes: () => [], allSites: () => sites,
    itemBoxes: () => [], itemsClear: () => true, riverCell: () => false, lookOf: () => ({ kind: 'a', crown: 'x', seed: 1 }),
  });
  const area = { key: 'area:g', ox: 0, oy: 0, area: true, sites: {}, ents: [] };
  const a = { id: 'a', station: 0, plotKey: '/p', gx: 2, gy: 2, a: { key: 'ka' } };
  const b = { id: 'b', station: 1, plotKey: '/p', gx: 5, gy: 2, a: { key: 'kb' } };
  const c = { id: 'c', station: 2, plotKey: '/p', a: { key: 'kc' } };
  area.ents.push(a, b, c);
  const blocks = new Map([['area:g', area]]);
  assert.deepEqual(P.stationAt(0, a, area, blocks).at, [2, 2], 'its point from the first slot');
  assert.deepEqual(area.sites.ka, [1, 1], 'the place kept on the area, from its corner');
  P.stationAt(0, b, area, blocks);
  assert.deepEqual(area.sites.kb, [4, 1], 'the next free spot in start order');
  const spill = P.stationAt(0, c, area, blocks).at;
  assert.ok(spill[0] > 10 || spill[1] > 10 || spill[0] < 0 || spill[1] < 0, 'past the block, onto the lawns');
  assert.equal(area.sites.kc != null, true);
  // rearranging inside: moveSite with the area in the lot’s role, keeping the area’s own places only
  const rules = { nokey: 'K', far: 'F', here: 'H', taken: 'T' };
  assert.equal(P.moveSite(a, [1.5, 1.5], area, blocks, rules).why, 'H', 'it stands there already');
  const moved = P.moveSite(a, [4.5, 1.5], area, blocks, rules, new Set([b]));
  assert.deepEqual([moved.ok, moved.spot], [true, [4, 1]], 'b lifted with it leaves its spot clear');
  assert.equal(P.moveTo(a, moved.spot, area), true);
  assert.deepEqual(area.sites.ka, [4, 1]);
  assert.equal(keptSites, 0, 'a lot Site is never written for a building in an area');
  assert.equal(sites.size, 0);
});

test('areas: every Town sheet draws its edge, centrepiece and sign, and its Map key has the Area row; Park says garden', () => {
  const ctx = new Proxy({ fills: [], texts: [] }, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'measureText') return (s) => ({ width: String(s).length * 6 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return () => {};
    },
    set(o, k, v) { o[k] = v; return true; },
  });
  const area = { key: 'area:g', ox: 0, oy: 0, hue: 270, color: '#7a3fd0', name: 'Launch', members: [], sites: {}, ents: [] };
  const SHEETS = [['city', () => setTheme('city')], ['japan.edo', () => { THEMES.asia.setEra('edo'); setTheme('japan'); }],
    ['japan.sengoku', () => { THEMES.asia.setEra('sengoku'); setTheme('japan'); }]];
  for (const [id, wear] of SHEETS) {
    wear();
    const t = getTheme();
    assert.equal(typeof t.drawArea, 'function', `${id}: draws its area`);
    for (const part of ['centre', 'sign']) {
      const hit = t.drawArea(ctx, area, { part, label: 'Launch', time: ' · 5m', t: 0, hue: area.hue, color: area.color, name: 'Launch' });
      assert.ok(hit && hit.x0 < hit.x1 && hit.y0 < hit.y1, `${id}: ${part} is clickable`);
    }
    assert.doesNotThrow(() => t.drawArea(ctx, area, { part: 'edge', label: 'Launch', time: '', t: 0, hue: area.hue, color: area.color, name: 'Launch' }));
    const row = t.mapKey().flatMap((s) => s.rows).find((r) => r.sign === 'Area');
    assert.ok(row && /group's place/.test(row.says) && /whatever their folder/.test(row.says), `${id}: its Area row`);
    const order = t.mapKey()[0].rows.map((r) => r.sign);
    const flagAt = order.findIndex((x) => /Pennant|Nobori/.test(x));
    assert.ok(order.indexOf('Area') > flagAt, `${id}: beside the flag`);
  }
  // Park: calls it a garden, its lot word unchanged, no map key
  setTheme('park');
  const park = getTheme();
  assert.equal(park.copy.area, 'garden');
  assert.equal(park.copy.lot, 'area');
  assert.equal(typeof park.drawArea, 'function');
  for (const part of ['centre', 'sign']) {
    const hit = park.drawArea(ctx, area, { part, label: 'Launch', time: ' · 5m', t: 0, hue: area.hue, color: area.color, name: 'Launch' });
    assert.ok(hit && hit.x0 < hit.x1, `park: ${part}`);
  }
  assert.equal(park.mapKey, undefined, 'Park has no Map key, so no row there');
  // the group menu items: Keep, after Rename; Park's word
  const plain = groupItems({ id: 'g', name: 'G', members: [] }, 0);
  assert.deepEqual(plain.filter((x) => x.part === 'keep').map((x) => x.id), ['gPin', 'gRename', 'gGiveArea']);
  assert.equal(plain.find((x) => x.id === 'gGiveArea').label, 'Give it an area');
  const withArea = groupItems({ id: 'g', name: 'G', members: [], area: { slot: 4, sites: {} } }, 0);
  assert.deepEqual(withArea.filter((x) => x.id.startsWith('gGive') || x.id === 'gMoveArea').map((x) => x.label), ['Move the area', 'Give up its area']);
  const parkItems = groupItems({ id: 'g', name: 'G', members: [] }, 0, { areaWord: 'garden' });
  assert.equal(parkItems.find((x) => x.id === 'gGiveArea').label, 'Give it a garden');
  assert.equal(groupItems({ id: 'g', name: 'G', members: [], area: { slot: 4, sites: {} } }, 0, { areaWord: 'garden' }).find((x) => x.id === 'gMoveArea').label, 'Move the garden');
});

/** A world as far as the drag and area rules go: an area in slot 4 with two members, and a third chat on lot /p. */
function areaWorld(t) {
  setTheme('city');
  const w = {
    ents: new Map(), plots: new Map(), areas: new Map(), selected: null, group: null, hooks: {}, cv: { dataset: {} },
    calls: [], holding: null, lift: null, lifts: 0, hovered: null, t: 0, groupOfKey: new Map(),
  };
  for (const [k, f] of Object.entries({ ...groupParts, ...areaParts, ...lift })) w[k] = f;
  w.wake = () => {};
  w.layout = () => w.calls.push(['layout']);
  w.screenToGrid = (x, y) => [x, y];
  w.hitAt = () => null;
  w.siteCtx = () => ({});
  w.setGroups([{ id: 'g1', name: 'Launch', hue: 270, members: ['ka', 'kb'], area: { slot: 4, sites: { ka: [1, 1], kb: [4, 1] } } }]);
  const area = w.areas.get('g1');
  area.ox = 0; area.oy = 0;
  const mk = (id, key, gx, gy, station, more = {}) => {
    const e = { id, plotKey: more.plotKey || '/p', gx, gy, station, gone: null, born: 0, a: { key, startedAt: T, ...more }, ...more };
    w.ents.set(id, e);
    return e;
  };
  const a = mk('a', 'ka', 1.4, 2.55, 0, { areaKey: area.key });
  const b = mk('b', 'kb', 4.4, 2.55, 1, { areaKey: area.key });
  const c = mk('c', 'kc', -6.4, -6.55, 2);
  area.ents = [a, b];
  w.plots.set('/p', { key: '/p', ox: -20, oy: 0, ents: [c] }); // (c's lot, off the area's ground)
  w.slotAt = (at, key) => {
    if (at[0] < 0) return { ok: false, why: 'Taken' };
    const own = at[0] === 0 && key === area.key;
    return { ok: true, slot: own ? 4 : 7, ox: own ? 0 : 60, oy: 0 };
  };
  w.hooks = {
    onAreaMoved: (...a) => w.calls.push(['areaMoved', ...a]),
    onAreaRearranged: (...a) => w.calls.push(['areaRearranged', ...a]),
    onMovedSet: (...a) => w.calls.push(['moved', ...a]),
    onHover: () => {},
  };
  t.after(() => { /* (theme hooks untouched) */ });
  return w;
}

test('gestures: lifting every standing member moves the whole area to a free cell, its own cell a no-op, red silent', (t) => {
  const w = areaWorld(t);
  w.selected = 'a';
  w.group = new Set(['a', 'b']);
  w.beginLift('a', 1, 1);
  assert.equal(w.lift.areaWhole, 'g1');
  assert.deepEqual(w.lift.ids, ['a', 'b']);
  w.liftTo(0, 0);
  assert.deepEqual([w.lift.home, w.lift.ok], [true, false], 'its own cell is a no-op');
  w.dropLift(0, 0);
  assert.deepEqual(w.calls.filter(([k]) => k === 'areaMoved'), []);
  w.beginLift('a', 1, 1);
  w.liftTo(-1, 0);
  assert.deepEqual([w.lift.ok, w.lift.why], [false, 'Taken'], 'red cell');
  w.dropLift(-1, 0);
  assert.deepEqual(w.calls.filter(([k]) => k === 'areaMoved'), []);
  w.beginLift('a', 1, 1);
  w.liftTo(3, 3);
  assert.deepEqual([w.lift.ok, w.lift.areaSlot], [true, 7], 'green: a free cell');
  w.dropLift(3, 3);
  assert.deepEqual(w.calls.find(([k]) => k === 'areaMoved'), ['areaMoved', 'g1', 7, 4]);
  assert.equal(w.areas.get('g1').slot, 7);
  void w.slotAt;
});

test('gestures: lifting some of an area rearranges inside it; dragging off stands it anywhere, in its group still; dropping on an area places without joining', (t) => {
  const w = areaWorld(t);
  // one member of two: rearranges inside its area
  w.beginLift('a', 1, 1);
  assert.equal(w.lift.areaWhole, null);
  w.liftTo(5.3, 3.2);
  assert.equal(w.lift.ok, true);
  assert.equal(w.lift.areaMove, 'g1');
  w.dropLift(5.3, 3.2);
  const rear = w.calls.find(([k]) => k === 'areaRearranged');
  assert.ok(rear, 'a rearrange with Undo');
  assert.deepEqual(rear[2], 'g1');
  assert.deepEqual(rear[3], [['a', [1, 1]]], 'where it was, for Undo');
  assert.deepEqual(w.areas.get('g1').sites.ka.map((x) => Math.round(x * 10) / 10), [5.3, 3.2]);
  // drag it off its area's ground onto a lot: it stands there on purpose, in its group still, its area place kept
  const th = getTheme();
  w.beginLift('a', 1, 1);
  w.liftTo(-14.7, 0.8); // (/p's first slot, where the set would land)
  assert.equal(w.lift.ok, true, 'green off the area, on /p');
  w.dropLift(-14.7, 0.8);
  const put = th.agentPlaceOf(w.ents.get('a'));
  assert.deepEqual([put.lot, put.free], ['/p', true], 'kept on /p, free of the area');
  assert.equal(th.agentFreeOf(w.ents.get('a')), true);
  assert.equal(w.groupOfEnt(w.ents.get('a'))?.id, 'g1', 'still Launch\u2019s chat: its flag flies');
  assert.deepEqual(w.areas.get('g1').sites.ka, [5.3, 3.2], 'its place in the area is kept, for coming back');
  // dragged back onto its own area's ground it rearranges there again: the free hold lets go
  w.beginLift('a', 1, 1);
  w.liftTo(7.8, 3.2);
  assert.equal(w.lift.ok, true);
  w.dropLift(7.8, 3.2);
  assert.deepEqual(w.areas.get('g1').sites.ka, [7.8, 3.2], 'rearranged in Launch');
  assert.equal(th.agentFreeOf(w.ents.get('a')), false, 'no longer held out of the area');
  // dropping a chat from its lot on the area's ground places it there without joining the group
  w.selected = null;
  w.group = null;
  w.beginLift('c', -7.1, -7.1);
  w.liftTo(6, 6);
  assert.equal(w.lift.ok, true, 'green on the area\u2019s ground');
  w.dropLift(6, 6);
  const guest = th.agentPlaceOf(w.ents.get('c'));
  assert.deepEqual([guest.lot, guest.free], ['area:g1', true], 'kept on the area as a guest, free');
  assert.equal(w.groupOfEnt(w.ents.get('c')), null, 'not in Launch');
  assert.equal('kc' in w.areas.get('g1').sites, false, 'no place kept for it on the area');
  assert.equal(w.calls.some(([k]) => k === 'dropOnArea'), false, 'nothing joins');
});

test('gestures: clicking or right-clicking an area’s sign or centrepiece opens its group menu at that point', () => {
  const calls = [];
  const w = { hooks: { onAreaMenu: (...a) => calls.push(a), onToggle: () => {}, onSelect: () => {} }, placing: null };
  for (const [k, f] of Object.entries(input)) w[k] = f;
  w.hitAt = () => ({ area: true, areaId: 'g1', groupId: 'g1', part: 'sign', x0: 0, y0: 0, x1: 10, y1: 10 });
  w.click(20, 30);
  w.menuAt(40, 50);
  assert.deepEqual(calls, [['g1', 20, 30], ['g1', 40, 50]]);
});
