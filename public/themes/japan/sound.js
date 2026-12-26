// Japan's sounds (docs/specs/japan-theme.md §5.7), every one synthesized in the browser on Japan's instruments
// (instruments.js), with City's loudness and its "not too soon again" spacing (Town flow's cue queue). No build sound,
// the celebrations silent, no voices but Sengoku's kachidoki. Each era's eight cues, and its Ambience: placed and
// panned on the map, under the bus cue, waiting out a status chime or a responder (Town flow's ambience.js).
import { noise, place, rng, LOUD, SIREN_LEN } from '../city/js/sound.js';
import {
  amp, strike, chain, echo, body, pluckString, taiko, tsuzumi, hyoshigi, rin, bonsho, hansho, furin, suzu, umasuzu,
  horagai, shout, creak, lap, hoof, shot, thud, geta, kanabo, crackle, roar,
  brass, deskBell, telegraph, steamWhistle, steamChuff, policeWhistle, noonGun,
} from './instruments.js';

const V = (len, play, hush = false) => ({ len, play, hush });
/** Status chimes play straight out, at k. */
const straight = (a, k) => amp(a, a.destination, k);
/** Ambience plays from where it's heard, about 6 dB under the bus cue (level: 0.5, as Town flow gives it). */
const amb = (a, d, k = 1) => place(a, d, LOUD.bus * (d.level ?? 0.5) * k);
/** The Edo count rung at the hour now: 9 at noon and midnight, then 8, 7, 6, 5, 4. */
const edoCount = (h = new Date().getHours()) => [9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4][h % 12];
// how loud each is: each at its City counterpart's loudness (the status chimes at City's, the bus, cheer and sirens at
// its map cues', Ambience 6 dB under its bus), measured K-weighted as City's are, from renders (max momentary LUFS)
const K = {
  edo: { start: 0.159, done: 0.802, blocked: 0.343, error: 0.079, bus: 0.146, cheer: 0.204, fire: 0.452, police: 0.389, bell: 0.186, watch: 0.133, geta: 0.38, peddler: 0.912, windchime: 0.24, oar: 1.109 },
  sengoku: { start: 0.127, done: 0.923, blocked: 0.288, error: 0.012, cheer: 0.041, fire: 0.058, police: 0.426, bell: 0.172, packbells: 0.299, volley: 0.097, gates: 0.126, crackle: 0.484 },
  meiji: {
    start: 0.155, done: 0.68, blocked: 0.32, error: 0.28, bus: 0.19, cheer: 0.2, fire: 0.42, police: 0.35,
    noongun: 0.24, duskbell: 0.175, gogai: 0.32, rickshaw: 0.42, steamer: 0.28, trainwhistle: 0.26, millwhistle: 0.25, geta: 0.38,
  },
};

/** The kago set down: its carriers' pole knocks, the box thuds onto the ground, its ropes creak, a last clack. */
function kago(a, t0, d) {
  const r = rng(d.seed || 3);
  const out = place(a, d, LOUD.bus * K.edo.bus);
  thud(a, t0 + 0.02, 0.9, out, 115, 0.2);
  creak(a, t0 + 0.12, 0.42, 0.05, out, r, { f: 720, rate: [30, 16] });
  hyoshigi(a, t0 + 0.62, 0.35, out, 1150);
  thud(a, t0 + 0.64, 0.25, out, 170, 0.08);
}

