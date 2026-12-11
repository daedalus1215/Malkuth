// The terminal an agent ran in, remembered after it exits (lib/terminals.js): what's kept, when it counts as still
// open, and the line that resumes the session at its prompt.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-terminals-'));
process.env.XDG_STATE_HOME = tmp;
const { termOf, sameTerm, stillOpen, canTell, resumeLine } = await import('../lib/terminals.js');
const { Memory, STATE_FILE } = await import('../lib/state.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const T = Date.parse('2026-11-23T12:00:00Z');
const win = (over = {}) => ({ address: '0xa1', pid: 500, workspace: { name: '3' }, title: 'zsh', class: 'Alacritty', ...over });

test('kept: a plain window (its address and owner), a tmux pane, but not a pane that is the agent itself', () => {
  assert.deepEqual(termOf({ address: '0xa1', pid: 500, workspace: '3', title: 't', class: 'Alacritty' }, 900, T),
    { address: '0xa1', pid: 500, seenAt: T }, 'nothing that changes while it is open');
  assert.deepEqual(termOf({ address: '0xb2', pid: 600, tmux: { pid: 700, pane: '%4', session: 'work' } }, 900, T),
    { address: '0xb2', pid: 600, pane: '%4', session: 'work', seenAt: T }, 'a shell in tmux that ran the agent');
  assert.deepEqual(termOf({ address: null, class: 'tmux', tmux: { pid: 700, pane: '%4', session: 'work' } }, 900, T),
    { pane: '%4', session: 'work', seenAt: T }, 'a pane nobody is attached to');
  assert.equal(termOf({ address: '0xb2', pid: 600, tmux: { pid: 900, pane: '%5', session: 'g' } }, 900, T), null,
    "malkuth's own session: the pane runs the agent, and closes when it exits");
  assert.equal(termOf({ address: 'mac:1:ttys001', workspace: null, class: 'Terminal' }, 900, T), null, 'no owner pid to tell it by');
  assert.equal(termOf(null, 900, T), null);
  assert.equal(sameTerm({ address: '0xa1', pid: 500, seenAt: 1 }, { address: '0xa1', pid: 500, seenAt: 2 }), true);
  assert.equal(sameTerm({ address: '0xa1', pid: 500 }, { address: '0xa1', pid: 501 }), false);
});

test('a window is still open while its address has the same owner, and no agent is in it', () => {
  const t = { address: '0xa1', pid: 500 };
  const env = { clients: [win()], panes: [] };
  assert.deepEqual(stillOpen(t, env, new Set()), { workspace: '3', title: 'zsh', app: 'Alacritty', window: true, tmux: null, shell: null });
  assert.equal(stillOpen(t, { clients: [win({ pid: 501 })], panes: [] }, new Set()), null, 'a new window at the same address');
  assert.equal(stillOpen(t, { clients: [], panes: [] }, new Set()), null, 'closed');
  assert.equal(stillOpen(t, env, new Set(['0xa1'])), null, 'another agent runs in it now');
  assert.equal(canTell(t, { clients: null, panes: [] }), false, "Hyprland couldn't be asked: not gone, just unknown");
  assert.equal(canTell(t, env), true);
});

test('a tmux pane is still open while the pane is, and says whether it is at a shell prompt', () => {
  const t = { address: '0xb2', pid: 600, pane: '%4', session: 'work' };
  const pane = (cmd) => ({ pane: '%4', session: 'work', cmd });
  assert.deepEqual(stillOpen(t, { clients: [win({ address: '0xb2', pid: 600 })], panes: [pane('zsh')] }, new Set()),
    { workspace: '3', title: 'zsh', app: 'Alacritty', window: true, tmux: 'work', shell: true });
  assert.equal(stillOpen(t, { clients: [], panes: [pane('-bash')] }, new Set()).shell, true, 'a login shell');
  const busy = stillOpen(t, { clients: [], panes: [pane('vim')] }, new Set());
  assert.equal(busy.shell, false, 'something else runs in it now: nothing is typed there');
  assert.equal(busy.window, false, 'its window has gone: a terminal is opened on the pane instead');
  assert.equal(stillOpen(t, { clients: null, panes: [] }, new Set()), null, 'the pane is gone');
  assert.equal(stillOpen(t, { clients: null, panes: [{ ...pane('zsh'), session: 'other' }] }, new Set()), null, 'a pane id in another server');
  assert.equal(stillOpen(t, { clients: null, panes: [pane('zsh')] }, new Set(['%4'])), null, 'an agent runs in the pane now');
  assert.equal(canTell(t, { clients: null, panes: [] }), true, 'tmux answers for a pane');
});

test('the resume line: into its folder, then its command by name, quoted only where it needs to be', () => {
  assert.equal(resumeLine({ argv: ['/home/u/.local/bin/claude', '--resume', '0b9c-41', '--model', 'claude-opus-5-5'], cwd: '/home/u/Projects/app' }),
    'cd -- /home/u/Projects/app && claude --resume 0b9c-41 --model claude-opus-5-5');
  assert.equal(resumeLine({ argv: ['/usr/bin/omp', '--restore=/home/u/My Sessions/s.jsonl'], cwd: "/home/u/it's here" }),
    `cd -- '/home/u/it'\\''s here' && omp '--restore=/home/u/My Sessions/s.jsonl'`);
});

test('memory: terminals are kept across restarts, and forgotten a week after their session was last seen', () => {
  const m = new Memory();
  m.observe([], T); // (the first observe wakes it: it saves only once it has)
  m.terms.set('claude:old', { address: '0xa1', pid: 500, seenAt: T });
  m.save(T, true);
  assert.deepEqual(JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')).terms, { 'claude:old': { address: '0xa1', pid: 500, seenAt: T } });
  const again = new Memory();
  assert.deepEqual(again.terms.get('claude:old'), { address: '0xa1', pid: 500, seenAt: T });
  again.observe([], T + 6 * 86400e3);
  assert.ok(again.terms.has('claude:old'));
  again.observe([], T + 8 * 86400e3);
  assert.equal(again.terms.has('claude:old'), false);
});
