// Town flow's stores (public/townflow/stores.js) and the server's town (lib/towns.js): looks kept per sheet, sites and
// zones shared by every sheet, and item kinds named with the sheet they were built under, a bare kind being City's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CITY, sheetOfKind, bareKind, kindIn, chosenLook, chooseLook, adoptLooks, syncLooks, looksIn, siteOf, keepSite,
  adoptSites, zoneOf, chooseZone, adoptZones } from '../public/townflow/stores.js';
import * as cityLooks from '../public/themes/city/js/looks.js';
import * as citySites from '../public/themes/city/js/sites.js';
import * as cityZones from '../public/themes/city/js/zones.js';
import { emptyTowns, mergeTowns } from '../lib/towns.js';

test('a bare kind is City\'s; a named one is its sheet\'s', () => {
  assert.equal(sheetOfKind('stadium'), CITY);
  assert.equal(bareKind('stadium'), 'stadium');
  assert.equal(sheetOfKind('japan.edo:sake-brewery'), 'japan.edo');
  assert.equal(bareKind('japan.edo:sake-brewery'), 'sake-brewery');
  assert.equal(kindIn(CITY, 'stadium'), 'stadium');
  assert.equal(kindIn('japan.sengoku', 'noh-stage'), 'japan.sengoku:noh-stage');
});

test('a look chosen under one sheet never shows under another', () => {
  chooseLook(CITY, 's1', { kind: 'glass', crown: 'spire' });
  chooseLook('japan.edo', 's1', { kind: 'sake' });
  assert.deepEqual(chosenLook(CITY, 's1'), { kind: 'glass', crown: 'spire' });
  assert.deepEqual(chosenLook('japan.edo', 's1'), { kind: 'sake' });
  assert.equal(chosenLook('japan.sengoku', 's1'), null);
  chooseLook('japan.edo', 's1', null);
  assert.equal(chosenLook('japan.edo', 's1'), null);
  assert.deepEqual(chosenLook(CITY, 's1'), { kind: 'glass', crown: 'spire' }, 'clearing Edo\'s left City\'s');
});

test('City\'s looks module is City\'s sheet in the stores', () => {
  cityLooks.chooseLook('s2', { crown: 'dome' });
  assert.deepEqual(chosenLook(CITY, 's2'), { crown: 'dome' });
  assert.deepEqual(cityLooks.chosenLook('s2'), { crown: 'dome' });
  assert.equal(chosenLook('japan.edo', 's2'), null);
});

test('each sheet\'s looks are sent where the server keeps them', () => {
  const sent = [];
  syncLooks(CITY, (b) => sent.push(b), {});
  syncLooks('japan.sengoku', (b) => sent.push(b), {});
  sent.length = 0;
  chooseLook(CITY, 's3', { kind: 'brick' });
  chooseLook('japan.sengoku', 's3', { kind: 'namako' });
  assert.deepEqual(sent, [{ looks: { s3: { kind: 'brick' } } }, { sheetLooks: { 'japan.sengoku': { s3: { kind: 'namako' } } } }]);
});

test('the server\'s looks are read per sheet out of the town', () => {
  const doc = { looks: { a: { kind: 'glass' } }, sheetLooks: { 'japan.edo': { a: { kind: 'tea' } } } };
  assert.deepEqual(looksIn(doc, CITY), { a: { kind: 'glass' } });
  assert.deepEqual(looksIn(doc, 'japan.edo'), { a: { kind: 'tea' } });
  assert.deepEqual(looksIn(doc, 'japan.sengoku'), {});
  assert.deepEqual(looksIn({}, CITY), {});
  adoptLooks('japan.edo', looksIn(doc, 'japan.edo'));
  assert.deepEqual(chosenLook('japan.edo', 'a'), { kind: 'tea' });
});

test('sites and zones are the town\'s, the same whichever module asks', () => {
  adoptSites({});
  keepSite('t1', { lot: '/p', at: [1.23456, 2], kind: 'glass', seed: 5 });
  assert.deepEqual(siteOf('t1'), { lot: '/p', at: [1.235, 2], kind: 'glass', seed: 5 });
  assert.deepEqual(citySites.siteOf('t1'), siteOf('t1'));
  adoptZones({ zones: {} });
  assert.equal(chooseZone('/p', 'industry'), true);
  assert.equal(zoneOf('/p'), 'industry');
  assert.equal(cityZones.zoneOf('/p'), 'industry');
  assert.equal(cityZones.chooseZone('/p', 'downtown'), true);
  assert.equal(zoneOf('/p'), 'downtown');
  assert.equal(cityZones.ZONES.length, 6);
});

test('the server keeps each sheet\'s looks apart, and City\'s where they always were', () => {
  let t = emptyTowns();
  ({ towns: t } = mergeTowns(t, { looks: { k: { kind: 'glass' } }, sheetLooks: { 'japan.edo': { k: { kind: 'sake' } } } }));
  assert.deepEqual(t.looks, { k: { kind: 'glass' } });
  assert.deepEqual(t.sheetLooks, { 'japan.edo': { k: { kind: 'sake' } } });
  ({ towns: t } = mergeTowns(t, { sheetLooks: { 'japan.edo': { k: null } } }));
  assert.deepEqual(t.sheetLooks['japan.edo'], {});
  assert.deepEqual(t.looks, { k: { kind: 'glass' } });
  // (City's never go in sheetLooks, and a sheet id that isn't one is turned away)
  const r = mergeTowns(t, { sheetLooks: { city: { k: { kind: 'x' } }, 'Bad Sheet': { k: { kind: 'x' } } } });
  assert.equal(r.changed, false);
});

test('a town saved before sheets loads as it was, every item City\'s', () => {
  const saved = { date: '2026-06-01', lots: {}, looks: { k: { crown: 'dome' } }, sites: {}, zones: { '/p': 'industry' },
    city: { items: { 'item:a': { kind: 'stadium', at: [1, 2], built: 5, rev: 5 } }, takings: {} } };
  const t = { ...emptyTowns(), ...saved };
  assert.deepEqual(t.sheetLooks, {});
  const r = mergeTowns(t, { city: { items: { 'item:b': { kind: 'cafe', at: [3, 4] } } } });
  assert.equal(sheetOfKind(r.towns.city.items['item:a'].kind), CITY);
  assert.deepEqual(r.towns.looks, saved.looks);
  assert.deepEqual(r.towns.zones, saved.zones);
});

test('the server takes items named with their sheet, and turns away malformed names', () => {
  const r = mergeTowns(emptyTowns(), { city: { items: {
    'item:a': { kind: 'japan.edo:sake-brewery', at: [1, 2] },
    'item:b': { kind: 'japan.sengoku:noh-stage', at: [3, 2] },
    'item:c': { kind: 'Japan:x', at: [5, 2] },
    'item:d': { kind: 'a.b.c:x', at: [7, 2] },
    'item:e': { kind: ':x', at: [9, 2] },
  } } });
  assert.deepEqual(Object.keys(r.towns.city.items).sort(), ['item:a', 'item:b']);
});
