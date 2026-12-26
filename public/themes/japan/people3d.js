// Japan's people modelled in 3D, baked by the shared public/solid/bake.js: the 3D-shaded figure among the flat
// inked buildings, as the era's People setting picks it (people.js: drawn, modelled, modelled unlined). The figures:
//   doshin   (Edo):     the patrol constable, samurai class: black haori over a grey kimono, the two swords at his left
//                        hip, the jitte in his right hand (its red tassel), a topknot.
//   ashigaru (Sengoku): a foot soldier: jingasa hat, a plain lacquered okegawa-dō and kusazuri, kote and suneate, a yari,
//                        a sashimono banner on his back (white for the police).
//   walker, peddler, fireman, okappiki: the townspeople, their kimono tinted on at draw time; a cap ('kasa', 'band', or
//                        an arrest pole's name) on some.
// Modelled with lathed limbs and torso, solids placed by seg/at on the skeleton, on Field guide's Figure rig, but at the
// drawn figures' own slim proportions (figure.js SLIM) and
// scale: a rig unit is a map pixel (K 1), so a modelled figure stands exactly as tall as a drawn one (12px). Baked as
// pose frames: 4 facings × 12 phases walking (its own gait, gait()), 1 standing. Night: the colours go through Field guide's dim() at bake time,
// the darkness (and dusk's warmth) quantised into the bake key's band, so a few looks a figure cover the day.
import * as THREE from '../../solid/vendor/three.module.js';
import { solids, seg, at } from '../../solid/solid.js';
import { bakery } from '../../solid/bake.js';
import { facingIndex, facingAngle } from '../../solid/figures-math.js';
import { rig, ik, SLIM, yaw } from '../../fieldguide/figure.js';
import { dim, darkness, warmth, viewKey } from '../../fieldguide/dim.js';

const COLOURS = {
  'jp.skin': '#e0ac85', 'jp.hair': '#1d1f24', 'jp.eye': '#2d2018',
  // the dōshin
  'jp.haori': '#2b2b33', 'jp.kimono': '#7d8696', 'jp.collar': '#f2efe6', 'jp.sole': '#3a2a20', 'jp.obi': '#7a5a3a', 'jp.legging': '#2b2f3a', 'jp.tabi': '#efeae0',
  'jp.saya': '#4a2a20', 'jp.tsuka': '#ece6d4', 'jp.iron': '#8a929c', 'jp.tassel': '#d8402c', 'jp.gold': '#d9b24a', 'jp.flagw': '#efeae0', 'jp.flagmon': '#26231f', 'jp.mon': '#efeae0',
  // the ashigaru
  'jp.armour': '#4a3a2e', 'jp.lace': '#8a3a2a', 'jp.sleeve': '#5a4636', 'jp.hakama': '#3e4a3a', 'jp.straw': '#c4a75a',
  'jp.hat': '#26231f', 'jp.band': '#efeae0', 'jp.basket': '#a8863e', team: '#ffffff', 'jp.shaft': '#5a3a22', 'jp.steel': '#c9ced6', 'jp.banner': '#c8422c', 'jp.pole': '#8a6a40',
  // Meiji: patrolman (junsa), Western suits, bowlers, bat-wing umbrellas and students
  'jp.navy': '#1e283b', 'jp.boot': '#1c1b1f', 'jp.brass': '#e0b646', 'jp.shirt': '#f4f1ea', 'jp.umbrella': '#282630',
};
export const KINDS = { doshin: true, ashigaru: true, walker: true, peddler: true, fireman: true, okappiki: true, junsa: true, gentleman: true, student: true };

const PHASES = 12;
/**
 * The modelled walk's loop, in radians a square walked: two steps of 2A (6 rig units, 6/45.25 of a square) a loop, so a
 * planted foot keeps its place on the ground. About 2 loops a second at a walker's 0.55 squares.
 */
const STEP_A = 3.0;
const LOOP_RATE = (2 * Math.PI) / ((4 * STEP_A) / 45.25);
/** How far round its walk's loop (0 to 1) one is that's come walked squares along its way, off a phase of its own. */
export const loopAt = (walked, off = 0) => ((((walked * LOOP_RATE) / (2 * Math.PI) + off) % 1) + 1) % 1;
/** A figure's square: ±B map pixels round a point cy above its feet (the yari's tip and the sashimono reach ~26 up). */
const B = 22, CY = -12;
/** The build: Field guide's slim one (the drawn figures'), the shoulders a touch broader for the armour and haori. */
const BUILD = { ...SLIM, shoulderW: 2.1, hipW: 1.0 };

