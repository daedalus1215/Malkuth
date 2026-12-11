// What each piece you build in Edo and in Sengoku does (docs/specs/japan-theme.md §5.5): one line for every piece
// in each era's Build menu, and for the other era's own piece as it's drawn here (Town flow's does.js). Each keeps its
// City piece's rules, so where one shows something now it reads the same facts as City's (live: City's does.js says
// what they are), said in the era's words: a kago where City has a bus, carts or packhorse trains where it has lorries,
// a ward where it has a block, water where it has power. A line left out says its City piece's, as City's; the live
// line falls back to City's the same way (the stadium's score, the gasholder's and the site's agents at work).
// A piece whose drawing doesn't change with the work says so (LOOKS). The bathhouse's chimney steams and the Noh actor
// dances while agents work (spec §5.5: build.js), so theirs say what they show now.
import { LOOKS } from '../../townflow/does.js';
import { stopSays, yardSays, plural, working, join } from '../city/js/does.js';
import { REACH } from '../city/js/infra.js';
import { PYLON_REACH, SUB_REACH } from '../city/js/power.js';

const BENCH = 4; // (the figures a teahouse seats on its bench: build.js draws no more)
const wards = (n) => plural(n, 'ward');
const mains = (n) => `${n} main${n === 1 ? '' : 's'}`;

/** A teahouse's: who's on its bench now, one for each agent at work, BENCH at most. */
function benchSays(id, live) {
  const n = Math.min(BENCH, live.seated(id).length);
  return n ? `${n} on its bench: one for each agent at work, ${BENCH} at most` : 'nobody on its bench now';
}
/** A tag board's (the post-station office's, the inn's): the agents on it, and those waiting on you (needs: its word). */
const boardSays = (needs) => (id, live) => {
  const list = live.board();
  const n = list.filter((a) => a.vs === 'blocked').length;
  return `${plural(list.length, 'agent')} on its tag board${n ? `, ${n} ${needs}` : ''}`;
};

// Edo's aqueduct: City's power grid, its pylons well-heads, its plants water sources; a ward on it gets a well at its
// door (japan.js), whether the water's running now or not, so these lines say only what reaches it.
/** The sources on a line, said: "the water gate and two well-sweeps". */
function sourcesSaid(feeds) {
  const parts = [];
  const gates = feeds.filter((s) => s.kind === 'nuclear').length;
  if (gates) parts.push(gates === 1 ? 'the water gate' : `${gates} water gates`);
  const sweeps = feeds.filter((s) => s.kind === 'turbine').length;
  if (sweeps) parts.push(plural(sweeps, 'well-sweep'));
  const works = feeds.filter((s) => s.kind === 'station').length;
  if (works) parts.push(plural(works, "ward's works", "wards' works"));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || '';
}
/** What a well-head or a water chamber carries, on the mains now. */
function mainsSays(kind, id, live) {
  const L = live.line(id);
  if (!L?.feeds.length) return 'no water on its main: join it to a water source';
  const n = L.lots.length;
  const reach = kind === 'wellhead' ? `a well-head on it within ${PYLON_REACH} squares of a ward's edge` : `a water chamber on it within ${SUB_REACH} squares of a ward's edge`;
  return `from ${sourcesSaid(L.feeds)}: ${n ? `its main waters ${wards(n)}` : `${reach} gives that ward a well`}`;
}

/** The lines both eras say alike: the teahouse, the rice store, the bathhouse and the Noh stage. */
const BOTH = {
  teahouse: {
    does: `A figure sits on its bench for each agent at work, up to ${BENCH}, and gets up and goes when its agent stops.`,
    now: benchSays,
  },
  ricestore: 'Its bales pile higher as more agents are at work, and come down as they stop.',
  bathhouse: {
    does: 'Its chimney steams while agents are at work, thicker and higher the more there are, and goes quiet when they stop.',
    now: (id, live) => (live.busy() ? `steaming: ${working(live.busy())}` : 'no steam: no agents at work'),
  },
  noh: {
    does: 'Its masked actor dances while agents are at work, and stands still when none are.',
    now: (id, live) => (live.busy() ? `dancing: ${working(live.busy())}` : 'standing still: no agents at work'),
  },
};
const KAGO = { one: 'kago', many: 'kago' };

