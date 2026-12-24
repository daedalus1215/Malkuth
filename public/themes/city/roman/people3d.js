// Roman's people modelled in 3D (R40), baked by the shared public/solid/bake.js: townspeople in tunics, stolae and
// togas, lictors with fasces, vigiles with buckets and urban-cohort soldiers with scutum and pilum.
import { solids, seg, at } from '../../../solid/solid.js';
import { bakery } from '../../../solid/bake.js';
import { facingIndex, facingAngle } from '../../../solid/figures-math.js';
import { rig, ik, SLIM, yaw } from '../../../fieldguide/figure.js';
import { dim, darkness, warmth, viewKey } from '../../../fieldguide/dim.js';

const COLOURS = {
  'rm.skin': '#e0ac85', 'rm.hair': '#33241a', 'rm.eye': '#2d2018', 'rm.toga': '#efe8d6', 'rm.purple': '#6b2a4a',
  'rm.sandal': '#5a3e28', 'rm.armor': '#9aa3ad', 'rm.helmet': '#b08d57', 'rm.red': '#a83a2c', 'rm.wood': '#7a5a3a',
  'rm.iron': '#8a929c', 'rm.linen': '#e6dcc2', 'rm.gold': '#d9b24a', team: '#ffffff',
};
export const KINDS = { tunic: true, stola: true, toga: true, lictor: true, vigile: true, soldier: true };

const PHASES = 12;
const STEP_A = 3.0;
const LOOP_RATE = (2 * Math.PI) / ((4 * STEP_A) / 45.25);
export const loopAt = (walked, off = 0) => ((((walked * LOOP_RATE) / (2 * Math.PI) + off) % 1) + 1) % 1;
const B = 22, CY = -12;
const BUILD = { ...SLIM, shoulderW: 2.0, hipW: 0.95 };

const add = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const mul = (p, k) => [p[0] * k, p[1] * k, p[2] * k];
const len = (p) => Math.hypot(p[0], p[1], p[2]);
const UP = [0, 0, 1], FWD = [1, 0, 0], SIDE = [0, 1, 0];

function shapes(S) {
  const L = S.G.lathe;
  return {
    thigh: L([[0.95, -0.08], [1.08, 0.35], [0.85, 0.85], [0.78, 1.04]]),
    shin: L([[0.75, -0.05], [0.82, 0.3], [0.64, 0.85], [0.6, 1.05]]),
    upper: L([[0.95, -0.06], [1.05, 0.4], [0.85, 0.85], [0.8, 1.04]]),
    fore: L([[0.78, -0.05], [0.9, 0.25], [0.7, 0.8], [0.62, 1.05]]),
    torso: L([[0.05, -0.02], [1.5, 0], [1.5, 0.25], [1.75, 0.62], [1.82, 0.85], [1.55, 1.0], [0.9, 1.12], [0.05, 1.14]], 16),
    skirt: L([[1.5, 0], [1.75, 0.6], [1.9, 1], [0.05, 1.01]], 16),
    flare: L([[1.55, 0], [2.05, 0.55], [2.35, 1], [0.05, 1.01]], 16),
    dress: L([[1.55, 0], [1.75, 0.5], [2.1, 0.85], [2.35, 1], [0.05, 1.01]], 16),
    toga: L([[1.25, -0.1], [1.95, 0.15], [2.15, 0.55], [1.9, 0.92], [1.2, 1.1], [0.05, 1.16]], 16),
  };
}

const clockOf = (pose, i) => (pose === 'walk' ? ((i + 0.5) / PHASES) * 2 * Math.PI : 0);
function gait(B, ph) {
  const s = Math.sin(ph), c = Math.cos(ph), A = STEP_A, LIFT = 1.0, ARM = 1.7;
  const spread = Math.abs(s);
  const leg = 2 * B.leg, reach = Math.sqrt(Math.max(0, leg * leg - A * A * s * s)) - 0.15;
  const hipZ = Math.min(B.hip, reach) + 0.25 * (1 - spread);
  const lean = 0.08, hipTurn = 0.16 * s, twist = -0.1 * s;
  const pelvis = [lean * 1.2, 0, hipZ];
  const feet = [[A * s, -B.hipW, Math.max(0, c) * LIFT], [-A * s, B.hipW, Math.max(0, -c) * LIFT]];
  const hips = [add(pelvis, yaw([0, -B.hipW, 0], hipTurn)), add(pelvis, yaw([0, B.hipW, 0], hipTurn))];
  const knees = [ik(hips[0], feet[0], B.leg, [1, -0.1, 0.1]), ik(hips[1], feet[1], B.leg, [1, 0.1, 0.1])];
  const chest = add(pelvis, [B.top * Math.sin(lean), 0, B.top * Math.cos(lean)]);
  const side = [-Math.sin(twist), Math.cos(twist), 0];
  const shL = add(chest, add(mul(side, -B.shoulderW), [0, 0, -0.7]));
  const shR = add(chest, add(mul(side, B.shoulderW), [0, 0, -0.7]));
  const head = add(chest, [B.head * Math.sin(lean), 0, B.head * Math.cos(lean)]);
  const handL = add(shL, [-ARM * s, -0.35, -4.3 + 0.5 * Math.max(0, -s)]);
  const handR = add(shR, [ARM * s, 0.35, -4.3 + 0.5 * Math.max(0, s)]);
  return { pose: 'walk', stride: s, spread, lean, twist, pelvis, chest, hips, knees, feet, shL, shR, head, handL, handR };
}
const skeletonOf = (pose, phase) => (pose === 'walk' ? gait(BUILD, clockOf(pose, phase)) : { ...rig(BUILD, { pose, phase: 0 }), spread: 0 });

