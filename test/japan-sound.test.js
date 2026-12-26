// Japan's sounds and music (docs/specs/japan-theme.md §5.7, §5.8): each era's voices for every cue Town flow plays and
// every kind its Ambience has, made on Japan's instruments with nothing recorded; the score's tunes, whole and in
// their instruments' ranges; and the scheduler: the hour's tune first, then the other in turn or the hour's again,
// and off at once.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { VOICES, edoCount } = await import('../public/themes/japan/sound.js');
const { ambienceOf } = await import('../public/themes/japan/ambience.js');
const { TUNES } = await import('../public/themes/japan/tunes.js');
const { midi, arrange, melodic, drummed, band, playEvent, score, KIND } = await import('../public/themes/japan/score.js');

const CUES = ['start', 'done', 'blocked', 'error', 'bus', 'cheer', 'fire', 'police']; // (what Town flow and the app play)
const HUSHED = ['start', 'done', 'blocked', 'error', 'fire', 'police']; // (the status chimes and the responders: Ambience waits)

/** An AudioContext that only keeps what it's asked: its sources (start, stop, first frequency), and no recordings. */
function fakeAudio({ rate = 8000 } = {}) {
  const sources = [];
  const param = (value = 0) => {
    const p = { value, first: null };
    const at = (v) => { if (p.first == null) p.first = v; return p; };
    p.setValueAtTime = at;
    p.linearRampToValueAtTime = () => p;
    p.exponentialRampToValueAtTime = (v) => { if (!(v > 0)) throw new RangeError(`an exponential ramp to ${v}`); return p; };
    p.setTargetAtTime = () => p;
    p.setValueCurveAtTime = (curve) => { assert.ok(curve.length > 1 && [...curve].every(Number.isFinite), 'a curve of numbers'); return p; };
    p.cancelScheduledValues = () => p;
    return p;
  };
  const node = (extra) => ({ connect: (d) => d, disconnect() {}, ...extra });
  const source = (extra) => {
    const s = node({ ...extra, start(t) { assert.ok(Number.isFinite(t) && t >= 0, `starts at ${t}`); s.at = t; }, stop(t) { s.end = t; } });
    sources.push(s);
    return s;
  };
  const audio = {
    currentTime: 0,
    sampleRate: rate,
    destination: node({}),
    createGain: () => node({ gain: param(1) }),
    createOscillator: () => source({ type: 'sine', frequency: param(440), detune: param(0), setPeriodicWave() {} }),
    createBufferSource: () => source({ playbackRate: param(1) }),
    createBuffer: (ch, len) => { const d = new Float32Array(len); return { length: len, getChannelData: () => d }; },
    createPeriodicWave: () => ({}),
    createBiquadFilter: () => node({ frequency: param(), Q: param(), gain: param() }),
    createDelay: () => node({ delayTime: param() }),
    createStereoPanner: () => node({ pan: param() }),
    createChannelMerger: () => node({}),
    createDynamicsCompressor: () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    decodeAudioData: () => { throw new Error('nothing recorded'); },
  };
  return { audio, sources };
}

for (const era of ['edo', 'sengoku', 'meiji']) {
  test(`${era}: a voice for every cue and every kind of its Ambience, each made here, each waiting as it should`, () => {
    const kinds = [...CUES, ...ambienceOf(era, () => null).map((a) => a.kind)];
    for (const kind of kinds) {
      const v = VOICES[era][kind];
      assert.ok(v, `${era} has ${kind}`);
      assert.ok(v.len > 0, `${kind}: how long it goes on`);
      assert.equal(!!v.hush, HUSHED.includes(kind), `${kind}: Ambience waits it out, or doesn't`);
      const { audio, sources } = fakeAudio();
      v.play(audio, 1, { pan: 0.4, near: 0.7, seed: 7, level: 0.5 });
      assert.ok(sources.length > 0, `${kind}: something sounds`);
      assert.ok(sources.every((s) => s.at >= 1 && s.end > s.at), `${kind}: from when it's played, each stopping`);
      assert.ok(Math.max(...sources.map((s) => s.at)) < 1 + v.len + 1, `${kind}: within about its length`);
    }
  });
}

test('the kago is set down the same in both eras', () => {
  assert.equal(VOICES.edo.bus, VOICES.sengoku.bus);
});

test('Edo\'s time bell: three warning strokes, then the count for the hour', () => {
  assert.deepEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22].map(edoCount), [9, 8, 7, 6, 5, 4, 9, 8, 7, 6, 5, 4]);
  const RealDate = Date;
  for (const h of [0, 10]) {
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [2026, 11, 12, h, 0])); } };
    try {
      const { audio, sources } = fakeAudio();
      VOICES.edo.bell.play(audio, 0, { level: 0.5 });
      const strikes = new Set(sources.filter((s) => Math.abs((s.frequency?.first ?? 0) - 92) < 1).map((s) => s.at)); // (each strike's hum, a beating pair)
      assert.equal(strikes.size, 3 + edoCount(h), `at ${h}:00`);
    } finally { globalThis.Date = RealDate; }
  }
});

