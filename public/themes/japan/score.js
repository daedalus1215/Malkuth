// Japan's band (docs/specs/japan-theme.md §5.8): the score's tunes (tunes.js) as they're read, arranged and played on
// Japan's instruments (instruments.js), each on its own bus with its body and level, a hall made of delays (a
// convolver cost more than the whole band) and a compressor; and the scheduler that plays an era's tunes, the app's
// theme.score, as the park's band organ is.
import { TUNES } from './tunes.js';
import { hz, amp, body, pluckString, blow, taiko, shime, tsuzumi, kane, horagai, brass, clarinet, violin, snare, bassdrum, STR } from './instruments.js';

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(name) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  return 12 * (Number(m[3]) + 1) + LETTER[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const KIND = {
  shamisen: 'string', koto: 'string', biwa: 'string',
  shakuhachi: 'flute', shinobue: 'flute', nohkan: 'flute',
  horagai: 'horn', cornet: 'brass', clarinet: 'reed', violin: 'bow',
  odaiko: 'drum', nagado: 'drum', shime: 'drum', kane: 'drum', tsuzumi: 'drum', snare: 'drum', bassdrum: 'drum',
};
// each drum's letters: what's struck, how hard
const HITS = {
  odaiko: { D: ['don', 1], d: ['don', 0.5], k: ['ka', 0.6] },
  nagado: { M: ['don', 0.9], m: ['don', 0.45], k: ['ka', 0.5] },
  shime: { T: ['ten', 1], t: ['ten', 0.55], k: ['ten', 0.32] },
  kane: { C: ['chan', 1], c: ['chiki', 0.7] },
  tsuzumi: { P: ['pon', 1], p: ['pon', 0.5], T: ['ta', 1], t: ['ta', 0.5] },
  snare: { S: ['tap', 0.9], s: ['tap', 0.48], R: ['roll', 0.85] },
  bassdrum: { B: ['boom', 0.95], b: ['boom', 0.55], C: ['cym', 1] },
};
const dur = (s) => (s == null ? 1 : Number(s));
/**
 * A melodic part's text as its events. Bars between '|'. A note: C4 (middle C), its length in beats after a slash,
 * marks after the name or its length: ~ a long vibrato, ^ come up into it, _ fall off it, ! pushed, > pressed up a
 * semitone (the koto's oshi); X+Y a grace note X into Y. [A B] struck together, {A B} swept (a strum), S the koto
 * swept up its strings (tune.koto), r a rest.
 */
function melodic(text, beats) {
  const out = [];
  text.split('|').forEach((bar, bi) => {
    let at = 0;
    for (const tok of bar.match(/\[[^\]]*\](?:\/[\d.]+)?|\{[^}]*\}(?:\/[\d.]+)?|\S+/g) || []) {
      let m;
      if ((m = /^\[([^\]]+)\](?:\/([\d.]+))?$/.exec(tok))) { out.push({ bar: bi, at, dur: dur(m[2]), notes: m[1].trim().split(/\s+/).map(midi) }); at += dur(m[2]); }
      else if ((m = /^\{([^}]+)\}(?:\/([\d.]+))?$/.exec(tok))) { out.push({ bar: bi, at, dur: dur(m[2]), notes: m[1].trim().split(/\s+/).map(midi), roll: true }); at += dur(m[2]); }
      else if ((m = /^S(?:\/([\d.]+))?$/.exec(tok))) { out.push({ bar: bi, at, dur: dur(m[1]), sweep: true }); at += dur(m[1]); }
      else if ((m = /^r(?:\/([\d.]+))?$/.exec(tok))) at += dur(m[1]);
      else if ((m = /^(?:([A-G][#b]?-?\d)\+)?([A-G][#b]?-?\d)([~^_!>]*)(?:\/([\d.]+))?([~^_!>]*)$/.exec(tok))) {
        const f = m[3] + m[5];
        out.push({ bar: bi, at, dur: dur(m[4]), notes: [midi(m[2])], grace: m[1] ? midi(m[1]) : null, vib: f.includes('~'), scoop: f.includes('^'), fall: f.includes('_'), acc: f.includes('!'), bend: f.includes('>') ? 1 : 0 });
        at += dur(m[4]);
      } else throw new Error(`not a note: ${tok}`);
    }
    if (Math.abs(at - beats) > 1e-9) throw new Error(`a bar of ${at} beats, not ${beats}: ${bar}`);
  });
  return out;
}
/** A drum part's text as its events: a letter a step ('.' nothing), steps a bar, bars between '|'. */
function drummed(text, inst, beats, steps) {
  const out = [];
  text.split('|').map((b) => b.trim()).forEach((bar, bi) => {
    if (bar.length !== steps) throw new Error(`${inst}: a bar of ${bar.length} steps, not ${steps}: ${bar}`);
    [...bar].forEach((c, i) => {
      if (c === '.') return;
      const h = HITS[inst][c];
      if (!h) throw new Error(`${inst}: no ${c}`);
      out.push({ bar: bi, at: (i * beats) / steps, dur: beats / steps, hit: h[0], vel: h[1] });
    });
  });
  return out;
}
const barsIn = (text) => text.split('|').length;

/** A tune as what's played: events { at (beats), dur, inst, ... } in order, and its length in beats. */
function arrange(tune) {
  const ev = [];
  let at = 0;
  for (const name of tune.form) {
    const sec = tune.sections[name];
    if (!sec) throw new Error(`${tune.id}: no section ${name}`);
    const counts = new Set(Object.values(sec).map(barsIn));
    if (counts.size !== 1) throw new Error(`${tune.id} ${name}: its parts are ${[...counts].join(', ')} bars`);
    const n = [...counts][0];
    for (const [inst, text] of Object.entries(sec)) {
      const list = KIND[inst] === 'drum' ? drummed(text, inst, tune.beats, tune.steps) : melodic(text, tune.beats);
      for (const e of list) ev.push({ ...e, inst, at: at + e.bar * tune.beats + e.at });
    }
    at += n * tune.beats;
  }
  ev.sort((x, y) => x.at - y.at);
  return { events: ev, length: at };
}

// each instrument's level in the band, and how much of it goes to the hall
const LEVEL = {
  shinobue: 0.13, nohkan: 0.11, shakuhachi: 0.17, koto: 0.9, shamisen: 0.45, biwa: 0.98, horagai: 0.095,
  cornet: 0.18, clarinet: 0.14, violin: 0.22,
  odaiko: 0.75, nagado: 0.5, shime: 0.9, kane: 0.88, tsuzumi: 0.5, snare: 0.48, bassdrum: 0.68,
};
const SEND = {
  shinobue: 0.7, nohkan: 0.6, shakuhachi: 1, koto: 0.8, shamisen: 0.5, biwa: 0.8, horagai: 0.9,
  cornet: 0.65, clarinet: 0.6, violin: 0.95,
  odaiko: 0.6, nagado: 0.4, shime: 0.3, kane: 0.4, tsuzumi: 0.6, snare: 0.35, bassdrum: 0.45,
};
const MIX = 0.9;

/**
 * A diffuser (an allpass, d seconds, g its gain) after src: its output. Written with two delays, y = -g x + x[n-d] +
 * g y[n-d], so its only loop is a delay fed back (with a delay-free path inside a loop, Chrome runs the loop in an
 * order that changes from run to run, and so does what comes out).
 */
function allpass(a, src, d, g) {
  const y = a.createGain();
  src.connect(amp(a, y, -g));
  const d1 = a.createDelay(0.05);
  d1.delayTime.value = d;
  src.connect(d1);
  d1.connect(y);
  const d2 = a.createDelay(0.05);
  d2.delayTime.value = d;
  y.connect(d2);
  d2.connect(amp(a, y, g));
  return y;
}
/**
 * A hall, made of delays (a convolver costs more than the whole band), on Freeverb's plan: eight damped combs a side
 * (their delays a little apart left and right), dying away over secs, then three diffusers. Scaled so what comes out
 * carries about what went in. Its input; it sends to out.
 */
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => n / 44100);
const DIFFUSE = [556, 441, 341].map((n) => n / 44100);
const SPREAD = 23 / 44100;
const HALL_IN = 0.248; // (measured: white noise comes out as loud as it went in)
function hall(a, out, secs = 1.9) {
  const input = a.createGain();
  input.gain.value = HALL_IN;
  const lr = a.createChannelMerger(2);
  lr.connect(out);
  const pre = a.createDelay(0.1);
  pre.delayTime.value = 0.012;
  input.connect(pre);
  for (const ch of [0, 1]) {
    const sum = a.createGain();
    for (const c of COMBS) {
      const d = c + ch * SPREAD;
      const dl = a.createDelay(0.1);
      dl.delayTime.value = d;
      const lp = a.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3800;
      lp.Q.value = -3; // (a lowpass's Q is in dB: at its default the loop's gain tops 1 at the cutoff, and it runs away)
      pre.connect(dl);
      dl.connect(lp).connect(amp(a, dl, 10 ** ((-3 * d) / secs)));
      lp.connect(sum);
    }
    let node = sum;
    for (const d of DIFFUSE) node = allpass(a, node, d + ch * SPREAD, 0.5);
    node.connect(lr, 0, ch);
  }
  return input;
}
/** The band, sending to out: a bus for each instrument (its body, its level), a hall, and a compressor. */
function band(a, out) {
  const master = a.createGain();
  master.connect(out);
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 6;
  comp.ratio.value = 3;
  comp.attack.value = 0.005;
  comp.release.value = 0.25;
  comp.connect(master);
  const mix = amp(a, comp, MIX);
  const wet = amp(a, comp, 0.2);
  const verb = hall(a, wet);
  const bus = {};
  const lv = {};
  for (const inst of Object.keys(KIND)) {
    const g = a.createGain();
    g.gain.value = LEVEL[inst];
    const head = STR[inst] ? body(a, inst, g) : g;
    g.connect(mix);
    g.connect(amp(a, verb, SEND[inst]));
    bus[inst] = head;
    lv[inst] = g;
  }
  return { a, master, bus, wet, lv, mix };
}
/** The band dressed for tune from t: its hall, its own balance (tune.mix: an instrument's level), how loud overall. */
function dress(b, tune, t) {
  b.mix.gain.setValueAtTime(MIX * (tune.gain ?? 1), t);
  b.wet.gain.setValueAtTime(tune.wet * (tune.gain ?? 1), t);
  for (const [inst, g] of Object.entries(b.lv)) g.gain.setValueAtTime(tune.mix?.[inst] ?? LEVEL[inst], t);
}
/** One event of a tune at t0 + its beats (spb seconds a beat), on the band. */
function playEvent(b, tune, e, t0, spb) {
  const { a, bus } = b;
  const j = () => (Math.random() - 0.5) * 0.012;
  const t = t0 + e.at * spb + (KIND[e.inst] === 'flute' ? 0 : j());
  const out = bus[e.inst];
  const vel = (e.vel ?? 1) * (0.9 + Math.random() * 0.15);
  const secs = e.dur * spb;
  switch (KIND[e.inst]) {
    case 'string':
      if (e.sweep) { (tune.koto || []).forEach((n, i) => pluckString(a, t + i * 0.035, midi(n), 0.35 + i * 0.03, e.inst, out)); break; }
      e.notes.forEach((m, i) => pluckString(a, t + (e.roll ? i * 0.045 : 0), m, vel * (e.roll && i < e.notes.length - 1 ? 0.75 : 1), e.inst, out, e.bend ? { bend: 1, bendAt: Math.min(0.4, secs * 0.4) } : {}));
      break;
    case 'flute': {
      let st = t;
      let d = secs;
      if (e.grace != null) { blow(a, st, e.grace, 0.08, vel * 0.8, e.inst, out); st += 0.075; d -= 0.075; }
      blow(a, st, e.notes[0], d, vel, e.inst, out, e);
      break;
    }
    case 'horn': horagai(a, t, hz(e.notes[0]), Math.max(0.3, secs - 0.1), vel, out, { fall: e.fall }); break;
    case 'brass': brass(a, t, e.notes[0], secs, vel, e.inst, out, e); break;
    case 'reed': clarinet(a, t, e.notes[0], secs, vel, out, e); break;
    case 'bow': violin(a, t, e.notes[0], secs, vel, out, e); break;
    case 'drum':
      if (e.inst === 'odaiko') taiko(a, t, vel, out, { f0: 62, hit: e.hit === 'ka' ? 'ka' : 'don' });
      else if (e.inst === 'nagado') taiko(a, t, vel, out, { f0: 105, damp: 0.55, hit: e.hit === 'ka' ? 'ka' : 'don' });
      else if (e.inst === 'shime') shime(a, t, vel, out);
      else if (e.inst === 'kane') kane(a, t, vel, out, e.hit === 'chan');
      else if (e.inst === 'tsuzumi') tsuzumi(a, t, vel, out, { hit: e.hit });
      else if (e.inst === 'snare') snare(a, t, vel, out, e.hit);
      else if (e.inst === 'bassdrum') bassdrum(a, t, vel, out, e.hit);
      break;
    default: break;
  }
}

