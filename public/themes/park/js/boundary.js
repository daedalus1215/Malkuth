// The park's wall (PARK.md: The wall): brick, and iron railings, round the map's rim, the gate standing in it.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso } from '../../../draw.js';
import { BOUNDS } from './map.js';
import { S, sprite } from './sprites.js';
import { gateway, gateDepth } from './gate.js';

// ---------- the park's wall (PARK.md: The wall) ----------
//
// Round the map's rim, the park's own as the gate is (free, not moved, there when what you've built is hidden): a brick
// wall along the two back edges, which are behind everything, so it hides nothing; iron railings on a low wall along
// the two edges toward you, which are in front of everything, so they're seen through; a brick pier at each corner and
// every BOUND_PIER squares along. It stands along the middle of the squares on the rim, the gate's line: the gate
// stands in it, the railings either side running up into its towers. Laid from the map's edges, so it moves out with
// them as the park grows. Nothing of yours goes on the squares along the rim, where it stands (BOUND_WHY).
const BOUND_IN = 0.5;   // how far in from the rim the wall's middle stands, in tiles (the rim squares' middles)
const BOUND_PIER = 4;   // squares between piers along an edge
const BOUND_D = 1e6;    // its depth: the back walls before everything that stands, the railings after it all
const BOUND_WHY = "That's the park's wall";
let BOUND = null;       // the wall as laid (boundary), with what it was laid from

/**
 * The wall round map B, with the gate in the front-left edge at square gap (its middle square; null for none): its
 * pieces, [{ frame (boundary.json's), at: [gx, gy] (the frame's middle, on the ground), d (its depth) }]. A tile a
 * piece, corner to corner (a whole number of them: the corners are squares' middles), so none runs on past one.
 */
function boundaryOf(B, gap) {
  const out = [];
  const [x0, x1, y0, y1] = [B.minX + BOUND_IN, B.maxX + 1 - BOUND_IN, B.minY + BOUND_IN, B.maxY + 1 - BOUND_IN]; // (its lines)
  const back = (frame, gx, gy) => out.push({ frame, at: [gx, gy], d: -BOUND_D + gx + gy });
  const front = (frame, gx, gy, d = BOUND_D + gx + gy) => out.push({ frame, at: [gx, gy], d });
  for (let y = y0 + 0.5; y < y1; y++) back('wall1', x0, y); // (back left, -x: along y)
  for (let x = x0 + 0.5; x < x1; x++) back('wall0', x, y0); // (back right, -y: along x)
  for (let y = y0 + 0.5; y < y1; y++) front('rail1', x1, y); // (front right, +x)
  // (front left, +y: but where the gate stands, its towers taking the ends of the railings either side, so the one on
  // the right is drawn before the gate, under its tower)
  for (let x = x0 + 0.5; x < x1; x++) {
    if (gap == null) front('rail0', x, y1);
    else if (x === gap + 2) front('rail0', x, y1, gateDepth(gap, B.maxY) - 0.01);
    else if (x !== gap && x !== gap + 1) front('rail0', x, y1);
  }
  // the piers: the back corner's behind it all, the other three over where the wall and the railings meet; and every
  // BOUND_PIER squares along each edge, not within two of a corner, nor by the gate
  back('pier', x0, y0);
  front('pier', x0, y1);
  front('pier', x1, y0);
  front('pier', x1, y1);
  const along = (lo, hi) => { const at = []; for (let s = lo + BOUND_PIER; s <= hi - 2; s += BOUND_PIER) at.push(s); return at; };
  for (const y of along(y0, y1)) { back('pier', x0, y); front('pier', x1, y); }
  for (const x of along(x0, x1)) {
    back('pier', x, y0);
    if (gap == null || x < gap - 3 || x > gap + 4) front('pier', x, y1);
  }
  for (const p of out) if (p.frame === 'pier') p.d += 0.6; // (over the ends of the tiles either side: drawn after them)
  return out;
}

/** The wall as it's laid now (laying it again if the map's edges or the gate have moved): its pieces, or null. */
function boundary() {
  if (!BOUNDS) return null;
  const gap = gateway()?.at[0] ?? null;
  if (BOUND?.b !== BOUNDS || BOUND.gap !== gap) {
    const pieces = boundaryOf(BOUNDS, gap);
    const draws = pieces.map(({ frame, at: [gx, gy], d }) => ({ d, draw: (ctx) => {
      const [x, y] = iso(gx, gy);
      sprite(ctx, 'boundary', frame, x, y);
      return null;
    } }));
    BOUND = { b: BOUNDS, gap, pieces, draws };
  }
  return BOUND;
}
/** The wall, for the world to draw among the rest (its pieces' depths put it behind it all, or in front). */
const boundaryDrawables = () => (S.meta?.boundary && boundary()?.draws) || [];
/** Whether box (tiles: [x0, y0, x1, y1]) takes a square along the map's rim, where the wall stands, or past it. */
const onBoundary = ([x0, y0, x1, y1]) => !!BOUNDS && (x0 <= BOUNDS.minX || y0 <= BOUNDS.minY || x1 > BOUNDS.maxX || y1 > BOUNDS.maxY);
/** The depth of something at (gx, gy), d inside the wall; out past it (in at the gate, or out), among the railings. */
const boundDepth = (gx, gy, d) => (BOUNDS && (gy > BOUNDS.maxY + 1 - BOUND_IN || gx > BOUNDS.maxX + 1 - BOUND_IN) ? BOUND_D + gx + gy : d);

export { BOUND_IN, BOUND_PIER, BOUND_D, BOUND_WHY, boundaryOf, boundary, boundaryDrawables, onBoundary, boundDepth };
