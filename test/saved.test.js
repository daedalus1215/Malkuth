// The Saved tab's order, search and parts (public/saved.js), and what a dropped file becomes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { savedParts, firstWords, fromFile, SAVED_ORDERS } from '../public/saved.js';

const P = (id, o = {}) => ({ id, name: id, text: `text of ${id}`, project: null, origin: 'typed', at: 0, usedAt: 0, ...o });
const names = (parts) => parts.map((p) => [p.part, p.rows.map((r) => r.id)]);

test("this chat's project's prompts come first, then the rest, each under one header", () => {
  const list = [P('a', { project: '/p/web', at: 1 }), P('b', { at: 2 }), P('c', { project: '/p/other', at: 3 }), P('d', { project: '/p/web', at: 4 })];
  const parts = savedParts(list, { project: '/p/web' });
  assert.deepEqual(names(parts), [['here', ['d', 'a']], ['rest', ['c', 'b']]]);
  assert.equal(parts[0].label, 'web');
  assert.equal(parts[1].label, 'Everywhere');
  assert.deepEqual(names(savedParts(list, { project: '/p/none' })), [['rest', ['d', 'c', 'b', 'a']]], 'none here: one part');
});

test('orders: last used (never used by when saved), name, newest saved; last used is the default', () => {
  const list = [P('Beta', { at: 1, usedAt: 50 }), P('alpha', { at: 3 }), P('Gamma', { at: 2, usedAt: 10 })];
  assert.deepEqual(SAVED_ORDERS.map((o) => o.id), ['used', 'name', 'newest']);
  assert.deepEqual(names(savedParts(list, {})), [['rest', ['Beta', 'Gamma', 'alpha']]]);
  assert.deepEqual(names(savedParts(list, { order: 'name' })), [['rest', ['alpha', 'Beta', 'Gamma']]]);
  assert.deepEqual(names(savedParts(list, { order: 'newest' })), [['rest', ['alpha', 'Gamma', 'Beta']]]);
});

test('search matches the name and the text, any case', () => {
  const list = [P('Review', { text: 'look over the diff' }), P('Ship', { text: 'merge it' })];
  assert.deepEqual(names(savedParts(list, { q: 'DIFF' })), [['rest', ['Review']]]);
  assert.deepEqual(names(savedParts(list, { q: 'ship' })), [['rest', ['Ship']]]);
  assert.deepEqual(savedParts(list, { q: 'nothing' }), []);
});

test("a save's default name is its first six words", () => {
  assert.equal(firstWords('  please   review the diff for bugs and style '), 'please review the diff for bugs');
  assert.equal(firstWords(''), '');
});

test('a dropped .md or .txt is a prompt named for the file; anything else is refused', () => {
  assert.deepEqual(fromFile('release notes.md', '# Notes\nship'), { name: 'release notes', text: '# Notes\nship', origin: 'file' });
  assert.deepEqual(fromFile('TODO.TXT', 'x'), { name: 'TODO', text: 'x', origin: 'file' });
  assert.equal(fromFile('pic.png', 'x'), null);
  assert.equal(fromFile('empty.md', '  \n'), null);
});

// ---------- the issue source (#72) ----------

test('From an issue…: greyed with the reason until the folder is known to work', async () => {
  const { issueButton } = await import('../public/saved.js');
  assert.deepEqual(issueButton(null, null), { disabled: true, title: 'This chat has no folder' });
  assert.deepEqual(issueButton('/p/web', undefined), { disabled: true, title: 'Asking gh about this folder…' });
  assert.deepEqual(issueButton('/p/web', { ok: false, reason: 'This folder has no GitHub remote' }), { disabled: true, title: 'This folder has no GitHub remote' });
  assert.deepEqual(issueButton('/p/web', { ok: true, repo: 'acme/web' }), { disabled: false, title: "Save one of acme/web's issues as a prompt" });
});

test('an issue row: #n, its title, open or closed, and the day it was last updated', async () => {
  const { issueRow } = await import('../public/saved.js');
  assert.deepEqual(issueRow({ n: 72, title: 'The issue source', state: 'open', updated: '2026-12-17T13:02:15Z' }),
    { ref: '#72', title: 'The issue source', state: 'open', when: '2026-12-17' });
  assert.equal(issueRow({ n: 3, title: 't', state: 'closed', updated: 'x', repo: 'other/thing' }).ref, 'other/thing#3');
});

// ---------- Condense (#82): its settings and what the editor sends ----------

test('the Condense settings: Claude, its own model, on the folder\'s box, unless set otherwise', async () => {
  const { condenseSettings } = await import('../public/saved.js');
  assert.deepEqual(condenseSettings({}), { harness: 'claude', model: '', runsOn: 'folder' });
  assert.deepEqual(condenseSettings({ harness: 'omp', model: ' opus ', runsOn: 'hub' }), { harness: 'omp', model: 'opus', runsOn: 'hub' });
  assert.deepEqual(condenseSettings({ harness: 'vim', runsOn: 'moon' }), { harness: 'claude', model: '', runsOn: 'folder' });
});

test("what Condense sends: the folder only when it runs on the folder's box (an outpost's goes there)", async () => {
  const { condenseBody } = await import('../public/saved.js');
  const s = { harness: 'claude', model: 'haiku', runsOn: 'folder' };
  assert.deepEqual(condenseBody('check', s, '/p/web'), { action: 'check', harness: 'claude', cwd: '/p/web' });
  assert.deepEqual(condenseBody('run', s, 'box2:/p/web', { text: 'raw', instructions: 'Be brief' }),
    { action: 'run', harness: 'claude', model: 'haiku', text: 'raw', instructions: 'Be brief', cwd: 'box2:/p/web' });
  assert.deepEqual(condenseBody('check', { ...s, runsOn: 'hub' }, 'box2:/p/web'), { action: 'check', harness: 'claude' });
  assert.deepEqual(condenseBody('check', s, null), { action: 'check', harness: 'claude' }, 'no folder: the hub');
});
