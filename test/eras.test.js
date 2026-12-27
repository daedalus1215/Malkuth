// Era themes (public/themes/eras.js, docs/specs/eras.md §2, §3, §9): the shared helper over a theme's ordered sheets;
// Asia read from Japan's old keys and moved over once; City an era theme of one; the ids every arc will need.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-eras-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
// an old page's keys, kept under Japan's id, before Asia's read
kept.set('malkuth.japan.era', JSON.stringify('sengoku'));
kept.set('malkuth.japan.edo.palette', JSON.stringify('B'));
kept.set('malkuth.japan.ambience', JSON.stringify(false));
kept.set('malkuth.japan.tunes', JSON.stringify('hour'));

const { setTheme } = await import('../public/world.js');
const { THEMES, themeById, themeId, ALIASES } = await import('../public/themes/index.js');
const { worn } = await import('../public/townflow/index.js');
const { eraTheme } = await import('../public/themes/eras.js');
const { SHEET: CITY } = await import('../public/themes/city.js');
const { SHEET } = await import('../public/townflow/stores.js');
const { mergeTowns, emptyTowns } = await import('../lib/towns.js');

const asia = THEMES.asia;
const load = (k) => JSON.parse(kept.get(k));

test('Japan is Asia: the old id taken for it, never shown', () => {
  assert.equal(asia.id, 'asia');
  assert.equal(asia.label, 'Asia');
  assert.equal(asia.family, 'city');
  assert.equal(THEMES.japan, undefined, 'not a theme of its own');
  assert.deepEqual(ALIASES, { japan: 'asia' });
  assert.equal(themeId('japan'), 'asia');
  assert.equal(themeId('city'), 'city');
  assert.equal(themeById('japan'), asia);
  assert.equal(setTheme('japan').id, 'asia', '?theme=japan, malkuth.theme = japan');
});

test('Japan\'s keys read, moved over to Asia\'s once, the old left for an older page', () => {
  assert.equal(asia.era(), 'sengoku', 'malkuth.japan.era');
  assert.equal(load('malkuth.asia.era'), 'sengoku');
  assert.equal(load('malkuth.japan.era'), 'sengoku', 'left as it was');
  assert.equal(asia.ambience(), false, 'malkuth.japan.ambience');
  assert.equal(load('malkuth.asia.ambience'), false);
  assert.equal(asia.musicOrder(), 'hour', 'malkuth.japan.tunes');
  assert.equal(load('malkuth.asia.tunes'), 'hour');
  asia.setEra('edo');
  assert.equal(asia.eraSettings().list.find((s) => s.key === 'palette').value, 'B', 'malkuth.japan.edo.palette');
  assert.equal(load('malkuth.asia.edo.palette'), 'B');
  assert.equal(load('malkuth.japan.era'), 'sengoku', 'new writes go to asia');
  assert.equal(load('malkuth.asia.era'), 'edo');
  kept.set('malkuth.japan.edo.palette', JSON.stringify('C'));
  asia.setEra('sengoku');
  asia.setEra('edo');
  assert.equal(asia.eraSettings().list.find((s) => s.key === 'palette').value, 'B', 'once moved over, Asia\'s own is read');
  asia.setEraSetting('palette', 'A');
});

test('the worn sheet keeps its old id; data-sheet and the favicon follow the era', () => {
  asia.setEra('edo');
  setTheme('asia');
  assert.equal(worn().id, 'japan.edo');
  assert.equal(asia.sheet, 'japan.edo');
  const edo = asia.favicon;
  asia.setEra('sengoku');
  setTheme('asia');
  assert.equal(worn().id, 'japan.sengoku');
  assert.notEqual(asia.favicon, edo);
  asia.setEra('edo');
});

test('City: Roman and Modern, Modern default on the anchor sheet; the Era row and Roman\'s own settings', () => {
  const city = THEMES.city;
  assert.equal(city.id, 'city');
  assert.equal(city.label, 'City');
  assert.equal(city.family, 'city');
  assert.deepEqual(city.eras(), [{ id: 'roman', label: 'Roman', dates: 'antiquity' }, { id: 'western', label: 'Western', dates: 'frontier' }, { id: 'modern', label: 'Modern', hint: 'today' }]);
  assert.equal(city.era(), 'modern');
  assert.equal(city.sheet, 'city');
  assert.equal(city.favicon, CITY.favicon);
  assert.deepEqual(city.eraSettings(), { legend: 'Modern', list: [] });
  setTheme('city');
  assert.equal(worn().id, 'city');
  assert.equal(kept.has('malkuth.city.era'), false, 'nothing kept till it is chosen');
  assert.equal(city.setEra('nope'), false, 'not built: not an era');
  assert.equal(city.setEra('roman'), true);
  assert.equal(city.sheet, 'city.roman');
  assert.equal(city.eraSettings().legend, 'Roman');
  assert.deepEqual(city.eraSettings().list.map((s) => s.key), ['palette', 'words', 'people', 'police']);
  assert.notEqual(city.favicon, CITY.favicon);
  setTheme('city');
  assert.equal(worn().id, 'city.roman');
  assert.equal(kept.get('malkuth.city.era'), JSON.stringify('roman'));
  city.setEra('modern');
});

