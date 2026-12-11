// Human's sounds and Ambience (docs/specs/warcraft-town.md §13), all of them synthesized: City's chimes for an
// agent's start, done and blocked; a low horn for an error; the repair party's hammering; a footman's horn call; the
// lists' fanfare, with City's crowd at the lists and without it for a tower's tier; the cart, the church bell, the
// beacon's fire and the tavern. The hall and the towers make no sound when clicked, as City's buildings don't. A cue on
// the map is placed and panned where it happens (City's place()), and Ambience's come under the bus cue (Town flow's
// ambience.js puts its level on them). City's sound kit (its chimes, notes, noise, filters, place(), its loudness and
// its crowd) is handed in by the sheet (voicesOf's kit), since nothing here reads a theme.

let K = null; // (City's sound kit, as the sheet hands it in: city/js/sound.js)

// ---------- what's synthesized ----------

/** A brass note (the low horn, a footman's call, a fanfare's trumpet) at f Hz, from t0 for len, at vol, into out. */
function horn(audio, t0, f, len, vol, out) {
  const o = audio.createOscillator();
  const o2 = audio.createOscillator();
  const lp = audio.createBiquadFilter();
  const g = audio.createGain();
  const g2 = audio.createGain();
  o.type = 'sawtooth';
  o2.type = 'square';
  o.frequency.value = f;
  o2.frequency.value = f / 2;
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t0);
  lp.frequency.linearRampToValueAtTime(2200, t0 + len * 0.3);
  lp.frequency.exponentialRampToValueAtTime(600, t0 + len);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.04);
  g.gain.setValueAtTime(vol, t0 + len * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  g2.gain.value = 0.35;
  o.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(g).connect(out);
  o.start(t0); o2.start(t0);
  o.stop(t0 + len + 0.05); o2.stop(t0 + len + 0.05);
}
/** A knock (a hammer on timber, a cartwheel's creak's tick) at t0: noise through a band at f Hz, k loud. */
function knock(audio, t0, k, out, f = 900, len = 0.08) {
  const v = audio.createGain();
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.3 * k, t0 + 0.003);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  K.noise(audio, t0, len).connect(K.filter(audio, 'bandpass', f, 5, v));
  v.connect(out);
}
/** A wooden creak: a rough tone bending up and back, len long. */
function creak(audio, t0, f, len, k, out) {
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f, t0);
  o.frequency.linearRampToValueAtTime(f * 1.35, t0 + len * 0.6);
  o.frequency.linearRampToValueAtTime(f * 1.1, t0 + len);
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.03 * k, t0 + len * 0.2);
  v.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(K.filter(audio, 'bandpass', f * 3, 4, v));
  v.connect(out);
  o.start(t0);
  o.stop(t0 + len + 0.05);
}
/** The lists' fanfare: three rising notes on the horn, into out (the lists add City's crowd; a tower's tier doesn't). */
function fanfare(audio, t0, out) {
  horn(audio, t0, 392, 0.16, 0.08, out);
  horn(audio, t0 + 0.18, 523.25, 0.16, 0.08, out);
  horn(audio, t0 + 0.36, 659.25, 0.42, 0.09, out);
}
/** A struck bell at f Hz: its partials, its long tail (k: how loud). */
function bell(audio, t0, f, len, k, out) {
  for (const [m, g] of [[1, 1], [2.76, 0.4], [5.4, 0.2], [0.5, 0.5]]) K.note(audio, { f: f * m, st: t0, len: len * (m > 1 ? 0.6 : 1), g: 0.06 * k * g, out });
}
/** A murmur of voices (the tavern's), len long: noise in the voices' band, rising and falling. */
function murmur(audio, t0, len, k, out) {
  const v = audio.createGain();
  v.gain.setValueAtTime(0.0001, t0);
  v.gain.linearRampToValueAtTime(0.05 * k, t0 + 0.5);
  v.gain.setValueAtTime(0.05 * k, t0 + len - 0.6);
  v.gain.linearRampToValueAtTime(0.0001, t0 + len);
  const waves = audio.createGain();
  const lfo = audio.createOscillator();
  const depth = audio.createGain();
  lfo.frequency.value = 3.1;
  depth.gain.value = 0.4;
  lfo.connect(depth).connect(waves.gain);
  lfo.start(t0);
  lfo.stop(t0 + len + 0.05);
  K.noise(audio, t0, len).connect(K.filter(audio, 'bandpass', 450, 1.2, waves));
  waves.connect(v).connect(out);
}

const V = (len, play, hush = false) => ({ len, play, hush });
const amb = (d) => K.LOUD.bus * (d.level ?? 0.5); // (Ambience: under the bus cue, as near as it's heard)

