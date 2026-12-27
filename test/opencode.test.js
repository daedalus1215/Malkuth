import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isOpencode, parseArgs, OpencodeTracker, pluginSession, pluginSidForProc, modelNames, offers, normalizeForm, formForSession, buildFormAnswer, normalizePermission, permissionAction, permissionSummary, permissionDetails, opencodeEnv, opencodeModels } from '../lib/opencode.js';

const bin = '/usr/lib/opencode/opencode';

test('isOpencode: the TUI and mini count; the service and tooling do not', () => {
  assert.equal(isOpencode([bin]), true);
  assert.equal(isOpencode([bin, '--prompt', 'fix the tests']), true);
  assert.equal(isOpencode([bin, '-s', 'ses_abc']), true);
  assert.equal(isOpencode([bin, '~/app']), true);
  assert.equal(isOpencode([bin, 'mini', '-m', 'openai/gpt-5.5']), true);
  assert.equal(isOpencode([bin, 'serve', '--service']), false);
  assert.equal(isOpencode([bin, 'run', 'hello']), false);
  assert.equal(isOpencode([bin, 'session', 'list']), false);
  assert.equal(isOpencode([bin, '--log-level', 'debug', 'auth', 'list']), false);
  assert.equal(isOpencode(['node', '/usr/lib/node_modules/opencode-ai/bin/opencode']), true);
  assert.equal(isOpencode(['node', 'server.js']), false);
  // opencode 2.x's binary is named opencode.exe (the npm package's own name; mise's shim execs it under that name)
  assert.equal(isOpencode(['/usr/local/bin/opencode.exe']), true);
  assert.equal(isOpencode(['/x/.bin/../.mise/@opencode+cli@2.3.2/node_modules/@opencode/cli/bin/opencode.exe', '-s', 'ses_x']), true);
  assert.equal(isOpencode(['/usr/local/bin/opencode.exe', 'serve', '--service']), false, 'the service is not an agent under any name');
});

test('parseArgs: a value is not the directory, and the directory is not a subcommand', () => {
  assert.deepEqual(parseArgs(['--prompt', 'session', 'app']), { sub: null, dir: 'app', session: null, cont: false, prompt: true });
  assert.deepEqual(parseArgs(['-s', 'ses_1', '-c']), { sub: null, dir: null, session: 'ses_1', cont: true, prompt: false });
  assert.deepEqual(parseArgs(['--session=ses_2', '/tmp/x']), { sub: null, dir: '/tmp/x', session: 'ses_2', cont: false, prompt: false });
  assert.deepEqual(parseArgs(['mini', '-m', 'a/b', '~/w']), { sub: 'mini', dir: '~/w', session: null, cont: false, prompt: false });
  assert.deepEqual(parseArgs(['run', 'hello']), { sub: 'run', dir: null, session: null, cont: false, prompt: false });
  assert.equal(parseArgs(['-s', 'ses_1', '--prompt=fix it']).prompt, true);
  assert.equal(parseArgs(['--prompt', '']).prompt, false, 'an empty prompt sends nothing');
});

// ---------- live tool streaming ----------

const toolPart = (status, input, extra = {}) => ({
  type: 'tool', id: 'call_1', name: 'edit', state: { status, input, ...extra },
});

test('tool: a streaming block is held until its input lands, then feeds summary and files once', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  tr.tool(toolPart('streaming', ''), 1000);
  assert.equal(tr.feed.events.length, 0, 'nothing fed while the arguments stream');
  tr.tool(toolPart('streaming', '{"pa'), 1001);
  assert.equal(tr.feed.events.length, 0);
  tr.tool(toolPart('running', { path: 'src/x.js' }), 1002);
  tr.tool(toolPart('running', { path: 'src/x.js' }), 1003);
  assert.equal(tr.feed.events.length, 1, 'the tool event goes in once, complete');
  assert.equal(tr.feed.events[0].summary, 'src/x.js');
  assert.deepEqual(tr.feed.events[0].files, ['src/x.js']);
  tr.tool(toolPart('completed', { path: 'src/x.js' }, { content: [{ type: 'text', text: 'patched' }], time: { end: 1010 } }), 1004);
  assert.deepEqual(tr.feed.events.map((e) => e.kind), ['tool', 'result']);
  assert.equal(tr.feed.events[1].text, 'patched');
});

test('assistant: a tool finishing after the message is done still feeds (late part, retained header)', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  const done = { finish: 'tool-calls', time: { created: 10, completed: 20 } };
  const row = (block) => [{ ordinal: 0, data: JSON.stringify(block) }];
  tr.assistant('m1', done, row(toolPart('streaming', '')), 10);
  assert.equal(tr.feed.events.length, 0);
  tr.assistant('m1', done, row(toolPart('completed', { path: 'y.js' }, { content: [{ type: 'text', text: 'ok' }] })), 10);
  assert.deepEqual(tr.feed.events.map((e) => e.kind), ['tool', 'result']);
});

