// The ground under Field guide (PARK.md: The ground): what's laid flat, drawn as City draws its streets. The world
// still lays the ground (world/layout.js: the square, the areas' yards, the paths, the boardwalks under the stalls);
// only the drawing changes. Under Blender renders none of this is used, and the ground is drawn a tile at a time, as
// it always was (grounds.js).
//
// Each square is a flat fill of its colour in the season (the palette's swap: the world lays it), darkened for the
// hour by Field guide's dim(); the paving has hairline seams and a pale kerb where it meets the grass, the
// boardwalks a darker edge. The avenue from the gate and your walkways are paving of their own, laid in the same
// pass, so their kerbs are right where they meet the paths. The lake and the pond are ground too, drawn as City's
// river is: a bank, flat water with a deeper middle, the earth along its far waterline and the light off its near
// one; and so is the swan boats' pool, round, its bank a coping of stones (snowed over in winter) and the coping's
// shadow on the water along its far side. The ground's shapes are worked out once each time any of it's laid (paintOf) and filled a colour at a time;
// the world keeps the picture while the camera's still (backdropKey says what it's drawn from: groundSig).
//
// Then, over it (drawOnGround): the railway line, as City's track is drawn (ballast edged, sleepers, rails with a
// shine); the boards of the crossing; puddles while it's wet. And the rim (drawEdges): Field guide's island cut-away,
// in the park's own earth (the palette's strata) under its turf in the season, the default; or the plain one
// (Options: Rim, ?rim= for a visit).
import { iso, hash2, clamp, rr, SANS } from '../../../draw.js';
import { dim, darkness, warmth } from '../../../fieldguide/dim.js';
import { snow, snowy } from '../../../fieldguide/snow.js';
import { inkOf, lineWidth } from '../../../fieldguide/ink.js';
import { drawRim, mix, ring } from '../../../fieldguide/rim.js';
import { GROUND } from './map.js';
import { sizeOf, HIDE_ITEMS } from './items.js';
import { index, keyTile, pavedSet, walkVersion } from './walkways.js';
import { gateway } from './gate.js';
import { railPoint } from './railway.js';
import { RAIN, PUDDLES } from './rain.js';
import { SEASON, RIMS, SKIES } from './seasons.js';
import { PALETTE, swapIn } from './palette.js';
import { WATER, shoreOf, farSide } from './water.js';

// ---------- the rim: island or plain (Options: Rim) ----------

const RIM_STYLES = ['island', 'plain'];
const FORCED_RIM = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('rim') : null;
let RIM_PREF = 'island';
/** The rim now: ?rim= if the address has one, else the one chosen in Options ('island', the default, or 'plain'). */
const rimStyle = () => (RIM_STYLES.includes(FORCED_RIM) ? FORCED_RIM : RIM_PREF);
/** Options' Rim: 'island' or 'plain' (anything else is let be). */
function setRim(pref) {
  if (RIM_STYLES.includes(pref)) RIM_PREF = pref;
}

// ---------- what's paved ----------

const PAVING = new Set(['path', 'plaza', 'walk', 'avenue']); // (what a kerb runs along, where it meets the grass)
const SOFT = new Set(['grass', 'yard']);
const WALK = ['#d9ccae', '#d3c5a6', '#ddd1b5']; // (your walkways: a pale stone, the square's, a little warmer)
const AVENUE = ['#c08a6a', '#b87f60', '#c79474']; // (the avenue: a warm brick, the park's own)
const KERB = '#eee6d2';
const DECK_EDGE = '#8c7350'; // (a boardwalk's edge: its planks' ends, in shade)
const BED = '#cbb48a'; // (the sand under paving, cut through at the rim)
const COPING = '#c9bfad'; // (a pool's edge: pale stones, as the square's)
const STONES = 16; // (round it)

/** The avenue's squares, as gate.js lays it, not where the park's paths are already: a set of 'x,y'. */
function avenueSquares() {
  const G = gateway();
  if (!G) return new Set();
  return new Set(G.squares.map(([x, y]) => `${x},${y}`).filter((k) => { const t = GROUND?.get(k); return t !== 'path' && t !== 'plaza'; }));
}

