// Warcraft Town's figures (spec §4, §5.2, §6, §14.2, §18): Human's peasant and footman as 3D models posed by Field
// guide's Figure rig, baked as pose frames (4 facings × 8 phases a pose) through the bake cache, cropped to the
// figure's reach. The busy sign is a peasant hammering; the responders three peasants (one with a ladder) and a
// footman standing by; the roads' workers peasants, a hammer on the shoulder, a bundle of lumber or a sack of gold.
//
// Team colour is drawn on at draw time (tint: true, the default): a frame is baked once with its team cloth in white
// and a mask of it, and the mask is multiplied in the team's colour as it's drawn, so the eight teams share one set
// (bake.js tint). tint: false bakes each team's own frames instead.
//
//   const S = solids(), bk = bakery(S, { dpr });
//   const F = figures(S, bk);
//   // each frame, after bk.run():
//   F.draw(ctx, { kind: 'peasant', pose: 'hammer', facing, t, off, team: '#2a5cff', wx, wy }, { zoom });
//
// The models are the prototype's (prototype/race-agent, prototype-race-inked.html: worker3d, its peasant); the footman
// and the ladder are new, built on the same rig: a first representation, to be tweaked.
import * as THREE from '../../../solid/vendor/three.module.js';
import { seg, at } from '../../../solid/solid.js';
import { yaw } from '../../../fieldguide/figure.js';
import { viewState } from '../../../fieldguide/dim.js';
import { K, FIGURE, KINDS, POSES, frameOf, facingAngle, figureParts, skeleton } from '../../../solid/figures-math.js';

export * from '../../../solid/figures-math.js';

/** The figures' colours (the prototype's peasant; the footman's mail, plate and blade). team: the one tinted. */
export const COLOURS = {
  'fig.cloth': '#d9a24a', 'fig.trim': '#f2d24b', 'fig.pants': '#44484f', 'fig.wrap': '#d8b48a', 'fig.band': '#fff4e0', 'fig.shoe': '#8a4a2a',
  'fig.bracer': '#b07a45', 'fig.pad': '#e9ecef', 'fig.beard': '#8a5a30', 'fig.hair': '#9a6538', 'fig.skin': '#e9b98f', 'fig.belt': '#5a3d27',
  'fig.pouch': '#8a5636', 'fig.wood': '#8a5a32', 'fig.iron': '#7d8490', 'fig.eye': '#2d2018', 'fig.mail': '#9aa1ab', 'fig.plate': '#d7dce3',
  'fig.blade': '#eef1f4', 'fig.gold': '#e6b53e', 'fig.boot': '#5b4031', 'fig.log': '#9a6a3c', 'fig.bark': '#5e3f24',
  'fig.rope': '#c9b07a', 'fig.sack': '#b89366', team: '#2a5cff',
};

const v3 = {
  add: (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]], sub: (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
  mul: (p, k) => [p[0] * k, p[1] * k, p[2] * k], len: (p) => Math.hypot(p[0], p[1], p[2]),
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};
const norm = (p) => v3.mul(p, 1 / (v3.len(p) || 1));
const UP = [0, 0, 1], FWD = [1, 0, 0], SIDE = [0, 1, 0];
const rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);

/** The figures' own lathed solids (the prototype's), made once on S. */
function shapes(S) {
  const L = S.G.lathe;
  return {
    thigh: L([[3.4, -0.08], [3.9, 0.35], [3.0, 0.85], [2.8, 1.04]]), shin: L([[2.7, -0.05], [3.0, 0.3], [2.3, 0.85], [2.2, 1.05]]),
    upper: L([[3.8, -0.06], [4.3, 0.4], [3.3, 0.85], [3.0, 1.04]]), fore: L([[3.0, -0.05], [3.6, 0.25], [2.6, 0.8], [2.3, 1.05]]),
    torso: L([[0.1, -0.02], [6.3, 0], [6.1, 0.25], [7.3, 0.62], [7.7, 0.85], [6.6, 1.0], [3.6, 1.12], [0.1, 1.14]], 18),
    skirt: L([[6.6, 0], [7.5, 0.6], [8.1, 1], [0.1, 1.01]], 18), hood: L([[4.6, 0], [3.4, 0.5], [0.4, 1]], 12),
    helm: L([[5.3, 0], [5.4, 0.35], [4.9, 0.7], [3.2, 0.95], [0.1, 1.04]], 14),
  };
}

