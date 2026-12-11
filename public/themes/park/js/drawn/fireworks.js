// The fireworks stand, drawn (Field guide): one you build (Build: Fireworks stand), which fires a show over a chat's
// ride when a long turn of its ends nearby (fireworks.js celebrate). Its frame as its Blender strip's (fireworks). A
// low plinth of dark wood, a slatted crate on it, and four mortar tubes stood up in the crate, white with red bands,
// their mouths capped in black: the tallest's mouth at MOUTH, where a show's rockets go up from. Outlined; snow on the
// crate's top in winter, round the tubes. Nothing on it lights: the show is its light, drawn live over everything as
// ever (fireworks.js drawAir), never baked.
import { faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { box, ribs } from '../../../../fieldguide/ink.js';
import { shadowAt } from './tree.js';
import { C, drum } from './arcade.js';

const META = { kind: 'scenery', height: 1.1, frames: ['fireworks'] };

const PAPER = '#f4efe4'; // (the tubes' card)
const BAND = '#d8423a';
const MOUTH = 26; // (pixels up to the tallest tube's mouth: where a rocket goes up from)
const CRATE = 14; // (the crate's top, pixels up: the plinth and the crate on it)
// the tubes, back to front: where each stands in the crate (x, y on the map), how wide, and its mouth's height
const TUBES = [[-0.09, -0.09, 0.062, MOUTH], [0.1, -0.08, 0.055, 23], [-0.08, 0.1, 0.055, 22], [0.08, 0.09, 0.06, 24.5]];

/** A mortar tube at (x, y) on the map, r tiles across, from the crate's top to its mouth at top: banded, capped. */
function tube(ctx, x, y, r, top) {
  drum(ctx, x, y, r, CRATE, top - 1.5, dim(PAPER), { top: false });
  for (const z of [CRATE + 2.5, top - 5.5]) drum(ctx, x, y, r * 1.02, z, z + 2, dim(BAND), { top: false });
  drum(ctx, x, y, r * 1.08, top - 1.5, top, dim(C.black));
}

function draw(ctx) {
  shadowAt(ctx, 0, 0, 13, 0.25);
  box(ctx, -0.3, -0.3, 0.6, 0.6, 3, faceCols(dim(C.darkwood)));
  const crate = faceCols(dim(C.crate), 1.1, 0.9, 0.72);
  box(ctx, -0.24, -0.24, 0.48, 0.48, CRATE - 3, crate, 3);
  ribs(ctx, 'y', 0.24, -0.24, 0.24, 3.5, CRATE - 0.5, crate.left, 0.12); // (its slats)
  ribs(ctx, 'x', 0.24, -0.24, 0.24, 3.5, CRATE - 0.5, crate.right, 0.12);
  for (const [x, y, r, top] of TUBES) tube(ctx, x, y, r, top);
}

export { META, MOUTH, draw };
