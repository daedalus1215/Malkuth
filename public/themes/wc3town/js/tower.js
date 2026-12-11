// Human's tower in 3D (spec §5, §4, §18): its solids (the prototype's solidTower, prototype/race-agent,
// prototype-race-inked.html), baked once per look through Warcraft Town's bake cache (bakery.js), and laid on the
// map like a sprite. A look is the tower's stage (tower-plan.js lookName: its kind, storeys, the sixth of a storey
// going up, the upgrade's sixth), its palette and its team, baked by day; the night (and an asleep tower's
// darkening) is one multiply as it's drawn (spec §11.1), so neither dusk nor dawn re-bakes it. A zoom under way bakes
// nothing till it settles. While a tower's new look bakes (a sixth went up), the look it last showed stays up.
//
// Its moving parts are baked as steps (§18): the cannon in 16 facings, the arcane crystal's turn in 12, and the
// error's flames, one flame shared by every race, in a loop of 8. The busy peasant is the figures' (figures.js).
import { seg, at, AXES } from '../../../solid/solid.js';
import { mapPoint } from '../../../solid/solid-math.js';
import { dim, viewState } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, mulShade, heldZoom, showLook } from './bakery.js';
import { figures } from './figures.js';
import { PL, SH, SIXTHS, SQUARE, coloursOf, lookName, massOf, ASLEEP } from './tower-plan.js';

const PARTS = Object.freeze({ gun: '#4a4e57', oak: '#7a5233', eye: '#121214', 'flame.o': '#ff8a2a', 'flame.y': '#ffd35a', 'flame.r': '#e0461e' });
const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/** A timber scaffold round a drum of radius r, from z, h high (the storey or the top going up inside it). */
function scaffold3(box3, r, z, h) {
  const o = r + 0.1;
  for (const [x, y] of [[-o, -o], [o, -o], [o, o], [-o, o]]) box3(x - 0.025, y - 0.025, 0.05, 0.05, z - 2, h + 6, 'timber');
  for (const zz of [z + h * 0.45, z + h + 2]) {
    box3(-o, -o - 0.02, 2 * o, 0.04, zz, 1.6, 'timber'); box3(-o, o - 0.02, 2 * o, 0.04, zz, 1.6, 'timber');
    box3(-o - 0.02, -o, 0.04, 2 * o, zz, 1.6, 'timber'); box3(o - 0.02, -o, 0.04, 2 * o, zz, 1.6, 'timber');
  }
}

/**
 * The tower's solids, round its foot: stage st (tower-plan.js stageOf), geometry g (geomOf). rise: in the upgrade
 * moment, the new top's sixths up (0–5): only what's below that line of it is put, in a scaffold.
 */
