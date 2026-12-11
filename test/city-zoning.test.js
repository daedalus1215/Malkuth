// Zoning the city's land: which Build pieces go where (the neighbourhoods, industrial land, the country), a cell
// zoned industrial from its card (an industrial estate), and what you'd built where it mayn't stand taken down.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-zoning-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const { ITEMS, adoptItems, syncItems, siteAt, placeItem, removeItem, sizeOf, titleOf, cellInfo, zoneCell, sweepOnce, hear, setWall } = await import('../public/themes/city/js/build.js');
const { landOf, noLand, worksAt, builtAt, laneAt, estateDecor, bayAt, cellKey } = await import('../public/themes/city/js/country.js');
const { landsAt, landWhy, LANDS, WORKS, COUNTRY, HOMES, NEAR_WORKS, CLEAR_OF_HOMES } = await import('../public/themes/city/js/zoning.js');
const { chooseZone, zoneOf, syncZones } = await import('../public/themes/city/js/zones.js');
const { decorAt } = await import('../public/themes/city/js/scenery.js');
const { CELL, groundOf } = await import('../public/themes/city/js/streets.js');
const { setTickets, tickets } = await import('../public/tickets.js');
const { adoptItems: adoptPark, setWall: setParkWall } = await import('../public/themes/park/js/items.js');
const { mergeTowns, emptyTowns } = await import('../lib/towns.js');

const T0 = Date.now(); // (the city's clock stopped at the real one: the tickets go by the real one)
const SLOTS = Array.from({ length: 81 }, (_, i) => [(i % 9) - 4, Math.floor(i / 9) - 4]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
// (one block, at cell 1,0, zoned as you like; the suburbs out to two cells round the middle, the country past them)
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const plots = new Map([[block.key, block]]);
const HOURS = 5 * 12; // (the park, the block, and thirteen cells of suburb: out to cells ±2 or so, the country past)
const ground = (x, y) => (Math.abs(x) > 60 || Math.abs(y) > 60 ? null : 'grass');
const ctx = (item, decor = []) => ({ plots, ground, item, decor });
const lawn = (ci, cj, u = 4, v = 4) => [ci * CELL - 4 + u, cj * CELL - 4 + v]; // (a square of cell ci, cj's lawn)
const land = (hours = HOURS) => landOf({ plots, slots: SLOTS, allTime: { all: hours * 3.6e6 } });
const where = (ci, cj) => (builtAt(...lawn(ci, cj)) == null ? COUNTRY : HOMES);
let tick = 0;
/** The world as the city's hear() sees it each frame: the lots, the land, what stands about. */
const world = (over = {}) => ({ ents: new Map(), plots, land: { sig: 'x' }, tiles: new Map([[0, 0]]), decor: [], t: tick, date: null, lots: [], lotInfo: () => ({ allTimeMs: 0 }), wake() {}, ...over,
});
const tilesAll = { get: (k) => { const [x, y] = k.split(',').map(Number); return ground(x, y); } };
function fresh(hours = HOURS) {
  setWall(() => T0);
  setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: 20000 });
  syncItems(() => {});
  for (let ci = -4; ci <= 4; ci++) for (let cj = -4; cj <= 4; cj++) chooseZone(cellKey(ci, cj), 'downtown');
  chooseZone(block.key, 'downtown');
  land(hours);
  hear(world({ tiles: tilesAll }));
}
const put = (kind, x, y) => { const r = siteAt(null, [x + sizeOf(kind) / 2, y + sizeOf(kind) / 2], ctx({ kind })); return r.ok ? placeItem({ kind }, r.spot) : (assert.fail(`${kind} at ${x},${y}: ${r.why}`), null); };

