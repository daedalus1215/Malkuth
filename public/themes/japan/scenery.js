// Japan's ways, suburbs and country (docs/specs/japan-theme.md §5.4): what stands about the town, where City's would
// (Town flow's: the same squares, as City's scenery lays them out), drawn as the era has it, in its palette.
//   Ways: no street lamps; a kido ward gate with its gatekeeper's hut at each ward's corner on the main way (scenery
//     only: it never shuts). Sengoku's is rough, a timber gate in a board fence, a kagaribi watch-fire lit at night.
//   Suburbs: Edo's nagaya row houses; Sengoku's foot-soldiers' rows (teppō-chō) and low stone-weighted board townhouses,
//     a temple (of its teramachi) here and there at the edge.
//   Country: thatched farmhouses (nōka), Edo's with a waterwheel now and then; oxen, packhorses and egrets.
//   Trees: pines and round-headed trees, in the palette's greens.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, roof, walls, lattice, latticeX } from '../../fieldguide/japan.js';
import { packhorse } from './traffic.js';
import { stamp } from '../city/js/sprites.js';
import { drawWorks, worksOf, worksAt, estateDecor } from './works.js';
import { zoneOf } from '../../townflow/stores.js';
import { yardOf, drawYard } from './yards.js';

const night = () => darkness() > 0.3;
// (what makes a pre-drawn piece look as it does besides itself: how dark it is, and the palette's materials)
const lookKey = () => `${Math.round(darkness() * 32)}|${mat('tile')}${mat('board')}${mat('timber')}${mat('plaster')}${mat('thatch')}${mat('leaf')}${mat('brick')}${mat('stucco')}`;
/** A piece drawn once (at this zoom, this dark, this palette) and stamped after: City's sprites. at: its map point. */
const once = (ctx, key, gx, gy, box, draw) => { const [x, y] = iso(gx, gy); stamp(ctx, `j|${key}|${lookKey()}`, [x + box[0], y + box[1], x + box[2], y + box[3]], draw); };

// ---------- trees ----------

/** A tree at screen (x, y), s its size: in Meiji, roadside weeping willows (Ginza 1874) mixed with pines; else pine or round-headed. */
function tree(ctx, x, y, s, gx, era = 'edo') {
  const q = Math.round(s * 20) / 20;
  const h = hash2(gx * 7, s * 13);
  if (era === 'meiji') {
    const kind = h < 0.65 ? 'willow' : 'pine';
    stamp(ctx, `j|tree|${kind}|${q}|${lookKey()}`, [x - 20 * q, y - 36 * q, x + 20 * q, y + 8 * q], (c) => treeNow(c, x, y, q, kind));
    return;
  }
  const pine = h < 0.55;
  stamp(ctx, `j|tree|${pine}|${q}|${lookKey()}`, [x - 18 * q, y - 34 * q, x + 18 * q, y + 6 * q], (c) => treeNow(c, x, y, q, pine));
}
function treeNow(ctx, x, y, s, kind) {
  softShadow(ctx, x + 3, y, 10 * s, 4 * s, 0.28 * (1 - darkness() * 0.6));
  ctx.fillStyle = dim(mat('trunk'));
  ctx.fillRect(x - 1.2 * s, y - 12 * s, 2.4 * s, 12 * s);
  if (kind === 'willow') { // (M37: Ginza roadside weeping willow — arching crown and trailing green curtains)
    ellipse(ctx, x, y - 19 * s, 10 * s, 6.5 * s, dim(mat('leaf')));
    ellipse(ctx, x - 2 * s, y - 21 * s, 6.5 * s, 4 * s, dim(mat('leafLight')));
    ctx.strokeStyle = dim(mat('leaf'));
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    ctx.beginPath();
    for (const dx of [-8, -5, -2, 1, 4, 7]) {
      ctx.moveTo(x + dx * s, y - 17 * s);
      ctx.quadraticCurveTo(x + (dx + 0.8) * s, y - 10 * s, x + (dx + 0.4) * s, y - 4 * s);
    }
    ctx.stroke();
  } else if (kind === 'pine' || kind === true) { // (a pine: three flat layers, each to one side)
    for (const [dx, dy, r] of [[-3, 11, 9], [3, 17, 7.5], [-1, 22, 5.5]]) {
      ellipse(ctx, x + dx * s, y - dy * s, r * s, 3.2 * s, dim(mat('leaf')));
      ellipse(ctx, x + dx * s - 1, y - dy * s - 1.4 * s, r * 0.75 * s, 2 * s, dim(mat('leafLight')));
    }
  } else {
    ellipse(ctx, x, y - 16 * s, 9 * s, 7.5 * s, dim(mat('leaf')));
    ellipse(ctx, x - 2 * s, y - 18 * s, 6 * s, 4.8 * s, dim(mat('leafLight')));
  }
}