test('errors: a failed idle clears on success, model switch and the next clean turn', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  const idle = (outcome, created, error) => ({
    id: `i${created}`, type: 'idle', time_created: created,
    data: JSON.stringify({ outcome, ...(error ? { error } : {}), time: { created } }),
  });
  tr.ingest(idle('failed', 100, { message: 'key expired' }), []);
  assert.equal(tr.d.error, 'key expired');
  assert.equal(tr.failedIdle({ idle_outcome: 'failed', time_idle: 100 }), true);
  tr.ingest(idle('succeeded', 200), []);
  assert.equal(tr.d.error, null);
  assert.equal(tr.failedIdle({ idle_outcome: 'failed', time_idle: 100 }), false, 'the old failed row stops counting once cleared after it');
  tr.ingest(idle('failed', 300, { message: 'boom' }), []);
  tr.ingest({ id: 'ms1', type: 'model-switched', time_created: 400, data: JSON.stringify({ time: { created: 400 } }) }, []);
  assert.equal(tr.d.error, null, 'switching model clears the old error');
  tr.ingest(idle('failed', 500, { message: 'boom again' }), []);
  tr.assistant('m9', { finish: 'stop', time: { created: 600, completed: 610 } }, [], 600);
  assert.equal(tr.d.error, null, 'a clean assistant turn clears it too');
});

test('the feed carries where a fork would cut: the message id', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  tr.ingest({ id: 'u1', type: 'user', time_created: 100, data: JSON.stringify({ text: 'do it', time: { created: 100 } }) }, []);
  tr.assistant('a1', { time: { created: 200, completed: 210 } }, [{ ordinal: 0, data: JSON.stringify({ type: 'text', text: 'on it' }) }], 200);
  assert.deepEqual(tr.feed.events.map((e) => [e.kind, e.msg]), [['user', 'u1'], ['assistant', 'a1']]);
});

test('rollback state: snapshots carry actual busy, and a forced rebind starts a new feed epoch', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  tr.rebind('ses_1');
  tr.row = { directory: '/tmp', time_busy: 100, time_idle: null, time_updated: 100 };
  assert.equal(tr.snapshot(20 * 60e3).state, 'idle', 'quiet for a long while still looks idle');
  assert.equal(tr.snapshot(20 * 60e3).busy, true, 'but opencode still says the session is busy');
  tr.row.time_idle = 200;
  assert.equal(tr.snapshot(20 * 60e3).busy, false);

  tr.feed.push({ kind: 'user', text: 'old tail' });
  tr.cursor = 123;
  const epoch = tr.feed.epoch;
  tr.rebind('ses_1', true);
  assert.notEqual(tr.feed.epoch, epoch);
  assert.equal(tr.feed.events.length, 0);
  assert.equal(tr.cursor, 0);
  assert.equal(tr.sid, 'ses_1', 'a rewritten history keeps the same session id');
});

test('model-switched: a note in the feed, once, naming the model and the one it replaced', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  const row = {
    id: 'ms1', type: 'model-switched', time_created: 400,
    data: JSON.stringify({ time: { created: 400 }, model: { id: 'deepseek-v4.1-flash-free', providerID: 'opencode', variant: 'max' },
      previous: { id: 'muse-ember-1.1-free', providerID: 'opencode-go', variant: 'default' } }),
  };
  tr.ingest(row, []);
  tr.ingest(row, []); // read again (rows are fetched by time_updated >=)
  assert.deepEqual(tr.feed.events.map((e) => [e.kind, e.text]),
    [['system', 'Model → opencode/deepseek-v4.1-flash-free#max (was opencode-go/muse-ember-1.1-free)']]);
});

// ---------- a --prompt that never went in ----------

const T = 1_800_000_000_000;
/** A TUI started at T with --prompt on session ses_1, which malkuth made for it just before (-s). */
const stuckTui = (row = {}) => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: T });
  tr.prompted = true;
  tr.sid = 'ses_1';
  tr.row = { directory: '/tmp', time_created: T - 100, time_updated: T - 100, model: null, ...row };
  return tr;
};
const userMsg = (created) => ({ id: `u${created}`, type: 'user', time_created: created, data: JSON.stringify({ text: 'go', time: { created } }) });

test('a --prompt not in after a while: the agent needs you, said plainly (not "Ready for a task")', () => {
  const tr = stuckTui();
  assert.equal(tr.snapshot(T + 5e3).state, 'idle', 'not yet: it has a moment to send it');
  const s = tr.snapshot(T + 25e3);
  assert.equal(s.state, 'blocked');
  assert.equal(s.activity, 'Its first prompt hasn\'t gone in: see its terminal');
});

