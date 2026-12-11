// Human's landmarks in 3D (spec §15.3, §4, §18): the Paladin statue, the Herald's arch and its arms, the Fountain
// of Health and the Royal crown, built with the kit (kit.js), baked once per look through Warcraft Town's bake cache
// (bakery.js) and laid on the map like a sprite; what moves or shines is landmarks-plan.js's, drawn live over it. Baked
// by day; the night is one multiply as it's drawn (spec §11.1), so dusk never re-bakes them.
//
// Looks: each ground landmark per palette × castle colour (the fountain has none of the castle colour: per palette
// only); the arms per charge × castle colour; the crown per palette × castle colour × the keep it fits (its roof is in
// its bake, so the band's back goes behind it), laid over the castle's bake, which earning it never changes. Each look's
// key is the bake cache's, from its parts (bk.keys): never a key written out here, so a season can join the parts in
// one place (partsOf).
//
// The statue, arch and crown start from the prototype's (prototype/race-agent, prototype-race-inked.html: LM_PUT
// statueA, archA, gardenA's fountain; fourthLandmark's crown).
import { seg, at } from '../../../solid/solid.js';
import { UNIT } from '../../../solid/solid-math.js';
import { dim } from '../../../fieldguide/dim.js';
import { kit, P3 } from './kit.js';
import { bakery, frameStart, zoomOf, nightShade, heldZoom, showLook } from './bakery.js';
import { coloursIn, massOf, SQUARES, ARCH, CROWN, crownFit, crownSquare, crownName } from './landmarks-plan.js';

const ensure = (S, colours) => { for (const [m, h] of Object.entries(colours)) if (!S.has(m)) S.material(m, h); };

