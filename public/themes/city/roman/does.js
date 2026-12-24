// What each piece you build under Roman does (R25–R26, R42): its own words for City's rules, the aqueduct in water
// words, thermae steaming, the amphitheatre's crowd cheering.
import { LOOKS } from '../../../townflow/does.js';
import { stopSays, yardSays, plural, working, join } from '../js/does.js';
import { REACH } from '../js/infra.js';
import { PYLON_REACH, SUB_REACH } from '../js/power.js';

const BENCH = 4;
const insulae = (n) => `${n} insula${n === 1 ? '' : 'e'}`;
const channels = (n) => `${n} channel${n === 1 ? '' : 's'}`;
const RAEDA = { one: 'raeda', many: 'raedae', places: 'raeda halts and mansiones' };

function benchSays(id, live) {
  const n = Math.min(BENCH, live.seated(id).length);
  return n ? `${n} on its benches: one for each agent at work, ${BENCH} at most` : 'nobody on its benches now';
}
const boardSays = (needs) => (id, live) => {
  const list = live.board();
  const n = list.filter((a) => a.vs === 'blocked').length;
  return `${plural(list.length, 'agent')} on its album${n ? `, ${n} ${needs}` : ''}`;
};
function sourcesSaid(feeds) {
  const parts = [];
  const heads = feeds.filter((s) => s.kind === 'nuclear').length;
  if (heads) parts.push(heads === 1 ? 'the aqueduct head' : `${heads} aqueduct heads`);
  const fountains = feeds.filter((s) => s.kind === 'turbine').length;
  if (fountains) parts.push(plural(fountains, 'street fountain'));
  const works = feeds.filter((s) => s.kind === 'station').length;
  if (works) parts.push(plural(works, "insula's works", "insulae's works"));
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || '';
}
function mainsSays(kind, id, live) {
  const L = live.line(id);
  if (!L?.feeds.length) return 'no water on its channel: join it to a water source';
  const n = L.lots.length;
  const reach = kind === 'aqueduct' ? `an aqueduct arch on it within ${PYLON_REACH} squares of an insula's edge` : `a castellum on it within ${SUB_REACH} squares of an insula's edge`;
  return `from ${sourcesSaid(L.feeds)}: ${n ? `its channel waters ${insulae(n)}` : `${reach} gives that insula a fountain`}`;
}

const DOES = {
  raedahalt: {
    does: 'A raeda comes along the street it faces and pulls in here for a few seconds, then the next a little later.',
    now: stopSays(RAEDA),
  },
  thermopolium: LOOKS,
  caupona: { does: `A figure sits on its benches for each agent at work, up to ${BENCH}, and gets up and goes when its agent stops.`, now: benchSays },
  hortus: LOOKS,
  nymphaeum: LOOKS,
  stonebridge: LOOKS,
  signaltower: LOOKS,
  mansio: {
    does: 'Its album lists your agents, those summoning you first, then those at work (zoom in to read it); and the raeda stops at it, as at a raeda halt.',
    now: (id, live) => join(boardSays('summoning you')(id, live), stopSays(RAEDA)(id, live)),
  },
  amphitheatre: {
    does: 'Its crowd in the stands rises and cheers when an agent finishes or an insula earns a landmark. No combat is ever shown.',
    now: (id, live) => `${live.busy()} at work, ${live.done()} finished`,
  },
  thermae: {
    does: 'Its baths steam while agents are at work, thicker and higher the more there are, and go quiet when they stop.',
    now: (id, live) => (live.busy() ? `steaming: ${working(live.busy())}` : 'no steam: no agents at work'),
  },
  dyers: { does: LOOKS, now: () => 'turn it for its dye in the next colour' },
  granary: { does: 'Its grain heaps pile higher as more agents are at work, and come down as they stop.', now: (id, live) => `${working(live.busy())} now` },
  amphorayard: {
    does: 'Ox carts call from the street it faces and are loaded with amphorae off its stacks, more often while agents are at work.',
    now: yardSays({ many: 'ox carts', loading: 'an ox cart is loading at it' }),
  },
  builders: {
    does: 'Its treadwheel crane turns and lifts a column drum while agents are at work, and rests while none are.',
    now: (id, live) => (live.busy() ? `busy: ${working(live.busy())}` : 'quiet: no agents at work'),
  },
  aqueduct: {
    does: `Carries water: aqueduct arches within ${REACH} squares are joined by stone channels, and an insula within ${PYLON_REACH} squares of one, on a channel from the aqueduct head or a street fountain, gets a fountain at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `joined to ${n === 1 ? 'one neighbour' : `${n} neighbours`}` : `nothing to join: put another arch, a castellum or the aqueduct head within ${REACH} squares`,
        mainsSays('aqueduct', id, live));
    },
  },
  lacus: {
    does: `A water source: an aqueduct arch within ${REACH} squares takes its water to the channels, and its spout runs while agents are at work.`,
    now: (id, live) => {
      const L = live.line(id);
      const n = live.fed(id);
      const main = !L?.linked ? `off the channels: an aqueduct arch within ${REACH} squares takes its water`
        : n ? `on the channels: waters ${insulae(n)}` : 'on the channels, but its channel reaches no insula';
      return join(live.busy() ? `running: ${working(live.busy())}` : 'still: no agents at work', main);
    },
  },
  castellum: {
    does: `Aqueduct arches within ${REACH} squares bring their channels in, and an insula within ${SUB_REACH} squares of it, on a channel from a water source, gets a fountain at its door.`,
    now: (id, live) => {
      const n = live.links(id);
      return join(n ? `${channels(n)} in` : `no channel in: put an aqueduct arch within ${REACH} squares of it`, mainsSays('castellum', id, live));
    },
  },
  aqueducthead: {
    does: `Always a water source: aqueduct arches within ${REACH} squares carry its water to the insulae, and its spill rises higher the more agents are at work.`,
    now: (id, live) => {
      const n = live.links(id);
      const fed = live.fed(id);
      return join(`its spill ${live.busy() ? 'high' : 'low'}: ${working(live.busy())}`, n ? `${channels(n)} out` : '',
        fed ? `waters ${insulae(fed)}` : `waters no insulae yet: run arches from it to within ${PYLON_REACH} squares of one`);
    },
  },
};

export { DOES };
