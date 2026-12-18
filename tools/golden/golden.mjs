#!/usr/bin/env node
// The drift check: City (and Japan's eras, and Warcraft Town's Human) drawn from a made-up map at fixed clocks and zooms, and the notes a scripted session plays,
// compared with what's committed in test/golden/, exactly (zero pixel tolerance, every note).
//
//   node tools/golden/golden.mjs            check: exits 1, naming what differs, if anything does
//   node tools/golden/golden.mjs --update   writes new baselines (a change on purpose: commit them on their own)
//   node tools/golden/golden.mjs --only city-day,cues   just those (a name ending in * : all that start so, as japan*)
//   node tools/golden/golden.mjs --out <dir>             where to put what was drawn and the differences (a temp dir)
//
// It needs a Chromium (CHROME=<path> to pick one), as tools/profile does, and nothing else: its own stand-in server
// (stub.mjs) on a free port serves public/ and the made-up map (fixture.mjs), so it never touches the live
// map (4747) or anyone's state. The page's clock, random numbers, timers, frames and audio are frozen and
// stepped by hand (freeze.mjs), and canvas is drawn in software at a device pixel ratio of 1, so a run is the same
// pixels every time on one machine. Baselines made on another machine (another Chromium, other fonts) may differ:
// re-baseline there, in its own commit.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, args } from '../profile/browser.mjs';
import { start } from './stub.mjs';
import { freeze } from './freeze.mjs';
import { NOW, agents } from './fixture.mjs';
import { decode, encode, compare } from './png.mjs';

process.env.TZ = 'UTC'; // (the page's local hour is the fixture's: Chromium takes the zone from here)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = path.join(ROOT, 'test/golden');
const W = 1280, H = 800;
const at = (h) => NOW + (h - 12) * 3600e3; // (the fixture's day, at hour h UTC)

