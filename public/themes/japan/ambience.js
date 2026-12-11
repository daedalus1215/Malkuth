// Japan's Ambience lists (docs/specs/japan-theme.md §3.5, §5.7), for Town flow's scheduler: what's heard of each era's
// town now and then, from where on the map (null: far off, at half). Bells on their hours; the rest by day, after dark
// or zoomed in close, as the era has them.
import { earned, PLACES } from './landmarks.js';
import { worksOf } from './works.js';
import { zoneOf } from '../../townflow/stores.js';

const plotsOf = (w) => [...(w?.plots?.values?.() || [])];
/** The nearest ward to the camera's middle that has earned its bell: the bell's place there, or null (heard far off). */
function bellAt(w, era) {
  const lot = (p) => w?.lotInfo?.(p.key)?.allTimeMs;
  const [x0, y0, x1, y1] = PLACES.statue;
  const wards = plotsOf(w).filter((p) => earned(era, lot(p)) >= 1);
  if (!wards.length) return null;
  const p = wards[0];
  return { gx: p.ox + (x0 + x1) / 2, gy: p.oy + (y0 + y1) / 2 };
}
/** A ward's kido (its corner on the main way), or null. */
const kidoAt = (w) => { const p = plotsOf(w)[0]; return p ? { gx: p.ox + 10.6, gy: p.oy + 9.2 } : null; };
/** The camera's middle on the map (for what's heard only close up, about you). */
const here = (w) => (w?.screenToWorld && w.W ? (([gx, gy]) => ({ gx, gy }))(w.screenToWorld(w.W / 2, w.H / 2)) : null);
const day = (c) => (c?.dark ?? 0) < 0.3;
const night = (c) => (c?.dark ?? 0) > 0.5;
const close = (c) => (c?.zoom ?? 1) >= 1.4;

function ambienceOf(era, seen) {
  const w = () => seen()?.w;
  if (era === 'edo') return [
    { kind: 'bell', hours: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22], where: () => bellAt(w(), era) }, // (the time bell, every two hours)
    { kind: 'watch', when: night, where: () => kidoAt(w()) }, // (the night watch's kanabō, passing a kido)
    { kind: 'geta', when: (c) => close(c) && !night(c), where: () => here(w()) },
    { kind: 'peddler', when: day },
    { kind: 'windchime', when: night }, // (the night soba stall)
    { kind: 'oar', when: (c) => !night(c) },
  ];
  return [
    { kind: 'bell', hours: [6, 18], where: () => bellAt(w(), era) }, // (the temple bell, at dawn and dusk)
    { kind: 'packbells', when: day },
    { kind: 'volley', when: (c) => day(c) && plotsOf(w()).some((p) => zoneOf(p.key) === 'industry' && worksOf(p, era) === 'smithy') }, // (from the gun smithy)
    { kind: 'gates', when: (c) => c?.hour >= 20.5 && c?.hour < 20.6, where: () => kidoAt(w()) }, // (once, as night falls)
    { kind: 'crackle', when: (c) => night(c) && close(c), where: () => here(w()) },
  ];
}

export { ambienceOf };
