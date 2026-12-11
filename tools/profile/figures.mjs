#!/usr/bin/env node
// The Figure's bench gate: how long 600 of Field guide's figures take to draw a frame at zoom 2, in Park's
// guests' size (22px), in the browser Park's shot.mjs uses (headless Chromium, its canvas in software). The gate is
// under 3 ms a frame, timed as profile.mjs times a frame: on the JS side (the canvas rasterizes what it's given later,
// off the clock). With the raster too (the canvas read back each frame, so it has to finish) is shown for reference.
//
// --gpu: on the GPU, as a real browser draws. Careful: on 2026-11-30 runs of it (with a trial of atlas pages for the
// bakes, since reverted) hung this machine's Intel GPU and took the desktop down; don't leave it running unattended.
//
//   node tools/profile/figures.mjs [--gpu] [--n 600] [--zoom 2] [--frames 120] [--fresh] [--url http://127.0.0.1:4747]
//   node tools/profile/figures.mjs --park [--agents 12] [--rain] [--hour 13] [--n 600] [--zoom 2]
//
// --fresh: each figure's kit made afresh each frame (as a crowd may build them), not the same object kept.
// --park: the park's own crowd instead, under Field guide, with made-up agents as shot.mjs has them: every
// guest the park has (copied about to make n, if it has fewer), timed as Figures alone (people.js drawGuestFigure:
// the gate's) and then as the park draws them (gate.js drawGuest: its shadow, its Figure, what it carries, its umbrella
// in the rain: --rain), a third of them carrying something.
//
// It times them drawn live, then baked by step (figure.js bakedFigure, as a crowd's are): the gate is the baked one's,
// once its bakes are made (made first, untimed: in the park they're made over the first frames, 4 ms of them each).
// Needs malkuth running (npm start: on a scratch server, MALKUTH_PORT=<port>) and a Chromium. It opens the park, and
// each frame draws the crowd on a canvas the size of the map's (a mix of the poses: walking, queueing, standing,
// sitting, staff hammering in hi-vis), timing that alone.
import { launch, args, stats, fakeMap, sleep } from './browser.mjs';

const opt = args();
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;
const N = Number(opt.n || 600), ZOOM = Number(opt.zoom || 2), FRAMES = Number(opt.frames || 240);
const browser = await launch({ width: Number(opt.width || 1600), height: Number(opt.height || 1000), gpu: !!opt.gpu }); // (--gpu: on the GPU, as a real browser draws)
try {
  if (opt.park) {
    await park(browser);
    process.exit(0);
  }
  const tab = await browser.page(`${URL0}/?theme=park`);
  for (const baked of [false, true]) {
  const times = await tab.ev(`(async () => {
    const F = await import('/fieldguide/figure.js');
    const { inkZoom } = await import('/fieldguide/ink.js');
    F.clearBakes();
    const cv = document.createElement('canvas');
    cv.width = innerWidth; cv.height = innerHeight;
    document.body.append(cv); // (on the page, as the map's is)
    const ctx = cv.getContext('2d');
    const POSE = ['walk', 'walk', 'walk', 'queue', 'stand', 'sit', 'hammer'];
    const TOPS = ['#e8794a', '#5f86f2', '#2fbfa3', '#e6b333', '#c94a3b', '#8e6bd8', '#3d9be0', '#f08fb0'];
    const crowd = Array.from({ length: ${N} }, (_, i) => {
      const pose = POSE[i % POSE.length];
      const staff = pose === 'hammer';
      return { pose, who: 'guest ' + i, x: 40 + (i % 30) * 25, y: 60 + Math.floor(i / 30) * 22, facing: (i * 0.77) % (Math.PI * 2),
        kit: staff ? { top: '#3d6fb6', vest: '#d6f53b', hat: '#f2c230', holds: 'hammer' } : { top: TOPS[i % TOPS.length] }, ph: i * 0.37 };
    });
    const out = [];
    let warm = ${baked}; // (baked: first every step of every figure baked, unhurried, untimed)
    if (warm) F.clearBakes(1e9);
    await new Promise((done) => {
      let n = 0;
      const frame = (now) => {
        const t = now / 1000;
        if (warm) {
          for (const g of crowd) for (let s = 0; s < 16; s++) {
            F.figure(ctx, g.x, g.y, { who: g.who, kit: g.kit, height: 22, pose: g.pose, facing: g.facing, phase: (s / 16) * ({ walk: Math.PI * 2, hammer: 1 / 0.75, queue: (Math.PI * 2) / 1.3 }[g.pose] || 1), sit: g.pose === 'sit' ? 1 : undefined, baked: true });
          }
          warm = false;
          requestAnimationFrame(frame);
          return;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(${ZOOM}, 0, 0, ${ZOOM}, 0, 0);
        inkZoom(${ZOOM});
        const t0 = performance.now();
        for (const g of crowd) {
          F.figure(ctx, g.x, g.y, { who: g.who, kit: ${opt.fresh ? '{ ...g.kit }' : 'g.kit'}, height: 22, pose: g.pose, facing: g.facing,
            phase: g.pose === 'walk' ? t * 9 + g.ph : t + g.ph, sit: g.pose === 'sit' ? 1 : undefined, baked: ${baked} });
        }
        const t1 = performance.now();
        if (n % 2) ctx.getImageData(0, 0, 1, 1); // (every other frame: the drawing done, not just queued)
        out.push([t1 - t0, performance.now() - t0, n % 2]);
        if (++n < ${FRAMES}) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    cv.remove();
    window.__bakes = F.bakes();
    return out.slice(60); // (after it's warmed up: the first draws of each image are slow)
  })()`);
  if (opt.raw) console.log(times.filter((t) => !t[2]).map((t) => t[0].toFixed(1)).join(" "));
  const js = stats(times.filter((t) => !t[2]).map((t) => t[0])), raster = stats(times.filter((t) => t[2]).map((t) => t[1]));
  console.log(`${N} figures, zoom ${ZOOM}, flat${opt.fresh ? ', kits afresh' : ''}, ${baked ? 'baked' : 'live'}: median ${js.median} ms, p90 ${js.p90} ms, mean ${js.mean} ms a frame (${js.n} frames)`);
  console.log(`  with the raster: median ${raster.median} ms, p90 ${raster.p90} ms`);
  if (baked) console.log(`  bakes kept: ${await tab.ev('window.__bakes')}`);
  if (baked) console.log(Number(js.median) < 3 ? 'gate: passed (under 3 ms)' : 'gate: FAILED (3 ms or more)');
  }
} finally {
  await browser.close();
}

