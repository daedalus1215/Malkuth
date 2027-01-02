// Matter's Cells (#172, on the #180 prototype): the town as living tissue, in Dust's glowing language — stylized, not
// a microscope slide. Over Dust's sheet it changes the look and keeps the rest (Particles, the bloom, moments,
// tool glyphs):
// - the medium: dark, warm and wet (plum), its far specks vesicles drifting; no beam
// - a lot: a patch of packed tissue — soft cells, each with a faint nucleus, thinning to its edge (the cached ground)
// - an Area: a colony — tissue in its group's hue, pulsing, under its haze; groupmates joined by membrane bridges
//   (js/groups.js), vesicles carried along them, and held a little closer by roam
// - the agent: a cell. Its membrane a soft wobbling blob in its harness's colour; its nucleus glowing in its state's
//   colour; granules of cytoplasm going round inside, quick at work, still asleep; its model an organelle orbiting in
//   its band's colour. Waiting on you: a signal runs round its membrane. An error: its membrane blebs.
// - its life cycle, short and readable: new, it divides — a twin splits off it and fades as they part (~1 s); gone,
//   it breaks up (Dust's dispersing specks)
import { iso, TW, TH } from '../../../draw.js';
import { HARNESS, STATE, BANDS } from './palette.js';
import { drawMote, drawArrival, drawNucleus, colourOf, bobOf, rgba } from './motes.js';

const TAU = Math.PI * 2;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const PLOT = 10;
const DIVIDE = 1; // (s: a new cell's division)

const rand = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** A soft closed blob round (x, y): radius r, its edge moved by a few slow waves (amp: how much), squashed as the
 * ground lies. */
