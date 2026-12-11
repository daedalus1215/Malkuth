// Warcraft Town's figures, their sums (spec §4, §18), kept in public/solid/ because Japan's modelled people bake
// their frames by the same facings: what wc3town/js/figures.js works out without WebGL, so it can be tested on its own.
// A figure (a Human peasant or footman) is Field guide's Figure rig (fieldguide/figure.js rig(), the WC3 prototype's
// skeleton) at the prototype worker's own proportions, posed (hammer, walk, stand, carry a ladder, lumber or a sack of
// gold, pull a handcart), and baked as pose frames: 4 facings × 8 phases a pose. Here: the poses and their clocks, facing and phase
// quantised to a frame, the frame's bake-key parts, and the skeleton each frame is modelled on.
//
//   const fr = frameOf({ kind: 'peasant', pose: 'walk', facing: heading, dist });  // → { kind, pose, phase, facing }
//   figureParts(fr, team)                // the bake key's parts (subject, band, stage, phase, facing)
//   skeleton(fr.kind, fr.pose, fr.phase) // the joints the 3D model is built on, in the prototype's units
//
// Lifted from the prototype (prototype/race-agent, prototype-race-inked.html: inkedWorker's pose, worker3d, workerStep,
// WBOX), with its rig now Field guide's shared Figure.
import { rig, ik, yaw } from '../fieldguide/figure.js';
import { UNIT } from './solid-math.js';

/** Frames a pose is baked at: 4 facings round, 8 phases of its loop. */
export const FACINGS = 4;
export const PHASES = 8;
/** A figure's model: K map pixels to a unit up (the prototype worker's 0.72), and its square (±B map pixels round a point cy below its feet). */
export const K = 0.72;
export const FIGURE = Object.freeze({ B: 40, cy: -22 });

/** Field guide's rig is the prototype's skeleton at R of its size (figure.js: SWING's keys, the haft): this scales back. */
const R = 0.3;
/** The prototype worker's proportions, in the rig's units (its pelvis 16 up, chest 13 over it, shoulders 8 out...). */
export const BUILD = Object.freeze({ hip: 16 * R, top: 13 * R, head: 6.5 * R, hipW: 4 * R, shoulderW: 8 * R, leg: 8.6 * R, arm: 7.5 * R });

/**
 * The swing's frames, where each starts in its loop (0–1): not evenly, so the blow is caught. Ready, lifting, cocked over
 * the right shoulder (held: the beat), coming down, the blow (on the stone), through, wrapped round the left shoulder,
 * back to ready. Evenly spaced, 8 frames step over the blow (the rig's key at 0.6).
 */
export const SWING_AT = Object.freeze([0, 0.19, 0.38, 0.54, 0.6, 0.66, 0.76, 0.88]);
/**
 * The poses: the rig's pose each is, its loop in phases (1: still), its clock, and where its frames start in the loop
 * (at; evenly when it's not given). hammer: the bat-style swing over the right shoulder, cycles a second (the rig's
 * 0.75). walk, carry: the stride, a loop every STRIDE squares walked (or rate cycles a second when no distance is
 * given). lumber, gold: the stride too, with a load on the shoulder (a bundle of logs, a sack of gold: a worker coming
 * back from the woods or the mine). pull: the stride too, empty-handed, both hands forward at the hip on a handcart's
 * shafts. stand: still (a footman at attention; a peasant at rest).
 */
export const POSES = Object.freeze({
  hammer: Object.freeze({ rig: 'hammer', period: PHASES, rate: 0.75, at: SWING_AT }),
  walk: Object.freeze({ rig: 'walk', period: PHASES, rate: 8.5 / (2 * Math.PI) }),
  carry: Object.freeze({ rig: 'walk', period: PHASES, rate: 8.5 / (2 * Math.PI) }),
  lumber: Object.freeze({ rig: 'walk', period: PHASES, rate: 8.5 / (2 * Math.PI) }),
  gold: Object.freeze({ rig: 'walk', period: PHASES, rate: 8.5 / (2 * Math.PI) }),
  pull: Object.freeze({ rig: 'walk', period: PHASES, rate: 8.5 / (2 * Math.PI) }),
  stand: Object.freeze({ rig: 'stand', period: 1, rate: 0 }),
});
/**
 * What each kind does: a peasant hammers, walks with its hammer on its shoulder, carries a ladder, carries lumber or a
 * sack of gold, pulls a handcart; a footman marches and stands at attention.
 */
export const KINDS = Object.freeze({ peasant: Object.freeze(['hammer', 'walk', 'carry', 'stand', 'lumber', 'gold', 'pull']), footman: Object.freeze(['walk', 'stand']) });

/** How far a stride's loop carries a figure, in grid squares: four of the rig's foot swings (1.6 each way), at K. */
export const STRIDE = (4 * 1.6 / R) * K / UNIT;