/** Names the figures' colours on S. */
export function figureMaterials(S) {
  for (const [k, h] of Object.entries(COLOURS)) if (!S.has(k)) S.material(k, h);
  return S;
}

/** Two axes square to n (unit), for a solid set flat across it. */
function across(n) {
  const a = Math.abs(n[2]) < 0.9 ? UP : FWD, u = norm(v3.cross(a, n));
  return [u, v3.cross(n, u)];
}

/**
 * Puts a figure's solids into frame f (solid.js frame(), turned to its facing, K = figures-math K): kind, pose and phase
 * from the frame, on the skeleton the rig gives (figures-math skeleton()).
 */
export function putFigure(S, f, kind, pose, phase) {
  const G = S.G, X = S.__figShapes || (S.__figShapes = shapes(S)), s = skeleton(kind, pose, phase);
  const put = (g, m, M, ink = true) => f.put(g, m, M, ink);
  const { pelvis, chest, hips, knees, feet, shL, shR, elL, elR, handL, handR, head, twist, hem, fwdT, side } = s;
  const body = [fwdT, side, UP];
  const footman = kind === 'footman';
  const band = (p, d, r, m) => { // (a ring round a limb at p, along d)
    const l = v3.len(d) || 1, M = seg(p, v3.add(p, d), FWD, r, r);
    M.multiply(rotX).multiply(new THREE.Matrix4().makeScale(1, 1, 1 / l));
    put(G.torus, m, M, false);
  };
  // legs: thigh, knee, shin and its bands (a footman's greaves), the shoe
  for (let i = 0; i < 2; i++) {
    const ank = v3.add(feet[i], [0, 0, 2.2]);
    put(G.sphere, footman ? 'fig.mail' : 'fig.pants', at(hips[i], body, [3.7, 3.7, 3.7]));
    put(X.thigh, footman ? 'fig.mail' : 'fig.pants', seg(hips[i], knees[i], FWD));
    put(G.sphere, footman ? 'fig.plate' : 'fig.pants', at(knees[i], body, [footman ? 3.2 : 2.9, footman ? 3.2 : 2.9, footman ? 3.2 : 2.9]));
    put(X.shin, footman ? 'fig.plate' : 'fig.wrap', seg(knees[i], ank, FWD));
    if (!footman) for (const k of [0.28, 0.52, 0.76]) band(v3.add(knees[i], v3.mul(v3.sub(ank, knees[i]), k)), v3.sub(ank, knees[i]), 2.75 - k * 0.6, 'fig.band');
    put(G.sphere, footman ? 'fig.boot' : 'fig.shoe', at(v3.add(feet[i], [1.3, 0, 1.6]), [FWD, SIDE, UP], [4.4, 2.6, 2]));
  }
  // the body: torso up the spine, the skirt below, the belt and buckle, the tabard
  put(X.torso, footman ? 'fig.mail' : 'fig.cloth', seg(pelvis, chest, fwdT, 1, 0.76));
  const skirtTop = v3.add(pelvis, [0, 0, 1]), hemP = [pelvis[0] - 0.3, 0, hem];
  put(X.skirt, footman ? 'team' : 'fig.cloth', seg(skirtTop, hemP, FWD, 1, 0.8));
  put(G.ring, footman ? 'fig.gold' : 'fig.trim', at(v3.add(hemP, [0, 0, 0.4]), [[0.8, 0, 0], SIDE, UP], [8.05, 8.05, 9]), false);
  put(G.ring, 'fig.belt', at(v3.add(pelvis, [0, 0, 1]), [[0.8, 0, 0], SIDE, UP], [6.55, 6.55, 14]));
  put(G.box, footman ? 'fig.gold' : 'fig.trim', at(v3.add(pelvis, [5.9, 0, 1]), [FWD, SIDE, UP], [1, 2.4, 2.4]));
  const tTop = v3.add(chest, v3.add(v3.mul(fwdT, 5.1), [0, 0, -2])), tBot = [pelvis[0] + 6.7, 0, hem - 2.5];
  { const M = seg(tBot, tTop, side.map((x) => -x), footman ? 5.5 : 4, 0.7); M.multiply(new THREE.Matrix4().makeTranslation(0, 0.5, 0)); put(G.box, 'team', M); }
  if (footman) { // the tabard's back too, and a gold device on its breast
    const bTop = v3.add(chest, v3.add(v3.mul(fwdT, -5.4), [0, 0, -2])), bBot = [pelvis[0] - 7, 0, hem - 2];
    const M = seg(bBot, bTop, side, 5.5, 0.7); M.multiply(new THREE.Matrix4().makeTranslation(0, 0.5, 0)); put(G.box, 'team', M);
    put(G.box, 'fig.gold', at(v3.add(chest, v3.add(v3.mul(fwdT, 5.6), [0, 0, -6.5])), body, [0.6, 2.2, 2.6]), false);
  } else put(G.box, 'fig.pouch', at(v3.add(pelvis, [1.6, -6.6, -1.5]), [FWD, SIDE, UP], [3, 2.2, 4]));
  // the neck and head: a peasant's cowl, hood, bearded face; a footman's helm with its team crest
  const neck = v3.add(chest, [1.4, 0, 1.4]);
  const hy = twist * 0.5, hf = yaw([1, 0, 0], hy), hs = yaw([0, 1, 0], hy), HA = [hf, hs, UP];
  const hat = (a, b, h) => v3.add(head, v3.add(v3.mul(hf, a), v3.add(v3.mul(hs, b), [0, 0, h])));
  put(G.cyl, 'fig.skin', seg(v3.add(chest, [1, 0, 0]), v3.sub(head, [0, 0, 2.5]), FWD, 2.7, 2.7));
  if (!footman) {
    put(G.cowl, 'team', at(neck, [fwdT, side, UP], [5.2, 5.6, 5.5]));
    put(X.hood, 'team', seg(v3.add(chest, v3.add(v3.mul(fwdT, -4.8), [0, 0, 2.5])), v3.add(chest, v3.add(v3.mul(fwdT, -5.8), [0, 0, -7])), fwdT.map((x) => -x), 1, 0.5));
    put(G.sphere, 'fig.skin', at(head, HA, [4.4, 4.2, 4.7]));
    put(G.sphere, 'fig.skin', at(hat(1.5, 0, -2.6), HA, [3.4, 3.3, 2.7]));
    put(G.sphere, 'fig.beard', at(hat(2.1, 0, -3.1), HA, [3, 3.5, 3]));
    put(G.sphere, 'fig.hair', at(hat(-1, 0, 1), HA, [4.5, 4.45, 4.4]));
    put(G.sphere, 'fig.skin', at(hat(4.2, 0, -0.5), HA, [1.5, 1, 1.3]));
    for (const sg of [-1, 1]) {
      put(G.sphere, 'fig.eye', at(hat(3.7, sg * 1.55, 0.7), HA, [0.6, 0.6, 0.7]), false);
      put(G.sphere, 'fig.beard', at(hat(3.8, sg * 1.6, 1.55), HA, [0.6, 1.4, 0.45]), false);
      put(G.sphere, 'fig.skin', at(hat(-0.3, sg * 4.15, -0.2), HA, [0.9, 0.6, 1.4]));
    }
  } else {
    put(G.cowl, 'fig.mail', at(neck, [fwdT, side, UP], [5, 5.4, 5]));
    put(G.sphere, 'fig.skin', at(head, HA, [4.2, 4, 4.5]));
    put(G.sphere, 'fig.skin', at(hat(1.6, 0, -2.4), HA, [3.2, 3.1, 2.5]));
    put(X.helm, 'fig.plate', seg(hat(0, 0, -0.6), hat(0, 0, 4.9), hf, 0.98, 0.98));
    put(G.box, 'fig.plate', at(hat(4.6, 0, -1.2), HA, [1, 1.1, 4.2]));                       // (the nasal)
    put(G.box, 'fig.eye', at(hat(4.4, 0, 0.6), HA, [0.6, 6.4, 0.9]), false);                // (the eye slit)
    put(G.box, 'team', at(hat(-0.6, 0, 5.1), HA, [7.5, 1.1, 2.6]));                          // (the crest)
  }
  // the arms: shoulder, sleeve, elbow, forearm, fist; a pad (a footman's pauldron) over each shoulder
  for (const [sh, el, hd] of [[shL, elL, handL], [shR, elR, handR]]) {
    const fd = v3.sub(hd, el), fl = v3.len(fd) || 1, wrist = v3.sub(hd, v3.mul(fd, 1.5 / fl));
    put(G.sphere, footman ? 'fig.mail' : 'team', at(sh, body, [3.9, 3.9, 3.9]));
    put(X.upper, footman ? 'fig.mail' : 'team', seg(sh, el, UP));
    put(G.sphere, footman ? 'fig.plate' : 'fig.bracer', at(el, body, [3.05, 3.05, 3.05]));
    put(X.fore, footman ? 'fig.plate' : 'fig.bracer', seg(el, wrist, UP));
    if (!footman) band(v3.add(el, v3.mul(fd, 0.55)), fd, 3.0, 'fig.trim');
    put(G.sphere, footman ? 'fig.boot' : 'fig.skin', seg(v3.sub(hd, v3.mul(fd, 0.2 / fl)), v3.add(hd, v3.mul(fd, 2.6 / fl)), UP, 2.9, 2.6).multiply(new THREE.Matrix4().makeTranslation(0, 0.45, 0)).multiply(new THREE.Matrix4().makeScale(1, 0.55, 1)));
    put(G.dome, footman ? 'fig.plate' : 'fig.pad', at(v3.add(sh, [0, 0, 1.4]), [fwdT, UP, side], footman ? [5.4, 4, 5.2] : [4.4, 3.4, 4.2])); // (a dome's pole is its y)
  }
  // what it holds
  if (s.hammer0) { // the hammer: haft and iron head, square to the haft
    put(G.cyl, 'fig.wood', seg(s.hammer0, s.hammerHead, FWD, 1, 1));
    const d = s.hammerDir;
    let pp = [-d[2], 0, d[0]]; pp = norm(pp);
    put(G.box, 'fig.iron', at(s.hammerHead, [pp, v3.cross(pp, d), d], [11, 5.2, 5.2]));
  }
  if (s.ladder) { // two rails, rungs between
    const { a, b, across: ac, wide } = s.ladder, o = v3.mul(ac, wide / 2);
    for (const sg of [-1, 1]) put(G.cyl, 'fig.wood', seg(v3.add(a, v3.mul(o, sg)), v3.add(b, v3.mul(o, sg)), UP, 0.8, 0.8));
    const d = v3.sub(b, a), n = 6;
    for (let i = 0; i <= n; i++) { const p = v3.add(a, v3.mul(d, (i + 0.25) / (n + 0.5))); put(G.cyl, 'fig.wood', seg(v3.sub(p, o), v3.add(p, o), UP, 0.55, 0.55), false); }
  }
  if (s.load?.kind === 'lumber') { // three logs, their cut ends pale, bound twice with rope
    const { at: c, dir: d, len, r, logs } = s.load, u = norm(v3.cross(UP, d)), up = v3.cross(d, u);
    for (const [, a, b] of logs) { // (each log: across, then up the bundle)
      const o = v3.add(c, v3.add(v3.mul(u, a), v3.mul(up, b)));
      put(G.cyl, 'fig.bark', seg(v3.add(o, v3.mul(d, -len / 2)), v3.add(o, v3.mul(d, len / 2)), UP, r, r));
      for (const sg of [-1, 1]) put(G.cyl, 'fig.log', seg(v3.add(o, v3.mul(d, sg * len / 2)), v3.add(o, v3.mul(d, sg * (len / 2 + 0.3))), UP, r * 0.85, r * 0.85), false);
    }
    const mid = v3.add(c, v3.mul(up, 1.3));
    for (const k of [-0.28, 0.28]) put(G.torus, 'fig.rope', at(v3.add(mid, v3.mul(d, k * len)), [u, up, d], [4.6, 4.2, 1.6]), false);
  }
  if (s.load?.kind === 'gold') { // a sack on its back, its neck tied over the shoulder, gold showing at the mouth
    const { neck, at: c, size } = s.load;
    put(G.sphere, 'fig.sack', at(c, [FWD, SIDE, UP], size));
    put(G.cyl, 'fig.sack', seg(v3.add(c, [1.5, 0, size[2] * 0.5]), neck, UP, 1.6, 1.6)); // (the corner held over the shoulder)
    put(G.torus, 'fig.rope', at(v3.add(c, [0, 0, size[2] * 0.75]), [FWD, SIDE, UP], [size[0] * 0.75, size[1] * 0.75, 1.4]), false);
    const mouth = v3.add(c, [-0.6, 0, size[2] * 0.9]);
    put(G.sphere, 'fig.gold', at(mouth, [FWD, SIDE, UP], [3.6, 3.8, 2]), false); // (the heap at its open mouth)
    for (const [a, b, h] of [[-1.8, -1.9, 1.2], [1.2, 1.8, 1], [-0.4, 0.2, 2]]) put(G.sphere, 'fig.gold', at(v3.add(mouth, [a, b, h]), [FWD, SIDE, UP], [1.6, 1.6, 0.9]), false);
  }
  if (s.sword) { // grip, gold crossguard and pommel, the blade
    const { grip, dir } = s.sword, [u, w] = across(dir);
    put(G.cyl, 'fig.wood', seg(v3.sub(grip, v3.mul(dir, 2.5)), v3.add(grip, v3.mul(dir, 2)), u, 0.7, 0.7));
    put(G.sphere, 'fig.gold', at(v3.sub(grip, v3.mul(dir, 3)), [u, w, dir], [1.1, 1.1, 1.1]));
    put(G.box, 'fig.gold', at(v3.add(grip, v3.mul(dir, 2.4)), [u, w, dir], [6, 1.2, 1]));
    const tip = v3.add(grip, v3.mul(dir, 20));
    put(G.box, 'fig.blade', at(v3.mul(v3.add(v3.add(grip, v3.mul(dir, 2.9)), tip), 0.5), [u, w, dir], [1.8, 0.5, 17]));
  }
  if (s.shield) { // a round shield in the team colour, a steel rim, a gold boss
    const { at: c, facing: n, r } = s.shield, [u, w] = across(n);
    put(G.cyl, 'team', seg(v3.sub(c, v3.mul(n, 0.6)), v3.add(c, v3.mul(n, 0.6)), u, r, r));
    put(G.ring, 'fig.plate', at(v3.add(c, v3.mul(n, 0.4)), [u, w, n], [r, r, r * 2]));
    put(G.sphere, 'fig.gold', at(v3.add(c, v3.mul(n, 0.8)), [u, w, n], [1.8, 1.8, 1.4]));
    put(G.box, 'fig.gold', at(v3.add(c, v3.mul(n, 0.7)), [u, w, n], [r * 1.5, 1, 0.4]), false);
  }
}

