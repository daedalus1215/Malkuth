// The mote as light (#171's first step, on the #180 prototype): what each agent's mote does beyond its three rings —
// a glow that flickers, a trail along where it has just been, and its state told in particles. busy sheds dust in its
// wake; an error throws sparks (a burst on the turn, a few more while it lasts); waiting on you catches the light, a
// glint that flares and fades; idle breathes, dim; asleep and at rest only just glow.
// The sheet's tick keeps each mote's effects (e.fx: its trail, sparks and dust, in map squares, so they stay where
// they were shed as the mote moves on); drawMote draws them round the mote, from the world's o (o.fx, o.at).
// Particles (the Scale section's setting): Full, Light (shorter trails, half the particles) or Off (the rings alone).
import { iso, clamp } from '../../../draw.js';
import { STATE } from './palette.js';

const TAU = Math.PI * 2;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const LEVELS = {
  full: { trail: 0.45, dust: 0.09, burst: 16, sparkEvery: 0.7, sparkN: 3 },
  light: { trail: 0.25, dust: 0.2, burst: 8, sparkEvery: 1.2, sparkN: 2 },
};
const TRAIL_STEP = 0.035; // seconds between the trail's points
const MAX_DUST = 40; // (a cap per mote, whatever the frame rate)
const MAX_SPARKS = 40;

/** How bright a state's glow is (1: at work), and whether it flickers. */
const GLOW = {
  thinking: 1, tool: 1, responding: 1, blocked: 0.95, done: 0.8, error: 0.9, idle: 0.45, asleep: 0.18, rested: 0.15,
};

/** A fresh effects record. */
const fresh = () => ({ trail: [], sparks: [], dust: [], vs: null, trailAt: 0, dustAt: 0, sparkAt: 0, col: null, moments: [] });

/** Its moments, each a turn of its state, how long each plays (s): a prompt falling into it as a streak of light (to work
 * from idle, done or waiting), a gold flash as it finishes, a red ripple over the ground as it errs. */
const ERROR_RED = '#ff5f6f';
const MOMENT = { prompt: 0.7, done: 1.1, error: 1.4 };

const rgbOf = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** A colour [r, g, b] at alpha a, for a gradient's stop. */
export const rgba = ([r, g, b], a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const COLOUR_S = 0.45; // (a state's colour fades into the next over about this, not at once)

/**
 * One frame of mote e's effects (the sheet's tick: loop.update, every agent, every frame). level: 'full', 'light' or
 * 'off' (nothing kept). Its state's turn and its time since the last of each decide what's shed.
 */
export function tickMote(e, dt, { vs, t }, level) {
  const L = LEVELS[level];
  if (!L || e.gone != null || e.gx == null) { if (e.fx) e.fx = null; return; }
  const fx = (e.fx ??= fresh());
  const [x, y] = e.pos || [e.gx + 0.5, e.gy + 0.5];
  // the trail: where it's been, the last stretch
  if (t - fx.trailAt >= TRAIL_STEP) {
    fx.trail.push([x, y, t]);
    fx.trailAt = t;
  }
  while (fx.trail.length && t - fx.trail[0][2] > L.trail) fx.trail.shift();
  // busy: dust shed in its wake, left where it fell, drifting
  if (BUSY.has(vs) && t - fx.dustAt >= L.dust && fx.dust.length < MAX_DUST) {
    const a = Math.random() * TAU;
    fx.dust.push({ x: x + Math.cos(a) * 0.15, y: y + Math.sin(a) * 0.15, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, life: 1.4, max: 1.4 });
    fx.dustAt = t;
  }
  // an error: a burst of sparks the moment it turns (not on its first frame: one from before the page opened), then a
  // few now and then while it lasts
  const spark = (n, speed) => {
    for (let i = 0; i < n && fx.sparks.length < MAX_SPARKS; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.5 + Math.random() * 0.8);
      const life = 0.45 + Math.random() * 0.45;
      fx.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life });
    }
  };
  if (vs === 'error') {
    if (fx.vs != null && fx.vs !== 'error') { spark(L.burst, 5); fx.sparkAt = t; }
    else if (t - fx.sparkAt >= L.sparkEvery) { spark(L.sparkN, 2.5); fx.sparkAt = t; }
  }
  // its moments: a turn of state, not its first frame (one from before the page opened)
  if (fx.vs != null && fx.vs !== vs) {
    const kind = BUSY.has(vs) && !BUSY.has(fx.vs) && fx.vs !== 'error' ? 'prompt' : vs === 'done' ? 'done' : vs === 'error' ? 'error' : null;
    if (kind) fx.moments.push({ kind, life: MOMENT[kind], max: MOMENT[kind] });
  }
  for (const m of fx.moments) m.life -= dt;
  if (fx.moments.some((m) => m.life <= 0)) fx.moments = fx.moments.filter((m) => m.life > 0);
  fx.vs = vs;
  // its colour: the state's, faded into from the last
  const want = rgbOf((STATE[vs] || STATE.idle).color);
  if (!fx.col) fx.col = want;
  else { const k = 1 - Math.exp(-dt / COLOUR_S * 2.3); fx.col = fx.col.map((c, i) => c + (want[i] - c) * k); }
  // everything shed moves on, slows and fades
  const kS = Math.exp(-2.5 * dt);
  const kD = Math.exp(-1 * dt);
  for (const p of fx.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= kS; p.vy *= kS; p.life -= dt; }
  for (const p of fx.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= kD; p.vy *= kD; p.life -= dt; }
  if (fx.sparks.some((p) => p.life <= 0)) fx.sparks = fx.sparks.filter((p) => p.life > 0);
  if (fx.dust.some((p) => p.life <= 0)) fx.dust = fx.dust.filter((p) => p.life > 0);
}

