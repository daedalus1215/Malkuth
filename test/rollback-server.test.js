// /api/sessions/rollback end to end on a scratch box and fake opencode service. Never the live server on 4747.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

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
const { slugOf } = await import('../lib/grok.js');
const { readStat } = await import('../lib/proc.js');
const oc = fakeOpencode({ tmux: true });
const key = 'opencode:ses_current';
const rec = {
  key, harness: 'opencode', sessionId: 'ses_current', transcript: null, cwd: CWD, homeCwd: null,
  project: 'web', name: 'Current chat', title: 'Current chat', model: null, provider: null, profile: null,
  branch: null, lastPrompt: 'keep this', lastActivityAt: Date.now(), startedAt: Date.now() - 1000,
  tokensUsed: 10, state: 'idle', activity: 'Ready for a task', seenAt: Date.now(),
};
fs.mkdirSync(path.join(STATE, 'malkuth'), { recursive: true });

const grokSid = 'dddd1111-2222-4444-8888-eeeeeeeeeeee';
const grokKey = `grok:${grokSid}`;
const grokFile = path.join(tmp, 'grok-e2e.jsonl');
const grokRows = [
  { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nfirst\n</user_query>' }] } },
  { role: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } },
  { type: 'turn_ended', status: 'success' },
  { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nsecond\n</user_query>' }] } },
];
const grokOffsets = [];
{
  let pos = 0;
  for (const r of grokRows) { grokOffsets.push(pos); pos += Buffer.byteLength(JSON.stringify(r), 'utf8') + 1; }
}
const grokRec = {
  key: grokKey, harness: 'grok', sessionId: grokSid, transcript: grokFile, cwd: CWD, homeCwd: null,
  project: 'web', name: 'Grok chat', title: 'Grok chat', model: null, provider: 'cursor', profile: null,
  branch: null, lastPrompt: 'second', lastActivityAt: Date.now(), startedAt: Date.now() - 1000,
  tokensUsed: 0, state: 'idle', activity: 'Ready', seenAt: Date.now(), kind: 'cli',
};
fs.writeFileSync(grokFile, grokRows.map((r) => JSON.stringify(r)).join('\n') + '\n');

const ompStamp = '2026-01-02T03-04-05-678Z';
const ompParentId = 'fedcba98-7654-3210-abcd-ef0123456789';
const ompSid = `${ompStamp}_${ompParentId}`;
const ompKey = `omp:${ompSid}`;
const ompFile = path.join(HOME, '.omp/agent/sessions/-work-web', `${ompSid}.jsonl`);
const ompRows = [
  { type: 'title', v: 1, title: 'Old chat' },
  { type: 'session', version: 3, id: ompParentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
  { type: 'message', id: 'm1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'keep me' }] } },
  { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'assistant', content: [{ type: 'text', text: 'keep me too' }] } },
  { type: 'message', id: 'm3', parentId: 'm2', message: { role: 'user', content: [{ type: 'text', text: 'drop me' }] } },
  { type: 'message', id: 'm4', parentId: 'm3', message: { role: 'assistant', content: [{ type: 'text', text: 'drop me too' }] } },
];
fs.mkdirSync(path.dirname(ompFile), { recursive: true });
fs.writeFileSync(ompFile, ompRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const ompRec = {
  key: ompKey, harness: 'omp', sessionId: ompSid, transcript: ompFile, cwd: CWD, homeCwd: null,
  project: 'web', name: 'Old chat', title: 'Old chat', model: null, provider: null, profile: null,
  branch: null, lastPrompt: 'drop me', lastActivityAt: Date.now(), startedAt: Date.now() - 1000,
  tokensUsed: 0, state: 'idle', activity: 'Ready', seenAt: Date.now(),
};

const claudeSid = 'ffff2222-3333-4777-8aaa-cccccccccccc';
const claudeKey = `claude:${claudeSid}`;
const claudeDir = path.join(HOME, '.claude', 'projects', CWD.replace(/[^a-zA-Z0-9]/g, '-'));
const claudeFile = path.join(claudeDir, `${claudeSid}.jsonl`);
const claudeRows = [
  { type: 'user', uuid: 'u1', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: 'keep me' } },
  { type: 'assistant', uuid: 'a1', sessionId: claudeSid, cwd: CWD, message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: 'turn one' }] } },
  { type: 'user', uuid: 'u2', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
  { type: 'user', uuid: 'u3', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: 'roll me back' } },
  { type: 'assistant', uuid: 'a2', sessionId: claudeSid, cwd: CWD, message: { id: 'm2', role: 'assistant', content: [{ type: 'text', text: 'the tail' }] } },
];
const writeClaudeTranscript = () => {
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(claudeFile, claudeRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
};
const claudeRec = {
  key: claudeKey, harness: 'claude', sessionId: claudeSid, transcript: claudeFile, cwd: CWD, homeCwd: CWD,
  project: 'web', name: 'Claude chat', title: 'Claude chat', model: null, provider: null, profile: null,
  branch: null, lastPrompt: 'roll me back', lastActivityAt: Date.now(), startedAt: Date.now() - 1000,
  tokensUsed: 0, state: 'idle', activity: 'Ready', seenAt: Date.now(),
};
writeClaudeTranscript();

// A stand-in claude for the server's PATH: it logs its arguments; a files restore exits at once when the
// checkpointing env var is set — as the real CLI requires — a resumed session runs (the resume runs from an
// absolute bin path, so the stand-in is found whatever the pane's PATH).
const claudeBin = path.join(tmp, 'claude-e2e-bin', 'claude');
const claudeCalls = path.join(tmp, 'claude-e2e-calls.log');
fs.mkdirSync(path.dirname(claudeBin), { recursive: true });
fs.writeFileSync(claudeBin,
  '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$MALKUTH_FAKE_CLAUDE_LOG"\ncase " $* " in\n  *" --rewind-files "*) [ "${CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING:-}" = true ] || exit 4; exit 0;;\nesac\nsleep 60\n',
  { mode: 0o755 });
const serverEnv = () => ({
  ...process.env, PATH: `${path.dirname(claudeBin)}:${process.env.PATH}`, HOME,
  XDG_STATE_HOME: STATE, XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '',
  MALKUTH_FAKE_CLAUDE_LOG: claudeCalls,
});

fs.writeFileSync(path.join(STATE, 'malkuth', 'memory.json'), JSON.stringify({
  version: 1, updatedAt: Date.now(), live: {}, ended: {}, sleepers: { [key]: rec, [grokKey]: grokRec, [ompKey]: ompRec, [claudeKey]: claudeRec },
  rested: {}, groups: [{ id: 'g1', name: 'Kept group', hue: 40, members: [key, grokKey, claudeKey] }],
  names: { [key]: { name: 'Current chat', at: Date.now() } },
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

test('server: grok rollback cuts the transcript in place; file restore and stale cuts are refused', async (t) => {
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

  const cut = await request(port, '/api/sessions/rollback', { id: `sleep:${grokKey}`, before: String(grokOffsets[3]) });
  assert.equal(cut.status, 200, JSON.stringify(cut.body));
  assert.deepEqual(cut.body, { ok: true, key: grokKey, sessionId: grokSid, before: String(grokOffsets[3]) });
  const kept = grokRows.slice(0, 3).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(grokFile, 'utf8'), kept, 'the cut turn and its tail are gone from the transcript');

  const files = await request(port, '/api/sessions/rollback', { id: `sleep:${grokKey}`, before: String(grokOffsets[3]), files: true });
  assert.equal(files.status, 400);
  assert.match(files.body.error, /can't restore files/);

  const stale = await request(port, '/api/sessions/rollback', { id: `sleep:${grokKey}`, before: String(grokOffsets[3] + 1) });
  assert.equal(stale.status, 400);
  assert.match(stale.body.error, /isn't in its transcript/);

  const none = await request(port, '/api/sessions/rollback', { id: `sleep:${grokKey}` });
  assert.equal(none.status, 400);
  assert.match(none.body.error, /Choose a message/);
});

test('server: a live grok CLI chat is stopped before its transcript is cut, and comes back up on the cut history', async (t) => {
  // This test's resume needs a real tmux: the file-wide fake refuses to start sessions. (The after() restores again.)
  oc.restore();
  // A stand-in for a running cursor-agent: sleep, under a name the scanner reads as the CLI's.
  const projectDir = path.join(tmp, 'grok-e2e-live');
  fs.mkdirSync(projectDir, { recursive: true });
  const slug = slugOf(fs.realpathSync(projectDir));
  const sid = 'eeee5555-6666-4888-8aaa-cccccccccccc';
  const transcript = path.join(tmp, 'cursor-projects', slug, 'agent-transcripts', sid, `${sid}.jsonl`);
  fs.mkdirSync(path.dirname(transcript), { recursive: true });
  const rows = [
    { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nmalkuth e2e rollback order\n</user_query>' }] } },
    { role: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } },
    { type: 'turn_ended', status: 'success' },
    { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nsecond\n</user_query>' }] } },
  ];
  const offsets = [];
  {
    let pos = 0;
    for (const r of rows) { offsets.push(pos); pos += Buffer.byteLength(JSON.stringify(r), 'utf8') + 1; }
  }
  fs.writeFileSync(transcript, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

  const bin = path.join(tmp, 'grok-e2e-bin', 'cursor-agent');
  fs.mkdirSync(path.dirname(bin), { recursive: true });
  fs.writeFileSync(bin, '#!/bin/sh\nif [ "$1" = "status" ]; then echo ok; exit 0; fi\nsleep 60\n', { mode: 0o755 });

  const live = spawn('/bin/sleep', ['300'], { argv0: 'cursor-agent', cwd: projectDir, stdio: 'ignore' });
  t.after(() => live.kill('SIGKILL'));

  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: {
      ...process.env, PATH: process.env.PATH, HOME, XDG_STATE_HOME: STATE, XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '',
      MALKUTH_CURSOR_PROJECTS: path.join(tmp, 'cursor-projects'), MALKUTH_GROK_BIN: bin, CURSOR_API_KEY: 'e2e-test',
    },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  // The scanner has to find the stand-in as a live grok CLI chat before a rollback can stop it.
  let seen = null;
  for (let i = 0; i < 100 && !seen; i++) {
    try {
      const j = await request(port, '/api/agents');
      seen = (j.body.agents || []).find((a) => a.id === `grok:${live.pid}`) || null;
    } catch { /* not up yet */ }
    if (!seen) await sleep(100);
  }
  assert.ok(seen, 'the scanner found the live grok chat');
  assert.equal(seen.kind, 'cli');
  assert.equal(seen.sessionId, sid, 'the running process claimed the transcript');

  const cut = await request(port, '/api/sessions/rollback', { id: `grok:${live.pid}`, before: String(offsets[3]), openTerminal: false });
  assert.equal(cut.status, 200, JSON.stringify(cut.body));
  assert.equal(cut.body.key, `grok:${sid}`);
  assert.equal(cut.body.sessionId, sid);
  assert.equal(cut.body.resumeError, undefined, 'the chat was running: it comes back up');
  assert.ok(cut.body.session, 'a tmux session was made for it');
  t.after(() => { try { execFileSync('tmux', ['kill-session', '-t', `=${cut.body.session}`], { stdio: 'ignore' }); } catch { /* already gone */ } });

  const kept = rows.slice(0, 3).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(transcript, 'utf8'), kept, 'the cut landed on the running chat\'s transcript');
  const st = readStat(live.pid);
  assert.ok(!st || st.state === 'Z', 'the process was stopped before the cut');
});

test('server: omp rollback cuts the session file in place; file restore and stale cuts are refused', async (t) => {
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

  const cut = await request(port, '/api/sessions/rollback', { id: `sleep:${ompKey}`, before: 'm3' });
  assert.equal(cut.status, 200, JSON.stringify(cut.body));
  assert.deepEqual(cut.body, { ok: true, key: ompKey, sessionId: ompSid, before: 'm3' });
  const kept = ompRows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(ompFile, 'utf8'), kept, 'the message and its tail are gone from the session file');

  const files = await request(port, '/api/sessions/rollback', { id: `sleep:${ompKey}`, before: 'm3', files: true });
  assert.equal(files.status, 400);
  assert.match(files.body.error, /can't restore files/);

  const stale = await request(port, '/api/sessions/rollback', { id: `sleep:${ompKey}`, before: 'nope' });
  assert.equal(stale.status, 400);
  assert.match(stale.body.error, /isn't in its transcript/);

  const none = await request(port, '/api/sessions/rollback', { id: `sleep:${ompKey}` });
  assert.equal(none.status, 400);
  assert.match(none.body.error, /Choose a message/);
});

test('server: a live omp chat is stopped before its session file is cut, and comes back up on the cut history', async (t) => {
  // This test's resume needs a real tmux: the file-wide fake refuses to start sessions.
  oc.restore();
  const projectDir = path.join(HOME, 'omp-e2e-live'); // under HOME, so the scanner slugs it like omp does
  fs.mkdirSync(projectDir, { recursive: true });
  const stamp = '2026-01-02T09-00-00-000Z';
  const parentId = '11223344-5566-7788-9900-aabbccddeeff';
  const sid = `${stamp}_${parentId}`;
  const transcript = path.join(HOME, '.omp/agent/sessions/-omp-e2e-live', `${sid}.jsonl`);
  fs.mkdirSync(path.dirname(transcript), { recursive: true });
  const rows = [
    { type: 'title', v: 1, title: 'omp e2e chat' },
    { type: 'session', version: 3, id: parentId, timestamp: '2026-01-02T09:00:00.000Z', cwd: projectDir },
    { type: 'message', id: 'm1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'first' }] } },
    { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'assistant', content: [{ type: 'text', text: 'done' }] } },
    { type: 'message', id: 'm3', parentId: 'm2', message: { role: 'user', content: [{ type: 'text', text: 'second' }] } },
  ];
  fs.writeFileSync(transcript, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

  // The fake omp the cut chat is brought back up with: a stand-in that stays up like a TUI would.
  const binDir = path.join(tmp, 'omp-e2e-bin');
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(path.join(binDir, 'omp'), '#!/bin/sh\nsleep 60\n', { mode: 0o755 });

  // A stand-in for a running omp: sleep, under a name the scanner reads as omp's. It is orphaned on purpose — a
  // shell starts it and exits at once — so the scanner never reads it as nested under another agent: this test
  // may well be running inside one, and pi's scan skips a process whose ancestry is an omp or pi of its own.
  const livePidFile = path.join(tmp, 'omp-e2e-live.pid');
  const starter = spawn('/bin/sh', ['-c', `exec -a omp sleep 300 & echo $! > '${livePidFile}'`], { cwd: projectDir, stdio: 'ignore' });
  await new Promise((resolve) => starter.on('exit', resolve));
  const livePid = Number(fs.readFileSync(livePidFile, 'utf8').trim());
  assert.ok(livePid > 1, 'the stand-in is running');
  t.after(() => { try { process.kill(livePid, 'SIGKILL'); } catch { /* already gone */ } });

  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root,
    env: {
      ...process.env, PATH: `${binDir}:${process.env.PATH}`, HOME, XDG_STATE_HOME: STATE,
      XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '',
    },
    stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  // The scanner has to find the stand-in as a live omp chat before a rollback can stop it.
  let seen = null;
  for (let i = 0; i < 100 && !seen; i++) {
    try {
      const j = await request(port, '/api/agents');
      seen = (j.body.agents || []).find((a) => a.id === `omp:${livePid}`) || null;
    } catch { /* not up yet */ }
    if (!seen) await sleep(100);
  }
  assert.ok(seen, 'the scanner found the live omp chat');
  assert.equal(seen.sessionId, sid, 'the running process claimed the session file');

  const cut = await request(port, '/api/sessions/rollback', { id: `omp:${livePid}`, before: 'm3', openTerminal: false });
  assert.equal(cut.status, 200, JSON.stringify(cut.body));
  assert.equal(cut.body.key, `omp:${sid}`);
  assert.equal(cut.body.sessionId, sid);
  assert.equal(cut.body.resumeError, undefined, 'the chat was running: it comes back up');
  assert.ok(cut.body.session, 'a tmux session was made for it');
  t.after(() => { try { execFileSync('tmux', ['kill-session', '-t', `=${cut.body.session}`], { stdio: 'ignore' }); } catch { /* already gone */ } });

  const kept = rows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(transcript, 'utf8'), kept, "the cut landed on the running chat's session file");
  const st = readStat(livePid);
  assert.ok(!st || st.state === 'Z', 'the process was stopped before the cut');
});

test('server: claude rollback cuts the transcript in place; files run --rewind-files first', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root, env: serverEnv(), stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  const kept = claudeRows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';

  const files = await request(port, '/api/sessions/rollback', { id: `sleep:${claudeKey}`, before: 'm2', files: true });
  assert.equal(files.status, 200, JSON.stringify(files.body));
  assert.deepEqual(files.body, { ok: true, key: claudeKey, sessionId: claudeSid, before: 'm2' });
  assert.deepEqual(fs.readFileSync(claudeCalls, 'utf8').trim().split('\n'),
    [`-p --resume ${claudeSid} --rewind-files u3`], 'claude restored the files in one standalone run, before the cut');
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), kept, 'the chosen message and its tail are gone, the head byte for byte');

  writeClaudeTranscript();
  fs.rmSync(claudeCalls, { force: true });
  const conversation = await request(port, '/api/sessions/rollback', { id: `sleep:${claudeKey}`, before: 'm2' });
  assert.equal(conversation.status, 200, JSON.stringify(conversation.body));
  assert.deepEqual(conversation.body, { ok: true, key: claudeKey, sessionId: claudeSid, before: 'm2' });
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), kept, 'the conversation cut lands the same way');
  assert.ok(!fs.existsSync(claudeCalls), 'a conversation-only rollback never runs claude');

  writeClaudeTranscript();
  const stale = await request(port, '/api/sessions/rollback', { id: `sleep:${claudeKey}`, before: 'nope' });
  assert.equal(stale.status, 400);
  assert.match(stale.body.error, /isn't in its transcript/);
  const none = await request(port, '/api/sessions/rollback', { id: `sleep:${claudeKey}` });
  assert.equal(none.status, 400);
  assert.match(none.body.error, /Choose a message/);
});

test('server: a live claude chat is stopped before its transcript is cut, and comes back up on the cut history', async (t) => {
  // This test's resume needs a real tmux: the file-wide fake refuses to start sessions. (The after() restores again.)
  oc.restore();
  // A stand-in for a running claude: sleep, under a name the scanner reads as the CLI's, with its session registered.
  const projectDir = path.join(tmp, 'claude-e2e-live');
  fs.mkdirSync(projectDir, { recursive: true });
  const sid = 'aaaa1111-2222-4333-8444-bbbbbbbbbbbb';
  const transcript = path.join(HOME, '.claude', 'projects', projectDir.replace(/[^a-zA-Z0-9]/g, '-'), `${sid}.jsonl`);
  fs.mkdirSync(path.dirname(transcript), { recursive: true });
  const rows = claudeRows.map((r) => ({ ...r, sessionId: sid }));
  fs.writeFileSync(transcript, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

  const live = spawn('/bin/sleep', ['300'], { argv0: 'claude', cwd: projectDir, stdio: 'ignore' });
  t.after(() => live.kill('SIGKILL'));
  const registry = path.join(HOME, '.claude', 'sessions');
  fs.mkdirSync(registry, { recursive: true });
  fs.writeFileSync(path.join(registry, `${live.pid}.json`), JSON.stringify({
    pid: live.pid, sessionId: sid, cwd: projectDir, name: 'e2e rollback', status: 'idle',
  }));

  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root, env: serverEnv(), stdio: 'ignore',
  });
  t.after(() => server.kill('SIGKILL'));
  let up = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request(port, '/api/version')).status === 200) { up = true; break; } } catch { /* not up yet */ }
    await sleep(100);
  }
  assert.ok(up, 'server started');

  // The scanner has to find the stand-in as a live claude chat before a rollback can stop it.
  let seen = null;
  for (let i = 0; i < 100 && !seen; i++) {
    try {
      const j = await request(port, '/api/agents');
      seen = (j.body.agents || []).find((a) => a.id === `claude:${live.pid}`) || null;
    } catch { /* not up yet */ }
    if (!seen) await sleep(100);
  }
  assert.ok(seen, 'the scanner found the live claude chat');
  assert.equal(seen.sessionId, sid, 'the running process claimed the transcript');

  const cut = await request(port, '/api/sessions/rollback', { id: `claude:${live.pid}`, before: 'm2', openTerminal: false });
  assert.equal(cut.status, 200, JSON.stringify(cut.body));
  assert.equal(cut.body.key, `claude:${sid}`);
  assert.equal(cut.body.sessionId, sid);
  assert.equal(cut.body.resumeError, undefined, 'the chat was running: it comes back up');
  assert.ok(cut.body.session, 'a tmux session was made for it');
  t.after(() => { try { execFileSync('tmux', ['kill-session', '-t', `=${cut.body.session}`], { stdio: 'ignore' }); } catch { /* already gone */ } });

  const kept = rows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(transcript, 'utf8'), kept, 'the cut landed on the running chat\'s transcript');
  const st = readStat(live.pid);
  assert.ok(!st || st.state === 'Z', 'the process was stopped before the cut');
});

test.after(() => { oc.restore(); fs.rmSync(tmp, { recursive: true, force: true }); });
