import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readStat } from '../lib/proc.js';
import { stopAgent, running } from '../lib/stop.js';

/** A stand-in agent process; resolves once it's ready (handlers installed). */
async function fakeAgent(code = '') {
  const child = spawn(process.execPath, ['-e', `${code}; setInterval(() => {}, 1000); console.log('ready')`], { stdio: ['ignore', 'pipe', 'ignore'] });
  await once(child.stdout, 'data');
  return { child, pid: child.pid, startTicks: readStat(child.pid).startTicks };
}

test('stopAgent: SIGTERM stops it', async () => {
  const a = await fakeAgent();
  const r = await stopAgent(a);
  assert.deepEqual(r, { forced: false, closed: null });
  assert.equal(running(a.pid, a.startTicks), false);
});

test('stopAgent: an agent that ignores SIGTERM gets SIGKILL', async () => {
  const a = await fakeAgent("process.on('SIGTERM', () => {})");
  const r = await stopAgent(a, { termMs: 300 });
  assert.equal(r.forced, true);
  assert.equal(running(a.pid, a.startTicks), false);
});

test('stopAgent: never signals a pid whose start time differs (a reused pid)', async () => {
  const a = await fakeAgent();
  try {
    await assert.rejects(stopAgent({ pid: a.pid, startTicks: a.startTicks - 1 }), /already exited/);
    assert.equal(running(a.pid, a.startTicks), true, 'left alone');
    await assert.rejects(stopAgent({ pid: a.pid, startTicks: undefined }), /already exited/);
  } finally {
    a.child.kill('SIGKILL');
  }
});

test('stopAgent: a tmux pane that ran the agent itself closes with it; others only when asked', async () => {
  const a = await fakeAgent();
  assert.equal((await stopAgent({ ...a, pane: { pid: a.pid, pane: '%999' } })).closed, 'tmux');
  const b = await fakeAgent();
  // under a shell, not asked to close the terminal: nothing else is touched
  assert.equal((await stopAgent({ ...b, pane: { pid: 1, pane: '%999' }, window: { address: '0x0' } })).closed, null);
});