test('zoning: the land is the neighbourhoods, the country past them, or industrial: a cell zoned so, or by a block zoned so', () => {
  fresh();
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  assert.ok(country, 'some country in reach');
  assert.deepEqual(landsAt(...lawn(0, 1), plots), [HOMES], 'a suburb');
  assert.deepEqual(landsAt(...lawn(...country), plots), [COUNTRY]);
  chooseZone(cellKey(0, 1), 'industry');
  assert.deepEqual(landsAt(...lawn(0, 1), plots), [WORKS], 'zoned industrial: an estate');
  assert.deepEqual(landsAt(...lawn(0, 1), plots, { key: cellKey(0, 1), zone: 'downtown' }), [HOMES], 'as it would be, zoned back');
  chooseZone(cellKey(0, 1), 'downtown');
  chooseZone(cellKey(...country), 'industry');
  assert.deepEqual(landsAt(...lawn(...country), plots), [WORKS]);
  assert.deepEqual(landsAt(...lawn(...country), plots, { key: cellKey(...country), zone: 'downtown' }), [COUNTRY], 'and an estate in the country, zoned back: country');
  chooseZone(cellKey(...country), 'downtown');
  // a block zoned industrial: the lawn within four squares of it is industrial land too
  assert.equal(NEAR_WORKS, 4);
  const [bx, by] = [block.ox + 9 + 4, block.oy + 3]; // (four squares past its edge, over the street)
  assert.deepEqual(landsAt(bx, by, plots), [HOMES]);
  chooseZone(block.key, 'industry');
  assert.deepEqual(landsAt(bx, by, plots), [WORKS, HOMES], 'industrial land, and still the neighbourhood\'s');
  assert.deepEqual(landsAt(bx + 1, by, plots), [HOMES], 'five: not');
  for (const kind of ['gasholder', 'cafe', 'busstop']) assert.equal(landWhy(kind, titleOf(kind), [bx, by, bx + 1, by + 1], plots), null, `${kind} by the industrial block`);
  assert.ok(landWhy('gasholder', 'Gasholder', [bx + 1, by, bx + 2, by + 1], plots), 'not a square further');
  chooseZone(block.key, 'downtown');
  // a block gone up on a cell zoned industrial is the block's
  chooseZone(cellKey(1, 0), 'industry');
  assert.equal(worksAt(...lawn(1, 0)), false);
  chooseZone(cellKey(1, 0), 'downtown');
});

test('zoning: heavy industry on industrial land; turbines and substations in the country or on it; the shops and parks in the neighbourhoods; the rest anywhere', () => {
  fresh();
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  chooseZone(cellKey(-1, 0), 'industry');
  const at = { [HOMES]: lawn(0, 1), [COUNTRY]: lawn(...country), [WORKS]: lawn(-1, 0) };
  const ok = (kind, land) => !landWhy(kind, titleOf(kind), [...at[land], at[land][0] + sizeOf(kind), at[land][1] + sizeOf(kind)], plots);
  const may = {
    nuclear: [WORKS], gasholder: [WORKS], yard: [WORKS], substation: [WORKS, COUNTRY], turbine: [WORKS, COUNTRY],
    busstop: [HOMES], shop: [HOMES], cafe: [HOMES], pocket: [HOMES], fountain: [HOMES], station: [HOMES], stadium: [HOMES],
    pylon: [HOMES, COUNTRY, WORKS], site: [HOMES, COUNTRY, WORKS], watertower: [HOMES, COUNTRY, WORKS], mast: [HOMES, COUNTRY, WORKS],
  };
  for (const [kind, lands] of Object.entries(may)) {
    for (const l of [HOMES, COUNTRY, WORKS]) assert.equal(ok(kind, l), lands.includes(l), `${kind} on ${l}`);
  }
  assert.deepEqual(Object.keys(LANDS).sort(), Object.keys(may).filter((k) => may[k].length < 3).sort(), 'and nothing else is kept off anywhere');
  const why = landWhy('cafe', 'Café', [...at[WORKS], at[WORKS][0] + 1, at[WORKS][1] + 1], plots);
  assert.match(why, /^A café goes in the neighbourhoods/);
  assert.match(landWhy('nuclear', 'Nuclear plant', [...at[HOMES], at[HOMES][0] + 3, at[HOMES][1] + 3], plots), /industrial land/);
  // (a piece's every square: a gasholder half on the estate, half over its edge, isn't)
  assert.ok(landWhy('gasholder', 'Gasholder', [lawn(-1, 0, 9)[0], lawn(-1, 0, 9)[1], lawn(-1, 0, 9)[0] + 2, lawn(-1, 0, 9)[1] + 2], plots), 'off its lawn');
  chooseZone(cellKey(-1, 0), 'downtown');
});