const EDO_KAGO = { ...KAGO, places: 'kago stands and post-station offices' };
const EDO = {
  kagostand: {
    does: 'A kago comes along the street it faces and its bearers set it down here for a few seconds, then the next a little later.',
    now: stopSays(EDO_KAGO),
  },
  soba: LOOKS,
  chaya: BOTH.teahouse,
  garden: LOOKS,
  inari: LOOKS,
  bathhouse: BOTH.bathhouse,
  taikobashi: LOOKS,
  hinomi: LOOKS,
  toiyaba: {
    does: 'Its tag board lists your agents, those calling for you first, then those at work (zoom in to read it); and the kago stops at it, as at a kago stand.',
    now: (id, live) => join(boardSays('calling for you')(id, live), stopSays(EDO_KAGO)(id, live)),
  },
  sumo: 'Its crowd in the stands rises and cheers when an agent finishes or a ward earns a landmark.', // (what it shows now: City's stadium's score)
  buckets: { does: LOOKS, now: () => 'turn it for its buckets in the next colour' },
  ricestore: BOTH.ricestore,
  carters: {
    does: 'Hand carts and ox carts call from the street it faces to load, more often while agents are at work.',
    now: yardSays({ many: 'carts', loading: 'a cart is loading at it' }),
  },
  raising: {
    does: 'Its frame rises and its carpenters haul beams while agents are at work, and one stands by while none is.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
  wellhead: {
    does: `Carries water: well-heads within ${REACH} squares are joined by wooden mains, and a ward within ${PYLON_REACH} squares of one, on a main from the water gate or a well-sweep, gets a well at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `joined to ${n === 1 ? 'one neighbour' : `${n} neighbours`}` : `nothing to join: put another well-head, a water chamber or the water gate within ${REACH} squares`,
        mainsSays('wellhead', id, live));
    },
  },
  wellsweep: {
    does: `A water source: a well-head within ${REACH} squares takes its water to the mains, and its pole dips while agents are at work, deeper the more there are.`,
    now: (id, live) => {
      const L = live.line(id);
      const n = live.fed(id);
      const main = !L?.linked ? `off the mains: a well-head within ${REACH} squares takes its water`
        : n ? `on the mains: waters ${wards(n)}` : 'on the mains, but its main reaches no ward';
      return join(live.busy() ? `dipping: ${working(live.busy())}` : 'still: no agents at work', main);
    },
  },
  chamber: {
    does: `Well-heads within ${REACH} squares bring their mains in, and a ward within ${SUB_REACH} squares of it, on a main from a water source, gets a well at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `${mains(n)} in` : `no main in: put a well-head within ${REACH} squares of it`, mainsSays('chamber', id, live));
    },
  },
  watergate: {
    does: `Always a water source: well-heads within ${REACH} squares carry its water to the wards, and its spray rises higher the more agents are at work.`,
    now: (id, live) => {
      const n = live.links(id);
      const fed = live.fed(id);
      return join(`its spray ${live.busy() ? 'high' : 'low'}: ${working(live.busy())}`, n ? `${mains(n)} out` : '',
        fed ? `waters ${wards(fed)}` : `waters no wards yet: run well-heads from it to within ${PYLON_REACH} squares of one`);
    },
  },
  noh: BOTH.noh, // (Sengoku's own, as Edo draws it)
};

const SENGOKU_KAGO = { ...KAGO, places: 'kago stands and inns' };
const SENGOKU = {
  kagostand: {
    does: 'A plain-board kago comes along the street it faces and its bearers set it down here for a few seconds, then the next a little later.',
    now: stopSays(SENGOKU_KAGO),
  },
  mochi: LOOKS,
  teahouse: BOTH.teahouse,
  rockgarden: LOOKS,
  hachiman: LOOKS,
  plankbridge: LOOKS,
  drumtower: LOOKS,
  noh: BOTH.noh,
  inn: {
    does: "Its guests' tag board lists your agents, those awaiting orders first, then those in the field (zoom in to read it); and the kago stops at it, as at a kago stand.",
    now: (id, live) => join(boardSays('awaiting orders')(id, live), stopSays(SENGOKU_KAGO)(id, live)),
  },
  sumo: 'Its crowd on the earth banks rises and cheers when an agent finishes or a ward earns a landmark.', // (what it shows now: City's stadium's score)
  poles: { does: LOOKS, now: () => 'turn it for its cloth in the next colour' },
  ricestore: BOTH.ricestore,
  forwarders: {
    does: 'Packhorse trains call from the street it faces to load, more often while agents are at work.',
    now: yardSays({ many: 'packhorse trains', loading: 'a packhorse train is loading at it' }),
  },
  stonewall: {
    does: 'Its gang sledges a great stone to the wall while agents are at work, and one stands by while none is.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
  bathhouse: BOTH.bathhouse, // (Edo's own, as Sengoku draws it)
};

const DOES = { edo: EDO, sengoku: SENGOKU };

export { DOES };
