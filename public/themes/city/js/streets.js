// The ground: the city's grid of streets, the blocks' pavement, the lawns between, the park in the middle round the
// civic square; and out past the suburbs, the country's fields and lanes (country.js says what's where). (The map's
// rim, cut away into the earth: island.js.)
//
// The world puts a block every CELL squares, ten across, with two between: those two are the streets, a lane each, in
// a grid right out to the map's edge, whatever the world laid there (lawn, or its stepped paths from the square to
// each block, which the streets take the place of). The middle cell has no block: it's a park round the civic square,
// with four straight footpaths from the square out to the streets. A block zoned industrial (zones.js) is paved in
// concrete, its works' aprons darker, with yellow lines round them. Out in the country a street goes on as a lane,
// narrower, with no kerbs and grass either side; the fields lie in strips, ploughed or sown or grazed, hedged round.
// A cell zoned industrial (an estate) is concrete hardstanding, its bays marked out in yellow, a chain-link fence
// round it along its streets with a gate in each side. And the river (river.js) down its column of cells, its water
// over the squares it takes, and the streets over it on bridges (bridges.js: their decks are drawn each frame, over
// the boats).
// The ground's shapes are worked out once each time it's laid (paintOf), and filled a colour at a time.
import { iso, hash2 } from '../../../draw.js';
import { DARK, update } from './light.js';
import { dim } from '../../../fieldguide/dim.js';
import { GROUND } from './palette.js';
import { zoneOf, zonesGen } from './zones.js';
import { laneAt, fieldAt, fieldColour, CROPS, worksAt, bayAt } from './country.js';
import { waterAt, drawRiver } from './river.js';

const CELL = 12; // (the world's: a block's corner every twelve squares, its ten squares from four back of that)
const across = (v) => { const m = ((v % CELL) + CELL) % CELL; return m === 6 || m === 7; };
/** Whether square (x, y) is a street: on one of the grid's lines, between the blocks. */
const isStreet = (x, y) => across(x) || across(y);
/** Whether square (x, y) is in the park in the middle (the grid's middle cell, round the civic square). */
const inPark = (x, y) => x >= -4 && x <= 5 && y >= -4 && y <= 5;
/** Whether square (x, y) is one of the park's footpaths: out from the middle of each side of the square. */
const isFootpath = (x, y) => inPark(x, y) && (x === 0 || y === 0) && (Math.abs(x) > 2 || Math.abs(y) > 2);
/** Whether square (x, y) is next to a street (its side on one). */
const byStreet = (x, y) => isStreet(x - 1, y) || isStreet(x + 1, y) || isStreet(x, y - 1) || isStreet(x, y + 1);

const pick = (list, x, y) => list[Math.floor(hash2(x, y) * list.length)];
const PLOT = 10; // (a block's squares a side, from its corner: the world's)
let WORKS_BLOCKS = []; // (the corners of the blocks zoned industrial: backdropKey has them from the world)
/** Whether square (x, y) is on a block zoned industrial. */
const onWorks = (x, y) => WORKS_BLOCKS.some(([ox, oy]) => x >= ox && x < ox + PLOT && y >= oy && y < oy + PLOT);
/** What a square of the world's ground is in the city, and its colour: [kind, colour]. */
function groundOf(t) {
  if ((t.type === 'yard' || t.type === 'deck') && onWorks(t.x, t.y)) return [t.type, pick(t.type === 'deck' ? GROUND.apron : GROUND.concrete, t.x, t.y)];
  if (t.type !== 'grass' && t.type !== 'path') return [t.type, t.color];
  const lawn = t.type === 'grass' ? t.color : pick(GROUND.grass, t.x, t.y);
  if (waterAt(t.x, t.y)) return [isStreet(t.x, t.y) ? 'bridge' : 'water', lawn]; // (the river's: its banks' grass, its water over it)
  if (isStreet(t.x, t.y)) return laneAt(t.x, t.y) ? ['lane', lawn] : ['street', pick(GROUND.path, t.x, t.y)]; // (a lane: its verge's)
  if (isFootpath(t.x, t.y)) return ['footpath', pick(GROUND.plaza, t.x, t.y)];
  if (worksAt(t.x, t.y)) return ['estate', pick(GROUND.concrete, t.x, t.y)];
  const f = fieldAt(t.x, t.y);
  if (f) return [f.yard ? 'farmyard' : 'field', fieldColour(f)];
  return ['lawn', lawn];
}
const SOFT = new Set(['lawn', 'field', 'farmyard', 'lane', 'water']); // (unpaved: what a kerb runs along)
const ROAD = new Set(['street', 'lane', 'bridge']); // (what a street goes on into, with no kerb across it)

