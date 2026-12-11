#!/usr/bin/env node
// A/B: how much faster the map draws one way than another, measured in one tab, switching between the two every
// couple of seconds. Both sides see the same background load (other apps on the GPU, the server, thermal state), so
// it holds up where two separate profile runs swing too much to compare.
//
//   node tools/profile/ab.mjs <experiment> [--agents 12] [--idle] [--cycles 8] [--dpr 1] [--url ...] [--no-gpu]
//   node tools/profile/ab.mjs --theme city --setup '<js>' --a '<js>' --b '<js>'   (an experiment of your own)
//
// An experiment is JS run in the page: setup once, then a and b to switch to each side. A built-in one goes in
// EXPERIMENTS, by name; there are none at the moment.
// Prints draw() time per frame for each side (median, p90, mean) and the main thread's busy %. The world is held at
// its full frame rate throughout, so both sides draw as many frames.
import { launch, fakeMap, args, sleep, stats } from './browser.mjs';

const EXPERIMENTS = {};

const opt = args();
const ex = opt._[0] ? EXPERIMENTS[opt._[0]] : { theme: opt.theme || 'city', setup: opt.setup || '', a: opt.a, b: opt.b, names: ['a', 'b'] };
if (!ex || !ex.a || !ex.b) {
  console.error(`Usage: ab.mjs <experiment> [options] (built in: ${Object.keys(EXPERIMENTS).join(', ') || 'none'}), or --setup/--a/--b (see the top of this file)`);
  process.exit(2);
}
const N = Number(opt.agents ?? 12);
const CYCLES = Number(opt.cycles || 8);
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;

const browser = await launch({ dpr: Number(opt.dpr || 1), gpu: !opt['no-gpu'] });
try {
  const tab = await browser.page(`${URL0}/?theme=${encodeURIComponent(ex.theme)}`);
  if (N) await tab.ev(fakeMap(N, { idle: !!opt.idle }));
  await tab.ev(`(async () => {
    const w = malkuth.world;
    const draw = w.draw.bind(w);
    window.__frames = [];
    w.draw = () => { const t = performance.now(); draw(); window.__frames.push(performance.now() - t); };
    w.wake(1e9);
    ${ex.setup}
  })()`);
  await sleep(3000); // images loaded, camera settled
  const frames = [[], []];
  const busy = [0, 0];
  for (let c = 0; c < CYCLES; c++) {
    for (const side of [0, 1]) {
      await tab.ev(`(async () => { ${side ? ex.b : ex.a}; })()`);
      await sleep(400); // warm up into it (caches refill)
      await tab.ev('window.__frames = []');
      const t0 = await tab.metric('TaskDuration');
      await sleep(2000);
      busy[side] += (await tab.metric('TaskDuration')) - t0;
      frames[side].push(...(await tab.ev('window.__frames')));
    }
    process.stdout.write('.');
  }
  console.log(`\n${opt._[0] || 'custom'}: ${ex.theme}, ${N || 'live'} agents${opt.idle ? ' (idle)' : ''}, DPR ${opt.dpr || 1}, ${CYCLES} cycles`);
  for (const side of [0, 1]) {
    const s = stats(frames[side]);
    console.log(`  ${ex.names[side].padEnd(10)} draw ms  median ${s.median}  p90 ${s.p90}  mean ${s.mean}  (${s.n} frames)  main thread ${((100 * busy[side]) / (CYCLES * 2)).toFixed(0)}%`);
  }
} finally {
  await browser.close();
}
