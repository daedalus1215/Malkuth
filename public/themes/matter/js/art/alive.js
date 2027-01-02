// What makes Matter's pieces feel alive, beyond their own art (js/art/dust.js, cells.js, atoms.js), each in its scale's
// idiom:
// - link: pieces of one scale near each other are joined — Dust by a beam of light, Cells by a vessel, Atoms by field
//   lines — and a burst at one runs along its links to the others, flashing where it arrives
// - tether: an agent that comes near a piece draws it out — a ray of its light (Dust), a strand of tissue (Cells), an
//   arc of charge (Atoms) reaching to it
// - assemble: a piece just built puts itself together — dust drawn in (Dust), a bud swelling and splitting (Cells),
//   atoms snapping into place (Atoms) — then a flash as it's whole
import { TAU, rgba, glow, lit, line, hash, bolt, WARM, PLUM, RED, SIGNAL, ICE, CYAN } from './kit.js';

const TINT = { dust: WARM, cells: SIGNAL, atoms: CYAN };

/** A point u (0–1) along the quadratic from (ax, ay) to (bx, by) through (kx, ky). */
const along = (ax, ay, kx, ky, bx, by, u) => [
  (1 - u) ** 2 * ax + 2 * (1 - u) * u * kx + u * u * bx,
  (1 - u) ** 2 * ay + 2 * (1 - u) * u * ky + u * u * by,
];

/**
 * One link between two pieces of a scale: p and q are { x, y (their focus on the screen), b (a burst at it, or null) }.
 * t the frame's time, lit whether Particles are on, q1 how many particles (Light: half).
 */
export function drawLink(ctx, scale, p, q, t, on, q1, a0) {
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  if (d < 8) return;
  const nx = -(q.y - p.y) / d;
  const ny = (q.x - p.x) / d;
  const mx = (p.x + q.x) / 2;
  const my = (p.y + q.y) / 2;
  const sag = scale === 'dust' ? -Math.min(60, d * 0.18) : scale === 'cells' ? Math.min(40, d * 0.12) : 0; // (a beam arcs up; a vessel hangs)
  const kx = mx;
  const ky = my + sag;
  const fade = Math.max(0.45, Math.min(1, 220 / d));
  const c = TINT[scale];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  if (scale === 'dust') {
    ctx.strokeStyle = rgba(WARM, 1);
    ctx.globalAlpha = a0 * 0.1 * fade; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(kx, ky, q.x, q.y); ctx.stroke();
    ctx.globalAlpha = a0 * 0.45 * fade; ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255,240,210,1)';
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(kx, ky, q.x, q.y); ctx.stroke();
    if (on) for (let i = 0, n = Math.round(5 * q1); i < n; i++) { // (motes drifting along it)
      const u = (t * 0.12 + i / n) % 1;
      const [x, y] = along(p.x, p.y, kx, ky, q.x, q.y, u);
      ctx.globalAlpha = a0 * Math.sin(Math.PI * u) * fade;
      glow(ctx, x, y, 2.4, [255, 240, 210], 0.9);
    }
  } else if (scale === 'cells') {
    const pts = [];
    for (let j = 0; j <= 24; j++) pts.push(along(p.x, p.y, kx, ky, q.x, q.y, j / 24));
    ctx.globalAlpha = a0 * 0.14 * fade; // (the vessel's lumen)
    ctx.strokeStyle = rgba(RED, 1); ctx.lineWidth = 6;
    ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    ctx.globalAlpha = a0 * 0.5 * fade; ctx.strokeStyle = rgba(PLUM, 1); ctx.lineWidth = 1; // (its two walls)
    for (const off of [-3.5, 3.5]) { ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x + nx * off, y + ny * off) : ctx.moveTo(x + nx * off, y + ny * off))); ctx.stroke(); }
    if (on) for (let i = 0, n = Math.round(6 * q1); i < n; i++) { // (blood cells carried along it)
      const u = (t * 0.15 + i / n) % 1;
      const [x, y] = along(p.x, p.y, kx, ky, q.x, q.y, u);
      ctx.globalAlpha = a0 * 0.85 * fade;
      ctx.beginPath(); ctx.ellipse(x, y, 2.6, 1.7, Math.atan2(ny, nx), 0, TAU); ctx.fillStyle = rgba(RED, 0.9); ctx.fill();
    }
  } else {
    ctx.strokeStyle = rgba(ICE, 1); // (field lines: three arcs, bowed out either side)
    ctx.setLineDash([4, 5]);
    for (const bow of [-0.22, 0, 0.22]) {
      const bx = mx + nx * d * bow;
      const by = my + ny * d * bow * 0.6;
      ctx.globalAlpha = a0 * (bow ? 0.3 : 0.45) * fade; ctx.lineWidth = 1;
      ctx.lineDashOffset = -t * 20;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(bx, by, q.x, q.y); ctx.stroke();
      if (on) { // (a charge riding each)
        const u = (t * 0.3 + bow + 0.5) % 1;
        const [x, y] = along(p.x, p.y, bx, by, q.x, q.y, u);
        ctx.globalAlpha = a0 * Math.sin(Math.PI * u) * fade;
        glow(ctx, x, y, 3, CYAN, 0.9);
      }
    }
    ctx.setLineDash([]);
  }
  // a burst at either end runs along it, and flashes where it arrives
  if (on) for (const [from, to, dir] of [[p, q, 1], [q, p, -1]]) {
    if (!from.b || from.b.k > 0.7) continue;
    const u = from.b.k / 0.7;
    const uu = dir > 0 ? u : 1 - u;
    const [x, y] = along(p.x, p.y, kx, ky, q.x, q.y, uu);
    const col = from.b.err ? RED : c;
    ctx.globalAlpha = a0;
    glow(ctx, x, y, 9, col, 0.9);
    glow(ctx, x, y, 3, [255, 255, 255], 1);
    if (u > 0.8) { ctx.globalAlpha = a0 * (1 - u) * 5; glow(ctx, to.x, to.y, 26, col, 0.7); }
  }
  ctx.restore();
}