// ---------- telegraph poles, postboxes & gas lamps (M37, M38, M48, M49) ----------

function telegraphPole(ctx, gx, gy, h = 34) {
  const [px, py] = iso(gx, gy, 0);
  ctx.strokeStyle = dim(mat('pole'));
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px, py - h);
  ctx.stroke();
  ctx.strokeStyle = dim(mat('darkwood'));
  ctx.lineWidth = 1.2;
  for (const dy of [h - 3, h - 8]) {
    ctx.beginPath();
    ctx.moveTo(px - 6, py - dy); ctx.lineTo(px + 6, py - dy);
    ctx.stroke();
    for (const dx of [-5, -1.8, 1.8, 5]) ellipse(ctx, px + dx, py - dy - 1, 0.9, 1.1, dim('#eef4f7'));
  }
}

function postbox(ctx, gx, gy) { // (Meiji round red pillar postbox, from 1871)
  const [px, py] = iso(gx, gy, 0);
  ellipse(ctx, px, py - 0.5, 2.8, 1.4, dim('#2a2c30'));
  ctx.fillStyle = dim('#c43028');
  ctx.fillRect(px - 2.4, py - 10, 4.8, 9.5);
  ellipse(ctx, px, py - 10.5, 2.9, 1.8, dim('#d63a30'));
  ctx.fillStyle = dim('#1c1e22');
  ctx.fillRect(px - 1.5, py - 8.2, 3, 1);
}

function gasLamp(ctx, l, t) {
  const [x, y] = iso(l.gx, l.gy);
  const on = darkness() > 0.25;
  if (on) glow(ctx, x, y + 2, 46, alpha(mat('lampLight'), 0.17 * darkness()), 0.52);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, y - 38);
  ctx.lineWidth = 1.2;
  ctx.moveTo(x - 4, y - 31); ctx.lineTo(x + 4, y - 31); // lamplighter's ladder bar
  ctx.stroke();
  poly(ctx, [[x - 3.2, y - 38], [x + 3.2, y - 38], [x + 2.4, y - 44], [x - 2.4, y - 44]], on ? '#ffe89e' : dim(mat('glass')));
  poly(ctx, [[x - 4, y - 44], [x, y - 47.5], [x + 4, y - 44]], dim(mat('iron')));
  if (on) {
    const fl = 0.92 + 0.08 * Math.sin((t || 0) * 2.4 + l.gx);
    glow(ctx, x, y - 41, 24, alpha(mat('lampLight'), 0.42 * darkness() * fl));
  }
}

// ---------- suburbs ----------

