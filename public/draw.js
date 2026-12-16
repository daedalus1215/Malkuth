// Canvas helpers shared by the world and its themes: isometric projection, colours, primitives, labels.

export const TW = 64;
export const TH = 32;

export const SANS = 'ui-sans-serif, system-ui, "Noto Sans", sans-serif';
export const MONO = 'ui-monospace, "JetBrains Mono", monospace';
export const EMOJI = '"Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif';

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const easeOutBack = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;
export const iso = (gx, gy, z = 0) => [((gx - gy) * TW) / 2, ((gx + gy) * TH) / 2 - z];

/**
 * The squares of the world's stepped path from (0, 0) to the square (gx, gy) is in, in order, both ends in: each step
 * the way it has further to go (x, when the two are even). Its steps are counted, not taken till it gets there: walked
 * that way, a target that's no square (a fraction, NaN) is never reached, and the page never comes back; such a one
 * (NaN, Infinity) gives just the start.
 */
export function staircase(gx, gy) {
  const [tx, ty] = [Math.floor(gx), Math.floor(gy)];
  const out = [[0, 0]];
  if (!Number.isFinite(tx) || !Number.isFinite(ty)) return out;
  let [x, y] = [0, 0];
  for (let n = Math.abs(tx) + Math.abs(ty); n > 0; n--) {
    if (Math.abs(tx - x) >= Math.abs(ty - y)) x += Math.sign(tx - x);
    else y += Math.sign(ty - y);
    out.push([x, y]);
  }
  return out;
}

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, f) {
  const [r, g, b] = rgb(hex);
  return `rgb(${clamp(Math.round(r * f), 0, 255)},${clamp(Math.round(g * f), 0, 255)},${clamp(Math.round(b * f), 0, 255)})`;
}
export const alpha = (hex, a) => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};
export function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const f = (n) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}
export const trunc = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');
export const basename = (p) => String(p || '').replace(/\/+$/, '').split('/').pop() || p || '?';

export function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}
export function rr(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}
export function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}
export function glow(ctx, x, y, r, color, sy = 1) {
  if (deferred && ctx === deferred.ctx) {
    // drawn inside a cut-out sprite: a glow there would get outlined too, so it's painted afterwards, over it
    deferred.glows.push([ctx.getTransform(), x, y, r, color, sy]);
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, sy);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}
export const faceCols = (hex, top = 1, left = 0.84, right = 0.66) => ({ top: shade(hex, top), left: shade(hex, left), right: shade(hex, right) });

// ---------- cut-out sprites ----------
// A character drawn straight onto the map melts into it. Drawn this way it's cut out: a dark line round its silhouette
// and a light catching its upper-left edges (the light the boxes are shaded for), at device resolution, so both stay
// one crisp pixel-ish line at any zoom.

const pool = [];
function scratch(i, w, h) {
  let c = pool[i];
  if (!c) c = pool[i] = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  if (c.width < w || c.height < h) {
    c.width = Math.max(c.width, w);
    c.height = Math.max(c.height, h);
  }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  return [c, g];
}
let deferred = null;

// Cut-outs drawn before, by o.key: a sprite that looks the same from frame to frame (a baked strip's frame) is outlined
// once, not ten or twenty blits' worth every frame. Only good at one zoom: a new one empties it, and while the zoom
// is still changing (a wheel or a glide) nothing is kept, since none of it would be drawn again.
const cache = new Map(); // key -> canvas, in device pixels, most recently used last
const CACHE_MAX = 240;
const SETTLE_MS = 400;
let cacheScale = '';
let settleAt = 0;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.71, 0.71], [-0.71, 0.71], [0.71, -0.71], [-0.71, -0.71]];

/**
 * Calls draw(g) with g set up like ctx, and paints the result onto ctx cut out: outlined in o.line (o.width units
 * thick, in ctx's units) and lit along its upper-left edges with o.rim. bounds [x0, y0, x1, y1], in ctx's units, must
 * hold everything draw paints. Glows draw paints are left out of the outline and painted on top. ctx's alpha and
 * filter apply to the whole.
 */
