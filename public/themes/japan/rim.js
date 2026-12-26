// Japan's rim (docs/specs/japan-theme.md §5.4): City's island cut away, its layers recoloured in the palette (the turf
// its lawns', the topsoil its rim's earth), its streets running off the edge as earth on a stone bed, with nothing of
// City's buried under them (no mains, no cables). The river's mouth and its falls are kept.
import { ellipse } from '../../draw.js';
import { dim } from '../../fieldguide/dim.js';
import { drawRim } from '../../fieldguide/rim.js';
import { isStreet } from '../city/js/streets.js';
import { LAYERS, RIM } from '../city/js/island.js';

/** The rim for palette pal: the world's drawEdges. Meiji shows macadam on a stone bed and an electric cable conduit (M50). */
function eraRim(pal, era = 'edo') {
  const G = pal.ground;
  const meiji = era === 'meiji';
  const layers = LAYERS.map((l, i) => ({ ...l, c: i === 0 ? G.lawn[0] : i === 1 ? G.rim : l.c }));
  const cut = (f, u, depth) => {
    if (!isStreet(...f.sq(u))) return null;
    if (meiji) return { beds: [[G.street[0], 0, 3], ['#6e6c66', 3, 6.5], ['#a5a39b', 6.5, depth(1, u)]], off: false, end: false };
    return { beds: [[G.street[0], 0, 3], [G.rut, 3, 6], ['#a5a39b', 6, depth(1, u)]], off: false, end: false };
  };
  const under = meiji ? (ctx, f, u) => {
    if (!isStreet(...f.sq(u))) return;
    const [px, py] = f.pt(u + 0.5, 9.5);
    ellipse(ctx, px, py, 2.2, 1.8, dim('#2f353b'));
    ellipse(ctx, px, py, 1.1, 0.9, dim('#c88246')); // copper electric cable core
  } : () => {};
  const sheet = { ...RIM, layers, turfEdge: G.lawn[1], cut, under };
  return (ctx, right, left) => drawRim(ctx, right, left, sheet);
}

export { eraRim };
