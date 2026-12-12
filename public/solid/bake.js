// The shared bake cache (public/solid/; built for Warcraft Town, spec §18, and used by Japan's modelled people):
// 3D looks turned into images within Park's limits. A look (its key: subject, band, zoom step, stage, phase, facing,
// season) is baked once at the zoom step at or over the view (0.5, 1, 2, 3), cropped to its solids' bounds, and kept in
// a least-recently-used cache of 64 MB. Baking is spread over frames, a fixed number of solids a frame: a small look
// whole, a big one (the castle) in parts of 40 solids, one a frame, into one kept render target with its depth buffer,
// so its depth is exact and nothing seams. Until a look is baked, the same look at another step stands in, else the
// nearest phase of its loop, else a flat silhouette of its massing (a few inked boxes in its colours); never a blank,
// never the inked drawing. Moving parts are looks with a phase. The canvas, the render target and the shaders are made
// ready at load (prepare), so no bake pays for them.
//
//   const bk = bakery(solids(), { dpr });
//   bk.prepare();                                              // at load
//   // each frame:
//   bk.run();                                                  // this frame's baking, within its budget
//   bk.look(ctx, { subject: 'tower', band: team, stage: 3 }, { wx, wy, B: 100, cy: -70, zoom, put: (f) => ..., colours: { team } });
//
// put(f) puts the look's solids into a frame (solid.js); it's called once a look and step, when it's first asked for.
//
// Team colour drawn on at draw time (the figures): a look asked for with tint: '#rrggbb' is baked once, its team
// material ('team') in white, with a mask of where that material shows; it's drawn, then the mask in the tint over it,
// multiplied, so the eight teams share one image and only the mask is kept for each team (cropped to the team's own
// pixels, at tintRes of the look's resolution: half each way at dpr 2). Images are kept as ImageBitmaps once they're
// made (bitmaps), which draw faster than canvases.
//
// A map view (Town flow's views.js) drawn on at draw time too: a look asked for with view ({ key, fade, tint, k }:
// Field guide's viewState()) is laid from a copy of its image faded toward grey and tinted as dim() fades and tints a
// colour, made in 2D the first time it's wanted so (a few kept a look, one for each town's tint it's drawn in), so a
// view never re-bakes anything. Without one, those copies go.
//
// Lifted from the prototype (prototype/race-agent, prototype-race-inked.html: solid, cacheAdd, otherStep, renderPart,
// partsTarget, finishJob, keepImage, the hall's silhouette), as the spec's §18 decided it.
import * as THREE from './vendor/three.module.js';
import { iso, faceCols } from '../draw.js';
import { box } from '../fieldguide/ink.js';
import { UNIT, LINE, squarePx, projection } from './solid-math.js';
import { STEPS, CACHE_BYTES, IN_VIEW_FRAMES, BUDGET_MS, PART, FRAME_SOLIDS, RECORD_MS, stepFor, lineAt, lookParts, lookOf, bakeKey, bakedSeason, BakeCache, BakeQueue, massBox, projectBounds, cropPlace } from './bake-math.js';

export { STEPS, stepFor, bakeKey, lookOf };

const now = () => performance.now();

/**
 * The bake cache on the 3D renderer S (solid.js solids()). dpr: the screen's density (to 2). maxBytes, frameSolids,
 * part, budgetMs, recordMs: Park's limits and the 3D bake's sizes (bake-math.js). gpuTiming: time each frame's bake renders on the
 * GPU too (a timer query, where there's EXT_disjoint_timer_query_webgl2; to measure, read with gpuTimes()). tintMaterial,
 * tintRes: the material a tinted look's team is, and its mask's resolution (see above). bitmaps: keep ImageBitmaps.
 */