// two sheets of City's drawing, as an era theme of its own
const sheetOf = (era, settings) => ({ ...CITY, id: `test.${era}`, label: era, era: { label: era[0].toUpperCase() + era.slice(1) }, settings });
const WORDS = { key: 'words', label: 'Words', default: 'gloss', choices: [['gloss', 'Gloss'], ['english', 'English']] };
const GROUPED = { key: 'palette', label: 'Palette', default: 'a', choices: [{ group: 'Light', choices: [['a', 'A'], ['b', 'B']] }] };

test('the helper: eras in order, the default, an unknown era refused, settings per era with their defaults', () => {
  let dressings = 0;
  const t = eraTheme({
    id: 'test',
    label: 'Test',
    description: 'two sheets',
    eras: [{ id: 'early', sheet: sheetOf('early', [WORDS, GROUPED]), hint: 'first' }, { id: 'late', sheet: sheetOf('late'), dates: '1–2' }],
    defaultEra: 'late',
    dress: (s, era) => { dressings++; return { ...s, words: { ...s.words, agent: era.setting('words') === 'english' ? 'plain' : 'glossed' } }; },
    own: ({ era }) => ({ which: () => `own ${era()}` }),
  });
  assert.deepEqual(t.eras(), [{ id: 'early', label: 'Early', hint: 'first' }, { id: 'late', label: 'Late', dates: '1–2' }]);
  assert.equal(t.era(), 'late', 'the default');
  assert.equal(t.sheet, 'test.late');
  assert.equal(t.which(), 'own late', 'the theme\'s own extras see the era');
  assert.equal(t.setEra('middle'), false);
  assert.equal(t.era(), 'late');
  assert.equal(t.setEra('early'), true);
  assert.equal(load('malkuth.test.era'), 'early');
  assert.deepEqual(t.eraSettings().list.map((s) => [s.key, s.value]), [['words', 'gloss'], ['palette', 'a']]);
  assert.equal(t.eraSettings().legend, 'Early');
  assert.equal(t.copy.agent, 'glossed');
  const before = dressings;
  t.setEraSetting('words', 'english');
  assert.equal(t.copy.agent, 'plain', 'put together again');
  assert.equal(dressings, before + 1);
  assert.equal(load('malkuth.test.early.words'), 'english');
  t.setEraSetting('palette', 'b');
  assert.equal(t.eraSettings().list.find((s) => s.key === 'palette').value, 'b', 'a choice in a group');
  kept.set('malkuth.test.early.words', JSON.stringify('klingon'));
  t.setEraSetting('palette', 'a');
  assert.equal(t.eraSettings().list.find((s) => s.key === 'words').value, 'gloss', 'one not known: the default');
  assert.deepEqual(t.eraSettings().list.length, 2);
  t.setEra('late');
  assert.deepEqual(t.eraSettings(), { legend: 'Late', list: [] });
});

test('the helper: a saved era not known, or ?era= one, gives way; ?era= a known one, for this visit only, and only for its theme', () => {
  kept.set('malkuth.test2.era', JSON.stringify('gone'));
  const make = () => eraTheme({ id: 'test2', label: 'T', description: '', eras: [{ id: 'a', sheet: sheetOf('a') }, { id: 'b', sheet: sheetOf('b') }], defaultEra: 'a' });
  assert.equal(make().era(), 'a', 'removed: the default');
  try {
    globalThis.location = { search: '?theme=test2&era=b' };
    assert.equal(make().era(), 'b');
    assert.equal(load('malkuth.test2.era'), 'gone', 'not kept');
    globalThis.location = { search: '?theme=other&era=b' };
    kept.set('malkuth.test2.era', JSON.stringify('a'));
    assert.equal(make().era(), 'a', 'another theme\'s ?era=: not this one\'s');
    globalThis.location = { search: '?era=nope' };
    kept.set('malkuth.test2.era', JSON.stringify('b'));
    assert.equal(make().era(), 'b', 'unknown ?era=: the saved one');
  } finally {
    delete globalThis.location;
  }
});

test('ids: every planned sheet passes SHEET; looks kept for every era of every arc', () => {
  const planned = ['city', 'city.roman', 'city.western', 'city.industrial', 'city.futuristic', 'japan.sengoku', 'japan.edo',
    'asia.heian', 'asia.meiji', 'asia.showa', 'asia.modern', 'asia.futuristic', 'asia.tang', 'asia.joseon', 'asia.mughal',
    'ancient.egypt', 'ancient.babylon', 'ancient.greece', 'ancient.persia'];
  for (const id of planned) assert.ok(SHEET.test(id), id);
  const sheetLooks = Object.fromEntries([...planned.filter((s) => s !== 'city'), ...Array.from({ length: 20 }, (_, i) => `asia.extra${i}`)]
    .map((s) => [s, { k: { kind: 'x' } }]));
  const { towns } = mergeTowns(emptyTowns(), { sheetLooks });
  assert.equal(Object.keys(towns.sheetLooks).length, Object.keys(sheetLooks).length, 'more than the old 16');
  assert.deepEqual(towns.sheetLooks['city.roman'], { k: { kind: 'x' } });
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`t.s${i}`, { k: { kind: 'x' } }]));
  assert.equal(Object.keys(mergeTowns(emptyTowns(), { sheetLooks: many }).towns.sheetLooks).length, 64, 'capped at 64');
});
