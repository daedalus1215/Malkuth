// Human's counterpart table (docs/specs/warcraft-town.md §8, and the Japan spec's §3.3 rules it keeps): every
// row, as one array written out from §8 so it reads against the spec line by line. City's pieces in Human and back;
// Japan's through their City column (Japan spec §6); the kept, not drawn rows, named with their note, listed to take
// down, their ground and price still counted; and a mixed town worn as Human, City and Edo. Landmarks map one for one
// through each sheet's landmarksOf: not items, so not here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-counterparts-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const { setTheme } = await import('../public/world.js');
const { THEMES } = await import('../public/themes/index.js');
const B = await import('../public/themes/city/js/build.js');
const { setTickets } = await import('../public/tickets.js');
const { shownBy } = await import('../public/townflow/index.js');
const { BANDS } = await import('../public/themes/city/js/industry.js');
const { BANNERS } = await import('../public/themes/wc3town/js/trades-plan.js');

const HUMAN = 'wc3town.human';
const human = (own) => `${HUMAN}:${own}`;
const edo = (own) => `japan.edo:${own}`;
const sengoku = (own) => `japan.sengoku:${own}`;
const F = shownBy();

// §8, row by row: [City kind, its name, Human's piece (null: kept, not drawn), its name, then Japan spec §6's Edo and
// Sengoku pieces for the same City row (null: kept, not drawn there)]. Squares are City's (§7).
const TABLE = [
  ['busstop', 'Bus stop', 'waystone', 'Waystone', 'kagostand', 'kagostand'],
  ['shop', 'Corner shop', 'stall', 'Market stall', 'soba', 'mochi'],
  ['cafe', 'Café', 'tavern', 'Tavern', 'chaya', 'teahouse'],
  ['pocket', 'Pocket park', 'green', 'Village green', 'garden', 'rockgarden'],
  ['fountain', 'Fountain plaza', 'altar', 'Altar of Kings', 'inari', 'hachiman'],
  ['bridge', 'Footbridge', 'footbridge', 'Stone footbridge', 'taikobashi', 'plankbridge'], // (over the river; over a street: below)
  ['mast', 'Radio mast', 'beacon', 'Signal beacon', 'hinomi', 'drumtower'],
  ['station', 'Station', 'barracks', 'Barracks', 'toiyaba', 'inn'],
  ['stadium', 'Stadium', 'lists', 'Tournament lists', 'sumo', 'sumo'],
  ['watertower', 'Water tower', 'bannerpole', 'Banner pole', 'buckets', 'poles'],
  ['gasholder', 'Gasholder', 'farm', 'Farm', 'ricestore', 'ricestore'],
  ['yard', 'Container yard', 'lumbermill', 'Lumber mill', 'carters', 'forwarders'],
  ['site', 'Construction site', 'blacksmith', 'Blacksmith', 'raising', 'stonewall'],
  ['pylon', 'Pylon', null, null, 'wellhead', null],
  ['turbine', 'Wind turbine', null, null, 'wellsweep', null],
  ['substation', 'Substation', null, null, 'chamber', null],
  ['nuclear', 'Nuclear plant', null, null, 'watergate', null],
  ['track', 'Freight railway', null, null, null, null],
];
// the pieces of one sheet's own, with no City piece: kept, not drawn, wherever else (§8's last two rows)
const OWN = [
  [human('church'), 'Church', ['city', 'japan.edo', 'japan.sengoku'], 110, 2],
  [edo('bathhouse'), 'Sentō · bathhouse', [HUMAN, 'city'], 110, 2],
  [sengoku('noh'), 'Noh stage', [HUMAN, 'city'], 130, 2],
];
const LABEL = { city: 'City', 'japan.edo': 'Edo', 'japan.sengoku': 'Sengoku', [HUMAN]: 'Human' };
const DRAWN = TABLE.filter((r) => r[2]);
const HIDDEN_IN_HUMAN = TABLE.filter((r) => !r[2]);
const item = (kind, side = 0, at = [7, 9]) => ({ kind, at, side, built: 1 });
const wearJapan = (era) => { THEMES.japan.setEra(era); return setTheme('japan'); };

