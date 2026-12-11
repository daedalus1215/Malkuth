// What each piece does under Edo, Sengoku and Human (japan/does.js and wc3town/js/does.js, read through Town
// flow's does.js): every piece in each sheet's Build menu has a line of its own, and the other era's own piece as it's
// drawn there; its card and its menu button say the same one; the live lines keep City's rules in the sheet's words
// (a kago, a cart, carts and packhorse trains, a teahouse's bench, a tavern's door, the aqueduct); a piece shown in
// another sheet says that sheet's line; and kept, not drawn, its own sheet's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-sheets-does-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { DOES: JAPAN } = await import('../public/themes/japan/does.js');
const { DOES: CITY } = await import('../public/themes/city/js/does.js');
const { LOOKS, lineOf } = await import('../public/townflow/does.js');
const { humanDoes } = await import('../public/themes/wc3town/js/does.js');
const { stopSays, yardSays, working } = await import('../public/themes/city/js/does.js');
const HUMAN = humanDoes({ LOOKS, stopSays, yardSays, working }); // (Human's table, as wc3town.js makes it)
const { PIECES } = await import('../public/themes/japan/build.js');
const { setTickets } = await import('../public/tickets.js');

const japan = THEMES.japan;
const human = THEMES.wc3town;
const T0 = Date.parse('2026-12-01T12:00:00Z');
const PARK = { park: { opened: '2026-11-20' } };
const world = (states) => ({ t: 1, wake() {}, ents: new Map(Object.entries(states).map(([id, vs], i) => [id, { id, station: i, a: { vs, title: id, harness: 'claude' } }])) });
const fresh = (items = {}) => { B.setWall(() => T0); setTickets({ prompts: 100000, tools: 100000 }); B.adoptItems({ items }, PARK); setTheme('city'); };
const wearEra = (era) => { japan.setEra(era); setTheme('japan'); };
const own = (kind) => kind.split(':')[1];

