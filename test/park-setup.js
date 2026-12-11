// What the park's tests set and read beyond what its modules export as they are: a few steps that go together (the
// ground laid again, the map's edges moved and the railway with them, the gate or the train cleared away), and the
// state as it is now. (No tests in here: node --test runs it, as everything under test/, and finds none.)
import { setGround as layGround, setGroundGen, GROUND_GEN,
  setBounds as moveBounds } from '../public/themes/park/js/map.js';
import { setNow } from '../public/themes/park/js/tick.js';
import { setRail, setTrain, TRAIN } from '../public/themes/park/js/railway.js';
import { setWall as setWallClock } from '../public/themes/park/js/items.js';
import { setGate, setGateT } from '../public/themes/park/js/gate.js';
import { TRAVEL } from '../public/themes/park/js/visitors.js';
import { SEASON } from '../public/themes/park/js/seasons.js';
import { RAIN } from '../public/themes/park/js/rain.js';
import { DAYLIGHT } from '../public/themes/park/js/night.js';

/** The world's clock, as tick has it (NOW), at t. */
export const setClock = (t) => setNow(t);
/** The ground's squares (the world's tiles), laid again: what's paved is worked out afresh. */
export const setGround = (tiles) => { layGround(tiles); setGroundGen(GROUND_GEN + 1); };
/** The map's edges (b; null for none), and the railway's line round them, laid again. */
export const setBounds = (b) => { moveBounds(b); setRail(null); };
/** The wall clock, stood still at t (ms), or going again (null). */
export const setWall = (t) => setWallClock(t == null ? () => Date.now() : () => t);
/** No gate laid, and no one on the way in or out through it. */
export const resetGate = () => { setGate(null); setGateT(null); TRAVEL.length = 0; };
/** No train on the line. */
export const resetTrain = () => setTrain(null);
/** The season, the weather, the daylight and the train, as they are now. */
export const season = () => SEASON;
export const rain = () => RAIN;
export const daylight = () => DAYLIGHT;
export const train = () => TRAIN;
