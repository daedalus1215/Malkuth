// Cells' pieces: living tissue (js/pieces.js SLOTS).
// Each piece: (ctx, at, t, s, a0, o) -> its hit box. s the stir (0–1, lifted by a burst), o.q how many particles
// (Particles Light: half), o.b the burst near it ({ k: 0–1 through it, err }) or null. Drawn big, in layers: a pool
// on the ground, a glow, the thing itself, and its own particles.
import { PLUM, RED, SIGNAL, SPECTRUM, TAU, blobPath, bolt, glow, hash, hitOf, line, lit, mid, pool, rgba } from './kit.js';

export const CELLS = {
  /** Cells: a great vacuole, a bubble of the tissue with its contents swirling inside, a bright rim, vesicles budding
   * off it and drifting up. */
  vacuole(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const r = 15 + 4 * s;
    const cy = y - r - 4;
    pool(ctx, at, 1, PLUM, 0.1 + 0.12 * s);
    lit(ctx, () => { ctx.globalAlpha = a0; glow(ctx, x, cy, r * 1.8, PLUM, 0.15 + 0.15 * s); });
    ctx.globalAlpha = a0;
    blobPath(ctx, x, cy, r, t, 0, 0.05);
    const g = ctx.createRadialGradient(x - r * 0.3, cy - r * 0.3, 1, x, cy, r);
    g.addColorStop(0, rgba([255, 200, 235], 0.28)); g.addColorStop(1, rgba(PLUM, 0.1));
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = rgba(PLUM, 0.85); ctx.lineWidth = 1.6; ctx.stroke();
    blobPath(ctx, x, cy, r - 2.5, t, 0.4, 0.05);
    ctx.strokeStyle = rgba([255, 190, 225], 0.3); ctx.lineWidth = 1; ctx.stroke();
    lit(ctx, () => {
      const n = Math.round(9 * o.q) || 1; // (its contents, swirling)
      for (let i = 0; i < n; i++) {
        const ang = t * (0.4 + 0.6 * s) + i * (TAU / n);
        const rr = r * (0.25 + 0.4 * hash(i, 1));
        glow(ctx, x + Math.cos(ang) * rr, cy + Math.sin(ang * 1.3) * rr * 0.8, 2.6, i % 3 ? PLUM : SIGNAL, 0.75);
      }
      ctx.globalAlpha = a0 * 0.7; glow(ctx, x - r * 0.4, cy - r * 0.45, 4, [255, 255, 255], 0.8);
      const m = Math.round((2 + 4 * s) * o.q); // (vesicles budding off its top, drifting up)
      for (let i = 0; i < m; i++) {
        const k = (t * (0.15 + 0.15 * s) + i / Math.max(1, m)) % 1;
        const px = x + (hash(i, 7) - 0.5) * r * 1.4 + Math.sin(t + i) * 3;
        const py = cy - r * 0.8 - k * 40;
        ctx.globalAlpha = a0 * Math.sin(Math.PI * k) * 0.9;
        ctx.strokeStyle = rgba(PLUM, 0.9); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(px, py, 2.5 + 1.5 * (1 - k), 0, TAU); ctx.stroke();
        glow(ctx, px, py, 2, [255, 215, 240], 0.7);
      }
    });
    return hitOf(at, 1, 60);
  },

  /** Cells: a signal gland, lobes pulsing round a bright core, rings of signal out across the ground and specks of
   * hormone sprayed up and away. */
  gland(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const cy = y - 16;
    const rate = 0.6 + 1.6 * s;
    const beat = 0.5 + 0.5 * Math.sin(t * rate * 3);
    pool(ctx, at, 1, SIGNAL, 0.08 + 0.12 * s);
    lit(ctx, () => {
      for (let i = 0; i < 4; i++) { // (rings of signal, out across the ground)
        const k = (t * rate * 0.5 + i / 4) % 1;
        ctx.globalAlpha = a0 * 0.75 * (1 - k);
        ctx.strokeStyle = rgba(SIGNAL, 0.9);
        ctx.lineWidth = 1.6 - k;
        ctx.beginPath(); ctx.ellipse(x, y, 8 + 40 * k, (8 + 40 * k) * 0.5, 0, 0, TAU); ctx.stroke();
      }
      const n = Math.round((5 + 10 * s) * o.q); // (hormone sprayed up and away)
      for (let i = 0; i < n; i++) {
        const k = (t * (0.3 + 0.3 * s) + hash(i, 1)) % 1;
        const ang = -Math.PI / 2 + (hash(i, 2) - 0.5) * 2.2;
        const d = 8 + 46 * k;
        ctx.globalAlpha = a0 * (1 - k) * 0.9;
        glow(ctx, x + Math.cos(ang) * d, cy + Math.sin(ang) * d * 0.8 + 18 * k * k, 2.2, SIGNAL, 0.9);
      }
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 16 + 6 * beat, SIGNAL, 0.3 + 0.35 * s);
    });
    ctx.globalAlpha = a0; // (its lobes round the core, swelling with each beat)
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * TAU + 0.4;
      const lx = x + Math.cos(ang) * 7;
      const ly = cy + Math.sin(ang) * 5;
      blobPath(ctx, lx, ly, 5.5 + 1.5 * beat, t, i, 0.06);
      ctx.fillStyle = rgba(PLUM, 0.35); ctx.fill();
      ctx.strokeStyle = rgba([255, 190, 140], 0.75); ctx.lineWidth = 1; ctx.stroke();
    }
    lit(ctx, () => { ctx.globalAlpha = a0; glow(ctx, x, cy, 5 + 2 * beat, [255, 230, 180], 0.95); });
    return hitOf(at, 1, 40);
  },

  /** Cells: a loop of vessel, its wall glowing, blood cells carried round it on a flow of plasma, capillaries branching
   * off it into the tissue. */
  vessel(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 6;
    const rx = 40;
    const ry = 20;
    const flow = t * (0.15 + 0.65 * s);
    pool(ctx, at, 2, RED, 0.06 + 0.08 * s);
    ctx.globalAlpha = a0;
    ctx.strokeStyle = rgba(PLUM, 0.45); ctx.lineWidth = 1; // (capillaries branching off it)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + 0.5;
      const bx = x + Math.cos(ang) * (rx + 4);
      const by = cy + Math.sin(ang) * (ry + 4);
      const ex = x + Math.cos(ang + 0.2) * (rx + 20);
      const ey = cy + Math.sin(ang + 0.2) * (ry + 10);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(x + Math.cos(ang) * (rx + 14), cy + Math.sin(ang) * (ry + 5), ex, ey); ctx.stroke();
    }
    lit(ctx, () => {
      ctx.globalAlpha = a0; // (its wall, glowing, swelling as a pulse runs round it)
      ctx.lineWidth = 12;
      ctx.strokeStyle = rgba(PLUM, 0.16 + 0.1 * s);
      ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = rgba(RED, 0.1 + 0.12 * s); // (the plasma)
      ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      const pk = (flow * 0.5) % 1; // (the pulse)
      ctx.lineWidth = 14; ctx.strokeStyle = rgba(RED, 0.2 + 0.2 * s);
      ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, pk * TAU, pk * TAU + 0.7); ctx.stroke();
    });
    ctx.globalAlpha = a0;
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = rgba(PLUM, 0.75);
    ctx.beginPath(); ctx.ellipse(x, cy, rx + 6, ry + 6, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, cy, rx - 6, ry - 6, 0, 0, TAU); ctx.stroke();
    lit(ctx, () => {
      const n = Math.round(14 * o.q); // (blood cells carried round it)
      for (let i = 0; i < n; i++) {
        const ang = (flow + i / n + 0.02 * Math.sin(i * 3)) * TAU;
        const wob = 1 + 0.06 * Math.sin(i * 5);
        const px = x + Math.cos(ang) * rx * wob;
        const py = cy + Math.sin(ang) * ry * wob;
        ctx.globalAlpha = a0 * 0.9;
        glow(ctx, px, py, 7, RED, 0.25 + 0.25 * s);
        ctx.beginPath(); ctx.ellipse(px, py, 4, 2.6, ang + Math.PI / 2, 0, TAU); ctx.fillStyle = rgba(RED, 0.9); ctx.fill();
        ctx.beginPath(); ctx.ellipse(px, py, 1.6, 1, ang + Math.PI / 2, 0, TAU); ctx.fillStyle = rgba([120, 20, 40], 0.6); ctx.fill();
      }
    });
    return hitOf(at, 2, 36);
  },

  /** Cells: a nerve cell, its soma glowing, dendrites branching out with bright synapses at their tips, spikes racing
   * out along them and the charge crackling where they fire. */
  neuron(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 22;
    const arms = 7;
    const tips = [];
    pool(ctx, at, 2, PLUM, 0.08 + 0.1 * s);
    ctx.globalAlpha = a0;
    ctx.lineCap = 'round';
    for (let i = 0; i < arms; i++) { // (its dendrites, branching twice)
      const ang = (i / arms) * TAU + 0.3;
      const ex = x + Math.cos(ang) * 48;
      const ey = cy + Math.sin(ang) * 24 + 10;
      const mx = x + Math.cos(ang + 0.25) * 24;
      const my = cy + Math.sin(ang + 0.25) * 12 + 5;
      ctx.strokeStyle = rgba(PLUM, 0.6); ctx.lineWidth = 2.2 - 0.6 * (i % 2);
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.lineWidth = 1;
      const f1 = [ex + Math.cos(ang + 0.6) * 11, ey + Math.sin(ang + 0.6) * 5.5];
      const f2 = [ex + Math.cos(ang - 0.6) * 11, ey + Math.sin(ang - 0.6) * 5.5];
      line(ctx, ex, ey, f1[0], f1[1]); line(ctx, ex, ey, f2[0], f2[1]);
      tips.push({ mx, my, ex, ey, f: [f1, f2] });
    }
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 22, PLUM, 0.35 + 0.35 * s);
      for (const { f } of tips) for (const [fx, fy] of f) glow(ctx, fx, fy, 3, PLUM, 0.35 + 0.3 * s); // (its synapses)
      const rate = 0.5 + 0.9 * s;
      const firing = Math.max(1, Math.round((1 + 4 * s) * o.q));
      for (let j = 0; j < firing; j++) { // (a spike racing out along one, a crackle where it lands)
        const lap = t * rate + j * 0.37;
        const k = lap % 1;
        const { mx, my, ex, ey, f } = tips[(Math.floor(lap) * 5 + j * 2) % arms];
        const u = 1 - k;
        const px = u * u * x + 2 * u * k * mx + k * k * ex;
        const py = u * u * cy + 2 * u * k * my + k * k * ey;
        ctx.globalAlpha = a0;
        glow(ctx, px, py, 7, SIGNAL, 0.95);
        glow(ctx, px, py, 2.5, [255, 250, 230], 1);
        if (k > 0.8) {
          ctx.globalAlpha = a0 * (k - 0.8) * 5;
          ctx.strokeStyle = rgba(SIGNAL, 0.9); ctx.lineWidth = 1;
          for (const [fx, fy] of f) bolt(ctx, ex, ey, fx + (fx - ex), fy + (fy - ey), Math.floor(t * 14) + j, 5);
          glow(ctx, ex, ey, 10, SIGNAL, 0.6);
        }
      }
    });
    ctx.globalAlpha = a0; // (its soma, a nucleus in it)
    blobPath(ctx, x, cy, 11, t, 2, 0.05, 0.85);
    ctx.fillStyle = rgba(PLUM, 0.45); ctx.fill();
    ctx.strokeStyle = rgba([255, 200, 230], 0.85); ctx.lineWidth = 1.3; ctx.stroke();
    lit(ctx, () => { ctx.globalAlpha = a0; glow(ctx, x + 1, cy - 1, 4.5, [255, 210, 240], 0.9); });
    return hitOf(at, 2, 48);
  },

  /** Cells: a tuft of cilia on a patch of membrane, beating in a wave one after another, their tips glowing, specks
   * wafted along over them. */
  cilia(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 1);
    const by0 = y - 4;
    pool(ctx, at, 1, PLUM, 0.08 + 0.1 * s);
    ctx.globalAlpha = a0;
    blobPath(ctx, x, by0, 16, t, 1, 0.04, 0.45); // (the membrane they grow from)
    ctx.fillStyle = rgba(PLUM, 0.3); ctx.fill();
    ctx.strokeStyle = rgba([255, 190, 225], 0.75); ctx.lineWidth = 1.2; ctx.stroke();
    const n = 11;
    const rate = 1.2 + 2.6 * s;
    const tips = [];
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) { // (each cilium, beating a little after the one before it)
      const u = i / (n - 1);
      const bx = x - 13 + 26 * u;
      const by = by0 - Math.sin(Math.PI * u) * 3;
      const len = 28 + 8 * Math.sin(Math.PI * u);
      const sway = Math.sin(t * rate - i * 0.55);
      const tx = bx + sway * 13;
      const ty = by - len + Math.abs(sway) * 5;
      ctx.strokeStyle = rgba(PLUM, 0.85); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + sway * 3, by - len * 0.55, tx, ty); ctx.stroke();
      tips.push([tx, ty]);
    }
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      for (const [tx, ty] of tips) glow(ctx, tx, ty, 3.2, PLUM, 0.6 + 0.3 * s);
      const m = Math.round((5 + 8 * s) * o.q); // (specks wafted along over them)
      for (let i = 0; i < m; i++) {
        const k = (t * (0.18 + 0.35 * s) + hash(i, 1)) % 1;
        ctx.globalAlpha = a0 * Math.sin(Math.PI * k);
        glow(ctx, x - 34 + 68 * k, by0 - 38 - 6 * Math.sin(k * 6 + i), 2.4, SIGNAL, 0.9);
      }
    });
    return hitOf(at, 1, 46);
  },

  /** Cells: a mitochondrion, the cell's furnace: its folded inner membrane glowing, a charge running along the folds,
   * and sparks of energy rising off it. */
  mito(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 18 + Math.sin(t * 0.6) * 1.5;
    const rx = 44;
    const ry = 18;
    const fold = (u) => { // (a point u along its folds, in its own frame)
      const px = -rx + 8 + u * (2 * rx - 16);
      return [px, Math.sin(u * TAU * 4.5) * (ry - 6) * Math.sqrt(Math.max(0, 1 - (px / rx) ** 2))];
    };
    pool(ctx, at, 2, SIGNAL, 0.08 + 0.1 * s);
    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(-0.22);
    lit(ctx, () => { ctx.globalAlpha = a0; ctx.save(); ctx.scale(1, 0.45); glow(ctx, 0, 0, rx * 1.2, SIGNAL, 0.16 + 0.22 * s); ctx.restore(); });
    ctx.globalAlpha = a0;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fillStyle = rgba(PLUM, 0.28); ctx.fill();
    ctx.strokeStyle = rgba(PLUM, 0.9); ctx.lineWidth = 1.7; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, rx - 4, ry - 4, 0, 0, TAU);
    ctx.strokeStyle = rgba([255, 190, 140], 0.45); ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); // (its folds)
    for (let j = 0; j <= 80; j++) { const [px, py] = fold(j / 80); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.strokeStyle = rgba([255, 195, 140], 0.8); ctx.lineWidth = 1.4; ctx.stroke();
    lit(ctx, () => {
      for (let i = 0; i < 2; i++) { // (a charge running along them)
        const [px, py] = fold((t * (0.25 + 0.7 * s) + i * 0.5) % 1);
        ctx.globalAlpha = a0;
        glow(ctx, px, py, 7, SIGNAL, 0.95);
        glow(ctx, px, py, 2.2, [255, 250, 230], 1);
      }
    });
    ctx.restore();
    lit(ctx, () => {
      const m = Math.round((5 + 12 * s) * o.q); // (energy rising off it)
      for (let i = 0; i < m; i++) {
        const k = (t * 0.35 + hash(i, 1)) % 1;
        ctx.globalAlpha = a0 * (1 - k) * Math.min(1, k * 6);
        glow(ctx, x + (hash(i, 2) - 0.5) * 76 + Math.sin(t * 2 + i) * 3, cy - 8 - k * 50, 2.4, [255, 205, 95], 0.95);
      }
    });
    return hitOf(at, 2, 60);
  },

  /** Cells: a diatom, a living jewel: a round shell of glass with ribs and rings of pores, turning slowly, its colours
   * shifting as the light goes through it. */
  diatom(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 2);
    const cy = y - 26 + Math.sin(t * 0.6) * 2;
    const R = 36;
    const rot = t * (0.1 + 0.35 * s);
    pool(ctx, at, 2, [180, 240, 220], 0.08 + 0.1 * s);
    lit(ctx, () => { ctx.globalAlpha = a0; glow(ctx, x, cy, R * 1.5, [170, 240, 220], 0.14 + 0.16 * s); });
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(1, 0.5);
    ctx.globalAlpha = a0;
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, 2, 0, 0, R);
    g.addColorStop(0, 'rgba(215,255,245,0.24)'); g.addColorStop(1, 'rgba(120,200,190,0.06)');
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(225,255,248,0.85)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R - 5, 0, TAU); ctx.strokeStyle = 'rgba(225,255,248,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
    lit(ctx, () => {
      for (let i = 0; i < 28; i++) { // (its ribs, each catching a colour)
        const ang = rot + (i / 28) * TAU;
        ctx.globalAlpha = a0 * (0.35 + 0.35 * s) * (0.6 + 0.4 * Math.sin(t * 2 + i));
        ctx.strokeStyle = rgba(SPECTRUM[(i + Math.floor(t * 1.5)) % 6], 0.8);
        ctx.lineWidth = 1.4;
        line(ctx, Math.cos(ang) * 7, Math.sin(ang) * 7, Math.cos(ang) * (R - 6), Math.sin(ang) * (R - 6));
      }
      ctx.globalAlpha = a0 * 0.75; // (rings of pores)
      ctx.fillStyle = 'rgba(235,255,250,0.9)';
      for (const rr of [13, 21, 28]) {
        const k = Math.round(rr * 0.9);
        for (let j = 0; j < k; j++) { const ang = -rot * 0.5 + (j / k) * TAU; ctx.fillRect(Math.cos(ang) * rr - 1, Math.sin(ang) * rr - 1, 2, 2); }
      }
      ctx.globalAlpha = a0; glow(ctx, 0, 0, 7, [235, 255, 250], 0.7);
      const k = (t * 0.4) % 1; // (a glint round its rim)
      ctx.globalAlpha = a0 * Math.sin(Math.PI * k); glow(ctx, Math.cos(k * TAU * 0.5 + Math.PI) * R, Math.sin(k * TAU * 0.5 + Math.PI) * R, 6, [255, 255, 255], 0.9);
    });
    ctx.restore();
    return hitOf(at, 2, 52);
  },

  /** Cells: an embryo, the landmark: a ball of cells in its shell, dividing over and over — one, two, four, eight,
   * sixteen — then hatching in a flash and starting again. */
  embryo(ctx, at, t, s, a0, o) {
    const [x, y] = mid(at, 3);
    const cy = y - 40;
    const R = 44;
    const cyc = (t * (0.06 + 0.12 * s)) % 1;
    const st = Math.min(4, Math.floor(cyc * 5));
    const f = cyc * 5 - st;
    const spot = (n, i) => { // (where cell i sits when there are 2^n of them)
      const N = 2 ** n;
      if (N === 1) return [0, 0];
      const rr = R * 0.6 * Math.sqrt((i + 0.5) / N);
      const ang = i * 2.39996 + n * 0.7;
      return [Math.cos(ang) * rr, Math.sin(ang) * rr * 0.85];
    };
    const rad = (n) => (R * 0.58) / Math.sqrt(2 ** n) + 2;
    const d = st < 4 ? Math.max(0, (f - 0.65) / 0.35) : 0; // (the last part of each stage: they divide)
    const e = d * d * (3 - 2 * d);
    const cells = [];
    if (d > 0) {
      for (let i = 0; i < 2 ** (st + 1); i++) {
        const [ax, ay] = spot(st, i >> 1);
        const [bx, by] = spot(st + 1, i);
        cells.push({ px: ax + (bx - ax) * e, py: ay + (by - ay) * e, r: rad(st) + (rad(st + 1) - rad(st)) * e, i });
      }
    } else {
      for (let i = 0; i < 2 ** st; i++) { const [px, py] = spot(st, i); cells.push({ px, py, r: rad(st), i }); }
    }
    cells.sort((a, b) => a.py - b.py);
    const hatch = st === 4 ? Math.max(0, (f - 0.75) / 0.25) : 0; // (hatching: a flash, and it begins again)
    const fade = 1 - hatch;
    pool(ctx, at, 3, PLUM, 0.1 + 0.12 * s);
    lit(ctx, () => { ctx.globalAlpha = a0; glow(ctx, x, cy, R * 1.6, PLUM, 0.16 + 0.18 * s); });
    ctx.globalAlpha = a0; // (its shell)
    blobPath(ctx, x, cy, R, t, 3, 0.02, 0.9);
    ctx.fillStyle = rgba(PLUM, 0.1); ctx.fill();
    ctx.strokeStyle = rgba([255, 205, 232], 0.75); ctx.lineWidth = 1.6; ctx.stroke();
    blobPath(ctx, x, cy, R - 4, t, 4, 0.02, 0.9);
    ctx.strokeStyle = rgba([255, 205, 232], 0.25); ctx.lineWidth = 1; ctx.stroke();
    for (const c of cells) {
      ctx.globalAlpha = a0 * fade;
      blobPath(ctx, x + c.px, cy + c.py, c.r, t, c.i, 0.06, 0.9);
      ctx.fillStyle = rgba(PLUM, 0.4); ctx.fill();
      ctx.strokeStyle = rgba([255, 195, 228], 0.85); ctx.lineWidth = 1.1; ctx.stroke();
    }
    lit(ctx, () => {
      for (const c of cells) { ctx.globalAlpha = a0 * fade; glow(ctx, x + c.px, cy + c.py - c.r * 0.1, Math.max(2.5, c.r * 0.4), SIGNAL, 0.75); }
      if (d > 0 && d < 1) { ctx.globalAlpha = a0 * Math.sin(Math.PI * d); glow(ctx, x, cy, R * 0.9, [255, 235, 245], 0.35); } // (the moment they divide)
      if (hatch > 0) { ctx.globalAlpha = a0 * Math.sin(Math.PI * hatch); glow(ctx, x, cy, R * 1.4, [255, 240, 250], 0.8); }
      const m = Math.round(10 * o.q); // (specks drifting round it)
      for (let i = 0; i < m; i++) {
        const ang = t * 0.2 + i * (TAU / m);
        ctx.globalAlpha = a0 * 0.7;
        glow(ctx, x + Math.cos(ang) * (R + 12), cy + Math.sin(ang) * (R + 12) * 0.5, 1.8, PLUM, 0.8);
      }
    });
    return hitOf(at, 3, 90);
  },
};
