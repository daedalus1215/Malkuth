// Japan: a castle town that grows with the day's work (docs/specs/japan-theme.md §4). One theme on Town flow with an
// era for each of its sheets, Sengoku and Edo; the Era setting (kept as malkuth.japan.era, ?era= for one visit, Edo
// unless it says) wears the whole sheet live, through Town flow's wear, with no reload: the town and every agent's
// tokens are the same, so each building stands at the same point on the new era's ladder. Each sheet words its own
// settings (Words, and Keep or Celebration), kept per era; Ambience and Tunes are one for all of Japan, and its music is
// the worn era's score (score.js). Out of the picker (?theme=japan) till both eras are drawn: each starts on City's
// drawing hooks.
import { townTheme } from '../townflow/theme.js';
import SENGOKU from './japan/sengoku.js';
import EDO from './japan/edo.js';
import { SHEET as CITY } from './city.js';
import { paletteOf, lookOf, materialsOf } from './japan/palettes.js';
import { drawGround } from './japan/ground.js';
import { drawKeep, keepShadow } from './japan/keep.js';
import { eraRoster } from './japan/traffic.js';
import { setPeople } from './japan/people.js';
import { eraScenery } from './japan/scenery.js';
import { eraRiver } from './japan/river.js';
import { eraRim } from './japan/rim.js';
import { signOf } from './japan/sign.js';
import { useBridges } from './city/js/bridges.js';
import { earned, landmarkScenery, landmarksOf, EDO_SPARKS, celebrate } from './japan/landmarks.js';
import { useSparks, drawShows } from './city/js/landmarks.js';
import { catalogOf, artOf, ownKinds, well } from './japan/build.js';
import { lotPower } from '../townflow/power.js';
import { VOICES } from './japan/sound.js';
import { score as eraScore } from './japan/score.js';
import { ambienceOf } from './japan/ambience.js';
import { hourNow, darkNow } from '../townflow/light.js';

let SEEN = null; // (the world as the pulse last saw it, for Ambience: where its sounds are heard from)
const seen = () => SEEN;
import { addKinds, useItemArt, reshow } from './city/js/build.js';
import { useRoster } from '../townflow/traffic.js';
import { useLook } from '../townflow/light.js';
import { setMaterials } from '../fieldguide/japan.js';

const ERAS = [SENGOKU, EDO]; // (in time order: adding an era is a new sheet and a line here)
const DEFAULT_ERA = 'edo';
const eraOf = (sheet) => sheet.id.split('.')[1];
const known = (id) => ERAS.some((s) => eraOf(s) === id);

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const asked = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('era') : null;
let ERA = known(asked) ? asked : known(load('malkuth.japan.era', null)) ? load('malkuth.japan.era', null) : DEFAULT_ERA;
let AMBIENCE = load('malkuth.japan.ambience', true) !== false;
const ORDERS = ['turn', 'hour']; // (Tunes: the era's in turn, or the hour's: the day's by day, the night's after dark)
let ORDER = ORDERS.includes(load('malkuth.japan.tunes', null)) ? load('malkuth.japan.tunes', null) : 'turn';

const sheetOf = (era) => ERAS.find((s) => eraOf(s) === era);
/** An era's setting (its sheet's settings: key), as kept for that era, or its default. */
function settingOf(era, key) {
  const s = sheetOf(era).settings.find((x) => x.key === key);
  const v = load(`malkuth.japan.${era}.${key}`, null);
  return s.choices.some(([c]) => c === v) ? v : s.default;
}
/**
 * The sheet as worn, its settings in: its palette (the look worn with it, the materials remapped, the ground in its
 * colours, the backdrop laid again when it changes), and with Words on English the plain words only.
 */
