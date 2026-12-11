// Human's Buildings row (docs/specs/warcraft-town.md §7): the ten pieces standing in for City's Buildings (and
// the church, Human's own), everything about them but their solids, so they can be worked out, tested and drawn as
// stand-ins without three.js. Their solids are buildings.js's (from the prototype's ?view=pieces models), baked through
// the shared bake cache and laid on the map; what moves is drawn here, live, over the bake. A first representation,
// to be tweaked.
//
// Each takes its City pair's squares, price and behaviour (Town flow's counterparts):
//   waystone, for the bus stop (1 square, 10 gold): a standing stone with a rune, a signpost; the cart stops here;
//   market stall, for the corner shop (1, 40): a striped awning over a counter of apples, cabbages and loaves;
//   tavern, for the café (1, 50): stone below, a jettied half-timbered storey, thatch; its regulars stand at its door,
//     one for each agent at work (City's café's), and its chimney smokes;
//   village green, for the pocket park (2, 60): a maypole, its ribbons wound round as they turn, trees and benches;
//   Altar of Kings, for the fountain plaza (2, 80): a stepped dais, four columns, a crown on its cushion, a king's
//     statue behind, braziers burning either side, its glow rising and falling;
//   stone footbridge, for the footbridge (100, 1×4), over the river only (one over a street is kept, not drawn): one
//     stone arch, parapets, a lantern at each end;
//   signal beacon, for the radio mast (1, 120): a fire brazier on a tall stone post, always burning;
//   barracks, for the station (2, 150): stone and timber under a blue roof, a round corner tower, a training yard;
//     the cart stops here (the footmen setting out from it are the responders');
//   tournament lists, for the stadium (3, 300): the tilt, two stands under striped canopies, pavilions; the crowd
//     cheers when an agent finishes (City's stadium's cheer);
//   church, Human's own (2×2, 110): nave, tower and spire; one candle lit in its windows for each agent at work.
// Every light (the beacon's fire, the braziers, lanterns, windows, candles) goes over the night (overNight), as the
// night's one multiply over the whole map (§11.1).
import { iso, hash, glow, castShadow, faceCols, ellipse } from '../../../draw.js';
import { inkPoly, stroke, box } from '../../../fieldguide/ink.js';
import { dim, darkness, overNight } from '../../../fieldguide/dim.js';
import { remapped, lightOf } from './palettes.js';

/**
 * The pieces: own kind -> { city (its City pair) or own (Human's own: its rules), title, n (squares a side), turns (it
 * faces its street: the bake's turn), length (the footbridge's squares along it) }.
 */
export const BUILDINGS = Object.freeze({
  waystone: Object.freeze({ city: 'busstop', title: 'Waystone', n: 1, turns: true }),
  stall: Object.freeze({ city: 'shop', title: 'Market stall', n: 1, turns: true }),
  tavern: Object.freeze({ city: 'cafe', title: 'Tavern', n: 1, turns: true }),
  green: Object.freeze({ city: 'pocket', title: 'Village green', n: 2 }),
  altar: Object.freeze({ city: 'fountain', title: 'Altar of Kings', n: 2 }),
  footbridge: Object.freeze({ city: 'bridge', title: 'Stone footbridge', n: 1, length: 4 }),
  beacon: Object.freeze({ city: 'mast', title: 'Signal beacon', n: 1 }),
  church: Object.freeze({ own: Object.freeze({ price: 110, size: 2, turns: true }), title: 'Church', n: 2, turns: true }),
  barracks: Object.freeze({ city: 'station', title: 'Barracks', n: 2, turns: true }),
  lists: Object.freeze({ city: 'stadium', title: 'Tournament lists', n: 3 }),
});

/** The Alliance's blue: the pieces' cloth, roofs and runes with no castle to take a colour from (a piece takes its nearest castle's: §7). */
export const ALLIANCE = '#2a5cff';