/**
 * Pieces of one scale joined: a shortest tree over them (so they don't become a web), none longer than reach (screen
 * px). list: [{ x, y, scale, b }].
 */
export function drawLinks(ctx, list, t, on, q1, reach = 520) {
  const a0 = ctx.globalAlpha;
  const by = new Map();
  for (const p of list) (by.get(p.scale) || by.set(p.scale, []).get(p.scale)).push(p);
  for (const [scale, ps] of by) {
    if (ps.length < 2) continue;
    const inTree = [ps[0]];
    const rest = ps.slice(1);
    while (rest.length) {
      let best = null;
      for (const p of inTree) for (const q of rest) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (!best || d < best.d) best = { p, q, d }; }
      inTree.push(best.q);
      rest.splice(rest.indexOf(best.q), 1);
      if (best.d <= reach) drawLink(ctx, scale, best.p, best.q, t, on, q1, a0);
    }
  }
}

/** An agent near a piece draws it out toward it: from the piece's focus (fx, fy) to the agent (ax, ay), k how near. */
export function drawTether(ctx, scale, fx, fy, ax, ay, k, t, a0) {
  const c = TINT[scale];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  if (scale === 'dust') { // (a ray of its light, to the agent)
    const g = ctx.createLinearGradient(fx, fy, ax, ay);
    g.addColorStop(0, rgba(WARM, 0.5)); g.addColorStop(1, rgba(WARM, 0.1));
    ctx.globalAlpha = a0 * k;
    ctx.fillStyle = g;
    const d = Math.hypot(ax - fx, ay - fy) || 1;
    const nx = -(ay - fy) / d;
    const ny = (ax - fx) / d;
    ctx.beginPath(); ctx.moveTo(fx + nx * 1.5, fy + ny * 1.5); ctx.lineTo(ax + nx * 6, ay + ny * 6); ctx.lineTo(ax - nx * 6, ay - ny * 6); ctx.lineTo(fx - nx * 1.5, fy - ny * 1.5); ctx.closePath(); ctx.fill();
    glow(ctx, ax, ay, 10, WARM, 0.5);
  } else if (scale === 'cells') { // (a strand of tissue reaching out, wavering)
    const mx = (fx + ax) / 2 + Math.sin(t * 2) * 8;
    const my = (fy + ay) / 2 + 10 + Math.cos(t * 1.7) * 5;
    ctx.globalAlpha = a0 * k * 0.8;
    ctx.strokeStyle = rgba(PLUM, 0.9); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(mx, my, ax, ay); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,215,240,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(mx, my, ax, ay); ctx.stroke();
    const [x, y] = along(fx, fy, mx, my, ax, ay, (t * 0.8) % 1);
    glow(ctx, x, y, 4, c, 0.9);
  } else { // (an arc of charge, cracking to it)
    const seed = Math.floor(t * 14);
    ctx.globalAlpha = a0 * k * 0.4; ctx.strokeStyle = rgba(CYAN, 0.9); ctx.lineWidth = 3.5;
    bolt(ctx, fx, fy, ax, ay, seed, 12);
    ctx.globalAlpha = a0 * k; ctx.strokeStyle = 'rgba(230,255,255,0.95)'; ctx.lineWidth = 1.1;
    bolt(ctx, fx, fy, ax, ay, seed, 12);
    glow(ctx, ax, ay, 7, CYAN, 0.7);
  }
  ctx.restore();
}

