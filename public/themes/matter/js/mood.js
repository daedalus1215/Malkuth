// Matter's mood (#171's second step, on the #180 prototype): the town as air with light falling through it, not a
// board of tiles. Four layers, each a Town-flow hook:
// - drawGround: the map one dark ground, no tile lines; each lot a pool of faint light where its dust gathers
// - drawLow: a slanted beam of light across the map, and the far dust drifting in it (under the motes)
// - drawAir: a few near specks, large and soft, as if out of focus (over the motes)
// - drawLight: the town's night as before, then a bloom — the frame's bright parts blurred and added back, so light
//   spills: glows haze, trails merge (before the names and bubbles, which stay sharp)
// The Particles setting (fx.level): Light, for a machine without a GPU, thins the far dust and draws no near specks
// and no bloom (the dear part: js/gpu.js); Off takes the dust away too. The ground and the beam stay, being the place,
// not its particles. Each layer shifts with the camera by its depth (DEPTH): the far dust lags the ground, the near
// specks lead it, the beam a little — parallax, so panning shows the air's depth. beamAt says how far into the beam a point is, so a mote passing through it brightens.
import { iso, TW, TH } from '../../../draw.js';
import { drawNight } from '../../../fieldguide/dim.js';
import { noteBloom } from './gpu.js';

const TAU = Math.PI * 2;
const LOT = new Set(['yard', 'deck', 'plaza']); // (a lot's ground and its centre; grass and the streets stay dark)
const SPECKS = { full: { far: 160, near: 16 }, light: { far: 70, near: 0 }, off: { far: 0, near: 0 } };
const BUSY_VS = new Set(['thinking', 'tool', 'responding']);
const COOL = [110, 140, 230]; // (a lot's glow with little done today)
const WARM = [255, 186, 104]; // (and with a full day: amber)
// parallax: how far each layer shifts, of the camera's way from the map's middle (+ lags the ground: further off;
// − leads it: nearer the eye)
const DEPTH = { beam: 0.08, far: 0.2, near: -0.4 };
const BEAM = { angle: 0.95, width: 0.17, alpha: 0.12, length: 1.15 }; // (falling from the upper left, down to the right; its width and length shares of the map's)

/** A seeded random in [0, 1): the dust's places, the same every frame. */
const rand = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The lots' pools of light: connected lot tiles, each cluster's centre and reach (cached per tile list). */
const poolsOf = (() => {
  const cache = new WeakMap();
  return (tiles) => {
    if (cache.has(tiles)) return cache.get(tiles);
    const at = new Map(tiles.filter((t) => LOT.has(t.type)).map((t) => [`${t.x},${t.y}`, t]));
    const seen = new Set();
    const pools = [];
    for (const [k, t0] of at) {
      if (seen.has(k)) continue;
      const stack = [t0];
      seen.add(k);
      let sx = 0;
      let sy = 0;
      const list = [];
      while (stack.length) {
        const t = stack.pop();
        list.push(t);
        sx += t.x + 0.5; sy += t.y + 0.5;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nk = `${t.x + dx},${t.y + dy}`;
          if (at.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(at.get(nk)); }
        }
      }
      const cx = sx / list.length;
      const cy = sy / list.length;
      const r = Math.max(2, ...list.map((t) => Math.hypot(t.x + 0.5 - cx, t.y + 0.5 - cy)));
      pools.push({ cx, cy, r, n: list.length });
    }
    cache.set(tiles, pools);
    return pools;
  };
})();

/** Matter's mood, for one scale: its hooks, reading fx.level (Particles) each frame. */
/** opts, a scale's look over Dust's (all optional): medium [3 colours, middle to edge], edge (its feather's colour),
 * patch(g, pool, i) drawing a lot in place of its pool of light, beam (false: none), far(ctx, x, y, s, lit) drawing a
 * far speck, near (an 'r,g,b' for the near specks), cool and warm (a lot's glow, quiet and busy). */
