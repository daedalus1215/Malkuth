// Gliding between scales (#174's "not yet specified", built after the three sheets stood alone): when the worn scale
// changes (the Options' Scale row, or the wheel pushed past the closest or farthest zoom), the new scale morphs out of
// the last one in place. For GLIDE_S the new sheet draws the last sheet's sky, ground, glow, areas and threads fading
// out with its own fading in, and each agent turns into its next form where it stands: the old form swells (or
// shrinks) to the new one's size and fades, a flash of its colour at the hand-over, the new form grown in from the old
// one's size. Nothing moves: the motes' places are the world's (world/roam.js), kept across the change.
//
// Every Matter sheet registers its raw hooks here (by sheet id) and wears the blended ones; a sheet notices it's
// worn (wear, from each of its hooks) and, if another Matter sheet drew within the last moment, glides from it.
// Town flow never knows: it is handed one sheet at a time (ADR 0001), and the glide lives inside the sheets.
import { colourOf, rgba } from './motes.js';

export const GLIDE_S = 1.6; // seconds, the whole morph
const HANDOFF_S = 1; // the last sheet drew this recently: a change of scale, not a page opening on one

const RAW = new Map(); // sheet id -> { hooks, size }
let worn = null; // the sheet drawn last, and when
let seen = -Infinity;
let glide = null; // { from, to, t0 }

const now = () => performance.now() / 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => k * k * (3 - 2 * k);

/**
 * A Matter sheet's raw hooks, kept for the glide from it. size: how big its agent's form is drawn, against Cells'
 * (Dust's mote is a speck; a cell and an atom are about the same).
 */
export function register(id, hooks, size = 1) {
  RAW.set(id, { hooks, size });
}

/** Sheet id is being drawn: a change from another Matter sheet just drawn starts a glide. */
export function wear(id) {
  const t = now();
  if (worn !== id) glide = worn && RAW.has(worn) && t - seen < HANDOFF_S ? { from: worn, to: id, t0: t } : null;
  worn = id;
  seen = t;
}

/** How far through its glide sheet id is (0–1), or null when it isn't gliding. */
export function gliding(id) {
  if (!glide || glide.to !== id) return null;
  const k = (now() - glide.t0) / GLIDE_S;
  if (k >= 1) {
    glide = null;
    return null;
  }
  return k;
}

/** The sheet gliding into id is coming from, and its raw hooks, while it glides. */
function from(id) {
  const k = gliding(id);
  return k == null ? null : { k: ease(k), raw: RAW.get(glide.from), to: RAW.get(id) };
}

/**
 * hook, blended with the last sheet's of the same name while gliding. order 'cover': the new one drawn whole, the
 * last one over it fading (an opaque sky or ground); 'cross': the last one fading out, the new one fading in. The
 * new one's answer is the hook's (a sign's hit box, the ground's true).
 */
export function blend(id, name, hook, order = 'cross') {
  return (ctx, ...args) => {
    wear(id);
    const g = from(id);
    const old = g?.raw.hooks[name];
    if (!old) return hook(ctx, ...args);
    const a0 = ctx.globalAlpha;
    let r;
    if (order === 'cover') {
      r = hook(ctx, ...args);
      ctx.globalAlpha = a0 * (1 - g.k);
      old(ctx, ...args);
    } else {
      ctx.globalAlpha = a0 * (1 - g.k);
      old(ctx, ...args);
      ctx.globalAlpha = a0 * g.k;
      r = hook(ctx, ...args);
    }
    ctx.globalAlpha = a0;
    return r;
  };
}

/**
 * The agent, morphing while gliding: the last form swells (or shrinks) to the new one's size as it fades over the
 * first 60%, the new form grows in from the last one's size over the last 60%, and between them a flash of its colour,
 * brightest at the hand-over. Outside a glide, the sheet's own.
 */
export function morph(id, drawAgent) {
  return (ctx, x, y, o) => {
    wear(id);
    const g = from(id);
    const old = g?.raw.hooks.drawAgent;
    if (!old) return drawAgent(ctx, x, y, o);
    const r = g.to.size / g.raw.size; // (finer: the form grows; coarser: it shrinks)
    const s = o.scale || 1;
    const a0 = ctx.globalAlpha;
    const out = clamp(g.k / 0.6, 0, 1);
    if (out < 1) {
      ctx.globalAlpha = a0 * (1 - out);
      old(ctx, x, y, { ...o, scale: s * lerp(1, r, out) });
    }
    const into = clamp((g.k - 0.4) / 0.6, 0, 1);
    if (into > 0) {
      ctx.globalAlpha = a0 * into;
      drawAgent(ctx, x, y, { ...o, scale: s * lerp(1 / r, 1, into) });
    }
    const f = Math.sin(Math.PI * g.k); // (the flash: nothing at either end, whole at the middle)
    if (f > 0.01) {
      const c = colourOf(o);
      const cy = y - 9 * s;
      const rr = 16 * s * Math.max(1, r, 1 / r) * (0.6 + 0.4 * f);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a0 * 0.45 * f;
      const glow = ctx.createRadialGradient(x, cy, 0, x, cy, rr);
      glow.addColorStop(0, 'rgba(255,255,255,0.9)');
      glow.addColorStop(0.18, rgba(c, 0.8));
      glow.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, cy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = a0;
  };
}
