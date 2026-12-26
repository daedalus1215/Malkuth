// Same-session rollbacks: opencode through a fake background service (including stage/commit cleanup on
// failure), and grok, omp and claude transcripts cut in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-rollback-'));
const CWD = path.join(tmp, 'work', 'web');
fs.mkdirSync(CWD, { recursive: true });
process.env.HOME = tmp;
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
const BIN = path.join(tmp, 'bin');
fs.mkdirSync(BIN, { recursive: true });
fs.writeFileSync(path.join(BIN, 'omp'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });

// A stand-in claude: it logs its arguments (a files restore runs it for real), and fails on demand. It holds the
// rewind to claude's documented contract: --rewind-files only works with the checkpointing env var set.
const claudeLog = path.join(tmp, 'claude-calls.log');
fs.writeFileSync(path.join(BIN, 'claude'),
  '#!/bin/sh\nprintf \'%s\\n\' "$*" >> "$MALKUTH_FAKE_CLAUDE_LOG"\n[ -f "$MALKUTH_FAKE_CLAUDE_FAIL" ] && exit 3\ncase " $* " in\n  *" --rewind-files "*) [ "${CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING:-}" = true ] || exit 4;;\nesac\nexit 0\n',
  { mode: 0o755 });
process.env.PATH = `${BIN}:${process.env.PATH || ''}`;
process.env.MALKUTH_FAKE_CLAUDE_LOG = claudeLog;

const { fakeOpencode } = await import('./fake-opencode.js');
const oc = fakeOpencode();
const sessions = await import('../lib/sessions.js');
const grok = await import('../lib/grok.js');

test.after(() => { oc.restore(); fs.rmSync(tmp, { recursive: true, force: true }); });

const rec = { harness: 'opencode', key: 'opencode:ses_current', sessionId: 'ses_current', cwd: CWD, title: 'Current chat', busy: false };
const stagePath = '/api/session/ses_current/revert/stage';
const commitPath = '/api/session/ses_current/revert/commit';
const clearPath = '/api/session/ses_current/revert';
const allowStage = () => oc.reply('post', stagePath, { data: { messageID: 'msg_cut', files: [] } });

test('rollbackPlan: only opencode, an idle session and a message cut; files are opt-in', async () => {
  assert.deepEqual(await sessions.rollbackPlan(rec, { before: ' msg_cut ' }), {
    key: 'opencode:ses_current', sessionId: 'ses_current', before: 'msg_cut', files: false,
  });
  assert.equal((await sessions.rollbackPlan(rec, { before: 'msg_cut', files: true })).files, true);
  await assert.rejects(sessions.rollbackPlan({ ...rec, harness: 'hermes' }, { before: 'msg_cut' }), /Only opencode/);
  await assert.rejects(sessions.rollbackPlan({ ...rec, sessionId: null, key: 'opencode:' }, { before: 'msg_cut' }), /no session to roll back/);
  await assert.rejects(sessions.rollbackPlan(rec), /Choose a message/);
  await assert.rejects(sessions.rollbackPlan({ ...rec, busy: true }, { before: 'msg_cut' }), /wait for opencode to finish/);
});

test('opencode: conversation-only rollback stages and commits in the same session', async () => {
  oc.clear();
  allowStage();
  oc.reply('post', commitPath, {});
  const result = await sessions.rollback(rec, { before: 'msg_cut' });
  assert.equal(result.sessionId, 'ses_current');
  assert.equal(result.key, 'opencode:ses_current');
  assert.equal(result.files, false);
  assert.deepEqual(oc.calls(), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":false}'],
    ['api', 'post', commitPath],
  ]);
});

test('opencode: chat + files rollback explicitly asks stage to restore files', async () => {
  oc.clear();
  allowStage();
  oc.reply('post', commitPath, {});
  const result = await sessions.rollback(rec, { before: 'msg_cut', files: true });
  assert.equal(result.files, true);
  assert.deepEqual(oc.calls(), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":true}'],
    ['api', 'post', commitPath],
  ]);
});

