// Matter's pieces (#179: the vein keeps a build flow, each scale its own pieces): eight a scale, the last a 3×3
// landmark, built on City's build rules (city/js/build.js: tickets, placing, the card, taking down), each its own kind with no City piece (addKinds),
// so City keeps them but doesn't draw them. The slots are the same across the three scales — a piece built in
// Dust is its counterpart in Cells and Atoms (direct), on the same squares, as the town is the same town at each
// scale. They do nothing to the agents (Looks, as City's park and fountain); each stirs with the work: the more of
// the town's agents at work, the brighter and quicker it goes (stir, from the world each frame). Each is a set piece:
// big, in layers, with its own particles; and it bursts when an agent near it finishes or errs — a flash, a shockwave,
// sparks flung out (red and shaking for an error). Particles Light: half the particles; Off: held still, no bursts.
import { clamp } from '../../../draw.js';
import { mid, lit, flourish, WARM, SIGNAL, CYAN } from './art/kit.js';
import { DUST } from './art/dust.js';
import { CELLS } from './art/cells.js';
import { ATOMS } from './art/atoms.js';

// the slots: size (squares a side) and price, the same at every scale; each scale's piece in the slot
const SLOTS = [
  { size: 1, price: 60, dust: ['prism', 'Prism'], cells: ['vacuole', 'Vacuole'], atoms: ['ion', 'Ion'] },
  { size: 1, price: 80, dust: ['shard', 'Mirror shard'], cells: ['cilia', 'Cilia'], atoms: ['orbital', 'Electron cloud'] },
  { size: 1, price: 100, dust: ['lens', 'Lens'], cells: ['gland', 'Signal gland'], atoms: ['emitter', 'Photon emitter'] },
  { size: 2, price: 140, dust: ['eddy', 'Dust eddy'], cells: ['vessel', 'Vessel'], atoms: ['catalyst', 'Catalyst ring'] },
  { size: 2, price: 180, dust: ['aurora', 'Aurora'], cells: ['mito', 'Mitochondrion'], atoms: ['globe', 'Plasma globe'] },
  { size: 2, price: 220, dust: ['shaft', 'Sunshaft'], cells: ['neuron', 'Neuron'], atoms: ['coil', 'Field coil'] },
  { size: 2, price: 260, dust: ['comet', 'Comet'], cells: ['diatom', 'Diatom'], atoms: ['ring', 'Accelerator ring'] },
  { size: 3, price: 400, dust: ['galaxy', 'Spiral galaxy'], cells: ['embryo', 'Embryo'], atoms: ['tokamak', 'Fusion torus'] }, // (the landmark)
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
  shard: 'Looks: a shard of mirror turning, sweeping a beam of light across the ground — quicker the more are at work',
  aurora: 'Looks: curtains of light rippling green into violet — taller the more are at work',
  comet: 'Looks: a comet going round, its tail streaming — faster the more are at work',
  galaxy: 'Looks: a spiral galaxy turning round its core — the more at work, the quicker it turns',
  cilia: 'Looks: a tuft of cilia beating in a wave — quicker the more are at work',
  mito: 'Looks: the cell\'s furnace, energy rising off it — more of it the more are at work',
  diatom: 'Looks: a glass shell turning, its colours shifting — quicker the more are at work',
  embryo: 'Looks: a ball of cells dividing over and over, then hatching — quicker the more are at work',
  orbital: 'Looks: an electron cloud\'s lobes turning round a nucleus — quicker the more are at work',
  globe: 'Looks: a plasma globe, tendrils crackling to the glass — more of them the more are at work',
  ring: 'Looks: particles racing round a ring and colliding — faster the more are at work',
  tokamak: 'Looks: a ring of plasma in its coils, fusions flashing — more of them the more are at work',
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

/** The scale's Build menu: its eight, cheapest first, each with whether you can afford it. */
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

// ---------- the art: each scale's, in js/art/ ----------

const ART = { ...DUST, ...CELLS, ...ATOMS };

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