/**
 * What lies at square (x, y) as the ground's drawn: the world's type for it ('grass', 'yard', 'deck', 'path',
 * 'plaza'), or the avenue's ('avenue') or a walkway's ('walk') over it, given the walkways' squares (walks: keys) and
 * the avenue's (avenue).
 */
function laidAt(t, walks, avenue) {
  const k = `${t.x},${t.y}`;
  if (avenue.has(k)) return 'avenue';
  if (walks.has(k)) return 'walk';
  return t.type;
}

/** What's laid over the ground now, as a key: the walkways (unless hidden), the avenue, the water. */
const laidKey = () => `${HIDE_ITEMS ? '' : walkVersion()}|${gateway()?.sig || ''}|${waterSig()}`;
/** What of yours is water, laid with the ground (none while what you've built is hidden): [it]. */
const waters = () => (HIDE_ITEMS ? [] : index().others.map(([, it]) => it).filter((it) => WATER[it.kind]));
/** The water's signature, for the backdrop's key: drawn again when a lake or a pond is put down, moved or taken up. */
const waterSig = () => waters().map((it) => `${it.kind}@${it.at}`).join(';');

// ---------- the ground's shapes ----------

/** A square on the ground, [x0, y0] to [x1, y1] (its sides along x and y), into path p. */
function slab(p, x0, y0, x1, y1) {
  const pts = [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)];
  p.moveTo(...pts[0]);
  for (let i = 1; i < 4; i++) p.lineTo(...pts[i]);
  p.closePath();
}
/** A ring of map points ([x, y, ...]), closed, into path p. */
function ringInto(p, pts) {
  pts.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](...iso(x, y)));
  p.closePath();
}
/** An open run of map points along a shore, into path p (only those keep says: a run broken where it doesn't). */
function runInto(p, pts, keep) {
  let on = false;
  for (let i = 0; i <= pts.length; i++) {
    const q = pts[i % pts.length];
    if (!keep(q[2])) { on = false; continue; }
    if (on) p.lineTo(...iso(q[0], q[1]));
    else { p.moveTo(...iso(q[0], q[1])); on = true; }
  }
}

const pick = (list, x, y) => list[Math.floor(hash2(x * 3 + 1, y * 5 + 2) * list.length) % list.length];
const EDGES = [[-1, 0, 0, 3], [1, 0, 1, 2], [0, -1, 0, 1], [0, 1, 3, 2]]; // (a step out, and the corners of that side)

let PAINT = null; // (the ground's shapes, as paintOf worked them out: kept till it's laid again, or what's on it changes)
/**
 * The shapes of the ground, tiles (the world's squares, as it laid them), by what's drawn of them: a path for each
 * colour its squares are, the paving's seams, the kerbs, the boardwalks' edges, and the water. Each a path in the
 * map's own coordinates, so a camera moving draws them again as they are.
 */
