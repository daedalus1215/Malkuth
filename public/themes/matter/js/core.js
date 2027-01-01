// A lot's core (#204): Matter's headquarters. At the heart of each project's lot, floating a little over its pool: a
// knot of light in Dust, a nucleus in Cells, a heavy nucleus in Atoms. It warms from the scale's cool to its warm
// colour with the day's work (as the lot's glow does: js/mood.js), grows a little with the project's all-time work,
// and breathes while its agents are at work. Its name isn't painted on: a hover brings the app's lot card (name,
// folder, agents, today's time), and a click opens the lot, as City's headquarters does.
import { iso, TW, TH } from '../../../draw.js';

const TAU = Math.PI * 2;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const LIFT = 16; // (px: how far it floats over its lot)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a.map((c, i) => Math.round(c + (b[i] - c) * k));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const seedOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

/** How far along it's grown: 0 new, 1 at about a hundred hours of agent time all told. */
const grownOf = (ms) => clamp(Math.log10(1 + (ms || 0) / 3.6e6) / 2, 0, 1);

/** A soft glow: additive, round (squashed to the ground's slant when flat). */
function glow(ctx, x, y, r, col, a, flat = false) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  if (flat) ctx.scale(1, TH / TW);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(0.45, rgba(col, a * 0.35));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// each scale's core, drawn round (x, y): s its size, col its colour, t the clock, seed its own, rich: the Full look
const ART = {
  // Dust: a knot of light, specks going round it on a tilted ring
  dust(ctx, x, y, s, col, t, seed, rich) {
    if (rich) glow(ctx, x, y, 26 * s, col, 0.5);
    glow(ctx, x, y, 9 * s, [255, 250, 235], 0.9);
    const n = rich ? 7 : 4;
    ctx.fillStyle = rgba(mix(col, [255, 255, 255], 0.5), 0.85);
    for (let i = 0; i < n; i++) {
      const a = t * (0.5 + 0.08 * i) + seed * TAU + (i / n) * TAU;
      const r = (11 + 4 * ((i * 7) % 3)) * s;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.42, 1.2 * s, 0, TAU);
      ctx.fill();
    }
  },
  // Cells: a nucleus — a soft wobbling membrane, chromatin inside, a dark nucleolus
  cells(ctx, x, y, s, col, t, seed, rich) {
    if (rich) glow(ctx, x, y, 24 * s, col, 0.4);
    const r = 11 * s;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * TAU;
      const w = 1 + 0.07 * Math.sin(a * 3 + t * 0.9 + seed * 9) + 0.05 * Math.sin(a * 5 - t * 0.6);
      const px = x + Math.cos(a) * r * w, py = y + Math.sin(a) * r * w * 0.86;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.1);
    g.addColorStop(0, rgba(mix(col, [255, 255, 255], 0.45), 0.9));
    g.addColorStop(1, rgba(col, 0.55));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.6), 0.9);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = rgba(mix(col, [60, 20, 60], 0.35), 0.55); // (chromatin: a few specks, drifting)
    for (let i = 0; i < 6; i++) {
      const a = seed * 20 + i * 1.7 + t * 0.15;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a * 1.3) * r * 0.4, 1.1 * s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = rgba(mix(col, [40, 10, 40], 0.6), 0.85); // (its nucleolus)
    ctx.beginPath();
    ctx.arc(x + r * 0.22, y - r * 0.12, 3.2 * s, 0, TAU);
    ctx.fill();
  },
  // Atoms: a heavy nucleus — nucleons packed in a knot, two tints, one wide faint shell round it
  atoms(ctx, x, y, s, col, t, seed, rich) {
    if (rich) glow(ctx, x, y, 24 * s, col, 0.22);
    ctx.strokeStyle = rgba(col, 0.35);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, 18 * s, 7 * s, -0.35 + Math.sin(t * 0.3 + seed * 6) * 0.15, 0, TAU);
    ctx.stroke();
    const knot = [[0, 0], [1, 0], [-1, 0], [0.5, 0.85], [-0.5, 0.85], [0.5, -0.85], [-0.5, -0.85], [0, 0.4], [0, -0.4]];
    const r = 3.1 * s;
    const tints = [mix(col, [90, 150, 230], 0.35), mix(col, [255, 120, 100], 0.55)]; // (protons warm, neutrons cool: each its own under the bloom)
    knot.map(([u, v], i) => ({ u, v, i, d: v + 0.1 * Math.sin(t * 0.8 + i) })).sort((a, b) => a.d - b.d).forEach(({ u, v, i }) => {
      const px = x + u * r * 1.6 + Math.sin(t * 1.3 + i * 2 + seed * 9) * 0.5;
      const py = y + v * r * 1.3;
      const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, 0, px, py, r);
      const c = tints[(i + Math.round(seed * 3)) % 2];
      g.addColorStop(0, rgba(mix(c, [255, 255, 255], 0.3), 1));
      g.addColorStop(0.7, rgba(c, 0.95));
      g.addColorStop(1, rgba(mix(c, [0, 0, 0], 0.45), 0.95)); // (a dark rim, so the knot reads as spheres, not one blob)
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, TAU);
      ctx.fill();
    });
  },
};

/**
 * The core's drawBuilding for scale (dust, cells or atoms), its Particles level read from fx, its colours the scale's
 * lot glow's (cool: a quiet day, warm: a full one). Returns the hook: (ctx, p, o) -> its hit box.
 */
export function makeCore(fx, scale, { cool, warm }) {
  const art = ART[scale] || ART.dust;
  return function drawBuilding(ctx, p, { t = 0, todayMs = 0, lot = null, picked = false } = {}) {
    const k = Math.min(1, Math.sqrt(todayMs / (6 * 3.6e6))); // (full at six hours, as the lot's glow)
    const ents = (p.ents || []).filter((e) => e.gone == null);
    const busy = ents.length ? ents.filter((e) => BUSY.has(e.a?.vs || e.a?.state)).length / ents.length : 0;
    const seed = seedOf(p.key);
    const col = mix(cool, warm, k);
    const s = (0.8 + 0.45 * grownOf(lot?.allTimeMs)) * (1 + 0.08 * busy * Math.sin(t * 2.4 + seed * TAU));
    const [x, gy] = iso(p.ox + 5, p.oy + 5);
    const y = gy - LIFT - 2 * Math.sin(t * 0.7 + seed * TAU); // (floating, bobbing slowly)
    const a0 = ctx.globalAlpha;
    ctx.save();
    if (fx.level === 'off') { // (the plain look: a ring and a dot)
      ctx.strokeStyle = rgba(col, 0.9);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 9 * s, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = rgba(col, 0.9);
      ctx.beginPath();
      ctx.arc(x, y, 3 * s, 0, TAU);
      ctx.fill();
    } else {
      glow(ctx, x, gy, 16 * s, col, 0.25 + 0.2 * k, true); // (its light on the lot under it)
      ctx.globalAlpha = a0;
      art(ctx, x, y, s, col, t, seed, fx.level === 'full');
    }
    if (picked) { // (its lot picked out: a ring round it)
      ctx.globalAlpha = a0;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(x, y, 20 * s, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    const R = 22 * s;
    return { x0: x - R, y0: y - R, x1: x + R, y1: gy + 6 };
  };
}
