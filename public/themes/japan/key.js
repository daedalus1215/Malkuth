// Edo's and Sengoku's map keys (Town flow's key.js; docs/specs/japan-theme.md §5.2–5.4): each signal on the map
// and what it means, in the era's words, over City's table (a signal drawn as City draws it says City's line). What
// an era hasn't got is null: no works smoke (a ward's industry is in its yard, never its agents' buildings), no car
// park, no railway. Its townspeople walk the paths as City's walkers do, but cross unmarked streets by a gap. The pagoda wears no state sign in either era: the key says so.
import { MAP_KEY as CITY } from '../city/js/key.js';

/** What a state sign does in each state, for an era whose sign is lit as City's beacon is (its LIT set). */
const LIT_STATES = {
  thinking: 'lit', tool: 'lit', responding: 'lit',
  blocked: 'blinking, as it needs you',
  done: 'glowing slowly, as it\'s finished its turn',
  error: 'lit, and help is on its way',
  idle: 'unlit', asleep: 'unlit', rested: 'unlit, its session done with (its building stays standing)',
};
/** The era's traffic row: what stands for the cars, the kago at its stands (stands: what it calls at), and what calls at its yards. */
const trafficRow = (sign, walkers, stands, yard) => ({
  sign,
  says: `${walkers}: more the more agents are at work, and the more land there is. A kago for each ${stands} you've built facing a street; ${yard}. Click one: how many, and why.`,
});

const EDO = {
  ...CITY,
  state: { sign: 'Lantern on a pole off a townhouse\'s roof', card: 'Its lantern', says: 'Its agent\'s state, a chōchin in the colours below: lit while it works or wants you, blinking when it calls for you. A pagoda wears no lantern: it shows only that its agent is at work, its next tier in scaffolding.' },
  states: LIT_STATES,
  flag: { sign: 'Nobori banner by a townhouse', says: 'Its chat is in a group: every chat in the group flies its colour. Point at the townhouse, or select it, for the group\'s name on its tag.' },
  subagents: { sign: 'Kago and bearers at a townhouse\'s door', says: 'Its agent\'s subagents, three at most, then +N: a kago carried between two bearers in its chat\'s colour. Click one for its agent.' },
  growing: { sign: 'A frame or scaffolding going up', unit: 'step', card: 'the next bay\'s frame, or scaffolding', says: 'Its agent is at work and its townhouse has steps still to go: the next bay\'s timber frame beside it, then scaffolding on its kura. It grows with its agent\'s tokens, to three bays and two kura.' },
  works: null,
  traffic: trafficRow('Peddlers, kago and carts', 'In the street, botefuri peddlers with shoulder yokes, the odd packhorse and a few on foot, half as many as City\'s cars, a chōchin in hand after dark', 'kago stand or post-station office', 'a daihachi cart calling at each carters\' yard'),
  fire: { sign: 'Fire brigade with its matoi', says: 'An agent ablaze (in error): the firemen run in, plant the matoi by its townhouse and stand by till it clears. Click them for their agent.' },
  police: { sign: 'Constable at a shop front', says: 'An agent calling for you: the dōshin (and his helper with a lantern, or a line across the street, as the Police setting has it) waits till you answer. Click him for his agent.' },
  walkers: { sign: 'Townspeople on the paths', says: 'As many as City\'s people on foot, by the same rule, fewer after dark (a chōchin in hand). The streets are unmarked earth, so nobody gives way: they wait at the edge for a gap. One waits at a kago stand, two at a post-station office.' },
  carpark: null,
  trains: null,
  boats: { sign: 'Barges on the river', says: 'Poled cargo barges: one, and one more for every two agents at work, eight at most; roofed yanebune in the evening.' },
  lit: { sign: 'Lit shop fronts after dark', says: 'A townhouse\'s shop front and lattice glow after dark while its agent is awake; one asleep is dark. The houses round the town light by chance.' },
  celebration: { sign: 'Fireworks over a ward', says: 'River-opening fireworks, orange and gold: the ward has just earned a landmark, at 10, 25, 60 and 120 hours of agent time on its project (with the page open as it does).' },
  cheer: { sign: 'The sumo ring\'s cheer', says: 'Its crowd rises and cheers when an agent finishes or a ward earns a landmark. (A teahouse\'s figures are the agents at work.)' },
  suburbs: { sign: 'Row houses spreading', says: 'One more cell of nagaya row houses for every 5 hours of all-time agent time, each built up bit by bit.' },
};

