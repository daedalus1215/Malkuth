import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { sessionSpec } from '../lib/pi.js';

const H = os.homedir();

test('sessionSpec: omp looks only in its own profile', () => {
  assert.deepEqual(sessionSpec(['omp'], 'omp').roots, [path.join(H, '.omp/agent/sessions')]);
  const s = sessionSpec(['omp', '--model=x', '--profile=attic', 'do the thing'], 'omp');
  assert.deepEqual(s.roots, [path.join(H, '.omp/profiles/attic/agent/sessions')]);
  assert.equal(s.profile, 'attic');
  assert.equal(s.named, null);
});

test('sessionSpec: pi looks only under ~/.pi, and --session-dir overrides both', () => {
  assert.deepEqual(sessionSpec(['pi'], 'pi').roots, [path.join(H, '.pi/agent/sessions')]);
  assert.deepEqual(sessionSpec(['omp', '--session-dir=/tmp/s'], 'omp').roots, ['/tmp/s']);
  assert.deepEqual(sessionSpec(['pi', '--session-dir', '/tmp/s'], 'pi').roots, ['/tmp/s']);
});

test('sessionSpec: the session a resume names', () => {
  assert.equal(sessionSpec(['omp', '--restore=/a/b.jsonl'], 'omp').named, '/a/b.jsonl');
  assert.equal(sessionSpec(['omp', '-r', '01a1b9'], 'omp').named, '01a1b9');
  assert.equal(sessionSpec(['omp', '--resume=01a1b9'], 'omp').named, '01a1b9');
  assert.equal(sessionSpec(['pi', '--session', '/a/b.jsonl'], 'pi').named, '/a/b.jsonl');
  assert.equal(sessionSpec(['pi', '--session-id', 'abc'], 'pi').named, 'abc');
  assert.equal(sessionSpec(['omp', '-r'], 'omp').named, null); // bare -r opens a picker
});
