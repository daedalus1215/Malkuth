// What each piece you build in the city does: one line for every kind in the Build menu, said on its card and as
// its Build menu button's hint (Town flow's does.js: City's are the flow's defaults, so another sheet's piece with no
// line of its own says its City piece's). A line is a sentence; one that shows something now also says what (now: the
// card's live line, from the facts build.js hands it: live). A piece that's only for looks says so (LOOKS).
//
// live: busy() and done() (how many agents are at work, and finished: Town flow's town pulse); seated(id) (who's sat
// at café id: [{ seat }]); board() (the agents on a station's board: [{ vs }]); stop(id) (its place among the stops
// buses or lorries call at, 0 first; -1: it faces no street); loading(id) (a lorry's loading at yard id); links(id)
// (how many it's strung to); line(id) (the power line it's on: { live, feeds, lots, linked }); fed(id) (how many blocks
// source id powers); train(id) ({ line, train }: the railway line a square of track is on, and its train).
// The stop and yard lines take a sheet's words (stopSays, yardSays: a kago or a cart keeps the bus's rules), so a
// sheet whose pieces keep City's rules says them in its own nouns.
import { LOOKS } from '../../../townflow/does.js';
import { REACH } from './infra.js';
import { PYLON_REACH, SUB_REACH, sourcesSaid } from './power.js';
import { MIN_TRAIN } from './rail.js';
import { GAP } from './train.js';
import { SEATS } from './cafe.js';
import { MOST_BUSES } from './traffic.js';

const TABLES = 4; // (a café's seats at its tables: the rest are in its window, cafe.js)
const plural = (n, one, many = `${one}s`) => `${n === 1 ? 'one' : n} ${n === 1 ? one : many}`;
const working = (n) => (n ? `${n} agent${n === 1 ? '' : 's'} at work` : 'no agents at work');
const blocks = (n) => plural(n, 'block');
const lines = (n) => `${n} line${n === 1 ? '' : 's'}`;

// what calls at a stop or a yard, in a sheet's words: City's buses and lorries (another sheet's kago, carts or packhorse
// trains keep City's rules: its stops, MOST_BUSES of them, and its yards' calls)
const BUSES = { one: 'bus', many: 'buses', places: 'stops and stations' };
const LORRIES = { many: 'lorries', loading: 'a lorry is loading at it' };
/** A bus stop's or a station's (or a sheet's for them, in its words w): whether what calls at stops comes to it. */
const stopSays = (w = BUSES) => (id, live) => {
  const at = live.stop(id);
  if (at < 0) return `it faces no street, so no ${w.one} stops: turn it to one`;
  return at < MOST_BUSES ? null : `no ${w.one} for it: ${w.many} run to ${MOST_BUSES} ${w.places} at most`;
};
const busSays = stopSays();
/** A container yard's (or a sheet's for it, in its words w): what calls at it, now. */
const yardSays = (w = LORRIES) => (id, live) => {
  if (live.stop(id) < 0) return `it faces no street, so no ${w.many} call: turn it to one`;
  if (live.loading(id)) return w.loading;
  return live.busy() ? `${w.many} call more often now: ${working(live.busy())}` : `${w.many} call now and then: no agents at work`;
};
/** What a pylon or a substation carries, on the grid now. */
function lineSays(kind, id, live) {
  const L = live.line(id);
  if (!L?.feeds.length) return 'no power on its line: string it to a power source';
  const n = L.lots.length;
  const reach = kind === 'pylon' ? `a pylon on it within ${PYLON_REACH} squares of a block's edge` : `a substation on it within ${SUB_REACH} squares of a block's edge`;
  return `${L.live ? 'live' : 'dead now'}, from ${sourcesSaid(L.feeds)}: ${n ? `its line powers ${blocks(n)}` : `${reach} powers that block`}`;
}
const join = (...parts) => parts.filter(Boolean).join(' · ') || null;

