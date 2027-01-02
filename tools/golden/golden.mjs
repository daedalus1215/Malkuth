#!/usr/bin/env node
// The drift check: City (and Japan's eras, Asia's, Matter's scales) drawn from a made-up map at fixed clocks and zooms, and the notes a scripted session plays,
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
import { recordChars } from './chars.mjs';
import { pinFonts, covered } from './fonts.mjs';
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
    { name: `japan-${era}-b`, theme: `japan&era=${era}`, t: at(12), kept: { [`malkuth.asia.${era}.palette`]: 'B' } },
    { name: `japan-${era}-c`, theme: `japan&era=${era}`, t: at(12), kept: { [`malkuth.asia.${era}.palette`]: 'C' } },
    { name: `japan-${era}-close`, theme: `japan&era=${era}`, t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  ]),
  // City · Roman: day, dusk and night, its other palettes, close and far, and its zones
  { name: 'city-roman-day', theme: 'city&era=roman', isolated: true, t: at(12) },
  { name: 'city-roman-dusk', theme: 'city&era=roman', isolated: true, t: at(19.25) },
  { name: 'city-roman-night', theme: 'city&era=roman', isolated: true, t: at(23) },
  { name: 'city-roman-b', theme: 'city&era=roman', isolated: true, t: at(12), kept: { 'malkuth.city.roman.palette': 'B' } },
  { name: 'city-roman-c', theme: 'city&era=roman', isolated: true, t: at(12), kept: { 'malkuth.city.roman.palette': 'C' } },
  { name: 'city-roman-close', theme: 'city&era=roman', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'city-roman-far', theme: 'city&era=roman', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 0.5 } },
  { name: 'city-roman-zones', theme: 'city&era=roman', isolated: true, t: at(12), zones: ZONED },
  { name: 'city-roman-supply', theme: 'city&era=roman', isolated: true, t: at(12), supply: true },
  // City · Western: day, dusk and night, its other palettes, close, far, and its zones (no supply/railway)
  { name: 'city-western-day', theme: 'city&era=western', isolated: true, t: at(12) },
  { name: 'city-western-dusk', theme: 'city&era=western', isolated: true, t: at(19.25) },
  { name: 'city-western-night', theme: 'city&era=western', isolated: true, t: at(23) },
  { name: 'city-western-b', theme: 'city&era=western', isolated: true, t: at(12), kept: { 'malkuth.city.western.palette': 'B' } },
  { name: 'city-western-c', theme: 'city&era=western', isolated: true, t: at(12), kept: { 'malkuth.city.western.palette': 'C' } },
  { name: 'city-western-close', theme: 'city&era=western', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'city-western-far', theme: 'city&era=western', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 0.5 } },
  { name: 'city-western-zones', theme: 'city&era=western', isolated: true, t: at(12), zones: ZONED },
  { name: 'japan-edo-base', theme: 'japan&era=edo', t: at(12), kept: { 'malkuth.asia.edo.keep': 'base' } },
  // the four new zones, each ward's yard piece (yards.js)
  ...['edo', 'sengoku'].map((era) => ({ name: `japan-${era}-zones`, theme: `japan&era=${era}`, t: at(12), zones: ZONED })),
  // Areas: City and each of Japan/Asia's eras (day, close on its building in the area, and one map view)
  ...['city', 'city-roman', 'city-western', 'japan-edo', 'japan-sengoku', 'asia-meiji'].flatMap((sheet) => {
    const [theme, era] = sheet.split('-');
    const query = era ? `${theme}&era=${era}` : theme;
    return [
      { name: `${sheet}-area`, theme: query, isolated: sheet === 'city-roman' || sheet === 'city-western', t: at(12), area: true },
      { name: `${sheet}-area-close`, theme: query, isolated: sheet === 'city-roman' || sheet === 'city-western', t: at(12), area: true, look: { agent: 'claude:alpha-1', z: 2 } },
      { name: `${sheet}-area-view`, theme: query, isolated: sheet === 'city-roman' || sheet === 'city-western', t: at(12), area: true, view: 'tokens' },
    ];
  }),
  // Asia · Meiji (M64): day, dusk and night, its other palettes, close, zones, narrow-gauge railway and electric grid after dark
  { name: 'asia-meiji-day', theme: 'asia&era=meiji', t: at(12) },
  { name: 'asia-meiji-dusk', theme: 'asia&era=meiji', t: at(19.25) },
  { name: 'asia-meiji-night', theme: 'asia&era=meiji', t: at(23) },
  { name: 'asia-meiji-b', theme: 'asia&era=meiji', t: at(12), kept: { 'malkuth.asia.meiji.palette': 'B' } },
  { name: 'asia-meiji-c', theme: 'asia&era=meiji', t: at(12), kept: { 'malkuth.asia.meiji.palette': 'C' } },
  { name: 'asia-meiji-close', theme: 'asia&era=meiji', t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
  { name: 'asia-meiji-zones', theme: 'asia&era=meiji', t: at(12), zones: ZONED },
  { name: 'asia-meiji-railway', theme: 'asia&era=meiji', t: at(12), railway: true, extraSteps: 240 },
  { name: 'asia-meiji-grid', theme: 'asia&era=meiji', t: at(23), supply: true },
  // Matter (#174), each scale: the town fitted, close on a mote, and with a group's Area; Dust far out too (the motes
  // condensed to their anchors). Drawn in software, so Particles: Auto is Light here (no bloom); the motes' physics
  // runs on the frozen clock and seeded random numbers, so it lands the same each run.
  ...['dust', 'cells', 'atoms'].flatMap((era) => [
    { name: `matter-${era}`, theme: `matter&era=${era}`, isolated: true, t: at(12) },
    { name: `matter-${era}-close`, theme: `matter&era=${era}`, isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 2 } },
    { name: `matter-${era}-area`, theme: `matter&era=${era}`, isolated: true, t: at(12), area: true },
    { name: `matter-${era}-history`, theme: `matter&era=${era}`, isolated: true, t: at(12), history: true }, // (gamma's and delta's older sessions as their medium thickening, #208)
    { name: `matter-${era}-pieces`, theme: `matter&era=${era}`, isolated: true, t: at(12), pieces: true }, // (its eight pieces placed: Dust's kinds, each scale's counterpart, #210)
  ]),
  { name: 'matter-dust-far', theme: 'matter&era=dust', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 0.2 } },
  // the glide from Dust to Cells, halfway (0.8 s of its 1.6 s): motes morphing, both mediums crossing (#210). Below the
  // top bar: the change of scale rebuilds its chips, whose CSS glow (held at its start in every other shot) then now
  // and then comes out a compositor frame in, a few pixels that aren't the glide's
  { name: 'matter-glide', theme: 'matter&era=dust', isolated: true, t: at(12), look: { agent: 'claude:alpha-1', z: 1.2 }, glideTo: 'cells', glideSteps: 48, below: 60 },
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
  await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: recordChars }); // (which characters it draws: chars.mjs)
  await tab.call('Page.addScriptToEvaluateOnNewDocument', { source: PINNED }); // (its fonts our own, not the system's: fonts.mjs)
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

