// Japan's traffic and responders (docs/specs/japan-theme.md §5.4): each era's roster for Town flow's traffic. The lanes,
// how many for the agents at work (the rush), the stops, the queue at a crossing and when a responder's sent and called
// off are the flow's; who walks them, and what they look like, is the era's. People are Field guide's Figure.
//   Edo: in the street, botefuri peddlers with shoulder yokes, the odd packhorse and a few on foot (chōchin in hand after
//     dark); a kago with two bearers for the bus; a daihachi hand cart or an ox cart for the lorry. The town fire brigade
//     with its matoi for an error; the patrol constable (dōshin) and his helper with a chōchin for one waiting on you.
//   Sengoku: in the street, mago leading small packhorses and a few on foot (taimatsu torches after dark); a plain-board
//     kago; a packhorse train for the lorry. An ashigaru squad under a nobori for an error; a horo messenger and his pony
//     for one waiting.
//   And in both, townspeople on foot along the shop fronts, round the keep's square and over the streets by the
//     junctions (Town flow's paths: townflow/walks.js): in the era's kimono, some under a kasa, a chōchin (Edo) or
//     a torch (Sengoku) after dark. The streets are earth, unmarked, so nobody gives way to them: they cross in a gap
//     in the traffic (the walker's crossing: 'gap'). Most of the townspeople are on the paths, so the street's own
//     traffic is half City's cars, and more of it is the street's trade.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { figure, flatStride } from '../../fieldguide/figure.js';
import { mat, chochin, nobori } from '../../fieldguide/japan.js';
import { busAt, ALONG_X, SIGN } from '../../townflow/traffic.js';
import { modelledAt, peopleHow, policeHow } from './people.js';

const H = 12; // (a person's height on the map, as City's café regulars)
const FACING = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
const night = () => darkness() > 0.3;
const KIMONO = { edo: ['#2e4a7a', '#7a5a3a', '#4a4a4c', '#6f9a3a', '#a8332a', '#6a3d7a', '#b9a98b'], sengoku: ['#5a4636', '#3e4a3a', '#7a6a52', '#4a3a2a', '#6a5a46'] };

/** How far one at map point (gx, gy) heading dir has come along its way, in squares (a modelled walk's clock). */
const walkedOf = (gx, gy, dir) => SIGN[dir] * (ALONG_X[dir] ? gx : gy);
/** The modelled figure of kind at (gx, gy) heading dir, posed (people.js modelledAt): false if it's to be drawn. */
const modelled = (ctx, kind, gx, gy, dir, pose, o = {}) =>
  modelledAt(ctx, kind, gx, gy, { pose, facing: FACING[dir], walked: pose === 'walk' ? walkedOf(gx, gy, dir) : 0, ...o });

/**
 * One on foot at map point (gx, gy), heading dir: its kimono by its seed; walking, its stride by where it is on the
 * screen (flatStride: a planted foot keeps its pixel, the cycle running the way it goes). People modelled: the
 * 3D figure of kind, a straw kasa on some townspeople by their seed (cap: its own, '' none), its stride by
 * how far it's come.
 */