const KERB = '#e6e3da';
const LINE = '#f4f2ea';  // (the centre line, dashed)
const APRON = '#f2d16b'; // (round a works' apron, on an industrial block)
const ZEBRA = '#eeebe2'; // (the crossings)
const TARMAC = '#5d5f63'; // (a country lane's)
const HEDGE = ['#3f7434', '#5a9442']; // (a hedge's shade, and its top in the light)
const MESH = '#8d949c'; // (an estate's chain-link fence: its posts and rails, the mesh between them fainter)

/** A thin quad on the ground, [gx0, gy0] to [gx1, gy1] (its sides along x and y), into path p. */
function slab(p, gx0, gy0, gx1, gy1) {
  const pts = [iso(gx0, gy0), iso(gx1, gy0), iso(gx1, gy1), iso(gx0, gy1)];
  p.moveTo(...pts[0]);
  for (let i = 1; i < 4; i++) p.lineTo(...pts[i]);
  p.closePath();
}

/** The markings on a street square: its half of the centre line, or its half of a crossing by the junction. */
function mark(lines, zebras, x, y) {
  const ax = across(x);
  const ay = across(y);
  if (ax && ay) return; // (a junction: none)
  if (ax) { // (a street along y: its lanes side by side in x)
    if (across(y + 1) || across(y - 1)) {
      const [y0, y1] = across(y + 1) ? [y + 0.45, y + 0.95] : [y + 0.05, y + 0.55];
      for (const u of [0.1, 0.42, 0.74]) slab(zebras, x + u, y0, x + u + 0.16, y1);
    } else if (((x % CELL) + CELL) % CELL === 6) slab(lines, x + 0.97, y + 0.2, x + 1.03, y + 0.8);
  } else { // (a street along x)
    if (across(x + 1) || across(x - 1)) {
      const [x0, x1] = across(x + 1) ? [x + 0.45, x + 0.95] : [x + 0.05, x + 0.55];
      for (const u of [0.1, 0.42, 0.74]) slab(zebras, x0, y + u, x1, y + u + 0.16);
    } else if (((y % CELL) + CELL) % CELL === 6) slab(lines, x + 0.2, y + 0.97, x + 0.8, y + 1.03);
  }
}

const lo = (v) => (((v % CELL) + CELL) % CELL === 6 ? 0.3 : 0); // (a lane's edge, in from the street's)
const hi = (v) => (((v % CELL) + CELL) % CELL === 7 ? 0.7 : 1);
/** A country lane's square of tarmac, into path p: the street's square, less a verge on its outer side. */
function laneSlab(p, x, y) {
  const [x0, x1] = across(x) ? [x + lo(x), x + hi(x)] : [x, x + 1];
  const [y0, y1] = across(y) ? [y + lo(y), y + hi(y)] : [y, y + 1];
  slab(p, x0, y0, x1, y1);
}

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];
/**
 * A field's square: its furrows, along its strip (into furrow(colour)'s path), and a hedge along each side where its
 * field ends (into hedge, as lines on the ground): drawn from the square before, between two fields, and in a little
 * from a lane; none on a farmyard's side to a lane (its gate's open to it).
 */
function fieldMarks(t, furrow, hedge) {
  const f = fieldAt(t.x, t.y);
  const c = f.yard ? null : CROPS[f.crop].furrow;
  if (c) {
    for (const k of [0.25, 0.75]) {
      if (f.along === 'x') slab(furrow(c), t.x, t.y + k - 0.035, t.x + 1, t.y + k + 0.035);
      else slab(furrow(c), t.x + k - 0.035, t.y, t.x + k + 0.035, t.y + 1);
    }
  }
  for (const [dx, dy] of SIDES) {
    const n = fieldAt(t.x + dx, t.y + dy);
    if (n ? n.strip === f.strip || dx + dy < 0 : f.yard) continue;
    const e = n ? 0 : 0.12; // (in from a lane)
    const [ax, ay, bx, by] = dx ? [dx < 0 ? t.x + e : t.x + 1 - e, t.y, null, t.y + 1] : [t.x, dy < 0 ? t.y + e : t.y + 1 - e, t.x + 1, null];
    hedge.push([ax, ay, bx ?? ax, by ?? ay]);
  }
}

const lawnU = (v) => (((v % CELL) + CELL) % CELL + 4) % CELL; // (where along its cell's lawn a square is: 0 to 9)
/**
 * An estate's square: its bay's yellow lines (between it and the next along its row, and along its back), into bays;
 * and the fence along each side of it that's on a street (none in the two squares in the middle of a side: its gate),
 * into fence as [x0, y0, x1, y1] runs along the ground.
 */
