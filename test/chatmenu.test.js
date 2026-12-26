import test from 'node:test';
import assert from 'node:assert/strict';
import { subjectOf, chatItems, groupItems, pickItems, shown, jumpTo, feedItems } from '../public/chatmenu.js';

const live = { id: 'a1', key: 'claude:a1', title: 'Alpha', cwd: '/w/api', lastPrompt: 'fix it', control: { own: true }, vs: 'tool' };
const sleeper = { id: 'sleep:claude:s1', key: 'claude:s1', title: 'Sleeper', cwd: '/w/api', vs: 'asleep' };
const rested = { id: 'sleep:claude:r1', key: 'claude:r1', title: 'Rested', cwd: '/w/web', vs: 'rested' };
const src = {
  byId: new Map([[live.id, live]]),
  sleepers: [sleeper],
  rested: [rested],
  history: [
    { id: 'sleep:claude:a1', key: 'claude:a1', liveId: 'a1', title: 'Alpha' },
    { id: 'sleep:claude:s1', key: 'claude:s1', title: 'Sleeper' },
    { id: 'sleep:claude:r1', key: 'claude:r1', title: 'Rested' },
    { id: 'sleep:claude:l1', key: 'claude:l1', title: 'Log only', cwd: '/w/api', lastPrompt: 'old' },
  ],
};
const groups = [{ id: 'g1', name: 'Review pass', hue: 40, members: ['claude:a1', 'claude:l1'] }, { id: 'g2', name: 'Other', hue: 200, members: [] }];
const ctx = { groups, pinned: false, word: 'tower', park: false, canUnread: true, canLook: true, canMove: true, terminal: null };
const ids = (items) => shown(items).map((it) => it.id);
const item = (items, id) => items.find((it) => it.id === id);

test('the menu follows the chat, never the list', () => {
  assert.equal(subjectOf('a1', src).kind, 'live');
  assert.equal(subjectOf('sleep:claude:a1', src).kind, 'live', 'a running session\'s History row gets the live menu');
  assert.equal(subjectOf('sleep:claude:s1', src).kind, 'asleep', 'a sleeper: the past menu, in either list');
  assert.equal(subjectOf('sleep:claude:r1', src).kind, 'rested');
  assert.equal(subjectOf('sleep:claude:l1', src).kind, 'log');
  assert.equal(subjectOf('nope', src), null);
});

test('a live row: Write to it first, the parts in order, the group it is in', () => {
  const items = chatItems(subjectOf('a1', src), ctx);
  assert.deepEqual(ids(items), ['write', 'terminal', 'focus', 'fork', 'pin', 'unread', 'rename', 'group', 'ungroup', 'copyPrompt', 'savePrompt', 'copyId',
    'termHere', 'files', 'newHere', 'move', 'look', 'stop']);
  assert.equal(item(items, 'group').label, 'Move it to a group');
  assert.equal(item(items, 'ungroup').label, 'Take it out of Review pass');
  assert.deepEqual(item(items, 'group').sub.map((x) => x.label), ['Other', 'A new group…'], 'the groups but its own, A new group… last');
  assert.equal(item(items, 'move').label, 'Move its tower');
  assert.equal(item(chatItems({ ...subjectOf('a1', src), a: { ...live, control: null } }, ctx), 'write').grey, 'Not in tmux: it can\'t be written to from here');
});

test('a live row can fork: the whole chat, with its transcript', () => {
  const at = (extra) => chatItems({ kind: 'live', a: { id: 'claude:1', key: 'claude:s1', harness: 'claude', sessionId: 's1', transcript: '/t/1.jsonl', cwd: '/w', ...extra }, id: 'claude:1', key: 'claude:s1' }, ctx);
  assert.equal(item(at({}), 'fork').label, 'Fork it');
  assert.equal(item(at({}), 'fork').grey, null, 'a running chat with its transcript forks');
  assert.equal(item(at({ transcript: null }), 'fork').grey, 'It has no transcript yet', 'a running chat whose transcript is not there yet');
  assert.equal(item(at({ harness: 'hermes', transcript: null }), 'fork').grey, 'Hermes can\'t fork');
  assert.equal(item(at({ harness: 'opencode', transcript: null }), 'fork').grey, null, 'opencode forks through its own service');
});