export function makeMood(fx, opts = {}) {
  const MEDIUM = opts.medium || ['#111729', '#0c1120', '#090d18'];
  const LOW = opts.cool || COOL;
  const HIGH = opts.warm || WARM;
  const NEAR = opts.near || '220,228,255';
  let map = null; // (the map's bounds, from the ground's last laying: where the dust and the beam are spread)
  let now = 0; // (the world's clock, from drawLow: drawAir is given none)
  let cam = [0, 0]; // (the camera's way from the map's middle, in drawing units: from the view transform, each frame)
  /** The camera's way from the map's middle, read off the view the layers are drawn in (the world's: no hook needed). */
  const camOf = (ctx) => {
    const m = ctx.getTransform();
    if (!m.a || !m.d) return [0, 0];
    const [mx, my] = iso((map.minX + map.maxX + 1) / 2, (map.minY + map.maxY + 1) / 2);
    return [(ctx.canvas.width / 2 - m.e) / m.a - mx, (ctx.canvas.height / 2 - m.f) / m.d - my];
  };
  const beamOf = () => {
    const [ax, ay] = iso(map.minX, map.minY);
    const [bx, by] = iso(map.maxX + 1, map.maxY + 1);
    const [cx0] = iso(map.minX, map.maxY + 1);
    const [cx1] = iso(map.maxX + 1, map.minY);
    const span = Math.max(Math.abs(cx1 - cx0), Math.abs(by - ay));
    return { cx: (ax + bx) / 2 - span * 0.08 + cam[0] * DEPTH.beam, cy: (ay + by) / 2 - span * 0.04 + cam[1] * DEPTH.beam, span, w: span * BEAM.width, nx: Math.cos(BEAM.angle + Math.PI / 2), ny: Math.sin(BEAM.angle + Math.PI / 2) };
  };
  // how far into the beam a screen point is: 1 at its middle, 0 outside
  const inBeam = (B, x, y) => {
    const d = (x - B.cx) * B.nx + (y - B.cy) * B.ny;
    const k = Math.abs(d) / (B.w / 2);
    return k >= 1 ? 0 : (1 - k * k);
  };

  function drawGround(g, tiles, bounds) {
    map = bounds;
    // one dark ground over the whole map: no tile, no seam
    const corners = [iso(bounds.minX, bounds.minY), iso(bounds.maxX + 1, bounds.minY), iso(bounds.maxX + 1, bounds.maxY + 1), iso(bounds.minX, bounds.maxY + 1)];
    const [mx, my] = iso((bounds.minX + bounds.maxX + 1) / 2, (bounds.minY + bounds.maxY + 1) / 2);
    const reach = Math.hypot(corners[1][0] - corners[3][0], corners[2][1] - corners[0][1]) / 2;
    const base = g.createRadialGradient(mx, my, 0, mx, my, reach);
    base.addColorStop(0, MEDIUM[0]);
    base.addColorStop(0.7, MEDIUM[1]);
    base.addColorStop(1, MEDIUM[2]);
    g.fillStyle = base;
    g.beginPath();
    corners.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    // its edge feathered into the dark: wide strokes of the sky's colour, fainter the wider, so the map has no rim
    g.save();
    g.lineJoin = 'round';
    g.strokeStyle = opts.edge || '#080b15';
    for (const [lw, a] of [[90, 0.18], [60, 0.22], [34, 0.28], [14, 0.35]]) {
      g.globalAlpha = a;
      g.lineWidth = lw;
      g.stroke();
    }
    g.restore();
    // each lot a pool of faint light, an ellipse as the ground lies (or the scale's own: Cells' tissue)
    if (opts.patch) { poolsOf(tiles).forEach((p, i) => opts.patch(g, p, i)); return true; }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const p of poolsOf(tiles)) {
      const [x, y] = iso(p.cx, p.cy);
      const r = (p.r + 2.5) * (TW / 2) * 1.15;
      g.save();
      g.translate(x, y);
      g.scale(1, TH / TW);
      const pool = g.createRadialGradient(0, 0, 0, 0, 0, r);
      pool.addColorStop(0, 'rgba(110,135,210,0.16)');
      pool.addColorStop(0.6, 'rgba(80,100,170,0.07)');
      pool.addColorStop(1, 'rgba(60,80,140,0)');
      g.fillStyle = pool;
      g.beginPath();
      g.arc(0, 0, r, 0, TAU);
      g.fill();
      g.restore();
    }
    g.restore();
    return true;
  }

  function drawLow(ctx, t) {
    now = t || 0;
    if (!map) return;
    cam = camOf(ctx);
    const B = beamOf();
    const beam = opts.beam !== false;
    const [fx0, fy0] = [cam[0] * DEPTH.far, cam[1] * DEPTH.far];
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // the beam: a long soft shaft of light from the upper left, fading across it and toward both its ends, breathing
    // slowly; and a thin fainter ray beside it, as light through a gap falls
    for (const [off, wk, ak] of beam ? [[0, 1, 1], [B.w * 0.85, 0.3, 0.5]] : []) {
      ctx.save();
      ctx.translate(B.cx + B.nx * off, B.cy + B.ny * off);
      ctx.rotate(BEAM.angle);
      const len = B.span * BEAM.length * 0.5;
      const w = B.w * wk;
      ctx.scale(1, w / len); // (a circle's falloff, stretched long: soft across and at its ends)
      const a = BEAM.alpha * ak * (0.85 + 0.15 * Math.sin(now * 0.25 + off));
      const shaft = ctx.createRadialGradient(0, 0, 0, 0, 0, len);
      shaft.addColorStop(0, `rgba(196,210,255,${a.toFixed(3)})`);
      shaft.addColorStop(0.45, `rgba(190,205,255,${(a * 0.55).toFixed(3)})`);
      shaft.addColorStop(1, 'rgba(190,205,255,0)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.arc(0, 0, len, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // the far dust: specks drifting slowly in the air over the map, bright where the beam catches them
    const n = (SPECKS[fx.level] || SPECKS.full).far;
    const W = map.maxX + 1 - map.minX;
    const H = map.maxY + 1 - map.minY;
    for (let i = 0; i < n; i++) {
      const gx = map.minX + rand(i, 1) * W + Math.sin(now * 0.06 + i) * 0.8;
      const gy = map.minY + rand(i, 2) * H + Math.cos(now * 0.045 + i * 1.3) * 0.8;
      const [x0, y0] = iso(gx, gy);
      const x = x0 + fx0; // (far: lagging the ground as the camera moves)
      const y = y0 + fy0 - 6 - rand(i, 3) * 40 + Math.sin(now * 0.3 + i * 2.1) * 3; // (up in the air, bobbing)
      const lit = beam ? inBeam(B, x, y) : 0;
      const tw = 0.6 + 0.4 * Math.sin(now * (0.8 + rand(i, 4)) + i);
      if (opts.far) { ctx.globalAlpha = a0 * (0.25 + 0.35 * tw); opts.far(ctx, x, y, 1 + rand(i, 5) * 1.4); continue; }
      ctx.globalAlpha = a0 * (0.1 + 0.55 * lit) * tw;
      ctx.fillStyle = lit > 0.2 ? '#e8eeff' : '#8f9cc2';
      const s = 0.7 + rand(i, 5) * 0.8 + lit * 0.6;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
    ctx.restore();
  }

  function drawAir(ctx) {
    if (!map) return;
    const n = (SPECKS[fx.level] || SPECKS.full).near;
    if (!n) return;
    const B = beamOf();
    const W = map.maxX + 1 - map.minX;
    const H = map.maxY + 1 - map.minY;
    const [nx0, ny0] = [cam[0] * DEPTH.near, cam[1] * DEPTH.near];
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // the near specks: few, large and soft, out of focus, drifting a little faster (nearer the eye)
    for (let i = 0; i < n; i++) {
      const gx = map.minX + rand(i, 11) * W + Math.sin(now * 0.12 + i * 3) * 1.6;
      const gy = map.minY + rand(i, 12) * H + Math.cos(now * 0.09 + i) * 1.6;
      const [x0, y0] = iso(gx, gy);
      const x = x0 + nx0; // (near: leading the ground, the other way)
      const y = y0 + ny0 - 40 - rand(i, 13) * 70;
      const r = 4 + rand(i, 14) * 6;
      const lit = opts.beam !== false ? inBeam(B, x, y) : 0.35;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${NEAR},1)`);
      grad.addColorStop(1, `rgba(${NEAR},0)`);
      ctx.globalAlpha = a0 * (0.05 + 0.12 * lit);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // the bloom: the frame so far, a quarter its size, its darks pressed out (contrast) and blurred, added back over it
  let small = null;
  let soft = null;
  function drawLight(ctx, o) {
    drawNight.call(this, ctx, o); // (the town's night, as every Town-flow sheet has it)
    if (fx.level !== 'full' || (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined')) return;
    const t0 = performance.now();
    const c = ctx.canvas;
    const w = Math.max(1, Math.round(c.width / 4));
    const h = Math.max(1, Math.round(c.height / 4));
    const make = () => { const k = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); return k; };
    if (!small || small.width !== w || small.height !== h) { small = make(); soft = make(); }
    const sg = small.getContext('2d');
    sg.globalCompositeOperation = 'copy';
    sg.drawImage(c, 0, 0, w, h);
    const fg = soft.getContext('2d');
    fg.globalCompositeOperation = 'copy';
    fg.filter = 'contrast(2) brightness(0.8) saturate(1.6) blur(3px)'; // (saturated: the bloom keeps each light's colour, not white)
    fg.drawImage(small, 0, 0);
    fg.filter = 'none';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(soft, 0, 0, c.width, c.height);
    ctx.restore();
    if (fx.choice === 'auto' && !fx.decided) noteBloom(fx, performance.now() - t0); // (Auto: its cost — on a GPU queued and cheap, on the CPU drawn there and then)
  }

  /** How far into the beam a point (the map's drawing units) is: 1 at its middle, 0 outside or before the ground's laid. */
  const beamAt = (x, y) => (map && opts.beam !== false ? inBeam(beamOf(), x, y) : 0);

  /** A lot's glow by its day (the world's plot shadow, each frame, under all that stands): its pool of light cool and
   * faint with little done today, warming to amber and brightening with more (full at 6 h); breathing while any of its
   * motes is at work. Zoomed out, where the motes condense, this is what says where the day's work went. */
  function drawLotGlow(ctx, p, { todayMs = 0, lot = null } = {}) {
    if (lot?.older && fx.level !== 'off') drawHistory(ctx, p, lot.older, opts.history || specks);
    const k = Math.min(1, Math.sqrt(todayMs / (6 * 3.6e6))); // (full at 6 h)
    const ents = (p.ents || []).filter((e) => e.gone == null);
    const busy = ents.length ? ents.filter((e) => BUSY_VS.has(e.a.vs || e.a.state)).length / ents.length : 0;
    if (k < 0.02 && !busy) return;
    const col = LOW.map((c, i) => Math.round(c + (HIGH[i] - c) * k));
    const breathe = 1 + 0.3 * busy * Math.sin(now * 1.2 + (p.ox + p.oy) * 0.1);
    const [x, y] = iso(p.ox + 5, p.oy + 5);
    const r = 6.2 * (TW / 2) * (0.85 + 0.3 * k);
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.scale(1, TH / TW);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(${col},${(0.04 + 0.16 * k) * breathe})`);
    g.addColorStop(0.55, `rgba(${col},${(0.02 + 0.07 * k) * breathe})`);
    g.addColorStop(1, `rgba(${col},0)`);
    ctx.globalAlpha = a0;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  return { drawGround, drawLow, drawAir, drawLight, beamAt, drawLotGlow };
}

/**
 * A lot's history (#208): the sessions it holds past the few on the map, as its medium thickening — mark(ctx, x, y,
 * r, a) drawn at n places over the lot, seeded by its key (the same each frame), n growing slowly with how many:
 * 14 for one, about 50 for ten, 90 at most. Faint, under everything that stands there.
 */
function drawHistory(ctx, p, older, mark) {
  const n = Math.min(90, Math.round(14 * Math.log2(1 + older)));
  let s = 0;
  for (const ch of String(p.key)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const ang = r() * TAU;
    const d = 4.6 * Math.sqrt(r()); // (even over the lot's round patch)
    const [x, y] = iso(p.ox + 5 + Math.cos(ang) * d, p.oy + 5 + Math.sin(ang) * d);
    mark(ctx, x, y, r(), a0 * (1 - 0.6 * (d / 4.6) ** 2));
  }
  ctx.restore();
}
/** Dust's history: dim specks settled on the lot. */
function specks(ctx, x, y, q, a) {
  ctx.globalAlpha = a * (0.1 + 0.08 * q); // (a soft grain round it, then the speck)
  ctx.fillStyle = '#b8c6ff';
  ctx.beginPath();
  ctx.arc(x, y, 2.5 + 1.5 * q, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = a * (0.5 + 0.3 * q);
  ctx.fillStyle = '#eef2ff';
  const w = 1.4 + q;
  ctx.fillRect(x - w / 2, y - w / 2, w, w);
}
