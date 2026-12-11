// Town flow's land round the town (spec §2.3): the suburbs growing out a cell at a time with all the agent time put
// in (one from the start, then a new one every five hours, its houses going up over them), a cell's breadth of
// country past them, the lanes out through it, and the cells zoned industrial. Only what's where: every sheet draws
// its own suburbs, country and estates. Moved from City's country.js, unchanged.
import { hash2, clamp } from '../draw.js';
import { zoneOf } from './stores.js';
import { RIVER, setRiver, riverCell } from './river.js';

const HOURS_PER_CELL = 5; // (a new cell of suburb for every five hours of agent work)
let CAP = Infinity; // (how many suburbs at most: Options, Land; none, they grow with the work)
/** The most suburbs the land has (Options: Land), Infinity for no end: what's laid past them is as if not yet grown. */
const capLand = (n) => { CAP = Number(n) > 0 ? Number(n) : Infinity; };
const STEPS = 20; // (a cell's houses go up a twentieth at a time: the ground's laid again for each)
const HOUR = 3.6e6;

// What's built where: null for nothing known yet (all of it built up, as the city was before it had a country);
// else { cell, at: Map('ci,cj' → how far built, 0 to 1: downtown's cells 1), town: Set('ci,cj': downtown's cells,
// the park and the blocks), bounds, sig }.
let LAND = null;

/** How far built the suburb that's k-th in the order is, with hours of work done: the first one there from the start. */
const builtOf = (k, hours) => clamp((hours - HOURS_PER_CELL * (k - 1)) / HOURS_PER_CELL, 0, 1);

/**
 * The land as it is now, kept for the rest of the city to ask (and returned): plots, the world's lots (each block's
 * corner ox, oy, four squares back from its cell's); slots, the cells in the order the world fills them ([ci, cj]);
 * allTime, each project's agent time since malkuth started keeping days ({ cwd: ms }); cell, the world's spacing.
 * { sig (what it's laid from: the ground's laid again when it changes), bounds (the land's edges, in squares) }
 */
function landOf({ plots, slots, allTime, cell = 12 }) {
  const hours = Object.values(allTime || {}).reduce((a, b) => a + (b || 0), 0) / HOUR;
  const at = new Map([['0,0', 1]]); // (the park round the square)
  for (const p of plots?.values?.() || []) at.set(`${Math.round((p.ox + 4) / cell)},${Math.round((p.oy + 4) / cell)}`, 1);
  const town = new Set(at.keys());
  let k = 0;
  for (const [ci, cj] of slots || []) {
    const key = `${ci},${cj}`;
    if (at.has(key)) continue; // (a block's: downtown)
    if (k >= CAP) break; // (as many as it may have)
    const built = builtOf(k++, hours);
    if (built <= 0) break; // (and none after it: they go in order)
    at.set(key, Math.floor(built * STEPS) / STEPS); // (its streets laid, at 0; its houses going up)
  }
  const cis = [...at.keys()].map((key) => key.split(',').map(Number));
  // (and out to the river's cells, at least: the land always has it running through)
  const [ci0, ci1] = [Math.min(RIVER + 1, ...cis.map((c) => c[0])), Math.max(...cis.map((c) => c[0]))];
  const [cj0, cj1] = [Math.min(...cis.map((c) => c[1])), Math.max(...cis.map((c) => c[1]))];
  // (a cell's breadth of country round it all: to the far side of the next cell out, its lawn's last square)
  const bounds = { minX: (ci0 - 1) * cell - 4, maxX: (ci1 + 1) * cell + 5, minY: (cj0 - 1) * cell - 4, maxY: (cj1 + 1) * cell + 5 };
  LAND = { cell, at, town, bounds, sig: '' };
  setRiver(true);
  // (and the cells zoned industrial: their houses or fields give way to an estate)
  const estates = [];
  for (let ci = ci0 - 1; ci <= ci1 + 1; ci++) for (let cj = cj0 - 1; cj <= cj1 + 1; cj++) if (worksAt(ci * cell, cj * cell)) estates.push(`${ci},${cj}`);
  LAND.sig = `${[...at].map(([key, v]) => `${key}:${v}`).join(';')}|${estates.join(';')}`;
  return { sig: LAND.sig, bounds };
}

/** Whether square (x, y)'s cell is downtown's: a block's (a ward's), or the park round the square. */
const townAt = (x, y) => !!LAND?.town.has(`${cellOf(x)},${cellOf(y)}`);
/** Whether the land's known yet (before it is, all of it's built up). */
const landKnown = () => LAND != null;
/** Back to no land known: all of it built up. (A test's.) */
const noLand = () => { LAND = null; setRiver(false); };

const cellOf = (v) => Math.floor((v + 6) / LAND.cell); // (a cell's squares: its lawn's ten, and the two of street before)
const inCell = (v) => v - cellOf(v) * LAND.cell; // (where in it: -6 and -5 the street, -4 to 5 its lawn)

/** Which cell square (x, y)'s in: [ci, cj] (a street's square in the one after it). */
const cellAt = (x, y) => [cellOf(x), cellOf(y)];
/** The key a cell's zone is kept by (zones.js). */
const cellKey = (ci, cj) => `cell:${ci},${cj}`;

/**
 * Whether square (x, y)'s cell is an industrial estate: zoned industrial, and not downtown (a block that's gone up on
 * one since is the block's). over: { key, zone }, a cell's zone as it would be (for what zoning it would mean).
 */
function worksAt(x, y, over = null) {
  if (!LAND) return false;
  const [ci, cj] = cellAt(x, y);
  if (LAND.town.has(`${ci},${cj}`) || riverCell(ci)) return false; // (and never one the river runs through)
  const key = cellKey(ci, cj);
  return (over?.key === key ? over.zone : zoneOf(key)) === 'industry';
}

/**
 * How far built square (x, y)'s cell is: 1 downtown or an estate (or all of it, no land known), 0 to 1 a suburb's,
 * null the country. over: worksAt's.
 */
function builtAt(x, y, over = null) {
  if (!LAND) return 1;
  if (worksAt(x, y, over)) return 1;
  return LAND.at.get(`${cellOf(x)},${cellOf(y)}`) ?? null;
}

/** Whether a house that would stand on square (x, y) is up yet, its cell built so far (builtAt's). */
const upAt = (x, y, built = builtAt(x, y)) => built != null && (built >= 1 || hash2(x + 31, y + 57) < built);

/**
 * Whether street square (x, y) is a lane out in the country: none of the cells it runs between is built on (a street
 * between a suburb and the country is the suburb's, kerbs and all).
 */
function laneAt(x, y) {
  if (!LAND) return false;
  // (the lawn squares either side of a street the square's on, across it; else just its own)
  const sides = (v) => { const u = inCell(v); return u < -4 ? [v - u - 7, v - u - 4] : [v]; };
  for (const sx of sides(x)) for (const sy of sides(y)) if (builtAt(sx, sy) != null) return false;
  return true;
}

export { HOURS_PER_CELL, STEPS, capLand, landOf, landKnown, noLand, cellOf, inCell, cellAt, cellKey, worksAt, builtAt, townAt, upAt, laneAt };
