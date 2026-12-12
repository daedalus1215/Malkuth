// The shared bake cache (public/solid/), its sums (spec §18): what bake.js works out without WebGL, so it can be
// tested on its own. A look's bake key (subject, band, zoom step, stage, phase, facing, season), the
// zoom step a look is baked at, the cache's byte accounting and least-recently-used eviction, what stands in for a look
// not baked yet, a look's bounds projected (to crop its image), and the queue that spreads bakes over frames, a fixed
// number of solids a frame. Lifted from the prototype (prototype/race-agent, prototype-race-inked.html: ZSTEPS steps3,
// CACHE_MAX, cacheAdd, otherStep, boundsOf, renderPart), decided in the spec's §18.

/** The zoom steps a look is baked at: 0.5, 1, 2 and 3 (the map's top zoom). */
export const STEPS = Object.freeze([0.5, 1, 2, 3]);
/** The cache's cap: 64 MB of pixels (Park's limit). Soft for what's in view (IN_VIEW_FRAMES), up to CACHE_CEILING. */
export const CACHE_BYTES = 64 * 2 ** 20;
/**
 * An image drawn in the last this many frames (about 2 s) is in view: never thrown out to make room, so a view that
 * needs more than the cap (a close zoom at dpr 2, its moving parts' phases and all) takes the cache over it, rather
 * than throwing out what's on screen to bake it again, frame after frame (a flicker). Long enough for a moving part's
 * loop to come round.
 */
export const IN_VIEW_FRAMES = 120;
/** Past this many times the cap, the least recently used goes, in view or not: the cache never grows without end. */
export const CACHE_CEILING = 4;
/** Baking's share of a frame, in ms (Park's limit). */
export const BUDGET_MS = 4;
/** A big look is baked in parts of this many solids, one part a frame. */
export const PART = 40;
/** Recording looks' solids (put(), on the CPU) in a frame, at most this many ms; past it they wait a frame. */
export const RECORD_MS = 1;
/** The solids baked in a frame, at most (whole looks and a big look's part together). A look over it is big. */
export const FRAME_SOLIDS = 120;

/**
 * The step a look is baked at, for the view's zoom: the smallest step at or over it, so its image is only ever scaled
 * down, never up (never soft); the top step past the top. The screen's density multiplies the image's pixels, not the
 * step (squarePx), so a step stays a zoom: at dpr 2 a step-2 look is 4 pixels to a map pixel.
 */
export function stepFor(zoom) {
  const z = zoom > 0 ? zoom : 1;
  return STEPS.find((s) => s >= z - 1e-6) ?? STEPS[STEPS.length - 1];
}

/** Field guide's line at a zoom, in map pixels (ink.js: inkZoom(z), then lineWidth(k)): a bake's own, at its step. */
export const lineAt = (z, k = 1) => (Math.min(1.7, Math.max(0.7, 0.95 * z)) / z) * k;

/** Seasons that change a baked look: only winter (§17.4: buildings change only in winter; figures take no snow). */
export const bakedSeason = (season) => (season === 'winter' ? 'winter' : '');

const part = (v, name) => {
  const s = v == null ? '' : String(v);
  if (/[|@]/.test(s)) throw new Error(`bake key: ${name} can't hold | or @ (${s})`);
  return s;
};
/**
 * A look's parts, normalised: subject (needed), band (team colour), stage, phase (an integer step of its loop, 0 for
 * a still look), facing (figures), season (winter or none). Step and dpr are the image's, not the look's.
 */
