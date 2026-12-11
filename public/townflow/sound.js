// Town flow's sound (spec §2.2, §3.5): the cue queue (what happens on the map, for the app to play while the sound's
// on), where a point on the map is heard from, and the voices: a sheet keys its voices by the flow's cue names, and
// the flow plays whichever the sheet has. It also keeps how long a status chime or a responder's cue goes on, for
// Ambience to wait out. Moved from City's sound.js, unchanged.
import { iso, clamp } from '../draw.js';
import { onWear } from './wear.js';

const CUES = []; // (for the app to play: the sheet's cues() takes them, four times a second)
/**
 * Where map point (gx, gy) is heard from, as the world's camera has it: { seen (it's on the screen), pan (-1 at the
 * screen's left to 1 at its right, gently), near (1 close up, less the further out you're looking) }.
 */
function heardAt(w, gx, gy) {
  if (!w?.cam || !w.W || !w.H) return { seen: true, pan: 0, near: 1 };
  const [px, py] = iso(gx, gy);
  const sx = (px - w.cam.x) * w.cam.z + w.W / 2;
  const sy = (py - w.cam.y) * w.cam.z + w.H / 2;
  return { seen: sx > -40 && sx < w.W + 40 && sy > -40 && sy < w.H + 80, pan: clamp((sx / w.W) * 2 - 1, -1, 1) * 0.6, near: clamp(w.cam.z / 1.2, 0.35, 1) };
}
/** Puts a cue up for the app to play (kind: one of the flow's cue names), heard from where it is: { pan, near }, and seed. */
function cue(kind, { pan = 0, near = 1, level } = {}, seed = 1) {
  if (CUES.length < 8) CUES.push(level == null ? { kind, pan, near, seed } : { kind, pan, near, seed, level }); // (a page left a long while unplayed: no pile)
}
/**
 * The cues to play now (the sheet's cues(), four times a second), Ambience's due ones put up first (amb: ambience(),
 * w: the world, for where each is heard from; ctx: { hour, dark, zoom }): one off the screen or with nowhere is heard
 * far off, at half.
 */
function takeCues(amb, w, ctx) {
  for (const a of amb?.tick(Date.now(), w, ctx) || []) {
    const at = a.at ? heardAt(w, a.at.gx, a.at.gy) : null;
    cue(a.kind, at?.seen ? { pan: at.pan, near: at.near, level: a.level } : { pan: 0, near: 0.5, level: a.level }, a.seed);
  }
  return CUES.splice(0);
}

let HUSH = -Infinity; // (the clock, ms, till a status chime or a responder's cue has finished)
/** Whether a status chime or a responder's cue is still playing (Ambience waits), at clock ms now. */
const hushed = (now = Date.now()) => now < HUSH;
/**
 * The sheet's voices, as the app's theme.sound: voices[kind] = { play(audio, t0, detail), len (seconds it goes on),
 * hush (whether Ambience waits it out: the status chimes and the responders') }. A kind the sheet has no voice for
 * is silent.
 */
function voicesOf(voices) {
  return function sound(audio, kind, detail = {}) {
    const t0 = audio.currentTime;
    const v = voices[kind];
    if (!v) return;
    if (v.hush) HUSH = Math.max(HUSH, Date.now() + (v.len || 0) * 1000);
    v.play(audio, t0, detail);
  };
}

export { CUES, heardAt, cue, takeCues, hushed, voicesOf };

onWear(() => { CUES.length = 0; HUSH = -Infinity; }); // (worn again: nothing left to play from the last)