/** A house of the era's suburbs at (gx, gy), as City's decor would put a house there (d: its look by hash). */
function house(ctx, d, era) {
  const { gx, gy } = d;
  const h = hash2(gx * 3 + 1, gy * 7 + 2);
  const v = era === 'meiji'
    ? (h < 0.05 ? 'church' : h > 0.62 ? 'dorm' : 'nagaya')
    : era === 'sengoku' && h < 0.05 ? 'temple' : era === 'sengoku' ? (h > 0.55 ? 'stone' : 'row') : h < 0.4 ? 'board' : 'tile';
  const lit = night() ? [0, 1, 2].map((i) => +(d.lit !== false && hash2(gx + i, gy) < 0.5)).join('') : '';
  once(ctx, `house|${era}|${v}|${lit}`, gx, gy, era === 'meiji' ? [-48, -64, 48, 26] : [-46, -52, 46, 26], (c) => houseNow(c, d, era, h));
}
function houseNow(ctx, d, era, h) {
  const { gx, gy } = d;
  const [x0, y0] = [gx - 0.42, gy - 0.3];
  if (era === 'meiji') {
    if (h < 0.05) return missionChurch(ctx, gx, gy);
    if (h > 0.62) { // (M48: two-storey brick-and-timber mill workers' dormitory, plus occasional telegraph pole)
      walls(ctx, x0, y0, 0.88, 0.62, 0, 8, 'brick', { posts: false });
      walls(ctx, x0 + 0.02, y0 + 0.02, 0.84, 0.58, 8, 8, 'timber', { n: 4, post: 'darkwood' });
      for (let i = 0; i < 3; i++) {
        const on = d.lit !== false && hash2(gx + i, gy) < 0.55;
        lattice(ctx, y0 + 0.62, x0 + 0.08 + i * 0.27, x0 + 0.23 + i * 0.27, 2, 6.5, on);
        lattice(ctx, y0 + 0.6, x0 + 0.09 + i * 0.27, x0 + 0.22 + i * 0.27, 10, 14.5, on);
      }
      roof(ctx, [x0, y0, x0 + 0.88, y0 + 0.62], 16, 6, 0.1, 'tile');
      if (h > 0.82) telegraphPole(ctx, gx + 0.48, gy + 0.36, 28);
      return;
    }
    // Meiji tiled nagaya row, with telegraph pole on corners
    walls(ctx, x0, y0, 0.84, 0.6, 0, 10, 'timber', { n: 4, post: 'darkwood' });
    walls(ctx, x0 + 0.02, y0 + 0.02, 0.8, 0.56, 6, 4, 'plaster', { posts: false });
    for (let i = 0; i < 3; i++) lattice(ctx, y0 + 0.6, x0 + 0.08 + i * 0.27, x0 + 0.24 + i * 0.27, 2, 7, d.lit !== false && hash2(gx + i, gy) < 0.5);
    roof(ctx, [x0, y0, x0 + 0.84, y0 + 0.6], 10, 6, 0.1, 'tile');
    if (h > 0.48) telegraphPole(ctx, gx - 0.46, gy + 0.35, 28);
    return;
  }
  if (era === 'sengoku' && h < 0.05) return temple(ctx, gx, gy);
  const [w, dp] = [0.84, 0.6];
  const stone = era === 'sengoku' && h > 0.55; // (a low stone-weighted board townhouse; else a row)
  walls(ctx, x0, y0, w, dp, 0, stone ? 9 : 10, era === 'edo' ? 'timber' : 'board', { n: 4, post: 'darkwood' });
  if (era === 'edo') walls(ctx, x0 + 0.02, y0 + 0.02, w - 0.04, dp - 0.04, 6, 4, 'plaster', { posts: false });
  for (let i = 0; i < 3; i++) lattice(ctx, y0 + dp, x0 + 0.08 + i * 0.27, x0 + 0.24 + i * 0.27, 2, 7, d.lit !== false && hash2(gx + i, gy) < 0.5);
  roof(ctx, [x0, y0, x0 + w, y0 + dp], stone ? 9 : 10, 6, 0.1, era === 'edo' ? (h < 0.4 ? 'board' : 'tile') : 'stoneBoard');
}
/** A small white wooden mission church with a pointed spire at the suburb's edge (M48). */
function missionChurch(ctx, gx, gy) {
  walls(ctx, gx - 0.38, gy - 0.34, 0.76, 0.68, 0, 13, 'stucco', { posts: false });
  roof(ctx, [gx - 0.38, gy - 0.34, gx + 0.38, gy + 0.34], 13, 9, 0.1, 'tile');
  walls(ctx, gx + 0.12, gy + 0.08, 0.28, 0.28, 12, 12, 'stucco', { posts: false });
  const [sx, sy] = iso(gx + 0.26, gy + 0.22, 24);
  poly(ctx, [[sx - 6, sy + 2], [sx, sy - 16], [sx + 6, sy + 2]], dim(mat('copper')));
  ctx.strokeStyle = dim(mat('brass')); ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 16); ctx.lineTo(sx, sy - 22);
  ctx.moveTo(sx - 2.2, sy - 19.5); ctx.lineTo(sx + 2.2, sy - 19.5);
  ctx.stroke();
  if (night()) glow(ctx, ...iso(gx, gy + 0.35, 6), 16, alpha(mat('lampLight'), 0.4 * darkness()));
}
/** A temple of the teramachi: vermilion posts and rails, a broad tile roof, a stone lantern. */
function temple(ctx, gx, gy) {
  walls(ctx, gx - 0.4, gy - 0.4, 0.8, 0.8, 0, 12, 'plaster', { n: 3, post: 'vermilion' });
  latticeX(ctx, gx + 0.4, gy - 0.3, gy + 0.3, 2, 9, night());
  roof(ctx, [gx - 0.4, gy - 0.4, gx + 0.4, gy + 0.4], 12, 12, 0.22, 'tile');
  if (night()) glow(ctx, ...iso(gx + 0.5, gy + 0.5, 4), 16, alpha(mat('lampLight'), 0.4 * darkness()));
}

