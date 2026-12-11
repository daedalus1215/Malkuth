#!/usr/bin/env node
// The drawn rides' bench (PARK.md: An attraction's contract, the bake cache): n of a ride (the ferris wheel, or
// --ride <name>, any drawn ride) running at once, in
// four model colours, timed a frame at a time in the browser Park's shot.mjs uses (headless Chromium, its canvas in
// software), as profile.mjs times a frame (the JS side). Four ways: the Blender strip (sprite(), under Blender
// renders), the drawing live every frame, the bake from cold (what the first frames cost while it fills: made off the
// main thread where the browser can, bake.js, else about 4 ms of a frame, and a wheel not baked yet is stood in
// for), and the bake once it's full. With what the cache holds (bytes, against its 64 MB cap: every phase of its run,
// and of its spin-up if it has one, in each colour).
//
//   node tools/profile/rides.mjs [--ride ferris] [--n 40] [--zoom 2] [--frames 240] [--season summer] [--night] [--url http://127.0.0.1:4747]
//
// The gates: 40 running wheels at zoom 2 well under a frame's budget once baked; baking within about 4 ms a
// frame; the cache under 64 MB at zoom 2.
// Needs malkuth running (npm start: on a scratch server, MALKUTH_PORT=<port>) and a Chromium.
import { launch, args, stats } from './browser.mjs';

