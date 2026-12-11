// Human's traffic and responders (spec §6, §14.2): its roster for Town flow's traffic, over City's. The lanes, how
// many for the agents at work (the rush: market day), the stops, the kerbs and when a responder's sent and called off
// are the flow's; who walks them, and what they look like, is Human's. A first representation, to be tweaked.
// The roads are worked by peasants on foot, as Warcraft's workers go about: some with a hammer on the shoulder, some
// carrying lumber or a sack of gold. Some of the traffic is still carts.
//   Walkers (City's cars): peasants, a hammer on the shoulder, a bundle of lumber or a sack of gold; fewer about after
//     dark, each with a lantern.
//   The cart (City's bus): a covered handcart a peasant pulls, stopping at the waystones and barracks; a lantern on a
//     pole.
//   Supply runs (City's lorries): a peasant carrying gold or lumber; one in three an ox wagon with sacks and barrels,
//     its driver walking at the ox's head. The lumber run (the container yard's flatbed): a peasant who walks to the
//     lumber mill, waits there while the logs are bundled, then leaves with them on its shoulder.
//   No soldiers on the roads, so a footman there always means an agent waiting on you.
//   Responders: for an error, a repair party of three peasants with hammers, one with a ladder, running from the castle
//     gate of the agent's town; they leave the road for the lot and hammer at the burning tower till it clears, then walk
//     home (one with a lantern at night). For an agent waiting on you, a footman marching from the nearest barracks (on
//     that town or a neighbour's; none, the castle gate), standing at attention by the door till the wait ends, then
//     marching back (a torch at night).
// The people are Human's figures (figures.js, baked: folk, from wc3town.js), else a flat stand-in; the carts and the ox
// are drawn flat in Field guide's ink. Nothing here reads a theme or Town flow: what it needs of them is handed in.
import { iso, hash2, ellipse, glow, alpha, faceCols, softShadow } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';

const ALONG_X = { E: true, W: true, S: false, N: false };
const SIGN = { E: 1, S: 1, W: -1, N: -1 };
const OPPOSITE = { E: 'W', W: 'E', S: 'N', N: 'S' };
/** A figure's facing on the map (figures-math heading: atan2 of its way), for each way along a lane. */
export const FACING = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };

/** The pace of everything on the roads (squares/s): one for all, as Town flow's lanes have no overtaking (§14.2, §20). */
export const PACE = 0.7;
/** The responders' paces (squares/s, §6): the repair party runs, the footman marches. */
export const RUSH = Object.freeze({ fire: 2.4, police: 1.6 });
/** How many fewer walkers are about after dark (a share of City's counts, at full dark). */
export const NIGHT_FEWER = 0.5;
/** How many figures each of the roster stands for (Park's figure limit, §14.2, §18): a walker, the cart's puller, a supply run's worker (or its wagon's driver), the repair party, the footman. */
export const FIGURES = Object.freeze({ car: 1, bus: 1, lorry: 1, fire: 3, police: 1 });
/** How far before its tower's front the repair party stands to hammer (squares), and the footman, by the door. */
export const ONTO = Object.freeze({ fire: 0.3, police: 0.25 });

// the peasants' and townsfolk's hoods (the figures' team cloth): browns, greens, russets, the odd blue
const FOLK = ['#8a5a32', '#6f7d3a', '#a0522d', '#5f6b4a', '#7b4a3a', '#9a7b4f', '#4f6a8a', '#7a3a3a'];
const night = () => darkness() > 0.3;
/** The way one at c is heading as drawn (a responder walking home goes back along its lane: c.way). */
const wayOf = (c) => c.way || c.dir;
/** How far one at (gx, gy) heading dir has walked, in squares (the walk's clock: its feet keep their place). */
const walked = (gx, gy, dir) => SIGN[dir] * (ALONG_X[dir] ? gx : gy);
/** What a walker carries, by its seed: its hammer on its shoulder (walk), a bundle of lumber, or a sack of gold. */
export const LOADS = Object.freeze([['walk', 0.4], ['lumber', 0.35], ['gold', 0.25]]);
export function loadOf(c) {
  let u = hash2(c.seed ?? 0, 11);
  for (const [pose, share] of LOADS) if ((u -= share) < 0) return pose;
  return LOADS[0][0];
}
/** The share of supply runs that are still ox wagons (the rest a worker on foot, carrying gold or lumber). */
export const WAGONS = 1 / 3;
/** Whether supply run c is an ox wagon (never the lumber run: that's a worker walking to the mill). */
export const wagon = (c) => !c.flat && hash2(c.seed ?? c.n ?? 0, 5) < WAGONS;

