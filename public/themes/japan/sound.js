// Japan's sounds (docs/specs/japan-theme.md §5.7), every one synthesized in the browser, with City's loudness and its
// "not too soon again" spacing (Town flow's cue queue). No build sound, the celebrations silent, no voices but
// Sengoku's kachidoki. Each era's eight cues, and its Ambience: placed and panned on the map, under the bus cue,
// waiting out a status chime or a responder (Town flow's ambience.js).
import { note, noise, filter, place, LOUD, SIREN_LEN } from '../city/js/sound.js';

const V = (len, play, hush = false) => ({ len, play, hush });
/** A struck bell at f Hz: its partials, its long tail (k: how loud). */
function bell(audio, t0, f, len, k, out) {
  for (const [m, g] of [[1, 1], [2.76, 0.4], [5.4, 0.2], [0.5, 0.5]]) note(audio, { f: f * m, st: t0, len: len * (m > 1 ? 0.6 : 1), g: 0.06 * k * g, out });
}
/** A wooden clack (hyōshigi, clappers, geta) at t0. */
function clack(audio, t0, k, out, f = 1800) {
  const src = noise(audio, t0, 0.06);
  const v = audio.createGain();
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.25 * k, t0 + 0.003);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
  src.connect(filter(audio, 'bandpass', f, 6, v));
  v.connect(out);
}
/** A drum thud (taiko, tsuzumi) at f Hz, falling. */
function drum(audio, t0, f, len, k, out) {
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.frequency.setValueAtTime(f, t0);
  o.frequency.exponentialRampToValueAtTime(f * 0.55, t0 + len);
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.18 * k, t0 + 0.006);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(v).connect(out);
  o.start(t0);
  o.stop(t0 + len + 0.05);
}
/** A plucked string (shamisen) at f Hz. */
const pluck = (audio, t0, f, k, out) => note(audio, { f, type: 'sawtooth', st: t0, len: 0.4, g: 0.05 * k, h: 0.3, out });
/** A held, falling horn (the conch) from f Hz. */
function conch(audio, t0, f, len, k, out) {
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t0);
  o.frequency.linearRampToValueAtTime(f * 0.8, t0 + len);
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.05 * k, t0 + 0.08);
  v.gain.linearRampToValueAtTime(0.0001, t0 + len);
  o.connect(filter(audio, 'lowpass', 900, 1, v));
  v.connect(out);
  o.start(t0);
  o.stop(t0 + len + 0.05);
}
/** A crowd's roar (noise, low), len long. */
function crowd(audio, t0, len, k, out, f = 700) {
  const src = noise(audio, t0, len);
  const v = audio.createGain();
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.12 * k, t0 + 0.4);
  v.gain.linearRampToValueAtTime(0.0001, t0 + len);
  src.connect(filter(audio, 'bandpass', f, 0.8, v));
  v.connect(out);
}
/** The Edo count rung at the hour now: 9 at noon and midnight, then 8, 7, 6, 5, 4. */
const edoCount = (h = new Date().getHours()) => [9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4][h % 12];

// ---------- the cues ----------

