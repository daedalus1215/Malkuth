// While a chat's Terminal tab is up, the keys go to the agent's terminal: the arrows, Enter, Tab (Shift+Tab),
// Escape and Ctrl+C press what the ⋯ menu's "Send a key" buttons do, so answering a prompt needs no menu
// (public/panel.js termKey, public/app/keyboard.js, public/keys.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Panel } from '../public/panel.js';

const ev = (key, mods = {}) => ({ key, isComposing: false, ...mods });
const panel = (tab, control = true) => Object.assign(Object.create(Panel.prototype), { tab, agent: { control } });

test('term keys: while the Terminal tab is up, the physical keys map to the ones the ⋯ menu sends', () => {
  const p = panel('term');
  assert.equal(p.termKey(ev('ArrowUp')), 'Up');
  assert.equal(p.termKey(ev('ArrowDown')), 'Down');
  assert.equal(p.termKey(ev('ArrowLeft')), 'Left');
  assert.equal(p.termKey(ev('ArrowRight')), 'Right');
  assert.equal(p.termKey(ev('Enter')), 'Enter');
  assert.equal(p.termKey(ev('Tab')), 'Tab');
  assert.equal(p.termKey(ev('Tab', { shiftKey: true })), 'BTab');
  assert.equal(p.termKey(ev('Escape')), 'Escape');
  assert.equal(p.termKey(ev('c', { ctrlKey: true })), 'C-c');
  assert.equal(p.termKey(ev('C', { ctrlKey: true })), 'C-c');
});

test('term keys: other tabs, no agent in tmux, and chords the terminal has no key for send nothing', () => {
  assert.equal(panel('feed').termKey(ev('ArrowUp')), null);
  assert.equal(panel('changes').termKey(ev('Enter')), null);
  assert.equal(panel('term', false).termKey(ev('Enter')), null, 'no agent running in tmux');
  const p = panel('term');
  assert.equal(p.termKey(ev('ArrowUp', { isComposing: true })), null, 'mid-composition');
  assert.equal(p.termKey(ev('Tab', { ctrlKey: true })), null);
  assert.equal(p.termKey(ev('Enter', { shiftKey: true })), null, 'Shift+Enter stays the message box\'s new line');
  assert.equal(p.termKey(ev('c', { ctrlKey: true, shiftKey: true })), null);
  assert.equal(p.termKey(ev('a')), null, 'letters still belong to the map');
});

test('term keys: the app sends them to the chat the keys go to, and the sheet says so', async () => {
  const src = fs.readFileSync(new URL('../public/app/keyboard.js', import.meta.url), 'utf8');
  assert.match(src, /const key = ap\?\.termKey\(e\);\s*\n\s*if \(key\) \{ e\.preventDefault\(\); void ap\.key\(key\); return; \}/);
  const { keySections } = await import('../public/keys.js');
  const sel = keySections().find((s) => s.title === 'The selected agent').rows.map(([a, b]) => `${a} | ${b}`);
  assert.ok(sel.some((r) => r.includes('Ctrl+C') && r.includes('Terminal tab') && r.includes('Send a key')));
});