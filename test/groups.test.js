import test from 'node:test';
import assert from 'node:assert/strict';
import { Groups, HUES, MEMBER_KEEP_MS } from '../lib/groups.js';

const T = 1_800_000_000_000;
const ag = (id, key, cwd = '/p', startedAt = T - 1000) => ({ id, key, cwd, startedAt });

test('groups: a new group takes its chats, each in one group only', () => {
  const g = new Groups();
  const a = g.create('Review pass', [ag('c:1', 'k1'), ag('c:2', 'k2')], T);
  const b = g.create('  Lead   and helpers ', [ag('c:2', 'k2'), ag('c:3', 'k3')], T);
  assert.deepEqual(g.view(), [
    { id: a.id, name: 'Review pass', hue: HUES[0], members: ['k1'] },
    { id: b.id, name: 'Lead and helpers', hue: HUES[1], members: ['k2', 'k3'] },
  ]);
  assert.equal(g.of('k2'), b);
});

test('groups: add, take out, rename, break up', () => {
  const g = new Groups();
  const a = g.create('', [ag('c:1', 'k1')], T);
  assert.equal(a.name, 'Group 1');
  assert.equal(g.add(a.id, ag('c:2', 'k2'), T), true);
  assert.equal(g.add('nope', ag('c:3', 'k3'), T), false);
  assert.equal(g.add(a.id, { id: 'c:4', key: null }, T), false); // no session yet
  assert.equal(g.take('k1'), true);
  assert.equal(g.take('k1'), false);
  assert.equal(g.rename(a.id, '   '), 'Group 1'); // an empty name leaves it
  assert.equal(g.rename(a.id, 'x'.repeat(60)).length, 40);
  assert.equal(g.remove(a.id), true);
  assert.deepEqual(g.view(), []);
});

test('groups: a broken-up group frees its colour for the next', () => {
  const g = new Groups();
  const a = g.create('a', [], T);
  g.create('b', [], T);
  g.remove(a.id);
  assert.equal(g.create('c', [], T).hue, HUES[0]);
});

test('groups: the same process in a new session (/clear) keeps its place', () => {
  const g = new Groups();
  const a = g.create('a', [ag('c:1', 'old')], T);
  g.observe([ag('c:1', 'old')], [], T);
  assert.equal(g.observe([ag('c:1', 'new')], [], T + 1000), true);
  assert.deepEqual(g.byId(a.id).members.map((m) => m.key), ['new']);
});

test('groups: a new session in a gone member\'s folder takes its place', () => {
  const g = new Groups();
  const a = g.create('a', [ag('c:1', 'old', '/repo')], T);
  g.observe([ag('c:1', 'old', '/repo')], [], T);
  g.observe([], ['old'], T + 5000); // it exits (asleep)
  // one started elsewhere doesn't; one started in its folder after it was last seen does
  assert.equal(g.observe([ag('c:2', 'other', '/elsewhere', T + 6000)], ['old'], T + 7000), false);
  assert.equal(g.observe([ag('c:3', 'next', '/repo', T + 8000)], ['old'], T + 9000), true);
  assert.deepEqual(g.byId(a.id).members.map((m) => m.key), ['next']);
});

test('groups: a session already running beside a member, or in a group of its own, takes no one\'s place', () => {
  const g = new Groups();
  const a = g.create('a', [ag('c:1', 'm', '/repo')], T);
  const b = g.create('b', [ag('c:9', 'mine', '/repo')], T);
  g.observe([ag('c:1', 'm', '/repo'), ag('c:2', 'beside', '/repo', T - 500), ag('c:9', 'mine', '/repo')], [], T);
  // m exits; "beside" was running before m was last seen, "mine" is in b
  assert.equal(g.observe([ag('c:2', 'beside', '/repo', T - 500), ag('c:9', 'mine', '/repo')], ['m'], T + 2000), false);
  assert.deepEqual(g.byId(a.id).members.map((m) => m.key), ['m']);
  assert.deepEqual(g.byId(b.id).members.map((m) => m.key), ['mine']);
});

test('groups: a member that moves to a new key is reported, so its site goes with it', () => {
  const g = new Groups();
  const a = g.create('a', [ag('c:1', 'old', '/repo')], T);
  const moved = [];
  g.observe([ag('c:1', 'old', '/repo')], [], T, (from, to) => moved.push([from, to]));
  g.observe([ag('c:1', 'new', '/repo')], [], T + 1000, (from, to) => moved.push([from, to])); // /clear
  g.observe([], ['new'], T + 5000); // it exits (asleep)
  g.observe([ag('c:2', 'next', '/repo', T + 8000)], ['new'], T + 9000, (from, to) => moved.push([from, to])); // a restart in its folder
  assert.deepEqual(moved, [['old', 'new'], ['new', 'next']]);
  assert.deepEqual(g.byId(a.id).members.map((m) => m.key), ['next']);
});

test('groups: a member long gone is forgotten; one asleep is kept', () => {
  const g = new Groups();
  const a = g.create('a', [ag('c:1', 'gone'), ag('c:2', 'asleep')], T);
  const later = T + MEMBER_KEEP_MS + 1;
  assert.equal(g.observe([], ['asleep'], later), true);
  assert.deepEqual(g.byId(a.id).members.map((m) => m.key), ['asleep']);
  assert.equal(g.byId(a.id) != null, true); // the group stays
});

test('groups: saved and read back', () => {
  const g = new Groups();
  g.create('a', [ag('c:1', 'k1', '/repo')], T);
  const back = new Groups(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(back.view(), g.view());
  assert.deepEqual(new Groups([{ nope: 1 }, null, 'x']).view(), []);
});
