// /api/sessions/rollback end to end on a scratch box and fake opencode service. Never the live server on 4747.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-rollback-server-'));
const HOME = path.join(tmp, 'home');
const STATE = path.join(tmp, 'state');
const CWD = path.join(tmp, 'work/web');
for (const d of [HOME, STATE, CWD]) fs.mkdirSync(d, { recursive: true });
process.env.HOME = HOME;
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
process.env.XDG_STATE_HOME = STATE;

const { fakeOpencode } = await import('./fake-opencode.js');
const oc = fakeOpencode({ tmux: true });
const key = 'opencode:ses_current';
const rec = {
  key, harness: 'opencode', sessionId: 'ses_current', transcript: null, cwd: CWD, homeCwd: null,
  project: 'web', name: 'Current chat', title: 'Current chat', model: null, provider: null, profile: null,
  branch: null, lastPrompt: 'keep this', lastActivityAt: Date.now(), startedAt: Date.now() - 1000,
  tokensUsed: 10, state: 'idle', activity: 'Ready for a task', seenAt: Date.now(),
};
fs.mkdirSync(path.join(STATE, 'malkuth'), { recursive: true });
fs.writeFileSync(path.join(STATE, 'malkuth/memory.json'), JSON.stringify({
  version: 1, updatedAt: Date.now(), live: {}, ended: {}, sleepers: { [key]: rec }, rested: {},
  groups: [{ id: 'g1', name: 'Kept group', hue: 40, members: [key] }], names: { [key]: { name: 'Current chat', at: Date.now() } },
}));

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

test('server: rollback keeps the current session and forwards both file modes to opencode', async (t) => {
  const stagePath = '/api/session/ses_current/revert/stage';
  const commitPath = '/api/session/ses_current/revert/commit';
  oc.reply('post', stagePath, { data: { messageID: 'msg_cut' } });
  oc.reply('post', commitPath, {});
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: { ...process.env, PATH: process.env.PATH, HOME, XDG_STATE_HOME: STATE, XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '' },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  const conversation = await request(port, '/api/sessions/rollback', { id: `sleep:${key}`, before: 'msg_cut', files: false });
  assert.equal(conversation.status, 200, JSON.stringify(conversation.body));
  assert.deepEqual(conversation.body, { ok: true, key, sessionId: 'ses_current', before: 'msg_cut', files: false });
  assert.deepEqual(oc.calls().slice(-2), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":false}'],
    ['api', 'post', commitPath],
  ]);

  const files = await request(port, '/api/sessions/rollback', { id: `sleep:${key}`, before: 'msg_cut', files: true });
  assert.equal(files.status, 200, JSON.stringify(files.body));
  assert.equal(files.body.sessionId, 'ses_current');
  assert.equal(files.body.files, true);
  assert.deepEqual(oc.calls().slice(-2), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":true}'],
    ['api', 'post', commitPath],
  ]);
  assert.ok(oc.calls().every((call) => !call.includes('/api/session/ses_current/fork')), 'rollback never forks or opens a new session');

  const beforeCalls = oc.calls().length;
  const missingCut = await request(port, '/api/sessions/rollback', { id: `sleep:${key}` });
  assert.equal(missingCut.status, 400);
  assert.match(missingCut.body.error, /Choose a message/);
  assert.equal(oc.calls().length, beforeCalls, 'a bad request never reaches the service');

  oc.fail('post', stagePath, 409, { error: { name: 'SessionBusyError', message: 'Session is busy: ses_current' } });
  const refused = await request(port, '/api/sessions/rollback', { id: `sleep:${key}`, before: 'msg_cut' });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.ok, false);
  assert.equal(refused.body.error, 'Session is busy: ses_current');
});

test.after(() => { oc.restore(); fs.rmSync(tmp, { recursive: true, force: true }); });
