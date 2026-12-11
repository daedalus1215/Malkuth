import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

// A fake state dir, set before lib/ is loaded (it reads it at import).
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-outpost-days-'));
process.env.HOME = path.join(tmp, 'home');
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
process.env.XDG_DATA_HOME = path.join(tmp, 'data');
fs.mkdirSync(process.env.HOME, { recursive: true });
const { rewriteDay, keepDay, keptDay, Outposts } = await import('../lib/outposts.js');
const day = await import('../lib/day.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const MIN = 60e3;
const session = (key, cwd, start, mins) => ({
  key, cwd, project: path.basename(cwd), first: start, last: start + mins * MIN, activeMs: mins * MIN,
  spans: [[start, start + mins * MIN]], turns: [{ t: start, prompt: 'go', reply: 'done' }], liveId: 'claude:9', transcript: '/home/s/.claude/x.jsonl',
});
// a box's day as its /api/day gives it: a session in a subfolder, on its repo's lot
const theirDay = {
  ok: true, date: '2026-11-06',
  projects: [{ cwd: '/home/s/app', sessions: ['claude:a', 'claude:b'] }],
  sessions: [session('claude:a', '/home/s/app', 0, 30), session('claude:b', '/home/s/app/web', 10 * MIN, 20)],
};

test('outpost days: a box\'s sessions are namespaced, on the lot that box put them on', () => {
  const [a, b] = rewriteDay('tri', theirDay);
  assert.equal(a.key, 'tri/claude:a');
  assert.equal(a.cwd, 'tri:/home/s/app');
  assert.equal(b.cwd, 'tri:/home/s/app/web');
  assert.equal(b.lot, 'tri:/home/s/app');
  assert.equal(a.transcript, 'tri:/home/s/.claude/x.jsonl');
  assert.equal(a.liveId, undefined); // (the hub says what's running, from its agents)
  assert.equal(a.host, 'tri');
});

test('outpost days: added to this box\'s, each remote lot has its own agent time', () => {
  const d = day.summarizeDay('2026-11-06', [session('claude:here', '/p/x', 0, 15), ...rewriteDay('tri', theirDay)]);
  const by = Object.fromEntries(d.projects.map((p) => [p.cwd, p]));
  assert.equal(by['tri:/home/s/app'].agentMs, 50 * MIN);
  assert.equal(by['tri:/home/s/app'].project, 'app');
  assert.equal(by['/p/x'].agentMs, 15 * MIN);
  assert.equal(d.totals.agentMs, 65 * MIN);
  assert.equal(d.totals.wallMs, 30 * MIN); // (all three overlap)
});

test('outpost days: a week adds them in day by day, and the slim form adds up the same', () => {
  const dates = day.weekDates('2020-03-05');
  const remote = rewriteDay('tri', { ...theirDay, sessions: theirDay.sessions.map(day.slimSession) });
  const w = day.readWeek('2020-03-05', '2020-03-06', { '2020-03-05': remote, '2020-03-07': remote });
  const p = w.projects.find((x) => x.cwd === 'tri:/home/s/app');
  assert.equal(p.agentMs, 50 * MIN);
  assert.equal(p.days['2020-03-05'], 50 * MIN);
  assert.equal(p.sessions, 2);
  assert.equal(w.totals.days['2020-03-07'], 0); // (after "today": empty, whatever came)
  assert.equal(dates.length, 7);
  assert.deepEqual(day.slimSession(theirDay.sessions[0]).turns, [{ t: 0, prompt: true }]);
});

test('outpost days: kept here, apart from this box\'s own days', () => {
  const dir = path.join(tmp, 'kept');
  assert.equal(keptDay('tri', '2026-11-06', dir), null);
  keepDay('tri', '2026-11-06', rewriteDay('tri', theirDay), dir);
  assert.equal(keptDay('tri', '2026-11-06', dir).length, 2);
  assert.ok(!fs.existsSync(path.join(day.DAYS_DIR, '2026-11-06.json')));
});

test('outpost days: asked of a box that is up, kept, and given from what was kept once it is down', async () => {
  const asked = [];
  const srv = http.createServer((req, res) => {
    asked.push(req.url);
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/api/day?')) res.end(JSON.stringify(theirDay));
    else if (req.url.startsWith('/api/week?')) res.end(JSON.stringify({ ok: true, days: [{ ...theirDay, sessions: theirDay.sessions.map(day.slimSession) }] }));
    else if (req.url.startsWith('/api/metrics?')) res.end(JSON.stringify({ ok: true, days: [{ ...theirDay, sessions: theirDay.sessions.map(day.metricsSession) }] }));
    else { res.statusCode = 404; res.end('{}'); }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const dir = path.join(tmp, 'kept2');
    const ops = new Outposts([{ name: 'lan', direct: new URL(`http://127.0.0.1:${srv.address().port}`), keptDir: dir }], () => {});
    const o = ops.get('lan');
    o.state = 'up';
    const got = await ops.dayOf('2026-11-06');
    assert.deepEqual(got.map((s) => s.key), ['lan/claude:a', 'lan/claude:b']);
    assert.match(asked[0], /own=1/);
    const week = await ops.weekOf(day.weekDates('2026-11-06'));
    assert.equal(week['2026-11-06'].length, 2);
    assert.match(asked[1], /own=1.*sessions=1/);
    const range = await ops.rangeOf(['2026-11-06']);
    assert.deepEqual(range['2026-11-06'].map((s) => s.key), ['lan/claude:a', 'lan/claude:b']);
    assert.equal(range['2026-11-06'][0].host, 'lan');
    assert.deepEqual(range['2026-11-06'][0].tools, {});
    assert.match(asked[2], /\/api\/metrics\?own=1&sessions=1&start=2026-11-06&end=2026-11-06/);

    o.state = 'down';
    assert.equal((await ops.dayOf('2026-11-06')).length, 2); // (what was kept)
    assert.equal((await ops.weekOf(day.weekDates('2026-11-06')))['2026-11-06'].length, 2);
    assert.equal(asked.length, 3); // (a box that's down isn't asked)
    assert.deepEqual(await ops.dayOf('2026-11-05'), []);
  } finally {
    srv.close();
  }
});