const EDO = {
  // two shamisen notes, rising (A4, E5)
  start: V(0.6, (a, t0) => {
    const out = body(a, 'shamisen', straight(a, K.edo.start));
    pluckString(a, t0, 69, 0.85, 'shamisen', out);
    pluckString(a, t0 + 0.13, 76, 1, 'shamisen', out);
  }, true),
  // a small rin struck twice, the second lower, its long tail
  done: V(2.4, (a, t0) => {
    const out = straight(a, K.edo.done);
    rin(a, t0, 1175, 1, out);
    rin(a, t0 + 0.36, 880, 0.9, out);
  }, true),
  // a suzu shaken twice, quickly
  blocked: V(0.45, (a, t0) => {
    const r = rng(11);
    const out = straight(a, K.edo.blocked);
    suzu(a, t0, 1, out, r);
    suzu(a, t0 + 0.2, 0.9, out, r);
  }, true),
  // two low, dull taiko thuds, a little out of tune with each other
  error: V(0.6, (a, t0) => {
    const out = chain(a, straight(a, K.edo.error), [['lowpass', 900, 0.7]]);
    taiko(a, t0, 1, out, { f0: 74, damp: 0.42 });
    taiko(a, t0 + 0.22, 0.9, out, { f0: 69, damp: 0.42 });
  }, true),
  bus: V(1, kago),
  // the sumo crowd: City's, lower, no whistles, a taiko roll under it
  cheer: V(3, (a, t0, d) => {
    const r = rng(d.seed || 1);
    const out = place(a, d, LOUD.cheer * K.edo.cheer);
    roar(a, t0 + 0.15, 3.4, 1, out, r);
    const drum = chain(a, amp(a, out, 0.55), [['lowpass', 1400, 0.7]]);
    const T = [0, 0.42, 0.74, 0.98, 1.17, 1.32, 1.45, 1.56, 1.66, 1.75, 1.84, 1.93, 2.02, 2.16];
    T.forEach((s, i) => taiko(a, t0 + 0.2 + s, i === T.length - 1 ? 1 : 0.45 + 0.4 * (i / T.length), drum, { f0: 70, damp: i === T.length - 1 ? 1 : 0.5 }));
  }),
  // the fire-watch bell rung fast and on (suriban)
  fire: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.fire * K.edo.fire);
    const r = rng(d.seed || 5);
    let i = 0;
    for (let s = 0; s < SIREN_LEN - 0.3; s += 0.115 + r() * 0.02, i++) {
      const v = (i % 2 ? 0.7 : 1) * Math.min(1, 0.4 + s * 1.5) * (s > SIREN_LEN - 0.9 ? (SIREN_LEN - 0.3 - s) / 0.6 : 1);
      hansho(a, t0 + s, i % 2 ? 668 : 660, v, out, 0.45);
    }
  }, true),
  // the constable's clappers: "clack-clack ... clack-clack", between the houses
  police: V(SIREN_LEN, (a, t0, d) => {
    const out = echo(a, place(a, d, LOUD.police * K.edo.police), 0.16, 0.28, 2400, SIREN_LEN + 1);
    for (const s of [0.05, 1.15]) { hyoshigi(a, t0 + s, 1, out); hyoshigi(a, t0 + s + 0.15, 0.9, out, 2000); }
  }, true),

  // Ambience
  // the time bell: three warning strokes, then the Edo count
  bell: V(20, (a, t0, d) => {
    const out = amb(a, d, K.edo.bell);
    for (let i = 0; i < 3; i++) bonsho(a, t0 + i * 2.2, 92, 0.9, out, 7);
    const n = edoCount();
    for (let i = 0; i < n; i++) bonsho(a, t0 + 8.5 + i * 1.5, 92, 1, out, 5);
  }),
  // the night watch's kanabō, struck down twice as he passes the kido
  watch: V(2, (a, t0, d) => {
    const r = rng(d.seed || 9);
    const out = echo(a, amb(a, d, K.edo.watch), 0.19, 0.22, 2200, 3);
    kanabo(a, t0, 1, out, r);
    kanabo(a, t0 + 1.2, 0.75, out, r);
  }),
  // geta on the street: karan, koron
  geta: V(1.8, (a, t0, d) => {
    const out = amb(a, d, K.edo.geta);
    for (let i = 0; i < 6; i++) geta(a, t0 + i * 0.29, 0.75 + (i % 2) * 0.15, out, i % 2 ? 1.06 : 1);
  }),
  // a peddler's carrying pole creaking under its load, a basket knocking
  peddler: V(1.6, (a, t0, d) => {
    const r = rng(d.seed || 13);
    const out = amb(a, d, K.edo.peddler);
    for (const s of [0, 0.62]) { creak(a, t0 + s, 0.32, 0.06, out, r, { f: 640, rate: [24, 15], q: 7 }); thud(a, t0 + s + 0.3, 0.18, out, 260, 0.06); }
    hyoshigi(a, t0 + 1.25, 0.25, out, 1300);
  }),
  // the night soba stall's wind-chime
  windchime: V(2.2, (a, t0, d) => {
    const out = amb(a, d, K.edo.windchime);
    for (const [s, v] of [[0, 1], [0.42, 0.5], [0.71, 0.75], [1.3, 0.35]]) furin(a, t0 + s, 2350 * (1 + (s % 0.3) * 0.004), v, out);
  }),
  // a yanebune's oar creaking on its pin, water lapping at the hull
  oar: V(2.6, (a, t0, d) => {
    const r = rng(d.seed || 17);
    const out = amb(a, d, K.edo.oar);
    lap(a, t0, 2.6, 0.07, out, r);
    creak(a, t0 + 0.2, 0.55, 0.11, out, r, { f: 560, rate: [20, 13], q: 10 });
    creak(a, t0 + 1.5, 0.5, 0.09, out, r, { f: 600, rate: [19, 12], q: 10 });
  }),
};

