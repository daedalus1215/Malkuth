// Western's rim (W47): City's island cut away, layers recoloured in the palette; where streets run off the edge the
// cut shows dirt-road layers (packed earth, gravel, rock), not mains and cables.
import { drawRim } from '../../../fieldguide/rim.js';
import { isStreet } from '../js/streets.js';
import { LAYERS, RIM } from '../js/island.js';

function eraRim(pal) {
  const G = pal.ground;
  const layers = LAYERS.map((l, i) => ({ ...l, c: i === 0 ? G.lawn[0] : i === 1 ? G.rim : i === 2 ? '#c8ad84' : i === 3 ? '#a98862' : l.c }));
  const cut = (f, u, depth) => {
    if (!isStreet(...f.sq(u))) return null;
    return { beds: [
      ['#b89a72', 0, 2.5], // packed dirt
      ['#a98a66', 2.5, 6], // gravel
      ['#8f7758', 6, depth(1, u)], // rock/earth
    ], off: false, end: false };
  };
  const sheet = { ...RIM, layers, turfEdge: G.lawn[1], cut, under: () => {} };
  return (ctx, right, left) => drawRim(ctx, right, left, sheet);
}

export { eraRim };