/** Their colours (the castle's stone and timber, and the pieces' own). */
export const COLOURS = Object.freeze({
  stone: '#e7e4dd', plinth: '#bdb8ad', course: '#d8d4cb', darkstone: '#9b968c', plaster: '#efe9da', beam: '#8b5a36', timber: '#b58450',
  thatch: '#d6b25e', shingle: '#a8a294', oak: '#7a5233', iron: '#4a4e57', steel: '#c6ccd4', gold: '#e6b53e', team: ALLIANCE,
  white: '#f4f1ea', door: '#5a3d27', slit: '#2c2826', plank: '#c08a52', plankd: '#9a6a3c', straw: '#cfa646', hay: '#e6c35c',
  charcoal: '#3a3533', grass: '#7cbf45', leaf: '#5f9f3c', leafl: '#79b84a', sand: '#e2cf9c', apple: '#d8412f', cabbage: '#8cc25a',
  bread: '#d9a25a', flower1: '#f2d24b', flower2: '#e55bb0', barrel: '#9a6a3c', chim: '#8f8a80',
});
/** Their colours under palette (A, B or C: §11): the stone, timber, plaster, beams, shingle and thatch remapped. */
export const coloursIn = (palette = 'A') => remapped(COLOURS, palette);

/** The bake's square for each (B: its half-size in map pixels; cy: how far up its middle is). */
export const SQUARES = Object.freeze({
  waystone: { B: 50, cy: -14 }, stall: { B: 50, cy: -12 }, tavern: { B: 58, cy: -24 }, beacon: { B: 60, cy: -40 },
  green: { B: 86, cy: -24 }, altar: { B: 86, cy: -20 }, barracks: { B: 88, cy: -28 }, church: { B: 112, cy: -64 },
  lists: { B: 108, cy: -20 }, footbridge: { B: 90, cy: -10 },
});
/** How tall each stands (map pixels to its top: its hit box, its shadow). */
export const APEX = Object.freeze({ waystone: 46, stall: 40, tavern: 62, green: 84, altar: 60, footbridge: 26, beacon: 96, barracks: 86, lists: 46, church: 162 });

/** A side (0–3: +y, +x, -y, -x, City's) as the turn of a model built facing +y. */
export const psiOf = (side) => -((((side ?? 0) % 4) + 4) % 4) * (Math.PI / 2);
/** A point (u, v) in a model facing +y, turned to side: squares from its middle. */
export function turned(u, v, side) {
  const a = psiOf(side), c = Math.cos(a), s = Math.sin(a);
  return [u * c - v * s, u * s + v * c];
}
/** The squares it takes, [along x, along y]: n by n; the footbridge 4 along the way it runs (side 1: along x). */
export const footOf = (kind, side = 0) => { const P = BUILDINGS[kind], n = P?.n || 1; return !P?.length ? [n, n] : side % 2 === 1 ? [P.length, n] : [n, P.length]; };
/** How its bake's turned: the way it faces (one that turns), the way it runs (the footbridge: 0 or 1), else 0. */
export const facingOf = (kind, side = 0) => { const s = (((side ?? 0) % 4) + 4) % 4; return BUILDINGS[kind]?.turns ? s : BUILDINGS[kind]?.length ? s % 2 : 0; };
/** Its look's name: one each (what it shows that changes is drawn live, over it); its turn is the bake's, not in the name. */
export const lookName = (kind) => kind;

/**
 * Its massing, as a few boxes (squares across from its middle, pixels up, back to front), built facing +y and turned
 * to side: the bake's flat silhouette while a look bakes, and the stand-in with no WebGL. material: a COLOURS name.
 */
