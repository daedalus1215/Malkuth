import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// A fake home with a Hermes database, set before lib/ reads HOME at import.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-hermes-'));
process.env.HOME = tmp;
const HROOT = path.join(tmp, '.hermes');
const work = fs.mkdtempSync(path.join(tmp, 'work-'));

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* old node */ }
const hermes = await import('../lib/hermes.js');

const children = [];
test.after(() => {
  for (const c of children) c.kill('SIGKILL');
  fs.rmSync(tmp, { recursive: true, force: true });
});

// Each test gets its own profile (malkuth keeps database connections open, so files aren't reused).
const homeOf = (profile) => path.join(HROOT, 'profiles', profile);

function makeDb(profile, rows) {
  fs.mkdirSync(path.join(homeOf(profile), 'runtime'), { recursive: true });
  const d = new DatabaseSync(path.join(homeOf(profile), 'state.db'));
  d.exec(`create table sessions (id text primary key, source text, created_source text, cwd text, started_at real,
    ended_at real, last_activity_at real, last_activity_description text, title text, model text, git_branch text,
    input_tokens int, output_tokens int, cache_read_tokens int);
    create table messages (id integer primary key, session_id text, role text, content text, tool_call_id text,
    tool_calls text, tool_name text, timestamp real, finish_reason text, reasoning text, reasoning_content text);`);
  const ins = d.prepare('insert into sessions (id, source, created_source, cwd, started_at, ended_at) values (?, ?, ?, ?, ?, ?)');
  for (const r of rows) ins.run(r.id, 'local', 'cli', r.cwd, r.started_at, r.ended_at ?? null);
  d.close();
}

const lease = (profile, pid, sessionId) => fs.writeFileSync(path.join(homeOf(profile), 'runtime/active_sessions.json'),
  JSON.stringify({ entries: [{ pid, session_id: sessionId, metadata: { live_session_id: sessionId }, surface: 'cli' }] }));

/** A stand-in Hermes process (any long-running process in `work`); malkuth reads its cwd from /proc. */
async function fakeHermes(argv) {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000); console.log(1)'], { cwd: work, stdio: ['ignore', 'pipe', 'ignore'] });
  children.push(child);
  await once(child.stdout, 'data');
  return { pid: child.pid, ppid: process.pid, argv, startedAt: Date.now() - 2000 };
}

const boundTo = (procs) => hermes.scan(Date.now(), procs).find((t) => t.pid === procs[0].pid)?.sid ?? null;

test('scan: a Hermes 0.22 lease whose id is in no database still binds by folder and start time', { skip: !DatabaseSync }, async () => {
  const p = await fakeHermes(['hermes', '-p', 'one', 'chat', '-q', 'hi']);
  makeDb('one', [
    { id: 'local-old', cwd: work, started_at: Date.now() / 1000 - 3600 }, // open, but from before this process
    { id: 'local-e2059ed5', cwd: work, started_at: Date.now() / 1000 },
  ]);
  lease('one', p.pid, '20261108_175356_9a0c06');
  assert.equal(boundTo([p]), 'local-e2059ed5');
});

test('scan: a lease whose id the database has binds to it (older Hermes)', { skip: !DatabaseSync }, async () => {
  const p = await fakeHermes(['hermes', '-p', 'two', 'chat']);
  makeDb('two', [{ id: '20260101_000000_aaaaaa', cwd: '/elsewhere', started_at: Date.now() / 1000 - 7200 }]);
  lease('two', p.pid, '20260101_000000_aaaaaa');
  assert.equal(boundTo([p]), '20260101_000000_aaaaaa');
});

test('scan: chat --resume binds to the old row it reopened, even with a new-style lease', { skip: !DatabaseSync }, async () => {
  const p = await fakeHermes(['hermes', '-p', 'three', 'chat', '--resume', 'local-resumed']);
  makeDb('three', [
    { id: 'local-resumed', cwd: work, started_at: Date.now() / 1000 - 86400 },
    { id: 'local-unrelated', cwd: work, started_at: Date.now() / 1000 },
  ]);
  lease('three', p.pid, '20261108_180000_bbbbbb');
  assert.equal(boundTo([p]), 'local-resumed');
});