function estateMarks(t, kinds, bays, fence) {
  const b = bayAt(t.x, t.y);
  if (b) {
    const [x, y] = [t.x, t.y];
    if (b.across === 'y') { // (its row along x: lines across it in y, at each square's sides; its back along x)
      for (const gx of [x, x + 1]) slab(bays, gx - 0.025, y + 0.08, gx + 0.025, y + 0.92);
      const by = b.back === 'lo' ? y + 0.06 : y + 0.94;
      slab(bays, x, by - 0.025, x + 1, by + 0.025);
    } else {
      for (const gy of [y, y + 1]) slab(bays, x + 0.08, gy - 0.025, x + 0.92, gy + 0.025);
      const bx = b.back === 'lo' ? x + 0.06 : x + 0.94;
      slab(bays, bx - 0.025, y, bx + 0.025, y + 1);
    }
  }
  for (const [dx, dy] of SIDES) {
    if (kinds.get(`${t.x + dx},${t.y + dy}`) !== 'street') continue;
    const along = dx ? lawnU(t.y) : lawnU(t.x);
    if (along === 4 || along === 5) continue; // (its gate)
    const e = 0.1;
    fence.push(dx ? [dx < 0 ? t.x + e : t.x + 1 - e, t.y, dx < 0 ? t.x + e : t.x + 1 - e, t.y + 1] : [t.x, dy < 0 ? t.y + e : t.y + 1 - e, t.x + 1, dy < 0 ? t.y + e : t.y + 1 - e]);
  }
}

let PAINT = null; // (the ground's shapes, as paintOf worked them out: kept till it's laid again, or zoned again)
/**
 * The shapes of the ground, tiles (the world's squares, as it laid them), by what's drawn of them: a path for each
 * colour its squares are, the slabs' edges, the streets' markings and kerbs, the lanes' tarmac, the fields' furrows and
 * hedges. Each a path in the map's own coordinates, so a camera moving draws them again as they are.
 */
function paintOf(tiles) {
  const key = `${zonesGen()}|${WORKS_BLOCKS.join(';')}`;
  if (PAINT?.tiles === tiles && PAINT.key === key) return PAINT;
  const ground = new Map(tiles.map((t) => [t, groundOf(t)]));
  const kinds = new Map(tiles.map((t) => [`${t.x},${t.y}`, ground.get(t)[0]]));
  const bag = (m) => (c) => { let p = m.get(c); if (!p) m.set(c, (p = new Path2D())); return p; };
  const fills = new Map();
  const furrows = new Map();
  const P = { tiles, key, fills, furrows, seams: [new Path2D(), new Path2D()], lines: new Path2D(), zebras: new Path2D(), aprons: new Path2D(),
    kerbs: new Path2D(), tarmac: new Path2D(), hedges: [new Path2D(), new Path2D()], bays: new Path2D(), mesh: new Path2D(), posts: new Path2D() };
  const hedge = [];
  const fence = [];
  for (const t of tiles) {
    const [kind, colour] = ground.get(t);
    slab(bag(fills)(colour), t.x, t.y, t.x + 1, t.y + 1);
    if (kind === 'lane') { laneSlab(P.tarmac, t.x, t.y); continue; }
    if (kind === 'water' || kind === 'bridge') continue; // (the river: drawn over its squares, and its bridges each frame)
    if (kind === 'field' || kind === 'farmyard') { fieldMarks(t, bag(furrows), hedge); continue; }
    if (kind === 'lawn') continue;
    const corners = [iso(t.x, t.y), iso(t.x + 1, t.y), iso(t.x + 1, t.y + 1), iso(t.x, t.y + 1)];
    if (kind === 'estate') estateMarks(t, kinds, P.bays, fence);
    if (kind === 'street') mark(P.lines, P.zebras, t.x, t.y);
    else { // (slabs: the pavement's, the plazas', the square's, the park's footpaths)
      if (kind === 'deck' && onWorks(t.x, t.y)) {
        for (const [dx, dy, a, b] of [[-1, 0, 0, 3], [1, 0, 1, 2], [0, -1, 0, 1], [0, 1, 3, 2]]) {
          if (kinds.get(`${t.x + dx},${t.y + dy}`) === 'deck') continue;
          const [ax, ay] = corners[a];
          const [bx, by] = corners[b];
          const [mx, my] = iso(t.x + 0.5, t.y + 0.5);
          const k = 0.12; // (a little in from the edge)
          P.aprons.moveTo(ax + (mx - ax) * k, ay + (my - ay) * k);
          P.aprons.lineTo(bx + (mx - bx) * k, by + (my - by) * k);
        }
      }
      slab(P.seams[kind === 'yard' || kind === 'estate' ? 0 : 1], t.x, t.y, t.x + 1, t.y + 1);
    }
    // a kerb, a pale line, along each side of a street that meets anything else, and of the paving that meets lawn
    const edges = [[-1, 0, 0, 3], [1, 0, 1, 2], [0, -1, 0, 1], [0, 1, 3, 2]];
    for (const [dx, dy, a, b] of edges) {
      const n = kinds.get(`${t.x + dx},${t.y + dy}`);
      if (kind === 'street' ? ROAD.has(n) : n && !SOFT.has(n)) continue;
      P.kerbs.moveTo(corners[a][0], corners[a][1]);
      P.kerbs.lineTo(corners[b][0], corners[b][1]);
    }
  }
  for (const [ax, ay, bx, by] of fence) { // (the mesh, a post at each end and its rails along the top and the foot)
    const q = [iso(ax, ay, 0), iso(bx, by, 0), iso(bx, by, 9), iso(ax, ay, 9)];
    P.mesh.moveTo(...q[0]); for (const p of q.slice(1)) P.mesh.lineTo(...p); P.mesh.closePath();
    for (const [x, y] of [[ax, ay], [bx, by]]) { P.posts.moveTo(...iso(x, y, 0)); P.posts.lineTo(...iso(x, y, 10)); }
    for (const z of [1, 9]) { P.posts.moveTo(...iso(ax, ay, z)); P.posts.lineTo(...iso(bx, by, z)); }
  }
  for (const [ax, ay, bx, by] of hedge) { // (its shade low down, its top in the light over it)
    for (const [p, z] of [[P.hedges[0], 2], [P.hedges[1], 4.5]]) { p.moveTo(...iso(ax, ay, z)); p.lineTo(...iso(bx, by, z)); }
  }
  return (PAINT = P);
}