export function lookParts({ subject, band = '', stage = '', phase = 0, facing = '', season = '' } = {}) {
  if (!subject) throw new Error('bake key: a subject is needed');
  if (!Number.isInteger(phase) || phase < 0) throw new Error(`bake key: phase is a whole step of the loop (${phase})`);
  return { subject: part(subject, 'subject'), band: part(band, 'band'), stage: part(stage, 'stage'), phase, facing: part(facing, 'facing'), season: bakedSeason(season) };
}
/** The look, as a string: every part of the key but the step and dpr (its images at each step share it). */
export const lookOf = (p) => { const l = lookParts(p); return `${l.subject}|${l.band}|${l.stage}|${l.phase}|${l.facing}|${l.season}`; };
/** The look with its phase left out: its loop's images share it (a phase stands in for another). */
export const loopOf = (p) => { const l = lookParts(p); return `${l.subject}|${l.band}|${l.stage}|*|${l.facing}|${l.season}`; };
/** The bake key: the look, at a step (stepFor), on a screen of dpr (to 2, as squarePx). */
export function bakeKey(p, step, dpr = 1) {
  if (!STEPS.includes(step)) throw new Error(`bake key: ${step} is not a zoom step`);
  return `${lookOf(p)}@${step}x${Math.min(dpr || 1, 2)}`;
}

/** How far apart two phases are, round a loop of period steps (0: not a loop, straight). */
export function phaseGap(a, b, period = 0) {
  const d = Math.abs(a - b);
  return period > 0 ? Math.min(d % period, period - (d % period)) : d;
}
const stepGap = (a, b) => Math.abs(Math.log(a / b));

/**
 * The cache: images by bake key, least-recently-used first out, capped at maxBytes of pixels (an image's bytes are
 * its w × h × 4). An entry is { bytes, step, look parts..., ...whatever the caller keeps }. dropped(entry) is told of
 * each entry thrown out (to free its canvas). inView: frames an image counts as in view after it's last used (0: none
 * is, the cap is hard); the caller counts the frames (frame). ceiling: times the cap past which what's in view goes too.
 */
export class BakeCache {
  constructor(maxBytes = CACHE_BYTES, dropped = () => {}, { inView = 0, ceiling = CACHE_CEILING } = {}) {
    this.max = maxBytes; this.dropped = dropped; this.inView = inView; this.ceiling = maxBytes * ceiling;
    this.map = new Map();   // (key → entry, least recently used first)
    this.loops = new Map(); // (loopOf → its keys, to find a stand-in)
    this.bytes = 0; this.evictions = 0; this.peak = 0;
    this.frame = 0; // (the caller's frame count: an entry's used is the frame it was last used in)
  }
  get size() { return this.map.size; }
  has(key) { return this.map.has(key); }
  /** The entry, marked just used; undefined if it isn't kept. */
  get(key) {
    const e = this.map.get(key);
    if (e) { this.map.delete(key); this.map.set(key, e); e.used = this.frame; }
    return e;
  }
  /** Keeps an entry ({ bytes, ...lookParts, step }), then drops the least recently used until under the cap (never it). */
  set(key, e) {
    if (this.map.has(key)) this.remove(key);
    e.key = key; e.loop = loopOf(e); e.used = this.frame;
    this.map.set(key, e); this.bytes += e.bytes;
    (this.loops.get(e.loop) || this.loops.set(e.loop, new Set()).get(e.loop)).add(key);
    this.trim(key);
    return e;
  }
  /** An entry kept grew by bytes (a tinted copy made for it): counted, then the least recently used dropped until under the cap (never it). */
  grow(key, bytes) {
    const e = this.map.get(key);
    if (!e) return;
    e.bytes += bytes; this.bytes += bytes;
    this.trim(key);
  }
  /**
   * Drops the least recently used until under the cap, never keep (the entry just kept or grown). Under the ceiling, it
   * stops at the first in view: what's after it in the map was used later, so it's all in view too.
   */
  trim(keep) {
    for (const [k, e] of this.map) {
      if (this.bytes <= this.max) break;
      if (k === keep) continue;
      if (this.inView && this.bytes <= this.ceiling && this.frame - e.used < this.inView) break;
      this.remove(k); this.evictions++;
    }
    this.peak = Math.max(this.peak, this.bytes);
  }
  remove(key) {
    const e = this.map.get(key);
    if (!e) return;
    this.map.delete(key); this.bytes -= e.bytes;
    const s = this.loops.get(e.loop); s?.delete(key); if (s && !s.size) this.loops.delete(e.loop);
    this.dropped(e);
  }
  /** Drops every entry keep(entry) says no to (another season's, another dpr's); not counted as evictions. */
  retain(keep) { for (const [k, e] of [...this.map]) if (!keep(e)) this.remove(k); }
  clear() { this.retain(() => false); }
  /**
   * What stands in for a look not baked at this step: the same look at the nearest other step (a larger
   * one on a tie: it's scaled down), else the nearest phase of its loop already baked (at this step if it can be, else
   * the nearest step), else null: the caller draws the flat silhouette. Never blank, never the inked drawing.
   */
  standIn(p, step, period = 0) {
    const l = lookParts(p);
    let best = null, score = Infinity;
    for (const k of this.loops.get(loopOf(l)) || []) {
      const e = this.map.get(k);
      if (e.step === step && e.phase === l.phase) continue; // (that's the look itself)
      const same = e.phase === l.phase; // (its loop's entries share every other part)
      // (the same look always wins; then the nearest phase; then the nearest step, larger first)
      const s = (same ? 0 : 1e6 + phaseGap(e.phase, l.phase, period) * 1e3) + stepGap(e.step, step) * 10 + (e.step < step ? 1 : 0);
      if (s < score) { score = s; best = e; }
    }
    return best;
  }
}

