#!/usr/bin/env node
// Throwaway prototype for Malkuth #153: "Are the map's state signals readable at density?"
// Renders dense scenarios via the golden stub + headless chromium and captures screenshots.
// Usage: node /tmp/opencode/proto-153.mjs [--out /tmp/opencode/proto-153]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = '/home/spacecowboy/Projects/Malkuth';
const OUT = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '/tmp/opencode/proto-153';
fs.mkdirSync(OUT, { recursive: true });

const { launch } = await import(pathToFileURL(path.join(ROOT, 'tools/profile/browser.mjs')).href);
const { freeze } = await import(pathToFileURL(path.join(ROOT, 'tools/golden/freeze.mjs')).href);
const { start: startStub } = await import(pathToFileURL(path.join(ROOT, 'tools/golden/stub.mjs')).href);
const { NOW, DAY } = await import(pathToFileURL(path.join(ROOT, 'tools/golden/fixture.mjs')).href);

process.env.TZ = 'UTC';
const W = 1400, H = 900;
const at = (h) => NOW + (h - 12) * 3600e3;
const HOUR = 3600e3;

const P = {
  alpha: { cwd: '/golden/alpha', project: 'alpha', slot: 0, allTime: 130 * HOUR, today: 6 * HOUR },
  beta:  { cwd: '/golden/beta',  project: 'beta',  slot: 1, allTime: 30 * HOUR,  today: 2 * HOUR },
  gamma: { cwd: '/golden/gamma', project: 'gamma', slot: 2, allTime: 65 * HOUR,  today: 1 * HOUR },
  delta: { cwd: '/golden/delta', project: 'delta', slot: 3, allTime: 5 * HOUR,   today: 0.5 * HOUR },
  eps:   { cwd: '/golden/epsilon', project: 'epsilon', slot: 4, allTime: 12 * HOUR, today: 3 * HOUR },
  zeta:  { cwd: '/golden/zeta',  project: 'zeta',  slot: 5, allTime: 20 * HOUR,  today: 1 * HOUR },
};

function agent(p, n, { state, tokens, tool = null, harness = 'claude', model = 'claude-opus-5-5', question = null, subagents = 0, t = NOW }) {
  const id = `${harness}:${p.project}-${n}`;
  return {
    id, key: id, harness, pid: 10000 + p.slot * 100 + n, name: `${p.project}-${n}`, title: `${p.project} ${n}`,
    cwd: p.cwd, homeCwd: null, project: p.project, branch: 'main', model, provider: 'anthropic', profile: null,
    kind: 'interactive', state, activity: tool ? `${tool.name} · ${tool.summary}` : state, question,
    tool: tool ? { ...tool, since: t - 20e3 } : null, stateSince: t - 30e3, startedAt: t - 2 * HOUR, lastActivityAt: t - 10e3,
    contextTokens: Math.round(tokens * 0.8), tokensUsed: tokens,
    subagents: Array.from({ length: subagents }, (_, i) => ({ id: `${id}/sub${i}`, state: 'tool' })), background: [],
    sessionId: `${p.project}-${n}`, lastPrompt: 'Make it so', tty: null,
  };
}
const tool = (name, cat, summary) => ({ name, cat, summary, intent: summary });

// Scenario A: "many chats in trouble" clustered on one block (alpha) + mixed elsewhere.
// 6 on alpha: 2 blocked, 2 error, 1 done, 1 thinking -> dense, overlapping signals.
function agentsDenseTrouble(t = NOW) {
  return [
    agent(P.alpha, 1, { state: 'blocked', tokens: 120e3, question: 'Allow Bash?', t }),
    agent(P.alpha, 2, { state: 'error',   tokens: 80e3,  t }),
    agent(P.alpha, 3, { state: 'blocked', tokens: 60e3,  question: 'Which file?', t, harness: 'omp', model: 'qwen3-coder' }),
    agent(P.alpha, 4, { state: 'error',   tokens: 40e3,  t, harness: 'pi', model: 'gpt-oss' }),
    agent(P.alpha, 5, { state: 'done',    tokens: 200e3, t }),
    agent(P.alpha, 6, { state: 'tool',    tokens: 150e3, tool: tool('Bash','shell','npm test'), t, subagents: 2 }),
    agent(P.beta,  1, { state: 'blocked', tokens: 90e3,  question: 'Proceed?', t }),
    agent(P.beta,  2, { state: 'thinking',tokens: 30e3,  t }),
    agent(P.gamma, 1, { state: 'error',   tokens: 75e3,  t, harness: 'hermes', model: 'hermes-4' }),
    agent(P.gamma, 2, { state: 'done',    tokens: 95e3,  t }),
    agent(P.delta, 1, { state: 'blocked', tokens: 15e3,  question: 'Allow write?', t }),
    agent(P.delta, 2, { state: 'idle',    tokens: 10e3,  t }),
    agent(P.eps,   1, { state: 'responding', tokens: 50e3, t, harness: 'opencode', model: 'gpt-5' }),
    agent(P.zeta,  1, { state: 'tool',    tokens: 30e3, tool: tool('Edit','edit','src/main.js'), t }),
  ];
}