test('opencode: a failed commit clears the staged boundary and reports the original failure', async () => {
  oc.clear();
  allowStage();
  oc.reply('post', commitPath, null);
  oc.reply('delete', clearPath, {});
  await assert.rejects(sessions.rollback(rec, { before: 'msg_cut', files: true }), /nothing for api post .*revert\/commit/);
  assert.deepEqual(oc.calls(), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":true}'],
    ['api', 'post', commitPath],
    ['api', 'delete', clearPath],
  ]);
});

test('opencode: a stage that never lands commits and clears nothing; an unconfirmed stage is cleared, never committed', async () => {
  oc.clear();
  oc.reply('post', stagePath, null);
  await assert.rejects(sessions.rollback(rec, { before: 'msg_cut' }), /nothing for api post .*revert\/stage/);
  assert.deepEqual(oc.calls(), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":false}'],
  ], 'a stage the service never answered for is not cleared or committed');

  oc.clear();
  oc.reply('post', stagePath, { data: {} });
  oc.reply('delete', clearPath, {});
  await assert.rejects(sessions.rollback(rec, { before: 'msg_cut' }), /did not stage that rollback/);
  assert.deepEqual(oc.calls(), [
    ['api', 'post', stagePath, '--data', '{"messageID":"msg_cut","files":false}'],
    ['api', 'delete', clearPath],
  ], 'an unconfirmed stage is cleared, and nothing is committed over it');

  oc.clear();
  oc.reply('post', stagePath, { data: {} }); // no reply for the clear: it fails, and is swallowed
  await assert.rejects(sessions.rollback(rec, { before: 'msg_cut' }), /did not stage that rollback/);
});