const SENGOKU = {
  // two tsuzumi "pon"s, rising
  start: V(0.6, (a, t0) => {
    const out = straight(a, K.sengoku.start);
    tsuzumi(a, t0, 0.9, out, { f: 300 });
    tsuzumi(a, t0 + 0.15, 1, out, { f: 400 });
  }, true),
  // one deep temple bell, softened, its long tail
  done: V(3, (a, t0) => bonsho(a, t0, 104, 1, straight(a, K.sengoku.done), 4), true),
  // two soft hyōshigi clacks
  blocked: V(0.4, (a, t0) => {
    const out = straight(a, K.sengoku.blocked);
    hyoshigi(a, t0, 0.8, out, 1750);
    hyoshigi(a, t0 + 0.18, 0.7, out, 1720);
  }, true),
  // a short falling conch blast
  error: V(0.85, (a, t0) => horagai(a, t0, 220, 0.62, 1, straight(a, K.sengoku.error)), true),
  bus: EDO.bus, // (the kago set down: the same)
  // the kachidoki: "ei, ei" called, "oh!" answered, three times, a drum under each
  cheer: V(3.6, (a, t0, d) => {
    const r = rng(d.seed || 2);
    const out = place(a, d, LOUD.cheer * K.sengoku.cheer);
    for (let i = 0; i < 3; i++) {
      const s = t0 + 0.15 + i * 1.15;
      shout(a, s, 0.24, ['e', 'i'], 3, 0.5, out, r, 210);
      shout(a, s + 0.34, 0.24, ['e', 'i'], 3, 0.55, out, r, 215);
      shout(a, s + 0.68, 0.5, ['o'], 18, 1, out, r, 190);
      taiko(a, s + 0.68, 0.8, out, { f0: 62, damp: 0.8 });
    }
  }),
  // a marching war drum (jindaiko), a conch calling over it
  fire: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.fire * K.sengoku.fire);
    const beat = 'D.D.DDD.D.D.DDD.';
    for (let i = 0; i < beat.length - 4; i++) if (beat[i] === 'D') taiko(a, t0 + i * 0.16, i % 4 ? 0.7 : 1, out, { f0: 66, damp: 0.6 });
    horagai(a, t0 + 0.9, 233, 1.45, 0.45, out);
  }, true),
  // the horo riders' hooves galloping in
  police: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.police * K.sengoku.police);
    for (let s = 0; s < SIREN_LEN - 0.3; s += 0.37) {
      const v = Math.min(1, 0.25 + s * 0.45);
      for (const [o, k] of [[0, 0.8], [0.055, 0.7], [0.14, 1], [0.195, 0.85]]) hoof(a, t0 + s + o, v * k, out);
    }
  }, true),

  // Ambience
  // the temple bell, one deep strike (dawn and dusk)
  bell: V(12, (a, t0, d) => bonsho(a, t0, 78, 1, amb(a, d, K.sengoku.bell), 11)),
  // a packhorse train's bells, its hooves on the road
  packbells: V(2, (a, t0, d) => {
    const r = rng(d.seed || 19);
    const out = amb(a, d, K.sengoku.packbells);
    for (let i = 0; i < 6; i++) { const s = t0 + i * 0.3 + r() * 0.03; umasuzu(a, s, 0.8 + r() * 0.2, out, r); hoof(a, s, 0.2, out); }
  }),
  // the drill ground, far off: a matchlock volley, a drum
  volley: V(2.6, (a, t0, d) => {
    const r = rng(d.seed || 23);
    const far = chain(a, echo(a, amb(a, d, K.sengoku.volley * 0.7), 0.32, 0.35, 1400, 3.5), [['lowpass', 2200, 0.7]]);
    for (let i = 0; i < 7; i++) shot(a, t0 + r() * 0.45, 0.5 + r() * 0.5, far);
    taiko(a, t0 + 1.2, 0.7, far, { f0: 64 });
    taiko(a, t0 + 1.6, 0.6, far, { f0: 64 });
  }),
  // the kido's gates shutting at nightfall: their hinges, the slam, the bar dropped home
  gates: V(2, (a, t0, d) => {
    const r = rng(d.seed || 29);
    const out = amb(a, d, K.sengoku.gates);
    creak(a, t0, 0.7, 0.06, out, r, { f: 330, rate: [15, 9], q: 8 });
    thud(a, t0 + 0.72, 1, out, 72, 0.3);
    noise(a, t0 + 1.05, 0.35).connect(chain(a, strike(a, out, t0 + 1.05, 0.12, 0.35, 0.05), [['bandpass', 700, 1.5]]));
    thud(a, t0 + 1.42, 0.55, out, 160, 0.1);
  }),
  // watch-fires and torches, close up
  crackle: V(2.5, (a, t0, d) => crackle(a, t0, 2.5, 0.5, amb(a, d, K.sengoku.crackle), rng(d.seed || 31))),
};