function ikArm(s, h, sd) {
  const L = BUILD.arm, d = sub(h, s), dist = len(d) || 1, l = Math.max(L, dist / 2 + 0.1), off = Math.sqrt(l * l - (dist * dist) / 4);
  let p = [-0.3, sd * 0.8, -1];
  p = mul(sub(p, mul(d, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (dist * dist))), 1 / (len(p) || 1));
  return add(add(s, mul(d, 0.5)), mul(p, off));
}

function putRoman(S, f, kind, pose, phase, inked = true, cap = '') {
  const G = S.G, X = S.__rmShapes || (S.__rmShapes = shapes(S));
  const r = skeletonOf(pose, phase);
  const put = (g, m, M, ink = true) => f.put(g, m, M, inked && ink);
  const { pelvis, chest, hips, knees, feet, shL, shR, twist } = r;
  let { handL, handR } = r;
  const fwdT = [Math.cos(twist), Math.sin(twist), 0], side = [-Math.sin(twist), Math.cos(twist), 0];
  const body = [fwdT, side, UP];
  const walking = pose === 'walk';
  const dress = kind === 'stola';
  const toga = kind === 'toga' || kind === 'lictor';
  const armour = kind === 'soldier';
  const tunic = kind === 'tunic' || kind === 'vigile';
  if (kind === 'lictor') { handR = add(shR, [walking ? 1.3 : 1.8, 0.4, walking ? -2.4 : -1.4]); handL = add(shL, [0.4, 0.6, -3.6]); }
  else if (kind === 'soldier') { handR = add(shR, [walking ? 1.2 : 1.4, 0.4, -2.8]); handL = add(shL, [1.5, 0.5, -2.6]); }
  else if (kind === 'vigile') { handL = add(shL, [1.2, 0.3, -3.2]); handR = add(shR, [walking ? 0.8 : 1.2, 0.3, -3.4]); }
  const elL = ikArm(shL, handL, -1), elR = ikArm(shR, handR, 1);
  // legs and sandals
  for (let i = 0; i < 2; i++) {
    const ank = add(feet[i], [0, 0, 0.6]);
    if (!dress) {
      put(X.thigh, dress ? 'team' : 'rm.skin', seg(hips[i], knees[i], FWD));
      put(X.shin, 'rm.skin', seg(knees[i], ank, FWD));
      if (tunic && !armour) put(X.thigh, 'team', seg(hips[i], add(hips[i], mul(sub(knees[i], hips[i]), 0.55)), FWD, 1.08, 1.08), false);
    }
    put(G.sphere, 'rm.sandal', at(add(feet[i], [0.35, 0, 0.35]), [FWD, SIDE, UP], [1.15, 0.65, 0.45]));
    if (armour) put(G.sphere, 'rm.iron', at(add(knees[i], [0.1, 0, 0]), body, [0.75, 0.75, 0.75]), false);
  }
  const hemTop = add(pelvis, [0, 0, 0.6]);
  if (dress) {
    put(X.dress, 'team', seg(pelvis, [pelvis[0], pelvis[1], 0.5], FWD, 1, 1.0 + 0.16 * r.spread));
    put(X.torso, 'team', seg(add(pelvis, [0, 0, -0.2]), chest, fwdT, 0.98, 0.78));
    put(G.torus, 'rm.purple', at(add(chest, [0, 0, -1.3]), [fwdT, side, UP], [2.2, 1.4, 0.35]), false); // sash
  } else if (toga) {
    put(X.skirt, 'team', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 3.0], FWD, 1, 0.8 + 0.3 * r.spread));
    put(X.torso, 'rm.toga', seg(add(pelvis, [0, 0, -0.4]), chest, fwdT, 1.08, 0.86));
    put(X.toga, 'rm.toga', seg(add(pelvis, [0, 0, 0.5]), chest, fwdT, 1.12, 0.92));
    put(G.box, 'rm.purple', at(add(chest, add(mul(fwdT, 1.75), [0, 0, -2.4])), body, [0.22, 1.6, 0.3]), false);
  } else if (armour) {
    put(X.skirt, 'rm.red', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 2.2], FWD, 1, 0.85 + 0.2 * r.spread));
    put(X.torso, 'rm.armor', seg(add(pelvis, [0, 0, -0.2]), chest, fwdT, 1.06, 0.86));
    for (const z of [-1.4, -2.7]) put(G.ring, 'rm.linen', at(add(pelvis, [0, 0, z + 2.2]), [fwdT, side, UP], [1.7, 1.55, 5]), false);
  } else {
    put(X.skirt, 'team', seg(hemTop, [pelvis[0] - 0.1, pelvis[1], pelvis[2] - 2.6], FWD, 1, 0.82 + 0.3 * r.spread));
    put(X.torso, 'team', seg(add(pelvis, [0, 0, -0.3]), chest, fwdT, 1.0, 0.8));
    put(G.ring, 'rm.wood', at(add(pelvis, [0, 0, 0.7]), [[0.85, 0, 0], SIDE, UP], [1.75, 1.75, 5]), false);
  }
  // head, hair, helmet
  const hy = twist * 0.5, hf = yaw([1, 0, 0], hy), hs = yaw([0, 1, 0], hy), HA = [hf, hs, UP], head = r.head;
  const hat = (a, b, h) => add(head, add(mul(hf, a), add(mul(hs, b), [0, 0, h])));
  put(G.cyl, 'rm.skin', seg(add(chest, [0.1, 0, -0.4]), sub(head, [0, 0, 0.6]), FWD, 0.5, 0.5), false);
  put(G.sphere, 'rm.skin', at(head, HA, [1.1, 1.0, 1.2]));
  for (const sg of [-1, 1]) put(G.sphere, 'rm.eye', at(hat(1.0, sg * 0.4, 0.15), HA, [0.17, 0.17, 0.19]), false);
  if (armour) { // galea with a red crest
    put(G.dome, 'rm.helmet', at(hat(0, 0, 0.35), HA, [1.25, 1.18, 1.05]));
    put(G.box, 'rm.red', at(hat(-0.1, 0, 1.75), HA, [2.2, 0.22, 0.9]));
    put(G.sphere, 'rm.helmet', at(hat(0.75, 0, -0.05), HA, [0.8, 1.2, 1.0]));
  } else if (kind === 'vigile') {
    put(G.dome, 'rm.helmet', at(hat(0, 0, 0.4), HA, [1.15, 1.1, 0.9]));
  } else if (dress) {
    put(G.sphere, 'rm.hair', at(hat(-0.3, 0, -0.1), HA, [0.95, 1.08, 1.05]), false);
    put(G.sphere, 'rm.hair', at(hat(-1.1, 0, 0.1), HA, [0.75, 0.8, 0.75]), false);
  } else {
    put(G.sphere, 'rm.hair', at(hat(-0.45, 0, -0.05), HA, [0.82, 1.06, 1.02]), false);
    if (toga) put(G.ring, 'rm.gold', at(hat(-0.15, 0, 0.55), [hf, hs, UP], [0.95, 0.95, 4]), false);
  }
  // arms
  for (const [sh, el, hd] of [[shL, elL, handL], [shR, elR, handR]]) {
    const fd = sub(hd, el), fl = len(fd) || 1, wrist = sub(hd, mul(fd, 0.4 / fl));
    put(X.upper, toga ? 'rm.toga' : 'team', seg(sh, el, UP));
    put(X.fore, toga ? 'rm.toga' : (armour ? 'rm.armor' : 'team'), seg(el, wrist, UP));
    put(G.sphere, 'rm.skin', at(hd, body, [0.48, 0.48, 0.52]), false);
  }
  // what's held
  if (kind === 'lictor') { // fasces: bound birch rods with an axe
    const d = norm([0, 0, 1]);
    const bottom = sub(handR, mul(d, 3)), top = add(handR, mul(d, 6));
    for (const o of [-0.9, -0.3, 0.3, 0.9]) put(G.cyl, 'rm.wood', seg(add(bottom, mul(side, o * 0.5)), add(top, mul(side, o * 0.5)), FWD, 0.22, 0.22));
    for (const z of [1, -1]) put(G.ring, 'rm.red', at(add(handR, [0, 0, z]), [FWD, SIDE, UP], [1.05, 1.05, 4]), false);
    put(G.box, 'rm.iron', at(add(top, [0, -0.8, 1.4]), [FWD, SIDE, UP], [0.25, 2.2, 2.4]), false);
  } else if (kind === 'soldier') { // pilum in right hand, curved scutum in left
    const butt = sub(handR, [0, 0, 9]), tip = add(handR, [0, 0, 16]);
    put(G.cyl, 'rm.wood', seg(butt, tip, FWD, 0.17, 0.17));
    put(G.cone, 'rm.iron', seg(tip, add(tip, [0, 0, 4]), FWD, 0.3, 0.3));
    put(G.box, 'rm.red', at(add(handL, add(mul(fwdT, 1.2), [0, 0, 1.4])), [fwdT, side, UP], [0.5, 2.8, 6.8]));
    put(G.sphere, 'rm.gold', at(add(handL, add(mul(fwdT, 1.48), [0, 0, 1.4])), body, [0.22, 1.0, 1.0]), false);
  } else if (kind === 'vigile') { // bucket in left hand, hook in right
    put(G.taper(1.15, 12), 'rm.wood', seg(add(handL, [0, 0, -1.8]), add(handL, [0, 0, 0.1]), FWD, 1.0, 1.0));
    put(G.ring, 'rm.iron', at(add(handL, [0, 0, -0.3]), [FWD, SIDE, UP], [1.18, 1.18, 3]), false);
    put(G.cyl, 'rm.wood', seg(sub(handR, [0, 0, 4]), add(handR, [0, 0, 5]), FWD, 0.13, 0.13));
    put(G.box, 'rm.iron', at(add(handR, [0.7, 0, 4.8]), [fwdT, side, UP], [1.2, 0.18, 0.18]), false);
  } else if (cap === 'amphora' && !dress) {
    const p = add(handR, add(mul(fwdT, 0.9), [0, 0, -0.5]));
    put(G.lathe([[0.25, -1.2], [0.9, -0.2], [0.8, 0.5], [0.3, 1.0], [0.34, 1.5]], 12), 'rm.wood', seg(p, add(p, [0, 0, 0.6]), FWD, 1, 1));
  }
}
const norm = (p) => mul(p, 1 / (len(p) || 1));

