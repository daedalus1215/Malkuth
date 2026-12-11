import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A scratch state dir, set before lib/state.js reads it at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-lots-'));
process.env.XDG_STATE_HOME = tmp;
const { Memory, LOT_KEEP_MS, STATE_FILE } = await import('../lib/state.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const agent = (cwd, sid = 's1') => ({ harness: 'claude', sessionId: sid, cwd, project: path.basename(cwd), state: 'idle', activity: '' });
const T = Date.parse('2026-11-08T12:00:00Z');

test('lots: a project keeps its lot after its last agent stops, until it expires', () => {
  const m = new Memory();
  m.observe([agent('/work/web'), agent('/work/api', 's2')], T);
  assert.deepEqual(m.lotsView().map((l) => l.cwd), ['/work/api', '/work/web']);
  m.observe([agent('/work/api', 's2')], T + 60e3); // the web agent was stopped
  assert.ok(m.lotsView().some((l) => l.cwd === '/work/web'), 'still there with nobody in it');
  assert.equal(m.lotsView().find((l) => l.cwd === '/work/web').lastSeen, T);
  m.observe([agent('/work/api', 's2')], T + LOT_KEEP_MS + 1000);
  assert.deepEqual(m.lotsView().map((l) => l.cwd), ['/work/api'], 'the web lot aged out');
});

test('lots: clearing one, and remembering them across restarts', () => {
  const m = new Memory();
  m.observe([agent('/work/a'), agent('/work/b', 's2')], T);
  m.observe([], T + 1000);
  assert.equal(m.clearLot('/work/a'), true);
  assert.equal(m.clearLot('/work/a'), false);
  m.save(T + 2000, true);
  const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  assert.deepEqual(Object.keys(saved.lots), ['/work/b']);
  assert.deepEqual(new Memory().lotsView().map((l) => l.cwd), ['/work/b']);
});

test('lots: lastSeen moving every scan does not rewrite the state file every few seconds', () => {
  const m = new Memory();
  m.observe([agent('/work/c')], T);
  m.save(T, true);
  const before = fs.statSync(STATE_FILE).mtimeMs;
  const savedAt = m.savedAt;
  m.observe([agent('/work/c')], T + 3000);
  m.save(T + 3000);
  assert.equal(m.savedAt, savedAt, 'not saved again');
  assert.equal(fs.statSync(STATE_FILE).mtimeMs, before);
  m.save(T + 31e3); // the 30s refresh still happens
  assert.notEqual(m.savedAt, savedAt);
});
