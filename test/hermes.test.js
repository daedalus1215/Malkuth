import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { isHermes, parseArgs, profileArgs } from '../lib/hermes.js';

const boot = ['python3', '-I', '-c', 'import hermes_bootstrap'];

test('isHermes: only the interactive agent counts, whatever the options', () => {
  assert.equal(isHermes([...boot]), true);
  assert.equal(isHermes([...boot, 'chat', '-q', 'hi']), true);
  assert.equal(isHermes([...boot, '-m', 'kimi-k2', 'chat']), true);
  assert.equal(isHermes([...boot, 'gateway', 'run']), false);
  assert.equal(isHermes([...boot, '-p', 'kimi', 'gateway', 'run']), false);
  assert.equal(isHermes([...boot, '--profile=kimi', 'gateway', 'run']), false);
  assert.equal(isHermes([...boot, 'profile', 'list']), false);
  assert.equal(isHermes(['/usr/bin/hermes', 'sessions', 'list']), false);
  assert.equal(isHermes(['node', 'server.js']), false);
});

test('parseArgs: profile and resumed session', () => {
  assert.deepEqual(parseArgs(['-p', 'kimi', 'chat', '--resume', 'abc']), { sub: 'chat', profile: 'kimi', resume: 'abc' });
  assert.deepEqual(parseArgs(['--profile=coder', 'chat', '-r', 'xyz']), { sub: 'chat', profile: 'coder', resume: 'xyz' });
  assert.deepEqual(parseArgs(['--resume=latest']), { sub: null, profile: null, resume: null });
});

test('profileArgs: name the profile a session belongs to', () => {
  const root = path.join(os.homedir(), '.hermes');
  assert.deepEqual(profileArgs({ profile: 'kimi' }), ['-p', 'kimi']);
  assert.deepEqual(profileArgs({ dbFile: path.join(root, 'profiles/coder/state.db') }), ['-p', 'coder']);
  assert.deepEqual(profileArgs({ dbFile: path.join(root, 'state.db') }), ['-p', 'default']);
  assert.deepEqual(profileArgs({}), []);
});
