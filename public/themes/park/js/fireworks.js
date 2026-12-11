// Fireworks: a long turn finished near a stand of yours.
// (Moved out of themes/park.js as it was: see its head for the whole park.)
import { iso, hash, clamp } from '../../../draw.js';
import { rideAt } from './buildings.js';
import { S } from './sprites.js';
import { ITEMS, HIDE_ITEMS } from './items.js';
import { drawSteam } from './railway.js';
import { NOW } from './tick.js';
import { rideTop } from './agents.js';
import { rng } from './crowd.js';
import { drawLoose } from './carry.js';
import { drawWeather } from './seasons.js';
import { overcast } from './rain.js';
import { drawNight } from './night.js';
import { MOUTH } from './drawn/fireworks.js';

// ---------- fireworks: a long turn finished near a stand of yours ----------

const LONG_TURN = 5 * 60e3; // (a turn this long, or longer, earns a show)
const SHOW_REACH = 16; // tiles from a ride to the stand that fires for it
const SHOWS = []; // what's in the air: { from: [x, y] (the stand, on screen), to: [x, y] (over the ride), t0, seed }
const CUES = []; // sounds for the app to play (cues): each rocket going up, and bursting

/** A burst of white noise, length seconds long, in audio's sample rate (the boom's and the crackle's stuff). */
function noise(audio, length) {
  const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = buf;
  return src;
}

/**
 * The park's four chimes, for a chat's start, done, blocked and error: a few sine notes each. Any other kind (a theme's
 * voices: selecting, orders) is silent.
 */
function chime(audio, kind) {
  if (!['done', 'blocked', 'start', 'error'].includes(kind)) return;
  const notes = kind === 'blocked' ? [784, 622.25, 784] : kind === 'start' ? [523.25, 659.25] : [659.25, 987.77];
  const t0 = audio.currentTime;
  notes.forEach((f, i) => {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    const st = t0 + i * 0.14;
    g.gain.setValueAtTime(0, st);
    g.gain.linearRampToValueAtTime(0.12, st + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.55);
    o.connect(g).connect(audio.destination);
    o.start(st);
    o.stop(st + 0.6);
  });
}

/**
 * The park's sounds: its fireworks (a rocket's whistle going up; a burst's low boom and the crackle after it), all
 * made here, nothing recorded; everything else its four chimes (chime).
 */
function sound(audio, kind, detail = {}) {
  const t0 = audio.currentTime;
  const r = rng(detail.seed || 1);
  if (kind === 'train-whistle') { // a steam whistle, two notes together, and the hiss under it
    const g = audio.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.02, t0 + 0.06);
    g.gain.setValueAtTime(0.02, t0 + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
    const lp = audio.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2200;
    lp.connect(g).connect(audio.destination);
    for (const f of [587, 740]) {
      const o = audio.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f * 0.97, t0);
      o.frequency.linearRampToValueAtTime(f, t0 + 0.12);
      o.connect(lp);
      o.start(t0);
      o.stop(t0 + 1.15);
    }
    const hiss = noise(audio, 1.1);
    const hg = audio.createGain();
    hg.gain.setValueAtTime(0.006, t0);
    hg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
    hiss.connect(hg).connect(audio.destination);
    hiss.start(t0);
    return;
  }
  if (kind === 'fw-launch') { // a thin whistle, rising
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(500 + r() * 200, t0);
    o.frequency.exponentialRampToValueAtTime(1500 + r() * 500, t0 + RISE * 0.9);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.025, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + RISE);
    o.connect(g).connect(audio.destination);
    o.start(t0);
    o.stop(t0 + RISE + 0.05);
    return;
  }
  if (kind === 'fw-burst') { // a low thump, then the sparks' crackle
    const boom = noise(audio, 1.2);
    const lp = audio.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, t0);
    lp.frequency.exponentialRampToValueAtTime(70, t0 + 0.9);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.012); // (its peak about as loud as the chimes': five go off in a show)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
    boom.connect(lp).connect(g).connect(audio.destination);
    boom.start(t0);
    // the crackle: little pops of noise, scattered over the next second and a bit, written straight into one buffer
    // (so each is exactly as loud as it's meant to be), and the low end taken off it
    const len = 1.5;
    const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * len), audio.sampleRate);
    const d = buf.getChannelData(0);
    for (let k = 0; k < 14; k++) {
      const at = Math.floor((0.25 + r() * 1.1) * audio.sampleRate);
      const amp = 0.02 + r() * 0.02;
      const n = Math.floor(0.03 * audio.sampleRate);
      for (let i = 0; i < n && at + i < d.length; i++) d[at + i] += amp * (Math.random() * 2 - 1) * Math.exp(-i / (n / 5));
    }
    const crackle = audio.createBufferSource();
    crackle.buffer = buf;
    const hp = audio.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    crackle.connect(hp).connect(audio.destination);
    crackle.start(t0);
    return;
  }
  chime(audio, kind);
}
const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPARK_COLORS = ['#ffd34d', '#ff6f91', '#7fd4ff', '#b892ff', '#ffffff', '#ff8a3d', '#7ae07a'];