test('a past session: Resume first, nothing that never applies, greyed what can\'t be done now', () => {
  const asleep = chatItems(subjectOf('sleep:claude:s1', src), ctx);
  assert.deepEqual(ids(asleep).slice(0, 3), ['resume', 'resumeHere', 'fork']);
  for (const never of ['write', 'unread', 'stop', 'terminal']) assert.ok(!ids(asleep).includes(never), never);
  assert.equal(item(asleep, 'resumeHere').grey, 'Its terminal has been closed');
  assert.equal(item(asleep, 'fork').label, 'Fork it');
  assert.equal(item(asleep, 'fork').grey, 'Its transcript is gone', 'a past session with no transcript file to fork');
  assert.equal(item(chatItems(subjectOf('sleep:claude:s1', src), { ...ctx, terminal: 'tmux' }), 'resumeHere').grey, null);
  assert.deepEqual(ids(asleep).slice(-3), ['move', 'look', 'rest'], 'a sleeper: its building, then put it to rest');
  assert.equal(item(asleep, 'copyPrompt').grey, 'It hasn\'t been asked anything yet');
  assert.equal(item(asleep, 'savePrompt').label, 'Save its last prompt');
  assert.equal(item(asleep, 'savePrompt').grey, 'It hasn\'t been asked anything yet', 'greyed as Copy its last prompt is');
  assert.ok(ids(chatItems(subjectOf('sleep:claude:r1', src), ctx)).includes('demolish'), 'once rested: demolish');
  assert.equal(item(chatItems(subjectOf('sleep:claude:r1', src), { ...ctx, park: true }), 'demolish').label, 'Take the ride down');
  const log = ids(chatItems(subjectOf('sleep:claude:l1', src), ctx));
  for (const none of ['move', 'look', 'rest', 'demolish']) assert.ok(!log.includes(none), `a log-only row has no ${none}`);
  assert.ok(log.includes('ungroup'), 'any History row can be grouped');
});

test('forking from a past session: what can fork, what is greyed with the reason', () => {
  const at = (extra) => chatItems({ kind: 'asleep', a: { id: 'sleep:x:1', key: 'x:1', harness: 'claude', sessionId: '1', transcript: '/t/1.jsonl', cwd: '/w', ...extra }, id: 'sleep:x:1', key: 'x:1' }, ctx);
  assert.equal(item(at({}), 'fork').grey, null);
  assert.equal(item(at({ harness: 'opencode', transcript: null }), 'fork').grey, null, 'opencode sessions live in its database');
  assert.equal(item(at({ harness: 'omp', transcript: '/t/1.jsonl' }), 'fork').grey, null);
  assert.equal(item(at({ harness: 'pi', transcript: '/t/1.jsonl' }), 'fork').grey, null);
  assert.equal(item(at({ harness: 'hermes', transcript: null }), 'fork').grey, 'Hermes can\'t fork');
  assert.equal(item(at({ harness: 'claude', transcript: null }), 'fork').grey, 'Its transcript is gone');
  assert.equal(item(at({ harness: 'omp', transcript: null }), 'fork').grey, 'Its transcript is gone');
  assert.equal(item(at({ harness: 'claude', transcript: '/t/1.jsonl', forkGone: true }), 'fork').grey, 'Its transcript is gone',
    'a remembered transcript the server found gone');
  assert.equal(item(at({ sessionId: null, key: 'claude:', transcript: '/t/1.jsonl' }), 'fork').grey, 'It has no session to fork');
});