function paintOf(tiles) {
  const key = laidKey();
  if (PAINT?.tiles === tiles && PAINT.key === key) return PAINT;
  const walks = new Set(HIDE_ITEMS ? [] : [...index().walks.keys()].map((k) => keyTile(k).join(',')));
  const avenue = avenueSquares();
  const kinds = new Map(tiles.map((t) => [`${t.x},${t.y}`, laidAt(t, walks, avenue)]));
  const bag = (m) => (c) => { let p = m.get(c); if (!p) m.set(c, (p = new Path2D())); return p; };
  const fills = new Map();
  const colours = new Map(); // (each square's colour as it's drawn: the season's, for the rim's cut)
  const P = { tiles, key, kinds, colours, fills, seams: new Path2D(), joints: new Path2D(), kerbs: new Path2D(), decks: new Path2D(), water: [] };
  for (const t of tiles) {
    const kind = kinds.get(`${t.x},${t.y}`);
    const colour = kind === 'walk' ? pick(WALK, t.x, t.y) : kind === 'avenue' ? pick(AVENUE, t.x, t.y) : t.color;
    colours.set(`${t.x},${t.y}`, colour);
    slab(bag(fills)(colour), t.x, t.y, t.x + 1, t.y + 1);
    if (SOFT.has(kind)) continue;
    const corners = [iso(t.x, t.y), iso(t.x + 1, t.y), iso(t.x + 1, t.y + 1), iso(t.x, t.y + 1)];
    if (kind === 'deck') { // (a boardwalk: its planks across it, its ends where it meets the grass)
      for (const u of [1 / 3, 2 / 3]) { P.joints.moveTo(...iso(t.x + u, t.y)); P.joints.lineTo(...iso(t.x + u, t.y + 1)); }
    } else if (kind === 'walk') { // (four slabs to a square)
      for (const [p, q] of [[iso(t.x + 0.5, t.y), iso(t.x + 0.5, t.y + 1)], [iso(t.x, t.y + 0.5), iso(t.x + 1, t.y + 0.5)]]) { P.joints.moveTo(...p); P.joints.lineTo(...q); }
    } else if (kind === 'avenue') { // (bricks in courses across it)
      for (const u of [1 / 3, 2 / 3]) { P.joints.moveTo(...iso(t.x, t.y + u)); P.joints.lineTo(...iso(t.x + 1, t.y + u)); }
    }
    slab(P.seams, t.x, t.y, t.x + 1, t.y + 1);
    for (const [dx, dy, a, b] of EDGES) {
      const n = kinds.get(`${t.x + dx},${t.y + dy}`);
      if (!n || !SOFT.has(n)) continue;
      const into = kind === 'deck' ? P.decks : P.kerbs;
      into.moveTo(...corners[a]);
      into.lineTo(...corners[b]);
    }
  }
  for (const it of waters()) {
    const n = sizeOf(it.kind);
    const shore = shoreOf(it.kind, it.at, n);
    const pool = !!WATER[it.kind].pool;
    const W = { pool, bank: new Path2D(), water: new Path2D(), deep: new Path2D(), mud: new Path2D(), edge: new Path2D(), stones: new Path2D() };
    const bank = shoreOf(it.kind, it.at, n, { k: pool ? 0.14 : 0.16 });
    ringInto(W.bank, bank);
    ringInto(W.water, shore);
    ringInto(W.deep, shoreOf(it.kind, it.at, n, { scale: pool ? 0.62 : 0.55 }));
    if (pool) { // (the coping's joints, a stone's width apart)
      const step = shore.length / STONES;
      for (let i = 0; i < shore.length; i += step) {
        const [a, b] = [shore[Math.floor(i)], bank[Math.floor(i)]];
        W.stones.moveTo(...iso(a[0], a[1]));
        W.stones.lineTo(...iso(b[0], b[1]));
      }
    }
    runInto(W.mud, shoreOf(it.kind, it.at, n, { k: pool ? -0.05 : 0.03 }), farSide); // (a pool's: on the water, its shadow)
    runInto(W.edge, shoreOf(it.kind, it.at, n, { k: -0.03 }), (a) => !farSide(a));
    P.water.push(W);
  }
  return (PAINT = P);
}

/**
 * The water's colours, in the season: the palette's, its bank the season's grass (or the snow, in winter); a pool's,
 * its coping's stone (snowed over too) and the coping's shadow where a shore has its earth.
 */
function waterLook(pool = false) {
  const grass = swapIn(SEASON).grass?.[0] || PALETTE.ground.grass[0];
  if (pool) return { ...PALETTE.water, bank: snow() || COPING, mud: mix(PALETTE.water.deep, '#1c2a34', 0.4) };
  const bank = snow() || mix(grass, '#3a2a20', 0.22);
  return { ...PALETTE.water, bank, lip: snow() ? mix(snow(), '#7d8ea0', 0.2) : mix(grass, '#fff6e0', 0.12) };
}

/**
 * The ground under Field guide, for the world's drawGround: each colour its squares are, dimmed for the hour; the
 * seams, the kerbs and the boardwalks' edges; the water. False under Blender renders: the world lays it a tile at a
 * time, as ever.
 */