export function massOf(kind, { side = 0 } = {}) {
  const f = facingOf(kind, side);
  const r = (x, y, w, d, h, material, z = 0) => {
    const [p, q] = turned(x + w / 2, y + d / 2, f), sw = f % 2 ? d : w, sd = f % 2 ? w : d;
    return { x: p - sw / 2, y: q - sd / 2, w: sw, d: sd, z, h, material };
  };
  switch (kind) {
    case 'waystone': return [r(-0.34, -0.34, 0.68, 0.68, 2, 'plinth'), r(-0.12, -0.17, 0.26, 0.24, 38, 'stone', 2), r(-0.27, 0.2, 0.05, 0.05, 44, 'oak')];
    case 'stall': return [r(-0.38, -0.36, 0.76, 0.72, 14, 'plank'), r(-0.4, -0.4, 0.8, 0.86, 3, 'team', 30)];
    case 'tavern': return [r(-0.36, -0.34, 0.72, 0.62, 16, 'stone'), r(-0.4, -0.38, 0.8, 0.7, 20, 'plaster', 16), r(-0.46, -0.44, 0.92, 0.82, 18, 'thatch', 36)];
    case 'green': return [r(-0.96, -0.96, 1.92, 1.92, 1, 'grass'), r(-0.04, -0.04, 0.08, 0.08, 82, 'white', 1), r(-0.75, -0.75, 0.3, 0.3, 40, 'leaf')];
    case 'altar': return [r(-0.9, -0.9, 1.8, 1.8, 12, 'stone'), r(-0.5, -0.5, 1, 1, 46, 'white', 12), r(-0.14, -0.86, 0.28, 0.22, 36, 'white', 12)];
    case 'footbridge': return [r(-0.36, -2, 0.72, 4, 18, 'stone')];
    case 'beacon': return [r(-0.28, -0.28, 0.56, 0.56, 4, 'plinth'), r(-0.18, -0.18, 0.36, 0.36, 70, 'stone', 4), r(-0.2, -0.2, 0.4, 0.4, 12, 'iron', 74)];
    case 'barracks': return [r(-0.8, -0.6, 1.5, 1, 36, 'stone'), r(-0.88, -0.68, 1.66, 1.16, 22, 'team', 36), r(0.48, -0.82, 0.44, 0.44, 56, 'stone')];
    case 'lists': return [r(-1.45, -1.45, 2.9, 2.9, 1, 'sand'), r(-1, -1.37, 2, 0.42, 14, 'plankd'), r(-1, 0.95, 2, 0.42, 14, 'plankd'), r(-1.15, -0.03, 2.3, 0.06, 9, 'plank')];
    case 'church': return [r(-0.42, -0.95, 0.84, 1.3, 40, 'stone'), r(-0.46, -0.99, 0.92, 1.34, 30, 'team', 40), r(-0.28, 0.35, 0.56, 0.56, 74, 'stone'), r(-0.2, 0.43, 0.4, 0.4, 76, 'team', 74)];
    default: return [];
  }
}
/** The stand-in with no WebGL: its massing, flat, inked, at (cx, cy) on the map. */
export function drawMass(ctx, cx, cy, mass, palette = 'A', team = ALLIANCE) {
  const C = { ...coloursIn(palette), team };
  for (const m of mass) box(ctx, cx + m.x, cy + m.y, m.w, m.d, m.h, faceCols(dim(C[m.material] || C.stone)), m.z);
}
/** Its shadow on the ground, faint at night (cx, cy: its middle; side: the footbridge's way). */
export function drawShadow(ctx, kind, cx, cy, side = 0) {
  const [w, d] = footOf(kind, side), k = kind === 'beacon' || kind === 'waystone' ? 0.5 : 0.82;
  castShadow(ctx, cx - (w * k) / 2, cy - (d * k) / 2, w * k, d * k, Math.min(60, APEX[kind] * 0.45), 0.22 * (1 - darkness() * 0.75));
}

// ---------- what moves, live over the bake ----------