test('a --prompt not in: nothing to flag once a turn lands, while it\'s busy, or without a --prompt', () => {
  const landed = stuckTui();
  landed.ingest(userMsg(T + 1500), []);
  assert.notEqual(landed.snapshot(T + 25e3).state, 'blocked');

  const answered = stuckTui(); // its user message scrolled out of the rows read (a long run): an answer since counts
  answered.assistant('a1', { finish: 'stop', time: { created: T + 9e3, completed: T + 9e3 } }, [], T + 9e3);
  assert.notEqual(answered.snapshot(T + 25e3).state, 'blocked');

  assert.notEqual(stuckTui({ time_busy: T + 1e3, time_idle: null }).snapshot(T + 25e3).state, 'blocked');

  const plain = stuckTui();
  plain.prompted = false;
  assert.equal(plain.snapshot(T + 25e3).state, 'idle');

  const older = stuckTui(); // a turn from before it started (-c onto an old session) doesn't count
  older.ingest(userMsg(T - 60e3), []);
  assert.equal(older.snapshot(T + 25e3).state, 'blocked');
});

test('a --prompt not in: a session /new\'d since it started is left alone; no session at all is flagged', () => {
  const tr = stuckTui();
  tr.ingest(userMsg(T + 1e3), []);
  tr.rebind('ses_2'); // /new: a fresh session, nothing in it yet
  tr.row = { directory: '/tmp', time_created: T + 60e3, time_updated: T + 60e3 };
  assert.equal(tr.snapshot(T + 90e3).state, 'idle', 'the prompt went in on the first one');

  const fresh = stuckTui();
  fresh.ingest(userMsg(T - 60e3), []);
  fresh.rebind('ses_3');
  fresh.row = { directory: '/tmp', time_created: T + 60e3, time_updated: T + 60e3 };
  assert.equal(fresh.snapshot(T + 90e3).state, 'idle', 'a session made well after it started is a /new');

  const none = new OpencodeTracker({ pid: 1, startedAt: T });
  none.prompted = true;
  assert.equal(none.snapshot(T + 5e3).activity, 'Ready for a task');
  assert.equal(none.snapshot(T + 25e3).state, 'blocked', 'no session made for the prompt either');
});

test('offers: provider/model as listed; a named variant must be listed too, except default', () => {
  const list = ['opencode/muse-ember-1.1-free', 'opencode/deepseek-v4.1-flash-free', 'opencode/deepseek-v4.1-flash-free#max'];
  assert.equal(offers(list, 'opencode', 'muse-ember-1.1-free'), true);
  assert.equal(offers(list, 'opencode', 'muse-ember-1.1-free', 'default'), true);
  assert.equal(offers(list, 'opencode-go', 'muse-ember-1.1-free'), false, 'the same model under a provider that no longer has it');
  assert.equal(offers(list, 'opencode', 'deepseek-v4.1-flash-free', 'max'), true);
  assert.equal(offers(list, 'opencode', 'deepseek-v4.1-flash-free', 'low'), false);
  assert.equal(offers(list, 'opencode', 'll-alpha-free'), false);
});

test('contextTokens: the last message’s tokens (input + cache), not the session totals', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  tr.sid = 'ses_1';
  tr.row = { directory: '/tmp', time_updated: 0 };
  tr.assistant('m1', {
    finish: 'stop', time: { created: 10, completed: 20 },
    tokens: { input: 1000, output: 50, cache: { read: 200, write: 30 } },
  }, [], 10);
  assert.equal(tr.snapshot(Date.now()).contextTokens, 1230);
});

test('background: running shell jobs from the job table', () => {
  const tr = new OpencodeTracker({ pid: 1, startedAt: 0 });
  tr.sid = 'ses_1';
  const rows = [{ id: 'job1', title: 'sleep 900', time_created: 42 }];
  const fake = { prepare: (sql) => { assert.match(sql, /from job/); return { all: (sid) => (assert.equal(sid, 'ses_1'), rows) }; } };
  assert.deepEqual(tr.fetchBackgroundJobs(fake), [{ id: 'job1', description: 'sleep 900', since: 42 }]);
  const broken = { prepare: () => ({ all: () => { throw new Error('no such table'); } }) };
  assert.deepEqual(tr.fetchBackgroundJobs(broken), []);
});

test('modelNames: provider/model plus one #variant per variant, deduped, disabled dropped', () => {
  const list = [
    { providerID: 'opencode', modelID: 'muse', variants: [{ id: 'low' }, { id: 'high' }] },
    { providerID: 'opencode', id: 'muse', variants: [{ id: 'low' }] },
    { providerID: 'openai', modelID: 'gpt', enabled: false },
    { providerID: 'x', variants: [] },
    null,
  ];
  assert.deepEqual(modelNames(list), ['opencode/muse', 'opencode/muse#low', 'opencode/muse#high']);
  assert.deepEqual(modelNames(null), []);
});