// each instrument's compass, as the tunes are written for it
const RANGE = {
  shinobue: ['C5', 'A6'], nohkan: ['C5', 'A6'], shakuhachi: ['D4', 'A5'],
  koto: ['D3', 'A5'], biwa: ['E2', 'C4'], horagai: ['A3', 'E4'],
  cornet: ['A4', 'G6'], clarinet: ['E3', 'E6'], violin: ['G3', 'A6'],
};

test('the score: two tunes an era, one by day and one after dark', () => {
  for (const era of ['edo', 'sengoku', 'meiji']) {
    assert.deepEqual(TUNES.filter((t) => t.era === era).map((t) => t.when).sort(), ['day', 'night'], era);
  }
});

for (const tune of TUNES) {
  test(`the score: ${tune.name} is whole, and in its instruments' compass`, () => {
    const { events, length } = arrange(tune); // (throws on a bar that doesn't add up, or a section whose parts don't)
    assert.ok((length * 60) / tune.bpm > 50, 'a minute or more');
    for (const e of events) {
      assert.ok(KIND[e.inst], `${e.inst}: one of the band`);
      const r = RANGE[e.inst];
      if (!r || !e.notes) continue;
      for (const n of e.notes) assert.ok(n >= midi(r[0]) && n <= midi(r[1]), `${e.inst}: ${n} in ${r.join('–')}`);
    }
    for (const n of tune.koto || []) assert.ok(midi(n) >= midi('D3'), 'its koto tuning');
    // and it all plays
    const { audio, sources } = fakeAudio();
    const b = band(audio, audio.destination);
    for (const e of events) playEvent(b, tune, e, 1, 60 / tune.bpm); // (from a second in: its notes are a few ms early or late)
    assert.ok(sources.length > events.length, 'every event sounds');
  });
}

test('the score\'s notation: notes, marks, chords and strums, drums by the step, bars that add up', () => {
  assert.equal(midi('Bb4'), 70);
  const [g, c, s] = melodic('E6+D6!/2~ | [D3 A3]/1 {E2 B2}/1', 2);
  assert.deepEqual([g.grace, g.notes[0], g.dur, g.vib, g.acc], [midi('E6'), midi('D6'), 2, true, true]);
  assert.deepEqual([c.notes, c.roll, s.roll], [[midi('D3'), midi('A3')], undefined, true]);
  assert.throws(() => melodic('A4/1', 2), /1 beats, not 2/);
  assert.deepEqual(drummed('D.d.', 'odaiko', 2, 4).map((e) => [e.at, e.hit, e.vel]), [[0, 'don', 1], [1, 'don', 0.5]]);
  assert.throws(() => drummed('D..', 'odaiko', 2, 4), /3 steps, not 4/);
});

const lengthOf = (t) => (arrange(t).length * 60) / t.bpm;
const strings = (sources, from, to) => sources.filter((s) => s.playbackRate && !s.loop && s.at >= from && s.at < to).length; // (a plucked note: a buffer, not looped noise)

test('the music: the hour\'s tune first; then in turn, or the hour\'s again; off at once', (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const kanda = TUNES.find((x) => x.id === 'kanda'); // (Edo's by day: drums and flute, no strings)
  const play = (order, dark) => {
    const { audio, sources } = fakeAudio();
    audio.currentTime = 10;
    const stop = score(audio, audio.createGain(), { era: 'edo', order: () => order, dark: () => dark });
    return { audio, sources, stop };
  };
  // after dark: the night's tune first (the koto, from its first bar)
  const night = play('turn', true);
  assert.ok(strings(night.sources, 10, 13) > 0, 'after dark: the koto');
  assert.ok(Math.max(...night.sources.map((s) => s.at)) <= 10 + 3.5, 'a few seconds laid down, no more');
  night.stop();
  // by day, in turn: Kanda Morning, then the night's tune after it
  const turn = play('turn', false);
  assert.equal(strings(turn.sources, 10, 13), 0, 'by day: the festival band');
  const end = 10 + 0.2 + lengthOf(kanda);
  while (turn.audio.currentTime < end + 10) {
    const had = turn.sources.length;
    turn.audio.currentTime += 0.4;
    t.mock.timers.tick(400);
    for (const s of turn.sources.slice(had)) assert.ok(s.at >= turn.audio.currentTime, 'never laid down in the past');
  }
  assert.ok(strings(turn.sources, end, end + 10) > 0, 'in turn: the other tune next');
  // off: what's laid down ahead is stopped, and nothing more comes
  turn.stop();
  const now = turn.audio.currentTime;
  const pending = turn.sources.filter((s) => s.at > now);
  assert.ok(pending.length > 0 && pending.every((s) => s.end <= now + 0.2), 'stopped');
  const had = turn.sources.length;
  turn.audio.currentTime += 5;
  t.mock.timers.tick(5000);
  assert.equal(turn.sources.length, had, 'and quiet');
  // by the hour, by day: Kanda Morning again
  const hour = play('hour', false);
  while (hour.audio.currentTime < end + 10) { hour.audio.currentTime += 0.4; t.mock.timers.tick(400); }
  assert.equal(strings(hour.sources, end, end + 10), 0, 'by the hour: the day\'s again');
  hour.stop();
});