function walker(ctx, gx, gy, { dir = 'E', seed = 0, era = 'edo', pose = 'walk', top = null, hat = null, holds = null, kind = 'walker', cap = null } = {}) {
  const [px, py] = iso(gx, gy);
  const off = hash2(seed, 13);
  const cols = KIMONO[era];
  const k = top || cols[Math.floor(hash2(seed, 3) * cols.length)];
  const c3 = cap ?? (kind === 'walker' && hash2(seed, 17) < (era === 'edo' ? 0.25 : 0.4) ? 'kasa' : '');
  if (modelled(ctx, kind, gx, gy, dir, pose, { off, tint: k, cap: c3 })) return { f: null, px, py, modelled: true };
  const phase = pose === 'walk' ? flatStride(px, H, off * Math.PI * 2) : 0;
  return { f: figure(ctx, px, py, { who: `${era}:${seed}`, kit: { top: k, legs: [dim('#3a3530'), dim('#2e2a26')], hat, holds }, height: H, pose, phase, facing: FACING[dir], renderer: 'flat' }), px, py };
}
/** Where a modelled figure's local point p (rig units: forward, side, up) lands on the screen, its feet at map point (gx, gy) facing f. */
function localAt(gx, gy, f, p) {
  const c = Math.cos(f), n = Math.sin(f), U = 45.25;
  return iso(gx + (c * p[0] - n * p[1]) / U, gy + (n * p[0] + c * p[1]) / U, p[2]);
}
/** What one on foot carries after dark: a chōchin (Edo) or a taimatsu torch (Sengoku), at screen point (px, py). */
function light(ctx, px, py, era) {
  if (!night()) return;
  if (era === 'edo') chochin(ctx, px + 3, py - 9, { col: mat('lanternRed'), on: true, k: 0.45 });
  else { glow(ctx, px + 3, py - 12, 14, alpha('#ff9a40', 0.6 * darkness())); ellipse(ctx, px + 3, py - 12, 1.2, 2, '#ffc04a'); }
}
/** A small packhorse at (gx, gy) heading dir, a load on its back (rider's head only a little above a man's, in Sengoku). */
function packhorse(ctx, gx, gy, dir, load = '#d8c48a') {
  const along = ALONG_X[dir];
  const [w, d] = along ? [0.42, 0.14] : [0.14, 0.42];
  const [cx, cy] = iso(gx, gy);
  softShadow(ctx, cx + 1, cy + 1, 10, 4, 0.25 * (1 - darkness() * 0.5));
  box(ctx, gx - w / 2, gy - d / 2, w, d, 4, faceCols(dim('#6b4a30')), 4); // (its body)
  const s = SIGN[dir];
  const [hx, hy] = along ? [gx + s * 0.25, gy] : [gx, gy + s * 0.25];
  box(ctx, hx - 0.05, hy - 0.05, 0.1, 0.1, 4, faceCols(dim('#5a3c26')), 7); // (its head)
  ctx.fillStyle = dim('#4a3020'); // (its legs)
  for (const u of [-0.15, 0.15]) { const [lx, ly] = iso(along ? gx + u : gx, along ? gy : gy + u); ctx.fillRect(lx - 0.6, ly - 4, 1.2, 4); }
  box(ctx, gx - w * 0.35, gy - d * 0.6, w * 0.7, d * 1.2, 3, faceCols(dim(load)), 8); // (its load)
}

// ---------- the roster's drawing ----------

/**
 * The street's traffic (the car's slot): Edo's peddlers, the odd packhorse and a few on foot; Sengoku's mago with
 * packhorses and a few on foot. Most on foot are on Town flow's paths (drawPathWalker).
 */
function drawWalker(era) {
  return (ctx, c) => {
    const kind = hash2(c.seed, 11);
    if (era === 'edo' ? kind > 0.75 : kind > 0.3) { // (a packhorse, led)
      const s = SIGN[c.dir];
      const [lx, ly] = ALONG_X[c.dir] ? [c.x + s * 0.4, c.y] : [c.x, c.y + s * 0.4];
      packhorse(ctx, c.x, c.y, c.dir);
      const w = walker(ctx, lx, ly, { dir: c.dir, seed: c.seed, era });
      return light(ctx, w.px, w.py, era);
    }
    const botefuri = era === 'edo' && kind > 0.3;
    const w = walker(ctx, c.x, c.y, { dir: c.dir, seed: c.seed, era, kind: botefuri ? 'peddler' : 'walker', cap: botefuri ? '' : null });
    if (botefuri && !w.modelled) { // (a botefuri: a yoke across the shoulders, a basket hung at each end)
      const along = ALONG_X[c.dir];
      for (const u of [-0.16, 0.16]) {
        const [bx, by] = iso(along ? c.x : c.x + u, along ? c.y + u : c.y, 5);
        ellipse(ctx, bx, by, 2.4, 1.6, dim('#a8863e'));
      }
      ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(...iso(along ? c.x : c.x - 0.18, along ? c.y - 0.18 : c.y, 10)); ctx.lineTo(...iso(along ? c.x : c.x + 0.18, along ? c.y + 0.18 : c.y, 10)); ctx.stroke();
    }
    light(ctx, w.px, w.py, era);
  };
}
/**
 * One on Town flow's paths (walks.js's w, at map point (x, y), heading w.dir): a townsperson in the era's kimono, some
 * under a kasa (walker()), walking, or standing at the street's edge waiting for a gap; fading in and out (w.k); a
 * chōchin or a torch after dark. Seeded apart from the street's (who: their looks).
 */
