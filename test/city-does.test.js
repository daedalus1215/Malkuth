// What each piece in the city does (public/themes/city/js/does.js, read through Town flow's does.js): every kind in
// City's Build menu has a line; its card and its Build menu button say the same one, from the one table; the live
// lines say what it shows now (the stadium's score, who's at the café, a station's board, a stop by no street); and
// under Japan's eras a City piece says the era's line (test/sheets-does.test.js has the eras' and Human's tables).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-city-does-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { DOES } = await import('../public/themes/city/js/does.js');
const { DOES: JAPAN } = await import('../public/themes/japan/does.js');
const { LOOKS, lineOf } = await import('../public/townflow/does.js');
const { setTickets } = await import('../public/tickets.js');
const { SHEET } = await import('../public/themes/city.js');

const city = THEMES.city;
const japan = THEMES.japan;
const T0 = Date.parse('2026-12-01T12:00:00Z');
const world = (states) => ({ t: 1, wake() {}, ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: id, harness: 'claude' } }])) });
const fresh = () => { B.setWall(() => T0); setTickets({ prompts: 100000, tools: 100000 }); B.adoptItems({ items: {} }, { park: { opened: '2026-11-20' } }); setTheme('city'); };
/** Every kind in City's menu, put down in a row on the lawns (adopted as the server would have them). */
function everyKind() {
  const items = {};
  city.catalog().forEach((c, i) => { items[`item:${c.kind}`] = { kind: c.kind, at: [-60 + (i % 6) * 4, -60 + Math.floor(i / 6) * 4], built: T0 }; });
  B.adoptItems({ items }, { park: { opened: '2026-11-20' } });
}

test('the table is City\'s sheet data: what the sheet hands Town flow', () => {
  assert.equal(SHEET.does, DOES);
});

test('every kind in City\'s Build menu has a line, and the table has none for a kind not in it', () => {
  fresh();
  const kinds = city.catalog().map((c) => c.kind);
  assert.ok(kinds.length >= 18);
  for (const k of kinds) {
    const L = lineOf(DOES[k]);
    assert.ok(L, `${k}: a line`);
    assert.match(L.does, /^[A-Z].*\.$/, `${k}: a sentence, its first letter big, a full stop at its end`);
  }
  assert.deepEqual(Object.keys(DOES).sort(), [...kinds].sort());
});

test('its Build menu button and its card say the same line, from the one table', () => {
  fresh();
  everyKind();
  for (const c of city.catalog()) {
    assert.equal(c.does, lineOf(DOES[c.kind]).does, `${c.kind}: the menu's line is the table's`);
    assert.equal(city.itemInfo(`item:${c.kind}`).does, c.does, `${c.kind}: the card's is the menu's`);
  }
});

test('the pieces only for looks say so, and show nothing now', () => {
  fresh();
  everyKind();
  for (const k of ['shop', 'pocket', 'fountain', 'bridge', 'mast']) {
    assert.equal(city.itemInfo(`item:${k}`).does, LOOKS, k);
    assert.equal(city.itemInfo(`item:${k}`).says, undefined, `${k}: nothing live`);
  }
  assert.equal(city.itemInfo('item:watertower').does, LOOKS);
  assert.match(city.itemInfo('item:watertower').says, /turn it for its band/, 'and how to change its colour');
});

test('the stadium\'s live line: at work and finished, as its scoreboard has them', () => {
  fresh();
  B.adoptItems({ items: { 'item:s': { kind: 'stadium', at: [20, 20], built: T0 } } }, { park: { opened: '2026-11-20' } });
  B.hear(world({ a: 'tool', b: 'thinking', c: 'idle' }));
  B.hear(world({ a: 'tool', b: 'thinking', c: 'done' }));
  assert.equal(city.itemInfo('item:s').says, '2 at work, 1 finished');
  assert.match(city.itemInfo('item:s').does, /cheers when an agent finishes/);
});

test('the café\'s live line: one at its tables for each agent at work, then its window', () => {
  fresh();
  B.adoptItems({ items: { 'item:c': { kind: 'cafe', at: [20, 20], built: T0 - 864e5 } } }, { park: { opened: '2026-11-20' } });
  B.hear(world({ a: 'idle' }));
  assert.equal(city.itemInfo('item:c').says, 'nobody at its tables now');
  B.hear(world({ a: 'tool', b: 'thinking', c: 'responding', d: 'idle' }));
  assert.equal(city.itemInfo('item:c').says, '3 at its tables: one for each agent at work');
  B.hear(world({ a: 'tool', b: 'thinking', c: 'responding', d: 'tool', e: 'tool' }));
  assert.equal(city.itemInfo('item:c').says, '4 at its tables and 1 in its window: one for each agent at work');
});

test('a station\'s board and a bus stop by no street, said', () => {
  fresh();
  B.adoptItems({ items: { 'item:st': { kind: 'station', at: [20, 16], built: T0 }, 'item:b': { kind: 'busstop', at: [23, 23], built: T0 } } }, { park: { opened: '2026-11-20' } });
  B.hear(world({ a: 'blocked', b: 'tool', c: 'idle' }));
  assert.match(city.itemInfo('item:st').says, /^3 agents on its board, 1 needing you/);
  assert.equal(city.itemInfo('item:b').says, 'it faces no street, so no bus stops: turn it to one');
});

test('under Japan\'s eras: a City piece says the era\'s line, not City\'s, on its card as in its menu', () => {
  fresh();
  B.adoptItems({ items: { 'item:c': { kind: 'cafe', at: [20, 20], built: T0 }, 'item:p': { kind: 'pocket', at: [24, 20], built: T0 } } }, { park: { opened: '2026-11-20' } });
  japan.setEra('edo');
  setTheme('japan');
  const menu = japan.catalog();
  const chaya = menu.find((c) => c.kind === 'japan.edo:chaya');
  assert.equal(chaya.does, lineOf(JAPAN.edo.chaya).does);
  assert.notEqual(chaya.does, lineOf(DOES.cafe).does);
  assert.equal(japan.itemInfo('item:c').does, chaya.does, 'City\'s café, shown as the teahouse: the same');
  assert.equal(japan.itemInfo('item:p').does, LOOKS, 'for looks, as it is');
  setTheme('city');
});

test('kept, not drawn: its own sheet\'s line, in the Build menu\'s list', () => {
  fresh();
  B.adoptItems({ items: { 'item:py': { kind: 'pylon', at: [20, 20], built: T0 } } }, { park: { opened: '2026-11-20' } });
  japan.setEra('sengoku');
  setTheme('japan');
  const [h] = B.hiddenItems();
  assert.match(h.name, /^Pylon · not drawn in/);
  assert.equal(h.does, lineOf(DOES.pylon).does);
  setTheme('city');
});
