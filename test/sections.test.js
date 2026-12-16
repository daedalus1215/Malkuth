// Sectioning the two lists (public/app/sections.js): what each axis shows, in what order, what a fold hides, which
// rows the number keys reach, and the settings' migration from the old box layout and fold stores.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGENT_AXES, HISTORY_AXES, STATE_SECTIONS, OUTCOME_SECTIONS, agentSections, historySections, layout, dateKey, dayName,
  loadAgentSections, loadHistoryAxis, loadFolds, isFolded, toggleFold, pruneFolds, axisOptions,
} from '../public/app/sections.js';

const T = new Date('2026-12-15T10:00:00').getTime(); // a Tuesday
const day = (n) => new Date(2026, 11, 15 - n, 10, 0).getTime(); // n days before 15 December, local time

const groups = [
  { id: 'g1', name: 'Review pass', hue: 270, members: ['k2'] },
  { id: 'g2', name: 'Lead', hue: 150, members: [] },
];
const agent = (id, o = {}) => ({ id, key: `claude:${id}`, harness: 'claude', vs: 'idle', host: '', lot: '/p/web', cwd: '/p/web', project: 'web', ...o });
const rows = [
  agent('a1', { vs: 'blocked', stateSince: 5 }),
  agent('a2', { key: 'k2', vs: 'tool', stateSince: 4, harness: 'pi', lot: '/p/api', cwd: '/p/api', project: 'api' }),
  agent('a3', { vs: 'error', stateSince: 3, host: 'studio' }),
  agent('a4', { vs: 'idle', stateSince: 2 }),
  agent('a5', { vs: 'asleep', asleep: true, stateSince: 1 }),
];
const names = (sections) => sections.map((s) => `${s.name}:${s.rows.map((r) => r.id).join(',')}`);

// a storage like the browser's (localStorage keeps strings)
const storage = (o = {}) => {
  const m = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)]));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, JSON.stringify(v)) };
};

test('the Agents list is cut by one axis at a time, groups by default', () => {
  assert.deepEqual(AGENT_AXES.map((a) => a.id), ['groups', 'project', 'box', 'harness', 'state', 'none']);
  assert.deepEqual(HISTORY_AXES.map((a) => a.id), ['day', 'project', 'harness', 'outcome', 'group', 'none']);
  assert.equal(loadAgentSections(storage()).axis, 'groups');
  assert.equal(loadHistoryAxis(storage()).axis, 'day');
  assert.match(axisOptions(AGENT_AXES, 'box'), /<option value="box" selected>Box<\/option>/);
});

test('groups: the server\'s order, then Not in a group; with none made it is a plain list', () => {
  const s = agentSections(rows, 'groups', { groups });
  assert.deepEqual(names(s), ['Review pass:a2', 'Lead:', 'Not in a group:a1,a3,a4,a5']);
  assert.deepEqual(s.map((x) => x.drop), ['g1', 'g2', '']);
  assert.deepEqual(s.map((x) => x.hue), [270, 150, undefined]);
  const plain = agentSections(rows, 'groups', { groups: [] });
  assert.equal(plain.length, 1);
  assert.equal(plain[0].head, false);
});

test('project: one section per lot, by name; box: this box first, then as configured', () => {
  const ctx = { lotName: (key) => key.split('/').pop(), boxLabel: (b) => b || 'here', boxState: (b) => (b === 'studio' ? { state: 'down', error: 'no route' } : { state: 'up' }) };
  assert.deepEqual(names(agentSections(rows, 'project', ctx)), ['api:a2', 'web:a1,a3,a4,a5']);
  assert.deepEqual(agentSections(rows, 'project', ctx).map((s) => s.lot), ['/p/api', '/p/web']);
  const boxes = agentSections(rows, 'box', { ...ctx, boxNames: ['', 'studio', 'spare'] });
  assert.deepEqual(names(boxes), ['here:a1,a2,a4,a5', 'studio:a3', 'spare:']);
  assert.deepEqual(boxes.map((s) => s.state?.state), ['up', 'down', 'up']); // a box with no agents stays, to say it can't be reached
  // a chat on a box that left the config still gets a section
  assert.deepEqual(names(agentSections(rows, 'box', { ...ctx, boxNames: [''] })), ['here:a1,a2,a4,a5', 'studio:a3']);
});

