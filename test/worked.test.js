// How long a session has actually worked (lib/state.js): the busy scans added up, the idle waits left out, carried
// across sleeps, resumes and restarts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A scratch state dir, set before lib/state.js reads it at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-worked-'));
process.env.XDG_STATE_HOME = tmp;
const { Memory } = await import('../lib/state.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = Date.parse('2026-11-27T12:00:00Z');
const agent = (over = {}) => ({ harness: 'claude', sessionId: 's1', cwd: '/work/web', project: 'web', title: 'Chat', state: 'idle', activity: '', lastPrompt: 'do it', tokensUsed: 100, ...over });

test('worked: the busy scans add up, the idle waits do not', () => {
  const m = new Memory();
  const a = agent({ state: 'thinking' });
  m.observe([a], T);
  assert.equal(a.workedMs, 0, 'the first scan has no gap to count');
  m.observe([a], T + 5000);
  assert.equal(a.workedMs, 5000, 'the gap after a busy scan was work');
  m.observe([a], T + 6000);
  assert.equal(a.workedMs, 6000, 'and the next one');
  const idle = agent({ state: 'idle' });
  m.observe([idle], T + 11000);
  assert.equal(idle.workedMs, 11000, 'the gap that started busy still counts');
  m.observe([idle], T + 16000);
  assert.equal(idle.workedMs, 11000, 'the gap that started idle is not work');
});

test('worked: a stalled scan or a jumped clock counts as a minute, not as an age', () => {
  const m = new Memory();
  const a = agent({ state: 'tool' });
  m.observe([a], T);
  m.observe([a], T + 10 * 60e3);
  assert.equal(a.workedMs, 60e3, 'the gap is capped');
});

test('worked: it survives a sleep, and the session it comes back as', () => {
  const m = new Memory();
  const a = agent({ state: 'thinking' });
  m.observe([a], T);
  m.observe([a], T + 5000);
  assert.equal(a.workedMs, 5000);
  m.observe([], T + 6000); // it went away
  assert.equal(m.restedView()[0].workedMs, 5000, 'the building it leaves keeps the time');
  const back = agent({ state: 'thinking' });
  m.observe([back], T + 20000);
  assert.equal(back.workedMs, 5000, 'it comes back with the time it had');
  m.observe([back], T + 25000);
  assert.equal(back.workedMs, 10000, 'and goes on from there');
});