test('§8 is the whole of Human\'s table: every City piece but the five kept, not drawn, has a Human piece, and nothing else does', () => {
  const cityKinds = Object.keys(B.KINDS).filter((k) => !B.KINDS[k].sheet);
  assert.deepEqual(TABLE.map((r) => r[0]).sort(), [...cityKinds].sort(), 'one row for each of City\'s kinds');
  for (const [city, , own] of TABLE) assert.equal(F.kindIn(city, HUMAN), own && human(own), `City's ${city}: ${own || 'kept, not drawn'} in Human`);
  setTickets({ prompts: 100000, tools: 100000 });
  setTheme('wc3town');
  assert.deepEqual(THEMES.wc3town.catalog().map((c) => c.kind).sort(), [...DRAWN.map((r) => human(r[2])), human('church')].sort(), 'its Build menu: the drawn rows and the church');
  for (const [, , own] of DRAWN) assert.equal(F.kindIn(human(own), 'city') !== null, true, `${own} has its City piece`);
  setTheme('city');
});

for (const [city, cityName, own, name] of DRAWN) {
  test(`${cityName} → ${name}: City's in Human, same squares and side, Human's name; and back`, () => {
    for (const side of [0, 1, 2, 3]) {
      const s = F.show(item(city, side, [4, 6]), HUMAN);
      assert.equal(s.hidden, undefined, 'drawn');
      assert.deepEqual([s.kind, s.at, s.side], [human(own), [4, 6], side], `${cityName} is the ${name}, at the same corner, facing the same way`);
      const back = F.show(item(human(own), side, [4, 6]), 'city');
      assert.deepEqual([back.kind, back.at, back.side], [city, [4, 6], side], `the ${name} is City's ${cityName}, the same side`);
    }
    assert.equal(F.sizeOf(human(own)), B.KINDS[city].size, `the ${name} takes the ${cityName}'s squares`);
    assert.equal(F.priceOf(human(own)), B.KINDS[city].price, `and its price in gold`);
    assert.equal(B.ruleOf(human(own)), city, 'and its rules');
    assert.equal(F.nameOf(item(city), HUMAN), name, 'named as Human has it');
    assert.equal(F.nameOf(item(human(own)), 'city'), cityName, 'and as City has it');
  });
}

test('the banner pole ↔ the water tower keeps the colour\'s position, all four sides; on to Edo and Sengoku the same', () => {
  for (const side of [0, 1, 2, 3]) {
    const pole = F.show(item('watertower', side), HUMAN);
    assert.equal(pole.colour, BANNERS[side], `side ${side}: the banner at the water tower's band's position (${BANDS[side]} → ${BANNERS[side]})`);
    assert.equal(F.show(item(human('bannerpole'), side), 'city').side, side, 'back to a water tower turned the same: its band the same colour');
    for (const [kind, era] of [[edo('buckets'), 'japan.edo'], [sengoku('poles'), 'japan.sengoku']]) {
      const theirs = F.show(item(kind, side), HUMAN);
      assert.deepEqual([theirs.kind, theirs.colour], [human('bannerpole'), BANNERS[side]], `${kind} side ${side}: the banner at its position`);
      const there = F.show(item(human('bannerpole'), side), era);
      assert.equal(there.kind, kind);
      assert.equal(there.side, side);
      assert.equal(there.colour, F.show(item('watertower', side), era).colour, `and on to ${LABEL[era]} at the same position`);
    }
  }
});

for (const [city, cityName] of HIDDEN_IN_HUMAN) {
  test(`${cityName}: kept, not drawn, in Human, its own name with the note; listed, its ground and price still counted`, () => {
    const it = item(city, 0, [12, 14]);
    assert.deepEqual(F.show(it, HUMAN), { hidden: true });
    assert.equal(F.kindIn(city, HUMAN), null, 'no counterpart');
    assert.equal(F.nameOf(it, HUMAN), `${cityName} · not drawn in Human`);
    assert.deepEqual(F.hiddenIn(new Map([['item:h', it]]), HUMAN), [{ id: 'item:h', name: `${cityName} · not drawn in Human` }], 'in the list to take it down from');
    const n = B.KINDS[city].size;
    assert.deepEqual(F.groundOf(new Map([['item:h', it]])), [[12, 14, 12 + n, 14 + n]], 'its ground still taken');
    assert.equal(F.priceOf(city), B.KINDS[city].price, 'its price still taken in');
  });
}

for (const [kind, title, elsewhere, price, n] of OWN) {
  test(`${title}: its own sheet's own, kept, not drawn, in ${elsewhere.map((s) => LABEL[s]).join(', ')}`, () => {
    const it = item(kind, 1, [3, 3]);
    for (const to of elsewhere) {
      assert.deepEqual(F.show(it, to), { hidden: true }, `not drawn in ${LABEL[to]}`);
      assert.equal(F.nameOf(it, to), `${title} · not drawn in ${LABEL[to]}`);
      assert.deepEqual(F.hiddenIn(new Map([['item:o', it]]), to).map((h) => h.name), [`${title} · not drawn in ${LABEL[to]}`]);
    }
    assert.deepEqual(F.groundOf(new Map([['item:o', it]])), [[3, 3, 3 + n, 3 + n]], 'its ground still taken');
    assert.equal(F.priceOf(kind), price, 'its price still taken in');
  });
}

