// Warcraft Town's theme (public/themes/wc3town.js, spec §1, §9): one theme over its race sheets, Human unless it says,
// out of the picker for now, City's family, no configure() hook, its Race kept, and its settings' keys (§9.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const { worn } = await import('../public/townflow/index.js');
const { railKept } = await import('../public/townflow/rail.js');
const { supplyKept } = await import('../public/townflow/power.js');
const keys = await import('../public/themes/wc3town/keys.js');
const town = THEMES.wc3town;

test('Warcraft Town: Human unless it says; in the picker, after Japan', () => {
  assert.equal(town.id, 'wc3town');
  assert.equal(town.label, 'Warcraft Town');
  assert.equal(town.description, "A Warcraft town that rises with the day's work");
  assert.ok(!town.hidden, 'in the picker');
  const ids = Object.keys(THEMES);
  assert.equal(ids.indexOf('wc3town'), ids.indexOf('japan') + 1, 'after Japan');
  assert.equal(town.race(), 'human');
  assert.equal(town.sheet, 'wc3town.human');
  assert.equal(town.family, 'city', "City's light-panel rule, not the old theme's skin");
  assert.equal(typeof town.race, 'function', 'no data-race: race() picks the sheet, not the old theme\'s per-lot race');
});

test('the Race setting: the built races, with their factions; one not built is refused; kept per browser', () => {
  assert.deepEqual(town.races(), [{ id: 'human', label: 'Human', hint: 'the Alliance' }]);
  assert.deepEqual(town.eras(), town.races(), "the Options' row (Japan's Era control) sees the races");
  assert.equal(town.sheetChoice.label, 'Race');
  assert.equal(town.setRace('orc'), false, 'not built: as it was');
  assert.equal(town.setRace('scourge'), false, 'not a race');
  assert.equal(town.race(), 'human');
  assert.equal(town.setRace('human'), true);
  assert.equal(JSON.parse(kept.get('malkuth.wc3town.race')), 'human');
  assert.equal(keys.RACE, 'malkuth.wc3town.race');
});

test('worn live: Human, keeping neither railway nor supply; City\'s back after', () => {
  setTheme('wc3town');
  assert.equal(worn().id, 'wc3town.human');
  assert.equal(railKept(), false, 'Human drops the railway');
  assert.equal(supplyKept(), false, 'and the supply network');
  assert.equal(typeof town.drawAgent, 'function');
  assert.notEqual(town.drawAgent, THEMES.city.drawAgent, "its agents' towers its own");
  assert.notEqual(town.drawGround, THEMES.city.drawGround, "its ground City's, drawn in its palette");
  assert.notEqual(town.drawCenter, THEMES.city.drawCenter, 'its middle a market square');
  assert.notEqual(town.drawLamp, THEMES.city.drawLamp, 'its street lights braziers');
  assert.equal(town.parkItems, THEMES.city.parkItems, "its traffic City's, driven by Human's roster");
  setTheme('city');
  assert.equal(worn().id, 'city');
  assert.equal(railKept(), true);
  assert.equal(supplyKept(), true);
});

test('no configure(), so the old Building options never show; the Season section; Ambience and Tier sound; the race section has what\'s built', () => {
  assert.equal(town.configure, undefined);
  assert.equal('configure' in town, false);
  assert.equal(typeof town.setSeason, 'function', 'it keeps seasons (keeps.seasons): the Options\' Season section shows for it'); 
  assert.equal(typeof town.setAmbience, 'function', 'Ambience, in the Sound section (§9.3)');
  assert.equal(typeof town.setTierSound, 'function', 'Tier sound, in the Sound section (§9.3)');
  const { legend, list } = town.raceSettings();
  assert.equal(legend, 'Human', 'the race section, titled with its name');
  assert.deepEqual(list.map((s) => [s.key, s.label]), [['palette', 'Palette'], ['castleColour', 'Castle colour'], ['hall', 'Castle'], ['celebration', 'Celebration'], ['carpark', 'Hitching rail']], 'only the settings with behaviour so far, the Hall in Human\'s word');
  assert.deepEqual(list[0].choices, [['A', 'Field guide Lordaeron'], ['B', "The game's Lordaeron"], ['C', 'Silverpine']], 'the three palettes (§9.3, §11)');
});

test('the settings\' keys (§9.3): per race, and Warcraft Town\'s own; defaults for what isn\'t kept or isn\'t known', () => {
  assert.equal(keys.keyOf('human', 'palette'), 'malkuth.wc3town.human.palette');
  assert.equal(keys.keyOf('human', 'castleColour'), 'malkuth.wc3town.human.castleColour');
  assert.equal(keys.keyOf('human', 'hall'), 'malkuth.wc3town.human.hall');
  assert.equal(keys.keyOf('human', 'celebration'), 'malkuth.wc3town.human.celebration');
  assert.equal(keys.keyOf(null, 'tierSound'), 'malkuth.wc3town.tierSound');
  assert.equal(keys.keyOf(null, 'ambience'), 'malkuth.wc3town.ambience');
  assert.equal(keys.setting('human', 'palette'), 'A');
  assert.equal(keys.setting('human', 'castleColour'), 'project');
  assert.equal(keys.setting('human', 'hall'), 'whole');
  assert.equal(keys.setting('human', 'celebration'), 'light');
  assert.equal(keys.setting(null, 'tierSound'), true);
  assert.equal(keys.setting(null, 'ambience'), true);
  assert.equal(keys.keep('human', 'palette', 'C'), true);
  assert.equal(keys.setting('human', 'palette'), 'C');
  assert.equal(keys.keep('human', 'palette', 'Z'), false, 'not a palette: not kept');
  kept.set('malkuth.wc3town.human.hall', JSON.stringify('moat'));
  assert.equal(keys.setting('human', 'hall'), 'whole', 'a value not known: its default');
  assert.throws(() => keys.setting(null, 'flow'), /no Warcraft Town setting/);
});
