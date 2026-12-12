// The season Human's models are drawn in (§17.4), handed in by the sheet each frame (wc3town.js, from Town flow's
// seasons.js), and what it does to a look's bake: its key carries the season as the bake cache keeps it (bakedSeason:
// winter, or none: buildings change only in winter), but never a figure's or a moving part's (they take no snow); a
// look's stage may be one season's own (a tree's: country-plan.js treeSeason); and when the season turns, only its
// images are kept. Pure, with nothing of three.js, so the sheet can tell it the season without loading the renderer,
// and a test can read it (bakery.js does the rest).
import { bakedSeason } from '../../../solid/bake-math.js';

let NOW = 'summer';
/** The season now ('spring', 'summer', 'autumn', 'winter'), as the sheet has it. */
export const useSeason = (s) => { NOW = s || 'summer'; };
/** The season the sheet last handed in. */
export const seasonWanted = () => NOW;

/**
 * The materials that never take snow (§17.4, §11.2): team and project colours, what's lit, water, glass, beasts, fruit
 * and flowers, gold; and the stone courses round a tower (thin rings: snow on each would stripe it white).
 */
export const BARE = Object.freeze(['course', 'darkcourse', 'team', 'banner', 'lit', 'glow', 'crystal', 'ember', 'water', 'glass', 'sail', 'ox', 'horn', 'hoof',
  'fleece', 'hide', 'skin', 'apple', 'flower1', 'flower2', 'bread', 'red', 'gold', 'flame.o', 'flame.y', 'gun', 'eye',
  'coat', 'mane', 'tack', 'cloth', 'muzzle']); // (a horse at the hitching rail, and its saddle: hitch.js)
/**
 * Whether a look's parts never carry a season: a figure's frame (any race's: figures-math.js figureParts says so), or a
 * moving part (the cannon, the crystal, a flame).
 */
export const seasonless = (parts) => parts.stage === 'part' || parts.seasonless === true;
/** A look's parts in season: with the season the bake cache keeps (winter, or none), but a seasonless look's as they are. */
export const partsIn = (parts, season) => { const s = bakedSeason(season); return s && !seasonless(parts) ? { ...parts, season: s } : parts; };
/** A stage that's one season's own (a tree's: 'A.pine0.1~autumn.2'): that season, else ''. */
export const stageSeason = (stage) => (String(stage).includes('~') ? String(stage).split('~')[1].split('.')[0] : '');
/** Which of the bake cache's images to keep once it's season (each entry its look's parts): that season's only. */
export const keepFor = (season) => (e) => e.season === bakedSeason(season) && (!stageSeason(e.stage) || stageSeason(e.stage) === season);
