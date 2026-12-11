// The land round the town: what of it is built on, and the country past that. Downtown is the park in the middle
// and the projects' blocks. Round them the suburbs, a cell at a time (a cell: the ten squares a side between the
// streets, where a block would go), in the order the blocks take their places (the world's slots), nearest the middle
// first. One is there from the start; then a new one for every five hours of agent work, all told, over all the days
// malkuth has kept: its streets laid first, then its houses going up a few at a time over those five hours. So the
// suburbs only ever grow, and a city that's been worked in a while has its suburbs at once. Past the last of them, a
// cell's breadth of country, out to the edge of the land: fields in strips (corn, barley, rape, pasture, ploughland,
// meadow) with hedges round them, the odd tree in a hedgerow, a farm here and there, cattle and sheep out at grass; the
// streets out through it narrowed to lanes. And any cell of suburb or country can be zoned industrial (its card's
// Zone row; zones.js keeps it, as `cell:ci,cj`): an industrial estate, fenced hardstanding with lorries parked in
// bays, containers and floodlights, for heavy industry (zoning.js says what may go where); but not a cell the river
// runs through (river.js: the land always reaches its cells, and no fields or farmyards lie on it). What's drawn of
// it all is elsewhere (streets.js: the fields, lanes and hardstanding, on the ground; farm.js: the farms and beasts;
// estate.js: what stands on an estate). Where the suburbs, country and estates are is Town flow's (townflow/country.js);
// this is City's fields and farms in it.
import { hash2, clamp } from '../../../draw.js';
import { wetAt, riverCell } from './river.js';
import { HOURS_PER_CELL, STEPS, capLand, landOf, landKnown, noLand, cellOf, inCell, cellAt, cellKey, worksAt, builtAt, upAt, laneAt } from '../../../townflow/country.js';

// a field's crop: its ground's colours, and its furrows' (null: grass, none)
const CROPS = {
  wheat: { ground: ['#e6c76c', '#e1c066'], furrow: '#c9a551' },
  barley: { ground: ['#dcd28f', '#d6cc88'], furrow: '#bfb571' },
  rape: { ground: ['#f0d43f', '#ecce38'], furrow: '#d2b42c' },
  plough: { ground: ['#b08259', '#aa7c53'], furrow: '#8d6443' },
  pasture: { ground: ['#74ad45', '#79b24a'], furrow: null },
  meadow: { ground: ['#a2c95e', '#9cc458'], furrow: null },
};
const SOWN = ['wheat', 'barley', 'rape', 'plough', 'pasture', 'meadow', 'wheat', 'pasture'];
const YARD = ['#cdb98f', '#c8b48a']; // (a farmyard's beaten earth)
const FARMS = 0.28; // (of the country's cells, the share with a farm)

/**
 * What field country square (x, y) is in: { cell: its key, strip (which of the cell's strips), crop, tone (which of its
 * crop's two shades the field is), along (which way its furrows run: 'x' or 'y'), yard (true: the farmyard) }; null if
 * it isn't country lawn.
 */
function fieldAt(x, y) {
  if (!landKnown() || builtAt(x, y) != null || wetAt(x, y)) return null; // (the river's: its banks and water)
  const [ci, cj] = [cellOf(x), cellOf(y)];
  const [u, v] = [inCell(x) + 4, inCell(y) + 4]; // (0 to 9 across its lawn)
  if (u < 0 || v < 0) return null; // (a street's)
  const key = `${ci},${cj}`;
  const farm = farmOf(ci, cj);
  if (farm && u >= farm.u0 && u < farm.u0 + 4 && v >= farm.v0 && v < farm.v0 + 4) return { cell: key, strip: -1, crop: null, tone: 0, along: null, yard: true };
  const h = hash2(ci * 7 + 3, cj * 13 + 5);
  const along = h < 0.5 ? 'x' : 'y'; // (the strips' length, and their furrows')
  const across = along === 'x' ? v : u;
  const n = h % 0.5 < 0.25 ? 2 : 3;
  const cut = n === 2 ? [4 + Math.floor(hash2(ci, cj + 9) * 3)] : [3, 6 + Math.floor(hash2(ci + 9, cj) * 2)];
  const strip = cut.filter((c) => across >= c).length;
  const crop = SOWN[Math.floor(hash2(ci * 31 + strip, cj * 17 - strip) * SOWN.length)];
  return { cell: key, strip, crop, tone: hash2(ci * 5 + strip, cj * 3 - strip) < 0.5 ? 0 : 1, along, yard: false };
}

/**
 * Cell (ci, cj)'s farm, if it has one: its yard's four squares a side from (u0, v0) in the cell's lawn, by a street
 * (none in the river).
 */
