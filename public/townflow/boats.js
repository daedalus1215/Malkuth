// Town flow's boats on the river (spec §2.3): how many there are with the agents at work, each coming in at the back
// edge, keeping to its side down the river, turning round at the buoys short of the falls and going back up and away;
// the next a while later. What a boat looks like (dress) and its drawing are the sheet's. Moved from City's boats.js,
// unchanged, and their stepping out of the draw call into advanceBoats.
import { hash2, clamp } from '../draw.js';
import { centreAt, slopeAt } from './river.js';
import { onWear } from './wear.js';

const SPEED = 0.45;  // squares a second, along it
const LANE = 0.27;   // how far off its middle each keeps: going down it to the west (−x), up it to the east
const MOST = 8;
const TURN = 0.55;   // how fast one turns round at the buoys: of the speed it goes at
const SHORT = 3.5;   // how far short of the front edge it turns (the buoys are at 1.5)
const GAP = [6, 14]; // seconds from one coming in to the next, at least and at most

/** How many boats there should be, with busy agents at work. */
const boatsFor = (busy) => clamp(1 + Math.floor(busy / 2), 1, MOST);

/** @type {{ list: any[], n: number, wait: number, started: boolean }} */
const BOATS = { list: [], n: 0, wait: 0, started: false };

/** Boat number n, at y along the river, heading down it (dir 1) or up (−1); dress: the sheet's, its look added. */
const boatAt = (n, y, dir, dress = (bt) => bt) => dress({ n, y, dir, turn: null });

/** Where boat b is and which way it's heading: { cx, cy, ux, uy } (the train's frame for a car: train.js obox). */
function placeOf(b, turnAt) {
  if (b.turn != null) { // (round a half circle, from its lane down to the other one up)
    const c = centreAt(turnAt);
    const th = b.turn;
    return { cx: c - LANE * Math.cos(th), cy: turnAt + LANE * Math.sin(th), ux: Math.sin(th), uy: Math.cos(th) };
  }
  const s = slopeAt(b.y);
  const m = Math.hypot(s, 1);
  return { cx: centreAt(b.y) - b.dir * LANE, cy: b.y, ux: (s * b.dir) / m, uy: b.dir / m };
}

/**
 * The boats (state) on dt seconds, on the river in map b, with busy agents at work: each on along it; one turning
 * round, on round; one gone off the back edge leaves (or, wanted still, the next comes in a while later). The first
 * time, as many as there should be about it already, either way. Each new one dressed by the sheet (dress).
 */
function stepBoats(state, dt, b, busy, dress) {
  if (!b) return state;
  const want = boatsFor(busy);
  const [y0, turnAt] = [b.minY - 0.8, b.maxY - SHORT];
  if (!state.started) { // (spread along it, down it and up it by turns, so none's on another)
    state.started = true;
    const span = turnAt - b.minY - 2;
    for (let i = 0; i < want; i++) state.list.push(boatAt(state.n++, b.minY + 1 + (span * (i + 0.3 + 0.4 * hash2(i, 911))) / want, i % 2 ? -1 : 1, dress));
  }
  for (let i = state.list.length - 1; i >= 0; i--) {
    const bt = state.list[i];
    if (bt.turn != null) {
      bt.turn += (dt * SPEED * TURN) / LANE;
      if (bt.turn >= Math.PI) { bt.turn = null; bt.dir = -1; bt.y = turnAt; }
      continue;
    }
    bt.y += (bt.dir * SPEED * dt) / Math.hypot(slopeAt(bt.y), 1);
    if (bt.dir > 0 && bt.y >= turnAt) { bt.y = turnAt; bt.turn = 0; }
    else if (bt.y > turnAt) bt.y = turnAt; // (the map shrank: it's past the buoys)
    if (bt.dir < 0 && bt.y < y0) state.list.splice(i, 1);
  }
  state.wait -= dt;
  if (state.list.length < want && state.wait <= 0) {
    state.list.push(boatAt(state.n++, y0, 1, dress));
    state.wait = GAP[0] + hash2(state.n, 77) * (GAP[1] - GAP[0]);
  }
  return state;
}

let lastT = null;
/** The boats on to time t (with busy agents at work, in map b), each new one dressed by the sheet: where they are now. */
function advanceBoats(t, b, busy, dress) {
  const dt = lastT == null ? 0 : clamp(t - lastT, 0, 0.25);
  lastT = t;
  return stepBoats(BOATS, dt, b, busy, dress);
}
const resetBoats = () => { BOATS.list = []; BOATS.n = 0; BOATS.wait = 0; BOATS.started = false; lastT = null; };

export { SPEED, LANE, MOST, SHORT, boatsFor, BOATS, boatAt, placeOf, stepBoats, advanceBoats, resetBoats };

onWear(resetBoats); // (worn again: the river empty, the first boats spread along it)
