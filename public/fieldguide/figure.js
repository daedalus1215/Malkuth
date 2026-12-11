// Field guide's Figure: every person drawn on a map that wears Field guide (a Park guest, staff or rider, a City café
// regular) is this one rig, with renderers plugged into it (GLOSSARY.md: Figure, Kit). The rig is the race prototype's
// (inkedWorker's skeleton, its ik, the hammer's swing keys, the sine walk, continuous facing), lifted out and given
// City's slim proportions.
//
// A figure is a body (its proportions and looks: skin and hair by who it is), a Kit (what it wears and holds) and a
// plan (its pose: stand, walk, hammer, sit or queue, the pose's clock, and the way it faces, any angle round). rig()
// poses the skeleton from the plan; a renderer draws it at the height its theme passes (City's cafés 12px, Park about
// 22px), every colour through dim. points() gives its hands and the top of its head on the screen, for what it
// carries and the umbrella it holds up.
//
// Renderers: the flat one (the default) is City's café figure, scaled, unlined and drawn live each frame, or, for a
// crowd (baked: true), baked by step and laid down as an image (a crowd of 600 live missed the bench gate). It's the
// only one: City, Japan and Park stay 2D, drawn in code (three.js is for the races), so the 3D renderer once
// planned as a setting isn't built.
//
// Drawing a figure reads no clock (only a crowd's baking times itself, to keep to its share of a frame): the same
// figure, plan and darkness draw the same, so a ride can bake its riders (sat) into its frames.
import { TW, TH, hash, rr, ellipse, clamp } from '../draw.js';
import { dim, darkness, viewKey } from './dim.js';

// ---------- the body ----------

// skin and hair, picked by who it is
const SKIN = ['#f1c7a5', '#e0ac85', '#c68b62', '#9a6646', '#6f4630'];
const HAIR = ['#2b2118', '#5a3b22', '#b8894a', '#8a8f99', '#1d1f24', '#7a2e1f'];

/**
 * City's slim proportions, in the rig's units: the flat figure's pixels at height 12 (City's cafés). up from its feet:
 * hip, the top (shoulders to hip), the head's middle over the top; across: hips and shoulders from its middle; and
 * each leg's and arm's two bones.
 */
const SLIM = { hip: 5, top: 5.5, head: 2.1, hipW: 0.9, shoulderW: 1.9, leg: 2.6, arm: 2.5 };
const BASE = 12; // (the height the rig's units are pixels at)

/** A body for who (any string): the slim proportions, its skin and hair by its hash. */
function bodyOf(who = '', build = SLIM) {
  const h = hash(String(who));
  return { ...build, skin: SKIN[h % SKIN.length], hair: HAIR[(h >>> 4) % HAIR.length] };
}

/** A colour ('#rrggbb') darker by f, as '#rrggbb' (dim takes only those). */
function darker(c, f = 0.78) {
  const n = parseInt(c.slice(1, 7), 16);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x * f).toString(16).padStart(2, '0')).join('');
}

/**
 * A Kit (what a figure wears and holds), with what it leaves out filled in: top (its shirt or coat, lit on the left)
 * and shade (its right half), legs ([left, right]), and optionally a vest (hi-vis), a hat (a hard hat) and holds
 * ('hammer').
 */
function kitOf(k = {}) {
  const top = k.top || '#8a8f99';
  return { top, shade: k.shade || darker(top), legs: k.legs || ['#3d434e', '#2f343d'], vest: k.vest || null, hat: k.hat || null, holds: k.holds || null };
}

// ---------- the rig ----------

const POSES = ['stand', 'walk', 'hammer', 'sit', 'queue'];

/** facing: the way it looks, as an angle on the map (0 along the map's x, π/2 along its y). Toward you: */
const FRONT = Math.PI / 4;

