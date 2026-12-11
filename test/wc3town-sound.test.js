// Human's words and sounds (docs/specs/warcraft-town.md §10, §13): the words as the app shows them, and each cue
// of a scripted session: City's chimes and Warcraft Town's own synthesized sounds, no recordings and no music, the
// map's cues placed, the hall's and the towers' clicks silent, Ambience's list.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.XDG_STATE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'malkuth-wc3town-sound-'));
globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} rect() {} };
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const fetched = [];
globalThis.fetch = async (url) => { fetched.push(String(url)); return { ok: true, arrayBuffer: async () => ({ url: String(url) }) }; };
const { THEMES } = await import('../public/themes/index.js');
const S = await import('../public/themes/wc3town/js/sound.js');
const { VOICES: CITY_VOICES } = await import('../public/themes/city/js/sound.js');
const { ambience } = await import('../public/townflow/ambience.js');
const town = THEMES.wc3town;

/** An audio context that writes down every node made, by kind, each oscillator made (in order) and each pan. */
function fakeAudio() {
  const log = { made: {}, osc: [], panned: [] };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (kind) => {
    log.made[kind] = (log.made[kind] || 0) + 1;
    const n = { connect: (x) => x, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), pan: param(), type: '' };
    if (kind === 'oscillator') log.osc.push(n);
    if (kind === 'panner') Object.defineProperty(n, 'pan', { value: { set value(v) { log.panned.push(v); } } });
    return n;
  };
  return {
    log, currentTime: 0, sampleRate: 8000, destination: {},
    createOscillator: () => node('oscillator'), createGain: () => node('gain'), createBiquadFilter: () => node('filter'),
    createStereoPanner: () => node('panner'), createBufferSource: () => node('source'),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    decodeAudioData: async (b) => b,
  };
}

test('the words (§10): the town, the castle, the game\'s states, the counts bar, the empty town', () => {
  assert.equal(town.copy.emptyTitle, 'All quiet in Lordaeron');
  assert.match(town.copy.emptyBody, /\+ New agent/, "City's sentence under it");
  assert.equal(town.copy.brand, 'Malkuth');
  assert.equal(town.copy.canvasLabel, 'Isometric Human town of running agents');
  assert.deepEqual([town.copy.lot, town.copy.hall, town.copy.agent], ['town', 'castle', 'tower']);
  assert.deepEqual(town.copy.short, { working: 'gathering', needs: 'await orders', idle: 'idle', error: 'burning' });
  assert.deepEqual(Object.fromEntries(Object.entries(town.state).map(([k, s]) => [k, s.label])), {
    thinking: 'Pondering', tool: 'Gathering', responding: 'Reporting', blocked: 'Awaiting orders', done: "Job's done",
    idle: 'Idle', error: 'Burning', asleep: 'Asleep', rested: 'At rest',
  });
  assert.equal(town.copy.ticketName, 'gold');
});

test('the hall\'s word: castle; under Ring by ring, keep till 25 h ("Move castle")', () => {
  const H = 3.6e6;
  assert.equal(town.hallWord({ allTimeMs: 0 }), 'castle', 'Whole: castle from the first');
  town.setRaceSetting('hall', 'rings');
  assert.equal(town.hallWord({ allTimeMs: 24.9 * H }), 'keep');
  assert.equal(town.hallWord({ allTimeMs: 25 * H }), 'castle');
  assert.equal(town.hallWord(null), 'keep');
  town.setRaceSetting('hall', 'whole');
  assert.equal(town.hallWord({ allTimeMs: 3 * H }), 'castle');
});

test('the tower\'s card names its tier, and below 2M what it becomes', () => {
  const line = (tokens) => town.buildingLine({ id: 'claude:x', station: 0, plotKey: '/p', a: { tokensUsed: tokens, key: 'k' } });
  const top = line(3e6);
  assert.match(top, /^(Cannon|Arcane) tower$/);
  const coming = top === 'Arcane tower' ? 'an arcane' : 'a cannon'; // (the Kind it's kept to, said below 2M: §5.5)
  assert.equal(line(10), `Tower going up · becomes ${coming} tower at 2M`);
  assert.equal(line(1e6), `Guard tower · becomes ${coming} tower at 2M`);
});

