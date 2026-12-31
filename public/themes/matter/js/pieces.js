// Matter's pieces (#179: the vein keeps a build flow, each scale its own pieces): four a scale, built on City's build
// rules (city/js/build.js: tickets, placing, the card, taking down), each its own kind with no City piece (addKinds),
// so City keeps them but doesn't draw them. The four slots are the same across the three scales — a piece built in
// Dust is its counterpart in Cells and Atoms (direct), on the same squares, as the town is the same town at each
// scale. They do nothing to the agents (Looks, as City's park and fountain); each stirs with the work: the more of
// the town's agents at work, the brighter and quicker it goes (stir, from the world each frame).
import { iso, poly, clamp } from '../../../draw.js';

// the slots: size (squares a side) and price, the same at every scale; each scale's piece in the slot
const SLOTS = [
  { size: 1, price: 60, dust: ['prism', 'Prism'], cells: ['vacuole', 'Vacuole'], atoms: ['ion', 'Ion'] },
  { size: 1, price: 100, dust: ['lens', 'Lens'], cells: ['gland', 'Signal gland'], atoms: ['emitter', 'Photon emitter'] },
  { size: 2, price: 140, dust: ['eddy', 'Dust eddy'], cells: ['vessel', 'Vessel'], atoms: ['catalyst', 'Catalyst ring'] },
  { size: 2, price: 220, dust: ['shaft', 'Sunshaft'], cells: ['neuron', 'Neuron'], atoms: ['coil', 'Field coil'] },
];
const DOES = {
  prism: 'Looks: splits a ray of the beam into its colours across the ground — brighter the more are at work',
  lens: 'Looks: gathers the light to a hot point on the ground below it — hotter the more are at work',
  eddy: 'Looks: a slow whirl of dust — it spins up the more are at work',
  shaft: 'Looks: a column of light from above, motes rising in it — the more at work, the more rise',
  vacuole: 'Looks: a bubble of the tissue, swaying — it swells the more are at work',
  gland: 'Looks: pulses out rings of signal — quicker the more are at work',
  vessel: 'Looks: a loop of vessel, cells carried round it — they flow faster the more are at work',
  neuron: 'Looks: a nerve cell — it fires along its dendrites the more are at work',
  ion: 'Looks: a lone charged nucleus in its field — the field brightens the more are at work',
  emitter: 'Looks: a crystal throwing off photons — more of them the more are at work',
  catalyst: 'Looks: a ring of bonded atoms turning, sparks at its bonds — quicker the more are at work',
  coil: 'Looks: a coil and its field lines, charges riding them — faster the more are at work',
};
const SCALES = ['dust', 'cells', 'atoms'];
const sheetOf = (scale) => `matter.${scale}`;
const kindOf = (scale, own) => `${sheetOf(scale)}:${own}`;

/** The scale's own pieces as City's build rules take them (addKinds): 'matter.dust:prism' -> { title, price, size }. */
export const ownKinds = (scale) => Object.fromEntries(SLOTS.map((S) => [kindOf(scale, S[scale][0]), { title: S[scale][1], price: S.price, size: S.size, tall: 40 }]));

/**
 * The scale's sheet data for Town flow's counterparts: kinds (title, size, price), no City counterparts, direct (the
 * other two scales' piece in each slot -> this scale's), and what each does.
 */
export function tablesOf(scale) {
  const kinds = {};
  const direct = {};
  const does = {};
  for (const S of SLOTS) {
    const [own, title] = S[scale];
    kinds[own] = { title, size: S.size, price: S.price };
    does[own] = DOES[own];
    for (const other of SCALES) if (other !== scale) (direct[sheetOf(other)] ||= {})[S[other][0]] = own;
  }
  return { kinds, counterparts: {}, direct, does };
}

/** The scale's Build menu: its four, cheapest first, each with whether you can afford it. */
export const catalogOf = (scale, have) => SLOTS.map((S) => ({
  kind: kindOf(scale, S[scale][0]), title: S[scale][1], price: S.price, ride: false, laid: false, afford: S.price <= have, group: null, tip: DOES[S[scale][0]],
}));

// ---------- the stir: how much of the town is at work, eased ----------

