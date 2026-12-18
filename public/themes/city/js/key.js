// City's map key (Town flow's key.js): each signal on the map and what it means, in City's words. A sheet on
// City's hooks spreads this table and says over it what it draws otherwise (Japan's eras, Human's lands).
import { MOST_BUSES, MOST_LORRIES } from './traffic.js';
import { SEATS } from './cafe.js';

const MAP_KEY = {
  state: { sign: 'Beacon on a tower\'s roof', card: 'Its beacon', says: 'Its agent\'s state, in the colours below: lit while it works or wants you, blinking when it needs you, dark while it\'s idle, asleep or put to rest.' },
  states: {
    thinking: 'lit', tool: 'lit', responding: 'lit',
    blocked: 'blinking, as it needs you',
    done: 'glowing slowly, as it\'s finished its turn',
    error: 'lit, and a fire engine\'s on its way',
    idle: 'dark', asleep: 'dark, its windows nearly all out', rested: 'dark, its session done with (its tower stays standing)',
  },
  bubbles: { sign: 'Bubble over a building', says: 'What its agent is doing now: a thought cloud while it thinks, the tool it\'s using, 💬 while it replies, "needs you", ! or ? when it\'s finished, ✕ on an error, zzz while it\'s idle.' },
  rings: { sign: 'Rings round a building\'s foot', says: 'Its agent has finished or needs you: click the building to open its chat.' },
  flag: { sign: 'Pennant off a tower\'s roof', says: 'Its chat is in a group: every chat in the group flies its colour. Point at the tower, or select it, for the group\'s name on its tag.' },
  area: { sign: 'Area', says: 'An area: a group\'s place; its chats stand here, whatever their folder.' },
  growing: { sign: 'Crane on a roof', unit: 'storey', card: 'a crane on its roof', says: 'Its agent is at work and its tower has storeys still to go: a tower grows with its agent\'s tokens, up to 24 storeys.' },
  subagents: { sign: 'White vans at a tower\'s door', says: 'Its agent\'s subagents, three at most, then +N. Click one for its agent.' },
  works: { sign: 'Smoke from a works\' stacks', says: 'An agent\'s building on a block zoned industrial is a works: thick smoke while its agent works, thin while it\'s idle, none while it sleeps.' },
  traffic: { sign: 'Cars, buses and lorries', says: `More cars the more agents are at work, and the more land there is; a bus for each bus stop or station you've built (${MOST_BUSES} at most); a lorry for each works at work (${MOST_LORRIES} at most), and one calling at each container yard. Click one: how many, and why.` },
  fire: { sign: 'Fire engine', says: 'An agent in error: it waits by the tower, its lights going, till the error clears. Click it for its agent.' },
  police: { sign: 'Police car', says: 'An agent waiting on you: it waits by the tower till you answer. Click it for its agent.' },
  walkers: { sign: 'People on foot', says: 'As many as the cars, by the same rule, a third as many after dark and a handful in the small hours; they cross at the zebras, and the traffic stops for them.' },
  carpark: { sign: 'Cars in a block\'s car park', says: 'One for each agent on its block (not those put to rest), three at most; on a block zoned industrial, a lorry at the bay for each works.' },
  trains: { sign: 'Goods trains', says: 'On a railway line you\'ve laid: more often, and longer, while agents are at work.' },
  boats: { sign: 'Boats on the river', says: 'One, and one more for every two agents at work, eight at most.' },
  lit: { sign: 'Lit windows after dark', says: 'The busier a tower\'s agent, the more of its windows are lit: most while it works, fewest while it sleeps. A block the power grid reaches lights up more, with its street lights.' },
  celebration: { sign: 'Fireworks over a block', says: 'It has just earned a landmark, at 10, 25, 60 and 120 hours of agent time on its project (with the page open as it does).' },
  cheer: { sign: 'The stadium\'s cheer', says: `Its crowd cheers and its floodlights come on when an agent finishes or a block earns a landmark. (A café's figures, up to ${SEATS}, are the agents at work.)` },
  suburbs: { sign: 'Suburbs spreading', says: 'One more cell of houses for every 5 hours of all-time agent time, each built up bit by bit.' },
};

export { MAP_KEY };
