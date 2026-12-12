// Human's figures (docs/specs/warcraft-town.md §4, §5.2, §6, §14.2), everything but their solids: its two kinds and
// what each does, built on Warcraft Town's shared figure rig (solid/figures-math.js figureSet). A peasant hammers,
// walks with its hammer on its shoulder, carries a ladder, carries lumber or a sack of gold, and pulls a handcart; a
// footman marches and stands at attention. Their solids and colours are human-figures.js's.
import { ik } from '../../../fieldguide/figure.js';
import { BUILD, R, SWING, STRIDING, STILL, add, mul, unit, figureSet } from '../../../solid/figures-math.js';

/** Human's poses, each a motion of the rig's: hammer swings; walk, carry, lumber, gold and pull stride; stand is still. */
export const POSES = Object.freeze({ hammer: SWING, walk: STRIDING, carry: STRIDING, lumber: STRIDING, gold: STRIDING, pull: STRIDING, stand: STILL });
/** What each kind does. */
export const KINDS = Object.freeze({ peasant: Object.freeze(['hammer', 'walk', 'carry', 'stand', 'lumber', 'gold', 'pull']), footman: Object.freeze(['walk', 'stand']) });

/** What the rig's hand holds: a walking peasant's hammer, on its shoulder. */
const holds = (kind, pose) => (kind === 'peasant' && pose === 'walk' ? 'hammer' : null);

/**
 * What each holds, on skeleton s: a peasant's hammer (the rig's), or a ladder carried on its right shoulder, a bundle
 * of logs on that shoulder, a sack of gold slung over its left, empty hands forward on a handcart's shafts; a
 * footman's sword and shield.
 */
function dress(s, { kind, pose, clock }) {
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
    const bob = 0.6 * Math.sin(2 * clock);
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
      s.handL = add(s.shL, [5.5 + 1.2 * Math.sin(clock), -1, -6]);
      s.sword = { grip: s.handR, dir: unit([-0.35, 0.1, 1]) };
    }
    s.shield = { at: add(s.handL, [1.5, -2.2, 1]), facing: unit([1, -0.55, 0]), r: 7.5 };
  }
}

/** Human's figures: { KINDS, POSES, phaseIndex, phaseClock, frameOf, allFrames, skeleton } (figures-math.js figureSet). */
export const HUMAN_FIGURES = figureSet({ kinds: KINDS, poses: POSES, holds, dress });
export const { phaseIndex, phaseClock, frameOf, allFrames, skeleton } = HUMAN_FIGURES;