test('harness by name; state in its own order with Asleep at the tail', () => {
  const ctx = { harnessLabel: (h) => ({ claude: 'Claude Code', pi: 'pi' }[h] || h) };
  assert.deepEqual(names(agentSections(rows, 'harness', ctx)), ['Claude Code:a1,a3,a4,a5', 'pi:a2']);
  assert.deepEqual(names(agentSections(rows, 'state')), ['Needs you:a1', 'Error:a3', 'Working:a2', 'Idle:a4', 'Asleep:a5']);
  assert.deepEqual(STATE_SECTIONS.map((s) => s.label), ['Needs you', 'Done', 'Error', 'Working', 'Idle', 'Asleep']);
  const one = agentSections(rows, 'none');
  assert.equal(one.length, 1);
  assert.equal(one[0].head, false);
});

test('rows keep the given order within a section; an asleep chat sits in its section under every axis', () => {
  const order = [...rows].reverse(); // (rosterOrder's job; here: the order they came in)
  const ctx = { sort: (list) => list, groups };
  assert.deepEqual(names(agentSections(order, 'groups', ctx)), ['Review pass:a2', 'Lead:', 'Not in a group:a5,a4,a3,a1']);
  assert.deepEqual(names(agentSections(order, 'harness', {})), ['claude:a5,a4,a3,a1', 'pi:a2']);
});

test('a folded Agents section still shows its rows that need you, and the keys number the rows as shown', () => {
  const sections = agentSections(rows, 'groups', { groups });
  const plan = layout(sections, {
    folded: (s) => s.id === 'g1' || s.id === '',
    showThrough: (r) => r.vs === 'blocked' || r.vs === 'done',
    number: (r) => !r.asleep,
  });
  assert.deepEqual(plan.sections.map((s) => [s.section.name, s.folded, s.rows.map((r) => r.row.id)]), [
    ['Review pass', true, []], // a2 is working: hidden under the fold
    ['Lead', false, []],
    ['Not in a group', true, ['a1']], // a1 needs you: shows through
  ]);
  assert.deepEqual(plan.order.map((r) => r.id), ['a1']);
  assert.deepEqual(plan.sections.flatMap((s) => s.rows.map((r) => r.kbd)), [1]);
});

test('1–9 go to the first nine rows in the order shown, section by section, and not to the asleep ones', () => {
  const many = Array.from({ length: 12 }, (_, i) => agent(`m${i + 1}`, { stateSince: 100 - i }));
  const plan = layout(agentSections([...many, agent('z', { vs: 'asleep', asleep: true })], 'none'), { number: (r) => !r.asleep });
  assert.deepEqual(plan.order.map((r) => r.id), [...many.map((r) => r.id), 'z'].slice(0, 12));
  assert.deepEqual(plan.sections[0].rows.map((r) => r.kbd), [1, 2, 3, 4, 5, 6, 7, 8, 9, null, null, null, null]);
});

test('History: a session files under the day of its last activity, newest first, Today and Yesterday named', () => {
  const h = (id, lastActivityAt, o = {}) => ({ id: `sleep:${id}`, key: id, harness: 'claude', project: 'web', cwd: '/p/web', outcome: 'finished', lastActivityAt, ...o });
  const list = [h('s1', day(0)), h('s2', day(0) - 3600e3), h('s3', day(1)), h('s4', day(4))];
  assert.deepEqual(names(historySections(list, 'day', { now: T })), ['Today:sleep:s1,sleep:s2', 'Yesterday:sleep:s3', `${dayName(dateKey(day(4)), T)}:sleep:s4`]);
  assert.equal(dayName(dateKey(T), T), 'Today');
  assert.equal(dayName(dateKey(day(1)), T), 'Yesterday');
  assert.match(dayName(dateKey(day(4)), T), /^\w{3}, \w{3} \d{1,2}$/); // the weekday and date
});

