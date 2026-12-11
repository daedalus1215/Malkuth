import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A scratch state dir, set before lib/state.js reads it at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-names-'));
process.env.XDG_STATE_HOME = tmp;
const { Memory, NAME_MAX } = await import('../lib/state.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = Date.parse('2026-11-12T12:00:00Z');
const agent = (over = {}) => ({ harness: 'claude', sessionId: 's1', cwd: '/work/web', project: 'web', title: 'Fix the login bug', state: 'idle', activity: '', ...over });

test('names: a rename is kept across restarts, tidied, and an empty one clears it', () => {
  const m = new Memory();
  m.observe([agent()], T);
  assert.equal(m.rename('claude:s1', '  auth   refactor \n'), 'auth refactor');
  assert.equal(m.nameOf('claude:s1'), 'auth refactor');
  m.save(T + 1000, true);
  assert.equal(new Memory().nameOf('claude:s1'), 'auth refactor');
  assert.equal(m.rename('claude:s1', 'x'.repeat(200)).length, NAME_MAX);
  assert.equal(m.rename('claude:s1', '   '), null);
  assert.equal(m.nameOf('claude:s1'), null);
});

test('names: a sleeper takes the new name, and gets the harness title back when it is cleared', () => {
  const m = new Memory();
  m.observe([agent({ sessionId: 's2' })], T);
  m.observe([], T + 1000); // it exited
  m.sleepers.set('claude:s2', { ...m.ended.get('claude:s2'), sleptAt: T + 1000 });
  m.rename('claude:s2', 'billing');
  assert.equal(m.view().find((s) => s.key === 'claude:s2').title, 'billing');
  m.rename('claude:s2', 'billing v2');
  m.rename('claude:s2', '');
  assert.equal(m.view().find((s) => s.key === 'claude:s2').title, 'Fix the login bug');
});

test('names: a name outlives its agent for a while, then goes', () => {
  const m = new Memory();
  m.observe([agent({ sessionId: 's3' })], T);
  m.rename('claude:s3', 'docs', T);
  m.observe([], T + 86400e3);
  assert.equal(m.nameOf('claude:s3'), 'docs');
  m.observe([], T + 90 * 86400e3);
  assert.equal(m.nameOf('claude:s3'), null);
});

test('names: a /clear (same agent, new session) keeps the name, unless the new session has its own', () => {
  const m = new Memory();
  m.rename('claude:old', 'auth refactor');
  assert.equal(m.follow('claude:old', 'claude:new', T), 'auth refactor');
  assert.equal(m.nameOf('claude:new'), 'auth refactor');
  m.rename('claude:other', 'billing');
  assert.equal(m.follow('claude:old', 'claude:other', T), null);
  assert.equal(m.nameOf('claude:other'), 'billing');
  assert.equal(m.follow('claude:unnamed', 'claude:x', T), null);
  assert.equal(m.nameOf('claude:x'), null);
});