const opt = args();
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;
const N = Number(opt.n || 40), ZOOM = Number(opt.zoom || 2), FRAMES = Number(opt.frames || 240);
const SEASON = opt.season || 'summer', NIGHT = !!opt.night;
const RIDE = opt.ride || 'ferris';
const browser = await launch({ width: Number(opt.width || 1600), height: Number(opt.height || 1000), gpu: !!opt.gpu });
try {
  const tab = await browser.page(`${URL0}/?theme=park&art=blender`);
  const results = {};
  for (const way of ['blender', 'live', 'cold', 'baked']) {
    results[way] = await tab.ev(`(async () => {
      const P = '/themes/park/js/';
      const { DRAWN } = await import(P + 'drawn/index.js');
      const { drawDrawn, setArt } = await import(P + 'art.js');
      const { clearBaked, baked, offThread } = await import(P + 'bake.js');
      const { ensure, sprite, S } = await import(P + 'sprites.js');
      const { setSeasonNow } = await import(P + 'seasons.js');
      const { NIGHT_TINT, DUSK_TINT } = await import(P + 'night.js');
      const { snowIn } = await import(P + 'palette.js');
      const { setDarkness, setTint, takeLights } = await import('/fieldguide/dim.js');
      const { setSnow } = await import('/fieldguide/snow.js');
      const { inkZoom } = await import('/fieldguide/ink.js');
      while (!ensure()) await new Promise((r) => setTimeout(r, 50));
      const RIDE = ${JSON.stringify(RIDE)};
      const mod = DRAWN[RIDE];
      const { run: RUNS } = (await import(P + 'sprites.js')).S.meta[RIDE]; // (its Blender strip's run frames)
      const BANDS = ['#e9533d', '#3fa9f5', '#4caf50', '#f2c230'];
      const cv = document.createElement('canvas');
      cv.width = innerWidth; cv.height = innerHeight;
      document.body.append(cv); // (on the page, as the map's is)
      const ctx = cv.getContext('2d');
      const Z = ${ZOOM};
      const W = cv.width / Z, H = cv.height / Z;
      const cols = Math.ceil(Math.sqrt(${N} * W / H));
      const wheels = Array.from({ length: ${N} }, (_, i) => ({
        band: BANDS[i % BANDS.length], off: (i * 7) % RUNS,
        x: (W / cols) * ((i % cols) + 0.5), y: 130 + (H / Math.ceil(${N} / cols)) * Math.floor(i / cols) * 0.9,
      })).sort((a, b) => a.y - b.y);
      const look = () => { // (this frame's: the app's own frames set theirs between)
        setSeasonNow(${JSON.stringify(SEASON)});
        setTint(NIGHT_TINT, DUSK_TINT);
        setDarkness(${NIGHT ? 1 : 0}, 0);
        setSnow(snowIn(${JSON.stringify(SEASON)}));
        inkZoom(Z);
      };
      const way = ${JSON.stringify(way)};
      setArt(way === 'blender' ? 'blender' : 'fieldguide');
      clearBaked(); // (4 ms a frame)
      const draw = (w, t) => {
        const p = Math.floor(t * mod.META.fps + w.off);
        if (way === 'blender') return sprite(ctx, RIDE, 'run' + (p % RUNS), w.x, w.y, w.band);
        const args = { frame: 'run' + (p % RUNS), stage: 'open', state: 'run', phase: p % mod.META.run };
        return drawDrawn(ctx, mod, args, w.x, w.y, w.band, 1, 0, way === 'live' ? '' : RIDE);
      };
      if (way === 'baked') {
        ctx.setTransform(Z, 0, 0, Z, 0, 0); look(); clearBaked(1e9); offThread(false); // (all of it baked here, now)
        for (let p = 0; p < mod.META.run; p++) for (const w of wheels) draw(w, p / mod.META.fps);
        for (let p = 0; p < (mod.META.spin || 0); p++) for (const w of wheels) drawDrawn(ctx, mod, { frame: 'spin' + p, stage: 'open', state: 'spin', phase: p }, w.x, w.y, w.band, 1, 0, RIDE);
        window.__full = baked();
        offThread(true);
      }
      const out = [];
      const t00 = performance.now();
      await new Promise((done) => {
        let n = 0;
        const frame = () => {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.setTransform(Z, 0, 0, Z, 0, 0);
          look();
          const made = baked().made;
          const t = (performance.now() - t00) / 1000;
          const t0 = performance.now();
          for (const w of wheels) draw(w, t);
          const t1 = performance.now();
          takeLights();
          out.push([t1 - t0, baked().made - made]);
          if (++n < ${FRAMES}) requestAnimationFrame(frame); else done();
        };
        requestAnimationFrame(frame);
      });
      if (way === 'cold' || way === 'baked') cv.toBlob(() => {}); // (keep it on the page a moment for a look)
      cv.remove();
      const b = baked();
      setArt('blender');
      clearBaked();
      setDarkness(0); setSnow(null); takeLights();
      return { out, baked: b, full: window.__full || null };
    })()`);
  }
  const line = (way, what) => {
    const r = results[way];
    const list = way === 'cold' ? r.out : r.out.slice(60);
    const s = stats(list.map((t) => t[0]));
    console.log(`${N} running ${RIDE}, zoom ${ZOOM}, ${SEASON}${NIGHT ? ' at night' : ''}, ${what}: median ${s.median} ms, p90 ${s.p90} ms, max ${Math.max(...list.map((t) => t[0])).toFixed(2)} ms a frame (${s.n} frames)`);
    return { s, r };
  };
  line('blender', 'Blender strips');
  line('live', 'drawn live');
  const cold = line('cold', 'baked, from cold');
  const baking = cold.r.out.filter((t) => t[1] > 0);
  if (opt.verbose) console.log(baking.map((t) => `${t[0].toFixed(1)}ms/${t[1]}`).join(" "));
  console.log(`  from cold: ${cold.r.baked.made} bakes over ${baking.length} frames (${cold.r.baked.away} made off the main thread, ${cold.r.baked.forced} made with nothing to stand in, ${cold.r.baked.stood} stood in for); the frames that baked: max ${Math.max(0, ...baking.map((t) => t[0])).toFixed(2)} ms`);
  const warm = line('baked', 'baked, full');
  const full = warm.r.full;
  console.log(`  the cache, every phase of every colour baked: ${full.n} bakes, ${(full.bytes / 1048576).toFixed(1)} MB (cap 64 MB)`);
  console.log(Number(warm.s.median) < 3 ? 'gate: passed (well under budget once baked)' : 'gate: FAILED (3 ms or more once baked)');
  console.log(full.bytes < 64 * 1048576 ? 'gate: passed (the cache under 64 MB)' : 'gate: FAILED (the cache over 64 MB)');
} finally {
  await browser.close();
}