// ---------- country ----------

/** A thatched farmhouse (nōka): Edo's with a waterwheel; Meiji's a kabuto-zukuri with a silkworm loft and telegraph pole (M49). */
function farmhouse(ctx, d, era) {
  const wheel = era === 'edo' && (d.seed ?? 0) < 0.4;
  once(ctx, `farm|${era}|${wheel}|${!!(d.lit && night())}`, d.gx, d.gy, era === 'meiji' ? [-60, -76, 110, 60] : [-60, -70, 110, 60], (c) => farmhouseNow(c, d, era));
}
function farmhouseNow(ctx, d, era) {
  const [gx, gy] = [d.gx - 0.2, d.gy - 0.2];
  walls(ctx, gx, gy, 1.6, 1.1, 0, 11, 'timber', { n: 4, post: 'darkwood' });
  lattice(ctx, gy + 1.1, gx + 0.3, gx + 0.8, 1, 8, d.lit && night());
  if (era === 'meiji') {
    // M49: kabuto-zukuri steep helmet-clipped thatch roof with an open upper silkworm-loft gable window
    roof(ctx, [gx, gy, gx + 1.6, gy + 1.1], 11, 20, 0.2, 'thatch');
    walls(ctx, gx + 1.15, gy + 0.22, 0.42, 0.66, 11, 9, 'plaster', { posts: false });
    latticeX(ctx, gx + 1.58, gy + 0.32, gy + 0.78, 13, 18.5, d.lit && night()); // silkworm loft window
    for (const v of [0.25, 0.75]) box(ctx, gx + 1.72, gy + v, 0.28, 0.22, 1.4, faceCols(dim('#d8c998')), 2); // cocoon trays
    telegraphPole(ctx, gx - 0.22, gy + 1.25, 30);
  } else {
    roof(ctx, [gx, gy, gx + 1.6, gy + 1.1], 11, 16, 0.22, 'thatch');
  }
  if (era === 'edo' && (d.seed ?? 0) < 0.4) { // (a waterwheel on its stream)
    const [cx, cy] = iso(gx + 1.85, gy + 0.6, 8);
    ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(cx, cy, 4, 8, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 8); ctx.stroke(); }
  }
  if (d.lit && night()) glow(ctx, ...iso(gx + 0.55, gy + 1.1, 4), 14, alpha(mat('lampLight'), 0.35 * darkness()));
}
/** What grazes the country: an ox or a packhorse (City's cow), an egret (City's sheep). */
function beast(ctx, d, era) {
  const [gx, gy] = [d.gx, d.gy];
  if (d.type === 'sheep') { // (an egret, white, stepping through the field)
    const [x, y] = iso(gx, gy);
    ellipse(ctx, x, y - 4, 2.6, 1.6, dim('#f4f1ea'));
    ctx.strokeStyle = dim('#f4f1ea'); ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(x + 2, y - 4.5); ctx.quadraticCurveTo(x + 3.5, y - 8, x + 2.5, y - 9); ctx.stroke();
    ctx.strokeStyle = dim('#3a3530'); ctx.beginPath(); ctx.moveTo(x, y - 2.5); ctx.lineTo(x, y); ctx.stroke();
    return;
  }
  if (era === 'sengoku' || hash2(gx, gy) < 0.5) return packhorse(ctx, gx, gy, d.turn ? 'E' : 'S', '#6b4a30');
  box(ctx, gx - 0.22, gy - 0.1, 0.44, 0.2, 5, faceCols(dim('#4a3426')), 3); // (an ox)
  box(ctx, gx + 0.2, gy - 0.07, 0.12, 0.14, 4, faceCols(dim('#3e2c20')), 5);
}

// ---------- ways ----------