/** A flame (inked: its ink a darker shade of itself, never black) rising from (x, y) on the screen, k its size. */
function flame(ctx, x, y, k, t, seed) {
  const f = Math.sin(t * 11 + seed) * 0.5 + Math.sin(t * 7.3 + seed * 2) * 0.5, h = (9 + f * 2.2) * k, w = 4.2 * k, lean = Math.sin(t * 5 + seed) * 1.4 * k;
  const tongue = (s, c, ink) => inkPoly(ctx, [[x - w * s, y], [x - w * 0.6 * s, y - h * 0.45 * s], [x + lean * s, y - h * s], [x + w * 0.6 * s, y - h * 0.4 * s], [x + w * s, y]], c, ink, 0.7);
  tongue(1, '#ff8a2a', '#c4561a');
  tongue(0.6, '#ffd35a', '#e0a030');
}
/** A chimney's smoke rising from (x, y) on the screen. */
function smoke(ctx, x, y, t, k = 1) {
  const a = ctx.globalAlpha, c = dim('#cfcac2');
  for (let i = 0; i < 4; i++) {
    const q = (t * 0.4 + i / 4) % 1;
    ctx.globalAlpha = a * 0.5 * k * (1 - q);
    ctx.beginPath(); ctx.arc(x + Math.sin(q * 5) * 3 + q * 8, y - q * 26, 2 + q * 5, 0, 7); ctx.fillStyle = c; ctx.fill();
  }
  ctx.globalAlpha = a;
}
/** A pennant on a short staff at (x, y) on the screen, stirring. */
function pennant(ctx, x, y, colour, t, seed, h = 10) {
  const w = Math.sin(t * 5 + seed) * 1.6;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); stroke(ctx, dim('#6b4a2e'), 1.1);
  inkPoly(ctx, [[x, y - h], [x + 13, y - h + 2 + w], [x, y - h + 5]], dim(colour), dim(colour), 0.7);
}
/** A lantern's light at map point (gx, gy, z), over the night (only once it's dusk). */
function lantern(ctx, gx, gy, z, palette, dark, r = 16) {
  if (dark < 0.25) return;
  const [x, y] = iso(gx, gy, z);
  overNight(ctx, (c) => { glow(c, x, y, r, lightOf(palette, 0.6 * dark)); ellipse(c, x, y, 1.3, 1.6, lightOf(palette, Math.min(1, dark * 1.4))); });
}

/** The maypole's ribbons' colours. */
export const RIBBONS = Object.freeze(['#e01f1f', '#f2d24b', ALLIANCE, '#ffffff', '#1ce6b9', '#e55bb0']);
/**
 * The church's windows a candle may be lit in, as built facing +y: [u, v, z, nu, nv] (squares from its middle, pixels
 * up, and the way its face looks), the nave's lancets both sides and its back wall's, then the tower's.
 */
export const WINDOWS = Object.freeze([
  ...[0, 1, 2, 3].flatMap((i) => [[0.43, -0.64 + i * 0.36, 20, 1, 0], [-0.43, -0.64 + i * 0.36, 20, -1, 0]]),
  [-0.18, -0.96, 21, 0, -1], [0.18, -0.96, 21, 0, -1],
  [-0.17, 0.92, 43, 0, 1], [0.17, 0.92, 43, 0, 1], [0, 0.92, 55, 0, 1], [0.29, 0.63, 55, 1, 0], [-0.29, 0.63, 55, -1, 0],
].map(Object.freeze));
/** The windows seen from where the map's viewed (those facing +x or +y, turned to side), in the order they're lit. */
export function windowsSeen(side = 0) {
  return WINDOWS.map(([u, v, z, nu, nv]) => { const [p, q] = turned(u, v, side), [a, b] = turned(nu, nv, side); return { at: [p, q, z], seen: a + b > 0.5 }; })
    .filter((w) => w.seen).map((w) => w.at);
}
/** The candles lit for work agents at work: one each, as many as its windows seen show. */
export const candlesOf = (work, side = 0) => Math.max(0, Math.min(work | 0, windowsSeen(side).length));

/** Where the tavern's regulars stand, at its door (squares from its middle, built facing +y), in the order they come. */
export const DOOR = Object.freeze([[-0.2, 0.52], [0.18, 0.56], [-0.42, 0.42], [0.4, 0.44], [0, 0.66], [-0.05, 0.42]].map(Object.freeze));
/** Each regular's spot and way it faces, turned to side: [{ wx, wy, facing }] (n of them, to six). */
export function drinkersAt(cx, cy, side, n) {
  return DOOR.slice(0, Math.min(6, n)).map(([u, v], i) => {
    const [p, q] = turned(u, v, side), [a, b] = turned(i % 2 ? -0.4 : 0.4, -1, side);
    return { wx: cx + p, wy: cy + q, facing: Math.atan2(b, a) };
  });
}

