// The right-click on lots picked out (docs/specs/chat-list.md §11.4): which menu a right-click opens when a drag has
// picked lots and chats out together — the set of lots' menu on a lot's ground and on a building of a session done
// with, the chats' pick-out menu on a live chat that's picked out, and the lot's own menu when nothing is picked.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-lotmenu-')));
process.env.XDG_STATE_HOME = path.join(tmp, 'state');
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
await import('../public/world.js'); // (first: input.js and world.js import each other, and world.js has to be the one loaded)
const { input } = await import('../public/world/input.js');
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const LOT = '/work/web';
const OTHER = '/work/api';

/** A stand-in world: the hooks it calls, what's under the pointer, and what's picked out. */
function world({ hit = null, ground = null, picked = [], group = null, selected = null, ents = {} }) {
  const calls = [];
  const hook = (name) => (...a) => { calls.push([name, ...a]); return name === 'onLotsMenu' || name === 'onChatMenu'; };
  const w = {
    hooks: { onAreaMenu: hook('onAreaMenu'), onLotsMenu: hook('onLotsMenu'), onChatMenu: hook('onChatMenu'), onItem: hook('onItem'), onPlotMenu: hook('onPlotMenu') },
    placing: null, selected, group: group ? new Set(group) : null, pickedLots: new Set(picked),
    ents: new Map(Object.entries(ents).map(([id, a]) => [id, { id, a }])),
    hitAt: () => hit, groundHit: () => ground, calls,
  };
  for (const [k, f] of Object.entries(input)) if (!(k in w)) w[k] = f;
  return w;
}

const plotOf = (key) => ({ plot: { key, ents: [] } });
const live = { rested: false, key: 'claude:live' };
const rested = { rested: true, key: 'claude:rested' };
const names = (w) => w.calls.map(([n]) => n);

test('a right-click on a picked lot\'s ground opens the set\'s menu, with the whole pick-out', () => {
  const w = world({ hit: plotOf(LOT), picked: [LOT, OTHER] });
  w.menuAt(10, 10);
  assert.deepEqual(w.calls, [['onLotsMenu', [LOT, OTHER], 10, 10]]);
});

test('a building of a session done with on a picked lot asks for the lots, though the drag picked the chats out too', () => {
  const w = world({
    hit: { id: 'claude:7', ...plotOf(LOT) }, ents: { 'claude:7': rested },
    picked: [LOT], group: ['claude:7', 'claude:8'],
  });
  w.menuAt(5, 5);
  assert.deepEqual(names(w), ['onLotsMenu']);
});

test('a live chat picked out keeps its own pick-out\'s menu: that one is about the chats', () => {
  const w = world({
    hit: { id: 'claude:8', ...plotOf(LOT) }, ents: { 'claude:8': live },
    picked: [LOT], group: ['claude:8'],
  });
  w.menuAt(5, 5);
  assert.deepEqual(names(w), ['onChatMenu']);
});

test('the selected chat keeps its own menu on a picked lot too', () => {
  const w = world({ hit: { id: 'claude:8', ...plotOf(LOT) }, ents: { 'claude:8': live }, picked: [LOT], selected: 'claude:8' });
  w.menuAt(5, 5);
  assert.deepEqual(names(w), ['onChatMenu']);
});

test('a lot not picked out: its own menu, and a chat there its own', () => {
  const w = world({ hit: plotOf(LOT), picked: [OTHER] });
  w.menuAt(1, 2);
  assert.deepEqual(w.calls, [['onPlotMenu', { key: LOT, ents: [] }, 1, 2]]);
  const c = world({ hit: { id: 'claude:7', ...plotOf(LOT) }, ents: { 'claude:7': rested }, picked: [OTHER] });
  c.menuAt(3, 4);
  assert.deepEqual(c.calls, [['onChatMenu', 'claude:7', 3, 4]]);
});

test('nothing picked out: a building\'s chat menu, ground the lot\'s', () => {
  const w = world({ hit: { id: 'claude:7', ...plotOf(LOT) }, ents: { 'claude:7': rested } });
  w.menuAt(7, 8);
  assert.deepEqual(names(w), ['onChatMenu']);
  const g = world({ hit: null, ground: plotOf(LOT) });
  g.menuAt(9, 9);
  assert.deepEqual(names(g), ['onPlotMenu']);
});