test('zoning: a nuclear plant keeps six squares or more from any house', () => {
  fresh();
  chooseZone(cellKey(-1, 0), 'industry');
  const [x, y] = lawn(-1, 0, 3, 3);
  const box = [x, y, x + 3, y + 3];
  assert.equal(landWhy('nuclear', 'Nuclear plant', box, plots, []), null);
  for (let d = 1; d <= 8; d++) {
    const why = landWhy('nuclear', 'Nuclear plant', box, plots, [[x + 2 + d, y + 1]]);
    if (d < CLEAR_OF_HOMES) assert.match(why, /6 squares or more from any house/, `a house ${d} off`);
    else assert.equal(why, null, `a house ${d} off`);
  }
  assert.match(landWhy('nuclear', 'Nuclear plant', box, plots, [[x - 2, y - 2]]), /house/, 'a corner off counts');
  assert.equal(landWhy('nuclear', 'Nuclear plant', box, plots, [[x + 1, y + 2 + 8]]), null, 'eight off along y, though in line along x');
  assert.equal(landWhy('nuclear', 'Nuclear plant', box, plots, [[x + 2 + 8, y + 1]]), null, 'and along x');
  // (siteAt takes the houses from what stands about, but not one where you've built)
  const r = siteAt(null, [x + 1.5, y + 1.5], ctx({ kind: 'nuclear' }, [{ type: 'house', gx: x + 5.5, gy: y + 1.5 }]));
  assert.match(r.why, /house/);
  assert.equal(siteAt(null, [x + 1.5, y + 1.5], ctx({ kind: 'nuclear' }, [{ type: 'tree', gx: x + 5.5, gy: y + 1.5 }])).ok, true);
  chooseZone(cellKey(-1, 0), 'downtown');
});

test('zoning: Build says why a spot won\'t do, and takes a spot that will', () => {
  fresh();
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  assert.match(siteAt(null, lawn(0, 1).map((v) => v + 1), ctx({ kind: 'turbine' })).why, /out in the country, or on industrial land/);
  assert.equal(siteAt(null, lawn(...country).map((v) => v + 0.5), ctx({ kind: 'turbine' })).ok, true);
  assert.match(siteAt(null, lawn(...country).map((v) => v + 0.5), ctx({ kind: 'cafe' })).why, /not on industrial land or out in the fields/);
  assert.equal(siteAt(null, lawn(0, 1).map((v) => v + 0.5), ctx({ kind: 'cafe' })).ok, true);
  assert.match(siteAt(null, lawn(0, 1).map((v) => v + 1), ctx({ kind: 'gasholder' })).why, /click its lawn for its card/);
});

test('zoning: a cell\'s card says what it is, with its Zone row, and what zoning it would take down', () => {
  fresh();
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  const sub = cellInfo(lawn(0, 1));
  assert.deepEqual([sub.cell, sub.title, sub.zones.map((z) => [z.id, z.label, z.on])], ['cell:0,1', 'Suburb', [['downtown', 'Residential', true], ['industry', 'Industrial', false]]]);
  assert.equal(sub.zones[1].down, null, 'nothing built there');
  const c = cellInfo(lawn(...country));
  assert.deepEqual([c.title, c.zones[0].label], ['Country', 'Country']);
  assert.match(c.says, /^Fields/);
  for (const [x, y] of [[0, 0], [12, 0], [CELL + 6, 3]]) assert.equal(cellInfo([x + 0.5, y + 0.5]), null, `none at ${x},${y}: the park, a block, a street`);
  const cafe = put('cafe', ...lawn(0, 1, 2, 2));
  const pylon = put('pylon', ...lawn(0, 1, 6, 6));
  const down = cellInfo(lawn(0, 1)).zones[1].down;
  assert.deepEqual(down, { what: 'your café', back: 50 }, 'its café would come down; its pylon may stay');
  removeItem(cafe);
  removeItem(pylon);
});

test('zoning: zoning a cell industrial takes down what mayn\'t stand on an estate, tickets back; zoning it back, what mayn\'t stand there', () => {
  fresh();
  const cafe = put('cafe', ...lawn(0, 1, 2, 2));
  const pylon = put('pylon', ...lawn(0, 1, 6, 6));
  const have = tickets().have;
  const said = zoneCell('cell:0,1', 'industry');
  assert.match(said, /^Zoned industrial: an industrial estate goes up in place of its houses\. Took down your café \(\+50 🎟\)/);
  assert.equal(zoneOf('cell:0,1'), 'industry');
  assert.ok(!ITEMS.has(cafe) && ITEMS.has(pylon));
  assert.ok(Math.abs(tickets().have - (have + 50)) <= 1, `its tickets back (to a ticket: what it took in is rounded down apart): ${tickets().have - have}`);
  const plant = put('nuclear', ...lawn(0, 1, 3, 3));
  assert.equal(cellInfo(lawn(0, 1)).zones[0].down.what, 'your nuclear plant');
  assert.match(zoneCell('cell:0,1', 'downtown'), /^Zoned residential again: its houses come back\. Took down your nuclear plant/);
  assert.ok(!ITEMS.has(plant) && ITEMS.has(pylon));
  assert.equal(zoneCell('cell:0,1', 'downtown'), null, 'as it was: nothing');
  assert.equal(zoneCell('/p/one', 'industry'), null, 'not a block');
  assert.equal(zoneCell('cell:x', 'industry'), null);
  removeItem(pylon);
});