export function putTower(S, f, st, g, rise = null) {
  const K = kit(S, f), { cyl3, box3, onDrum, courses3 } = K;
  const { r0, rAt, dark } = g, wall = dark ? 'darkstone' : 'stone', course = dark ? 'darkcourse' : 'course';
  const shaft = st.tier > 0 ? 7 : st.storeys, z7 = PL + shaft * SH; // (its shaft: the arcane's 8th storey is its top's)
  cyl3(0, 0, r0 + 0.08, r0 + 0.06, 0, PL, 'plinth');
  if (z7 > PL) {
    cyl3(0, 0, r0, rAt(z7), PL, z7, wall); courses3(0, 0, r0, rAt(z7), PL, z7, course);
    cyl3(0, 0, r0 + 0.012, rAt(PL + 9) + 0.012, PL + 2, PL + 9, 'team', false); // (the team band at its foot)
    if (st.kind === 'arcane') cyl3(0, 0, rAt(PL + 20) + 0.012, rAt(PL + 23) + 0.012, PL + 20, PL + 23, 'gold', false);
    onDrum(0, 0, r0, Math.PI / 4, PL, 0.16, 9, dark ? 'iron' : 'door', 1.4, true);
    for (let s = 1; s < shaft; s++) slits(onDrum, rAt, s, false);
  }
  const part = (st.part / SIXTHS) * SH;
  if (!st.roofed) { // (going up: the storey laid so far, in its scaffold)
    if (part > 0) { cyl3(0, 0, rAt(z7), rAt(z7 + part), z7, z7 + part, 'stone'); courses3(0, 0, rAt(z7), rAt(z7 + part), z7, z7 + part); }
    scaffold3(box3, rAt(z7), z7, SH);
    return;
  }
  if (rise != null) { // (the upgrade moment: the new top, as far as it's risen, in a scaffold)
    const lim = z7 + ((rise + 1) / SIXTHS) * (g.apex - z7);
    const low = { put: (gm, m, Mx, ink) => { if ((Array.isArray(Mx) ? Mx[14] : Mx.elements[14]) <= lim) f.put(gm, m, Mx, ink); } };
    putTop(S, low, kit(S, low), st, g, z7);
    scaffold3(box3, rAt(z7) + 0.08, z7 - 2, Math.min(44, g.apex - z7 - 6));
    return;
  }
  putTop(S, f, K, st, g, z7);
  if (st.kind === 'scout' && st.part > 0) { // (the next storey going up over the battlements, in its scaffold)
    const r = rAt(z7);
    cyl3(0, 0, r, r, g.crest, g.crest + part, 'stone'); courses3(0, 0, r, r, g.crest, g.crest + part);
    scaffold3(box3, r, g.crest, SH);
  }
}
/** Storey s's slits round the drum (the arcane's top storey: its crystal windows). */
function slits(onDrum, rAt, s, crystal) {
  for (let j = 0; j < 6; j++) {
    const a = Math.PI / 4 + (j * Math.PI) / 3 + (s % 2) * 0.4, z = PL + s * SH + 3;
    if (crystal) onDrum(0, 0, rAt(z), a, z, 0.06, 10, 'crystal', 1.4); else onDrum(0, 0, rAt(z), a, z, 0.045, 6, 'slit', 1, true);
  }
}
/** Its top, over its shaft (z7): the scout's battlements, the guard's lookout and cone, the cannon's deck, the arcane's storey and crown. */
function putTop(S, f, { cyl3, box3, onDrum, courses3, merlons3, spikedCone3, ball }, st, g, z7) {
  const { rAt } = g, r = rAt(z7);
  if (st.kind === 'scout') {
    cyl3(0, 0, r, r + 0.09, z7, z7 + 4, 'stone'); cyl3(0, 0, r + 0.09, r + 0.09, z7 + 4, z7 + 9, 'stone'); merlons3(0, 0, r + 0.04, z7 + 9);
  } else if (st.kind === 'guard') { // (a lookout, ballista bolts out of it, a spiked roof in the team colour)
    cyl3(0, 0, r, r + 0.1, z7, z7 + 4, 'stone'); cyl3(0, 0, r + 0.1, r + 0.1, z7 + 4, z7 + 18, 'stone'); courses3(0, 0, r + 0.1, r + 0.1, z7 + 4, z7 + 18, 'course', 7);
    for (let j = 0; j < 6; j++) onDrum(0, 0, r + 0.1, Math.PI / 4 + (j * Math.PI) / 3, z7 + 7, 0.07, 6, 'slit', 1, false);
    for (const s of [-1, 1]) {
      const p0 = P3(s * 0.3, -s * 0.3, z7 + 11), p1 = P3(s * 0.72, -s * 0.72, z7 + 12), tip = [p1[0] + (p1[0] - p0[0]) * 0.22, p1[1] + (p1[1] - p0[1]) * 0.22, p1[2] + 0.2];
      f.put(S.G.cyl, 'wood', seg(p0, p1, [0, 0, 1], 0.9, 0.9)); f.put(S.G.cone, 'steel', seg(p1, tip, [0, 0, 1], 2.4, 2.4));
    }
    spikedCone3(0, 0, r + 0.24, z7 + 17, 30, 6);
  } else if (st.kind === 'cannon') { // (corbels, the gun deck raised on its drum, a copper band studded in gold)
    const rd = r * 0.86, d0 = z7 + 5, d1 = g.deck - 7;
    cyl3(0, 0, r, r + 0.06, z7, d0, 'darkstone');
    cyl3(0, 0, rd, rd * 0.97, d0, d1, 'darkstone'); courses3(0, 0, rd, rd * 0.97, d0, d1, 'darkcourse');
    for (let j = 0; j < 4; j++) onDrum(0, 0, rd, Math.PI / 4 + (j * Math.PI) / 2, d0 + (d1 - d0) * 0.45, 0.05, 7, 'slit', 1, true);
    cyl3(0, 0, rd + 0.05, rd + 0.06, d1, g.deck, 'copper');
    for (let j = 0; j < 18; j++) { const a = (j / 18) * Math.PI * 2; ball(Math.cos(a) * (rd + 0.06), Math.sin(a) * (rd + 0.06), d1 + 3.5, 1.1, 'gold', false); }
  } else { // arcane: its 8th storey (crystal windows), a gold crown with five spikes
    const z8 = z7 + SH, r8 = rAt(z8);
    cyl3(0, 0, r, r8, z7, z8, 'stone'); courses3(0, 0, r, r8, z7, z8);
    slits(onDrum, rAt, 7, true);
    cyl3(0, 0, r8, r8 + 0.14, z8, z8 + 7, 'gold');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      f.put(S.G.cone, 'gold', seg(P3(Math.cos(a) * (r8 + 0.1), Math.sin(a) * (r8 + 0.1), z8 + 6), P3(Math.cos(a) * (r8 + 0.22), Math.sin(a) * (r8 + 0.22), z8 + 32), [0, 0, 1], 5, 3));
    }
  }
}