// ---------- finding the background service ----------

const tmpDirs = [];
const tmpDir = (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); tmpDirs.push(d); return d; };
test.after(() => { for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true }); });
const putService = (stateHome) => {
  fs.mkdirSync(path.join(stateHome, 'opencode'), { recursive: true });
  fs.writeFileSync(path.join(stateHome, 'opencode', 'service.json'), '{}');
};
/** A state home, with or without opencode's service.json in it. */
const stateHome = (withService) => { const d = tmpDir('malkuth-state-'); if (withService) putService(d); return d; };
/** A home whose ~/.local/state does or doesn't hold opencode's service.json. */
const homeWith = (withService) => { const h = tmpDir('malkuth-home-'); if (withService) putService(path.join(h, '.local/state')); return h; };

test('opencodeEnv: the service only under ~/.local/state, not malkuth\'s XDG_STATE_HOME → the call goes without it', () => {
  const env = { PATH: '/usr/bin', XDG_STATE_HOME: stateHome(false), XDG_DATA_HOME: '/data' };
  const out = opencodeEnv(env, homeWith(true));
  assert.deepEqual(out, { PATH: '/usr/bin', XDG_DATA_HOME: '/data' }, 'XDG_STATE_HOME dropped, the rest still inherited');
  assert.ok(env.XDG_STATE_HOME, 'malkuth\'s own environment is left alone');
});

test('opencodeEnv: the service under XDG_STATE_HOME → malkuth\'s environment as is (so too with no service, or no XDG_STATE_HOME)', () => {
  const custom = { PATH: '/usr/bin', XDG_STATE_HOME: stateHome(true) };
  assert.equal(opencodeEnv(custom, homeWith(true)), custom, 'a custom state home opencode runs under keeps it');
  assert.equal(opencodeEnv(custom, homeWith(false)), custom);
  const nowhere = { XDG_STATE_HOME: stateHome(false) };
  assert.equal(opencodeEnv(nowhere, homeWith(false)), nowhere, 'no service anywhere: nothing to steer to');
  const unset = { PATH: '/usr/bin' };
  assert.equal(opencodeEnv(unset, homeWith(true)), unset);
});

test('opencodeModels: the CLI runs with opencodeEnv\'s environment, looked up again on each call', async (t) => {
  // A fake `opencode` whose one model is named after the XDG_STATE_HOME it was given.
  const bin = tmpDir('malkuth-bin-');
  fs.writeFileSync(path.join(bin, 'opencode'),
    '#!/bin/sh\nprintf \'{"data":[{"providerID":"state","modelID":"%s"}]}\' "${XDG_STATE_HOME:-default}"\n', { mode: 0o755 });
  const scratch = stateHome(false);
  const saved = { PATH: process.env.PATH, HOME: process.env.HOME, XDG_STATE_HOME: process.env.XDG_STATE_HOME };
  t.after(() => { for (const [k, v] of Object.entries(saved)) if (v == null) delete process.env[k]; else process.env[k] = v; });
  Object.assign(process.env, { PATH: `${bin}:${saved.PATH}`, HOME: homeWith(true), XDG_STATE_HOME: scratch });

  assert.deepEqual(await opencodeModels({ ttlMs: 0 }), ['state/default'], 'the service only under home: XDG_STATE_HOME dropped');
  putService(scratch);
  assert.deepEqual(await opencodeModels({ ttlMs: 0 }), [`state/${scratch}`], 'a service under XDG_STATE_HOME now: inherited');
});

// ---------- pending forms (the question tool) ----------

// The shape opencode's service reports for a `question` call, captured live from /api/form.
const liveForm = {
  id: 'frm_1', sessionID: 'ses_1', title: 'Questions',
  metadata: { kind: 'question', tool: { messageID: 'msg_1', id: 'call_1' } },
  fields: [{
    key: 'q0', title: 'HAZARDOUS trigger', description: 'How should Phase 2 handle it?', type: 'string', custom: true,
    options: [
      { value: 'Full 10e now (Recommended)', label: 'Full 10e now (Recommended)', description: 'New Hazardous ability; post-volley D6 tests.' },
      { value: 'Store only', label: 'Store only', description: 'Script now, no engine effect.' },
    ],
  }, {
    key: 'q1', title: 'Extras', description: 'Pick any.', type: 'multiselect', custom: true,
    options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
  }],
};