function blob(ctx, x, y, r, t, seed, amp, squash = 0.84) {
  ctx.beginPath();
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const w = 1 + amp * (0.5 * Math.sin(3 * a + t * 1.1 + seed) + 0.3 * Math.sin(5 * a - t * 1.7 + seed * 2) + 0.2 * Math.sin(2 * a + t * 0.6));
    const px = x + Math.cos(a) * r * w;
    const py = y + Math.sin(a) * r * w * squash;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/** Tissue over a round patch of the ground: cells packed on a jittered hex grid in map squares, thinning to its edge.
 * cx, cy its middle and reach its radius (squares); rgb its colour; k0 how bright; t (pulse) and seed. */
function tissue(g, cx, cy, reach, rgb, k0, t = 0, seed = 0) {
  const step = 0.62; // (small and packed: texture under the agents' cells, which stand out over it)
  const n = Math.ceil(reach / step) + 1;
  const [r, gg, b] = rgb;
  g.save();
  for (let j = -n; j <= n; j++) {
    for (let i = -n; i <= n; i++) {
      const id = (j + 50) * 131 + i + 50 + seed * 977;
      const px = cx + (i + (j % 2 ? 0.5 : 0)) * step + (rand(id, 1) - 0.5) * step * 0.3;
      const py = cy + j * step * 0.87 + (rand(id, 2) - 0.5) * step * 0.3;
      const d = Math.hypot(px - cx, py - cy) / reach;
      if (d > 1) continue;
      const fade = (1 - d * d) * k0 * (1 + 0.12 * Math.sin(t * 0.8 + id));
      const [x, y] = iso(px, py);
      const rr = step * 0.6 * (TW / 2) * (0.9 + 0.2 * rand(id, 3)); // (edge to edge: tissue, not dots)
      g.beginPath();
      g.ellipse(x, y, rr, rr * (TH / TW) * (0.9 + 0.25 * rand(id, 4)), (rand(id, 5) - 0.5) * 0.6, 0, TAU);
      g.fillStyle = `rgba(${r},${gg},${b},${(0.05 * fade).toFixed(3)})`;
      g.fill();
      g.strokeStyle = `rgba(${Math.min(255, r + 40)},${Math.min(255, gg + 40)},${Math.min(255, b + 40)},${(0.12 * fade).toFixed(3)})`;
      g.lineWidth = 0.8;
      g.stroke();
      g.fillStyle = `rgba(255,${Math.min(255, gg + 90)},${Math.min(255, b + 70)},${(0.2 * fade).toFixed(3)})`;
      g.fillRect(x + (rand(id, 6) - 0.5) * rr * 0.5 - 0.6, y + (rand(id, 7) - 0.5) * rr * 0.25 - 0.6, 1.2, 1.2); // (its nucleus)
    }
  }
  g.restore();
}

const TISSUE = [214, 96, 150]; // (a lot's tissue: rose)

/** Cells' look: what matterSheet swaps in over Dust's (sheet.js). */
export function cellsLook() {
  const mood = {
    medium: ['#1d0f24', '#160b1d', '#0f0715'],
    edge: '#0b0610',
    beam: false,
    near: '255,190,222',
    cool: [150, 92, 196], // (a quiet lot's glow: violet)
    warm: [255, 150, 112], // (a busy day's: warm coral)
    patch: (g, p, i) => tissue(g, p.cx, p.cy, p.r + 1, TISSUE, 1, 0, i),
    history: (ctx, x, y, q, a) => { // (a lot's older sessions, #208: ghost cells — a faint membrane, a speck of nucleus)
      const rr = 3.2 + 2.4 * q;
      ctx.globalAlpha = a * 0.3;
      ctx.strokeStyle = '#e59ac4';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.55, 0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = '#ffc2dc';
      ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
    },
    far: (ctx, x, y, s) => { // (a vesicle: a little ring of membrane)
      ctx.strokeStyle = '#d98fbb';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, s * 1.3, 0, TAU);
      ctx.stroke();
    },
  };
  const groups = {
    link: 'bridge', // (groupmates joined by membrane bridges: js/groups.js)
    tissue: (ctx, a, { t, hue, dense }) => {
      const [r, g, b] = hslRgb(hue, 0.6, 0.6);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      tissue(ctx, a.ox + PLOT / 2, a.oy + PLOT / 2, PLOT / 2, [r, g, b], 0.9 + 0.9 * dense, t, (a.slot ?? 0) + 7);
      ctx.restore();
    },
  };

  // colonies: groupmates held a little closer than Dust's, so their bridges stay short (Atoms' molecules closer still)
  const roam = { groupCohesion: 2.4, flock: { groupWeight: 5, align: 0.7, alignRadius: 4 } };

  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0510');
    g.addColorStop(0.55, '#110918');
    g.addColorStop(1, '#170c1e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /** The agent's cell (see the head of this file). level: Particles; beam unused (Cells has none). */
  function drawAgent(ctx, x, y, o, level = 'full') {
    const a0 = ctx.globalAlpha;
    const h = HARNESS[o.harness] || HARNESS.omp;
    const s = o.scale || 1;
    const t = o.t || 0;
    const seed = o.seed || 0;
    const col = colourOf(o);
    const core = rgba(col);
    const lit = level !== 'off';
    const busy = BUSY.has(o.vs);
    const dim = o.vs === 'asleep' || o.vs === 'rested' ? 0.5 : 1;
    const err = o.vs === 'error';
    const cy = y - (8 + (lit ? bobOf(o) * 0.6 : 0)) * s;
    const R = 12 * s;
    const body = hexRgb(h.body);
    if (!lit) { // (Particles Off: a plain cell — membrane and nucleus, still)
      ctx.save();
      ctx.globalAlpha = a0 * 0.25;
      ctx.fillStyle = h.body;
      ctx.beginPath();
      ctx.ellipse(x, cy, R, R * 0.84, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = a0 * 0.7;
      ctx.strokeStyle = h.light;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = a0 * 0.95;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, cy, 3.2 * s, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    drawMote(ctx, x, y, cy, o, { core, halo: h.body, glint: false }, 'under');
    const goneK = o.goneFor != null ? Math.min(1, o.goneFor) : 0;
    if (o.goneFor != null) drawArrival(ctx, x, cy, { ...o, age: null }, col); // (breaking up: Dust's specks thrown out)
    const wob = (busy ? 1.6 : dim < 1 ? 0.2 : 0.6) * t;
    const amp = (err ? 0.16 : busy ? 0.08 : 0.045) + goneK * 0.3;
    const rr = R * (1 - goneK * 0.35);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // dividing: a twin splitting off it, parting and fading (the new cell is the one that stays)
    if (o.age != null && o.age < DIVIDE && o.goneFor == null) {
      const k = o.age / DIVIDE;
      const ang = seed * 5;
      const d = R * 2.1 * Math.sin((Math.PI / 2) * k);
      const tx = x + Math.cos(ang) * d;
      const ty = cy + Math.sin(ang) * d * 0.6;
      ctx.globalAlpha = a0 * 0.55 * (1 - k);
      blob(ctx, tx, ty, rr * (0.9 - 0.3 * k), wob, seed + 3, 0.09);
      ctx.fillStyle = rgba(body, 0.22);
      ctx.fill();
      ctx.strokeStyle = h.light;
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();
      if (k < 0.55) { // (the neck between them, pinching off)
        const w = (1 - k / 0.55) * rr * 0.5;
        ctx.globalAlpha = a0 * 0.35 * (1 - k / 0.55);
        ctx.strokeStyle = rgba(body, 0.9);
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
    // the cytoplasm: its harness's colour, soft, denser at the middle
    blob(ctx, x, cy, rr, wob, seed, amp);
    const cyto = ctx.createRadialGradient(x, cy, 0, x, cy, rr * 1.1);
    cyto.addColorStop(0, rgba(body, 0.2 * dim));
    cyto.addColorStop(1, rgba(body, 0.07 * dim));
    ctx.globalAlpha = a0;
    ctx.fillStyle = cyto;
    ctx.fill();
    // the membrane: a soft glow and a fine line
    const waiting = o.vs === 'blocked';
    ctx.strokeStyle = h.light;
    ctx.globalAlpha = a0 * 0.1 * dim;
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    ctx.globalAlpha = a0 * (waiting ? 0.25 : 0.5) * dim; // (waiting: dimmer, so the signal running round it shows)
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
    // an error: blebs pushing out of the membrane
    if (err) {
      for (let i = 0; i < 3; i++) {
        const ang = seed * 3 + i * 2.1 + Math.sin(t * 0.7 + i) * 0.3;
        const br = (2 + 1.2 * Math.sin(t * 2.3 + i * 1.7)) * s;
        ctx.globalAlpha = a0 * 0.7;
        ctx.strokeStyle = core;
        ctx.lineWidth = 1 * s;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * rr * 1.08, cy + Math.sin(ang) * rr * 0.9, br, 0, TAU);
        ctx.stroke();
      }
    }
    // waiting on you: a signal running round its membrane, two bright arcs chasing
    if (o.vs === 'blocked') {
      const per = TAU * rr;
      blob(ctx, x, cy, rr, wob, seed, amp);
      ctx.setLineDash([rr * 1.3, per / 2 - rr * 1.3]);
      ctx.lineDashOffset = -t * rr * 5;
      ctx.strokeStyle = core; // (its state's orange)
      ctx.globalAlpha = a0 * 0.35;
      ctx.lineWidth = 4.5 * s;
      ctx.stroke();
      ctx.globalAlpha = a0;
      ctx.lineWidth = 1.8 * s;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // granules of cytoplasm going round inside: quick at work, still asleep
    const spin = busy ? 1.3 : dim < 1 ? 0.05 : 0.3;
    ctx.fillStyle = h.light;
    for (let i = 0; i < 7; i++) {
      const ang = rand(i, seed) * TAU + t * spin * (0.7 + 0.6 * rand(i, seed + 1));
      const d = rr * (0.35 + 0.42 * rand(i, seed + 2));
      ctx.globalAlpha = a0 * 0.55 * dim;
      const z = (0.9 + 0.6 * rand(i, seed + 3)) * s;
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.84, z, 0, TAU);
      ctx.fill();
    }
    // its model: an organelle orbiting in its band's colour (a capsule, along its path)
    const oa = t * (busy ? 0.9 : 0.25) + seed * 2;
    const ox = x + Math.cos(oa) * rr * 0.58;
    const oy = cy + Math.sin(oa) * rr * 0.58 * 0.84;
    ctx.globalAlpha = a0 * 0.85 * dim;
    ctx.fillStyle = o.band || BANDS[0];
    ctx.beginPath();
    ctx.ellipse(ox, oy, 2.6 * s, 1.15 * s, oa + Math.PI / 2, 0, TAU);
    ctx.fill();
    // the nucleus: glowing in its state's colour, drifting a little; a pale nucleolus in it
    const breath = o.vs === 'idle' ? 1 + 0.1 * Math.sin(t * 1.6 + seed) : 1;
    const nx = x + Math.sin(t * 0.4 + seed) * rr * 0.1;
    const ny = cy + Math.cos(t * 0.33 + seed) * rr * 0.07;
    const nr = 4.4 * s * breath;
    ctx.globalAlpha = a0;
    drawNucleus(ctx, nx, ny, nr * 0.85, col, dim); // (painted over the membrane's light, not added to it: so it reads as its state's colour, #206)
    ctx.globalAlpha = a0 * 0.4 * dim;
    ctx.strokeStyle = core;
    ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.arc(nx, ny, nr * 0.85, 0, TAU);
    ctx.stroke();
    ctx.restore();
    drawMote(ctx, x, y, cy, o, { core, halo: h.body, glint: false }, 'over');
  }

  return { mood, groups, roam, drawSky, drawAgent, state: STATE };
}

/** An HSL colour (h degrees, s and l 0–1) as [r, g, b]. */
function hslRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