function drawGround(g, tiles, fieldGuide) {
  if (!fieldGuide || !tiles?.length) return false;
  const P = paintOf(tiles);
  for (const [c, p] of P.fills) { g.fillStyle = dim(c); g.fill(p); }
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(60,40,20,0.13)'; // (the slabs' edges, the planks', the bricks')
  g.stroke(P.seams);
  g.strokeStyle = 'rgba(60,40,20,0.1)';
  g.stroke(P.joints);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = dim(DECK_EDGE);
  g.lineWidth = 1.6;
  g.stroke(P.decks);
  g.strokeStyle = dim(KERB);
  g.lineWidth = 1.8;
  g.stroke(P.kerbs);
  if (P.water.length) {
    const LOOK = [waterLook(), waterLook(true)];
    for (const W of P.water) {
      const C = LOOK[W.pool ? 1 : 0];
      g.fillStyle = dim(C.bank);
      g.fill(W.bank);
      g.fillStyle = dim(C.water);
      g.fill(W.water);
      g.fillStyle = dim(C.deep);
      g.fill(W.deep);
      g.lineWidth = W.pool ? 3 : 1.2;
      g.strokeStyle = dim(C.mud);
      g.stroke(W.mud);
      g.lineWidth = 1;
      g.strokeStyle = dim(C.edge, 0.8);
      g.stroke(W.edge);
      g.lineWidth = lineWidth(0.8);
      g.strokeStyle = inkOf(dim(C.bank));
      g.stroke(W.bank);
      if (W.pool) {
        g.lineWidth = lineWidth(0.6);
        g.stroke(W.stones);
        g.stroke(W.water); // (the coping's inner edge, inked as its outer)
      }
    }
  }
  g.restore();
  return true;
}

// ---------- over it: the railway, the crossing, the puddles ----------

const BALLAST = '#aaa395';
const BALLAST_EDGE = '#8c8578';
const SLEEPER = '#7c5c41';
const STEEL = '#4f565f';
const SHINE = '#cdd2d9';
const BOARDS = '#8a6a44';
const GAUGE = 0.16; // (each rail, out from the middle of the way)

/** The line's shapes, worked out once for each laying of it (kept on it): its ballast, sleepers and rails. */
function railPaint(rail) {
  if (rail.fieldGuide) return rail.fieldGuide;
  const step = 0.25;
  const n = Math.ceil(rail.length / step);
  const pts = Array.from({ length: n + 1 }, (_, i) => railPoint(rail, i * step));
  const at = (p, off) => iso(p.x - Math.sin(p.h) * off, p.y + Math.cos(p.h) * off);
  const R = { ballast: new Path2D(), sleepers: new Path2D(), rails: new Path2D() };
  const side = (off) => pts.map((p) => at(p, off));
  const [a, b] = [side(0.4), side(-0.4)];
  a.forEach((q, i) => R.ballast[i ? 'lineTo' : 'moveTo'](...q));
  R.ballast.closePath(); // (a loop: its outer edge, then its inner)
  b.forEach((q, i) => R.ballast[i ? 'lineTo' : 'moveTo'](...q));
  R.ballast.closePath();
  for (let i = 0; i < n; i += 2) { // (a sleeper every half square)
    const p = pts[i];
    const q = { x: p.x + Math.cos(p.h) * 0.09, y: p.y + Math.sin(p.h) * 0.09, h: p.h };
    const quad = [at(p, 0.29), at(q, 0.29), at(q, -0.29), at(p, -0.29)];
    quad.forEach((v, j) => R.sleepers[j ? 'lineTo' : 'moveTo'](...v));
    R.sleepers.closePath();
  }
  for (const off of [GAUGE, -GAUGE]) side(off).forEach((q, i) => R.rails[i ? 'lineTo' : 'moveTo'](...q));
  return (rail.fieldGuide = R);
}