const applyM = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]];
/** Each corner of a box [min, max] placed by M (column-major 16): f(x, y, z) for each. */
function corners({ min, max, M }, f) {
  for (let i = 0; i < 8; i++) f(...applyM(M, i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]));
}
/** The solids' box in local units: { min, max }, from each one's own box ({ min, max }) placed by its matrix M. */
export function localBounds(items) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const it of items) corners(it, (...p) => p.forEach((v, i) => { if (v < lo[i]) lo[i] = v; if (v > hi[i]) hi[i] = v; }));
  return { min: lo, max: hi };
}
/**
 * A look's flat silhouette when its subject gives none: one box round the solids that hold most of its volume (share,
 * by their boxes, biggest first, so a bolt or a flag sticking out doesn't stretch it), in the colour holding the most
 * volume. items: { min, max, M, material }. Returns { min, max, material } in local units, or null for no solids.
 */
export function massBox(items, share = 0.9) {
  const all = items.map((it) => {
    const b = localBounds([it]);
    return { ...b, material: it.material, v: Math.max(1e-9, (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * Math.max(1e-3, b.max[2] - b.min[2])) };
  }).sort((a, b) => b.v - a.v);
  if (!all.length) return null;
  const total = all.reduce((a, x) => a + x.v, 0), byMat = new Map();
  for (const x of all) byMat.set(x.material, (byMat.get(x.material) || 0) + x.v);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let sum = 0;
  for (const x of all) {
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], x.min[i]); hi[i] = Math.max(hi[i], x.max[i]); }
    if ((sum += x.v) >= share * total) break;
  }
  return { min: lo, max: hi, material: [...byMat].sort((a, b) => b[1] - a[1])[0][0] };
}
/**
 * Where the solids land in the drawing's square of px pixels a side, through the camera P (solid-math.js projection):
 * [x0, y0, x1, y1] in its pixels (y down), grown by margin for the outline, within the square. Their boxes projected,
 * no pixels read back. Nothing there: a 1 px box at the corner.
 */
export function projectBounds(items, P, px, margin = 3) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of items) corners(it, (x, y, z) => {
    const cx = P[0] * x + P[4] * y + P[8] * z + P[12], cy = P[1] * x + P[5] * y + P[9] * z + P[13], w = P[3] * x + P[7] * y + P[11] * z + P[15];
    const sx = ((cx / w + 1) / 2) * px, sy = ((1 - cy / w) / 2) * px;
    if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
  });
  const c = (v) => Math.min(px, Math.max(0, v));
  const b = [c(Math.floor(x0 - margin)), c(Math.floor(y0 - margin)), c(Math.ceil(x1 + margin)), c(Math.ceil(y1 + margin))];
  return b[2] > b[0] && b[3] > b[1] ? b : [0, 0, 1, 1];
}
/** An image cropped to [x0, y0, x1, y1] of a square of px pixels standing for 2B map pixels: where it goes, in map pixels from the square's corner, and its bytes. */
export function cropPlace([x0, y0, x1, y1], px, B) {
  const k = (2 * B) / px, w = x1 - x0, h = y1 - y0;
  return { sx: x0, sy: y0, sw: w, sh: h, ox: x0 * k, oy: y0 * k, w: w * k, h: h * k, bytes: w * h * 4 };
}