function drawPathWalker(era) {
  return (ctx, w, x, y) => {
    const was = ctx.globalAlpha;
    ctx.globalAlpha = was * w.k;
    const p = walker(ctx, x, y, { dir: w.dir, seed: PATH_SEED + w.seed, era, pose: w.wait ? 'stand' : 'walk' });
    light(ctx, p.px, p.py, era);
    ctx.globalAlpha = was;
  };
}
const PATH_SEED = 7001; // (a path walker's seed, past the street's: its own kimono and kasa)

/** The bus: a kago, a palanquin hung from a pole between two bearers (Sengoku's of plain board). */
function drawKago(era) {
  return (ctx, c) => {
    const [bx, by] = busAt(c);
    const along = ALONG_X[c.dir];
    const s = SIGN[c.dir];
    const at = (u) => (along ? [bx + s * u, by] : [bx, by + s * u]);
    const moving = !(c.served && c.pause > 0);
    for (const u of [0.32, -0.32]) { const [x, y] = at(u); walker(ctx, x, y, { dir: c.dir, seed: Math.round(u * 10) + 50, era, pose: moving ? 'walk' : 'stand', cap: 'band' }); }
    const [w, d] = along ? [0.34, 0.24] : [0.24, 0.34];
    box(ctx, bx - w / 2, by - d / 2, w, d, 7, faceCols(dim(era === 'edo' ? '#4e3a2a' : mat('board'))), 3);
    ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(...iso(...at(0.4), 11)); ctx.lineTo(...iso(...at(-0.4), 11)); ctx.stroke();
    if (era === 'edo' && night()) { const [px, py] = iso(...at(0.5), 0); chochin(ctx, px, py - 13, { on: true, k: 0.45 }); }
  };
}
/** The lorry: Edo's daihachi hand cart (or an ox cart), Sengoku's packhorse train with its mago. */
function drawCart(era) {
  return (ctx, c) => {
    const s = SIGN[c.dir];
    const along = ALONG_X[c.dir];
    const at = (u) => (along ? [c.x + s * u, c.y] : [c.x, c.y + s * u]);
    if (era === 'sengoku') { // (two or three ponies nose to tail, a mago leading)
      const n = 2 + Math.floor(hash2(c.seed ?? c.n ?? 0, 5) * 2);
      for (let i = 0; i < n; i++) packhorse(ctx, ...at(-0.45 * i), c.dir, i % 2 ? '#c4a75a' : '#d8c48a');
      const w = walker(ctx, ...at(0.4), { dir: c.dir, seed: (c.seed ?? 0) + 7, era });
      return light(ctx, w.px, w.py, era);
    }
    const ox = hash2(c.seed ?? c.n ?? 0, 9) < 0.35;
    const [w, d] = along ? [0.5, 0.3] : [0.3, 0.5];
    const [x, y] = at(-0.1);
    box(ctx, x - w / 2, y - d / 2, w, d, 2, faceCols(dim('#a8865a')), 4); // (its bed)
    for (const v of [-0.17, 0.17]) { const [wx, wy] = iso(along ? x : x + v, along ? y + v : y, 3); ellipse(ctx, wx, wy, 2.6, 3.4, dim('#5a4030')); } // (its wheels)
    if (c.hang || c.load || hash2(c.seed ?? 0, 2) < 0.6) box(ctx, x - w * 0.3, y - d * 0.3, w * 0.6, d * 0.6, 4, faceCols(dim('#d8c48a')), 6); // (bales)
    if (ox) packhorse(ctx, ...at(0.42), c.dir, '#6b4a30');
    const p = walker(ctx, ...at(ox ? 0.62 : 0.36), { dir: c.dir, seed: (c.seed ?? 0) + 3, era });
    light(ctx, p.px, p.py, era);
  };
}
/**
 * A responder (c.kind 'fire' for an error, 'police' for one waiting on you): on its way in, running; at the kerb by
 * the building, standing by while it's on (c.on). Returns where it's to be clicked.
 */