const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k];
const len = (p) => Math.hypot(p[0], p[1], p[2]);
const norm = (p) => mul(p, 1 / (len(p) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UP = [0, 0, 1], FWD = [1, 0, 0], SIDE = [0, 1, 0];
const across = (n) => { const a = Math.abs(n[2]) < 0.9 ? UP : FWD, u = norm(cross(a, n)); return [u, cross(n, u)]; };
const rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);

/** The lathed solids, figures.js's profiles at the slim body's size (radii in rig units; height 0–1 along the bone). */
function shapes(S) {
  const L = S.G.lathe;
  return {
    thigh: L([[0.95, -0.08], [1.08, 0.35], [0.85, 0.85], [0.78, 1.04]]), shin: L([[0.75, -0.05], [0.82, 0.3], [0.64, 0.85], [0.6, 1.05]]),
    upper: L([[0.95, -0.06], [1.05, 0.4], [0.85, 0.85], [0.8, 1.04]]), fore: L([[0.78, -0.05], [0.9, 0.25], [0.7, 0.8], [0.62, 1.05]]),
    torso: L([[0.05, -0.02], [1.55, 0], [1.5, 0.25], [1.8, 0.62], [1.9, 0.85], [1.6, 1.0], [0.9, 1.12], [0.05, 1.14]], 16),
    skirt: L([[1.6, 0], [1.85, 0.6], [2.0, 1], [0.05, 1.01]], 16),
    flare: L([[1.7, 0], [2.15, 0.55], [2.45, 1], [0.05, 1.01]], 16), // (the kusazuri, splayed)
    sleeve: L([[1.0, -0.05], [1.35, 0.4], [1.45, 0.9], [1.3, 1.05]]), // (a haori's wide sleeve)
  };
}

/** The rig's clock for a walking frame: the stride's radians at the frame's middle. */
const clockOf = (pose, i) => (pose === 'walk' ? ((i + 0.5) / PHASES) * 2 * Math.PI : 0);

/**
 * The modelled walk (the rig's own is the drawn figure's: a short stride, still arms): the skeleton at clock ph
 * (radians), in the rig's shape. Each foot swings A forward and back, lifted on its way forward; the body dips where the
 * legs are furthest apart and rises over the planted foot; the hips turn with the forward leg and the shoulders
 * against them; each arm swings with the other leg. spread: how far apart the legs are (0–1), for a kimono's hem.
 */
function gait(B, ph) {
  const s = Math.sin(ph), c = Math.cos(ph), A = STEP_A, LIFT = 1.0, ARM = 1.8;
  const spread = Math.abs(s);
  const leg = 2 * B.leg, reach = Math.sqrt(Math.max(0, leg * leg - A * A * s * s)) - 0.15;
  const hipZ = Math.min(B.hip, reach) + 0.25 * (1 - spread); // (down at full stride, up over the planted foot)
  const lean = 0.1, hipTurn = 0.16 * s, twist = -0.1 * s;
  const pelvis = [lean * 1.2, 0, hipZ];
  const feet = [[A * s, -B.hipW, Math.max(0, c) * LIFT], [-A * s, B.hipW, Math.max(0, -c) * LIFT]];
  const hips = [add(pelvis, yaw([0, -B.hipW, 0], hipTurn)), add(pelvis, yaw([0, B.hipW, 0], hipTurn))];
  const knees = [ik(hips[0], feet[0], B.leg, [1, -0.1, 0.1]), ik(hips[1], feet[1], B.leg, [1, 0.1, 0.1])];
  const chest = add(pelvis, [B.top * Math.sin(lean), 0, B.top * Math.cos(lean)]);
  const side = [-Math.sin(twist), Math.cos(twist), 0];
  const shL = add(chest, add(mul(side, -B.shoulderW), [0, 0, -0.7]));
  const shR = add(chest, add(mul(side, B.shoulderW), [0, 0, -0.7]));
  const head = add(chest, [B.head * Math.sin(lean), 0, B.head * Math.cos(lean)]);
  const handL = add(shL, [-ARM * s, -0.35, -4.3 + 0.5 * Math.max(0, -s)]); // (the left arm forward with the right leg, a little raised)
  const handR = add(shR, [ARM * s, 0.35, -4.3 + 0.5 * Math.max(0, s)]);
  return { pose: 'walk', stride: s, spread, lean, twist, pelvis, chest, hips, knees, feet, shL, shR, head, handL, handR };
}
/** The skeleton a modelled figure's frame is built on: gait() walking, the rig standing. */
const skeletonOf = (pose, phase) => (pose === 'walk' ? gait(BUILD, clockOf(pose, phase)) : { ...rig(BUILD, { pose, phase: 0 }), spread: 0 });

/** Puts figure kind, posed (pose, phase frame), into bake frame f, in rig units (K 1). */
function putFigure(S, f, kind, pose, phase, inked = true, cap = '') {
  if (kind === 'junsa' || kind === 'gentleman' || kind === 'student') return putMeijiFigure(S, f, kind, pose, phase, inked, cap);
  if (kind !== 'doshin' && kind !== 'ashigaru') return putTownsperson(S, f, kind, pose, phase, inked, cap);
  const G = S.G, X = S.__jpShapes || (S.__jpShapes = shapes(S));
  const r = skeletonOf(pose, phase);
  const put = (g, m, M, ink = true) => f.put(g, m, M, inked && ink);
  const { pelvis, chest, hips, knees, feet, shL, shR, twist } = r;
  let { handL, handR } = r;
  const fwdT = [Math.cos(twist), Math.sin(twist), 0], side = [-Math.sin(twist), Math.cos(twist), 0], left = mul(side, -1);
  const body = [fwdT, side, UP];
  const doshin = kind === 'doshin';
  const walking = pose === 'walk';
  // what the hands hold, where the rig leaves them at its sides
  if (doshin) { // the jitte carried before him in his right hand
    handR = add(shR, [walking ? 1.6 + 0.6 * r.stride : 2.3, -0.3, walking ? -3.6 : -2.6]);
    if (!walking) handL = add(shL, [1.4, 0.5, -3.6]); // (his left on his sword's hilt)
  } else { // the yari in his right hand: upright standing, sloped forward marching
    handR = add(shR, [walking ? 1.4 : cap === 'police' ? 1.8 : 0.9, 0.4, -3.0]);
  }
  const elL = ikArm(shL, handL, -1), elR = ikArm(shR, handR, 1);
  const band = (p, d, rad, m) => { // (a ring round a limb at p, along d)
    const l = len(d) || 1, M = seg(p, add(p, d), FWD, rad, rad);
    M.multiply(rotX).multiply(new THREE.Matrix4().makeScale(1, 1, 1 / l));
    put(G.torus, m, M, false);
  };

  // legs: thigh, knee, shin, the foot
  for (let i = 0; i < 2; i++) {
    const ank = add(feet[i], [0, 0, 0.6]);
    put(X.thigh, doshin ? 'jp.kimono' : 'jp.hakama', seg(hips[i], knees[i], FWD));
    put(G.sphere, doshin ? 'jp.legging' : 'jp.armour', at(knees[i], body, [0.78, 0.78, 0.78]), false);
    put(X.shin, doshin ? 'jp.legging' : 'jp.armour', seg(knees[i], ank, FWD));
    if (!doshin) band(add(knees[i], mul(sub(ank, knees[i]), 0.55)), sub(ank, knees[i]), 0.72, 'jp.lace');
    put(G.sphere, doshin ? 'jp.tabi' : 'jp.straw', at(add(feet[i], [0.35, 0, 0.4]), [FWD, SIDE, UP], [1.15, 0.65, 0.5]));
    if (doshin) put(G.box, 'jp.sole', at(add(feet[i], [0.35, 0, 0.08]), [FWD, SIDE, UP], [2.3, 1.2, 0.18]), false); // (his setta)
  }
  // the body
  const hemTop = add(pelvis, [0, 0, 0.6]);
  if (doshin) {
    put(X.skirt, 'jp.kimono', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 2.9], FWD, 1, 0.8 + 0.35 * r.spread)); // (the kimono, to the knee)
    put(X.torso, 'jp.haori', seg(add(pelvis, [0, 0, -0.4]), chest, fwdT, 1.05, 0.8));
    put(X.skirt, 'jp.haori', seg(add(pelvis, [0, 0, 0.8]), [pelvis[0] - 0.25, pelvis[1], pelvis[2] - 1.4], FWD, 1.12, 0.9)); // (the haori's hem, tucked up)
    put(G.box, 'jp.kimono', at(add(chest, add(mul(fwdT, 1.55), [0, 0, -2.2])), body, [0.25, 0.9, 3.2]), false); // (the kimono at the haori's open front)
    put(G.box, 'jp.obi', at(add(pelvis, add(mul(fwdT, 1.55), [0, 0, 0.7])), body, [0.25, 1.2, 0.7]), false);
    for (const sd of [-1, 1]) put(G.box, 'jp.collar', at(add(chest, add(add(mul(fwdT, 1.45), mul(side, sd * 0.35)), [0, 0, -0.9])), [fwdT, side, UP].map((a, k) => (k === 1 ? norm(add(side, [0, 0, -sd * 0.9])) : k === 2 ? norm(add(UP, mul(side, sd * 0.9))) : a)), [0.18, 0.22, 1.7]), false); // (the white under-collar, a V)
    put(G.sphere, 'jp.mon', at(add(chest, add(mul(fwdT, -1.78), [0, 0, -1.0])), body, [0.2, 0.62, 0.62]), false); // (his crest on his back)
    for (const sd of [-1, 1]) put(G.sphere, 'jp.mon', at(add(chest, add(add(mul(fwdT, 1.55), mul(side, sd * 1.05)), [0, 0, -0.9])), body, [0.15, 0.36, 0.36]), false); // (and on each breast)
    // the two swords, thrust through the obi at his left hip: hilts forward and up, the scabbards trailing back and down
    // (angled out from his side a little, so they show against the haori: white-wrapped hilts, brown lacquer scabbards)
    for (const [o, L, h] of [[0, 7.0, 2.2], [0.5, 4.6, 1.7]]) {
      const base = add(add(pelvis, mul(left, 1.35 + o * 0.25)), add(mul(fwdT, 0.9 - o), [0, 0, 0.75 - o * 0.3]));
      const fwdUp = norm(add(add(mul(fwdT, 0.9), mul(left, 0.18)), [0, 0, 0.3])), back = norm(add(add(mul(fwdT, -0.9), mul(left, 0.3)), [0, 0, -0.35]));
      put(G.cyl, 'jp.tsuka', seg(base, add(base, mul(fwdUp, h)), UP, 0.3, 0.3), false);
      put(G.cyl, 'jp.gold', seg(add(base, mul(fwdUp, -0.1)), add(base, mul(fwdUp, 0.12)), UP, 0.55, 0.55), false); // (the tsuba)
      put(G.cyl, 'jp.saya', seg(base, add(base, mul(back, L)), UP, 0.3, 0.27));
    }
  } else {
    put(X.flare, 'jp.armour', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 2.2], FWD, 1, 0.85 + 0.25 * r.spread)); // (the kusazuri)
    band(add(hemTop, [0, 0, -1.6]), [0, 0, -1], 2.2, 'jp.lace');
    put(X.torso, 'jp.armour', seg(add(pelvis, [0, 0, -0.2]), chest, fwdT, 1.05, 0.85)); // (the okegawa-dō)
    band(add(pelvis, mul(sub(chest, pelvis), 0.45)), sub(chest, pelvis), 1.75, 'jp.lace');
    put(G.sphere, 'jp.gold', at(add(add(pelvis, mul(sub(chest, pelvis), 0.7)), mul(fwdT, 1.72)), body, [0.15, 0.6, 0.6]), false); // (his lord's crest on the dō)
  }
  // the neck and head
  const hy = twist * 0.5, hf = yaw([1, 0, 0], hy), hs = yaw([0, 1, 0], hy), HA = [hf, hs, UP], head = r.head;
  const hat = (a, b, h) => add(head, add(mul(hf, a), add(mul(hs, b), [0, 0, h])));
  put(G.cyl, 'jp.skin', seg(add(chest, [0.1, 0, -0.4]), sub(head, [0, 0, 0.6]), FWD, 0.55, 0.55), false);
  put(G.sphere, 'jp.skin', at(head, HA, [1.15, 1.05, 1.25]));
  for (const sg of [-1, 1]) put(G.sphere, 'jp.eye', at(hat(1.0, sg * 0.42, 0.15), HA, [0.18, 0.18, 0.2]), false);
  if (doshin) { // the hair: the sides and back, the pate shaved; the topknot laid forward over it
    put(G.sphere, 'jp.hair', at(hat(-0.5, 0, -0.05), HA, [0.8, 1.08, 1.05]), false);
    put(G.box, 'jp.hair', at(hat(0.05, 0, 1.2), HA, [1.4, 0.32, 0.32]), false);
  } else { // the jingasa: a wide, shallow cone of black lacquer
    put(G.taper(0.08, 16), 'jp.hat', seg(hat(0, 0, 0.55), hat(0, 0, 1.5), hf, 2.3, 2.3));
    put(G.sphere, 'jp.gold', at(hat(1.45, 0, 0.95), [norm(add(hf, [0, 0, 0.7])), hs, norm(add(UP, mul(hf, -0.7)))], [0.12, 0.5, 0.5]), false); // (the crest on his jingasa)
  }
  // the arms: upper arm, forearm (a haori's wide sleeve; an ashigaru's kote), the hand
  for (const [sh, el, hd] of [[shL, elL, handL], [shR, elR, handR]]) {
    const fd = sub(hd, el), fl = len(fd) || 1, wrist = sub(hd, mul(fd, 0.4 / fl));
    put(X.upper, doshin ? 'jp.haori' : 'jp.sleeve', seg(sh, el, UP));
    if (doshin) {
      put(X.sleeve, 'jp.haori', seg(el, wrist, UP));
      put(G.box, 'jp.haori', at(add(add(el, mul(fd, 0.45)), [0, 0, -0.9]), body, [0.6, 0.35, 1.6]), false); // (the sleeve's hang)
    } else {
      put(X.fore, 'jp.armour', seg(el, wrist, UP));
      put(G.dome, 'jp.armour', at(add(sh, [0, 0, 0.25]), [fwdT, UP, side], [1.35, 0.9, 1.3])); // (the sode, small)
    }
    put(G.sphere, 'jp.skin', at(hd, body, [0.5, 0.5, 0.55]), false);
  }
  // what's held
  if (doshin) { // the jitte: an iron rod, its hook, its red tassel at the pommel
    const d = norm(add(norm(sub(handR, elR)), mul(fwdT, 1.1)));
    const dj = walking ? d : norm(add(mul(fwdT, 0.85), [0, 0, 0.55])); // (standing by: held up, ready)
    put(G.cyl, 'jp.iron', seg(sub(handR, mul(dj, 0.6)), add(handR, mul(dj, 3.6)), UP, 0.22, 0.22));
    put(G.box, 'jp.iron', at(add(handR, add(mul(dj, 1.2), mul(side, 0.4))), [dj, side, cross(dj, side)], [1.2, 0.24, 0.24]), false); // (its hook)
    put(G.sphere, 'jp.tassel', at(add(sub(handR, mul(dj, 1.0)), [0, 0, -0.8]), body, [0.5, 0.5, 0.75])); // (its red tassel, hanging)
  } else {
    // the yari
    const level = !walking && cap === 'police'; // (on a police call, standing: levelled at the road)
    const d = walking ? norm(add(mul(fwdT, 0.28), UP)) : level ? norm(add(mul(fwdT, 0.85), [0, 0, 0.5])) : norm(add(mul(fwdT, 0.06), UP));
    const butt = sub(handR, mul(d, walking || level ? 5.5 : (handR[2] - 0.2) / d[2])), tip = add(butt, mul(d, 24));
    put(G.cyl, 'jp.shaft', seg(butt, tip, FWD, 0.27, 0.27), false);
    put(G.cone, 'jp.steel', seg(tip, add(tip, mul(d, 2.4)), FWD, 0.38, 0.38), false);
    // the sashimono: a pole up from its back, the banner hung beside it, a white mon on it
    const back = add(chest, add(mul(fwdT, -1.6), [0, 0, -2.5])), top = add(back, [0, 0, 11.5]);
    put(G.cyl, 'jp.pole', seg(back, top, FWD, 0.14, 0.14), false);
    const flag = add(top, add(mul(side, 0.0), [0, 0, -3.1]));
    const police = cap === 'police'; // (on a police call: a white banner, the black crest; the fire squad's red)
    put(G.box, police ? 'jp.flagw' : 'jp.banner', at(add(flag, mul(fwdT, -0.1)), body, [0.12, 3.3, 6.0]));
    for (const o of [-0.22, 0.02]) put(G.sphere, police ? 'jp.flagmon' : 'jp.mon', at(add(flag, add(mul(fwdT, o), [0, 0, 0.7])), body, [0.08, 0.95, 0.95]), false);
  }
}
/**
 * A townsperson, in rig units (K 1): kind 'walker' (a kosode to mid-shin, obi, bare shins, waraji, topknot), 'peddler'
 * (a botefuri: the same, tucked up, a pole on his right shoulder with a basket hung fore and aft) or 'fireman' (a short
 * hanten over close momohiki, a white hachimaki, tabi). Their kimono or hanten is the tinted 'team' material: one bake
 * for every colour. cap: '' (bare head), 'kasa' (a straw hat) or 'band' (a hachimaki).
 */