/**
 * Human's voices, by Town flow's cue names (townflow/sound.js voicesOf): its status chimes, its map cues placed and
 * panned, and its Ambience's sounds. kit: City's sound kit ({ chimes: { start, done, blocked }, note, noise, filter,
 * place, LOUD, SIREN_LEN, cheer(audio, t0, d) }).
 */
function voicesOf({ kit } = {}) {
  K = kit;
  return {
    start: K.chimes.start, // (City's chimes)
    done: K.chimes.done,
    blocked: K.chimes.blocked,
    error: V(0.95, (a, t0) => { // (a low horn)
      horn(a, t0, 98, 0.9, 0.09, a.destination);
      horn(a, t0 + 0.02, 92.5, 0.9, 0.05, a.destination);
    }, true),
    // the cart at a waystone or the barracks: creaking wheels, and the puller rings a handbell
    bus: V(1.4, (a, t0, d) => {
      const out = K.place(a, d, K.LOUD.bus);
      for (let i = 0; i < 3; i++) creak(a, t0 + i * 0.32, 180 + i * 14, 0.28, 1, out);
      for (let i = 0; i < 4; i++) K.note(a, { f: 2350 + (i % 2) * 310, st: t0 + 0.15 + i * 0.19, len: 0.35, g: 0.012, h: 0.2, out });
      knock(a, t0 + 1.05, 0.6, out, 500, 0.12); // (pulled up)
    }),
    // the tournament lists: a short fanfare, then City's crowd
    cheer: V(5, (a, t0, d) => {
      fanfare(a, t0, K.place(a, d, K.LOUD.cheer * 0.5));
      K.cheer(a, t0 + 0.55, d);
    }),
    // the repair party setting out: hammer knocks
    fire: V(K.SIREN_LEN, (a, t0, d) => {
      const out = K.place(a, d, K.LOUD.fire);
      for (let i = 0; i < 6; i++) knock(a, t0 + i * 0.2 + (i % 3 === 2 ? 0.12 : 0), 1, out, i % 2 ? 1100 : 800);
    }, true),
    // a footman setting out to stand by: a short call on the horn, two notes rising
    police: V(0.6, (a, t0, d) => {
      const out = K.place(a, d, K.LOUD.police * 1.6);
      horn(a, t0, 392, 0.2, 0.08, out);
      horn(a, t0 + 0.22, 523.25, 0.32, 0.08, out);
    }, true),
    // a tower's tier crossed (the Tier sound setting's, cued by the tower: wc3town.js), where it stands: the lists'
    // fanfare without the crowd
    upgraded: V(0.8, (a, t0, d) => fanfare(a, t0, K.place(a, d, K.LOUD.cheer * 0.5))),
    // Ambience (§13): placed, under the bus cue
    churchbell: V(9, (a, t0, d) => { const out = K.place(a, d, amb(d)); for (let i = 0; i < 5; i++) bell(a, t0 + i * 1.7, 196, 4, 1.2, out); }),
    beacon: V(2, (a, t0, d) => { const out = K.place(a, d, amb(d) * 0.7); for (let i = 0; i < 9; i++) knock(a, t0 + i * 0.19 + ((i * 0.37) % 0.11), 0.3, out, 2600, 0.04); }),
    tavern: V(3, (a, t0, d) => {
      const out = K.place(a, d, amb(d));
      murmur(a, t0, 2.8, 1, out);
      K.note(a, { f: 3136, st: t0 + 1.1, len: 0.25, g: 0.01, out }); // (a tankard set down)
      K.note(a, { f: 2794, st: t0 + 1.9, len: 0.2, g: 0.008, out });
    }),
  };
}

const night = (c) => (c?.dark ?? 0) > 0.5;
const close = (c) => (c?.zoom ?? 1) >= 1.4;
const DAWN_DUSK = [6, 19]; // (Town flow's light: dark till 5, day from 7; dusk from 18 to 20:30)

/**
 * Human's Ambience (§13), for Town flow's scheduler: the church bell at dawn and dusk, heard where one's built (else
 * far off); the beacon's crackle and the tavern's murmur after dark, only zoomed in close. The blacksmith is left out:
 * its hammering is the agents at work. at(own): where a built piece of Human's own kind is (its middle), or null;
 * here(): the middle of the view.
 */
function ambienceOf({ at = () => null, here = () => null } = {}) {
  return [
    { kind: 'churchbell', hours: DAWN_DUSK, where: () => at('church') },
    { kind: 'beacon', when: (c) => night(c) && close(c), where: () => at('beacon') || here() },
    { kind: 'tavern', when: (c) => night(c) && close(c), where: () => at('tavern') || here() },
  ];
}

export { DAWN_DUSK, voicesOf, ambienceOf };