// each kind in City's Build menu: what it does, and what it shows now
const DOES = {
  busstop: {
    does: 'A bus comes along the street it faces and pulls in here for a few seconds, then the next a little later.',
    now: busSays,
  },
  shop: LOOKS,
  cafe: {
    does: `A figure sits in it for each agent at work, up to ${SEATS} (${TABLES} at its tables, ${SEATS - TABLES} in its window), and gets up and goes when its agent stops.`,
    now: (id, live) => {
      const sat = live.seated(id);
      const out = sat.filter((s) => s.seat < TABLES).length;
      const inside = sat.length - out;
      if (!sat.length) return 'nobody at its tables now';
      return `${out} at its tables${inside ? ` and ${inside} in its window` : ''}: one for each agent at work`;
    },
  },
  pocket: LOOKS,
  fountain: LOOKS,
  bridge: LOOKS,
  mast: LOOKS,
  station: {
    does: 'Its departures board lists your agents, those that need you first, then those at work (zoom in to read it); and buses stop at it, as at a bus stop.',
    now: (id, live) => {
      const list = live.board();
      const needs = list.filter((a) => a.vs === 'blocked').length;
      return join(`${plural(list.length, 'agent')} on its board${needs ? `, ${needs} needing you` : ''}`, busSays(id, live));
    },
  },
  stadium: {
    does: 'Its scoreboard shows the agents at work against those finished, and its crowd cheers when an agent finishes or a block earns a landmark.',
    now: (id, live) => `${live.busy()} at work, ${live.done()} finished`,
  },
  watertower: { does: LOOKS, now: () => 'turn it for its band in the next colour' },
  gasholder: {
    does: 'Its bell rises as more agents are at work and settles as they stop.',
    now: (id, live) => `${working(live.busy())} now`,
  },
  yard: {
    does: 'Lorries call from the street it faces and are loaded with a container off its stacks, more often while agents are at work.',
    now: yardSays(),
  },
  track: {
    does: `Lay a line of ${MIN_TRAIN} squares or more and a goods train runs on it, more often and with more wagons while agents are at work; a line across a street gets a level crossing.`,
    now: (id, live) => {
      const { line, train: T } = live.train(id);
      if (!line) return '';
      const n = line.squares.length;
      const x = line.crossings.length;
      const crossings = x ? ` · ${x} level crossing${x === 1 ? '' : 's'}` : '';
      if (n < MIN_TRAIN) return `a line of ${n}: lay ${MIN_TRAIN - n} more for a goods train${crossings}`;
      const often = `every ${GAP[0]} s, ${GAP[1]} s while agents work`;
      if (!T) return `a goods train runs on it ${often}${crossings}`;
      const now = T.running ? `its goods train is running, ${T.wagons} wagon${T.wagons === 1 ? '' : 's'}`
        : `its goods train is due in ${T.due} s${line.loop ? '' : `, ${T.wagons} wagons (two, and one for each agent at work)`}`;
      return `${now} · ${line.loop ? 'once round the loop ' : 'end to end '}${often}${crossings}`;
    },
  },
  pylon: {
    does: `Carries power: pylons within ${REACH} squares string themselves together, and a block within ${PYLON_REACH} squares of one, on a line to a nuclear plant, a turning turbine or a working power station, lights up after dark.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `strung to ${n === 1 ? 'one neighbour' : `${n} neighbours`}` : `nothing to string to: put another pylon, a substation or a plant within ${REACH} squares`,
        lineSays('pylon', id, live));
    },
  },
  turbine: {
    does: `A power source while its blades turn, which they do while agents are at work, faster the more there are; a pylon within ${REACH} squares takes its power.`,
    now: (id, live) => {
      const L = live.line(id);
      const n = live.fed(id);
      const grid = !L?.linked ? `off the grid: a pylon within ${REACH} squares takes its power`
        : n ? `on the grid: powers ${blocks(n)} while its blades turn` : 'on the grid, but its line reaches no block';
      return join(live.busy() ? `turning: ${working(live.busy())}` : 'still: no agents at work', grid);
    },
  },
  site: {
    does: 'Its crane and digger are busy while any agent is at work, and still while none is.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
  substation: {
    does: `Pylons within ${REACH} squares bring their lines in, and a block within ${SUB_REACH} squares of it, on a line to a power source, lights up after dark.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `${lines(n)} in` : `no line in: put a pylon within ${REACH} squares of it`, lineSays('substation', id, live));
    },
  },
  nuclear: {
    does: `Always a power source: pylons within ${REACH} squares carry its power to the blocks, and its cooling towers steam the harder the more agents are at work.`,
    now: (id, live) => {
      const n = live.links(id);
      const fed = live.fed(id);
      return join(`its towers steam ${live.busy() ? 'harder' : 'lightly'}: ${working(live.busy())}`, n ? `${lines(n)} out` : '',
        fed ? `powers ${blocks(fed)}` : `powers no blocks yet: string pylons from it to within ${PYLON_REACH} squares of one`);
    },
  },
};

export { DOES, stopSays, yardSays, plural, working, join };
