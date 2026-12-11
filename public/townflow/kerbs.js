// Town flow's kerbs (spec §2.3): where a responder parks for an agent, by its building, clear of the rest. On its own,
// with nothing to import, so a sheet's drawing can use it without loading the rest of the flow first. Moved from City's
// emergency.js, unchanged.
const CELL = 12;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ROOM = 0.12; // (from one parked to the next, nose to tail)
const CLEAR = 1;   // (how far from each end of a street's stretch between junctions it keeps: the zebras are there)

/** The first square of the street (its row or column, CELL k + 6) at v or past it. */
const streetPast = (v) => CELL * Math.ceil((v - 6) / CELL) + 6;
/** The stretch of street between two junctions that point a (along it) is on: [from, to]. */
function stretchOf(a) {
  const m = Math.floor((a - 8) / CELL) + 1;
  return [CELL * (m - 1) + 8, CELL * m + 6];
}

/**
 * Where a vehicle could park for the agent whose tower's box is [x0, y0, x1, y1] (the sheet's footprint, round its point): the near lanes of the two streets
 * in front of its tower, the one along x past its front, heading W, and the one along y past its right side, heading S
 * (those you see it from: one parked behind would be behind the tower), the nearer first; then, for when those are
 * full, the far lanes of the same two, heading E and N, at the far kerb across the street (no other block's: theirs
 * are their own fronts). Each { dir, lane (its lane's line across the street), kerb (the way to its kerb: -1 by the
 * tower, 1 across the street), at (where along it, by the tower's middle), span (its stretch between junctions) }.
 */
function kerbsOf([x0, y0, x1, y1]) {
  const [ry, rx] = [streetPast(y1), streetPast(x1)];
  const [ax, ay] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const front = { dir: 'W', lane: ry + 0.5, kerb: -1, at: ax, span: stretchOf(ax), far: ry - y1 };
  const side = { dir: 'S', lane: rx + 0.5, kerb: -1, at: ay, span: stretchOf(ay), far: rx - x1 };
  const near = (front.far <= side.far ? [front, side] : [side, front]).map(({ far, ...k }) => k);
  return [...near, ...near.map((k) => ({ ...k, dir: k.dir === 'W' ? 'E' : 'N', lane: k.lane + 1, kerb: 1 }))];
}

/**
 * Where along one of kerbs (kerbsOf) a vehicle half long parks: as near its tower's middle as it can, clear of what's
 * taken there (takenOn(dir, lane): [[from, to]] along it: the others parked, the stops, the crossings) and of the ends
 * of the stretch; on the first of them with room (the nearer street, then the other, then across them). { dir, lane,
 * kerb, at }; with no room on any, by the tower all the same.
 */
function spotFor(kerbs, half, takenOn) {
  const ends = (k) => [k.span[0] + CLEAR + half, k.span[1] - CLEAR - half];
  for (const k of kerbs) {
    const [lo, hi] = ends(k);
    const taken = takenOn(k.dir, k.lane);
    const free = (a) => a >= lo - 1e-9 && a <= hi + 1e-9 && taken.every(([u, v]) => a + half + ROOM <= u + 1e-9 || a - half - ROOM >= v - 1e-9);
    const want = clamp(k.at, lo, hi);
    const tries = [want, ...taken.flatMap(([u, v]) => [u - ROOM - half, v + ROOM + half])].filter(free);
    if (!tries.length) continue;
    tries.sort((p, q) => Math.abs(p - want) - Math.abs(q - want) || p - q);
    return { dir: k.dir, lane: k.lane, kerb: k.kerb, at: tries[0] };
  }
  const k = kerbs[0];
  return { dir: k.dir, lane: k.lane, kerb: k.kerb, at: clamp(k.at, ...ends(k)) };
}

export { ROOM, CLEAR, streetPast, stretchOf, kerbsOf, spotFor };