/**
 * The bake queue: looks waiting to be baked, spread over frames. A look of at most `whole` solids is baked whole; a
 * bigger one in parts of `part` solids, one part a frame, into the one kept render target (so one big look at a time),
 * then finished (copied out, costing a part). A frame bakes at most `frame` solids. A look not asked for since the
 * frame before is dropped when its turn comes (the view moved on): an unfinished big one too.
 *
 *   q.add(key, n, now)              // asked for this frame (again: just marks it seen)
 *   let left = q.frame, s;
 *   while ((s = q.next(left, now))) { do s; q.done(s); left -= s.cost; }
 *
 * A step: { key, kind: 'whole' | 'part' | 'finish', from, to, cost, first, job }.
 */
export class BakeQueue {
  constructor({ frame = FRAME_SOLIDS, part = PART, whole = frame } = {}) {
    this.frame = frame; this.part = part; this.whole = Math.min(whole, frame);
    this.jobs = new Map(); // (key → { key, n, i, seen, big, data }, in the order asked for)
    this.big = null;       // (the big look in the render target, if one's started)
    this.dropped = 0;
    this.partsThisFrame = new Set();
  }
  get size() { return this.jobs.size; }
  has(key) { return this.jobs.has(key); }
  /** Asks for a look of n solids to be baked (data: the caller's, kept with it). */
  add(key, n, now, data) {
    const j = this.jobs.get(key);
    if (j) { j.seen = now; return j; }
    const job = { key, n, i: 0, seen: now, big: n > this.whole, data };
    this.jobs.set(key, job);
    return job;
  }
  /** Drops every look asked for (the big one under way too). */
  clear() { for (const key of [...this.jobs.keys()]) this.drop(key); }
  /** Marks a look still wanted this frame. */
  seen(key, now) { const j = this.jobs.get(key); if (j) j.seen = now; }
  drop(key) {
    const j = this.jobs.get(key);
    if (!j) return;
    this.jobs.delete(key); this.dropped++;
    if (this.big === j) this.big = null;
  }
  /** The next step that fits in `left` solids this frame (now), or null: the frame's baking is done. */
  next(left, now) {
    if (this.frameNow !== now) { this.frameNow = now; this.partsThisFrame.clear(); this.took = 0; }
    for (const j of [...this.jobs.values()]) if (j.seen < now - 1) this.drop(j.key);
    const fits = (cost) => cost <= left || this.took === 0;
    // the big look under way first: one part (or its finish) a frame
    const b = this.big;
    if (b && !this.partsThisFrame.has(b.key)) {
      const cost = this.part;
      if (fits(cost)) return b.i >= b.n
        ? { key: b.key, kind: 'finish', from: b.n, to: b.n, cost, first: false, job: b }
        : { key: b.key, kind: 'part', from: b.i, to: Math.min(b.n, b.i + this.part), cost: Math.min(this.part, b.n - b.i), first: b.i === 0, job: b };
    }
    for (const j of this.jobs.values()) {
      if (j.big) {
        if (this.big || this.partsThisFrame.size) continue; // (one big look at a time, one part a frame)
        if (!fits(this.part)) continue;
        return { key: j.key, kind: 'part', from: 0, to: Math.min(j.n, this.part), cost: Math.min(this.part, j.n), first: true, job: j };
      }
      if (fits(j.n)) return { key: j.key, kind: 'whole', from: 0, to: j.n, cost: j.n, first: true, job: j };
    }
    return null;
  }
  /** The step was done: the queue moves on. */
  done(s) {
    const j = s.job;
    this.took += s.cost;
    if (s.kind === 'whole' || s.kind === 'finish') { this.jobs.delete(j.key); if (this.big === j) this.big = null; if (s.kind === 'finish') this.partsThisFrame.add(j.key); return; }
    this.big = j; j.i = s.to; this.partsThisFrame.add(j.key);
  }
}
