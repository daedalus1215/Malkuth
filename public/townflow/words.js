// Town flow's words (spec §2.2): what the app and the flow say of a sheet's town, each a sheet's own, with City's as
// the flow's defaults. A sheet hands in only those it says otherwise: its tickets' name and icon, its lot and hall,
// what an agent's building is, the Build menu's words, each state's label (long, as its panel says it) and short (as
// the counts at the top do), what an empty town says, the news ticker's headlines, and what the Traffic card calls
// what's on the ways.

const WORDS = {
  brand: 'Malkuth',
  emptyTitle: 'The city is quiet',
  emptyBody: 'Click <b>+ New agent</b>, or start <code>claude</code>, <code>omp</code>, <code>pi</code>, <code>hermes</code>, <code>opencode</code> or a Grok chat in Cursor, and it will break ground here.',
  canvasLabel: 'Isometric city of running agents',
  lot: 'block',
  area: 'area',
  hall: 'headquarters',
  agent: 'tower',
  buildWhat: 'buildings', // (the Build menu's: what you put up, and where)
  buildRow: 'Buildings',
  buildGround: 'a lawn',
  standing: 'its tower stays standing', // (put to rest: what's left of it)
  ticketName: 'tickets',
  ticketIcon: '🎟',
  short: { working: 'working', needs: 'need you', idle: 'idle', error: 'error' }, // (the counts at the top)
  // the map views' (V: views.js): each view's name, and the words at its legend's ends
  viewTokens: 'Tokens', viewActivity: 'Activity', viewTrouble: 'Trouble', viewNow: 'just now', viewQuiet: 'quiet', viewWell: 'all well',
  // the Traffic card's (a car, bus or lorry clicked: traffic.js trafficSays): what's on the ways, each noun [one, many];
  // stop: what a bus calls at, stopA: one of them to build; yard and yardCall: where a lorry calls and what calls there;
  // works: what sends lorries out, null for a sheet whose agents' buildings are never works; night: a sentence after
  // the rush's, for a sheet that has fewer about after dark
  traffic: {
    title: 'Traffic', ways: 'a street', quiet: 'on a quiet day',
    car: ['car', 'cars'], bus: ['bus', 'buses'], lorry: ['lorry', 'lorries'],
    stop: 'bus stop or station', stopA: 'a bus stop or a station',
    yard: ['container yard', 'container yards'], yardCall: ['lorry', 'lorries'],
    works: 'works', industrial: 'a block zoned industrial',
    fire: ['fire engine', 'fire engines'], police: ['police car', 'police cars'],
    night: '',
  },
  // the news ticker's headlines (news.js), each filled in: {town}, {count} (a burst's), {time} (worked), {agent} and
  // {lot} (the words above), {n} (a step's), {landmark}; steps: a step's own headline by its n, over step's
  news: {
    finished: '{town}: an agent finished after {time}',
    finishedPlain: '{town}: an agent finished', // (how long it worked not known: at work when the page opened)
    finishedMany: '{count} agents finished on {town}',
    needs: 'An agent on {town} needs you',
    needsMany: '{count} agents on {town} need you',
    arrived: 'A new agent sets up on {town}',
    arrivedMany: '{count} new agents set up on {town}',
    step: "{town}'s new {agent} tops {n} storeys",
    stepMany: '{count} towers on {town} rise',
    landmark: "{town}'s {lot} earns its {landmark}",
    lowerLandmark: true, // (a landmark's name in the middle of a line: Clock arch, its clock arch)
  },
};
const LABELS = {
  thinking: 'Thinking', tool: 'Working', responding: 'Replying', blocked: 'Needs you', done: 'Finished', idle: 'Idle',
  error: 'Error', asleep: 'Asleep', rested: 'At rest',
};

/** A sheet's words: the flow's, with the sheet's own over them (short labels, headlines and traffic one by one). */
const wordsOf = (own = {}) => ({ ...WORDS, ...own, short: { ...WORDS.short, ...own.short }, news: { ...WORDS.news, ...own.news }, traffic: { ...WORDS.traffic, ...own.traffic } });
/** Its states (each { color, label }), each label the sheet's own (labels: state -> label) or the flow's. */
const statesOf = (states, labels = {}) => Object.fromEntries(Object.entries(states).map(([k, s]) => [k, { ...s, label: labels[k] ?? LABELS[k] ?? s.label }]));

export { WORDS, LABELS, wordsOf, statesOf };