const AHEAD = 3; // seconds laid down ahead of what's playing (a hidden tab's timers can run a second late)
const BETWEEN = 3; // seconds between one tune and the next
/**
 * The era's music (the app's theme.score, as the park's band organ is): its tunes into out, from now. The first is the
 * hour's (dark(): after dark, the night's tune); after it, order() says: 'turn', the era's other tune, or 'hour', the
 * hour's again. Returns what stops it. It lays a few seconds down at a time, so turning it off stops it at once, and
 * a page that stalls only pauses it.
 */
function score(audio, out, { era = 'edo', order = () => 'turn', dark = () => false } = {}) {
  const list = TUNES.filter((x) => x.era === era);
  const hour = () => list.find((x) => x.when === (dark() ? 'night' : 'day')) || list[0];
  const after = (last) => (order() === 'hour' ? hour() : list[(list.indexOf(last) + 1) % list.length]);
  // what's laid down, kept till it's played: off, it's stopped at once (the audio, seen through, notes each source's stop)
  let live = [];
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
  const b = band(a, out);
  let tune = hour();
  let plan = arrange(tune);
  let spb = 60 / tune.bpm;
  let t0 = a.currentTime + 0.2;
  let i = 0;
  dress(b, tune, a.currentTime);
  const step = () => {
    const now = a.currentTime;
    live = live.filter((x) => x.end > now);
    for (;;) {
      if (i >= plan.events.length) { // the tune's done: the next, after a breath
        const next = t0 + plan.length * spb + BETWEEN;
        if (next > now + AHEAD) return;
        tune = after(tune);
        plan = arrange(tune);
        spb = 60 / tune.bpm;
        t0 = next;
        i = 0;
        dress(b, tune, next - 0.5);
      }
      const e = plan.events[i];
      const at = t0 + e.at * spb;
      if (at > now + AHEAD) return;
      if (at < now + 0.02) { t0 += now + 0.1 - at; continue; } // fallen behind (the page stalled): pick up from here
      playEvent(b, tune, e, t0, spb);
      i++;
    }
  };
  step();
  const timer = setInterval(step, 400);
  // in over a moment
  b.master.gain.setValueAtTime(0, a.currentTime);
  b.master.gain.linearRampToValueAtTime(1, a.currentTime + 0.3);
  return () => {
    clearInterval(timer);
    const now = a.currentTime;
    b.master.gain.cancelScheduledValues(now);
    b.master.gain.setValueAtTime(b.master.gain.value, now);
    b.master.gain.linearRampToValueAtTime(0, now + 0.15);
    for (const x of live) if (x.end > now + 0.2) try { x.stop(now + 0.2); } catch { /* already stopped */ }
    live = [];
    setTimeout(() => b.master.disconnect(), 400);
  };
}

export { midi, melodic, drummed, arrange, band, dress, playEvent, score, LEVEL, KIND };