const SENGOKU = {
  ...EDO,
  flag: { sign: 'Nobori banner by a yagura', says: 'Its chat is in a group: every chat in the group flies its colour. Point at the yagura, or select it, for the group\'s name on its tag.' },
  subagents: { sign: 'Packhorse at a yagura\'s door', says: 'Its agent\'s subagents, three at most, then +N: a packhorse wearing a pack cloth in its chat\'s colour, with panniers at its sides. Click one for its agent.' },
  state: { sign: 'Jewel on a turret\'s top', card: 'Its jewel', says: 'Its agent\'s state, a hōju in the colours below: lit while it works or wants you, blinking when it awaits orders. A pagoda wears no jewel: it shows only that its agent is at work, its next tier in scaffolding.' },
  states: { ...LIT_STATES, done: 'lit, as it\'s finished its turn' },
  growing: { sign: 'Scaffolding on a turret\'s roof', unit: 'tier', card: 'its next tier in scaffolding', says: 'Its agent is at work and its turret has tiers still to go: the next tier\'s frame in scaffolding. It grows with its agent\'s tokens, to five tiers.' },
  traffic: trafficRow('Mago, kago and packhorse trains', 'In the street, mago leading packhorses and a few on foot, half as many as City\'s cars, with torches after dark', 'palanquin stand or inn', 'a packhorse train calling at each forwarders\' yard'),
  walkers: { sign: 'Townspeople on the paths', says: 'Fewer than in Edo (24 at most: a garrison town), more the more agents are at work, few after dark and with torches. The streets are unmarked earth, so nobody gives way: they wait at the edge for a gap. One waits at a palanquin stand, two at an inn.' },
  fire: { sign: 'Ashigaru under a nobori', says: 'An agent in disorder (in error): a squad stands guard by its turret till it clears, one with a torch at night. Click them for their agent.' },
  police: { sign: 'Messenger and his pony', says: 'An agent awaiting orders: a horo messenger waits at its door (or a line across the street, as the Police setting has it) till you answer. Click him for his agent.' },
  boats: { sign: 'Flat boats on the river', says: 'Poled flat boats with rice bales: one, and one more for every two agents at work, eight at most.' },
  lit: { sign: 'Lit lattices after dark', says: 'A turret\'s first-tier lattice glows after dark while its agent is awake; one asleep is dark. The houses round the town light by chance.' },
  celebration: { sign: 'Lanterns round the keep, or floats', says: 'The ward has just earned a landmark (at 10, 25, 60 and 120 hours of agent time on its project): as the Celebration setting has it, the keep ringed with lanterns, or a hoko float rolling along the main way. No fireworks.' },
  cheer: { sign: 'The sumo ground\'s cheer', says: 'Its crowd on the earth banks cheers when an agent finishes or a ward earns a landmark. (A teahouse\'s figures are the agents at work.)' },
  suburbs: { sign: 'Foot-soldiers\' rows spreading', says: 'One more cell of houses for every 5 hours of all-time agent time, each built up bit by bit, a temple here and there.' },
};

