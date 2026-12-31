// Where a piece settles in Matter (js/site.js): anywhere in the open medium — City's streets and lawns are no rule
// here — but never off the map, on a lot, on what's built, or past the tickets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adoptItems, syncItems, siteAt as citySiteAt, placeItem, addKinds, setWall, useItemArt, reshow } from '../public/themes/city/js/build.js';
import { setTickets } from '../public/tickets.js';
import { adoptItems as adoptPark, setWall as setParkWall } from '../public/themes/park/js/items.js';
import { isStreet } from '../public/themes/city/js/streets.js';
import { ownKinds, pieceArt, tablesOf } from '../public/themes/matter/js/pieces.js';
import { knowSheet, wear } from '../public/townflow/index.js';
import { siteAt } from '../public/themes/matter/js/site.js';

const ground = (x, y) => (Math.abs(x) > 40 || Math.abs(y) > 40 ? null : x >= -1 && x <= 2 && y >= -1 && y <= 2 ? 'plaza' : 'grass');
const block = { key: '/p/one', name: 'one', ox: 8, oy: -4 };
const ctx = (item) => ({ plots: new Map([[block.key, block]]), ground, item });
const T0 = Date.parse('2026-11-27T12:00:00');
function fresh(earned = 1000) {
  setWall(() => T0); setParkWall(() => T0);
  adoptItems({}, { park: { opened: '2026-11-20' } });
  adoptPark({ opened: '2026-11-20', items: {} });
  setTickets({ prompts: 0, tools: earned });
  syncItems(() => {});
  addKinds(ownKinds('cells'));
  const t = tablesOf('cells');
  knowSheet('matter.cells', { label: 'Cells', catalog: t.kinds, counterparts: t.counterparts, direct: t.direct, does: t.does });
  wear({ id: 'matter.cells', label: 'Cells', wear() { useItemArt(pieceArt, { streetFootbridges: false }); reshow(); } }); // (worn as Matter's Cells is: its pieces drawn)
}
const street = () => { for (let x = 12; x < 40; x++) for (let y = 12; y < 40; y++) if (isStreet(x, y) && isStreet(x + 1, y) && isStreet(x, y + 1) && isStreet(x + 1, y + 1)) return [x, y]; return null; };

test('matter site: a street, the square and the lawns are all open medium, where City keeps to its lawns', () => {
  fresh();
  const [sx, sy] = street();
  const vac = { kind: 'matter.cells:vacuole' };
  assert.equal(siteAt(null, [sx + 0.5, sy + 0.5], ctx(vac)).ok, true, 'on a street');
  assert.equal(siteAt(null, [0.5, 0.5], ctx(vac)).ok, true, 'on the civic square');
  assert.equal(siteAt(null, [20.5, 20.5], ctx(vac)).ok, true, 'out on the lawns');
  assert.equal(citySiteAt(null, [sx + 0.5, sy + 0.5], ctx(vac)).ok, false, "(City's rules: never the street)");
  assert.equal(siteAt(null, [sx + 1, sy + 1], ctx({ kind: 'matter.cells:vessel' })).ok, true, 'a two-square piece across the street');
});

test('matter site: never off the map, on a lot, on what is built, or past the tickets', () => {
  fresh(70);
  const vac = { kind: 'matter.cells:vacuole' };
  assert.match(siteAt(null, [41.5, 20.5], ctx(vac)).why, /edge of the medium/);
  assert.match(siteAt(null, [38.5, 20.5], ctx(vac)).why, /Too near the edge/, '(the medium fades out in its last squares)');
  assert.equal(siteAt(null, [37.5, 20.5], ctx(vac)).ok, true);
  assert.match(siteAt(null, [10.5, -1.5], ctx(vac)).why, /one's lot/);
  const r = siteAt(null, [20.5, 20.5], ctx(vac));
  const id = placeItem(vac, r.spot);
  assert.ok(id);
  assert.match(siteAt(null, [20.5, 20.5], ctx(vac)).why, /is there/);
  assert.equal(siteAt(null, [20.5, 20.5], ctx({ id })).ok, true, 'moving it onto its own squares');
  assert.match(siteAt(null, [25.5, 25.5], ctx({ kind: 'matter.cells:neuron' })).why, /costs 220/);
  assert.match(siteAt(null, [20, 20], ctx(null)).why, /Motes don't build/);
});
