// The stalls, drawn (Field guide; PARK.md: An attraction's contract): every bay of a chat's arcade, one module for all
// eleven kinds, from its Blender model, as it was. A bay is 1 x 1, full width, so bays side by side join: a booth
// across its back with a hatch over its counter, a striped awning in the model's colour sloping down to its front on
// two posts, a scalloped edge along it, and what it sells up on its roof (META.kinds: a cone of ice cream, a hot dog,
// balloons, a bullseye target, a drink, a hammer leant on a gear, a stack of books, a magnifying glass, a roll of
// tickets, a folded map with its route and a pin, a round "i" sign). Flat faces, outlined in a darker shade of their
// own colour; every colour through dim(). It turns to face as arcade.js turns a bay: a true turn, so a bay at the back
// of its ride shows you its back, and its goods from behind.
//
// Its stages go up as PARK.md's outline has them: staked out and taped off, a crate of fittings (0); its floor and
// four posts (1); the booth and its counter under the roof's bare frame, the awning rolled up on top (2); open (3, or
// 'open'): the awning, its edge, and the goods.
//
// The model's colour goes on the awning (its stripes, the band's and a pale wash of it), its edge, the booth's top band
// and some of the goods: well over a fifth of it (test/park-stalls.test.js). Lit while it's open and awake: the hatch
// over its counter a warm light once it's dark (lit), its glow recorded (light). Off going up, and asleep (the caller's
// SLEEP_GREY is how it knows). Snow lies on its floor, its counter, its booth's top and its goods' crates in winter,
// never on the awning.
import { faceCols, shade, alpha } from '../../../../draw.js';
import { dim, lit, light, darkness, LIT_AT } from '../../../../fieldguide/dim.js';
import { beam, line, inkPoly, stroke } from '../../../../fieldguide/ink.js';
import { PALETTE } from '../palette.js';
import { SLEEP_GREY } from '../buildings.js';
import { ZU, ROOF, roofZ, C, at, pt, part, spot, painter, model, plain, ball, disc } from './arcade.js';

const KINDS = ['icecream', 'hotdog', 'balloons', 'games', 'drinks', 'workshop', 'books', 'finder', 'tickets', 'maps', 'info'];
const META = {
  kind: 'stall', kinds: KINDS, stages: 4, facings: 4,
  height: 1.3, // (tiles over its footprint's back corner: its goods' top, a balloon's)
};
const WHITE = '#f2ead8'; // (the park's white, for a stall drawn with no band)
const GLOW = '#ffd98a'; // (its hatch lit: a warm amber)

// ---------- its shape (u across, v out, z in pixels: arcade.js) ----------
const H = 0.5;
const FLOOR = 1.6;
// the booth across its back, up to the awning (arcade.js's ROOF, roofZ: from its back edge, sloping down to its front
// edge, a little past the bay's); its top band, in the model's colour, from band up
const BOOTH = { v0: -0.5, v1: 0.05, top: roofZ(0.05) - ROOF.k, band: 27 };
const COUNTER = { v1: 0.28, z: 12.4, t: 2.4 }; // (its counter's front edge, its top's height and thickness)
const HATCH = [14.8, 24.4]; // (the hatch over the counter, its foot and head)
const POST = { u: H - 0.04, v: H - 0.06, w: 0.05, h: ROOF.front - FLOOR };
const GOODS = -0.12; // (where its goods stand on the roof, from its middle: a little toward its back, where it's high)
const ROOF_AT = roofZ(GOODS);

// ---------- the parts ----------

/** Its floor: paving, edge to edge. */
function floor(ctx, f) {
  part(ctx, f, -H, -H, 1, 1, FLOOR, plain(C.paving));
}
/** Stakes at its corners, a tape between them, a crate of fittings: staked out. */
function stakes(ctx, f) {
  const e = 0.4;
  const pts = [[-e, -e], [e, -e], [e, e], [-e, e]];
  const wood = dim(C.wood);
  // (the far stakes, the tape round, then the near ones over it)
  for (const [u, v] of pts) beam(ctx, pt(f, u, v), pt(f, u, v, 8), 1.2, wood);
  line(ctx, [...pts, pts[0]].map(([u, v]) => pt(f, u, v, 6.4)), 0.8, dim(C.orange));
  part(ctx, f, 0.02, -0.18, 0.2, 0.2, 6.4, plain(C.crate));
}
/** Its four posts (going up: all wood), and a crate of fittings. */
function frame(ctx, f) {
  const wood = faceCols(dim(C.wood));
  const out = [];
  for (const u of [-POST.u, POST.u - POST.w]) {
    for (const v of [-POST.v, POST.v - POST.w]) {
      out.push({ ...spot(f, u, v, POST.w, POST.w), draw: (g) => part(g, f, u, v, POST.w, POST.w, POST.h, wood, FLOOR) });
    }
  }
  out.push({ ...spot(f, 0.01, -0.19, 0.18, 0.18), draw: (g) => part(g, f, 0.01, -0.19, 0.18, 0.18, 5.6, plain(C.crate), FLOOR) });
  painter(ctx, out);
}