function dressed(sheet) {
  const era = eraOf(sheet);
  const id = settingOf(era, 'palette');
  const pal = paletteOf(era, id);
  const english = settingOf(era, 'words') === 'english';
  const base = era === 'edo' && settingOf(era, 'keep') === 'base';
  const roster = eraRoster(era, CITY.roster);
  const people = settingOf(era, 'people'); // (drawn, modelled or modelled unlined: people.js)
  const w = sheet.words;
  const f = sheet.features;
  const scenery = eraScenery(era, f);
  const river = eraRiver(era);
  const art = artOf(era);
  return {
    ...sheet,
    words: english ? { ...w, agent: w.agentPlain || w.agent, ticketName: 'coins', ticketIcon: 'coins', news: { ...w.news, ...w.newsPlain } } : w,
    voices: VOICES[era], // (its eight cues, and its Ambience's sounds)
    ambience: ambienceOf(era, seen),
    wear(ctx) {
      CITY.wear.call(this, ctx);
      useLook(lookOf(pal));
      setMaterials(materialsOf(pal));
      setPeople(people, settingOf(era, 'police'));
      useRoster(roster); // (its people on foot, its kago, its carts or packhorse trains, its responders)
      useBridges(river); // (its bridges and boats)
      useSparks(era === 'edo' ? EDO_SPARKS : null); // (Edo's river-opening fireworks: orange and gold only)
      useItemArt(art, { streetFootbridges: false }); // (its Build menu's pieces, as it draws them; its footbridges over the river only)
      reshow(); // (what's built, as it shows it)
    },
    features: {
      ...f,
      pulse: { ...f.pulse, backdropKey: (w2) => { SEEN = { w: w2, ctx: { hour: hourNow(), dark: darkNow(), zoom: w2?.cam?.z ?? 1 } }; return `${f.pulse.backdropKey(w2)}|${era}.${id}`; } },
      ways: { ...f.ways, ...waysOf(scenery), drawGround: (g, tiles, bounds) => drawGround(g, tiles, bounds, era, pal) }, // (a ward's scenery is the keep's, below: Town flow lays ways over headquarters)
      rim: { drawEdges: eraRim(pal) }, // (City's island, recoloured)
      build: { // (its Build menu: its pieces, named, in its rows; City's rules)
        ...f.build,
        catalog: () => catalogOf(era, f.build.catalog, english, f.build.tickets().have),
      },
      landmarks: { // (the era's four, on City's hours; the moment one's earned, its celebration, silent)
        landmarksOf: landmarksOf(era, english),
        drawAir: era === 'edo' ? drawShows : celebrate(settingOf(era, 'celebration')),
      },
      headquarters: { // (the castle keep on every ward, whatever its zone: Edo's Keep setting, standing or its base only)
        ...f.headquarters,
        drawBuilding: (ctx, p, o) => drawKeep(ctx, p, { era, base, t: o?.t || 0, crowned: earned(era, o?.lot?.allTimeMs) >= 4 }),
        drawPlotShadow: (ctx, p) => { keepShadow(ctx, p, { base }); sheet.agentShadows?.(ctx, p); },
        drawSign: signOf(era), // (the ward's: Edo's kōsatsu, Sengoku's lashed plank)
        plotScenery: (p, lot) => [ // (a ward's: its kido, its trees, no cars; the era's landmarks for City's)
          ...scenery.plotScenery(p, lot).filter((x) => !['statue', 'arch', 'garden'].includes(x.kind)),
          ...landmarkScenery(p, earned(era, lot?.allTimeMs), era, { busy: true }),
          ...(era === 'edo' && lotPower(p.key).on ? [{ kind: 'well', d: p.ox + p.oy + 9.2, draw: (ctx) => well(ctx, p.ox + 4.6, p.oy + 4.6) }] : []), // (fed by the aqueduct: a well at its door)
        ],
      },
    },
  };
}
/** The era's scenery hooks for its ways: all but a ward's scenery (headquarters' hook, with its landmarks). */
const waysOf = ({ plotScenery, ...ways }) => ways;
const THEMES = new Map(); // (each era's theme as Town flow puts it together, made again when its words change)
const themeOf = (era) => {
  if (!THEMES.has(era)) THEMES.set(era, townTheme(dressed(sheetOf(era)), { ambienceOn: () => AMBIENCE, seen }));
  return THEMES.get(era);
};