/** The cannon (§4): a copper-banded iron barrel on trunnions in an oak carriage on a turntable; its frame turns it. */
export function putCannon(S, f) {
  const box = (c, s, m) => f.put(S.G.box, m, at(c, AXES, s));
  f.put(S.G.cyl, 'gun', seg([0, 0, 0], [0, 0, 3], [1, 0, 0], 14, 14));
  f.put(S.G.ring, 'copper', at([0, 0, 2.6], AXES, [14, 14, 6]), false);
  for (const sy of [-5.5, 5.5]) {
    box([-1.5, sy, 6], [17, 2.6, 6], 'oak'); box([-3.5, sy, 10.5], [10, 2.6, 4], 'oak');
    for (const sx of [-6.5, 5.5]) f.put(S.G.cyl, 'oak', seg([sx, sy + Math.sign(sy) * 1.2, 4], [sx, sy + Math.sign(sy) * 3.4, 4], [1, 0, 0], 3.6, 3.6));
  }
  box([-2, 0, 4.5], [4, 11, 3], 'oak');
  f.put(S.G.cyl, 'gun', seg([0, -7.5, 12.5], [0, 7.5, 12.5], [1, 0, 0], 1.8, 1.8));
  const el = 0.32, dir = [Math.cos(el), 0, Math.sin(el)], A = [-dir[0] * 9, 0, 12.5 - dir[2] * 9], B = [A[0] + dir[0] * 32, 0, A[2] + dir[2] * 32];
  f.put(S.G.taper(2.6 / 3.6), 'gun', seg(A, B, [0, 1, 0], 3.6, 3.6));
  for (const k of [0.31, 0.92]) { const p = [A[0] + dir[0] * 32 * k, 0, A[2] + dir[2] * 32 * k], r = 3.6 - 1 * k + 0.5; f.put(S.G.cyl, 'copper', seg(p, [p[0] + dir[0] * 1.5, 0, p[2] + dir[2] * 1.5], [0, 1, 0], r, r), false); }
  f.put(S.G.cyl, 'eye', seg([B[0] - dir[0] * 0.6, 0, B[2] - dir[2] * 0.6], [B[0] + dir[0] * 0.2, 0, B[2] + dir[2] * 0.2], [0, 1, 0], 2, 2), false);
}
/** Where the cannon's muzzle is, in its frame (local units). */
const MUZZLE = (() => { const el = 0.32, d = [Math.cos(el), 0, Math.sin(el)]; return [-d[0] * 9 + d[0] * 33, 0, 12.5 - d[2] * 9 + d[2] * 33]; })();

/** The arcane crystal (§5.1): a cut stone, three shards circling it; its frame turns it. */
export function putCrystal(S, f) {
  f.put(S.G.octa, 'crystal', at([0, 0, 10], AXES, [5.2, 5.2, 9]));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; f.put(S.G.octa, 'crystal', at([Math.cos(a) * 9.5, Math.sin(a) * 9.5, 11 + Math.sin(i * 2) * 2], AXES, [1.4, 1.4, 2.6])); }
}
/** One flame (§5.2: shared by every race), phase p of its loop of 8: three tongues licking up. */
export function putFlame(S, f, p) {
  const ph = (p / 8) * Math.PI * 2;
  for (const [x, y, s, o] of [[0, 0, 1, 0], [-3.5, 2.5, 0.7, 2.1], [3, -2.5, 0.75, 4.2]]) {
    const h = 15 * s * (0.85 + 0.25 * Math.sin(ph + o)), lean = 2.2 * Math.sin(ph * 2 + o);
    f.put(S.G.cone, 'flame.o', seg([x, y, 0], [x + lean, y, h], [0, 1, 0], 4.2 * s, 4.2 * s));
    f.put(S.G.cone, 'flame.y', seg([x, y + 0.6, 0], [x + lean * 0.7, y + 0.6, h * 0.6], [0, 1, 0], 2.4 * s, 2.4 * s), false);
  }
}

const LOOKS = new Map(); // (a look's id → { keys, put, colours, mass })
let F = null;
const looksFull = () => { if (LOOKS.size > 600) LOOKS.clear(); };

