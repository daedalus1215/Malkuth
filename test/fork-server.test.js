// /api/sessions/fork end to end on a scratch box: a fake tmux and claude, a scratch home and state dir.
// Nothing here touches the live server: an ephemeral port, never 4747.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-fork-server-'));
const HOME = path.join(tmp, 'home');
const BIN = path.join(tmp, 'bin');
const CWD = path.join(tmp, 'work/web');
const LOG = path.join(tmp, 'tmux.log');
for (const d of [HOME, BIN, CWD]) fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(BIN, 'claude'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
fs.writeFileSync(path.join(BIN, 'tmux'), `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.TMUX_LOG, JSON.stringify(args) + '\\n');
if (args[0] === 'has-session') process.exit(1);
process.exit(0);
`, { mode: 0o755 });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const request = (port, p, body) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json', 'x-malkuth': '1' } : {} }, (res) => {
    let s = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { s += c; });
    res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(s) }); } catch { resolve({ status: res.statusCode, body: s }); } });
  });
  req.on('error', reject);
  req.end(body ? JSON.stringify(body) : undefined);
});

test('server: /api/sessions/fork launches a claude fork in its folder', async (t) => {
  const sid = '44444444-4444-4444-4444-444444444444';
  const project = path.join(HOME, '.claude/projects', CWD.replace(/[^a-zA-Z0-9]/g, '-'));
  fs.mkdirSync(project, { recursive: true });
  const at = Date.now();
  const transcript = path.join(project, `${sid}.jsonl`);
  fs.writeFileSync(transcript, [
    JSON.stringify({ type: 'user', uuid: 'u1', cwd: CWD, timestamp: new Date(at - 2000).toISOString(), sessionId: sid, message: { role: 'user', content: 'past prompt' } }),
    JSON.stringify({ type: 'assistant', uuid: 'a1', cwd: CWD, timestamp: new Date(at - 1000).toISOString(), sessionId: sid, message: { role: 'assistant', model: 'claude-test', content: [{ type: 'text', text: 'Done.' }] } }),
  ].join('\n') + '\n');
  const before = fs.readFileSync(transcript);
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, PATH: `${BIN}:${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME, XDG_STATE_HOME: path.join(tmp, 'state'),
      XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '', TMUX_LOG: LOG },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  const r = await request(port, '/api/sessions/fork', { id: `sleep:claude:${sid}`, openTerminal: false });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.ok, true);
  assert.equal(r.body.cwd, CWD);
  assert.ok(r.body.session, 'a tmux session is named');
  const calls = fs.readFileSync(LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const started = calls.find((a) => a[0] === 'new-session');
  assert.ok(started, 'tmux started the fork');
  assert.ok(started.includes(CWD), 'in the parent\'s folder');
  const sep = started.indexOf('--');
  assert.deepEqual(started.slice(sep + 1).slice(0, 4).map((x) => path.basename(x)), ['claude', '--resume', sid, '--fork-session']);
  assert.ok(started.includes('--model'), 'the model comes along');
  assert.deepEqual(fs.readFileSync(transcript), before, 'parent transcript unchanged');

  const missing = await request(port, '/api/sessions/fork', { id: 'sleep:hermes:nope', openTerminal: false });
  assert.equal(missing.status, 400);
  assert.equal(missing.body.ok, false);
});

test('server: /api/sessions/fork cuts the history at a message, leaving the parent alone', async (t) => {
  const sid = '55555555-5555-5555-5555-555555555555';
  const project = path.join(HOME, '.claude/projects', CWD.replace(/[^a-zA-Z0-9]/g, '-'));
  fs.mkdirSync(project, { recursive: true });
  const at = Date.now();
  const transcript = path.join(project, `${sid}.jsonl`);
  fs.writeFileSync(transcript, [
    JSON.stringify({ type: 'user', uuid: 'u1', cwd: CWD, timestamp: new Date(at - 2000).toISOString(), sessionId: sid, message: { role: 'user', content: 'keep me' } }),
    JSON.stringify({ type: 'assistant', uuid: 'a1', cwd: CWD, timestamp: new Date(at - 1000).toISOString(), sessionId: sid, message: { role: 'assistant', model: 'claude-test', content: [{ type: 'text', text: 'drop me' }] } }),
  ].join('\n') + '\n');
  const before = fs.readFileSync(transcript);
  fs.writeFileSync(LOG, ''); // this test's own calls
  const port = await freePort();
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, PATH: `${BIN}:${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME, XDG_STATE_HOME: path.join(tmp, 'state'),
      XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '', TMUX_LOG: LOG },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  const r = await request(port, '/api/sessions/fork', { id: `sleep:claude:${sid}`, openTerminal: false, before: 'a1' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.ok, true);
  assert.deepEqual(fs.readFileSync(transcript), before, 'the parent transcript is untouched');
  const all = fs.readFileSync(LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const started = all.find((a) => a.includes('--resume'));
  assert.ok(started, 'the fork is launched');
  const cutId = started[started.indexOf('--resume') + 1];
  assert.ok(cutId, 'the cut session is resumed');
  assert.notEqual(cutId, sid);
  const cut = path.join(project, `${cutId}.jsonl`);
  const rows = fs.readFileSync(cut, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((x) => x.uuid), ['u1'], 'the fork keeps only what came before the message');
  assert.equal(rows[0].sessionId, cutId, 'the records belong to the fork');

  const unknown = await request(port, '/api/sessions/fork', { id: `sleep:claude:${sid}`, openTerminal: false, before: 'nope' });
  assert.equal(unknown.status, 400);
  assert.match(unknown.body.error, /isn't in its transcript/);
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