const v3 = {
  add: (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]],
  sub: (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
  mul: (p, k) => [p[0] * k, p[1] * k, p[2] * k],
  dot: (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
  len: (p) => Math.hypot(p[0], p[1], p[2]),
};
/** Turns a local point's (forward, side) by ang round the upright. */
const yaw = (p, ang) => [p[0] * Math.cos(ang) - p[1] * Math.sin(ang), p[0] * Math.sin(ang) + p[1] * Math.cos(ang), p[2]];
/** A joint between s and h, on two bones of length L, bent toward pole (the prototype's). */
function ik(s, h, L, pole) {
  const d = v3.sub(h, s);
  const dist = v3.len(d) || 1;
  const l = Math.max(L, dist / 2 + 0.1);
  const off = Math.sqrt(l * l - (dist * dist) / 4);
  let p = v3.sub(pole, v3.mul(d, v3.dot(pole, d) / (dist * dist)));
  p = v3.mul(p, 1 / (v3.len(p) || 1));
  return v3.add(v3.add(s, v3.mul(d, 0.5)), v3.mul(p, off));
}
/** How much a way it could look (local) faces you, -1 to 1, turned psi. */
const toward = (n, psi) => { const q = yaw(n, psi); return (q[0] + q[1]) / Math.SQRT2; };

// the hammer's swing, the prototype's (a peasant's: across the body like a bat), its keys scaled to the slim
// body: [when, hands (from the chest: forward, side, up), the haft's way, twist, lean]. From ready it cocks the hammer
// back over its right shoulder, a beat, then unwinds into a blow onto the ground in front, and on through.
const R = 0.3;
const SWING = [
  [0, [5, 2, -5], [0.3, 0.2, 0.93], 0, 0.2], [0.38, [-1, 9.5, 2], [-0.5, 0.35, 0.8], 0.85, 0.14], [0.5, [-1.5, 10, 2.5], [-0.55, 0.35, 0.76], 0.95, 0.14],
  [0.6, [6, 0, -9], [0.75, -0.15, -0.62], -0.25, 0.42], [0.76, [4, -8, -1], [-0.2, -0.8, 0.55], -0.95, 0.3], [1, [5, 2, -5], [0.3, 0.2, 0.93], 0, 0.2],
].map(([w, h, d, tw, le]) => [w, h.map((x) => x * R), d, tw, le]);
const HAFT = 16.5 * R; // (the hammer's haft, hand to head)

/**
 * A figure posed: body (bodyOf) and plan { pose, phase, sit, facing }. phase is the pose's clock: walk, its stride's
 * phase (radians: City's step); hammer and queue, seconds; stand, none. sit: how far down into a seat (sit 0 stands,
 * 1 sits; the pose 'sit' with no sit is 1, any other 0). Gives the skeleton in local units (forward, side, up, from its feet;
 * not yet turned) and what a flat renderer reads straight: hip (its height), bob (how far the walk lifts it), stride
 * (-1 to 1: its legs apart), blow (0 to 1 through the hammer's strike, or -1).
 */
function rig(body, plan = {}) {
  const B = body || SLIM;
  const pose = POSES.includes(plan.pose) ? plan.pose : 'stand';
  const ph = Number(plan.phase) || 0;
  const sit = clamp(plan.sit ?? (pose === 'sit' ? 1 : 0), 0, 1);
  const hip = B.hip - 2 * sit; // (a chair's seat is lower than a standing hip)
  let bob = 0, stride = 0, sway = 0, lean = 0, twist = 0, blow = -1, feet, hands = null, haft = null;
  if (pose === 'walk') { // the sine walk
    stride = Math.sin(ph);
    bob = Math.abs(stride) * 0.5;
    twist = stride * 0.12;
    lean = 0.08;
    feet = [[1.6 * stride, -B.hipW, Math.max(0, Math.cos(ph)) * 0.9], [-1.6 * stride, B.hipW, Math.max(0, -Math.cos(ph)) * 0.9]];
  } else if (pose === 'hammer') {
    const f = (((ph * 0.75) % 1) + 1) % 1;
    const ease = (v) => v * v * (3 - 2 * v);
    let q = 0;
    while (f > SWING[q + 1][0]) q++;
    const A = SWING[q], K = SWING[q + 1], v0 = (f - A[0]) / (K[0] - A[0]);
    const v = q === 2 ? v0 * v0 : q === 3 ? 1 - (1 - v0) * (1 - v0) : ease(v0); // (fast into the blow, slowing through it)
    const mix = (p, r) => p.map((x, k) => x + (r[k] - x) * v);
    hands = mix(A[1], K[1]);
    haft = mix(A[2], K[2]);
    haft = v3.mul(haft, 1 / (v3.len(haft) || 1));
    twist = A[3] + (K[3] - A[3]) * v;
    lean = A[4] + (K[4] - A[4]) * v;
    if (f >= 0.6 && f < 0.8) blow = (f - 0.6) / 0.2;
    feet = [[-0.3, -2, 0], [0.75, 2, 0]];
  } else if (pose === 'sit') { // its feet out in front of the seat as it sits
    feet = [[1.8 * sit, -B.hipW, 0], [1.8 * sit, B.hipW, 0]];
  } else { // stand, queue: weight from foot to foot in a queue
    if (pose === 'queue') sway = Math.sin(ph * 1.3) * 0.25;
    feet = [[0, -B.hipW, 0], [0, B.hipW, 0]];
  }
  const breath = pose === 'queue' || pose === 'hammer' ? Math.sin(ph * 2.1) * 0.08 : 0;
  const pelvis = [lean * 1.2, sway, hip + bob];
  const hips = [v3.add(pelvis, yaw([0, -B.hipW, 0], twist * 0.4)), v3.add(pelvis, yaw([0, B.hipW, 0], twist * 0.4))];
  const chest = v3.add(pelvis, [B.top * Math.sin(lean), 0, B.top * Math.cos(lean) + breath]); // (the top of its top)
  const side = [-Math.sin(twist), Math.cos(twist), 0];
  const shL = v3.add(chest, v3.add(v3.mul(side, -B.shoulderW), [0, 0, -0.7]));
  const shR = v3.add(chest, v3.add(v3.mul(side, B.shoulderW), [0, 0, -0.7]));
  const head = v3.add(chest, [B.head * Math.sin(lean), 0, B.head * Math.cos(lean)]);
  let handL, handR, hammer0 = null, hammerHead = null;
  if (hands) { // both hands on the haft, the left lower
    const P = v3.add(chest, hands);
    handL = P;
    handR = v3.add(P, v3.mul(haft, 1.2));
    hammer0 = v3.sub(P, v3.mul(haft, 0.8));
    hammerHead = v3.add(hammer0, v3.mul(haft, HAFT));
  } else if (sit > 0) { // in its lap
    handL = v3.add(shL, [0.4 + 1.4 * sit, 0.4, -4.2 + 0.8 * sit]);
    handR = v3.add(shR, [0.4 + 1.4 * sit, -0.4, -4.2 + 0.8 * sit]);
  } else { // at its sides, swinging against its stride
    handL = v3.add(shL, [-1.2 * stride, -0.3, -4.5]);
    handR = v3.add(shR, [1.2 * stride, 0.3, -4.5]);
  }
  if (!hands && plan.holds === 'hammer') { // carried, over its shoulder
    const d = v3.mul([-0.75, 0.12, 0.65], 1 / Math.hypot(0.75, 0.12, 0.65));
    handR = v3.add(shR, [1.2, 0, -1.1]);
    hammer0 = v3.sub(handR, v3.mul(d, 0.9));
    hammerHead = v3.add(hammer0, v3.mul(d, HAFT));
  }
  const elL = ik(shL, handL, B.arm, [-0.3, -0.8, -1]);
  const elR = ik(shR, handR, B.arm, [-0.3, 0.8, -1]);
  const knees = [ik(hips[0], feet[0], B.leg, [1, -0.15, 0]), ik(hips[1], feet[1], B.leg, [1, 0.15, 0])];
  return {
    pose, sit, hip, bob, stride, blow, lean, twist, facing: Number.isFinite(plan.facing) ? plan.facing : FRONT,
    pelvis, chest, hips, knees, feet, shL, shR, elL, elR, handL, handR, head, hammer0, hammerHead,
  };
}

// ---------- on the screen ----------

const ACROSS = TW / Math.SQRT2; // (a rig unit across the ground is a pixel's true length: TW/√2 of them to a square)

/** Where a local point p of figure f lands on the screen, its feet at (x, y), drawn height px tall. */
function place(f, p, x, y, height = BASE) {
  const s = height / BASE;
  const q = yaw(p, f.facing);
  const gx = (q[0] * s) / ACROSS, gy = (q[1] * s) / ACROSS;
  return [x + ((gx - gy) * TW) / 2, y + ((gx + gy) * TH) / 2 - p[2] * s];
}

/**
 * Its attachment points on the screen (feet at x, y; height px): its hands (handL, handR), the top of its head (head:
 * where a hat sits and an umbrella's held over), and where a held hammer's head is (or null).
 */
function points(f, x, y, height = BASE) {
  const top = v3.add(f.head, [0, 0, 2]);
  return {
    handL: place(f, f.handL, x, y, height),
    handR: place(f, f.handR, x, y, height),
    head: place(f, top, x, y, height),
    hammer: f.hammerHead ? place(f, f.hammerHead, x, y, height) : null,
  };
}

// ---------- the flat renderer: City's café figure, scaled ----------

const FLAT_SWING = 0.9; // (how far each leg swings either way along the screen, in rig units: a step is twice it)

/**
 * The walk's phase for a flat figure whose feet are at screen x (map pixels), height px tall: the flat renderer swings
 * the legs along the screen whichever way the figure faces, so a phase that follows its screen x keeps a planted foot
 * on its pixel through each step (on average: the sine walk's foot eases) and runs the cycle the way it goes, on every
 * heading. A step (π) is the legs' whole swing, 2·FLAT_SWING px at height 12. off: a phase of its own (a seed's), so
 * a crowd doesn't step as one.
 */
const flatStride = (x, height = BASE, off = 0) => (x * Math.PI) / (2 * FLAT_SWING * (height / BASE)) + off;

/**
 * Draws a posed figure f flat (City's café look: unlined, its top lit on the left; its back hair-covered as it turns
 * away), its feet at (x, y), height px tall, in body's looks and kit k (kitOf). alpha: how much it shows.
 */
function drawFlat(ctx, x, y, f, body, k, height = BASE, alpha = 1) {
  const S = height / BASE;
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * alpha;
  const hip = f.hip * S;
  if (f.sit < 0.99) { // its legs, a stride apart as it walks
    const s = f.stride * FLAT_SWING * S;
    rr(ctx, x - 1.6 * S + s, y - hip, 1.4 * S, hip, 0.5 * S, dim(k.legs[0]));
    rr(ctx, x + 0.2 * S - s, y - hip, 1.4 * S, hip, 0.5 * S, dim(k.legs[1]));
  }
  // its top and head go where its middle is (swaying in a queue); a shift too small to see is none, so a figure
  // facing you is drawn on its feet's very pixel
  const snap = (v) => Math.round(v * 1e4) / 1e4 || 0;
  const bx = snap(place(f, [f.pelvis[0], f.pelvis[1], 0], x, y, height)[0] - x);
  x += bx;
  const top = y - hip - body.top * S - f.bob * S;
  const arms = f.pose === 'hammer' || k.holds;
  const near = toward([0, -1, 0], f.facing) > 0 ? 0 : 1; // (which arm, 0 left or 1 right, is on our side of it)
  if (arms) arm(ctx, f, near ? 0 : 1, x - bx, y, height, body, k);
  rr(ctx, x - 2 * S, top, 2 * S, body.top * S, [1.2 * S, 0, 0, 0.6 * S], dim(k.top)); // (its top, lit on the left)
  rr(ctx, x, top, 2 * S, body.top * S, [0, 1.2 * S, 0.6 * S, 0], dim(k.shade));
  if (k.vest) { // a hi-vis vest over it, and its band
    rr(ctx, x - 2 * S, top + 1 * S, 2 * S, 3.6 * S, [0, 0, 0, 0.6 * S], dim(k.vest));
    rr(ctx, x, top + 1 * S, 2 * S, 3.6 * S, [0, 0, 0.6 * S, 0], dim(darker(k.vest, 0.82)));
    rr(ctx, x - 2 * S, top + 3 * S, 4 * S, 0.6 * S, 0, dim('#e9ecef'));
  }
  // the head: its face toward you (hair on top), its back turned (hair all over), between as it turns
  const away = clamp(-toward([1, 0, 0], f.facing) / 0.6, 0, 1);
  const hx = snap(place(f, f.head, x - bx, y, height)[0] - x);
  ellipse(ctx, x + hx, top - body.head * S, 1.9 * S, 2 * S, dim(body.skin));
  if (away > 0) ellipse(ctx, x + hx, top - (3 - 0.7 * away) * S, 1.9 * S, (1.15 + 0.7 * away) * S, dim(body.hair));
  else ellipse(ctx, x + hx, top - 3 * S, 1.9 * S, 1.15 * S, dim(body.hair));
  if (k.hat) { // a hard hat, and its brim
    ellipse(ctx, x + hx, top - 3.4 * S, 2 * S, 1.3 * S, dim(k.hat));
    rr(ctx, x + hx - 2.4 * S, top - 3 * S, 4.8 * S, 0.6 * S, 0.3 * S, dim(darker(k.hat, 0.85)));
  }
  if (arms) arm(ctx, f, near, x - bx, y, height, body, k);
  ctx.globalAlpha = was;
}

/** One arm (0 left, 1 right) of a flat figure: its sleeve to the elbow, its forearm, its fist; and the hammer in it. */
function arm(ctx, f, i, x, y, height, body, k) {
  const S = height / BASE;
  const [sh, el, hd] = i ? [f.shR, f.elR, f.handR] : [f.shL, f.elL, f.handL];
  const [a, b, c] = [sh, el, hd].map((p) => place(f, p, x, y, height));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.lineWidth = 1.3 * S;
  ctx.strokeStyle = dim(i ? k.shade : k.top);
  ctx.stroke();
  if (k.holds === 'hammer' && f.hammerHead && i === 1) { // the haft, then its iron head
    const p = place(f, f.hammer0, x, y, height), q = place(f, f.hammerHead, x, y, height);
    ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
    ctx.lineWidth = 0.6 * S; ctx.strokeStyle = dim('#8a5a32'); ctx.stroke();
    ellipse(ctx, q[0], q[1], 1.1 * S, 0.8 * S, dim('#7d8490'));
  }
  ellipse(ctx, c[0], c[1], 0.65 * S, 0.65 * S, dim(body.skin));
}

// ---------- renderers ----------

const RENDERERS = { flat: drawFlat }; // (the one: see the head)
const RENDER = 'flat';

/**
 * Draws a figure, its feet at screen point (x, y): { who (its looks, by hash) or body, kit, height (px: 12 City's
 * cafés, about 22 Park), pose, phase, sit, facing, alpha, baked, renderer }. With the flat renderer
 * (renderer names one; flat is the only one). Drawn live, unless
 * baked (a crowd's: see bakedFigure). Returns the figure as posed (for points()).
 */
function figure(ctx, x, y, { who = '', body = null, kit = {}, height = BASE, pose = 'stand', phase = 0, sit, facing, alpha = 1, baked = false, renderer } = {}) {
  const render = RENDERERS[renderer] ? renderer : RENDER;
  if (baked && render === 'flat') {
    const f = bakedFigure(ctx, x, y, body || bodyFor(who), kit, height, pose, phase, sit, facing, alpha);
    if (f) return f;
  }
  const b = body || bodyOf(who);
  const k = kitOf(kit);
  const f = rig(b, { pose, phase, sit, facing, holds: k.holds });
  RENDERERS[render](ctx, x, y, f, b, k, height, alpha);
  return f;
}

// ---------- the flat renderer, baked by step ----------
// A crowd of hundreds drawn live costs too much a frame (the Figure's bench: 600 at zoom 2, tools/profile/figures.mjs), so
// a crowd's figures are drawn flat once per step (of its pose's clock, of its facing, of how far it's sat) at the
// map's zoom and darkness, and kept as an image; each frame lays the image down, on the screen's pixel. City's cafés
// are drawn live, as they always were.

// the steps: a stride in 12, a swing of the hammer in 16, a queue's sway in 8 (each of its clock's period); a turn in
// 16, sitting down in 8
const STEPS = { walk: [12, Math.PI * 2], hammer: [16, 1 / 0.75], queue: [8, (Math.PI * 2) / 1.3], stand: [1, 1], sit: [1, 1] };
const TURN = 16, SITS = 8;
// what's baked, by what its body and its kit say (not which objects they are: a crowd may build its kits afresh
// each frame), then its step as a number (darkness, zoom, height, pose, the pose's step, its turn, how far sat). A
// body's key is kept with it; so is a kit's, with what the kit said, checked each time (a kit may be changed where
// it is).
let BAKES = new Map(), KEPT = 0;
// (past that, all of them made again as they're drawn: a park's crowd of 600, each its own looks, kit and facing, walks
// through about 7200; about as much memory as 6000 were before each pose's box was its own, figureBox)
const BAKES_MAX = 14000;
const BODIES = new Map(); // (who → its body, for bodyFor)
const BODY_KEYS = new WeakMap(); // (a body as it's passed → its key: a body isn't changed once made)
const KIT_OF = new Map(); // (a kit's key → it filled in: { key, k }, the same object each time)
const KIT_SEEN = new WeakMap(); // (a kit as it's passed → what it said then, and its { key, k })
let BAKE_MS = 4, spent = 0, spentAt = -1; // (how long baking may take in any 16 ms, a frame's; past that a figure's drawn live)
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);
const canvasOf = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: w, height: h }) : null);

