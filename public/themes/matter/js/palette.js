// Matter's words and colours (#170, scaffolding): who's who (each harness's colour, on its motes' halos), what each
// state looks like (the mote's core), each model's colour (its mote's band), and the medium's. All three scales
// (#171–#173) wear this one dark field; Cells and Atoms tint it with their own mood (js/cells.js, js/atoms.js),
// inside the rails of #176 — particles are the idiom, anchors are the law.

// each harness's colour (body, its shade and its light), its glyph and what it's called
const HARNESS = {
  claude: { body: '#ff9a63', shade: '#c25e2e', light: '#ffc4a0', glyph: '✳', label: 'Claude Code', unit: 'mote' },
  omp: { body: '#7ba2ff', shade: '#4a6cd0', light: '#aec6ff', glyph: 'π', label: 'omp', unit: 'mote' },
  pi: { body: '#4fd8ba', shade: '#2a9c82', light: '#8ce8d4', glyph: 'π', label: 'pi', unit: 'mote' },
  hermes: { body: '#f2c447', shade: '#b8901f', light: '#ffe08e', glyph: '☤', label: 'Hermes', unit: 'mote' },
  opencode: { body: '#c3c9d6', shade: '#878d9c', light: '#e6eaf2', glyph: '▣', label: 'opencode', unit: 'mote' },
  grok: { body: '#e07038', shade: '#a24a1c', light: '#f5a06e', glyph: '✦', label: 'Grok', unit: 'mote' },
};

// what each state looks like: the mote's core, lit against the dark medium
const STATE = {
  thinking: { color: '#c9a2ff', label: 'Thinking' },
  tool: { color: '#5fdcff', label: 'Working' },
  responding: { color: '#8ef0ae', label: 'Replying' },
  blocked: { color: '#ff9a4d', label: 'Needs you' },
  done: { color: '#ffd95f', label: 'Finished' },
  idle: { color: '#98a2b8', label: 'Idle' },
  error: { color: '#ff6f7d', label: 'Error' },
  asleep: { color: '#6b7590', label: 'Asleep' },
  rested: { color: '#8b98b3', label: 'At rest' }, // (done with: its mote rests, as it was left)
};

const TOOL_ICON = {
  shell: '💻', edit: '✏️', read: '📖', search: '🔍', web: '🌐', agent: '🤖', plan: '📐', ask: '❓', other: '🔧',
};

// one colour for each model: the band round its mote
const BANDS = ['#ffd166', '#4fb3ff', '#ff6b52', '#8ada77', '#c08cff', '#ffa14d', '#43e0cd', '#ff8fc2'];

// the medium: one dark field for all three scales (the ground's tiles, from these); each scale lays its own air
// over it (js/mood.js, with Cells' and Atoms' moods). The five the world lays by default (grass, yard, deck, path,
// plaza), and the two a zoned block's ground would take (concrete, apron), as every sheet's ground carries them.
const GROUND = {
  grass: ['#151a29', '#161c2c', '#141928', '#171d2e'],
  yard: ['#1a2032', '#1b2234', '#192031'],
  deck: ['#1e2538', '#1c2336'],
  path: ['#232b42', '#242c44', '#222a40'],
  plaza: ['#28304c', '#2a324e', '#262e4a'],
  concrete: ['#20263c', '#21283e', '#1f253a'],
  apron: ['#242a40', '#252b42'],
};

// a tool call's float, up off the mote
const FLOAT = '#c9d4ec';

export { HARNESS, STATE, TOOL_ICON, BANDS, GROUND, FLOAT };
