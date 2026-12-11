// The bake (PARK.md: Scenery's contract, and An attraction's contract's bake cache): a drawn subject laid down from a
// picture of it, made once for each look, rather than drawn path by path every frame. Scenery is baked (the bench,
// tools/profile/scenery.mjs: a park's 600 trees, bushes and lamps drawn live take about 11 ms a frame, stamped about
// 1.3), and so are the rides and stalls (tools/profile/rides.mjs: 40 ferris wheels running, drawn live, take tens of
// ms a frame; stamped, a fraction of one).
//
// A bake is kept by what it is and by its look: how dark and how warm (Field guide's darkness, in the park's steps),
// the snow and the season, and the zoom to a quarter (the map's scale, times the subject's own). What it is, for
// scenery: its subject, its frame and what that stands for, its band and seed. For an attraction (a ride, a stall): its
// subject, its band, its stage, state and run phase (and a stall's kind and facing; the trim's part, its lights' step
// and facing), never which chat it is, so every chat's wheel in a colour is the one bake. An attraction's bake is cut down to what it drew (its box is the most it
// may draw: its drawing's own points, watched as it draws), as a ride's box is big and mostly sky.
//
// The glows it records (Field guide's light()) are kept with it and drawn live over its stamp, as drawDrawn draws them
// over a drawing. The looks last used are kept (the map's and the console's portrait's, always by day), the rest
// dropped as the dark comes down a step; least recently used dropped past 64 MB of pixels.
//
// Baking takes about 4 ms of any animation frame at most (a bake that would take it past is left to the next frame, by
// how long that subject's last took; the first in a frame always goes). Past that, scenery not baked yet is drawn live this frame; an attraction shows the
// nearest phase of its run already baked, or its idle, and only if it has neither is it baked anyway: never a blank.
//
// Off the main thread, where the browser can: a bake is mostly the canvas rasterizing it, in software on the
// CPU whether or not the map's canvas is on the GPU (a ferris wheel's, about 4 of its 6 ms on a Ryzen 5 2600), so a bake
// not kept yet is asked of a worker (bake-worker.js), given the look to make it in, and kept when it comes back, a frame
// or so later. Meanwhile scenery is drawn live and an attraction stands in with its nearest phase, as when a frame is out
// of time (with 64 asked and not back, the rest wait their turn so); an attraction with nothing to stand in is still
// baked here and now. Where there's no worker (no Worker or OffscreenCanvas, the tests), or it fails, or hangs (its
// oldest ask out past HUNG_MS), or for a subject it can't make, it's baked here, as above. The bench turns it off to bake a whole
// cache at once (offThread).
import { TW, TH } from '../../../draw.js';
import { darkness, warmth, tints, takeLights, drawLights } from '../../../fieldguide/dim.js';
import { snow, setModel } from '../../../fieldguide/snow.js';
import { inkZoomNow } from '../../../fieldguide/ink.js';
import { SEASON } from './seasons.js';

const CAP = 64 * 1024 * 1024; // (bytes of pixels kept, at most)
const LOOKS = 2; // (looks kept: the map's and the portrait's)
const BAKE_MS = 4; // (how long baking may take in any one frame)
const PAD = 12; // (pixels round a subject's box: its shadow, a blossom, a glow's point)
let LOOK_MAP = new Map(); // (look → (what it is → its bake { img, w, h, l, u, z, lights, bytes })), least recently used first
let BYTES = 0;
let budget = BAKE_MS, spent = 0, spentAt = -1;
const COST = new Map(); // (a subject's name → how long its last bake took, ms)
const STATS = { made: 0, forced: 0, stood: 0, away: 0 }; // (bakes made; of them, made past the frame's time with nothing to stand in; stood in for; of those made, made by the worker)
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
// which frame it is: the animation frame's time (the same all through one frame's drawing), or, with none, 16 ms to a frame
const frameNow = (t) => (typeof document !== 'undefined' && document.timeline?.currentTime != null ? document.timeline.currentTime : Math.floor(t / 16));
const canvasOf = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h)
  : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : null);

/**
 * Whether a drawn module's META is an attraction's (a ride's or a stall's), baked to An attraction's contract; or one
 * of the rest of a chat's arcade (its trim, its arch: META.kind 'decor'), baked as its stalls are, so every chat's
 * flags in a colour are one bake too.
 */