const EDO = {
  start: V(0.5, (a, t0) => { pluck(a, t0, 293.7, 1, a.destination); pluck(a, t0 + 0.13, 392, 1, a.destination); }, true),
  done: V(2.4, (a, t0) => { bell(a, t0, 1318, 2, 1, a.destination); bell(a, t0 + 0.35, 1046, 2, 0.9, a.destination); }, true),
  blocked: V(0.4, (a, t0) => { for (const i of [0, 1]) for (const j of [0, 1, 2]) note(a, { f: 3500 + j * 400, st: t0 + i * 0.16 + j * 0.02, len: 0.12, g: 0.025 }); }, true),
  error: V(0.6, (a, t0) => { drum(a, t0, 92, 0.4, 1, a.destination); drum(a, t0 + 0.22, 86, 0.4, 0.9, a.destination); }, true),
  bus: V(1, (a, t0, d) => { const out = place(a, d, LOUD.bus); drum(a, t0, 140, 0.15, 1, out); clack(a, t0 + 0.4, 0.8, out, 900); clack(a, t0 + 0.7, 1, out); }),
  cheer: V(3, (a, t0, d) => { const out = place(a, d, LOUD.cheer); crowd(a, t0 + 0.15, 2.6, 1, out, 500); for (let i = 0; i < 10; i++) drum(a, t0 + 0.2 + i * 0.12, 110, 0.15, 0.6, out); }),
  fire: V(SIREN_LEN, (a, t0, d) => { const out = place(a, d, LOUD.fire); for (let i = 0; i < 12; i++) bell(a, t0 + i * 0.21, 1500, 0.25, 0.8, out); }, true),
  police: V(SIREN_LEN, (a, t0, d) => { const out = place(a, d, LOUD.police); for (const s of [0, 1.1]) { clack(a, t0 + s, 1, out); clack(a, t0 + s + 0.14, 1, out); } }, true),
  // Ambience
  bell: V(14, (a, t0, d) => { // (the time bell: three warning strokes, then the count)
    const out = place(a, d, LOUD.bus * (d.level ?? 0.5));
    for (let i = 0; i < 3; i++) bell(a, t0 + i * 1.6, 110, 4, 1.4, out);
    for (let i = 0; i < edoCount(); i++) bell(a, t0 + 6 + i * 1.1, 110, 3, 1.4, out);
  }),
  watch: V(1.2, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); for (let i = 0; i < 4; i++) note(a, { f: 2200 + i * 90, st: t0 + i * 0.07, len: 0.5, g: 0.02, out }); clack(a, t0 + 0.6, 0.6, out, 700); }),
  geta: V(1, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); for (let i = 0; i < 6; i++) clack(a, t0 + i * 0.16, 0.5, out, 1200); }),
  peddler: V(1, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); drum(a, t0, 300, 0.2, 0.3, out); clack(a, t0 + 0.3, 0.6, out, 1500); }),
  windchime: V(2, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); for (let i = 0; i < 3; i++) note(a, { f: 2637 + i * 220, st: t0 + i * 0.4, len: 1.2, g: 0.025, out }); }),
  oar: V(2, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); drum(a, t0, 200, 0.3, 0.3, out); crowd(a, t0 + 0.2, 1.4, 0.5, out, 350); }),
};
const SENGOKU = {
  start: V(0.5, (a, t0) => { drum(a, t0, 220, 0.18, 1, a.destination); drum(a, t0 + 0.14, 300, 0.18, 1, a.destination); }, true),
  done: V(3, (a, t0) => bell(a, t0, 98, 3, 1.4, a.destination), true),
  blocked: V(0.4, (a, t0) => { clack(a, t0, 0.7, a.destination); clack(a, t0 + 0.18, 0.7, a.destination); }, true),
  error: V(0.8, (a, t0) => conch(a, t0, 330, 0.7, 1, a.destination), true),
  bus: EDO.bus, // (the kago set down: the same)
  cheer: V(3.2, (a, t0, d) => { // (the kachidoki: "ei, ei, oh!" three times, a drum under it)
    const out = place(a, d, LOUD.cheer);
    for (let i = 0; i < 3; i++) { const s = t0 + 0.15 + i * 1; crowd(a, s, 0.25, 1, out, 600); crowd(a, s + 0.3, 0.25, 1, out, 600); crowd(a, s + 0.6, 0.35, 1.2, out, 450); drum(a, s, 90, 0.3, 1, out); }
  }),
  fire: V(SIREN_LEN, (a, t0, d) => { const out = place(a, d, LOUD.fire); for (let i = 0; i < 8; i++) drum(a, t0 + i * 0.3, i % 2 ? 120 : 90, 0.25, 1, out); conch(a, t0 + 1.2, 300, 1.2, 0.8, out); }, true),
  police: V(SIREN_LEN, (a, t0, d) => { const out = place(a, d, LOUD.police); for (let i = 0; i < 10; i++) drum(a, t0 + i * 0.22 + (i % 2) * 0.07, 180, 0.08, 0.6, out); }, true),
  // Ambience
  bell: V(8, (a, t0, d) => bell(a, t0, 82, 7, 1.6, place(a, d, LOUD.bus * (d.level ?? 0.5)))),
  packbells: V(1.5, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); for (let i = 0; i < 6; i++) note(a, { f: 1800 + (i % 2) * 260, st: t0 + i * 0.22, len: 0.3, g: 0.02, out }); }),
  volley: V(2, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5) * 0.6); for (let i = 0; i < 5; i++) crowd(a, t0 + i * 0.05, 0.3, 1.5, out, 300); drum(a, t0 + 0.8, 90, 0.4, 0.6, out); }),
  gates: V(1.5, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5)); drum(a, t0, 70, 0.5, 0.8, out); clack(a, t0 + 0.5, 0.8, out, 600); }),
  crackle: V(2, (a, t0, d) => { const out = place(a, d, LOUD.bus * (d.level ?? 0.5) * 0.7); for (let i = 0; i < 8; i++) clack(a, t0 + i * 0.17 + (i * 0.37) % 0.1, 0.3, out, 2600); }),
};
const VOICES = { edo: EDO, sengoku: SENGOKU };

export { VOICES, edoCount };
