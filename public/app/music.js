// Music: the theme's tracks or its score.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { store, world } from '../app.js';
import { $, save } from './util.js';
import { toast } from './panels.js';
import { select } from './selection.js';
import { audio, chime } from './notify.js';
import { setAlertStep } from './keyboard.js';
import { recordAlert } from './alertlog.js';

// A theme with music (theme.music: its tracks) plays them in turn, quietly, while the music's on. Off by default.
// One that makes its own (theme.score(audio, out): it plays into out and gives back what stops it, as the park's band
// organ does) plays through the same volume.
let musicEl = null;
let track = 0;
let scoring = null; // the score playing: { theme, sheet, out, stop }
function hasMusic(t = getTheme()) { return !!(t.score || (t.music || []).length); }
function stopScore() {
  const s = scoring;
  scoring = null;
  if (!s) return;
  try { s.stop(); } catch (err) { console.warn('music', err); }
  setTimeout(() => s.out.disconnect(), 500); // (once it's faded out)
}
function playMusic() {
  const theme = getTheme();
  const list = theme.music || [];
  const btn = $('#btn-music');
  btn.hidden = !hasMusic(theme);
  btn.setAttribute('aria-pressed', String(store.music));
  btn.classList.toggle('off', !store.music);
  if (scoring && (scoring.theme !== theme || scoring.sheet !== theme.sheet || !store.music)) stopScore(); // (another sheet, as Japan's era: its own)
  if (!store.music || !hasMusic(theme)) {
    musicEl?.pause();
    return;
  }
  if (theme.score) {
    musicEl?.pause();
    if (!audio) return; // (the first click makes the audio: unlockAudio comes back here)
    if (!scoring) {
      const out = audio.createGain();
      out.gain.value = store.musicVol;
      out.connect(audio.destination);
      try { scoring = { theme, sheet: theme.sheet, out, stop: theme.score(audio, out) }; } catch (err) { console.warn('music', err); out.disconnect(); return; }
    }
    scoring.out.gain.setTargetAtTime(store.musicVol, audio.currentTime, 0.05);
    if (audio.state === 'suspended') audio.resume().catch(() => {}); // (turned on with Shift+M: see below)
    return;
  }
  if (!musicEl) {
    musicEl = new Audio();
    musicEl.addEventListener('error', () => toast(`The music couldn't be played (${musicEl.error?.message || 'its file did not load'}).`, true));
    musicEl.addEventListener('ended', () => {
      track = (track + 1) % Math.max(1, (getTheme().music || []).length);
      playMusic();
    });
  }
  musicEl.volume = store.musicVol;
  const src = list[track % list.length];
  if (musicEl.src !== src) musicEl.src = src;
  musicEl.play().catch(() => { /* needs a click first: unlockAudio tries again */ });
}

function alertFor(a, kind, other = null) {
  chime(kind === 'stuck' || kind === 'conflict' ? 'error' : kind, a.id);
  world.ping?.(a.id, kind); // and it's pinged on the map, where it is
  store.alerts = recordAlert(store.alerts, { id: a.id, kind, at: Date.now() });
  save('malkuth.alerts', store.alerts); // (§10: kind + timestamp persist across reload)
  setAlertStep(0);
  if (!store.notify) return;
  if (document.visibilityState === 'visible' && document.hasFocus()) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const who = a.title || a.name;
  const title = kind === 'blocked' ? `${who} needs you` : kind === 'stuck' ? `${who} looks stuck`
    : kind === 'conflict' ? `${who} and ${other?.name || 'another agent'} are editing the same files`
      : kind === 'error' ? `${who} errored` : a.question ? `${who} has a question` : `${who} finished`;
  const body = kind === 'stuck' ? a.stuck?.text : kind === 'conflict' ? (other?.files || []).join(', ') : a.activity;
  const n = new Notification(title, {
    body: body || '',
    tag: a.id,
    silent: true,
  });
  n.onclick = () => {
    window.focus();
    select(a.id);
    n.close();
  };
}

// (set from the other modules: what's imported can't be assigned to)
const setTrack = (v) => (track = v);

/** The music button, and the music's own controls. (Once, as the page loads: app.js.) */
function bindMusic() {
  $('#btn-music').addEventListener('click', () => {
    store.music = !store.music;
    save('malkuth.music', store.music);
    playMusic();
  });
  // A key the browser doesn't count as a gesture (Shift alone) can make the audio before it's let play, and the score
  // plays through it: the next key or click that does count starts it.
  for (const kind of ['pointerdown', 'keydown']) {
    addEventListener(kind, () => { if (scoring && audio?.state === 'suspended') audio.resume().catch(() => {}); });
  }
}

export { musicEl, hasMusic, playMusic, alertFor, setTrack, bindMusic };
