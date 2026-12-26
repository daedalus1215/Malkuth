// Japan's instruments (docs/specs/japan-theme.md §5.7): what the cues (sound.js) and the score (score.js) play, all
// made in the browser with Web Audio, as City's sounds are: nothing recorded. Strings are Karplus–Strong, rendered
// once a note and kept (the shamisen's and biwa's sawari a bridge the string can't swing past); flutes a tone with
// breath round it; drums falling modes with their skin and stick; bells inharmonic partials, beating in pairs; the
// kachidoki's voices formant filters on detuned sawtooths; and the town's own (a creak, water, hooves, a shot, fire).
import { noise, filter, rng } from '../city/js/sound.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const ok = (x) => Math.max(1e-4, x);
/** A gain of v into out. */
function amp(a, out, v = 1) { const g = a.createGain(); g.gain.value = v; g.connect(out); return g; }
/** A struck envelope into out: up to peak in att, dying away to nothing by t + len. */
function strike(a, out, t, peak, len, att = 0.002) {
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(ok(peak), t + att);
  g.gain.exponentialRampToValueAtTime(1e-4, t + Math.max(att + 0.005, len));
  g.connect(out);
  return g;
}
/** An oscillator of type at f from t to end, into out. */
function osc(a, type, f, t, end, out) {
  const o = a.createOscillator();
  if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
  o.frequency.setValueAtTime(f, t);
  if (out) o.connect(out);
  o.start(t);
  o.stop(end);
  return o;
}
/** A chain of filters ([type, f, q, gain]) ending in out; returns its head. */
function chain(a, out, list) {
  let head = out;
  for (let i = list.length - 1; i >= 0; i--) {
    const [type, f, q = 0.7, gain = 0] = list[i];
    const b = a.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    b.gain.value = gain;
    b.connect(head);
    head = b;
  }
  return head;
}
/** A burst of noise from t, len long, through filters, struck (peak, dying by len). */
function hiss(a, t, len, peak, out, filters, att = 0.001) {
  const head = chain(a, strike(a, out, t, peak, len, att), filters);
  noise(a, t, len + 0.02).connect(head);
}
/** Struck modes: [ratio, amp, decay secs, beat Hz] of f, each a sine (a beating pair if beat), into out. */
function modes(a, t, f, list, v, out, att = 0.002) {
  for (const [r, k, dec, beat = 0] of list) {
    const fr = f * r;
    if (fr > 16000) continue;
    const pair = beat ? [[fr - beat / 2, 0.55], [fr + beat / 2, 0.45]] : [[fr, 1]];
    for (const [ff, kk] of pair) osc(a, 'sine', ff, t, t + dec + 0.05, strike(a, out, t, v * k * kk, dec, att));
  }
}
/** A short echo, as between houses: out, and out again after secs, fed back by fb and dulled. Its head. */
function echo(a, out, secs, fb, dull = 2600, life = 3) {
  const head = amp(a, out, 1);
  const dl = a.createDelay(1);
  dl.delayTime.value = secs;
  const lp = filter(a, 'lowpass', dull, 0.7, amp(a, dl, fb));
  head.connect(dl);
  dl.connect(lp);
  dl.connect(out);
  // (a loop keeps itself alive: let go once it's died away)
  setTimeout(() => { try { dl.disconnect(); lp.disconnect(); } catch { /* gone */ } }, (life + 0.5) * 1000)?.unref?.();
  return head;
}