const isAttraction = (meta) => meta?.kind === 'ride' || meta?.kind === 'stall' || meta?.kind === 'decor';

/**
 * What a subject's bake holds round its origin (the middle of its footprint, on the ground), in the map's pixels at
 * zoom 1: [left, up, right, down]. From its META: its footprint (size squares a side, or by kind: 3 a ride, 1 else),
 * and its height in tiles, over the footprint's back corner (so what stands at the back of it fits too).
 */
function boxOf(meta = {}) {
  const n = meta.size ?? (meta.kind === 'ride' ? 3 : 1);
  const half = (n * TW) / 2 + PAD;
  return [half, (meta.height ?? 1) * TH + (n * TH) / 2 + PAD, half, (n * TH) / 2 + PAD];
}

/** The look now: how dark and warm, the snow, the season. */
const lookNow = () => `${darkness()}|${warmth()}|${snow()}|${SEASON}`;

/**
 * What a bake is kept by, at zoom z (within its look): scenery's, its frame and all it stands for, its band and seed;
 * an attraction's, the contract's (subject, band, stage, state, phase, and a stall's kind and facing), a run phase that
 * draws the same as another (META.sameAs: the pirate ship's, either side of the top of its swing) kept as that one.
 * phase: in place of args' (an attraction's stand-ins).
 */
function keyOf(name, meta, args, band, seed, z, phase = args.phase) {
  if (isAttraction(meta)) {
    if (meta.sameAs && args.state === 'run') phase = meta.sameAs(Number(phase) || 0); // (a phase drawn as another is)
    return `${name}|${band ?? ''}|${z}|${args.kind ?? ''}|${args.facing ?? ''}|${args.stage ?? ''}|${args.state ?? ''}|${phase ?? 0}`;
  }
  return `${name}|${args.frame}|${args.facing ?? ''}|${phase ?? ''}|${args.kind ?? ''}|${band ?? ''}|${seed ?? ''}|${z}`;
}

function drop(look) {
  for (const e of LOOK_MAP.get(look)?.values() || []) BYTES -= e.bytes;
  LOOK_MAP.delete(look);
}
/** The bakes of look (made the most recently used look), the oldest looks past LOOKS dropped. */
function bakesOf(look) {
  let m = LOOK_MAP.get(look);
  if (m) {
    LOOK_MAP.delete(look);
    LOOK_MAP.set(look, m);
    return m;
  }
  LOOK_MAP.set(look, (m = new Map()));
  while (LOOK_MAP.size > LOOKS) drop(LOOK_MAP.keys().next().value);
  return m;
}
/** Drops the least recently used bakes till what's kept is under CAP. */
function trim() {
  for (const [look, m] of LOOK_MAP) {
    for (const [key, e] of m) {
      if (BYTES <= CAP) return;
      m.delete(key);
      BYTES -= e.bytes;
    }
    if (!m.size) LOOK_MAP.delete(look);
  }
}

/**
 * An attraction's stand-in among bakes while its own isn't baked yet: the nearest phase of its run already baked
 * (either way round the loop), else its idle at the same stage. A phase of its spin-up (state 'spin'): the nearest
 * phase of it already baked, else its loaded (where it spins up from), else its idle. Or null.
 */
function standIn(bakes, name, meta, args, band, z) {
  const run = meta.run || 1;
  const p = Number(args.phase) || 0;
  if (args.state === 'run') {
    for (let d = 1; d <= run / 2; d++) {
      for (const q of [p - d, p + d]) {
        const e = bakes.get(keyOf(name, meta, args, band, 0, z, ((q % run) + run) % run));
        if (e) return e;
      }
    }
  }
  if (args.state === 'spin') {
    for (let d = 1; d < (meta.spin || 1); d++) {
      for (const q of [p - d, p + d]) {
        const e = q >= 0 && q < meta.spin && bakes.get(keyOf(name, meta, args, band, 0, z, q));
        if (e) return e;
      }
    }
    const e = bakes.get(keyOf(name, meta, { ...args, state: 'loaded' }, band, 0, z, 0));
    if (e) return e;
  }
  if (args.state === 'idle' || args.state == null) return null;
  return bakes.get(keyOf(name, meta, { ...args, state: 'idle' }, band, 0, z, 0)) || null;
}

