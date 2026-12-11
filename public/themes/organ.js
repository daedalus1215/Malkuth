// The park's band organ (PARK.md: Music): its own tunes, two waltzes and a galop, played in turn while the music's on,
// on pipes, a bass, a glockenspiel and drums made here with Web Audio, as the park's other sounds are. Nothing is
// recorded and nothing is borrowed: the tunes are written for the park.

// ---------- the tunes ----------
// A section is its bars, '|' between them. A bar is its chord, a colon, then its melody: each note a pitch (C4 is
// middle C) and its length in beats after a slash (a beat if left out), r for a rest. A chord can name its bass (C/G).
export const TUNES = [
  {
    name: 'The Carousel', // a waltz in C, its middle in A minor
    beats: 3, bpm: 156, style: 'waltz',
    form: ['intro', 'A', 'A2', 'B', 'A3', 'tag'],
    sections: {
      intro: 'C: r/3 | C: r/3 | G7: r/3 | G7: G4 C5 D5',
      A: `C: E5/2 D#5 | C: E5/2 G5 | C: C6/2 B5 | C: A5 G5/2 | G7: D5/2 C#5 | G7: D5/2 F5 | G7: B5/2 A5 | G7: G5/2 F5 |
          C: E5/2 D#5 | C: E5/2 G5 | C7: C6/2 Bb5 | F: A5/3 | Fm: Ab5/2 G5 | C/G: G5/2 E5 | G7: F5 E5 D5 | C: C5/2 D5`,
      B: `Am: A5 B5 C6 | Am: E5/3 | Dm: D5 E5 F5 | Dm: A4/3 | G7: G4 B4 D5 | G7: F5/2 E5 | C: C5 E5 G5 | E7: G#5/3 |
          Am: A5 B5 C6 | Am: E5/3 | Dm: D5 E5 F5 | Dm: A5/3 | G7: G5/2 F5 | C: E5/2 G5 | D7: F#5/2 A5 | G7: G5 F5 D5`,
      tag: 'G7: G4 B4 D5 | C: C5/2 r',
    },
  },
  {
    name: 'The Helter-Skelter Galop', // a galop in F, its trio in B flat
    beats: 2, bpm: 120, style: 'galop',
    form: ['intro', 'A', 'A2', 'B', 'B2', 'A3', 'tag'],
    sections: {
      intro: 'F: r/2 | F: r/2 | C7: r/2 | C7: r/1 C5/.5 E5/.5',
      A: `F: C5/.5 F5/.5 A5/.5 F5/.5 | F: C6 A5 | C7: Bb5/.5 A5/.5 G5/.5 E5/.5 | C7: C5 r |
          C7: G4/.5 C5/.5 E5/.5 C5/.5 | C7: Bb5 G5 | F: A5/.5 G5/.5 F5/.5 E5/.5 | F: F5 r |
          F: C5/.5 F5/.5 A5/.5 F5/.5 | F: C6 A5 | Bb: D6/.5 C6/.5 Bb5/.5 A5/.5 | Bb: F5 D5 |
          F/C: C6/.5 A5/.5 F5/.5 A5/.5 | C7: G5/.5 E5/.5 C5/.5 E5/.5 | C7: E5/.5 G5/.5 Bb5/.5 G5/.5 | F: F5 C5/.5 E5/.5`,
      B: `Bb: D5 F5 | Bb: Bb5/2 | Eb: G5 Bb5 | Eb: G5/2 | F7: F5 A5 | F7: C6 A5 | Bb: Bb5 F5 | Bb: D5/2 |
          Bb: D5 F5 | Bb: Bb5/2 | Eb: G5 Bb5 | Eb: Eb6/2 | Bb/F: D6 Bb5 | F7: C6/.5 Bb5/.5 A5/.5 F5/.5 | F7: G5 A5 | Bb: Bb5/2`,
      tag: 'C7: G5/.5 E5/.5 C5/.5 E5/.5 | F: F5 r',
    },
  },
  {
    name: 'Lanterns on the Lake', // a slower waltz in G, its middle in E minor
    beats: 3, bpm: 138, style: 'waltz', voice: 'flute',
    form: ['intro', 'A', 'A2', 'B', 'A3', 'tag'],
    sections: {
      intro: 'G: r/3 | G: r/3 | D7: r/3 | D7: r/2 A4',
      A: `G: B4/2 C5 | G: D5/3 | G: G5/2 F#5 | G: E5 D5/2 | D7: C5/2 B4 | D7: A4/3 | D7: F#5/2 E5 | D7: D5/2 A4 |
          G: B4/2 C5 | G: D5/3 | G7: G5/2 F5 | C: E5/3 | G/D: D5 G5 B5 | D7: A5/2 F#5 | D7: C5 B4 A4 | G: G4/2 A4`,
      B: `Em: G5/2 F#5 | Em: E5/3 | Am: C6/2 B5 | Am: A5/3 | D7: A5/2 F#5 | D7: D5/3 | G: B4 D5 G5 | B7: F#5/2 D#5 |
          Em: G5/2 F#5 | Em: E5/3 | Am: C6/2 B5 | Am: A5/3 | D7: F#5 A5 C6 | G: B5/3 | D7: A5/2 F#5 | D7: E5 D5 C5`,
      tag: 'D7: C5 B4 A4 | G: G4/2 r',
    },
  },
];

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** A note's name (C4 is middle C, 60) as its MIDI number. */
export function midi(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const pc = (name) => (LETTER[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12;

const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8] };
/** A chord's name (C, Am, G7, F/C...) as its root, its notes and its bass, each a pitch class (C 0 to B 11). */
export function chord(name) {
  const m = /^([A-G][#b]?)(maj7|m7|dim7|dim|aug|m|7|6)?(?:\/([A-G][#b]?))?$/.exec(name);
  if (!m) throw new Error(`not a chord: ${name}`);
  const root = pc(m[1]);
  return { name, root, tones: QUALITY[m[2] || ''].map((i) => (root + i) % 12), bass: m[3] ? pc(m[3]) : root };
}

/** A section's text as its bars: each { chord, notes: [{ midi (null: a rest), at, dur }] }, at and dur in beats. */
export function bars(text, beats) {
  return text.split('|').map((s) => s.trim()).map((bar) => {
    const [c, tune = ''] = bar.split(':');
    const notes = [];
    let at = 0;
    for (const tok of tune.trim().split(/\s+/).filter(Boolean)) {
      const [n, d = '1'] = tok.split('/');
      const dur = Number(d);
      notes.push({ midi: n === 'r' ? null : midi(n), at, dur });
      at += dur;
    }
    if (Math.abs(at - beats) > 1e-9) throw new Error(`a bar of ${at} beats, not ${beats}: ${bar}`);
    return { chord: chord(c.trim()), notes };
  });
}

// ---------- the arrangement ----------
// What each section has on top of the tune: the melody on the organ's trumpets (or its flutes), the piccolo an octave
// up with it, and the glockenspiel on the first note of each bar (all its notes: 'all').
const DRESS = {
  intro: {}, tag: {},
  A: {}, A2: { piccolo: true }, A3: { piccolo: true, glock: true },
  B: { glock: true }, B2: { glock: 'all' },
};
// the bass in E2 to D#3 and the chords' notes in G3 to F#4, wherever the tune is
const inBass = (p) => 40 + ((p - 4 + 12) % 12);
const inChord = (p) => 55 + ((p - 7 + 12) % 12);

/**
 * A tune as what the organ plays: events { at, dur (both in beats), voice, midi (a chord's: its notes), vel, and
 * piccolo: the melody doubled an octave up } in order of at, and its length in beats. A waltz goes bass, chord,
 * chord (the bass the root, then the fifth when the chord holds into the next bar), a galop bass and chord on each
 * half of the beat; under them the bass drum, and the snare on the galop's offbeats; a roll into the tune, a cymbal
 * at the top of each part and over its last chord.
 */
export function arrange(tune) {
  const ev = [];
  const add = (at, dur, voice, midiNo, vel, more) => ev.push({ at, dur, voice, midi: midiNo, vel, ...more });
  const B = tune.beats;
  let at = 0;
  let last = null;
  let n = 0;
  for (const part of tune.form) {
    const base = part.replace(/\d$/, '');
    const dress = DRESS[part] || {};
    const list = bars(tune.sections[base], B);
    list.forEach((bar, i) => {
      const t = at + i * B;
      const c = bar.chord;
      const same = last === c.name;
      n = same ? n + 1 : 0;
      last = c.name;
      // the bass: its root, then its fifth when it holds into the next bar (a slash chord's bass stays put)
      const fifth = (c.root + 7) % 12;
      const low = inBass(c.bass !== c.root || n % 2 === 0 ? c.bass : fifth);
      // the chord, thinned to three (a seventh's root is the bass's)
      const tones = (c.tones.length > 3 ? c.tones.slice(1) : c.tones).map(inChord);
      const end = part === 'tag' && i === list.length - 1;
      if (end) { // the last chord: struck, held, the cymbal over it
        const hold = bar.notes[0]?.dur || 1; // (as long as the tune's last note)
        add(t, hold, 'bass', inBass(c.bass), 0.9);
        add(t, hold, 'chord', tones, 0.7);
        add(t, 2.5, 'cymbal', null, 0.6);
        add(t, 0.5, 'kick', null, 1);
      } else if (tune.style === 'waltz') {
        add(t, 0.9, 'bass', low, 0.9);
        for (const b of [1, 2]) add(t + b, 0.42, 'chord', tones, 0.55);
        add(t, 0.5, 'kick', null, 0.7);
        for (const b of [1, 2]) add(t + b, 0.2, 'hat', null, 0.35);
      } else {
        for (const b of [0, 1]) {
          add(t + b, 0.45, 'bass', inBass(b ? fifth : c.bass), 0.9);
          add(t + b + 0.5, 0.3, 'chord', tones, 0.5);
          add(t + b, 0.4, 'kick', null, 0.75);
          add(t + b + 0.5, 0.2, 'snare', null, 0.3);
        }
      }
      // a roll on the snare into the tune's first bar, and the cymbal at the top of each part after the intro
      if (part === 'intro' && i === list.length - 1) {
        for (let k = 0; k < B * 4; k++) add(t + k / 4, 0.2, 'snare', null, 0.15 + 0.4 * (k / (B * 4)));
      }
      if (i === 0 && part !== 'intro' && part !== 'tag') add(t, 2, 'cymbal', null, 0.35);
      for (const note of bar.notes) {
        if (note.midi == null) continue;
        const nt = t + note.at;
        const lead = tune.voice || 'trumpet';
        add(nt, note.dur, lead, note.midi, 1, dress.piccolo ? { piccolo: true } : null);
        if (dress.glock === 'all' || (dress.glock && note.at === 0)) add(nt, 1, 'glock', note.midi + 12, 0.6);
      }
    });
    at += list.length * B;
  }
  ev.sort((a, b) => a.at - b.at);
  return { events: ev, length: at };
}

// ---------- the organ ----------
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const RIGS = new WeakMap(); // (each audio context's waves and noise, made once)

/** A wave of these harmonics' strengths (the first the fundamental), its loudest at 1 (or, raw, as they're given). */
function wave(audio, harmonics, raw = false) {
  const imag = new Float32Array([0, ...harmonics]);
  return audio.createPeriodicWave(new Float32Array(imag.length), imag, { disableNormalization: raw });
}
function stuff(audio) {
  let s = RIGS.get(audio);
  if (s) return s;
  const buf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  s = {
    noise: buf,
    trumpet: wave(audio, Array.from({ length: 16 }, (_, i) => 1 / (i + 1) ** 1.15)), // a reed pipe: bright, brassy
    flute: wave(audio, [1, 0.42, 0.2, 0.08, 0.04]), // a flue pipe: round
    piccolo: wave(audio, [0.4, 0.1, 0.025], true), // (an octave over the melody, under it)
    chord: wave(audio, [1, 0.5, 0.25, 0.12, 0.06]),
    bass: wave(audio, [1, 0.85, 0.6, 0.42, 0.28, 0.17, 0.1, 0.05]), // a bass pipe: enough over the fundamental for a laptop to hear
  };
  RIGS.set(audio, s);
  return s;
}

// each voice's level, and the whole organ's: it plays at about −16 LUFS
const LEVEL = { trumpet: 0.16, flute: 0.18, glock: 0.32, chord: 0.16, bass: 0.27, kick: 0.18, snare: 0.3, hat: 0.06, cymbal: 0.06 };
const MIX = 0.42;

/**
 * The organ, in audio, sending to out: a bus for each voice (the melody's with the organ's tremolo; the drums'
 * through their filters), mixed with a few echoes, as across a park, and a compressor that keeps its peaks in.
 */
export function rig(audio, out) {
  const s = stuff(audio);
  const master = audio.createGain();
  master.connect(out);
  const comp = audio.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 6;
  comp.ratio.value = 4;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  comp.connect(master);
  const mix = audio.createGain();
  mix.gain.value = MIX;
  mix.connect(comp);
  // the air round it: a few short echoes, each fed back into itself and dulled as it goes (a convolver's reverb
  // costs twice what the whole organ does)
  const wet = audio.createGain();
  wet.gain.value = 0.18;
  wet.connect(comp);
  for (const [secs, back] of [[0.031, 0.5], [0.043, 0.46], [0.053, 0.42], [0.067, 0.38]]) {
    const dl = audio.createDelay(0.1);
    dl.delayTime.value = secs;
    const dull = audio.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 2200;
    const fb = audio.createGain();
    fb.gain.value = back;
    mix.connect(dl);
    dl.connect(dull).connect(fb).connect(dl);
    dull.connect(wet);
  }
  const bus = (filter) => {
    const g = audio.createGain();
    if (filter) g.connect(filter).connect(mix); else g.connect(mix);
    return g;
  };
  const filt = (type, f, q = 0.7) => {
    const b = audio.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    return b;
  };
  const melody = bus(filt('lowpass', 3600));
  // the tremolo: the melody's level wavering, six times a second
  const lfo = audio.createOscillator();
  const depth = audio.createGain();
  lfo.frequency.value = 6;
  depth.gain.value = 0.12;
  lfo.connect(depth).connect(melody.gain);
  lfo.start();
  const buses = {
    melody,
    chord: bus(filt('lowpass', 2400)),
    bass: bus(filt('lowpass', 1400)),
    glock: bus(),
    kick: bus(),
    snare: bus(filt('bandpass', 1900, 0.8)),
    hat: bus(filt('highpass', 7000)),
    cymbal: bus(filt('highpass', 5000)),
  };
  return { audio, s, master, buses, lfo };
}

/** Plays one event of an arrangement at its time (t0 + at beats, at spb seconds a beat); returns its sources. */
export function play(r, e, t0, spb) {
  const { audio, s, buses } = r;
  const t = t0 + e.at * spb;
  const vel = e.vel * LEVEL[e.voice];
  const srcs = [];
  const env = (dest, attack, hold, release) => {
    const g = audio.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + attack);
    g.gain.setValueAtTime(vel, t + Math.max(attack, hold));
    g.gain.linearRampToValueAtTime(0, t + Math.max(attack, hold) + release);
    g.connect(dest);
    return g;
  };
  const decay = (dest, peak, secs) => { // struck: loudest at once, dying away
    const g = audio.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    g.connect(dest);
    return g;
  };
  const source = (src, dest, end, offset) => {
    src.connect(dest);
    src.start(t, offset);
    src.stop(end);
    srcs.push(src);
    return src;
  };
  const osc = (dest, form, f, end, detune = 0) => {
    const o = audio.createOscillator();
    if (typeof form === 'string') o.type = form; else o.setPeriodicWave(form);
    o.frequency.value = f;
    o.detune.value = detune;
    return source(o, dest, end);
  };
  const hit = (dest, secs) => { // a burst of the noise, dying away
    const src = audio.createBufferSource();
    src.buffer = s.noise;
    return source(src, decay(dest, vel, secs), t + secs + 0.02, Math.random() * 0.5);
  };
  const hold = e.dur * spb;
  switch (e.voice) {
    case 'trumpet': case 'flute': { // pipes: speaking quickly, held, stopping short; two ranks a touch apart
      const g = env(buses.melody, 0.018, hold * 0.92, 0.05);
      const end = t + hold + 0.07;
      osc(g, s[e.voice], hz(e.midi), end, -4);
      osc(g, s[e.voice], hz(e.midi), end, 4);
      if (e.piccolo) osc(g, s.piccolo, hz(e.midi + 12), end);
      break;
    }
    case 'chord': {
      const g = env(buses.chord, 0.012, hold, 0.05);
      for (const m of e.midi) osc(g, s.chord, hz(m), t + hold + 0.08);
      break;
    }
    case 'bass':
      osc(env(buses.bass, 0.015, hold * 0.85, 0.08), s.bass, hz(e.midi), t + hold + 0.1);
      break;
    case 'glock': // a struck bar: its note and the bar's own overtone over it, ringing away
      osc(decay(buses.glock, vel, 1.2), 'sine', hz(e.midi), t + 1.25);
      osc(decay(buses.glock, vel * 0.35, 0.3), 'sine', hz(e.midi) * 2.76, t + 0.32);
      break;
    case 'kick': { // a low thud, its pitch falling
      const o = osc(decay(buses.kick, vel, 0.35), 'sine', 120, t + 0.37);
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      break;
    }
    case 'snare': hit(buses.snare, 0.13); break;
    case 'hat': hit(buses.hat, 0.05); break;
    case 'cymbal': hit(buses.cymbal, 1.6); break;
    default: break;
  }
  // (a note's nodes aren't taken out of the organ when it ends: they're let go and collected, at no cost measured,
  // where disconnecting them as the audio runs clicked)
  return srcs;
}

// ---------- in turn ----------
const AHEAD = 4; // seconds laid down ahead of what's playing (a hidden tab's timers can run a second late)
const BETWEEN = 2.5; // seconds between one tune and the next
let NEXT = 0; // the tune to play next (music turned off and on again goes on to the next)

/**
 * The park's music (the app's theme.score): its tunes in turn, from now, into out. Returns what stops it. It lays a
 * few seconds down at a time, so turning it off stops it at once, and a page that stalls only pauses it.
 */
export function score(audio, out) {
  const r = rig(audio, out);
  let tune = NEXT;
  NEXT = (NEXT + 1) % TUNES.length;
  let plan = arrange(TUNES[tune]);
  let spb = 60 / TUNES[tune].bpm;
  let t0 = audio.currentTime + 0.2;
  let i = 0;
  let live = [];
  const step = () => {
    const now = audio.currentTime;
    live = live.filter((x) => x.end > now);
    for (;;) {
      if (i >= plan.events.length) { // the tune's done: the next one, after a breath
        const next = t0 + plan.length * spb + BETWEEN;
        if (next > now + AHEAD) return;
        tune = (tune + 1) % TUNES.length;
        NEXT = (tune + 1) % TUNES.length;
        plan = arrange(TUNES[tune]);
        spb = 60 / TUNES[tune].bpm;
        t0 = next;
        i = 0;
      }
      const e = plan.events[i];
      const at = t0 + e.at * spb;
      if (at > now + AHEAD) return;
      if (at < now + 0.02) { t0 += now + 0.1 - at; continue; } // fallen behind (the page stalled): pick up from here
      for (const src of play(r, e, t0, spb)) live.push({ src, end: at + e.dur * spb + 2 });
      i++;
    }
  };
  step();
  const timer = setInterval(step, 400);
  // fade in over a moment
  r.master.gain.setValueAtTime(0, audio.currentTime);
  r.master.gain.linearRampToValueAtTime(1, audio.currentTime + 0.3);
  return () => {
    clearInterval(timer);
    const now = audio.currentTime;
    r.master.gain.cancelScheduledValues(now);
    r.master.gain.setValueAtTime(r.master.gain.value, now);
    r.master.gain.linearRampToValueAtTime(0, now + 0.15);
    for (const { src } of live) try { src.stop(now + 0.2); } catch { /* already stopped */ }
    r.lfo.stop(now + 0.2);
    setTimeout(() => r.master.disconnect(), 400);
  };
}

/** Every tune, one after another, as the scheduler would play them: for a render (tools) or a test. */
export function perform(r, tunes = TUNES, t0 = 0) {
  let t = t0;
  for (const tune of tunes) {
    const plan = arrange(tune);
    const spb = 60 / tune.bpm;
    for (const e of plan.events) play(r, e, t, spb);
    t += plan.length * spb + BETWEEN;
  }
  return t;
}
