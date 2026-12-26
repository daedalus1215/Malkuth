// Same-session opencode rollback through a fake background service, including stage/commit cleanup on failure.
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

const { fakeOpencode } = await import('./fake-opencode.js');
const oc = fakeOpencode();
const sessions = await import('../lib/sessions.js');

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
  await assert.rejects(sessions.rollbackPlan({ ...rec, harness: 'claude' }, { before: 'msg_cut' }), /Only opencode/);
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