test('normalizeForm + formForSession: a live question form, trimmed to its fields; other sessions skipped', () => {
  const n = normalizeForm(liveForm);
  assert.equal(n.id, 'frm_1');
  assert.deepEqual(n.fields[0], {
    key: 'q0', title: 'HAZARDOUS trigger', description: 'How should Phase 2 handle it?', type: 'string',
    multiple: false, custom: true, required: true,
    options: [
      { value: 'Full 10e now (Recommended)', label: 'Full 10e now (Recommended)', description: 'New Hazardous ability; post-volley D6 tests.' },
      { value: 'Store only', label: 'Store only', description: 'Script now, no engine effect.' },
    ],
  });
  assert.equal(n.fields[1].multiple, true);
  assert.equal(formForSession([liveForm], 'ses_1').id, 'frm_1');
  assert.equal(formForSession([liveForm], 'ses_other'), null);
  assert.equal(formForSession(null, 'ses_1'), null);
  assert.equal(normalizeForm({ id: 'x' }), null);
  assert.equal(normalizeForm({ ...liveForm, fields: [] }), null);
});

test('buildFormAnswer: picked, typed and multi answers pass; missing, bogus and unknown ones are refused', () => {
  const form = normalizeForm(liveForm);
  assert.deepEqual(buildFormAnswer(form, { q0: 'Store only', q1: ['a', 'b'] }), { q0: 'Store only', q1: ['a', 'b'] });
  assert.deepEqual(buildFormAnswer(form, { q0: 'my own wording', q1: ['a', 'typed extra'] }), { q0: 'my own wording', q1: ['a', 'typed extra'] }, 'custom answers need not be options');
  assert.throws(() => buildFormAnswer(form, { q1: ['a'] }), /Pick an answer for HAZARDOUS trigger/);
  assert.throws(() => buildFormAnswer(form, { q0: 'Store only', q1: [] }), /Pick an answer for Extras/);
  assert.throws(() => buildFormAnswer(form, { q0: 'Store only', q1: ['a'], zz: 'x' }), /Unknown question: zz/);
  assert.throws(() => buildFormAnswer(null, { q0: 'x' }), /no question waiting/);
  const fixed = normalizeForm({ ...liveForm, fields: [{ ...liveForm.fields[0], custom: false }] });
  assert.throws(() => buildFormAnswer(fixed, { q0: 'made up' }), /not one of the choices/);
});

// The shape opencode's service reports for a permission request, captured live from /api/permission/request.
const livePermission = {
  id: 'per_1', sessionID: 'ses_1', action: 'bash', resources: ['rm -rf build'], save: ['rm -rf build'],
  metadata: { command: 'rm -rf build', description: 'Clean the build folder' },
  source: { type: 'tool', messageID: 'msg_1', id: 'call_1' }, message: 'Runs in your project',
};

test('normalizePermission: a live permission request trimmed to what the panel shows', () => {
  const n = normalizePermission(livePermission);
  assert.equal(n.id, 'per_1');
  assert.equal(n.sessionID, 'ses_1');
  assert.equal(n.action, 'bash');
  assert.deepEqual(n.resources, ['rm -rf build']);
  assert.deepEqual(n.save, ['rm -rf build']);
  assert.deepEqual(n.source, { type: 'tool', messageID: 'msg_1', id: 'call_1' });
  assert.equal(n.message, 'Runs in your project');
  assert.equal(n.summary, 'rm -rf build');
  assert.deepEqual(n.details, ['$ rm -rf build', 'Description: Clean the build folder']);
  assert.equal(normalizePermission({ ...livePermission, id: '' }), null);
  assert.equal(normalizePermission({ ...livePermission, sessionID: '' }), null);
  assert.equal(normalizePermission({ ...livePermission, action: '  ' }), null);
  assert.equal(normalizePermission(null), null);
  const minimal = normalizePermission({ id: 'per_2', sessionID: 'ses_2', action: 'read', resources: ['/etc/hosts'] });
  assert.equal(minimal.summary, '/etc/hosts');
  assert.deepEqual(minimal.details, ['- /etc/hosts']);
  assert.deepEqual(minimal.save, []);
  assert.equal(minimal.source, null);
  assert.equal(minimal.message, '');
});