let STIR = 0; // 0–1
let WANT = 0;
let LAST = 0;
/** The world as this frame starts: its agents at work, out of all of them, eased so a piece warms and cools. */
export function stirFrom(w, busy) {
  let n = 0;
  let on = 0;
  for (const e of w?.ents?.values?.() || []) {
    if (e.gone != null || e.gx == null) continue;
    n++;
    if (busy.has(e.a?.vs || e.a?.state)) on++;
  }
  WANT = n ? clamp(0.25 + 0.75 * (on / Math.min(n, 6)), 0, 1) : 0; // (six at work is all the stir there is)
  const now = performance.now() / 1000;
  const dt = clamp(now - (LAST || now), 0, 0.5);
  LAST = now;
  STIR += (WANT - STIR) * (1 - Math.exp(-dt * 1.5));
}
/** Whether a piece is still warming or cooling (the frame kept going meanwhile). */
export const stirring = () => Math.abs(WANT - STIR) > 0.02;

// ---------- the art ----------

const TAU = Math.PI * 2;
const mid = (at, n) => iso(at[0] + n / 2, at[1] + n / 2);
const hitOf = (at, n, tall) => { const [x, y] = mid(at, n); return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 }; };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const glow = (ctx, x, y, r, c, a) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};
/** Its ground: a faint pool of the scale's colour over its squares. */
function pool(ctx, at, n, c, a) {
  const [x, y] = mid(at, n);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.5);
  glow(ctx, 0, 0, n * 30, c, a);
  ctx.restore();
}
const lit = (ctx, f) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; f(); ctx.restore(); };
const SPECTRUM = [[255, 80, 80], [255, 170, 60], [255, 240, 90], [90, 230, 120], [80, 170, 255], [170, 110, 255]];
const WARM = [255, 214, 150];
const PLUM = [236, 120, 190];
const RED = [255, 96, 110];
const SIGNAL = [255, 170, 80];
const ICE = [150, 215, 255];
const CYAN = [110, 240, 255];

