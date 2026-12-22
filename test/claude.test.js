import test from 'node:test';
import assert from 'node:assert/strict';
import { homeFolder, interactiveArgs, _test } from '../lib/claude.js';

const file = '/h/.claude/projects/-home-me-Projects/0f.jsonl';

test('homeFolder: the folder the session started in, not where the agent cd-ed to', () => {
  assert.equal(homeFolder(file, ['/home/me/Projects', '/home/me/Projects/malkuth']), '/home/me/Projects');
  assert.equal(homeFolder(file, ['/home/me/Projects/malkuth', '/home/me/Projects']), '/home/me/Projects');
});

test('homeFolder: recovers the launch folder as a parent when only later folders were read', () => {
  assert.equal(homeFolder(file, ['/home/me/Projects/malkuth/lib']), '/home/me/Projects');
});

test('homeFolder: falls back to the first folder seen', () => {
  assert.equal(homeFolder(file, ['/elsewhere', '/other']), '/elsewhere');
  assert.equal(homeFolder(file, []), null);
});

test('interactiveArgs: interactive sessions, however claude was installed', () => {
  assert.deepEqual(interactiveArgs(['claude']), []);
  assert.deepEqual(interactiveArgs(['/home/me/.local/bin/claude', '--model', 'haiku', '-n', 'demo', 'fix the tests']),
    ['--model', 'haiku', '-n', 'demo', 'fix the tests']);
  assert.deepEqual(interactiveArgs(['node', '/usr/lib/node_modules/@anthropic-ai/claude-code/cli.js', '--resume']), ['--resume']);
  assert.deepEqual(interactiveArgs(['claude', 'update the README']), ['update the README'], 'a prompt is not a subcommand');
});

test('interactiveArgs: not sessions: subcommands, headless runs, SDK use, other programs', () => {
  for (const argv of [
    ['claude', 'mcp', 'serve'], ['claude', 'doctor'], ['claude', 'update'],
    ['claude', '-p', 'hi'], ['claude', '--print', 'hi'], ['claude', '--output-format=stream-json', '--verbose'],
    ['claude', '--input-format', 'stream-json'], ['claude', '--version'],
    ['claude-desktop'], ['node', 'server.js'], ['vim', 'claude'], [],
  ]) assert.equal(interactiveArgs(argv), null, argv.join(' '));
});

test('unregistered: a Claude process with no registry entry shows as starting, under the id it will keep', () => {
  const procs = [
    { pid: 990001, ppid: 1, argv: ['claude', '-n', 'demo', '--model', 'haiku'], startTicks: 10 },
    { pid: 990002, ppid: 990001, argv: ['claude', '--ripgrep', 'x'], startTicks: 11 }, // a helper it started
    { pid: 990003, ppid: 1, argv: ['claude', '-p', 'hi'], startTicks: 12 },
    { pid: 990004, ppid: 1, argv: ['claude'], startTicks: 13 }, // registered: the normal tracker has it
  ];
  const [one, ...rest] = _test.unregistered(procs, new Set([990004]));
  assert.equal(rest.length, 0);
  const s = one.snapshot();
  assert.equal(s.id, 'claude:990001');
  assert.equal(s.pending, true);
  assert.equal(s.name, 'demo');
  assert.equal(s.model, 'haiku');
  assert.equal(s.sessionId, null, 'nothing for malkuth to remember until it registers');
  assert.equal(s.activity, 'Starting…');

  const [again] = _test.unregistered(procs, new Set([990004]));
  assert.equal(again, one, 'the same tracker from scan to scan, so its feed is stable');
  const [reused] = _test.unregistered([{ ...procs[0], startTicks: 99 }], new Set());
  assert.notEqual(reused, one, 'a reused pid is a new process');
  assert.deepEqual(_test.unregistered(procs, new Set([990001, 990004])), [], 'gone once it registers');
});

test('the feed carries where a fork would cut: a turn\'s message id, a prompt\'s uuid', () => {
  const T = new _test.ClaudeTracker(1);
  T.ingest({ type: 'user', uuid: 'u1', timestamp: '2026-11-21T12:00:00.000Z', message: { content: 'do it' } });
  T.ingest({ type: 'assistant', uuid: 'a1', timestamp: '2026-11-21T12:00:01.000Z', message: { id: 'm1', content: [{ type: 'text', text: 'on it' }] } });
  T.ingest({ type: 'assistant', uuid: 'a2', timestamp: '2026-11-21T12:00:02.000Z', message: { id: 'm1', content: [{ type: 'tool_use', id: 't1', name: 'Read', input: {} }] } });
  T.ingest({ type: 'user', uuid: 'u2', timestamp: '2026-11-21T12:00:03.000Z', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'here' }] } });
  const events = T.feed.since(0);
  const at = (kind) => events.filter((e) => e.kind === kind).map((e) => e.msg);
  assert.deepEqual(at('user'), ['u1'], 'a prompt cuts at its own record');
  assert.deepEqual(at('assistant'), ['m1'], 'a turn cuts before the whole turn');
  assert.deepEqual(at('tool'), ['m1'], 'a tool call belongs to its turn');
  assert.deepEqual(at('result'), ['m1'], 'its answer belongs to the turn that asked');
});