// ---------- strings: Karplus–Strong, rendered once a note and kept ----------
const STR = {
  // t60: seconds to die away; s: the loop filter (0 bright to 0.5 dull); pick: where it's plucked (of the length);
  // sawari: the buzz (the string against the bridge's ridge); ex: how bright the pluck
  shamisen: { t60: 1.1, s: 0.1, pick: 0.06, sawari: 0.55, ex: 0.75, dur: 1.5, slap: 0.55, body: [['highpass', 120, 0.7], ['peaking', 2800, 1, 4], ['peaking', 380, 1.2, 3]] },
  koto: { t60: 2.6, s: 0.3, pick: 0.17, sawari: 0, ex: 0.55, dur: 3.2, nail: 0.25, body: [['highpass', 70, 0.7], ['peaking', 850, 0.9, 3], ['highshelf', 5000, 0.7, -4]] },
  biwa: { t60: 2.4, s: 0.16, pick: 0.09, sawari: 0.62, ex: 0.7, dur: 3.2, slap: 0.9, body: [['highpass', 60, 0.7], ['peaking', 650, 1, 4], ['peaking', 2200, 1.2, 2]] },
};
const BUFS = new Map(); // (each note's samples, by sample rate: a buffer plays in any audio context)
function cached(a, key, make) {
  const k = `${a.sampleRate}|${key}`;
  let b = BUFS.get(k);
  if (!b) BUFS.set(k, (b = make()));
  return b;
}
/** A plucked string at f Hz, sr a second, as samples: Karplus–Strong, with a buzzing bridge if sawari. */
function ksString(sr, f, P, seed) {
  const r = rng(seed);
  const len = Math.ceil(P.dur * sr);
  const y = new Float32Array(len);
  const N = sr / f - P.s;
  const Ni = Math.max(2, Math.round(N));
  // the pluck: noise a period long, dulled, less itself from the pick point (a comb), its DC taken out
  const e = new Float32Array(Ni);
  let lp = 0;
  for (let i = 0; i < Ni; i++) { lp += (r() * 2 - 1 - lp) * P.ex; e[i] = lp; }
  const pk = Math.max(1, Math.round(P.pick * Ni));
  const x = new Float32Array(Ni);
  let mean = 0;
  for (let i = 0; i < Ni; i++) { x[i] = e[i] - (i >= pk ? e[i - pk] : 0); mean += x[i] / Ni; }
  let mx = 0;
  for (let i = 0; i < Ni; i++) { x[i] -= mean; mx = Math.max(mx, Math.abs(x[i])); }
  for (let i = 0; i < Ni; i++) x[i] /= mx || 1;
  const g = 10 ** (-3 / (f * P.t60));
  const floor = P.sawari ? -(1 - P.sawari) : -Infinity;
  let prev = 0;
  for (let n = 0; n < len; n++) {
    const d = n - N;
    const i0 = Math.floor(d);
    const fr = d - i0;
    const yd = i0 >= 0 ? y[i0] * (1 - fr) + y[i0 + 1] * fr : 0;
    const l = (1 - P.s) * yd + P.s * prev;
    prev = yd;
    let v = (n < Ni ? x[n] : 0) + g * l;
    if (v < floor) v = floor + (v - floor) * 0.08; // (the bridge's ridge: the string can't swing past it)
    y[n] = v;
  }
  // out: DC blocked, its peak at 1, faded at its end
  let x1 = 0;
  let y1 = 0;
  mx = 0;
  for (let n = 0; n < len; n++) { const v = y[n] - x1 + 0.995 * y1; x1 = y[n]; y1 = v; y[n] = v; mx = Math.max(mx, Math.abs(v)); }
  const fade = Math.floor(0.04 * sr);
  for (let n = 0; n < len; n++) { y[n] /= mx || 1; if (n > len - fade) y[n] *= (len - n) / fade; }
  return y;
}
function stringBuf(a, inst, midi, variant) {
  return cached(a, `${inst}|${midi}|${variant}`, () => {
    const data = ksString(a.sampleRate, hz(midi), STR[inst], midi * 7 + variant * 131 + inst.length);
    const b = a.createBuffer(1, data.length, a.sampleRate);
    b.getChannelData(0).set(data);
    return b;
  });
}
/** An instrument's body (its tone, as a chain of filters) into out: its head. */
const body = (a, inst, out) => chain(a, out, STR[inst]?.body || []);
/** The bachi on the shamisen's or biwa's skin: a slap with the note. */
function slap(a, t, v, out, f = 1300) {
  hiss(a, t, 0.04, v * 0.5, out, [['bandpass', f, 0.9]]);
  const o = osc(a, 'sine', 230, t, t + 0.08, strike(a, out, t, v * 0.35, 0.06));
  o.frequency.exponentialRampToValueAtTime(120, t + 0.05);
}
/**
 * A plucked note on inst (shamisen, koto, biwa) at t, vel loud, into out (through the instrument's body: body(a,
 * inst, out), made once by whoever plays). bend: semitones it's pressed up after the pluck (the koto's oshi), at
 * bendAt seconds.
 */
function pluckString(a, t, midi, vel, inst, out, { bend = 0, bendAt = 0.18 } = {}) {
  const P = STR[inst];
  const src = a.createBufferSource();
  src.buffer = stringBuf(a, inst, midi, Math.floor(Math.random() * 3));
  if (bend) {
    src.playbackRate.setValueAtTime(1, t + bendAt);
    src.playbackRate.linearRampToValueAtTime(2 ** (bend / 12), t + bendAt + 0.14);
  }
  src.connect(amp(a, out, vel * 0.5));
  src.start(t);
  src.stop(t + P.dur);
  if (P.slap) slap(a, t, vel * P.slap * 0.5, out, inst === 'biwa' ? 900 : 1400);
  if (P.nail) hiss(a, t, 0.012, vel * P.nail * 0.4, out, [['highpass', 3500, 0.7]]);
}

// ---------- flutes: shakuhachi, shinobue, nohkan ----------
const FL = {
  // harm: the tone's harmonics; breath: noise round the note; air: hiss over it; att/rel: seconds;
  // vib: [rate Hz, depth cents, delay secs]; scoop: cents it's come up from; detune: cents it sits off
  shakuhachi: { harm: [1, 0.34, 0.12, 0.06, 0.025], breath: 0.55, air: 0.1, att: 0.09, rel: 0.16, vib: [4.6, 24, 0.4], scoop: -60, chiff: 0.25 },
  shinobue: { harm: [1, 0.42, 0.2, 0.09, 0.04, 0.02], breath: 0.22, air: 0.05, att: 0.025, rel: 0.05, vib: [6.2, 14, 0.22], scoop: -25, chiff: 0.4 },
  nohkan: { harm: [1, 0.55, 0.4, 0.27, 0.16, 0.09, 0.05], breath: 0.3, air: 0.07, att: 0.03, rel: 0.07, vib: [5.4, 22, 0.2], scoop: -45, chiff: 0.45, detune: 14 },
};
const WAVES = new WeakMap();
function waveOf(a, inst) {
  let m = WAVES.get(a);
  if (!m) WAVES.set(a, (m = new Map()));
  if (!m.has(inst)) {
    const h = FL[inst].harm;
    m.set(inst, a.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h])));
  }
  return m.get(inst);
}
/**
 * A blown note on inst at t for dur seconds, vel loud, into out. o: vib (a long, wide vibrato: '~'), scoop (come
 * up into it from well under: '^'), fall (drop off its end: '_'), acc (a push at its start: '!').
 */
