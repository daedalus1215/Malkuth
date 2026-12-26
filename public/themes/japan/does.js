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
import { lotPower } from '../../townflow/power.js';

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
  gyunabe: {
    does: 'Its garden teahouse steams and welcomes guests while agents are at work, and goes quiet when they stop.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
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

// ---------- Meiji's electric grid, narrow-gauge railway and bunmei kaika pieces (M24–M27, M45–M46) ----------

function electricSourcesSaid(feeds, self = null) {
  const parts = [];
  const coal = feeds.filter((s) => s.kind === 'nuclear').length;
  if (coal) parts.push(coal === 1 ? 'the coal power station' : `${coal} coal power stations`);
  const arcs = feeds.filter((s) => s.kind === 'turbine').length;
  if (arcs) parts.push(plural(arcs, 'arc lamp tower'));
  for (const s of feeds.filter((x) => x.kind === 'station')) {
    parts.push(s.id === self ? 'its own mill dynamo' : `${s.name || 'a ward'}'s mill dynamo`);
  }
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || '';
}

function wireSays(kind, id, live) {
  const L = live.line(id);
  if (!L?.feeds.length) return 'no current on its wires: join it to a coal power station or an arc lamp tower';
  const n = L.lots.length;
  const reach = kind === 'electricpole'
    ? `an electric pole on it within ${PYLON_REACH} squares of a ward's edge`
    : `a brick transformer house on it within ${SUB_REACH} squares of a ward's edge`;
  return `from ${electricSourcesSaid(L.feeds)}: ${n ? `its wires light ${wards(n)}` : `${reach} gives that ward electric bulbs and an arc lamp`}`;
}

/** What a Meiji ward's card says of its electric light supply (M45). */
function powerSaysMeiji(key) {
  const P = lotPower(key);
  if (!P.on) {
    return {
      on: false, live: false,
      says: `Off the electric grid: an electric pole within ${PYLON_REACH} squares of its edge, or a brick transformer house within ${SUB_REACH}, on a line to a coal power station or arc lamp tower, lights electric bulbs in its windows and an arc lamp at its door`,
    };
  }
  const from = electricSourcesSaid(P.feeds, key);
  if (!P.via.length) {
    return P.live ? { on: true, live: true, says: 'Lit by its own mill dynamo' }
      : { on: true, live: false, says: 'Unlit now: its mill dynamo runs while its agent works' };
  }
  if (P.live) return { on: true, live: true, says: `On the electric grid: fed by ${from}` };
  return { on: true, live: false, says: `On the electric grid, but unlit now: fed by ${from} (arc lamp towers generate while agents work)` };
}

const MEIJI_OMNIBUS = { one: 'horse omnibus', many: 'horse omnibuses', places: 'omnibus stands and railway stations' };
const wires = (n) => `${n} line${n === 1 ? '' : 's'}`;

const MEIJI = {
  omnibusstand: {
    does: 'A two-horse omnibus comes along the macadam street it faces and pulls in here for a few seconds, then the next a little later.',
    now: stopSays(MEIJI_OMNIBUS),
  },
  kiosk: LOOKS,
  coffeehouse: {
    does: `A figure sits at its table for each agent at work, up to ${BENCH}, and gets up and goes when its agent stops.`,
    now: benchSays,
  },
  flowergarden: LOOKS,
  cranefountain: LOOKS,
  ironbridge: LOOKS,
  gyunabe: {
    does: 'Its beef-hotpot kitchen flue steams while agents are at work, thicker and higher the more there are, and goes quiet when they stop.',
    now: (id, live) => (live.busy() ? `steaming: ${working(live.busy())}` : 'no steam: no agents at work'),
  },
  firewatch: LOOKS,
  railstation: {
    does: 'Its departures board lists your agents, those calling for you first, then those at work (zoom in to read it); and the horse omnibus stops at it, as at an omnibus stand.',
    now: (id, live) => join(boardSays('calling for you')(id, live), stopSays(MEIJI_OMNIBUS)(id, live)),
  },
  kokugikan: 'Its crowd under the great dome rises and cheers when an agent finishes or a ward earns a landmark.',
  dyeworks: { does: LOOKS, now: () => 'turn it for its dyed cloth in the next aniline colour' },
  bricklayers: {
    does: 'Its red-brick walls rise in bamboo scaffolding and its masons work while agents are at work, and one stands by while none is.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
  gasholder: 'Its iron gas bell rises inside its red-brick guide piers as more agents are at work, and settles as they stop.',
  goodsyard: {
    does: 'Horse wagons call from the street it faces to load crates and bales, more often while agents are at work.',
    now: yardSays({ many: 'horse wagons', loading: 'a horse wagon is loading at it' }),
  },
  narrowgauge: {
    does: 'A 3′6″ narrow-gauge railway laid a square at a time across the lawns and over streets (with a keeper\'s hut and hand-lowered bar); a line of six squares or more runs a tank-engine goods train.',
    now: (id, live) => {
      const { line, train } = live.train(id);
      if (!line) return '';
      if (!train) return `${plural(line.squares.length, 'square')}: lay ${6 - line.squares.length} more for a tank-engine train`;
      const xing = line.crossings.length ? `, ${plural(line.crossings.length, 'level crossing')}` : '';
      return train.running
        ? `tank engine running with ${plural(train.wagons, 'wooden wagon')}${xing}`
        : `next tank engine in ${train.due}s (${plural(train.wagons, 'wooden wagon')})${xing}`;
    },
  },
  electricpole: {
    does: `Carries electric light: poles within ${REACH} squares string overhead copper wires together, and a ward within ${PYLON_REACH} squares of one, on a line from a coal power station or arc lamp tower, gets electric bulbs and an arc lamp at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(
        n ? `strung to ${n === 1 ? 'one neighbour' : `${n} neighbours`}` : `unstrung: put another electric pole, a transformer house or a coal power station within ${REACH} squares`,
        wireSays('electricpole', id, live),
      );
    },
  },
  arclamp: {
    does: `Shines brighter the more agents are at work, and feeds current into an electric pole within ${REACH} squares while agents work.`,
    now: (id, live) => {
      const L = live.line(id);
      const n = live.fed(id);
      const gridLine = !L?.linked ? `off the wires: an electric pole within ${REACH} squares takes its current`
        : n ? `on the wires: lights ${wards(n)}` : 'on the wires, but its line reaches no ward';
      return join(live.busy() ? `shining bright: ${working(live.busy())}` : 'dim: no agents at work', gridLine);
    },
  },
  transformer: {
    does: `Electric poles within ${REACH} squares bring overhead wires into its bushings, and a ward within ${SUB_REACH} squares of it, on a live line, gets electric bulbs in its windows and an arc lamp at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `${wires(n)} in` : `no wires in: put an electric pole within ${REACH} squares of it`, wireSays('transformer', id, live));
    },
  },
  coalplant: {
    does: `Always generates electric power: electric poles within ${REACH} squares carry its current to the wards, and its twin brick chimneys smoke harder the more agents are at work.`,
    now: (id, live) => {
      const n = live.links(id);
      const fed = live.fed(id);
      return join(
        `twin chimneys smoking ${live.busy() ? 'hard' : 'lightly'}: ${working(live.busy())}`,
        n ? `${wires(n)} out` : '',
        fed ? `lights ${wards(fed)}` : `lights no wards yet: string electric poles from it to within ${PYLON_REACH} squares of one`,
      );
    },
  },
  bathhouse: BOTH.bathhouse,
  noh: BOTH.noh,
};

const DOES = { edo: EDO, sengoku: SENGOKU, meiji: MEIJI };

export { DOES, powerSaysMeiji };
