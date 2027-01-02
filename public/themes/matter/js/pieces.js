// Matter's pieces (#179: the vein keeps a build flow, each scale its own pieces): four a scale, built on City's build
// rules (city/js/build.js: tickets, placing, the card, taking down), each its own kind with no City piece (addKinds),
// so City keeps them but doesn't draw them. The four slots are the same across the three scales — a piece built in
// Dust is its counterpart in Cells and Atoms (direct), on the same squares, as the town is the same town at each
// scale. They do nothing to the agents (Looks, as City's park and fountain); each stirs with the work: the more of
// the town's agents at work, the brighter and quicker it goes (stir, from the world each frame). Each is a set piece:
// big, in layers, with its own particles; and it bursts when an agent near it finishes or errs — a flash, a shockwave,
// sparks flung out (red and shaking for an error). Particles Light: half the particles; Off: held still, no bursts.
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
let LEVEL = 'full'; // (the worn scale's Particles: full, light or off)
let SEEN = new Map(); // (each agent's state last frame)
const BURSTS = []; // (agents that just finished or erred: { x, y (squares), err, at (s) })
const BURST = 1.6; // (s: how long a piece's burst lasts)
const NEAR = 9; // (squares: how near an agent must be to burst a piece)
/**
 * The world as this frame starts: its agents at work, out of all of them, eased so a piece warms and cools; and which
 * of them just finished (busy to not) or erred, where, so a piece near one bursts. level: Particles (Off: no bursts).
 */
export function stirFrom(w, busy, level = 'full') {
  LEVEL = level;
  const now = performance.now() / 1000;
  const seen = new Map();
  let n = 0;
  let on = 0;
  for (const [id, e] of w?.ents?.entries?.() || []) {
    if (e.gone != null || e.gx == null) continue;
    n++;
    const vs = e.a?.vs || e.a?.state;
    if (busy.has(vs)) on++;
    const was = SEEN.get(id);
    seen.set(id, vs);
    if (was === undefined || was === vs || level === 'off') continue;
    const err = vs === 'error';
    if (err || (busy.has(was) && !busy.has(vs))) {
      const p = e.pos || [e.gx, e.gy];
      BURSTS.push({ x: p[0], y: p[1], err, at: now });
    }
  }
  SEEN = seen;
  while (BURSTS.length && (now - BURSTS[0].at > BURST || BURSTS.length > 24)) BURSTS.shift();
  WANT = n ? clamp(0.25 + 0.75 * (on / Math.min(n, 6)), 0, 1) : 0; // (six at work is all the stir there is)
  const dt = clamp(now - (LAST || now), 0, 0.5);
  LAST = now;
  STIR += (WANT - STIR) * (1 - Math.exp(-dt * 1.5));
}
/** Whether a piece is still warming or cooling (the frame kept going meanwhile). */
export const stirring = () => Math.abs(WANT - STIR) > 0.02 || BURSTS.length > 0;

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

const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
const hash = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A jagged bolt from (x1, y1) to (x2, y2): seed picks its shape (change it to make it flicker), jag how far it strays. */
function bolt(ctx, x1, y1, x2, y2, seed, jag) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const n = 7;
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const off = (hash(seed, i) - 0.5) * jag * Math.sin(Math.PI * u);
    ctx.lineTo(x1 + (x2 - x1) * u - off * 0.4, y1 + (y2 - y1) * u + off);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
