// Western's map key (W57): City · Western, in the sheet's words.
import { MAP_KEY as CITY } from '../js/key.js';

const WESTERN = {
  ...CITY,
  state: { sign: "A lantern on a post by a storefront's door", card: 'Its porch lantern', says: "Its agent's state, a brass lantern: lit while it works or wants you, blinking when it's held up, dark while it's idle, asleep or closed up." },
  states: {
    thinking: 'lit', tool: 'lit', responding: 'lit',
    blocked: 'blinking, as it is held up and needs you',
    done: 'glowing slowly, as it has finished up',
    error: 'lit, and a bucket brigade is on its way',
    idle: 'dark', asleep: 'dark, its windows nearly all out', rested: 'dark, its session closed up (its storefront stays standing)',
  },
  flag: { sign: 'A swallowtail guidon by the door', says: 'Its chat is in a group: every chat in the group flies its colour on a swallowtail guidon. Point at the storefront, or select it, for the group\'s name on its tag.' },
  growing: { sign: 'Scaffolding and a hand winch', unit: 'storey', card: 'scaffolding and a hand winch', says: "Its agent is at work and its storefront still has storeys to go: timber scaffolding and a hand winch. It grows on City's token curve, up to 2 million tokens." },
  works: { sign: "Smoke from a works' stack", says: "An agent's building on a lot zoned Mines is a frontier works: thick smoke while its agent works, thin while it's idle, none while it sleeps." },
  traffic: { sign: 'Riders and wagons on the dirt street', says: "Fewer than City's cars: riders, a wagon, the odd mule, with a lantern after dark. A stagecoach for each stage stop or stage station you've built; a freight wagon for each freight yard. Click one: how many, and why." },
  fire: { sign: 'Bucket brigade', says: 'An agent in trouble (error): a bucket brigade runs in and forms a line till it clears. Click them for their agent.' },
  police: { sign: 'Sheriff and deputy (or a posse)', says: 'An agent held up and needing you: a sheriff and deputy wait at the kerb (or a posse across the road, as the Police setting has it) till you answer. Click them for their agent.' },
  walkers: { sign: 'Townsfolk on the boardwalks', says: "As many as City's people on foot, by the same rule, fewer after dark (a lantern in hand). They cross the dirt street at the plank crossings. One waits at a stage stop, two at a stage station." },
  carpark: null,
  trains: null,
  boats: { sign: 'River ferry and raft', says: 'A flat-bottomed ferry and a log raft: one, and one more for every two agents at work, eight at most.' },
  lit: { sign: 'Lanterns and lamplit windows after dark', says: "A storefront's shop front glows after dark while its agent is awake; one asleep is dark. Oil lamps light the street corners (no electric lights)." },
  celebration: { sign: 'Golden sparks and woodsmoke', says: 'Golden sparks and a wisp of woodsmoke over the block: it has just earned a landmark, at 10, 25, 60 and 120 hours of agent time on its project (with the page open as it does). No fireworks.' },
  cheer: { sign: "The rodeo arena's cheer", says: "Its crowd cheers when an agent finishes or a block earns a landmark. (A saloon's figures are the agents at work.)" },
  suburbs: { sign: 'Cabins and ranch houses spreading', says: 'One more cell of frontier houses for every 5 hours of all-time agent time, with ranch outbuildings out of town.' },
};

function makeKey() { return WESTERN; }
const MAP_KEY = WESTERN;
export { makeKey, MAP_KEY };
