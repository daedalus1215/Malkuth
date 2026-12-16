// Groups of chats on the map (docs/specs/chat-list.md §6, world/groups.js): each member's building flies its group's
// flag, always or only the selected chat's group's (Groups on the map); selecting one member, or pointing at its
// group's header, puts the lesser ring in the group's colour on the rest; a group's header frames its buildings. Every
// sheet draws its own flag (City's pennant, Japan's nobori, Human's swallow-tailed pennant, Park's on its ride) in the
// group's colour, and each town sheet's map key says what one means.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-mapgroups-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme, getTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { groups: parts, colourOf } = await import('../public/world/groups.js');

/** A world as far as its groups go: its ents (by id: { key, gone? }), the selected one and those picked out. */
function worldOf(ents, { selected = null, picked = null } = {}) {
  const w = { ents: new Map(), selected, group: picked ? new Set(picked) : null, woke: 0, framed: null };
  for (const [id, key, gone = null] of ents) w.ents.set(id, { id, gx: 1, gy: 1, gone, a: { key } });
  for (const [k, f] of Object.entries(parts)) w[k] = f;
  w.wake = () => { w.woke++; };
  w.focusOnMany = (ids) => { w.framed = ids; };
  w.groupOfKey = new Map();
  w.groupsOnMap = 'always';
  w.litGroup = null;
  return w;
}
const GROUPS = [{ id: 'g1', name: 'Review pass', hue: 140, members: ['ka', 'kb', 'kc'] }, { id: 'g2', name: 'Docs', hue: 280, members: ['kd'] }];
const ENTS = [['a', 'ka'], ['b', 'kb'], ['c', 'kc', 3], ['d', 'kd'], ['e', 'ke']];

test('flags: every member\'s building flies its group\'s, in its colour; one in no group, and one gone, none', () => {
  const w = worldOf(ENTS);
  w.setGroups(GROUPS);
  const flag = (id) => w.flagOf(w.ents.get(id));
  assert.equal(flag('a').name, 'Review pass');
  assert.equal(flag('a').color, colourOf(140));
  assert.equal(flag('d').id, 'g2');
  assert.equal(flag('e'), null, 'in no group');
  assert.equal(flag('c'), null, 'its building going');
  assert.ok(/^#[0-9a-f]{6}$/.test(colourOf(140)));
});

test('Groups on the map, when one is selected: only the selected chat\'s group flies its flags, or one whose header is pointed at', () => {
  const w = worldOf(ENTS);
  w.setGroups(GROUPS);
  w.setGroupsOnMap('selected');
  const flag = (id) => w.flagOf(w.ents.get(id))?.id ?? null;
  assert.deepEqual(['a', 'b', 'd'].map(flag), [null, null, null], 'nothing selected');
  w.selected = 'b';
  assert.deepEqual(['a', 'b', 'd'].map(flag), ['g1', 'g1', null]);
  w.selected = 'e';
  w.lightGroup('g2');
  assert.deepEqual(['a', 'b', 'd'].map(flag), [null, null, 'g2']);
  w.setGroupsOnMap('nonsense');
  assert.equal(w.groupsOnMap, 'always');
});

test('selection lights the group: the lesser ring in its colour on the rest, never on the selected one or one picked out', () => {
  const w = worldOf(ENTS, { selected: 'a' });
  w.setGroups(GROUPS);
  const kin = (id) => w.kinOf(w.ents.get(id));
  assert.equal(kin('a'), null, 'the selected one keeps its own ring');
  assert.equal(kin('b'), colourOf(140));
  assert.equal(kin('c'), null, 'gone');
  assert.equal(kin('d'), null, 'another group');
  assert.equal(kin('e'), null);
  w.group = new Set(['a', 'b']);
  assert.equal(kin('b'), null, 'picked out: its full ring');
  w.group = null;
  w.selected = null;
  assert.equal(kin('b'), null, 'nothing selected, nothing lit');
  w.lightGroup('g1');
  assert.equal(kin('a'), colourOf(140), 'a header pointed at lights them all');
  const woke = w.woke;
  w.lightGroup('g1');
  assert.equal(w.woke, woke, 'the same header again: nothing to draw again');
  w.lightGroup(null);
  assert.equal(kin('a'), null);
});

test('a group\'s header frames its buildings on the map; one with none there says so', () => {
  const w = worldOf(ENTS);
  w.setGroups(GROUPS);
  assert.equal(w.frameGroup('g1'), true);
  assert.deepEqual(w.framed, ['a', 'b'], 'not the one going');
  w.framed = null;
  w.setGroups([...GROUPS, { id: 'g3', name: 'Empty', hue: 20, members: ['kz'] }]);
  assert.equal(w.frameGroup('g3'), false);
  assert.equal(w.framed, null);
});

/** A canvas that only notes the colours filled and stroked. */
function canvas() {
  const seen = [];
  const ctx = new Proxy({}, {
    get: (o, k) => (k === 'seen' ? seen : k in o ? o[k] : () => {}),
    set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') seen.push(v); o[k] = v; return true; },
  });
  return ctx;
}
const SHEETS = [['city', () => setTheme('city'), 'Pennant off a tower\'s roof'],
  ['japan.edo', () => { THEMES.japan.setEra('edo'); setTheme('japan'); }, 'Nobori banner by a townhouse'],
  ['japan.sengoku', () => { THEMES.japan.setEra('sengoku'); setTheme('japan'); }, 'Nobori banner by a yagura'],
  ['wc3town.human', () => setTheme('wc3town'), 'Pennant off a tower\'s top']];

test('every town sheet draws its own flag in the group\'s colour, and its map key says what one means', () => {
  const red = '#d23c3c';
  for (const [id, wear, sign] of SHEETS) {
    wear();
    const t = getTheme();
    assert.equal(typeof t.drawFlag, 'function', id);
    const ctx = canvas();
    t.drawFlag(ctx, { id: 'x', gx: 12, gy: 12, plotKey: '/p', towerTop: 80, seed: 1, a: { key: 'k' } }, { vs: 'idle', t: 0, color: red });
    assert.ok(ctx.seen.includes(red), `${id}: in the group's colour (by day, as it is)`);
    const row = t.mapKey().flatMap((s) => s.rows).find((r) => r.sign === sign);
    assert.ok(row && /group/.test(row.says), `${id}: its key's flag row`);
    const rows = t.mapKey()[0].rows.map((r) => r.sign);
    assert.ok(rows.indexOf(sign) > rows.findIndex((r) => /^Rings/.test(r)) || !rows.some((r) => /^Rings/.test(r)), `${id}: after the rings`);
  }
});

test('Park flies its flag on the ride too', () => {
  assert.equal(typeof THEMES.park.drawFlag, 'function');
});