/** A piece just built, putting itself together round its focus (x, y) over its base (bx, by): p 0–1 through it. */
export function drawAssembly(ctx, scale, x, y, bx, by, n, p, a0) {
  const c = TINT[scale];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const R = 30 + n * 22;
  if (scale === 'dust') { // (dust drawn in from all round, spiralling)
    for (let i = 0; i < 60; i++) {
      const u = Math.min(1, p * 1.25 + hash(i, 1) * 0.15);
      const ang = hash(i, 2) * TAU + u * 3;
      const r = R * (1 - u);
      ctx.globalAlpha = a0 * (1 - u) * 0.9;
      glow(ctx, x + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.55, 2.2, c, 0.9);
    }
  } else if (scale === 'cells') { // (a bud swelling, splitting into place)
    const r = R * 0.55 * Math.min(1, p * 1.6);
    const split = Math.max(0, p - 0.55) / 0.45;
    ctx.globalAlpha = a0 * (1 - split * 0.8);
    ctx.strokeStyle = rgba(PLUM, 0.9); ctx.lineWidth = 1.6;
    for (const side of split > 0 ? [-1, 1] : [0]) {
      ctx.beginPath(); ctx.ellipse(x + side * r * 0.7 * split, y, r * (1 - 0.3 * split), r * 0.8 * (1 - 0.3 * split), 0, 0, TAU); ctx.stroke();
      glow(ctx, x + side * r * 0.7 * split, y, r * 0.6, PLUM, 0.3);
    }
  } else { // (atoms flying in along straight lines, snapping into place with a spark)
    for (let i = 0; i < 10; i++) {
      const u = Math.min(1, Math.max(0, p * 1.4 - hash(i, 3) * 0.4));
      const ang = (i / 10) * TAU + 0.3;
      const r = R * (1 - u);
      const px = x + Math.cos(ang) * r;
      const py = y + Math.sin(ang) * r * 0.55;
      if (u < 1) {
        ctx.globalAlpha = a0 * 0.5; ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 1;
        line(ctx, px, py, px + Math.cos(ang) * 14, py + Math.sin(ang) * 8);
        ctx.globalAlpha = a0; glow(ctx, px, py, 4, ICE, 0.9);
      } else if (u === 1 && p < 0.95) { ctx.globalAlpha = a0 * 0.6; glow(ctx, x, y, 6, [255, 255, 255], 0.6); }
    }
  }
  ctx.globalAlpha = a0 * Math.max(0, 1 - Math.abs(p - 0.92) / 0.08); // (whole: a flash, and a ring across the ground)
  glow(ctx, x, y, R * 0.9, c, 0.8);
  glow(ctx, x, y, 8, [255, 255, 255], 1);
  const rk = Math.max(0, (p - 0.85) / 0.15);
  if (rk > 0) {
    ctx.globalAlpha = a0 * (1 - rk);
    ctx.strokeStyle = rgba(c, 0.9); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(bx, by, R * (0.5 + rk), R * (0.5 + rk) * 0.5, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}
