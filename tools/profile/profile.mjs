#!/usr/bin/env node
// Profiles the map as a browser draws it: how much CPU the tab costs, how long a frame takes, and which
// functions the time goes to.
//
//   node tools/profile/profile.mjs [--themes city] [--agents 0,12] [--idle] [--churn] [--secs 6] [--dpr 1]
//                                  [--url http://127.0.0.1:4747] [--out <dir>] [--no-gpu]
//
// Needs malkuth running (npm start) and a Chromium (CHROME=<path> to pick one). For each theme and agent count it
// loads the page in a headless tab, waits for it to settle, then records for --secs seconds:
//   browser CPU   all of Chromium's processes (GPU included), as % of one core; a blank tab is ~0
//   main thread   the renderer's main thread, busy %
//   fps, frame    frames drawn, and the time World.draw() took on the JS side (avg and max)
//   ground        times the ground was rebuilt: should be 0 in steady state
// then the functions with the most time, both in themselves (self) and with what they call (total). The raw
// .cpuprofile files are saved to --out (a temp folder by default) for Chromium's DevTools (Performance > Load profile).
//
// --agents 0 is the live map as it is; any other number swaps in that many made-up agents (a busy mix, or all
// idle with --idle; --churn keeps changing their states). Timings swing when other work shares the GPU (a local
// model, a game): compare runs made together, or use ab.mjs, which interleaves the two sides.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, fakeMap, args, sleep } from './browser.mjs';

const opt = args();
const themes = String(opt.themes || 'city').split(',');
const counts = String(opt.agents ?? '0,12').split(',').map(Number);
const SECS = Number(opt.secs || 6);
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;
const OUT = opt.out || fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-cpuprofile-'));
fs.mkdirSync(OUT, { recursive: true });

// counts the frames drawn and the time draw() takes, and every ground rebuild
const INSTRUMENT = `(() => {
  const w = malkuth.world;
  const draw = w.draw.bind(w);
  const build = w.buildGround.bind(w);
  window.__prof = { n: 0, ms: 0, max: 0, ground: 0 };
  w.draw = () => { const a = performance.now(); draw(); const t = performance.now() - a; const p = window.__prof; p.n++; p.ms += t; if (t > p.max) p.max = t; };
  w.buildGround = () => { window.__prof.ground++; return build(); };
})()`;

/** Self and total time per function, from a V8 CPU profile, as [label, share] lists. */
function hotspots(profile, top = 12) {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const label = (cf) => `${cf.functionName || '(anonymous)'} ${cf.url ? `${cf.url.split('/').slice(-2).join('/')}:${cf.lineNumber + 1}` : ''}`.trim();
  const self = new Map();
  const total = new Map();
  let busy = 0;
  profile.samples.forEach((sid, i) => {
    const d = profile.timeDeltas[i] || 0;
    const node = byId.get(sid);
    if (node.callFrame.functionName === '(idle)') return;
    busy += d;
    self.set(label(node.callFrame), (self.get(label(node.callFrame)) || 0) + d);
    const seen = new Set();
    for (let id = sid; id; id = parent.get(id)) {
      const cf = byId.get(id).callFrame;
      const k = label(cf);
      if (!cf.url || seen.has(k)) continue; // the page's own functions, once per sample
      seen.add(k);
      total.set(k, (total.get(k) || 0) + d);
    }
  });
  const rank = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => [k, v / (busy || 1)]);
  return { self: rank(self), total: rank(total) };
}

const browser = await launch({ dpr: Number(opt.dpr || 1), gpu: !opt['no-gpu'] });
try {
  const tab = await browser.page();
  const rows = [];
  for (const theme of themes) {
    for (const n of counts) {
      await tab.go(`${URL0}/?theme=${encodeURIComponent(theme)}`);
      if (n) await tab.ev(fakeMap(n, { idle: !!opt.idle, churn: !!opt.churn }));
      await sleep(2500); // images loaded, layout and camera settled
      await tab.ev(INSTRUMENT);
      const [t0, c0] = [await tab.metric('TaskDuration'), browser.cpu()];
      await tab.call('Profiler.setSamplingInterval', { interval: 200 });
      await tab.call('Profiler.start');
      await sleep(SECS * 1000);
      const { profile } = await tab.call('Profiler.stop');
      const [t1, c1] = [await tab.metric('TaskDuration'), browser.cpu()];
      const p = await tab.ev('window.__prof');
      const ents = await tab.ev('malkuth.world.ents.size');
      const name = `${theme}-${n || 'live'}${opt.idle && n ? '-idle' : ''}`;
      fs.writeFileSync(path.join(OUT, `${name}.cpuprofile`), JSON.stringify(profile));
      const row = {
        run: name, agents: ents,
        'browser CPU': c0 == null ? 'n/a' : `${((100 * (c1 - c0)) / SECS).toFixed(0)}%`,
        'main thread': `${((100 * (t1 - t0)) / SECS).toFixed(0)}%`,
        fps: (p.n / SECS).toFixed(1),
        'frame avg': `${(p.ms / (p.n || 1)).toFixed(1)}ms`,
        'frame max': `${p.max.toFixed(0)}ms`,
        ground: p.ground,
      };
      rows.push(row);
      const h = hotspots(profile);
      console.log(`\n${name}: ${Object.entries(row).slice(1).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
      console.log('  self                                        total');
      for (let i = 0; i < h.self.length; i++) {
        const [sk, sv] = h.self[i];
        const [tk, tv] = h.total[i] || ['', 0];
        console.log(`  ${(sv * 100).toFixed(1).padStart(5)}% ${sk.slice(0, 36).padEnd(36)}  ${tv ? `${(tv * 100).toFixed(1).padStart(5)}% ${tk}` : ''}`);
      }
    }
  }
  console.log();
  console.table(rows);
  console.log(`profiles: ${OUT}`);
} finally {
  await browser.close();
}