/** The Paladin statue round its middle: a stepped plinth, a gold plaque, the paladin in white stone, cloak in the team colour, warhammer raised, its head gilded. */
export function putStatue(S, f) {
  const { cyl3, box3, ball } = kit(S, f);
  box3(-0.3, -0.3, 0.6, 0.6, 0, 4, 'plinth');
  box3(-0.24, -0.24, 0.48, 0.48, 4, 4, 'stone');
  box3(-0.19, -0.19, 0.38, 0.38, 8, 14, 'stone');
  box3(-0.22, -0.22, 0.44, 0.44, 22, 2, 'plinth');
  box3(-0.08, 0.19, 0.16, 0.01, 12, 6, 'gold', false); // (its plaque)
  cyl3(-0.05, 0, 0.035, 0.03, 24, 37, 'marble'); cyl3(0.05, 0, 0.035, 0.03, 24, 37, 'marble'); // (its legs)
  f.put(S.G.taper(1.3), 'marble', seg(P3(0, 0, 36), P3(0, 0, 52), [1, 0, 0], 0.1 * UNIT, 0.07 * UNIT)); // (its body, armoured)
  box3(-0.11, -0.08, 0.22, 0.03, 34, 17, 'team'); // (its short cloak, behind)
  ball(-0.11, 0, 50, 3, 'marble'); ball(0.11, 0, 50, 3, 'marble'); // (its pauldrons)
  ball(0, 0, 56, 4, 'marble'); // (its head)
  f.put(S.G.dome, 'marble', at(P3(0, 0, 57), [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [4.4, 4.2, 4.4]));
  f.put(S.G.cyl, 'marble', seg(P3(0.1, 0, 49), P3(0.14, 0, 64), [1, 0, 0], 1.6, 1.6)); // (the arm raised)
  cyl3(0.14, 0, 0.012, 0.012, 58, 80, 'oak'); // (the hammer's haft)
  box3(0.08, -0.04, 0.12, 0.08, 76, 7, 'gold'); // (its head, gilded)
}

/** The Herald's arch round its middle, along x: two stone piers in courses, the span cut in a round arch, a stone herald with a gold trumpet on each pier's top. */
export function putArch(S, f) {
  const { cyl3, box3, ball } = kit(S, f), { X, P, D, H, top, herald } = ARCH;
  for (const x of [-X, X - P]) {
    box3(x - 0.03, -D - 0.03, P + 0.06, 2 * D + 0.06, 0, 4, 'plinth');
    box3(x, -D, P, 2 * D, 4, H - 4, 'stone');
    for (let z = 10; z < H; z += 7) box3(x - 0.004, -D - 0.004, P + 0.008, 2 * D + 0.008, z, 0.4, 'course', false);
  }
  box3(-X - 0.02, -D - 0.02, 2 * X + 0.04, 2 * D + 0.04, H, top - H - 3, 'stone'); // (the span)
  box3(-X - 0.04, -D - 0.04, 2 * X + 0.08, 2 * D + 0.08, top - 3, 3, 'plinth'); // (its cornice)
  f.put(S.G.cyl, 'stone', seg(P3(0, -D, H - 4), P3(0, D, H - 4), [0, 0, 1], (X - P) * UNIT, 10), false); // (the arch's round head)
  box3(-0.06, D, 0.12, 0.03, H - 2, 14, 'stone'); // (its keystone, under the arms)
  for (const s of [-1, 1]) { // (the heralds, facing out of the way in)
    const x = s * herald;
    box3(x - 0.07, -0.07, 0.14, 0.14, top, 2, 'plinth');
    cyl3(x, 0, 0.05, 0.045, top + 2, top + 12, 'marble');
    ball(x, 0, top + 15, 3, 'marble');
    f.put(S.G.cone, 'gold', seg(P3(x, 0.03, top + 14), P3(x + s * 0.03, 0.2, top + 17), [1, 0, 0], 1.6, 1.6), false); // (its trumpet)
  }
}

/** The project's arms at the arch's keystone (its middle's anchor): a shield in the team colour, one gold charge. */
export function putArms(S, f, charge) {
  const { box3, ball } = kit(S, f), y = ARCH.D + 0.03, z = ARCH.keyZ;
  box3(-0.09, ARCH.D + 0.01, 0.18, 0.02, z - 4, 11, 'team');
  f.put(S.G.cone, 'team', seg(P3(0, y - 0.01, z - 4), P3(0, y - 0.01, z - 10), [1, 0, 0], 0.09 * UNIT, 1), false); // (its point)
  const g = (gx, gz, w, h) => box3(gx - w / 2, y, w, 0.012, z + gz - h / 2, h, 'gold', false); // (a gold block on its face)
  if (charge === 'lion') { ball(0, y, z + 1, 2.6, 'gold', false); ball(0.03, y, z + 5, 1.8, 'gold', false); g(-0.02, -2.5, 0.025, 3); g(0.025, -2.5, 0.025, 3); g(-0.045, 2, 0.02, 4); }
  else if (charge === 'eagle') { ball(0, y, z + 1, 2, 'gold', false); g(-0.045, 2.5, 0.06, 2); g(0.045, 2.5, 0.06, 2); ball(0, y, z + 4.5, 1.3, 'gold', false); g(0, -2.5, 0.03, 2.5); }
  else if (charge === 'tower') { g(0, 0, 0.06, 7); for (const u of [-0.025, 0, 0.025]) g(u, 4.2, 0.015, 1.6); }
  else if (charge === 'swords') for (const s of [-1, 1]) f.put(S.G.cyl, 'gold', seg(P3(-0.045 * s, y + 0.006, z - 3), P3(0.045 * s, y + 0.006, z + 5), [0, 1, 0], 0.7, 0.7), false);
  else if (charge === 'crown') { g(0, -1, 0.08, 2.5); for (const u of [-0.035, 0, 0.035]) f.put(S.G.cone, 'gold', seg(P3(u, y + 0.006, z + 0.2), P3(u, y + 0.006, z + 3.4), [1, 0, 0], 0.014 * UNIT, 0.6), false); }
  else { f.put(S.G.cyl, 'gold', seg(P3(0, y, z + 1), P3(0, y + 0.012, z + 1), [0, 0, 1], 2.4, 2.4), false); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g(Math.cos(a) * 0.055, 1 + Math.sin(a) * 4, 0.012, 1.2); } }
}

/** The Fountain of Health round its middle: a paved court, a clipped hedge round its back, two benches, a round basin, a carved column, a gilded bowl. */
export function putFountain(S, f) {
  const { cyl3, box3, ball, courses3 } = kit(S, f);
  box3(-0.72, -0.72, 1.44, 1.44, 0, 1, 'paving', false);
  for (const [x, y, w, d] of [[-0.74, -0.74, 1.48, 0.12], [-0.74, -0.62, 0.12, 0.9], [0.62, -0.62, 0.12, 0.5]]) box3(x, y, w, d, 1, 7, 'hedge');
  for (const [x, y, w, d] of [[-0.5, 0.42, 0.34, 0.1], [0.42, -0.5, 0.1, 0.34]]) { // (two benches)
    box3(x, y, w, d, 4, 1.5, 'oak');
    for (const [u, v] of [[0.02, 0.02], [w - 0.06, d - 0.06]]) box3(x + u, y + v, 0.04, 0.04, 1, 3, 'oak', false);
  }
  cyl3(0, 0, 0.38, 0.38, 1, 3, 'plinth');
  cyl3(0, 0, 0.36, 0.36, 3, 7, 'stone');
  cyl3(0, 0, 0.32, 0.32, 6.4, 6.8, 'water', false);
  cyl3(0, 0, 0.07, 0.06, 7, 20, 'stone'); courses3(0, 0, 0.07, 0.06, 7, 20, 'course', 4); // (the carved column)
  cyl3(0, 0, 0.05, 0.16, 20, 24, 'gold'); // (the gilded bowl)
  cyl3(0, 0, 0.14, 0.14, 23.6, 24, 'water', false);
  ball(0, 0, 26, 1.6, 'gold');
}

