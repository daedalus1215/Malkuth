// The server end to end, on a scratch box: a fake Claude process that clears its session (/clear) keeps the chat's
// last prompt, records the succession and takes its site's building along; /api/days gives a range of days with the
// text of every turn; and /api/groups takes a past session's key as a member.
// Nothing here touches the live server: an ephemeral port, a scratch home and state dir.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn } from 'node:child_process';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-chat-server-'));
const HOME = path.join(tmp, 'home');
const STATE = path.join(tmp, 'state');
const CWD = path.join(tmp, 'work/web');
const REGISTRY = path.join(HOME, '.claude/sessions');
const PROJECTS = path.join(HOME, '.claude/projects', CWD.replace(/[^a-zA-Z0-9]/g, '-'));
for (const d of [REGISTRY, PROJECTS, CWD]) fs.mkdirSync(d, { recursive: true });
const { readStat } = await import('../lib/proc.js');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});
const request = (port, p, body) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port, path: p, method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json', 'x-malkuth': '1' } : {} }, (res) => {
    let s = '';
    res.setEncoding('utf8');
    res.on('data', (c) => { s += c; });
    res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(s) }); } catch { resolve({ status: res.statusCode, body: s }); } });
  });
  req.on('error', reject);
  req.end(body ? JSON.stringify(body) : undefined);
});
const until = async (what, fn, ms = 20000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(100);
  }
};

const OLD = '11111111-1111-1111-1111-111111111111'; // a past session: only its transcript is there
const A = '22222222-2222-2222-2222-222222222222'; // the running chat, before /clear
const B = '33333333-3333-3333-3333-333333333333'; // and after it

/** A transcript on disk: one prompt and the reply it ended with. */
function transcript(sessionId, prompt) {
  const at = Date.now();
  const line = (o, dt) => JSON.stringify({ cwd: CWD, timestamp: new Date(at + dt).toISOString(), ...o });
  fs.writeFileSync(path.join(PROJECTS, `${sessionId}.jsonl`), [
    line({ type: 'user', message: { role: 'user', content: prompt } }, -5000),
    line({ type: 'assistant', message: { model: 'claude-test', content: [{ type: 'text', text: 'Done.' }] } }, -4000),
  ].join('\n') + '\n');
}

