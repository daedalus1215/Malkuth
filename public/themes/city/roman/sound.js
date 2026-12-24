// Roman's sounds (R36, R58): eight cues and the ambience, synthesised on Roman's instruments; each at its City
// counterpart's loudness, ambience about 6 dB under the bus cue.
import { noise, place, rng, LOUD, SIREN_LEN } from '../js/sound.js';
import { amp, strike, chain, echo, kithara, aulos, horn, tympanum, cymbal, crotalum, bell, hydraulis, hoof, creak, lap, hammer, cockcrow, footfall, roar, hiss, hz } from './instruments.js';

const V = (len, play, hush = false) => ({ len, play, hush });
const straight = (a, k) => amp(a, a.destination, k);
const amb = (a, d, k = 1) => place(a, d, LOUD.bus * (d.level ?? 0.5) * k);
const K = { start: 0.19, done: 0.78, blocked: 0.32, error: 0.1, bus: 0.16, cheer: 0.24, fire: 0.36, police: 0.34, cockcrow: 0.2, watch: 0.15, fountain: 0.2, smith: 0.22, cart: 0.18, oar: 0.13 };

const ROMAN = {
  start: V(0.65, (a, t0) => {
    const out = straight(a, K.start);
    kithara(a, t0, 62, 1, out);
    kithara(a, t0 + 0.15, 69, 1, out);
  }, true),
  done: V(2.6, (a, t0) => {
    const out = straight(a, K.done);
    bell(a, t0, 880, 1, out, 2.2);
    bell(a, t0 + 0.42, 741, 0.9, out, 2.4);
  }, true),
  blocked: V(0.45, (a, t0) => {
    const out = straight(a, K.blocked);
    aulos(a, t0, 74, 0.12, 1, out, { vib: false });
    aulos(a, t0 + 0.2, 78, 0.14, 0.95, out, { vib: false });
  }, true),
  error: V(0.8, (a, t0) => {
    const out = chain(a, straight(a, K.error), [['lowpass', 1100, 0.7]]);
    horn(a, t0, hz(48), 0.5, 1, out, { fall: true, bright: 0.8 });
  }, true),
  bus: V(1.1, (a, t0, d) => {
    const r = rng(d.seed || 3);
    const out = place(a, d, LOUD.bus * K.bus);
    for (let i = 0; i < 6; i++) hoof(a, t0 + i * 0.12 + i * i * 0.01, 0.9 - i * 0.1, out);
    noise(a, t0, 1.0).connect(chain(a, strike(a, out, t0, 0.1, 1.0, 0.25), [['bandpass', 420, 1.2], ['lowpass', 900, 0.7]]));
    creak(a, t0 + 0.2, 0.35, 0.06, out, r, { f: 520, rate: [22, 14] });
    bell(a, t0 + 0.72, 2100, 0.22, out, 0.9);
  }),
  cheer: V(3.4, (a, t0, d) => {
    const r = rng(d.seed || 1);
    const out = place(a, d, LOUD.cheer * K.cheer);
    roar(a, t0 + 0.15, 3.2, 1, out, r);
    const organ = chain(a, amp(a, out, 0.6), [['lowpass', 3200, 0.7]]);
    const notes = [66, 69, 73, 74, 78, 74, 73, 69];
    notes.forEach((m, i) => hydraulis(a, t0 + 0.25 + i * 0.31, m, 0.28, 1, organ));
  }),
  fire: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.fire * K.fire);
    horn(a, t0 + 0.1, hz(60), 0.55, 1, out, { bright: 1.1 });
    horn(a, t0 + 0.72, hz(62), 0.45, 0.9, out, { bright: 1.1 });
    for (let s = 0.2; s < SIREN_LEN - 0.5; s += 0.64) {
      hiss(a, t0 + s, 0.09, 0.22, out, [['bandpass', 1700, 3]]);
      hiss(a, t0 + s + 0.11, 0.12, 0.18, out, [['bandpass', 1150, 2.4]]);
    }
    if (SIREN_LEN > 3) horn(a, t0 + SIREN_LEN - 1.4, hz(58), 0.6, 0.7, out, { bright: 0.9 });
  }, true),
  police: V(SIREN_LEN, (a, t0, d) => {
    const out = echo(a, place(a, d, LOUD.police * K.police), 0.18, 0.24, 2200, SIREN_LEN + 1);
    for (let s = 0.05; s < SIREN_LEN - 0.8; s += 1.4) {
      horn(a, t0 + s, hz(62), 0.42, 0.9, out, { bright: 1.2 });
      horn(a, t0 + s + 0.46, hz(69), 0.42, 0.9, out, { bright: 1.2 });
    }
  }, true),

  // Ambience
  cockcrow: V(1.3, (a, t0, d) => cockcrow(a, t0, 1, amb(a, d, K.cockcrow))),
  watch: V(3.2, (a, t0, d) => {
    const out = amb(a, d, K.watch);
    horn(a, t0, hz(60), 0.5, 0.8, out, { bright: 0.8 });
    for (let i = 0; i < 8; i++) footfall(a, t0 + 0.8 + i * 0.29, 0.8 + (i % 2) * 0.12, out);
  }),
  fountain: V(2.4, (a, t0, d) => {
    const r = rng(d.seed || 11);
    const out = amb(a, d, K.fountain);
    lap(a, t0, 2.2, 0.9, out, r);
    for (let i = 0; i < 5; i++) {
      const s = t0 + i * 0.35 + r() * 0.12;
      hiss(a, s, 0.06, 0.18, out, [['bandpass', 1900 + r() * 700, 3]]);
    }
  }),
  smith: V(1.6, (a, t0, d) => {
    const out = amb(a, d, K.smith);
    hammer(a, t0 + 0.05, 1, out);
    hammer(a, t0 + 0.36, 0.75, out);
    cymbal(a, t0 + 0.55, 0.12, out, 0.5);
  }),
  cart: V(2.8, (a, t0, d) => {
    const r = rng(d.seed || 17);
    const out = amb(a, d, K.cart);
    noise(a, t0, 2.6).connect(chain(a, strike(a, out, t0, 0.13, 2.6, 0.2), [['bandpass', 260, 1.6], ['lowpass', 620, 0.7]]));
    for (let i = 0; i < 7; i++) hoof(a, t0 + i * 0.34 + r() * 0.03, 0.7, out);
    creak(a, t0 + 0.5, 0.6, 0.05, out, r, { f: 360, rate: [18, 12] });
  }),
  oar: V(2.8, (a, t0, d) => {
    const r = rng(d.seed || 23);
    const out = amb(a, d, K.oar);
    lap(a, t0, 2.6, 0.8, out, r);
    creak(a, t0 + 0.35, 0.6, 0.05, out, r, { f: 500, rate: [19, 12], q: 9 });
  }),
};

const VOICES = { roman: ROMAN };

export { VOICES, K };
