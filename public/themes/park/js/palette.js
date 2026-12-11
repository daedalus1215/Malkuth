// Park's palette (PARK.md: Palette): one, in Japan's shape. The ground's colours; a seasonal swap (each season's
// greenery, ground and rim, and in winter the snow on top); the night's and the dusk's tints; the sky by day, at dusk
// and at night; and the colour of its lights. A Palette setting with others beside it can come later without the code
// changing: everything that colours the park by season or by the hour reads it from here.
//
// What's drawn (Field guide) paints its leaves, needles, lawns and blossom in the season's swap (greenery), in place
// of the per-pixel recolouring the Blender strips still get (seasons.js seasonal), and its snow in swap.winter.snow.
// The tints are Field guide's (fieldguide/dim.js), given to it each frame by night.js.

const PALETTE = {
  // the ground's squares, as the world lays them (the summer's: the seasons' swap goes over them)
  ground: {
    grass: ['#5f9a3c', '#649f40', '#5c9639', '#63a03f'],
    yard: ['#6aa645', '#6dab48', '#68a343'],
    deck: ['#c9b48c', '#c2ad85'],
    path: ['#bda57c', '#b8a077', '#c2aa80'],
    plaza: ['#d2c6ac', '#cbbfa4', '#d6caaf'],
  },
  // each season's: what goes over the ground's colours (ground), the map's rim's turf (rim: its right side, its left),
  // and the greenery (an oak's leaves, a pine's or a hedge's needles, a lawn's grass, blossom: null for none); in
  // winter, the snow on top of it all
  swap: {
    spring: {
      ground: { grass: ['#64a83f', '#69ad43', '#60a43c', '#68ac42'], yard: ['#70b44b', '#73b84e', '#6db049'] },
      rim: ['#53922f', '#5ea236'],
      leaf: ['#56a234', '#62ad3c', '#4c9430'], needle: ['#2f5e34', '#3d6e3e'], grass: ['#64a83f', '#69ad43'],
      blossom: ['#f3b3c8', '#f6c6d6', '#fbe3ea'],
    },
    summer: {
      ground: {},
      rim: ['#4f8a2c', '#5c9a34'],
      leaf: ['#4f8a2c', '#5f9a3c', '#3f7434'], needle: ['#2f5e34', '#3d6e3e'], grass: ['#5f9a3c', '#649f40'],
      blossom: null,
    },
    autumn: {
      ground: { grass: ['#879a40', '#8d9f45', '#81953c', '#8a9c46'], yard: ['#8fa44b', '#93a84e', '#8ba048'] },
      rim: ['#728a35', '#7d943b'],
      leaf: ['#c9541f', '#d9772b', '#e0a32e', '#b8452a'], needle: ['#2f5e34', '#3d6e3e'], grass: ['#879a40', '#8d9f45'],
      blossom: null,
    },
    winter: {
      ground: { grass: ['#e6edf2', '#dfe7ed', '#ebf1f5', '#e2eaef'], yard: ['#e9eff3', '#edf2f6', '#e4ebf0'], path: ['#cbbfa8', '#c6b9a1', '#cfc3ad'] },
      rim: ['#cfd9e0', '#dbe3e9'],
      leaf: ['#6b5646', '#5e4b3d'], needle: ['#2a5530', '#35633a'], grass: ['#e6edf2', '#dfe7ed'], // (bare twigs; under the snow)
      blossom: null,
      snow: '#eef3f7',
    },
  },
  // the night's tint (what white looks like at the darkest, as far as it reaches) and the dusk's (at its warmest, as
  // far as it goes, less as the night comes on): night.js gives them to Field guide's dim()
  night: '#3e5092', // (NIGHT_BLUE: 62, 80, 146)
  nightReach: 0.85,
  dusk: '#ffbe8c', // (DUSK: 255, 190, 140)
  duskReach: 0.45,
  // the sky: by day, its top and its horizon, in each season; at the middle of dusk (or dawn); and at night
  sky: {
    day: { spring: ['#74bdee', '#cdeef8'], summer: ['#6fb6ea', '#bfe3f5'], autumn: ['#86b2d6', '#dbe4e8'], winter: ['#9db8cf', '#e6eef4'] },
    dusk: ['#5c8ab0', '#9facb8'],
    night: ['#284c95', '#445f9c'],
  },
  // the colour of its lights: the lamps' glow, the pools of light on the ground round them
  lights: '#ffc878',
  // under Field guide (ground.js): the earth the park stands on, as its rim's cut away (Field guide's rim: the turf's
  // lip, in the season's rim colour, over these), top down, each band's colour, its foot (pixels below the ground) and
  // how far that wanders; and its water (the lake's and the pond's): the water, its deep middle, the light off its
  // near waterline, the earth at its far one, the ripples, a lily pad
  strata: [
    { c: '#6b4f36', deep: 14, wander: 5 },   // loam
    { c: '#a07c50', deep: 46, wander: 14 },  // the subsoil (the plain rim's earth)
    { c: '#c49a6c', deep: 82, wander: 16 },  // clay
    { c: '#ddd0b4', deep: 118, wander: 16 }, // chalk
    { c: '#8e7a66', deep: 160, wander: 30 }, // bedrock, its bottom ragged (lost in the cloud)
  ],
  water: { water: '#4aa3b4', deep: '#3d92a6', edge: '#cdebee', mud: '#7d6c48', ripple: '#d8f1f3', pad: '#4f8f3a' },
};

/** The season's swap (PALETTE.swap's), summer's for one it doesn't know. */
const swapIn = (season) => PALETTE.swap[season] || PALETTE.swap.summer;
/**
 * What a drawing paints greenery of role with in season: 'leaf', 'needle', 'grass' or 'blossom' (colours, or null: no
 * blossom then).
 */
const greenery = (role, season) => swapIn(season)[role] ?? null;
/** The snow's colour in season (winter's), or null: none lies. */
const snowIn = (season) => swapIn(season).snow || null;

export { PALETTE, swapIn, greenery, snowIn };
