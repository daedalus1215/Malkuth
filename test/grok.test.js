import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { slugOf, unslug, interactiveArgs, openTranscript, scan, hideIde, grokBin, grokReady, _test } from '../lib/grok.js';

test('slugOf: Cursor names a project folder after its path', () => {
  assert.equal(slugOf('/Users/larry.adams/Projects/home'), 'Users-larry-adams-Projects-home');
  // a leading dot on a folder is dropped, not turned into a dash: `.claude` is `claude`
  assert.equal(
    slugOf('/Users/larry.adams/Projects/Malkuth/.claude/worktrees/model-catalogs-20'),
    'Users-larry-adams-Projects-Malkuth-claude-worktrees-model-catalogs-20',
  );
});

test('unslug: walks the real filesystem, keeping dashes that belong to a folder name', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-unslug-'));
  const proj = path.join(home, 'Projects-home');
  fs.mkdirSync(proj);
  // unslug always starts at /, so feed it a slug of a path that exists
  const slug = slugOf(proj);
  assert.equal(unslug(slug), proj);
  fs.rmSync(home, { recursive: true, force: true });
});

test('unslug: a Cursor slug for a dotfolder finds the real .claude path', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-unslug-dot-'));
  const proj = path.join(home, '.claude', 'worktrees', 'model-catalogs-20');
  fs.mkdirSync(proj, { recursive: true });
  assert.equal(unslug(slugOf(proj)), proj);
  // Cursor's own folder name drops the leading dot: `.claude` is `claude`, not `-claude`
  const cursorSlug = slugOf(proj).replace(/--+/g, '-');
  assert.equal(unslug(cursorSlug), proj);
  fs.rmSync(home, { recursive: true, force: true });
});

test('interactiveArgs: a Cursor CLI session, not a worker or a print run', () => {
  assert.deepEqual(interactiveArgs(['cursor-agent', '--model', 'grok-4.7', 'fix it']), ['--model', 'grok-4.7', 'fix it']);
  assert.deepEqual(interactiveArgs(['/Users/me/.local/bin/cursor-agent', '--resume', 'abc']), ['--resume', 'abc']);
  assert.equal(interactiveArgs(['cursor-agent', 'worker', 'start']), null);
  assert.equal(interactiveArgs(['cursor-agent', '-p', 'hi']), null);
  assert.equal(interactiveArgs(['agent', 'do a thing']), null, 'bare agent is too common a name');
  assert.deepEqual(
    interactiveArgs(['node', '/opt/cursor-agent/index.js', '--resume', 'abc']),
    ['--resume', 'abc'],
  );
  assert.equal(interactiveArgs(['node', '-e', 'import cursor-agent']), null);
  // macOS `ps` splits Cursor's Application Support path on the space
  assert.deepEqual(
    interactiveArgs(['/Users/me/Library/Application', 'Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/bin/cursor-agent', '--trust', '--model', 'grok-4.7']),
    ['--trust', '--model', 'grok-4.7'],
  );
  assert.equal(
    interactiveArgs(['/Users/me/Library/Application', 'Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/bin/cursor-agent', '--endpoint', 'https://api2.cursor.sh', 'worker', 'start']),
    null,
  );
  assert.equal(
    interactiveArgs(['/Users/me/Library/Application', 'Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/share/cursor-agent/versions/2026.12.15-99da7c2/node', '/Users/me/Library/Application', 'Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/share/cursor-agent/versions/2026.12.15-99da7c2/index.js', 'worker-server']),
    null,
    'the CLI child worker-server is not a second agent',
  );
});