function farmOf(ci, cj) {
  if (hash2(ci + 11, cj + 17) >= FARMS) return null;
  const h = hash2(ci + 23, cj + 5);
  const farm = { u0: h < 0.5 ? 0 : 6, v0: h % 0.5 < 0.25 ? 0 : 6 }; // (in a corner, by the lane)
  if (riverCell(ci)) {
    const [x0, y0] = [ci * 12 - 4 + farm.u0, cj * 12 - 4 + farm.v0];
    for (let u = 0; u < 4; u++) for (let v = 0; v < 4; v++) if (wetAt(x0 + u, y0 + v)) return null;
  }
  return farm;
}

/** The colour of a country square's ground, its field's or its farmyard's, from what fieldAt says of it. */
const fieldColour = (f) => (f.yard ? YARD : CROPS[f.crop].ground)[f.tone];

/**
 * What stands on country square (x, y), from its hash: a tree in a hedgerow, now and then (clear: not right by a lane);
 * the farm (at its yard's middle), and its beasts out at grass; or null.
 */
function fieldDecor(x, y, clear) {
  const f = fieldAt(x, y);
  if (!f) return null;
  if (f.yard) {
    const farm = farmOf(cellOf(x), cellOf(y));
    const [u, v] = [inCell(x) + 4 - farm.u0, inCell(y) + 4 - farm.v0];
    return u === 1 && v === 1 ? { type: 'farm', dx: 1, dy: 1, seed: hash2(x, y), lit: hash2(x + 3, y) < 0.7 } : null;
  }
  const h = hash2(x * 3 + 1, y * 5 + 2);
  // (the side of its field it's at, if it's at one: a tree there stands in the hedge along it)
  const side = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([dx, dy]) => fieldAt(x + dx, y + dy)?.strip !== f.strip);
  if (clear && side && h < 0.13) return { type: 'tree', s: 0.8 + hash2(y, x) * 0.5, dx: 0.5 + side[0] * 0.4, dy: 0.5 + side[1] * 0.4 };
  if (f.crop === 'pasture' && h > 0.955) return { type: hash2(x + 1, y) < 0.6 ? 'cow' : 'sheep', turn: hash2(x, y + 1) < 0.5, dx: 0.5, dy: 0.5 };
  return null;
}

/**
 * What stands on square (x, y) of an industrial estate: a lorry parked in a bay along either side of it (its rows of
 * bays a square in from its fence, the cell's way round by its hash), a stack of containers down its middle, a
 * floodlight at two corners; or null.
 */
function estateDecor(x, y) {
  const [ci, cj] = cellAt(x, y);
  const turn = hash2(ci * 3 + 7, cj * 5 + 1) < 0.5; // (its bays along x, or along y)
  const [u, v] = turn ? [inCell(y) + 4, inCell(x) + 4] : [inCell(x) + 4, inCell(y) + 4];
  const h = hash2(x * 5 + 3, y * 7 + 1);
  if ((u === 0 && v === 0) || (u === 9 && v === 9)) return { type: 'flood', dx: u ? 0.7 : 0.3, dy: v ? 0.7 : 0.3 };
  if ((v === 1 || v === 8) && u >= 1 && u <= 8) return h < 0.55 ? { type: 'lorry', along: turn ? 'x' : 'y', back: v === 1, paint: Math.floor(hash2(x, y + 3) * 6), dx: 0.5, dy: 0.5 } : null;
  if ((v === 4 || v === 5) && u >= 2 && u <= 7 && h < 0.5) return { type: 'boxes', n: 1 + Math.floor(hash2(y, x) * 3), paint: Math.floor(hash2(x + 9, y) * 6), along: turn ? 'y' : 'x', dx: 0.5, dy: 0.5 };
  return null;
}
/** Where an estate's bays are, square (x, y) one: the row's side its lorry's back is to ('lo' or 'hi'), and which way they run; or null. */
function bayAt(x, y) {
  const [ci, cj] = cellAt(x, y);
  const turn = hash2(ci * 3 + 7, cj * 5 + 1) < 0.5;
  const [u, v] = turn ? [inCell(y) + 4, inCell(x) + 4] : [inCell(x) + 4, inCell(y) + 4];
  return (v === 1 || v === 8) && u >= 1 && u <= 8 ? { back: v === 1 ? 'lo' : 'hi', across: turn ? 'x' : 'y' } : null;
}

export { HOURS_PER_CELL, STEPS, CROPS, capLand, landOf, noLand, cellAt, cellKey, worksAt, builtAt, upAt, laneAt, fieldAt, farmOf, fieldColour, fieldDecor, estateDecor, bayAt };