/** The line, laid on the ground: its ballast, edged; its sleepers; its two rails, steel with a shine along them. */
function drawLine(g, rail) {
  const R = railPaint(rail);
  g.save();
  g.fillStyle = dim(snow() ? mix(BALLAST, snow(), 0.55) : BALLAST);
  g.fill(R.ballast, 'evenodd');
  g.strokeStyle = dim(BALLAST_EDGE);
  g.lineWidth = lineWidth(0.8);
  g.stroke(R.ballast);
  g.fillStyle = dim(SLEEPER);
  g.fill(R.sleepers);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = dim(STEEL);
  g.lineWidth = 1.7;
  g.stroke(R.rails);
  g.strokeStyle = dim(SHINE, 0.8);
  g.lineWidth = 0.6;
  g.stroke(R.rails);
  g.restore();
}

/** Where the avenue crosses the line: boards across it, between the rails and either side, each outlined. */
function drawBoards(g, G, rail) {
  if (!G?.cross || !rail) return;
  const [x] = G.cross;
  const y1 = rail.y1;
  const fill = dim(BOARDS);
  g.save();
  g.lineWidth = lineWidth(0.8);
  g.strokeStyle = inkOf(fill);
  g.fillStyle = fill;
  for (const [a, b] of [[-0.42, -0.21], [-0.13, 0.13], [0.21, 0.42]]) {
    const p = new Path2D();
    slab(p, x + 0.04, y1 + a, x + 0.96, y1 + b);
    g.fill(p);
    g.stroke(p);
  }
  g.restore();
}