export function cutout(ctx, bounds, draw, o = {}) {
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b);
  const lw = Math.max(1, (o.width ?? 1.3) * k);
  const pad = Math.ceil(lw) + 2;
  const ax = m.a * bounds[0] + m.e;
  const ay = m.d * bounds[1] + m.f;
  // a keyed one sits on whole device pixels, so the one drawing of it fits wherever it goes
  const keyed = !!o.key && !m.b && !m.c;
  const px0 = (keyed ? Math.round(ax) : Math.floor(ax)) - pad;
  const py0 = (keyed ? Math.round(ay) : Math.floor(ay)) - pad;
  const W = keyed ? Math.ceil(m.a * (bounds[2] - bounds[0])) + 2 * pad : Math.ceil(m.a * bounds[2] + m.e) + pad - px0;
  const H = keyed ? Math.ceil(m.d * (bounds[3] - bounds[1])) + 2 * pad : Math.ceil(m.d * bounds[3] + m.f) + pad - py0;
  // skewed or rotated (never, here) or absurdly big: just draw it. Off screen: nothing to do.
  if (m.b || m.c || !(W > 0 && H > 0) || W * H > 4e6) return draw(ctx);
  const cv = ctx.canvas;
  if (cv && (px0 > cv.width || py0 > cv.height || px0 + W < 0 || py0 + H < 0)) return;
  let key = null;
  if (keyed) {
    const scale = `${m.a.toFixed(5)},${m.d.toFixed(5)}`;
    if (scale !== cacheScale) {
      cache.clear();
      cacheScale = scale;
      settleAt = now() + SETTLE_MS;
    }
    key = `${o.key}|${o.line}|${o.width}|${o.rim}`;
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key); // most recently used goes last
      cache.set(key, hit);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(hit, 0, 0, W, H, px0, py0, W, H);
      ctx.restore();
      return;
    }
  }
  const [A, a] = scratch(0, W, H);
  a.setTransform(m.a, 0, 0, m.d, m.e - (keyed ? ax - Math.round(ax) : 0) - px0, m.f - (keyed ? ay - Math.round(ay) : 0) - py0);
  a.imageSmoothingQuality = 'high';
  const prev = deferred;
  const mine = { ctx: a, glows: [] };
  deferred = mine;
  try {
    draw(a);
  } finally {
    deferred = prev;
  }
  const { glows } = mine;
  a.setTransform(1, 0, 0, 1, 0, 0);
  // the outline: the silhouette stamped round a ring, in the line's colour, under the sprite
  const [B, b] = scratch(1, W, H);
  const steps = lw > 2.2 ? [lw / 2, lw] : [lw];
  for (const r of steps) for (const [dx, dy] of RING) b.drawImage(A, 0, 0, W, H, dx * r, dy * r, W, H);
  b.globalCompositeOperation = 'source-in';
  b.fillStyle = o.line || 'rgba(10,12,20,0.9)';
  b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'source-over';
  b.drawImage(A, 0, 0, W, H, 0, 0, W, H);
  if (o.rim) {
    // the rim: the sprite's pixels with nothing up and to the left of them
    const [C, c] = scratch(2, W, H);
    const r = Math.max(1, lw * 0.9);
    c.drawImage(A, 0, 0, W, H, 0, 0, W, H);
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(A, 0, 0, W, H, r, r, W, H);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = o.rim;
    c.fillRect(0, 0, W, H);
    b.globalCompositeOperation = 'source-atop';
    b.drawImage(C, 0, 0, W, H, 0, 0, W, H);
    b.globalCompositeOperation = 'source-over';
  }
  // kept for next time, unless it glows (painted over it afterwards, each frame) or the zoom is still settling
  if (key && !glows.length && now() >= settleAt) {
    const keep = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
    keep.getContext('2d').drawImage(B, 0, 0, W, H, 0, 0, W, H);
    cache.set(key, keep);
    if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(B, 0, 0, W, H, px0, py0, W, H);
  for (const [t, ...args] of glows) {
    ctx.setTransform(t.a, t.b, t.c, t.d, t.e + px0, t.f + py0);
    glow(ctx, ...args);
  }
  ctx.restore();
}

/**
 * Round masses (a canopy, a bush) as one inked shape: each [x, y, rx, ry, fill] is drawn over a dark line round the
 * whole group, and lit on its upper left. Cheap enough for every tree on the map.
 */