test('a feed message\'s menu: fork it, or roll this opencode, grok, omp or claude chat back with or without files', () => {
  const live = { id: 'claude:1', key: 'claude:s1', harness: 'claude', sessionId: 's1', transcript: '/t/1.jsonl', cwd: '/w' };
  const items = feedItems(live, 'live', 'm1');
  assert.deepEqual(items.map((x) => x.id), ['fork', 'before', 'rollback', 'rollbackFiles']);
  assert.equal(items[0].label, 'Fork it');
  assert.equal(items[1].label, 'Before that message');
  assert.equal(items[0].grey, null);
  assert.equal(items[1].grey, null, 'a message with a place to cut at');
  assert.equal(item(items, 'rollback').grey, null, 'a live claude chat rolls back: its transcript is cut in place');
  assert.equal(item(items, 'rollbackFiles').grey, null, 'claude restores files with its own --rewind-files');
  const none = feedItems(live, 'live', null);
  assert.equal(none[1].grey, 'That message has no place to cut at');
  assert.equal(item(none, 'rollback').grey, 'That message has no place to cut at');
  assert.equal(feedItems({ ...live, harness: 'hermes', transcript: null }, 'live', 'm1')[0].grey, 'Hermes can\'t fork');
  assert.equal(item(feedItems({ ...live, harness: 'hermes' }, 'live', 'm1'), 'rollback').grey, 'Only opencode, grok, omp and claude chats can roll back in place');
  assert.equal(feedItems({ ...live, transcript: null }, 'live', 'm1')[0].grey, 'It has no transcript yet');
  assert.equal(feedItems({ ...live, transcript: null }, 'asleep', 'm1')[0].grey, 'Its transcript is gone');
  assert.equal(item(feedItems({ ...live, transcript: null }, 'live', 'm1'), 'rollback').grey, 'It has no transcript yet');
  assert.equal(item(feedItems({ ...live, transcript: null }, 'asleep', 'm1'), 'rollback').grey, 'Its transcript is gone');
  assert.equal(item(feedItems({ ...live, forkGone: true }, 'asleep', 'm1'), 'rollback').grey, 'Its transcript is gone');
  assert.equal(item(feedItems({ ...live, sessionId: null, key: 'claude:' }, 'live', 'm1'), 'rollback').grey, 'It has no session to roll back');

  const oc = { id: 'opencode:1', key: 'opencode:s1', harness: 'opencode', sessionId: 's1', cwd: '/w', busy: false };
  const can = feedItems(oc, 'live', 'm1');
  assert.equal(item(can, 'rollback').label, 'Roll back to before that message');
  assert.equal(item(can, 'rollback').about, 'this chat · conversation only');
  assert.equal(item(can, 'rollback').grey, null);
  assert.equal(item(can, 'rollbackFiles').about, 'this chat · restores file changes');
  assert.equal(item(can, 'rollbackFiles').grey, null);
  assert.equal(item(can, 'rollback').danger, true);
  assert.equal(item(feedItems({ ...oc, busy: true }, 'live', 'm1'), 'rollback').grey, 'It is busy: wait for opencode to finish');
  assert.equal(item(feedItems({ ...oc, sessionId: null, key: 'opencode:' }, 'live', 'm1'), 'rollback').grey, 'It has no session to roll back');
  const refused = feedItems(oc, 'live', 'm1', 'Session is busy: s1');
  assert.equal(item(refused, 'rollback').grey, 'Session is busy: s1');
  assert.equal(item(refused, 'rollbackFiles').grey, 'Session is busy: s1');

  const gx = { id: 'grok:1', key: 'grok:s1', harness: 'grok', sessionId: 's1', cwd: '/w', kind: 'cli' };
  const grokItems = feedItems(gx, 'live', '1234');
  assert.equal(item(grokItems, 'rollback').grey, null, 'a running grok chat rolls back: its transcript is cut in place');
  assert.equal(item(grokItems, 'rollback').about, 'this chat · conversation only');
  assert.equal(item(grokItems, 'rollbackFiles').grey, "Grok's CLI can't restore files");
  const ide = feedItems({ ...gx, kind: 'ide' }, 'live', '1234');
  assert.equal(item(ide, 'rollback').grey, 'Cursor keeps that chat in memory: a rollback here could be overwritten');
  assert.equal(item(ide, 'rollbackFiles').grey, 'Cursor keeps that chat in memory: a rollback here could be overwritten');
  assert.equal(item(feedItems({ ...gx, sessionId: null, key: 'grok:' }, 'live', '1234'), 'rollback').grey, 'It has no session to roll back');
  assert.equal(item(feedItems(gx, 'live', null), 'rollback').grey, 'That message has no place to cut at');
  const gRefused = feedItems(gx, 'live', '1234', 'The agent refused it');
  assert.equal(item(gRefused, 'rollback').grey, 'The agent refused it');
  assert.equal(item(gRefused, 'rollbackFiles').grey, 'The agent refused it');

  const om = { id: 'omp:1', key: 'omp:2026-01-02T03-04-05-678Z_abc', harness: 'omp', sessionId: '2026-01-02T03-04-05-678Z_abc', transcript: '/t/1.jsonl', cwd: '/w' };
  const ompItems = feedItems(om, 'live', 'm1');
  assert.equal(item(ompItems, 'rollback').grey, null, 'a running omp chat rolls back: its session file is cut in place');
  assert.equal(item(ompItems, 'rollback').about, 'this chat · conversation only');
  assert.equal(item(ompItems, 'rollback').danger, true);
  assert.equal(item(ompItems, 'rollbackFiles').grey, "omp can't restore files");
  assert.equal(item(feedItems({ ...om, sessionId: null, key: 'omp:' }, 'live', 'm1'), 'rollback').grey, 'It has no session to roll back');
  assert.equal(item(feedItems({ ...om, transcript: null }, 'live', 'm1'), 'rollback').grey, 'It has no transcript yet');
  assert.equal(item(feedItems({ ...om, transcript: null }, 'asleep', 'm1'), 'rollback').grey, 'Its transcript is gone');
  assert.equal(item(feedItems({ ...om, forkGone: true }, 'asleep', 'm1'), 'rollback').grey, 'Its transcript is gone',
    'a remembered transcript the server found gone');
  assert.equal(item(feedItems(om, 'live', null), 'rollback').grey, 'That message has no place to cut at');
});

