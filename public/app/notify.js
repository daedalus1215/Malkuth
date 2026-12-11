// Sound and notifications.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { store } from '../app.js';
import { playMusic } from './music.js';

let audio = null;
function unlockAudio() {
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    getTheme().prepare?.(audio);
  } catch { /* no audio */ }
  playMusic();
}

/**
 * The current theme's sound for an event: 'done', 'blocked', 'error', or 'start' (a worker arrives); and its units'
 * responses: 'select' (you picked one out), 'ack' (you gave it orders), 'annoyed' (you won't stop clicking it).
 * Every theme plays through the one volume: the audio it's given sends to it, not straight to the speakers.
 */
const RESPONSES = new Set(['select', 'ack', 'annoyed']);
let master = null;
let mixed = null;
function chime(kind, id = null, key = null, detail = {}) {
  if (!audio || audio.state !== 'running' || !store.sound) return;
  if (RESPONSES.has(kind) && !store.responses) return;
  if (!master) {
    master = audio.createGain();
    master.connect(audio.destination);
    mixed = new Proxy(audio, {
      get: (ctx, k) => (k === 'destination' ? master : typeof ctx[k] === 'function' ? ctx[k].bind(ctx) : ctx[k]),
    });
  }
  master.gain.value = store.soundVol;
  try { getTheme().sound(mixed, kind, { key, ...detail }); } catch (err) { console.warn('sound', err); }
}

/** A worker picked out on the map or in the list answers; one clicked again and again gets annoyed, as in the game. */
let picks = { id: null, n: 0, at: 0 };
function answer(id) {
  if (!id) return;
  const now = Date.now();
  picks = picks.id === id && now - picks.at < 1500 ? { id, n: picks.n + 1, at: now } : { id, n: 1, at: now };
  chime(picks.n >= 4 ? 'annoyed' : 'select', id);
}

export { audio, unlockAudio, chime, answer };
