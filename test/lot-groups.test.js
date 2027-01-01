// Lots by project: a repo's subfolders and worktrees on its lot, and lots joined onto others by hand (lib/lots.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// A scratch state dir, set before lib/ reads it at import.
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-lot-groups-')));
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
const { autoLot, mainRoot, ownLot, split, resolve, join, joinedOnto, rejoin } = await import('../lib/lots.js');
const { Memory, STATE_FILE } = await import('../lib/state.js');
const day = await import('../lib/day.js');
const { rewrite } = await import('../lib/outposts.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const gitIn = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { stdio: 'ignore' });

test('a repo is one lot: its subfolders, and its worktrees, go on the main checkout\'s', () => {
  const app = path.join(tmp, 'app');
  fs.mkdirSync(path.join(app, 'web', 'src'), { recursive: true });
  gitIn(app, 'init', '-q');
  gitIn(app, 'commit', '-q', '--allow-empty', '-m', 'start');
  const wt = path.join(tmp, 'app-feature');
  gitIn(app, 'worktree', 'add', '-q', wt);
  fs.mkdirSync(path.join(wt, 'docs'));
  const loose = path.join(tmp, 'notes');
  fs.mkdirSync(loose);

  assert.equal(autoLot(app), app);
  assert.equal(autoLot(path.join(app, 'web', 'src')), app, 'a subfolder');
  assert.equal(autoLot(wt), app, 'a worktree');
  assert.equal(autoLot(path.join(wt, 'docs')), app, "a worktree's subfolder");
  assert.equal(mainRoot(wt), app);
  assert.equal(autoLot(loose), loose, 'no repo: the folder is its own lot');
  assert.equal(autoLot('?'), '?');
  assert.equal(autoLot(null), null);
});

/** A repo (with a subfolder) and a worktree of it, under tmp. */
function repoWithWorktree(name) {
  const repo = path.join(tmp, name);
  fs.mkdirSync(path.join(repo, 'tools', 'render'), { recursive: true });
  gitIn(repo, 'init', '-q');
  gitIn(repo, 'commit', '-q', '--allow-empty', '-m', 'start');
  const wt = path.join(tmp, `${name}-side`);
  gitIn(repo, 'worktree', 'add', '-q', wt);
  fs.mkdirSync(path.join(wt, 'docs'));
  return { repo, wt };
}

test('a worktree or subfolder split off its repo is a lot of its own, with what is under it', () => {
  const { repo, wt } = repoWithWorktree('game');
  const tools = path.join(repo, 'tools');
  const render = path.join(tools, 'render');
  assert.equal(ownLot(wt, []), repo, 'no splits: the repo\'s');
  let splits = split([], wt, true);
  assert.deepEqual(splits, [wt]);
  assert.equal(ownLot(wt, splits), wt);
  assert.equal(ownLot(path.join(wt, 'docs'), splits), wt, 'what is under it goes with it');
  assert.equal(ownLot(render, splits), repo, 'the rest of the repo stays');
  splits = split(splits, tools, true);
  assert.equal(ownLot(render, splits), tools);
  splits = split(splits, render, true);
  assert.equal(ownLot(render, splits), render, 'the nearest split wins');
  assert.equal(ownLot(path.join(tmp, 'game-other'), splits), path.join(tmp, 'game-other'), 'a name that only starts the same is not under it');
  assert.throws(() => split(splits, repo, true), /of its own already/, 'the repo itself');
  assert.throws(() => split(splits, tmp, true), /of its own already/, 'a folder in no repo');
  assert.throws(() => split(splits, 'tri:/x', true), /Which folder/, "an outpost's");
  splits = split(splits, wt, false);
  assert.equal(ownLot(wt, splits), repo, 'back onto the repo\'s');
  assert.deepEqual(split(splits, '/not/there', false), splits, 'putting back one that was never split changes nothing');
});

test("a submodule's .git file has no commondir: it stays a lot of its own", () => {
  const sub = path.join(tmp, 'super', 'vendor', 'lib');
  fs.mkdirSync(path.join(tmp, 'super', '.git', 'modules', 'lib'), { recursive: true });
  fs.mkdirSync(sub, { recursive: true });
  fs.writeFileSync(path.join(sub, '.git'), 'gitdir: ../../.git/modules/lib\n');
  assert.equal(autoLot(sub), sub);
});

test('joins: followed on through a chain, refused when they would loop, split off again', () => {
  let j = join({}, '/web', '/api');
  assert.equal(resolve('/web', j), '/api');
  assert.equal(resolve('/api', j), '/api');
  assert.equal(resolve('/other', j), '/other');
  j = join(j, '/api', '/hub');
  assert.equal(resolve('/web', j), '/hub', 'web is on api, api on hub');
  assert.deepEqual(joinedOnto('/hub', j), ['/api', '/web']);
  assert.deepEqual(joinedOnto('/api', j), [], 'api is on hub now: nothing ends on api');
  assert.throws(() => join(j, '/hub', '/web'), /already joined/, 'hub onto web would go round');
  assert.throws(() => join(j, '/web', '/web'));
  assert.throws(() => join(j, '', '/x'));
  assert.throws(() => join(j, '/x', 5));
  j = join(j, '/api', null);
  assert.equal(resolve('/web', j), '/api', 'api split off: web still goes with it');
  assert.equal(resolve('/api', j), '/api');
  assert.equal(resolve('/a', { '/a': '/b', '/b': '/a' }) != null, true, 'a loop in a hand-edited file still ends');
});

test('rejoin: agents get the joined lot; lots, time and git counts merge onto it', () => {
  const to = (k) => resolve(k, { '/web': '/api' });
  assert.deepEqual(rejoin('agents', [{ id: 1, lot: '/web' }, { id: 2 }], to), [{ id: 1, lot: '/api' }, { id: 2 }]);
  const lots = rejoin('lots', [
    { cwd: '/api', project: 'api', lastSeen: 100 },
    { cwd: '/web', project: 'web', lastSeen: null },
    { cwd: '/solo', project: 'solo', lastSeen: 5 },
  ], to);
  assert.deepEqual(lots, [
    { cwd: '/api', project: 'api', lastSeen: null, folders: ['/web'] }, // an agent's on web now: in use
    { cwd: '/solo', project: 'solo', lastSeen: 5 },
  ]);
  // a lot with only a subfolder remembered still gets its repo's name
  assert.deepEqual(rejoin('lots', [{ cwd: '/r/sub', project: 'sub', lastSeen: 1 }, { cwd: '/r/sub2', project: 'sub2', lastSeen: 3 }], () => '/r'),
    [{ cwd: '/r', project: 'r', lastSeen: 3, folders: ['/r/sub', '/r/sub2'] }]);
  const today = rejoin('today', { date: 'd', projects: { '/api': 5, '/web': 7 }, work: { '/api': [['a', 5]], '/web': [['w', 7]] }, allTime: { '/web': 1 }, parkEarned: 3 }, to);
  assert.deepEqual(today, { date: 'd', projects: { '/api': 12 }, work: { '/api': [['a', 5], ['w', 7]] }, allTime: { '/api': 1 }, parkEarned: 3 });
  const withCost = rejoin('today', { date: 'd', projects: {}, allTime: {}, costs: { '/api': 1.5, '/web': 2.25 } }, to);
  assert.deepEqual(withCost.costs, { '/api': 3.75 }, 'opencode costs merge onto the joined lot too');
  assert.deepEqual(rejoin('git', { '/api': { root: '/api', changed: 2, commits: 1 }, '/web': { root: '/web', changed: 3, commits: 4 } }, to),
    { '/api': { root: '/api', changed: 5, commits: 5 } });
  assert.equal(rejoin('lots', null, to), null);
});

test("the Day tab groups by lot: a worktree's sessions under its repo, with the repo's name", () => {
  const MIN = 60e3;
  const t0 = day.bounds('2026-11-20')[0] + 9 * 60 * MIN;
  const s = (key, cwd, first, activeMs) => ({ key, cwd, project: path.basename(cwd), first, last: first + activeMs, activeMs, spans: [[first, first + activeMs]], turns: [{ prompt: 'go' }] });
  const sessions = [s('a', '/p/app-feature', t0, 60 * MIN), s('b', '/p/app/web', t0, 60 * MIN), s('c', '/p/notes', t0, 10 * MIN)];
  day.setLotOf((cwd) => (cwd.startsWith('/p/app') ? '/p/app' : cwd));
  try {
    const d = day.summarizeDay('2026-11-20', sessions);
    const app = d.projects.find((p) => p.cwd === '/p/app');
    assert.equal(app.project, 'app');
    assert.deepEqual(app.sessions, ['a', 'b']);
    assert.equal(app.agentMs, 120 * MIN, 'two agents an hour each: two hours of agent time');
    assert.equal(app.wallMs, 60 * MIN, 'side by side: one hour of wall time');
    assert.equal(d.projects.find((p) => p.cwd === '/p/notes').project, 'notes');
    assert.equal(d.totals.projects, 2);
  } finally {
    day.setLotOf(null);
  }
  assert.equal(day.summarizeDay('2026-11-20', sessions).projects.length, 3, 'without it, by folder');
});

test('memory: the joins and splits are kept across restarts, and clearing a lot clears all its folders', () => {
  const m = new Memory();
  const T = Date.parse('2026-11-20T12:00:00Z');
  const agent = (cwd, sid) => ({ harness: 'claude', sessionId: sid, cwd, project: path.basename(cwd), state: 'idle', activity: '' });
  m.observe([agent('/r', 's1'), agent('/r/sub', 's2'), agent('/other', 's3')], T);
  m.observe([], T + 1000);
  m.joins = join(m.joins, '/x', '/r');
  m.splits = ['/r/sub'];
  m.save(T + 2000, true);
  assert.deepEqual(JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')).joins, { '/x': '/r' });
  assert.deepEqual(new Memory().joins, { '/x': '/r' });
  assert.deepEqual(new Memory().splits, ['/r/sub']);
  const lotOf = (cwd) => (cwd.startsWith('/r') ? '/r' : cwd);
  assert.equal(m.clearLot('/r', lotOf), true);
  assert.deepEqual(m.lotsView().map((l) => l.cwd), ['/other'], '/r and /r/sub both went');
  assert.equal(m.clearLot('/r', lotOf), false);
});

test("an outpost's lots carry its box, as its folders do", () => {
  const [a] = rewrite.agents('tri', [{ id: 'claude:1', key: 'claude:k', cwd: '/a/sub', lot: '/a' }]);
  assert.equal(a.lot, 'tri:/a');
  const [s] = rewrite.sleepers('tri', [{ id: 'sleep:claude:k', key: 'claude:k', cwd: '/a/sub', lot: '/a' }]);
  assert.equal(s.lot, 'tri:/a');
  const [l] = rewrite.lots('tri', [{ cwd: '/a', project: 'a', lastSeen: 1, folders: ['/a/sub'] }]);
  assert.deepEqual(l, { cwd: 'tri:/a', project: 'a', lastSeen: 1, folders: ['tri:/a/sub'], host: 'tri' });
  const [old] = rewrite.agents('tri', [{ id: 'claude:1', cwd: '/a' }]);
  assert.equal(old.lot, undefined, "an older malkuth's agents have no lot: the page goes by the folder");
});