const TAU = 2 * Math.PI;
const frac = (v) => v - Math.floor(v);

/** The facing frame (0..FACINGS-1) for a way it looks, an angle on the map (0 along its x, π/2 along its y): the nearest. */
export function facingIndex(angle, n = FACINGS) {
  const a = Number.isFinite(angle) ? angle : 0;
  return ((Math.round((a / TAU) * n) % n) + n) % n;
}
/** The angle a facing frame is baked at. */
export const facingAngle = (i, n = FACINGS) => (i / n) * TAU;
/** The way a figure heading (dx, dy) on the map looks (grid squares). */
export const heading = (dx, dy) => Math.atan2(dy, dx);

/**
 * The phase frame (0..period-1) of a pose at time t seconds, or, walking, after dist grid squares walked (so its feet
 * don't slide); off: its own offset into the loop, in loops (so a crowd isn't in step).
 */
export function phaseIndex(pose, { t = 0, dist = null, off = 0 } = {}) {
  const P = POSES[pose] || POSES.stand;
  if (P.period <= 1) return 0;
  const loops = P.rig === 'walk' && dist != null ? dist / STRIDE : t * P.rate, f = frac(loops + off);
  if (P.at) { let i = P.period - 1; while (i > 0 && P.at[i] > f) i--; return i; }
  return Math.floor(f * P.period) % P.period;
}
/**
 * The rig's clock (figure.js plan.phase) a phase frame is posed at: the stride's radians at the frame's middle, or the
 * swing's seconds at its frame's start (SWING_AT).
 */
export function phaseClock(pose, i) {
  const P = POSES[pose] || POSES.stand;
  if (P.period <= 1) return 0;
  const f = P.at ? P.at[i] : (i + 0.5) / P.period;
  return P.rig === 'walk' ? f * TAU : f / P.rate;
}

/**
 * A figure's frame: { kind, pose, phase, facing } quantised from where it is in its pose (t, dist, off: phaseIndex) and
 * the way it looks (an angle). phase: a frame of the loop given outright instead.
 */
export function frameOf({ kind = 'peasant', pose = 'stand', facing = 0, t = 0, dist = null, off = 0, phase = null } = {}) {
  if (!KINDS[kind]) throw new Error(`figure: no kind '${kind}'`);
  if (!KINDS[kind].includes(pose)) throw new Error(`figure: a ${kind} doesn't ${pose}`);
  const P = POSES[pose].period;
  return { kind, pose, phase: Number.isInteger(phase) ? ((phase % P) + P) % P : phaseIndex(pose, { t, dist, off }), facing: facingIndex(facing) };
}

/**
 * The frame's bake-key parts (bake-math.js lookParts): subject (its kind), band (its team colour; ''
 * when the team is drawn on at draw time, so the eight teams share one frame), stage (its pose), phase, facing.
 */
export function figureParts({ kind, pose, phase, facing }, team = '') {
  return { subject: kind, band: team, stage: pose, phase, facing: String(facing) };
}

/** Every frame of a kind (or both): [{ kind, pose, phase, facing }...], for a count or a bake of the lot. */
export function allFrames(kinds = Object.keys(KINDS), poses = null) {
  const out = [];
  for (const kind of [].concat(kinds)) for (const pose of KINDS[kind]) {
    if (poses && !poses.includes(pose)) continue;
    for (let facing = 0; facing < FACINGS; facing++) for (let phase = 0; phase < POSES[pose].period; phase++) out.push({ kind, pose, phase, facing });
  }
  return out;
}

const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k];
const len = (p) => Math.hypot(p[0], p[1], p[2]);
const unit = (p) => mul(p, 1 / (len(p) || 1));
const up = (p) => (p ? mul(p, 1 / R) : p);

/**
 * The skeleton a frame's model is built on, in the prototype worker's units (local: forward, side, up from its feet,
 * not yet turned; the model's K map pixels to a unit up): Field guide's rig posed at the frame's phase, scaled back to
 * the prototype's size, with what the prototype's worker3d reads (fwdT, side, hem, the haft's way) and what each kind
 * holds: a peasant's hammer (or a ladder, carried on its right shoulder; a bundle of logs on that shoulder; a sack of
 * gold slung over its left; empty hands forward on a handcart's shafts), a footman's sword and shield.
 */
