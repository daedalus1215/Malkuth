// Starting malkuth at login: tools/autostart.sh's systemd user unit, and tmux sessions started from it kept out of
// its cgroup, so stopping or restarting the service doesn't take the agents with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sessionCommand, ownUnit } from '../lib/tmux.js';
import { which } from '../lib/util.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPEC = { name: 'agent-z', cwd: '/tmp/z', argv: ['claude', '--model', 'haiku'] };

test('ownUnit: malkuth\'s own systemd unit, from its cgroup', () => {
  assert.equal(ownUnit('0::/user.slice/user-1001.slice/user@1001.service/app.slice/malkuth.service\n'), 'malkuth.service');
  assert.equal(ownUnit('0::/user.slice/user-1001.slice/user@1001.service/app.slice/app-Hyprland-xdg\\x2dterminal\\x2dexec-0390dfd2.scope'),
    'app-Hyprland-xdg\\x2dterminal\\x2dexec-0390dfd2.scope');
  assert.equal(ownUnit(''), null, 'none (macOS)');
  assert.equal(ownUnit('0::/'), null, 'none (a container)');
});

test('sessionCommand: plain tmux when run by hand (a terminal\'s scope, or no systemd)', () => {
  for (const unit of ['app-Hyprland-alacritty-1.scope', null]) {
    const cmd = sessionCommand(SPEC, { env: { PATH: '/usr/bin' }, unit });
    assert.deepEqual(cmd.slice(0, 7), ['tmux', 'new-session', '-d', '-s', 'agent-z', '-c', '/tmp/z']);
    assert.ok(cmd.includes('PATH=/usr/bin'), 'the agent gets malkuth\'s PATH');
    assert.deepEqual(cmd.slice(-4), ['--', 'claude', '--model', 'haiku']);
  }
});

test('sessionCommand: as a service, through a scope of its own, so a tmux server it starts outlives the service', () => {
  const plain = sessionCommand(SPEC, { env: { PATH: '/usr/bin' }, unit: null });
  const svc = sessionCommand(SPEC, { env: { PATH: '/usr/bin' }, unit: 'malkuth.service' });
  if (process.platform === 'darwin' || !which('systemd-run')) return assert.deepEqual(svc, plain, 'no systemd: as by hand');
  assert.deepEqual(svc.slice(0, 6), ['systemd-run', '--user', '--scope', '--quiet', '--collect', '--']);
  assert.deepEqual(svc.slice(6), plain, 'the same tmux command inside it');
});

test('autostart: the unit runs this checkout\'s server.js with node, and comes back if it crashes', () => {
  const unit = execFileSync('sh', [path.join(ROOT, 'tools/autostart.sh'), 'unit'], { encoding: 'utf8', cwd: '/' });
  assert.match(unit, new RegExp(`^WorkingDirectory=${ROOT}$`, 'm'));
  assert.match(unit, new RegExp(`^ExecStart="[^"]*/node" "${ROOT}/server.js"$`, 'm'));
  assert.match(unit, /^Restart=on-failure$/m);
  assert.match(unit, /^Environment="PATH=[^"]+"$/m, 'the PATH it was installed from, for the agents it launches');
  assert.match(unit, /^WantedBy=(graphical-session|default)\.target$/m);
  assert.match(unit, /^StartLimitBurst=5$/m, 'a port in use gives up after a few tries, not forever');
  const watched = execFileSync('sh', [path.join(ROOT, 'tools/autostart.sh'), 'unit', '--watch'], { encoding: 'utf8' });
  assert.match(watched, new RegExp(`^ExecStart="[^"]*/node" --watch "${ROOT}/server.js"$`, 'm'));
});