/** A person in the flat stand-in: a smock in its cloth, a head, at map point (gx, gy), z up; its load if it carries one. */
function flatPerson(ctx, gx, gy, cloth, z = 0, footman = false, pose = null) {
  const [x, y] = iso(gx, gy, z);
  if (!z) ellipse(ctx, x, y, 3, 1.4, 'rgba(20,24,32,0.2)');
  ctx.fillStyle = dim(footman ? '#9aa1ab' : cloth);
  ctx.beginPath(); ctx.moveTo(x - 2.6, y); ctx.lineTo(x - 2.2, y - 8); ctx.lineTo(x + 2.2, y - 8); ctx.lineTo(x + 2.6, y); ctx.closePath(); ctx.fill();
  if (footman) { ctx.fillStyle = dim(cloth); ctx.fillRect(x - 1.6, y - 7, 3.2, 5); }
  ctx.beginPath(); ctx.arc(x, y - 10, 2, 0, 7); ctx.fillStyle = dim(footman ? '#d7dce3' : '#e9b98f'); ctx.fill();
  if (pose === 'lumber') { ctx.fillStyle = dim('#6e4a2a'); ctx.fillRect(x - 5, y - 10, 10, 2.4); }
  else if (pose === 'gold') { ellipse(ctx, x - 2.4, y - 7, 2.6, 3, dim('#b89366')); ellipse(ctx, x - 2.4, y - 9.6, 1.6, 0.8, dim('#e6b53e')); }
}
/** A lantern (or torch) held at screen point (px, py), after dark only. */
function lantern(ctx, px, py, torch = false) {
  if (!night()) return;
  const d = darkness();
  glow(ctx, px, py, torch ? 14 : 11, alpha(torch ? '#ff9a40' : '#ffc870', (torch ? 0.6 : 0.5) * d));
  ellipse(ctx, px, py, torch ? 1.2 : 1.4, torch ? 2 : 1.6, torch ? '#ffc04a' : '#ffe6a0');
}
/** An ox drawn flat at (gx, gy) heading dir: its shoulder about half a peasant's height (a peasant stands about 33). */
function ox(ctx, gx, gy, dir) {
  const along = ALONG_X[dir], s = SIGN[dir];
  const [w, d] = along ? [0.56, 0.22] : [0.22, 0.56];
  const [cx, cy] = iso(gx, gy);
  softShadow(ctx, cx + 1, cy + 1, 14, 5, 0.25 * (1 - darkness() * 0.5));
  const coat = dim('#8a6646');
  ctx.fillStyle = dim('#4a3424'); // (its legs, fore and hind)
  for (const u of [-0.2, 0.2]) for (const v of [-0.07, 0.07]) { const [lx, ly] = iso(along ? gx + u : gx + v, along ? gy + v : gy + u); ctx.fillRect(lx - 1.2, ly - 9, 2.4, 9); }
  box(ctx, gx - w / 2, gy - d / 2, w, d, 11, faceCols(coat), 9); // (its body)
  const [hx, hy] = along ? [gx + s * 0.32, gy] : [gx, gy + s * 0.32];
  box(ctx, hx - 0.07, hy - 0.07, 0.14, 0.14, 7, faceCols(coat), 11); // (its head)
  const [tx, ty] = iso(hx, hy, 19);
  ctx.strokeStyle = dim('#e8dcc0'); ctx.lineWidth = 1.2; ctx.lineCap = 'round'; // (its horns)
  ctx.beginPath(); ctx.moveTo(tx - 4, ty - 2); ctx.quadraticCurveTo(tx - 3, ty + 1, tx, ty); ctx.quadraticCurveTo(tx + 3, ty + 1, tx + 4, ty - 2); ctx.stroke();
}
/** A wagon's bed at (gx, gy) heading dir, w long and d wide, at a peasant's knee, on two wheels about as high. Returns its top's z. */
function bed(ctx, gx, gy, dir, len, wide, wood = '#8a5a32') {
  const along = ALONG_X[dir];
  const [w, d] = along ? [len, wide] : [wide, len];
  const [cx, cy] = iso(gx, gy);
  softShadow(ctx, cx, cy + 1, 14, 5, 0.25 * (1 - darkness() * 0.5));
  for (const v of [-wide / 2 - 0.02, wide / 2 + 0.02]) { // (its wheels: the far one under the bed, the near one over it)
    const [wx, wy] = iso(along ? gx : gx + v, along ? gy + v : gy, 6);
    if (v < 0) ellipse(ctx, wx, wy, 5, 6, dim('#4a3424'));
    else { box(ctx, gx - w / 2, gy - d / 2, w, d, 3, faceCols(dim(wood)), 7); ellipse(ctx, wx, wy, 5, 6, dim('#4a3424')); ellipse(ctx, wx, wy, 1.4, 1.6, dim('#2e2016')); }
  }
  return 10;
}

