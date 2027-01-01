import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOutposts, rewrite, splitId, splitDir, sockPath, hint, Outposts } from '../lib/outposts.js';

test('outposts: ssh aliases, user@host targets, ports and direct addresses', () => {
  assert.deepEqual(parseOutposts(''), []);
  assert.deepEqual(parseOutposts('studio, attic=me@192.0.2.10, gpu=me@gpu#4800, lan=http://192.0.2.20:4747'), [
    { name: 'studio', ssh: 'studio', port: 4747 },
    { name: 'attic', ssh: 'me@192.0.2.10', port: 4747 },
    { name: 'gpu', ssh: 'me@gpu', port: 4800 },
    { name: 'lan', direct: new URL('http://192.0.2.20:4747') },
  ]);
});

test('outposts: refuses names and targets that could be read as something else', () => {
  assert.throws(() => parseOutposts('a/b'), /name/);
  assert.throws(() => parseOutposts('x=-oProxyCommand=evil'), /ssh target/);
  assert.throws(() => parseOutposts('x=me@host;rm'), /ssh target/);
  assert.throws(() => parseOutposts('x=me@host#99999'), /port/);
  assert.throws(() => parseOutposts('x,x'), /twice/);
});

test('outposts: an agent from a box is namespaced by it', () => {
  const [a] = rewrite.agents('tri', [{
    id: 'claude:12', key: 'claude:abc', cwd: '/home/s/app', homeCwd: '/home/s/app',
    conflicts: [{ id: 'pi:7', name: 'x', kind: 'file', root: '/home/s/app', files: ['a.js'] }],
  }]);
  assert.equal(a.host, 'tri');
  assert.equal(a.id, 'tri/claude:12');
  assert.equal(a.key, 'tri/claude:abc');
  assert.equal(a.cwd, 'tri:/home/s/app');
  assert.deepEqual(a.conflicts[0], { id: 'tri/pi:7', name: 'x', kind: 'file', root: 'tri:/home/s/app', files: ['a.js'] });
  const t = rewrite.today('tri', { date: '2026-11-12', projects: { '/a': 5 }, work: { '/a': [['claude:k', 5, 'opus']] }, allTime: { '/a': 9 } });
  assert.deepEqual(t, { date: '2026-11-12', projects: { 'tri:/a': 5 }, work: { 'tri:/a': [['tri/claude:k', 5, 'opus']] }, allTime: { 'tri:/a': 9 } });
  assert.deepEqual(rewrite.today('tri', { date: 'd', projects: {}, allTime: {}, costs: { '/a': 2 } }).costs, { 'tri:/a': 2 });
  assert.deepEqual(rewrite.git('tri', { '/a': { root: '/a', changed: 2 } }), { 'tri:/a': { root: 'tri:/a', changed: 2 } });
});

test('outposts: ids and folders split back into box and its own', () => {
  const names = new Set(['tri']);
  assert.deepEqual(splitId('tri/claude:12', names), { host: 'tri', id: 'claude:12' });
  // the browser makes a sleeper's id from its key: sleep:<key>
  assert.deepEqual(splitId('sleep:tri/claude:abc', names), { host: 'tri', id: 'sleep:claude:abc' });
  assert.equal(splitId('claude:12', names), null);
  assert.equal(splitId('other/claude:12', names), null);
  assert.deepEqual(splitDir('tri:/home/s/app', names), { host: 'tri', dir: '/home/s/app' });
  assert.deepEqual(splitDir('tri:~/app', names), { host: 'tri', dir: '~/app' });
  assert.equal(splitDir('/home/s/app', names), null);
});

test("outposts: merged today carries each box's opencode costs, namespaced", () => {
  const ops = new Outposts(parseOutposts('tri, attic'), () => {});
  for (const [name, costs] of [['tri', { '/a': 1.5 }], ['attic', { '/b': 2 }]]) {
    const o = ops.get(name);
    o.data.today = rewrite.today(name, { date: '2026-11-12', projects: {}, work: {}, allTime: {}, costs });
    o.state = 'up';
  }
  const t = ops.merged('today');
  assert.deepEqual(t.costs, { 'tri:/a': 1.5, 'attic:/b': 2 });
  assert.deepEqual(t.projects, {});
});

test('outposts: a box that drops out keeps its agents, greyed and not controllable', () => {
  const ops = new Outposts(parseOutposts('tri'), () => {});
  const o = ops.get('tri');
  o.data.agents = rewrite.agents('tri', [{ id: 'claude:1', cwd: '/a', control: { kind: 'tmux' } }]);
  o.state = 'up';
  assert.equal(ops.merged('agents')[0].control.kind, 'tmux');
  o.state = 'down';
  const [a] = ops.merged('agents');
  assert.equal(a.control, null);
  assert.ok(a.lost);
  assert.match(a.activity, /Lost contact with tri/);
});

test('outposts: a tunnel socket path stays short enough to bind', () => {
  assert.equal(sockPath('tri', '/home/me/.local/state/malkuth/outposts'), '/home/me/.local/state/malkuth/outposts/tri.sock');
  const long = sockPath('tri', `/tmp/${'x'.repeat(120)}`);
  assert.ok(Buffer.byteLength(long) <= 100, long);
  assert.notEqual(long, sockPath('tri', `/tmp/${'y'.repeat(120)}`));
});

test('outposts: a refused key says to load it into ssh-agent', () => {
  assert.match(hint('me@tri: Permission denied (publickey).'), /ssh-add/);
  assert.equal(hint('ssh: connect to host tri port 22: No route to host'), 'ssh: connect to host tri port 22: No route to host');
});

test('outposts: a sleeper from a box gets an id that routes back to that box', () => {
  const [s] = rewrite.sleepers('tri', [{ id: 'sleep:claude:abc', key: 'claude:abc', cwd: '/a' }]);
  assert.equal(s.id, 'sleep:tri/claude:abc');
  assert.equal(s.key, 'tri/claude:abc');
  assert.deepEqual(splitId(s.id, new Set(['tri'])), { host: 'tri', id: 'sleep:claude:abc' });
});

test('outposts: a session done with on a box (its building standing) routes back to that box the same way', () => {
  const [s] = rewrite.rested('tri', [{ id: 'sleep:claude:abc', key: 'claude:abc', cwd: '/a', lot: '/a', rested: true }]);
  assert.equal(s.id, 'sleep:tri/claude:abc');
  assert.equal(s.lot, 'tri:/a');
  assert.equal(s.host, 'tri');
  assert.deepEqual(splitId(s.id, new Set(['tri'])), { host: 'tri', id: 'sleep:claude:abc' }, '(its Take down and Resume go there)');
});