/**
 * Draws tower st (geometry g) at map point (cx, cy) on ctx, its foot there, in palette and team: its baked look,
 * darkened by the night (and asleep), or what stands in while it bakes (the look it last showed at place; else its flat
 * massing). rise: the upgrade moment's sixths up. Returns false with no WebGL (the caller draws the stand-in), else
 * what the bake cache did.
 */
export function drawTower(ctx, cx, cy, st, g, { palette = 'A', team, rise = null, place, asleep = false }) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, name = lookName(st, palette, rise), id = `${name}|${team}`;
  let l = LOOKS.get(id);
  if (!l) {
    looksFull();
    const colours = coloursOf(palette, team);
    ensure(S, colours);
    const mass = massOf(st, g);
    l = { keys: bk.keys({ subject: 'tower', band: team, stage: name }), put: (f) => putTower(S, f, st, g, rise), colours, mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })) };
    LOOKS.set(id, l);
  }
  const shade = asleep ? mulShade(nightShade(), ASLEEP) : nightShade();
  return showLook(bk, ctx, `tower|${place}`, l, { wx: cx, wy: cy, ...SQUARE, zoom: heldZoom(zoomOf(ctx)), shade });
}

/** A moving part's look, phase p (cannon: its facing step; crystal: its turn; flame: its loop). */
function partLook(S, bk, kind, p) {
  const id = `${kind}|${p}`;
  let l = LOOKS.get(id);
  if (!l) {
    looksFull();
    ensure(S, PARTS); ensure(S, coloursOf('A', '#ffffff'));
    const n = kind === 'cannon' ? 16 : kind === 'crystal' ? 12 : 8;
    const put = kind === 'cannon' ? (f) => putCannon(S, f) : kind === 'crystal' ? (f) => putCrystal(S, f) : (f) => putFlame(S, f, p);
    const psi = kind === 'flame' ? 0 : (p / n) * Math.PI * 2, K = kind === 'flame' ? 1.5 : 1; // (a flame a little over the prototype's size)
    const sq = kind === 'cannon' ? { B: 40, cy: -14 } : kind === 'crystal' ? { B: 28, cy: -14 } : { B: 32, cy: -18 };
    const colours = kind === 'cannon' ? { gun: PARTS.gun, oak: PARTS.oak, eye: PARTS.eye, copper: '#bf7d3c' } : kind === 'crystal' ? { crystal: '#9fe3ff' } : { 'flame.o': PARTS['flame.o'], 'flame.y': PARTS['flame.y'] };
    l = { keys: bk.keys({ subject: kind, stage: 'part', phase: p }), put, colours, frame: { K, psi }, period: n, sq, mass: () => [] };
    LOOKS.set(id, l);
  }
  return l;
}
/** Lays a moving part (kind, phase p) at map point (wx, wy, z); shade: the night's (none for a flame: it's alight). */
function drawPart(ctx, kind, p, wx, wy, z, shade = null) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const l = partLook(b.S, b.bk, kind, p);
  return b.bk.look(ctx, l.keys, { wx, wy, z, ...l.sq, zoom: heldZoom(zoomOf(ctx)), put: l.put, colours: l.colours, frame: l.frame, period: l.period, shade, view: viewState(), mass: [] });
}
/** The cannon at (wx, wy) on its deck z, turned psi (to the nearest of its 16 steps): its muzzle on the screen, or false. */
export function drawCannon(ctx, wx, wy, z, psi) {
  const p = ((Math.round((psi / (2 * Math.PI)) * 16) % 16) + 16) % 16;
  if (drawPart(ctx, 'cannon', p, wx, wy, z, nightShade()) === false) return false;
  return mapPoint({ wx, wy, z0: z, psi: (p / 16) * Math.PI * 2, K: 1 }, MUZZLE);
}
/** The arcane crystal at (wx, wy, z), turning (t: seconds), bobbing. */
export function drawCrystal(ctx, wx, wy, z, t, seed = 0) {
  const p = ((Math.floor(((t * 0.7 + seed) / (2 * Math.PI)) * 12) % 12) + 12) % 12;
  return drawPart(ctx, 'crystal', p, wx, wy, z + Math.sin(t * 1.8 + seed) * 1.4);
}
/** A flame at (wx, wy, z), flickering (t: seconds; ph: its own phase). */
export function drawFlame(ctx, wx, wy, z, t, ph = 0) {
  return drawPart(ctx, 'flame', Math.floor(t * 10 + ph) % 8, wx, wy, z);
}
/** The agent's peasant (figures.js): fig { wx, wy, z, pose, facing }, in team, at t. */
export function drawPeasant(ctx, fig, team, t, off = 0) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  F ??= figures(b.S, b.bk);
  return F.draw(ctx, { kind: 'peasant', ...fig, t, off, team }, { zoom: heldZoom(zoomOf(ctx)) });
}