/** The hatch over its counter, on the booth's front face: dark inside, or (on, and dark enough) lit. */
function hatch(ctx, f, on) {
  const v = BOOTH.v1 + 0.002;
  const [z0, z1] = HATCH;
  const shines = on && darkness() >= LIT_AT;
  const fill = shines ? lit(GLOW) : dim(C.inside);
  inkPoly(ctx, [pt(f, -0.44, v, z0), pt(f, 0.44, v, z0), pt(f, 0.44, v, z1), pt(f, -0.44, v, z1)], fill, shines ? shade(GLOW, 0.7) : C.inside, 0.7);
}

/** The door at the booth's back, toward one end: what you see of a bay with its back to you. */
function door(ctx, f) {
  const v = BOOTH.v0 - 0.002;
  const [u0, u1, z1] = [0.14, 0.34, 21];
  inkPoly(ctx, [pt(f, u0, v, FLOOR), pt(f, u1, v, FLOOR), pt(f, u1, v, z1), pt(f, u0, v, z1)], dim(C.wood), C.darkwood, 0.8);
  ball(ctx, pt(f, u0 + 0.04, v, 11), 0.8, C.gold);
}

/**
 * The booth, its counter and its posts, back to front as you see it. open: its posts in gold, not wood; on: its
 * hatch lit, and its glow recorded. With its front toward you (facing 0, 1), the hatch over the counter shows.
 */
function booth(ctx, f, band, { open, on }) {
  const cream = plain(C.cream);
  const wood = faceCols(dim(open ? C.gold : C.wood));
  const front = f === 0 || f === 1;
  const parts = [];
  const { v0, v1, top } = BOOTH;
  parts.push({
    ...spot(f, -H, v0, 1, v1 - v0),
    draw: (g) => {
      part(g, f, -H, v0, 1, v1 - v0, BOOTH.band - FLOOR, cream, FLOOR);
      part(g, f, -H, v0, 1, v1 - v0, top - BOOTH.band, model(band), BOOTH.band);
      if (front) hatch(g, f, on);
      else door(g, f);
    },
  });
  // the counter: its front panel and, over it, its top (a ledge out past it)
  parts.push({
    ...spot(f, -H, v1, 1, COUNTER.v1 - v1),
    draw: (g) => {
      part(g, f, -H, v1, 1, COUNTER.v1 - v1 - 0.03, COUNTER.z - FLOOR, cream, FLOOR);
      part(g, f, -H, v1 - 0.02, 1, COUNTER.v1 - v1 + 0.02, COUNTER.t, plain(C.wood), COUNTER.z);
    },
  });
  for (const u of [-POST.u, POST.u - POST.w]) {
    parts.push({ ...spot(f, u, POST.v - POST.w, POST.w, POST.w), draw: (g) => part(g, f, u, POST.v - POST.w, POST.w, POST.w, POST.h, wood, FLOOR) });
  }
  painter(ctx, parts);
  // (its glow, out over its counter: seen round it even with its back to you)
  if (on) light(pt(f, 0, COUNTER.v1, HATCH[0] + 2), 16, alpha(PALETTE.lights, 0.55));
}

/** The roof's bare frame (three rafters, sloping as the awning will) and its awning rolled up on the booth's top. */
function rafters(ctx, f, band) {
  const wood = dim(C.wood);
  for (const u of [-0.45, 0, 0.45]) beam(ctx, pt(f, u, -H, ROOF.back), pt(f, u, ROOF.v1 - 0.06, ROOF.front + 1), 1.4, wood);
  beam(ctx, pt(f, -0.4, -0.3, BOOTH.top + 2.4), pt(f, 0.4, -0.3, BOOTH.top + 2.4), 4.2, dim(band));
}

