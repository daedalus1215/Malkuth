// The kiosk, drawn (Field guide): an area's hall, the park's own grand hall at each area's heart, three squares across,
// in the area's colour (its band: the area's roof), from its Blender model, as it was. A cream building on a paved
// forecourt; a turret at each corner under a striped cone and a pennant; a clock tower out of its hipped roof, under a
// striped onion dome and the area's flag; a portico with columns and steps on its face to the right (+x), the ticket
// windows under their awnings on its face to the left (+y); lamps and tubs of flowers by the steps. The roof, the cones
// and the dome, the frieze, the pediment, the awnings and the flags wear the area's colour, kept bare of snow (the
// model's colour); outlined, every colour through dim().
//
// Its frames as its Blender strip's: a loop of twelve, two ways (grounds.js hallFrame plays it, each area at its own
// point in it): on0 to on11 while the area's chats work, off0 to off11 while they don't. Either way its flag ripples
// and its pennants flutter. On, its windows and its fanlight are lit, its lamps by the steps too, and the bulbs along
// its cornices, its portico, its turrets and its tower chase (a bulb in every three dark, stepping along a bulb a
// frame), as its Blender strip's lit parts were: lit (Field guide's lit()) once it's dark, each lamp's, the fanlight's
// and each bulb's glow recorded (light()); its pools of light on the ground are the park's own (grounds.js, pool).
// Off, none of it. Snow lies on its forecourt, its steps, its cornices and its plinth in winter.
import { iso, faceCols, shade, alpha } from '../../../../draw.js';
import { dim, lit, light } from '../../../../fieldguide/dim.js';
import { beam, inkPoly, box } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SEASON } from '../seasons.js';
import { ZU, C } from './arcade.js';
import { litBy, lathe, cone, drum, tub, pane, bead, flat, slab } from './shapes.js';

const META = { kind: 'scenery', size: 3, height: 2.7, frames: ['off', 'on'].flatMap((w) => Array.from({ length: 12 }, (_, i) => `${w}${i}`)) };
const RUN = 12;
const BAND = '#d8423a'; // (the area's colour, if none's given)
const CREAM = '#efe3c4';
const WINDOW = '#ffcc6b'; // (a window lit: a warm yellow)
const GLASS = '#8cbfd9';
const BULB = '#ffe58c';
const BULB_OFF = '#b3a380';
const HW = 0.9; // (half its walls' width)
const TW = 0.31; // (half the clock tower's)
// heights, in pixels: the plinth's top, the walls' top, the cornice's, the roof's top; the tower's top
const [PLINTH, TOP, CORNICE, ROOF_TOP, TOWER_TOP] = [0.15 * ZU, 1.05 * ZU, 1.115 * ZU, 1.51 * ZU, 2.05 * ZU];
const CHASE = 3;

/** This frame's lights: whether on, where in the loop, and the bulbs counted so far (each its place in the chase). */
const S = { on: false, f: 0, bulb: 0, band: BAND };

/** The model's colour, as a box's faces: kept bare of snow. */
const model = () => ({ ...faceCols(dim(S.band)), model: true });

/** The next bulb at screen point p, lit two in every three while on, the dark one stepping along a bulb a frame. */
function bulb(ctx, p, r = 1.1) {
  const n = S.bulb++;
  const shines = S.on && (n + S.f) % CHASE !== 0;
  bead(ctx, p, r, shines ? lit(BULB) : dim(BULB_OFF));
  if (shines) light(p, 5, alpha(PALETTE.lights, 0.35));
}
/** A row of bulbs on a face (toward +x at x, or +y at y), at us along it, z up. */
function bulbs(ctx, face, at, us, z, r) {
  for (const u of us) bulb(ctx, face === 'x' ? iso(at, u, z) : iso(u, at, z), r);
}
/** A window pane: lit while on, glass while off. */
const glass = () => (S.on ? lit(WINDOW) : dim(GLASS));

/** An arched window on a face, at u along it: a white frame round its glass. */
function arched(ctx, face, at, u) {
  pane(ctx, face, at, u, 0.22, 11.6, 24.4, dim(C.white), { arched: true });
  pane(ctx, face, at, u, 0.16, 12, 24, glass(), { arched: true, ink: dim(C.white), k: 0.4 });
}

/** A corner turret at (x, y) (k: which, for its pennant's own time): its tower, bands, a window out, bulbs round it,
 * its striped cone, a gold ball and its pennant. */
