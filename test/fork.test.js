import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

// A scratch home with stand-in harness binaries and a fake opencode service, set before lib/ reads HOME.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-fork-'));
const BIN = path.join(tmp, 'bin');
const CWD = path.join(tmp, 'work', 'web');
for (const d of [BIN, CWD]) fs.mkdirSync(d, { recursive: true });
for (const name of ['claude', 'omp', 'pi', 'hermes']) fs.writeFileSync(path.join(BIN, name), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
process.env.HOME = tmp;
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
process.env.PATH = `${BIN}:${process.env.PATH || ''}`;

const { fakeOpencode } = await import('./fake-opencode.js');
const oc = fakeOpencode();
const sessions = await import('../lib/sessions.js');

test.after(() => { oc.restore(); fs.rmSync(tmp, { recursive: true, force: true }); });

const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
};

test('claude: forks with --fork-session, keeping the parent transcript as it was', async () => {
  const sid = randomUUID();
  const slug = CWD.replace(/[^a-zA-Z0-9]/g, '-');
  const file = write(path.join(tmp, '.claude/projects', slug, `${sid}.jsonl`), jsonl([
    { type: 'user', sessionId: sid, cwd: CWD, message: { role: 'user', content: 'fix it' } },
    { type: 'assistant', sessionId: sid, cwd: CWD, message: { role: 'assistant', content: [{ type: 'text', text: 'Done.' }] } },
  ]));
  const before = fs.readFileSync(file);
  const rec = { harness: 'claude', sessionId: sid, transcript: file, cwd: CWD, model: 'claude-opus-4-5' };
  const plan = await sessions.forkPlan(rec);
  assert.deepEqual(plan.argv, [path.join(BIN, 'claude'), '--resume', sid, '--fork-session', '--model', 'claude-opus-4-5']);
  assert.equal(plan.cwd, CWD);
  assert.deepEqual(fs.readFileSync(file), before, 'the parent transcript is untouched');

  // found by session id in its launch folder when the record didn't carry the path
  const viaLookup = await sessions.forkPlan({ harness: 'claude', sessionId: sid, cwd: CWD });
  assert.deepEqual(viaLookup.argv.slice(1), ['--resume', sid, '--fork-session']);

  await assert.rejects(sessions.forkPlan({ harness: 'claude', sessionId: randomUUID(), transcript: path.join(tmp, 'gone.jsonl'), cwd: CWD }),
    /Its transcript is gone/);
});

test('opencode: forks through its service and opens the new session id', async () => {
  oc.clear();
  oc.reply('post', '/api/session/ses_parent/fork', { data: { id: 'ses_forked' } });
  const rec = { harness: 'opencode', sessionId: 'ses_parent', transcript: null, cwd: CWD, title: 'Fix it' };
  const plan = await sessions.forkPlan(rec);
  assert.deepEqual(plan.argv.slice(1), ['--session', 'ses_forked']);
  assert.equal(path.basename(plan.argv[0]), 'opencode');
  assert.equal(plan.cwd, CWD);
  assert.deepEqual(oc.calls().at(-1), ['api', 'post', '/api/session/ses_parent/fork', '--data', '{}']);

  oc.reply('post', '/api/session/ses_parent/fork', { data: { id: 'ses_at_point' } });
  const cut = await sessions.forkPlan(rec, { before: 'msg_1' });
  assert.deepEqual(cut.argv.slice(1), ['--session', 'ses_at_point']);
  assert.deepEqual(oc.calls().at(-1), ['api', 'post', '/api/session/ses_parent/fork', '--data', '{"before":"msg_1"}']);

  oc.reply('post', '/api/session/ses_parent/fork', { data: {} });
  await assert.rejects(sessions.forkPlan(rec), /gave no forked session back/);
  await assert.rejects(sessions.forkPlan({ harness: 'opencode', sessionId: null, cwd: CWD }), /no session to fork/);
});