// what's drawn: theme, clock, and where the camera looks (null: where the page puts it; else an agent and a zoom); zones:
// the town's zones over the fixture's for that shot alone (project → zone), for the zone building sets
const ZONED = { alpha: 'residential', beta: 'commercial', gamma: 'harbor', delta: 'civic' };
const SHOTS = [
  { name: 'city-day', theme: 'city', t: at(12) },
  { name: 'city-dusk', theme: 'city', t: at(19.25) },
  { name: 'city-night', theme: 'city', t: at(23) },
  { name: 'city-close-day', theme: 'city', t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'city-close-night', theme: 'city', t: at(23), look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'city-industry', theme: 'city', t: at(12), look: { agent: 'claude:beta-1', z: 2 } },
  { name: 'city-far', theme: 'city', t: at(12), look: { agent: 'claude:alpha-1', z: 0.5 } },
  // the four new zones' sets: the town, then close on a home and a shop
  { name: 'city-zones', theme: 'city', t: at(12), zones: ZONED },
  { name: 'city-zones-homes', theme: 'city', t: at(12), zones: ZONED, look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'city-zones-shops', theme: 'city', t: at(23), zones: ZONED, look: { agent: 'claude:beta-1', z: 2 } },
  // Japan, each era: day, dusk and night in its first palette; its other palettes by day; Edo's keep as its base only
  ...['edo', 'sengoku'].flatMap((era) => [
    { name: `japan-${era}-day`, theme: `japan&era=${era}`, t: at(12) },
    { name: `japan-${era}-dusk`, theme: `japan&era=${era}`, t: at(19.25) },
    { name: `japan-${era}-night`, theme: `japan&era=${era}`, t: at(23) },
    { name: `japan-${era}-b`, theme: `japan&era=${era}`, t: at(12), kept: { [`malkuth.japan.${era}.palette`]: 'B' } },
    { name: `japan-${era}-c`, theme: `japan&era=${era}`, t: at(12), kept: { [`malkuth.japan.${era}.palette`]: 'C' } },
    { name: `japan-${era}-close`, theme: `japan&era=${era}`, t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  ]),
  { name: 'japan-edo-base', theme: 'japan&era=edo', t: at(12), kept: { 'malkuth.japan.edo.keep': 'base' } },
  // the four new zones, each ward's yard piece (yards.js)
  ...['edo', 'sengoku'].map((era) => ({ name: `japan-${era}-zones`, theme: `japan&era=${era}`, t: at(12), zones: ZONED })),
  // Warcraft Town's Human, drawn with its 3D bakes: in a browser of its own with WebGL on the CPU (gl: SwiftShader;
  // the shots above keep theirs, with no WebGL, so they don't move), each taken once the bake queue is empty. Each in a
  // browser context of its own. The page's camera at every clock; palettes B and C; close by day
  // and night (towers and signs); the industrial block (works, the castle's yard); far (zoom step 0.5); the Hall ring
  // by ring; a red castle; each season; and another seed.
  ...[
    { name: 'wc3town-human-day', t: at(12) },
    { name: 'wc3town-human-dusk', t: at(19.25) },
    { name: 'wc3town-human-night', t: at(23) },
    { name: 'wc3town-human-b', t: at(12), kept: { 'malkuth.wc3town.human.palette': 'B' } },
    { name: 'wc3town-human-c', t: at(12), kept: { 'malkuth.wc3town.human.palette': 'C' } },
    { name: 'wc3town-human-close-day', t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
    { name: 'wc3town-human-close-night', t: at(23), look: { agent: 'claude:alpha-1', z: 2 } },
    { name: 'wc3town-human-industry', t: at(12), look: { agent: 'claude:beta-1', z: 2 } },
    { name: 'wc3town-human-far', t: at(12), look: { agent: 'claude:alpha-1', z: 0.5 } },
    { name: 'wc3town-human-rings', t: at(12), kept: { 'malkuth.wc3town.human.hall': 'rings' } },
    { name: 'wc3town-human-colour', t: at(12), look: { agent: 'claude:alpha-1', z: 2 }, kept: { 'malkuth.wc3town.human.castleColour': 'red' } },
    ...['spring', 'autumn', 'winter'].map((season) => ({ name: `wc3town-human-${season}`, t: at(12), kept: { 'malkuth.season': season } })),
    { name: 'wc3town-human-winter-night', t: at(23), kept: { 'malkuth.season': 'winter' } },
    { name: 'wc3town-human-seed2', t: at(12), seed: 2 },
    { name: 'wc3town-human-zones', t: at(12), zones: ZONED }, // (the four quarters)
    { name: 'wc3town-human-zones-close', t: at(12), zones: ZONED, look: { agent: 'claude:alpha-1', z: 2 } },
    // its area on the fixture: day, close on its building, and one map view
    { name: 'wc3town-human-area', t: at(12), area: true },
    { name: 'wc3town-human-area-close', t: at(12), area: true, look: { agent: 'claude:alpha-1', z: 2 } },
    { name: 'wc3town-human-area-view', t: at(12), area: true, view: 'tokens' },
  ].map((s) => ({ ...s, theme: 'wc3town', isolated: true, gl: true })),
  // Areas: City and each of Japan's eras (day, close on its building in the area, and one map view)
  ...['city', 'japan-edo', 'japan-sengoku'].flatMap((sheet) => {
    const [theme, era] = sheet.split('-');
    const query = era ? `${theme}&era=${era}` : theme;
    return [
      { name: `${sheet}-area`, theme: query, t: at(12), area: true },
      { name: `${sheet}-area-close`, theme: query, t: at(12), area: true, look: { agent: 'claude:alpha-1', z: 2 } },
      { name: `${sheet}-area-view`, theme: query, t: at(12), area: true, view: 'tokens' },
    ];
  }),
];

const opt = args();
const onlyList = opt.only ? String(opt.only).split(',') : null;
const only = onlyList && { has: (name) => onlyList.some((o) => (o.endsWith('*') ? name.startsWith(o.slice(0, -1)) : name === o)) };
const OUT = opt.out || fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-golden-'));
fs.mkdirSync(OUT, { recursive: true });

/** A tab on url, frozen at t from its first line of code on (random numbers from seed; isolated: a browser of its own). */
async function frozenTab(browser, url, t, kept = null, { seed = 1, isolated = false } = {}) {
  const tab = await browser.page(undefined, { isolated });
  await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: freeze(t, seed) });
  if (kept) await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: `for (const [k, v] of Object.entries(${JSON.stringify(kept)})) localStorage.setItem(k, JSON.stringify(v));` }); // (a setting, as kept)
  await tab.call('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await tab.call('Animation.enable');
  await tab.call('Animation.setPlaybackRate', { playbackRate: 0 }); // (CSS animations run on the real clock: held at their start)
  await tab.go(url);
  await tab.ev('__golden.settle()');
  return tab;
}