async function shoot(browser, port, s) {
  const tab = await frozenTab(browser, `http://127.0.0.1:${port}/?theme=${s.theme}`, s.t, s.kept, { seed: s.seed, isolated: s.isolated });
  await tab.ev('__golden.step(120)'); // (two seconds: the camera's fit, the first frames' caches)
  await aim(tab, s.look);
  if (s.view) {
    await tab.ev(`(async () => {
      const { stepView, viewNow } = await import('/townflow/views.js');
      let n = 0;
      while (viewNow() !== ${JSON.stringify(s.view)} && n++ < 8) stepView(1);
      malkuth.world.wake?.();
    })()`);
  }
  if (s.glideTo) { // (a change of scale, then the frame partway through its glide)
    await tab.ev(`(async () => { const { wearEra } = await import('/app/options.js'); if (!wearEra(${JSON.stringify(s.glideTo)})) throw new Error('no era ' + ${JSON.stringify(s.glideTo)}); })()`);
    await tab.ev(`__golden.step(${Number(s.glideSteps)})`);
  } else await tab.ev('__golden.step(60)');
  if (s.extraSteps) await tab.ev(`__golden.step(${Number(s.extraSteps)})`);
  const clip = s.below ? { clip: { x: 0, y: s.below, width: W, height: H - s.below, scale: 1 } } : {}; // (below: the shot starts under the top bar)
  const { data } = await tab.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, ...clip });
  drew(s.name, await tab.ev('__chars.list()'));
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
  drew(query, await tab.ev('__chars.list()'));
  if (isolated) await tab.close(); // (with its own browser; the others stay open, as they always have)
  return log;
}

