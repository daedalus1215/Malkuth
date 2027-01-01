// Matter's sounds (#205): one texture a scale, for its four status cues (start, done, blocked, error), all made in the
// browser on Japan's instruments (Web Audio, nothing recorded), at City's loudness and City's "not too soon again"
// spacing (Town flow's cue queue). Dust a granular shimmer, Cells a soft organic pulse, Atoms a fine resonant chime.
// Every grain and partial seeded, so a cue sounds the same each time (and the cue logs hold).
import { rng } from '../../city/js/sound.js';
import { hz, amp, strike, osc, chain, hiss, modes, echo } from '../../japan/instruments.js';

const V = (len, play) => ({ len, play, hush: true }); // (status chimes: Ambience waits them out)
const out0 = (a, k) => amp(a, a.destination, k);
// how loud each is: each at its City counterpart's loudness, measured K-weighted from offline renders (max momentary,
// 400 ms), as Japan's are (the probe: a render of City's start/done/blocked/error and these, matched to within 0.5 dB)
const K = {
  dust: { start: 0.644, done: 1.305, blocked: 0.577, error: 3.468 },
  cells: { start: 0.213, done: 0.377, blocked: 0.125, error: 0.064 },
  atoms: { start: 0.401, done: 0.6, blocked: 0.431, error: 0.341 },
};

// ---------- Dust: a granular shimmer ----------

/** A spray of n grains (short sine blips) from t over len, pitched lo..hi Hz (rising if up, falling if down), into out. */
function grains(a, t, len, n, lo, hi, v, out, r, { dir = 0, grain = 0.05 } = {}) {
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0;
    const at = t + len * (k * 0.85 + r() * 0.15);
    const p = dir > 0 ? k : dir < 0 ? 1 - k : r(); // (where in lo..hi: along the spray, or anywhere)
    const f = lo * (hi / lo) ** Math.min(1, Math.max(0, p + (r() - 0.5) * 0.18));
    const g = grain * (0.6 + 0.8 * r());
    osc(a, 'sine', f, at, at + g + 0.02, strike(a, out, at, v * (0.55 + 0.45 * r()), g, 0.003));
  }
}

const DUST = {
  // specks catching the light, rising: a short spray of grains, upward
  start: V(0.5, (a, t0) => {
    const r = rng(21);
    const out = chain(a, out0(a, K.dust.start), [['highpass', 900, 0.7]]);
    grains(a, t0, 0.32, 9, 1400, 4200, 0.09, out, r, { dir: 1 });
  }),
  // a slow glitter settling down, a soft air under it
  done: V(1.6, (a, t0) => {
    const r = rng(33);
    const out = out0(a, K.dust.done);
    const wet = echo(a, out, 0.19, 0.32, 5200, 2.5);
    grains(a, t0, 1.1, 18, 900, 5200, 0.08, wet, r, { dir: -1, grain: 0.09 });
    hiss(a, t0, 1.2, 0.025, out, [['bandpass', 6000, 0.9]], 0.25);
  }),
  // two quick bright glints
  blocked: V(0.42, (a, t0) => {
    const r = rng(45);
    const out = out0(a, K.dust.blocked);
    for (const i of [0, 1]) grains(a, t0 + i * 0.18, 0.05, 4, 2600, 3600, 0.1, out, r, { grain: 0.04 });
  }),
  // grit: a low, dusty crackle of noise
  error: V(0.45, (a, t0) => {
    const r = rng(57);
    const out = chain(a, out0(a, K.dust.error), [['lowpass', 1400, 0.7]]);
    for (let i = 0; i < 14; i++) {
      const at = t0 + 0.32 * (i / 14) + r() * 0.02;
      hiss(a, at, 0.03, 0.2 * (0.5 + 0.5 * r()), out, [['bandpass', 260 + 380 * r(), 2]]);
    }
  }),
};

// ---------- Cells: a soft organic pulse ----------

/** A membrane's "bloop": a sine gliding from f to f*to over len, soft, rounded, into out. */
function bloop(a, t, f, to, len, v, out) {
  const o = osc(a, 'sine', f, t, t + len + 0.05, strike(a, out, t, v, len, 0.02));
  o.frequency.exponentialRampToValueAtTime(f * to, t + len);
  return o;
}
/** A soft low thump, as a heartbeat under water. */
function pulse(a, t, f, v, out) {
  bloop(a, t, f * 1.5, 0.66, 0.22, v, out);
  hiss(a, t, 0.06, v * 0.18, out, [['lowpass', 500, 0.7]], 0.01);
}