function turret(ctx, x, y, k) {
  drum(ctx, x, y, 0.22, 0, 1.39 * ZU, CREAM, { n: 12 });
  drum(ctx, x, y, 0.235, 1.05 * ZU, 1.13 * ZU, C.white, { n: 12 });
  const out = Math.atan2(y, x);
  if (Math.cos(out) + Math.sin(out) > 0) { // (its window, looking out from the corner, where it's toward you)
    const [cx, cy, tx, ty] = [x + 0.222 * Math.cos(out), y + 0.222 * Math.sin(out), -Math.sin(out) * 0.045, Math.cos(out) * 0.045];
    inkPoly(ctx, [iso(cx - tx, cy - ty, 47.2), iso(cx + tx, cy + ty, 47.2), iso(cx + tx, cy + ty, 52.8), iso(cx - tx, cy - ty, 52.8)], glass(), dim(C.white), 0.4);
  }
  for (let i = 0; i < 8; i++) { // (its bulbs, round it at its top: those toward you)
    const a = (i / 8) * Math.PI * 2;
    if (Math.cos(a) + Math.sin(a) > -0.3) bulb(ctx, iso(x + 0.245 * Math.cos(a), y + 0.245 * Math.sin(a), 1.36 * ZU), 0.9);
  }
  drum(ctx, x, y, 0.232, 1.365 * ZU, 1.415 * ZU, C.white, { n: 12 });
  cone(ctx, x, y, 0.28, 1.41 * ZU, 1.91 * ZU, [S.band, C.white], { n: 8, a0: Math.PI / 8 });
  bead(ctx, iso(x, y, 1.93 * ZU), 1.6, dim(C.gold));
  beam(ctx, iso(x, y, 1.94 * ZU), iso(x, y, 2.14 * ZU), 0.6, dim(C.gold));
  const flap = 0.3 * Math.sin((2 * Math.PI * S.f) / RUN + k * 1.3); // (fluttering, each in its own time)
  const a = Math.PI * 0.25 + 0.4 - flap;
  inkPoly(ctx, [iso(x, y, 2.14 * ZU), iso(x, y, 2.14 * ZU - 3.2), iso(x + 0.17 * Math.cos(a), y + 0.17 * Math.sin(a), 2.14 * ZU - 1.6)], dim(S.band), dim(S.band), 0.5);
}

/** The hipped roof: four slopes in the area's colour from the cornice up to the tower, white along its hips. */
function roof(ctx) {
  const [e, t, z0, z1] = [HW + 0.05, TW + 0.05, CORNICE, ROOF_TOP];
  const corner = [[1, -1], [1, 1], [-1, 1], [-1, -1]]; // (round it: right, front, left, back)
  const slopes = [[[-1, -1], [-1, 1], -1, 0], [[1, -1], [-1, -1], 0, -1], [[1, -1], [1, 1], 1, 0], [[1, 1], [-1, 1], 0, 1]]; // (back two first)
  const run = e - t, rise = (z1 - z0) / ZU, len = Math.hypot(run, rise);
  for (const [[ax, ay], [bx, by], nx, ny] of slopes) {
    const f = litBy((nx * rise) / len, (ny * rise) / len, run / len);
    inkPoly(ctx, [iso(ax * e, ay * e, z0), iso(bx * e, by * e, z0), iso(bx * t, by * t, z1), iso(ax * t, ay * t, z1)], shade(dim(S.band), f), dim(S.band), 0.7);
  }
  for (const [sx, sy] of corner) if (sx + sy >= 0) beam(ctx, iso(sx * e, sy * e, z0 + 1), iso(sx * t, sy * t, z1), 1.2, dim(C.white));
}

/** The clock on the tower's face (toward +x or +y): a gold rim, a white face, its hands at ten to two. */
function clock(ctx, face) {
  const z = 1.76 * ZU;
  const on = (u, dz) => (face === 'x' ? iso(TW + 0.01, u, z + dz) : iso(u, TW + 0.01, z + dz));
  const ring = (r) => Array.from({ length: 16 }, (_, i) => on(r * Math.cos((i / 16) * Math.PI * 2), r * ZU * Math.sin((i / 16) * Math.PI * 2)));
  inkPoly(ctx, ring(0.19), dim(C.gold));
  inkPoly(ctx, ring(0.155), dim(C.white), dim(C.gold), 0.5);
  const s = face === 'x' ? 1 : -1; // (its hands, as you face it: ten to two)
  beam(ctx, on(0, 0), on(-0.08 * s, 2), 0.7, dim(C.black));
  beam(ctx, on(0, 0), on(0.1 * s, 3.2), 0.7, dim(C.black));
}

/** The clock tower out of the roof: its walls and corners, a clock each face toward you, its cornice and bulbs, the
 * drum, the onion dome in stripes, its spire, and the area's flag rippling. */
