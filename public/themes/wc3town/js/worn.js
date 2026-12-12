// The race Warcraft Town is worn as (a sheet's id, 'wc3town.human'), handed in by the theme each time a race's sheet is
// put on (wc3town.js), for the bake cache (bakery.js). A race is worn page-wide, and the cache outlives a switch, so
// when the race changes its images and its queue are emptied: a race naming a look as another does is never handed
// the other's image. Pure, with nothing of three.js, so the theme can tell it without loading the renderer, and a test
// can read it.

let RACE = null;
/** The race worn now (its sheet's id), as the theme last put one on. */
export const useRace = (id) => { RACE = id || null; };
/** The race the theme last put on, or null before one is. */
export const raceWanted = () => RACE;
