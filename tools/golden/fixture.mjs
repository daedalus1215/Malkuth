// The made-up map the golden images are drawn from: four projects, their agents in every state, a few finished
// sessions whose towers stand, an industrial block, items from the Build menu, and enough agent time on each block
// that between them they show every landmark. Nothing here is anyone's real work, so it can be committed.
//
// Everything is relative to NOW (a fixed instant, UTC), so a shot taken at another clock shifts it all together.

export const DAY = '2026-06-15';
/** The fixed instant the fixture is built around: 12:00 UTC on DAY. */
export const NOW = Date.UTC(2026, 5, 15, 12, 0, 0);
const H = 3600e3;

const P = {
  alpha: { cwd: '/golden/alpha', project: 'alpha', slot: 0, allTime: 130 * H, today: 6 * H },
  beta: { cwd: '/golden/beta', project: 'beta', slot: 1, allTime: 30 * H, today: 2 * H },
  gamma: { cwd: '/golden/gamma', project: 'gamma', slot: 2, allTime: 65 * H, today: 1 * H },
  delta: { cwd: '/golden/delta', project: 'delta', slot: 3, allTime: 5 * H, today: 0.5 * H },
};

/** One live agent, as the server sends it. */
function agent(p, n, { state, tokens, tool = null, harness = 'claude', model = 'claude-opus-5-5', question = null, subagents = 0, t = NOW }) {
  const id = `${harness}:${p.project}-${n}`;
  return {
    id, key: id, harness, pid: 10000 + p.slot * 10 + n, name: `${p.project}-${n}`, title: `${p.project} ${n}`,
    cwd: p.cwd, homeCwd: null, project: p.project, branch: 'main', model, provider: 'anthropic', profile: null,
    kind: 'interactive', state, activity: tool ? `${tool.name} · ${tool.summary}` : state, question,
    tool: tool ? { ...tool, since: t - 20e3 } : null, stateSince: t - 30e3, startedAt: t - 2 * H, lastActivityAt: t - 10e3,
    contextTokens: Math.round(tokens * 0.8), tokensUsed: tokens,
    subagents: Array.from({ length: subagents }, (_, i) => ({ id: `${id}/sub${i}`, state: 'tool' })), background: [],
    sessionId: `${p.project}-${n}`, lastPrompt: 'Make it so', tty: null,
  };
}

/** One finished session, its tower left standing on its block. */
function rested(p, n, tokens, ago) {
  const key = `claude:${p.project}-done-${n}`;
  return {
    key, id: key, harness: 'claude', sessionId: `${p.project}-done-${n}`, transcript: null, cwd: p.cwd, project: p.project,
    name: `${p.project}-done-${n}`, title: `${p.project} done ${n}`, ownTitle: null, model: 'claude-sonnet-5-5', provider: 'anthropic',
    branch: 'main', lastPrompt: 'Ship it', lastActivityAt: NOW - ago, startedAt: NOW - ago - 2 * H, restedAt: NOW - ago,
    asleep: false, rested: true, state: 'idle', reason: 'closed', outcome: 'done', activity: 'idle', stateSince: NOW - ago,
    subagents: [], control: null, window: null, lot: p.cwd, tokensUsed: tokens,
  };
}

const tool = (name, cat, summary) => ({ name, cat, summary, intent: summary });

/** The agents, as the server sends them: every state, and towers at many heights. */
export function agents(t = NOW) {
  return [
    agent(P.alpha, 1, { state: 'tool', tokens: 180e3, tool: tool('Bash', 'shell', 'npm test'), t, subagents: 2 }),
    agent(P.alpha, 2, { state: 'thinking', tokens: 60e3, t }),
    agent(P.alpha, 3, { state: 'responding', tokens: 420e3, t, harness: 'omp', model: 'qwen3-coder' }),
    agent(P.alpha, 4, { state: 'done', tokens: 95e3, t }),
    agent(P.beta, 1, { state: 'tool', tokens: 140e3, tool: tool('Edit', 'edit', 'src/main.js'), t }),
    agent(P.beta, 2, { state: 'idle', tokens: 30e3, t, harness: 'pi', model: 'gpt-oss' }),
    agent(P.gamma, 1, { state: 'blocked', tokens: 75e3, t, question: 'Allow Bash?' }),
    agent(P.delta, 1, { state: 'error', tokens: 15e3, t }),
    agent(P.delta, 2, { state: 'tool', tokens: 250e3, tool: tool('WebFetch', 'web', 'docs'), t, harness: 'hermes', model: 'hermes-4' }),
  ];
}

const restedList = () => [
  rested(P.alpha, 1, 300e3, 3 * H), rested(P.alpha, 2, 45e3, 30 * H),
  rested(P.gamma, 1, 200e3, 5 * H), rested(P.gamma, 2, 120e3, 50 * H), rested(P.gamma, 3, 20e3, 70 * H),
];
/** (For the history shots only, #208: gamma and delta with many more sessions done with, older than those above.) */
const historyList = () => [
  ...Array.from({ length: 20 }, (_, i) => rested(P.gamma, 10 + i, 30e3, (80 + 10 * i) * H)),
  ...Array.from({ length: 60 }, (_, i) => rested(P.delta, 10 + i, 30e3, (80 + 10 * i) * H)),
];