test('permission summary and details: each action names what it would do', () => {
  assert.equal(permissionAction('bash'), 'shell');
  assert.equal(permissionAction('shell'), 'shell');
  assert.equal(permissionAction('task'), 'subagent');
  assert.equal(permissionAction('apply_patch'), 'patch');
  const edit = normalizePermission({
    id: 'per_e', sessionID: 'ses_1', action: 'edit', resources: ['/a.js', '/b.js'],
    metadata: { files: [{ path: '/a.js' }, { path: '/b.js' }], diff: '...' }, save: ['*'],
  });
  assert.equal(edit.summary, '2 files');
  assert.deepEqual(edit.details, ['File: /a.js', 'File: /b.js', 'Changes: a diff is included']);
  const dir = normalizePermission({
    id: 'per_d', sessionID: 'ses_1', action: 'external_directory', resources: ['/etc/nginx/nginx.conf'],
    metadata: { parentDir: '/etc', description: 'Read the system config' },
  });
  assert.equal(dir.summary, 'Read the system config');
  assert.deepEqual(dir.details, ['Directory: /etc', 'Description: Read the system config', '- /etc/nginx/nginx.conf']);
  assert.equal(permissionSummary({ action: 'webfetch', metadata: { url: 'https://example.com/x' }, resources: [] }), 'https://example.com/x');
  assert.equal(permissionSummary({ action: 'websearch', metadata: { query: 'node sqlite' }, resources: [] }), 'node sqlite');
  assert.equal(permissionSummary({ action: 'glob', metadata: { pattern: '**/*.js' }, resources: ['/srv/app'] }), '**/*.js');
  assert.equal(permissionSummary({ action: 'read', metadata: { filePath: '/srv/app/.env' }, resources: [] }), '/srv/app/.env');
  assert.equal(permissionSummary({ action: 'bash', metadata: {}, resources: ['ls -la'] }), 'ls -la');
  assert.equal(permissionSummary({ action: 'question', metadata: {}, resources: [] }), '');
  assert.deepEqual(permissionDetails({ action: 'webfetch', metadata: { url: 'https://example.com/x' }, resources: ['https://example.com/x'] }), ['URL: https://example.com/x']);
  assert.deepEqual(permissionDetails({ action: 'grep', metadata: { pattern: 'TODO', path: 'src' }, resources: [] }), ['Pattern: TODO', 'Path: src']);
});

// ---------- the TUI plugin's state files ----------

test('the shipped TUI plugin: a module opencode 2.4.x accepts (string id and a setup function, plus tui)', async () => {
  // 2.4.x's loader rejects a default export without `setup` ("Invalid V2 TUI plugin module") and never calls it.
  const mod = (await import('../tools/opencode-malkuth/tui.js')).default;
  assert.equal(typeof mod.id, 'string');
  assert.ok(mod.id.length);
  assert.equal(typeof mod.setup, 'function');
  assert.equal(typeof mod.tui, 'function');
  assert.equal(mod.setup, mod.tui);
});

test('pluginSession: fresh and tick-matching reports bind; stale or reused-pid ones do not', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-plugin-'));
  const file = path.join(d, '4242.json');
  const put = (j) => fs.writeFileSync(file, JSON.stringify(j));
  put({ pid: 4242, sessionID: 'ses_1', t: Date.now(), startTicks: 777 });
  assert.equal(pluginSession(4242, 777, d), 'ses_1');
  assert.equal(pluginSession(4242, 888, d), null, 'start ticks of a reused pid');
  assert.equal(pluginSession(4243, 777, d), null, 'no file for another pid');
  put({ pid: 9999, sessionID: 'ses_1', t: Date.now(), startTicks: 777 });
  assert.equal(pluginSession(4242, 777, d), null, 'the file names a different process');
  put({ pid: 4242, sessionID: 'ses_1', t: Date.now() - 60e3, startTicks: 777 });
  const past = new Date(Date.now() - 60e3);
  fs.utimesSync(file, past, past);
  assert.equal(pluginSession(4242, 777, d), null, 'stale heartbeat');
});

test('pluginSidForProc: finds the inner binary’s report from the shim pid scan() keeps', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-plugin-'));
  fs.writeFileSync(path.join(d, '101.json'), JSON.stringify({ pid: 101, sessionID: 'ses_inner', t: Date.now(), startTicks: 6 }));
  const shim = { pid: 100, ppid: 1, startTicks: 5 };
  const inner = { pid: 101, ppid: 100, startTicks: 6 };
  const unrelated = { pid: 102, ppid: 1, startTicks: 7 };
  assert.equal(pluginSidForProc(shim, [shim, inner, unrelated], d), 'ses_inner', 'the binary the shim spawned wrote the file');
  assert.equal(pluginSidForProc(inner, [shim, inner, unrelated], d), 'ses_inner');
  assert.equal(pluginSidForProc(unrelated, [shim, inner, unrelated], d), null, 'not a descendant: no binding');
});

// ---------- asking the service about a folder ----------

const { fakeOpencode } = await import('./fake-opencode.js');
const service = await import('../lib/opencode.js');

