// Town flow's river (spec §2.3): its course down one column of the lot's cells, edge to edge across the land, the
// streets that cross it and where it runs off the front edge. Every sheet's river runs the same course (the lot is
// shared, as its sites are); what it looks like is the sheet's. Moved from City's river.js, unchanged.
import { hash2, clamp } from '../draw.js';

const CELL = 12;
const RIVER = -2;            // (the column of cells it runs down: ci)
const X0 = RIVER * CELL - 4; // (its cells' lawns' first square across: their streets either side at X0 − 2 and X0 + 10)
const HALF = 1;              // (the channel's half-width, from bank top to bank top: squares)

// whether there's land for it to run through (country.js: with no land known, as in the old look, there's none)
let ON = false;
const setRiver = (on) => { ON = !!on; };
const riverOn = () => ON;

/**
 * Where across its cells' lawns (0 to 10, from X0) the channel's middle is over street k (the one at CELL k + 6 and
 * + 7 across, between cells k and k + 1): the same over each two streets, west and east of the middle by turns.
 */
function levelOf(k) {
  const p = Math.floor(k / 2);
  return (p % 2 === 0 ? 3 : 6) + (hash2(p * 7 + 11, 29) < 0.5 ? 0 : 1);
}
/** The channel's middle across the map (x), at y along it: a cell's bend from its lawn's second row to its last. */
function centreAt(y) {
  const cj = Math.floor((y + 6) / CELL);
  const [a, b] = [levelOf(cj - 1), levelOf(cj)];
  const k = clamp((y - (cj * CELL - 3)) / 8, 0, 1);
  return X0 + a + (b - a) * k * k * (3 - 2 * k);
}
/** Which way it runs at y: how far across (x) its middle goes for a square along (y). */
const slopeAt = (y) => (centreAt(y + 0.01) - centreAt(y - 0.01)) / 0.02;

const ROWS = new Map(); // (row y -> its channel's squares)
/** The squares across row y the channel takes, banks and all: [first, last]. */
function channelAt(y) {
  let c = ROWS.get(y);
  if (!c) {
    const [a, b] = [centreAt(y), centreAt(y + 1)];
    c = [Math.floor(Math.min(a, b) - HALF + 1e-6), Math.ceil(Math.max(a, b) + HALF - 1e-6) - 1];
    if (ROWS.size > 4096) ROWS.clear();
    ROWS.set(y, c);
  }
  return c;
}
/** Whether square (x, y) is on its course (whether or not there's land there). */
function wetAt(x, y) {
  if (x < X0 || x > X0 + 9) return false;
  const [a, b] = channelAt(y);
  return x >= a && x <= b;
}
/** Whether square (x, y) is the river's: its water and its banks, where there's land for it. */
const waterAt = (x, y) => ON && wetAt(x, y);
/** Whether it runs through map b (its edges): there's land for it, and the map reaches its cells. */
const riverIn = (b) => ON && !!b && b.minX <= X0 && b.maxX >= X0 + 9;
/** Whether the lawn of cell (ci, cj) has the river through it. */
const riverCell = (ci) => ci === RIVER;
/** Whether a street square (x, y) is on one of its bridges (the street's over the water there). */
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
const bridgeAt = (x, y) => across(y) && waterAt(x, y);

/**
 * The streets that cross it in map b, each { k, y (its first lane's row), x (the first of its two squares over the
 * water) }.
 */
function crossingsIn(b) {
  if (!riverIn(b)) return [];
  const out = [];
  for (let k = Math.ceil((b.minY - 6) / CELL); CELL * k + 7 <= b.maxY; k++) out.push({ k, y: CELL * k + 6, x: X0 + levelOf(k) - 1 });
  return out;
}
/**
 * Where it runs off map b's front edge (its +y side, the rim you see): { c (its middle there), y (the edge) }, or null.
 */
function mouthOf(b) {
  if (!riverIn(b)) return null;
  return { c: centreAt(b.maxY + 1), y: b.maxY + 1 };
}

export { CELL, RIVER, X0, HALF, setRiver, riverOn, riverIn, levelOf, centreAt, slopeAt, channelAt, wetAt, waterAt, riverCell, across, bridgeAt,
  crossingsIn, mouthOf };