/** A kido ward gate at (gx, gy): two posts and a beam, its little roof, the gatekeeper's hut beside; Sengoku's rough, with its watch-fire. */
function kido(ctx, gx, gy, era) {
  once(ctx, `kido|${era}`, gx, gy, [-90, -50, 70, 70], (c) => kidoNow(c, gx, gy, era)); // (room for the watch-fire's glow)
}
function kidoNow(ctx, gx, gy, era) {
  const edo = era === 'edo';
  ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (const v of [0, 0.7]) { ctx.moveTo(...iso(gx, gy + v, 0)); ctx.lineTo(...iso(gx, gy + v, 18)); }
  ctx.moveTo(...iso(gx, gy - 0.08, 17)); ctx.lineTo(...iso(gx, gy + 0.78, 17));
  ctx.stroke();
  if (edo) poly(ctx, [iso(gx - 0.12, gy - 0.12, 19), iso(gx + 0.12, gy - 0.12, 19), iso(gx + 0.12, gy + 0.82, 19), iso(gx - 0.12, gy + 0.82, 19)], dim(mat('tile')));
  else { // (a board fence either side)
    ctx.strokeStyle = dim(mat('board')); ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let v = -0.5; v < 0; v += 0.1) { ctx.moveTo(...iso(gx, gy + v, 0)); ctx.lineTo(...iso(gx, gy + v, 11)); }
    ctx.stroke();
  }
  walls(ctx, gx + 0.15, gy - 0.6, 0.4, 0.4, 0, 9, edo ? 'plaster' : 'board', { posts: false }); // (the gatekeeper's hut)
  roof(ctx, [gx + 0.15, gy - 0.6, gx + 0.55, gy - 0.2], 9, 5, 0.06, edo ? 'tile' : 'stoneBoard');
  if (!edo) { // (the kagaribi: an iron basket on a tripod, a fire in it after dark)
    const [bx, by] = iso(gx - 0.2, gy + 1, 0);
    ctx.strokeStyle = dim('#2e2a26'); ctx.lineWidth = 1;
    ctx.beginPath(); for (const dx of [-2, 0, 2]) { ctx.moveTo(bx + dx * 1.5, by); ctx.lineTo(bx, by - 10); } ctx.stroke();
    ellipse(ctx, bx, by - 11, 3, 1.4, dim('#2e2a26'));
    if (night()) { glow(ctx, bx, by - 13, 30, alpha('#ff8a3a', 0.6 * darkness())); ellipse(ctx, bx, by - 14, 2, 3, '#ffb24a'); }
  }
}

// ---------- the town's middle ----------

/** The town's middle (City's civic square): Edo/Sengoku's kōsatsu and pine; Meiji's newspaper board, red postbox, gas lamp, telegraph pole and willow. */
function middle(ctx, era, t = 0) {
  if (era === 'meiji') {
    box(ctx, -0.7, -0.3, 1.6, 0.7, 4, faceCols(dim(mat('brick'))), 0);
    box(ctx, -0.74, -0.34, 1.68, 0.78, 1, faceCols(dim(mat('mortar'))), 4);
    for (const u of [-0.5, 0.65]) box(ctx, u - 0.04, 0.02, 0.08, 0.08, 22, faceCols(dim(mat('iron'))), 5);
    box(ctx, -0.56, -0.04, 1.28, 0.16, 13, faceCols(dim(mat('darkwood'))), 13);
    poly(ctx, [iso(-0.48, 0.13, 24.8), iso(0.64, 0.13, 24.8), iso(0.64, 0.13, 14.2), iso(-0.48, 0.13, 14.2)], dim('#f4efe2'));
    ctx.fillStyle = dim('#2a2c32');
    for (let i = 0; i < 4; i++) { const [px, py] = iso(-0.34 + i * 0.26, 0.14, 23); ctx.fillRect(px - 1.2, py, 2.4, 7.5); }
    box(ctx, -0.62, -0.08, 1.4, 0.24, 1.8, faceCols(dim(mat('copper'))), 26);
    postbox(ctx, 1.15, 0.35);
    telegraphPole(ctx, -1.1, -0.6, 38);
    gasLamp(ctx, { gx: 0.9, gy: 1.4 }, t);
    tree(ctx, ...iso(2.2, 2.2), 1.8, 1, 'meiji');
    return;
  }
  box(ctx, -0.6, -0.2, 1.4, 0.5, 5, faceCols(dim(mat('cutStone'))), 0);
  ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 2; ctx.beginPath();
  for (const u of [-0.5, 0.7]) { ctx.moveTo(...iso(u, 0.05, 5)); ctx.lineTo(...iso(u, 0.05, 30)); }
  ctx.stroke();
  poly(ctx, [iso(-0.5, 0.05, 28), iso(0.7, 0.05, 28), iso(0.7, 0.05, 14), iso(-0.5, 0.05, 14)], dim(era === 'edo' ? '#e8dcc0' : '#cdb88e'));
  ctx.fillStyle = dim('#3a3530');
  for (let i = 0; i < 5; i++) { const [px, py] = iso(-0.38 + i * 0.24, 0.06, 26); ctx.fillRect(px - 0.6, py, 1.2, 9); } // (its notices, in brush)
  roof(ctx, [-0.6, -0.08, 0.8, 0.18], 30, 5, 0.1, era === 'edo' ? 'tile' : 'board');
  tree(ctx, ...iso(2.2, 2.2), 1.8, 1, era);
}