function blow(a, t, midi, dur, vel, inst, out, o = {}) {
  const P = FL[inst];
  const f = hz(midi);
  const hold = Math.max(P.att, dur - 0.02);
  const end = t + hold + P.rel + 0.05;
  // its level: speaking, a swell on a long note, held, let go
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * (o.acc ? 1.25 : dur > 1.2 ? 0.75 : 1), t + P.att);
  if (dur > 1.2) { g.gain.linearRampToValueAtTime(vel, t + hold * 0.55); g.gain.linearRampToValueAtTime(vel * 0.8, t + hold); }
  else g.gain.setValueAtTime(vel, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + P.rel);
  g.connect(out);
  // the tone, its pitch: up from a little under, a vibrato as it holds, down at its end if it falls
  const tone = osc(a, waveOf(a, inst), f, t, end, g);
  const base = P.detune || 0;
  tone.detune.setValueAtTime(base + (o.scoop ? -150 : P.scoop), t);
  tone.detune.linearRampToValueAtTime(base, t + (o.scoop ? 0.22 : 0.07));
  if (o.fall) { tone.detune.setValueAtTime(base, t + hold - 0.04); tone.detune.linearRampToValueAtTime(base - 220, t + hold + P.rel); }
  if (dur > 0.35) {
    const [rate, depth, delay] = P.vib;
    const lfo = osc(a, 'sine', rate * (0.94 + Math.random() * 0.12), t, end, null);
    const d = a.createGain();
    const k = o.vib ? 1.6 : dur > 0.9 ? 0.7 : 0.35;
    d.gain.setValueAtTime(0, t);
    d.gain.setValueAtTime(0, t + Math.min(delay, hold * 0.5));
    d.gain.linearRampToValueAtTime(depth * k, t + Math.min(delay + 0.35, hold));
    lfo.connect(d).connect(tone.detune);
  }
  // the breath: noise round the note, and air over it
  noise(a, t, hold + P.rel + 0.04).connect(chain(a, amp(a, g, P.breath * 0.35), [['bandpass', f, 3.5]]));
  noise(a, t, hold + P.rel + 0.04).connect(chain(a, amp(a, g, P.air * 0.3), [['highpass', 2800, 0.7]]));
  // the chiff as it speaks
  hiss(a, t, 0.05, vel * P.chiff * 0.25, out, [['bandpass', Math.min(f * 2.5, 9000), 1.5]]);
}

// ---------- drums ----------
/** The big drum (ō-daiko, a nagadō): its don, a ka on its rim. f0: its lowest mode; damp: shorter (a hand on it). */
function taiko(a, t, v, out, { f0 = 64, damp = 1, hit = 'don' } = {}) {
  if (hit === 'ka') return ka(a, t, v, out);
  for (const [r, k, dec] of [[1, 1, 0.9], [1.59, 0.42, 0.42], [2.14, 0.2, 0.28], [2.65, 0.1, 0.18], [3.2, 0.05, 0.12]]) {
    const o = osc(a, 'sine', f0 * r * 1.35, t, t + dec * damp + 0.05, strike(a, out, t, v * k * 0.55, dec * damp, 0.003));
    o.frequency.exponentialRampToValueAtTime(f0 * r, t + 0.07);
  }
  hiss(a, t, 0.35 * damp, v * 0.5, out, [['lowpass', 170, 0.8]]); // (the skin's boom)
  hiss(a, t, 0.03, v * 0.3, out, [['lowpass', 2200, 0.7]]); // (the stick)
}
/** A stick on the drum's rim (ka). */
function ka(a, t, v, out) {
  hiss(a, t, 0.03, v * 0.5, out, [['bandpass', 2400, 3]]);
  osc(a, 'sine', 1150, t, t + 0.05, strike(a, out, t, v * 0.18, 0.035));
}
/** The small, tight drum (shime-daiko): its ten. */
function shime(a, t, v, out) {
  for (const [r, k, dec] of [[1, 1, 0.13], [1.52, 0.45, 0.08], [2.03, 0.25, 0.05]]) {
    const o = osc(a, 'sine', 360 * r * 1.12, t, t + dec + 0.04, strike(a, out, t, v * k * 0.4, dec, 0.002));
    o.frequency.exponentialRampToValueAtTime(360 * r, t + 0.02);
  }
  hiss(a, t, 0.05, v * 0.55, out, [['bandpass', 2600, 0.9]]);
}
/** The shoulder drum (ko-tsuzumi): pon (its cords squeezed: the pitch goes up and comes back), ta (a slap). */
function tsuzumi(a, t, v, out, { f = 290, hit = 'pon' } = {}) {
  if (hit === 'ta') {
    hiss(a, t, 0.05, v * 0.7, out, [['bandpass', 2300, 1.8]]);
    osc(a, 'sine', 620, t, t + 0.06, strike(a, out, t, v * 0.25, 0.04));
    return;
  }
  const o = osc(a, 'sine', f * 0.88, t, t + 0.6, strike(a, out, t, v * 0.5, 0.5, 0.004));
  o.frequency.linearRampToValueAtTime(f * 1.12, t + 0.035);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.3);
  const o2 = osc(a, 'sine', f * 1.6, t, t + 0.25, strike(a, out, t, v * 0.12, 0.18, 0.004));
  o2.frequency.linearRampToValueAtTime(f * 1.75, t + 0.035);
  hiss(a, t, 0.025, v * 0.35, out, [['bandpass', 1100, 1.2]]); // (the palm)
}
/** The hand gong of a festival band (atarigane): chan (open) or chiki (damped). */
function kane(a, t, v, out, open = true) {
  const d = open ? 1 : 0.22;
  modes(a, t, 1330, [[1, 1, 0.3 * d], [1.62, 0.65, 0.24 * d], [2.91, 0.5, 0.16 * d], [4.13, 0.3, 0.1 * d], [5.33, 0.18, 0.07 * d]], v * 0.13, out, 0.001);
  hiss(a, t, 0.012, v * 0.25, out, [['highpass', 4500, 0.7]]);
}
/** Clappers (hyōshigi): two hardwood blocks struck, a hard, ringing "kachi". */
function hyoshigi(a, t, v, out, f = 2050) {
  modes(a, t, f, [[1, 1, 0.11], [2.71, 0.32, 0.05], [5.15, 0.1, 0.025]], v * 0.28, out, 0.0008);
  hiss(a, t, 0.006, v * 0.5, out, [['highpass', 2200, 0.7]]);
}