function drawResponder(era) {
  return (ctx, c, t = 0) => {
    const [bx, by] = [c.x, c.y];
    const along = ALONG_X[c.dir];
    const s = SIGN[c.dir];
    const at = (u, v = 0) => (along ? [bx + s * u, by + v * c.kerb] : [bx + v * c.kerb, by + s * u]);
    const pose = c.served ? 'stand' : 'walk';
    if (c.kind === 'fire') {
      if (era === 'edo') { // (the fire brigade: firemen, the standard-bearer's matoi planted, a ladder-bearer by)
        for (const [u, v, sd] of [[0.3, 0, 1], [0, 0.1, 2], [-0.3, 0, 3]]) walker(ctx, ...at(u, v), { dir: c.dir, seed: sd, era, pose, top: '#2e3a5a', kind: 'fireman' });
        const [mx, my] = iso(...at(0.5, 0.25));
        ctx.fillStyle = dim(mat('pole')); ctx.fillRect(mx - 0.7, my - 26, 1.4, 26);
        ellipse(ctx, mx, my - 27, 4, 3, dim('#efeae0'));
        for (let i = 0; i < 5; i++) ctx.fillRect(mx - 4 + i * 2, my - 25, 1, 6); // (its paper streamers)
        if (night() && c.on) chochin(ctx, mx + 5, my - 20, { on: true, k: 0.5 });
        ctx.strokeStyle = dim(mat('bamboo')); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(...iso(...at(-0.5, 0.2), 0)); ctx.lineTo(...iso(...at(-0.5, 0.2), 24)); ctx.stroke(); // (the ladder, stood up)
      } else { // (an ashigaru squad under a nobori, a sashimono on each back, one with a torch at night)
        for (const [u, v, sd] of [[0.3, 0, 1], [0.1, 0.12, 2], [-0.1, 0, 3], [-0.3, 0.12, 4]]) {
          const w = walker(ctx, ...at(u, v), { dir: c.dir, seed: sd, era, pose, top: '#3a3a2e', hat: '#26231f', kind: 'ashigaru' });
          if (!w.modelled) { ctx.fillStyle = dim('#c8422c'); ctx.fillRect(w.px - 0.5, w.py - 18, 3, 5); } // (its sashimono)
          if (sd === 1) light(ctx, w.px, w.py, era);
        }
        nobori(ctx, ...at(0.5, 0.25), 36, '#c8422c', t, 3);
      }
    } else if (policeHow() === 'unit') { // (the police as a unit across the road, its lanterns lit)
      policeUnit(ctx, c, t, era, at, pose);
      const [cx, cy] = iso(bx, by);
      return { id: c.id, x0: cx - 44, y0: cy - 44, x1: cx + 44, y1: cy + 22 };
    } else if (era === 'edo') { // (the dōshin with his jitte, his helper with a chōchin)
      modelled(ctx, 'doshin', ...at(0.12), c.dir, pose) || walker(ctx, ...at(0.12), { dir: c.dir, seed: 21, era, pose, top: '#26231f' });
      const h = walker(ctx, ...at(-0.15, 0.1), { dir: c.dir, seed: 22, era, pose, top: '#7a5a3a', kind: 'okappiki' });
      if (h.modelled) { // (the okappiki's goyō lantern, white, hung from the pole he holds out before him)
        const [lx, ly] = localAt(...at(-0.15, 0.1), FACING[c.dir], LANTERN);
        chochin(ctx, lx, ly, { col: '#f2ead6', on: night() || c.on, k: 0.4 });
      } else chochin(ctx, h.px + 3, h.py - 10, { col: mat('lanternRed'), on: night() || c.on, k: 0.45 });
    } else { // (a horo messenger, his cloak still full, his pony at the door; modelled, an ashigaru answers in his place)
      packhorse(ctx, ...at(-0.15), c.dir, '#8a3a2a');
      if (!modelled(ctx, 'ashigaru', ...at(0.25), c.dir, pose, { cap: 'police' })) {
        const w = walker(ctx, ...at(0.25), { dir: c.dir, seed: 31, era, pose, top: '#4a3a2a' });
        ellipse(ctx, w.px - 3, w.py - 9, 4, 4.5, dim('#c8422c')); // (the horo, billowed out behind)
      }
    }
    const [cx, cy] = iso(bx, by);
    return { id: c.id, x0: cx - 22, y0: cy - 34, x1: cx + 22, y1: cy + 8 };
  };
}