test('server: a /clear keeps the chat\'s last prompt, records the succession, and the site and /api/days follow', async (t) => {
  const port = await freePort();
  assert.notEqual(port, 4747);
  const server = spawn(process.execPath, [path.join(root, 'server.js'), '--port', String(port), '--host', '127.0.0.1'], {
    cwd: root, env: { ...process.env, HOME, XDG_STATE_HOME: STATE, XDG_DATA_HOME: path.join(tmp, 'data'), MALKUTH_OUTPOSTS: '' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  server.stdout.on('data', (c) => { out += c; });
  server.stderr.on('data', (c) => { out += c; });
  // the agent: any process Claude's registry can name (procStart says it's still the same one)
  const fake = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 120000)'], { stdio: 'ignore' });
  t.after(() => { fake.kill('SIGKILL'); server.kill('SIGKILL'); });
  await until('the server', async () => (await request(port, '/api/version')).status === 200);

  transcript(OLD, 'an older question');
  transcript(A, 'fix the login bug');
  await sleep(600); // (the process table is read afresh every so often)
  const register = (sessionId) => fs.writeFileSync(path.join(REGISTRY, `${fake.pid}.json`), JSON.stringify({
    pid: fake.pid, sessionId, cwd: CWD, name: 'demo', status: 'idle', startedAt: Date.now() - 60000, procStart: readStat(fake.pid)?.startTicks,
  }));

  register(A);
  const live = async () => (await request(port, '/api/agents')).body.agents.find((a) => a.harness === 'claude' && !a.pending);
  await until('the chat to show up', async () => (await live())?.key === `claude:${A}`);
  assert.equal((await live()).lastPrompt, 'fix the login bug');
  assert.deepEqual((await request(port, '/api/towns', { sites: { [`claude:${A}`]: { lot: CWD, at: [3, 4], kind: 'tower' } } })).body, { ok: true });

  register(B); // /clear: the same process, a new session, nothing said in it yet
  await until('the new session', async () => (await live())?.key === `claude:${B}`);
  assert.equal((await live()).lastPrompt, 'fix the login bug', 'the row keeps the last prompt until the chat says something');
  const memory = () => JSON.parse(fs.readFileSync(path.join(STATE, 'malkuth/memory.json'), 'utf8'));
  await until('the memory to be saved', () => memory().succession?.[`claude:${A}`]?.to === `claude:${B}`);
  assert.equal(memory().succession[`claude:${A}`].to, `claude:${B}`, 'old key → new key');
  assert.deepEqual(Object.keys(memory().towns.sites), [`claude:${B}`], 'the building stays where it was put');

  // the range route: the days' turns with their text, and the succession to join a chat's sessions by
  const range = (await request(port, '/api/days?days=1')).body;
  assert.equal(range.ok, true);
  assert.deepEqual(range.succession, { [`claude:${A}`]: `claude:${B}` });
  const sessions = range.days.flatMap((d) => d.sessions);
  const prompts = (key) => sessions.find((s) => s.key === key)?.turns.map((x) => x.prompt);
  assert.deepEqual(prompts(`claude:${A}`), ['fix the login bug']);
  assert.deepEqual(prompts(`claude:${OLD}`), ['an older question']);
  assert.deepEqual((await request(port, '/api/days?start=2020-01-01&end=2020-04-01')).status, 400, 'at most 60 days');
  // /api/week still strips the text
  const week = (await request(port, `/api/week?sessions=1&date=${range.today}`)).body;
  assert.deepEqual(week.days.flatMap((d) => d.sessions).find((s) => s.key === `claude:${A}`).turns, [{ t: week.days.flatMap((d) => d.sessions).find((s) => s.key === `claude:${A}`).turns[0].t, prompt: true }]);

  // a past session's key is a member like any other, with its folder, kept 60 days from now
  const made = await request(port, '/api/groups', { action: 'create', name: 'Past work', ids: [`sleep:claude:${OLD}`] });
  assert.equal(made.body.ok, true, made.body.error);
  assert.deepEqual(made.body.groups.map((g) => ({ name: g.name, members: g.members })), [{ name: 'Past work', members: [`claude:${OLD}`] }]);
  const [member] = memory().groups[0].members;
  assert.equal(member.key, `claude:${OLD}`);
  assert.equal(member.cwd, CWD, 'its folder comes from its History row');
  assert.ok(Math.abs(member.at - Date.now()) < 60000, 'the 60-day keep runs from when it was grouped');
  // the day and metrics routes carry what group each session worked in
  const dayWithGroup = (await request(port, `/api/day?date=${range.today}`)).body;
  assert.equal(dayWithGroup.sessions.find((s) => s.key === `claude:${OLD}`)?.group, 'Past work');
  const metricsWithGroup = (await request(port, '/api/metrics?days=1')).body;
  assert.ok(metricsWithGroup.byGroup.some((g) => g.key === 'Past work' && g.sessions === 1), 'by group in the metrics');
  assert.equal((await request(port, '/api/groups', { action: 'add', group: made.body.group, ids: [`sleep:claude:${OLD}`] })).body.ok, true);

  // areas: kept on the group, allocated a free SLOTS cell, moved, places recorded, given up/restored (Undo through the route)
  const gid = made.body.group;
  const oldKey = `claude:${OLD}`;
  assert.deepEqual((await request(port, '/api/towns', { sites: { [oldKey]: { lot: CWD, at: [3, 4], kind: 'tower' } } })).body, { ok: true });
  const gave = await request(port, '/api/groups', { action: 'giveArea', group: gid });
  assert.equal(gave.body.ok, true, gave.body.error);
  assert.deepEqual(gave.body.groups[0].area, { slot: 0, sites: {} });
  const placed = await request(port, '/api/groups', { action: 'areaSites', group: gid, sites: { [oldKey]: [5.3, 0.7] } });
  assert.deepEqual(placed.body.groups[0].area, { slot: 0, sites: { [oldKey]: [5.3, 0.7] } });
  assert.deepEqual(memory().groups[0].area, { slot: 0, sites: { [oldKey]: [5.3, 0.7] } }, 'kept in memory.json');
  const movedArea = await request(port, '/api/groups', { action: 'moveArea', group: gid, slot: 2 });
  assert.equal(movedArea.body.ok, true, movedArea.body.error);
  assert.deepEqual(movedArea.body.groups[0].area, { slot: 2, sites: { [oldKey]: [5.3, 0.7] } });
  assert.equal((await request(port, '/api/groups', { action: 'moveArea', group: gid, slot: null })).body.ok, false);
  const took = await request(port, '/api/groups', { action: 'take', ids: [`sleep:claude:${OLD}`] });
  assert.deepEqual(took.body.groups[0].area.sites, {}, 'taking it out removes its area place');
  assert.deepEqual(memory().towns.sites[oldKey], { lot: CWD, at: [3, 4], kind: 'tower' }, 'its lot Site is left untouched');
  const added = await request(port, '/api/groups', { action: 'add', group: gid, ids: [`sleep:claude:${OLD}`], sites: { [oldKey]: [5.3, 0.7] } });
  assert.deepEqual(added.body.groups[0].area.sites, { [oldKey]: [5.3, 0.7] }, 'Undo restores membership and its place');
  const givenUp = await request(port, '/api/groups', { action: 'giveUpArea', group: gid });
  assert.equal('area' in givenUp.body.groups[0], false, 'giving up removes the area; the group stays');
  const restored = await request(port, '/api/groups', { action: 'giveArea', group: gid, slot: 2, sites: { [oldKey]: [5.3, 0.7] } });
  assert.deepEqual(restored.body.groups[0].area, { slot: 2, sites: { [oldKey]: [5.3, 0.7] } }, 'Undo puts back the old slot and places');
  assert.equal((await request(port, '/api/groups', { action: 'giveArea', group: gid })).body.ok, false, 'one area at most');
  const broke = await request(port, '/api/groups', { action: 'break', group: gid });
  assert.equal(broke.body.ok, true);
  assert.equal(memory().groups.length, 0, 'breaking it up removes the group and its area');
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