test('opencodeModels: a folder\'s list is asked by location (encoded), live, and never replaces the dialog\'s cached one', async () => {
  const oc = fakeOpencode();
  try {
    const dir = '/srv/a b&c#d+e';
    const here = '/api/model?location[directory]=%2Fsrv%2Fa%20b%26c%23d%2Be'; // the folder whole: & # + would cut it short
    assert.equal(service.atLocation('/api/model', dir), here);
    oc.reply('get', '/api/model', { location: { directory: '/home/me' }, data: [{ providerID: 'opencode', modelID: 'muse' }] });
    oc.reply('get', here, { location: { directory: dir }, data: [
      { providerID: 'opencode', modelID: 'muse' },
      { providerID: 'local', modelID: 'proj-only', variants: [{ id: 'fast' }] }, // what the folder's own opencode.json adds
    ] });
    const inFolder = ['opencode/muse', 'local/proj-only', 'local/proj-only#fast'];
    assert.deepEqual(await service.opencodeModels({ ttlMs: 0 }), ['opencode/muse'], 'the dialog\'s: the service\'s home folder');
    assert.deepEqual(await service.opencodeModels({ dir }), inFolder);
    assert.deepEqual(await service.opencodeModels({ dir }), inFolder, 'asked again, not cached');
    assert.deepEqual(await service.opencodeModels(), ['opencode/muse'], 'the dialog\'s, from its cache, not the folder\'s');
    assert.deepEqual(oc.calls().map((a) => a.join(' ')), ['api get /api/model', `api get ${here}`, `api get ${here}`]);

    oc.reply('get', here, null); // the service not answering for the folder
    assert.deepEqual(await service.opencodeModels({ dir }), []);
    assert.deepEqual(await service.opencodeModels(), ['opencode/muse'], 'and the cache is still there');

    oc.clear();
    await service.pendingForms(dir);
    assert.deepEqual(oc.calls().map((a) => a.join(' ')), ['api get /api/form?location[directory]=%2Fsrv%2Fa%20b%26c%23d%2Be']);
  } finally { oc.restore(); }
});

test('pendingPermissions + replyPermission: a folder\'s requests by location, answered with an object body', async () => {
  const oc = fakeOpencode();
  try {
    const dir = '/srv/a b&c#d+e';
    const path = '/api/permission/request?location[directory]=%2Fsrv%2Fa%20b%26c%23d%2Be';
    assert.equal(service.atLocation('/api/permission/request', dir), path);
    oc.reply('get', path, { data: [livePermission, { id: 'bad' }] });
    const got = await service.pendingPermissions(dir, { ttlMs: 0 });
    assert.equal(got.length, 2, 'the raw list; normalize filters the rest');
    assert.deepEqual(oc.calls().map((a) => a.join(' ')), [`api get ${path}`]);

    oc.reply('get', path, null); // the service stops answering: the last answer stands, as for forms
    assert.equal((await service.pendingPermissions(dir, { ttlMs: 2500 })).length, 2);
    assert.equal((await service.pendingPermissions(dir, { ttlMs: 0 })).length, 2);

    oc.clear();
    const replyPath = '/api/session/ses_1/permission/per_1/reply';
    oc.reply('post', replyPath, {});
    await service.replyPermission('ses_1', 'per_1', 'reject', 'Use rm -rf build/dist instead');
    assert.deepEqual(oc.calls().at(-1), ['api', 'post', replyPath, '--data', JSON.stringify({ decision: 'reject', message: 'Use rm -rf build/dist instead' })]);
    await service.replyPermission('ses_1', 'per_1', 'once');
    assert.deepEqual(oc.calls().at(-1), ['api', 'post', replyPath, '--data', JSON.stringify({ decision: 'once' })]);

    oc.clear();
    oc.reply('get', path, { data: [] });
    await service.pendingPermissions(dir, { ttlMs: 0 }); // a reply cleared the cache: the service is asked again
    assert.deepEqual(oc.calls().map((a) => a.join(' ')), [`api get ${path}`]);

    await assert.rejects(service.replyPermission('', 'per_1', 'once'), /no permission request waiting/);
    await assert.rejects(service.replyPermission('ses_1', 'per_1', 'sometimes'), /Choose allow once, always allow, or reject/);
    await assert.rejects(service.replyPermission('ses_1', 'per_1', 'reject', 42), /must be text/);
  } finally { oc.restore(); }
});

test('parseCliModels: one provider/model per line, the rest dropped', () => {
  assert.deepEqual(service.parseCliModels('opencode/muse\n  opencode-go/glm-5.4 \nWarning: x\n\nopencode/muse\nbad#v/x\n'), ['opencode/muse', 'opencode-go/glm-5.4']);
  assert.deepEqual(service.parseCliModels(null), []);
});

