// The town's six zones: downtown and industrial as ever, and residential, commercial, harbor and
// civic beside them. Every sheet with zones offers all six in its own words; the server keeps them; a zone whose
// buildings a sheet hasn't drawn yet gives its downtown buildings, never nothing; and what means industrial still does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-zones-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage ??= { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { ZONE_IDS, DEFAULT_ZONE, zoneOf, chooseZone, adoptZones, syncZones } = await import('../public/townflow/stores.js');
const { emptyTowns, mergeTowns } = await import('../lib/towns.js');
const { THEMES } = await import('../public/themes/index.js');
const { blockLook, SETS } = await import('../public/themes/city/js/skyline.js');
const { KIND_NAMES } = await import('../public/themes/city/js/tower.js');
const { WORKS_NAMES } = await import('../public/themes/city/js/works.js');

const NEW = ['residential', 'commercial', 'harbor', 'civic'];

test('six zones, downtown the default (kept as nothing); each new one chosen, sent, and back', () => {
  assert.deepEqual(ZONE_IDS, ['downtown', 'industry', ...NEW]);
  assert.equal(DEFAULT_ZONE, 'downtown');
  const sent = [];
  syncZones((b) => sent.push(b), { zones: {} });
  for (const z of NEW) {
    assert.equal(chooseZone('/z/a', z), true, z);
    assert.equal(zoneOf('/z/a'), z);
    assert.deepEqual(sent.pop(), { zones: { '/z/a': z } });
  }
  assert.equal(chooseZone('/z/a', 'swamp'), false, '(not a zone)');
  assert.equal(chooseZone('/z/a', 'downtown'), true);
  assert.deepEqual(sent.pop(), { zones: { '/z/a': null } });
  adoptZones({ zones: { '/z/b': 'harbor', '/z/c': 'swamp' } });
  assert.equal(zoneOf('/z/b'), 'harbor', "the server's word");
  assert.equal(zoneOf('/z/c'), 'downtown', '(not a zone: left out)');
});

test('the server keeps the new zones, refuses what is not one, and forgets a block zoned downtown again', () => {
  let t = emptyTowns();
  t = mergeTowns(t, { zones: { '/a': 'residential', '/b': 'commercial', '/c': 'harbor', '/d': 'civic', '/e': 'industry', '/f': 'swamp', '/g': 'downtown' } }).towns;
  assert.deepEqual(t.zones, { '/a': 'residential', '/b': 'commercial', '/c': 'harbor', '/d': 'civic', '/e': 'industry' });
  t = mergeTowns(t, { zones: { '/a': null, '/b': 'harbor' } }).towns;
  assert.deepEqual(t.zones, { '/b': 'harbor', '/c': 'harbor', '/d': 'civic', '/e': 'industry' });
});

test('every sheet with zones offers all six, in its own words, each saying what the zone makes its agents', () => {
  const zoned = Object.entries(THEMES).filter(([, t]) => t.zones?.length);
  assert.ok(zoned.length >= 3, `(City, Human and Japan at least: ${zoned.map(([k]) => k)})`);
  for (const [name, t] of zoned) {
    assert.deepEqual(t.zones.map((z) => z.id), ZONE_IDS, name);
    for (const z of t.zones) assert.ok(z.label && z.title && z.says, `${name} ${z.id}: label, title and says`);
    assert.equal(new Set(t.zones.map((z) => z.label)).size, 6, `${name}: no two zones called alike`);
  }
});

test("City: a zone with no buildings of its own yet hands out towers; industry's works as ever", () => {
  for (const z of NEW.filter((z) => !SETS[z])) {
    chooseZone(`/z/${z}`, z);
    for (let s = 0; s < 5; s++) assert.ok(KIND_NAMES.includes(blockLook(`claude:${z}${s}`, s, `/z/${z}`).kind), `${z}: a tower`);
  }
  chooseZone('/z/ind', 'industry');
  assert.ok(WORKS_NAMES.includes(blockLook('claude:ind', 0, '/z/ind').kind));
});

test('only industrial means industrial: the new zones never make works offices, estates, power or lorry yards', () => {
  const src = (f) => fs.readFileSync(path.join(import.meta.dirname, '..', f), 'utf8');
  const files = ['public/themes/city.js', 'public/themes/city/js/block.js', 'public/themes/city/js/streets.js', 'public/themes/city/js/zoning.js',
    'public/themes/wc3town.js', 'public/themes/japan/edo.js', 'public/themes/japan/sengoku.js', 'public/themes/japan/scenery.js',
    'public/themes/japan/ambience.js', 'public/townflow/power.js', 'public/townflow/country.js'];
  for (const f of files) {
    for (const m of src(f).matchAll(/zoneOf\([^)]*\)\s*([!=]==)\s*'([a-z]+)'/g)) assert.equal(m[2], 'industry', `${f}: ${m[0]}`);
  }
});