/** A handcart's two shafts, from its bed's front (u0 along its lane) to a puller's hands (u1), wide apart; at hip height. */
function shafts(ctx, at, u0, u1, wide) {
  ctx.strokeStyle = dim('#6e4a2a'); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
  for (const v of [-wide / 2, wide / 2]) {
    ctx.beginPath(); ctx.moveTo(...iso(...at(u0, v), 9)); ctx.lineTo(...iso(...at(u1, v), 14)); ctx.stroke();
  }
}

/** A ladder stood at map point (gx, gy), leaning the way `to` (toward the tower), about 30 high: two rails and their rungs. */
function ladder(ctx, gx, gy, to) {
  const lean = ALONG_X[to] ? [SIGN[to] * 0.3, 0] : [0, SIGN[to] * 0.3], side = ALONG_X[to] ? [0, 0.07] : [0.07, 0];
  const rail = (k) => [iso(gx + side[0] * k, gy + side[1] * k, 0), iso(gx + lean[0] + side[0] * k, gy + lean[1] + side[1] * k, 30)];
  const [a, b] = [rail(-1), rail(1)];
  ctx.strokeStyle = dim('#8a5a32'); ctx.lineWidth = 1.3; ctx.lineCap = 'round';
  for (const [p, q] of [a, b]) { ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); }
  ctx.lineWidth = 0.9;
  for (let i = 1; i < 7; i++) {
    const f = i / 7, p = [a[0][0] + (a[1][0] - a[0][0]) * f, a[0][1] + (a[1][1] - a[0][1]) * f], q = [b[0][0] + (b[1][0] - b[0][0]) * f, b[0][1] + (b[1][1] - b[0][1]) * f];
    ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke();
  }
}

/**
 * Human's roster over City's (city: its roster, whose counts, lengths and stops are kept). Handed in: folk(ctx, list,
 * t) draws figures baked ({ kind, pose, wx, wy, facing, dist | t, off, team, z }), false if it can't (then the flat
 * stand-in); busAt(c), where a cart is drawn at its stop; from(a, stop, b), where along its lane a responder sets out
 * (the castle gate, or the nearest barracks: wc3town.js).
 */