/** Meiji ward-corner street furniture (replacing Edo's abolished kido gate, M37–M38): telegraph pole, red postbox and newspaper board. */
function meijiCorner(ctx, gx, gy) {
  once(ctx, 'corner|meiji', gx, gy, [-50, -56, 50, 40], (c) => {
    telegraphPole(c, gx + 0.05, gy + 0.1, 34);
    postbox(c, gx - 0.12, gy + 0.55);
    box(c, gx + 0.16, gy - 0.45, 0.44, 0.12, 14, faceCols(dim(mat('darkwood'))), 0);
    poly(c, [iso(gx + 0.2, gy - 0.32, 12.8), iso(gx + 0.56, gy - 0.32, 12.8), iso(gx + 0.56, gy - 0.32, 5.5), iso(gx + 0.2, gy - 0.32, 5.5)], dim('#f4efe2'));
    box(c, gx + 0.13, gy - 0.48, 0.5, 0.18, 1.3, faceCols(dim(mat('copper'))), 14);
  });
}

// ---------- the hooks ----------

/** The era's ways hooks over City's: its decor drawn, gas lamps in Meiji (none in Edo/Sengoku), a ward's scenery. */
function eraScenery(era, city, underItem = () => false) {
  const meiji = era === 'meiji';
  return {
    drawDecor(ctx, d, t) {
      if (underItem(d.gx, d.gy)) return undefined;
      const [x, y] = iso(d.gx, d.gy);
      if (d.type === 'tree' || d.type === 'palm') return tree(ctx, x, y, d.s || 1, d.gx, era);
      if (d.type === 'house') return house(ctx, d, era);
      if (d.type === 'farm') return farmhouse(ctx, d, era);
      if (d.type === 'cow' || d.type === 'sheep') return beast(ctx, d, era);
      if (d.type === 'flood' || d.type === 'lorry' || d.type === 'boxes') return estateDecor(ctx, d, era); // (an estate: the era's quarter)
      return city.ways.drawDecor(ctx, d, t); // (shrubs, flowers)
    },
    drawLamp: meiji ? (ctx, l, t) => { if (!underItem(l.gx, l.gy)) gasLamp(ctx, l, t); } : () => {},
    drawCenter: (ctx, t) => middle(ctx, era, t),
    plotScenery(p, lot) {
      const drop = meiji ? ['car', 'lorry', 'bays'] : ['car', 'lorry', 'bays', 'lamp'];
      const out = (city.headquarters.plotScenery(p, lot) || []).filter((s) => !drop.includes(s.kind))
        .map((s) => {
          if (s.kind === 'tree') return { ...s, draw: (ctx) => { const [gx, gy] = s.at || [p.ox + 0.5, p.oy + 0.5]; tree(ctx, ...iso(gx, gy), 0.8, gx, era); } };
          if (meiji && s.kind === 'lamp') return { ...s, draw: (ctx, t) => gasLamp(ctx, { gx: s.at ? s.at[0] : p.ox + 5, gy: s.at ? s.at[1] : p.oy + 9.5 }, t) };
          return s;
        });
      if (meiji) out.push({ kind: 'postbox', d: p.ox + p.oy + 10.5, draw: (ctx) => meijiCorner(ctx, p.ox + 10.5, p.oy + 9.2) });
      else out.push({ kind: 'kido', d: p.ox + p.oy + 10.5, draw: (ctx) => kido(ctx, p.ox + 10.6, p.oy + 9.2, era) });
      if (zoneOf(p.key) === 'industry') { // (an industrial ward: its works in the yard, the keep/kenchō as ever)
        const [wx, wy] = worksAt(p);
        out.push({ kind: 'works', d: wx + wy + 1.6, draw: (ctx, t) => drawWorks(ctx, wx, wy, worksOf(p, era), era, t || 0) });
      } else { // (a ward zoned residential, commercial, harbor or civic: its zone's piece in the same place, yards.js)
        const y = yardOf(p, era, zoneOf(p.key));
        if (y) { const [wx, wy] = worksAt(p); out.push({ kind: 'yard', d: wx + wy + 1.6, draw: (ctx, t) => drawYard(ctx, wx, wy, y.kind, era, t || 0) }); }
      }
      return out;
    },
  };
}

export { eraScenery, tree, house, farmhouse, kido, gasLamp, telegraphPole, postbox };
