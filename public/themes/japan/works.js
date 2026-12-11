// Japan's industry (docs/specs/japan-theme.md §5.3–5.4): never by swapping an agent's building or the keep. An
// industrial ward shows its zone in the yard round the keep: one of the era's five works, by the ward's seed. An
// industrial estate (a cell of suburb or country zoned industrial) is the era's quarter.
//   Edo works: dyers' works, a climbing kiln (noborigama), a sake brewery (white kura, its sugidama), a waterwheel
//     mill, a timber yard. Its estate: a wholesalers' (tonya) quarter: kura in rows, carts in the bays, casks and bales.
//   Sengoku works: a gun smithy (teppō kaji), a single-chamber kiln (ōgama), a board sake brewery, a waterwheel mill,
//     post-horse stables (tenma). Its estate: a free market (rakuichi): open stalls, awnings, goods on mats.
import { iso, hash, hash2, ellipse, poly, glow, alpha, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, roof, walls, lattice, namakoSkirt } from '../../fieldguide/japan.js';
import { packhorse } from './traffic.js';

const KINDS = { edo: ['dyers', 'kiln', 'brewery', 'mill', 'timber'], sengoku: ['smithy', 'kiln', 'brewery', 'mill', 'stables'] };
const night = () => darkness() > 0.3;
/** Smoke rising from screen (x, y), drifting (t: the time). */
function smoke(ctx, x, y, t, k = 1) {
  for (let i = 0; i < 4; i++) {
    const r = (t * 0.6 + i * 0.25) % 1;
    ellipse(ctx, x + r * 10 + i, y - r * 30, (3 + r * 6) * k, (2.4 + r * 4) * k, `rgba(220,220,214,${0.5 * (1 - r)})`);
  }
}
/** A waterwheel on the +x face at (gx, gy), r its radius in pixels, turning. */
function wheel(ctx, gx, gy, z, r, t) {
  const [cx, cy] = iso(gx, gy, z);
  ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.5, r, 0, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + t * 0.8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r); ctx.stroke(); }
}

/** One works at (x, y) on the map (its top corner; about 2 by 1.7 squares), of kind, for era. */
function drawWorks(ctx, x, y, kind, era, t = 0, seed = 0) {
  const edo = era === 'edo';
  switch (kind) {
    case 'dyers': { // (a long shed, and cloth hung to dry from tall poles, in the dyes)
      walls(ctx, x, y, 1.2, 0.8, 0, 10, 'timber', { n: 4, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.2, y + 0.8], 10, 6, 0.1, 'board');
      const dyes = ['#2e4a7a', '#a8332a', '#6a3d7a', '#d6b43c'];
      for (let i = 0; i < 4; i++) {
        const gx = x + 1.35 + (i % 2) * 0.3;
        const gy = y + 0.1 + i * 0.4;
        const [px, py] = iso(gx, gy, 26);
        ctx.fillStyle = dim(mat('bamboo')); ctx.fillRect(px - 0.6, py, 1.2, 26);
        poly(ctx, [[px, py + 1], [px + 3, py + 1], [px + 3 + Math.sin(t + i), py + 22], [px, py + 22]], dim(dyes[i]));
      }
      break;
    }
    case 'kiln': { // (Edo: a climbing kiln's chambers stepping up the slope; Sengoku: one domed chamber)
      if (edo) for (let i = 0; i < 4; i++) {
        box(ctx, x + i * 0.4, y + 0.3, 0.42, 0.7, 6 + i * 2, faceCols(dim('#9a6a4a')), i * 3);
        const [px, py] = iso(x + i * 0.4 + 0.21, y + 0.65, 9 + i * 5);
        ellipse(ctx, px, py, 5, 2.4, dim('#7a4a30'));
      } else {
        const [px, py] = iso(x + 0.9, y + 0.85, 0);
        ellipse(ctx, px, py - 9, 22, 14, dim('#8a5a3a'));
        ellipse(ctx, px - 4, py - 14, 12, 7, dim('#9a6a4a'));
      }
      const [sx, sy] = iso(x + (edo ? 1.6 : 0.9), y + 0.6, edo ? 22 : 24);
      smoke(ctx, sx, sy, t);
      if (night()) glow(ctx, ...iso(x + 0.4, y + 1.05, 4), 18, alpha('#ff8a3a', 0.6 * darkness()));
      break;
    }
    case 'brewery': { // (Edo: a white kura and its sugidama; Sengoku: a board brewhouse; casks out front)
      if (edo) { walls(ctx, x, y, 1.3, 1, 0, 20, 'plaster', { posts: false }); namakoSkirt(ctx, x, y, 1.3, 1, 0, 6); roof(ctx, [x, y, x + 1.3, y + 1], 20, 9, 0.12, 'tile'); }
      else { walls(ctx, x, y, 1.3, 1, 0, 14, 'board', { n: 4, post: 'darkwood' }); roof(ctx, [x, y, x + 1.3, y + 1], 14, 8, 0.12, 'stoneBoard'); }
      const [bx, by] = iso(x + 0.3, y + 1.05, 12);
      ellipse(ctx, bx, by, 4, 4, dim('#5f7a3a')); ellipse(ctx, bx - 1, by - 1, 2, 2, dim('#7f9a4a'));
      for (const u of [1.45, 1.75]) box(ctx, x + u, y + 0.6, 0.24, 0.24, 6, faceCols(dim('#b98f5a')));
      break;
    }
    case 'mill': { // (a mill house on its race, its waterwheel turning)
      walls(ctx, x, y, 1.2, 1, 0, 14, 'timber', { n: 3, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.2, y + 1], 14, 10, 0.12, edo ? 'tile' : 'thatch');
      poly(ctx, [iso(x + 1.25, y - 0.2), iso(x + 1.6, y - 0.2), iso(x + 1.6, y + 1.4), iso(x + 1.25, y + 1.4)], dim('#3e9fa8'));
      wheel(ctx, x + 1.3, y + 0.5, 8, 9, t);
      break;
    }
    case 'timber': { // (a shed, and logs stacked to season)
      walls(ctx, x, y, 0.8, 0.8, 0, 10, 'timber', { n: 2, post: 'darkwood' });
      roof(ctx, [x, y, x + 0.8, y + 0.8], 10, 5, 0.1, 'board');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) {
        const [px, py] = iso(x + 1, y + 0.3 + j * 0.28 + i * 0.14, 2 + i * 4);
        ellipse(ctx, px, py, 8, 2.2, dim('#a67c52'));
        ellipse(ctx, px + 7, py - 2, 1.8, 2.2, dim('#d6b07a'));
      }
      break;
    }
    case 'smithy': { // (a forge shed, its chimney smoking, its fire showing)
      walls(ctx, x, y, 1.2, 0.9, 0, 11, 'board', { n: 3, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.2, y + 0.9], 11, 7, 0.1, 'stoneBoard');
      box(ctx, x + 0.9, y + 0.1, 0.2, 0.2, 26, faceCols(dim(mat('roughStone'))));
      smoke(ctx, ...iso(x + 1, y + 0.2, 28), t, 0.8);
      const [fx, fy] = iso(x + 0.5, y + 0.9, 4);
      glow(ctx, fx, fy, 14, alpha('#ff7a2a', night() ? 0.7 : 0.3));
      break;
    }
    case 'stables': { // (a long stable, its ponies at the rail)
      walls(ctx, x, y, 1.6, 0.6, 0, 9, 'board', { n: 5, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.6, y + 0.6], 9, 6, 0.1, 'thatch');
      for (const u of [0.3, 0.8, 1.3]) packhorse(ctx, x + u, y + 1, 'S', '#8a6a4a');
      break;
    }
    default: break;
  }
}

