import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// A private tmux server for these tests (its own socket dir), set before lib/tmux.js copies the environment.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-tmux-'));
process.env.TMUX_TMPDIR = tmp;
delete process.env.TMUX;
const { tmux, newSession, onlyPane } = await import('../lib/tmux.js');
let hasTmux = true;
try { execFileSync('tmux', ['-V'], { stdio: 'ignore' }); } catch { hasTmux = false; }
test.after(async () => {
  await tmux(['kill-server']).catch(() => {});
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('newSession: its terminals close when it ends, even with detach-on-destroy off in tmux.conf', { skip: !hasTmux }, async () => {
  await tmux(['start-server', ';', 'set-option', '-g', 'detach-on-destroy', 'off']);
  await newSession({ name: 'agent-x', cwd: tmp, argv: ['sleep', '30'] });
  assert.equal((await tmux(['show-options', '-t', '=agent-x:', '-v', 'detach-on-destroy'])).trim(), 'on');
  assert.equal((await tmux(['show-options', '-g', '-v', 'detach-on-destroy'])).trim(), 'off', 'the global setting is left alone');
});

test('onlyPane: true for a lone pane, false once the session has another', { skip: !hasTmux }, async () => {
  await newSession({ name: 'agent-y', cwd: tmp, argv: ['sleep', '30'] });
  const pane = (await tmux(['display-message', '-p', '-t', '=agent-y:', '#{pane_id}'])).trim();
  assert.equal(await onlyPane(pane), true);
  await tmux(['split-window', '-t', pane, 'sleep', '30']);
  assert.equal(await onlyPane(pane), false);
});