// ---------- the police as a unit (Police: unit) ----------
const LANTERN = [4.4, -2.5, 7.6]; // (where an okappiki holds his goyō lantern out before him, in rig units: forward, side, up)
const WARM = { edo: '255,214,140', sengoku: '255,150,70' }; // (goyō lanterns' light; torchlight)
/** A glow at least px pixels across on the screen, however far out (zoom: the camera's). */
const atLeast = (r, px, zoom) => Math.max(r, px / Math.max(zoom, 0.05));
/**
 * A police call as a unit, filling the road across both its lanes (at(u, v): along it, and across toward its kerb),
 * facing the way it came. Edo: the dōshin a step ahead in the middle, four torikata in a line with the three arrest
 * poles (sasumata, tsukubō, sodegarami), two okappiki behind with goyō lanterns, a tall goyō lantern planted among
 * them. Sengoku: four ashigaru in white police banners, spears levelled once they stand, a white nobori planted, a
 * torch after dark. Under them a pool of lantern light (torchlight) flickering on the road, as City's police throw
 * their lights: by day too, brighter after dark, and never less than a dozen pixels across zoomed out.
 */
function policeUnit(ctx, c, t, era, at, pose) {
  const zoom = (ctx.getTransform?.().a || 1) / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
  const warm = WARM[era];
  const fl = 0.86 + 0.14 * Math.sin(t * 6.3 + c.seed) * Math.sin(t * 2.3 + c.seed * 0.7); // (lantern flicker)
  const a = (0.38 + 0.4 * darkness()) * fl * (c.served ? 1 : 0.65);
  glow(ctx, ...iso(...at(-0.05, -0.5), 0), atLeast(54, 22, zoom), `rgba(${warm},${a.toFixed(3)})`, 0.55); // (the pool on the road)
  const lamp = (x, y, r = 12, k = 1) => glow(ctx, x, y, atLeast(r, 6, zoom), `rgba(${warm},${(Math.min(1, a + 0.3) * k * (0.45 + 0.55 * darkness())).toFixed(3)})`); // (a halo round a lantern: soft by day)
  const lit = night() || c.on;
  const W = (u, v, o) => walker(ctx, ...at(u, v), { dir: c.dir, era, pose, ...o });
  const crew = []; // ([u, v, draw]: drawn back to front)
  if (era === 'edo') {
    [[0.3, 'sasumata'], [-0.1, 'tsukubo'], [-0.9, 'sodegarami'], [-1.3, 'sasumata']].forEach(([v, tool], i) => crew.push([0.06, v, () => {
      const w = W(0.06, v, { seed: 41 + i, top: ['#5a4636', '#4a4a4c', '#6a5a46', '#3e4a3a'][i], kind: 'okappiki', cap: tool });
      if (!w.modelled) { ctx.strokeStyle = dim(mat('pole')); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(w.px + 2, w.py - 2); ctx.lineTo(w.px + 6, w.py - 22); ctx.stroke(); ctx.fillStyle = dim('#6d737c'); ctx.fillRect(w.px + 3, w.py - 23, 6, 1.4); }
    }]));
    crew.push([0.24, -0.5, () => modelled(ctx, 'doshin', ...at(0.24, -0.5), c.dir, pose) || W(0.24, -0.5, { seed: 21, top: '#26231f' })]);
    for (const [v, sd] of [[0.1, 22], [-1.1, 23]]) crew.push([-0.22, v, () => {
      // (his lantern held out before him: drawn behind him when it's on his far side, facing away)
      const f = FACING[c.dir], P = LANTERN, ahead = Math.cos(f) * P[0] - Math.sin(f) * P[1] + Math.sin(f) * P[0] + Math.cos(f) * P[1];
      const hang = () => { // (its halo after dark only, small: the town paints glows over the figures, and by day it'd wash him out)
        const [lx, ly] = localAt(...at(-0.22, v), f, P); if (night()) lamp(lx, ly, 7, 0.35); chochin(ctx, lx, ly, { col: '#f2ead6', on: lit, k: 0.4 }); };
      if (peopleHow() !== 'drawn' && ahead < 0) hang();
      const h = W(-0.22, v, { seed: sd, top: '#7a5a3a', kind: 'okappiki' });
      if (!h.modelled) { if (night()) lamp(h.px + 3, h.py - 10, 7, 0.35); chochin(ctx, h.px + 3, h.py - 10, { col: '#f2ead6', on: lit, k: 0.4 }); }
      else if (ahead >= 0) hang();
    }]);
    crew.push([-0.34, -0.5, () => { // (a tall goyō lantern, its pole planted)
      const [px, py] = iso(...at(-0.34, -0.5), 0);
      ctx.fillStyle = dim(mat('pole')); ctx.fillRect(px - 0.6, py - 30, 1.2, 30);
      lamp(px, py - 27, 18);
      chochin(ctx, px, py - 27, { col: '#f2ead6', on: true, k: 0.6 });
    }]);
  } else {
    [0.3, -0.2, -0.7, -1.2].forEach((v, i) => crew.push([0.08, v, () => {
      const w = W(0.08, v, { seed: 31 + i, top: '#3a3a2e', hat: '#26231f', kind: 'ashigaru', cap: 'police' });
      if (!w.modelled) { ctx.fillStyle = dim('#efeae0'); ctx.fillRect(w.px - 0.5, w.py - 18, 3, 5); } // (its white sashimono)
      if (i === 1 && night()) { light(ctx, w.px, w.py, era); lamp(w.px + 3, w.py - 12, 14); }
    }]));
    crew.push([-0.32, -0.45, () => nobori(ctx, ...at(-0.32, -0.45), 38, '#efeae0', t, 5)]);
  }
  crew.map(([u, v, draw]) => [at(u, v), draw]).sort((p, q) => p[0][0] + p[0][1] - (q[0][0] + q[0][1])).forEach(([, draw]) => draw());
}