/** bodyOf(who), the same object each time. */
function bodyFor(who) {
  let b = BODIES.get(who);
  if (!b) {
    if (BODIES.size > 5000) BODIES.clear();
    BODIES.set(who, (b = bodyOf(who)));
  }
  return b;
}
/** A body's key: its looks and its proportions. */
function bodyKey(body) {
  let key = BODY_KEYS.get(body);
  if (key == null) {
    key = [body.skin, body.hair, body.hip, body.top, body.head, body.hipW, body.shoulderW, body.leg, body.arm].join('|');
    BODY_KEYS.set(body, key);
  }
  return key;
}
/**
 * A kit's key and it filled in (kitOf): the same filled-in kit for every kit that says the same. A kit passed again
 * (a crowd's, kept: Park's people.js) is found by itself, if it still says what it did, its key not made again.
 */
function kitFor(kit) {
  const legs = kit.legs;
  const seen = KIT_SEEN.get(kit);
  if (seen && seen.top === kit.top && seen.shade === kit.shade && seen.vest === kit.vest && seen.hat === kit.hat
    && seen.holds === kit.holds && seen.l0 === legs?.[0] && seen.l1 === legs?.[1]) return seen.e;
  const key = `${kit.top}|${kit.shade}|${legs ? `${legs[0]},${legs[1]}` : ''}|${kit.vest}|${kit.hat}|${kit.holds}`;
  let e = KIT_OF.get(key);
  if (!e) {
    if (KIT_OF.size > 5000) KIT_OF.clear();
    KIT_OF.set(key, (e = { key, k: kitOf(kit) }));
  }
  KIT_SEEN.set(kit, { top: kit.top, shade: kit.shade, vest: kit.vest, hat: kit.hat, holds: kit.holds, l0: legs?.[0], l1: legs?.[1], e });
  return e;
}