/** The lists' crowd: where each sits on its stands, [gx, gy, z] round its middle (both stands, three rows of twelve). */
export const CROWD = Object.freeze([-1, 1].flatMap((s) => [0, 1, 2].flatMap((r) => Array.from({ length: 12 }, (_, i) => Object.freeze([-0.92 + i * 0.165, s * 0.95 + s * r * 0.14 + (s > 0 ? 0.07 : -0.07), 7 + r * 5])))));
const HUES = ['#e01f1f', ALLIANCE, '#f2d24b', '#1ce6b9', '#8a2bd6', '#ffffff', '#e55bb0', '#feba0e'];
const SKIN = '#e9b98f';

/**
 * What moves on a piece, over its bake, at (cx, cy) on the map: kind; t (seconds); side; id (its own phase); palette;
 * work (agents at work: the church's candles); cheer (City's cheering(): the lists' crowd, on its feet); team: its
 * pennants' colour (its nearest castle's).
 */
export function drawLive(ctx, kind, cx, cy, { t = 0, side = 0, id = '', palette = 'A', work = 0, cheer = null, team = ALLIANCE } = {}) {
  const seed = hash(String(id)) % 97, dark = darkness(), f = facingOf(kind, side);
  const at = (u, v, z = 0) => { const [p, q] = turned(u, v, f); return iso(cx + p, cy + q, z); };
  const atMap = (u, v) => { const [p, q] = turned(u, v, f); return [cx + p, cy + q]; };
  const front = (() => { const [a, b] = turned(0, 1, f); return a + b > 0.5; })(); // (its front seen: its windows' lights drawn)
  switch (kind) {
    case 'waystone': { const [gx, gy] = atMap(-0.25, 0.22); lantern(ctx, gx, gy, 40, palette, dark, 14); return; } // (a lantern on its signpost)
    case 'stall': { const [gx, gy] = atMap(0, 0.46); lantern(ctx, gx, gy, 24, palette, dark, 18); return; }
    case 'tavern': {
      const [sx, sy] = at(0.225, -0.215, 66);
      smoke(ctx, sx, sy, t + seed);
      if (dark > 0.25 && front) for (const [u, v, z] of [[-0.24, 0.3, 8], [0.2, 0.3, 8], [-0.2, 0.33, 25], [0.2, 0.33, 25]]) { const [gx, gy] = atMap(u, v); lantern(ctx, gx, gy, z, palette, dark * 0.8, 10); } // (its windows lit)
      return;
    }
    case 'green': { // (the maypole's ribbons, wound round as the dancers go)
      const top = iso(cx, cy, 76);
      RIBBONS.forEach((c, i) => {
        const a = (i / 6) * Math.PI * 2 + t * 0.9, e = iso(cx + Math.cos(a) * 0.45, cy + Math.sin(a) * 0.45, 6), m = iso(cx + Math.cos(a - 0.4) * 0.28, cy + Math.sin(a - 0.4) * 0.28, 40);
        ctx.beginPath(); ctx.moveTo(...top); ctx.quadraticCurveTo(m[0], m[1], e[0], e[1]); stroke(ctx, dim(c), 1.3);
        ctx.beginPath(); ctx.arc(e[0], e[1] - 3, 2.2, 0, 7); ctx.fillStyle = dim(c); ctx.fill();
      });
      return;
    }
    case 'altar': { // (its glow rising and falling, and the braziers either side)
      const p = 0.6 + 0.4 * Math.sin(t * 2 + seed), [x, y] = iso(cx, cy, 36);
      overNight(ctx, (c) => glow(c, x, y, 26 * p, `rgba(255,230,140,${0.35 + 0.3 * dark})`));
      for (const du of [-0.72, 0.72]) { const [fx, fy] = at(du, 0.72, 17); overNight(ctx, (c) => { glow(c, fx, fy - 4, 18, `rgba(255,150,60,${0.3 + 0.4 * dark})`); flame(c, fx, fy, 0.75, t, seed + du * 3); }); }
      return;
    }
    case 'footbridge': for (const v of [-1.9, 1.9]) { const [gx, gy] = atMap(0.3, v); lantern(ctx, gx, gy, 16, palette, dark, 18); } return; // (an iron lantern at each end)
    case 'beacon': { // (its fire, always burning: over the night)
      const [x, y] = iso(cx, cy, 87);
      overNight(ctx, (c) => {
        glow(c, x, y - 8, 30 + 14 * dark, `rgba(255,170,60,${0.4 + 0.4 * dark})`);
        flame(c, x - 4, y, 1.1, t, seed); flame(c, x + 4, y + 1, 0.9, t, seed + 2); flame(c, x, y + 2, 1.3, t, seed + 4);
      });
      return;
    }
    case 'barracks': {
      const [fx, fy] = at(0.7, -0.6, 86);
      pennant(ctx, fx, fy, team, t, seed, 12);
      if (dark > 0.25 && front) for (const [u, z] of [[-0.6, 10], [0.4, 10], [-0.6, 28], [0.4, 28]]) { const [gx, gy] = atMap(u, 0.42); lantern(ctx, gx, gy, z, palette, dark * 0.8, 10); }
      return;
    }
    case 'lists': { // (the crowd on the stands, on its feet when an agent finishes)
      const on = !!cheer, k = cheer?.k ?? 0;
      for (let i = 0; i < CROWD.length; i++) {
        const [u, v, z] = CROWD[i], jump = on ? Math.abs(Math.sin(t * 9 + i)) * 4 * Math.min(1, k * 3) : 0, [x, y] = iso(cx + u, cy + v, z + jump), c = dim(HUES[(i * 7 + seed) % 8]), sk = dim(SKIN);
        ctx.beginPath(); ctx.ellipse(x, y, 2.3, 3, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); stroke(ctx, c, 0.5);
        ctx.beginPath(); ctx.arc(x, y - 4.3, 1.8, 0, 7); ctx.fillStyle = sk; ctx.fill();
        if (on) { ctx.beginPath(); ctx.moveTo(x - 2, y - 2); ctx.lineTo(x - 3.4, y - 8); ctx.moveTo(x + 2, y - 2); ctx.lineTo(x + 3.4, y - 8); stroke(ctx, sk, 0.9); }
      }
      for (const du of [-1.25, 1.25]) { const [fx, fy] = iso(cx + du, cy, 46); pennant(ctx, fx, fy, team, t, seed + du * 3); }
      return;
    }
    case 'church': { // (a candle in a window for each agent at work)
      const spots = windowsSeen(f), n = candlesOf(work, f);
      for (let i = 0; i < n; i++) {
        const [u, v, z] = spots[i], [x, y] = iso(cx + u, cy + v, z), fl = 0.8 + 0.2 * Math.sin(t * 9 + i * 1.7 + seed);
        overNight(ctx, (c) => { glow(c, x, y, 9 * fl + 6 * dark, `rgba(255,200,90,${0.55 + 0.3 * dark})`); ellipse(c, x, y - 1, 1.1, 2.3 * fl, '#fff1b0'); });
      }
      return;
    }
    default:
  }
}

/** A tavern regular stood at its door, inked (the stand-in with no WebGL): at map point (wx, wy), harness colour c. */
export function drawDrinker(ctx, wx, wy, c = '#d9a24a') {
  const [x, y] = iso(wx, wy);
  ellipse(ctx, x, y, 3, 1.4, 'rgba(20,24,32,0.2)');
  inkPoly(ctx, [[x - 2.6, y], [x - 2.2, y - 8], [x + 2.2, y - 8], [x + 2.6, y]], dim(c), dim(c), 0.6);
  ctx.beginPath(); ctx.arc(x, y - 10, 2, 0, 7); ctx.fillStyle = dim(SKIN); ctx.fill();
}

/** Its hit box on the map: [x0, y0, x1, y1] round its middle (cx, cy); side: the footbridge's way. */
export function hitOf(kind, cx, cy, side = 0) {
  const [x, y] = iso(cx, cy), [w, d] = footOf(kind, side), hx = ((w + d) / 2) * 32, hy = ((w + d) / 2) * 16;
  return { x0: x - hx, y0: y - hy - APEX[kind], x1: x + hx, y1: y + hy };
}