/**
 * The ground, laid by the city itself (true): each colour its squares are, dimmed for the hour; the river; its
 * markings.
 */
function drawGround(g, tiles, bounds) {
  const P = paintOf(tiles);
  for (const [c, p] of P.fills) { g.fillStyle = dim(c); g.fill(p); }
  drawRiver(g, bounds);
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(0,0,0,0.08)'; // (a yard's slabs' edges, and the rest's)
  g.stroke(P.seams[0]);
  g.strokeStyle = 'rgba(0,0,0,0.14)';
  g.stroke(P.seams[1]);
  for (const [c, p] of P.furrows) { g.fillStyle = dim(c); g.fill(p); }
  g.fillStyle = dim(TARMAC);
  g.fill(P.tarmac);
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = dim(HEDGE[0]);
  g.lineWidth = 7;
  g.stroke(P.hedges[0]);
  g.strokeStyle = dim(HEDGE[1]);
  g.lineWidth = 4;
  g.stroke(P.hedges[1]);
  g.restore();
  g.fillStyle = dim(APRON, 0.6); // (an estate's bays, and its fence)
  g.fill(P.bays);
  g.fillStyle = `rgba(141,148,156,${0.22 * (1 - DARK * 0.4)})`;
  g.fill(P.mesh);
  g.strokeStyle = dim(MESH);
  g.lineWidth = 1.1;
  g.stroke(P.posts);
  g.fillStyle = dim(LINE, 0.6);
  g.fill(P.lines);
  g.fillStyle = dim(ZEBRA, 0.6);
  g.fill(P.zebras);
  g.strokeStyle = dim(APRON, 0.6);
  g.lineWidth = 1.4;
  g.stroke(P.aprons);
  g.strokeStyle = dim(KERB);
  g.lineWidth = 1.8;
  g.stroke(P.kerbs);
  return true;
}

/**
 * What the ground's drawn from: it's kept as one picture till the ground's laid again, the light changes, or a block's
 * zoned again (or moved, zoned industrial). Each frame: which blocks are industrial, for groundOf.
 */
function backdropKey(w) {
  update();
  WORKS_BLOCKS = [...(w.plots?.values?.() || [])].filter((p) => zoneOf(p.key) === 'industry').map((p) => [p.ox, p.oy]);
  return `${w.groundGen}|${Math.round(DARK * 32)}|${zonesGen()}|${WORKS_BLOCKS.join(';')}`;
}

export { CELL, isStreet, inPark, isFootpath, byStreet, onWorks, groundOf, drawGround, backdropKey };
