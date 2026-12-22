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

test('the feed carries where a fork would cut: the entry a message is in', async () => {
  const fs = await import('node:fs');
  const { openTranscript } = await import('../lib/pi.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-pi-'));
  const file = path.join(dir, '2026-01-02T03-04-05-678Z_abc.jsonl');
  const rows = [
    { type: 'session', version: 3, id: 'abc', timestamp: '2026-01-02T03:04:05.678Z', cwd: '/w' },
    { type: 'message', id: 'e1', parentId: null, message: { role: 'user', content: [{ type: 'text', text: 'do it' }] } },
    { type: 'message', id: 'e2', parentId: 'e1', message: { role: 'assistant', content: [{ type: 'toolCall', id: 't1', name: 'bash', arguments: { command: 'ls' } }] } },
    { type: 'message', id: 'e3', parentId: 'e2', message: { role: 'toolResult', toolCallId: 't1', content: 'here' } },
  ];
  fs.writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const tr = openTranscript(file);
  const events = tr.feed.since(0);
  const at = (kind) => events.filter((e) => e.kind === kind).map((e) => e.msg);
  assert.deepEqual(at('user'), ['e1'], 'a prompt cuts at its own entry');
  assert.deepEqual(at('tool'), ['e2'], 'a tool call belongs to its entry');
  assert.deepEqual(at('result'), ['e2'], 'its answer belongs to the entry that asked');
  fs.rmSync(dir, { recursive: true, force: true });
});
