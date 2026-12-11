// Human's palettes, night and team colour (docs/specs/warcraft-town.md §11): three palettes behind the Palette
// setting, each the ground's colours (City's remapped), the models' materials, the night (one multiply, the lights on
// top), the sky and the lights; B Lordaeron's own; towers in their model's player colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-pal-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme, modelColor } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { lookNow, update } = await import('../public/townflow/light.js');
const { nightBy } = await import('../public/fieldguide/dim.js');
const P = await import('../public/themes/wc3town/js/palettes.js');
const T = await import('../public/themes/wc3town/js/tower-plan.js');
const C = await import('../public/themes/wc3town/js/castle-plan.js');
const TR = await import('../public/themes/wc3town/js/trades-plan.js');
const { CITY_SIDE } = await import('../public/themes/wc3town.js');
const town = THEMES.wc3town;

const root = path.join(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const HEX = /^#[0-9a-f]{6}$/;

test('B is Lordaeron\'s own: its Human night, dusk, lamplight and ground, as Warcraft Town keeps them', () => {
  assert.deepEqual(P.OLD_HUMAN, { night: [70, 86, 150], dusk: [255, 196, 150], glow: [255, 190, 100] });
  assert.deepEqual(P.GROUND, {
    grass: ['#4b7a2d', '#507f31', '#46732a', '#537d34'],
    yard: ['#587f33', '#5b8436', '#557b30'],
    deck: ['#8a6a3c', '#80623a'],
    path: ['#9a7b4d', '#92744a', '#a0804f'],
    plaza: ['#8d8a80', '#848178', '#949186'],
  });
  const [n, d] = P.oldTints(P.OLD_HUMAN);
  assert.deepEqual(P.PALETTES.B.night, n);
  assert.deepEqual(P.PALETTES.B.dusk, d);
  // Lordaeron's nightfall's multiply at its darkest (0.85 of the way) is this tint on white
  P.OLD_HUMAN.night.forEach((c, i) => assert.ok(Math.abs(n[i] * 255 - (255 + (c - 255) * 0.85)) < 0.2));
  assert.equal(P.PALETTES.B.light, '#ffbe64');
});

test('the City colours a palette remaps are City\'s, as its files have them', () => {
  const files = ['public/themes/city/js/palette.js', 'public/themes/city/js/streets.js', 'public/themes/city/js/country.js', 'public/themes/city/js/river.js', 'public/themes/city/js/island.js'].map(read).join('\n');
  for (const [role, list] of Object.entries(CITY_SIDE)) for (const c of list) {
    assert.match(c, HEX, `${role} ${c}`);
    assert.ok(files.includes(`'${c}'`), `${role}: ${c} is City's`);
  }
});

test('three palettes, each the spec\'s shape; the night one multiply; C the darkest, coldest', () => {
  assert.deepEqual(Object.keys(P.PALETTES), ['A', 'B', 'C']);
  assert.deepEqual(Object.values(P.PALETTES).map((p) => p.name), ['Field guide Lordaeron', "The game's Lordaeron", 'Silverpine']);
  for (const [id, p] of Object.entries(P.PALETTES)) {
    assert.equal(p.night.length, 3);
    for (const k of ['day', 'dusk', 'night']) assert.equal(p.sky[k].length, 3, `${id} sky ${k}`);
    for (const c of [...p.sky.day, ...p.sky.dusk, ...p.sky.night, p.light]) assert.match(c, HEX);
    for (const [m, c] of Object.entries(p.materials)) assert.match(c, HEX, `${id} ${m}`);
    for (const [r, l] of Object.entries(p.ground)) for (const c of l) assert.match(c, HEX, `${id} ${r}`);
    const look = P.lookOf(id);
    assert.equal(look.nightBy, 'multiply', 'baked by day: the night one multiply');
    assert.deepEqual(look.night, p.night);
  }
  assert.deepEqual(P.PALETTES.A.night, [0.34, 0.4, 0.6], "A: City's night");
  assert.deepEqual(Object.keys(P.PALETTES.A.ground), [], "A: City's ground");
  const sum = (id) => P.PALETTES[id].night.reduce((a, b) => a + b);
  assert.ok(sum('C') < sum('A') && sum('C') < sum('B'), 'C: the darkest night');
  const cold = (id) => P.PALETTES[id].night[2] / P.PALETTES[id].night[0];
  assert.ok(cold('C') > cold('A') && cold('C') > cold('B'), 'and the coldest');
  assert.ok(P.PALETTES.C.mist, 'mist in the country');
  for (const m of ['stone', 'plinth', 'darkstone', 'timber', 'plaster', 'beam', 'shingle', 'thatch']) {
    assert.ok(P.PALETTES.B.materials[m] && P.PALETTES.C.materials[m], `B and C remap ${m}`);
  }
});

test('the ground: City\'s for A; B Lordaeron\'s own (GROUND); C its own, every colour City has', () => {
  const old = { grass: ['#4b7a2d', '#507f31', '#46732a', '#537d34'], yard: ['#587f33'], deck: ['#8a6a3c'], path: ['#9a7b4d'], plaza: ['#8d8a80'] };
  assert.equal(P.groundMap('A', CITY_SIDE, old).size, 0);
  const B = P.groundMap('B', CITY_SIDE, old);
  CITY_SIDE.grass.forEach((c, i) => assert.equal(B.get(c), old.grass[i]));
  assert.equal(B.get(CITY_SIDE.path[1]), '#9a7b4d', 'its streets the old dirt');
  const Cm = P.groundMap('C', CITY_SIDE);
  for (const list of Object.values(CITY_SIDE)) for (const c of list) assert.ok(Cm.has(c), `C remaps ${c}`);
});

test('City\'s ground drawn through recoloured comes out in the palette\'s colours', () => {
  const log = [];
  const g = { fillStyle: '', strokeStyle: '', fill() { log.push(['fill', this.fillStyle]); }, stroke() { log.push(['stroke', this.strokeStyle]); } };
  const map = new Map([['#86c34b', '#5d7a55']]);
  const r = P.recoloured(g, map);
  r.fillStyle = '#86C34B'; r.fill();
  r.strokeStyle = 'rgba(0,0,0,0.1)'; r.stroke();
  assert.deepEqual(log, [['fill', '#5d7a55'], ['stroke', 'rgba(0,0,0,0.1)']]);
  assert.equal(P.recoloured(g, map), r, 'one each');
  assert.equal(P.recoloured(g, new Map()), g, 'none for A');
});

test('the models\' materials remapped by palette: A their own; B and C each its own, courses under the stone', () => {
  assert.equal(C.coloursIn('A'), C.COLOURS);
  assert.equal(TR.coloursIn('A'), TR.COLOURS);
  for (const id of ['B', 'C']) {
    const m = P.PALETTES[id].materials;
    assert.equal(C.coloursIn(id).stone, m.stone);
    assert.equal(C.coloursIn(id).beam, m.beam);
    assert.notEqual(C.coloursIn(id).course, C.COLOURS.course);
    assert.equal(TR.coloursIn(id).thatch, m.thatch);
    assert.equal(T.coloursOf(id, '#e01f1f').stone, m.stone);
    assert.equal(T.coloursOf(id, '#e01f1f').team, '#e01f1f', 'the team never the palette\'s');
    assert.equal(C.coloursIn(id).lit, C.COLOURS.lit, 'what isn\'t named stays');
  }
  assert.equal(T.coloursOf('A', '#2a5cff').stone, '#e7e4dd', 'A: the prototype\'s white stone');
});

test('towers in their model\'s player colour (modelBand): Opus red, Sonnet blue, Haiku teal, Fable purple', () => {
  setTheme('wc3town');
  assert.equal(modelColor('claude-opus-5-5'), '#e01f1f');
  assert.equal(modelColor('claude-sonnet-5-5'), '#2a5cff');
  assert.equal(modelColor('claude-haiku-5-5'), '#1ce6b9');
  assert.equal(modelColor('claude-fable-5-2'), '#8a2bd6');
  assert.ok(['#fffc01', '#feba0e', '#20c000', '#e55bb0'].includes(modelColor('gpt-9')), 'others yellow, orange, green or pink');
  assert.equal(modelColor('gpt-9'), modelColor('gpt-9'));
  setTheme('city');
  assert.notEqual(modelColor('claude-opus-5-5'), '#e01f1f', "City's own bands");
});

test('worn: the palette\'s look, its night one multiply; another palette worn live; City\'s way back after', () => {
  setTheme('wc3town');
  update();
  assert.equal(lookNow().nightBy, 'multiply');
  assert.equal(nightBy(), 'multiply');
  assert.deepEqual(lookNow().night, P.PALETTES.A.night);
  town.setRaceSetting('palette', 'C');
  setTheme('wc3town');
  assert.deepEqual(lookNow().night, P.PALETTES.C.night, 'Silverpine, live');
  assert.match(town.backdropKey({ cam: { z: 1 }, plots: new Map(), groundGen: 1 }), /\|C\|(spring|summer|autumn|winter)$/, 'its ground drawn again for it (and for the season: Town flow\'s)');
  town.setRaceSetting('palette', 'A');
  setTheme('city');
  update();
  assert.equal(nightBy(), 'colour');
});