/**
 * The awning: seven stripes across, the band's and a pale wash of it, sloping from its back edge down to past its
 * front, outlined; its scalloped edge along the front (behind it when its front's away from you).
 */
function awning(ctx, f, band) {
  const N = 7;
  const strong = dim(band);
  const pale = dim(mix(band, '#ffffff', 0.6));
  const fill = (k) => (k % 2 ? pale : strong);
  const front = f === 0 || f === 1;
  const edge = () => {
    // a flap under each stripe along its front, rounded at its foot: the scallops
    for (let k = 0; k < N; k++) {
      const [u0, u1] = [-H + k / N, -H + (k + 1) / N];
      const [z0, z1] = [ROOF.front - 3.2, ROOF.front];
      const um = (u0 + u1) / 2;
      const pts = [pt(f, u0, ROOF.v1, z1), pt(f, u1, ROOF.v1, z1), pt(f, u1, ROOF.v1, z0 + 0.8), pt(f, um, ROOF.v1, z0 - 0.8), pt(f, u0, ROOF.v1, z0 + 0.8)];
      inkPoly(ctx, pts, fill(k), strong, 0.6);
    }
  };
  if (!front) edge();
  // under it, down to the booth: the gables at its sides and the board along its back, those that face you
  const gable = (pts, out) => {
    const [x, y] = at(f, ...out);
    if (x <= 0 && y <= 0) return; // (turned away)
    inkPoly(ctx, pts, x > 0 ? shade(strong, 0.66) : shade(strong, 0.84), strong, 0.6);
  };
  const top = BOOTH.top;
  for (const u of [-H, H]) gable([pt(f, u, -H, top), pt(f, u, BOOTH.v1, top), pt(f, u, BOOTH.v1, roofZ(BOOTH.v1)), pt(f, u, -H, ROOF.back)], [u, 0]);
  gable([pt(f, -H, -H, top), pt(f, H, -H, top), pt(f, H, -H, ROOF.back), pt(f, -H, -H, ROOF.back)], [0, -1]);
  for (let k = 0; k < N; k++) {
    const [u0, u1] = [-H + k / N, -H + (k + 1) / N];
    const pts = [pt(f, u0, -H, ROOF.back), pt(f, u1, -H, ROOF.back), pt(f, u1, ROOF.v1, ROOF.front), pt(f, u0, ROOF.v1, ROOF.front)];
    ctx.beginPath();
    ctx.moveTo(...pts[0]);
    for (const p of pts.slice(1)) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = fill(k);
    ctx.fill();
  }
  // its thickness down its two sides and its back edge, and its line round it all
  const k = ROOF.k;
  for (const u of [-H, H]) inkPoly(ctx, [pt(f, u, -H, ROOF.back), pt(f, u, ROOF.v1, ROOF.front), pt(f, u, ROOF.v1, ROOF.front - k), pt(f, u, -H, ROOF.back - k)], shade(strong, 0.8), strong, 0.6);
  ctx.beginPath();
  const round = [pt(f, -H, -H, ROOF.back), pt(f, H, -H, ROOF.back), pt(f, H, ROOF.v1, ROOF.front), pt(f, -H, ROOF.v1, ROOF.front)];
  ctx.moveTo(...round[0]);
  for (const p of round.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  for (let i = 1; i < N; i++) { // (the seams between its stripes)
    ctx.moveTo(...pt(f, -H + i / N, -H, ROOF.back));
    ctx.lineTo(...pt(f, -H + i / N, ROOF.v1, ROOF.front));
  }
  stroke(ctx, strong, 0.8);
  if (front) edge();
}
/** a ('#rrggbb') toward b by t, as '#rrggbb'. */
function mix(a, b, t) {
  const [x, y] = [a, b].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// ---------- what it sells, up on its roof ----------

// each kind's goods, drawn in the bay's terms (f its facing; z0 the roof's height under them; band the model's colour)
const GOODS_OF = {
  icecream(ctx, f, z0) { // a cone, two scoops
    inkPoly(ctx, [pt(f, -0.09, GOODS, z0 + 9), pt(f, 0.09, GOODS, z0 + 9), pt(f, 0, GOODS, z0)], dim(C.crate));
    ball(ctx, pt(f, 0, GOODS, z0 + 12), 4.4, C.flower);
    ball(ctx, pt(f, 0.03, GOODS - 0.02, z0 + 17.5), 3.4, C.white);
  },
  hotdog(ctx, f, z0) { // a bun, its sausage, a line of mustard
    part(ctx, f, -0.18, GOODS - 0.07, 0.36, 0.14, 3.2, plain(C.crate), z0);
    beam(ctx, pt(f, -0.21, GOODS, z0 + 4.4), pt(f, 0.21, GOODS, z0 + 4.4), 3.4, dim(C.red));
    beam(ctx, pt(f, -0.15, GOODS - 0.01, z0 + 6.4), pt(f, 0.15, GOODS - 0.01, z0 + 6.4), 0.7, dim(C.gold));
  },
  balloons(ctx, f, z0, band) { // three on their strings
    const foot = pt(f, 0, GOODS, z0);
    for (const [du, dv, z, c] of [[-0.12, 0.05, 11, band], [0.1, -0.03, 15, C.red], [0.02, 0.12, 8, C.gold]]) {
      const p = pt(f, du, GOODS + dv, z0 + z);
      ctx.beginPath();
      ctx.moveTo(...foot);
      ctx.lineTo(p[0], p[1] + 3);
      stroke(ctx, C.black, 0.6);
      ball(ctx, p, 3.8, c);
    }
  },
  games(ctx, f, z0) { // a bullseye on a stand, ringed red and white, painted both sides
    beam(ctx, pt(f, -0.06, GOODS, z0), pt(f, -0.02, GOODS, z0 + 6), 1.1, dim(C.darkwood));
    beam(ctx, pt(f, 0.06, GOODS, z0), pt(f, 0.02, GOODS, z0 + 6), 1.1, dim(C.darkwood));
    const z = z0 + 11;
    [[0.24, C.red], [0.17, C.white], [0.1, C.red], [0.04, C.white]].forEach(([r, c]) => disc(ctx, f, 0, GOODS, z, r, c));
  },
  drinks(ctx, f, z0, band) { // a cup in the model's colour, its lid, its straw
    inkPoly(ctx, [pt(f, -0.11, GOODS, z0), pt(f, 0.11, GOODS, z0), pt(f, 0.15, GOODS, z0 + 12), pt(f, -0.15, GOODS, z0 + 12)], dim(band));
    inkPoly(ctx, [pt(f, -0.165, GOODS, z0 + 12), pt(f, 0.165, GOODS, z0 + 12), pt(f, 0.165, GOODS, z0 + 14), pt(f, -0.165, GOODS, z0 + 14)], dim(C.white));
    beam(ctx, pt(f, 0.03, GOODS, z0 + 14), pt(f, 0.1, GOODS + 0.05, z0 + 22), 1, dim(C.red));
  },
  workshop(ctx, f, z0) { // a gear, a hammer leant on it
    const z = z0 + 8;
    const teeth = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 0.13 : 0.17;
      return pt(f, 0.06 + r * Math.cos(a), GOODS - 0.02, z + r * ZU * Math.sin(a));
    });
    inkPoly(ctx, teeth, dim(C.gold));
    disc(ctx, f, 0.06, GOODS - 0.02, z, 0.05, C.darkwood);
    beam(ctx, pt(f, -0.2, GOODS + 0.04, z0), pt(f, 0, GOODS + 0.04, z0 + 15), 1.6, dim(C.wood));
    beam(ctx, pt(f, -0.07, GOODS + 0.04, z0 + 15.5), pt(f, 0.08, GOODS + 0.04, z0 + 14), 3.2, dim(C.steel));
  },
  books(ctx, f, z0, band) { // three, stacked, the top one open
    [[C.red, 0.36], [band, 0.32], [C.darkwood, 0.34]].forEach(([c, w], k) => {
      const z = z0 + k * 3;
      part(ctx, f, -w / 2, GOODS - 0.12, w, 0.24, 3, { ...faceCols(dim(c)), model: c === band }, z);
      part(ctx, f, -w / 2 + 0.02, GOODS - 0.1, w - 0.03, 0.2, 2, plain(C.cream), z + 0.5);
    });
    const z = z0 + 9;
    for (const s of [-1, 1]) inkPoly(ctx, [pt(f, 0, GOODS - 0.1, z), pt(f, s * 0.16, GOODS - 0.1, z + 3), pt(f, s * 0.16, GOODS + 0.1, z + 3), pt(f, 0, GOODS + 0.1, z)], dim(C.white));
  },
  finder(ctx, f, z0) { // a magnifying glass, its handle down to the roof
    beam(ctx, pt(f, -0.22, GOODS, z0 + 1), pt(f, -0.07, GOODS, z0 + 6.8), 2, dim(C.darkwood));
    const z = z0 + 12;
    disc(ctx, f, 0.04, GOODS, z, 0.16, C.black);
    disc(ctx, f, 0.04, GOODS, z, 0.12, '#dff2f6');
    beam(ctx, pt(f, 0.07, GOODS, z + 3), pt(f, 0.11, GOODS, z + 1), 1, dim(C.white)); // (its glint)
  },
  tickets(ctx, f, z0) { // a roll, unwinding
    const z = z0 + 4.6;
    beam(ctx, pt(f, -0.02, GOODS + 0.02, z), pt(f, 0.18, GOODS + 0.02, z), 8.8, dim(C.red));
    beam(ctx, pt(f, -0.03, GOODS + 0.02, z), pt(f, 0.19, GOODS + 0.02, z), 3.6, dim(C.gold));
    for (let k = 0; k < 3; k++) {
      const [u, zz] = [-0.07 - k * 0.08, z0 + 3.2 + k * 3.2];
      inkPoly(ctx, [pt(f, u - 0.09, GOODS - 0.06, zz), pt(f, u + 0.09, GOODS - 0.06, zz + 2), pt(f, u + 0.09, GOODS - 0.06, zz + 6.4), pt(f, u - 0.09, GOODS - 0.06, zz + 4.4)], dim(k % 2 ? C.cream : C.gold));
    }
  },
  maps(ctx, f, z0) { // a park map, folded, a route in red to a pin
    for (const s of [-1, 1]) {
      inkPoly(ctx, [pt(f, 0, GOODS, z0), pt(f, s * 0.23, GOODS + s * 0.06, z0 + 1), pt(f, s * 0.23, GOODS + s * 0.06, z0 + 14), pt(f, 0, GOODS, z0 + 13)], dim(C.cream));
    }
    line(ctx, [pt(f, -0.19, GOODS - 0.02, z0 + 3), pt(f, -0.08, GOODS - 0.01, z0 + 10), pt(f, 0.08, GOODS + 0.01, z0 + 4.5), pt(f, 0.13, GOODS + 0.02, z0 + 11)], 0.9, dim(C.red));
    beam(ctx, pt(f, 0.13, GOODS + 0.02, z0 + 11), pt(f, 0.13, GOODS + 0.02, z0 + 16), 0.6, dim(C.black));
    ball(ctx, pt(f, 0.13, GOODS + 0.02, z0 + 17), 2, C.gold);
  },
  info(ctx, f, z0) { // a round "i" sign on a post
    beam(ctx, pt(f, 0, GOODS, z0), pt(f, 0, GOODS, z0 + 6), 1.6, dim(C.darkwood));
    const z = z0 + 13;
    disc(ctx, f, 0, GOODS, z, 0.21, C.red);
    disc(ctx, f, 0, GOODS, z, 0.17, C.white);
    beam(ctx, pt(f, 0, GOODS, z - 4), pt(f, 0, GOODS, z + 1.6), 2.4, dim(C.red));
    ball(ctx, pt(f, 0, GOODS, z + 4.6), 1.5, C.red);
  },
};

// ---------- the whole stall ----------

/**
 * Draws a bay, its footprint's middle at the origin, in zoom-1 pixels: kind (META.kinds), stage (0–2 going up; 3 or
 * 'open'), facing (0–3: arcade.js), band (the model's colour; SLEEP_GREY asleep).
 */
function draw(ctx, { kind = 'icecream', stage = 'open', facing = 0, band } = {}) {
  const colour = band || WHITE;
  const f = ((Number(facing) || 0) % 4 + 4) % 4;
  const st = stage === 'open' ? 3 : Math.max(0, Math.min(3, Math.floor(Number(stage) || 0)));
  const open = st === 3;
  if (st === 0) return stakes(ctx, f);
  floor(ctx, f);
  if (st === 1) return frame(ctx, f);
  const on = open && colour !== SLEEP_GREY; // (lit: open and awake)
  booth(ctx, f, colour, { open, on });
  if (!open) return rafters(ctx, f, colour);
  awning(ctx, f, colour);
  (GOODS_OF[kind] || GOODS_OF.icecream)(ctx, f, ROOF_AT, colour);
}

export { META, draw };