// ---------- bells ----------
/** A rin (a small bowl bell): long, shimmering. */
function rin(a, t, f, v, out) {
  modes(a, t, f, [[1, 1, 3.2, 1.7], [2.74, 0.42, 1.9, 2.6], [5.17, 0.17, 0.9, 0], [8.3, 0.06, 0.4, 0]], v * 0.11, out, 0.003);
  hiss(a, t, 0.008, v * 0.08, out, [['bandpass', 3200, 0.8]]);
}
/** A temple bell (bonshō) struck with its beam: "gon", a hum that beats as it dies. dec: the hum's seconds. */
function bonsho(a, t, f, v, out, dec = 10) {
  modes(a, t, f, [
    [1, 0.7, dec, 0.8], [2.05, 0.75, dec * 0.8, 1.3], [2.93, 0.62, dec * 0.65, 0], [3.71, 0.55, dec * 0.55, 1.9],
    [4.62, 0.42, dec * 0.42, 0], [5.94, 0.3, dec * 0.3, 0.7], [7.33, 0.18, dec * 0.2, 0], [9.1, 0.1, dec * 0.12, 0],
    [11.2, 0.05, dec * 0.07, 0],
  ], v * 0.08, out, 0.012);
  hiss(a, t, 0.12, v * 0.16, out, [['bandpass', 380, 0.9]]); // (the beam's thud)
  osc(a, 'sine', 70, t, t + 0.18, strike(a, out, t, v * 0.08, 0.12, 0.004));
}
/** The fire-watch's alarm bell (hanshō), struck with an iron hammer. */
function hansho(a, t, f, v, out, dec = 1) {
  modes(a, t, f, [[1, 1, 1.3 * dec, 3], [2.37, 0.75, 0.9 * dec], [3.96, 0.5, 0.55 * dec, 4], [5.71, 0.3, 0.35 * dec], [7.9, 0.15, 0.2 * dec]], v * 0.08, out, 0.0008);
  hiss(a, t, 0.006, v * 0.3, out, [['highpass', 3000, 0.7]]);
}
/** A wind-chime's bell (fūrin), its clapper striking. */
function furin(a, t, f, v, out) {
  modes(a, t, f, [[1, 1, 1.8, 1.4], [2.62, 0.3, 0.9], [4.9, 0.1, 0.4]], v * 0.07, out, 0.001);
}
/** Little pellet bells (suzu) shaken once: a quick jingle. */
function suzu(a, t, v, out, r) {
  const F = [3400, 4050, 4650, 5250];
  for (let i = 0; i < 9; i++) {
    const st = t + r() ** 1.4 * 0.15;
    modes(a, st, F[Math.floor(r() * F.length)] * (0.99 + r() * 0.02), [[1, 1, 0.22], [1.52, 0.4, 0.14], [2.37, 0.2, 0.08]], v * (0.3 + r() * 0.7) * 0.05, out, 0.0006);
  }
  hiss(a, t, 0.16, v * 0.05, out, [['highpass', 6500, 0.7]]);
}
/** A packhorse's bell (umasuzu), bigger and lower, struck as it walks. */
function umasuzu(a, t, v, out, r) {
  const f = r() < 0.5 ? 1180 : 1420;
  for (let i = 0; i < 2; i++) modes(a, t + i * 0.035 * r(), f * (0.995 + r() * 0.01), [[1, 1, 0.5], [1.48, 0.5, 0.32], [2.31, 0.32, 0.2], [3.4, 0.15, 0.1]], v * (i ? 0.5 : 1) * 0.07, out, 0.001);
}

