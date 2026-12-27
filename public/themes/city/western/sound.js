// Western's sounds (W36, W58): eight cues and ambience, synthesised on Western's instruments.
import { noise, place, rng, LOUD, SIREN_LEN } from '../js/sound.js';
import { amp, strike, chain, banjo, fiddle, cowbell, jawharp, whip, hoof, creak, anvil, bugle, roar, cockcrow, hiss, hz, osc } from './instruments.js';

const V = (len, play, hush = false) => ({ len, play, hush });
const straight = (a, k) => amp(a, a.destination, k);
const amb = (a, d, k = 1) => place(a, d, LOUD.bus * (d.level ?? 0.5) * k);
const K = { start: 0.2, done: 0.75, blocked: 0.3, error: 0.12, bus: 0.18, cheer: 0.24, fire: 0.36, police: 0.32, cockcrow: 0.2, coyote: 0.16, windmill: 0.16, smith: 0.22, cart: 0.18, frogs: 0.13 };

const WESTERN = {
  start: V(0.7, (a, t0) => { const out = straight(a, K.start); banjo(a, t0, 62, 1, out); banjo(a, t0 + 0.16, 69, 1, out); }, true),
  done: V(2.2, (a, t0) => { const out = straight(a, K.done); cowbell(a, t0, 1, out, { f: 620 }); cowbell(a, t0 + 0.38, 0.85, out, { f: 520 }); }, true),
  blocked: V(0.5, (a, t0) => { const out = straight(a, K.blocked); jawharp(a, t0, 180, 1, out, { up: true }); jawharp(a, t0 + 0.22, 220, 0.9, out, { up: true }); }, true),
  error: V(0.8, (a, t0) => { const out = straight(a, K.error); fiddle(a, t0, 67, 0.6, 1, out, { slide: -0.12 }); }, true),
  bus: V(1.2, (a, t0, d) => {
    const r = rng(d.seed || 3); const out = place(a, d, LOUD.bus * K.bus);
    for (let i = 0; i < 6; i++) hoof(a, t0 + i * 0.12 + i * i * 0.01, 0.9 - i * 0.1, out);
    whip(a, t0 + 0.18, 0.8, out);
    noise(a, t0, 1.0).connect(chain(a, strike(a, out, t0, 0.1, 1.0, 0.25), [['bandpass', 420, 1.2], ['lowpass', 900, 0.7]]));
    creak(a, t0 + 0.25, 0.35, 0.06, out, r, { f: 520, rate: [22, 14] });
    cowbell(a, t0 + 0.72, 0.18, out, { f: 1600 });
  }),
  cheer: V(3.2, (a, t0, d) => {
    const r = rng(d.seed || 1); const out = place(a, d, LOUD.cheer * K.cheer);
    roar(a, t0 + 0.15, 3.0, 1, out, r);
    const notes = [62, 66, 69, 74, 69, 66, 62, 69];
    notes.forEach((m, i) => { banjo(a, t0 + 0.25 + i * 0.28, m, 0.7, out, { dur: 0.25 }); if (i % 2 === 0) fiddle(a, t0 + 0.25 + i * 0.28, m + 12, 0.2, 0.35, out); });
  }),
  fire: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.fire * K.fire);
    for (let s = 0.05; s < SIREN_LEN - 0.4; s += 0.5) { cowbell(a, t0 + s, 0.7, out, { f: 980 }); }
    for (let s = 0.2; s < SIREN_LEN - 0.5; s += 0.64) { hiss(a, t0 + s, 0.08, 0.18, out, [['bandpass', 1400, 2.2]]); hiss(a, t0 + s + 0.1, 0.1, 0.14, out, [['bandpass', 900, 2]]); }
  }, true),
  police: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.police * K.police);
    for (let s = 0.05; s < SIREN_LEN - 0.8; s += 1.6) { bugle(a, t0 + s, hz(62), 0.35, 0.9, out); bugle(a, t0 + s + 0.42, hz(69), 0.35, 0.85, out); }
  }, true),
  // Ambience
  cockcrow: V(1.2, (a, t0, d) => cockcrow(a, t0, 1, amb(a, d, K.cockcrow))),
  coyote: V(2.2, (a, t0, d) => { const out = amb(a, d, K.coyote); fiddle(a, t0, 74, 0.9, 0.7, out, { slide: 0.22 }); fiddle(a, t0 + 0.9, 69, 0.8, 0.5, out, { slide: 0.18 }); }),
  windmill: V(2.0, (a, t0, d) => { const r = rng(d.seed || 7); const out = amb(a, d, K.windmill); creak(a, t0, 1.4, 0.05, out, r, { f: 340, rate: [8, 5] }); hiss(a, t0, 1.6, 0.04, out, [['bandpass', 900, 1.2]]); }),
  smith: V(1.4, (a, t0, d) => { const out = amb(a, d, K.smith); anvil(a, t0 + 0.05, 1, out); anvil(a, t0 + 0.38, 0.75, out); }),
  cart: V(2.6, (a, t0, d) => { const r = rng(d.seed || 17); const out = amb(a, d, K.cart); noise(a, t0, 2.4).connect(chain(a, strike(a, out, t0, 0.12, 2.4, 0.2), [['bandpass', 260, 1.6], ['lowpass', 620, 0.7]])); for (let i = 0; i < 7; i++) hoof(a, t0 + i * 0.34 + r() * 0.03, 0.65, out); creak(a, t0 + 0.5, 0.6, 0.05, out, r, { f: 360, rate: [18, 12] }); }),
  frogs: V(2.4, (a, t0, d) => { const r = rng(d.seed || 23); const out = amb(a, d, K.frogs); for (let i = 0; i < 6; i++) { const s = t0 + i * 0.35 + r() * 0.1; osc(a, 'square', 180 + r() * 80, s, s + 0.08, chain(a, strike(a, out, s, 0.06, 0.06), [['bandpass', 500, 2]])); } hiss(a, t0, 2.2, 0.05, out, [['bandpass', 700, 0.8], ['lowpass', 1200, 0.7]]); }),
};

const VOICES = { western: WESTERN };
export { VOICES, K };
