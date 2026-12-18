// /api/condense end to end on a scratch box, with a fake `claude` first on the PATH (no model, no key, no bill).
// Nothing here touches the live server: an ephemeral port, a scratch home and state dir.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-condense-server-'));
const HOME = path.join(tmp, 'home');
const BIN = path.join(tmp, 'bin');
for (const d of [HOME, BIN]) fs.mkdirSync(d, { recursive: true });

// The fake claude: logs its args; "slow" in the prompt sleeps (to be cancelled), "fail" fails, else answers a brief.
fs.writeFileSync(path.join(BIN, 'claude'), `#!${process.execPath}
const fs = require('node:fs');
const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(path.join(tmp, 'claude.log'))}, JSON.stringify({ a, cwd: process.cwd(), pid: process.pid }) + '\\n');
const p = a.at(-1);
if (p.includes('slow')) { setTimeout(() => { fs.writeFileSync(${JSON.stringify(path.join(tmp, 'slow-finished'))}, 'yes'); process.stdout.write('late'); }, 4000); }
else if (p.includes('fail')) { process.stderr.write('Error: no such model\\n'); process.exit(1); }
else process.stdout.write('Brief: ' + p.split('<source>\\n')[1].split('\\n</source>')[0].toUpperCase() + '\\n');
`, { mode: 0o755 });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const request = (port, p, body, headers = { 'x-malkuth': '1' }) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: { 'content-type': 'application/json', ...headers } }, (res) => {
    let s = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { s += c; });
    res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(s) }); } catch { resolve({ status: res.statusCode, body: s }); } });
  });
  req.on('error', reject);
  req.end(JSON.stringify(body));
});

test('server: /api/condense checks the harness, runs it in print mode, says failures, and kills it when the page gives up', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  // PATH: the fake claude, and node itself; no real omp or claude reachable
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, PATH: `${BIN}:${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME, XDG_STATE_HOME: path.join(tmp, 'state'), XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '' },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  for (let i = 0; i < 200; i++) {
    try { if ((await new Promise((r, j) => http.get({ host: '127.0.0.1', port, path: '/api/version' }, r).on('error', j))).statusCode === 200) break; } catch { /* not up */ }
    await sleep(100);
  }

  assert.equal((await request(port, '/api/condense', { action: 'run', harness: 'claude', text: 'x' }, {})).status, 403, 'a page of another site cannot run a model');
  const ok = (await request(port, '/api/condense', { action: 'check', harness: 'claude' })).body;
  assert.equal(ok.ok, true);
  assert.equal(ok.label, 'Claude Code');
  assert.match(ok.instructions, /Output only the brief/);
  if (!fs.existsSync('/usr/bin/omp')) assert.deepEqual((await request(port, '/api/condense', { action: 'check', harness: 'omp' })).body, { ok: false, reason: "omp isn't installed here" });

  const got = (await request(port, '/api/condense', { action: 'run', harness: 'claude', model: 'haiku', text: 'make the thing' })).body;
  assert.deepEqual(got, { ok: true, text: 'Brief: MAKE THE THING' });
  const ran = JSON.parse(fs.readFileSync(path.join(tmp, 'claude.log'), 'utf8').trim().split('\n')[0]);
  assert.deepEqual(ran.a.slice(0, 7), ['-p', '--no-session-persistence', '--tools', '', '--strict-mcp-config', '--model', 'haiku']);
  assert.ok(ran.cwd.startsWith(os.tmpdir()) && ran.cwd.includes('malkuth-condense-'), 'run in an empty scratch folder');
  assert.ok(!fs.existsSync(ran.cwd), 'and the folder is gone after');

  assert.deepEqual((await request(port, '/api/condense', { action: 'run', harness: 'claude', text: 'please fail' })).body, { ok: false, reason: 'Claude Code failed: Error: no such model' });
  assert.equal((await request(port, '/api/condense', { action: 'what' })).status, 400);

  // the page gives up (Cancel, Esc, the editor closed): the request goes, and the harness with it
  await new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/condense', method: 'POST', headers: { 'content-type': 'application/json', 'x-malkuth': '1' } }, () => {});
    req.on('error', () => resolve());
    req.end(JSON.stringify({ action: 'run', harness: 'claude', text: 'go slow' }));
    setTimeout(() => { req.destroy(); resolve(); }, 800);
  });
  await sleep(4500);
  assert.ok(!fs.existsSync(path.join(tmp, 'slow-finished')), 'the cancelled run was killed before it answered');
});