function putTownsperson(S, f, kind, pose, phase, inked, cap) {
  const G = S.G, X = S.__jpShapes || (S.__jpShapes = shapes(S));
  const r = skeletonOf(pose, phase);
  const put = (g, m, M, ink = true) => f.put(g, m, M, inked && ink);
  const { pelvis, chest, hips, knees, feet, shL, shR, twist } = r;
  let { handL, handR } = r;
  const fwdT = [Math.cos(twist), Math.sin(twist), 0], side = [-Math.sin(twist), Math.cos(twist), 0];
  const body = [fwdT, side, UP];
  const fire = kind === 'fireman', peddler = kind === 'peddler', okappiki = kind === 'okappiki';
  const legs = fire || okappiki; // (close momohiki to the ankle)
  if (peddler) handR = add(shR, [0.9, -0.3, 0.2]); // (steadying the pole on his shoulder)
  const TOOLS = ['sasumata', 'tsukubo', 'sodegarami'];
  const tool = okappiki && TOOLS.includes(cap) ? cap : null; // (a torikata: one of the three arrest poles, in both hands)
  const walking = pose === 'walk';
  const dp = tool ? (walking ? norm(add(mul(fwdT, 0.25), UP)) : norm(add(mul(fwdT, 0.8), [0, 0, 0.55]))) : null; // (carried upright; standing, levelled at the road)
  if (tool) { handR = add(shR, [1.6, 0.1, -3.0]); handL = add(handR, add(mul(dp, 2.6), mul(side, -1.2))); }
  else if (okappiki) handL = add(shL, [2.6, -0.4, -2.2]); // (the lantern's pole held out before him)
  const elL = ikArm(shL, handL, -1), elR = ikArm(shR, handR, 1);
  for (let i = 0; i < 2; i++) {
    const ank = add(feet[i], [0, 0, 0.6]);
    put(X.thigh, legs ? 'jp.legging' : 'team', seg(hips[i], knees[i], FWD));
    if (legs) { put(X.shin, 'jp.legging', seg(knees[i], ank, FWD)); if (okappiki) put(X.shin, 'jp.tabi', seg(add(knees[i], mul(sub(ank, knees[i]), 0.35)), ank, FWD, 1.08, 1.08), false); } // (his kyahan, white)
    else { // (the kimono over the shin to its middle, so a stride's knee doesn't show through; bare below)
      const mid = add(knees[i], mul(sub(ank, knees[i]), 0.5));
      put(X.shin, 'team', seg(knees[i], mid, FWD), false);
      put(X.shin, 'jp.skin', seg(mid, ank, FWD), false);
    }
    put(G.sphere, fire ? 'jp.tabi' : 'jp.straw', at(add(feet[i], [0.35, 0, 0.4]), [FWD, SIDE, UP], [1.15, 0.65, 0.5]));
  }
  const hemTop = add(pelvis, [0, 0, 0.6]);
  const hem = fire ? 0.9 : okappiki ? 1.5 : peddler ? 2.2 : 3.4; // (how far below the waist its hem falls)
  put(X.skirt, 'team', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - hem], FWD, fire ? 1.08 : 1, (fire ? 0.8 : 0.95) + (fire ? 0.15 : 0.4) * r.spread));
  put(X.torso, 'team', seg(add(pelvis, [0, 0, -0.3]), chest, fwdT, 1.0, 0.8));
  put(G.ring, fire ? 'jp.band' : 'jp.obi', at(add(pelvis, [0, 0, 0.7]), [[0.85, 0, 0], SIDE, UP], [1.75, 1.75, 6]), false);
  if (fire) put(G.box, 'jp.band', at(add(chest, add(mul(fwdT, -1.65), [0, 0, -2])), body, [0.2, 1.4, 1.6]), false); // (his brigade's mark on his back)
  // the head
  const hy = twist * 0.5, hf = yaw([1, 0, 0], hy), hs = yaw([0, 1, 0], hy), HA = [hf, hs, UP], head = r.head;
  const hat = (a, b, h) => add(head, add(mul(hf, a), add(mul(hs, b), [0, 0, h])));
  put(G.cyl, 'jp.skin', seg(add(chest, [0.1, 0, -0.4]), sub(head, [0, 0, 0.6]), FWD, 0.55, 0.55), false);
  put(G.sphere, 'jp.skin', at(head, HA, [1.15, 1.05, 1.25]));
  for (const sg of [-1, 1]) put(G.sphere, 'jp.eye', at(hat(1.0, sg * 0.42, 0.15), HA, [0.18, 0.18, 0.2]), false);
  put(G.sphere, 'jp.hair', at(hat(-0.5, 0, -0.05), HA, [0.8, 1.08, 1.05]), false);
  if (cap === 'kasa') put(G.taper(0.05, 14), 'jp.straw', seg(hat(0, 0, 0.5), hat(0, 0, 1.9), hf, 2.1, 2.1));
  else if (cap === 'bowler') { // (kimono with a Western bowler hat — classic Meiji street contrast)
    put(G.cyl, 'jp.boot', seg(hat(0, 0, 0.72), hat(0, 0, 0.92), hf, 1.65, 1.65));
    put(G.sphere, 'jp.boot', at(hat(0, 0, 1.35), HA, [1.22, 1.15, 0.95]));
  } else {
    put(G.box, 'jp.hair', at(hat(0.05, 0, 1.2), HA, [1.4, 0.32, 0.32]), false);
    if (cap === 'band' || fire || okappiki) put(G.ring, 'jp.band', at(hat(0.05, 0, 0.72), [hf, hs, UP], [1.0, 0.95, 5]), false); // (round the brow, above the eyes)
  }
  // the arms: sleeves in its kimono, the hands
  for (const [sh, el, hd] of [[shL, elL, handL], [shR, elR, handR]]) {
    const fd = sub(hd, el), fl = len(fd) || 1, wrist = sub(hd, mul(fd, 0.4 / fl));
    put(X.upper, 'team', seg(sh, el, UP));
    put(fire ? X.fore : X.sleeve, fire ? 'team' : 'team', seg(el, wrist, UP));
    put(G.sphere, 'jp.skin', at(hd, body, [0.5, 0.5, 0.55]), false);
  }
  if (okappiki && !tool) { // his jitte through his obi at the right hip; the lantern's short pole in his left hand
    put(G.cyl, 'jp.iron', seg(add(pelvis, add(mul(side, 1.5), [0.5, 0, -0.6])), add(pelvis, add(mul(side, 1.6), [1.2, 0, 2.3])), UP, 0.17, 0.17), false);
    put(G.sphere, 'jp.tassel', at(add(pelvis, add(mul(side, 1.5), [0.45, 0, -0.9])), body, [0.3, 0.3, 0.45]), false);
    put(G.cyl, 'jp.pole', seg(handL, add(handL, add(mul(fwdT, 1.2), [0, 0, 1.6])), UP, 0.1, 0.1), false);
  }
  if (tool) { // the arrest pole: an oak shaft, its iron head (the sasumata's fork, the tsukubō's T, the sodegarami's barbs)
    const butt = sub(handR, mul(dp, 5)), tip = add(handR, mul(dp, 14));
    put(G.cyl, 'jp.pole', seg(butt, tip, UP, 0.22, 0.22));
    const [u] = across(dp), ax = [dp, u, cross(dp, u)];
    if (tool === 'sasumata') {
      put(G.box, 'jp.iron', at(tip, ax, [0.3, 2.8, 0.3]), false);
      for (const sd of [-1, 1]) put(G.box, 'jp.iron', at(add(add(tip, mul(u, sd * 1.35)), mul(dp, 0.7)), ax, [1.4, 0.3, 0.3]), false);
    } else if (tool === 'tsukubo') {
      put(G.box, 'jp.iron', at(add(tip, mul(dp, 0.2)), ax, [0.6, 3.4, 0.45]), false);
    } else {
      for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) put(G.box, 'jp.iron', at(add(add(tip, mul(dp, -0.8 * k)), mul(u, sd * 0.45)), [norm(add(dp, mul(u, sd))), u, cross(dp, u)], [0.9, 0.18, 0.18]), false);
    }
  }
  if (peddler) { // the pole on his right shoulder, fore and aft, a basket hung from each end
    const at0 = add(shR, [0, 0.2, 0.6]);
    const a = add(at0, mul(fwdT, -5.5)), b = add(at0, mul(fwdT, 5.5));
    put(G.cyl, 'jp.pole', seg(a, b, UP, 0.17, 0.17), false);
    for (const e of [a, b]) {
      const top = add(e, [0, 0, -0.1]), low = add(e, [0, 0, -5.2]);
      put(G.cyl, 'jp.pole', seg(low, top, FWD, 0.06, 0.06), false);
      put(G.taper(1.25, 12), 'jp.basket', seg(add(low, [0, 0, -1.6]), low, FWD, 1.2, 1.2));
    }
  }
  if (cap === 'umbrella') { // open bat-wing Western umbrella carried overhead
    const uTop = add(head, [0.2, 0.3, 3.4]);
    put(G.cyl, 'jp.pole', seg(handR, uTop, UP, 0.11, 0.11), false);
    put(G.taper(0.08, 12), 'jp.umbrella', seg(add(uTop, [0, 0, -1.3]), uTop, FWD, 3.0, 3.0));
  }
}

