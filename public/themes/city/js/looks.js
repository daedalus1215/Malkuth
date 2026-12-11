// The look you've chosen for an agent's tower (Change look and Change crown, in its panel): its kind, its crown, or
// both, by its session key, so it's the same tower when the agent's restarted or resumed, and on every page. Kept by
// Town flow's stores under City's sheet (public/townflow/stores.js: looks are kept per sheet), on the server with the
// town (lib/towns.js: looks). What isn't chosen goes by the tower's place on its block, as before (skyline.js: lookOf).
import { CITY, chosenLook as chosen, adoptLooks as adopt, syncLooks as sync, chooseLook as choose } from '../../../townflow/stores.js';

/** The look chosen for the tower of the chat with this session key, if any: { kind, crown }, either or both. */
const chosenLook = (key) => chosen(CITY, key);
/** Takes the server's looks (all of them, every page's word) in place of mine; the first time, keeps any only this browser has. */
const adoptLooks = (looks) => adopt(CITY, looks);
/** From now on, each look chosen goes to sink; any only this browser has go now. */
const syncLooks = (sink, looks) => sync(CITY, sink, looks);
/** The look for key's tower from now on ({ kind, crown }, either or both; empty or null: the block's again), kept and sent. */
const chooseLook = (key, look) => choose(CITY, key, look);

export { chosenLook, adoptLooks, syncLooks, chooseLook };