/** Every kind in the theme's Build menu has a line in table, a sentence, and the table no line for a kind not there. */
function everyLine(theme, table, extra = []) {
  const kinds = theme.catalog().map((c) => own(c.kind));
  for (const k of kinds) {
    const L = lineOf(table[k]);
    assert.ok(L, `${k}: a line`);
    assert.match(L.does, /^[A-Z].*\.$/, `${k}: a sentence, its first letter big, a full stop at its end`);
    assert.doesNotMatch(L.does, /^As City's/, `${k}: its own words`);
  }
  assert.deepEqual(Object.keys(table).sort(), [...kinds, ...extra].sort());
  for (const c of theme.catalog()) assert.equal(c.does, lineOf(table[own(c.kind)]).does, `${c.kind}: the menu's line is the table's`);
}

test('Edo and Sengoku: a line for each piece in the menu, and for the other era\'s own piece as drawn there', () => {
  fresh();
  wearEra('edo');
  everyLine(japan, JAPAN.edo, ['noh']);
  wearEra('sengoku');
  everyLine(japan, JAPAN.sengoku, ['bathhouse']);
  for (const era of ['edo', 'sengoku']) assert.deepEqual(Object.keys(JAPAN[era]).sort(), Object.keys(PIECES[era]).sort(), `${era}: every piece in build.js`);
  setTheme('city');
});

test('Human: a line for each piece in the menu, the church among them', () => {
  fresh();
  setTheme('wc3town');
  everyLine(human, HUMAN);
  setTheme('city');
});

test('a City piece shown in a sheet: the sheet\'s line on its card, and its live line in the sheet\'s words', () => {
  fresh({ 'item:b': { kind: 'busstop', at: [23, 23], built: T0 }, 'item:y': { kind: 'yard', at: [40, 40], built: T0 }, 'item:p': { kind: 'pocket', at: [24, 20], built: T0 } });
  wearEra('edo');
  assert.equal(japan.itemInfo('item:b').does, JAPAN.edo.kagostand.does);
  assert.equal(japan.itemInfo('item:b').says, 'it faces no street, so no kago stops: turn it to one');
  assert.match(japan.itemInfo('item:y').says, /\bcarts call\b/, 'its carts, not lorries');
  assert.equal(japan.itemInfo('item:p').does, LOOKS);
  wearEra('sengoku');
  assert.match(japan.itemInfo('item:y').says, /\bpackhorse trains call\b/);
  setTheme('wc3town');
  assert.equal(human.itemInfo('item:b').does, HUMAN.waystone.does);
  assert.equal(human.itemInfo('item:b').says, 'it faces no street, so no cart stops: turn it to one');
  assert.match(human.itemInfo('item:y').says, /\bpeasants call\b/);
  setTheme('city');
  assert.equal(THEMES.city.itemInfo('item:b').says, 'it faces no street, so no bus stops: turn it to one', 'City\'s own words, as they were');
  assert.match(THEMES.city.itemInfo('item:y').says, /\blorries call\b/);
});

test('the teahouse\'s bench seats four, the tavern\'s door six: one for each agent at work', () => {
  fresh({ 'item:c': { kind: 'cafe', at: [20, 20], built: T0 - 864e5 } });
  B.hear(world({ a: 'idle' }));
  wearEra('edo');
  assert.equal(japan.itemInfo('item:c').says, 'nobody on its bench now');
  B.hear(world({ a: 'tool', b: 'thinking', c: 'idle' }));
  assert.equal(japan.itemInfo('item:c').says, '2 on its bench: one for each agent at work, 4 at most');
  B.hear(world({ a: 'tool', b: 'thinking', c: 'responding', d: 'tool', e: 'tool' }));
  assert.equal(japan.itemInfo('item:c').says, '4 on its bench: one for each agent at work, 4 at most', 'five at work: four on the bench, as it\'s drawn');
  setTheme('wc3town');
  assert.equal(human.itemInfo('item:c').says, '5 at its door: one for each agent at work');
  setTheme('city');
});

test('the tag board: the agents on it, and those waiting on you, in the era\'s words', () => {
  fresh({ 'item:st': { kind: 'station', at: [20, 16], built: T0 } });
  B.hear(world({ a: 'blocked', b: 'tool', c: 'idle' }));
  wearEra('edo');
  assert.match(japan.itemInfo('item:st').says, /^3 agents on its tag board, 1 calling for you/);
  wearEra('sengoku');
  assert.match(japan.itemInfo('item:st').says, /^3 agents on its tag board, 1 awaiting orders/);
  setTheme('wc3town');
  assert.doesNotMatch(human.itemInfo('item:st').says || '', /board/, 'the barracks has no board');
  setTheme('city');
});

test('the stadium\'s counterparts: their own words, and City\'s score as what they show now', () => {
  fresh({ 'item:s': { kind: 'stadium', at: [20, 20], built: T0 } });
  const score = () => { B.hear(world({ a: 'tool', b: 'thinking', c: 'idle' })); B.hear(world({ a: 'tool', b: 'thinking', c: 'done' })); };
  wearEra('edo');
  score();
  assert.match(japan.itemInfo('item:s').does, /^Its crowd in the stands/);
  assert.equal(japan.itemInfo('item:s').says, '2 at work, 1 finished');
  setTheme('wc3town');
  score();
  assert.match(human.itemInfo('item:s').does, /gets to its feet when an agent finishes/);
  assert.equal(human.itemInfo('item:s').says, '2 at work, 1 finished');
  setTheme('city');
});

test('Edo\'s aqueduct: City\'s grid in water words; kept, not drawn in Sengoku and Human, City\'s line', () => {
  fresh({ 'item:n': { kind: 'nuclear', at: [30, 30], built: T0 }, 'item:py': { kind: 'pylon', at: [60, 60], built: T0 } });
  wearEra('edo');
  assert.equal(japan.itemInfo('item:n').does, JAPAN.edo.watergate.does);
  assert.match(japan.itemInfo('item:n').says, /waters no wards yet: run well-heads from it/);
  assert.match(japan.itemInfo('item:py').says, /^nothing to join: .* · no water on its main: join it to a water source$/);
  for (const sheet of [() => wearEra('sengoku'), () => setTheme('wc3town')]) {
    sheet();
    const hidden = B.hiddenItems();
    assert.equal(hidden.find((h) => h.id === 'item:py').does, lineOf(CITY.pylon).does);
    assert.equal(hidden.find((h) => h.id === 'item:n').does, lineOf(CITY.nuclear).does);
  }
  setTheme('city');
});

test('kept, not drawn: an era\'s piece in Human, and Human\'s church in Japan, say their own sheet\'s line', () => {
  fresh({ 'item:bh': { kind: 'japan.edo:bathhouse', at: [20, 20], built: T0 }, 'item:ch': { kind: 'wc3town.human:church', at: [30, 20], built: T0 } });
  setTheme('wc3town');
  assert.equal(B.hiddenItems().find((h) => h.id === 'item:bh').does, JAPAN.edo.bathhouse.does);
  wearEra('sengoku');
  assert.equal(B.hiddenItems().find((h) => h.id === 'item:ch').does, HUMAN.church.does);
  assert.equal(japan.itemInfo('item:bh').does, JAPAN.sengoku.bathhouse.does, 'Edo\'s bathhouse, drawn in Sengoku: Sengoku\'s line');
  setTheme('city');
});

test('the pieces only for looks show nothing now; a piece turned for its colour says how', () => {
  fresh({ 'item:w': { kind: 'watertower', at: [20, 20], built: T0 }, 'item:m': { kind: 'mast', at: [24, 20], built: T0 } });
  wearEra('edo');
  assert.match(japan.itemInfo('item:w').says, /turn it for its buckets/);
  assert.equal(japan.itemInfo('item:m').says, undefined);
  wearEra('sengoku');
  assert.match(japan.itemInfo('item:w').says, /turn it for its cloth/);
  setTheme('wc3town');
  assert.match(human.itemInfo('item:w').says, /turn it for its banner/);
  assert.equal(human.itemInfo('item:m').says, undefined);
  setTheme('city');
});

test('the bathhouse steams and the Noh actor dances while agents work (spec §5.5), and their cards say so now', () => {
  const live = (n) => ({ busy: () => n });
  for (const era of ['edo', 'sengoku']) {
    for (const k of ['bathhouse', 'noh']) {
      const L = lineOf(JAPAN[era][k]);
      assert.notEqual(L.does, LOOKS, `${era} ${k}: not for looks`);
      assert.match(L.now('x', live(0)), /no agents at work$/);
      assert.match(L.now('x', live(2)), /2 agents at work$/);
    }
  }
});
