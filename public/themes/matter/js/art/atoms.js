// Atoms' pieces: matter at its finest (js/pieces.js SLOTS).
// Each piece: (ctx, at, t, s, a0, o) -> its hit box. s the stir (0–1, lifted by a burst), o.q how many particles
// (Particles Light: half), o.b the burst near it ({ k: 0–1 through it, err }) or null. Drawn big, in layers: a pool
// on the ground, a glow, the thing itself, and its own particles.
import { poly } from '../../../../draw.js';
import { CYAN, ICE, TAU, bolt, glow, hash, hitOf, line, lit, mid, pool, rgba } from './kit.js';

export const ATOMS = {
  /** Atoms: a lone ion, its nucleus a cluster of glowing nucleons, its field pulsing out in rings and lines of force,
   * a stray electron drawn round it. */
  ion(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 22 + Math.sin(t * 1.1) * 1.5;
    pool(ctx, at, 1, ICE, 0.08 + 0.12 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 26 + 6 * s, ICE, 0.18 + 0.25 * s); // (its field)
      ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) { // (lines of force, pulsing out)
        const ang = (i / 8) * TAU + t * 0.1;
        const k = (t * (0.5 + 0.8 * s) + i * 0.125) % 1;
        ctx.globalAlpha = a0 * (0.2 + 0.3 * s) * (1 - k);
        line(ctx, x + Math.cos(ang) * (8 + 14 * k), cy + Math.sin(ang) * (8 + 14 * k) * 0.8, x + Math.cos(ang) * (14 + 18 * k), cy + Math.sin(ang) * (14 + 18 * k) * 0.8);
      }
      for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; ctx.globalAlpha = a0 * 0.6 * (1 - k); ctx.beginPath(); ctx.arc(x, cy, 7 + 24 * k, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = a0; // (the nucleus: a cluster of protons and neutrons)
      for (let i = 0; i < 7; i++) {
        const ang = i * 2.4 + t * 0.3;
        const rr = i ? 3.2 : 0;
        glow(ctx, x + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 3.6, i % 2 ? [255, 200, 120] : [150, 200, 255], 0.9);
      }
      glow(ctx, x, cy, 10, [255, 220, 160], 0.4 + 0.3 * s);
      if (o.q > 0.5 || s > 0.5) { // (a stray electron drawn round it)
        const ang = t * (1.5 + 2 * s);
        glow(ctx, x + Math.cos(ang) * 20, cy + Math.sin(ang) * 8, 3.2, CYAN, 0.95);
      }
    });
    ctx.globalAlpha = a0 * 0.95;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5; // (its charge)
    ctx.beginPath(); ctx.moveTo(x + 10, cy - 13); ctx.lineTo(x + 17, cy - 13); ctx.moveTo(x + 13.5, cy - 16.5); ctx.lineTo(x + 13.5, cy - 9.5); ctx.stroke();
    return hitOf(at, 1, 48);
  },

  /** Atoms: a cluster of crystal pillars, light pulsing up inside them, throwing off photons (little wave packets,
   * trailing light) from the tallest one's tip. */
  emitter(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const tipY = y - 44;
    pool(ctx, at, 1, CYAN, 0.08 + 0.12 * s);
    const pillar = (px, h, w, a) => { // (a hexagonal pillar of crystal)
      ctx.globalAlpha = a0 * a;
      poly(ctx, [[px - w, y - 1], [px - w, y - h], [px, y - h - w], [px + w, y - h], [px + w, y - 1], [px, y + 2]], rgba(ICE, 0.2));
      ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 1.1; ctx.stroke();
      line(ctx, px, y + 2, px, y - h + 2);
    };
    pillar(x - 9, 20, 4, 0.75);
    pillar(x + 9, 26, 4.5, 0.8);
    pillar(x, 38, 6, 0.95);
    lit(ctx, () => {
      const k = (t * (0.6 + s)) % 1; // (light pulsing up inside it)
      ctx.globalAlpha = a0 * (0.5 + 0.4 * s) * Math.sin(Math.PI * k);
      glow(ctx, x, y - 4 - 34 * k, 7, CYAN, 0.8);
      const n = Math.round((3 + 7 * s) * o.q) || 1;
      for (let i = 0; i < n; i++) { // (photons: up and away, each trailing light)
        const kk = (t * 0.5 + i / n) % 1;
        const ang = -Math.PI / 2 + (hash(i, 1) - 0.5) * 1.9;
        const d = 10 + 80 * kk;
        const px = x + Math.cos(ang) * d;
        const py = tipY + Math.sin(ang) * d;
        ctx.globalAlpha = a0 * (1 - kk) * 0.35;
        ctx.strokeStyle = rgba(CYAN, 0.8); ctx.lineWidth = 3;
        line(ctx, x + Math.cos(ang) * Math.max(6, d - 22), tipY + Math.sin(ang) * Math.max(6, d - 22), px, py);
        ctx.globalAlpha = a0 * (1 - kk);
        ctx.strokeStyle = rgba([210, 255, 255], 0.95); ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let j = -5; j <= 5; j++) {
          const wv = Math.sin(j * 1.6 + t * 9) * 2.4;
          const wx = px + Math.cos(ang) * j * 1.5 - Math.sin(ang) * wv;
          const wy = py + Math.sin(ang) * j * 1.5 + Math.cos(ang) * wv;
          if (j > -5) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = a0; glow(ctx, x, tipY, 11 + 6 * s, CYAN, 0.55 + 0.3 * s); glow(ctx, x, tipY, 3, [240, 255, 255], 1);
    });
    return hitOf(at, 1, 72);
  },

  /** Atoms: a catalyst ring of six bonded atoms turning round a glowing heart, a second ring tilted through it, atoms
   * drawn in to react and sparks flying off its bonds. */
  catalyst(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 20;
    const turn = t * (0.15 + 0.55 * s);
    const ring = (rx, ry, tilt, ph) => Array.from({ length: 6 }, (_, i) => {
      const ang = ph + (i / 6) * TAU;
      const px = Math.cos(ang) * rx;
      const py = Math.sin(ang) * ry;
      return [x + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt)];
    });
    const outer = ring(34, 17, 0, turn);
    const inner = ring(18, 9, 0.9, -turn * 1.4);
    pool(ctx, at, 2, ICE, 0.1 + 0.12 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0; glow(ctx, x, cy, 24, ICE, 0.25 + 0.3 * s); // (its heart)
      const bonds = (pts, a, w) => {
        ctx.globalAlpha = a0 * a; ctx.strokeStyle = rgba(ICE, 0.85); ctx.lineWidth = w;
        for (let i = 0; i < 6; i++) {
          const [ax, ay] = pts[i]; const [bx, by] = pts[(i + 1) % 6];
          line(ctx, ax, ay, bx, by);
          if (i % 2) line(ctx, ax + (x - ax) * 0.16, ay + (cy - ay) * 0.16, bx + (x - bx) * 0.16, by + (cy - by) * 0.16);
        }
      };
      bonds(inner, 0.45, 1);
      bonds(outer, 0.8, 1.4);
      for (const [px, py] of inner) { ctx.globalAlpha = a0 * 0.7; glow(ctx, px, py, 4, CYAN, 0.7); }
      for (const [px, py] of outer) { ctx.globalAlpha = a0; glow(ctx, px, py, 7, ICE, 0.75); glow(ctx, px, py, 2.4, [255, 255, 255], 0.95); }
      const n = Math.round((2 + 3 * s) * o.q) || 1; // (atoms drawn in from outside to react at its heart)
      for (let i = 0; i < n; i++) {
        const k = (t * (0.25 + 0.3 * s) + i / n) % 1;
        const ang = hash(i, 1) * TAU + Math.floor(t * (0.25 + 0.3 * s) + i / n) * 2.1;
        const d = 70 * (1 - k);
        ctx.globalAlpha = a0 * Math.sin(Math.PI * k);
        glow(ctx, x + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.5, 4, [255, 220, 150], 0.9);
      }
      const sparks = Math.round((2 + 6 * s) * o.q); // (sparks flying off its bonds)
      for (let i = 0; i < sparks; i++) {
        const lap = t * (0.9 + 1.5 * s) + i * 0.29;
        const k = lap % 1;
        const j = (Math.floor(lap) * 7 + i) % 6;
        const [ax, ay] = outer[j]; const [bx, by] = outer[(j + 1) % 6];
        const sx = (ax + bx) / 2; const sy = (ay + by) / 2;
        const dx = sx - x; const dy = sy - cy;
        ctx.globalAlpha = a0 * (1 - k) * (0.5 + 0.5 * s);
        glow(ctx, sx + dx * k * 0.9, sy + dy * k * 0.9 - 10 * k, 3, [255, 230, 140], 0.95);
      }
    });
    return hitOf(at, 2, 44);
  },

  /** Atoms: a field coil, tall, its windings glowing, field lines looping out with charges riding them and arcs of
   * lightning cracking from its crown. */
  coil(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 12;
    const crown = cy - 30;
    pool(ctx, at, 2, CYAN, 0.08 + 0.12 * s);
    lit(ctx, () => {
      for (let i = 0; i < 5; i++) { // (field lines, looping out of one end and into the other)
        const h = 22 + i * 14;
        const w = 14 + i * 6;
        ctx.globalAlpha = a0 * (0.25 + 0.3 * s) * (1 - i * 0.15);
        ctx.strokeStyle = rgba(CYAN, 0.8); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, cy - h * 0.55, w, h * 0.55, 0, 0, TAU); ctx.stroke();
        const k = (t * (0.3 + 0.9 * s) + i * 0.21) % 1; // (a charge riding it)
        const ang = k * TAU;
        ctx.globalAlpha = a0;
        glow(ctx, x + Math.cos(ang) * w, cy - h * 0.55 + Math.sin(ang) * h * 0.55, 3.5, [255, 240, 160], 0.85);
      }
      const arcs = Math.round((1 + 3 * s) * o.q); // (lightning from its crown, flickering)
      for (let i = 0; i < arcs; i++) {
        const seed = Math.floor(t * 10 + i * 3.7);
        if (hash(seed, i) < 0.35 - 0.25 * s) continue; // (not every frame: it cracks)
        const ang = -Math.PI / 2 + (hash(seed, i + 9) - 0.5) * 2.6;
        const len = 26 + 24 * hash(seed, i + 4);
        const ex = x + Math.cos(ang) * len;
        const ey = crown + Math.sin(ang) * len * 0.8;
        ctx.globalAlpha = a0 * 0.35; ctx.strokeStyle = rgba(CYAN, 0.8); ctx.lineWidth = 4;
        bolt(ctx, x, crown, ex, ey, seed, 9);
        ctx.globalAlpha = a0 * 0.95; ctx.strokeStyle = rgba([230, 255, 255], 0.95); ctx.lineWidth = 1.2;
        bolt(ctx, x, crown, ex, ey, seed, 9);
        glow(ctx, ex, ey, 5, CYAN, 0.7);
      }
      ctx.globalAlpha = a0; glow(ctx, x, crown, 10 + 5 * s, CYAN, 0.5 + 0.3 * s);
      glow(ctx, x, cy - 6, 18, [255, 190, 120], 0.15 + 0.2 * s); // (its windings, hot)
    });
    ctx.globalAlpha = a0; // (the coil: turns of wire round its core, a sphere on its crown)
    ctx.strokeStyle = 'rgba(255,190,120,0.85)'; ctx.lineWidth = 1.6;
    for (let j = 0; j < 10; j++) { ctx.beginPath(); ctx.ellipse(x, cy + 8 - j * 2.6, 14, 5, 0, 0, Math.PI); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, cy - 18, 14, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(160,190,230,0.25)'; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,220,240,0.8)'; ctx.lineWidth = 1.4; line(ctx, x, cy - 18, x, crown + 5);
    ctx.beginPath(); ctx.arc(x, crown, 5, 0, TAU); ctx.fillStyle = 'rgba(200,235,255,0.35)'; ctx.fill(); ctx.stroke();
    return hitOf(at, 2, 100);
  },

  /** Atoms: an electron cloud, the p-orbitals round a nucleus: three lobed clouds of probability, each along its own
   * axis, turning, shimmering as the electrons are here and there. */
  orbital(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 30;
    const rot = t * (0.3 + 0.8 * s);
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const AX = [[c, sn, 0], [-sn, c, 0], [0, 0, 1]];
    const COL = [ICE, CYAN, [195, 165, 255]];
    const to = (X, Y, Z) => [x + (X - Y) * 0.8, cy + (X + Y) * 0.4 - Z * 0.9]; // (its own space, onto the map)
    pool(ctx, at, 1, ICE, 0.08 + 0.1 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0; glow(ctx, x, cy, 28, ICE, 0.22 + 0.22 * s);
      const n = Math.round(190 * o.q);
      for (let i = 0; i < n; i++) {
        const ax = i % 3;
        const side = hash(i, 1) < 0.5 ? 1 : -1;
        const d = 5 + 17 * Math.sqrt(hash(i, 2));
        const sp = (hash(i, 3) - 0.5) * d * 0.8 + Math.sin(t * 3 + i) * 0.8;
        const A = AX[ax];
        const P = AX[(ax + 1) % 3];
        const [px, py] = to(A[0] * d * side + P[0] * sp, A[1] * d * side + P[1] * sp, A[2] * d * side + P[2] * sp);
        ctx.globalAlpha = a0 * (0.55 + 0.4 * s) * (1 - d / 26) * (0.65 + 0.35 * Math.sin(t * 7 + i * 1.3));
        ctx.fillStyle = rgba(COL[ax], 1);
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
      ctx.globalAlpha = a0; glow(ctx, x, cy, 6, [255, 210, 150], 0.9); glow(ctx, x, cy, 2, [255, 255, 240], 1); // (the nucleus)
    });
    return hitOf(at, 1, 54);
  },

  /** Atoms: a plasma globe, tendrils of light crackling out from its heart to the glass, drifting round, bright where
   * they touch it. */
  globe(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const R = 30;
    const cy = y - 14 - R;
    const VIOLET = [200, 130, 255];
    pool(ctx, at, 2, VIOLET, 0.08 + 0.1 * s);
    ctx.globalAlpha = a0; // (its stand)
    poly(ctx, [[x - 16, y - 2], [x + 16, y - 2], [x + 10, y - 14], [x - 10, y - 14]], 'rgba(40,44,70,0.9)');
    ctx.strokeStyle = 'rgba(160,170,220,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    lit(ctx, () => {
      ctx.globalAlpha = a0; glow(ctx, x, cy, R * 1.7, VIOLET, 0.12 + 0.18 * s);
      const n = Math.round((4 + 6 * s) * o.q) || 3;
      for (let i = 0; i < n; i++) { // (its tendrils)
        const ang = hash(i, 1) * TAU + t * (0.2 + 0.35 * hash(i, 2)) + Math.sin(t * 0.7 + i) * 0.6;
        const ex = x + Math.cos(ang) * R * 0.95;
        const ey = cy + Math.sin(ang) * R * 0.95;
        const seed = Math.floor(t * 12 + i * 5);
        ctx.globalAlpha = a0 * 0.35; ctx.strokeStyle = rgba(VIOLET, 0.9); ctx.lineWidth = 3.5;
        bolt(ctx, x, cy, ex, ey, seed, 7);
        ctx.globalAlpha = a0 * 0.95; ctx.strokeStyle = 'rgba(255,215,255,0.95)'; ctx.lineWidth = 1;
        bolt(ctx, x, cy, ex, ey, seed, 7);
        glow(ctx, ex, ey, 5, [255, 170, 255], 0.8);
      }
      ctx.globalAlpha = a0; glow(ctx, x, cy, 9, [255, 225, 255], 0.95); // (its heart)
    });
    ctx.globalAlpha = a0; // (the glass)
    const g = ctx.createRadialGradient(x - R * 0.35, cy - R * 0.35, 2, x, cy, R);
    g.addColorStop(0, 'rgba(230,215,255,0.16)'); g.addColorStop(1, 'rgba(120,80,200,0.08)');
    ctx.beginPath(); ctx.arc(x, cy, R, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(225,210,255,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, cy, R - 4, Math.PI * 1.1, Math.PI * 1.45); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    return hitOf(at, 2, 80);
  },

  /** Atoms: an accelerator ring, two bunches of particles racing round it the opposite ways, its magnets along it, and
   * where they meet, a collision: a flash and tracks curling out of it. */
  ring(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 8;
    const rx = 48;
    const ry = 22;
    const w = 1.1 + 2.4 * s;
    const on = (ang, d = 0) => [x + Math.cos(ang) * (rx + d), cy + Math.sin(ang) * (ry + d * 0.5)];
    pool(ctx, at, 2, CYAN, 0.08 + 0.1 * s);
    ctx.globalAlpha = a0;
    ctx.strokeStyle = rgba(ICE, 0.3); ctx.lineWidth = 7; // (its tube)
    ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba(ICE, 0.75); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, cy, rx + 3.5, ry + 1.8, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, cy, rx - 3.5, ry - 1.8, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) { // (its magnets)
      const [mx, my] = on((i / 12) * TAU);
      poly(ctx, [[mx - 3, my - 5], [mx + 3, my - 5], [mx + 3, my + 2], [mx - 3, my + 2]], 'rgba(255,185,110,0.75)');
    }
    lit(ctx, () => {
      for (const dir of [1, -1]) { // (the two bunches, each trailing light)
        for (let j = 14; j >= 0; j--) {
          const [px, py] = on(dir * (t * w - j * 0.05));
          const k = j / 14;
          ctx.globalAlpha = a0 * (1 - k);
          glow(ctx, px, py, 4.5 * (1 - k) + 1.5, dir > 0 ? CYAN : [255, 205, 130], 0.9);
        }
      }
      const since = (t * w) % Math.PI; // (they meet twice a lap, where the last one happened)
      if (since < 0.9) {
        const k = since / 0.9;
        const [mx, my] = on(Math.floor((t * w) / Math.PI) * Math.PI);
        ctx.globalAlpha = a0 * (1 - k) ** 2;
        glow(ctx, mx, my, 10 + 26 * (1 - k), [255, 255, 255], 0.9);
        ctx.globalAlpha = a0 * (1 - k);
        ctx.lineWidth = 1;
        for (let m = 0; m < Math.round(8 * o.q); m++) { // (tracks curling out of it)
          const a = (m / 8) * TAU + hash(m, Math.floor((t * w) / Math.PI));
          const rr = 6 + 4 * (m % 3);
          ctx.strokeStyle = rgba(m % 2 ? CYAN : [255, 220, 150], 0.9);
          ctx.beginPath(); ctx.arc(mx + Math.cos(a) * rr, my + Math.sin(a) * rr * 0.6, rr, a + Math.PI, a + Math.PI + k * 3.2 * (m % 2 ? 1 : -1), m % 2 === 0); ctx.stroke();
        }
      }
    });
    return hitOf(at, 2, 34);
  },

  /** Atoms: a fusion torus, the landmark: a ring of plasma held in its coils round a central column, threads of plasma
   * twisting round it, fusions flashing in it and neutrons flying out. */
  tokamak(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 3);
    const cy = y - 30;
    const RX = 64;
    const RY = 27;
    const TUBE = 15;
    const PINK = [255, 130, 225];
    const coil = (ang, front) => {
      const cx = x + Math.cos(ang) * RX;
      const cyy = cy + Math.sin(ang) * RY;
      ctx.strokeStyle = `rgba(255,190,120,${front ? 0.7 : 0.22})`; ctx.lineWidth = front ? 1.5 : 1.2;
      ctx.beginPath(); ctx.ellipse(cx, cyy, 3 + 4 * Math.abs(Math.cos(ang)), TUBE + 2, 0, 0, TAU); ctx.stroke();
    };
    const COILS = 12;
    pool(ctx, at, 3, PINK, 0.08 + 0.1 * s);
    ctx.globalAlpha = a0;
    for (let i = 0; i < COILS; i++) { const ang = (i / COILS) * TAU; if (Math.sin(ang) < 0) coil(ang, false); }
    poly(ctx, [[x - 8, cy + 10], [x - 8, cy - 34], [x + 8, cy - 34], [x + 8, cy + 10]], 'rgba(160,190,230,0.22)'); // (its central column)
    ctx.strokeStyle = 'rgba(200,220,245,0.7)'; ctx.lineWidth = 1; ctx.stroke();
    lit(ctx, () => {
      ctx.globalAlpha = a0; // (the plasma ring)
      ctx.strokeStyle = rgba(PINK, 0.22 + 0.22 * s); ctx.lineWidth = 14;
      ctx.beginPath(); ctx.ellipse(x, cy, RX, RY, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,200,250,0.6)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x, cy, RX, RY, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(x, cy, RX, RY, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba([255, 175, 240], 0.55); ctx.lineWidth = 0.9;
      for (let f = 0; f < 3; f++) { // (threads twisting round it)
        ctx.beginPath();
        for (let j = 0; j <= 90; j++) {
          const ang = (j / 90) * TAU;
          const tw = ang * 9 + t * (1.5 + 4 * s) + f * 2.1;
          const px = x + Math.cos(ang) * (RX + Math.cos(tw) * 6);
          const py = cy + Math.sin(ang) * (RY + Math.cos(tw) * 3) - Math.sin(tw) * 6;
          if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      const m = Math.round((1 + 4 * s) * o.q) || 1; // (fusions: a flash, and a neutron out)
      for (let i = 0; i < m; i++) {
        const lap = t * (0.5 + 0.8 * s) + hash(i, 1);
        const k = (lap % 1) / 0.4;
        if (k >= 1) continue;
        const n = Math.floor(lap);
        const ang = hash(i, n) * TAU;
        const px = x + Math.cos(ang) * RX;
        const py = cy + Math.sin(ang) * RY;
        const dir = hash(n, i + 3) * TAU;
        ctx.globalAlpha = a0 * (1 - k);
        glow(ctx, px, py, 4 + 10 * (1 - k), [255, 255, 255], 0.95);
        ctx.strokeStyle = rgba(CYAN, 0.9); ctx.lineWidth = 1.2;
        line(ctx, px, py, px + Math.cos(dir) * 70 * k, py + Math.sin(dir) * 35 * k - 20 * k);
      }
    });
    ctx.globalAlpha = a0;
    for (let i = 0; i < COILS; i++) { const ang = (i / COILS) * TAU; if (Math.sin(ang) >= 0) coil(ang, true); }
    return hitOf(at, 3, 72);
  },
};
