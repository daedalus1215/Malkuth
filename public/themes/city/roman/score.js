// Roman's band (R59): Morning in the Forum (day: kithara and aulos over tympanum and cymbals, Dorian on E, 100 bpm)
// and Lamps on the Palatine (night: solo kithara with syrinx between phrases, Hypolydian on F, 60 bpm), synthesised on
// Roman's instruments, written for the theme.
import { kithara, aulos, tympanum, cymbal, crotalum, hydraulis } from './instruments.js';

const shift = (list, semis) => list.map(([beat, midi, dur, voice, vel]) => [beat, midi == null ? null : midi + semis, dur, voice, vel]);

// Morning in the Forum: E Dorian: E F# G A B C# D
const DAY = {
  id: 'morning', when: 'day', bpm: 100, beats: 16,
  ev: [
    // kithara arpeggio across the four bars
    ...[[0, [52, 59, 64, 59]], [4, [55, 62, 67, 62]], [8, [50, 57, 62, 57]], [12, [57, 64, 69, 64]]].flatMap(([b, chord]) =>
      chord.flatMap((m, i) => [0, 1, 2].map((k) => [b + k * 0.5 + i * 0.125, m, 0.42, 'kithara', k ? 0.55 : 0.85]))),
    ...shift([
      [0, 64, 0.5, 'aulos'], [0.5, 66, 0.5, 'aulos'], [1, 67, 1, 'aulos'], [2, 69, 0.5, 'aulos'], [2.5, 67, 0.5, 'aulos'], [3, 66, 0.5, 'aulos'], [3.5, 64, 0.5, 'aulos'],
      [4, 67, 0.5, 'aulos'], [4.5, 69, 0.5, 'aulos'], [5, 71, 1, 'aulos'], [6, 69, 0.5, 'aulos'], [6.5, 67, 0.5, 'aulos'], [7, 66, 1, 'aulos'],
      [8, 62, 0.5, 'aulos'], [8.5, 64, 0.5, 'aulos'], [9, 66, 1, 'aulos'], [10, 67, 0.5, 'aulos'], [10.5, 69, 0.5, 'aulos'], [11, 66, 1, 'aulos'],
      [12, 69, 0.5, 'aulos'], [12.5, 67, 0.5, 'aulos'], [13, 66, 0.5, 'aulos'], [13.5, 64, 0.5, 'aulos'], [14, 62, 1, 'aulos'], [15, 64, 0.5, 'aulos'], [15.5, 66, 0.5, 'aulos'],
    ], 0),
    // tympanum and cymbals
    ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].flatMap((b) => [
      [b, b % 4 === 0 ? 1 : 0.55, 0.16, 'tympanum', 1],
      ...(b % 2 === 0 ? [[b + 0.5, 0.32, 0.2, 'crotalum', 0.8]] : []),
      ...(b % 4 === 0 ? [[b, 0.8, 0.9, 'cymbal', 0.45]] : []),
      ...(b % 4 === 2 ? [[b + 0.5, 0.5, 0.6, 'bell', 0.25]] : []),
    ]),
  ],
};

// Lamps on the Palatine: F Hypolydian: F G A B C D
const NIGHT = {
  id: 'lamps', when: 'night', bpm: 60, beats: 16,
  ev: [
    ...[[0, [41, 53, 60, 57]], [4, [48, 55, 64, 60]], [8, [46, 53, 62, 58]], [12, [53, 57, 65, 60]]].flatMap(([b, chord]) =>
      chord.flatMap((m, i) => [0, 1, 2].map((k) => [b + k * 0.75 + i * 0.15, m, 1.2, 'kithara', i === 0 ? 0.65 : 0.46]))),
    // syrinx (a soft aulos) between the kithara phrases
    ...[2, 6, 10, 14].flatMap((b) => [
      [b, 77, 0.5, 'syrinx', 0.55], [b + 0.5, 79, 0.5, 'syrinx', 0.55], [b + 1, 81, 0.75, 'syrinx', 0.5],
    ]),
  ],
};
const TUNES = { day: DAY, night: NIGHT };
const FLAT = (t) => t.ev.slice().sort((a, b) => a[0] - b[0]);

/**
 * Roman's music (the app's theme.score): plays the hour's tune into audio (via out). order(): 'turn' or 'hour'. Returns
 * what stops it.
 */
function score(audio, out, { order = () => 'turn', dark = () => false } = {}) {
  const master = audio.createGain();
  master.gain.value = 0;
  master.connect(out);
  const live = [];
  const a = new Proxy(audio, {
    get(ctx, k) {
      if (k === 'createOscillator' || k === 'createBufferSource') {
        return () => {
          const s = ctx[k]();
          const stop = s.stop.bind(s);
          s.stop = (when) => { live.push({ stop, end: when }); stop(when); };
          return s;
        };
      }
      const v = ctx[k];
      return typeof v === 'function' ? v.bind(ctx) : v;
    },
  });
  let tune = TUNES[dark() ? 'night' : 'day'];
  let ev = FLAT(tune);
  let spb = 60 / tune.bpm;
  let t0 = a.currentTime + 0.2;
  let i = 0;
  let bars = 0;
  const AHEAD = 3;
  const step = () => {
    const now = a.currentTime;
    for (let j = live.length - 1; j >= 0; j--) if (live[j].end <= now) live.splice(j, 1);
    for (;;) {
      if (i >= ev.length) {
        const next = t0 + tune.beats * spb + 2.5;
        if (next > now + AHEAD) return;
        if (order() === 'turn') tune = tune === DAY ? NIGHT : DAY;
        else tune = TUNES[dark() ? 'night' : 'day'];
        ev = FLAT(tune);
        spb = 60 / tune.bpm;
        t0 = next;
        i = 0;
        bars = 0;
      }
      const [beat, midi, dur, voice, vel] = ev[i];
      const at = t0 + beat * spb;
      if (at > now + AHEAD) return;
      if (at < now + 0.02) { t0 += now + 0.08 - at; continue; }
      const bus = master;
      if (voice === 'kithara') kithara(a, at, midi, vel, bus, { dur: Math.max(0.7, dur * spb * 2) });
      else if (voice === 'aulos') aulos(a, at, midi, dur * spb, vel, bus);
      else if (voice === 'syrinx') aulos(a, at, midi, dur * spb, vel * 0.55, bus, { vib: false });
      else if (voice === 'tympanum') tympanum(a, at, vel, bus);
      else if (voice === 'cymbal') cymbal(a, at, vel, bus, 1.4);
      else if (voice === 'crotalum') crotalum(a, at, vel, bus);
      else if (voice === 'bell') { import('./instruments.js').then((m) => m.bell(a, at, 1320, vel * 0.5, bus, 1.2)); }
      else if (voice === 'hydraulis') hydraulis(a, at, midi, dur * spb, vel, bus);
      i++;
    }
  };
  step();
  const timer = setInterval(step, 350);
  master.gain.setValueAtTime(0, a.currentTime);
  master.gain.linearRampToValueAtTime(0.32, a.currentTime + 0.4);
  return () => {
    clearInterval(timer);
    const now = a.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + 0.15);
    for (const l of live) if (l.end > now + 0.2) try { l.stop(now + 0.2); } catch { /* already stopped */ }
    live.length = 0;
    setTimeout(() => { try { master.disconnect(); } catch { /* gone */ } }, 400)?.unref?.();
  };
}

export { TUNES, score };
