// Roman's instruments (R36, R58–R59): lyre (kithara), double pipe (aulos), horns (cornu, bucina, lituus), drum
// (tympanum), cymbals, bronze bells (tintinnabula), water organ (hydraulis) and everyday sounds (hooves, wheels,
// water, smith, cockcrow, oars) — all synthesised with Web Audio.
import { noise, filter, rng } from '../js/sound.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const ok = (x) => Math.max(1e-4, x);
export function amp(a, out, v = 1) { const g = a.createGain(); g.gain.value = v; g.connect(out); return g; }
export function strike(a, out, t, peak, len, att = 0.002) {
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(ok(peak), t + att);
  g.gain.exponentialRampToValueAtTime(1e-4, t + Math.max(att + 0.005, len));
  g.connect(out);
  return g;
}
function osc(a, type, f, t, end, out) {
  const o = a.createOscillator();
  if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
  o.frequency.setValueAtTime(f, t);
  if (out) o.connect(out);
  o.start(t); o.stop(end);
  return o;
}
function chain(a, out, list) {
  let head = out;
  for (let i = list.length - 1; i >= 0; i--) {
    const [type, f, q = 0.7, gain = 0] = list[i];
    const b = a.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain;
    b.connect(head); head = b;
  }
  return head;
}
function hiss(a, t, len, peak, out, filters, att = 0.001) {
  const head = chain(a, strike(a, out, t, peak, len, att), filters);
  noise(a, t, len + 0.02).connect(head);
}
function modes(a, t, f, list, v, out, att = 0.002) {
  for (const [r, k, dec] of list) {
    const fr = f * r;
    if (fr > 16000) continue;
    osc(a, 'sine', fr, t, t + dec + 0.05, strike(a, out, t, v * k, dec, att));
  }
}
export function echo(a, out, secs, fb, dull = 2600, life = 3) {
  const head = amp(a, out, 1);
  const dl = a.createDelay(1);
  dl.delayTime.value = secs;
  const lp = filter(a, 'lowpass', dull, 0.7, amp(a, dl, fb));
  head.connect(dl); dl.connect(lp); dl.connect(out);
  setTimeout(() => { try { dl.disconnect(); lp.disconnect(); } catch { /* gone */ } }, (life + 0.5) * 1000)?.unref?.();
  return head;
}

// ---------- lyre (kithara): bright plucked string ----------
export function kithara(a, t, midi, vel = 1, out, { dur = 1.6, bright = 1 } = {}) {
  const f = hz(midi);
  const g = strike(a, out, t, vel * 0.35, dur, 0.004);
  const body = chain(a, g, [['highpass', 90, 0.7], ['peaking', 1400, 1.2, 4]]);
  for (let k = 1; k <= 10; k++) {
    const r = k * (1 + 0.0004 * k * k);
    const decay = dur / (1 + k * 0.55);
    const v = (1 / k ** (1.35 / bright)) * (k % 2 ? 1 : 0.72);
    osc(a, 'sine', f * r, t, t + decay + 0.06, strike(a, body, t, v, decay, 0.003));
  }
  hiss(a, t, 0.016, vel * 0.18, out, [['bandpass', Math.min(6000, f * 4), 1.2]]);
}

// ---------- aulos: double reed pipe ----------
export function aulos(a, t, midi, dur, vel = 1, out, o = {}) {
  const f = hz(midi);
  const hold = Math.max(0.04, dur - 0.02);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * 0.22, t + 0.025);
  g.gain.setValueAtTime(vel * 0.22, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + 0.06);
  g.connect(out);
  for (const [det, k] of [[-5, 0.9], [7, 0.75]]) {
    const o1 = osc(a, 'sawtooth', f, t, t + hold + 0.1, chain(a, amp(a, g, k), [['bandpass', Math.min(3200, f * 2.6), 2.2], ['highpass', 350, 0.7]]));
    o1.detune.value = det;
    if (dur > 0.35 && o.vib !== false) {
      const lfo = osc(a, 'sine', 5.3, t, t + hold + 0.1, null);
      const d = a.createGain();
      d.gain.setValueAtTime(0, t);
      d.gain.linearRampToValueAtTime(14, t + Math.min(0.4, hold));
      lfo.connect(d).connect(o1.detune);
    }
  }
  hiss(a, t, 0.05, vel * 0.08, out, [['bandpass', f * 2.8, 2]]);
}

// ---------- horn: cornu, bucina, lituus ----------
export function horn(a, t, f, dur, vel = 1, out, { fall = false, bright = 1 } = {}) {
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * 0.3, t + 0.06);
  g.gain.setValueAtTime(vel * 0.28, t + Math.max(0.06, dur - 0.1));
  g.gain.linearRampToValueAtTime(0, t + dur + 0.12);
  g.connect(out);
  const o = osc(a, 'sawtooth', f, t, t + dur + 0.16, chain(a, g, [['lowpass', 900 * bright, 1.2], ['peaking', 480, 1, 4]]));
  if (fall) o.frequency.linearRampToValueAtTime(f * 0.93, t + dur);
  const lfo = osc(a, 'sine', 4.6, t, t + dur + 0.16, null);
  const d = a.createGain(); d.gain.value = 6; lfo.connect(d).connect(o.detune);
}