async function aim(tab, look) {
  if (!look) return;
  await tab.ev(`(() => {
    const w = malkuth.world;
    const e = w.ents.get(${JSON.stringify(look.agent)});
    if (!e) throw new Error('no agent ' + ${JSON.stringify(look.agent)} + ' to look at');
    const [x, y] = w.feet(e);
    w.cam = { x, y: y - 40, z: ${Number(look.z)} };
    w.userMoved = true;
    w.wake?.();
  })()`);
}

/**
 * Warcraft Town's 3D modules, in step with the frames. The theme loads each the first time it's drawn
 * (wc3town.js lazy(), each race's from its sheet's art: wc3town/human.js), by import(), and takes it up when that resolves: a task, not a microtask, and the frozen page's
 * step() runs its frames as microtasks only (nothing loading, it never waits), so a module asked for mid-step would come
 * in whenever the runner next paused, riding on how the run was split, not on the frames. So, once the page has settled
 * and before any frame: every module the theme lazy-loads (read from its races' sheets, each () => import() there, so
 * a new one is waited for too) is loaded here, and window.__wc3town3d.step(n) steps n frames, each followed by an import() of all of them:
 * done only once any the theme asked for in that frame has resolved (and the theme's taken it up, its asking first).
 * Each module then comes in the frame after its first is drawn, on every run.
 */
async function load3d(tab, name) {
  const n = await tab.ev(`(async () => {
    const theme = '/themes/wc3town.js', src = await (await fetch(theme)).text();
    const sheets = [...src.matchAll(/^import[^;]*from '\\.\\/(wc3town\\/[\\w-]+\\.js)';/gm)].map((m) => '/themes/' + m[1]); // (its races' sheets, and its keys)
    const urls = [];
    for (const f of [theme, ...sheets]) {
      const text = f === theme ? src : await (await fetch(f)).text();
      for (const m of text.matchAll(/\\(\\) => import\\('(\\.\\/[\\w/-]+\\.js)'\\)/g)) urls.push(new URL(m[1], location.origin + f).pathname);
    }
    const all = () => Promise.all(urls.map((u) => import(u)));
    await all();
    window.__wc3town3d = { async step(n = 1) { for (let i = 0; i < n; i++) { await __golden.step(1); await all(); } } };
    return urls.length;
  })()`);
  if (!n) throw new Error(`${name}: no 3D modules found in Warcraft Town's sheets`);
}

/**
 * Warcraft Town's bakes settled: frames stepped (a 60th of a second each: with the clock held, the map isn't
 * drawn again, so nothing bakes) until its bake cache's queue (bakery.js bakeStats(), set as window.__wc3townBakes in a
 * golden page only) is empty and nothing new has been asked for, baked or stood in for over a few frames. The clock is
 * frozen, so no frame's baking is cut short by its budget: how many solids a frame bakes decides how many frames it
 * takes, the same on every run. Fails, naming the shot, if it never empties.
 */
