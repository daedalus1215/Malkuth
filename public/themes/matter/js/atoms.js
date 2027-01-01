// Matter's Atoms (#173, on the #180 prototype): the finest scale — the town as lattices and molecules, Matter's
// palette at its coolest and brightest. Over Dust's sheet it changes the look and keeps the rest (roam, Particles,
// the bloom, moments, tool glyphs):
// - the medium: a cool, near-black vacuum; no beam
// - a lot: a crystal lattice — points on a cube grid, bonded to their neighbours, a raised layer above for depth,
//   thinning to its edge (the cached ground); an Area: a lattice in its group's hue, its nodes pulsing
// - the agent: an atom, Bohr's. Its nucleus a bright knot of nucleons in its state's colour; electrons on tilted
//   orbits round it, its harness's colour, one orbit its model's band. At work it's excited: the electrons quick,
//   the shells glowing, a wider halo; asleep, the ground state: one slow orbit, dim. Waiting on you: its outer shell
//   lights, reaching out — a ring in its state's colour widening off it. An error: electrons knocked off their orbits
//   (and the photon burst: Dust's sparks and ripple).
// - groups are molecules: groupmates bonded (straight double lines, a shared electron: js/groups.js) and held
//   closer by roam
// - its life cycle: new, its electrons are captured — orbits growing out of the nucleus; gone, they fly off
import { iso, TW, TH } from '../../../draw.js';
import { HARNESS, BANDS } from './palette.js';
import { drawMote, drawArrival, drawNucleus, colourOf, bobOf, rgba } from './motes.js';

const TAU = Math.PI * 2;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const PLOT = 10;
const CAPTURE = 0.9; // (s: a new atom's electrons captured)
const ORBITS = [0, Math.PI / 3, -Math.PI / 3]; // (each orbit's tilt)

const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** A crystal lattice over a round patch of the ground: points on a square grid (map squares), bonded to their
 * neighbours, with a raised layer over it joined by vertical bonds; fading to its edge. rgb its colour; k0 how
 * bright; t, its nodes' pulse (0: still, as the cached ground is). */
function lattice(g, cx, cy, reach, rgb, k0, t = 0) {
  const step = 1;
  const n = Math.ceil(reach / step);
  const lift = TH * 0.9; // (the upper layer's height, in drawing units)
  const [r, gg, b] = rgb;
  const at = (i, j) => [Math.round(cx) + i * step, Math.round(cy) + j * step];
  const fadeOf = (px, py) => { const d = Math.hypot(px - cx, py - cy) / reach; return d >= 1 ? 0 : (1 - d * d) * k0; };
  g.save();
  g.lineWidth = 0.8;
  for (const layer of [0, 1]) {
    const up = layer * lift;
    const ka = layer ? 0.55 : 1; // (the upper layer fainter: further from the ground's light)
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const [px, py] = at(i, j);
        const f = fadeOf(px, py) * ka;
        if (f <= 0) continue;
        const [x, y] = iso(px, py);
        // bonds to the next point along each axis (and, from the lower layer, up to the one over it)
        g.strokeStyle = `rgba(${r},${gg},${b},${(0.11 * f).toFixed(3)})`;
        g.beginPath();
        for (const [di, dj] of [[1, 0], [0, 1]]) {
          const [qx, qy] = at(i + di, j + dj);
          if (fadeOf(qx, qy) <= 0) continue;
          const [x2, y2] = iso(qx, qy);
          g.moveTo(x, y - up);
          g.lineTo(x2, y2 - up);
        }
        if (!layer) { g.moveTo(x, y); g.lineTo(x, y - lift); }
        g.stroke();
        // the point: an atom of the crystal
        const pulse = t ? 1 + 0.35 * Math.sin(t * 1.4 + i * 0.7 + j * 1.1) : 1;
        g.fillStyle = `rgba(${Math.min(255, r + 60)},${Math.min(255, gg + 60)},${Math.min(255, b + 60)},${Math.min(1, 0.45 * f * pulse).toFixed(3)})`;
        g.fillRect(x - 1, y - up - 1, 2, 2);
      }
    }
  }
  g.restore();
}

