import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { slugOf, unslug, interactiveArgs, openTranscript, scan, hideIde, grokBin, grokReady, resolveCut, cutTranscript, _test } from '../lib/grok.js';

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

// A two-turn transcript, one line per record, each line's byte offset worked out as it is written.
function twoTurns(dir) {
  const id = 'bbbbefe8-144a-483b-b042-c030385930b9';
  const file = path.join(dir, `${id}.jsonl`);
  const rows = [
    { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nfirst\n</user_query>' }] } },
    { role: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { path: '/w/a.txt' } }] } },
    { role: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } },
    { type: 'turn_ended', status: 'success' },
    { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nsecond\n</user_query>' }] } },
    { role: 'assistant', message: { content: [{ type: 'text', text: 'again' }] } },
    { type: 'turn_ended', status: 'success' },
  ];
  const offsets = [];
  let pos = 0;
  for (const r of rows) {
    offsets.push(pos);
    pos += Buffer.byteLength(JSON.stringify(r), 'utf8') + 1;
  }
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  return { id, file, rows, offsets };
}

test('a feed event names its message by the turn\'s byte offset, not its own line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-msg-'));
  try {
    const { file, offsets } = twoTurns(dir);
    const tr = openTranscript(file);
    const evs = tr.feed.since(0);
    const kinds = evs.map((e) => e.kind);
    assert.deepEqual(kinds, ['user', 'tool', 'assistant', 'user', 'assistant']);
    // Every event of a turn carries the offset of the turn's user line: a cut at any of them drops the whole turn.
    for (const [i, e] of evs.entries()) {
      const turn = i < 3 ? 0 : 1;
      assert.equal(e.msg, String(offsets[turn === 0 ? 0 : 4]), `event ${i} (${e.kind})`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a textless user line does not move the turn\'s cut point', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-turnat-'));
  try {
    const rows = [
      { role: 'user', message: { content: [{ type: 'text', text: '<user_query>\nfirst\n</user_query>' }] } },
      { role: 'assistant', message: { content: [{ type: 'tool_use', name: 'Read', input: { path: '/w/a.txt' } }] } },
      { role: 'user', message: { content: [] } }, // no text: not a prompt, and it must not re-anchor the turn
      { role: 'assistant', message: { content: [{ type: 'text', text: 'done' }] } },
    ];
    const offsets = [];
    let pos = 0;
    for (const r of rows) {
      offsets.push(pos);
      pos += Buffer.byteLength(JSON.stringify(r), 'utf8') + 1;
    }
    const file = path.join(dir, 'x.jsonl');
    fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    const evs = openTranscript(file).feed.since(0);
    assert.deepEqual(evs.map((e) => e.kind), ['user', 'tool', 'assistant'], 'the textless line pushes nothing');
    assert.equal(evs[2].msg, String(offsets[0]), 'the turn\'s assistant message still cuts at the turn\'s prompt');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('resolveCut: a message is named by the byte offset of its line', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-cut-'));
  try {
    const { file, offsets } = twoTurns(dir);
    assert.equal(resolveCut(file, ' 0 '), 0, 'the first line: trimmed, and the file\'s beginning');
    assert.equal(resolveCut(file, String(offsets[4])), offsets[4]);
    assert.equal(resolveCut(file, String(offsets[6])), offsets[6], 'the last line');
    // Mid-line, past the end, and not a number: the message is gone, or the transcript moved on.
    assert.throws(() => resolveCut(file, String(offsets[4] + 1)), /isn't in its transcript/);
    assert.throws(() => resolveCut(file, String(fs.statSync(file).size + 1)), /isn't in its transcript/);
    assert.throws(() => resolveCut(file, 'msg_cut'), /isn't in its transcript/);
    assert.throws(() => resolveCut(file, ''), /isn't in its transcript/);
    assert.throws(() => resolveCut(file, null), /isn't in its transcript/);
    assert.throws(() => resolveCut(path.join(dir, 'gone.jsonl'), '0'), /transcript is gone/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cutTranscript: cuts in place, the head kept whole and the tail gone', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-grok-cutdo-'));
  try {
    const { file, offsets } = twoTurns(dir);
    const before = fs.readFileSync(file, 'utf8');

    assert.equal(cutTranscript(file, String(offsets[4])), offsets[4]);
    assert.equal(fs.readFileSync(file, 'utf8'), before.slice(0, offsets[4]), 'everything before the cut, nothing after');
    assert.ok(fs.readFileSync(file, 'utf8').endsWith('\n'), 'the last kept line keeps its newline');

    fs.writeFileSync(file, before);
    cutTranscript(file, '0');
    assert.equal(fs.readFileSync(file, 'utf8'), '', 'cutting before the first message empties the transcript');

    fs.writeFileSync(file, before);
    cutTranscript(file, String(offsets[6]));
    assert.equal(fs.readFileSync(file, 'utf8'), before.slice(0, offsets[6]), 'a cut at the last line keeps every line before it');

    assert.deepEqual(fs.readdirSync(dir), [path.basename(file)], 'no temp file is left behind');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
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