export function humanRoster(city, { folk = () => false, busAt = (c) => [c.x, c.y], from = null } = {}) {
  /** Draws people ([{ kind, pose, wx, wy, facing, dist, t, off, team, z, cloth }]), baked if it can, else flat. */
  const people = (ctx, list, t = 0) => {
    if (folk(ctx, list, t)) return;
    for (const p of list) flatPerson(ctx, p.wx, p.wy, p.team, p.z || 0, p.kind === 'footman', p.pose);
  };
  const walker = (gx, gy, dir, seed, o = {}) => ({ kind: 'peasant', pose: 'walk', wx: gx, wy: gy, facing: FACING[dir], dist: walked(gx, gy, dir), off: hash2(seed, 13), team: FOLK[Math.floor(hash2(seed, 3) * FOLK.length)], ...o });
  const along = (c, gx, gy) => { const s = SIGN[wayOf(c)]; return ALONG_X[wayOf(c)] ? (u, v = 0) => [gx + s * u, gy + v] : (u, v = 0) => [gx + v, gy + s * u]; };

  /** A walker (City's car): a peasant on foot, a hammer on the shoulder, lumber or a sack of gold; a lantern after dark. */
  function drawWalker(ctx, c, t) {
    const p = walker(c.x, c.y, c.dir, c.seed, { pose: loadOf(c) });
    people(ctx, [p], t);
    const [px, py] = iso(c.x, c.y, 9);
    lantern(ctx, px + 3, py);
  }
  /**
   * The cart (City's bus): a covered handcart, a peasant between its shafts pulling it empty-handed (its pull pose), resting at its stops; a lantern on
   * a pole after dark.
   */
  function drawCart(ctx, c, t) {
    const [bx, by] = busAt(c);
    const at = along(c, bx, by);
    const moving = !(c.served && c.pause > 0);
    const z = bed(ctx, ...at(-0.12), c.dir, 0.4, 0.28);
    const [w, d] = ALONG_X[c.dir] ? [0.36, 0.26] : [0.26, 0.36], [mx, my] = at(-0.13);
    box(ctx, mx - w / 2, my - d / 2, w, d, 8, faceCols(dim('#e8dcc0')), z); // (its canvas cover)
    shafts(ctx, at, 0.08, 0.38, 0.16); // (past the puller's hips to its hands)
    people(ctx, [walker(...at(0.34), c.dir, 77, { pose: moving ? 'pull' : 'stand' })], t);
    if (night()) { const [px, py] = iso(...at(0.06), 24); lantern(ctx, px, py); }
  }
  /**
   * A supply run (City's lorry): a peasant carrying gold or lumber, or (WAGONS of them) an ox wagon with sacks and
   * barrels, its driver walking at the ox's head, on its far side. At the lumber mill (flat), the lumber run: a peasant with its hammer,
   * who stands while the logs are bundled and leaves with them on its shoulder once half its wait's gone.
   */
  function drawWagon(ctx, c, t) {
    const at = along(c, c.x, c.y);
    const seed = c.seed ?? c.n ?? 0;
    const waiting = c.served && (c.pause ?? 0) > 0;
    if (c.flat) {
      const loaded = c.served && !((c.pause ?? 0) > (c.dwell ?? 4) * 0.5); // (logs once half its wait at the mill's gone)
      people(ctx, [walker(c.x, c.y, c.dir, seed + 3, { pose: loaded ? 'lumber' : waiting ? 'stand' : 'walk' })], t);
      if (night()) { const [px, py] = iso(c.x, c.y, 9); lantern(ctx, px + 3, py); }
      return;
    }
    if (!wagon(c)) {
      people(ctx, [walker(c.x, c.y, c.dir, seed + 3, { pose: hash2(seed, 7) < 0.5 ? 'gold' : 'lumber' })], t);
      if (night()) { const [px, py] = iso(c.x, c.y, 9); lantern(ctx, px + 3, py); }
      return;
    }
    const team = () => { // (its driver, at the ox's head on the far side, over its back; then the ox)
      people(ctx, [walker(...at(0.5, -0.24), c.dir, seed + 3)], t);
      ox(ctx, ...at(0.36), c.dir);
    };
    const load = () => {
      const z = bed(ctx, ...at(-0.2), c.dir, 0.52, 0.3, '#7a5232');
      const [sx, sy] = at(-0.28), [rx, ry] = at(-0.1);
      box(ctx, sx - 0.08, sy - 0.08, 0.16, 0.16, 7, faceCols(dim('#d8c48a')), z); // (sacks)
      if (hash2(seed, 2) < 0.7) box(ctx, rx - 0.06, ry - 0.06, 0.12, 0.12, 9, faceCols(dim('#6b4a2e')), z); // (a barrel)
    };
    if (SIGN[c.dir] > 0) { load(); team(); } else { team(); load(); } // (the farther first: heading S or E, the ox is the nearer)
    if (night()) { const [px, py] = iso(...at(0.04), 22); lantern(ctx, px, py); } // (on a post at the bed's front: the driver's own would be behind the ox)
  }
  /**
   * A responder (c.kind 'fire' for an error, 'police' for one waiting on you): walking in or home (c.way, its way along
   * the lane); at its call (served), off the road and onto the lot to its tower's front (c.pull, 0 to 1), then the
   * repair party hammering at it, a ladder stood against it, and the footman at attention by the door. Returns where
   * it's to be clicked.
   */
  function drawResponder(ctx, c, t = 0) {
    const way = wayOf(c), alongX = ALONG_X[c.dir], at = along(c, c.x, c.y);
    // (its tower's always before the street, toward -y or -x: Town flow's kerbs; the street may be past a neighbour's)
    const toLot = alongX ? 'N' : 'W';
    const road = c.lane ?? (alongX ? c.y : c.x);
    const front = c.gx != null ? city.call.box({ gx: c.gx, gy: c.gy })[alongX ? 3 : 2] : road - 1.5; // (its tower's face toward the street)
    const pull = c.served || c.leaving ? (c.pull ?? 1) : 0; // (off the road onto the lot, 0 to 1: Town flow's walkCall)
    const here = c.served && !c.leaving, there = here && pull >= 1;
    const onto = (u, v) => { const [x, y] = at(u), k = road - v * 0.3 + (front + ONTO[c.kind] + v - road + v * 0.3) * pull; return alongX ? [x, k] : [k, y]; };
    const team = '#2a5cff'; // (the Alliance's blue)
    if (c.kind === 'fire') {
      const party = [[0.28, 0, 0], [0, 0.18, 1], [-0.28, 0, 2]].map(([u, v, i]) => {
        const [gx, gy] = onto(u, v);
        const pose = there ? 'hammer' : i === 2 ? 'carry' : 'walk';
        return { kind: 'peasant', pose, wx: gx, wy: gy, facing: FACING[here ? toLot : way], t, dist: there ? null : here ? (alongX ? -gy : -gx) : walked(gx, gy, way), off: i * 0.31, team };
      });
      people(ctx, party, t);
      if (there) ladder(ctx, ...onto(0.5, -0.1), toLot); // (stood against the tower, beside them)
      const p = party[0], [px, py] = iso(p.wx, p.wy, 9);
      lantern(ctx, px + 3, py);
    } else {
      const [gx, gy] = onto(0, 0);
      const f = { kind: 'footman', pose: there ? 'stand' : 'walk', wx: gx, wy: gy, facing: FACING[there ? OPPOSITE[toLot] : here ? toLot : way], t, dist: there ? null : here ? (alongX ? -gy : -gx) : walked(gx, gy, way), off: 0, team };
      people(ctx, [f], t);
      const [px, py] = iso(gx, gy, 12);
      lantern(ctx, px + 4, py, true);
    }
    const [cx, cy] = iso(c.x, c.y);
    return { id: c.id, x0: cx - 24, y0: cy - 36, x1: cx + 24, y1: cy + 10 };
  }

  const quiet = city.car.quiet, perBusy = city.car.perBusy;
  const fewer = () => 1 - NIGHT_FEWER * Math.max(0, Math.min(1, (darkness() - 0.3) / 0.5));
  return {
    car: { ...city.car, speed: PACE, lit: true, draw: drawWalker,
      get quiet() { return Math.max(1, Math.round(quiet * fewer())); }, // (fewer about after dark: §14.2)
      get perBusy() { return perBusy * fewer(); } },
    lorry: { ...city.lorry, lit: true, draw: drawWagon },
    bus: { ...city.bus, lit: true, draw: drawCart },
    call: { ...city.call, rush: RUSH, lit: true, draw: drawResponder, ...(from ? { from } : {}) },
  };
}