// ---------- breath and voices ----------
/** The conch (horagai): a buzzing, hooting horn at f, dur long, its pitch coming up into it and, if fall, off its end. */
function horagai(a, t, f, dur, v, out, { fall = true, scoop = true } = {}) {
  const end = t + dur;
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(v, t + 0.09);
  env.gain.setValueAtTime(v, end - 0.05);
  env.gain.linearRampToValueAtTime(0, end + 0.14);
  env.connect(out);
  const sum = chain(a, env, [['lowpass', 3400, 0.7]]);
  const formants = [[380, 3, 1], [920, 4, 0.55], [1900, 6, 0.22], [3100, 8, 0.07]];
  const bank = a.createGain();
  for (const [F, q, k] of formants) bank.connect(chain(a, amp(a, sum, k * 3.2), [['bandpass', F, q]]));
  const lfo = osc(a, 'sine', 5.2, t, end + 0.2, null);
  const wob = a.createGain();
  wob.gain.value = 14;
  lfo.connect(wob);
  for (const [type, k, m] of [['sawtooth', 1, 1], ['square', 0.35, 1.004]]) {
    const o = osc(a, type, f * m * (scoop ? 0.8 : 1), t, end + 0.2, amp(a, bank, k));
    if (scoop) o.frequency.exponentialRampToValueAtTime(f * m, t + 0.13);
    if (fall) { o.frequency.setValueAtTime(f * m, end - 0.18); o.frequency.exponentialRampToValueAtTime(f * m * 0.7, end + 0.14); }
    wob.connect(o.detune);
  }
  noise(a, t, dur + 0.2).connect(chain(a, amp(a, env, 0.07), [['bandpass', 1200, 1]]));
}
const VOWEL = { e: [[480, 6, 1], [1800, 14, 0.5], [2550, 16, 0.25]], i: [[320, 5, 1], [2250, 16, 0.4], [3000, 18, 0.2]], o: [[520, 6, 1], [880, 9, 0.7], [2500, 16, 0.12]] };
/** Men shouting a vowel (gliding to a second, if given), n of them, from t for len: a crowd's voices, made. */
function shout(a, t, len, [v0, v1], n, vel, out, r, pitch = 200) {
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vel, t + 0.06);
  env.gain.setValueAtTime(vel, t + len * 0.65);
  env.gain.linearRampToValueAtTime(0, t + len);
  env.connect(out);
  const sum = a.createGain();
  VOWEL[v0].forEach(([F, q, k], i) => {
    const b = a.createBiquadFilter();
    b.type = 'bandpass';
    b.Q.value = q;
    b.frequency.setValueAtTime(F, t);
    if (v1) b.frequency.linearRampToValueAtTime(VOWEL[v1][i][0], t + len * 0.7);
    sum.connect(b).connect(amp(a, env, k * 4));
  });
  for (let i = 0; i < n; i++) {
    const f = pitch * (0.82 + r() * 0.36);
    const st = t + r() * 0.06;
    const g = a.createGain();
    g.gain.value = 1 / Math.sqrt(n);
    g.connect(sum);
    const o = osc(a, 'sawtooth', f * 0.9, st, t + len + 0.05, g);
    o.frequency.linearRampToValueAtTime(f * 1.08, st + len * 0.35);
    o.frequency.linearRampToValueAtTime(f * 0.9, t + len);
  }
  noise(a, t, len).connect(amp(a, sum, 0.25));
}

// ---------- things on the map ----------
/** A creak (wood or rope under strain): a stick-slip, its rate wandering, through the wood's resonances. */
function creak(a, t, len, v, out, r, { f = 900, rate = [28, 17], q = 9 } = {}) {
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(v, t + len * 0.2);
  env.gain.setValueAtTime(v, t + len * 0.7);
  env.gain.linearRampToValueAtTime(0, t + len);
  env.connect(out);
  const N = 24;
  const curve = new Float32Array(N);
  for (let i = 0; i < N; i++) curve[i] = rate[0] + (rate[1] - rate[0]) * (i / (N - 1)) + (r() - 0.5) * rate[0] * 0.35;
  const o = a.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueCurveAtTime(curve, t, len);
  o.connect(chain(a, amp(a, env, 2.2), [['bandpass', f, q]]));
  o.connect(chain(a, amp(a, env, 1.1), [['bandpass', f * 2.3, q]]));
  o.start(t);
  o.stop(t + len + 0.02);
}
/** Water lapping at a hull. */
function lap(a, t, len, v, out, r) {
  const N = 32;
  const level = new Float32Array(N);
  const freq = new Float32Array(N);
  const bumps = [0.15, 0.45, 0.75].map((c) => c + (r() - 0.5) * 0.1);
  for (let i = 0; i < N; i++) {
    const x = i / (N - 1);
    level[i] = v * bumps.reduce((s, c) => s + Math.exp(-(((x - c) / 0.09) ** 2)), 0) + 1e-4;
    freq[i] = 300 + 500 * r();
  }
  const g = a.createGain();
  g.gain.setValueCurveAtTime(level, t, len);
  g.connect(out);
  const b = a.createBiquadFilter();
  b.type = 'bandpass';
  b.Q.value = 1.6;
  b.frequency.setValueCurveAtTime(freq, t, len);
  b.connect(g);
  noise(a, t, len).connect(b);
}
/** A hoof coming down on packed earth. */
function hoof(a, t, v, out) {
  const o = osc(a, 'sine', 160, t, t + 0.12, strike(a, out, t, v * 0.5, 0.09));
  o.frequency.exponentialRampToValueAtTime(70, t + 0.05);
  hiss(a, t, 0.06, v * 0.45, out, [['lowpass', 1000, 0.7]]);
  hiss(a, t, 0.012, v * 0.12, out, [['highpass', 2500, 0.7]]);
}
/** A matchlock's shot, far off. */
function shot(a, t, v, out) {
  hiss(a, t, 0.02, v, out, [['highpass', 1100, 0.7]]);
  hiss(a, t, 0.4, v * 0.8, out, [['lowpass', 320, 0.7]]);
  const o = osc(a, 'sine', 75, t, t + 0.3, strike(a, out, t, v * 0.45, 0.25));
  o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
}
/** A wooden thud: a heavy thing set down. */
function thud(a, t, v, out, f = 120, dec = 0.18) {
  const o = osc(a, 'sine', f * 1.3, t, t + dec + 0.05, strike(a, out, t, v * 0.6, dec, 0.002));
  o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
  hiss(a, t, dec * 0.6, v * 0.5, out, [['lowpass', 750, 0.7]]);
  hiss(a, t, 0.012, v * 0.2, out, [['bandpass', 1800, 1.2]]);
}
/** A geta's two teeth on the ground ("karan"), one foot. */
function geta(a, t, v, out, k = 1) {
  modes(a, t, 1040 * k, [[1, 1, 0.05], [2.3, 0.35, 0.03]], v * 0.2, out, 0.0008);
  modes(a, t + 0.04, 780 * k, [[1, 1, 0.06], [2.3, 0.3, 0.03]], v * 0.15, out, 0.0008);
  hiss(a, t, 0.01, v * 0.25, out, [['bandpass', 2000, 1.2]]);
  hiss(a, t + 0.04, 0.01, v * 0.18, out, [['bandpass', 1700, 1.2]]);
}
/** The night watch's iron staff (kanabō) struck down: a thud, and its rings jangling. */
function kanabo(a, t, v, out, r) {
  thud(a, t, v * 0.7, out, 95, 0.12);
  for (let i = 0; i < 8; i++) {
    const st = t + 0.01 + r() ** 1.5 * 0.32;
    modes(a, st, 1800 + r() * 1400, [[1, 1, 0.22], [2.41, 0.5, 0.15], [4.3, 0.3, 0.09]], v * (0.35 + r() * 0.65) * 0.06, out, 0.0006);
  }
}
/** A fire's crackle: its roar low, its hiss, and the wood popping. */
function crackle(a, t, len, v, out, r) {
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(v, t + 0.3);
  env.gain.setValueAtTime(v, t + len - 0.4);
  env.gain.linearRampToValueAtTime(0, t + len);
  env.connect(out);
  noise(a, t, len).connect(chain(a, amp(a, env, 0.35), [['lowpass', 220, 0.7]]));
  noise(a, t, len).connect(chain(a, amp(a, env, 0.05), [['bandpass', 3000, 0.7]]));
  let st = t + 0.05;
  while (st < t + len - 0.1) {
    const big = r() < 0.15;
    hiss(a, st, big ? 0.03 : 0.008, v * (0.15 + r() * (big ? 1.2 : 0.6)), out, [['bandpass', big ? 900 + r() * 600 : 1500 + r() * 3000, big ? 1 : 2]]);
    st += -Math.log(1 - r()) / 13;
  }
}
/** A crowd's roar, swelling and dying (City's, made lower: no whistles), its claps scattered. */
function roar(a, t, len, v, out, r, f = 480) {
  const swell = (g, peak, at = 0.55) => {
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(peak, t + at);
    g.gain.setValueAtTime(peak, t + len * 0.4);
    g.gain.exponentialRampToValueAtTime(1e-4, t + len);
    return g;
  };
  const low = swell(a.createGain(), 0.09 * v);
  low.connect(out);
  noise(a, t, len).connect(filter(a, 'bandpass', f, 0.7, low));
  const bright = swell(a.createGain(), 0.025 * v, 0.7);
  const waves = a.createGain();
  const lfo = osc(a, 'sine', 1.8 + r(), t, t + len, null);
  lfo.connect(amp(a, waves.gain, 0.35));
  bright.connect(waves).connect(out);
  noise(a, t, len).connect(filter(a, 'bandpass', f * 3, 1.3, bright));
  const claps = filter(a, 'highpass', 1400, 0.7, out);
  for (let i = 0; i < 18; i++) {
    const st = t + 0.25 + r() ** 1.6 * (len - 1);
    hiss(a, st, 0.03 + r() * 0.03, (0.02 + r() * 0.02) * v, claps, []);
  }
}