// ---------- tympanum drum ----------
export function tympanum(a, t, vel = 1, out, { f0 = 92, damp = 1 } = {}) {
  for (const [r, k, dec] of [[1, 1, 0.55], [1.62, 0.4, 0.25], [2.24, 0.18, 0.14]]) {
    const o = osc(a, 'sine', f0 * r * 1.25, t, t + dec * damp + 0.06, strike(a, out, t, vel * k * 0.4, dec * damp, 0.003));
    o.frequency.exponentialRampToValueAtTime(f0 * r, t + 0.07);
  }
  hiss(a, t, 0.25 * damp, vel * 0.35, out, [['lowpass', 420, 0.8]]);
  hiss(a, t, 0.03, vel * 0.18, out, [['bandpass', 1900, 1.2]]);
}
export function cymbal(a, t, vel = 1, out, len = 0.9) {
  hiss(a, t, len, vel * 0.22, out, [['highpass', 3800, 0.7], ['bandpass', 7200, 1.4]]);
  osc(a, 'sine', 2400, t, t + len, strike(a, out, t, vel * 0.05, len * 0.8));
  osc(a, 'sine', 3170, t, t + len, strike(a, out, t, vel * 0.04, len * 0.7));
}
export function crotalum(a, t, vel = 1, out) {
  hiss(a, t, 0.08, vel * 0.3, out, [['bandpass', 4300, 3]]);
  osc(a, 'sine', 3300, t, t + 0.09, strike(a, out, t, vel * 0.08, 0.07));
}

// ---------- bronze bell (tintinnabulum) ----------
export function bell(a, t, f, vel = 1, out, decay = 2.2) {
  modes(a, t, f, [[0.5, 0.25, decay * 1.2], [1, 1, decay], [1.19, 0.42, decay * 0.55], [1.56, 0.3, decay * 0.4], [2.13, 0.18, decay * 0.25], [2.71, 0.1, decay * 0.18]], vel * 0.55, out);
  modes(a, t + 0.004, f, [[1.005, 0.35, decay * 0.9], [1.2, 0.15, decay * 0.5]], vel * 0.35, out);
}

// ---------- hydraulis: water organ ----------
export function hydraulis(a, t, midi, dur, vel = 1, out, o = {}) {
  const f = hz(midi);
  const hold = Math.max(0.06, dur - 0.03);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * 0.14, t + 0.04);
  g.gain.setValueAtTime(vel * 0.14, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + 0.1);
  g.connect(out);
  const harm = [1, 0.55, 0.34, 0.22, 0.14, 0.09, 0.05];
  const wave = a.createPeriodicWave(new Float32Array(harm.length + 1), new Float32Array([0, ...harm]));
  for (const det of [-3, 5]) {
    const o1 = osc(a, wave, f, t, t + hold + 0.14, chain(a, g, [['lowpass', 3200, 0.8]]));
    o1.detune.value = det;
  }
  if (o.vib) {
    const lfo = osc(a, 'sine', 5.6, t, t + hold + 0.14, null);
    const d = a.createGain(); d.gain.value = 8; lfo.connect(d).connect(g);
  }
}

// ---------- everyday sounds ----------
export function hoof(a, t, vel = 1, out) {
  osc(a, 'sine', 180, t, t + 0.08, strike(a, out, t, vel * 0.16, 0.055, 0.002));
  hiss(a, t, 0.04, vel * 0.14, out, [['bandpass', 850, 2]]);
}
export function creak(a, t, len, peak, out, r, { f = 620, rate = [24, 15] } = {}) {
  const o = osc(a, 'sawtooth', f, t, t + len + 0.05, chain(a, strike(a, out, t, peak * 0.18, len, 0.02), [['bandpass', f, 6]]));
  o.frequency.linearRampToValueAtTime(f * 0.82, t + len);
  const lfo = osc(a, 'square', rate[1], t, t + len + 0.05, null);
  const d = a.createGain(); d.gain.value = 18 + (r() * 18); lfo.connect(d).connect(o.frequency);
}
export function lap(a, t, len, peak, out, r) {
  for (let i = 0; i < 3; i++) {
    hiss(a, t + i * len / 3, len / 3, peak * (0.5 + r() * 0.5), out, [['bandpass', 520 + r() * 240, 1.3], ['lowpass', 1400, 0.7]], 0.03);
  }
}
export function hammer(a, t, vel = 1, out) {
  hiss(a, t, 0.045, vel * 0.3, out, [['bandpass', 2200, 2.4]]);
  osc(a, 'sine', 490, t, t + 0.12, strike(a, out, t, vel * 0.2, 0.1));
  osc(a, 'sine', 1280, t, t + 0.06, strike(a, out, t, vel * 0.09, 0.05));
}
export function cockcrow(a, t, vel = 1, out) {
  const o = osc(a, 'sawtooth', 520, t, t + 0.9, chain(a, strike(a, out, t, vel * 0.12, 0.85, 0.04), [['bandpass', 1150, 4], ['peaking', 2100, 2, 5]]));
  o.frequency.linearRampToValueAtTime(700, t + 0.22);
  o.frequency.linearRampToValueAtTime(540, t + 0.5);
  o.frequency.linearRampToValueAtTime(670, t + 0.72);
  o.frequency.linearRampToValueAtTime(500, t + 0.88);
}
export function footfall(a, t, vel = 1, out) {
  hiss(a, t, 0.05, vel * 0.12, out, [['bandpass', 520 + vel * 80, 1.8]]);
  osc(a, 'sine', 85, t, t + 0.08, strike(a, out, t, vel * 0.08, 0.05));
}
export function roar(a, t, len, vel, out, r) {
  const head = chain(a, strike(a, out, t, vel * 0.22, len, 0.25), [['bandpass', 780, 0.7], ['lowpass', 1500, 0.7]]);
  noise(a, t, len + 0.1).connect(head);
  for (const f of [460, 560, 690]) {
    const o = osc(a, 'sawtooth', f * (0.9 + r() * 0.2), t, t + len, chain(a, strike(a, out, t, vel * 0.025, len, 0.35), [['bandpass', f, 5]]));
    o.frequency.linearRampToValueAtTime(f * (0.88 + r() * 0.15), t + len);
  }
}
export { hz, hiss, chain, strike as struck };
