// The railway station, drawn (Field guide; PARK.md: The railway), from its Blender model as it was: 2 squares a side,
// on the inside of the line, its frames as its strip's (station0 to station3, the side of the park it's on: 0 front
// left, +y; 1 front right, +x; 2 back right, -y; 3 back left, -x; its facing). Turned to face the line: a cream
// station house under a red hipped roof, its chimney on the ridge, its door and windows toward the park (where its
// riders queue: railway.js stationDoor), and out to the line its platform under a canopy in red and white stripes on
// dark posts, a bench and the station's sign under it. A true turn, never a mirror, as a stall's (arcade.js).
//
// Flat faces, outlined; every colour through dim(). Nothing on it lights (its strip had no -lit). Snow on its roof,
// its canopy and its platform in winter.
import { faceCols } from '../../../../draw.js';
import { dim } from '../../../../fieldguide/dim.js';
import { inkPoly, stroke, beam } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { at, pt, part } from './arcade.js';

const META = { kind: 'scenery', size: 2, height: 1.4, frames: ['station0', 'station1', 'station2', 'station3'], facings: 4 };

const CREAM = '#efe3c4';
const RED = '#d8524a';
const WHITE = '#f4efe4';
const STONE = '#cbc3b0';
const POST = '#5a2e24';
const DOOR = '#7a4a30';
const GLASS = '#a9c4d4';
const SOOT = '#7d7a76';
const WOOD = '#a8703f';

// a station in its own terms (arcade.js's: u along the line, v out toward it, both from its middle, -1 to 1): the
// house's walls (back and front, along it, high), its roof's eave and ridge, the canopy (out to the line, its height
// where it meets the house and at its front edge)
const HOUSE = { v0: -0.9, v1: -0.08, u: 0.82, h: 22 };
const ROOF = { over: 0.1, eave: 21, ridge: 38 };
const CANOPY = { v0: -0.08, v1: 0.96, u: 0.96, back: 25, front: 22.5, k: 1.6, stripes: 8 };

/** A polygon (points on the screen), filled and outlined in fill. */
const face = (ctx, pts, fill) => inkPoly(ctx, pts, fill);

/**
 * A hipped roof over the house, turned to face f: its eave round the house (overhanging), its ridge along u. Its four
 * slopes, those turned away first, its chimney astride the ridge; snow on each in winter.
 */
function roof(ctx, f) {
  const [u0, u1] = [-HOUSE.u - ROOF.over, HOUSE.u + ROOF.over];
  const [v0, v1] = [HOUSE.v0 - ROOF.over, HOUSE.v1 + ROOF.over];
  const vm = (v0 + v1) / 2;
  const inset = (v1 - v0) / 2;
  const [e, r] = [ROOF.eave, ROOF.ridge];
  const ridge = [pt(f, u0 + inset, vm, r), pt(f, u1 - inset, vm, r)];
  // each slope: its corners, and which way it looks out (in the station's terms, for which way it's turned)
  const slopes = [
    { pts: [pt(f, u0, v1, e), pt(f, u1, v1, e), ridge[1], ridge[0]], out: [0, 1] },
    { pts: [pt(f, u1, v0, e), pt(f, u0, v0, e), ridge[0], ridge[1]], out: [0, -1] },
    { pts: [pt(f, u1, v1, e), pt(f, u1, v0, e), ridge[1]], out: [1, 0] },
    { pts: [pt(f, u0, v0, e), pt(f, u0, v1, e), ridge[0]], out: [-1, 0] },
  ].map((s) => {
    const [x, y] = at(f, ...s.out);
    return { ...s, toward: x + y }; // (how far it looks toward you: +x and +y on the map)
  }).sort((a, b) => a.toward - b.toward);
  const C = faceCols(dim(RED), 1.08, 0.9, 0.72);
  let chimney = false;
  for (const s of slopes) {
    if (!chimney && s.toward > 0) { // (its chimney, astride the ridge: the slopes toward you over its foot)
      chimney = true;
      part(ctx, f, 0.4, vm - 0.08, 0.16, 0.16, 10, faceCols(dim(SOOT)), r - 4);
    }
    const [x, y] = at(f, ...s.out);
    const fill = s.toward < 0 ? C.top : x > y ? C.right : C.left;
    face(ctx, s.pts, fill);
    snowy(ctx, s.pts, { fill });
  }
}