/** Rockets from the nearest stand of yours to chat e's ride, a burst each over its top: true if there was a stand. */
function celebrate(e) {
  if (HIDE_ITEMS || reduceMotion() || !S.meta) return false;
  const [cx, cy] = rideAt(e);
  let best = null;
  let bd = SHOW_REACH;
  for (const it of ITEMS.values()) {
    if (it.kind !== 'fireworks') continue;
    const d = Math.hypot(it.at[0] + 0.5 - cx, it.at[1] + 0.5 - cy);
    if (d < bd) { bd = d; best = it; }
  }
  if (!best) return false;
  const [fx, fy] = iso(best.at[0] + 0.5, best.at[1] + 0.5);
  const top = rideTop(e, e.a?.vs || 'idle');
  const seed = hash(`${e.id}:${NOW}`);
  for (let i = 0; i < 5; i++) {
    const r = rng(seed + i);
    SHOWS.push({ from: [fx, fy - MOUTH], to: [top.x + (r() - 0.5) * 120, top.top - 40 - r() * 70], t0: NOW + i * 0.55, seed: seed + i * 97 });
  }
  return true;
}

const RISE = 1.0; // seconds up
const BURST = 1.7; // seconds the sparks last
/** What's in the air: each rocket going up with its trail, then its burst of sparks falling and fading. */
function drawAir(ctx) {
  drawLoose(ctx); // (balloons let go of: up in the air, and dark at night as the rest)
  overcast(ctx); // (grey under the rain's cloud)
  drawNight(ctx); // (the dark first: the steam, the weather and the fireworks show over it)
  drawSteam(ctx);
  drawWeather(ctx);
  if (!SHOWS.length) return;
  ctx.save();
  for (let i = SHOWS.length - 1; i >= 0; i--) {
    const s = SHOWS[i];
    const age = NOW - s.t0;
    if (age < 0) continue;
    if (age > RISE + BURST) { SHOWS.splice(i, 1); continue; }
    // (its sounds, as it goes up and as it bursts: the app plays them, cues, if you have sound on)
    if (!s.launched) { s.launched = true; CUES.push({ kind: 'fw-launch', seed: s.seed }); }
    if (age >= RISE && !s.burst) { s.burst = true; CUES.push({ kind: 'fw-burst', seed: s.seed }); }
    const r = rng(s.seed);
    const color = SPARK_COLORS[Math.floor(r() * SPARK_COLORS.length)];
    const color2 = SPARK_COLORS[Math.floor(r() * SPARK_COLORS.length)];
    if (age < RISE) {
      // the rocket: up along a gentle arc, a fading trail behind it
      for (let k = 0; k < 6; k++) {
        const u = clamp(age / RISE - k * 0.035, 0, 1);
        const e2 = 1 - (1 - u) ** 2;
        const x = s.from[0] + (s.to[0] - s.from[0]) * u;
        const y = s.from[1] + (s.to[1] - s.from[1]) * e2;
        ctx.fillStyle = k ? `rgba(255,210,140,${0.5 - k * 0.08})` : '#fff3c4';
        ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, k ? 2 : 3, k ? 2 : 3);
      }
      continue;
    }
    // the burst: sparks flying out, slowing, falling, twinkling out, each drawing a short streak behind it
    const b = age - RISE;
    const fade = 1 - b / BURST;
    const n = 40;
    const speed = 95 + r() * 45;
    const at = (a, v, tt) => {
      const d = (v * (1 - Math.exp(-tt * 2.2))) / 2.2;
      return [s.to[0] + Math.cos(a) * d, s.to[1] + Math.sin(a) * d * 0.85 + 20 * tt * tt];
    };
    ctx.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 0.15;
      const v = speed * (0.8 + 0.2 * Math.sin(k * 7.3));
      if (fade < 0.35 && (k + Math.floor(b * 20)) % 3 === 0) continue; // (twinkling out)
      const [x, y] = at(a, v, b);
      const [px, py] = at(a, v, Math.max(0, b - 0.12));
      ctx.globalAlpha = Math.max(0, fade) * 0.7;
      ctx.strokeStyle = k % 2 ? color : color2;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = fade > 0.88 ? '#fffbe8' : k % 2 ? color : color2;
      ctx.fillRect(Math.round(x) - 1.5, Math.round(y) - 1.5, 3, 3);
    }
    if (b < 0.12) { // the flash
      ctx.globalAlpha = 1 - b / 0.12;
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath();
      ctx.arc(s.to[0], s.to[1], 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export { LONG_TURN, SHOWS, CUES, sound, celebrate, drawAir };