function tower(ctx) {
  slab(ctx, -TW, -TW, TW, TW, TOWER_TOP - ROOF_TOP + 2, { ...flat(CREAM), top: null }, ROOF_TOP - 2);
  for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1]]) slab(ctx, sx * TW - 0.035, sy * TW - 0.035, sx * TW + 0.035, sy * TW + 0.035, TOWER_TOP - ROOF_TOP, { ...flat(C.white), top: null }, ROOF_TOP);
  clock(ctx, 'x');
  clock(ctx, 'y');
  slab(ctx, -TW - 0.02, -TW - 0.02, TW + 0.02, TW + 0.02, 1.2, { ...flat(C.gold), top: null }, 2.035 * ZU);
  slab(ctx, -TW - 0.05, -TW - 0.05, TW + 0.05, TW + 0.05, 2.4, C.white, 2.07 * ZU);
  bulbs(ctx, 'x', TW + 0.065, [-0.24, -0.12, 0, 0.12, 0.24], 2.1 * ZU, 0.9);
  bulbs(ctx, 'y', TW + 0.065, [-0.24, -0.12, 0, 0.12, 0.24], 2.1 * ZU, 0.9);
  drum(ctx, 0, 0, 0.29, 2.13 * ZU, 2.24 * ZU, C.white, { n: 12 });
  drum(ctx, 0, 0, 0.3, 2.225 * ZU, 2.255 * ZU, C.gold, { n: 12 });
  const dome = [[0.3, 0], [0.37, 0.1], [0.385, 0.2], [0.33, 0.34], [0.2, 0.47], [0.08, 0.58], [0.03, 0.68], [0.005, 0.74]].map(([r, z]) => [r, z * ZU]);
  lathe(ctx, 0, 0, 2.3 * ZU, dome, [S.band, C.white], { n: 12 });
  bead(ctx, iso(0, 0, 3.05 * ZU), 1.8, dim(C.gold));
  beam(ctx, iso(0, 0, 3.05 * ZU), iso(0, 0, 3.45 * ZU), 0.7, dim(C.gold));
  // the flag, off the pole along +x, rippling: strips along it, the free end the most
  const ph = (2 * Math.PI * S.f) / RUN;
  const pts = Array.from({ length: 6 }, (_, i) => [0.02 + (0.26 * i) / 5, 0.05 * (i / 5) * Math.sin(ph - i * 1.2)]);
  const [z0, z1] = [3.27 * ZU, 3.43 * ZU];
  inkPoly(ctx, [...pts.map(([x, y]) => iso(x, y, z1)), ...pts.reverse().map(([x, y]) => iso(x, y, z0))], dim(S.band), dim(S.band), 0.6);
  bead(ctx, iso(0, 0, 3.46 * ZU), 1.1, dim(C.gold));
}

/** A lamp by the steps at (x, y): its black post, its globe, lit while on (its glow recorded). */
function lamp(ctx, x, y) {
  beam(ctx, iso(x, y, 2.4), iso(x, y, 0.69 * ZU), 0.9, dim(C.black));
  const p = iso(x, y, 0.75 * ZU);
  bead(ctx, p, 2, S.on ? lit(BULB) : dim(BULB_OFF));
  if (S.on) light(p, 16, alpha(PALETTE.lights, 0.55));
}

/** The portico, on the face toward +x: two steps, the doors under their fanlight, two columns, the beam across them
 * and its pediment in the area's colour, bulbs along the beam. */
function portico(ctx) {
  const x = HW;
  slab(ctx, x + 0.29, -0.38, x + 0.41, 0.38, 2, C.stone, 1.6);
  slab(ctx, x - 0.02, -0.38, x + 0.29, 0.38, 4, C.stone, 2);
  pane(ctx, 'x', x + 0.004, 0, 0.3, PLINTH, 0.57 * ZU, dim(C.darkwood));
  const fan = Array.from({ length: 9 }, (_, i) => iso(x + 0.006, 0.15 * Math.cos((i / 8) * Math.PI), 0.57 * ZU + 0.15 * ZU * Math.sin((i / 8) * Math.PI)));
  inkPoly(ctx, fan, glass(), dim(C.white), 0.6);
  if (S.on) light(iso(x + 0.01, 0, 0.6 * ZU), 12, alpha(PALETTE.lights, 0.4));
  for (const y of [-0.3, 0.3]) {
    slab(ctx, x + 0.175, y - 0.045, x + 0.265, y + 0.045, 2, C.white, 0.15 * ZU);
    beam(ctx, iso(x + 0.22, y, 0.19 * ZU), iso(x + 0.22, y, 0.78 * ZU), 2.6, dim(C.white));
    slab(ctx, x + 0.175, y - 0.045, x + 0.265, y + 0.045, 1.6, C.gold, 0.78 * ZU);
  }
  slab(ctx, x - 0.03, -0.4, x + 0.31, 0.4, 2.8, C.white, 0.82 * ZU);
  // the pediment: its front, a triangle in the area's colour, and its slope toward you (+y) back to the wall
  const [z0, z1, fx] = [0.89 * ZU, 0.89 * ZU + 0.24 * ZU, x + 0.29];
  const m = model();
  inkPoly(ctx, [iso(fx, -0.42, z0), iso(fx, 0.42, z0), iso(fx, 0, z1)], m.right, m.left);
  inkPoly(ctx, [iso(fx, 0.42, z0), iso(fx, 0, z1), iso(x, 0, z1), iso(x, 0.42, z0)], m.top, m.left);
  beam(ctx, iso(fx + 0.01, -0.44, z0), iso(fx + 0.01, 0, z1 + 1), 1.2, dim(C.white));
  beam(ctx, iso(fx + 0.01, 0.44, z0), iso(fx + 0.01, 0, z1 + 1), 1.2, dim(C.white));
  bead(ctx, iso(fx + 0.01, 0, 0.97 * ZU), 1.6, dim(C.gold));
  bulbs(ctx, 'x', x + 0.32, [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36], 0.82 * ZU, 0.9);
}