/**
 * The Royal crown, round the keep's middle, fitted to keep geometry g (castle-plan.js geomOf): the roof above its band
 * (team, so the band's back is hidden behind it), a gold band with eight gold points and balls, the gold royal spire.
 */
export function putCrown(S, f, g) {
  const { cyl3, ball, pyr3 } = kit(S, f), c = crownFit(g), r = c.half + 0.03;
  pyr3(0, 0, c.side * (1 - (c.top - c.z0) / c.h), c.top, c.z0 + c.h - c.top, 'team');
  cyl3(0, 0, r - 0.01, r, c.top, c.top + CROWN.band, 'gold');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, x = Math.cos(a) * r, y = Math.sin(a) * r;
    f.put(S.G.cone, 'gold', seg(P3(x, y, c.top + CROWN.band), P3(x, y, c.top + CROWN.band + CROWN.points), [1, 0, 0], 2, 2));
    ball(x, y, c.top + CROWN.band + CROWN.points + 1, 1.2, 'gold', false);
  }
  cyl3(0, 0, 0.05, 0.005, g.apex - 10, g.apex + CROWN.rise - 3, 'gold');
  ball(0, 0, g.apex + CROWN.rise - 2, 2, 'gold');
}

const PUT = { statue: (S, f) => putStatue(S, f), arch: (S, f) => putArch(S, f), fountain: (S, f) => putFountain(S, f) };
/** A look's parts for the bake cache (bk.keys): what tells one look's solids from another's. The one place they're made. */
export const partsOf = (subject, band, stage) => ({ subject: `landmark.${subject}`, band, stage });

const LOOKS = new Map(); // (each look, worked out once: { keys, put, colours, mass })
/** Look id's look, made the first time (parts: partsOf; mass: its massing; put: its solids). */
function lookOf(bk, S, id, parts, colours, mass, put) {
  let l = LOOKS.get(id);
  if (!l) {
    if (LOOKS.size > 400) LOOKS.clear();
    ensure(S, colours);
    l = { keys: bk.keys(parts), put, colours, mass: () => mass.map((m) => ({ ...m, hex: dim(colours[m.material]) })) }; // (the silhouette, in the night's colours)
    LOOKS.set(id, l);
  }
  return l;
}

/**
 * Lays ground landmark kind (statue, arch, fountain) at its middle (gx, gy), team its castle colour; place: what it
 * last showed stays up while a new look bakes. False with no WebGL (the stand-in's drawn instead).
 */
export function drawLandmark(ctx, kind, gx, gy, { team, palette = 'A', place = '' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, band = kind === 'fountain' ? '' : team, colours = { ...coloursIn(palette), team };
  const l = lookOf(bk, S, `${kind}|${palette}|${band}`, partsOf(kind, band, palette), colours, massOf(kind), (f) => PUT[kind](S, f));
  return showLook(bk, ctx, `landmark|${kind}|${place}`, l, { wx: gx, wy: gy, ...SQUARES[kind], zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
/** Lays the project's arms (charge) on the arch at its middle (gx, gy). False with no WebGL. */
export function drawArms(ctx, gx, gy, { team, charge, place = '' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, colours = { ...coloursIn('A'), team };
  const l = lookOf(bk, S, `arms|${charge}|${team}`, partsOf('arms', team, charge), colours, massOf('arms'), (f) => putArms(S, f, charge));
  return showLook(bk, ctx, `landmark|arms|${place}`, l, { wx: gx, wy: gy, ...SQUARES.arms, zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
/** Lays the Royal crown on the keep at its middle (kx, ky), keep look o and geometry g. False with no WebGL. */
export function drawCrown(ctx, kx, ky, o, g, team, { palette = 'A', place = '' } = {}) {
  const b = bakery();
  if (!b) return false;
  frameStart();
  const { S, bk } = b, name = `${palette}.${crownName(o)}`, colours = { ...coloursIn(palette), team };
  const l = lookOf(bk, S, `crown|${name}|${team}`, partsOf('crown', team, name), colours, massOf('crown', g), (f) => putCrown(S, f, g));
  return showLook(bk, ctx, `landmark|crown|${place}`, l, { wx: kx, wy: ky, ...crownSquare(g), zoom: heldZoom(zoomOf(ctx)), shade: nightShade() });
}