// ---------- Meiji's brass, reed, violin, street drums and machines (M36, M59, M60) ----------

const BRASS = {
  cornet: { harm: [1, 0.88, 0.72, 0.52, 0.36, 0.22, 0.12, 0.06], open: [2.3, 5.2], att: 0.026, rel: 0.06, vib: [5.4, 14, 0.24], lip: -35 },
  bugle: { harm: [1, 0.96, 0.86, 0.68, 0.5, 0.35, 0.22, 0.14], open: [2.6, 6.4], att: 0.014, rel: 0.05, vib: [5.8, 10, 0.28], lip: -25 },
  rappa: { harm: [1, 0.78, 0.94, 0.56, 0.66, 0.36, 0.24], open: [2.4, 5.8], att: 0.012, rel: 0.04, vib: [6.0, 8, 0.2], lip: -40, formant: 1380 },
};
const BRASS_WAVES = new WeakMap();
function brassWave(a, kind) {
  let m = BRASS_WAVES.get(a);
  if (!m) BRASS_WAVES.set(a, (m = new Map()));
  if (!m.has(kind)) {
    const h = BRASS[kind].harm;
    m.set(kind, a.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h])));
  }
  return m.get(kind);
}
/** A blown brass note on kind ('cornet' | 'bugle' | 'rappa') at t for dur seconds, vel loud, into out. */
function brass(a, t, midi, dur, vel, kind, out, o = {}) {
  const P = BRASS[kind] || BRASS.cornet;
  const f = hz(midi);
  const hold = Math.max(P.att, dur - 0.02);
  const end = t + hold + P.rel + 0.05;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * (o.acc ? 1.25 : 1), t + P.att);
  g.gain.setValueAtTime(vel * 0.88, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + P.rel);
  const bell = a.createBiquadFilter();
  bell.type = 'lowpass';
  bell.Q.value = 1.4;
  bell.frequency.setValueAtTime(Math.min(12000, f * P.open[0]), t);
  bell.frequency.exponentialRampToValueAtTime(Math.min(14000, f * P.open[1]), t + P.att + 0.02);
  bell.frequency.exponentialRampToValueAtTime(Math.min(12000, f * (P.open[0] + 1.1)), t + hold + P.rel);
  const dst = P.formant ? chain(a, out, [['peaking', P.formant, 2.2, 4.5]]) : out;
  g.connect(bell).connect(dst);
  const tone = osc(a, brassWave(a, kind), f, t, end, g);
  tone.detune.setValueAtTime(o.scoop ? -130 : P.lip, t);
  tone.detune.linearRampToValueAtTime(0, t + (o.scoop ? 0.14 : 0.04));
  if (o.fall) {
    tone.detune.setValueAtTime(0, t + hold - 0.04);
    tone.detune.linearRampToValueAtTime(-240, t + hold + P.rel);
  }
  if (dur > 0.32) {
    const [rate, depth, delay] = P.vib;
    const lfo = osc(a, 'sine', rate, t, end, null);
    const d = a.createGain();
    d.gain.setValueAtTime(0, t);
    d.gain.setValueAtTime(0, t + Math.min(delay, hold * 0.5));
    d.gain.linearRampToValueAtTime(depth * (o.vib ? 1.5 : 0.8), t + Math.min(delay + 0.25, hold));
    lfo.connect(d).connect(tone.detune);
  }
  hiss(a, t, 0.03, vel * 0.12, dst, [['bandpass', Math.min(f * 3, 7000), 1.8]]);
}