const ART = {
  prism(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    const cy = y - 22 + Math.sin(t * 0.9) * 2;
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.35 + 0.4 * s); // (the ray in, from the upper left)
      ctx.strokeStyle = rgba(WARM, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 34, cy - 20); ctx.lineTo(x - 4, cy); ctx.stroke();
      SPECTRUM.forEach((c, i) => { // (and out, fanned across the ground)
        ctx.globalAlpha = a0 * (0.25 + 0.45 * s);
        ctx.strokeStyle = rgba(c, 0.85);
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x + 4, cy + 1); ctx.lineTo(x + 14 + i * 4, y + 6 - i * 1.5); ctx.stroke();
      });
    });
    ctx.globalAlpha = a0 * 0.85; // (the glass)
    poly(ctx, [[x - 7, cy + 6], [x + 7, cy + 6], [x, cy - 8]], 'rgba(200,230,255,0.22)');
    ctx.strokeStyle = 'rgba(230,245,255,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    return hitOf(at, 1, 36);
  },
  lens(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    const cy = y - 26 + Math.sin(t * 0.7 + 1) * 2;
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.3 + 0.5 * s); // (the cone down to its focus)
      const g = ctx.createLinearGradient(x, cy, x, y);
      g.addColorStop(0, rgba(WARM, 0.25)); g.addColorStop(1, rgba(WARM, 0.05));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 11, cy); ctx.lineTo(x + 11, cy); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = a0;
      glow(ctx, x, y, 8 + 6 * s, WARM, 0.5 + 0.4 * s); // (the hot point)
      glow(ctx, x, y, 2.5, [255, 255, 240], 0.9);
    });
    ctx.globalAlpha = a0 * 0.9;
    ctx.beginPath(); ctx.ellipse(x, cy, 12, 3.6, 0, 0, TAU);
    ctx.fillStyle = 'rgba(190,225,255,0.18)'; ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke();
    const k = (t * 0.6) % 1; // (a glint crossing it)
    lit(ctx, () => { ctx.globalAlpha = a0 * 0.8 * Math.sin(Math.PI * k); glow(ctx, x - 10 + 20 * k, cy - 1, 4, [255, 255, 255], 0.9); });
    return hitOf(at, 1, 40);
  },
  eddy(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    pool(ctx, at, 2, WARM, 0.08 + 0.08 * s);
    const spin = t * (0.6 + 2.2 * s);
    lit(ctx, () => {
      for (let i = 0; i < 46; i++) {
        const h = i / 46; // (low and wide to high and narrow: a funnel)
        const r = 26 * (1 - h * 0.7);
        const ang = spin * (1 + h) + i * 2.4;
        const px = x + Math.cos(ang) * r;
        const py = y - h * 46 + Math.sin(ang) * r * 0.45;
        ctx.globalAlpha = a0 * (0.25 + 0.5 * s) * (0.4 + 0.6 * Math.sin(Math.PI * h));
        glow(ctx, px, py, 2.2, WARM, 0.9);
      }
    });
    return hitOf(at, 2, 50);
  },
  shaft(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    lit(ctx, () => {
      ctx.globalAlpha = a0 * (0.4 + 0.35 * s);
      const g = ctx.createLinearGradient(x, y - 130, x, y);
      g.addColorStop(0, rgba(WARM, 0)); g.addColorStop(0.5, rgba(WARM, 0.16)); g.addColorStop(1, rgba(WARM, 0.32));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 10, y - 130); ctx.lineTo(x + 10, y - 130); ctx.lineTo(x + 26, y); ctx.lineTo(x - 26, y); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = a0;
      pool(ctx, at, 2, WARM, 0.2 + 0.2 * s);
      const n = 6 + Math.round(14 * s); // (motes rising in it)
      for (let i = 0; i < n; i++) {
        const k = (t * 0.12 + i * 0.137) % 1;
        const px = x + Math.sin(i * 7.1 + t * 0.5) * (22 - 14 * k);
        ctx.globalAlpha = a0 * 0.8 * Math.sin(Math.PI * k);
        glow(ctx, px, y - k * 120, 2, [255, 240, 210], 0.9);
      }
    });
    return hitOf(at, 2, 120);
  },
  vacuole(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    const r = 11 + 3 * s;
    const cy = y - r - 2;
    ctx.globalAlpha = a0;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { // (its membrane, wobbling)
      const ang = (i / 24) * TAU;
      const rr = r * (1 + 0.06 * Math.sin(ang * 3 + t * 1.6));
      const px = x + Math.cos(ang) * rr;
      const py = cy + Math.sin(ang) * rr * 0.92;
      if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.fillStyle = rgba(PLUM, 0.12); ctx.fill();
    ctx.strokeStyle = rgba(PLUM, 0.7); ctx.lineWidth = 1.4; ctx.stroke();
    lit(ctx, () => {
      for (let i = 0; i < 5; i++) { const ang = t * 0.4 + i * 1.3; glow(ctx, x + Math.cos(ang) * r * 0.5, cy + Math.sin(ang * 1.3) * r * 0.4, 2.2, PLUM, 0.7); }
      ctx.globalAlpha = a0 * 0.6; glow(ctx, x - r * 0.4, cy - r * 0.45, 3, [255, 255, 255], 0.7);
    });
    return hitOf(at, 1, 30);
  },
  gland(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    const cy = y - 12;
    const rate = 0.5 + 1.4 * s;
    lit(ctx, () => {
      for (let i = 0; i < 3; i++) { // (rings of signal, out across the ground)
        const k = (t * rate * 0.5 + i / 3) % 1;
        ctx.globalAlpha = a0 * 0.7 * (1 - k);
        ctx.strokeStyle = rgba(SIGNAL, 0.9);
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.ellipse(x, y, 6 + 28 * k, (6 + 28 * k) * 0.5, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 12 + 4 * Math.sin(t * rate * 3), SIGNAL, 0.35 + 0.3 * s);
    });
    ctx.globalAlpha = a0;
    ctx.beginPath(); ctx.ellipse(x, cy, 8, 9, 0, 0, TAU);
    ctx.fillStyle = rgba(PLUM, 0.35); ctx.fill();
    ctx.strokeStyle = rgba([255, 190, 140], 0.8); ctx.lineWidth = 1.3; ctx.stroke();
    return hitOf(at, 1, 26);
  },
  vessel(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    const rx = 36;
    const ry = 18;
    ctx.globalAlpha = a0;
    ctx.lineWidth = 9; // (its wall)
    ctx.strokeStyle = rgba(PLUM, 0.22);
    ctx.beginPath(); ctx.ellipse(x, y - 4, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = rgba(PLUM, 0.6);
    ctx.beginPath(); ctx.ellipse(x, y - 4, rx + 4.5, ry + 4.5, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 4, rx - 4.5, ry - 4.5, 0, 0, TAU); ctx.stroke();
    const flow = t * (0.15 + 0.6 * s);
    lit(ctx, () => {
      for (let i = 0; i < 9; i++) { // (cells carried round it)
        const ang = (flow + i / 9) * TAU;
        const px = x + Math.cos(ang) * rx;
        const py = y - 4 + Math.sin(ang) * ry;
        ctx.globalAlpha = a0 * 0.85;
        ctx.beginPath(); ctx.ellipse(px, py, 3.6, 2.4, ang, 0, TAU); ctx.fillStyle = rgba(RED, 0.85); ctx.fill();
        glow(ctx, px, py, 6, RED, 0.25 + 0.25 * s);
      }
    });
    return hitOf(at, 2, 30);
  },
  neuron(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    const cy = y - 16;
    const arms = 6;
    ctx.globalAlpha = a0;
    ctx.strokeStyle = rgba(PLUM, 0.55);
    ctx.lineWidth = 1.6;
    const tips = [];
    for (let i = 0; i < arms; i++) { // (its dendrites, branching)
      const ang = (i / arms) * TAU + 0.3;
      const ex = x + Math.cos(ang) * 40;
      const ey = cy + Math.sin(ang) * 20 + 8;
      const mx = x + Math.cos(ang + 0.25) * 20;
      const my = cy + Math.sin(ang + 0.25) * 10 + 4;
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ang + 0.6) * 8, ey + Math.sin(ang + 0.6) * 4); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ang - 0.6) * 8, ey + Math.sin(ang - 0.6) * 4); ctx.stroke();
      tips.push([mx, my, ex, ey]);
    }
    lit(ctx, () => {
      const firing = 1 + Math.round(3 * s);
      for (let j = 0; j < firing; j++) { // (a spike running out along one)
        const k = (t * (0.5 + 0.8 * s) + j * 0.37) % 1;
        const [mx, my, ex, ey] = tips[(Math.floor(t * (0.5 + 0.8 * s) + j * 0.37) * 5 + j * 2) % arms];
        const u = 1 - k;
        const px = u * u * x + 2 * u * k * mx + k * k * ex;
        const py = u * u * cy + 2 * u * k * my + k * k * ey;
        ctx.globalAlpha = a0;
        glow(ctx, px, py, 5, SIGNAL, 0.9);
      }
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 14, PLUM, 0.35 + 0.3 * s);
    });
    ctx.globalAlpha = a0;
    ctx.beginPath(); ctx.ellipse(x, cy, 9, 8, 0, 0, TAU);
    ctx.fillStyle = rgba(PLUM, 0.4); ctx.fill();
    ctx.strokeStyle = rgba([255, 200, 230], 0.8); ctx.lineWidth = 1.2; ctx.stroke();
    return hitOf(at, 2, 40);
  },
  ion(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    const cy = y - 16 + Math.sin(t * 1.1) * 1.5;
    lit(ctx, () => {
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 18 + 4 * s, ICE, 0.18 + 0.25 * s); // (its field)
      for (let i = 0; i < 2; i++) { const k = (t * 0.6 + i / 2) % 1; ctx.globalAlpha = a0 * 0.6 * (1 - k); ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, cy, 6 + 16 * k, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = a0;
      glow(ctx, x, cy, 6, [255, 200, 120], 0.9); // (the nucleus)
    });
    ctx.globalAlpha = a0 * 0.9;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.3; // (its charge)
    ctx.beginPath(); ctx.moveTo(x + 7, cy - 9); ctx.lineTo(x + 13, cy - 9); ctx.moveTo(x + 10, cy - 12); ctx.lineTo(x + 10, cy - 6); ctx.stroke();
    return hitOf(at, 1, 32);
  },
  emitter(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 1);
    ctx.globalAlpha = a0 * 0.9; // (the crystal: a hexagonal pillar)
    poly(ctx, [[x - 6, y - 2], [x - 6, y - 26], [x, y - 32], [x + 6, y - 26], [x + 6, y - 2], [x, y + 2]], rgba(ICE, 0.18));
    ctx.strokeStyle = rgba(ICE, 0.75); ctx.lineWidth = 1.1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x, y - 24); ctx.stroke();
    lit(ctx, () => {
      const n = 2 + Math.round(4 * s);
      for (let i = 0; i < n; i++) { // (photons: little wave packets, up and away)
        const k = (t * 0.5 + i / n) % 1;
        const ang = -Math.PI / 2 + (((i * 2.39) % 1) - 0.5) * 1.6;
        const d = 10 + 60 * k;
        const px = x + Math.cos(ang) * d;
        const py = y - 32 + Math.sin(ang) * d;
        ctx.globalAlpha = a0 * (1 - k);
        ctx.strokeStyle = rgba(CYAN, 0.9); ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let j = -4; j <= 4; j++) { const wx = px + Math.cos(ang) * j * 1.5 - Math.sin(ang) * Math.sin(j * 1.6 + t * 9) * 2; const wy = py + Math.sin(ang) * j * 1.5 + Math.cos(ang) * Math.sin(j * 1.6 + t * 9) * 2; if (j > -4) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy); }
        ctx.stroke();
      }
      ctx.globalAlpha = a0; glow(ctx, x, y - 30, 8 + 4 * s, CYAN, 0.5);
    });
    return hitOf(at, 1, 50);
  },
  catalyst(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    const cy = y - 14;
    const turn = t * (0.15 + 0.5 * s);
    const pts = Array.from({ length: 6 }, (_, i) => { const ang = turn + (i / 6) * TAU; return [x + Math.cos(ang) * 30, cy + Math.sin(ang) * 15]; });
    pool(ctx, at, 2, ICE, 0.08 + 0.1 * s);
    lit(ctx, () => {
      ctx.globalAlpha = a0 * 0.75;
      ctx.strokeStyle = rgba(ICE, 0.8); ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) { // (its bonds, every other one double)
        const [ax, ay] = pts[i]; const [bx, by] = pts[(i + 1) % 6];
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        if (i % 2) { ctx.beginPath(); ctx.moveTo(ax + (x - ax) * 0.15, ay + (cy - ay) * 0.15); ctx.lineTo(bx + (x - bx) * 0.15, by + (cy - by) * 0.15); ctx.stroke(); }
      }
      for (const [px, py] of pts) { ctx.globalAlpha = a0; glow(ctx, px, py, 6, ICE, 0.7); glow(ctx, px, py, 2.2, [255, 255, 255], 0.9); }
      const k = (t * (0.8 + 1.5 * s)) % 1; // (a spark round the ring)
      const i = Math.floor(t * (0.8 + 1.5 * s)) % 6;
      const [ax, ay] = pts[i]; const [bx, by] = pts[(i + 1) % 6];
      ctx.globalAlpha = a0 * (0.4 + 0.6 * s);
      glow(ctx, ax + (bx - ax) * k, ay + (by - ay) * k, 5, [255, 230, 140], 0.95);
    });
    return hitOf(at, 2, 34);
  },
  coil(ctx, at, t, s, a0) {
    const [x, y] = mid(at, 2);
    const cy = y - 10;
    lit(ctx, () => {
      for (let i = 0; i < 4; i++) { // (field lines, looping out of one end and into the other)
        const h = 18 + i * 12;
        ctx.globalAlpha = a0 * (0.25 + 0.3 * s) * (1 - i * 0.18);
        ctx.strokeStyle = rgba(CYAN, 0.8); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, cy - h * 0.55, 10 + i * 4, h * 0.55, 0, 0, TAU); ctx.stroke();
        const k = (t * (0.3 + 0.9 * s) + i * 0.25) % 1; // (a charge riding it)
        const ang = k * TAU;
        ctx.globalAlpha = a0;
        glow(ctx, x + Math.cos(ang) * (10 + i * 4), cy - h * 0.55 + Math.sin(ang) * h * 0.55, 3.5, [255, 240, 160], 0.85);
      }
    });
    ctx.globalAlpha = a0; // (the coil: turns of wire round its core)
    ctx.strokeStyle = 'rgba(255,190,120,0.8)'; ctx.lineWidth = 1.6;
    for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.ellipse(x, cy + 6 - j * 2.6, 13, 5, 0, 0, Math.PI); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, cy - 7, 13, 5, 0, 0, TAU); ctx.fillStyle = 'rgba(160,190,230,0.25)'; ctx.fill(); ctx.stroke();
    return hitOf(at, 2, 80);
  },
};

/** One of the pieces drawn (kind: 'matter.<scale>:<own>'), its corner at, n squares a side: its hit box, or null. */
export function drawPiece(ctx, kind, at, t) {
  const own = kind.slice(kind.indexOf(':') + 1);
  const f = ART[own];
  if (!f) return null;
  const a0 = ctx.globalAlpha;
  ctx.save();
  const hit = f(ctx, at, t, STIR, a0);
  ctx.restore();
  return hit;
}

/** City's build rules' art hook (useItemArt): a Matter piece, else null (City draws it: never, here). */
export const pieceArt = (ctx, kind, at, t) => (kind.startsWith('matter.') ? drawPiece(ctx, kind, at, t) : null);
pieceArt.cables = () => []; // (no pylons' cables strung in matter)
