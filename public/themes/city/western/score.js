// Western's band (W59): Main Street Saturday (day: fiddle and banjo with guitar and jaw harp, D Mixolydian feel, 104 bpm)
// and Lanterns on the Prairie (night: solo harmonica with soft guitar and distant fiddle, A Dorian/minor, 60 bpm).
import { banjo, fiddle, guitar, harmonica, jawharp, cowbell } from './instruments.js';

const DAY = {
  id: 'mainstreet', when: 'day', bpm: 104, beats: 16,
  ev: [
    // banjo roll
    ...[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].flatMap((b) => [0, 0.5].map((o, i) => [b + o, [62,66,69,74][(b + i) % 4], 0.35, 'banjo', i ? 0.55 : 0.85])),
    // fiddle melody
    ...[[0,74,0.5],[0.5,76,0.5],[1,78,1],[2,76,0.5],[2.5,74,0.5],[3,72,1],[4,74,0.5],[4.5,76,0.5],[5,78,0.5],[5.5,81,0.5],[6,79,1],[8,81,0.5],[8.5,79,0.5],[9,78,1],[10,76,0.5],[10.5,74,0.5],[11,72,1],[12,69,0.5],[12.5,72,0.5],[13,74,1],[14,72,0.5],[14.5,69,0.5],[15,67,1]].map(([b,m,d]) => [b,m,d,'fiddle',0.7]),
    // guitar bass/chop
    ...[0,2,4,6,8,10,12,14].flatMap((b) => [[b, 50, 0.5, 'guitar', 0.75], [b+1, 57, 0.2, 'guitar', 0.35]]),
    // jaw harp accents
    ...[1,5,9,13].map((b) => [b+0.5, 50, 0.15, 'jawharp', 0.25]),
  ],
};

const NIGHT = {
  id: 'lanterns', when: 'night', bpm: 60, beats: 16,
  ev: [
    ...[[0,[45,57,64]],[4,[43,55,62]],[8,[41,53,60]],[12,[45,57,64]]].flatMap(([b,ch]) => ch.flatMap((m,i) => [0,1.5].map((k) => [b+k+i*0.12, m, 1.4, 'guitar', i===0?0.5:0.35]))),
    ...[[0,69,1],[1,72,1],[2,74,2],[4,76,1],[5,74,1],[6,72,2],[8,69,1],[9,67,1],[10,65,2],[12,67,1],[13,69,1],[14,72,2]].map(([b,m,d]) => [b,m,d,'harmonica',0.6]),
    ...[6,14].map((b) => [b+0.5, 81, 1.2, 'fiddle', 0.18]),
  ],
};
const TUNES = { day: DAY, night: NIGHT };
const FLAT = (t) => t.ev.slice().sort((a, b) => a[0] - b[0]);

function score(audio, out, { order = () => 'turn', dark = () => false } = {}) {
  const master = audio.createGain(); master.gain.value = 0; master.connect(out);
  const live = [];
  const a = new Proxy(audio, { get(ctx, k) { if (k === 'createOscillator' || k === 'createBufferSource') { return () => { const s = ctx[k](); const stop = s.stop.bind(s); s.stop = (when) => { live.push({ stop, end: when }); stop(when); }; return s; }; } const v = ctx[k]; return typeof v === 'function' ? v.bind(ctx) : v; } });
  let tune = TUNES[dark() ? 'night' : 'day']; let ev = FLAT(tune); let spb = 60 / tune.bpm; let t0 = a.currentTime + 0.2; let i = 0;
  const AHEAD = 3;
  const step = () => {
    const now = a.currentTime;
    for (let j = live.length - 1; j >= 0; j--) if (live[j].end <= now) live.splice(j, 1);
    for (;;) {
      if (i >= ev.length) { const next = t0 + tune.beats * spb + 2.5; if (next > now + AHEAD) return; tune = order() === 'turn' ? (tune === DAY ? NIGHT : DAY) : TUNES[dark() ? 'night' : 'day']; ev = FLAT(tune); spb = 60 / tune.bpm; t0 = next; i = 0; }
      const [beat, midi, dur, voice, vel] = ev[i]; const at = t0 + beat * spb; if (at > now + AHEAD) return; if (at < now + 0.02) { t0 += now + 0.08 - at; continue; }
      const bus = master;
      if (voice === 'banjo') banjo(a, at, midi, vel, bus, { dur: Math.max(0.2, dur * spb * 1.5) });
      else if (voice === 'fiddle') fiddle(a, at, midi, dur * spb, vel, bus);
      else if (voice === 'guitar') guitar(a, at, midi, vel, bus, { dur: Math.max(0.4, dur * spb * 2) });
      else if (voice === 'harmonica') harmonica(a, at, midi, dur * spb, vel, bus);
      else if (voice === 'jawharp') jawharp(a, at, hz(midi), vel, bus, { up: true });
      else if (voice === 'cowbell') cowbell(a, at, vel, bus);
      i++;
    }
  };
  step(); const timer = setInterval(step, 350);
  master.gain.setValueAtTime(0, a.currentTime); master.gain.linearRampToValueAtTime(0.32, a.currentTime + 0.4);
  return () => { clearInterval(timer); const now = a.currentTime; master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now); master.gain.linearRampToValueAtTime(0, now + 0.15); for (const l of live) if (l.end > now + 0.2) try { l.stop(now + 0.2); } catch {} live.length = 0; setTimeout(() => { try { master.disconnect(); } catch {} }, 400)?.unref?.(); };
}

export { TUNES, score };
