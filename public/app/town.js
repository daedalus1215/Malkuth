// Empty lots, the town kept on the server (lib/towns.js), and building where you want.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { postJson } from '../panel.js';
import { world, rideTheme, itemThemes } from '../app.js';
import { adoptTown, syncTown } from '../townflow/index.js';
import { toast } from './panels.js';
import { renderTickets } from './parkitems.js';

function postTowns(body) {
  postJson('/api/towns', body).catch(() => {}); // (unreachable: the browser's copy stands, and goes on the next change)
}
let townsHeard = false;
/** The town as the server has it: taken in (each lot newer than this page's), and this page's own changes sent from then on. */
function onTowns(doc) {
  rideTheme?.adoptRides(doc?.rides || {}, doc?.kinds || {});
  for (const t of itemThemes) t.adoptItems(doc?.[t.builtIn || 'park'], doc); // (what you've built in the park)
  // (Town flow's: what's built under it, each sheet's looks, where each finished one's building stands, and what each
  // block's zoned for)
  if (adoptTown(doc)) world.wake?.();
  renderTickets();
  world.setRally(doc?.rally || {});
  world.setSlots(doc?.slots || {});
  world.setMotes?.(doc?.motes || {}); // (where each chat's mote was put, on Matter)
  world.layout({ refit: false }); // (where the lots and what's built now stand)
  if (!townsHeard) {
    townsHeard = true;
    rideTheme?.syncRides(postTowns, doc?.rides || {}, doc?.kinds || {});
    for (const t of itemThemes) t.syncItems(postTowns);
    syncTown(postTowns, doc);
  }
}

/** Starts placing a building site for agent id, as the game's Build: a ghost follows the pointer. Again: done. */
function startBuild(id) {
  const was = world.placing;
  world.cancelPlacing();
  if (was) return;
  const why = world.startPlacing(id);
  // (a theme with its own way of putting things down says how: the park's rides)
  toast(why || getTheme().placeHint || 'Click the ground to build there · Shift-click for more sites · Esc to cancel', !!why);
}

export { postTowns, onTowns, startBuild };
