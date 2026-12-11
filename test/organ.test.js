// The park's band organ (PARK.md: Music): its tunes, how they're arranged, and the scheduler that plays them in turn.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import park from '../public/themes/park.js';
import { TUNES, midi, chord, bars, arrange, rig, play, score } from '../public/themes/organ.js';

// an AudioContext that only remembers what it's asked: each source's start and stop, each gain's automation
function fakeAudio() {
  const sources = [];
  const param = (value = 0) => {
    const p = { value, events: [] };
    for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) {
      p[k] = (v, t) => { p.events.push([k, v, t]); return p; };
    }
    p.cancelScheduledValues = () => p;
    return p;
  };
  const node = (extra) => ({ connect: (d) => d, disconnect() {}, ...extra });
  const source = (extra) => {
    const s = node({ ...extra, start(t, offset) { s.at = t; s.offset = offset; }, stop(t) { s.end = t; } });
    sources.push(s);
    return s;
  };
  const audio = {
    currentTime: 0,
    sampleRate: 8000,
    createGain: () => node({ gain: param(1) }),
    createOscillator: () => source({ frequency: param(440), detune: param(0), setPeriodicWave() {} }),
    createBufferSource: () => source({}),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createPeriodicWave: () => ({}),
    createBiquadFilter: () => node({ frequency: param(), Q: param() }),
    createDelay: () => node({ delayTime: param() }),
    createDynamicsCompressor: () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
  };
  return { audio, sources };
}

test('organ: notes and chords by name', () => {
  assert.equal(midi('C4'), 60);
  assert.equal(midi('A4'), 69);
  assert.equal(midi('Bb5'), 82);
  assert.equal(midi('C#5'), 73);
  assert.deepEqual(chord('G7').tones, [7, 11, 2, 5]);
  assert.deepEqual(chord('Am').tones, [9, 0, 4]);
  assert.equal(chord('C/G').bass, 7);
  assert.equal(chord('C/G').root, 0);
  assert.throws(() => chord('H'));
  assert.throws(() => bars('C: C5 D5', 3), /2 beats, not 3/);
});

for (const tune of TUNES) {
  test(`organ: ${tune.name} is whole, and its chords fit its tune`, () => {
    let downbeats = 0;
    let fit = 0;
    for (const part of new Set(tune.form.map((p) => p.replace(/\d$/, '')))) {
      for (const bar of bars(tune.sections[part], tune.beats)) { // (throws on a bar that doesn't add up)
        for (const n of bar.notes) {
          if (n.midi == null) continue;
          assert.ok(n.midi >= midi('G4') && n.midi <= midi('Eb6'), `${part}: ${n.midi} in the organ's melody pipes`);
          if (n.at === 0) { downbeats++; if (bar.chord.tones.includes(n.midi % 12)) fit++; }
        }
      }
    }
    // the odd note leaning on the next is the tune's; most of what lands on the beat is in its chord
    assert.ok(fit / downbeats >= 0.9, `${fit} of ${downbeats} downbeats in their chord`);
    // and it ends home: its last note the root of its last chord
    const last = bars(tune.sections.tag, tune.beats).at(-1);
    assert.equal(last.notes.find((n) => n.midi != null).midi % 12, last.chord.root);
  });

  test(`organ: ${tune.name}, arranged`, () => {
    const { events, length } = arrange(tune);
    const secs = (length * 60) / tune.bpm;
    assert.ok(secs > 60 && secs < 120, `${secs.toFixed(0)} s long`);
    for (let k = 1; k < events.length; k++) assert.ok(events[k].at >= events[k - 1].at, 'in order');
    for (const e of events) {
      assert.ok(e.at >= 0 && e.at < length && e.dur > 0, `${e.voice} at ${e.at}`);
      if (e.voice === 'bass') assert.ok(e.midi >= midi('E2') && e.midi <= midi('D#3'), `bass ${e.midi}`);
      if (e.voice === 'chord') for (const m of e.midi) assert.ok(m >= midi('G3') && m <= midi('F#4'), `chord ${m}`);
    }
    const voices = new Set(events.map((e) => e.voice));
    for (const v of [tune.voice || 'trumpet', 'bass', 'chord', 'glock', 'kick', 'cymbal']) assert.ok(voices.has(v), v);
    if (tune.style === 'waltz') {
      // oom-pah-pah: the bass on the one, the chord on two and three
      const bar1 = events.filter((e) => e.at >= 12 && e.at < 15);
      assert.deepEqual(bar1.filter((e) => e.voice === 'bass').map((e) => e.at), [12]);
      assert.deepEqual(bar1.filter((e) => e.voice === 'chord').map((e) => e.at), [13, 14]);
    }
    assert.ok(events.some((e) => e.piccolo), 'the piccolo comes in on a repeat');
  });
}

test('organ: every note starts and stops when it should, nothing before it\'s due', () => {
  const { audio, sources } = fakeAudio();
  const r = rig(audio, audio.createGain());
  const before = sources.length; // (the tremolo)
  const tune = TUNES[1];
  const spb = 60 / tune.bpm;
  for (const e of arrange(tune).events) {
    const t = 5 + e.at * spb;
    const made = play(r, e, 5, spb);
    assert.ok(made.length >= 1, e.voice);
    for (const s of made) {
      assert.equal(s.at, t, `${e.voice} starts on time`);
      assert.ok(s.end > s.at && Number.isFinite(s.end), `${e.voice} stops after it starts`);
    }
  }
  assert.ok(sources.length - before > 1000);
});

test('organ: the score lays a few seconds down at a time, goes on to the next tune, and stops at once', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const { audio, sources } = fakeAudio();
  audio.currentTime = 10;
  const stop = score(audio, audio.createGain());
  const due = () => sources.filter((s) => s.at != null && s.at > 10.15);
  const first = due();
  assert.ok(first.length > 5, 'something to play straight away');
  assert.ok(Math.max(...first.map((s) => s.at)) <= 10 + 4, 'and no more than a few seconds of it');
  // as time goes on, more, always ahead of the clock
  for (let k = 0; k < 20; k++) {
    const had = sources.length;
    audio.currentTime += 0.4;
    t.mock.timers.tick(400);
    for (const s of sources.slice(had)) assert.ok(s.at >= audio.currentTime, 'never in the past');
  }
  // a page that stalls for half a minute: it picks up where it is, not with a burst of everything it missed
  audio.currentTime += 30;
  const had = sources.length;
  t.mock.timers.tick(400);
  const late = sources.slice(had);
  assert.ok(late.length > 0 && late.every((s) => s.at >= audio.currentTime), 'from now on');
  assert.ok(Math.max(...late.map((s) => s.at)) <= audio.currentTime + 4.2);
  // on to the next tune: three minutes on, the clock has been through the first one
  for (let k = 0; k < 450; k++) { audio.currentTime += 0.4; t.mock.timers.tick(400); }
  assert.ok(sources.at(-1).at > 10 + 30 + (arrange(TUNES[0]).length * 60) / TUNES[0].bpm, 'the second tune');
  // off: what's still to play is stopped, and nothing more is laid down
  stop();
  const after = sources.length;
  const pending = sources.filter((s) => s.at > audio.currentTime);
  assert.ok(pending.length > 0 && pending.every((s) => s.end <= audio.currentTime + 0.2), 'stopped');
  audio.currentTime += 5;
  t.mock.timers.tick(5000);
  assert.equal(sources.length, after, 'and quiet');
});

test('organ: the park plays it (theme.score), and has no recorded tracks', () => {
  assert.equal(park.score, score);
  assert.ok(!park.music?.length);
});
