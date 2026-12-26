// Japan's industry (docs/specs/japan-theme.md §5.3–5.4): never by swapping an agent's building or the keep. An
// industrial ward shows its zone in the yard round the keep: one of the era's five works, by the ward's seed. An
// industrial estate (a cell of suburb or country zoned industrial) is the era's quarter.
//   Edo works: dyers' works, a climbing kiln (noborigama), a sake brewery (white kura, its sugidama), a waterwheel
//     mill, a timber yard. Its estate: a wholesalers' (tonya) quarter: kura in rows, carts in the bays, casks and bales.
//   Sengoku works: a gun smithy (teppō kaji), a single-chamber kiln (ōgama), a board sake brewery, a waterwheel mill,
//     post-horse stables (tenma). Its estate: a free market (rakuichi): open stalls, awnings, goods on mats.
import { iso, hash, hash2, ellipse, poly, glow, alpha, faceCols, quadOnY, quadOnX } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, roof, walls, lattice, namakoSkirt } from '../../fieldguide/japan.js';
import { packhorse } from './traffic.js';

const KINDS = {
  edo: ['dyers', 'kiln', 'brewery', 'mill', 'timber'],
  sengoku: ['smithy', 'kiln', 'brewery', 'mill', 'stables'],
  meiji: ['silkmill', 'brickkiln', 'brewery', 'ricemill', 'warehouse'],
};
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

/** Meiji's five works (M42): silk-reeling mill, Hoffmann brick kiln, steam brewery, steam rice mill, Yokohama red-brick warehouse. */
function drawMeijiWorks(ctx, x, y, kind, t) {
  const win = night() ? mat('shoji') : dim(mat('glass'));
  switch (kind) {
    case 'silkmill': { // (Tomioka-style brick-and-timber-frame silk-reeling filature with clerestory and smoking boiler stack)
      walls(ctx, x, y + 0.15, 1.55, 0.9, 0, 14, 'brick', { n: 5, post: 'mortar' });
      for (let i = 0; i < 4; i++) quadOnY(ctx, y + 1.055, x + 0.1 + i * 0.36, x + 0.32 + i * 0.36, 3, 11.5, win);
      roof(ctx, [x, y + 0.15, x + 1.55, y + 1.05], 14, 7, 0.1, 'tile');
      walls(ctx, x + 0.3, y + 0.42, 0.95, 0.36, 18, 4, 'stucco', { posts: false });
      roof(ctx, [x + 0.3, y + 0.42, x + 1.25, y + 0.78], 22, 3.5, 0.06, 'tile');
      box(ctx, x + 1.62, y + 0.18, 0.22, 0.22, 34, faceCols(dim(mat('brick'))), 0);
      box(ctx, x + 1.6, y + 0.16, 0.26, 0.26, 1.6, faceCols(dim(mat('mortar'))), 34);
      smoke(ctx, ...iso(x + 1.73, y + 0.29, 36), t, 0.95);
      break;
    }
    case 'brickkiln': { // (Hoffmann ring kiln with arched firing chambers and tall tapering brick chimney)
      walls(ctx, x + 0.05, y + 0.3, 1.5, 0.9, 0, 11, 'brick', { posts: false });
      roof(ctx, [x + 0.05, y + 0.3, x + 1.55, y + 1.2], 11, 5, 0.08, 'tile');
      for (let i = 0; i < 4; i++) {
        const u = x + 0.22 + i * 0.34;
        quadOnY(ctx, y + 1.205, u, u + 0.18, 0, 6.5, night() ? '#ff8a3a' : dim('#32201a'));
      }
      box(ctx, x + 0.68, y + 0.58, 0.26, 0.26, 40, faceCols(dim(mat('brick'))), 0);
      box(ctx, x + 0.66, y + 0.56, 0.3, 0.3, 1.8, faceCols(dim(mat('mortar'))), 40);
      smoke(ctx, ...iso(x + 0.81, y + 0.71, 42), t, 1.1);
      if (night()) glow(ctx, ...iso(x + 0.8, y + 1.22, 3), 20, alpha('#ff8a3a', 0.55 * darkness()));
      break;
    }
    case 'brewery': { // (sake brewery modernised to steam: red-brick boiler house + white kura with sugidama + brick chimney)
      walls(ctx, x, y, 0.95, 0.95, 0, 18, 'plaster', { posts: false });
      namakoSkirt(ctx, x, y, 0.95, 0.95, 0, 5.5);
      roof(ctx, [x, y, x + 0.95, y + 0.95], 18, 8, 0.1, 'tile');
      walls(ctx, x + 0.98, y + 0.15, 0.72, 0.8, 0, 13, 'brick', { posts: false });
      roof(ctx, [x + 0.98, y + 0.15, x + 1.7, y + 0.95], 13, 6, 0.08, 'tile');
      box(ctx, x + 1.48, y + 0.02, 0.2, 0.2, 32, faceCols(dim(mat('brick'))), 0);
      smoke(ctx, ...iso(x + 1.58, y + 0.12, 33), t, 0.85);
      const [bx, by] = iso(x + 0.28, y + 1.0, 12);
      ellipse(ctx, bx, by, 3.8, 3.8, dim('#5f7a3a'));
      for (const u of [1.1, 1.42]) box(ctx, x + u, y + 1.06, 0.22, 0.22, 5.5, faceCols(dim('#b98f5a')));
      break;
    }
    case 'ricemill': { // (steam rice mill: brick engine shed, timber grain loft, straw rice bales and iron exhaust pipe)
      walls(ctx, x, y + 0.1, 1.25, 0.95, 0, 15, 'brick', { posts: false });
      quadOnY(ctx, y + 1.055, x + 0.2, x + 0.55, 4, 11, win);
      roof(ctx, [x, y + 0.1, x + 1.25, y + 1.05], 15, 8, 0.1, 'tile');
      box(ctx, x + 1.08, y + 0.02, 0.14, 0.14, 29, faceCols(dim(mat('iron'))), 0);
      smoke(ctx, ...iso(x + 1.15, y + 0.09, 30), t, 0.75);
      for (const [u, z] of [[1.35, 0], [1.62, 0], [1.48, 4]]) {
        box(ctx, x + u, y + 0.55, 0.24, 0.34, 4, faceCols(dim('#d8c48a')), z);
      }
      break;
    }
    default: { // ('warehouse': Yokohama red-brick bonded warehouse with stone quoins & iron shutters)
      walls(ctx, x, y + 0.1, 1.55, 0.95, 0, 19, 'brick', { posts: false });
      box(ctx, x - 0.02, y + 0.08, 1.59, 0.99, 1.3, faceCols(dim(mat('mortar'))), 10);
      for (const u of [0.22, 0.7, 1.16]) {
        quadOnY(ctx, y + 1.055, x + u, x + u + 0.22, 0, 8, dim(mat('iron')));
        quadOnY(ctx, y + 1.055, x + u + 0.02, x + u + 0.2, 12, 16.5, win);
      }
      roof(ctx, [x, y + 0.1, x + 1.55, y + 1.05], 19, 8, 0.12, 'tile');
      for (const u of [0.3, 0.85]) box(ctx, x + u, y + 1.16, 0.3, 0.24, 4.2, faceCols(dim('#c69c68')));
      break;
    }
  }
}