/** A city item as kept (lib/towns.js isItem). */
const item = (kind, at, extra = {}) => ({ kind, at, built: NOW - 20 * H, rev: NOW - 20 * H, ...extra });

/** The town as kept on the server (lib/towns.js emptyTowns' shape). */
/**
 * One group with an area in slot 4, holding two buildings from different lots (for the area shots only: existing
 * shots get no groups event, so their pictures are untouched).
 */
export const AREA_GROUP = {
  id: 'area1', name: 'Launch', hue: 270,
  members: ['claude:alpha-1', 'claude:beta-1'],
  area: { slot: 4, sites: { 'claude:alpha-1': [5.3, 0.7], 'claude:beta-1': [7.8, 0.7] } },
};
export function groups() {
  return [AREA_GROUP];
}

/** The town as the server has it; zones over the fixture's own (a shot's: the zone building sets, golden.mjs). */
function towns(zones = null, extraCity = null) {
  const items = {
    ...(extraCity || {}),
    'item:busstop1': item('busstop', [11, 3]),
    'item:shop1': item('shop', [11, 6]),
    'item:cafe1': item('cafe', [-2, 3]),
    'item:pocket1': item('pocket', [-3, 6]),
    'item:fountain1': item('fountain', [11, 9]),
    'item:mast1': item('mast', [-2, 9]),
    'item:station1': item('station', [24, 3]),
    'item:stadium1': item('stadium', [-6, -6]),
    'item:watertower1': item('watertower', [24, 8], { side: 2 }),
    'item:gasholder1': item('gasholder', [24, 11]),
    'item:yard1': item('yard', [27, 8]),
  };
  return {
    rally: {}, slots: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.slot])), rides: {}, kinds: {}, looks: {},
    sites: {}, zones: { [P.beta.cwd]: 'industry', ...(zones || {}) },
    park: { opened: NOW - 40 * 24 * H, items: {}, takings: {} }, city: { items, takings: {} },
  };
}

/** The day's work, as the server sends it (today): agent time per project, all-time too, and what built the tickets. */
function today() {
  const work = {};
  for (const a of agents()) (work[a.cwd] ||= []).push([a.key, a.tokensUsed, a.model, [NOW - 3 * H, NOW - 1 * H], ['shell']]);
  return {
    date: DAY,
    projects: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.today])),
    work,
    allTime: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.allTime])),
    parkEarned: { prompts: 400, tools: 3000 },
  };
}

/** Every event the server's stream opens with, in its order: [[name, data]]. */
/** What the stream opens with; zones (project → zone, by name) over the fixture's own, for a shot that asks. */
export function events(zones = null, { area = false, supply = false, railway = false, history = false, pieces = false } = {}) {
  const railItems = railway
    ? Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`item:m-rail-${i}`, item('asia.meiji:narrowgauge', [1 + i, 22])]))
    : null;
  const supplyItems = supply ? {
    'item:r-head': item('nuclear', [26, 20]), 'item:r-p1': item('pylon', [24, 20]), 'item:r-p2': item('pylon', [22, 20]),
    'item:r-p3': item('pylon', [20, 20]), 'item:r-p4': item('pylon', [18, 20]), 'item:r-p5': item('pylon', [16, 20]),
  } : null;
  const pieceItems = pieces ? { // (Matter's eight pieces, placed as Dust's: each scale draws its own counterpart on the same squares)
    'item:m-prism': item('matter.dust:prism', [12, 4]), 'item:m-lens': item('matter.dust:lens', [12, 8]),
    'item:m-eddy': item('matter.dust:eddy', [-3, 4]), 'item:m-shaft': item('matter.dust:shaft', [-4, 8]),
    'item:m-shard': item('matter.dust:shard', [14, 6]), 'item:m-aurora': item('matter.dust:aurora', [-7, 2]),
    'item:m-comet': item('matter.dust:comet', [8, 12]), 'item:m-galaxy': item('matter.dust:galaxy', [-9, 11]),
  } : null;
  const extra = railItems || supplyItems || pieceItems ? { ...(supplyItems || {}), ...(railItems || {}), ...(pieceItems || {}) } : null;
  return [
    ['outposts', { here: '', boxes: [] }],
    ['agents', agents()],
    ['sleepers', []],
    ['rested', history ? [...restedList(), ...historyList()] : restedList()],
    ['lots', Object.values(P).map((p) => ({ cwd: p.cwd, project: p.project, lastSeen: NOW - 60e3 }))],
    ['today', today()],
    ['git', {}],
    ['towns', towns(zones && Object.fromEntries(Object.entries(zones).map(([k, z]) => [P[k].cwd, z])), extra)],
    ...(area ? [['groups', groups()]] : []),
    ['terminals', {}],
  ];
}