/** The house: its walls, its door and windows toward the park, the windows down its ends, its roof and chimney. */
function house(ctx, f) {
  const { v0, v1, u, h } = HOUSE;
  part(ctx, f, -u, v0, 2 * u, v1 - v0, h, { ...faceCols(dim(CREAM)), top: null });
  // on its walls toward you: the door and windows on its back (the park's side), a window at each end, the
  // timetable board on its front, under the canopy
  const onWall = (u0, u1, v, z0, z1, fill, out) => {
    const [x, y] = at(f, ...out);
    if (x + y <= 0) return; // (on a wall turned away)
    face(ctx, [pt(f, u0, v, z0), pt(f, u1, v, z0), pt(f, u1, v, z1), pt(f, u0, v, z1)], fill);
  };
  const onEnd = (s, v0e, v1e, z0, z1, fill) => {
    const [x, y] = at(f, s, 0);
    if (x + y <= 0) return;
    face(ctx, [pt(f, s * u, v0e, z0), pt(f, s * u, v1e, z0), pt(f, s * u, v1e, z1), pt(f, s * u, v0e, z1)], fill);
  };
  onWall(-0.12, 0.12, v0, 0, 14, dim(DOOR), [0, -1]);
  for (const w of [-0.5, 0.5]) onWall(w - 0.14, w + 0.14, v0, 8, 15, dim(GLASS), [0, -1]);
  for (const s of [-1, 1]) onEnd(s, -0.62, -0.36, 8, 15, dim(GLASS));
  onWall(-0.3, 0.3, v1, 9, 16, dim('#3c4652'), [0, 1]);
  roof(ctx, f);
}

/** The platform: paving the whole of it, a step up, its edge to the line in white. */
function platform(ctx, f) {
  part(ctx, f, -1, -1, 2, 2, 2, faceCols(dim(STONE), 1.04, 0.84, 0.68));
  part(ctx, f, -1, 0.9, 2, 0.1, 0.4, { ...faceCols(dim(WHITE)), bare: true }, 2);
}

/** The canopy over the platform: its posts, its striped roof sloping down to the line, a bench and the sign under it. */
function canopy(ctx, f) {
  const { v0, v1, u, back, front, k, stripes } = CANOPY;
  // under it: a bench toward the line, and the station's sign hung by the house
  part(ctx, f, -0.35, 0.45, 0.7, 0.14, 4, faceCols(dim(WOOD)), 2);
  part(ctx, f, -0.35, 0.36, 0.7, 0.05, 8, faceCols(dim(WOOD)), 2);
  // its posts along the line
  for (const s of [-0.85, 0, 0.85]) beam(ctx, pt(f, s, v1 - 0.06, 2), pt(f, s, v1 - 0.06, front), 1.6, dim(POST));
  const z = (v) => back + ((v - v0) / (v1 - v0)) * (front - back);
  // the striped top (stripes across it, from the house out to the line)
  for (let i = 0; i < stripes; i++) {
    const [a, b] = [-u + (2 * u * i) / stripes, -u + (2 * u * (i + 1)) / stripes];
    const pts = [pt(f, a, v0, z(v0)), pt(f, b, v0, z(v0)), pt(f, b, v1, z(v1)), pt(f, a, v1, z(v1))];
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = dim(i % 2 ? WHITE : RED);
    ctx.fill();
  }
  // its edge toward the line (and its ends): the canopy's thickness
  const edge = (pts, out) => {
    const [x, y] = at(f, ...out);
    if (x + y <= 0) return;
    face(ctx, pts, x > y ? faceCols(dim(RED)).right : faceCols(dim(RED)).left);
  };
  edge([pt(f, -u, v1, z(v1)), pt(f, u, v1, z(v1)), pt(f, u, v1, z(v1) - k), pt(f, -u, v1, z(v1) - k)], [0, 1]);
  for (const s of [-1, 1]) edge([pt(f, s * u, v0, z(v0)), pt(f, s * u, v1, z(v1)), pt(f, s * u, v1, z(v1) - k), pt(f, s * u, v0, z(v0) - k)], [s, 0]);
  const top = [pt(f, -u, v0, z(v0)), pt(f, u, v0, z(v0)), pt(f, u, v1, z(v1)), pt(f, -u, v1, z(v1))];
  ctx.beginPath();
  ctx.moveTo(...top[0]);
  for (const p of top.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  stroke(ctx, dim(RED));
  snowy(ctx, top);
  // the sign, on two posts up through the canopy's edge
  const sz = z(v1) + 2;
  for (const s of [-0.28, 0.28]) beam(ctx, pt(f, s, v1 - 0.04, z(v1)), pt(f, s, v1 - 0.04, sz + 6), 0.8, dim(POST));
  face(ctx, [pt(f, -0.34, v1 - 0.04, sz), pt(f, 0.34, v1 - 0.04, sz), pt(f, 0.34, v1 - 0.04, sz + 5), pt(f, -0.34, v1 - 0.04, sz + 5)], dim(WHITE));
  ctx.beginPath(); // (its name, as a line of dark letters too small to read)
  ctx.moveTo(...pt(f, -0.24, v1 - 0.045, sz + 2.5));
  ctx.lineTo(...pt(f, 0.24, v1 - 0.045, sz + 2.5));
  ctx.lineWidth = 1.4;
  ctx.setLineDash?.([1.2, 0.8]);
  ctx.strokeStyle = dim('#2c3038');
  ctx.stroke();
  ctx.setLineDash?.([]);
}

function draw(ctx, { facing = 0 } = {}) {
  const f = ((Number(facing) || 0) % 4 + 4) % 4;
  platform(ctx, f);
  // the house behind its canopy as you look, or in front of it
  if (f === 0 || f === 1) { house(ctx, f); canopy(ctx, f); } else { canopy(ctx, f); house(ctx, f); }
}

export { META, draw };
