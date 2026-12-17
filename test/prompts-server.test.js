// /api/prompts end to end on a scratch box: the Library is kept in prompts.json in the hub's own state dir.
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-prompts-server-'));
const HOME = path.join(tmp, 'home');
const STATE = path.join(tmp, 'state');
fs.mkdirSync(HOME, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const request = (port, p, body, headers = { 'x-malkuth': '1' }) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json', ...headers } : {} }, (res) => {
    let s = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { s += c; });
    res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(s) }); } catch { resolve({ status: res.statusCode, body: s }); } });
  });
  req.on('error', reject);
  req.end(body ? JSON.stringify(body) : undefined);
});

test('server: /api/prompts saves, edits, uses, deletes and restores, in the state dir\'s prompts.json', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root, env: { ...process.env, HOME, XDG_STATE_HOME: STATE, XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '' }, stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  for (let i = 0; i < 200; i++) { try { if ((await request(port, '/api/version')).status === 200) break; } catch { /* not up */ } await sleep(100); }

  assert.deepEqual((await request(port, '/api/prompts')).body, { ok: true, prompts: [] });
  assert.equal((await request(port, '/api/prompts', { action: 'add', text: 'x' }, {})).status, 403, 'a page of another site cannot write');
  const made = (await request(port, '/api/prompts', { action: 'add', name: 'Review', text: 'Review the diff', project: '/p/web', origin: 'history' })).body;
  assert.equal(made.ok, true, made.error);
  const { id } = made.prompt;
  assert.deepEqual(made.prompts.map((p) => [p.name, p.project, p.origin]), [['Review', '/p/web', 'history']]);
  const twin = await request(port, '/api/prompts', { action: 'add', text: 'Review the diff' });
  assert.deepEqual([twin.status, twin.body.error], [400, 'Already saved as Review']);
  assert.equal((await request(port, '/api/prompts', { action: 'edit', id, name: 'Look it over' })).body.prompt.name, 'Look it over');
  assert.ok((await request(port, '/api/prompts', { action: 'use', id })).body.prompt.usedAt > 0);
  const gone = (await request(port, '/api/prompts', { action: 'remove', id })).body;
  assert.deepEqual(gone.prompts, []);
  assert.equal(gone.removed.id, id);
  assert.equal((await request(port, '/api/prompts', { action: 'restore', prompt: gone.removed })).body.prompts[0].name, 'Look it over');
  assert.equal((await request(port, '/api/prompts', { action: 'what' })).status, 400);
  const kept = JSON.parse(fs.readFileSync(path.join(STATE, 'malkuth/prompts.json'), 'utf8'));
  assert.deepEqual(kept.prompts.map((p) => p.id), [id]);
});