test('the feed reads a Cursor transcript: prompt, tool, reply, turn end', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-'));
  const id = '76efe811-e44a-483b-b042-c030385930b9';
  const file = path.join(dir, `${id}.jsonl`);
  const rows = [
    { role: 'user', message: { content: [{ type: 'text', text: '<timestamp>Tuesday, Dec 22, 2026, 9:22 PM (UTC-5)</timestamp>\n<user_query>\nLook at Malkuth\n</user_query>' }] } },
    { role: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { path: '/Users/larry.adams/Projects/Malkuth/README.md' } }] } },
    { role: 'assistant', message: { content: [{ type: 'text', text: 'Malkuth is the map.' }] } },
    { type: 'turn_ended', status: 'success' },
  ];
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const tr = openTranscript(file);
  const kinds = tr.feed.since(0).map((e) => e.kind);
  assert.deepEqual(kinds, ['user', 'tool', 'assistant']);
  assert.equal(tr.feed.since(0)[0].text, 'Look at Malkuth');
  const snap = tr.snapshot(Date.now());
  assert.equal(snap.state, 'idle');
  assert.equal(snap.lastPrompt, 'Look at Malkuth');
  assert.ok(tr.feed.since(0).every((e) => e.t != null), 'day view needs a time on every event');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('userText: strips the chat wrapper Cursor puts round a prompt', () => {
  assert.equal(_test.userText('<timestamp>x</timestamp>\n<user_query>\nhello\n</user_query>'), 'hello');
});

test('versionKey: Cursor CLI versions sort by date', () => {
  assert.ok(_test.versionKey('2026.12.15-99da7c2') > _test.versionKey('2026.01.28-fd13201'));
});

test('grokBin: MALKUTH_GROK_BIN wins, and grokReady reads its status', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-bin-'));
  const bin = path.join(dir, 'cursor-agent');
  fs.writeFileSync(bin, '#!/bin/sh\nif [ "$1" = "--version" ]; then echo 2026.12.15-test; exit 0; fi\nif [ "$1" = "status" ]; then echo "Not logged in"; exit 0; fi\nexit 0\n');
  fs.chmodSync(bin, 0o755);
  const prevBin = process.env.MALKUTH_GROK_BIN;
  const prevKey = process.env.CURSOR_API_KEY;
  process.env.MALKUTH_GROK_BIN = bin;
  delete process.env.CURSOR_API_KEY;
  _test.reset();
  try {
    assert.equal(grokBin(), bin);
    const ready = grokReady();
    assert.equal(ready.ok, false);
    assert.match(ready.error, /not logged in/);
    assert.match(ready.error, /login/);
  } finally {
    if (prevBin == null) delete process.env.MALKUTH_GROK_BIN; else process.env.MALKUTH_GROK_BIN = prevBin;
    if (prevKey == null) delete process.env.CURSOR_API_KEY; else process.env.CURSOR_API_KEY = prevKey;
    _test.reset();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('hideIde: an IDE chat leaves the map until that transcript writes again', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-hide-'));
  const cwd = path.join(tmp, 'work');
  fs.mkdirSync(cwd);
  const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const slug = slugOf(cwd);
  const file = path.join(tmp, 'projects', slug, 'agent-transcripts', id, `${id}.jsonl`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nhello\n</user_query>' }] } })}\n`);
  const prevProjects = process.env.MALKUTH_CURSOR_PROJECTS;
  const prevState = process.env.XDG_STATE_HOME;
  process.env.MALKUTH_CURSOR_PROJECTS = path.join(tmp, 'projects');
  process.env.XDG_STATE_HOME = path.join(tmp, 'state');
  _test.reset();
  const procs = [{ pid: 9, comm: 'Cursor', argv: ['/Applications/Cursor.app/Contents/MacOS/Cursor'], startedAt: 1 }];
  try {
    assert.equal(scan(Date.now(), procs).some((tr) => tr.sessionId === id), true);
    hideIde(id, fs.statSync(file).mtimeMs);
    assert.equal(scan(Date.now(), procs).some((tr) => tr.sessionId === id), false);
    fs.appendFileSync(file, `${JSON.stringify({ role: 'assistant', message: { content: [{ type: 'text', text: 'hi' }] } })}\n`);
    const later = Date.now() + 1000;
    fs.utimesSync(file, later / 1000, later / 1000);
    assert.equal(scan(later, procs).some((tr) => tr.sessionId === id), true);
  } finally {
    if (prevProjects == null) delete process.env.MALKUTH_CURSOR_PROJECTS; else process.env.MALKUTH_CURSOR_PROJECTS = prevProjects;
    if (prevState == null) delete process.env.XDG_STATE_HOME; else process.env.XDG_STATE_HOME = prevState;
    _test.reset();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
