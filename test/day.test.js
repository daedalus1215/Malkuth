import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// A fake home and state dir, set before lib/ is loaded (it reads them at import).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-day-'));
process.env.HOME = path.join(tmp, 'home');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
process.env.XDG_DATA_HOME = path.join(tmp, 'data'); // (opencode's database lives there)
fs.mkdirSync(process.env.HOME, { recursive: true });
const day = await import('../lib/day.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const MIN = 60e3;

test('bounds and nextWorkday: local calendar days, huddles skip the weekend', () => {
  const [start, end] = day.bounds('2026-11-06');
  assert.equal(day.dateKey(start), '2026-11-06');
  assert.equal(day.dateKey(end), '2026-11-07');
  assert.throws(() => day.bounds('2026-02-31'));
  assert.throws(() => day.bounds('yesterday'));
  assert.equal(day.nextWorkday('2026-11-06'), '2026-11-09', 'Friday → Monday');
  assert.equal(day.nextWorkday('2026-11-08'), '2026-11-09', 'Sunday → Monday');
  assert.equal(day.nextWorkday('2026-11-02'), '2026-11-03');
});

test('digestSession: turns, git/GitHub actions, links, and working time without waits', () => {
  const t0 = day.bounds('2026-11-06')[0] + 9 * 60 * MIN;
  const pr = 'https://github.com/o/r/pull/7';
  const s = day.digestSession([
    { kind: 'user', t: t0, text: 'fix the\nlogin bug' },
    { kind: 'tool', t: t0 + 1 * MIN, id: 'a', name: 'Bash', cat: 'shell', summary: 'git commit -m "Fix login"' },
    { kind: 'result', t: t0 + 2 * MIN, ref: 'a', text: `created ${pr}` },
    { kind: 'assistant', t: t0 + 3 * MIN, text: `Fixed it, ${pr}` },
    // 57 minutes later you ask for more: that wait isn't the agent working
    { kind: 'user', t: t0 + 60 * MIN, text: 'now the tests' },
    { kind: 'tool', t: t0 + 61 * MIN, id: 'b', name: 'Bash', cat: 'shell', summary: 'npm test' },
    // a permission prompt sat for 20 minutes: not counted either
    { kind: 'result', t: t0 + 81 * MIN, ref: 'b', text: 'ok' },
    { kind: 'assistant', t: t0 + 82 * MIN, text: 'All green.' },
  ]);
  assert.equal(s.activeMs, 5 * MIN);
  assert.equal(s.first, t0);
  assert.equal(s.last, t0 + 82 * MIN);
  assert.deepEqual(s.turns.map((x) => [x.prompt, x.reply]), [['fix the login bug', `Fixed it, ${pr}`], ['now the tests', 'All green.']]);
  assert.deepEqual(s.tools, { shell: 2 });
  assert.deepEqual(s.actions.map((a) => a.text), ['git commit -m "Fix login"']);
  assert.deepEqual(s.links, [pr]);
});

test('digestSession: each turn keeps the tool category it used most (the park stall for it)', () => {
  const t0 = day.bounds('2026-11-06')[0] + 9 * 60 * MIN;
  const tool = (t, cat) => ({ kind: 'tool', t, id: String(t), name: cat, cat });
  const s = day.digestSession([
    { kind: 'user', t: t0, text: 'look around' },
    tool(t0 + 1, 'read'), tool(t0 + 2, 'read'), tool(t0 + 3, 'edit'),
    { kind: 'assistant', t: t0 + 4, text: 'Read it.' },
    { kind: 'user', t: t0 + 10, text: 'tie' },
    tool(t0 + 11, 'shell'), tool(t0 + 12, 'edit'),
    { kind: 'assistant', t: t0 + 13, text: 'Edited.' },
    { kind: 'user', t: t0 + 20, text: 'just talk' },
    { kind: 'assistant', t: t0 + 21, text: 'Sure.' },
  ]);
  assert.deepEqual(s.turns.map((x) => x.tool), ['read', 'edit', undefined]);
  assert.equal(day.mainTool({ ask: 3, plan: 3 }), 'plan');
  assert.equal(day.mainTool({}), null);
});

test('digestSession: a turn carried over from the day before; a day with no messages is nothing', () => {
  const t0 = day.bounds('2026-11-06')[0] + 30 * MIN;
  const s = day.digestSession([{ kind: 'tool', t: t0, id: 'x', cat: 'read' }, { kind: 'assistant', t: t0 + MIN, text: 'Done.' }]);
  assert.deepEqual(s.turns, [{ t: t0 + MIN, prompt: null, reply: 'Done.' }]);
  assert.equal(day.digestSession([{ kind: 'tool', t: t0, id: 'x', cat: 'read' }]), null);
});

test('digestSession: a stored prompt keeps 4000 characters; the digest prints 600', () => {
  const t0 = day.bounds('2026-11-06')[0] + 9 * 60 * MIN;
  const long = 'x'.repeat(5000);
  const s = day.digestSession([
    { kind: 'user', t: t0, text: long },
    { kind: 'assistant', t: t0 + MIN, text: 'y'.repeat(5000) },
  ]);
  assert.equal(day.PROMPT_CHARS, 4000);
  assert.equal(s.turns[0].prompt, `${'x'.repeat(3999)}…`);
  assert.equal(s.turns[0].reply, `${'y'.repeat(799)}…`);
  const md = day.digestMarkdown({ date: '2026-11-06', idleGapMs: day.IDLE_GAP_MS, totals: { sessions: 1, projects: 1, agentMs: MIN, wallMs: MIN }, projects: [{ project: 'demo', cwd: '/work/demo', sessions: ['claude:s1'], agentMs: MIN, wallMs: MIN, first: t0, last: t0 + MIN }], sessions: [{ key: 'claude:s1', harness: 'claude', sessionId: 's1', cwd: '/work/demo', project: 'demo', first: t0, last: t0 + MIN, activeMs: MIN, turns: s.turns }] });
  assert.match(md, /"x{599}…"/, 'the digest still prints 600');
  assert.ok(!md.includes('x'.repeat(601)));
});

test('summarizeDay: agent time adds agents up, wall time counts overlap once', () => {
  const h = (n) => n * 60 * MIN;
  const mk = (key, cwd, spans) => ({ key, cwd, project: path.basename(cwd), first: spans[0][0], last: spans[spans.length - 1][1], activeMs: day.spanMs(spans), spans, turns: [{ prompt: 'x' }] });
  const d = day.summarizeDay('2026-11-06', [
    mk('claude:a', '/p/web', [[h(9), h(10)]]),
    mk('claude:b', '/p/web', [[h(9.5), h(11)]]), // in parallel with a for half an hour
    mk('omp:c', '/p/api', [[h(13), h(13.5)]]),
  ]);
  const web = d.projects.find((p) => p.project === 'web');
  assert.equal(web.agentMs, h(2.5));
  assert.equal(web.wallMs, h(2));
  assert.equal(web.prompts, 2);
  assert.deepEqual(d.totals, { sessions: 3, projects: 2, agentMs: h(3), wallMs: h(2.5) });
  assert.equal(d.projects[0].project, 'web', 'busiest project first');
});

test('readDay reads Claude logs, saveDay keeps them, and a deleted log stays in its day', () => {
  const today = day.dateKey();
  const t0 = Math.max(day.bounds(today)[0], Date.now() - 3 * MIN);
  const dir = path.join(process.env.HOME, '.claude/projects/-work-demo');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, '11111111-2222-3333-4444-555555555555.jsonl');
  const line = (o, dt) => JSON.stringify({ cwd: '/work/demo', gitBranch: 'main', timestamp: new Date(t0 + dt).toISOString(), ...o });
  fs.writeFileSync(file, [
    line({ type: 'user', message: { role: 'user', content: 'add a health check endpoint' } }, 0),
    line({ type: 'assistant', message: { model: 'claude-test', content: [{ type: 'text', text: 'Added GET /health.' }] } }, MIN),
  ].join('\n') + '\n');

  const d = day.readDay(today);
  assert.equal(d.sessions.length, 1);
  const [s] = d.sessions;
  assert.equal(s.key, 'claude:11111111-2222-3333-4444-555555555555');
  assert.equal(s.cwd, '/work/demo');
  assert.equal(s.project, 'demo');
  assert.equal(s.activeMs, MIN);
  assert.equal(s.turns[0].prompt, 'add a health check endpoint');
  assert.equal(s.outcome, 'finished', '§11: the day session carries how it ended');

  const files = day.saveDay(d);
  const md = fs.readFileSync(files.md, 'utf8');
  assert.match(md, /^# What the agents did on /);
  assert.match(md, /## demo \(\/work\/demo\)/);
  assert.match(md, /"add a health check endpoint"\n {2}→ Added GET \/health\./);
  assert.match(day.notesPrompt(today, files.md), /digest of what my coding agents did/);

  fs.rmSync(file);
  const again = day.readDay(today);
  assert.equal(again.sessions.length, 1, 'kept after its log is gone');
  assert.equal(again.sessions[0].kept, true);
  assert.equal(again.sessions[0].outcome, 'finished', 'and its outcome with it (§11)');
  assert.equal(again.totals.agentMs, MIN);
});

test('readDay §11: a session whose last reply trails a question ended asked, question and all', () => {
  const today = day.dateKey();
  const t0 = Math.max(day.bounds(today)[0], Date.now() - 3 * MIN);
  const dir = path.join(process.env.HOME, '.claude/projects/-work-ask');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, '99999999-8888-7777-6666-555555555555.jsonl');
  const line = (o, dt) => JSON.stringify({ cwd: '/work/ask', timestamp: new Date(t0 + dt).toISOString(), ...o });
  fs.writeFileSync(file, [
    line({ type: 'user', message: { role: 'user', content: 'add a health check' } }, 0),
    line({ type: 'assistant', message: { model: 'claude-test', content: [{ type: 'text', text: 'Which port should the health check use?' }] } }, MIN),
  ].join('\n') + '\n');
  const s = day.readDay(today).sessions.find((x) => x.key === 'claude:99999999-8888-7777-6666-555555555555');
  assert.equal(s.outcome, 'asked');
  assert.match(s.question, /Which port should the health check use\?/);
  fs.rmSync(file);
});

test('weekDates: Monday to Sunday around any day', () => {
  const week = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08'];
  assert.deepEqual(day.weekDates('2026-11-08'), week, 'from a Sunday');
  assert.deepEqual(day.weekDates('2026-11-02'), week, 'from a Monday');
  assert.equal(day.weekDates('2026-11-09')[0], '2026-11-09');
  assert.deepEqual(day.weekDates('2026-12-31').slice(-3), ['2027-01-01', '2027-01-02', '2027-01-03'], 'across a year end');
});

test('readWeek: one log read once, a session past midnight split into both days, later days left empty', () => {
  const dir = path.join(process.env.HOME, '.claude/projects/-work-night');
  fs.mkdirSync(dir, { recursive: true });
  const at = (date, hh, mm) => new Date(`${date}T${hh}:${mm}:00`).toISOString(); // local time
  const line = (o, t) => JSON.stringify({ cwd: '/work/night', timestamp: t, ...o });
  const user = (text, t) => line({ type: 'user', message: { role: 'user', content: text } }, t);
  const reply = (text, t) => line({ type: 'assistant', message: { content: [{ type: 'text', text }] } }, t);
  fs.writeFileSync(path.join(dir, 'aaaaaaaa-0000-0000-0000-000000000001.jsonl'), [
    user('migrate the db', at('2020-03-04', '23', '50')),
    reply('Migrating…', at('2020-03-04', '23', '53')),
    user('and the indexes', at('2020-03-05', '00', '05')),
    reply('Done.', at('2020-03-05', '00', '07')),
  ].join('\n') + '\n');

  const w = day.readWeek('2020-03-05', '2020-03-06'); // as if "today" were Friday
  assert.deepEqual(w.dates, ['2020-03-02', '2020-03-03', '2020-03-04', '2020-03-05', '2020-03-06', '2020-03-07', '2020-03-08']);
  const p = w.projects.find((x) => x.cwd === '/work/night');
  assert.deepEqual(p.days, { '2020-03-04': 3 * MIN, '2020-03-05': 2 * MIN });
  assert.equal(p.agentMs, 5 * MIN);
  assert.equal(p.sessions, 2, 'one session, on two days');
  assert.equal(w.totals.days['2020-03-07'], 0, 'a day after "today" is empty');
  assert.equal(day.readDay('2020-03-05').sessions[0].turns[0].prompt, 'and the indexes');
});

test('summarizeWeek: per-project totals and per-day columns', () => {
  const d1 = day.summarizeDay('2026-11-02', [{ key: 'a', cwd: '/p/x', project: 'x', first: 0, last: 1, activeMs: 60 * MIN, spans: [[0, 60 * MIN]], turns: [] }]);
  const d2 = day.summarizeDay('2026-11-03', [
    { key: 'b', cwd: '/p/x', project: 'x', first: 0, last: 1, activeMs: 30 * MIN, spans: [[0, 30 * MIN]], turns: [] },
    { key: 'c', cwd: '/p/y', project: 'y', first: 0, last: 1, activeMs: 100 * MIN, spans: [[0, 100 * MIN]], turns: [] },
  ]);
  const w = day.summarizeWeek(['2026-11-02', '2026-11-03'], [d1, d2]);
  assert.deepEqual(w.projects.map((p) => [p.project, p.agentMs / MIN, p.days]),
    [['y', 100, { '2026-11-03': 100 * MIN }], ['x', 90, { '2026-11-02': 60 * MIN, '2026-11-03': 30 * MIN }]]);
  assert.deepEqual(w.totals.days, { '2026-11-02': 60 * MIN, '2026-11-03': 130 * MIN });
});

test('summarizeWeek: the same time cut by group — wall merged within a day, the ungrouped bucketed, totals.groups named only', () => {
  const h = (n) => n * 60 * MIN;
  const d1 = day.summarizeDay('2026-11-02', [
    { key: 'a', cwd: '/p/x', project: 'x', group: 'Launch', groupHue: 270, first: 0, last: 1, activeMs: 60 * MIN, spans: [[h(9), h(10)]], turns: [] },
    { key: 'b', cwd: '/p/y', project: 'y', group: 'Launch', groupHue: 270, first: 0, last: 1, activeMs: 30 * MIN, spans: [[h(9.5), h(10)]], turns: [] }, // in parallel with a: wall counts it once
    { key: 'c', cwd: '/p/y', project: 'y', first: 0, last: 1, activeMs: 45 * MIN, spans: [[h(13), h(13.75)]], turns: [] },
  ]);
  const d2 = day.summarizeDay('2026-11-03', [
    { key: 'a', cwd: '/p/x', project: 'x', group: 'Launch', groupHue: 270, first: 0, last: 1, activeMs: 10 * MIN, spans: [[h(9), h(9) + 10 * MIN]], turns: [] },
  ]);
  const w = day.summarizeWeek(['2026-11-02', '2026-11-03'], [d1, d2]);
  assert.deepEqual(w.groups.map((g) => [g.group, g.hue, g.agentMs / MIN, g.wallMs / MIN, g.sessions]),
    [['Launch', 270, 100, 70, 3], ['', null, 45, 45, 1]]);
  assert.deepEqual(w.groups[0].days, { '2026-11-02': 90 * MIN, '2026-11-03': 10 * MIN });
  assert.equal(w.totals.groups, 1, 'the ungrouped bucket is not a group');
  assert.equal(w.groups.reduce((n, g) => n + g.agentMs, 0), w.totals.agentMs, 'the buckets add up to the total');

  const none = day.summarizeWeek(['2026-11-02'], [day.summarizeDay('2026-11-02', [
    { key: 'a', cwd: '/p/x', project: 'x', first: 0, last: 1, activeMs: MIN, spans: [[0, MIN]], turns: [] },
  ])]);
  assert.equal(none.totals.groups, 0, 'a week with no named groups counts none');
  assert.deepEqual(none.groups.map((g) => g.group), ['']);
});

test('rangeDates and datesBetween: consecutive days, across a year end', () => {
  assert.deepEqual(day.rangeDates('2026-11-03', 3), ['2026-11-01', '2026-11-02', '2026-11-03']);
  assert.deepEqual(day.rangeDates('2027-01-01', 3), ['2026-12-30', '2026-12-31', '2027-01-01']);
  assert.deepEqual(day.datesBetween('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(day.datesBetween('2027-01-02', '2026-12-30'), []);
});

test('summarizeRange: prompts, tools, git actions, and breakdowns by group, harness, model and box', () => {
  const d1 = day.summarizeDay('2026-11-02', [
    { key: 'a', cwd: '/p/x', project: 'x', harness: 'claude', model: 'opus', group: 'Launch', groupHue: 270, first: 0, last: 60 * MIN, activeMs: 60 * MIN, spans: [[0, 60 * MIN]], turns: [{ prompt: 'go' }], tools: { shell: 10, edit: 2 }, actions: [{ t: 1, text: 'git commit -q -m x' }, { t: 2, text: 'gh pr create --title y' }], links: ['https://github.com/a/b/pull/1'] },
    { key: 'b', cwd: '/p/y', project: 'y', harness: 'opencode', model: 'muse', host: 'tri', first: 30 * MIN, last: 60 * MIN, activeMs: 30 * MIN, spans: [[30 * MIN, 60 * MIN]], turns: [{ prompt: 'one' }, { prompt: 'two' }], tools: { read: 5 }, actions: [{ t: 3, text: 'git push origin main' }], links: [] },
  ]);
  const d2 = day.summarizeDay('2026-11-03', [
    { key: 'c', cwd: '/p/x', project: 'x', harness: 'claude', model: 'opus', group: 'Launch', groupHue: 270, first: 0, last: 10e3, activeMs: 10e3, spans: [[0, 10e3]], turns: [], tools: {}, actions: [], links: [] },
  ]);
  const r = day.summarizeRange(['2026-11-02', '2026-11-03'], [d1, d2]);
  assert.equal(r.totals.agentMs, 90 * MIN + 10e3);
  assert.equal(r.prompts, 3);
  assert.equal(r.toolCalls, 17);
  assert.deepEqual(r.tools, { shell: 10, edit: 2, read: 5 });
  assert.equal(r.actions, 3);
  assert.deepEqual(r.actionKinds, { commits: 1, pushes: 1, github: 1 });
  assert.equal(r.links, 1);
  const [x, y] = r.projects;
  assert.deepEqual([x.project, x.prompts, x.tools, x.actions, x.links], ['x', 1, 12, 2, 1]);
  assert.deepEqual([y.project, y.prompts, y.tools, y.actions, y.links], ['y', 2, 5, 1, 0]);
  assert.equal(r.daily[0].prompts, 3);
  assert.equal(r.daily[0].toolCalls, 17);
  assert.equal(r.daily[1].underMinute, 1);
  assert.deepEqual(r.sessionStats, { count: 3, meanMs: Math.round((90 * MIN + 10e3) / 3), medianMs: 30 * MIN, underMinute: 1 });
  assert.deepEqual(r.byGroup.map((g) => [g.key, g.sessions, g.agentMs]), [['Launch', 2, 60 * MIN + 10e3], ['(no group)', 1, 30 * MIN]]);
  assert.deepEqual(r.byHarness.map((g) => [g.key, g.sessions, g.agentMs]), [['claude', 2, 60 * MIN + 10e3], ['opencode', 1, 30 * MIN]]);
  assert.deepEqual(r.byModel.map((g) => g.key), ['opus', 'muse']);
  assert.deepEqual(r.byBox.map((g) => [g.key, g.sessions]), [['this box', 2], ['tri', 1]]);
});

test('summarizeDay: sessions carry the group the server looks up by key', () => {
  day.setGroupOf((key) => (key === 'a' ? { name: 'Launch', hue: 270 } : null));
  try {
    const d = day.summarizeDay('2026-11-06', [
      { key: 'a', cwd: '/p/x', project: 'x', first: 0, last: 1, activeMs: 60 * MIN, spans: [[0, 60 * MIN]], turns: [] },
      { key: 'b', cwd: '/p/y', project: 'y', first: 0, last: 1, activeMs: 30 * MIN, spans: [[0, 30 * MIN]], turns: [] },
    ]);
    assert.equal(d.sessions.find((s) => s.key === 'a').group, 'Launch');
    assert.equal(d.sessions.find((s) => s.key === 'a').groupHue, 270);
    assert.equal(d.sessions.find((s) => s.key === 'b').group, undefined);
  } finally {
    day.setGroupOf(null);
  }
});

test('metricsSession: prompts, tools, actions and links survive; reply texts do not', () => {
  const s = day.metricsSession({ key: 'a', harness: 'claude', cwd: '/p/x', lot: '/p/x', model: 'opus', first: 0, last: 1, activeMs: 5, spans: [[0, 5]], turns: [{ t: 0, prompt: 'go', reply: 'done' }, { t: 1, reply: 'again' }], tools: { shell: 3 }, actions: [{ t: 2, text: 'git commit -m x' }], links: ['https://github.com/a/b/pull/1'], outcome: 'asked', question: 'Which port?' });
  assert.deepEqual(s.turns, [{ t: 0, prompt: true }]);
  assert.deepEqual(s.tools, { shell: 3 });
  assert.equal(s.actions.length, 1);
  assert.equal(s.links.length, 1);
  assert.equal(s.reply, undefined);
  assert.equal(s.outcome, 'asked', '§11: the outcome crosses boxes with the metrics');
  assert.equal(s.question, 'Which port?');
});

test('slimSession: the group and its hue (0 included) cross boxes with the week', () => {
  const s = day.slimSession({ key: 'a', cwd: '/p/x', project: 'x', group: 'Launch', groupHue: 0, first: 0, last: 1, activeMs: 5, spans: [[0, 5]], turns: [{ t: 0, prompt: 'go', reply: 'done' }] });
  assert.equal(s.group, 'Launch');
  assert.equal(s.groupHue, 0);
  assert.equal(day.slimSession({ key: 'a', turns: [] }).group, undefined, 'no group: nothing stamped');
});

test('workSince: the prompts and tool calls of the saved days from a date on, and today\'s', () => {
  const dates = ['2001-02-01', '2001-02-02', '2001-02-03'];
  fs.mkdirSync(day.DAYS_DIR, { recursive: true });
  // (each saved day: i + 1 prompts, and sessions with (i + 1) * 10 tool calls between them, of mixed kinds)
  const sessions = (i) => [{ key: 'a', tools: { shell: (i + 1) * 6, read: (i + 1) * 2 } }, { key: 'b', tools: { edit: (i + 1) * 2 } }, { key: 'c' }];
  for (const [i, date] of dates.entries()) fs.writeFileSync(path.join(day.DAYS_DIR, `${date}.json`), JSON.stringify({ date, projects: [{ cwd: '/p', agentMs: 0, prompts: i + 1 }], sessions: sessions(i) }));
  const today = { date: '2001-02-04', projects: [{ cwd: '/p', agentMs: 0, prompts: 10 }], sessions: [{ key: 'd', tools: { shell: 90, web: 10 } }] };
  assert.deepEqual(day.workSince('2001-02-02', today), { prompts: 2 + 3 + 10, tools: 20 + 30 + 100 });
  assert.deepEqual(day.workSince('2001-02-04', today), { prompts: 10, tools: 100 });
  assert.deepEqual(day.workSince('2001-03-01', today), { prompts: 0, tools: 0 });
  assert.deepEqual(day.workSince('2001-02-04', { date: '2001-02-04', projects: [] }), { prompts: 0, tools: 0 }, 'a day with no sessions yet');
});