test('dialogModels: a service with no models yet, and no list before, falls back to `opencode models`, marked partial and memoized', async () => {
  const oc = fakeOpencode();
  const fresh = await import('../lib/opencode.js?no-cache-yet'); // its own cache, empty
  try {
    oc.reply('get', '/api/model', { data: [] }); // a service still starting
    oc.cliModels('opencode/muse\nopencode-go/glm-5.4\n');
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: ['opencode/muse', 'opencode-go/glm-5.4'], partial: true });
    oc.clear();
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: ['opencode/muse', 'opencode-go/glm-5.4'], partial: true }, 'the service still has none: the minute\'s memo answers');
    assert.ok(!oc.calls().some((c) => c[0] === 'models'), 'the CLI was not spawned again');
    const dir = '/srv/p';
    oc.reply('get', fresh.atLocation('/api/model', dir), { data: [] });
    assert.deepEqual(await fresh.opencodeModels({ dir }), [], 'launch checks against the service alone');
    oc.reply('get', '/api/model', { data: [{ providerID: 'opencode', modelID: 'muse', variants: [{ id: 'high' }] }] });
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: ['opencode/muse', 'opencode/muse#high'], partial: false }, 'the service\'s list once it has one');
  } finally { oc.restore(); }
});

test('dialogModels: a service with no models now keeps the last list it gave, variants and all, without asking the CLI', async () => {
  const oc = fakeOpencode();
  const fresh = await import('../lib/opencode.js?stale-cache');
  try {
    oc.reply('get', '/api/model', { data: [{ providerID: 'opencode', modelID: 'muse', variants: [{ id: 'high' }] }] });
    await fresh.dialogModels({ ttlMs: 0 });
    oc.clear();
    oc.reply('get', '/api/model', { data: [] }); // restarted, still starting
    oc.cliModels('opencode/muse\n');
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: ['opencode/muse', 'opencode/muse#high'], partial: false });
    assert.ok(!oc.calls().some((c) => c[0] === 'models'), 'the CLI was not asked');
  } finally { oc.restore(); }
});

test('dialogModels: the CLI fallback gets only the time the service left, not a second timeout', async () => {
  const oc = fakeOpencode();
  const fresh = await import('../lib/opencode.js?deadline');
  try {
    oc.cliModels('opencode/muse\n');
    // the service has no reply: the fake fails at once, so nearly all of the budget is left for the CLI
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0, timeoutMs: 5000 }), { models: ['opencode/muse'], partial: true });
    oc.clear();
    // a budget already spent by the time the service answers: the CLI isn't asked at all
    // (cliTtlMs 0: without it the first call's memo would answer before the budget is reached)
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0, timeoutMs: 1, cliTtlMs: 0 }), { models: [], partial: false });
    assert.ok(!oc.calls().some((c) => c[0] === 'models'), 'no time left: the CLI was not asked');
  } finally { oc.restore(); }
});

test('dialogModels: a failing `opencode models` is not cached, so the next ask retries it', async () => {
  const oc = fakeOpencode();
  const fresh = await import('../lib/opencode.js?cli-failure');
  try {
    // no reply set for `models`: it fails, as the CLI does when its service isn't answering
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: [], partial: false });
    oc.clear();
    oc.cliModels('opencode/muse\n');
    assert.deepEqual(await fresh.dialogModels({ ttlMs: 0 }), { models: ['opencode/muse'], partial: true });
    assert.equal(oc.calls().filter((c) => c[0] === 'models').length, 1, 'the retry ran the CLI once');
  } finally { oc.restore(); }
});

test('a --prompt not in, on a model the service no longer offers in its folder: the activity says which', async () => {
  const oc = fakeOpencode();
  try {
    const dir = '/srv/stuck';
    oc.reply('get', service.atLocation('/api/model', dir), { data: [{ providerID: 'opencode', modelID: 'muse-ember-1.1-free' }] });
    const tr = stuckTui({ directory: dir, model: JSON.stringify({ id: 'muse-ember-1.1-free', providerID: 'opencode-go' }) });
    assert.equal(tr.snapshot(T + 25e3).activity, 'Its first prompt hasn\'t gone in: see its terminal', 'until the service has answered');
    let s;
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 25));
      s = tr.snapshot(T + 26e3);
      if (s.activity.startsWith('opencode')) break;
    }
    assert.equal(s.state, 'blocked');
    assert.equal(s.activity, 'opencode doesn\'t offer opencode-go/muse-ember-1.1-free: pick another model in its terminal');
    assert.equal(oc.calls().length, 1, 'asked once, not on every snapshot');

    const fine = stuckTui({ directory: dir, model: JSON.stringify({ id: 'muse-ember-1.1-free', providerID: 'opencode' }) });
    assert.equal(fine.snapshot(T + 26e3).activity, 'Its first prompt hasn\'t gone in: see its terminal', 'offered: the reason is elsewhere');
  } finally { oc.restore(); }
});
