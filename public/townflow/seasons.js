// Town flow's seasons (spec §17; Japan spec §2.2: the third optional feature, keeps.seasons). A sheet that keeps them
// (Warcraft Town's Human lands) has all four through the year; one that doesn't (City, Edo, Sengoku) is always summer,
// with no snow and no Season section in the Options. What season it is, is the flow's, never the sheet's (ADR 0001):
// the calendar (the northern year: winter from December through February), or one season always (the Options'
// Season, the app's malkuth.season), or ?season= in the address; and whether snow falls in winter or only lies (the
// Options' In winter, malkuth.snow). Each frame the season is looked at again, so the calendar turns at midnight with
// the page open. The snow's colour is the sheet's look's (its palette's: townflow/light.js sets it each frame).

const SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
const FORCED = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('season') : null;

let KEPT = false; // (whether the sheet worn keeps seasons: keeps.seasons)
let PREF = 'calendar'; // (the Options' Season)
let FALLS = true; // (the Options' In winter: snow falls, or only lies)
let NOW = 'summer'; // (the season, as this frame has it)
let TURNED = 0; // (how many times it's turned: what's been drawn in the last one is drawn again)

/** The season on date now, for a sheet that keeps them: ?season=, else the one chosen, else the calendar's. */
function seasonOn(now = new Date(), pref = PREF, forced = FORCED) {
  if (SEASONS.includes(forced)) return forced;
  if (SEASONS.includes(pref)) return pref;
  return SEASONS[Math.floor(((now.getMonth() + 10) % 12) / 3)];
}

/** Whether the sheet put on keeps seasons (wear: its keeps.seasons, false unless true). The season then, at once. */
function keepSeasons(on) {
  KEPT = on === true;
  return turnSeason();
}
/** Whether the sheet worn keeps seasons. */
const seasonsKept = () => KEPT;

/** The Options' Season and In winter: { season: 'calendar' or one of the four, snow: 'falling' or 'still' }. */
function setSeason(o = {}) {
  if (o.season === 'calendar' || SEASONS.includes(o.season)) PREF = o.season;
  if (o.snow === 'falling' || o.snow === 'still') FALLS = o.snow === 'falling';
  turnSeason();
}

/**
 * The season looked at again (each frame: the calendar turns at midnight with the page open): summer where the sheet
 * keeps none. Returns it.
 */
function turnSeason(now = new Date()) {
  const s = KEPT ? seasonOn(now) : 'summer';
  if (s !== NOW) { NOW = s; TURNED++; }
  return NOW;
}
/** The season now ('spring', 'summer', 'autumn', 'winter'): always summer where the sheet keeps none. */
const seasonNow = () => NOW;
/** How many times the season's turned (a ground or a bake laid in the last one is laid again). */
const seasonTurns = () => TURNED;
/** Whether snow falls now: in winter, where the sheet keeps seasons, unless In winter says it only lies. */
const snowFalls = () => KEPT && NOW === 'winter' && FALLS;
/** The snow lying now in look's colour (look.snow, the palette's), or null: none but in winter, and none where the sheet keeps no seasons. */
const snowIn = (look) => (KEPT && NOW === 'winter' ? look?.snow ?? null : null);

export { SEASONS, seasonOn, keepSeasons, seasonsKept, setSeason, turnSeason, seasonNow, seasonTurns, snowFalls, snowIn };
