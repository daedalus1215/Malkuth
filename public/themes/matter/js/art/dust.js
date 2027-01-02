// Dust's pieces: light and dust (js/pieces.js SLOTS).
// Each piece: (ctx, at, t, s, a0, o) -> its hit box. s the stir (0–1, lifted by a burst), o.q how many particles
// (Particles Light: half), o.b the burst near it ({ k: 0–1 through it, err }) or null. Drawn big, in layers: a pool
// on the ground, a glow, the thing itself, and its own particles.
import { poly } from '../../../../draw.js';
import { SPECTRUM, TAU, WARM, glow, hash, hitOf, line, lit, mid, pool, rgba } from './kit.js';

export const DUST = {
  /** Dust: a glass prism hanging in the beam, a ray in and the spectrum fanned wide across the ground in soft bands,
   * sparkles drifting down them, a rainbow caught where they land. */
  prism(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 34 + Math.sin(t * 0.9) * 2.5;
    const ex = x + 5;
    const ey = cy + 2;
    const spread = 1 + 0.6 * s;
    const ends = Array.from({ length: 7 }, (_, i) => [x + 16 + i * 8 * spread, y + 18 - i * 4.5 * spread]);
    pool(ctx, at, 1, WARM, 0.06 + 0.1 * s);
    lit(ctx, () => {
      ctx.lineCap = 'round';
      ctx.globalAlpha = a0 * (0.45 + 0.4 * s); // (the ray in, from the upper left: a glow and a white core)
      ctx.strokeStyle = rgba(WARM, 0.22); ctx.lineWidth = 8; line(ctx, x - 52, cy - 34, x - 5, cy);
      ctx.strokeStyle = rgba([255, 248, 225], 0.9); ctx.lineWidth = 1.6; line(ctx, x - 52, cy - 34, x - 5, cy);
      SPECTRUM.forEach((c, i) => { // (the spectrum: a soft band of each colour, out and down to the ground)
        const [ax, ay] = ends[i];
        const [bx, by] = ends[i + 1];
        const g = ctx.createLinearGradient(ex, ey, (ax + bx) / 2, (ay + by) / 2);
        g.addColorStop(0, rgba(c, 0.55)); g.addColorStop(1, rgba(c, 0.12));
        ctx.globalAlpha = a0 * (0.35 + 0.45 * s) * (0.85 + 0.15 * Math.sin(t * 3 + i));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ax, ay); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = a0 * (0.5 + 0.4 * s); // (and the rainbow where it lands)
        ctx.save(); ctx.translate((ax + bx) / 2, (ay + by) / 2); ctx.scale(1, 0.5); glow(ctx, 0, 0, 7 + 4 * s, c, 0.5); ctx.restore();
      });
      const n = Math.round((6 + 10 * s) * o.q); // (sparkles drifting down the bands)
      for (let i = 0; i < n; i++) {
        const k = (t * (0.18 + 0.2 * s) + hash(i, 3)) % 1;
        const w = hash(i, 4) * 6;
        const j = Math.min(5, Math.floor(w));
        const [ax, ay] = ends[j];
        const [bx, by] = ends[j + 1];
        const f = w - j;
        const px = ex + (ax + (bx - ax) * f - ex) * k;
        const py = ey + (ay + (by - ay) * f - ey) * k;
        ctx.globalAlpha = a0 * Math.sin(Math.PI * k) * (0.5 + 0.5 * Math.sin(t * 8 + i * 3));
        glow(ctx, px, py, 2.4, SPECTRUM[j], 0.95);
      }
      ctx.globalAlpha = a0; glow(ctx, x, cy, 16 + 6 * s, WARM, 0.18 + 0.15 * s);
    });
    // the glass: a triangular prism, its front face and the side behind it
    ctx.globalAlpha = a0 * 0.9;
    poly(ctx, [[x - 9, cy + 8], [x, cy - 11], [x + 6, cy - 14], [x - 3, cy + 5]], 'rgba(200,230,255,0.12)');
    poly(ctx, [[x - 9, cy + 8], [x + 9, cy + 8], [x, cy - 11]], 'rgba(210,235,255,0.24)');
    ctx.strokeStyle = 'rgba(235,248,255,0.85)'; ctx.lineWidth = 1.2; ctx.stroke();
    const k = (t * 0.5) % 1; // (a glint running up its edge)
    lit(ctx, () => { ctx.globalAlpha = a0 * Math.sin(Math.PI * k); glow(ctx, x - 9 + 9 * k, cy + 8 - 19 * k, 4, [255, 255, 255], 0.95); });
    return hitOf(at, 1, 52);
  },

  /** Dust: a great lens gathering the light to a white-hot point on the ground, heat rippling out from it and embers
   * rising off it. */
  lens(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 38 + Math.sin(t * 0.7 + 1) * 2;
    pool(ctx, at, 1, WARM, 0.1 + 0.15 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.25 + 0.3 * s); // (the light falling on it from above)
      let g = ctx.createLinearGradient(x, cy - 50, x, cy);
      g.addColorStop(0, rgba(WARM, 0)); g.addColorStop(1, rgba(WARM, 0.2));
      ctx.fillStyle = g;
      ctx.fillRect(x - 16, cy - 50, 32, 50);
      ctx.globalAlpha = a0 * (0.35 + 0.5 * s); // (the cone down to its focus)
      g = ctx.createLinearGradient(x, cy, x, y);
      g.addColorStop(0, rgba(WARM, 0.28)); g.addColorStop(1, rgba([255, 240, 200], 0.5));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 16, cy); ctx.lineTo(x + 16, cy); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 3; i++) { // (heat rippling out from the point)
        const k = (t * (0.4 + 0.6 * s) + i / 3) % 1;
        ctx.globalAlpha = a0 * 0.5 * (1 - k);
        ctx.strokeStyle = rgba(WARM, 0.8); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, 5 + 22 * k, (5 + 22 * k) * 0.5, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = a0;
      glow(ctx, x, y, 12 + 10 * s, WARM, 0.55 + 0.35 * s); // (the hot point)
      glow(ctx, x, y, 3.5 + 1.5 * s, [255, 255, 245], 1);
      const n = Math.round((4 + 10 * s) * o.q); // (embers rising off it)
      for (let i = 0; i < n; i++) {
        const k = (t * (0.3 + 0.3 * hash(i, 1)) + hash(i, 2)) % 1;
        const px = x + (hash(i, 5) - 0.5) * 10 + Math.sin(t * 2 + i) * 4 * k;
        ctx.globalAlpha = a0 * (1 - k) * 0.9;
        glow(ctx, px, y - k * 30, 2, [255, 180 - 80 * k, 90], 0.95);
      }
    });
    ctx.globalAlpha = a0 * 0.95; // (the lens: a thick disc of glass in a brass ring)
    ctx.beginPath(); ctx.ellipse(x, cy, 17, 5.2, 0, 0, TAU);
    ctx.fillStyle = 'rgba(190,225,255,0.2)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,140,0.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, cy - 1, 12, 3.2, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.strokeStyle = 'rgba(240,250,255,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    const k = (t * 0.6) % 1; // (a glint crossing it)
    lit(ctx, () => { ctx.globalAlpha = a0 * 0.9 * Math.sin(Math.PI * k); glow(ctx, x - 14 + 28 * k, cy - 1, 5, [255, 255, 255], 0.95); });
    return hitOf(at, 1, 56);
  },

  /** Dust: a whirlwind of dust, a funnel spinning up round a glowing core, streaks of dust swept round it and a ring
   * of grit dragged across the ground. */
  eddy(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    pool(ctx, at, 2, WARM, 0.1 + 0.12 * s);
    const spin = t * (0.7 + 2.6 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.3 + 0.35 * s); // (its core: a column of light up the middle)
      const g = ctx.createLinearGradient(x, y, x, y - 70);
      g.addColorStop(0, rgba(WARM, 0.35)); g.addColorStop(1, rgba(WARM, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y); ctx.lineTo(x + 3, y - 70); ctx.lineTo(x - 3, y - 70); ctx.closePath(); ctx.fill();
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) { // (streaks swept round it)
        const h = (i + 0.5) / 7;
        const r = 34 * (1 - h * 0.65);
        const ang = spin * (1 + h) + i * 1.9;
        ctx.globalAlpha = a0 * (0.25 + 0.35 * s) * Math.sin(Math.PI * h);
        ctx.strokeStyle = rgba(WARM, 0.8); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(x, y - h * 64, r, r * 0.42, 0, ang, ang + 1.4); ctx.stroke();
      }
      const n = Math.round(90 * o.q); // (the dust: low and wide to high and narrow, a funnel)
      for (let i = 0; i < n; i++) {
        const h = i / n;
        const r = 34 * (1 - h * 0.65) * (0.8 + 0.3 * hash(i, 1));
        const ang = spin * (1 + h) + i * 2.4;
        ctx.globalAlpha = a0 * (0.3 + 0.55 * s) * (0.4 + 0.6 * Math.sin(Math.PI * h));
        glow(ctx, x + Math.cos(ang) * r, y - h * 64 + Math.sin(ang) * r * 0.42, 1.6 + 1.2 * hash(i, 2), WARM, 0.9);
      }
      for (let i = 0; i < Math.round(18 * o.q); i++) { // (grit dragged round its foot)
        const ang = spin * 0.8 + (i / 18) * TAU;
        const r = 38 + 4 * Math.sin(i * 3 + t);
        ctx.globalAlpha = a0 * (0.3 + 0.4 * s);
        glow(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.45, 1.5, [255, 230, 190], 0.8);
      }
    });
    return hitOf(at, 2, 72);
  },

  /** Dust: a sunshaft, rays of light falling from a bright opening above, flickering as the dust turns in them, motes
   * rising through it and its light flooding the ground. */
  shaft(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const top = y - 150;
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.4 + 0.35 * s); // (the shaft)
      let g = ctx.createLinearGradient(x, top, x, y);
      g.addColorStop(0, rgba(WARM, 0.05)); g.addColorStop(0.5, rgba(WARM, 0.16)); g.addColorStop(1, rgba(WARM, 0.34));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 12, top); ctx.lineTo(x + 12, top); ctx.lineTo(x + 34, y); ctx.lineTo(x - 34, y); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 5; i++) { // (its rays, each flickering on its own)
        const u = (i + 0.5) / 5 - 0.5;
        const fl = 0.5 + 0.5 * Math.sin(t * (0.7 + 0.3 * i) + i * 2.1);
        ctx.globalAlpha = a0 * (0.12 + 0.2 * s) * fl;
        g = ctx.createLinearGradient(x, top, x, y);
        g.addColorStop(0, rgba([255, 240, 200], 0)); g.addColorStop(0.6, rgba([255, 240, 200], 0.5)); g.addColorStop(1, rgba([255, 240, 200], 0.2));
        ctx.fillStyle = g;
        const w = 3 + 2 * hash(i, 1);
        ctx.beginPath(); ctx.moveTo(x + u * 20 - w / 2, top); ctx.lineTo(x + u * 20 + w / 2, top); ctx.lineTo(x + u * 64 + w, y); ctx.lineTo(x + u * 64 - w, y); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = a0; // (the opening it falls from, and the light on the ground)
      ctx.save(); ctx.translate(x, top); ctx.scale(1, 0.35); glow(ctx, 0, 0, 26, [255, 245, 215], 0.35 + 0.25 * s); ctx.restore();
      pool(ctx, at, 2, WARM, 0.22 + 0.25 * s);
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.5); glow(ctx, 0, 0, 30, [255, 240, 205], 0.25 + 0.2 * s); ctx.restore();
      const n = Math.round((10 + 30 * s) * o.q); // (motes rising through it)
      for (let i = 0; i < n; i++) {
        const k = (t * (0.08 + 0.08 * hash(i, 1)) + hash(i, 2)) % 1;
        const px = x + (hash(i, 3) - 0.5) * (64 - 44 * k) + Math.sin(t * 0.6 + i) * 3;
        ctx.globalAlpha = a0 * 0.85 * Math.sin(Math.PI * k) * (0.6 + 0.4 * Math.sin(t * 5 + i));
        glow(ctx, px, y - k * 140, 1.6 + 1.2 * hash(i, 4), [255, 242, 215], 0.95);
      }
    });
    return hitOf(at, 2, 150);
  },

  /** Dust: a shard of mirror turning in the air, throwing a beam of the light it catches across the ground, a spot of
   * it sweeping round, a flash each time it faces you. */
  shard(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 32 + Math.sin(t * 0.8) * 2;
    const turn = t * (0.5 + 1.2 * s);
    const face = Math.cos(turn);
    const sx = x + Math.cos(turn) * 58;
    const sy = y + 6 + Math.sin(turn) * 24;
    pool(ctx, at, 1, WARM, 0.06 + 0.08 * s);
    lit(ctx, () => {
      const g = ctx.createLinearGradient(x, cy, sx, sy); // (the beam it throws, and the spot where it lands)
      g.addColorStop(0, rgba(WARM, 0.45)); g.addColorStop(1, rgba(WARM, 0.08));
      ctx.globalAlpha = a0 * (0.35 + 0.4 * s);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 1.5, cy); ctx.lineTo(x + 1.5, cy); ctx.lineTo(sx + 9, sy); ctx.lineTo(sx - 9, sy); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = a0;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.5); glow(ctx, 0, 0, 14 + 8 * s, WARM, 0.55 + 0.3 * s); glow(ctx, 0, 0, 4, [255, 250, 235], 0.9); ctx.restore();
      ctx.globalAlpha = a0 * Math.max(0, face) ** 8; // (it faces you: a flash)
      glow(ctx, x, cy, 30, [255, 250, 235], 0.8);
      const n = Math.round((4 + 6 * s) * o.q); // (glitter round it)
      for (let i = 0; i < n; i++) {
        const ang = t * 0.9 + i * 2.1;
        ctx.globalAlpha = a0 * (0.4 + 0.6 * Math.max(0, Math.sin(t * 5 + i * 3)));
        glow(ctx, x + Math.cos(ang) * 14, cy + Math.sin(ang) * 7, 1.8, [255, 245, 220], 0.9);
      }
    });
    const w = 2.5 + 7 * Math.abs(face); // (the shard: jagged, thinner as it turns edge-on)
    ctx.globalAlpha = a0 * 0.95;
    poly(ctx, [[x - w, cy + 8], [x - w * 0.3, cy - 13], [x + w * 0.8, cy - 6], [x + w, cy + 10], [x + w * 0.1, cy + 6]], `rgba(215,238,255,${0.16 + 0.2 * Math.abs(face)})`);
    ctx.strokeStyle = 'rgba(240,250,255,0.9)'; ctx.lineWidth = 1.1; ctx.stroke();
    return hitOf(at, 1, 52);
  },

  /** Dust: an aurora, curtains of light hung in the air, rippling green into violet, stars twinkling through them. */
  aurora(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const GREEN = [110, 255, 170];
    const VIOLET = [190, 120, 255];
    pool(ctx, at, 2, GREEN, 0.06 + 0.08 * s);
    lit(ctx, () => {
      const cols = Math.round(40 * (o.q < 1 ? 0.6 : 1));
      for (let r = 0; r < 3; r++) { // (three curtains, one behind the other)
        const base = y - 16 - r * 7;
        const top = base - 96 - 14 * r;
        const g = ctx.createLinearGradient(x, top, x, base + 8);
        g.addColorStop(0, rgba(VIOLET, 0)); g.addColorStop(0.35, rgba(VIOLET, 0.45)); g.addColorStop(0.75, rgba(GREEN, 0.6)); g.addColorStop(1, rgba(GREEN, 0));
        ctx.fillStyle = g;
        for (let j = 0; j < cols; j++) {
          const u = j / (cols - 1);
          const wave = Math.sin(u * 7 - t * (0.5 + 0.9 * s) + r * 1.7);
          const px = x - 56 + 112 * u + Math.sin(u * 5 + t * 0.6 + r) * 9;
          const py = base + 18 - 36 * u + Math.sin(u * 3 + r) * 5;
          const h = (52 + 34 * s) * (0.65 + 0.35 * wave);
          ctx.globalAlpha = a0 * (0.22 + 0.35 * s) * (0.55 + 0.45 * wave) * Math.sin(Math.PI * u) * (1 - r * 0.2);
          ctx.fillRect(px, py - h, 3.2, h);
        }
      }
      const n = Math.round(12 * o.q); // (stars through it)
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = a0 * (0.3 + 0.7 * Math.max(0, Math.sin(t * (1 + hash(i, 1)) + i * 2)));
        glow(ctx, x - 50 + hash(i, 2) * 100, y - 40 - hash(i, 3) * 80, 1.6, [230, 240, 255], 0.9);
      }
    });
    return hitOf(at, 2, 118);
  },

  /** Dust: a comet going round its squares, its head white-hot, its tail streaming behind it and dust shed off it, the
   * faint light it circles at the middle. */
  comet(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 36;
    const sp = 0.45 + 1.0 * s;
    const pos = (tt) => { const ang = tt * sp; return [x + Math.cos(ang) * 54, cy + Math.sin(ang) * 21 - Math.sin(ang * 2) * 6]; };
    pool(ctx, at, 2, WARM, 0.06 + 0.08 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 16, WARM, 0.3 + 0.2 * s); // (what it circles)
      glow(ctx, x, cy, 3, [255, 245, 225], 0.9);
      const n = Math.round(30 * o.q) || 10; // (its tail)
      for (let i = n; i >= 1; i--) {
        const k = i / n;
        const [px, py] = pos(t - i * 0.05);
        ctx.globalAlpha = a0 * (1 - k) ** 1.5 * 0.85;
        glow(ctx, px, py, 7 * (1 - k) + 2, i % 3 ? WARM : [180, 220, 255], 0.6);
      }
      const m = Math.round((8 + 14 * s) * o.q); // (dust shed off it)
      for (let i = 0; i < m; i++) {
        const age = ((t * 0.6 + hash(i, 1)) % 1) * 1.6;
        const [px, py] = pos(t - age);
        ctx.globalAlpha = a0 * (1 - age / 1.6) * 0.8;
        glow(ctx, px + (hash(i, 2) - 0.5) * 24 * age, py + 14 * age, 1.6, [255, 230, 190], 0.9);
      }
      const [hx, hy] = pos(t); // (its head)
      ctx.globalAlpha = a0;
      glow(ctx, hx, hy, 12 + 4 * s, [255, 240, 210], 0.9);
      glow(ctx, hx, hy, 3.5, [255, 255, 255], 1);
    });
    return hitOf(at, 2, 64);
  },

  /** Dust: a spiral galaxy, the landmark: two arms of motes turning round a blazing core, warm at the middle and blue
   * at the rim, a halo round it all. */
  galaxy(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 3);
    const cy = y - 30;
    const R = 78;
    pool(ctx, at, 3, [170, 180, 255], 0.08 + 0.1 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      ctx.save(); ctx.translate(x, cy); ctx.scale(1, 0.42); glow(ctx, 0, 0, R * 1.15, [150, 160, 255], 0.14 + 0.12 * s); ctx.restore(); // (its halo)
      const n = Math.round(260 * o.q);
      for (let i = 0; i < n; i++) {
        const arm = i % 2;
        const r = 5 + (R - 5) * hash(i, 1) ** 0.75;
        const spin = t * (0.05 + 0.18 * s) * (1.6 - r / R); // (the middle turns quicker)
        const ang = arm * Math.PI + r * 0.055 + spin + (hash(i, 2) - 0.5) * (0.5 + r / R * 0.6);
        const px = x + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r * 0.42;
        const f = r / R;
        const c = f < 0.3 ? [255, 232, 190] : f < 0.65 ? [225, 225, 255] : [140, 175, 255];
        const z = 0.9 + 1.5 * hash(i, 3);
        ctx.globalAlpha = a0 * (0.35 + 0.45 * s) * (1 - f * 0.55) * (0.7 + 0.3 * Math.sin(t * 3 + i));
        ctx.fillStyle = rgba(c, 1);
        ctx.fillRect(px - z / 2, py - z / 2, z, z);
      }
      for (let i = 0; i < Math.round(14 * o.q); i++) { // (a few bright stars in its arms)
        const arm = i % 2;
        const r = 18 + 56 * hash(i, 7);
        const ang = arm * Math.PI + r * 0.055 + t * (0.05 + 0.18 * s) * (1.6 - r / R);
        ctx.globalAlpha = a0 * (0.6 + 0.4 * Math.sin(t * 2 + i));
        glow(ctx, x + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.42, 3, [200, 215, 255], 0.9);
      }
      ctx.globalAlpha = a0; // (its core)
      ctx.save(); ctx.translate(x, cy); ctx.scale(1, 0.6); glow(ctx, 0, 0, 22 + 6 * s, [255, 225, 170], 0.7); ctx.restore();
      glow(ctx, x, cy, 5, [255, 250, 235], 1);
    });
    return hitOf(at, 3, 66);
  },
};