/** The ticket windows, on the face toward +y: two hatches under striped awnings, a counter at each; an arched window
 * between them. */
function tickets(ctx) {
  const y = HW;
  for (const u of [-0.42, 0.42]) {
    pane(ctx, 'y', y + 0.004, u, 0.32, 0.365 * ZU, 0.635 * ZU, dim(C.white));
    pane(ctx, 'y', y + 0.008, u, 0.26, 0.39 * ZU, 0.61 * ZU, glass(), { ink: dim(C.white), k: 0.4 });
    slab(ctx, u - 0.17, y, u + 0.17, y + 0.1, 1.2, C.wood, 0.355 * ZU);
    for (let j = 0; j < 5; j++) { // (its awning: out from the wall, sloping down, in stripes across)
      const [a, b] = [u - 0.175 + j * 0.07, u - 0.175 + (j + 1) * 0.07];
      inkPoly(ctx, [iso(a, y, 0.76 * ZU), iso(b, y, 0.76 * ZU), iso(b, y + 0.22, 0.64 * ZU), iso(a, y + 0.22, 0.64 * ZU)], dim(j % 2 ? C.white : S.band), dim(S.band), 0.5);
    }
  }
  arched(ctx, 'y', y, 0);
}

/** The walls: cream, the area's colour in a frieze along their top, a gold line under it, the white cornice over it;
 * their windows, and the bulbs along the frieze. */
function walls(ctx) {
  slab(ctx, -HW, -HW, HW, HW, TOP - PLINTH, { ...flat(CREAM), top: null }, PLINTH);
  for (const y of [-0.52, 0.52]) arched(ctx, 'x', HW, y);
  slab(ctx, -HW - 0.015, -HW - 0.015, HW + 0.015, HW + 0.015, 1, { ...flat(C.gold), top: null }, 0.9 * ZU);
  slab(ctx, -HW - 0.01, -HW - 0.01, HW + 0.01, HW + 0.01, 0.09 * ZU, { ...model(), top: null }, 0.925 * ZU);
  bulbs(ctx, 'x', HW + 0.025, Array.from({ length: 9 }, (_, j) => -0.6 + 0.15 * j), 0.97 * ZU, 1);
  bulbs(ctx, 'y', HW + 0.025, Array.from({ length: 9 }, (_, j) => -0.6 + 0.15 * j), 0.97 * ZU, 1);
  box(ctx, -HW - 0.07, -HW - 0.07, 2 * HW + 0.14, 2 * HW + 0.14, CORNICE - 1.045 * ZU, flat(C.white), 1.045 * ZU);
}

function draw(ctx, { frame = 'off0', band } = {}) {
  S.on = String(frame).startsWith('on');
  S.f = Number(String(frame).replace(/\D/g, '') || 0) % RUN;
  S.bulb = 0;
  S.band = band || BAND;
  slab(ctx, -1.42, -1.42, 1.42, 1.42, 2.4, C.paving); // (its forecourt)
  slab(ctx, -1.01, -1.01, 1.01, 1.01, PLINTH - 2.4, C.stone, 2.4); // (its plinth)
  const seasons = { season: SEASON };
  turret(ctx, -HW, -HW, 3);
  walls(ctx);
  roof(ctx);
  tower(ctx);
  turret(ctx, HW, -HW, 0);
  turret(ctx, -HW, HW, 2);
  tub(ctx, -1.15, 1.28, 0.09, 4.8, C.stone, { ...seasons, seed: 1 });
  tub(ctx, HW + 0.38, -1.15, 0.09, 4.8, C.stone, { ...seasons, seed: 2 });
  lamp(ctx, HW + 0.42, -0.62);
  tickets(ctx);
  portico(ctx);
  turret(ctx, HW, HW, 1);
  lamp(ctx, HW + 0.42, 0.62);
  tub(ctx, HW + 0.38, 1.15, 0.09, 4.8, C.stone, { ...seasons, seed: 3 });
}

export { META, draw };
