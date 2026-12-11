// The city's cues, made on the spot (no recordings): a soft two-tone chime when an agent's done, a crossing's double
// beep when one needs you, a rising pair as one starts, and a low buzz for an error. And the city's own, as they
// happen on the map (CUES: the app plays them, quietly, while the sound's on; theme.cues): a bus pulling in at your
// stop, its brakes' sigh and its bell, from where it is on the screen; a stadium's crowd cheering an agent home; and the
// sirens of a fire engine (a wail) and a police car (hi-lo, two notes in turn) coming in to a call (emergency.js).
import { iso, clamp } from '../../../draw.js';
import { CUES, heardAt, cue, voicesOf } from '../../../townflow/sound.js';

/** A note: f Hz of wave type, from st (seconds) for len, at gain g, its harmonic h (×2) at g * h. */
function note(audio, { f, type = 'sine', st, len, g, h = 0, out = audio.destination }) {
  for (const [freq, gain] of [[f, g], [f * 2, g * h]]) {
    if (!gain) continue;
    const o = audio.createOscillator();
    const v = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    v.gain.setValueAtTime(0, st);
    v.gain.linearRampToValueAtTime(gain, st + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, st + len);
    o.connect(v).connect(out);
    o.start(st);
    o.stop(st + len + 0.05);
  }
}

// ---------- the city's own: what happens on the map ----------

/** A seeded random number from 0 to 1, a new one each call. */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const NOISE = new WeakMap(); // (each audio's two seconds of white noise, made once)
/** A source of white noise on audio (looped), from st to st + len. */
function noise(audio, st, len) {
  let buf = NOISE.get(audio);
  if (!buf) {
    buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * 2), audio.sampleRate);
    const d = buf.getChannelData(0);
    const r = rng(7);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    NOISE.set(audio, buf);
  }
  const src = audio.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.start(st, (st * 0.37) % 2);
  src.stop(st + len + 0.05);
  return src;
}
/** A filter of type at f Hz (q its Q), into out. */
function filter(audio, type, f, q, out) {
  const b = audio.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(out);
  return b;
}
/** Where a cue's heard from: its gain (k, as near as it is) and its pan, into the speakers. */
function place(audio, { pan = 0, near = 1 }, k) {
  const g = audio.createGain();
  g.gain.value = k * near;
  if (audio.createStereoPanner) {
    const p = audio.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(audio.destination);
  } else g.connect(audio.destination);
  return g;
}

// how loud each is, close up (as near as 1): the bus about 12 dB under the done chime, a cheer about 8, a siren about
// 10 (a cue on the map is quieter the further out you're looking; measured K-weighted, as the park's are)
const LOUD = { bus: 1.8, cheer: 1.6, fire: 1.0, police: 0.62 };

/** A bus pulling in: its brakes' sigh (air let out, falling), then its bell, once, soft. About a second. */
function busSound(audio, t0, d) {
  const out = place(audio, d, LOUD.bus);
  const hiss = audio.createGain();
  hiss.gain.setValueAtTime(0.0001, t0);
  hiss.gain.exponentialRampToValueAtTime(0.05, t0 + 0.025);
  hiss.gain.setValueAtTime(0.05, t0 + 0.09);
  hiss.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
  hiss.connect(out);
  const bp = filter(audio, 'bandpass', 3600, 1.1, hiss);
  bp.frequency.setValueAtTime(3600, t0);
  bp.frequency.exponentialRampToValueAtTime(1800, t0 + 0.55); // (the pressure going: its pitch falls)
  noise(audio, t0, 0.6).connect(bp);
  note(audio, { f: 1318.5, st: t0 + 0.42, len: 0.7, g: 0.018, h: 0.3, out }); // (the bell: one ding)
}

/**
 * A stadium's crowd cheering: a roar swelling up and dying away over four seconds, brighter voices over it that rise
 * and fall in waves, scattered claps, and a whistle or two. Its seed scatters the claps and whistles.
 */
function cheerSound(audio, t0, d) {
  const r = rng(d.seed || 1);
  const out = place(audio, d, LOUD.cheer);
  const LEN = 4.2;
  const swell = (g, peak, at = 0.55) => { // (up over at seconds, held, and away)
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + at);
    g.gain.setValueAtTime(peak, t0 + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + LEN);
    return g;
  };
  // the roar: the crowd's voices, low and wide
  const roar = swell(audio.createGain(), 0.07);
  roar.connect(out);
  noise(audio, t0, LEN).connect(filter(audio, 'bandpass', 700, 0.7, roar));
  // brighter voices over it, swelling in waves (a slow wobble on their level)
  const bright = swell(audio.createGain(), 0.022, 0.7);
  const waves = audio.createGain();
  waves.gain.value = 1;
  const lfo = audio.createOscillator();
  const depth = audio.createGain();
  lfo.frequency.value = 2.2 + r();
  depth.gain.value = 0.35;
  lfo.connect(depth).connect(waves.gain);
  lfo.start(t0);
  lfo.stop(t0 + LEN + 0.05);
  bright.connect(waves).connect(out);
  noise(audio, t0, LEN).connect(filter(audio, 'bandpass', 2300, 1.4, bright));
  // claps: short bursts of noise, scattered, many at first and fewer as it dies away
  const claps = filter(audio, 'highpass', 1500, 0.7, out);
  for (let i = 0; i < 26; i++) {
    const st = t0 + 0.25 + (r() ** 1.6) * (LEN - 1);
    const g = audio.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.025 + r() * 0.02, st + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.03 + r() * 0.03);
    g.connect(claps);
    noise(audio, st, 0.07).connect(g);
  }
  // a whistle or two: up a little, and down
  for (let i = 0, n = 1 + Math.floor(r() * 2); i < n; i++) {
    const st = t0 + 0.4 + r() * 1.2;
    const f = 1900 + r() * 500;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.setValueAtTime(f, st);
    o.frequency.linearRampToValueAtTime(f * 1.25, st + 0.18);
    o.frequency.linearRampToValueAtTime(f * 0.9, st + 0.45);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.006, st + 0.04);
    g.gain.setValueAtTime(0.006, st + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.5);
    o.connect(g).connect(out);
    o.start(st);
    o.stop(st + 0.55);
  }
}