test('background jobs: a backgrounded command runs till its notification says it finished; one from before this process is dropped', () => {
  const T = new _test.ClaudeTracker(1);
  const at = (s) => new Date(Date.UTC(2026, 10, 21, 12, 0, s)).toISOString();
  const ask = (id, s, desc) => ({ type: 'assistant', timestamp: at(s), message: { content: [{ type: 'tool_use', id, name: 'Bash', input: { command: 'x', description: desc, run_in_background: true } }] } });
  const got = (id, s, bg) => ({ type: 'user', timestamp: at(s), message: { content: [{ type: 'tool_result', tool_use_id: id, content: `Command running in background with ID: ${bg}. Output is being written to: /x` }] } });
  for (const o of [ask('t1', 1, 'Render'), got('t1', 2, 'b1'), ask('t2', 3, 'Watch'), got('t2', 4, 'b2'),
    { type: 'user', timestamp: at(5), message: { content: [{ type: 'tool_use', id: 'x' }] } }]) T.ingest(o);
  const start = Date.parse(at(0));
  assert.deepEqual(T.background(start).map((j) => [j.id, j.description]), [['b1', 'Render'], ['b2', 'Watch']]);
  T.ingest({ type: 'queue-operation', operation: 'enqueue', content: '<task-notification>\n<task-id>b1</task-id>\n<tool-use-id>t1</tool-use-id>\n<status>completed</status>\n</task-notification>' });
  assert.deepEqual(T.background(start).map((j) => j.id), ['b2']);
  T.ingest({ type: 'attachment', attachment: { type: 'queued_command', prompt: '<task-notification>\n<task-id>b2</task-id>\n<status>killed</status>' } });
  assert.deepEqual(T.background(start), []);
  // a command that finished at once (no background ID) never shows; one from before a restart neither
  T.ingest(ask('t3', 6, 'Quick'));
  T.ingest({ type: 'user', timestamp: at(7), message: { content: [{ type: 'tool_result', tool_use_id: 't3', content: 'done' }] } });
  T.ingest(ask('t4', 8, 'Old')); T.ingest(got('t4', 9, 'b4'));
  assert.deepEqual(T.background(start), [{ id: 'b4', description: 'Old', since: Date.parse(at(8)) }]);
  assert.deepEqual(T.background(Date.parse(at(60))), []);
});

test('tokens used: new input, cache writes and output, each reply counted once however many records it comes in', () => {
  const T = new _test.ClaudeTracker(1);
  const reply = (id, u, content = [{ type: 'text', text: 'hi' }]) => ({ type: 'assistant', message: { id, model: 'claude-x', content, usage: u } });
  // one reply in two records (a block each), its output growing as it streams; then a second reply
  T.ingest(reply('m1', { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 5000, output_tokens: 3 }));
  T.ingest(reply('m1', { input_tokens: 10, cache_creation_input_tokens: 1000, cache_read_input_tokens: 5000, output_tokens: 40 }, [{ type: 'tool_use', id: 't', name: 'Read', input: {} }]));
  assert.equal(T.d.used, 1050, 'counted once, with its output as it ended; the cache read left out');
  T.ingest(reply('m2', { input_tokens: 5, cache_creation_input_tokens: 200, cache_read_input_tokens: 6000, output_tokens: 100 }));
  assert.equal(T.d.used, 1355);
  assert.equal(T.d.ctx, 6205, '(the context, as before: the last reply\'s whole prompt)');
  T.ingest(reply(undefined, { input_tokens: 1, output_tokens: 2 }));
  assert.equal(T.d.used, 1358, 'a reply with no id is counted as it comes');
});

test("tokens used: a huge transcript's start, which the tail doesn't parse, still counts", async () => {
  const { JsonlTail } = await import('../lib/tail.js');
  const os = await import('node:os');
  const fsx = await import('node:fs');
  const dir = fsx.mkdtempSync(`${os.tmpdir()}/malkuth-tokens-`);
  const file = `${dir}/s.jsonl`;
  const rec = (i, out) => JSON.stringify({ type: 'assistant', message: { id: `m${i}`, content: [{ type: 'text', text: 'x'.repeat(50) }], usage: { input_tokens: 1, cache_creation_input_tokens: 10, cache_read_input_tokens: 999, output_tokens: out } } });
  // forty replies, the twentieth in two records (as it streamed), so one may well fall either side of where the tail starts
  const lines = [];
  for (let i = 0; i < 40; i++) { if (i === 20) lines.push(rec(i, 1)); lines.push(rec(i, 5)); }
  fsx.writeFileSync(file, lines.join('\n') + '\n');
  for (const maxInitial of [1 << 30, 2000, 300]) {
    const T = new _test.ClaudeTracker(1);
    T.file = file;
    T.tail = new JsonlTail(file, { maxInitial });
    T.poll(0);
    assert.equal(T.d.used, 40 * 16, `the whole of it, the tail starting ${maxInitial} bytes from the end`);
  }
  fsx.rmSync(dir, { recursive: true });
});