async function settleBakes(tab, name, { cap = 4000, quiet = 4 } = {}) {
  const r = await tab.ev(`(async () => {
    const bakeStats = window.__wc3townBakes;
    if (!bakeStats) return { error: 'no __wc3townBakes: the page never loaded bakery.js' };
    const sig = (s) => [s.queued, s.bakes, s.parts, s.standIns.step, s.standIns.silhouette, s.images].join(',');
    let last = null, still = 0, s = null;
    for (let i = 0; i < ${cap}; i++) {
      await __wc3town3d.step(1);
      s = bakeStats();
      if (!s) return { error: 'no bakery: nothing was baked (no WebGL in this browser, or no model drawn)' };
      const now = sig(s);
      // (empty, and the same over the last few frames: nothing new asked for; a look still stood in for asks again each frame)
      still = s.queued === 0 && now === last ? still + 1 : 0;
      last = now;
      if (still >= ${quiet}) return { frames: i + 1, images: s.images };
    }
    return { error: 'the bake queue never emptied (' + s.queued + ' queued after ${cap} frames)' };
  })()`);
  if (r.error) throw new Error(`${name}: ${r.error}`);
  return r;
}

async function shoot(browser, port, s) {
  const tab = await frozenTab(browser, `http://127.0.0.1:${port}/?theme=${s.theme}`, s.t, s.kept, { seed: s.seed, isolated: s.isolated });
  if (s.gl) await load3d(tab, s.name);
  const step = s.gl ? '__wc3town3d.step' : '__golden.step';
  await tab.ev(`${step}(120)`); // (two seconds: the camera's fit, the first frames' caches)
  await aim(tab, s.look);
  if (s.view) {
    await tab.ev(`(async () => {
      const { stepView, viewNow } = await import('/townflow/views.js');
      let n = 0;
      while (viewNow() !== ${JSON.stringify(s.view)} && n++ < 8) stepView(1);
      malkuth.world.wake?.();
    })()`);
  }
  await tab.ev(`${step}(60)`);
  if (s.gl) await settleBakes(tab, s.name);
  const { data } = await tab.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await tab.close();
  return Buffer.from(data, 'base64');
}

// ---------- the cue log: a scripted session ----------

/** One agent of the fixture's, as the server would send it, in state, as of t. */
const asAt = (a, state, t) => ({ ...a, state, stateSince: t, lastActivityAt: t, tool: state === 'tool' ? { name: 'Bash', cat: 'shell', summary: 'make', intent: 'make', since: t } : null, question: state === 'blocked' ? 'Allow Bash?' : null });

async function cueLog(browser, port, query = '?theme=city', isolated = false) {
  const t0 = at(12);
  const tab = await frozenTab(browser, `http://127.0.0.1:${port}/${query}`, t0, null, { isolated });
  await tab.ev(`(async () => {
    const { store } = await import('/app.js');
    const { unlockAudio } = await import('/app/notify.js');
    const { getTheme } = await import('/world.js');
    store.sound = true;
    unlockAudio();
    const th = getTheme();
    const play = th.sound;
    const r = (v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);
    th.sound = (audio, kind, detail = {}) => {
      __golden.log.push('cue ' + kind + ' ' + JSON.stringify(Object.fromEntries(Object.entries(detail || {}).map(([k, v]) => [k, r(v)]))));
      return play.call(th, audio, kind, detail);
    };
    __golden.log.length = 0;
  })()`);
  await tab.ev('__golden.step(120)');
  const base = agents(t0);
  const fresh = { ...base[0], id: 'claude:alpha-9', key: 'claude:alpha-9', name: 'alpha-9', sessionId: 'alpha-9', pid: 10099, tokensUsed: 5e3, subagents: [] };
  const script = [
    ['a new agent starts thinking', 'thinking'],
    ['it runs a tool', 'tool'],
    ['it needs you', 'blocked'],
    ['it runs a tool again', 'tool'],
    ['it errors', 'error'],
    ['it runs a tool again', 'tool'],
    ['it finishes', 'done'],
  ];
  for (const [what, state] of script) {
    await tab.ev(`(async () => {
      const { onAgents } = await import('/app/needs.js');
      __golden.log.push('## ' + ${JSON.stringify(what)});
      const t = __golden.now;
      onAgents(${JSON.stringify(base)}.concat([${JSON.stringify(fresh)}]).map((a) => a.id === ${JSON.stringify(fresh.id)} ? (${asAt.toString()})(a, ${JSON.stringify(state)}, t) : a));
    })()`);
    await tab.ev('__golden.step(600)'); // (ten seconds: the chime, and a responder's siren as it drives into view)
  }
  const log = (await tab.ev('__golden.log.join("\\n")')) + '\n';
  if (isolated) await tab.close(); // (with its own browser; the others stay open, as they always have)
  return log;
}

