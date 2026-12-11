import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseMenu, _test } from '../lib/tmux.js';
import { which } from '../lib/util.js';

const fixture = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const permission = fixture('claude-permission.txt');

test('parseMenu: a real Claude permission prompt', () => {
  const m = parseMenu(permission);
  assert.equal(m.title, 'Do you want to proceed?');
  assert.equal(m.selected, 1);
  assert.deepEqual(m.options.map((o) => o.n), [1, 2, 3, 4]);
  assert.equal(m.options[3].label, 'No');
  assert.match(m.options[1].label, /from this project$/, 'a wrapped label is joined');
  assert.deepEqual(m.context, ['Bash command', 'Create malkuth-fixture.txt in the working folder', 'touch malkuth-fixture.txt && ls -l malkuth-fixture.txt']);
});

test('parseMenu: two permission prompts for different commands have different signatures', () => {
  const a = parseMenu(permission);
  const b = parseMenu(permission.replaceAll('touch malkuth-fixture.txt && ls -l malkuth-fixture.txt', 'rm -rf ~/important'));
  assert.deepEqual(a.options, b.options);
  assert.notEqual(a.sig, b.sig);
});

test('parseMenu: the signature ignores where the cursor is', () => {
  const moved = permission.replace('❯ 1. Yes', '  1. Yes').replace('   4. No', ' ❯ 4. No');
  const m = parseMenu(moved);
  assert.equal(m.selected, 4);
  assert.equal(m.sig, parseMenu(permission).sig);
});

test('parseMenu: an echoed numbered prompt with the reply under it is not a menu', () => {
  const idle = fixture('claude-idle-echo.txt');
  assert.match(idle, /❯ 1\. run the shell command/);
  assert.equal(parseMenu(idle), null);
});

test('parseMenu: a menu with output after it has been answered', () => {
  assert.equal(parseMenu(`${permission}\n● Ran it.\n`), null);
});

test('parseMenu: a plain numbered list in a reply is not a menu', () => {
  assert.equal(parseMenu('● Steps:\n  1. one\n  2. two\n'), null);
});

test('parseMenu: a real Claude permission prompt is numbered', () => {
  assert.equal(parseMenu(permission).numbered, true);
});

const trust = fixture('claude-trust.txt');

test('parseMenu: Claude\'s folder-trust dialog, which has no numbers', () => {
  const m = parseMenu(trust);
  assert.ok(m, 'detected');
  assert.equal(m.title, 'Trust this folder?');
  assert.equal(m.numbered, false);
  assert.deepEqual(m.options, [{ n: 1, label: 'No, exit' }, { n: 2, label: 'Yes, I trust this folder' }]);
  assert.equal(m.selected, 1, 'the cursor starts on "No, exit"');
  assert.equal(m.context[0], 'Accessing workspace:');
  assert.ok(m.context.includes('/home/me/projects/demo'), 'shows which folder');
  assert.ok(!m.context.includes('Security guide'));
});

test('parseMenu: the trust dialog\'s cursor can be followed, and the signature ignores it', () => {
  const moved = trust.replace(' ❯ No, exit\n   Yes, I trust', '   No, exit\n ❯ Yes, I trust');
  const m = parseMenu(moved);
  assert.equal(m.selected, 2);
  assert.equal(m.sig, parseMenu(trust).sig);
});

test('parseMenu: the trust dialog with output under it has been answered', () => {
  assert.equal(parseMenu(`${trust}\n● Hello! What can I help with?\n`), null);
});

test('parseMenu: a message typed over several lines in Claude\'s input box is not a menu', () => {
  const rule = '─'.repeat(100);
  for (const footer of ['  ⏵⏵ accept edits on (shift+tab to cycle)', '  ? for shortcuts', '']) {
    const box = `● Done.\n\n${rule}\n❯ first line of a message\n  second line of it\n${rule}\n${footer}\n`;
    assert.equal(parseMenu(box), null, footer || 'no footer');
  }
});

test('parseMenu: an unnumbered list needs a footer that says Enter picks', () => {
  const list = ' Pick one:\n ❯ red\n   green\n   blue\n';
  assert.equal(parseMenu(list), null);
  assert.equal(parseMenu(`${list}\n Esc to cancel\n`), null);
  const m = parseMenu(`${list}\n ↑/↓ to move · Enter to select\n`);
  assert.deepEqual(m.options.map((o) => o.label), ['red', 'green', 'blue']);
  assert.equal(m.title, 'Pick one:');
});

function withTerminal(value, fn) {
  const prev = process.env.MALKUTH_TERMINAL;
  if (value == null) delete process.env.MALKUTH_TERMINAL; else process.env.MALKUTH_TERMINAL = value;
  try { fn(); } finally { if (prev === undefined) delete process.env.MALKUTH_TERMINAL; else process.env.MALKUTH_TERMINAL = prev; }
}

test('terminalCommand: a plain shell drops the "run this" flag of a custom terminal', () => {
  const { terminalCommand } = _test;
  withTerminal('alacritty -e', () => {
    assert.deepEqual(terminalCommand('/w', []), ['alacritty']);
    assert.deepEqual(terminalCommand('/w', ['tmux', 'attach']), ['alacritty', '-e', 'tmux', 'attach'], 'commands keep it');
  });
  withTerminal('kitty --single-instance --', () => assert.deepEqual(terminalCommand('/w', []), ['kitty', '--single-instance']));
  withTerminal('my-term', () => assert.deepEqual(terminalCommand('/w', []), ['my-term']));
});

test('terminalCommand: xdg-terminal-exec opens a plain shell in the folder', { skip: !which('xdg-terminal-exec') }, () => {
  withTerminal(null, () => {
    const cmd = _test.terminalCommand('/w/proj', []);
    assert.ok(cmd.includes('--dir=/w/proj'));
    assert.ok(cmd.includes('xdg-terminal-exec'));
    const run = cmd.slice(cmd.lastIndexOf('--') + 1);
    assert.deepEqual(run.slice(0, 2), ['sh', '-c'], 'the shell changes into the folder itself, so a single-instance terminal cannot drop it');
    assert.equal(run[run.length - 1], '/w/proj');
  });
});

test('tmux formats: fields are split on ":", which tmux prints as is, never on a tab, which it may escape', () => {
  // A tmux server started without a UTF-8 locale (over ssh, with no LANG) prints a tab in a -F format as `\t`.
  assert.equal(_test.FS, ':');
  assert.equal(_test.fmt('#{pane_pid}', '#{session_name}'), '#{pane_pid}:#{session_name}');
});

test('filesCommand: MALKUTH_FILES, else the desktop\'s own (open on macOS, xdg-open on Linux)', () => {
  const { filesCommand } = _test;
  const keep = process.env.MALKUTH_FILES;
  try {
    process.env.MALKUTH_FILES = 'nautilus --new-window';
    assert.deepEqual(filesCommand('/w/proj'), ['nautilus', '--new-window', '/w/proj']);
    delete process.env.MALKUTH_FILES;
    const cmd = filesCommand('/w/proj');
    if (process.platform === 'darwin') assert.deepEqual(cmd, ['open', '/w/proj']);
    else if (which('xdg-open')) assert.deepEqual(cmd.slice(-2), ['xdg-open', '/w/proj']);
    else assert.equal(cmd, null);
  } finally {
    if (keep === undefined) delete process.env.MALKUTH_FILES;
    else process.env.MALKUTH_FILES = keep;
  }
});