test('History: how it ended runs Running, Asked you, Was waiting on you, Error, Stopped mid-task, Interrupted, Finished', () => {
  assert.deepEqual(OUTCOME_SECTIONS.map((s) => s.label), ['Running', 'Asked you', 'Was waiting on you', 'Error', 'Stopped mid-task', 'Interrupted', 'Finished']);
  const list = [
    { id: 'sleep:a', key: 'a', outcome: 'finished', lastActivityAt: 1 }, { id: 'sleep:b', key: 'b', outcome: 'error', lastActivityAt: 2 },
    { id: 'c', key: 'c', liveId: 'live-c', outcome: 'finished', lastActivityAt: 3 }, { id: 'sleep:d', key: 'd', outcome: 'asked', lastActivityAt: 4 },
    { id: 'sleep:e', key: 'e', outcome: 'mid-task', lastActivityAt: 5 }, { id: 'sleep:f', key: 'f', outcome: 'blocked', lastActivityAt: 6 },
    { id: 'sleep:g', key: 'g', outcome: 'interrupted', lastActivityAt: 7 },
  ];
  assert.deepEqual(names(historySections(list, 'outcome')), [
    'Running:c', 'Asked you:sleep:d', 'Was waiting on you:sleep:f', 'Error:sleep:b', 'Stopped mid-task:sleep:e', 'Interrupted:sleep:g', 'Finished:sleep:a',
  ]);
});

test('History: project and harness by name, group in the server\'s order, rows in the list\'s own order', () => {
  const list = [
    { id: 'sleep:a', key: 'a', harness: 'pi', project: 'web', cwd: '/p/web', lastActivityAt: 9 },
    { id: 'sleep:b', key: 'k2', harness: 'claude', project: 'api', cwd: '/p/api', lastActivityAt: 8 },
    { id: 'sleep:c', key: 'c', harness: 'claude', project: 'web', cwd: '/p/web', lastActivityAt: 7 },
  ];
  assert.deepEqual(names(historySections(list, 'project')), ['api:sleep:b', 'web:sleep:a,sleep:c']);
  assert.deepEqual(names(historySections(list, 'harness', { harnessLabel: (h) => ({ claude: 'Claude Code', pi: 'pi' }[h]) })), ['Claude Code:sleep:b,sleep:c', 'pi:sleep:a']);
  assert.deepEqual(names(historySections(list, 'group', { groups })), ['Review pass:sleep:b', 'Lead:', 'Not in a group:sleep:a,sleep:c']);
  const one = historySections(list, 'none');
  assert.equal(one.length, 1);
  assert.equal(one[0].head, false);
});

test('History: a fold shows only the header, and the filter hides a section it emptied', () => {
  const list = [
    { id: 'sleep:a', key: 'a', project: 'web', cwd: '/p/web', outcome: 'error', lastActivityAt: 9 },
    { id: 'sleep:b', key: 'b', project: 'api', cwd: '/p/api', outcome: 'asked', lastActivityAt: 8 },
  ];
  const sections = historySections(list, 'project');
  const plan = layout(sections, { folded: (s) => s.id === '/p/web' });
  assert.deepEqual(plan.sections.map((s) => [s.section.name, s.folded, s.rows.length]), [['api', false, 1], ['web', true, 0]]);
  assert.deepEqual(plan.order, []); // no keys in History
  const narrowed = historySections(list.filter((r) => r.project === 'web'), 'project');
  assert.deepEqual(layout(narrowed, { hideEmpty: true }).sections.map((s) => s.section.name), ['web']);
  // a group with nothing in it stays to drop a row on, unless the filter emptied it
  const g = historySections([], 'group', { groups });
  assert.deepEqual(layout(g).sections.map((s) => s.section.name), ['Review pass', 'Lead', 'Not in a group']);
  assert.deepEqual(layout(g, { hideEmpty: true }).sections, []);
});

