// The city's words and colours: who's who (each harness's colour, on its towers' signs and its vans), what each
// state looks like (a tower's beacon), each model's colour (its towers' bands and crowns), the ground's.

// each harness's colour (body, its shade and its light), its glyph (the sign on its towers) and what it's called
const HARNESS = {
  claude: { body: '#e8794a', shade: '#b4552e', light: '#ffa77d', glyph: '✳', label: 'Claude Code', unit: 'tower' },
  omp: { body: '#5f86f2', shade: '#3f5fc2', light: '#94b0ff', glyph: 'π', label: 'omp', unit: 'tower' },
  pi: { body: '#2fbfa3', shade: '#218a75', light: '#76dcc8', glyph: 'π', label: 'pi', unit: 'tower' },
  hermes: { body: '#e6b333', shade: '#ad841c', light: '#f7d77e', glyph: '☤', label: 'Hermes', unit: 'tower' },
  opencode: { body: '#aeb4c2', shade: '#767c8b', light: '#e0e4ec', glyph: '▣', label: 'opencode', unit: 'tower' },
  grok: { body: '#c45c26', shade: '#8a3d16', light: '#f0a06a', glyph: '✦', label: 'Grok', unit: 'tower' },
};

const STATE = {
  thinking: { color: '#b892ff', label: 'Thinking' },
  tool: { color: '#4fd3ff', label: 'Working' },
  responding: { color: '#7ee2a0', label: 'Replying' },
  blocked: { color: '#ff8a3d', label: 'Needs you' },
  done: { color: '#ffd34d', label: 'Finished' },
  idle: { color: '#8a93a6', label: 'Idle' },
  error: { color: '#ff5f6d', label: 'Error' },
  asleep: { color: '#5d6782', label: 'Asleep' },
  rested: { color: '#7d8aa3', label: 'At rest' }, // (done with: its tower stands, as it was left)
};
const BUSY = new Set(['thinking', 'tool', 'responding']);

const TOOL_ICON = {
  shell: '💻', edit: '✏️', read: '📖', search: '🔍', web: '🌐', agent: '🤖', plan: '📐', ask: '❓', other: '🔧',
};
const CAT_COLOR = {
  shell: '#7ee2a0', edit: '#ffd34d', read: '#8fb4ff', search: '#4fd3ff', web: '#c58bff',
  agent: '#ff9ecf', plan: '#ffb86b', ask: '#ff8a3d', other: '#b0b8c8',
};
const CAT_GLYPHS = {
  shell: ['$', '>_', '&&', '|'], edit: ['+', '−', '{', '}', ';'], read: ['¶', '≡', '…'],
  search: ['?', '*', '~', '/'], web: ['@', '//', '#', '%'], agent: ['◆', '•', '◇'],
  plan: ['☐', '✓', '-'], ask: ['?'], other: ['{ }', '</>', '='],
};

// one colour for each model: the band round its towers' tops and their crowns (its subagents' vans are white)
const BANDS = ['#f6c343', '#3fa9f5', '#e9533d', '#7bc96f', '#b07cf0', '#ff8f3d', '#2fd2c1', '#f07cb4'];

// the ground, by day (the night dims it): lawn; the blocks' pavement; the plazas under the agents' towers; the
// streets; and the civic square's stone; and on a block zoned industrial, its concrete and its works' aprons
const GROUND = {
  grass: ['#86c34b', '#8cc851', '#81bd47', '#89c54e'],
  yard: ['#d3d0c7', '#d7d4cb', '#cfccc3'],
  deck: ['#bfbaaf', '#b8b3a8'],
  path: ['#474a51', '#4b4e55', '#44474e'],
  plaza: ['#e2d5b6', '#dccfb0', '#e6dabc'],
  concrete: ['#b3b0a8', '#aeaba3', '#b7b4ac'],
  apron: ['#8e8e91', '#939396'],
};

const INK = '#1a1d24';

export { HARNESS, STATE, BUSY, TOOL_ICON, CAT_COLOR, CAT_GLYPHS, BANDS, GROUND, INK };