/** The works of industrial ward p: the era's, by its seed, in its yard (out front of the keep, to its left). */
const worksOf = (p, era) => KINDS[era][hash(String(p.key || '')) % KINDS[era].length];
const worksAt = (p) => [p.ox + 0.15, p.oy + 4.65];

/** What stands in an era's estate, for City's estate decor d: kura rows, carts and goods (Edo); stalls, awnings, mats (Sengoku). */
function estateDecor(ctx, d, era) {
  const { gx, gy } = d;
  if (d.type === 'flood') { // (a lantern post at the bays' corner, in place of a floodlight)
    const [x, y] = iso(gx, gy);
    ctx.fillStyle = dim(mat('pole')); ctx.fillRect(x - 0.7, y - 18, 1.4, 18);
    if (night()) glow(ctx, x, y - 18, 22, alpha(mat('lampLight'), 0.5 * darkness()));
    return;
  }
  if (d.type === 'lorry') { // (a cart in its bay, or a pony)
    if (era === 'sengoku') return packhorse(ctx, gx, gy, d.along === 'x' ? 'E' : 'S', '#d8c48a');
    box(ctx, gx - 0.25, gy - 0.15, 0.5, 0.3, 2, faceCols(dim('#a8865a')), 4);
    for (const v of [-0.14, 0.14]) { const [wx, wy] = iso(gx, gy + v, 3); ellipse(ctx, wx, wy, 2.4, 3.2, dim('#5a4030')); }
    return box(ctx, gx - 0.15, gy - 0.1, 0.3, 0.2, 4, faceCols(dim('#d8c48a')), 6);
  }
  if (era === 'edo') { // (a kura of the row, its casks and bales out front)
    walls(ctx, gx - 0.35, gy - 0.35, 0.7, 0.6, 0, 16, 'plaster', { posts: false });
    namakoSkirt(ctx, gx - 0.35, gy - 0.35, 0.7, 0.6, 0, 5);
    roof(ctx, [gx - 0.35, gy - 0.35, gx + 0.35, gy + 0.25], 16, 7, 0.1, 'tile');
    const [px, py] = iso(gx + 0.1, gy + 0.4);
    ellipse(ctx, px, py - 3, 2.6, 3, dim('#b98f5a'));
    return poly(ctx, [[px + 4, py], [px + 10, py], [px + 10, py - 4], [px + 4, py - 4]], dim('#d8c48a'));
  }
  // (Sengoku: a stall, its awning, its goods on a mat before it)
  const cloth = ['#c8422c', '#2e4a7a', '#d9b43c', '#3f7a4a'][Math.floor(hash2(gx, gy) * 4)];
  box(ctx, gx - 0.3, gy - 0.25, 0.6, 0.4, 5, faceCols(dim(mat('board'))), 0);
  poly(ctx, [iso(gx - 0.4, gy - 0.3, 11), iso(gx + 0.4, gy - 0.3, 11), iso(gx + 0.4, gy + 0.3, 8), iso(gx - 0.4, gy + 0.3, 8)], dim(cloth));
  poly(ctx, [iso(gx - 0.3, gy + 0.3), iso(gx + 0.3, gy + 0.3), iso(gx + 0.3, gy + 0.6), iso(gx - 0.3, gy + 0.6)], dim('#c9b48a'));
  for (const u of [-0.15, 0.05, 0.2]) { const [px, py] = iso(gx + u, gy + 0.45); ellipse(ctx, px, py - 1.5, 2, 1.6, dim(['#a8332a', '#d6b43c', '#6f9a3a'][Math.floor(hash2(u * 9, gx) * 3)])); }
}

export { KINDS, drawWorks, worksOf, worksAt, estateDecor };