export function blobs(ctx, list, ink = 'rgba(8,14,10,0.8)', lw = 1.6) {
  for (const [x, y, rx, ry] of list) ellipse(ctx, x, y, rx + lw, ry + lw, ink);
  for (const [x, y, rx, ry, fill] of list) {
    ellipse(ctx, x, y, rx, ry, fill);
    ellipse(ctx, x - rx * 0.22, y - ry * 0.28, rx * 0.62, ry * 0.55, shade(fill, 1.16));
    ellipse(ctx, x - rx * 0.3, y - ry * 0.42, rx * 0.3, ry * 0.25, shade(fill, 1.3));
  }
}

/** Flat shapes (a pine's tiers, a rock's faces) inked as one: a dark line round the group, then the fills. */
export function inked(ctx, polys, ink = 'rgba(8,14,10,0.8)', lw = 2.4) {
  ctx.lineJoin = 'round';
  ctx.lineWidth = lw;
  ctx.strokeStyle = ink;
  for (const [pts] of polys) {
    poly(ctx, pts);
    ctx.stroke();
  }
  for (const [pts, fill] of polys) poly(ctx, pts, fill);
}

/** A soft contact shadow on the ground, darkest right under (x, y). */
export function softShadow(ctx, x, y, rx, ry, a = 0.45) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.55, `rgba(0,0,0,${a * 0.6})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * The shadow a block of footprint [x, x+w] × [y, y+d] and height h casts on the ground, the light coming from the
 * upper left (as the boxes are shaded): it falls down and to the right, softened at its edges.
 */
export function castShadow(ctx, x, y, w, d, h, a = 0.3) {
  const L = h / 46; // grid units the shadow reaches
  const v = [L * 0.85, -L * 0.2];
  const pts = [];
  for (const [px, py] of [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]) pts.push(iso(px, py), iso(px + v[0], py + v[1]));
  const hull = convexHull(pts);
  // soft edges without a blur filter (which costs a frame's worth of time): the shape stacked at a few sizes about
  // its middle, faint, so it's darkest inside and fades out over a few pixels at the rim
  let cx = 0;
  let cy = 0;
  for (const [px, py] of hull) { cx += px; cy += py; }
  cx /= hull.length;
  cy /= hull.length;
  const n = 4;
  for (let i = 0; i < n; i++) {
    const s = 1.07 - i * 0.045;
    poly(ctx, hull.map(([px, py]) => [cx + (px - cx) * s, cy + (py - cy) * s]), `rgba(8,10,20,${a / n})`);
  }
}
function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up = [];
  for (const q of p.reverse()) {
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

/** Box with footprint [x, x+w] × [y, y+d], from height z to z+h. Draws the three faces a viewer can see. */
export function box(ctx, x, y, w, d, h, c, z = 0) {
  const T = iso(x, y, z + h);
  const R = iso(x + w, y, z + h);
  const B = iso(x + w, y + d, z + h);
  const L = iso(x, y + d, z + h);
  const Rb = iso(x + w, y, z);
  const Bb = iso(x + w, y + d, z);
  const Lb = iso(x, y + d, z);
  poly(ctx, [L, B, Bb, Lb], c.left); // faces +gy (lower left)
  poly(ctx, [R, B, Bb, Rb], c.right); // faces +gx (lower right)
  poly(ctx, [T, R, B, L], c.top);
  if (box.edges && h > 3 && Math.min(w, d) > 0.15) {
    // light catching the near edges of the top and the front corner, and a little darkness where the walls meet
    // the ground: what makes a block read as solid. (Too small to see on keyboards and the like, so not drawn.)
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,248,230,0.2)';
    ctx.beginPath(); ctx.moveTo(L[0], L[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(R[0], R[1]); ctx.moveTo(B[0], B[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.moveTo(Lb[0], Lb[1]); ctx.lineTo(Bb[0], Bb[1]); ctx.lineTo(Rb[0], Rb[1]); ctx.stroke();
  }
}
box.edges = true;
// Quads on a vertical plane, for doors, windows and screens.
export const quadOnY = (ctx, gy, x0, x1, z0, z1, fill) => poly(ctx, [iso(x0, gy, z0), iso(x1, gy, z0), iso(x1, gy, z1), iso(x0, gy, z1)], fill);
export const quadOnX = (ctx, gx, y0, y1, z0, z1, fill) => poly(ctx, [iso(gx, y0, z0), iso(gx, y1, z0), iso(gx, y1, z1), iso(gx, y0, z1)], fill);

// ---------- speech bubbles and tags ----------

export function bubble(ctx, x, y, k, text, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const emoji = o.emoji !== false && /\p{Extended_Pictographic}/u.test(text);
  ctx.font = emoji ? `16px ${EMOJI}` : `800 ${o.size || 13}px ${o.font || SANS}`;
  const w = Math.max(28, ctx.measureText(text).width + 16);
  const h = 26;
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  rr(ctx, -10, -h, w, h, o.radius ?? 10, o.bg || '#f4f1ea');
  ctx.shadowColor = 'transparent';
  if (o.border) {
    ctx.strokeStyle = o.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  poly(ctx, [[-4, -1], [4, -1], [-6, 7]], o.bg || '#f4f1ea');
  ctx.fillStyle = o.fg || '#1b1e27';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, -10 + w / 2, -h / 2 + 1);
  ctx.restore();
}

export function thought(ctx, x, y, k, t, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 8;
  const bg = o.bg || '#f4f1ea';
  rr(ctx, -10, -24, 38, 22, 11, bg);
  ctx.shadowColor = 'transparent';
  ellipse(ctx, -6, 3, 3.4, 3.4, bg);
  ellipse(ctx, -10, 9, 2, 2, bg);
  const [r, g, b] = rgb(o.dot || '#785ac8');
  for (let i = 0; i < 3; i++) {
    const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 5 - i * 0.9));
    ellipse(ctx, -1 + i * 10, -13, 2.6, 2.6, `rgba(${r},${g},${b},${a})`);
  }
  ctx.restore();
}

export function zzz(ctx, x, y, k, t, seed, color = 'rgba(200,210,230,') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.font = `700 10px ${SANS}`;
  for (let i = 0; i < 2; i++) {
    const ph = (t * 0.35 + seed + i * 0.5) % 1;
    ctx.fillStyle = `${color}${0.55 * (1 - ph)})`;
    ctx.fillText('z', 4 + ph * 10 + i * 3, -ph * 18);
  }
  ctx.restore();
}

/**
 * A name tag under something on the map: its dot, its name. o.chip ({ text, hue }): a chip at its end in that hue, as
 * a roster row's group chip is.
 */
export function tag(ctx, x, y, k, text, dot, selected, o = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.font = `600 11px ${o.font || SANS}`;
  const tw = ctx.measureText(text).width;
  const chip = o.chip?.text ? trunc(o.chip.text, 20) : null;
  ctx.font = `600 10px ${o.font || SANS}`;
  const cw = chip ? ctx.measureText(chip).width + 12 : 0;
  ctx.font = `600 11px ${o.font || SANS}`;
  const w = tw + 24 + (chip ? cw + 6 : 0);
  rr(ctx, -w / 2, 0, w, 18, o.radius ?? 9, selected ? (o.selBg || 'rgba(30,40,70,0.95)') : (o.bg || 'rgba(12,15,24,0.8)'));
  ctx.strokeStyle = selected ? (o.selBorder || '#8fb4ff') : (o.border || 'rgba(255,255,255,0.08)');
  ctx.lineWidth = selected ? 1.5 : 1;
  ctx.stroke();
  ellipse(ctx, -w / 2 + 10, 9, 3.5, 3.5, dot);
  ctx.fillStyle = o.fg || '#e6e9f2';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, -w / 2 + 18, 9.5);
  if (chip) {
    const h = o.chip.hue;
    const cx = w / 2 - cw - 4;
    rr(ctx, cx, 3, cw, 12, 6, `hsla(${h}, 60%, 45%, 0.45)`);
    ctx.strokeStyle = `hsl(${h}, 55%, 55%)`;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = `600 10px ${o.font || SANS}`;
    ctx.fillStyle = `hsl(${h}, 80%, 84%)`;
    ctx.fillText(chip, cx + 6, 9.5);
  }
  ctx.restore();
}