const CLARINET_HARM = [1, 0.1, 0.82, 0.08, 0.54, 0.06, 0.32, 0.04, 0.18];
const REED_WAVES = new WeakMap();
/** A jinta street-band clarinet note at t for dur seconds, vel loud, into out. */
function clarinet(a, t, midi, dur, vel, out, o = {}) {
  let w = REED_WAVES.get(a);
  if (!w) REED_WAVES.set(a, (w = a.createPeriodicWave(new Float32Array(CLARINET_HARM.length + 1), new Float32Array([0, ...CLARINET_HARM]))));
  const f = hz(midi);
  const att = 0.024, rel = 0.055;
  const hold = Math.max(att, dur - 0.02);
  const end = t + hold + rel + 0.04;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * (o.acc ? 1.2 : 1), t + att);
  g.gain.setValueAtTime(vel * 0.9, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + rel);
  const woody = chain(a, out, [['peaking', 1480, 1.4, 3], ['lowpass', 4800, 0.7]]);
  g.connect(woody);
  const tone = osc(a, w, f, t, end, g);
  tone.detune.setValueAtTime(o.scoop ? -90 : -16, t);
  tone.detune.linearRampToValueAtTime(0, t + (o.scoop ? 0.12 : 0.04));
  if (dur > 0.4) {
    const lfo = osc(a, 'sine', 5.2, t, end, null);
    const d = a.createGain();
    d.gain.setValueAtTime(0, t);
    d.gain.linearRampToValueAtTime(o.vib ? 14 : 7, t + Math.min(0.3, hold));
    lfo.connect(d).connect(tone.detune);
  }
  noise(a, t, hold + rel).connect(chain(a, amp(a, g, 0.05), [['bandpass', 2200, 2]]));
}

/** A Meiji street-enka solo violin note at t for dur seconds, vel loud, into out. */
function violin(a, t, midi, dur, vel, out, o = {}) {
  const f = hz(midi);
  const att = 0.085, rel = 0.14;
  const hold = Math.max(att, dur - 0.02);
  const end = t + hold + rel + 0.05;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel * (dur > 1 ? 0.82 : 1), t + att);
  if (dur > 1) {
    g.gain.linearRampToValueAtTime(vel, t + hold * 0.52);
    g.gain.linearRampToValueAtTime(vel * 0.84, t + hold);
  } else g.gain.setValueAtTime(vel * 0.9, t + hold);
  g.gain.linearRampToValueAtTime(0, t + hold + rel);
  const boxBody = chain(a, out, [
    ['highpass', 180, 0.7],
    ['peaking', 290, 2.1, 4],
    ['peaking', 540, 1.7, 3.5],
    ['peaking', 2450, 1.4, 2.5],
    ['lowpass', 5200, 0.7],
  ]);
  g.connect(boxBody);
  const lfo = osc(a, 'sine', 5.6, t, end, null);
  const vibG = a.createGain();
  vibG.gain.setValueAtTime(0, t);
  vibG.gain.setValueAtTime(0, t + Math.min(0.18, hold * 0.4));
  vibG.gain.linearRampToValueAtTime(o.vib ? 22 : 13, t + Math.min(0.45, hold));
  lfo.connect(vibG);
  for (const [det, k] of [[-2.5, 0.55], [2.5, 0.45]]) {
    const s = osc(a, 'sawtooth', f, t, end, amp(a, g, k));
    s.detune.setValueAtTime(det + (o.scoop ? -135 : -18), t);
    s.detune.linearRampToValueAtTime(det, t + (o.scoop ? 0.19 : 0.06));
    if (o.fall) {
      s.detune.setValueAtTime(det, t + hold - 0.05);
      s.detune.linearRampToValueAtTime(det - 180, t + hold + rel);
    }
    vibG.connect(s.detune);
  }
  noise(a, t, hold + rel).connect(chain(a, amp(a, g, 0.045), [['bandpass', 2900, 2.2]])); // bow rosin
}

/** Jinta marching snare drum: 'tap', 'rim' or 'roll' (a crisp 3-stroke ruff). */
function snare(a, t, v, out, hit = 'tap') {
  if (hit === 'roll') {
    snare(a, t, v * 0.45, out, 'tap');
    snare(a, t + 0.045, v * 0.65, out, 'tap');
    snare(a, t + 0.09, v, out, 'tap');
    return;
  }
  for (const [f0, k, dec] of [[192, 0.45, 0.11], [308, 0.3, 0.07]]) {
    const o = osc(a, 'sine', f0 * 1.18, t, t + dec + 0.03, strike(a, out, t, v * k, dec, 0.0015));
    o.frequency.exponentialRampToValueAtTime(f0, t + 0.025);
  }
  hiss(a, t, 0.13, v * 0.65, out, [['bandpass', 2400, 0.8], ['highpass', 1400, 0.7]]);
}