/**
 * Meiji 3D figures (M22, M39, M40):
 *   junsa: patrolman in dark navy Western uniform, brass buttons, peaked cap, and steel sabre at his left hip;
 *   gentleman: Western tailored suit ('team' tinted), white shirt front, leather shoes, bowler hat (and optional bat-wing umbrella);
 *   student: dark navy high-collar student tunic over pleated hakama, white-banded peaked student cap.
 */
function putMeijiFigure(S, f, kind, pose, phase, inked, cap) {
  const G = S.G, X = S.__jpShapes || (S.__jpShapes = shapes(S));
  const r = skeletonOf(pose, phase);
  const put = (g, m, M, ink = true) => f.put(g, m, M, inked && ink);
  const { pelvis, chest, hips, knees, feet, shL, shR, twist } = r;
  let { handL, handR } = r;
  const fwdT = [Math.cos(twist), Math.sin(twist), 0], side = [-Math.sin(twist), Math.cos(twist), 0], left = mul(side, -1);
  const body = [fwdT, side, UP];
  const junsa = kind === 'junsa', student = kind === 'student', suit = kind === 'gentleman';
  const coatMat = suit ? 'team' : 'jp.navy';
  if (cap === 'umbrella') handR = add(shR, [1.2, 0.35, -1.2]);
  else if (junsa && cap === 'lantern') handL = add(shL, [2.4, -0.35, -2.1]);
  const elL = ikArm(shL, handL, -1), elR = ikArm(shR, handR, 1);

  // legs & footwear
  for (let i = 0; i < 2; i++) {
    const ank = add(feet[i], [0, 0, 0.55]);
    const legMat = student ? 'jp.hakama' : coatMat;
    put(X.thigh, legMat, seg(hips[i], knees[i], FWD));
    put(X.shin, legMat, seg(knees[i], ank, FWD));
    put(G.sphere, 'jp.boot', at(add(feet[i], [0.4, 0, 0.38]), [FWD, SIDE, UP], [1.2, 0.65, 0.48]));
  }

  // coat / tunic / student hakama
  const hemTop = add(pelvis, [0, 0, 0.6]);
  if (student) {
    put(X.skirt, 'jp.hakama', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 3.2], FWD, 1.04, 0.96 + 0.36 * r.spread));
  } else {
    put(X.skirt, coatMat, seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 1.35], FWD, 1.05, 0.92 + 0.16 * r.spread));
  }
  put(X.torso, coatMat, seg(add(pelvis, [0, 0, -0.3]), chest, fwdT, 1.03, 0.82));

  if (suit) { // white shirt front V at the jacket's lapels
    put(G.box, 'jp.shirt', at(add(chest, add(mul(fwdT, 1.56), [0, 0, -1.35])), body, [0.22, 0.78, 1.9]), false);
  } else { // brass button row down the tunic front (junsa & student)
    for (const dz of [-0.8, -1.8, -2.8]) {
      put(G.sphere, 'jp.brass', at(add(chest, add(mul(fwdT, 1.68), [0, 0, dz])), body, [0.16, 0.24, 0.24]), false);
    }
  }

  if (junsa) {
    // belt & steel sabre in scabbard at his left hip
    put(G.ring, 'jp.boot', at(add(pelvis, [0, 0, 0.65]), [[0.85, 0, 0], SIDE, UP], [1.72, 1.72, 4.5]), false);
    const base = add(add(pelvis, mul(left, 1.45)), add(mul(fwdT, 0.55), [0, 0, 0.5]));
    const back = norm(add(add(mul(fwdT, -0.82), mul(left, 0.22)), [0, 0, -0.52]));
    put(G.cyl, 'jp.brass', seg(base, add(base, mul(fwdT, 1.2)), UP, 0.28, 0.28), false);
    put(G.cyl, 'jp.steel', seg(base, add(base, mul(back, 6.2)), UP, 0.24, 0.2));
    if (cap === 'lantern') {
      put(G.cyl, 'jp.iron', seg(handL, add(handL, add(mul(fwdT, 0.9), [0, 0, 0.6])), UP, 0.1, 0.1), false);
    }
  }

  // neck, head & Meiji headgear (bowler hat or peaked cap)
  const hy = twist * 0.5, hf = yaw([1, 0, 0], hy), hs = yaw([0, 1, 0], hy), HA = [hf, hs, UP], head = r.head;
  const hat = (a, b, h) => add(head, add(mul(hf, a), add(mul(hs, b), [0, 0, h])));
  put(G.cyl, 'jp.skin', seg(add(chest, [0.1, 0, -0.4]), sub(head, [0, 0, 0.6]), FWD, 0.55, 0.55), false);
  put(G.sphere, 'jp.skin', at(head, HA, [1.15, 1.05, 1.25]));
  for (const sg of [-1, 1]) put(G.sphere, 'jp.eye', at(hat(1.0, sg * 0.42, 0.15), HA, [0.18, 0.18, 0.2]), false);
  put(G.sphere, 'jp.hair', at(hat(-0.45, 0, -0.05), HA, [0.82, 1.06, 0.98]), false);

  if (suit) { // bowler hat (yamabō): curled brim + rounded derby crown
    put(G.cyl, 'jp.boot', seg(hat(0, 0, 0.72), hat(0, 0, 0.92), hf, 1.68, 1.68));
    put(G.sphere, 'jp.boot', at(hat(0, 0, 1.38), HA, [1.24, 1.16, 0.96]));
  } else { // peaked cap (junsa police cap with brass star, or student cap with white band)
    put(G.cyl, 'jp.navy', seg(hat(0, 0, 0.72), hat(0, 0, 1.48), hf, 1.22, 1.38));
    put(G.box, 'jp.boot', at(hat(0.95, 0, 0.76), HA, [0.9, 1.5, 0.16]), false); // visor
    if (student) put(G.ring, 'jp.shirt', at(hat(0, 0, 0.9), [hf, hs, UP], [1.24, 1.24, 3.5]), false);
    else put(G.sphere, 'jp.brass', at(hat(1.24, 0, 1.12), HA, [0.16, 0.32, 0.32]), false);
  }

  // tailored sleeves & hands
  for (const [sh, el, hd] of [[shL, elL, handL], [shR, elR, handR]]) {
    const fd = sub(hd, el), fl = len(fd) || 1, wrist = sub(hd, mul(fd, 0.4 / fl));
    put(X.upper, coatMat, seg(sh, el, UP));
    put(X.fore, coatMat, seg(el, wrist, UP));
    put(G.sphere, 'jp.skin', at(hd, body, [0.5, 0.5, 0.55]), false);
  }

  if (cap === 'umbrella') { // open bat-wing Western umbrella carried overhead
    const uTop = add(head, [0.2, 0.3, 3.5]);
    put(G.cyl, 'jp.pole', seg(handR, uTop, UP, 0.11, 0.11), false);
    put(G.taper(0.08, 12), 'jp.umbrella', seg(add(uTop, [0, 0, -1.3]), uTop, FWD, 3.05, 3.05));
  }
}
/** An elbow between shoulder and hand, as figure.js bends one (pole: out to its side, back and down). */
function ikArm(s, h, sd) {
  const L = BUILD.arm, d = sub(h, s), dist = len(d) || 1, l = Math.max(L, dist / 2 + 0.1), off = Math.sqrt(l * l - (dist * dist) / 4);
  let p = [-0.3, sd * 0.8, -1];
  p = norm(sub(p, mul(d, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (dist * dist))));
  return add(add(s, mul(d, 0.5)), mul(p, off));
}