/** One works at (x, y) on the map (its top corner; about 2 by 1.7 squares), of kind, for era. */
function drawWorks(ctx, x, y, kind, era, t = 0, seed = 0) {
  if (era === 'meiji') return drawMeijiWorks(ctx, x, y, kind, t);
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

/** What stands in an era's estate, for City's estate decor d: Meiji's foreign-settlement bund; Edo's kura rows; Sengoku's stalls. */
function estateDecor(ctx, d, era) {
  const { gx, gy } = d;
  if (era === 'meiji') {
    // M42: foreign settlement bund — cast-iron gas lamps & treaty flags, horse dray wagons, red-brick godowns & white hongs
    if (d.type === 'flood') {
      const [x, y] = iso(gx, gy);
      ctx.fillStyle = dim(mat('iron')); ctx.fillRect(x - 0.8, y - 24, 1.6, 24);
      poly(ctx, [[x + 0.8, y - 23], [x + 9, y - 21], [x + 9, y - 16], [x + 0.8, y - 17]], dim('#1d4e89'));
      if (night()) glow(ctx, x, y - 22, 24, alpha(mat('lampLight'), 0.52 * darkness()));
      return;
    }
    if (d.type === 'lorry') {
      packhorse(ctx, gx + 0.28, gy, d.along === 'x' ? 'E' : 'S', '#5c3d28');
      box(ctx, gx - 0.26, gy - 0.16, 0.48, 0.32, 2.2, faceCols(dim('#7a5838')), 4);
      for (const v of [-0.16, 0.16]) { const [wx, wy] = iso(gx - 0.04, gy + v, 3); ellipse(ctx, wx, wy, 2.6, 3.4, dim(mat('iron'))); }
      return box(ctx, gx - 0.18, gy - 0.11, 0.32, 0.22, 4.2, faceCols(dim('#c89f68')), 6.2);
    }
    const hong = hash2(gx, gy) < 0.42;
    walls(ctx, gx - 0.36, gy - 0.34, 0.72, 0.62, 0, 16, hong ? 'stucco' : 'brick', { posts: false });
    box(ctx, gx - 0.38, gy - 0.36, 0.76, 0.66, 1.2, faceCols(dim(mat('mortar'))), 9);
    quadOnY(ctx, gy + 0.285, gx - 0.2, gx + 0.2, 10.5, 14.5, night() ? mat('shoji') : dim(mat('glass')));
    roof(ctx, [gx - 0.36, gy - 0.34, gx + 0.36, gy + 0.28], 16, 6.5, 0.1, 'tile');
    return box(ctx, gx + 0.08, gy + 0.35, 0.24, 0.2, 3.6, faceCols(dim('#c69c68')));
  }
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