// what draws where, for bounds(): each call's points (x, y pairs, then how far round them it reaches: a radius, a size)
const AT = {
  moveTo: (b, x, y) => b.at(x, y), lineTo: (b, x, y) => b.at(x, y), arcTo: (b, x1, y1, x2, y2) => { b.at(x1, y1); b.at(x2, y2); },
  quadraticCurveTo: (b, cx, cy, x, y) => { b.at(cx, cy); b.at(x, y); },
  bezierCurveTo: (b, ax, ay, bx, by, x, y) => { b.at(ax, ay); b.at(bx, by); b.at(x, y); },
  arc: (b, x, y, r) => { b.at(x - r, y - r); b.at(x + r, y + r); },
  ellipse: (b, x, y, rx, ry) => { const q = Math.max(rx, ry); b.at(x - q, y - q); b.at(x + q, y + q); },
  rect: (b, x, y, w, h) => { b.at(x, y); b.at(x + w, y + h); }, roundRect: (b, x, y, w, h) => { b.at(x, y); b.at(x + w, y + h); },
  fillRect: (b, x, y, w, h) => { b.at(x, y); b.at(x + w, y + h); },
};
/**
 * g, its drawing watched: [the context to draw with (g's calls, passed on), and what it drew over so far: { x0, y0,
 * x1, y1 } in the drawing's own pixels, widened by the widest line, or moved: true if the drawing moved its own
 * transform (then it isn't known)]. So a bake is cut to what it drew without reading its pixels back (which would wait
 * on the GPU).
 */
function bounds(g) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, lw: 0, moved: false, at(x, y) {
    if (x < this.x0) this.x0 = x;
    if (x > this.x1) this.x1 = x;
    if (y < this.y0) this.y0 = y;
    if (y > this.y1) this.y1 = y;
  } };
  const MOVES = new Set(['translate', 'scale', 'rotate', 'transform', 'setTransform', 'resetTransform']);
  const ctx = new Proxy(g, {
    get(t, k) {
      const v = t[k];
      if (typeof v !== 'function') return v;
      if (AT[k]) return (...a) => { AT[k](b, ...a); return v.apply(t, a); };
      if (MOVES.has(k)) b.moved = true;
      return (...a) => v.apply(t, a);
    },
    set(t, k, v) {
      if (k === 'lineWidth' && v > b.lw) b.lw = v;
      t[k] = v;
      return true;
    },
  });
  return [ctx, b];
}

/**
 * The part of img (w by h, drawn at zoom z with its origin l, u in) its drawing drew over (b, from bounds()), cut out:
 * { img, w, h, x, y } (x, y: where the cut's corner was), or null when it isn't known or is nearly all of it anyway.
 */
function cut(img, b, w, h, z, l, u) {
  if (b.moved || !(b.x1 >= b.x0)) return null;
  const m = b.lw / 2 + 1; // (half the widest line, and a pixel for its edge)
  const x0 = Math.max(0, Math.floor((b.x0 - m + l) * z)), y0 = Math.max(0, Math.floor((b.y0 - m + u) * z));
  const x1 = Math.min(w, Math.ceil((b.x1 + m + l) * z)), y1 = Math.min(h, Math.ceil((b.y1 + m + u) * z));
  const cw = Math.max(1, x1 - x0), ch = Math.max(1, y1 - y0);
  if (cw * ch > w * h * 0.9) return null;
  const out = canvasOf(cw, ch);
  if (!out) return null;
  out.getContext('2d').drawImage(img, -x0, -y0);
  return { img: out, w: cw, h: ch, x: x0, y: y0 };
}

/** The bake of mod as args say, in band, seed, at zoom z: drawn now (its entry, not yet kept), or null with no canvas. */
function make(mod, args, band, seed, z) {
  const [l, u, r, d] = boxOf(mod.META);
  const w = Math.ceil((l + r) * z), h = Math.ceil((u + d) * z);
  let img = canvasOf(w, h);
  if (!img) return null;
  const g = img.getContext('2d');
  g.setTransform(z, 0, 0, z, l * z, u * z);
  const [ctx, drew] = isAttraction(mod.META) ? bounds(g) : [g, null];
  takeLights(); // (none left over from before)
  setModel(band || null);
  try { mod.draw(ctx, { ...args, band, seed }); } finally { setModel(null); }
  const lights = takeLights();
  let [bw, bh, bl, bu] = [w, h, l, u];
  const c = drew ? cut(img, drew, w, h, z, l, u) : null;
  if (c) [img, bw, bh, bl, bu] = [c.img, c.w, c.h, l - c.x / z, u - c.y / z];
  STATS.made++;
  return { img: img.transferToImageBitmap ? img.transferToImageBitmap() : img, w: bw, h: bh, l: bl, u: bu, z, lights, bytes: bw * bh * 4 };
}

