import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Feed } from '../lib/feed.js';
import { Watch, conflicts, ERROR_STREAK, REPEAT_STREAK, LONG_TOOL_MS, SILENT_MS } from '../lib/watch.js';
import { Orders } from '../lib/orders.js';
import { parseStatus, parseNumstat } from '../lib/git.js';
import { editedFiles } from '../lib/util.js';

const busy = (extra = {}) => ({ state: 'tool', tool: null, lastActivityAt: Date.now(), ...extra });

test('editedFiles: edit tools name their files, others none', () => {
  assert.deepEqual(editedFiles('Edit', { file_path: '/a/b.js', old_string: 'x' }), ['/a/b.js']);
  assert.deepEqual(editedFiles('write', JSON.stringify({ path: 'src/x.ts' })), ['src/x.ts']);
  assert.deepEqual(editedFiles('Read', { file_path: '/a/b.js' }), []);
  assert.deepEqual(editedFiles('apply_patch', { input: '*** Begin Patch\n*** Update File: a.js\n@@\n*** Add File: b/c.md\n' }), ['a.js', 'b/c.md']);
  assert.deepEqual(editedFiles('MultiEdit', { file_path: '/x', edits: [{ old_string: 'a' }] }), ['/x']);
});

test('Watch: remembers edited files, resolving relative ones', () => {
  const f = new Feed();
  const w = new Watch();
  f.push({ kind: 'tool', t: 1000, name: 'Edit', summary: 'a', files: ['/r/a.js'] });
  f.push({ kind: 'tool', t: 2000, name: 'write', summary: 'b', files: ['src/b.js'] });
  w.read(f, '/r', 3000);
  assert.deepEqual([...w.files.keys()], ['/r/a.js', '/r/src/b.js']);
  assert.deepEqual(w.recentFiles(2000 + 60e3, 60e3), ['/r/src/b.js']);
});

test('Watch: a new feed epoch starts over', () => {
  const w = new Watch();
  const f1 = new Feed();
  f1.push({ kind: 'tool', t: 1, name: 'Edit', files: ['/r/a.js'] });
  w.read(f1, '/r');
  w.read(new Feed(), '/r');
  assert.equal(w.files.size, 0);
});

test('Watch: failing tool calls in a row make it stuck, a success clears it', () => {
  const f = new Feed();
  const w = new Watch();
  for (let i = 0; i < ERROR_STREAK; i++) {
    f.push({ kind: 'tool', t: i, name: 'Bash', summary: `try ${i}` });
    f.push({ kind: 'result', t: i, isError: true, text: 'command not found: foo' });
  }
  w.read(f, '/');
  const s = w.stuck(busy());
  assert.equal(s.kind, 'errors');
  assert.match(s.text, /command not found/);
  assert.equal(w.stuck({ ...busy(), state: 'idle' }), null, 'only an agent still at it is stuck');
  f.push({ kind: 'result', t: 9, isError: false, text: 'ok' });
  w.read(f, '/');
  assert.equal(w.stuck(busy()), null);
});

test('Watch: the same call over and over is stuck; your prompt resets it', () => {
  const f = new Feed();
  const w = new Watch();
  for (let i = 0; i < REPEAT_STREAK; i++) f.push({ kind: 'tool', t: i, name: 'Bash', summary: 'npm test' });
  w.read(f, '/');
  assert.equal(w.stuck(busy()).kind, 'repeat');
  f.push({ kind: 'user', t: 10, text: 'stop that' });
  w.read(f, '/');
  assert.equal(w.stuck(busy()), null);
});

test('Watch: a long-running tool, or a busy agent gone quiet', () => {
  const w = new Watch();
  const now = 1e9;
  assert.equal(w.stuck(busy({ tool: { name: 'Bash', since: now - LONG_TOOL_MS - 1 } }), now).kind, 'long');
  assert.equal(w.stuck(busy({ state: 'thinking', lastActivityAt: now - SILENT_MS - 1 }), now).kind, 'silent');
  assert.equal(w.stuck(busy({ state: 'thinking', lastActivityAt: now - 1000 }), now), null);
});

test('conflicts: same file is a file conflict, same repo a shared tree, other repos nothing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-watch-'));
  const r1 = path.join(tmp, 'one');
  const r2 = path.join(tmp, 'two');
  for (const r of [r1, r2]) fs.mkdirSync(path.join(r, '.git'), { recursive: true });
  const c = conflicts([
    { id: 'a', name: 'A', files: [`${r1}/x.js`, `${r1}/y.js`] },
    { id: 'b', name: 'B', files: [`${r1}/x.js`] },
    { id: 'c', name: 'C', files: [`${r1}/z.js`] },
    { id: 'd', name: 'D', files: [`${r2}/x.js`] },
  ]);
  assert.deepEqual(c.get('b').find((x) => x.id === 'a'), { id: 'a', name: 'A', kind: 'file', root: r1, files: ['x.js'] });
  assert.equal(c.get('c').find((x) => x.id === 'a').kind, 'tree');
  assert.deepEqual(c.get('d'), []);
  fs.rmSync(tmp, { recursive: true });
});

test('Orders: queue, reorder, and when the next one may go', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-orders-'));
  const file = path.join(tmp, 'orders.json');
  const o = new Orders(file);
  const a = o.add('k', 'first');
  const b = o.add('k', 'second');
  o.move('k', b.id, -1);
  assert.deepEqual(o.list('k').map((x) => x.text), ['second', 'first']);
  assert.deepEqual(new Orders(file).list('k').map((x) => x.text), ['second', 'first'], 'kept on disk');
  const now = 1e9;
  const agent = { key: 'k', control: { kind: 'tmux' }, state: 'idle', stateSince: now - 10e3 };
  assert.equal(o.readiness(agent, now).ready, true);
  assert.equal(o.readiness({ ...agent, state: 'tool' }, now).ready, false);
  assert.equal(o.readiness({ ...agent, question: 'Which one?' }, now).ready, false);
  assert.equal(o.readiness({ ...agent, stateSince: now - 500 }, now).ready, false, 'lets a turn finish settling');
  assert.equal(o.readiness({ ...agent, control: null }, now).ready, false);
  o.shift('k', o.list('k')[0].id);
  assert.equal(o.readiness(agent, Date.now()).ready, false, 'waits for the sent one to start');
  o.remove('k', a.id);
  assert.equal(o.list('k').length, 0);
  assert.equal(o.readiness(agent, now), null);
  assert.throws(() => o.add('k', '   '));
  fs.rmSync(tmp, { recursive: true });
});

test('git: parses porcelain status and numstat', () => {
  assert.deepEqual(parseStatus(' M a.js\0?? new file.txt\0R  new.js\0old.js\0'), [
    { path: 'a.js', status: 'M' }, { path: 'new file.txt', status: '??' }, { path: 'new.js', status: 'R' },
  ]);
  const n = parseNumstat('3\t1\ta.js\0-\t-\timg.png\0');
  assert.deepEqual(n.get('a.js'), { add: 3, del: 1 });
  assert.deepEqual(n.get('img.png'), { add: null, del: null });
});

test('Orders: a /clear (same agent, new session) takes its queue along', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-orders-'));
  const o = new Orders(path.join(tmp, 'orders.json'));
  o.add('old', 'one');
  o.add('old', 'two');
  assert.equal(o.follow('old', 'new'), true);
  assert.deepEqual(o.list('new').map((x) => x.text), ['one', 'two']);
  assert.deepEqual(o.list('old'), []);
  assert.equal(o.follow('nothing', 'new'), false);
  fs.rmSync(tmp, { recursive: true });
});