export function skeleton(kind, pose, phase = 0) {
  const P = POSES[pose] || POSES.stand;
  const f = rig(BUILD, { pose: P.rig, phase: phaseClock(pose, phase), holds: kind === 'peasant' && pose === 'walk' ? 'hammer' : null });
  const s = {
    kind, pose, phase, twist: f.twist, lean: f.lean, blow: f.blow,
    pelvis: up(f.pelvis), chest: up(f.chest), hips: f.hips.map(up), knees: f.knees.map(up), feet: f.feet.map(up),
    shL: up(f.shL), shR: up(f.shR), elL: up(f.elL), elR: up(f.elR), handL: up(f.handL), handR: up(f.handR),
    hammer0: up(f.hammer0), hammerHead: up(f.hammerHead),
  };
  s.head = add(up(f.head), [3, 0, 0.5]); // (the prototype's head sits a little forward of its chest, as a peasant stoops)
  s.side = [-Math.sin(s.twist), Math.cos(s.twist), 0];
  s.fwdT = [Math.cos(s.twist), Math.sin(s.twist), 0];
  s.hem = s.pelvis[2] - 6;
  s.hammerDir = s.hammer0 && s.hammerHead ? unit(sub(s.hammerHead, s.hammer0)) : null;
  const arm = BUILD.arm / R, pole = (sd) => [-0.3, sd * 0.8, -1];
  if (kind === 'peasant' && pose === 'carry') {
    // a ladder on its right shoulder, rungs flat, running fore and aft; the right hand steadies it in front, the left behind
    const at = add(s.shR, [0, 1.5, 2.5]), d = [1, 0, 0];
    s.ladder = { a: add(at, mul(d, -16)), b: add(at, mul(d, 24)), across: [0, 1, 0], wide: 4.5 };
    s.handR = add(at, [7, -1, -2]);
    s.handL = add(at, [-5, -2.5, -2]);
    s.hammer0 = s.hammerHead = s.hammerDir = null;
  } else if (kind === 'peasant' && pose === 'lumber') {
    // three logs bound in a bundle on its right shoulder, fore and aft, the front end a little down; the right hand
    // holds it in front, the left arm swings
    const at = add(s.shR, [-2, 2, 4.2]), d = unit([1, 0, -0.16]);
    s.load = { kind: 'lumber', at, dir: d, len: 30, r: 2.3, logs: [[0, -2.2, 0], [0, 2.2, 0], [0, 0, 3.6]] };
    s.handR = add(at, [8, -3, -3.6]);
  } else if (kind === 'peasant' && pose === 'gold') {
    // a sack slung over its left shoulder, hanging on its back; the left hand holds its neck before the shoulder, the
    // right arm swings
    const neck = add(s.shL, [1, 0.5, 3]);
    s.load = { kind: 'gold', neck, at: add(s.shL, [-6, 1, -0.5]), size: [5.6, 6, 7] };
    s.handL = add(s.shL, [3, -1, 1.5]);
  } else if (kind === 'peasant' && pose === 'pull') {
    // between a handcart's shafts: nothing on the shoulder, both hands forward at the hip, a shaft in each, a little
    // wider than its shoulders; they bob with the stride
    const bob = 0.6 * Math.sin(2 * phaseClock(pose, phase));
    s.handR = add(s.shR, [6, 1.5, -11 + bob]);
    s.handL = add(s.shL, [6, -1.5, -11 + bob]);
  } else if (kind === 'footman') {
    s.hammer0 = s.hammerHead = s.hammerDir = null;
    if (pose === 'stand') { // at attention: heels together, sword upright before its right shoulder, shield on its left arm
      s.feet = [[0, -3.2, 0], [0, 3.2, 0]];
      s.knees = [ik(s.hips[0], s.feet[0], BUILD.leg / R, [1, -0.15, 0]), ik(s.hips[1], s.feet[1], BUILD.leg / R, [1, 0.15, 0])];
      s.handR = add(s.shR, [5, -1, -8]);
      s.handL = add(s.shL, [5, -1.5, -6]);
      s.sword = { grip: s.handR, dir: unit([0.18, 0.02, 1]) };
    } else { // marching: the sword at the slope over its right shoulder, the shield carried before it
      s.handR = add(s.shR, [3.5, 0.5, -5]);
      s.handL = add(s.shL, [5.5 + 1.2 * Math.sin(phaseClock(pose, phase)), -1, -6]);
      s.sword = { grip: s.handR, dir: unit([-0.35, 0.1, 1]) };
    }
    s.shield = { at: add(s.handL, [1.5, -2.2, 1]), facing: unit([1, -0.55, 0]), r: 7.5 };
  }
  s.elL = ik(s.shL, s.handL, arm, pole(-1));
  s.elR = ik(s.shR, s.handR, arm, pole(1));
  return s;
}

/**
 * The image cost of a set of frames, in bytes: n frames of about w × h map pixels each at a zoom step and dpr (to 2),
 * times teams when each team's frames are baked (1 when the team is drawn on at draw time). For the budget sums.
 */
export function setBytes({ n, w, h, step = 2, dpr = 1, teams = 1 }) {
  const d = Math.min(dpr || 1, 2);
  return n * Math.ceil(w * step * d) * Math.ceil(h * step * d) * 4 * teams;
}
