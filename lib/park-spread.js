// The park's rides that stand where they were put (towns.rides: a chat's session key -> its ride's top corner, in
// tiles), spread out once to the park's bigger plots (public/themes/park/js/placement.js: takes, 7 x 7 from 5 x 5).
// Rides put down under the old plots could stand 2 tiles apart, their stalls overlapping. Each clump of them opens out
// round its own middle, so neighbours keep where they are to each other, and then each is nudged to the nearest spot
// clear of the rest, the square and what you've built. Rides that were already clear stay where they are.
// Done once: towns.parkSpread says so.

export const SPREAD_VERSION = 1;

// (as placement.js has them: a ride's ground from its top corner, and the square in the middle of the map)
const takes = ([x, y]) => [x - 2, y - 2, x + 5, y + 5];
const SQUARE = [-4, -4, 5, 5];
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const OLD = ([x, y]) => [x - 1, y - 1, x + 4, y + 4]; // (the old plot's ground)
const SCALE = 3; // (how far a clump opens: rides 2 to 3 apart end 6 to 9 apart, near the new 8)

/** A built item's ground ({ kind, at }): a ride you built takes a ride's, anything else a 2 x 2 (none: its spot). */
function itemBox(it, isRide) {
  const [x, y] = it.at;
  return isRide(it.kind) ? takes(it.at) : [x, y, x + 2, y + 2];
}

/**
 * rides ({ key: [x, y] }) spread out: { rides, moved } (moved: how many changed). items: what's built (park.items'
 * values), kept clear of; isRide(kind): whether a built item is a ride.
 */
export function spreadRides(rides, items = [], isRide = () => false) {
  const keys = Object.keys(rides).filter((k) => Array.isArray(rides[k]) && rides[k].length === 2).sort();
  const at = (k) => rides[k];
  // clumps: rides whose old grounds touch, or nearly (a tile apart)
  const up = new Map(keys.map((k) => [k, k]));
  const find = (k) => (up.get(k) === k ? k : (up.set(k, find(up.get(k))), up.get(k)));
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const [a, b] = [OLD(at(keys[i])), OLD(at(keys[j]))];
      if (overlaps([a[0] - 1, a[1] - 1, a[2] + 1, a[3] + 1], b)) up.set(find(keys[i]), find(keys[j]));
    }
  }
  const clumps = new Map();
  for (const k of keys) (clumps.get(find(k)) || clumps.set(find(k), []).get(find(k))).push(k);

  const fixed = [SQUARE, ...items.filter((it) => Array.isArray(it?.at)).map((it) => itemBox(it, isRide))];
  const placed = [];
  const clear = (p) => { const b = takes(p); return !fixed.some((f) => overlaps(b, f)) && !placed.some((q) => overlaps(b, q)); };
  const out = {};
  let moved = 0;
  // the clumps biggest first (they need the most room), each from its middle out; a ride on its own is a clump of one
  const order = [...clumps.values()].sort((a, b) => b.length - a.length || (a[0] < b[0] ? -1 : 1));
  for (const clump of order) {
    const mx = clump.reduce((s, k) => s + at(k)[0], 0) / clump.length;
    const my = clump.reduce((s, k) => s + at(k)[1], 0) / clump.length;
    const want = (k) => (clump.length === 1 ? at(k) : [Math.round(mx + (at(k)[0] - mx) * SCALE), Math.round(my + (at(k)[1] - my) * SCALE)]);
    const byMiddle = [...clump].sort((a, b) => Math.hypot(at(a)[0] - mx, at(a)[1] - my) - Math.hypot(at(b)[0] - mx, at(b)[1] - my) || (a < b ? -1 : 1));
    for (const k of byMiddle) {
      const [wx, wy] = want(k);
      let spot = null;
      for (let r = 0; r <= 40 && !spot; r++) { // (the nearest clear spot, ring by ring out from where it wants to be)
        for (let dx = -r; dx <= r && !spot; dx++) {
          for (const dy of r === 0 ? [0] : Math.abs(dx) === r ? range(-r, r) : [-r, r]) {
            if (clear([wx + dx, wy + dy])) { spot = [wx + dx, wy + dy]; break; }
          }
        }
      }
      spot ||= [wx, wy];
      placed.push(takes(spot));
      out[k] = spot;
      if (spot[0] !== at(k)[0] || spot[1] !== at(k)[1]) moved++;
    }
  }
  for (const k of Object.keys(rides)) if (!(k in out)) out[k] = rides[k]; // (anything not a corner: as it was)
  return { rides: out, moved };
}
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** towns with its park's rides spread out, once (towns.parkSpread marks it done); the same towns if already done. */
export function spreadTownsOnce(towns, isRide) {
  if (!towns || (towns.parkSpread || 0) >= SPREAD_VERSION) return towns;
  const { rides } = spreadRides(towns.rides || {}, Object.values(towns.park?.items || {}), isRide);
  return { ...towns, rides, parkSpread: SPREAD_VERSION };
}