test("Japan's items in Human go through their City column, and back to their own era's kind, the same side", () => {
  for (const [city, , own, name, e, s] of TABLE) {
    for (const [kind, era] of [[e && edo(e), 'japan.edo'], [s && sengoku(s), 'japan.sengoku']]) {
      if (!kind) continue;
      const it = item(kind, 3, [5, 5]);
      if (!own) { // (City's column kept, not drawn in Human: so is Japan's)
        assert.equal(F.show(it, HUMAN).hidden, true, `${kind} kept, not drawn, in Human, as its ${city}`);
        assert.match(F.nameOf(it, HUMAN), / · not drawn in Human$/);
        continue;
      }
      const h = F.show(it, HUMAN);
      assert.deepEqual([h.kind, h.at, h.side], [human(own), [5, 5], 3], `${kind} is the ${name} (its City column: ${city})`);
      assert.equal(F.nameOf(it, HUMAN), name);
      const back = F.show({ ...it, kind: h.kind }, era);
      assert.deepEqual([back.kind, back.side], [kind, 3], `and back to ${kind}`);
    }
  }
});

test('Edo → Human → Sengoku for each Human row with a pair in both; Edo → Human → Edo unchanged', () => {
  for (const [, , own, , e, s] of DRAWN) {
    for (const side of [0, 1, 2, 3]) {
      const start = item(edo(e), side, [8, 2]);
      const h = F.show(start, HUMAN);
      const sg = F.show({ ...start, ...h, colour: undefined }, 'japan.sengoku');
      assert.deepEqual([sg.kind, sg.at, sg.side], [sengoku(s), [8, 2], side], `${e} → ${own} → ${s}`);
      const home = F.show({ kind: h.kind, at: h.at, side: h.side, built: 1 }, 'japan.edo');
      assert.deepEqual({ kind: home.kind, at: home.at, side: home.side }, { kind: start.kind, at: start.at, side: start.side }, `${e} → ${own} → ${e}: unchanged`);
    }
  }
});

test("Edo's aqueduct pieces, City's supply in Edo, are kept, not drawn, in Human under their Edo name", () => {
  for (const [own, title] of [['wellhead', 'Well-head'], ['wellsweep', 'Hanetsurube · well-sweep'], ['chamber', 'Mizu-masu · water chamber'], ['watergate', 'Tamagawa water gate']]) {
    assert.equal(F.nameOf(item(edo(own)), HUMAN), `${title} · not drawn in Human`);
  }
});

// a footbridge over a street: City's has a counterpart in Human, but Human's cross only the river (§8: kept, not drawn)
function streetBridge() {
  B.adoptItems({ items: {} }, {});
  setTheme('city');
  const ctx = { plots: new Map(), ground: () => 'grass', item: { kind: 'bridge' } };
  for (let y = 4; y < 40; y++) for (let x = 4; x < 40; x++) {
    const r = THEMES.city.siteAt(null, [x + 0.5, y + 0.5], ctx);
    if (r.ok) { const id = THEMES.city.placeItem({ kind: 'bridge' }, r.spot); return { id, it: { ...B.STORE.items.get(id) } }; }
  }
  throw new Error('no street to bridge');
}

test('Footbridge (street): kept, not drawn, in Human, its own name with the note; all four squares still taken, its price still counted', () => {
  setTickets({ prompts: 100000, tools: 100000 });
  const { id, it } = streetBridge();
  const box = B.boxOf(B.ITEMS.get(id));
  assert.equal((box[2] - box[0]) * (box[3] - box[1]), 4, 'City\'s: four squares long');
  setTheme('wc3town');
  assert.ok(!B.ITEMS.has(id) && B.HIDDEN.has(id), 'not drawn in Human');
  assert.deepEqual(B.hiddenItems(), [{ id, name: 'Footbridge · not drawn in Human', does: 'For looks: nothing on it changes with the work.' }], 'its own name with the note, in the list to take it down, with what it does');
  assert.deepEqual(B.hiddenGround(), [box], 'its ground: all four squares');
  assert.equal(F.priceOf(it.kind), 100, 'its price still taken in');
  const town = THEMES.wc3town;
  const ctx = { plots: new Map(), ground: () => 'grass', item: { kind: human('waystone') } };
  for (let x = box[0]; x < box[2]; x++) for (let y = box[1]; y < box[3]; y++) {
    const r = town.siteAt(null, [x + 0.5, y + 0.5], ctx);
    assert.equal(r.ok, false, `nothing goes up on its square ${x},${y}`);
    if (!/street/.test(r.why)) assert.equal(r.why, 'Your Footbridge · not drawn in Human is kept there', 'named as kept, by its own name');
  }
  assert.equal(B.removeHidden(id), true, 'taken down from the list');
  setTheme('city');
  B.adoptItems({ items: {} }, {});
});