// ---------- the bakery and drawing ----------

let BK = null, S0 = null, FAILED = false, dirty = true, ticking = false, idle = 0;
/** The bakery, made the first time a modelled figure's drawn (null: no WebGL, so drawn figures stand in). */
function bk() {
  if (BK || FAILED) return BK;
  S0 = solids();
  if (!S0) { FAILED = true; return null; }
  for (const [k, h] of Object.entries(COLOURS)) if (!S0.has(k)) S0.material(k, h);
  BK = bakery(S0, { dpr: typeof devicePixelRatio === 'number' ? devicePixelRatio : 1 });
  BK.prepare({ B });
  return BK;
}
/** Each frame's baking runs before that frame's first figure: a frame clock off requestAnimationFrame, stopped when idle. */
function tick() {
  dirty = true;
  if (++idle > 120) { ticking = false; return; }
  requestAnimationFrame(tick);
}
function frameStart() {
  idle = 0;
  if (!ticking && typeof requestAnimationFrame === 'function') { ticking = true; requestAnimationFrame(tick); }
  if (dirty) { dirty = false; BK.run(); }
}

/** The night's band: how dark and how warm, quantised (a bake a step), and a map view's, if one's on; and the colours at it. */
const night = () => `n${Math.round(darkness() * 6)}w${Math.round(warmth() * 3)}${viewKey().replace(/[|@]/g, '~')}`; // (a bake key's stage holds neither)
const COLS = new Map();
function coloursAt(band) {
  let c = COLS.get(band);
  if (!c) { c = {}; for (const [k, h] of Object.entries(COLOURS)) c[k] = dim(h); COLS.set(band, c); }
  return c;
}
const LOOKS = new Map();
const MASS = { doshin: 'jp.haori', ashigaru: 'jp.armour', junsa: 'jp.navy', student: 'jp.navy' };