test('folds are kept per axis, so switching axes brings back how each was left', () => {
  const folds = { agents: {}, history: {} };
  assert.equal(toggleFold(folds, 'agents', 'groups', 'g1'), true);
  assert.equal(toggleFold(folds, 'agents', 'box', 'studio'), true);
  assert.equal(toggleFold(folds, 'history', 'day', '2026-12-15'), true);
  assert.equal(isFolded(folds, 'agents', 'groups', 'g1'), true);
  assert.equal(isFolded(folds, 'agents', 'box', 'g1'), false);
  assert.equal(isFolded(folds, 'agents', 'groups', 'studio'), false);
  assert.equal(isFolded(folds, 'history', 'day', '2026-12-15'), true);
  assert.equal(isFolded(folds, 'history', 'group', '2026-12-15'), false);
  // a group broken up takes its folds with it; "not in a group" stays
  assert.equal(pruneFolds(folds, 'agents', 'groups', ['', 'g2']), true);
  assert.deepEqual(folds.agents.groups, {});
  toggleFold(folds, 'agents', 'groups', '');
  assert.equal(pruneFolds(folds, 'agents', 'groups', ['']), false);
  assert.equal(pruneFolds(folds, 'agents', 'groups', ['g1']), true);
  assert.deepEqual(folds.agents.groups, {});
  assert.deepEqual(folds.agents.box, { studio: true });
  assert.equal(toggleFold(folds, 'agents', 'box', 'studio'), false); // and opening one takes it out again
  assert.equal(isFolded(folds, 'agents', 'box', 'studio'), false);
});

test('the two old fold stores come in as the groups and box axes, once', () => {
  const old = storage({ 'malkuth.groupFold': { g1: true }, 'malkuth.boxClosed': { studio: true } });
  const first = loadFolds(old);
  assert.deepEqual(first, { folds: { agents: { groups: { g1: true }, box: { studio: true } }, history: {} }, migrated: true });
  old.setItem('malkuth.folds', first.folds);
  assert.equal(loadFolds(old).migrated, false);
  assert.deepEqual(loadFolds(storage()).folds, { agents: { groups: {}, box: {} }, history: {} });
  assert.deepEqual(loadFolds(storage({ 'malkuth.folds': { agents: { state: { needs: true } } } })).folds, { agents: { state: { needs: true } }, history: {} });
});

test('malkuth.boxLayout migrates: sections → box, rail → rail on groups, mixed → none, nothing → groups', () => {
  const from = (v) => loadAgentSections(storage(v == null ? {} : { 'malkuth.boxLayout': v }));
  assert.deepEqual(from('sections'), { axis: 'box', rail: false, migrated: true });
  assert.deepEqual(from('rail'), { axis: 'groups', rail: true, migrated: true });
  assert.deepEqual(from('mixed'), { axis: 'none', rail: false, migrated: true });
  assert.deepEqual(from(null), { axis: 'groups', rail: false, migrated: true });
  // once the new keys are there they are the settings
  assert.deepEqual(loadAgentSections(storage({ 'malkuth.boxLayout': 'rail', 'malkuth.sections': 'state', 'malkuth.rail': false })), { axis: 'state', rail: false, migrated: false });
  assert.deepEqual(loadAgentSections(storage({ 'malkuth.sections': 'nonsense' })), { axis: 'groups', rail: false, migrated: true });
  assert.deepEqual(loadHistoryAxis(storage({ 'malkuth.historySections': 'outcome' })), { axis: 'outcome', migrated: false });
  assert.deepEqual(loadHistoryAxis(storage({ 'malkuth.historySections': 'box' })), { axis: 'day', migrated: true }); // no box axis in History
});
