import { test } from 'node:test';
import assert from 'node:assert/strict';
import CITY, { SHEET, ROMAN, WESTERN } from '../public/themes/city.js';
import { makeKey } from '../public/themes/city/western/key.js';
import { VOICES } from '../public/themes/city/western/sound.js';
import { TUNES } from '../public/themes/city/western/score.js';

test('western era is registered between roman and modern', () => {
  const eras = CITY.eras();
  assert.deepEqual(eras.map((e) => e.id), ['roman', 'western', 'modern']);
  assert.equal(CITY.era(), 'modern');
});

test('western sheet has required identity and keeps', () => {
  assert.equal(WESTERN.id, 'city.western');
  assert.equal(WESTERN.label, 'Western');
  assert.equal(WESTERN.era.label, 'Western');
  assert.deepEqual(WESTERN.keeps, { railway: false, supply: false });
  assert.equal(WESTERN.words.hall, 'courthouse');
  assert.equal(WESTERN.words.ticketName, 'dollars');
});

test('western has six kinds including church and frontier crowns', () => {
  assert.deepEqual(WESTERN.kindsOf, ['raw', 'painted', 'adobe', 'stone', 'brick', 'church']);
  assert.deepEqual(WESTERN.crownsOf, ['plain', 'tank', 'billboard', 'cupola', 'weathervane', 'walk']);
});

test('western build catalog hides supply/railway and includes livery stable', () => {
  const kinds = Object.keys(WESTERN.kinds);
  assert.ok(kinds.includes('liverystable'));
  assert.ok(!kinds.includes('pylon'));
  assert.ok(!kinds.includes('track'));
  assert.ok(kinds.includes('stagestop'));
  assert.equal(WESTERN.kinds.liverystable.size, 2);
});

test('western map key, voices and tunes exist', () => {
  const key = makeKey();
  assert.equal(key.state.card, 'Its porch lantern');
  assert.ok(key.states.blocked.includes('held up'));
  assert.ok(VOICES.western.start);
  assert.ok(VOICES.western.fire);
  assert.equal(TUNES.day.id, 'mainstreet');
  assert.equal(TUNES.night.id, 'lanterns');
});
