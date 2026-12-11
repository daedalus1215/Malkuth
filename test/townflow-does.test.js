// Town flow's "What it does" (public/townflow/does.js, through counterparts.js), with City and two small fake eras: a
// sheet's own line for its piece; with none, its City piece's said as City's (for looks as it is); what it shows now,
// the sheet's or else its City piece's; kept, not drawn, its own sheet's line; a piece of a sheet's own with none, none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterparts } from '../public/townflow/counterparts.js';
import { LOOKS, lineOf } from '../public/townflow/does.js';

const SHEETS = {
  city: { label: 'City', catalog: { cafe: { title: 'Café', size: 1 }, pylon: { title: 'Pylon', size: 1 }, shop: { title: 'Corner shop', size: 1 }, stadium: { title: 'Stadium', size: 3 } },
    does: {
      cafe: { does: 'A figure sits in it for each agent at work.', now: (id, live) => `${live.n} at its tables` },
      pylon: 'Carries power.',
      shop: LOOKS,
      stadium: { does: 'Its crowd cheers when an agent finishes.', now: () => 'cheering' },
    } },
  'fake.edo': { label: 'Edo', counterparts: { cafe: 'teahouse', pylon: null, shop: 'soba', stadium: 'sumo' },
    catalog: { teahouse: { title: 'Teahouse', size: 1 }, soba: { title: 'Soba stall', size: 1 }, sumo: { title: 'Sumo ring', size: 3 }, bath: { title: 'Bathhouse', size: 2 } },
    does: { sumo: 'Its wrestlers bow when an agent finishes.' } },
  'fake.sengoku': { label: 'Sengoku', counterparts: { cafe: 'tea', stadium: 'yard' },
    catalog: { tea: { title: 'Rough teahouse', size: 1 }, yard: { title: 'Drill yard', size: 2 } } },
};
const C = counterparts(SHEETS);

test('a line is a sentence, or { does, now }', () => {
  assert.deepEqual(lineOf('Carries power.'), { does: 'Carries power.', now: null });
  const now = () => 'x';
  assert.deepEqual(lineOf({ does: 'A.', now }), { does: 'A.', now });
  assert.equal(lineOf(undefined), null);
  assert.equal(lineOf({}), null);
});

test('City: its own line, and what it shows now', () => {
  const L = C.doesOf({ kind: 'cafe' }, 'city');
  assert.equal(L.does, 'A figure sits in it for each agent at work.');
  assert.equal(L.now('item:a', { n: 3 }), '3 at its tables');
  assert.equal(C.doesOf({ kind: 'pylon' }, 'city').now, null, 'a sentence alone: nothing live');
  assert.equal(C.doesOf({ kind: 'shop' }, 'city').does, LOOKS);
});

test('a counterpart: the showing sheet\'s line where it has one, its live line falling back to its City piece\'s', () => {
  const L = C.doesOf({ kind: 'stadium', at: [0, 0] }, 'fake.edo');
  assert.equal(L.does, 'Its wrestlers bow when an agent finishes.', 'Edo\'s own words for its sumo ring');
  assert.equal(L.now(), 'cheering', 'what it shows now: City\'s, as it keeps the stadium\'s rules');
  assert.equal(C.doesOf({ kind: 'fake.edo:sumo' }, 'fake.edo').does, 'Its wrestlers bow when an agent finishes.', 'in its own Build menu, the same');
});

test('a counterpart with no line of its own: its City piece\'s, said as City\'s; one for looks, as it is', () => {
  assert.equal(C.doesOf({ kind: 'cafe' }, 'fake.sengoku').does, "As City's café: a figure sits in it for each agent at work.");
  assert.equal(C.doesOf({ kind: 'fake.edo:teahouse' }, 'fake.sengoku').does, "As City's café: a figure sits in it for each agent at work.", 'era to era, through City');
  assert.equal(C.doesOf({ kind: 'fake.edo:teahouse' }, 'fake.edo').now({}, { n: 2 }), '2 at its tables', 'and its live line');
  assert.equal(C.doesOf({ kind: 'shop' }, 'fake.edo').does, LOOKS, 'for looks: no "As City\'s"');
});

test('kept, not drawn: its own sheet\'s line, as its name is', () => {
  assert.equal(C.nameOf({ kind: 'pylon', at: [0, 0] }, 'fake.edo'), 'Pylon · not drawn in Edo');
  assert.equal(C.doesOf({ kind: 'pylon', at: [0, 0] }, 'fake.edo').does, 'Carries power.');
  assert.equal(C.doesOf({ kind: 'fake.edo:sumo', at: [0, 0] }, 'fake.sengoku').does, 'Its wrestlers bow when an agent finishes.', 'Edo\'s sumo ring in Sengoku (a 3 by 3 has a 2 by 2): Edo\'s line');
  assert.equal(C.doesOf({ kind: 'stadium', at: [0, 0] }, 'fake.sengoku').does, 'Its crowd cheers when an agent finishes.', 'City\'s stadium in Sengoku: City\'s, no "As City\'s"');
});

test('a sheet\'s own piece with no line, and no City piece: none', () => {
  assert.equal(C.doesOf({ kind: 'fake.edo:bath' }, 'fake.edo'), null);
  assert.equal(C.doesOf({ kind: 'fake.edo:bath', at: [0, 0] }, 'city'), null);
  assert.equal(C.doesOf(null, 'city'), null);
});