/** --park: the park's own crowd, drawn as the park draws it, timed. */
async function park(browser) {
  const q = `theme=park&art=fieldguide&hour=${Number(opt.hour ?? 13)}${opt.rain ? '&weather=rain&season=summer' : ''}`;
  const tab = await browser.page(`${URL0}/?${q}`);
  await tab.ev(fakeMap(Number(opt.agents || 12)));
  await sleep(6000); // (the sprites load, the crowds gather)
  for (const whole of [false, true]) {
  const times = await tab.ev(`(async () => {
    const { drawGuest } = await import('/themes/park/js/gate.js');
    const { drawGuestFigure } = await import('/themes/park/js/people.js');
    const { CROWDS } = await import('/themes/park/js/crowd.js');
    const { clearBakes, bakes } = await import('/fieldguide/figure.js');
    const { inkZoom } = await import('/fieldguide/ink.js');
    const { iso } = await import('/draw.js');
    const real = [...CROWDS.values()].flatMap((c) => c.guests.filter((g) => !g.gone));
    window.__real = real.length;
    const KINDS = ['balloons', 'icecream', 'drinks', 'maps', 'workshop', 'games'];
    // n of them, copied where there are too few, each as it is (walking, queueing, sat, its facing, what it carries)
    // but laid out over the canvas, all of it on the screen at the zoom (30 across); a third carrying something
    const cv = document.createElement('canvas');
    cv.width = innerWidth; cv.height = innerHeight;
    const across = 30, down = Math.ceil(${N} / across);
    const [sw, sh] = [cv.width / ${ZOOM} / across, cv.height / ${ZOOM} / down];
    const crowd = Array.from({ length: ${N} }, (_, i) => {
      const g = real[i % real.length];
      const k = Math.floor(i / real.length);
      const [sx, sy] = [((i % across) + 0.5) * sw, (Math.floor(i / across) + 0.8) * sh]; // (its feet on the screen, in the map's px)
      return { ...g, x: (sx / 32 + sy / 16) / 2, y: (sy / 16 - sx / 32) / 2, sp: g.sp + k * 1e-3,
        holding: i % 3 ? g.holding : { kind: KINDS[i % KINDS.length], at: 0, until: null, color: '#e0623e' } };
    });
    document.body.append(cv);
    const ctx = cv.getContext('2d');
    clearBakes();
    const out = [];
    await new Promise((done) => {
      let n = 0;
      const frame = () => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.setTransform(${ZOOM}, 0, 0, ${ZOOM}, 0, 0); // (the map's origin at the canvas's corner)
        inkZoom(${ZOOM});
        for (const g of crowd) if (g.moving) g.ph += 0.15; // (walking on)
        const t0 = performance.now();
        if (${whole}) for (const g of crowd) drawGuest(ctx, g);
        else for (const g of crowd) { const [x, y] = iso(g.x, g.y); drawGuestFigure(ctx, g, x, y); }
        const t1 = performance.now();
        if (n % 2) ctx.getImageData(0, 0, 1, 1);
        out.push([t1 - t0, performance.now() - t0, n % 2]);
        if (++n < ${FRAMES}) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    cv.remove();
    window.__bakes = bakes();
    return out.slice(Math.max(60, ${FRAMES} >> 1)); // (its bakes made over the first frames, 4 ms of them each: a crowd walking
    // through all its steps takes some hundreds of frames)
  })()`);
  const js = stats(times.filter((t) => !t[2]).map((t) => t[0])), raster = stats(times.filter((t) => t[2]).map((t) => t[1]));
  console.log(`the park's crowd (${await tab.ev('window.__real')} guests, copied to ${N}), ${whole ? 'as the park draws them' : 'Figures alone'}, zoom ${ZOOM}, ${opt.rain ? 'rain' : 'dry'}, hour ${opt.hour ?? 13}: median ${js.median} ms, p90 ${js.p90} ms, mean ${js.mean} ms a frame (${js.n} frames)`);
  console.log(`  with the raster: median ${raster.median} ms, p90 ${raster.p90} ms`);
  console.log(`  bakes kept: ${await tab.ev('window.__bakes')}`);
  if (!whole) console.log(Number(js.median) < 3 ? 'gate: passed (under 3 ms)' : 'gate: FAILED (3 ms or more)');
  }
  await browser.close();
}