/**
 * How many townspeople the street's traffic is, of City's cars (most on foot are on the paths: STREET), and how many
 * are on the paths, as City's walkers: Edo's as many (its rush is more people on foot), Sengoku's fewer (a garrison
 * town, few about at night).
 */
const STREET = 0.5;
// (and at a kago stand, one waiting to a square of its frontage: a kago takes one; two at a post-station office or an inn)
const PATHS = { edo: { waiting: 1 }, sengoku: { quiet: 4, perBusy: 2, most: 24, waiting: 1 } };
/** The era's roster over City's (its counts and lengths, and so its rules, kept; people on foot slower than cars). */
function eraRoster(era, city) {
  const thin = (n) => n * STREET;
  return {
    car: { ...city.car, quiet: thin(city.car.quiet), perBusy: thin(city.car.perBusy), most: thin(city.car.most), speed: 0.55, lit: true, draw: drawWalker(era) },
    walker: { ...city.walker, ...PATHS[era], crossing: 'gap', lit: true, draw: drawPathWalker(era) },
    lorry: { ...city.lorry, lit: true, draw: drawCart(era) },
    bus: { ...city.bus, lit: era === 'edo', draw: drawKago(era) },
    // (Police: unit stands across the whole street, so it holds the oncoming lane too: call.blocks)
    call: { ...city.call, rush: 1.6, lit: true, draw: drawResponder(era), get blocks() { return { fire: 'lane', police: policeHow() === 'unit' ? 'street' : 'lane' }; } },
  };
}

export { eraRoster, walker, packhorse, walkedOf, drawPathWalker, STREET, PATHS };