// ---------- off the main thread ----------

const HUNG_MS = 8000; // (how long the oldest ask may be out before the worker's taken to have hung: a busy park
// on a software canvas, zoomed a step every 0.7 s, had its oldest out 4.1 s at most, so twice that. Given up on, the
// bakes are made here, within BAKE_MS a frame, as before the worker; waited on, scenery is drawn live, ~11 ms a frame)
const ASKS = 64; // (bakes asked of the worker and not back yet, at most: on a busy page the round trip is slow, so it's the
// worker's throughput: 8 took a park's 100 or so 4.5 s to fill on a Ryzen 5 2600's software canvas, 64 about 2)
// the worker, made when first asked; on: whether to ask it (where there's one to be had: not in a worker itself)
const BAKER = { w: null, on: typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof document !== 'undefined', id: 0 };
const ASKED = new Map(); // (look + what it is → { id, look, key, name, at }: asked (at, performance.now()), not back yet)
const HERE = new Set(); // (subjects the worker couldn't make: baked here)

/** The look now, all a worker needs to make a bake in it: how dark and warm, the tints, the snow, the season, the ink. */
const lookState = () => ({ dark: darkness(), warm: warmth(), tints: tints(), snow: snow(), season: SEASON, ink: inkZoomNow() });

/** The worker, made if it isn't yet, or null: none to be had, or it failed. */
function baker() {
  if (!BAKER.on) return null;
  if (BAKER.w) return BAKER.w;
  try {
    BAKER.w = new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' });
  } catch {
    BAKER.on = false;
    return null;
  }
  BAKER.w.onmessage = ({ data }) => took(data);
  BAKER.w.onerror = BAKER.w.onmessageerror = broke; // (it couldn't load, or broke)
  return BAKER.w;
}
/** The worker let go, and what was asked of it: everything is baked here from now on. */
function broke() {
  BAKER.on = false;
  BAKER.w?.terminate();
  BAKER.w = null;
  ASKED.clear();
}
/** Whether the worker has hung (its oldest ask out past HUNG_MS, at time t); if so, it's let go, as one that broke. */
function hung(t) {
  const oldest = ASKED.values().next().value; // (a Map keeps the order they were asked in)
  if (!oldest || t - oldest.at <= HUNG_MS) return false;
  broke();
  return true;
}
/** A bake back from the worker: kept in its look, if that's still kept and it isn't there already. */
function took({ ask, id, e, err }) {
  const a = ASKED.get(ask);
  if (a?.id !== id) return e?.img?.close?.(); // (asked before the cache was cleared)
  ASKED.delete(ask);
  if (err || !e) {
    HERE.add(a.name);
    return;
  }
  const m = LOOK_MAP.get(a.look);
  if (!m || m.has(a.key)) return e.img?.close?.(); // (its look dropped since, or baked here meanwhile)
  m.set(a.key, e);
  BYTES += e.bytes;
  STATS.made++;
  STATS.away++;
  if (BYTES > CAP) trim();
}
/**
 * Asks the worker for mod's bake (subject name, by its name in drawn/index.js) as args say, in look (lookNow's) under
 * key. True if it's asked (now or already), false if it isn't: no worker, too many out (it's asked again at a later
 * frame), or a subject it can't make.
 */
function ask(look, key, name, args, band, seed, z) {
  const k = `${look}#${key}`;
  if (ASKED.has(k)) return true;
  if (ASKED.size >= ASKS || HERE.has(name)) return false;
  const w = baker();
  if (!w) return false;
  const id = ++BAKER.id;
  ASKED.set(k, { id, look, key, name, at: now() });
  w.postMessage({ ask: k, id, name, args: { ...args }, band, seed, z, look: lookState() });
  return true;
}
/** (for the bench: bake off the main thread or not, where it can; off, the worker's let go) Whether it now does. */
function offThread(on = true) {
  BAKER.on = !!on && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof document !== 'undefined';
  if (!BAKER.on && BAKER.w) {
    BAKER.w.terminate();
    BAKER.w = null;
    ASKED.clear();
  }
  return BAKER.on;
}