export function bakery(S, { dpr = 1, maxBytes = CACHE_BYTES, frameSolids = FRAME_SOLIDS, part = PART, budgetMs = BUDGET_MS, recordMs = RECORD_MS, gpuTiming = false, tintMaterial = 'team', tintRes = null, bitmaps = typeof createImageBitmap === 'function' } = {}) {
  const r = S.renderer, gl = r.getContext(), pixel = new Uint8Array(4);
  const tq = gpuTiming ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null, pending = [], gpuMs = []; // (timer queries in flight; [frame, ms] read back)
  dpr = Math.min(dpr || 1, 2);
  tintRes ??= dpr >= 2 ? 0.5 : 1; // (at dpr 2 a mask at half the look's resolution is still a map pixel's worth: it fits the cache)
  const free = (x) => { if (!x) return; x.gone = true; if (x.bm) x.bm.close(); if (x.canvas) { x.canvas.width = 0; x.canvas.height = 0; } };
  const cache = new BakeCache(maxBytes, (e) => { free(e); e.shades?.forEach(free); e.views?.forEach(free); if (e.mask) { free(e.mask); e.mask.tints.forEach(free); } }, { inView: IN_VIEW_FRAMES }); // (frees its pixels; what's in view stays, §18)
  /** An image kept: its canvas, swapped for an ImageBitmap of it once that's made (and the canvas freed). */
  const kept = (canvas, x = {}) => {
    x.canvas = canvas;
    if (bitmaps) createImageBitmap(canvas).then((bm) => { if (x.gone) bm.close(); else { x.bm = bm; x.canvas.width = 0; x.canvas.height = 0; x.canvas = null; } }, () => {});
    return x;
  };
  const src = (x) => x.bm || x.canvas;
  const queue = new BakeQueue({ frame: frameSolids, part });
  const masses = new Map(); // (lookOf → its flat silhouette: [{ x, y, w, d, z, h, hex }], derived from its solids)
  let frameNo = 0, target = null, blit = null;
  let cur = { run: 0, record: 0, steps: 0, solids: 0 }; // (this frame's baking so far)
  const stats = { frame: 0, bakeMs: 0, runMs: 0, recordMs: 0, steps: 0, solids: 0, bakes: 0, parts: 0, standIns: { step: 0, silhouette: 0 }, prepareMs: 0, tints: 0, shades: 0, views: 0 };
  const keyed = new WeakMap(); // (a look's parts as the caller keeps them → its key at each step, for keys())

  /** The one render target big looks are baked into, in parts: only ever grown (each bake uses a corner of it). */
  function targetFor(px) {
    if (!target || target.width < px) {
      target?.dispose();
      target = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true, samples: 4 });
    }
    return target;
  }
  /** Copies the render target's corner (px a side) into the shared canvas's, as draw() leaves a look: one quad, no blending. */
  function blitTarget(px) {
    if (!blit) {
      const m = new THREE.ShaderMaterial({
        uniforms: { map: { value: null }, k: { value: 1 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform float k; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv * k); }',
      });
      const scene = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
      q.frustumCulled = false; scene.add(q);
      blit = { m, scene, cam: new THREE.Camera() };
    }
    const c = S.canvas;
    if (c.width < px || c.height < px) r.setSize(Math.max(px, c.width), Math.max(px, c.height), false);
    const H = c.height;
    r.setViewport(0, H - px, px, px); r.setScissor(0, H - px, px, px); r.setScissorTest(true);
    blit.m.uniforms.map.value = target.texture; blit.m.uniforms.k.value = px / target.width;
    r.clear(); r.render(blit.scene, blit.cam);
  }
  const boxes = (items) => items.map(([g, , M]) => {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox;
    return { min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z], M: M.elements };
  });
  /** The shared canvas's corner, cropped to the look's solids, copied into a canvas of its own: the cache's entry. */
  const crop = (place, w = place.sw, h = place.sh) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(S.canvas, place.sx, place.sy, place.sw, place.sh, 0, 0, w, h);
    return c;
  };
  function keepLook(job) {
    const { f, items } = job.data, px = f.px, P = projection(f.at), margin = 2 + Math.ceil(2 * dpr);
    const place = cropPlace(projectBounds(boxes(items), P, px, margin), px, f.at.B);
    const { parts: p, step } = job.data;
    const e = kept(crop(place), { ...p, step, dpr, ...place, B: f.at.B, cy: f.at.cy });
    if (job.data.tint) { // (the mask: drawn again with only the team material showing; the rest still hides what's behind it)
      const team = items.filter((it) => it[1] === tintMaterial);
      if (team.length) {
        const mp = cropPlace(projectBounds(boxes(team), P, px, margin), px, f.at.B);
        const used = [...new Set(items.map((it) => it[1]))].filter((m) => m !== tintMaterial);
        const was = used.map((m) => S.op(m));
        for (const m of used) S.opacity(m, 0);
        timed(() => f.draw());
        used.forEach((m, i) => S.opacity(m, was[i]));
        const mw = Math.max(1, Math.ceil(mp.sw * tintRes)), mh = Math.max(1, Math.ceil(mp.sh * tintRes));
        e.mask = kept(crop(mp, mw, mh), { ...mp, sw: mw, sh: mh, bytes: mw * mh * 4, tints: new Map() });
        e.bytes += e.mask.bytes;
      }
    }
    cache.set(job.key, e);
    stats.bakes++;
  }
  // (its colours set before each render; colours.snow, a look baked in winter's, is the snow on it, not a material: solid.js snow())
  const paint = (colours) => { S.snow?.(colours.snow || null); for (const k in colours) if (k !== 'snow') S.material(k, colours[k]); };
  /**
   * The GPU's time for each frame's rendering, read back when its timer queries are ready (a frame or two later). Only
   * the renders are timed: a query round the copy out of the WebGL canvas reads about a vsync (a wait it's charged
   * with, not work: twelve copies a frame still keep 60 fps), so it would hide what the solids cost.
   */
  function timed(fn) {
    if (!tq) return fn();
    const q = gl.createQuery();
    gl.beginQuery(tq.TIME_ELAPSED_EXT, q); fn(); gl.endQuery(tq.TIME_ELAPSED_EXT);
    pending.push({ q, frame: frameNo });
  }
  function readTimes() {
    while (pending.length && gl.getQueryParameter(pending[0].q, gl.QUERY_RESULT_AVAILABLE)) {
      const { q, frame } = pending.shift();
      const ms = gl.getParameter(tq.GPU_DISJOINT_EXT) ? NaN : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      if (gpuMs.at(-1)?.[0] === frame) gpuMs.at(-1)[1] += ms; else gpuMs.push([frame, ms]);
      gl.deleteQuery(q);
    }
  }

  /** Does one step of the queue (bake-math.js BakeQueue): a whole look, a part of a big one, or its finish. */
  function bakeStep(s) {
    const { f, colours } = s.job.data;
    if (s.kind === 'whole') { paint(colours); timed(() => f.draw()); keepLook(s.job); }
    else if (s.kind === 'part') {
      paint(colours); timed(() => f.draw({ target: targetFor(f.px), from: s.from, to: s.to, clear: s.first })); stats.parts++;
      gl.flush(); // (each part sent on its way in its own frame: else a software GL runs them all at the copy out, in one frame)
    }
    else { timed(() => blitTarget(f.px)); keepLook(s.job); }
  }

  /**
   * This frame's baking: the queue's next steps, a fixed number of solids, never starting one past the budget. Call it
   * once a frame, before the frame's look()s. Its stats are the frame before's, whole: its steps and its recording.
   */
  function run() {
    stats.bakeMs = cur.run + cur.record; stats.runMs = cur.run; stats.recordMs = cur.record; stats.steps = cur.steps; stats.solids = cur.solids;
    frameNo++; cache.frame = frameNo; // (what's drawn from here on is used in this frame)
    const t0 = now();
    let left = queue.frame, s, steps = 0, solids = 0;
    if (tq) readTimes();
    while ((s = queue.next(left, frameNo))) {
      if (steps && now() - t0 >= budgetMs / 2) break; // (a guard only: the GPU's share isn't on this clock)
      bakeStep(s); queue.done(s);
      left -= s.cost; steps++; solids += s.cost;
    }
    cur = { run: now() - t0, record: 0, steps, solids };
    stats.frame = frameNo;
    return stats;
  }

  /** The look's massing, as a few boxes: the subject's own (mass), else one box round most of its solids (massBox). */
  function massOf(look, mass, items, colours) {
    const hexOf = (m) => colours[m] || S.hex(m);
    if (mass) return mass.map((m) => ({ ...m, hex: m.hex || hexOf(m.material) }));
    let v = masses.get(look);
    if (v) return v;
    const b = massBox(boxes(items).map((x, i) => ({ ...x, material: items[i][1] })));
    v = b ? [{ x: b.min[0] / UNIT, y: b.min[1] / UNIT, w: (b.max[0] - b.min[0]) / UNIT, d: (b.max[1] - b.min[1]) / UNIT, z: b.min[2], h: b.max[2] - b.min[2], hex: hexOf(b.material) || '#cccccc' }] : [];
    masses.set(look, v);
    return v;
  }
  /**
   * A kept image darkened by one multiply in shade ('#rrggbb': the night's, as Field guide's dim() takes each colour),
   * its own alpha kept: one copy an image and shade, made again in 2D when the shade changes, so the night never
   * re-bakes it. Two shades are kept an image (the night's, and the night's with an asleep model's darkening on it),
   * so two places showing one look differently don't remake it each frame.
   */
  function shadedOf(e, shade) {
    const list = (e.shades ??= []), i = list.findIndex((x) => x.hex === shade);
    if (i >= 0) { if (i) list.unshift(list.splice(i, 1)[0]); return list[0].canvas; }
    const c = document.createElement('canvas'); c.width = e.sw; c.height = e.sh;
    const x = c.getContext('2d');
    x.drawImage(src(e), 0, 0);
    x.globalCompositeOperation = 'multiply'; x.fillStyle = shade; x.fillRect(0, 0, e.sw, e.sh);
    x.globalCompositeOperation = 'destination-in'; x.drawImage(src(e), 0, 0);
    const made = { hex: shade, canvas: c, bytes: e.sw * e.sh * 4 };
    list.unshift(made);
    const old = list.length > 2 ? list.pop() : null;
    if (old) free(old);
    cache.grow(e.key, made.bytes - (old?.bytes || 0)); stats.shades++;
    return c;
  }
  const VIEWS_KEPT = 6; // (a look's copies in a map view: one for each town's tint it's drawn in, and the fade alone)
  /**
   * A kept image (shaded, if shade) as a map view has it (view: { key, fade, tint: [r, g, b], k }): faded toward grey by
   * a 'saturation' blend, tinted by a 'color' one, its own alpha kept. Kept with it, the last few used.
   */
  function viewedOf(e, shade, view) {
    const id = `${shade || ''}|${view.key}`, list = (e.views ??= []), i = list.findIndex((x) => x.id === id);
    if (i >= 0) { if (i) list.unshift(list.splice(i, 1)[0]); return list[0].canvas; }
    const c = document.createElement('canvas'); c.width = e.sw; c.height = e.sh;
    const x = c.getContext('2d'), from = shade ? shadedOf(e, shade) : src(e);
    x.drawImage(from, 0, 0);
    if (view.fade > 0) { x.globalCompositeOperation = 'saturation'; x.globalAlpha = view.fade; x.fillStyle = '#808080'; x.fillRect(0, 0, e.sw, e.sh); }
    if (view.tint && view.k > 0) { x.globalCompositeOperation = 'color'; x.globalAlpha = view.k; x.fillStyle = `rgb(${view.tint.map(Math.round).join(',')})`; x.fillRect(0, 0, e.sw, e.sh); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(from, 0, 0);
    const made = { id, canvas: c, bytes: e.sw * e.sh * 4 };
    list.unshift(made);
    const old = list.length > VIEWS_KEPT ? list.pop() : null;
    if (old) free(old);
    cache.grow(e.key, made.bytes - (old?.bytes || 0)); stats.views++;
    return c;
  }
  /** A look's map-view copies let go (no view on). */
  function unview(e) {
    cache.grow(e.key, -e.views.reduce((n, x) => n + x.bytes, 0));
    e.views.forEach(free);
    e.views = null;
  }
  const lay = (ctx, e, g, shade = null, view = null) => {
    if (!view && e.views) unview(e);
    ctx.drawImage(view ? viewedOf(e, shade, view) : shade ? shadedOf(e, shade) : src(e), 0, 0, e.sw, e.sh, g[0] - e.B + e.ox, g[1] + e.cy - e.B + e.oy, e.w, e.h);
  };
  /**
   * The team drawn on a tinted look just laid: its mask in the tint, multiplied over the white it was baked in. Each
   * team's copy of the mask is made the first time it's drawn in it, and counted in the cache with its look.
   */
  function tintOn(ctx, e, g, hex) {
    const m = e.mask;
    if (!m) return;
    let t = m.tints.get(hex);
    if (!t) {
      const c = document.createElement('canvas'); c.width = m.sw; c.height = m.sh;
      const cx = c.getContext('2d');
      cx.drawImage(src(m), 0, 0); cx.globalCompositeOperation = 'source-in'; cx.fillStyle = hex; cx.fillRect(0, 0, m.sw, m.sh);
      m.tints.set(hex, (t = kept(c))); cache.grow(e.key, m.bytes); stats.tints++;
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(src(t), 0, 0, m.sw, m.sh, g[0] - e.B + m.ox, g[1] + e.cy - e.B + m.oy, m.w, m.h);
    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Draws a look on the map's context at map point (wx, wy), z up: its image if it's baked at the view's step, else what
   * stands in, asking for the bake. B, cy: its square (±B map pixels round a point cy below its foot, as solid.js's
   * frame). put(f): its solids. colours: named colours set before each render of it ({ team: band }). mass: its own
   * silhouette ([{ x, y, w, d, z, h, material | hex }], grid squares across, pixels up), else one box round its
   * solids. period: its loop's length in phases, so the nearest phase wraps. frame: more of the frame's own (solid.js
   * frame(): K, psi, a figure's scale and facing). tint: the team colour drawn on at draw time (a '#rrggbb'; parts' band
   * empty; see above). shade: the night as one multiply ('#rrggbb', or null by day): the look is baked by day and drawn
   * darkened (not with tint). view: a map view's fade and tint (Field guide's viewState(), or null: see above). parts
   * may be keys(parts), to skip working out the key each time (a crowd's hundreds a frame).
   * Returns 'baked', 'step' or 'silhouette'.
   */
  function look(ctx, parts, { wx = 0, wy = 0, z = 0, B, cy = 0, zoom = 1, put, colours = {}, mass = null, period = 0, frame = null, tint = null, shade = null, view = null }) {
    const step = stepFor(zoom), k = parts.keys ? parts : null;
    const p = k ? k.p : lookParts(parts), key = k ? k.keys[STEPS.indexOf(step)] : bakeKey(p, step, dpr), g = iso(wx, wy, z);
    if (tint && p.band) throw new Error('bake: a tinted look is shared by every team, so its band is empty');
    if (tint && shade) throw new Error('bake: a tinted look takes no shade');
    const e = cache.get(key);
    if (e) { lay(ctx, e, g, shade, view); if (tint) tintOn(ctx, e, g, tint); return 'baked'; }
    let job = queue.has(key) ? queue.add(key, 0, frameNo) : null;
    const o = cache.standIn(p, step, period), lk = lookOf(p);
    // (its solids recorded when it's first asked for, within a frame's share; past it, next frame, if something stands in meanwhile)
    if (!job && ((cur.record < recordMs && cur.run + cur.record < budgetMs * 0.75) || !(o || mass || masses.has(lk)))) {
      const t0 = now();
      const f = S.frame({ ...frame, B, cy, zoom: step, dpr, line: lineAt(step, LINE) });
      put(f);
      const items = f.solids();
      items.sort((a, b) => S.see(a[1]) - S.see(b[1])); // (see-through last: a big look's parts are drawn in order)
      // (a tinted look: its team in white, multiplied by the tint as it's drawn; its mask is a second render of it)
      job = queue.add(key, items.length, frameNo, { f, items, parts: p, step, colours: tint ? { ...colours, [tintMaterial]: '#ffffff' } : { ...colours }, tint: !!tint });
      cur.record += now() - t0;
    }
    if (o) { cache.get(o.key); lay(ctx, o, g, shade, view); if (tint) tintOn(ctx, o, g, tint); stats.standIns.step++; return 'step'; }
    for (const m of massOf(lk, mass, job?.data.items, colours)) box(ctx, wx + m.x, wy + m.y, m.w, m.d, m.h, faceCols(m.hex), z + m.z);
    stats.standIns.silhouette++;
    return 'silhouette';
  }

  /**
   * Makes the canvas, the render target and the shaders ready, so no bake pays for them: the canvas and target grown to
   * the biggest look's square at the top step (B: its half-size; the castle's by default), and every kind of solid
   * drawn once, filled and inked, into both, and copied out.
   */
  function prepare({ B = 185 } = {}) {
    const t0 = now(), px = squarePx(B, STEPS[STEPS.length - 1], dpr), c = S.canvas;
    if (c.width < px || c.height < px) r.setSize(Math.max(px, c.width), Math.max(px, c.height), false);
    targetFor(px);
    S.material('__warm', '#808080').material('__warmsee', '#808080', { see: true });
    const f = S.frame({ B: 20, zoom: 1, dpr: 1 });
    for (const m of ['__warm', '__warmsee']) {
      f.put(S.G.box, m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      f.put(S.G.lathe([[1, 0], [1, 1]]), m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    }
    f.draw();
    f.draw({ target: target, clear: true });
    blitTarget(f.px);
    const k = document.createElement('canvas'); k.width = k.height = 1;
    k.getContext('2d').drawImage(S.canvas, 0, 0, 1, 1, 0, 0, 1, 1);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    stats.prepareMs = now() - t0;
    return stats.prepareMs;
  }

  /** A look's parts worked out once, with its key at each step: pass it to look() in place of the parts. */
  function keys(parts) {
    let k = keyed.get(parts);
    if (!k) { const p = lookParts(parts); k = { p, keys: STEPS.map((s) => bakeKey(p, s, dpr)) }; keyed.set(parts, k); }
    return k;
  }

  return {
    look, run, prepare, keys,
    /** Keeps only this season's images (§17.4: the cache doesn't grow with the seasons). */
    season(s) { const k = bakedSeason(s); cache.retain((e) => e.season === k); },
    /** Forgets every image and every look asked for (a theme worn as another of its sheets: wc3town/js/worn.js). */
    forget() { cache.clear(); queue.clear(); },
    /** The cache's numbers now: bytes, peak, images, evictions; the queue's; and this frame's baking. */
    stats: () => ({ ...stats, bytes: cache.bytes, peak: cache.peak, images: cache.size, evictions: cache.evictions, queued: queue.size, dropped: queue.dropped, targetPx: target?.width || 0 }),
    /** With gpuTiming: [frame, GPU ms] for each frame that baked, as far as they've been read back. */
    gpuTimes: () => gpuMs,
    cache, queue,
  };
}
