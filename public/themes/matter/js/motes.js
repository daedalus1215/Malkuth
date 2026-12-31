// The mote as light (#171's first step, on the #180 prototype): what each agent's mote does beyond its three rings —
// a glow that flickers, a trail along where it has just been, and its state told in particles. busy sheds dust in its
// wake; an error throws sparks (a burst on the turn, a few more while it lasts); waiting on you catches the light, a
// glint that flares and fades; idle breathes, dim; asleep and at rest only just glow.
// The sheet's tick keeps each mote's effects (e.fx: its trail, sparks and dust, in map squares, so they stay where
// they were shed as the mote moves on); drawMote draws them round the mote, from the world's o (o.fx, o.at).
// Particles (the Scale section's setting): Full, Light (shorter trails, half the particles) or Off (the rings alone).
import { iso } from '../../../draw.js';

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
const fresh = () => ({ trail: [], sparks: [], dust: [], vs: null, trailAt: 0, dustAt: 0, sparkAt: 0 });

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
  fx.vs = vs;
  // everything shed moves on, slows and fades
  const kS = Math.exp(-2.5 * dt);
  const kD = Math.exp(-1 * dt);
  for (const p of fx.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= kS; p.vy *= kS; p.life -= dt; }
  for (const p of fx.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= kD; p.vy *= kD; p.life -= dt; }
  if (fx.sparks.some((p) => p.life <= 0)) fx.sparks = fx.sparks.filter((p) => p.life > 0);
  if (fx.dust.some((p) => p.life <= 0)) fx.dust = fx.dust.filter((p) => p.life > 0);
}

/** Whether mote e has effects still playing out (sparks or dust in the air): the frame keeps going while it does. */
export const motePlaying = (e) => !!(e.fx && (e.fx.sparks.length || e.fx.dust.length));

/**
 * The mote's light, round its rings (drawAgent calls this first for what's behind them, then after for what's over):
 * x, y its feet on the screen, cy where the mote hangs; o the world's (vs, t, seed, scale, fx, at), colours its
 * state's core and harness's halo. part: 'under' (dust, trail, glow) or 'over' (the glint, sparks).
 */
export function drawMote(ctx, x, y, cy, o, { core, halo }, part) {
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
    // the glow: its harness's light round it, flickering as dust in a beam does, brighter at work
    const g = GLOW[o.vs] ?? 0.45;
    const flicker = o.vs === 'asleep' || o.vs === 'rested' ? 1 : 0.82 + 0.18 * Math.sin(t * 7.3 + seed * 3) * Math.sin(t * 2.1 + seed);
    const r = (11 + 5 * g) * s;
    const grad = ctx.createRadialGradient(x, cy, 0, x, cy, r);
    grad.addColorStop(0, halo);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a0 * 0.42 * g * flicker;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, cy, r, 0, TAU);
    ctx.fill();
  } else {
    // waiting on you: it catches the light — a glint that flares and fades, every 1.6 s
    if (o.vs === 'blocked') {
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