test('a scripted session\'s cues (§13): City\'s chimes and synthesized sounds, no recordings, the clicks silent', () => {
  const audio = fakeAudio();
  const play = (kind, detail = {}) => { const n = audio.log.osc.length; town.sound(audio, kind, detail); return audio.log.osc.slice(n).map((o) => o.frequency.value); };
  const city = (kind) => { const a = fakeAudio(); CITY_VOICES[kind].play(a, 0, {}); return a.log.osc.map((o) => o.frequency.value); };
  for (const kind of ['start', 'done', 'blocked']) assert.deepEqual(play(kind), city(kind), `${kind}: City's chime`);
  const low = [98, 49, 92.5, 46.25]; // (two horns, each with its octave under it)
  assert.deepEqual(play('error'), low, 'an error: the low horn');
  audio.currentTime = 19;
  assert.deepEqual(play('error'), low, '… every time');
  const pan = audio.log.panned.length, sources = audio.log.made.source || 0;
  assert.deepEqual(play('fire', { pan: 0.3, near: 1 }), [], 'the repair party: no voice …');
  assert.equal((audio.log.made.source || 0) - sources, 6, '… only its hammering');
  assert.deepEqual(play('police', { pan: -0.3, near: 1 }), [392, 196, 523.25, 261.625], 'a footman: a short two-note call on the horn');
  const fanfare = [392, 196, 523.25, 261.625, 659.25, 329.625];
  assert.deepEqual(play('upgraded', { pan: 0.1, near: 1 }), fanfare, "a tower's tier: the lists' fanfare, without the crowd");
  assert.deepEqual(audio.log.panned.slice(pan), [0.3, -0.3, 0.1], 'the map\'s cues placed and panned where they happen');
  const cheer = play('cheer', { pan: 0, near: 1, seed: 3 });
  assert.deepEqual(cheer.slice(0, fanfare.length), fanfare, "the lists: the same fanfare …");
  assert.ok(cheer.length > fanfare.length, "… then City's crowd");
  play('bus', { pan: 0, near: 1 });
  for (const kind of ['hall', 'select', 'annoyed']) {
    const made = { ...audio.log.made };
    town.sound(audio, kind, { key: '/p' });
    assert.deepEqual(audio.log.made, made, `${kind}: silent, as City's buildings are`);
  }
  assert.deepEqual(fetched, [], 'no file is ever fetched');
  assert.ok(!town.music?.length, 'no music: the ♫ button hides');
  assert.equal(town.prepare, undefined, 'nothing to prepare: the Unit responses row hides');
});

test('Ambience (§13): the church bell at dawn and dusk; the beacon and tavern after dark, close', () => {
  const list = S.ambienceOf();
  assert.deepEqual(list.map((a) => a.kind), ['churchbell', 'beacon', 'tavern']);
  assert.ok(!list.some((a) => /smith/.test(a.kind)), 'the blacksmith is left out');
  assert.deepEqual(list[0].hours, S.DAWN_DUSK);
  const can = (c) => list.filter((a) => a.when?.(c)).map((a) => a.kind);
  assert.deepEqual(can({ dark: 0, zoom: 1 }), [], 'by day: only the bell, at its hours');
  assert.deepEqual(can({ dark: 1, zoom: 1 }), [], 'after dark, far out: nothing');
  assert.deepEqual(can({ dark: 1, zoom: 2 }), ['beacon', 'tavern']);
  for (const a of list) assert.ok(town.sound && a.kind, `${a.kind}: a voice`);
  // the scheduler rings the bell at dawn
  const amb = ambience(list, { gap: [1e12, 1e12] });
  const H = 3.6e6, local = (t) => (t / H) % 24;
  amb.tick(5.5 * H, null, { local });
  assert.deepEqual(amb.tick(6.01 * H, null, { local }).map((a) => a.kind), ['churchbell']);
});