// Scenario B: "roster's worst day" - many agents, mostly needs-you / error / done (the states that ring/pulse)
// spread across blocks so the map is busy overall.
function agentsWorstDay(t = NOW) {
  const list = [];
  const specs = [
    [P.alpha,'blocked','claude','claude-opus-5-5', 'Allow Bash?'],
    [P.alpha,'blocked','omp','qwen3-coder', 'Pick one?'],
    [P.alpha,'error','claude','claude-sonnet-5-5', null],
    [P.alpha,'done','pi','gpt-oss', null],
    [P.alpha,'tool','claude','claude-opus-5-5', null],
    [P.beta,'blocked','claude','claude-opus-5-5','Continue?'],
    [P.beta,'error','hermes','hermes-4', null],
    [P.beta,'done','claude','claude-sonnet-5-5', null],
    [P.beta,'thinking','omp','qwen3-coder', null],
    [P.gamma,'blocked','claude','claude-opus-5-5','Apply patch?'],
    [P.gamma,'error','claude','claude-opus-5-5', null],
    [P.gamma,'done','opencode','gpt-5', null],
    [P.delta,'blocked','claude','claude-opus-5-5','Run tests?'],
    [P.delta,'error','pi','gpt-oss', null],
    [P.delta,'done','claude','claude-sonnet-5-5', null],
    [P.eps,'blocked','claude','claude-opus-5-5','Overwrite?'],
    [P.eps,'error','omp','qwen3-coder', null],
    [P.eps,'responding','claude','claude-opus-5-5', null],
    [P.zeta,'blocked','claude','claude-opus-5-5','Deploy?'],
    [P.zeta,'done','hermes','hermes-4', null],
  ];
  specs.forEach((s, i) => {
    const [p, state, harness, model, q] = s;
    list.push(agent(p, i + 1, { state, tokens: 40e3 + i * 15e3, question: q, harness, model, t,
      tool: state === 'tool' ? tool('Bash','shell','npm test') : (state === 'thinking' ? null : null) }));
  });
  return list;
}

function towns() {
  const items = {
    'item:busstop1': { kind: 'busstop', at: [11, 3], built: NOW - 20 * HOUR, rev: NOW - 20 * HOUR },
    'item:shop1':    { kind: 'shop', at: [11, 6], built: NOW - 20 * HOUR, rev: NOW - 20 * HOUR },
  };
  return { rally: {}, slots: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.slot])), rides: {}, kinds: {}, looks: {},
    sites: {}, zones: { [P.beta.cwd]: 'industry' }, park: { opened: NOW - 40 * 24 * HOUR, items: {}, takings: {} }, city: { items, takings: {} } };
}
function today() {
  const all = agentsDenseTrouble();
  const work = {};
  for (const a of all) (work[a.cwd] ||= []).push([a.key, a.tokensUsed, a.model, [NOW - 3 * HOUR, NOW - 1 * HOUR], ['shell']]);
  return { date: DAY, projects: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.today])), work,
    allTime: Object.fromEntries(Object.values(P).map((p) => [p.cwd, p.allTime])), parkEarned: { prompts: 400, tools: 3000 } };
}
function eventsFor(list) {
  return [
    ['outposts', { here: '', boxes: [] }],
    ['agents', list],
    ['sleepers', []],
    ['rested', []],
    ['lots', Object.values(P).map((p) => ({ cwd: p.cwd, project: p.project, lastSeen: NOW - 60e3 }))],
    ['today', today()],
    ['git', {}],
    ['towns', towns()],
    ['terminals', {}],
  ];
}

