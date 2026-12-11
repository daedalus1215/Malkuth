// The park's people under the Field guide art style (PARK.md: Art style, Figures): its guests, its staff and its
// subagents, each Field guide's Figure (public/fieldguide/figure.js) in a Kit of its own, in place of the guest and
// staff strips. Under Blender renders none of this is used: the strips are drawn as they always were.
//
// Every one is about 22px tall (HEIGHT: in scale with the rides), in City's slim proportions, its skin and hair picked
// by who it is. A guest wears a shirt in its own colour (crowd.js's GUEST_COLORS); staff wear hi-vis over a work
// shirt, a hard hat and a hammer; a subagent wears its chat's band colour. Each is posed by what Park flow has it
// doing (planOf: walking, queueing, standing, sat on a bench; staff hammering at what's going up), facing the way it's
// heading at any angle round, not one of four. What a guest carries and its umbrella (carry.js, rain.js) are drawn
// where the figure's hands and head are (points), not at the strips' fixed offsets.
//
// A crowd's figures are baked by step (figure.js: baked), so a busy park of hundreds of them keeps to the bench
// gate (600 in under 3 ms a frame at zoom 2).
import { figure, points, rig, bodyOf } from '../../../fieldguide/figure.js';
import { NOW } from './tick.js';

const HEIGHT = 22; // (px, feet to the top of its head: about a guest strip's)

/** A walk's frames (crowd.js's g.ph: 4 to a stride, STRIDE of them a tile) as the rig's stride phase (radians). */
const STRIDE_PHASE = Math.PI / 2;

// ---------- kits ----------

const HI_VIS = '#ff8a1e'; // the builders' vests (their strip's tint too: rides.js)
const HARD_HAT = '#f2c230'; // (as the workshop sells: carry.js's)
/** Staff: a work shirt, hi-vis over it, a hard hat and a hammer. */
const STAFF_KIT = { top: '#3d5f8f', vest: HI_VIS, hat: HARD_HAT, holds: 'hammer' };
const KITS = new Map(); // (a shirt's colour → its kits, [bare-headed, hatted]: the same objects each time, for the bakes)

/** A guest's kit: a shirt in its own colour; a hard hat on, bought at the workshop (carry.js). */
function guestKit(g) {
  let k = KITS.get(g.color);
  if (!k) {
    if (KITS.size > 200) KITS.clear();
    KITS.set(g.color, (k = [{ top: g.color }, { top: g.color, hat: HARD_HAT }]));
  }
  return k[g.holding?.kind === 'workshop' ? 1 : 0];
}

const BODIES = new WeakMap(); // (a guest → its body, by who it is: made once, not each frame)
/** A guest's body (its looks by who it is: its own pace, kept as it goes from one area to another). */
function bodyOfGuest(g) {
  let b = BODIES.get(g);
  if (!b) BODIES.set(g, (b = bodyOf(`guest ${g.sp}`)));
  return b;
}
/** A subagent's kit: its chat's band colour. */
const bandKit = (band) => guestKit({ color: band || '#8a8f9a' });

// ---------- poses and facing ----------

/** A heading on the map ([hx, hy]) as the way a figure faces (an angle: 0 along the map's x, π/2 along its y). */
const facingOf = (hx, hy) => (hx || hy ? Math.atan2(hy, hx) : Math.PI / 2);
/** The strips' four facings (agents.js dirOf: 0 toward +gx, 1 -gy, 2 -gx, 3 +gy) as a facing. */
const DIR_FACING = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

/**
 * How a guest (or a visitor) is posed, as Park flow has it now: walking (moving), waiting in a queue (swaying from
 * foot to foot), sat on a bench (staying, facing out the way the bench does: crowd.js itemGoal), else standing. The
 * plan for figure(): { pose, phase, facing }.
 */
function planOf(g, moving = g.moving) {
  const facing = facingOf(g.hx, g.hy);
  if (moving) return { pose: 'walk', phase: (g.ph || 0) * STRIDE_PHASE, facing };
  if (g.mode === 'queue') return { pose: 'queue', phase: NOW + (g.sp || 0) * 40, facing }; // (its clock: seconds)
  if (g.mode === 'stay' && g.face) return { pose: 'sit', phase: 0, facing };
  return { pose: 'stand', phase: 0, facing };
}

/** Which side of the screen a figure facing that way looks to (1 right, -1 left): what it carries goes that side. */
function sideOf(facing) {
  const dx = Math.cos(facing) - Math.sin(facing);
  return dx >= 0 ? 1 : -1;
}
/** Whether a figure facing that way has its back to you (what's in its hand is behind it, then). */
const awayOf = (facing) => Math.cos(facing) + Math.sin(facing) < 0;

// ---------- drawing them ----------

/**
 * A guest (or a visitor) drawn as the Figure, its feet at screen (x, y), posed as planOf has it. Returns where its
 * hands and head are, its side and whether it's turned away ({ handL, handR, head, side, away }), for what it carries
 * and its umbrella.
 */
function drawGuestFigure(ctx, g, x, y, moving = g.moving) {
  const plan = planOf(g, moving);
  const f = figure(ctx, x, y, { body: bodyOfGuest(g), kit: guestKit(g), height: HEIGHT, ...plan, baked: true });
  return attach(f, x, y, plan.facing);
}

/** Where a guest's hands and head will be as drawGuestFigure draws it, without drawing it (for what's behind it). */
function guestPoints(g, x, y, moving = g.moving) {
  const plan = planOf(g, moving);
  return attach(rig(bodyOfGuest(g), { ...plan, holds: null }), x, y, plan.facing);
}
/** Whether a guest has its back to you now. */
const turnedAway = (g) => awayOf(facingOf(g.hx, g.hy));

/**
 * A builder drawn as the Figure at (x, y), facing dir (dirOf's four), hammering (in time, each a beat apart: k), walking
 * or standing (mode, as rides.js has them), in staff's kit.
 */
function drawStaffFigure(ctx, x, y, dir, { t, k, mode }) {
  const pose = mode === 'hammer' || mode === 'walk' ? mode : 'stand';
  const phase = mode === 'hammer' ? t + k * 0.45 : mode === 'walk' ? (t * 7 + k) * STRIDE_PHASE : 0;
  return figure(ctx, x, y, { who: `staff ${k}`, kit: STAFF_KIT, height: HEIGHT, pose, phase, facing: DIR_FACING[dir] ?? DIR_FACING[3], baked: true });
}

/** A subagent drawn as the Figure at (x, y): walking on the spot toward you, by its chat, in its chat's band colour. */
function drawSubagentFigure(ctx, x, y, { t = 0, seed = 0, band } = {}) {
  return figure(ctx, x, y, { who: `subagent ${seed}`, kit: bandKit(band), height: HEIGHT, pose: 'walk', phase: (t * 6 + seed) * STRIDE_PHASE,
    facing: DIR_FACING[3], baked: true });
}

/** A posed figure's attachment points on the screen (feet at x, y), with its side and whether it's turned away. */
function attach(f, x, y, facing) {
  return { ...points(f, x, y, HEIGHT), side: sideOf(facing), away: awayOf(facing) };
}

export { HEIGHT, STRIDE_PHASE, HI_VIS, HARD_HAT, STAFF_KIT, guestKit, bandKit, bodyOfGuest, facingOf, DIR_FACING, planOf, sideOf, awayOf,
  drawGuestFigure, guestPoints, turnedAway, drawStaffFigure, drawSubagentFigure };