// Grok: cursor-agent has no rewind, so the transcript is cut in place up to the chosen message.
const grokSid = 'cccc9911-2233-4455-8899-aabbccddeeff';
const grokFile = path.join(tmp, 'grok-transcript.jsonl');
const grokRows = [
  { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nfirst\n</user_query>' }] } },
  { role: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } },
  { type: 'turn_ended', status: 'success' },
  { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nsecond\n</user_query>' }] } },
  { role: 'assistant', message: { content: [{ type: 'text', text: 'again' }] } },
];
const grokOffsets = [];
{
  let pos = 0;
  for (const r of grokRows) { grokOffsets.push(pos); pos += Buffer.byteLength(JSON.stringify(r), 'utf8') + 1; }
}
const grokRec = (extra) => ({
  harness: 'grok', kind: 'cli', key: `grok:${grokSid}`, sessionId: grokSid, transcript: grokFile, cwd: CWD, title: 'Grok chat', ...extra,
});

test('rollbackPlan: grok cuts the transcript in place; files and IDE chats are refused', async () => {
  fs.writeFileSync(grokFile, grokRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const before = String(grokOffsets[3]);
  assert.deepEqual(await sessions.rollbackPlan(grokRec(), { before }), {
    key: `grok:${grokSid}`, sessionId: grokSid, before, file: grokFile, offset: grokOffsets[3],
  });
  await assert.rejects(sessions.rollbackPlan(grokRec(), { before, files: true }), /can't restore files/);
  await assert.rejects(sessions.rollbackPlan(grokRec({ kind: 'ide' }), { before }), /in memory/);
  await assert.rejects(sessions.rollbackPlan(grokRec({ sessionId: null, key: 'grok:' }), { before }), /no session to roll back/);
  await assert.rejects(sessions.rollbackPlan(grokRec(), {}), /Choose a message/);
  await assert.rejects(
    sessions.rollbackPlan(grokRec(), { before: String(grokOffsets[3] + 1) }),
    /isn't in its transcript/,
    'a stale locator is refused before anything is stopped or cut',
  );
  await assert.rejects(
    sessions.rollbackPlan(grokRec({ transcript: path.join(tmp, 'gone.jsonl'), sessionId: 'dddd0011-2233-4455-8899-aabbccddeeff' }), { before: '0' }),
    /transcript is gone/,
  );
});

test('grok: rolling back cuts the transcript in place and keeps the session id', async () => {
  fs.writeFileSync(grokFile, grokRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const result = await sessions.rollback(grokRec(), { before: String(grokOffsets[3]) });
  assert.deepEqual(result, { key: `grok:${grokSid}`, sessionId: grokSid, before: String(grokOffsets[3]) });
  const kept = grokRows.slice(0, 3).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(grokFile, 'utf8'), kept, 'the turn the cut lands in and its tail are gone, the head whole');
});

test('grok: the cut session resumes under the same id with cursor-agent --resume', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-rollback-grok-plan-'));
  const bin = path.join(dir, 'cursor-agent');
  fs.writeFileSync(bin, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const prevBin = process.env.MALKUTH_GROK_BIN;
  const prevKey = process.env.CURSOR_API_KEY;
  process.env.MALKUTH_GROK_BIN = bin;
  delete process.env.CURSOR_API_KEY;
  grok._test.reset();
  try {
    assert.deepEqual(sessions.resumePlan(grokRec({ homeCwd: CWD })), {
      argv: [bin, '--trust', '--resume', grokSid], cwd: CWD,
    });
    assert.deepEqual(sessions.resumePlan(grokRec({ model: 'grok-4.7' })).argv, [bin, '--trust', '--resume', grokSid, '--model', 'grok-4.7']);
  } finally {
    if (prevBin == null) delete process.env.MALKUTH_GROK_BIN; else process.env.MALKUTH_GROK_BIN = prevBin;
    if (prevKey == null) delete process.env.CURSOR_API_KEY; else process.env.CURSOR_API_KEY = prevKey;
    grok._test.reset();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('grok: a chat that was running is brought back up, and a failed restart is reported, not thrown', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-rollback-grok-bin-'));
  const bin = path.join(dir, 'cursor-agent');
  fs.writeFileSync(bin, '#!/bin/sh\nif [ "$1" = "status" ]; then echo "Not logged in"; exit 0; fi\nexit 0\n');
  fs.chmodSync(bin, 0o755);
  const prevBin = process.env.MALKUTH_GROK_BIN;
  const prevKey = process.env.CURSOR_API_KEY;
  process.env.MALKUTH_GROK_BIN = bin;
  delete process.env.CURSOR_API_KEY;
  grok._test.reset();
  try {
    fs.writeFileSync(grokFile, grokRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    const result = await sessions.rollback(grokRec({ pid: 424242 }), { before: String(grokOffsets[3]) });
    assert.equal(result.sessionId, grokSid);
    assert.equal(fs.readFileSync(grokFile, 'utf8').split('\n').filter(Boolean).length, 3, 'the cut landed');
    assert.match(result.resumeError, /not logged in/, 'the restart failed on the CLI, and the rollback still happened');
  } finally {
    if (prevBin == null) delete process.env.MALKUTH_GROK_BIN; else process.env.MALKUTH_GROK_BIN = prevBin;
    if (prevKey == null) delete process.env.CURSOR_API_KEY; else process.env.CURSOR_API_KEY = prevKey;
    grok._test.reset();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('grok: a chat that ended on its own stays ended: revive false cuts without bringing it back up', async () => {
  fs.writeFileSync(grokFile, grokRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const result = await sessions.rollback(grokRec({ pid: 424242 }), { before: String(grokOffsets[3]), revive: false });
  assert.deepEqual(result, { key: `grok:${grokSid}`, sessionId: grokSid, before: String(grokOffsets[3]) }, 'the cut landed, nothing was restarted');
  assert.equal(fs.readFileSync(grokFile, 'utf8').split('\n').filter(Boolean).length, 3, 'the cut landed');
});

// omp: its own rewind branches into a new session, so a rollback rewrites the session file in place up to the
// chosen message — same id, same file — and reopens it with --resume.
const ompStamp = '2026-01-02T03-04-05-678Z';
const ompParentId = 'aabbccdd-1122-3344-5566-778899aabbcc';
const ompSid = `${ompStamp}_${ompParentId}`;
const ompFile = path.join(tmp, '.omp/agent/sessions/-work-web', `${ompSid}.jsonl`);
const ompRows = [
  { type: 'title', v: 1, title: 'Old chat' },
  { type: 'session', version: 3, id: ompParentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
  { type: 'message', id: 'm1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'keep me' }] } },
  { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'assistant', content: [{ type: 'text', text: 'keep me too' }] } },
  { type: 'message', id: 'm3', parentId: 'm2', message: { role: 'user', content: [{ type: 'text', text: 'drop me' }] } },
  { type: 'message', id: 'm4', parentId: 'm3', message: { role: 'assistant', content: [{ type: 'text', text: 'drop me too' }] } },
];
const writeOmp = (rows = ompRows) => {
  fs.mkdirSync(path.dirname(ompFile), { recursive: true });
  fs.writeFileSync(ompFile, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return rows;
};
const ompRec = (extra) => ({
  harness: 'omp', key: `omp:${ompSid}`, sessionId: ompSid, transcript: ompFile, cwd: CWD, homeCwd: CWD,
  profile: 'attic', title: 'Old chat', ...extra,
});

test('rollbackPlan: omp validates the cut in its session file; files are refused', async () => {
  writeOmp();
  assert.deepEqual(await sessions.rollbackPlan(ompRec(), { before: 'm3' }), {
    key: `omp:${ompSid}`, sessionId: ompSid, before: 'm3', file: ompFile,
  });
  await assert.rejects(sessions.rollbackPlan(ompRec(), { before: 'm3', files: true }), /can't restore files/);
  await assert.rejects(sessions.rollbackPlan(ompRec({ sessionId: null, key: 'omp:' }), { before: 'm3' }), /no session to roll back/);
  await assert.rejects(sessions.rollbackPlan(ompRec(), {}), /Choose a message/);
  await assert.rejects(
    sessions.rollbackPlan(ompRec(), { before: 'nope' }),
    /isn't in its transcript/,
    'a stale cut is refused before anything is stopped or rewritten',
  );
  await assert.rejects(
    sessions.rollbackPlan(ompRec(), { before: ompParentId }),
    /before its session header/,
    'the session header itself is not a cut point',
  );
  await assert.rejects(
    sessions.rollbackPlan(ompRec({ transcript: path.join(tmp, 'gone.jsonl'), sessionId: 'missing' }), { before: 'm1' }),
    /transcript is gone/,
  );
  // the same session found by its id when the record doesn't carry the path
  assert.equal((await sessions.rollbackPlan({ harness: 'omp', sessionId: ompSid, cwd: CWD }, { before: 'm3' })).file, ompFile);
});

test('omp: rolling back cuts the session file in place and keeps its id and name', async () => {
  writeOmp();
  const result = await sessions.rollback(ompRec({ pid: 424242 }), { before: 'm3', revive: false });
  assert.deepEqual(result, { key: `omp:${ompSid}`, sessionId: ompSid, before: 'm3' });
  const kept = ompRows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(ompFile, 'utf8'), kept, 'the message and its tail are gone, the head whole');
  assert.deepEqual(fs.readdirSync(path.dirname(ompFile)), [`${ompSid}.jsonl`], 'the cut lands in the same file: no new session beside it');
});

test('omp: the cut keeps every earlier entry, a branch before the cut with them', async () => {
  // a file that branched before the cut: the sibling entry stays, as every earlier line does
  const rows = writeOmp([
    { type: 'session', version: 3, id: ompParentId, timestamp: '2026-01-02T03:04:05.678Z', cwd: CWD },
    { type: 'message', id: 'm1', parentId: ompParentId, message: { role: 'user', content: [{ type: 'text', text: 'first' }] } },
    { type: 'message', id: 'm2', parentId: 'm1', message: { role: 'assistant', content: [{ type: 'text', text: 'the old answer' }] } },
    { type: 'message', id: 'm3', parentId: ompParentId, message: { role: 'user', content: [{ type: 'text', text: 'asked again' }] } },
    { type: 'message', id: 'm4', parentId: 'm3', message: { role: 'assistant', content: [{ type: 'text', text: 'drop me' }] } },
  ]);
  const result = await sessions.rollback(ompRec(), { before: 'm3', revive: false });
  assert.equal(result.before, 'm3');
  assert.equal(fs.readFileSync(ompFile, 'utf8'), rows.slice(0, 3).map((r) => JSON.stringify(r)).join('\n') + '\n',
    'everything before the cut stays, the sibling branch with it');
});

test('omp: the cut session resumes from the same file with --resume, not --restore', () => {
  assert.deepEqual(sessions.resumePlan(ompRec(), { carry: false }), {
    argv: [path.join(BIN, 'omp'), `--resume=${ompFile}`, '--profile=attic'], cwd: CWD,
  });
  assert.equal(sessions.resumePlan(ompRec()).argv[1], `--restore=${ompFile}`, 'a plain resume still carries on');
});

test('omp: a chat that was running is brought back up, and a failed restart is reported, not thrown', async () => {
  writeOmp();
  const prev = process.env.PATH;
  process.env.PATH = ''; // no omp on PATH: the restart fails, and the rollback still happened
  try {
    const result = await sessions.rollback(ompRec({ pid: 424242 }), { before: 'm3' });
    assert.equal(result.sessionId, ompSid);
    assert.match(result.resumeError, /not on malkuth's PATH/);
    assert.equal(fs.readFileSync(ompFile, 'utf8').split('\n').filter(Boolean).length, 4, 'the cut landed');
  } finally {
    process.env.PATH = prev;
  }
});

// Claude: the transcript is cut in place up to the chosen message, under the session's own id.
const claudeSid = 'bbbb8888-4444-4666-8999-cc00ddeeff00';
const claudeDir = path.join(tmp, '.claude', 'projects', '-work-web');
const claudeFile = path.join(claudeDir, `${claudeSid}.jsonl`);
const claudeRows = [
  { type: 'user', uuid: 'u1', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: 'keep me' } },
  { type: 'assistant', uuid: 'a1', sessionId: claudeSid, cwd: CWD, message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: 'turn one' }] } },
  { type: 'user', uuid: 'u2', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } },
  { type: 'user', uuid: 'u3', sessionId: claudeSid, cwd: CWD, message: { role: 'user', content: 'roll me back' } },
  { type: 'assistant', uuid: 'a2', sessionId: claudeSid, cwd: CWD, message: { id: 'm2', role: 'assistant', content: [{ type: 'text', text: 'the tail' }] } },
];
const writeClaude = () => {
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(claudeFile, claudeRows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  fs.rmSync(claudeLog, { force: true });
};
const claudeRec = (extra) => ({
  harness: 'claude', key: `claude:${claudeSid}`, sessionId: claudeSid, transcript: claudeFile,
  cwd: CWD, homeCwd: CWD, title: 'Claude chat', ...extra,
});

test('rollbackPlan: claude resolves the cut against the transcript; files map to the turn\'s user message', async () => {
  writeClaude();
  assert.deepEqual(await sessions.rollbackPlan(claudeRec(), { before: 'm2' }), {
    key: `claude:${claudeSid}`, sessionId: claudeSid, before: 'm2', file: claudeFile, userMessage: null,
  });
  // the files restore names the user message: the cut's own turn's prompt, the cut message itself when it is one,
  // and the last prompt before a tool result (a tool result is not a prompt)
  assert.equal((await sessions.rollbackPlan(claudeRec(), { before: 'm2', files: true })).userMessage, 'u3');
  assert.equal((await sessions.rollbackPlan(claudeRec(), { before: 'u3', files: true })).userMessage, 'u3');
  assert.equal((await sessions.rollbackPlan(claudeRec(), { before: 'u2', files: true })).userMessage, 'u1');
  await assert.rejects(sessions.rollbackPlan(claudeRec(), {}), /Choose a message/);
  await assert.rejects(sessions.rollbackPlan(claudeRec({ sessionId: null, key: 'claude:' }), { before: 'm2' }), /no session to roll back/);
  await assert.rejects(sessions.rollbackPlan(claudeRec(), { before: 'nope' }), /isn't in its transcript/);
  await assert.rejects(
    sessions.rollbackPlan(claudeRec({ transcript: path.join(tmp, 'gone.jsonl'), sessionId: 'dddd0011-2233-4455-8899-aabbccddeeff', key: 'claude:dddd0011-2233-4455-8899-aabbccddeeff' }), { before: 'm2' }),
    /transcript is gone/,
  );
});

test('rollbackPlan: claude files need a user message at or before the cut', async () => {
  const sid = 'eeee6666-8888-4aaa-8bbb-cc00ddeeff11';
  const file = path.join(claudeDir, `${sid}.jsonl`);
  fs.mkdirSync(claudeDir, { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ type: 'assistant', uuid: 'x1', sessionId: sid, message: { id: 'mx', role: 'assistant', content: [] } })}\n`);
  await assert.rejects(
    sessions.rollbackPlan({ harness: 'claude', key: `claude:${sid}`, sessionId: sid, transcript: file, cwd: CWD, homeCwd: CWD }, { before: 'mx', files: true }),
    /no message .*restore files/,
  );
});

test('claude: rolling back cuts the transcript in place and keeps the session id', async () => {
  writeClaude();
  const result = await sessions.rollback(claudeRec(), { before: 'm2' });
  assert.deepEqual(result, { key: `claude:${claudeSid}`, sessionId: claudeSid, before: 'm2' });
  const kept = claudeRows.slice(0, 4).map((r) => JSON.stringify(r)).join('\n') + '\n';
  assert.equal(fs.readFileSync(claudeFile, 'utf8'), kept, 'the chosen message and its tail are gone, the head byte for byte');
});

test('claude: the cut session resumes under the same id', () => {
  assert.deepEqual(sessions.resumePlan(claudeRec()), {
    argv: [path.join(BIN, 'claude'), '--resume', claudeSid], cwd: CWD,
  });
  assert.deepEqual(sessions.resumePlan(claudeRec({ model: 'claude-opus-4-5' })).argv,
    [path.join(BIN, 'claude'), '--resume', claudeSid, '--model', 'claude-opus-4-5']);
});

test('claude: a chat that was running is brought back up, and a failed restart is reported, not thrown', async () => {
  writeClaude();
  const gone = path.join(tmp, 'no-such-folder');
  const result = await sessions.rollback(claudeRec({ pid: 424242, homeCwd: gone, cwd: gone }), { before: 'm2' });
  assert.equal(result.sessionId, claudeSid);
  assert.equal(fs.readFileSync(claudeFile, 'utf8').split('\n').filter(Boolean).length, 4, 'the cut landed');
  assert.match(result.resumeError, /no longer exists/, 'the restart failed, and the rollback still happened');
});

test('claude: a chat that ended on its own stays ended: revive false cuts without bringing it back up', async () => {
  writeClaude();
  const result = await sessions.rollback(claudeRec({ pid: 424242 }), { before: 'm2', revive: false });
  assert.deepEqual(result, { key: `claude:${claudeSid}`, sessionId: claudeSid, before: 'm2' }, 'the cut landed, nothing was restarted');
  assert.equal(fs.readFileSync(claudeFile, 'utf8').split('\n').filter(Boolean).length, 4, 'the cut landed');
});

test('claude: chat + files runs --rewind-files before the cut, and a failed restore leaves the chat untouched', async () => {
  writeClaude();
  const result = await sessions.rollback(claudeRec(), { before: 'm2', files: true });
  assert.deepEqual(result, { key: `claude:${claudeSid}`, sessionId: claudeSid, before: 'm2' });
  assert.deepEqual(fs.readFileSync(claudeLog, 'utf8').trim().split('\n'),
    [`-p --resume ${claudeSid} --rewind-files u3`], 'claude restored the files in one standalone run, before the cut');
  assert.equal(fs.readFileSync(claudeFile, 'utf8').split('\n').filter(Boolean).length, 4, 'and the transcript was still cut');

  writeClaude();
  const failMarker = path.join(tmp, 'rewind-fails');
  fs.writeFileSync(failMarker, '');
  process.env.MALKUTH_FAKE_CLAUDE_FAIL = failMarker;
  const before = fs.readFileSync(claudeFile);
  try {
    await assert.rejects(sessions.rollback(claudeRec(), { before: 'm2', files: true }), /could not restore the files/);
  } finally {
    delete process.env.MALKUTH_FAKE_CLAUDE_FAIL;
  }
  assert.deepEqual(fs.readFileSync(claudeFile), before, 'a failed restore cuts nothing: the chat is untouched to retry');
});