// Build a tiny custom stub server that serves our events.
import http from 'node:http';
function startCustom(events) {
  const PUB = path.join(ROOT, 'public');
  const TYPES = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.mp3':'audio/mpeg','.ogg':'audio/ogg','.ttf':'font/ttf' };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const pth = url.pathname;
    if (pth === '/api/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(`retry: 60000\n\n${events.map(([k,v]) => `event: ${k}\ndata: ${JSON.stringify(v)}\n\n`).join('')}event: golden-ready\ndata: {}\n\n`);
      return; // keep open
    }
    if (pth.startsWith('/api/')) { req.resume(); res.writeHead(200, {'content-type':'application/json'}); res.end(req.method==='GET' ? '{}' : '{"ok":true}'); return; }
    let rel; try { rel = pth === '/' ? 'index.html' : decodeURIComponent(pth).replace(/^\/+/, ''); } catch { rel=''; }
    const file = path.resolve(PUB, rel);
    if (!rel || !file.startsWith(PUB + path.sep)) { res.writeHead(404); res.end('not found'); return; }
    fs.readFile(file, (err, buf) => { if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(buf); });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ port: server.address().port, close: () => new Promise(r=>server.close(r)) })));
}

async function frozenTab(browser, url, t) {
  const tab = await browser.page(undefined, { isolated: true });
  await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: freeze(t, 1) });
  await tab.call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await tab.call('Animation.enable');
  await tab.call('Animation.setPlaybackRate', { playbackRate: 0 });
  await tab.go(url);
  await tab.ev('__golden.settle()');
  return tab;
}

async function shoot(name, makeEvents, opts = {}) {
  const stub = await startCustom(makeEvents());
  const browser = await launch({ width: W, height: H, gpu: false });
  try {
    const tab = await frozenTab(browser, `http://127.0.0.1:${stub.port}/?theme=city${opts.query||''}`, opts.t || at(12));
    await tab.ev('__golden.step(120)');
    if (opts.look) {
      await tab.ev(`(() => { const w=malkuth.world; const e=[...w.ents.values()].find(x=>x.a&&x.a.cwd===${JSON.stringify(opts.look.cwd)}); if(e){ const [x,y]=w.feet(e); w.cam={x,y:y-40,z:${opts.look.z}}; w.userMoved=true; w.wake?.(); } })()`);
    }
    if (opts.fit) await tab.ev(`(() => { const w=malkuth.world; w.fit?.(); w.wake?.(); })()`);
    if (opts.zoom) await tab.ev(`(() => { const w=malkuth.world; w.cam.z=${opts.zoom}; w.wake?.(); })()`);
    await tab.ev('__golden.step(90)');
    if (opts.openKey) {
      // open the map key via the page's toggle function (module scope not on window) - call by importing
      await tab.ev(`(async () => { const { toggleMapKey } = await import('/app/mapkey.js'); toggleMapKey(); })()`);
      await tab.ev('__golden.step(30)');
    }
    const { data } = await tab.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const file = path.join(OUT, `${name}.png`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    console.log('wrote', file);
    await tab.close();
  } finally {
    await browser.close();
    await stub.close();
  }
}

const scenarios = [
  { name: 'dense-trouble-day-overview', list: agentsDenseTrouble(), fit: true },
  { name: 'dense-trouble-close-alpha', list: agentsDenseTrouble(), look: { cwd: '/golden/alpha', z: 1.6 } },
  { name: 'dense-trouble-close-alpha-zoomed-out', list: agentsDenseTrouble(), look: { cwd: '/golden/alpha', z: 0.8 } },
  { name: 'worst-day-overview', list: agentsWorstDay(), fit: true },
  { name: 'worst-day-close-alpha', list: agentsWorstDay(), look: { cwd: '/golden/alpha', z: 1.4 } },
  { name: 'dense-trouble-night-overview', list: agentsDenseTrouble(), fit: true, t: at(23) },
];

for (const s of scenarios) {
  await shoot(s.name, () => eventsFor(s.list), s);
}
console.log('done');
