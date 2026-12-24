// Roman's map key (Shift+K, R57): each signal on the map in Roman's words, over City's table.
import { MAP_KEY as CITY } from '../js/key.js';

const LIT_STATES = {
  thinking: 'lit', tool: 'lit', responding: 'lit',
  blocked: 'blinking, as it summons you',
  done: 'glowing slowly, as it has concluded its turn',
  error: 'lit, and the vigiles are on their way',
  idle: 'unlit', asleep: 'unlit', rested: 'unlit, its session done with (its domus stays standing)',
};

const ROMAN = {
  ...CITY,
  state: { sign: "Brazier on a tripod off a domus's roof", card: 'Its brazier', says: "Its agent's state, a bronze brazier on a tripod in the colours below: burning while it works or summons you, blinking when it summons you, unlit while it is idle, asleep or put to rest." },
  states: LIT_STATES,
  flag: { sign: 'Vexillum by a domus', says: 'Its chat is in a group: every chat in the group flies its colour on a square vexillum. Point at the domus, or select it, for the group\'s name on its tag.' },
  growing: { sign: 'Scaffolding and a treadwheel crane', unit: 'stage', card: 'scaffolding and a treadwheel crane', says: 'Its agent is at work and its domus still has stages to grow: timber scaffolding round it and a treadwheel crane raising the next part. It grows on City\'s token curve, up to 2 million tokens.' },
  works: null,
  traffic: {
    sign: 'Foot traffic, porters, mules and raedae',
    says: "In the street: people on foot, porters with amphorae, a mule with panniers and the odd litter, half as many as City's cars, with torches after dark. A raeda for each raeda halt or mansio you've built facing a street; an ox cart calling at each amphora yard. Click one: how many, and why.",
  },
  fire: { sign: 'Vigiles with their siphon', says: 'An agent ablaze (in error): a vigiles squad runs in with buckets, a hand siphon and long hooks, forms a bucket line and stands by till it clears. Click them for their agent.' },
  police: { sign: 'Lictors at the kerb (or a cohort unit)', says: 'An agent summoning you: two lictors with fasces wait at the kerb (or a unit of urban cohort soldiers across the road, as the Police setting has it) till you answer. Click them for their agent.' },
  walkers: { sign: 'Townspeople on the paths', says: "As many as City's people on foot, by the same rule, fewer after dark (torches in hand). They cross the basalt streets on the stepping stones, where the traffic stops for them. One waits at a raeda halt, two at a mansio." },
  carpark: null,
  trains: null,
  boats: { sign: 'Barges and oared boats on the river', says: 'Towed barges with amphorae and a small oared passenger boat: one, and one more for every two agents at work, eight at most.' },
  lit: { sign: 'Lit shop fronts and taverns after dark', says: 'A domus\'s shop front and an open caupona glow after dark while its agent is awake; one asleep is dark. The houses round the town light by chance, and an insula the aqueduct reaches has a fountain and glowing taverns at its door.' },
  celebration: { sign: 'Rose petals over an insula', says: 'Rose petals drift over the insula and its braziers flare: it has just earned a landmark, at 10, 25, 60 and 120 hours of agent time on its project (with the page open as it does). No fireworks.' },
  cheer: { sign: "The amphitheatre's cheer", says: 'Its crowd rises and cheers when an agent finishes or an insula earns a landmark. (A caupona\'s figures are the agents at work.)' },
  suburbs: { sign: 'Tile-roofed houses spreading', says: 'One more cell of small tile-roofed houses and walled gardens for every 5 hours of all-time agent time, with tomb monuments along the lanes out of town.' },
};

export { ROMAN as MAP_KEY };