/**
 * Lays down drawn module mod (subject name), as args say (art.js frameArgs), at screen (x, y) (its origin), in band,
 * scaled by k, from its bake: made now if it isn't yet and this frame has time. An attraction is drawn with seed 0 (its
 * bake is every chat's); while its own isn't baked and the frame's out of time, a stand-in is laid down (standIn), or,
 * with none, it's baked anyway. Returns false when nothing was laid down (draw it live), or for a transform the map
 * can't stamp onto (turned or stretched).
 */
function stampBaked(ctx, mod, name, args, x, y, band, k = 1, seed = 0) {
  const m = ctx.getTransform?.();
  if (!m || m.b || m.c || m.a <= 0 || Math.abs(m.d - m.a) > 1e-6) return false;
  const attraction = isAttraction(mod.META);
  if (attraction) seed = 0;
  const s = m.a * k; // (device pixels to the subject's pixel)
  const z = Math.max(0.25, Math.round(s * 4) / 4);
  const look = lookNow();
  const bakes = bakesOf(look);
  const key = keyOf(name, mod.META, args, band, seed, z);
  let e = bakes.get(key);
  if (e) {
    bakes.delete(key); // (most recently used goes last)
    bakes.set(key, e);
  } else if (BAKER.on && !HERE.has(name) && !hung(now())) { // (made off the main thread: meanwhile scenery's drawn live, an attraction stood in for)
    const sub = attraction ? standIn(bakes, name, mod.META, args, band, z) : null;
    if (sub || !attraction) {
      ask(look, key, name, args, band, seed, z); // (asked now or already; or, with too many out, at a later frame)
      if (!sub) return false;
      STATS.stood++;
      e = sub;
    }
  }
  if (!e) { // (not kept, and not asked of the worker: made here, in this frame's time)
    const t0 = now();
    const fr = frameNow(t0);
    if (fr !== spentAt) { spentAt = fr; spent = 0; }
    if (spent > budget || (spent > 0 && spent + (COST.get(name) ?? 0) > budget)) { // (out of time this frame)
      if (!attraction) return false;
      e = standIn(bakes, name, mod.META, args, band, z);
      if (e) STATS.stood++;
      else STATS.forced++;
    }
    if (!e) {
      e = make(mod, args, band, seed, z);
      if (!e) return false;
      bakes.set(key, e);
      BYTES += e.bytes;
      if (BYTES > CAP) trim();
      const ms = now() - t0;
      COST.set(name, ms);
      spent += ms;
    }
  }
  // on whole device pixels, its origin where it falls
  const f = s / e.z;
  const ox = m.a * x + m.e, oy = m.d * y + m.f;
  ctx.drawImage(e.img, (Math.round(ox - e.l * s) - m.e) / m.a, (Math.round(oy - e.u * s) - m.f) / m.a, (e.w * f) / m.a, (e.h * f) / m.a);
  drawLights(ctx, e.lights, x, y, k);
  return true;
}

/** (for the tests and the bench: everything baked dropped; ms, how long a frame may spend baking) */
function clearBaked(ms = BAKE_MS) {
  LOOK_MAP = new Map();
  BYTES = 0;
  spentAt = -1;
  budget = ms;
  COST.clear();
  ASKED.clear(); // (what comes back of them is let go)
  HERE.clear();
  Object.assign(STATS, { made: 0, forced: 0, stood: 0, away: 0 });
}
/** (how many are baked and their bytes, the looks kept, how many are asked of the worker and not back; how many were made, made past the frame's time, stood in for, made by the worker) */
const baked = () => ({ n: [...LOOK_MAP.values()].reduce((a, m) => a + m.size, 0), bytes: BYTES, looks: LOOK_MAP.size, asked: ASKED.size, ...STATS });

export { CAP, LOOKS, BAKE_MS, HUNG_MS, isAttraction, boxOf, keyOf, make, stampBaked, clearBaked, baked, offThread };
