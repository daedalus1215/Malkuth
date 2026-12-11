#!/usr/bin/env node
// Scenery's bench (PARK.md: Scenery's contract): whether Park's drawn scenery is drawn live each frame or baked
// (stamped from a picture made once per look), by how long n of it takes to draw a frame, in the browser Park's
// shot.mjs uses (headless Chromium, its canvas in software). Timed as profile.mjs times a frame: on the JS side (the
// canvas rasterizes what it's given later, off the clock); with the raster too (the canvas read back each frame) for
// reference.
//
//   node tools/profile/scenery.mjs [--n 600] [--zoom 1] [--frames 240] [--season summer] [--night] [--url http://127.0.0.1:4747]
//
// The mix is a park's: mostly the wild trees and bushes (about a tenth of the grass has one), its lamps, and a little of
// what you build (benches, hedges round your rides, a garden, a picnic lawn). It times them drawn live (art.js
// drawDrawn's drawing), then baked (bake.js, as sprite() draws them: each look baked first, untimed, and stamped). The
// gate is the figures' (under 3 ms a frame, for the scenery in view): live misses it, so scenery is baked.
// Needs malkuth running (npm start: on a scratch server, MALKUTH_PORT=<port>) and a Chromium.
import { launch, args, stats } from './browser.mjs';

const opt = args();
const URL0 = opt.url || `http://127.0.0.1:${process.env.MALKUTH_PORT || 4747}`;
const N = Number(opt.n || 600), ZOOM = Number(opt.zoom || 1), FRAMES = Number(opt.frames || 240);
const SEASON = opt.season || 'summer', NIGHT = !!opt.night;
const browser = await launch({ width: Number(opt.width || 1600), height: Number(opt.height || 1000), gpu: false });
try {
  const tab = await browser.page(`${URL0}/?theme=park&art=fieldguide`);
  for (const stamped of [false, true]) {
    const times = await tab.ev(`(async () => {
      const P = '/themes/park/js/';
      const { DRAWN } = await import(P + 'drawn/index.js');
      const { drawDrawn, frameArgs } = await import(P + 'art.js');
      const { clearBaked, baked, offThread } = await import(P + 'bake.js');
      const { setSeasonNow } = await import(P + 'seasons.js');
      const { NIGHT_TINT, DUSK_TINT } = await import(P + 'night.js');
      const { snowIn } = await import(P + 'palette.js');
      const { setDarkness, setTint, takeLights } = await import('/fieldguide/dim.js');
      const { setSnow } = await import('/fieldguide/snow.js');
      const { inkZoom } = await import('/fieldguide/ink.js');
      const MIX = [['tree', 'oak', 45], ['tree', 'pine', 25], ['bush', 'bush', 15], ['lamp', 'lit0', 8], ['bench', 'bench0', 1],
        ['bench', 'bench1', 1], ['bench', 'bench2', 1], ['bench', 'bench3', 1], ['hedge', 'hedge0', 1], ['hedge', 'hedge1', 1],
        ['garden', 'garden', 0.5], ['picnic', 'picnic', 0.5]];
      const total = MIX.reduce((a, m) => a + m[2], 0);
      const pick = (u) => { for (const m of MIX) { if ((u -= m[2] / total) < 0) return m; } return MIX[0]; };
      const cv = document.createElement('canvas');
      cv.width = innerWidth; cv.height = innerHeight;
      document.body.append(cv); // (on the page, as the map's is)
      const ctx = cv.getContext('2d');
      const Z = ${ZOOM};
      const W = cv.width / Z, H = cv.height / Z;
      const things = Array.from({ length: ${N} }, (_, i) => {
        const [name, frame] = pick(((i * 0.6180339887) % 1));
        return { name, frame, x: 30 + ((i * 97) % Math.max(1, W - 60)), y: 60 + ((i * 53) % Math.max(1, H - 80)) };
      }).sort((a, b) => a.y - b.y);
      // the look this frame (as backdropKey and frameNight set it)
      setSeasonNow(${JSON.stringify(SEASON)});
      setTint(NIGHT_TINT, DUSK_TINT);
      setDarkness(${NIGHT ? 1 : 0}, 0);
      setSnow(snowIn(${JSON.stringify(SEASON)}));
      inkZoom(Z);
      // baked: each look baked first (bake.js, as the park's are: made over the first frames, 4 ms of them each), untimed
      clearBaked(${stamped} ? 1e9 : 4);
      offThread(false); // (baked here, as it goes: the bench times the stamps, not the worker)
      const draw = (t, named) => { const mod = DRAWN[t.name]; drawDrawn(ctx, mod, frameArgs(t.name, t.frame, null, mod.META), t.x, t.y, null, 1, 0, named ? t.name : ''); };
      const look = () => { // (this frame's: the app's own frames set theirs between)
        setSeasonNow(${JSON.stringify(SEASON)});
        setTint(NIGHT_TINT, DUSK_TINT);
        setDarkness(${NIGHT ? 1 : 0}, 0);
        setSnow(snowIn(${JSON.stringify(SEASON)}));
        inkZoom(Z);
      };
      if (${stamped}) { ctx.setTransform(Z, 0, 0, Z, 0, 0); look(); for (const t of things) draw(t, true); }
      const out = [];
      await new Promise((done) => {
        let n = 0;
        const frame = () => {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, cv.width, cv.height);
          ctx.setTransform(Z, 0, 0, Z, 0, 0);
          look();
          const t0 = performance.now();
          for (const t of things) {
            draw(t, ${stamped});
          }
          const t1 = performance.now();
          if (n % 2) ctx.getImageData(0, 0, 1, 1); // (every other frame: the drawing done, not just queued)
          out.push([t1 - t0, performance.now() - t0, n % 2]);
          if (++n < ${FRAMES}) requestAnimationFrame(frame); else done();
        };
        requestAnimationFrame(frame);
      });
      cv.remove();
      window.__baked = baked();
      clearBaked();
      offThread(true);
      setDarkness(0); setSnow(null); takeLights();
      return out.slice(60); // (after it's warmed up)
    })()`);
    const js = stats(times.filter((t) => !t[2]).map((t) => t[0])), raster = stats(times.filter((t) => t[2]).map((t) => t[1]));
    console.log(`${N} scenery, zoom ${ZOOM}, ${SEASON}${NIGHT ? ' at night' : ''}, ${stamped ? 'baked' : 'live'}: median ${js.median} ms, p90 ${js.p90} ms, mean ${js.mean} ms a frame (${js.n} frames)`);
    console.log(`  with the raster: median ${raster.median} ms, p90 ${raster.p90} ms`);
    if (stamped) console.log(`  baked: ${JSON.stringify(await tab.ev('window.__baked'))}`);
    if (stamped) console.log(Number(js.median) < 3 ? 'gate: passed (under 3 ms)' : 'gate: FAILED (3 ms or more)');
  }
} finally {
  await browser.close();
}