/**
 * Lays down a figure (body, kit as passed) posed as asked, from its bake (made now if it isn't yet and this frame has
 * time), its feet at (x, y). Returns the figure as posed at its step, or null if it wasn't baked (draw it live).
 */
function bakedFigure(ctx, x, y, body, kit, height, pose, phase, sit, facing, alpha) {
  const m = ctx.getTransform?.();
  if (!m || m.b || m.c || m.a <= 0 || Math.abs(m.d - m.a) > 1e-6) return null; // (a turned, skewed or stretched map: live)
  const z4 = Math.max(1, Math.round(m.a * 4)), z = z4 / 4;
  const pi = POSES.indexOf(pose);
  const [n, period] = STEPS[pose] || STEPS.stand;
  const ph = n > 1 ? Math.round(((((Number(phase) || 0) / period) % 1 + 1) % 1) * n) % n : 0;
  const fa = Number.isFinite(facing) ? facing : FRONT;
  const turn = Math.round((((fa / (Math.PI * 2)) % 1 + 1) % 1) * TURN) % TURN;
  const st = sit == null ? -1 : Math.round(clamp(sit, 0, 1) * SITS);
  const num = (((((Math.round(darkness() * 32) * 64 + z4) * 512 + Math.round(height * 4)) * 8 + pi + 1) * 16 + ph) * TURN + turn) * 10 + st + 1;
  const { key, k } = kitFor(kit);
  const bk = bodyKey(body);
  let byKit = BAKES.get(bk);
  if (!byKit) BAKES.set(bk, (byKit = new Map()));
  let steps = byKit.get(key);
  if (!steps) byKit.set(key, (steps = new Map()));
  const vk = viewKey(); // (in a map view, baked as the view has it, apart: Town flow's views.js)
  const at = vk ? num + vk : num;
  let e = steps.get(at);
  if (!e) {
    const t0 = now();
    if (Math.floor(t0 / 16) !== spentAt) { spentAt = Math.floor(t0 / 16); spent = 0; }
    if (spent > BAKE_MS) return null;
    if (KEPT >= BAKES_MAX) { BAKES = new Map(); KEPT = 0; return null; }
    const f = rig(body, { pose, phase: (ph / n) * period, sit: st < 0 ? undefined : st / SITS, facing: (turn / TURN) * Math.PI * 2, holds: k.holds });
    const [l, u, r, d] = figureBox(height, pose);
    const w = Math.ceil((l + r) * z), h = Math.ceil((u + d) * z);
    const img = canvasOf(w, h);
    if (!img) return null;
    const c = img.getContext('2d');
    c.setTransform(z, 0, 0, z, 0, 0);
    drawFlat(c, l, u, f, body, k, height, 1);
    e = { img: img.transferToImageBitmap ? img.transferToImageBitmap() : img, ox: Math.round(l * z), oy: Math.round(u * z), w: w / z, h: h / z, f };
    steps.set(at, e);
    KEPT++;
    spent += now() - t0;
  }
  // on the screen's pixel: its feet's place there, rounded, back in the map's units
  const px = Math.round(x * m.a + m.e) - e.ox, py = Math.round(y * m.a + m.f) - e.oy;
  if (alpha !== 1) {
    const was = ctx.globalAlpha;
    ctx.globalAlpha = was * alpha;
    ctx.drawImage(e.img, (px - m.e) / m.a, (py - m.f) / m.a, e.w * (z / m.a), e.h * (z / m.a));
    ctx.globalAlpha = was;
  } else ctx.drawImage(e.img, (px - m.e) / m.a, (py - m.f) / m.a, e.w * (z / m.a), e.h * (z / m.a));
  return e.f;
}
/** (for the tests and the bench: no bakes kept; ms, how long a frame may spend baking) */
function clearBakes(ms = 4) { BAKES = new Map(); KEPT = 0; BAKE_MS = ms; spentAt = -1; }
/** (how many bakes are kept) */
const bakes = () => KEPT;

/**
 * How far a figure height px tall reaches round its feet, for a bake to size its canvas: [left, up, right, down]
 * (pixels; up and left as positive distances): in pose, if it's given (any but the hammer's, half as wide: what it
 * holds carried over its shoulder), else in any, with room for a hammer held up.
 */
function figureBox(height = BASE, pose = 'hammer') {
  const s = height / BASE;
  return pose === 'hammer' || !POSES.includes(pose) ? [10 * s, 21 * s, 10 * s, 4 * s] : [6 * s, 17 * s, 6 * s, 1.5 * s];
}

export {
  SKIN, HAIR, SLIM, BASE, FRONT, POSES, bodyOf, kitOf, darker, rig, ik, yaw, toward, place, points, drawFlat, flatStride, figure,
  figureBox, clearBakes, bakes,
};