/** Jinta street bass drum, optionally with its top-mounted small brass cymbal ('cym'). */
function bassdrum(a, t, v, out, hit = 'boom') {
  const o = osc(a, 'sine', 86, t, t + 0.38, strike(a, out, t, v * 0.7, 0.32, 0.003));
  o.frequency.exponentialRampToValueAtTime(48, t + 0.08);
  osc(a, 'sine', 124, t, t + 0.16, strike(a, out, t, v * 0.25, 0.13, 0.002));
  hiss(a, t, 0.04, v * 0.28, out, [['lowpass', 900, 0.8]]);
  if (hit === 'cym') {
    modes(a, t, 1480, [[1, 0.7, 0.22], [1.73, 0.55, 0.18], [2.87, 0.4, 0.14], [4.19, 0.25, 0.1]], v * 0.09, out, 0.001);
    hiss(a, t, 0.18, v * 0.26, out, [['highpass', 5200, 0.7]]);
  }
}

/** Meiji shop counter desk bell: a bright brass dome struck by its plunger. */
function deskBell(a, t, f, v, out) {
  modes(a, t, f, [[1, 1, 1.45, 1.4], [2.39, 0.52, 0.85, 2.2], [4.13, 0.26, 0.42], [6.27, 0.12, 0.2]], v * 0.14, out, 0.001);
  hiss(a, t, 0.006, v * 0.18, out, [['highpass', 4200, 0.7]]);
}

/** Electromagnetic Morse telegraph sounder: sharp brass armature down-click and spring up-clack. */
function telegraph(a, t, v, out) {
  modes(a, t, 2380, [[1, 1, 0.032], [1.84, 0.55, 0.02], [3.1, 0.3, 0.012]], v * 0.26, out, 0.0005);
  hiss(a, t, 0.007, v * 0.48, out, [['bandpass', 2600, 1.4]]);
  const up = t + 0.058;
  modes(a, up, 1790, [[1, 0.85, 0.028], [1.92, 0.45, 0.018]], v * 0.22, out, 0.0005);
  hiss(a, up, 0.006, v * 0.38, out, [['bandpass', 1900, 1.4]]);
}

/** Multi-chime brass steam whistle (falling for error, steady for river steamer, train or mill). */
function steamWhistle(a, t, f, dur, v, out, { fall = false, chord = [1, 1.22, 1.49] } = {}) {
  const end = t + dur;
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(v * 0.22, t + 0.035);
  env.gain.setValueAtTime(v * 0.2, Math.max(t + 0.04, end - 0.08));
  env.gain.linearRampToValueAtTime(0, end + 0.08);
  const filt = chain(a, out, [['lowpass', 4600, 0.7]]);
  env.connect(filt);
  for (const [i, r] of chord.entries()) {
    const o = osc(a, i === 0 ? 'triangle' : 'sawtooth', f * r * 0.96, t, end + 0.1, amp(a, env, i === 0 ? 1 : 0.45));
    o.frequency.exponentialRampToValueAtTime(f * r, t + 0.04);
    if (fall) {
      o.frequency.setValueAtTime(f * r, t + dur * 0.42);
      o.frequency.exponentialRampToValueAtTime(f * r * 0.72, end + 0.06);
    }
  }
  noise(a, t, dur + 0.08).connect(chain(a, amp(a, env, 0.65), [['bandpass', f * 1.8, 1.6]]));
}

/** Steam pump or tank-engine cylinder exhaust chuff. */
function steamChuff(a, t, v, out, len = 0.1) {
  hiss(a, t, len, v * 0.42, out, [['bandpass', 780, 1.1], ['lowpass', 2200, 0.7]], 0.008);
}

/** Twin-chamber pea police whistle (junsa): beating high pipes modulated by the spinning cork pea. */
function policeWhistle(a, t, dur, v, out) {
  const end = t + dur;
  const env = a.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(v * 0.16, t + 0.018);
  env.gain.setValueAtTime(v * 0.15, Math.max(t + 0.02, end - 0.04));
  env.gain.linearRampToValueAtTime(0, end + 0.04);
  env.connect(out);
  const pea = osc(a, 'sine', 27, t, end + 0.05, null);
  pea.connect(amp(a, env.gain, v * 0.055));
  for (const ff of [2820, 3110]) {
    const o = osc(a, 'sine', ff * 0.97, t, end + 0.05, env);
    o.frequency.linearRampToValueAtTime(ff, t + 0.025);
  }
  noise(a, t, dur + 0.04).connect(chain(a, amp(a, env, 0.4), [['bandpass', 3000, 2.2]]));
}

/** Tokyo noon cannon (don, 1871): sharp muzzle crack, deep chest boom and rolling gunpowder echo. */
function noonGun(a, t, v, out) {
  hiss(a, t, 0.035, v * 0.95, out, [['highpass', 950, 0.7]]);
  hiss(a, t, 0.85, v * 0.85, out, [['lowpass', 260, 0.8]], 0.004);
  const o = osc(a, 'sine', 96, t, t + 0.65, strike(a, out, t, v * 0.75, 0.58, 0.003));
  o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
}

export {
  hz, amp, strike, osc, chain, hiss, modes, echo, body, pluckString, blow, STR, FL,
  taiko, ka, shime, tsuzumi, kane, hyoshigi, rin, bonsho, hansho, furin, suzu, umasuzu,
  horagai, shout, creak, lap, hoof, shot, thud, geta, kanabo, crackle, roar,
  brass, clarinet, violin, snare, bassdrum, deskBell, telegraph, steamWhistle, steamChuff, policeWhistle, noonGun,
};
