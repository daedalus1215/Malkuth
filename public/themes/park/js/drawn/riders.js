// A drawn ride's riders (PARK.md: An attraction's contract, Seats and riders): Field guide's Figure, sat, baked into the
// ride's loaded and run frames with the rest of it. Not a subject (it isn't in drawn/index.js): what a ride's drawing
// calls for each of its seats, every seat full.
//
// A rider is a guest: a shirt in one of the crowd's colours (crowd.js's GUEST_COLORS), its skin and hair by who it is.
// Who it is goes by the ride and its seat, never the clock, so a rider looks the same in every phase of the run. A seat
// is the ride's to number: a ride whose run loop ends with its seats moved on (the ferris wheel's, two cabins round)
// numbers them so the rider in each seat at the loop's end looks like the one that was there at its start, and the
// seam doesn't show.
//
// Riders are drawn live into the bake (baked: false), at the height the ride gives them: a seat in a ride is smaller
// than a guest standing on the path is tall, and only their heads and shoulders show over the side. On a thrill (a
// coaster's drop) they throw their arms up (arms: true): two sleeves up from its shoulders, its hands over its head. A ride with no
// seats (the octopus splash pad's kids, up on their feet in its water) says how far down they sit (sit: 0, stood up,
// as the rig's sit pose has it).
import { figure, FRONT, bodyOf, place } from '../../../../fieldguide/figure.js';
import { hash, ellipse } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';

// (crowd.js's GUEST_COLORS, as a rider is a guest: kept the same by test/park-rides.test.js)
const SHIRTS = ['#e0623e', '#3f6fd8', '#2aa39a', '#9a4fd0', '#e6b422', '#d0507a', '#4aa84a', '#f6f0e2'];
const KITS = SHIRTS.map((top) => ({ top })); // (the same kit objects each time)

let SAT = 0; // (riders drawn since last counted: riderCount)

/**
 * Draws seat's rider of ride (its subject's name; seed, the draw's) sat with its feet at screen (x, y), height px
 * tall standing (sat, it's a little over half that), facing the way given (toward you, by default); arms: thrown up; sit, how
 * far down (1, all the way, by default; 0 stood up).
 */
function rider(ctx, x, y, ride, seat, { seed = 0, height = 8, facing = FRONT, arms = false, sit = 1 } = {}) {
  const who = `${ride} ${seed} ${seat}`;
  const kit = KITS[hash(who) % KITS.length];
  SAT++;
  const f = figure(ctx, x, y, { who, kit, height, pose: 'sit', sit, facing, renderer: 'flat' });
  if (arms) armsUp(ctx, x, y, f, bodyOf(who), kit, height);
  return f;
}
/** A sat figure f's arms thrown up (its feet at x, y; height px): a sleeve from each shoulder, a hand over its head. */
function armsUp(ctx, x, y, f, body, kit, height) {
  const S = height / 12; // (the rig's units are pixels at height 12: figure.js's BASE)
  ctx.lineCap = 'round';
  for (const sh of [f.shL, f.shR]) {
    const a = place(f, sh, x, y, height);
    const b = place(f, [sh[0] + 0.3, sh[1] * 1.5, sh[2] + 4.2], x, y, height);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.lineWidth = 1.3 * S;
    ctx.strokeStyle = dim(kit.top);
    ctx.stroke();
    ellipse(ctx, b[0], b[1], 0.65 * S, 0.65 * S, dim(body.skin));
  }
}

/** (for the tests: how many riders were drawn since last asked) */
function riderCount() {
  const n = SAT;
  SAT = 0;
  return n;
}

export { SHIRTS, rider, riderCount };