let BK = null, S0 = null, FAILED = false, dirty = true, ticking = false, idle = 0;
function bk() {
  if (BK || FAILED) return BK;
  S0 = solids();
  if (!S0) { FAILED = true; return null; }
  for (const [k, h] of Object.entries(COLOURS)) if (!S0.has(k)) S0.material(k, h);
  BK = bakery(S0, { dpr: typeof devicePixelRatio === 'number' ? devicePixelRatio : 1 });
  BK.prepare({ B });
  return BK;
}
function tick() { dirty = true; if (++idle > 120) { ticking = false; return; } requestAnimationFrame(tick); }
function frameStart() {
  idle = 0;
  if (!ticking && typeof requestAnimationFrame === 'function') { ticking = true; requestAnimationFrame(tick); }
  if (dirty) { dirty = false; BK.run(); }
}
const night = () => `n${Math.round(darkness() * 6)}w${Math.round(warmth() * 3)}${viewKey().replace(/[|@]/g, '~')}`;
const COLS = new Map();
function coloursAt(band) {
  let c = COLS.get(band);
  if (!c) { c = {}; for (const [k, h] of Object.entries(COLOURS)) c[k] = dim(h); COLS.set(band, c); }
  return c;
}
const LOOKS = new Map();
const MASS = { lictor: 'rm.toga', soldier: 'rm.armor', vigile: 'team' };
export function drawModelled(ctx, kind, gx, gy, { pose = 'stand', facing = 0, walked = 0, off = 0, zoom = 1, inked = true, tint = null, cap = '', k = 1 } = {}) {
  const b = bk();
  if (!b) return false;
  frameStart();
  const fi = facingIndex(facing), f = loopAt(walked, off);
  const ph = pose === 'walk' ? Math.floor(f * PHASES) % PHASES : 0;
  const nb = night(), size = Math.round(k * 12);
  const id = `${kind}|${pose}|${ph}|${fi}|${nb}|${inked}|${cap}|${size}`;
  let l = LOOKS.get(id);
  if (!l) {
    l = { keys: b.keys({ subject: `rm-${kind}${cap ? '-' + cap : ''}-${size}`, band: '', stage: `${pose}-${nb}${inked ? '' : '-unlined'}`, phase: ph, facing: String(fi) }),
      put: (fr) => putRoman(S0, fr, kind, pose, ph, inked, cap), frame: { K: k, psi: facingAngle(fi) } };
    LOOKS.set(id, l);
  }
  const colours = coloursAt(nb), hex = tint ? dim(tint) : null;
  return b.look(ctx, l.keys, { wx: gx, wy: gy, B: B * k, cy: CY * k, zoom, put: l.put, colours, frame: l.frame, period: pose === 'walk' ? PHASES : 0,
    tint: hex, mass: [{ x: -0.03, y: -0.03, w: 0.06, d: 0.06, z: 0, h: 12 * k, hex: hex || colours[MASS[kind] || 'rm.linen'] }] });
}
export const peopleStats = () => (BK ? BK.stats() : null);