/** A soft wobbling closed blob round (x, y), r its radius, squash its height over its width. */
function blobPath(ctx, x, y, r, t, seed, amp, squash = 0.92) {
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const ang = (i / 28) * TAU;
    const rr = r * (1 + amp * Math.sin(ang * 3 + t * 1.6 + seed) + amp * 0.6 * Math.sin(ang * 5 - t * 1.1 + seed * 2));
    const px = x + Math.cos(ang) * rr;
    const py = y + Math.sin(ang) * rr * squash;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

// Each piece: (ctx, at, t, s, a0, o) -> its hit box. s the stir (0–1, lifted by a burst), o.q how many particles
// (Particles Light: half), o.b the burst near it ({ k: 0–1 through it, err }) or null. Drawn big, in layers: a pool
// on the ground, a glow, the thing itself, and its own particles.
const ART = {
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
};

/** A burst round a piece (an agent near it finished, or erred): a flash at its heart, a shockwave across the ground and
 * sparks flung out, in the scale's colour (red for an error, shaking). */
function flourish(ctx, at, n, tall, b, c, q, a0) {
  const [x, y] = mid(at, n);
  const k = b.k;
  const col = b.err ? RED : c;
  const shake = b.err ? Math.sin(k * 60) * 3 * (1 - k) : 0;
  const hx = x + shake;
  const hy = y - tall * 0.45;
  ctx.globalAlpha = a0 * (1 - k) ** 2; // (the flash)
  glow(ctx, hx, hy, 20 + 40 * k, col, 0.6);
  glow(ctx, hx, hy, 6 + 6 * (1 - k), [255, 255, 255], 0.9);
  for (let i = 0; i < 2; i++) { // (the shockwave, two rings)
    const kk = Math.max(0, k - i * 0.15);
    const r = n * 24 * (0.3 + 1.8 * kk);
    ctx.globalAlpha = a0 * (1 - kk) * 0.8;
    ctx.strokeStyle = rgba(col, 0.9); ctx.lineWidth = 2.2 - i;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU); ctx.stroke();
  }
  const m = Math.round(16 * q); // (sparks flung out, falling)
  for (let i = 0; i < m; i++) {
    const ang = (i / m) * TAU + hash(i, 5);
    const sp = 30 + 40 * hash(i, 6);
    const px = hx + Math.cos(ang) * sp * k;
    const py = hy + Math.sin(ang) * sp * k * 0.7 + 40 * k * k;
    ctx.globalAlpha = a0 * (1 - k);
    glow(ctx, px, py, 2.6, col, 0.95);
  }
}

/** One of the pieces drawn (kind: 'matter.<scale>:<own>'), its corner at, n squares a side: its hit box, or null. */
export function drawPiece(ctx, kind, at, t) {
  const own = kind.slice(kind.indexOf(':') + 1);
  const f = ART[own];
  if (!f) return null;
  const a0 = ctx.globalAlpha;
  const n = SIZE[own];
  const off = LEVEL === 'off';
  const b = off ? null : burstNear(at, n, performance.now() / 1000);
  const s = b ? Math.min(1, STIR + 0.7 * (1 - b.k)) : STIR; // (a burst stirs it up, then lets it settle)
  const o = { q: LEVEL === 'light' ? 0.5 : 1, b };
  ctx.save();
  const hit = f(ctx, at, off ? 0 : t, s, a0, o); // (Particles Off: held still)
  if (b && hit) {
    const tall = mid(at, n)[1] - n * 16 - hit.y0;
    lit(ctx, () => flourish(ctx, at, n, tall, b, TINT[SCALE[own]], o.q, a0));
  }
  ctx.restore();
  return hit;
}

// each piece's size and scale, and each scale's colour for a burst
const SIZE = Object.fromEntries(SLOTS.flatMap((S) => SCALES.map((sc) => [S[sc][0], S.size])));
const SCALE = Object.fromEntries(SLOTS.flatMap((S) => SCALES.map((sc) => [S[sc][0], sc])));
const TINT = { dust: WARM, cells: SIGNAL, atoms: CYAN };
/** The burst a piece at at, n squares a side, shows now: { k: 0–1 through it, err }, or null (for the tests). */
export const burstAt = (at, n) => (LEVEL === 'off' ? null : burstNear(at, n, performance.now() / 1000));
/** The freshest burst within NEAR of a piece's middle: { k: 0–1 through it, err }, or null. */
function burstNear(at, n, now) {
  const cx = at[0] + n / 2;
  const cy = at[1] + n / 2;
  let best = null;
  for (const b of BURSTS) {
    const k = (now - b.at) / BURST;
    if (k < 0 || k >= 1 || Math.hypot(b.x - cx, b.y - cy) > NEAR) continue;
    if (!best || k < best.k) best = { k, err: b.err };
  }
  return best;
}

/** City's build rules' art hook (useItemArt): a Matter piece, else null (City draws it: never, here). */
export const pieceArt = (ctx, kind, at, t) => (kind.startsWith('matter.') ? drawPiece(ctx, kind, at, t) : null);
pieceArt.cables = () => []; // (no pylons' cables strung in matter)