/** Whether mote e has effects still playing out (sparks or dust in the air): the frame keeps going while it does. */
export const motePlaying = (e) => !!(e.fx && (e.fx.sparks.length || e.fx.dust.length || e.fx.moments.length));

/**
 * The mote's light, round its rings (drawAgent calls this first for what's behind them, then after for what's over):
 * x, y its feet on the screen, cy where the mote hangs; o the world's (vs, t, seed, scale, fx, at), colours its
 * state's core and harness's halo. part: 'under' (dust, trail, glow) or 'over' (the glint, sparks).
 */
export function drawMote(ctx, x, y, cy, o, { core, halo, glint = true }, part) {
  const s = o.scale || 1;
  const t = o.t || 0;
  const seed = o.seed || 0;
  const fx = o.fx;
  const at = o.at;
  const off = (px, py) => { const [ix, iy] = iso(px - at[0], py - at[1]); return [x + ix, cy + iy]; }; // (a map point, round the mote)
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; // (light adds: where motes cross, it's brighter)
  if (part === 'under') {
    if (fx && at) {
      // dust in its wake: specks, fading
      ctx.fillStyle = core;
      for (const p of fx.dust) {
        const [dx, dy] = off(p.x, p.y);
        ctx.globalAlpha = a0 * 0.55 * (p.life / p.max);
        ctx.fillRect(dx - 0.7, dy - 0.7, 1.4, 1.4);
      }
      // the trail: where it's just been, thin and faint at its tail
      const tr = fx.trail;
      if (tr.length > 2) {
        const [hx, hy] = off(tr[0][0], tr[0][1]);
        if (Math.hypot(hx - x, hy - cy) > 3) { // (still, it has none)
          ctx.strokeStyle = core;
          ctx.lineCap = 'round';
          for (let i = 1; i < tr.length; i++) {
            const k = i / tr.length;
            const [ax, ay] = off(tr[i - 1][0], tr[i - 1][1]);
            const [bx, by] = off(tr[i][0], tr[i][1]);
            ctx.globalAlpha = a0 * 0.4 * k;
            ctx.lineWidth = (0.6 + 2 * k) * s;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      }
    }
    // an error's ripple: rings of red light spreading over the ground from under it
    for (const m of fx?.moments || []) {
      if (m.kind !== 'error') continue;
      const k = 1 - m.life / m.max;
      ctx.strokeStyle = ERROR_RED; // (its own red: the mote's colour is still fading into it)
      for (let i = 0; i < 2; i++) {
        const q = k - i * 0.3;
        if (q <= 0 || q >= 1) continue;
        const r = (6 + 60 * q) * s;
        ctx.globalAlpha = a0 * 0.7 * (1 - q) ** 1.6;
        ctx.lineWidth = (1.4 * (1 - q) + 0.4) * s;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU);
        ctx.stroke();
      }
    }
    // the glow: its harness's light round it, flickering as dust in a beam does, brighter at work
    const g = GLOW[o.vs] ?? 0.45;
    const flicker = o.vs === 'asleep' || o.vs === 'rested' ? 1 : 0.82 + 0.18 * Math.sin(t * 7.3 + seed * 3) * Math.sin(t * 2.1 + seed);
    const r = (11 + 5 * g) * s;
    const grad = ctx.createRadialGradient(x, cy, 0, x, cy, r);
    grad.addColorStop(0, halo);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a0 * 0.42 * g * flicker * (1 + 0.9 * (o.beam || 0)); // (brighter where the beam catches it)
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, TAU);
    ctx.fill();
  } else {
    // waiting on you: it catches the light — a glint that flares and fades, every 1.6 s
    if (glint && o.vs === 'blocked') {
      const p = ((t + seed) % 1.6) / 1.6;
      const f = p < 0.3 ? Math.sin((Math.PI * p) / 0.3) : 0;
      if (f > 0.01) {
        // a flare, not a sight: four tapered arms fading to their tips (long across, short up and down), and a bloom
        const arm = (dx, dy, len, w) => {
          const g = ctx.createLinearGradient(x, cy, x + dx * len, cy + dy * len);
          g.addColorStop(0, 'rgba(255,244,220,0.95)');
          g.addColorStop(1, 'rgba(255,244,220,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x - dy * w, cy + dx * w);
          ctx.lineTo(x + dx * len, cy + dy * len);
          ctx.lineTo(x + dy * w, cy - dx * w);
          ctx.closePath();
          ctx.fill();
        };
        const len = (6 + 10 * f) * s;
        ctx.globalAlpha = a0 * 0.85 * f;
        arm(1, 0, len, 1.3 * s); arm(-1, 0, len, 1.3 * s);
        arm(0, 1, len * 0.55, 1.1 * s); arm(0, -1, len * 0.55, 1.1 * s);
        const bloom = ctx.createRadialGradient(x, cy, 0, x, cy, 6 * s);
        bloom.addColorStop(0, 'rgba(255,244,220,0.9)');
        bloom.addColorStop(1, 'rgba(255,244,220,0)');
        ctx.globalAlpha = a0 * 0.8 * f;
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(x, cy, 6 * s, 0, TAU);
        ctx.fill();
      }
    }
    for (const m of fx?.moments || []) {
      const k = 1 - m.life / m.max;
      if (m.kind === 'prompt') {
        // a prompt: a streak of light falling into it from above, then a small burst where it lands
        const fall = Math.min(1, k / 0.55);
        const len = 70 * s;
        const head = cy - len * (1 - fall) ** 2;
        const g = ctx.createLinearGradient(x, head - 40 * s, x, head);
        g.addColorStop(0, 'rgba(220,235,255,0)');
        g.addColorStop(1, 'rgba(235,245,255,0.95)');
        if (fall < 1) {
          ctx.globalAlpha = a0 * 0.9;
          ctx.strokeStyle = g;
          ctx.lineWidth = 1.6 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, head - 40 * s);
          ctx.lineTo(x, head);
          ctx.stroke();
        } else {
          const q = (k - 0.55) / 0.45;
          const r = (3 + 12 * q) * s;
          const b = ctx.createRadialGradient(x, cy, 0, x, cy, r);
          b.addColorStop(0, 'rgba(235,245,255,0.9)');
          b.addColorStop(1, 'rgba(235,245,255,0)');
          ctx.globalAlpha = a0 * (1 - q);
          ctx.fillStyle = b;
          ctx.beginPath();
          ctx.arc(x, cy, r, 0, TAU);
          ctx.fill();
        }
      } else if (m.kind === 'done') {
        // finished: a gold flash, and a ring of it widening and fading
        const r = (5 + 26 * Math.sqrt(k)) * s;
        const f = ctx.createRadialGradient(x, cy, 0, x, cy, 14 * s);
        f.addColorStop(0, 'rgba(255,236,170,0.95)');
        f.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.globalAlpha = a0 * Math.max(0, 1 - k * 2.2);
        ctx.fillStyle = f;
        ctx.beginPath();
        ctx.arc(x, cy, 14 * s, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = a0 * 0.8 * (1 - k) ** 1.4;
        ctx.strokeStyle = 'rgba(255,214,110,1)';
        ctx.lineWidth = (1.8 * (1 - k) + 0.5) * s;
        ctx.beginPath();
        ctx.ellipse(x, cy, r, r * 0.62, 0, 0, TAU);
        ctx.stroke();
      }
    }
    // sparks: short streaks along their flight
    if (fx && at && fx.sparks.length) {
      ctx.strokeStyle = core;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      for (const p of fx.sparks) {
        const [ax, ay] = off(p.x, p.y);
        const [bx, by] = off(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
        ctx.globalAlpha = a0 * (p.life / p.max);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** Its colour now, [r, g, b]: the faded one its tick keeps, else its state's own. */
export const colourOf = (o) => o.fx?.col || rgbOf((STATE[o.vs] || STATE.idle).color);

/** How high it bobs now over its rest height (screen units, unscaled): slow, its own phase; asleep and at rest, still. */
export const bobOf = (o) => (o.vs === 'asleep' || o.vs === 'rested' ? 0 : Math.sin((o.t || 0) * 1.25 + (o.seed || 0) * 2) * 1.8);

/**
 * Its arrival and its leaving, worked out from o.age and o.goneFor (no state kept): new, it condenses — specks drawn
 * in from round it to its core over ARRIVE s; gone, it disperses — specks thrown out and up as it fades (the world
 * takes it after 1 s).
 */
const ARRIVE = 0.9;
const SPECKS_N = 12;
export function drawArrival(ctx, x, cy, o, col) {
  const coming = o.age != null && o.age < ARRIVE && o.goneFor == null;
  const going = o.goneFor != null;
  if (!coming && !going) return;
  const s = o.scale || 1;
  const seed = o.seed || 0;
  const k = going ? clamp(o.goneFor, 0, 1) : o.age / ARRIVE;
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = rgba(col);
  for (let i = 0; i < SPECKS_N; i++) {
    const j = Math.sin(seed * 13 + i * 7.7) * 0.5 + 0.5; // (each speck its own reach)
    const ang = seed * 7 + (i * Math.PI * 2) / SPECKS_N + (going ? k * 0.9 : (1 - k) * 1.6);
    const r = going ? (8 + 30 * j) * k : (10 + 26 * j) * (1 - k) ** 1.6;
    const px = x + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r * 0.55 - (going ? 12 * k * k : 0);
    // (going, the world's fade dims them already: a0 runs 1 → 0)
    ctx.globalAlpha = going ? a0 * 0.9 : a0 * (0.25 + 0.75 * k) * (k < 0.92 ? 1 : (1 - k) / 0.08);
    const z = (going ? 1.6 - k * 0.6 : 0.9 + 0.8 * k) * Math.max(1, s * 0.8);
    ctx.fillRect(px - z / 2, py - z / 2, z, z);
  }
  ctx.restore();
}

/** Each tool's glyph colour, the light it floats up in. */
const TOOL_LIGHT = {
  shell: [95, 220, 255], edit: [255, 210, 122], read: [159, 184, 255], search: [142, 240, 174], web: [111, 224, 255],
  agent: [201, 162, 255], plan: [255, 179, 138], ask: [255, 154, 77], other: [201, 212, 236],
};

/** A tool call's float, drawn as a small glyph of light rising off the mote (the world's drawParticles, p.draw): k its
 * life left, 1 → 0. Each tool its own mark: a prompt, a pen, a page, a lens, a globe, three motes, a plan, a query. */
export function drawFloat(ctx, p, k) {
  const c = TOOL_LIGHT[p.cat] || TOOL_LIGHT.other;
  const grow = 1 + (1 - k) * 0.5;
  const r = 4.2 * grow;
  const { x, y } = p;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 2);
  halo.addColorStop(0, rgba(c, 0.16));
  halo.addColorStop(1, rgba(c, 0));
  ctx.globalAlpha = k;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rgba(c, 0.95);
  ctx.fillStyle = rgba(c, 0.95);
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const dot = (dx, dy, d = 0.9) => { ctx.moveTo(x + dx + d, y + dy); ctx.arc(x + dx, y + dy, d, 0, Math.PI * 2); };
  switch (p.cat) {
    case 'shell': ctx.moveTo(x - r * 0.7, y - r * 0.55); ctx.lineTo(x - r * 0.1, y); ctx.lineTo(x - r * 0.7, y + r * 0.55); ctx.moveTo(x + r * 0.05, y + r * 0.55); ctx.lineTo(x + r * 0.75, y + r * 0.55); ctx.stroke(); break;
    case 'edit': ctx.moveTo(x - r * 0.7, y + r * 0.7); ctx.lineTo(x + r * 0.6, y - r * 0.6); ctx.stroke(); ctx.beginPath(); dot(-r * 0.75, r * 0.75, 0.8); ctx.fill(); break;
    case 'read': for (const dy of [-0.5, 0, 0.5]) { ctx.moveTo(x - r * 0.7, y + r * dy); ctx.lineTo(x + r * (dy > 0 ? 0.2 : 0.7), y + r * dy); } ctx.stroke(); break;
    case 'search': ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.5, 0, Math.PI * 2); ctx.moveTo(x + r * 0.22, y + r * 0.22); ctx.lineTo(x + r * 0.75, y + r * 0.75); ctx.stroke(); break;
    case 'web': ctx.arc(x, y, r * 0.7, 0, Math.PI * 2); ctx.moveTo(x + r * 0.7, y); ctx.ellipse(x, y, r * 0.7, r * 0.28, 0, 0, Math.PI * 2); ctx.moveTo(x, y - r * 0.7); ctx.ellipse(x, y, r * 0.28, r * 0.7, 0, -Math.PI / 2, Math.PI * 1.5); ctx.stroke(); break;
    case 'agent': dot(0, -r * 0.55); dot(-r * 0.55, r * 0.4); dot(r * 0.55, r * 0.4); ctx.fill(); break;
    case 'plan': ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x + r * 0.7, y + r * 0.5); ctx.lineTo(x - r * 0.7, y + r * 0.5); ctx.closePath(); ctx.stroke(); break;
    case 'ask': ctx.moveTo(x, y - r * 0.75); ctx.lineTo(x + r * 0.6, y - r * 0.1); ctx.lineTo(x, y + r * 0.55); ctx.lineTo(x - r * 0.6, y - r * 0.1); ctx.closePath(); ctx.stroke(); break;
    default: ctx.moveTo(x - r * 0.6, y); ctx.lineTo(x + r * 0.6, y); ctx.moveTo(x, y - r * 0.6); ctx.lineTo(x, y + r * 0.6); ctx.stroke();
  }
  ctx.restore();
}

/**
 * A nucleus in its state's colour that reads as that colour (#206): painted over what's under it, not added to it.
 * Cells and Atoms draw the rest of a mote as added light (membrane, halo, shells), and their state colour added on
 * top came out white — cyan on coral, then the bloom. So a soft dark backing first, taking out the light piled up
 * behind it, then the colour itself, a little under full so the bloom keeps its hue. r its radius; dim for sleepers.
 */
export function drawNucleus(ctx, x, y, r, col, dim = 1) {
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const back = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.5);
  back.addColorStop(0, `rgba(8,4,16,${(0.7 * dim).toFixed(3)})`);
  back.addColorStop(1, 'rgba(8,4,16,0)');
  ctx.globalAlpha = a0;
  ctx.fillStyle = back;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.5, 0, TAU);
  ctx.fill();
  const lift = col.map((c) => c + (255 - c) * 0.3);
  const deep = col.map((c) => c * 0.62);
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  body.addColorStop(0, rgba(lift, dim));
  body.addColorStop(0.55, rgba(col.map((c) => c * 0.9), dim));
  body.addColorStop(1, rgba(deep, 0.95 * dim));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.restore();
}
