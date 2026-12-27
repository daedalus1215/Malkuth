// Western's instruments (W36, W58-W59): banjo, fiddle, acoustic guitar, harmonica, jaw harp, cowbell/hand bell,
// whip, hooves, wagon creak, anvil, bugle, crowd, water - all synthesised with Web Audio.
import { noise, filter, rng } from '../js/sound.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const ok = (x) => Math.max(1e-4, x);
export function amp(a, out, v = 1) { const g = a.createGain(); g.gain.value = v; g.connect(out); return g; }
export function strike(a, out, t, peak, len, att = 0.002) {
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(ok(peak), t + att); g.gain.exponentialRampToValueAtTime(1e-4, t + Math.max(att + 0.005, len)); g.connect(out); return g;
}
function osc(a, type, f, t, end, out) { const o = a.createOscillator(); if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type); o.frequency.setValueAtTime(f, t); if (out) o.connect(out); o.start(t); o.stop(end); return o; }
function chain(a, out, list) { let head = out; for (let i = list.length - 1; i >= 0; i--) { const [type, f, q = 0.7, gain = 0] = list[i]; const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; b.connect(head); head = b; } return head; }
function hiss(a, t, len, peak, out, filters, att = 0.001) { noise(a, t, len + 0.02).connect(chain(a, strike(a, out, t, peak, len, att), filters)); }
function modes(a, t, f, list, v, out, att = 0.002) { for (const [r, k, dec] of list) { const fr = f * r; if (fr > 16000) continue; osc(a, 'sine', fr, t, t + dec + 0.05, strike(a, out, t, v * k, dec, att)); } }