/**
 * The figures on bakery bk (bake.js) and S: draw(ctx, figure, { zoom }) puts one on the map. figure: { kind,
 * pose, facing (its way on the map, an angle), t (seconds) or dist (squares walked), off (its offset into its loop),
 * team ('#rrggbb'), wx, wy, z }. tint: team colour drawn on at draw time (true) or baked into each team's frames.
 * Returns what bk.look did: 'baked', 'step' or 'silhouette'.
 */
export function figures(S, bk, { tint = true } = {}) {
  figureMaterials(S);
  const looks = new Map(); // (kind|pose|phase|facing|team → { keys, put, frame }, worked out once)
  const kinds = Object.keys(KINDS), poses = Object.keys(POSES);
  const mass = new Map(); // (team → a figure's flat silhouette: a slim box in its cloth, for before its frames are baked)
  const massOf = (team) => mass.get(team) || mass.set(team, [{ x: -0.07, y: -0.07, w: 0.14, d: 0.14, z: 0, h: 24, hex: team }]).get(team);
  function lookFor(fr, team) {
    const band = tint ? '' : team;
    const id = ((((kinds.indexOf(fr.kind) * 8 + poses.indexOf(fr.pose)) * 64 + fr.phase) * 16 + fr.facing) + '|' + band);
    let l = looks.get(id);
    if (!l) {
      const { kind, pose, phase, facing } = fr;
      l = { keys: bk.keys(figureParts(fr, band)), put: (f) => putFigure(S, f, kind, pose, phase), frame: { K, psi: facingAngle(facing) }, period: POSES[pose].period };
      looks.set(id, l);
    }
    return l;
  }
  const NONE = {}, paints = new Map(); // (team → { team }: the colours a team's own frames are baked in)
  const opts = { wx: 0, wy: 0, z: 0, B: FIGURE.B, cy: FIGURE.cy, zoom: 1, put: null, colours: null, frame: null, period: 0, tint: null, mass: null, view: null };
  return {
    draw(ctx, fig, { zoom = 1 } = {}) {
      const fr = frameOf(fig), l = lookFor(fr, fig.team);
      opts.wx = fig.wx; opts.wy = fig.wy; opts.z = fig.z || 0; opts.zoom = zoom;
      opts.put = l.put; opts.frame = l.frame; opts.period = l.period; opts.mass = massOf(fig.team);
      opts.view = viewState(); // (a map view's fade, as on every colour round it)
      opts.tint = tint ? fig.team : null; opts.colours = tint ? NONE : paints.get(fig.team) || paints.set(fig.team, { team: fig.team }).get(fig.team);
      return bk.look(ctx, l.keys, opts);
    },
    /** How many looks are worked out (frames asked for, any step). */
    get looks() { return looks.size; },
  };
}