test('a group\'s header greys what needs running chats', () => {
  assert.equal(item(groupItems(groups[0], 0), 'gOpen').grey, 'None of its chats are running');
  assert.equal(item(groupItems(groups[0], 2), 'gPin').label, 'Pin its chats (2)');
  assert.equal(item(groupItems(groups[0], 0), 'gBreak').grey, undefined);
});

test('several picked out', () => {
  const both = pickItems([subjectOf('a1', src), subjectOf('sleep:claude:l1', src)], groups);
  assert.equal(item(both, 'mWrite').grey, '1 of them isn\'t running');
  assert.equal(item(both, 'mResume').label, 'Resume the 1 that isn\'t running');
  assert.deepEqual(ids(both).filter((x) => x.startsWith('mUn') || x.startsWith('mGroup')), ['mUngroup'], 'all in one group: take them out');
  const mixed = pickItems([subjectOf('a1', src), subjectOf('sleep:claude:s1', src)], groups);
  assert.ok(ids(mixed).includes('mGroup'));
  const loose = pickItems([subjectOf('sleep:claude:s1', src), subjectOf('sleep:claude:r1', src)], groups);
  assert.ok(ids(loose).includes('mGroupNew'));
  assert.ok(!ids(loose).includes('mStop'), 'none running: no stop');
});

test('a typed letter jumps to the next item starting with it', () => {
  const labels = ['Resume it', 'Rename it', 'Pin it', 'Resume it here'];
  assert.equal(jumpTo(labels, 'r', 1), 1);
  assert.equal(jumpTo(labels, 'r', 2), 3);
  assert.equal(jumpTo(labels, 'r', 4 % 4), 0);
  assert.equal(jumpTo(labels, 'z', 0), -1);
});
