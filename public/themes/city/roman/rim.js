// Roman's rim (R47): City's island cut away, its layers recoloured in the palette; where streets run off the edge, the
// cut shows a Roman road's layers (statumen, rudus, nucleus, then the basalt summa crusta), not mains and cables. The
// river's mouth and falls are kept from City's island.
import { drawRim } from '../../../fieldguide/rim.js';
import { isStreet } from '../js/streets.js';
import { LAYERS, RIM } from '../js/island.js';

function eraRim(pal) {
  const G = pal.ground;
  const layers = LAYERS.map((l, i) => ({ ...l, c: i === 0 ? G.lawn[0] : i === 1 ? G.rim : i === 2 ? '#d8c4a0' : i === 3 ? '#b39373' : l.c }));
  const cut = (f, u, depth) => {
    if (!isStreet(...f.sq(u))) return null;
    return { beds: [
      ['#6f737a', 0, 2.5], // summa crusta (basalt paving)
      ['#b8ad96', 2.5, 6], // nucleus
      ['#a5a39b', 6, Math.max(8, depth(1, u) * 0.55)], // rudus
      ['#8f8574', Math.max(8, depth(1, u) * 0.55), depth(1, u)], // statumen
    ], off: false, end: false };
  };
  const sheet = { ...RIM, layers, turfEdge: G.lawn[1], cut, under: () => {} };
  return (ctx, right, left) => drawRim(ctx, right, left, sheet);
}

export { eraRim };