test('omp: writes a new JSONL with a new id and parent link, then restores it', async () => {
  const parentId = randomUUID();
  const stamp = '2026-01-02T03-04-05-678Z';
  const file = write(path.join(tmp, '.omp/agent/sessions/-work-web', `${stamp}_${parentId}.jsonl`), jsonl([
    { type: 'title', v: 1, title: 'Old chat' },
    { type: 'session', version: 3, id: parentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
    { type: 'model_change', id: 'm1', parentId: null, model: 'x/y' },
    { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'user', content: [{ type: 'text', text: 'keep me' }] } },
  ]));
  const before = fs.readFileSync(file, 'utf8');
  const rec = { harness: 'omp', sessionId: `${stamp}_${parentId}`, transcript: file, cwd: CWD, profile: 'attic', title: 'Old chat' };
  const plan = await sessions.forkPlan(rec);
  const newFile = plan.argv[1].slice('--restore='.length);
  assert.deepEqual(plan.argv, [path.join(BIN, 'omp'), `--restore=${newFile}`, '--profile=attic']);
  assert.equal(path.dirname(newFile), path.dirname(file), 'the fork lives beside its parent');
  assert.match(path.basename(newFile), /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z_[0-9a-f-]{36}\.jsonl$/);
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'the parent file is untouched');

  const oldRows = before.trimEnd().split('\n').map((l) => JSON.parse(l));
  const newRows = fs.readFileSync(newFile, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(newRows.length, oldRows.length, 'every entry is kept');
  const header = newRows.find((r) => r.type === 'session');
  assert.equal(header.id, path.basename(newFile, '.jsonl').split('_')[1]);
  assert.notEqual(header.id, parentId);
  assert.equal(header.parentSession, parentId);
  assert.equal(header.cwd, CWD);
  assert.ok(Date.parse(header.timestamp) > Date.parse('2026-01-02T03:04:05.678Z'));
  assert.deepEqual(newRows.filter((r) => r.type !== 'session'), oldRows.filter((r) => r.type !== 'session'), 'history is the parent\'s, entry for entry');

  // the same parent found by its session id when the record has no transcript path
  const viaLookup = await sessions.forkPlan({ harness: 'omp', sessionId: rec.sessionId, cwd: CWD });
  assert.match(viaLookup.argv[1], /^--restore=.*\.jsonl$/);

  await assert.rejects(sessions.forkPlan({ harness: 'omp', sessionId: 'missing', transcript: path.join(tmp, 'gone.jsonl'), cwd: CWD }),
    /Its transcript is gone/);
});

test('pi: forks the shared JSONL format into a new session file', async () => {
  const parentId = randomUUID();
  const stamp = '2026-01-02T03-04-05-678Z';
  const file = write(path.join(tmp, '.pi/agent/sessions/--work-web--', `${stamp}_${parentId}.jsonl`), jsonl([
    { type: 'title', v: 1, title: 'Pi chat' },
    { type: 'session', version: 3, id: parentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
    { type: 'message', id: 'p1', parentId: null, message: { role: 'user', content: 'hello' } },
  ]));
  const before = fs.readFileSync(file, 'utf8');
  const rec = { harness: 'pi', sessionId: `${stamp}_${parentId}`, transcript: file, cwd: CWD };
  const plan = await sessions.forkPlan(rec);
  const newFile = plan.argv[2];
  assert.deepEqual(plan.argv, [path.join(BIN, 'pi'), '--session', newFile]);
  assert.equal(path.dirname(newFile), path.dirname(file));
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'the parent file is untouched');
  const rows = fs.readFileSync(newFile, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  const header = rows.find((r) => r.type === 'session');
  assert.notEqual(header.id, parentId);
  assert.equal(header.parentSession, parentId);
  const oldRows = before.trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.filter((r) => r.type !== 'session'), oldRows.filter((r) => r.type !== 'session'));

  await assert.rejects(sessions.forkPlan({ harness: 'pi', sessionId: 'missing', transcript: path.join(tmp, 'gone.jsonl'), cwd: CWD }),
    /Its transcript is gone/);
});

test('transcriptGone: says whether a remembered record still has a transcript to fork', () => {
  const sid = randomUUID();
  const file = write(path.join(tmp, '.claude/projects', 'gone', `${sid}.jsonl`), '{}\n');
  const rec = { key: `claude:${sid}`, harness: 'claude', sessionId: sid, transcript: file, cwd: CWD };
  assert.equal(sessions.transcriptGone(rec), false);
  fs.rmSync(file);
  assert.equal(sessions.transcriptGone(rec), true);
  assert.equal(sessions.transcriptGone({ harness: 'opencode', sessionId: 'ses_x', key: 'opencode:ses_x' }), false);
  assert.equal(sessions.transcriptGone({ harness: 'hermes', sessionId: 'h1', key: 'hermes:h1', transcript: null }), false);
});