const SIREN_LEN = 2.6; // (seconds: a siren as it comes in, swelling up as it nears and away)
/** A siren's level: in over its first third of a second, held, and away over its last 0.8, into out. */
function sirenLevel(audio, t0, peak, out) {
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.35);
  g.gain.setValueAtTime(peak, t0 + SIREN_LEN - 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + SIREN_LEN);
  g.connect(out);
  return g;
}
/** A fire engine's siren: a wail, up and down and up again, a sawtooth and a square a touch apart, softened. */
function wailSound(audio, t0, d) {
  const lp = filter(audio, 'lowpass', 2600, 0.7, sirenLevel(audio, t0, 0.03, place(audio, d, LOUD.fire)));
  for (const [type, k, m] of [['sawtooth', 1, 1], ['square', 0.35, 1.004]]) {
    const o = audio.createOscillator();
    const v = audio.createGain();
    o.type = type;
    const f = o.frequency;
    f.setValueAtTime(620 * m, t0);
    f.linearRampToValueAtTime(1250 * m, t0 + 0.75);
    f.linearRampToValueAtTime(700 * m, t0 + 1.45);
    f.linearRampToValueAtTime(1250 * m, t0 + 2.1);
    f.linearRampToValueAtTime(950 * m, t0 + SIREN_LEN);
    v.gain.value = k;
    o.connect(v).connect(lp);
    o.start(t0);
    o.stop(t0 + SIREN_LEN + 0.05);
  }
}
/** A police car's: hi-lo, two notes in turn, a square with a triangle under it, softened. */
function hiLoSound(audio, t0, d) {
  const lp = filter(audio, 'lowpass', 3000, 0.7, sirenLevel(audio, t0, 0.028, place(audio, d, LOUD.police)));
  const STEP = 0.4;
  for (const [type, k] of [['square', 0.6, 1], ['triangle', 1, 1]]) {
    const o = audio.createOscillator();
    const v = audio.createGain();
    o.type = type;
    for (let i = 0; i * STEP < SIREN_LEN; i++) o.frequency.setValueAtTime(i % 2 ? 730 : 960, t0 + i * STEP);
    v.gain.value = k;
    o.connect(v).connect(lp);
    o.start(t0);
    o.stop(t0 + SIREN_LEN + 0.05);
  }
}

// City's voices, by the flow's cue names (Town flow plays them: townflow/sound.js voicesOf), each with how long it goes
// on and whether Ambience waits it out
const VOICES = {
  done: { len: 1.32, hush: true, play: (audio, t0) => {
    note(audio, { f: 880, st: t0, len: 0.9, g: 0.1, h: 0.25 });
    note(audio, { f: 698.46, st: t0 + 0.22, len: 1.1, g: 0.1, h: 0.25 });
  } },
  blocked: { len: 0.26, hush: true, play: (audio, t0) => { for (const i of [0, 1]) note(audio, { f: 1046.5, type: 'triangle', st: t0 + i * 0.16, len: 0.1, g: 0.09 }); } },
  start: { len: 0.46, hush: true, play: (audio, t0) => {
    note(audio, { f: 523.25, type: 'triangle', st: t0, len: 0.25, g: 0.08 });
    note(audio, { f: 783.99, type: 'triangle', st: t0 + 0.11, len: 0.35, g: 0.08 });
  } },
  error: { len: 0.3, hush: true, play: (audio, t0) => {
    note(audio, { f: 110, type: 'sawtooth', st: t0, len: 0.3, g: 0.05 });
    note(audio, { f: 116.5, type: 'sawtooth', st: t0, len: 0.3, g: 0.04 });
  } },
  bus: { len: 1.6, play: (audio, t0, d) => busSound(audio, t0, d) },
  cheer: { len: 3, play: (audio, t0, d) => cheerSound(audio, t0 + 0.15, d) }, // (a moment after the done chime, under its tail)
  fire: { len: SIREN_LEN, hush: true, play: (audio, t0, d) => wailSound(audio, t0, d) },
  police: { len: SIREN_LEN, hush: true, play: (audio, t0, d) => hiLoSound(audio, t0, d) },
};
const AMBIENCE = []; // (City's: none)
const sound = voicesOf(VOICES);

export { sound, VOICES, AMBIENCE, CUES, LOUD, SIREN_LEN, cue, heardAt, note, noise, filter, place, rng };