// ---------- run ----------

const stub = await start(0);
const browser = await launch({ width: W, height: H, gpu: false });
console.log(`browser: pid ${browser.pid}`);
// (Warcraft Town's: WebGL through SwiftShader, on the CPU, never the GPU; launched only when a gl shot is drawn)
let glBrowser = null;
const glFor = async () => {
  if (!glBrowser) { glBrowser = await launch({ width: W, height: H, gpu: false, webgl: 'swiftshader' }); console.log(`browser (SwiftShader WebGL): pid ${glBrowser.pid}`); }
  return glBrowser;
};
const failed = [];
try {
  for (const s of SHOTS) {
    if (only && !only.has(s.name)) continue;
    stub.zone(s.zones);
    stub.area(s.area);
    const png = await shoot(s.gl ? await glFor() : browser, stub.port, s);
    const file = path.join(BASE, `${s.name}.png`);
    fs.writeFileSync(path.join(OUT, `${s.name}.png`), png);
    if (opt.update) { fs.mkdirSync(BASE, { recursive: true }); fs.writeFileSync(file, png); console.log(`wrote ${path.relative(ROOT, file)}`); continue; }
    if (!fs.existsSync(file)) { failed.push(`${s.name}: no baseline (run with --update)`); continue; }
    const c = compare(decode(fs.readFileSync(file)), decode(png));
    if (c.same) { console.log(`ok   ${s.name}`); continue; }
    if (c.diff) fs.writeFileSync(path.join(OUT, `${s.name}.diff.png`), encode(c.diff));
    failed.push(c.size ? `${s.name}: ${c.pixels} pixels differ, in [${c.box.join(', ')}] (see ${path.join(OUT, s.name)}.diff.png)` : `${s.name}: a different size`);
  }
  // the cue logs: City's (as it always was: cues), each of Japan's eras' (spec §5.7: each era's recorded as its baseline),
  // and Warcraft Town's Human's, in a browser of its own as its shots are
  for (const [name, query, logName, isolated] of [['cues', '?theme=city', 'city-cues.log'], ['japan-edo-cues', '?theme=japan&era=edo', 'japan-edo-cues.log'],
    ['japan-sengoku-cues', '?theme=japan&era=sengoku', 'japan-sengoku-cues.log'],
    ['wc3town-human-cues', '?theme=wc3town&race=human', 'wc3town-human-cues.log', true]]) { // (Warcraft Town's Human: its spec's §13 table, all synthesized and logged)
    if (only && !only.has(name)) continue;
    stub.zone(null);
    stub.area(false);
    const log = await cueLog(browser, stub.port, query, isolated);
    const file = path.join(BASE, logName);
    fs.writeFileSync(path.join(OUT, logName), log);
    if (opt.update) { fs.writeFileSync(file, log); console.log(`wrote ${path.relative(ROOT, file)}`); }
    else if (!fs.existsSync(file)) failed.push(`${name}: no baseline (run with --update)`);
    else {
      const a = fs.readFileSync(file, 'utf8').split('\n'), b = log.split('\n');
      const i = a.findIndex((l, k) => l !== b[k]);
      if (i < 0 && a.length === b.length) console.log(`ok   ${name}`);
      else { const k = i < 0 ? Math.min(a.length, b.length) : i; failed.push(`${name}: line ${k + 1} differs: was "${a[k] ?? '(end)'}", now "${b[k] ?? '(end)'}" (see ${path.join(OUT, logName)})`); }
    }
  }
} finally {
  await glBrowser?.close();
  await browser.close();
  await stub.close();
}
if (failed.length) { console.log(`\nDRIFT:\n  ${failed.join('\n  ')}`); process.exit(1); }
console.log(opt.update ? '\nbaselines written' : `\nno drift (drawn in ${OUT})`);