test('a mixed town (City, Edo, Sengoku and Human items) worn as Human, City and Edo: drawn and kept, not drawn, as §8 and §6 say', () => {
  const { id: streetId, it: street } = streetBridge();
  const items = { 'item:street': street };
  let x = 60;
  const put = (id, kind, side = 1) => { items[id] = item(kind, side, [x, 60]); x += 5; };
  for (const [city] of TABLE) if (city !== 'bridge') put(`city:${city}`, city);
  for (const [city, , , , e] of TABLE) if (e && city !== 'bridge') put(`edo:${e}`, edo(e));
  for (const [city, , , , , s] of TABLE) if (s && city !== 'bridge') put(`sengoku:${s}`, sengoku(s));
  for (const [city, , own] of DRAWN) if (city !== 'bridge') put(`human:${own}`, human(own));
  put('own:church', human('church')); put('own:bathhouse', edo('bathhouse')); put('own:noh', sengoku('noh'));
  delete items[streetId];
  B.adoptItems({ items }, {});
  const drawnAs = () => Object.fromEntries([...B.ITEMS].map(([id, it]) => [id, it.art || it.kind]));
  const hidden = () => [...B.HIDDEN.keys()].sort();

  setTheme('wc3town');
  const inHuman = {};
  for (const [city, , own] of DRAWN) if (city !== 'bridge') inHuman[`city:${city}`] = inHuman[`human:${own}`] = human(own);
  for (const [city, , own, , e, s] of DRAWN) if (city !== 'bridge') { inHuman[`edo:${e}`] = human(own); inHuman[`sengoku:${s}`] = human(own); }
  inHuman['own:church'] = human('church');
  assert.deepEqual(drawnAs(), inHuman, 'Human draws its own and each counterpart through City');
  assert.deepEqual(hidden(), ['city:nuclear', 'city:pylon', 'city:substation', 'city:track', 'city:turbine', 'edo:chamber', 'edo:watergate', 'edo:wellhead', 'edo:wellsweep',
    'item:street', 'own:bathhouse', 'own:noh'], 'and keeps, not drawn, the five City supply and rail pieces, Edo\'s aqueduct, the street footbridge, and Japan\'s own two');
  const NAME = Object.fromEntries([...DRAWN.map((r) => [human(r[2]), r[3]]), [human('church'), 'Church']]);
  for (const [id, kind] of Object.entries(inHuman)) assert.equal(THEMES.wc3town.itemInfo(id).title, NAME[kind], `${id}: Human's name`);

  setTheme('city');
  const inCity = {};
  for (const [city] of TABLE) if (city !== 'bridge') inCity[`city:${city}`] = city;
  for (const [city, , own, , e, s] of TABLE) if (city !== 'bridge') { if (own) inCity[`human:${own}`] = city; if (e) inCity[`edo:${e}`] = city; if (s) inCity[`sengoku:${s}`] = city; }
  inCity['item:street'] = 'bridge';
  assert.deepEqual(drawnAs(), inCity, 'City draws everything with a City column');
  assert.deepEqual(hidden(), ['own:bathhouse', 'own:church', 'own:noh'], 'and keeps, not drawn, the church and Japan\'s own two');

  wearJapan('edo');
  const inEdo = {};
  for (const [city, , own, , e, s] of TABLE) {
    if (city === 'bridge' || !e) continue;
    inEdo[`city:${city}`] = inEdo[`edo:${e}`] = edo(e);
    if (own) inEdo[`human:${own}`] = edo(e);
    if (s) inEdo[`sengoku:${s}`] = edo(e);
  }
  inEdo['own:bathhouse'] = edo('bathhouse');
  inEdo['own:noh'] = edo('noh'); // (Sengoku's own, in Edo's palette: Japan spec §6)
  assert.deepEqual(drawnAs(), inEdo, 'Edo draws its own, each counterpart through City, and Sengoku\'s Noh stage');
  assert.deepEqual(hidden(), ['city:track', 'item:street', 'own:church'], 'and keeps, not drawn, the freight railway, the street footbridge and the church');

  setTheme('wc3town');
  assert.deepEqual(drawnAs(), inHuman, 'and back in Human, the same');
  setTheme('city');
  B.adoptItems({ items: {} }, {});
});