const MEIJI = {
  ...EDO,
  state: {
    sign: 'Gas lamp on a bracket off a shophouse\'s roof',
    card: 'Its gas lamp',
    says: 'Its agent\'s state, a bracketed gas lantern in the colours below: lit while it works or wants you, blinking when it calls for you. A pagoda wears no gas lamp: it shows only that its agent is at work, its next tier in scaffolding.',
  },
  states: LIT_STATES,
  flag: {
    sign: 'Nobori banner by a shophouse',
    says: 'Its chat is in a group: every chat in the group flies its colour. Point at the shophouse, or select it, for the group\'s name on its tag.',
  },
  subagents: {
    sign: 'Rickshaw at a shophouse\'s door',
    says: 'Its agent\'s subagents, three at most, then +N: a jinrikisha and puller with its hood in its chat\'s band colour. Click one for its agent.',
  },
  growing: {
    sign: 'Bamboo scaffolding and brick hods going up',
    unit: 'step',
    card: 'bamboo scaffolding and brick hods',
    says: 'Its agent is at work and its shophouse has steps still to go: bamboo scaffolding with brick hods on the next bay or brick warehouse. It grows with its agent\'s tokens, from a timber machiya to a three-bay brick shophouse with a corner cupola tower and two brick warehouses.',
  },
  works: null,
  traffic: {
    sign: 'Rickshaws, horse omnibuses and horse wagons',
    says: 'In the macadam street, jinrikisha pullers, peddlers and the odd packhorse: more the more agents are at work, and the more land there is. A two-horse omnibus for each omnibus stand or railway station you\'ve built facing a street; a horse wagon calling at each goods yard. Click one: how many, and why.',
  },
  fire: {
    sign: 'Fire brigade with its matoi and steam pump',
    says: 'An agent ablaze (in error): the firemen run in with a hand-hauled steam pump, plant the matoi by its shophouse and pump steam till it clears. Click them for their agent.',
  },
  police: {
    sign: 'Patrolman at a shop front',
    says: 'An agent calling for you: a Western-uniformed junsa patrolman with sabre and lantern (or a squad across the road, as the Police setting has it) waits till you answer. Click him for his agent.',
  },
  walkers: {
    sign: 'Townspeople in kimono, suits and bowlers on the paths',
    says: 'Kimono mixed with Western suits, bowler hats, bat-wing umbrellas and students\' caps, walking the brick pavements and crossing in a gap in the traffic. Two wait at an omnibus stand, four at a railway station.',
  },
  carpark: null,
  trains: {
    sign: 'Narrow-gauge steam trains and keeper\'s crossings',
    says: 'A line of six or more squares of narrow-gauge track runs a small British-built steam tank engine with wooden wagons, more wagons as more agents work; at each street crossing a keeper\'s bar comes down.',
  },
  boats: {
    sign: 'River steamers, barges and evening yanebune',
    says: 'Small Sumida paddle steamers puffing steam alongside poled cargo barges: one, and one more for every two agents at work, eight at most; roofed yanebune in the evening.',
  },
  lit: {
    sign: 'Gaslit streets and electric bulbs after dark',
    says: 'Gas lamps light the main ways from dusk, and awake shophouses glow. A ward fed by the electric grid shines brighter with electric bulbs in its windows and an arc lamp at its door.',
  },
  celebration: {
    sign: 'Full-colour fireworks over a ward',
    says: 'Reds, greens, blues and gold from imported Meiji pyrotechnics: the ward has just earned a landmark, at 10, 25, 60 and 120 hours of agent time on its project (with the page open as it does).',
  },
  cheer: {
    sign: 'The Kokugikan sumo hall\'s cheer',
    says: 'Its crowd under the great dome rises and cheers when an agent finishes or a ward earns a landmark. (A coffee house\'s figures are the agents at work.)',
  },
  suburbs: {
    sign: 'Nagaya rows and mill dormitories spreading',
    says: 'One more cell of nagaya rows, mill workers\' dormitories, telegraph poles and the odd mission church spire for every 5 hours of all-time agent time.',
  },
};

const MAP_KEY = { edo: EDO, sengoku: SENGOKU, meiji: MEIJI };

export { MAP_KEY };
