// /api/issues end to end on a scratch box, with a fake `gh` first on the PATH (no network, no real account).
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-issues-server-'));
const HOME = path.join(tmp, 'home');
const BIN = path.join(tmp, 'bin');
const REPO = path.join(tmp, 'rocket');
const BARE = path.join(tmp, 'bare'); // a folder the fake gh finds no remote in
for (const d of [HOME, BIN, REPO, BARE]) fs.mkdirSync(d, { recursive: true });

// The fake gh: logs its args and folder, answers as the real one does (see lib/issues.js).
fs.writeFileSync(path.join(BIN, 'gh'), `#!${process.execPath}
const fs = require('node:fs');
const a = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(path.join(tmp, 'gh.log'))}, JSON.stringify({ a, cwd: process.cwd() }) + '\\n');
if (process.cwd() === ${JSON.stringify(BARE)}) { process.stderr.write('no git remotes found\\n'); process.exit(1); }
const out = (x) => process.stdout.write(JSON.stringify(x));
if (a[0] === 'repo') out({ nameWithOwner: 'acme/rocket' });
else if (a[1] === 'list') out([{ number: 2, title: 'Closed one', state: 'CLOSED', updatedAt: 'b' }, { number: 3, title: 'Open one', state: 'OPEN', updatedAt: 'a' }]);
else if (a[1] === 'view') out({ number: Number(a[2]), title: 'Open one', state: 'OPEN', updatedAt: 'a', url: 'https://github.com/acme/rocket/issues/' + a[2], body: 'Do it.', comments: [{ author: { login: 'ann' }, createdAt: '2026-12-17T00:00:00Z', body: 'Yes.' }] });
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

test('server: /api/issues checks, searches and fetches through gh in the chat\'s folder', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, PATH: `${BIN}:${process.env.PATH}`, HOME, XDG_STATE_HOME: path.join(tmp, 'state'), XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '' },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  for (let i = 0; i < 200; i++) {
    try { if ((await new Promise((r, j) => http.get({ host: '127.0.0.1', port, path: '/api/version' }, r).on('error', j))).statusCode === 200) break; } catch { /* not up */ }
    await sleep(100);
  }

  assert.equal((await request(port, '/api/issues', { action: 'check', cwd: REPO }, {})).status, 403, 'a page of another site cannot run gh');
  assert.deepEqual((await request(port, '/api/issues', { action: 'check', cwd: REPO })).body, { ok: true, repo: 'acme/rocket' });
  assert.deepEqual((await request(port, '/api/issues', { action: 'check', cwd: BARE })).body, { ok: false, reason: 'This folder has no GitHub remote' });
  const found = (await request(port, '/api/issues', { action: 'search', cwd: REPO, q: 'one' })).body;
  assert.deepEqual(found.issues.map((x) => [x.n, x.state]), [[3, 'open'], [2, 'closed']]);
  const got = (await request(port, '/api/issues', { action: 'fetch', cwd: REPO, n: 3 })).body;
  assert.equal(got.name, '#3 Open one');
  assert.match(got.text, /^# Open one \(#3\)\nhttps:\/\/github.com\/acme\/rocket\/issues\/3 · open\n\nDo it\.\n\n## Comments\n\n\*\*ann\*\*, 2026-12-17:\nYes\.$/);
  const ran = fs.readFileSync(path.join(tmp, 'gh.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(ran.every((r) => [REPO, BARE].includes(r.cwd)), 'gh ran in the chat\'s folder');
  assert.equal((await request(port, '/api/issues', { action: 'check', cwd: path.join(tmp, 'nowhere') })).status, 400);
  assert.equal((await request(port, '/api/issues', { action: 'what', cwd: REPO })).status, 400);
});