/**
 * (Prototype only — malkuth#138: the stub server serves these as each agent's transcript, so the tiled-pin and
 * full-bleed prototype has real last lines to show on its tiles and in its panels. Golden shots never open a
 * panel, so this changes no picture.) One scripted conversation per live agent, in the event shapes the feed
 * emits, ending in the state its agent is in: a running tool stays "running…", the blocked one asks, the done
 * one signed off.
 */
export function feeds() {
  const M = 60e3;
  const ev = (kind, text, minsAgo, extra = {}) => ({ kind, text, t: NOW - minsAgo * M, ...extra });
  const convos = {
    'claude:alpha-1': [
      ev('user', 'Make the tests run in CI and fix whatever fails', 25),
      ev('thinking', 'Let me look at the test setup and the CI config first…', 24),
      { kind: 'tool', name: 'Bash', cat: 'shell', summary: 'npm test', intent: 'npm test', id: 'a1-t1', t: NOW - 2 * M },
    ],
    'claude:alpha-2': [
      ev('user', 'Why did the deploy fail yesterday?', 12),
      ev('thinking', 'Checking the deploy logs from last night — looks like the migration step timed out…', 1),
    ],
    'omp:alpha-3': [
      ev('user', 'Draft the release notes for 0.3', 8),
      ev('assistant', 'Here is a draft of the release notes:\n\n## 0.3\n- Chats now dock in columns\n- Roster folds when cramped\n- …', 0.5),
    ],
    'claude:alpha-4': [
      ev('user', 'Add a dark-mode toggle to settings', 40),
      { kind: 'tool', name: 'Edit', cat: 'edit', summary: 'src/settings.js', intent: 'src/settings.js', id: 'a4-t1', t: NOW - 38 * M },
      { kind: 'result', ref: 'a4-t1', text: 'Edited src/settings.js', t: NOW - 37 * M },
      { kind: 'tool', name: 'Bash', cat: 'shell', summary: 'npm test', intent: 'npm test', id: 'a4-t2', t: NOW - 35 * M },
      { kind: 'result', ref: 'a4-t2', text: 'All 128 tests pass', t: NOW - 34 * M },
      ev('assistant', 'Done — the toggle lives in Settings, and all 128 tests pass.', 3),
    ],
    'claude:beta-1': [
      ev('user', 'Refactor the renderer into modules', 18),
      { kind: 'tool', name: 'Edit', cat: 'edit', summary: 'src/main.js', intent: 'src/main.js', id: 'b1-t1', t: NOW - 16 * M },
      { kind: 'result', ref: 'b1-t1', text: 'Edited src/main.js', t: NOW - 15 * M },
      { kind: 'tool', name: 'Edit', cat: 'edit', summary: 'src/renderer.js', intent: 'src/renderer.js', id: 'b1-t2', t: NOW - 1 * M },
    ],
    'pi:beta-2': [
      ev('user', 'What is the build size?', 50),
      { kind: 'tool', name: 'Bash', cat: 'shell', summary: 'du -sh dist', intent: 'du -sh dist', id: 'b2-t1', t: NOW - 49 * M },
      { kind: 'result', ref: 'b2-t1', text: '2.1M\tdist', t: NOW - 48 * M },
      ev('assistant', 'The dist folder is 2.1 MB — 640 KB gzipped.', 48),
    ],
    'claude:gamma-1': [
      ev('user', 'Install the dependencies and run the migration', 9),
      { kind: 'tool', name: 'Bash', cat: 'shell', summary: 'npm install', intent: 'npm install', id: 'g1-t1', t: NOW - 5 * M },
      { kind: 'result', ref: 'g1-t1', text: 'EACCES: permission denied', isError: true, t: NOW - 4 * M },
      ev('assistant', 'The sandbox blocked `npm install`. Allow Bash so I can run it?', 3),
    ],
    'claude:delta-1': [
      ev('user', 'Scrape the pricing page', 15),
      { kind: 'tool', name: 'WebFetch', cat: 'web', summary: 'pricing', intent: 'pricing', id: 'd1-t1', t: NOW - 15 * M },
      { kind: 'result', ref: 'd1-t1', text: 'HTTP 403', isError: true, t: NOW - 14.5 * M },
      ev('system', 'Agent hit an error: fetch failed (403)', 14, { isError: true }),
    ],
    'hermes:delta-2': [
      ev('user', 'Check the docs for the new API', 6),
      { kind: 'tool', name: 'WebFetch', cat: 'web', summary: 'docs', intent: 'docs', id: 'd2-t1', t: NOW - 0.5 * M },
    ],
  };
  const m = new Map();
  for (const [id, events] of Object.entries(convos)) {
    m.set(id, { epoch: `stub-${id}`, seq: events.length, events: events.map((e, i) => ({ ...e, seq: i + 1 })) });
  }
  return m;
}