/**
 * Draws a modelled figure of kind at map point (gx, gy): its pose ('walk' | 'stand'), facing (an angle on the map, as
 * figure.js's), walked (how far it's come along its heading, in squares: its walk's clock, LOOP_RATE to a square),
 * off (a phase of its own, 0 to 1 of a loop, so a crowd doesn't step as one), tint (a townsperson's kimono,
 * '#rrggbb', drawn on at draw time), cap ('' | 'kasa' | 'band' | ...), k (its height over the drawn 12px: a ferry's
 * passengers are 9).
 * zoom: the view's. Returns false when there's no WebGL (the caller draws its drawn figure), else
 * what the bake cache did.
 */
export function drawModelled(ctx, kind, gx, gy, { pose = 'stand', facing = 0, walked = 0, off = 0, zoom = 1, inked = true, tint = null, cap = '', k = 1 } = {}) {
  const b = bk();
  if (!b) return false;
  frameStart();
  const fi = facingIndex(facing), f = loopAt(walked, off);
  const ph = pose === 'walk' ? Math.floor(f * PHASES) % PHASES : 0;
  const town = kind !== 'doshin' && kind !== 'ashigaru' && kind !== 'junsa' && kind !== 'student';
  const nb = night(), size = Math.round(k * 12);
  const id = `${kind}|${pose}|${ph}|${fi}|${nb}|${inked}|${cap}|${size}`;
  let l = LOOKS.get(id);
  if (!l) {
    // (a tinted look's band is empty, every colour sharing it: the night goes in its stage instead)
    l = { keys: b.keys({ subject: `jp-${kind}${cap ? '-' + cap : ''}-${size}`, band: '', stage: `${pose}-${nb}${inked ? '' : '-unlined'}`, phase: ph, facing: String(fi) }),
      put: (fr) => putFigure(S0, fr, kind, pose, ph, inked, cap), frame: { K: k, psi: facingAngle(fi) } };
    LOOKS.set(id, l);
  }
  const colours = coloursAt(nb), hex = town ? dim(tint || '#7a5a3a') : null;
  return b.look(ctx, l.keys, { wx: gx, wy: gy, B: B * k, cy: CY * k, zoom, put: l.put, colours, frame: l.frame, period: pose === 'walk' ? PHASES : 0,
    tint: hex, mass: [{ x: -0.03, y: -0.03, w: 0.06, d: 0.06, z: 0, h: 12 * k, hex: hex || colours[MASS[kind]] }] });
}
/** The bake cache's numbers (for the bench). */
export const peopleStats = () => (BK ? BK.stats() : null);
