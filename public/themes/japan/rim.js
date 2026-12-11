// Japan's rim (docs/specs/japan-theme.md §5.4): City's island cut away, its layers recoloured in the palette (the turf
// its lawns', the topsoil its rim's earth), its streets running off the edge as earth on a stone bed, with nothing of
// City's buried under them (no mains, no cables). The river's mouth and its falls are kept.
import { drawRim } from '../../fieldguide/rim.js';
import { isStreet } from '../city/js/streets.js';
import { LAYERS, RIM } from '../city/js/island.js';

/** The rim for palette pal: the world's drawEdges. */
function eraRim(pal) {
  const G = pal.ground;
  const layers = LAYERS.map((l, i) => ({ ...l, c: i === 0 ? G.lawn[0] : i === 1 ? G.rim : l.c }));
  const cut = (f, u, depth) => {
    if (!isStreet(...f.sq(u))) return null;
    return { beds: [[G.street[0], 0, 3], [G.rut, 3, 6], ['#a5a39b', 6, depth(1, u)]], off: false, end: false };
  };
  const sheet = { ...RIM, layers, turfEdge: G.lawn[1], cut, under: () => {} };
  return (ctx, right, left) => drawRim(ctx, right, left, sheet);
}

export { eraRim };
