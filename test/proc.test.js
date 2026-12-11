import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePs } from '../lib/proc.js';

const PS = `
  123     1 Ss   ??       Fri Nov  6 14:45:00 2026 /sbin/launchd
 4638  2128 S    ??       Fri Nov  6 14:45:00 2026 /Users/me/.vscode/extensions/anthropic.claude-code/resources/native-binary/claude --output-format stream-json
 2128   764 S    ??       Fri Nov  6 11:59:32 2026 /Applications/Visual Studio Code.app/Contents/MacOS/Electron --type=utility
 9001  2000 S+   ttys003  Sun Nov  8 09:56:06 2026 claude --model opus -n fix-auth
 9002  9001 Z    ttys003  Sun Nov  8 09:56:07 2026 (zombie)
`;

test('parsePs: macOS ps rows become process records with lstart as the start token', () => {
  const rows = parsePs(PS);
  assert.equal(rows.size, 5);
  const c = rows.get(4638);
  assert.equal(c.ppid, 2128);
  assert.equal(c.state, 'S');
  assert.equal(c.tty, null);
  assert.equal(c.startTicks, 'Fri Nov  6 14:45:00 2026');
  assert.equal(c.startedAt, Date.parse('Fri Nov  6 14:45:00 2026'));
  assert.equal(c.comm, 'claude');
  assert.deepEqual(c.argv.slice(0, 2), ['/Users/me/.vscode/extensions/anthropic.claude-code/resources/native-binary/claude', '--output-format']);
});

test('parsePs: an app bundle names the process by its app, with spaces intact', () => {
  const code = parsePs(PS).get(2128);
  assert.equal(code.app, 'Visual Studio Code');
  assert.equal(code.comm, 'Visual Studio Code');
  assert.equal(parsePs(PS).get(4638).app, null);
});

test('parsePs: a tty and a zombie state are kept', () => {
  const rows = parsePs(PS);
  assert.equal(rows.get(9001).tty, 'ttys003');
  assert.equal(rows.get(9001).state, 'S');
  assert.equal(rows.get(9002).state, 'Z');
});
