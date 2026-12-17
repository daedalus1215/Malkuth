// Where each finished agent's tower stands, and the look it had: a session done with (lib/state.js rested: closed,
// put to rest, or asleep a week) leaves its tower standing, and the city builds up over the days. By its session key,
// so it stays put and as it was on every page, from day to day: kept on the server with the town (lib/towns.js:
// sites), and in the browser for a page that opens before the server's is in. Taken down (its panel's Take down), the
// server clears it. A session resumed goes back to its own tower, where it stands.
//
// Where it stands is from its block's corner (lot: the block's key), so a block moved takes its towers with it; one
// out on the lawns round it too, a whole number of the grid's cells away, so still off the streets.
import { isSite, siteOf, adoptSites, syncSites, keepSite, forgetSite, allSites, clearSites } from '../../../townflow/stores.js';

const FOOT = 1.8; // an agent's tower's footprint, in squares (each way)
// the agent's point (the world's e.gx, e.gy, its feet half a square on): its door, in front of the tower's middle
const AT = [FOOT / 2 - 0.5, FOOT + 0.25 - 0.5];
/** The squares agent e's tower takes on the map, from its point: [x0, y0, x1, y1]. */
const towerBox = (e) => { const [x, y] = [e.gx - AT[0], e.gy - AT[1]]; return [x, y, x + FOOT, y + FOOT]; };

// (the sites themselves are the town's, shared by every sheet: Town flow keeps them, public/townflow/stores.js)
/**
 * The squares each other block's finished towers take on the map ([x0, y0, x1, y1]), where their blocks are in plots:
 * all but lot's own (a block's own towers never keep it off its own corner).
 */
function siteBoxes(plots, lot = null) {
  const out = [];
  for (const [, s] of allSites()) {
    const p = s.lot !== lot && plots?.get?.(s.lot);
    if (!p) continue;
    const [x, y] = [p.ox + s.at[0], p.oy + s.at[1]];
    out.push([x, y, x + FOOT, y + FOOT]);
  }
  return out;
}

export { FOOT, AT, towerBox, isSite, siteOf, adoptSites, syncSites, keepSite, forgetSite, allSites, siteBoxes, clearSites };