const CELLS = {
  // dividing: two bloops, the second higher, as a twin parts off
  start: V(0.55, (a, t0) => {
    const out = chain(a, out0(a, K.cells.start), [['lowpass', 2200, 0.7]]);
    bloop(a, t0, hz(60), 1.5, 0.2, 0.35, out);
    bloop(a, t0 + 0.14, hz(67), 1.5, 0.26, 0.35, out);
  }),
  // a warm pulse, then a lower one settling, a bubble rising through it
  done: V(1.3, (a, t0) => {
    const out = chain(a, out0(a, K.cells.done), [['lowpass', 2600, 0.7]]);
    const wet = echo(a, out, 0.23, 0.25, 1800, 2);
    pulse(a, t0, hz(55), 0.5, wet);
    pulse(a, t0 + 0.38, hz(50), 0.45, wet);
    bloop(a, t0 + 0.2, hz(79), 1.6, 0.16, 0.12, wet);
  }),
  // a quick double beat, as a heart
  blocked: V(0.45, (a, t0) => {
    const out = chain(a, out0(a, K.cells.blocked), [['lowpass', 1800, 0.7]]);
    pulse(a, t0, hz(57), 0.5, out);
    pulse(a, t0 + 0.17, hz(57), 0.42, out);
  }),
  // a squelch: two low bloops a little apart in pitch, sagging, with a wobble through them
  error: V(0.5, (a, t0) => {
    const out = chain(a, out0(a, K.cells.error), [['lowpass', 900, 1.2]]);
    const lfo = osc(a, 'sine', 11, t0, t0 + 0.5);
    const a1 = bloop(a, t0, hz(40), 0.8, 0.42, 0.45, out);
    const a2 = bloop(a, t0, hz(41), 0.78, 0.42, 0.35, out);
    const wob = a.createGain();
    wob.gain.value = 6;
    lfo.connect(wob);
    wob.connect(a1.frequency);
    wob.connect(a2.frequency);
  }),
};

// ---------- Atoms: a fine resonant chime ----------

/** A small glass chime at f: a few inharmonic partials, long and pure, into out. */
function chime(a, t, f, v, out, dec = 1.4) {
  modes(a, t, f, [[1, 1, dec, 0.9], [2.76, 0.32, dec * 0.55, 1.6], [5.4, 0.12, dec * 0.3, 0], [8.93, 0.04, dec * 0.18, 0]], v * 0.1, out, 0.002);
}

const ATOMS = {
  // excited: an electron jumping up a shell, two chimes rising a fifth
  start: V(0.6, (a, t0) => {
    const out = out0(a, K.atoms.start);
    chime(a, t0, hz(84), 0.8, out, 0.6);
    chime(a, t0 + 0.11, hz(91), 1, out, 0.8);
  }),
  // back to its ground state, a photon given off: a chime falling a sixth, ringing on, a shimmer over it
  done: V(2.2, (a, t0) => {
    const out = out0(a, K.atoms.done);
    const wet = echo(a, out, 0.27, 0.28, 6000, 3);
    chime(a, t0, hz(88), 1, wet, 1.8);
    chime(a, t0 + 0.3, hz(79), 0.95, wet, 2.2);
    hiss(a, t0 + 0.3, 0.5, 0.012, out, [['bandpass', 9000, 1.2]], 0.1);
  }),
  // two quick pings, high
  blocked: V(0.36, (a, t0) => {
    const out = out0(a, K.atoms.blocked);
    chime(a, t0, hz(96), 1, out, 0.22);
    chime(a, t0 + 0.16, hz(96), 0.9, out, 0.22);
  }),
  // a clash: two chimes a semitone apart, struck together and damped, beating against each other
  error: V(0.4, (a, t0) => {
    const out = chain(a, out0(a, K.atoms.error), [['lowpass', 3000, 0.7]]);
    chime(a, t0, hz(62), 1, out, 0.35);
    chime(a, t0, hz(63), 0.9, out, 0.35);
  }),
};

const VOICES = { dust: DUST, cells: CELLS, atoms: ATOMS };

export { VOICES, K };