test('hermes can\'t fork', async () => {
  await assert.rejects(sessions.forkPlan({ harness: 'hermes', sessionId: 'h1', cwd: CWD }), /Hermes can't fork/);
});

test('claude: a fork before a message is the history up to it, in a session of its own', async () => {
  const sid = randomUUID();
  const slug = CWD.replace(/[^a-zA-Z0-9]/g, '-');
  const file = write(path.join(tmp, '.claude/projects', slug, `${sid}.jsonl`), jsonl([
    { type: 'user', uuid: 'u1', sessionId: sid, cwd: CWD, message: { role: 'user', content: 'keep me' } },
    { type: 'assistant', uuid: 'a1', sessionId: sid, cwd: CWD, message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: 'drop me' }] } },
    { type: 'assistant', uuid: 'a2', sessionId: sid, cwd: CWD, message: { id: 'm1', role: 'assistant', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: {} }] } },
    { type: 'user', uuid: 'u2', sessionId: sid, cwd: CWD, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
    { type: 'assistant', uuid: 'a3', sessionId: sid, cwd: CWD, message: { id: 'm2', role: 'assistant', content: [{ type: 'text', text: 'later' }] } },
  ]));
  const before = fs.readFileSync(file);
  const rec = { harness: 'claude', sessionId: sid, transcript: file, cwd: CWD, model: 'claude-opus-4-5' };
  const plan = await sessions.forkPlan(rec, { before: 'm1' });
  assert.deepEqual(plan.argv.slice(1), ['--resume', plan.argv[2], '--model', 'claude-opus-4-5'], 'the cut session is resumed, not forked again');
  const cutId = plan.argv[2];
  assert.notEqual(cutId, sid, 'the fork is a session of its own');
  const cutFile = path.join(path.dirname(file), `${cutId}.jsonl`);
  assert.deepEqual(fs.readFileSync(file), before, 'the parent transcript is untouched');
  const rows = fs.readFileSync(cutFile, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(rows.length, 1, 'only what came before the message');
  assert.equal(rows[0].uuid, 'u1');
  assert.equal(rows[0].sessionId, cutId, 'the records belong to the fork');
  assert.ok(!fs.readFileSync(cutFile, 'utf8').includes('": "'), 'compact JSON: claude reads nothing else');

  // a cut before a turn's own uuid, and a message that isn't in the transcript at all
  const byUuid = await sessions.forkPlan(rec, { before: 'u2' });
  const uuidRows = fs.readFileSync(path.join(path.dirname(file), `${byUuid.argv[2]}.jsonl`), 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(uuidRows.map((r) => r.uuid), ['u1', 'a1', 'a2'], 'the cut lands before the whole turn');
  await assert.rejects(sessions.forkPlan(rec, { before: 'nope' }), /That message isn't in its transcript/);
});

test('omp: a fork before a message keeps only the entries before it', async () => {
  const parentId = randomUUID();
  const stamp = '2026-01-02T03-04-05-678Z';
  const file = write(path.join(tmp, '.omp/agent/sessions/-work-web', `${stamp}_${parentId}.jsonl`), jsonl([
    { type: 'title', v: 1, title: 'Old chat' },
    { type: 'session', version: 3, id: parentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
    { type: 'message', id: 'm1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'keep me' }] } },
    { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'assistant', content: [{ type: 'text', text: 'drop me' }] } },
  ]));
  const before = fs.readFileSync(file, 'utf8');
  const rec = { harness: 'omp', sessionId: `${stamp}_${parentId}`, transcript: file, cwd: CWD };
  const plan = await sessions.forkPlan(rec, { before: 'm2' });
  const newFile = plan.argv[1].slice('--restore='.length);
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'the parent file is untouched');
  const rows = fs.readFileSync(newFile, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  const header = rows.find((r) => r.type === 'session');
  assert.notEqual(header.id, parentId);
  assert.equal(header.parentSession, parentId);
  assert.deepEqual(rows.filter((r) => r.type === 'message').map((r) => r.id), ['m1'], 'the history stops before that message');
  await assert.rejects(sessions.forkPlan(rec, { before: 'nope' }), /That message isn't in its transcript/);
});

test('pi: a fork before a message keeps only the entries before it', async () => {
  const parentId = randomUUID();
  const stamp = '2026-01-02T03-04-05-678Z';
  const file = write(path.join(tmp, '.pi/agent/sessions/--work-web--', `${stamp}_${parentId}.jsonl`), jsonl([
    { type: 'session', version: 3, id: parentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
    { type: 'message', id: 'p1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'keep me' }] } },
    { type: 'message', id: 'p2', parentId: 'p1', message: { role: 'assistant', content: [{ type: 'text', text: 'drop me' }] } },
  ]));
  const before = fs.readFileSync(file, 'utf8');
  const rec = { harness: 'pi', sessionId: `${stamp}_${parentId}`, transcript: file, cwd: CWD };
  const plan = await sessions.forkPlan(rec, { before: 'p2' });
  const rows = fs.readFileSync(plan.argv[2], 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'the parent file is untouched');
  assert.deepEqual(rows.filter((r) => r.type === 'message').map((r) => r.id), ['p1']);
  assert.notEqual(rows.find((r) => r.type === 'session').id, parentId);
});
