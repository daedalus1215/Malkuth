// A bandstand, drawn (Field guide): a bandstand of your own, two squares across (its frame bandstand), from its Blender
// model, as it was. An eight-sided deck of boards up a stone step, eight white posts with a rail between them (open on
// two sides, for the band to get up), a gold ring under a roof in red and cream stripes, a gold ball on its top; a drum
// and a music stand on the deck. Outlined, every colour through dim(). Snow on its roof and its step in winter; the
// deck's under the roof and stays bare.
import { iso } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { beam } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { ZU, C } from './arcade.js';
import { lathe, cone, drum, snowCone, around, bead } from './shapes.js';

const META = { kind: 'scenery', size: 2, height: 1.4, frames: ['bandstand'] };
const RED = '#d8423a';
const CREAM = '#f1e4c4';
const OCT = Math.PI / 8; // (its eight sides turned so a side, not a corner, faces each way)
// heights, in pixels: the step's top, the deck's, the gold ring's foot and top, the roof's tip
const [STEP, DECK, RING, RING_TOP, TIP] = [0.1 * ZU, 0.24 * ZU, 1.08 * ZU, 1.14 * ZU, 1.69 * ZU];
const POST_R = 0.74;
// the posts, round, as the Blender model's (its angles turned to the map's: its y is the map's -y); the rails between
// each and the next, but for the two sides it's open on
const POSTS = Array.from({ length: 8 }, (_, i) => -(i / 8) * Math.PI * 2);
const OPEN = new Set([0, 1]);

const at = (a, r, z) => iso(r * Math.cos(a), r * Math.sin(a), z);
/** Whether a post (by its angle) stands at the back, behind the deck's middle on the screen. */
const back = (a) => Math.cos(a) + Math.sin(a) < 0;

/** Post i and the rail from it to the next (unless that side's open). */
function post(ctx, i) {
  const a = POSTS[i];
  const white = dim(C.white);
  if (!OPEN.has(i)) {
    const b = POSTS[(i + 1) % 8];
    beam(ctx, at(a, POST_R, 0.42 * ZU), at(b, POST_R, 0.42 * ZU), 1.2, white);
    beam(ctx, at(a, POST_R, DECK + 3), at(b, POST_R, DECK + 3), 0.8, white);
  }
  beam(ctx, at(a, POST_R, DECK), at(a, POST_R, RING), 1.8, white);
}

/** The band's things on the deck: a red drum on its side and a music stand. */
function things(ctx) {
  lathe(ctx, -0.2, -0.15, DECK, [[0.12, 0], [0.12, 6]], [RED, C.white], { n: 10 });
  const [p, q] = [iso(0.2, 0.1, DECK), iso(0.2, 0.1, DECK + 12)];
  beam(ctx, p, q, 0.8, dim(C.black));
  beam(ctx, iso(0.15, 0.1, DECK + 12), iso(0.25, 0.1, DECK + 14), 2.2, dim(C.black));
}

function draw(ctx) {
  lathe(ctx, 0, 0, 0, [[0.92, 0], [0.92, STEP]], [C.stone], { n: 8, a0: OCT });
  snowy(ctx, around(0, 0, 0.92, STEP, 8, OCT), { fill: dim(C.stone) }); // (round its edge: the deck's over the rest)
  drum(ctx, 0, 0, 0.82, STEP, DECK, C.wood, { n: 8, a0: OCT });
  const order = [...POSTS.keys()].sort((i, j) => (Math.cos(POSTS[i]) + Math.sin(POSTS[i])) - (Math.cos(POSTS[j]) + Math.sin(POSTS[j])));
  for (const i of order) if (back(POSTS[i])) post(ctx, i);
  things(ctx);
  for (const i of order) if (!back(POSTS[i])) post(ctx, i);
  drum(ctx, 0, 0, 0.86, RING, RING_TOP, C.gold, { n: 8, a0: OCT });
  cone(ctx, 0, 0, 0.98, RING_TOP - 1, TIP, [RED, CREAM], { n: 16 });
  snowCone(ctx, 0, 0, 0.98, RING_TOP - 1, TIP, { fill: dim(RED) }, 0.75);
  bead(ctx, iso(0, 0, TIP + 1.5), 2.6, dim(C.gold));
}

export { META, draw };