test('zoning: once in a browser, when it knows it all, what stands where it mayn\'t comes down; after that, the suburbs growing over a turbine leave it be', () => {
  fresh(30);
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  adoptItems({ items: {
    a: { kind: 'cafe', at: lawn(...country), since: T0 }, // (in the fields: mayn't)
    b: { kind: 'turbine', at: lawn(...country, 6, 6), since: T0 }, // (in the country: may)
    c: { kind: 'gasholder', at: lawn(0, 1), since: T0 }, // (in a suburb: mayn't)
    d: { kind: 'pylon', at: lawn(0, 1, 6, 6), since: T0 },
  } }, { park: { opened: '2026-11-20' } });
  syncItems(() => {});
  const w = (over) => world({ tiles: tilesAll, date: '2026-11-28', lots: [], ...over });
  sweepOnce(w({ t: 0, date: null }));
  sweepOnce(w({ t: 10, date: null }));
  assert.equal(ITEMS.size, 4, 'not before the day\'s in');
  sweepOnce(w({ t: 20 }));
  assert.equal(ITEMS.size, 4, 'nor until the zones are');
  syncZones(() => {}, { zones: {} });
  sweepOnce(w({ t: 21 }));
  sweepOnce(w({ t: 25 }));
  assert.equal(ITEMS.size, 4, 'and a few seconds more');
  sweepOnce(w({ t: 26.5 }));
  assert.deepEqual([...ITEMS.keys()].sort(), ['b', 'd'], 'then the café in the fields and the gasholder in the suburb come down');
  land(400); // (the suburbs grown out over the turbine's cell)
  assert.notEqual(builtAt(...lawn(...country)), null);
  sweepOnce(w({ t: 60 }));
  assert.ok(ITEMS.has('b'), 'the turbine stays');
});

test('zoning: an estate is fenced hardstanding: lorries in its bays, containers down its middle, floodlights at two corners; no houses, no fields', () => {
  fresh();
  const country = SLOTS.find(([ci, cj]) => where(ci, cj) === COUNTRY && ci !== -2); // (not the river's)
  for (const [ci, cj] of [[0, 1], country]) {
    chooseZone(cellKey(ci, cj), 'industry');
    land();
    const kinds = new Map();
    let bays = 0;
    for (let u = 0; u < 10; u++) {
      for (let v = 0; v < 10; v++) {
        const [x, y] = lawn(ci, cj, u, v);
        assert.equal(groundOf({ x, y, type: 'grass', color: '#86c34b' })[0], 'estate');
        const d = decorAt(x, y, true);
        if (d) kinds.set(d.type, (kinds.get(d.type) || 0) + 1);
        if (bayAt(x, y)) bays++;
        if (d?.type === 'lorry') assert.ok(bayAt(x, y), 'a lorry in a bay');
      }
    }
    assert.equal(bays, 16, 'two rows of eight bays');
    assert.ok(!kinds.has('house') && !kinds.has('tree') && !kinds.has('farm'));
    assert.equal(kinds.get('flood'), 2);
    assert.ok(kinds.get('lorry') >= 4 && kinds.get('boxes') >= 1, JSON.stringify([...kinds]));
    const [x0, y0] = lawn(ci, cj, 0, 0);
    assert.ok(!laneAt(x0 - 1, y0 + 3) && !laneAt(x0 + 3, y0 - 1), 'streets round it, not lanes');
    chooseZone(cellKey(ci, cj), 'downtown');
  }
  land();
  assert.ok(estateDecor && true);
});

test('zoning: a cell zoned industrial lays the ground again (its land\'s sig), and the server keeps the cell\'s zone', () => {
  fresh();
  const before = land().sig;
  chooseZone(cellKey(0, 1), 'industry');
  const after = land().sig;
  assert.notEqual(after, before);
  assert.match(after, /\|0,1$/);
  chooseZone(cellKey(0, 1), 'downtown');
  assert.equal(land().sig, before);
  let t = emptyTowns();
  t = mergeTowns(t, { zones: { 'cell:0,1': 'industry', 'cell:2,-1': 'industry' } }).towns;
  assert.deepEqual(t.zones, { 'cell:0,1': 'industry', 'cell:2,-1': 'industry' });
  t = mergeTowns(t, { zones: { 'cell:0,1': null } }).towns;
  assert.deepEqual(t.zones, { 'cell:2,-1': 'industry' });
  noLand();
  assert.equal(worksAt(0, 0), false, 'no land known: no estates');
});
