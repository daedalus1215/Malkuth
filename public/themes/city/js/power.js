// Power from the grid: what the pylons, substations, turbines and the nuclear plant you build carry, and which
// blocks it lights. A source feeds every block on the lines it's strung to:
//   the nuclear plant, always;
//   a wind turbine strung to a pylon (its short cable: infra.js), while its blades turn, which is while agents work;
//   a block zoned industrial with a power station on it (works.js: an agent's works), while that agent's at work.
// A block is on a line when a pylon on it stands within PYLON_REACH squares of the block's edge, or a substation
// within SUB_REACH; and a power station's block feeds every line it's on as well as itself. There's no limit to how
// many blocks a source can feed. A block that's powered gets more light after dark: more of its windows lit, its
// lobbies lit, floodlights up its crowns, and street lights along its kerbs (skyline.js, tower.js, block.js). One
// that isn't keeps the look it always had, so nobody's city gets darker for not building. The houses and the street
// lights everywhere else need no power, and the cables don't glow.
//
// Which blocks are lit is Town flow's (townflow/power.js); this is City's nouns for it and what a block's card says
// (what a pylon's, a substation's, a turbine's or the plant's says is with every piece's: does.js).
// It's worked out again only when something changes (what's built, the blocks, their zones, who's at work: hearPower
// keeps a key of it), not every frame.
import { REACH, grid } from './infra.js';
import { BUSY } from './palette.js';
import { PLOT, powerOf, keepSupply, hearPower as flowHear, resetPower, powerRuns, lotPower, powered } from '../../../townflow/power.js';

const PYLON_REACH = REACH; // (how near a block's edge a pylon powers it from)
const SUB_REACH = 8; // (and a substation)
const STATION = 'power'; // (the works that's a power station: works.js)
const REACHES = { pylon: PYLON_REACH, substation: SUB_REACH }; // (how near a block's edge each powers it from)
keepSupply(true, REACHES);

/**
 * What the world has each frame (city.js backdropKey): the grid's worked out again (Town flow's) only if the blocks,
 * who's at work, which agents are power stations on blocks zoned industrial (kindOf: an agent's look's kind,
 * skyline.js lookOf) or what's built (infra.js grid) has changed. Returns whether it was.
 */
const hearPower = (w, kindOf) => flowHear(w, grid(), (e) => kindOf?.(e) === STATION, BUSY);

const plural = (n, one, many = `${one}s`) => `${n === 1 ? 'one' : n} ${n === 1 ? one : many}`;
const nameOf = (s) => (s.kind === 'station' ? `${s.name || 'a block'}'s power station` : s.kind === 'nuclear' ? 'the nuclear plant' : 'a wind turbine');
/** Its sources, said: "the nuclear plant and two wind turbines". */
function sourcesSaid(feeds, self = null) {
  const parts = [];
  const nukes = feeds.filter((s) => s.kind === 'nuclear').length;
  if (nukes) parts.push(nukes === 1 ? 'the nuclear plant' : `${nukes} nuclear plants`);
  const winds = feeds.filter((s) => s.kind === 'turbine').length;
  if (winds) parts.push(winds === 1 ? 'a wind turbine' : `${plural(winds, 'wind turbine')}`);
  for (const s of feeds.filter((x) => x.kind === 'station')) parts.push(s.id === self ? 'its own power station' : nameOf(s));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || '';
}
/**
 * What block key's card says of its power (the Power row): on the grid and lit, what feeds it; on it but dark now (its
 * wind's still, its power station's agent isn't at work), and when it'll light; or how to put it on the grid.
 */
function powerSays(key) {
  const P = lotPower(key);
  if (!P.on) return { on: false, live: false, says: `Off the grid: a pylon within ${PYLON_REACH} squares of its edge, or a substation within ${SUB_REACH}, on a line to a power source, lights it up after dark` };
  const from = sourcesSaid(P.feeds, key);
  if (!P.via.length) { // (no line to it: its own power station's all it has)
    return P.live ? { on: true, live: true, says: 'Lit by its own power station' }
      : { on: true, live: false, says: 'Dark now: its own power station runs while its agent works' };
  }
  if (P.live) return { on: true, live: true, says: `On the grid: fed by ${from}` };
  const when = [P.feeds.some((s) => s.kind === 'turbine') ? 'its turbines turn while agents work' : '', P.feeds.some((s) => s.kind === 'station') ? 'a power station runs while its agent works' : ''].filter(Boolean).join('; ');
  return { on: true, live: false, says: `On the grid, but dark now: fed by ${from} (${when})` };
}
export { REACHES, PLOT, PYLON_REACH, SUB_REACH, STATION, powerOf, hearPower, resetPower, powerRuns, lotPower, powered, powerSays, sourcesSaid };
