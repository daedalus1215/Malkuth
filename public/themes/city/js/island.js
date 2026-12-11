// The island: the city stands on a slab of ground afloat in the sky, cut away at its rim the way a field guide draws
// one, to show what it stands on (Field guide's rim: fieldguide/rim.js). The turf's lip; topsoil; bands of sandstone
// and clay with rocks in them, down to a ragged bedrock bottom; under each street that runs off the edge, its road bed
// and what's buried beneath it (a water main, a gas line, a sewer, the cables); where the river runs off it
// (river.js), its channel in section and the falls spilling from it; and the bank of cloud the whole thing sits in.
//
// It's drawn with the backdrop (the world's drawEdges), so kept as one picture while the camera's still.
import { drawRim, ring } from '../../../fieldguide/rim.js';
import { CELL, isStreet } from './streets.js';
import { riverOn, centreAt, drawMouth, HALF } from './river.js';

// the layers, top down: each one's colour and how deep its bottom is (pixels below the ground), and how far that
// wanders from place to place (none apart can meet: each band's range clears the next)
const LAYERS = [
  { c: '#7dbb45', deep: 5, wander: 0 },     // the turf's lip
  { c: '#7a5b40', deep: 13, wander: 5 },    // topsoil
  { c: '#d8c4a0', deep: 50, wander: 16 },   // sandstone
  { c: '#b39373', deep: 86, wander: 18 },   // clay
  { c: '#cdb28d', deep: 122, wander: 18 },  // sandstone again
  { c: '#9e8166', deep: 168, wander: 34 },  // bedrock, its bottom ragged (lost in the cloud)
];
const ASPHALT = '#43464d';
const ROAD_BED = '#a5a39b';      // (the street's crushed stone, under its asphalt)
const TURF_EDGE = '#4e7f2c';

const lane = (v) => ((v % CELL) + CELL) % CELL; // (6 or 7 on a street, its two lanes)
const across = (v) => lane(v) === 6 || lane(v) === 7;

/** What's under a street where it runs off the edge, its two lanes from u0: the pipes and cables buried there, as rings. */
function buried(rings, f, u0) {
  const pipe = (u, z, r, wall, bore, hole = 0.68) => {
    rings.add(wall, true, (p) => ring(p, f, u, z, r));
    rings.add(bore, false, (p) => ring(p, f, u, z, r * hole));
  };
  pipe(u0 + 0.55, 30, 7.5, '#8a96a0', '#3d7fc4', 0.78); // the water main, full
  pipe(u0 + 0.18, 21, 3.6, '#e8b82e', '#7a5d10', 0.6);  // a gas line
  pipe(u0 + 1.4, 46, 10.5, '#c2bcb0', '#4b463f', 0.74); // the sewer, concrete
  for (const [du, z] of [[0.72, 20], [0.86, 20], [0.79, 25.5]]) pipe(u0 + 1 + du, z, 2.6, '#ef7d2b', '#7a3a10', 0.55); // cables, in their ducts
}

/** A street's end at square u of face f, cut through: asphalt on its road bed (and, its first lane, the pipes under). */
function cut(f, u, depth) {
  if (!isStreet(...f.sq(u))) return null;
  const off = across(u) && !across(f.perp); // (a street running off the edge, not along it)
  return { beds: [[ASPHALT, 0, 4], [ROAD_BED, 4, depth(1, u)]], off, end: off && lane(u) === 6 };
}

/** The river, where it runs off the side in the light (toward +y): in section, and the falls off it. */
function mouth(ctx, f, tone, clouds, us) {
  const c = f.light === 1 && riverOn() ? centreAt(f.corner(0)[1]) : null;
  if (c != null && c - HALF >= f.us[0] && c + HALF <= f.us[f.us.length - 1] + 1 && c + HALF > us[0] && c - HALF < us[us.length - 1] + 1) drawMouth(ctx, f, tone, clouds, { c });
}

const SHEET = { layers: LAYERS, turfEdge: TURF_EDGE, cut, under: buried, mouth };

/** The map's rim, for the world's drawEdges: right and left are the squares along its +x and +y sides. */
const drawEdges = (ctx, right, left) => drawRim(ctx, right, left, SHEET);

export { LAYERS, SHEET as RIM, drawEdges };