// banjo: bright plucked string with short twang
export function banjo(a, t, midi, vel = 1, out, { dur = 0.9 } = {}) {
  const f = hz(midi);
  const g = strike(a, out, t, vel * 0.32, dur, 0.002);
  const body = chain(a, g, [['highpass', 180, 0.7], ['peaking', 2200, 1.5, 5]]);
  for (let k = 1; k <= 10; k++) {
    const r = k * (1 + 0.0008 * k * k);
    const decay = dur / (1 + k * 0.7);
    osc(a, 'sine', f * r, t, t + decay + 0.04, strike(a, body, t, (1 / k ** 1.1) * (k % 2 ? 1 : 0.6), decay, 0.002));
  }
  hiss(a, t, 0.012, vel * 0.16, out, [['bandpass', Math.min(7000, f * 5), 1.2]]);
}
// fiddle: bowed saw with vibrato
export function fiddle(a, t, midi, dur, vel = 1, out, { slide = 0 } = {}) {
  const f = hz(midi);
  const hold = Math.max(0.04, dur - 0.02);
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.18, t + 0.03); g.gain.setValueAtTime(vel * 0.18, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + 0.06); g.connect(out);
  const o = osc(a, 'sawtooth', f, t, t + hold + 0.1, chain(a, g, [['bandpass', Math.min(3200, f * 3), 1.4], ['highpass', 220, 0.7]]));
  if (slide) o.frequency.linearRampToValueAtTime(f * (1 + slide), t + hold);
  const lfo = osc(a, 'sine', 5.5, t, t + hold + 0.1, null); const d = a.createGain(); d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(12, t + Math.min(0.3, hold)); lfo.connect(d).connect(o.detune);
}
// guitar: warm plucked string
export function guitar(a, t, midi, vel = 1, out, { dur = 1.4 } = {}) {
  const f = hz(midi);
  const g = strike(a, out, t, vel * 0.28, dur, 0.004);
  const body = chain(a, g, [['highpass', 90, 0.7], ['peaking', 900, 1, 3]]);
  for (let k = 1; k <= 8; k++) { const decay = dur / (1 + k * 0.5); osc(a, 'sine', f * k, t, t + decay + 0.05, strike(a, body, t, 1 / k ** 1.4, decay, 0.003)); }
  hiss(a, t, 0.01, vel * 0.1, out, [['bandpass', 3000, 1]]);
}
// harmonica: breathy reed
export function harmonica(a, t, midi, dur, vel = 1, out) {
  const f = hz(midi); const hold = Math.max(0.05, dur - 0.03);
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.16, t + 0.05); g.gain.setValueAtTime(vel * 0.16, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + 0.12); g.connect(out);
  osc(a, 'square', f, t, t + hold + 0.16, chain(a, g, [['bandpass', 1400, 1.8], ['highpass', 250, 0.7]]));
  hiss(a, t, dur, vel * 0.05, out, [['bandpass', f * 3, 1.2]]);
}
// jaw harp boing
export function jawharp(a, t, f, vel = 1, out, { up = true } = {}) {
  const o = osc(a, 'sawtooth', f, t, t + 0.22, chain(a, strike(a, out, t, vel * 0.18, 0.18, 0.002), [['bandpass', 900, 6]]));
  o.frequency.exponentialRampToValueAtTime(f * (up ? 2.2 : 0.7), t + 0.08);
  o.frequency.exponentialRampToValueAtTime(f * (up ? 1.8 : 0.85), t + 0.2);
  osc(a, 'sine', f, t, t + 0.25, strike(a, out, t, vel * 0.12, 0.2));
}
// cowbell
export function cowbell(a, t, vel = 1, out, { f = 560 } = {}) {
  modes(a, t, f, [[1, 1, 0.35], [1.52, 0.7, 0.22], [2.1, 0.35, 0.12], [2.9, 0.2, 0.08]], vel * 0.4, out);
  hiss(a, t, 0.02, vel * 0.18, out, [['bandpass', 3200, 2]]);
}
// hand/anvil bell
export function anvil(a, t, vel = 1, out) {
  hiss(a, t, 0.04, vel * 0.28, out, [['bandpass', 2200, 2.5]]);
  osc(a, 'sine', 820, t, t + 0.25, strike(a, out, t, vel * 0.22, 0.22));
  osc(a, 'sine', 1280, t, t + 0.12, strike(a, out, t, vel * 0.1, 0.1));
}
// whip crack
export function whip(a, t, vel = 1, out) { hiss(a, t, 0.05, vel * 0.35, out, [['highpass', 1800, 0.7], ['bandpass', 4200, 1.2]]); hiss(a, t, 0.015, vel * 0.25, out, [['bandpass', 6000, 2]]); }
// hooves
export function hoof(a, t, vel = 1, out) { osc(a, 'sine', 160, t, t + 0.08, strike(a, out, t, vel * 0.14, 0.055, 0.002)); hiss(a, t, 0.04, vel * 0.12, out, [['bandpass', 800, 2]]); }
// wagon creak
export function creak(a, t, len, peak, out, r, { f = 520, rate = [20, 13] } = {}) {
  const o = osc(a, 'sawtooth', f, t, t + len + 0.05, chain(a, strike(a, out, t, peak * 0.16, len, 0.02), [['bandpass', f, 6]]));
  o.frequency.linearRampToValueAtTime(f * 0.82, t + len);
  const lfo = osc(a, 'square', rate[1], t, t + len + 0.05, null); const d = a.createGain(); d.gain.value = 16 + (r() * 16); lfo.connect(d).connect(o.frequency);
}
export function lap(a, t, len, peak, out, r) { for (let i = 0; i < 3; i++) { hiss(a, t + i * len / 3, len / 3, peak * (0.5 + r() * 0.5), out, [['bandpass', 520 + r() * 240, 1.3], ['lowpass', 1400, 0.7]], 0.03); } }
export function cockcrow(a, t, vel = 1, out) {
  const o = osc(a, 'sawtooth', 520, t, t + 0.9, chain(a, strike(a, out, t, vel * 0.12, 0.85, 0.04), [['bandpass', 1150, 4], ['peaking', 2100, 2, 5]]));
  o.frequency.linearRampToValueAtTime(700, t + 0.22); o.frequency.linearRampToValueAtTime(540, t + 0.5); o.frequency.linearRampToValueAtTime(670, t + 0.72); o.frequency.linearRampToValueAtTime(500, t + 0.88);
}
export function bugle(a, t, f, dur, vel = 1, out) {
  const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.24, t + 0.04); g.gain.setValueAtTime(vel * 0.22, t + Math.max(0.04, dur - 0.08)); g.gain.linearRampToValueAtTime(0, t + dur + 0.1); g.connect(out);
  osc(a, 'sawtooth', f, t, t + dur + 0.14, chain(a, g, [['lowpass', 1600, 1.1], ['peaking', 700, 1, 3]]));
}
export function roar(a, t, len, vel, out, r) {
  const head = chain(a, strike(a, out, t, vel * 0.2, len, 0.25), [['bandpass', 780, 0.7], ['lowpass', 1500, 0.7]]);
  noise(a, t, len + 0.1).connect(head);
  for (const f of [420, 560, 700]) { const o = osc(a, 'sawtooth', f * (0.9 + r() * 0.2), t, t + len, chain(a, strike(a, out, t, vel * 0.02, len, 0.35), [['bandpass', f, 5]])); o.frequency.linearRampToValueAtTime(f * (0.88 + r() * 0.15), t + len); }
}
export { hz, hiss, chain };