/** Puddles on the paving (some squares of it, by where they are), while it's wet: flat, the sky in them, dimmed. */
function drawPuddles(g, visible) {
  const water = dim('#5d7189');
  const sky = dim('#c6d4e8', 0.8);
  g.save();
  for (const k of pavedSet()) {
    const [x, y] = keyTile(k);
    if (hash2(x * 3 + 1, y * 5 + 2) > 0.14) continue;
    const u = hash2(x, y * 7 + 3);
    const [px, py] = iso(x + 0.3 + u * 0.4, y + 0.3 + hash2(y, x * 11) * 0.4);
    if (!visible(px, py)) continue;
    const w = 7 + u * 9;
    g.globalAlpha = 0.7;
    g.fillStyle = water;
    g.beginPath();
    g.ellipse(px, py, w, w * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 0.5;
    g.fillStyle = sky;
    g.beginPath();
    g.ellipse(px - w * 0.2, py - w * 0.08, w * 0.45, w * 0.13, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** What's laid on the ground over it under Field guide: the puddles while it's wet, the line, the crossing's boards. */
function drawOverGround(g, rail, visible = () => true) {
  if (RAIN > PUDDLES) drawPuddles(g, visible);
  if (HIDE_ITEMS || !rail) return;
  drawLine(g, rail);
  drawBoards(g, gateway(), rail);
}

// ---------- the sky, darkening itself ----------

/** The sky's top and its horizon now, under Field guide: the season's by day, toward dusk's and night's as it's dark. */
function skyNow() {
  const day = SKIES[SEASON] || SKIES.summer;
  const d = darkness();
  const dusk = Math.min(1, warmth() / PALETTE.duskReach);
  return [0, 1].map((i) => mix(mix(day[i], PALETTE.sky.night[i], d), PALETTE.sky.dusk[i], dusk * 0.85));
}

// ---------- the rim ----------

/** What's paved at square (x, y), for the rim's cut: its colour as the ground has it (in the season), or null. */
function pavedAt(x, y) {
  const k = `${x},${y}`;
  return PAVING.has(PAINT?.kinds.get(k)) ? PAINT.colours.get(k) : null;
}

/**
 * What runs off the park's edge at square u of face f, cut through: paving on its sand (the paths', the avenue's,
 * yours); and the gate's way in, the avenue's brick on its sand with the park's water main and a drain under it.
 */
function cut(f, u, depth) {
  const [x, y] = f.sq(u);
  const G = gateway();
  if (G && f.light === 1 && y === G.at[1] && x === G.at[0]) return { beds: [[AVENUE[0], 0, 3], [BED, 3, depth(1, u)]], off: true, end: true };
  const c = pavedAt(x, y);
  return c ? { beds: [[c, 0, 3], [BED, 3, depth(1, u)]], off: true } : null;
}
/** Under the gate's way in: the water main, and a clay drain. */
function under(rings, f, u) {
  rings.add('#8a96a0', true, (p) => ring(p, f, u + 0.62, 24, 5.5));
  rings.add('#3d7fc4', false, (p) => ring(p, f, u + 0.62, 24, 4.2));
  rings.add('#b9774a', true, (p) => ring(p, f, u + 0.3, 33, 6.5));
  rings.add('#4b3a2c', false, (p) => ring(p, f, u + 0.3, 33, 4.6));
}

/** The park's sheet for Field guide's rim: its turf in the season (the snow in winter), over its own earth. */
function rimSheet(season = SEASON) {
  const [shade, light] = RIMS[season] || RIMS.summer;
  const turf = snow() || light;
  return { layers: [{ c: turf, deep: 5, wander: 0 }, ...PALETTE.strata], turfEdge: mix(snow() ? '#9fb0bf' : shade, '#1e2a14', 0.3), cut, under };
}

/** The rim under Field guide: the island's cut-away (rimStyle 'island'), or false for the plain one. */
function drawIsland(ctx, right, left) {
  if (rimStyle() !== 'island') return false;
  drawRim(ctx, right, left, rimSheet());
  return true;
}

// ---------- the area's sign ----------

const SIGN = { board: '#7a5a3c', post: '#5a3f2a', label: '#f6ead2', time: '#f0c879' };
/**
 * An area's sign under Field guide, by its yard's front corner, where Blender renders' board stands (grounds.js
 * boardSign: no wider than 280, 44 high): a board on two posts, outlined in a shade of each, dimmed for the hour (its
 * lettering less, to be read), snow along its top in winter. Its box on the screen.
 */
function drawAreaSign(ctx, p, { label, time }) {
  const [x, y] = iso(p.ox + 2.6, p.oy + 4.75);
  ctx.font = `700 12px ${SANS}`;
  const lw = ctx.measureText(label).width;
  ctx.font = `600 11px ${SANS}`;
  const tw = time ? ctx.measureText(time).width : 0;
  const w = clamp(lw + tw + 20, 60, 280);
  const post = dim(SIGN.post);
  ctx.lineWidth = lineWidth();
  ctx.strokeStyle = inkOf(post);
  ctx.fillStyle = post;
  for (const px of [x - w / 2 + 8, x + w / 2 - 11]) { ctx.fillRect(px, y - 24, 3, 24); ctx.strokeRect(px, y - 24, 3, 24); }
  const board = dim(SIGN.board);
  rr(ctx, x - w / 2, y - 42, w, 21, 4, board);
  ctx.strokeStyle = inkOf(board);
  ctx.lineWidth = lineWidth(1.3);
  ctx.stroke();
  snowy(ctx, [[x - w / 2 + 2, y - 42], [x + w / 2 - 2, y - 42], [x + w / 2 - 4, y - 44.5], [x - w / 2 + 4, y - 44.5]]);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tx = x - (lw + tw) / 2;
  ctx.font = `700 12px ${SANS}`;
  ctx.fillStyle = dim(SIGN.label, 0.4);
  ctx.fillText(label, tx, y - 31);
  if (time) {
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = dim(SIGN.time, 0.4);
    ctx.fillText(time, tx + lw, y - 30.5);
  }
  ctx.textAlign = 'start';
  return { x0: x - w / 2, y0: y - 46, x1: x + w / 2, y1: y - 20 };
}

/** The ground's shapes as last worked out (the tests look). */
const paint = () => PAINT;

export { RIM_STYLES, rimStyle, setRim, PAVING, laidAt, laidKey, waters, waterSig, paintOf, paint, drawGround,
  drawOverGround, drawLine, skyNow, rimSheet, cut, drawIsland, drawAreaSign };