for (const s of ERAS) addKinds(ownKinds(eraOf(s))); // (each era's own pieces, with no City piece: City's build rules take them)
for (const s of ERAS) themeOf(eraOf(s)); // (both known to Town flow from the first: each one's looks come and go with the town)

// favicons, per era, showing its keep
const icon = (bg, wall, roof, gold) => "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'>"
  + `<rect x='2' y='2' width='60' height='60' rx='12' fill='%23${bg}'/>`
  + "<path d='M14 54h36l-4-10H18z' fill='%238b8478'/>" // (the stone base)
  + `<rect x='20' y='32' width='24' height='12' fill='%23${wall}'/><path d='M14 34l18-8 18 8z' fill='%23${roof}'/>`
  + `<rect x='24' y='20' width='16' height='8' fill='%23${wall}'/><path d='M19 22l13-7 13 7z' fill='%23${roof}'/>`
  + `<path d='M23 14l9-5 9 5z' fill='%23${roof}'/><circle cx='22' cy='13' r='1.8' fill='%23${gold}'/><circle cx='42' cy='13' r='1.8' fill='%23${gold}'/>`
  + '</svg>';
const FAVICON = { edo: icon('2b3a67', 'f4f1e8', '6f747a', 'd9b24a'), sengoku: icon('c0392b', '1d1d1f', 'd9b24a', 'f2cf5b') };

const OWN = {
  id: 'japan',
  label: 'Japan',
  description: "A castle town that grows with the day's work",
  family: 'city', // (City's light-panel rule)
  get sheet() { return themeOf(ERA) && `japan.${ERA}`; },
  get favicon() { return FAVICON[ERA]; },
  /** The eras, in time order: [{ id, label, dates }]. */
  eras: () => ERAS.map((s) => ({ id: eraOf(s), label: s.era.label, dates: s.era.dates })),
  era: () => ERA,
  /** Wears era id (kept; one not known: as it was). The app puts the theme on again: Town flow wears the sheet. */
  setEra(id) {
    if (!known(id)) return false;
    ERA = id;
    save('malkuth.japan.era', id);
    return true;
  },
  /** The era's own settings, worded by its sheet, as kept: [{ key, label, choices, value }]; legend: its name. */
  eraSettings: () => ({ legend: sheetOf(ERA).era.label, list: sheetOf(ERA).settings.map((s) => ({ ...s, value: settingOf(ERA, s.key) })) }),
  setEraSetting(key, value) {
    save(`malkuth.japan.${ERA}.${key}`, value);
    THEMES.delete(ERA); // (its words may have changed: put together again)
  },
  ambience: () => AMBIENCE,
  setAmbience(on) { AMBIENCE = !!on; save('malkuth.japan.ambience', AMBIENCE); },
  /** Its music (the app's theme.score): the worn era's tunes, the hour's first, then as Tunes has it (spec §5.8). */
  score: (audio, out) => eraScore(audio, out, { era: ERA, order: () => ORDER, dark: () => darkNow() > 0.5 }),
  musicOrder: () => ORDER,
  /** Tunes: 'turn' or 'hour' (one not known: as it was), from the next tune on. */
  setMusicOrder(v) {
    if (!ORDERS.includes(v)) return false;
    ORDER = v;
    save('malkuth.japan.tunes', v);
    return true;
  },
};

// the theme the world wears: Japan's own, and for everything else, the era's (Town flow's, from its sheet)
const japan = new Proxy(OWN, {
  get: (o, k) => (k in o ? Reflect.get(o, k) : themeOf(ERA)[k]),
  has: (o, k) => k in o || k in themeOf(ERA),
});

export default japan;
