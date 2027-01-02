// Closing a chat vs letting the map pick-out go (public/app/close-action.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { escapeClose } from '../public/app/close-action.js';

const main = {};
const pin = {};

test('closing the open chat keeps the map pick-out', () => {
  assert.equal(escapeClose(main, { main, mainOpen: true }), 'close');
});

test('closing again, the chat already shut, lets the map pick-out go', () => {
  assert.equal(escapeClose(null, { main, mainOpen: false }), 'deselect');
  assert.equal(escapeClose(main, { main, mainOpen: false }), 'deselect');
});

test('closing a pinned chat lets that pin go, whether the main panel is open or not', () => {
  assert.equal(escapeClose(pin, { main, mainOpen: true }), 'unpin');
  assert.equal(escapeClose(pin, { main, mainOpen: false }), 'unpin');
});

test('picking the selected chat again reopens it and leaves the map pick-out', () => {
  const sel = fs.readFileSync(new URL('../public/app/selection.js', import.meta.url), 'utf8');
  const fn = sel.match(/function select\([\s\S]*?\n\}/)[0];
  assert.match(fn, /id === store\.selected/);
  assert.match(fn, /if \(!panel\.isOpen\)/);
  // the early return is before lots and the group are cleared
  assert.ok(fn.indexOf('id === store.selected') < fn.indexOf('setPickedLots'));
  assert.ok(fn.indexOf('id === store.selected') < fn.indexOf('setGroup(null)'));
});

test('the panel\'s × and Esc shut the chat without clearing the map pick-out', () => {
  const sel = fs.readFileSync(new URL('../public/app/selection.js', import.meta.url), 'utf8');
  const fn = sel.match(/function closePanel\(\) \{[\s\S]*?\n\}/)[0];
  assert.match(fn, /panel\.close\(\)/);
  assert.doesNotMatch(fn, /store\.selected|world\.selected|setPickedLots|pickOutLot|setGroup/);
  const panels = fs.readFileSync(new URL('../public/app/panels.js', import.meta.url), 'utf8');
  assert.match(panels, /onClose: \(self\) => \(self === panel \? closePanel\(\) : unpin\(self\.id\)\)/);
  const keys = fs.readFileSync(new URL('../public/app/keyboard.js', import.meta.url), 'utf8');
  assert.match(keys, /escapeClose\(ap, \{ main: panel, mainOpen: panel\.isOpen \}\)/);
  assert.match(keys, /act === 'unpin'\) unpin\(ap\.id\)/);
  assert.match(keys, /act === 'close'\) closePanel\(\)/);
  assert.match(keys, /else select\(null\)/);
  const app = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /if \(!closePanel\(\)\) select\(null\)/);
});

test('Stop deselects a selected chat even when its panel is shut', () => {
  const panels = fs.readFileSync(new URL('../public/app/panels.js', import.meta.url), 'utf8');
  assert.match(panels, /ids\.has\(panel\.id\) \|\| ids\.has\(store\.selected\)/);
});

test('the chat menu reopens a selected-but-shut chat before a panel action', () => {
  const menu = fs.readFileSync(new URL('../public/app/chatmenu.js', import.meta.url), 'utf8');
  assert.match(menu, /const show = \(id\) => select\(id\)/);
});

test('a selected row closes its chat only while the chat is open', () => {
  const sel = fs.readFileSync(new URL('../public/app/selection.js', import.meta.url), 'utf8');
  assert.match(sel, /const rowTarget = \(id\) => id === store\.selected && panel\.isOpen \? null : id/);
  const chrome = fs.readFileSync(new URL('../public/app/chrome.js', import.meta.url), 'utf8');
  const sleepers = fs.readFileSync(new URL('../public/app/sleepers.js', import.meta.url), 'utf8');
  assert.match(chrome, /const id = rowTarget\(row\.dataset\.id\)/);
  assert.equal([...sleepers.matchAll(/select\(rowTarget\(row\.dataset\.id\)\)/g)].length, 2);
});

test('reopening a shut chat takes the keys', () => {
  const sel = fs.readFileSync(new URL('../public/app/selection.js', import.meta.url), 'utf8');
  const fn = sel.match(/function reopenPanel\(a\) \{[\s\S]*?\n\}/)[0];
  assert.match(fn, /setActivePanel\(panel\)/);
  assert.match(fn, /world\.focusOn\(a\.id\)/);
  assert.match(fn, /revealInList\(a\.id\)/);
});