const MEIJI = {
  // M36 start: rising shamisen pair (A4 -> E5), with a soft cornet doubling the top note
  start: V(0.7, (a, t0) => {
    const master = straight(a, K.meiji.start);
    const sh = body(a, 'shamisen', master);
    pluckString(a, t0, 69, 0.85, 'shamisen', sh);
    pluckString(a, t0 + 0.13, 76, 0.95, 'shamisen', sh);
    brass(a, t0 + 0.13, 76, 0.36, 0.22, 'cornet', master);
  }, true),
  // M36 done: a shop desk bell struck twice, the second lower
  done: V(1.8, (a, t0) => {
    const out = straight(a, K.meiji.done);
    deskBell(a, t0, 1568, 1, out);
    deskBell(a, t0 + 0.28, 1318.5, 0.92, out);
  }, true),
  // M36 blocked: a telegraph sounder — click-clack, click-clack
  blocked: V(0.5, (a, t0) => {
    const out = straight(a, K.meiji.blocked);
    telegraph(a, t0, 1, out);
    telegraph(a, t0 + 0.2, 0.92, out);
  }, true),
  // M36 error: a short falling steam whistle
  error: V(0.75, (a, t0) => {
    steamWhistle(a, t0, 520, 0.56, 1, straight(a, K.meiji.error), { fall: true });
  }, true),
  // M36 bus: horse omnibus hooves slowing on macadam and the conductor's rappa horn
  bus: V(1.1, (a, t0, d) => {
    const out = place(a, d, LOUD.bus * K.meiji.bus);
    for (const [s, v] of [[0.02, 0.85], [0.16, 0.75], [0.33, 0.65], [0.54, 0.5]]) hoof(a, t0 + s, v, out);
    brass(a, t0 + 0.26, 62, 0.16, 0.42, 'rappa', out);
    brass(a, t0 + 0.44, 67, 0.36, 0.5, 'rappa', out);
  }),
  // M36 cheer (Kokugikan): sumo crowd with taiko roll, plus a bright bugle call at the top
  cheer: V(3.2, (a, t0, d) => {
    const r = rng(d.seed || 1);
    const out = place(a, d, LOUD.cheer * K.meiji.cheer);
    roar(a, t0 + 0.15, 3.4, 1, out, r);
    const drum = chain(a, amp(a, out, 0.5), [['lowpass', 1400, 0.7]]);
    const T = [0, 0.42, 0.74, 0.98, 1.17, 1.32, 1.45, 1.56, 1.66, 1.75, 1.84, 1.93, 2.02, 2.16];
    T.forEach((s, i) => taiko(a, t0 + 0.2 + s, i === T.length - 1 ? 1 : 0.45 + 0.4 * (i / T.length), drum, { f0: 70, damp: i === T.length - 1 ? 1 : 0.5 }));
    for (const [s, m, dur] of [[0.35, 67, 0.16], [0.53, 71, 0.16], [0.71, 74, 0.2], [0.93, 79, 0.55]]) {
      brass(a, t0 + s, m, dur, 0.26, 'bugle', out);
    }
  }),
  // M36 fire: the suriban fire bell with the steam pump chuffing under it
  fire: V(SIREN_LEN, (a, t0, d) => {
    const out = place(a, d, LOUD.fire * K.meiji.fire);
    const r = rng(d.seed || 5);
    let i = 0;
    for (let s = 0; s < SIREN_LEN - 0.3; s += 0.115 + r() * 0.02, i++) {
      const v = (i % 2 ? 0.7 : 1) * Math.min(1, 0.4 + s * 1.5) * (s > SIREN_LEN - 0.9 ? (SIREN_LEN - 0.3 - s) / 0.6 : 1);
      hansho(a, t0 + s, i % 2 ? 668 : 660, v * 0.85, out, 0.45);
    }
    for (let s = 0.06; s < SIREN_LEN - 0.25; s += 0.21) {
      const v = Math.min(1, 0.35 + s * 0.6) * (s > SIREN_LEN - 0.85 ? (SIREN_LEN - 0.2 - s) / 0.65 : 1);
      steamChuff(a, t0 + s, v * 0.85, out, 0.12);
    }
  }, true),
  // M36 police: a junsa's police whistle, two short blasts echoing between brick fronts
  police: V(SIREN_LEN, (a, t0, d) => {
    const out = echo(a, place(a, d, LOUD.police * K.meiji.police), 0.17, 0.26, 2600, SIREN_LEN + 1);
    policeWhistle(a, t0 + 0.08, 0.34, 1, out);
    policeWhistle(a, t0 + 0.56, 0.52, 0.95, out);
  }, true),

  // M59 Ambience
  noongun: V(4, (a, t0, d) => {
    const out = echo(a, amb(a, d, K.meiji.noongun), 0.34, 0.36, 1200, 4);
    noonGun(a, t0, 1, out);
  }),
  duskbell: V(12, (a, t0, d) => bonsho(a, t0, 86, 1, amb(a, d, K.meiji.duskbell), 10)),
  gogai: V(1.6, (a, t0, d) => {
    const r = rng(d.seed || 37);
    const out = amb(a, d, K.meiji.gogai);
    for (let i = 0; i < 4; i++) suzu(a, t0 + i * 0.26, 0.85 + (i % 2) * 0.15, out, r);
  }),
  rickshaw: V(2, (a, t0, d) => {
    const r = rng(d.seed || 41);
    const out = amb(a, d, K.meiji.rickshaw);
    creak(a, t0 + 0.08, 1.5, 0.045, out, r, { f: 520, rate: [22, 18], q: 8 });
    for (let i = 0; i < 7; i++) thud(a, t0 + i * 0.24, 0.24 + (i % 2) * 0.06, out, 195, 0.05);
  }),
  steamer: V(2.6, (a, t0, d) => {
    const r = rng(d.seed || 43);
    const out = amb(a, d, K.meiji.steamer);
    lap(a, t0, 2.4, 0.06, out, r);
    steamWhistle(a, t0 + 0.2, 235, 0.95, 0.85, out, { chord: [1, 1.19] });
  }),
  trainwhistle: V(2.4, (a, t0, d) => {
    const out = amb(a, d, K.meiji.trainwhistle);
    steamWhistle(a, t0 + 0.05, 587, 0.55, 0.85, out, { chord: [1, 1.26] });
    steamWhistle(a, t0 + 0.72, 587, 0.85, 0.9, out, { chord: [1, 1.26] });
    for (let i = 0; i < 5; i++) steamChuff(a, t0 + 0.2 + i * 0.34, 0.45, out, 0.11);
  }),
  millwhistle: V(2.8, (a, t0, d) => {
    const out = echo(a, amb(a, d, K.meiji.millwhistle), 0.28, 0.3, 1800, 3.2);
    steamWhistle(a, t0, 310, 1.9, 0.9, out, { chord: [1, 1.2, 1.5] });
  }),
  geta: EDO.geta,
};

const VOICES = { edo: EDO, sengoku: SENGOKU, meiji: MEIJI };

export { VOICES, edoCount };