const CRYSTAL = [96, 170, 255]; // (a lot's lattice: cool blue)

/** Atoms' look: what matterSheet swaps in over Dust's (placeholder.js). */
export function atomsLook() {
  const mood = {
    medium: ['#0b1324', '#070d1a', '#04070f'],
    edge: '#03050b',
    beam: false,
    near: '200,236,255',
    cool: [80, 130, 240], // (a quiet lot's glow: deep blue)
    warm: [190, 245, 255], // (a full day's: bright ice-white)
    patch: (g, p) => lattice(g, p.cx, p.cy, p.r + 1, CRYSTAL, 1),
    history: (ctx, x, y, q, a) => { // (a lot's older sessions, #208: atoms settled into the crystal — a bright point and its halo)
      ctx.globalAlpha = a * 0.16;
      ctx.fillStyle = '#8cc8ff';
      ctx.beginPath();
      ctx.arc(x, y, 3 + 2 * q, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = a * 0.55;
      ctx.fillStyle = '#d8f0ff';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    },
  };
  const groups = {
    bond: true,
    tissue: (ctx, a, { t, hue, dense }) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      lattice(ctx, a.ox + PLOT / 2, a.oy + PLOT / 2, PLOT / 2, hslRgb(hue, 0.7, 0.62), 0.9 + 0.8 * dense, t);
      ctx.restore();
    },
  };
  // molecules: groupmates held closer, bonded (roam's config, over Dust's)
  const roam = { groupCohesion: 3.2, flock: { groupWeight: 6, align: 0.7, alignRadius: 4 } };

  function drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#02040a');
    g.addColorStop(0.55, '#050a16');
    g.addColorStop(1, '#08101f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /** The agent's atom (see the head of this file). level: Particles. */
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
    const ground = o.vs === 'asleep' || o.vs === 'rested'; // (the ground state)
    const err = o.vs === 'error';
    const cy = y - (10 + (lit ? bobOf(o) * 0.5 : 0)) * s;
    const light = hexRgb(h.light);
    // how far its electrons have been captured (new), or have flown (gone)
    const k = o.goneFor != null ? 1 - Math.min(1, o.goneFor) : o.age != null && o.age < CAPTURE ? o.age / CAPTURE : 1;
    const R = 13 * s * (0.25 + 0.75 * k);
    const orbits = ground ? ORBITS.slice(0, 1) : ORBITS;
    if (!lit) { // (Particles Off: still orbits and a nucleus)
      ctx.save();
      ctx.strokeStyle = h.light;
      ctx.lineWidth = 1;
      for (const tilt of orbits) {
        ctx.globalAlpha = a0 * 0.45;
        ctx.beginPath();
        ctx.ellipse(x, cy, R, R * 0.34, tilt, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = a0 * 0.95;
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, cy, 3.2 * s, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }
    drawMote(ctx, x, y, cy, o, { core, halo: h.body, glint: false }, 'under');
    if (o.goneFor != null) drawArrival(ctx, x, cy, { ...o, age: null }, light); // (its electrons flying off)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // excited: a wider halo of its state's colour
    const hr = (busy ? 20 : 14) * s;
    const halo = ctx.createRadialGradient(x, cy, 0, x, cy, hr);
    halo.addColorStop(0, rgba(col, busy ? 0.3 : ground ? 0.08 : 0.16));
    halo.addColorStop(1, rgba(col, 0));
    ctx.globalAlpha = a0;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, cy, hr, 0, TAU);
    ctx.fill();
    // waiting on you: its outer shell lights and reaches out — a ring in its state's colour, widening off it
    if (o.vs === 'blocked') {
      for (let i = 0; i < 2; i++) {
        const q = ((t * 0.7 + i * 0.5) % 1);
        const rr = R * (1.05 + 0.9 * q);
        ctx.globalAlpha = a0 * 0.7 * (1 - q);
        ctx.strokeStyle = core;
        ctx.lineWidth = (1.8 - q) * s;
        ctx.beginPath();
        ctx.ellipse(x, cy, rr, rr * 0.62, 0, 0, TAU);
        ctx.stroke();
      }
    }
    // the orbits, and their electrons: quick when excited, slow at the ground state; one orbit its model's band
    const speed = busy ? 3.2 : ground ? 0.5 : 1.3;
    orbits.forEach((tilt, oi) => {
      const band = oi === 0 ? (o.band || BANDS[0]) : h.light;
      const ry = R * 0.34;
      ctx.strokeStyle = band;
      if (busy) { // (an excited shell glows)
        ctx.globalAlpha = a0 * 0.12;
        ctx.lineWidth = 3.5 * s;
        ctx.beginPath();
        ctx.ellipse(x, cy, R, ry, tilt, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = a0 * (oi === 0 ? 0.6 : 0.35) * (ground ? 0.6 : 1);
      ctx.lineWidth = (oi === 0 ? 1.1 : 0.8) * s;
      ctx.beginPath();
      ctx.ellipse(x, cy, R, ry, tilt, 0, TAU);
      ctx.stroke();
      // its electron, on the tilted ellipse (with a short trail when excited); knocked about by an error
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const pos = (u) => {
        const ex = Math.cos(u) * R;
        const ey = Math.sin(u) * ry;
        const jx = err ? Math.sin(t * 23 + oi * 5) * 3 * s : 0;
        const jy = err ? Math.cos(t * 19 + oi * 3) * 3 * s : 0;
        return [x + ex * ct - ey * st + jx, cy + ex * st + ey * ct + jy];
      };
      const u = t * speed * (1 + oi * 0.23) + seed * 2 + oi * 2.1;
      const near = 0.5 + 0.5 * Math.sin(u); // (the near half of its orbit brighter)
      if (busy) {
        for (let j = 1; j <= 5; j++) {
          const [tx, ty] = pos(u - j * 0.09);
          ctx.globalAlpha = a0 * 0.35 * (1 - j / 6);
          ctx.fillStyle = band;
          ctx.beginPath();
          ctx.arc(tx, ty, 1.3 * s, 0, TAU);
          ctx.fill();
        }
      }
      const [ex, ey] = pos(u);
      const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 4 * s);
      eg.addColorStop(0, 'rgba(255,255,255,0.95)');
      eg.addColorStop(0.35, band);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a0 * (0.55 + 0.45 * near) * (ground ? 0.6 : 1);
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, 4 * s, 0, TAU);
      ctx.fill();
    });
    // the nucleus: a knot of nucleons in its state's colour, the brighter for being excited
    const nr = 4.2 * s;
    const ng = ctx.createRadialGradient(x, cy, 0, x, cy, nr * 1.6);
    ng.addColorStop(0, rgba(col, 0.35)); // (a faint glow of its colour round it; the knot itself painted over, below)
    ng.addColorStop(0.5, rgba(col, 0.15));
    ng.addColorStop(1, rgba(col, 0));
    ctx.globalAlpha = a0 * (ground ? 0.6 : 1);
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(x, cy, nr * 1.6, 0, TAU);
    ctx.fill();
    const gd = ground ? 0.6 : 1;
    drawNucleus(ctx, x, cy, nr * 1.05, col, gd); // (painted over the shells' light, not added to it: so it reads as its state's colour, #206)
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 6; i++) { // (its nucleons, jostling a little)
      const ang = seed + i * 1.05 + Math.sin(t * (busy ? 3 : 1) + i) * 0.15;
      const d = i ? nr * 0.45 : 0;
      ctx.globalAlpha = a0 * 0.9 * gd;
      ctx.fillStyle = i % 2 ? rgba(col.map((c) => c + (255 - c) * 0.45), 1) : rgba(col.map((c) => c * 0.8), 1); // (nucleons: its state's colour, lighter and deeper — not white, which the bloom would take it all to)
      ctx.beginPath();
      ctx.arc(x + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.8, 1.5 * s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    drawMote(ctx, x, y, cy, o, { core, halo: h.body, glint: false }, 'over');
  }

  return { mood, groups, roam, drawSky, drawAgent };
}

/** An HSL colour (h degrees, s and l 0–1) as [r, g, b]. */
function hslRgb(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