// ---------- run ----------

const PINNED = pinFonts();
const DREW = new Map(); // character -> the first shot that drew it
/** The characters shot name drew, taken in. */
function drew(name, list) { for (const ch of list) if (!DREW.has(ch)) DREW.set(ch, name); }

const stub = await start(0);
const browser = await launch({ width: W, height: H, gpu: false });
console.log(`browser: pid ${browser.pid}`);
const failed = [];
try {
  for (const s of SHOTS) {
    if (only && !only.has(s.name)) continue;
    stub.zone(s.zones);
    stub.area(s.area);
    stub.supply(s.supply);
    stub.railway(s.railway);
    stub.history(s.history);
    stub.pieces(s.pieces);
    const png = await shoot(browser, stub.port, s);
    const file = path.join(BASE, `${s.name}.png`);
    fs.writeFileSync(path.join(OUT, `${s.name}.png`), png);
    if (opt.update) { fs.mkdirSync(BASE, { recursive: true }); fs.writeFileSync(file, png); console.log(`wrote ${path.relative(ROOT, file)}`); continue; }
    if (!fs.existsSync(file)) { failed.push(`${s.name}: no baseline (run with --update)`); continue; }
    const c = compare(decode(fs.readFileSync(file)), decode(png));
    if (c.same) { console.log(`ok   ${s.name}`); continue; }
    if (c.diff) fs.writeFileSync(path.join(OUT, `${s.name}.diff.png`), encode(c.diff));
    failed.push(c.size ? `${s.name}: ${c.pixels} pixels differ, in [${c.box.join(', ')}] (see ${path.join(OUT, s.name)}.diff.png)` : `${s.name}: a different size`);
  }
  // the cue logs: City's (as it always was: cues), each of Japan's eras' (spec §5.7: each era's recorded as its baseline), and Matter's scales'
  for (const [name, query, logName, isolated] of [['cues', '?theme=city', 'city-cues.log'], ['city-roman-cues', '?theme=city&era=roman', 'city-roman-cues.log', true],
    ['city-western-cues', '?theme=city&era=western', 'city-western-cues.log', true],
    ['japan-edo-cues', '?theme=japan&era=edo', 'japan-edo-cues.log'], ['japan-sengoku-cues', '?theme=japan&era=sengoku', 'japan-sengoku-cues.log'],
    ['asia-meiji-cues', '?theme=asia&era=meiji', 'asia-meiji-cues.log'],
    ...['dust', 'cells', 'atoms'].map((s) => [`matter-${s}-cues`, `?theme=matter&era=${s}`, `matter-${s}-cues.log`, true])]) { // (Matter's scales: each its own texture, #205)
    if (only && !only.has(name)) continue;
    stub.zone(null);
    stub.area(false);
    stub.supply(false);
    stub.railway(false);
    stub.history(false);
    stub.pieces(false);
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
  await browser.close();
  await stub.close();
}
if (opt.chars) { // (--chars FILE: every character drawn, one a line with its code point and the first shot that drew it)
  const rows = [...DREW].sort(([a], [b]) => a.codePointAt(0) - b.codePointAt(0)).map(([ch, name]) => `U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}\t${ch}\t${name}`);
  fs.writeFileSync(opt.chars, rows.join('\n') + '\n');
  console.log(`${rows.length} characters drawn: ${opt.chars}`);
}
const COVERED = covered();
const IGNORED = new Set(['\uFE0F', '\u200D']); // (an emoji's presentation selector and joiner: no glyph of their own)
const uncovered = [...DREW].filter(([ch]) => !COVERED.has(ch) && !IGNORED.has(ch) && ch.codePointAt(0) > 0x20);
if (uncovered.length) failed.push(`characters the pinned fonts don't cover (add them to tools/golden/fonts/chars.txt, run fonts/build.sh, retake): ${uncovered.map(([ch, n]) => `${ch} U+${ch.codePointAt(0).toString(16).toUpperCase()} (${n})`).join(', ')}`);
if (failed.length) { console.log(`\nDRIFT:\n  ${failed.join('\n  ')}`); process.exit(1); }
console.log(opt.update ? '\nbaselines written' : `\nno drift (drawn in ${OUT})`);
