// Roman's zones and industry (R42–R43): an industrial lot shows one of five works by seed (fullery, brick and tile
// kiln, olive press, watermill, warehouses); the other four zones show one yard piece by seed (residential, commercial,
// harbor, civic). Agents stay domus and the basilica stays (except the industrial collegium).
import { iso, hash, hash2, ellipse, poly, glow, alpha, faceCols, quadOnY } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, base as stoneBase } from '../../../fieldguide/japan.js';

const T = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const WORKS = ['fullery', 'kiln', 'olivepress', 'watermill', 'warehouses'];
const YARDS = {
  residential: ['insula', 'lacus', 'compitum', 'garden', 'cistern'],
  commercial: ['tabernae', 'macellum', 'bakery', 'barber', 'bookseller'],
  harbor: ['corbita', 'quayhorrea', 'pharos', 'garum', 'boatsheds'],
  civic: ['temple', 'curia', 'school', 'rostra', 'library'],
};
const worksOf = (p) => WORKS[hash(String(p.key || '')) % WORKS.length];
const worksAt = (p) => [p.ox + 0.15, p.oy + 4.65];
const yardOf = (p, zone) => { const list = YARDS[zone]; return list ? list[hash(String(p.key || '') + zone) % list.length] : null; };

function smoke(ctx, x, y, t, col = '224,220,210') {
  for (let i = 0; i < 4; i++) {
    const r = (t * 0.5 + i * 0.25) % 1;
    ellipse(ctx, x + r * 8, y - r * 24, 3 + r * 5, 2 + r * 4, `rgba(${col},${0.45 * (1 - r)})`);
  }
}
function water(ctx, x0, y0, x1, y1, col = '#3e9fa8') {
  poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim(col));
}
function tileRoof(ctx, x0, y0, x1, y1, z, rise, kind = 'tile') {
  return roof(ctx, [x0, y0, x1, y1], z, rise, 0.1, kind);
}
function roundTree(ctx, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = T('trunk'); ctx.fillRect(x - 1.2, y - 13 * s, 2.4, 13 * s);
  for (const [dx, dy, r] of [[-4, 13, 8], [4, 16, 7], [0, 21, 6]]) ellipse(ctx, x + dx * s, y - dy * s, r * s, r * 0.55 * s, T('leaf'));
}
function cypress(ctx, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = T('trunk'); ctx.fillRect(x - 0.9, y - 5 * s, 1.8, 5 * s);
  ellipse(ctx, x, y - 18 * s, 4.2 * s, 14 * s, T('leaf'));
  ellipse(ctx, x - 1, y - 20 * s, 2.4 * s, 10 * s, T('leafLight'));
}
function statue(ctx, gx, gy, z = 0) {
  const [x, y] = iso(gx, gy, z);
  ctx.fillStyle = T('marble'); ctx.fillRect(x - 2, y - 12, 4, 12);
  ellipse(ctx, x, y - 14, 1.7, 1.9, T('marble'));
}

// ---------- the five works ----------
function drawWork(ctx, x, y, kind, t, seed) {
  switch (kind) {
    case 'fullery': { // fullers' vats and drying frames
      walls(ctx, x, y, 1.0, 0.8, 0, 11, 'stuccoWhite', { n: 3, post: 'timber' });
      tileRoof(ctx, x, y, x + 1.0, y + 0.8, 11, 6);
      for (let i = 0; i < 3; i++) { const [vx, vy] = iso(x + 1.25 + (i % 2) * 0.3, y + 0.2 + i * 0.25, 4); ellipse(ctx, vx, vy, 5, 3, T('travertine')); ellipse(ctx, vx, vy - 1, 4, 2.2, dim('#6d9ab8')); }
      for (const u of [0.2, 0.8]) { const [px, py] = iso(x + 1.45, y + u, 20); ctx.fillStyle = T('timber'); ctx.fillRect(px - 0.7, py - 20, 1.4, 20); }
      poly(ctx, [iso(x + 1.45, y + 0.15, 20), iso(x + 1.45, y + 0.85, 20), iso(x + 1.45, y + 0.85, 12), iso(x + 1.45, y + 0.15, 12)], dim('#d9c9a8'));
      break;
    }
    case 'kiln': { // brick and tile kiln: a domed oven and a chimney
      const [px, py] = iso(x + 0.9, y + 0.9);
      ellipse(ctx, px, py - 10, 20, 13, T('brick'));
      ellipse(ctx, px - 4, py - 14, 10, 7, T('terracotta'));
      box(ctx, x + 1.3, y + 0.25, 0.25, 0.25, 30, faceCols(T('brick')));
      smoke(ctx, ...iso(x + 1.42, y + 0.37, 32), t);
      if (lit()) { const [fx, fy] = iso(x + 0.55, y + 1.0, 4); glow(ctx, fx, fy, 16, alpha('#ff8a3a', 0.55 * darkness())); }
      break;
    }
    case 'olivepress': { // presses, baskets of olives and jars
      walls(ctx, x, y, 1.1, 0.8, 0, 12, 'brick', { n: 3, post: 'timber' });
      tileRoof(ctx, x, y, x + 1.1, y + 0.8, 12, 6);
      for (const u of [0.25, 0.55, 0.85]) { const [jx, jy] = iso(x + 1.35, y + u, 2); ellipse(ctx, jx, jy - 4, 4, 6, dim('#b98f5a')); }
      box(ctx, x + 0.35, y + 0.95, 0.55, 0.3, 5, faceCols(T('timber')));
      break;
    }
    case 'watermill': { // mill house on a race, its wheel turning
      walls(ctx, x, y, 1.2, 0.9, 0, 13, 'stuccoWhite', { n: 3, post: 'timber' });
      tileRoof(ctx, x, y, x + 1.2, y + 0.9, 13, 7);
      water(ctx, x + 1.25, y - 0.1, x + 1.7, y + 1.5);
      const [cx, cy] = iso(x + 1.35, y + 0.55, 8);
      ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(cx, cy, 5, 9, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + t; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 5, cy + Math.sin(a) * 9); ctx.stroke(); }
      break;
    }
    default: { // warehouses: brick horrea with stacked amphorae
      walls(ctx, x, y, 1.4, 0.9, 0, 16, 'brick', { n: 4, post: 'timber' });
      tileRoof(ctx, x, y, x + 1.4, y + 0.9, 16, 7);
      for (let i = 0; i < 4; i++) { const [ax, ay] = iso(x + 0.3 + (i % 2) * 0.3, y + 1.1 + (i >> 1) * 0.2, 2); ellipse(ctx, ax, ay - 4, 3, 5, dim('#b98f5a')); }
      break;
    }
  }
}

// ---------- the yard pieces ----------
function drawPiece(ctx, x, y, kind, t) {
  switch (kind) {
    // residential
    case 'insula': { // apartment house: three storeys, tabernae below, balconies
      walls(ctx, x + 0.25, y + 0.2, 1.2, 1.0, 0, 30, 'brick', { n: 3, post: 'timber' });
      for (let i = 0; i < 3; i++) quadOnY(ctx, y + 1.2, x + 0.4 + i * 0.35, x + 0.62 + i * 0.35, 18, 25, lit() ? '#ffd58a' : dim('#3a2c24'));
      tileRoof(ctx, x + 0.25, y + 0.2, x + 1.45, y + 1.2, 30, 8);
      break;
    }
    case 'lacus': { // street fountain and washing yard
      box(ctx, x + 0.7, y + 0.7, 0.7, 0.5, 6, faceCols(T('travertine')));
      poly(ctx, [iso(x + 0.76, y + 0.76, 6), iso(x + 1.34, y + 0.76, 6), iso(x + 1.34, y + 1.14, 6), iso(x + 0.76, y + 1.14, 6)], dim('#6d9ab8'));
      const [px, py] = iso(x + 1.05, y + 0.95, 10); ellipse(ctx, px, py, 3, 3, T('bronze'));
      cypress(ctx, x + 0.3, y + 0.4, 0.7);
      break;
    }
    case 'compitum': { // crossroads shrine: a little aedicula with garlands
      box(ctx, x + 0.7, y + 0.6, 0.6, 0.45, 10, faceCols(T('marble')));
      for (const u of [0.72, 1.18]) { const [px, py] = iso(x + u, y + 1.05, 0); ctx.fillStyle = T('marble'); ctx.fillRect(px - 1.5, py - 14, 3, 14); }
      poly(ctx, [iso(x + 0.62, y + 1.05, 14), iso(x + 1.38, y + 1.05, 14), iso(x + 1.0, y + 1.05, 20)], T('terracotta'));
      ellipse(ctx, ...iso(x + 1.0, y + 0.85, 8), 2, 2, T('gold'));
      break;
    }
    case 'garden': { // vegetable garden with beds
      poly(ctx, [iso(x + 0.3, y + 0.3), iso(x + 1.7, y + 0.3), iso(x + 1.7, y + 1.6), iso(x + 0.3, y + 1.6)], dim('#7f9a4e'));
      for (let i = 0; i < 3; i++) box(ctx, x + 0.45, y + 0.45 + i * 0.35, 1.1, 0.18, 2, faceCols(dim('#6a5a3e')));
      roundTree(ctx, x + 1.4, y + 0.5, 0.8);
      break;
    }
    case 'cistern': { // roofed cistern
      box(ctx, x + 0.35, y + 0.4, 1.1, 0.9, 10, faceCols(T('travertine')));
      tileRoof(ctx, x + 0.35, y + 0.4, x + 1.45, y + 1.3, 10, 6);
      break;
    }
    // commercial
    case 'tabernae': { // a row of shops with awnings
      walls(ctx, x + 0.2, y + 0.3, 1.5, 0.75, 0, 12, 'stuccoWhite', { n: 4, post: 'timber' });
      for (const [i, c] of ['#a8332a', '#d6b43c', '#2e4a7a'].entries()) {
        const [ax, ay] = iso(x + 0.35 + i * 0.45, y + 1.1, 10);
        poly(ctx, [[ax, ay], [ax + 5, ay], [ax + 8, ay + 6], [ax + 3, ay + 6]], dim(c));
      }
      tileRoof(ctx, x + 0.2, y + 0.3, x + 1.7, y + 1.05, 12, 6);
      break;
    }
    case 'macellum': { // market hall with its round fountain house
      walls(ctx, x + 0.2, y + 0.2, 1.2, 0.8, 0, 12, 'travertine', { n: 4, post: 'timber' });
      tileRoof(ctx, x + 0.2, y + 0.2, x + 1.4, y + 1.0, 12, 7);
      const [fx, fy] = iso(x + 1.65, y + 0.95, 0);
      ellipse(ctx, fx, fy - 3, 12, 6, T('travertine'));
      ellipse(ctx, fx, fy - 4, 9, 4, dim('#6d9ab8'));
      break;
    }
    case 'bakery': { // bakery with a donkey mill
      walls(ctx, x + 0.2, y + 0.25, 0.9, 0.75, 0, 11, 'brick', { n: 3, post: 'timber' });
      tileRoof(ctx, x + 0.2, y + 0.25, x + 1.1, y + 1.0, 11, 6);
      const [mx, my] = iso(x + 1.45, y + 0.8, 5);
      ellipse(ctx, mx, my, 10, 5, T('travertine')); ellipse(ctx, mx, my - 2, 8, 4, T('marble'));
      box(ctx, x + 1.2, y + 0.7, 0.5, 0.18, 4, faceCols(T('timber')), 8);
      break;
    }
    case 'barber': { // barber's under a portico
      for (const u of [0.25, 1.7]) for (const v of [0.3, 1.3]) { const [px, py] = iso(x + u, y + v, 0); ctx.fillStyle = T('travertine'); ctx.fillRect(px - 1.3, py - 16, 2.6, 16); }
      box(ctx, x + 0.2, y + 0.2, 1.55, 1.25, 3, faceCols(T('travertine')), 16);
      for (const u of [0.55, 1.1]) { const [sx, sy] = iso(x + u, y + 1.1, 4); ellipse(ctx, sx, sy, 3, 2, T('timber')); statue(ctx, x + u, y + 1.2, 6); }
      break;
    }
    case 'bookseller': { // bookseller's: open front, scrolls in pigeonholes, a sign
      walls(ctx, x + 0.25, y + 0.35, 1.2, 0.75, 0, 12, 'stuccoWhite', { n: 3, post: 'timber' });
      for (let i = 0; i < 6; i++) { const [px, py] = iso(x + 0.35 + (i % 3) * 0.3, y + 1.12, 5 + Math.floor(i / 3) * 4); ctx.fillStyle = dim('#d9c48a'); ctx.fillRect(px - 2, py - 3, 4, 3); }
      tileRoof(ctx, x + 0.25, y + 0.35, x + 1.45, y + 1.1, 12, 6);
      break;
    }
    // harbor
    case 'corbita': { // merchant ship at a stone quay
      water(ctx, x, y, x + 0.9, y + 1.8);
      box(ctx, x + 0.9, y, 0.3, 1.8, 3, faceCols(T('travertine')));
      const [hx, hy] = iso(x + 0.45, y + 0.9, 2);
      poly(ctx, [[hx - 5, hy - 6], [hx + 5, hy - 10], [hx + 20, hy + 2], [hx - 6, hy + 8]], T('timber'));
      ctx.fillStyle = T('darkwood'); ctx.fillRect(hx + 2, hy - 34, 1.6, 30);
      poly(ctx, [[hx + 4, hy - 32], [hx + 20, hy - 28], [hx + 18, hy - 8], [hx + 4, hy - 10]], dim('#f0e6cf'));
      for (const u of [-.2, .3]) { const [ax, ay] = iso(x + 0.45, y + 0.9 + u, 4); ellipse(ctx, ax, ay, 2.3, 3.2, dim('#b98f5a')); }
      break;
    }
    case 'quayhorrea': { // quay warehouses
      water(ctx, x, y, x + 0.45, y + 1.8);
      box(ctx, x + 0.45, y, 0.12, 1.8, 3, faceCols(T('travertine')));
      for (let i = 0; i < 2; i++) {
        const yy = y + 0.1 + i * 0.85;
        walls(ctx, x + 0.75, yy, 0.9, 0.7, 0, 16, 'brick', { n: 3, post: 'timber' });
        tileRoof(ctx, x + 0.75, yy, x + 1.65, yy + 0.7, 16, 7);
      }
      break;
    }
    case 'pharos': { // lighthouse pharos at the harbour
      water(ctx, x, y, x + 0.75, y + 1.8);
      const top = stoneBase(ctx, [x + 0.7, y + 0.5, x + 1.55, y + 1.35], 0, 10, 'cut', 0.12);
      const cx = (top[0] + top[2]) / 2, cy = (top[1] + top[3]) / 2;
      box(ctx, cx - 0.16, cy - 0.16, 0.32, 0.32, 26, faceCols(T('travertine')), 10);
      box(ctx, cx - 0.22, cy - 0.22, 0.44, 0.44, 8, faceCols(lit() ? dim('#ffd890') : T('marble')), 36);
      if (lit()) glow(ctx, ...iso(cx, cy, 40), 45, alpha('#ffcf85', 0.65 * darkness()));
      tileRoof(ctx, cx - 0.26, cy - 0.26, cx + 0.26, cy + 0.26, 44, 6);
      break;
    }
    case 'garum': { // fish-salting tanks (garum)
      water(ctx, x, y, x + 0.5, y + 1.8);
      for (let i = 0; i < 4; i++) { const [px, py] = iso(x + 0.85 + (i % 2) * 0.65, y + 0.45 + (i >> 1) * 0.75, 0); ellipse(ctx, px, py, 13, 7, T('travertine')); ellipse(ctx, px, py - 1, 10, 5, dim('#7d9a9a')); }
      break;
    }
    case 'boatsheds': { // boat sheds opening onto the water
      water(ctx, x, y, x + 0.5, y + 1.8);
      walls(ctx, x + 0.7, y + 0.1, 0.8, 0.75, 0, 11, 'timber', { n: 3, post: 'darkwood' });
      tileRoof(ctx, x + 0.7, y + 0.1, x + 1.5, y + 0.85, 11, 6);
      walls(ctx, x + 0.7, y + 1.0, 0.8, 0.75, 0, 11, 'timber', { n: 3, post: 'darkwood' });
      tileRoof(ctx, x + 0.7, y + 1.0, x + 1.5, y + 1.75, 11, 6);
      break;
    }
    // civic
    case 'temple': { // a small temple
      stoneBase(ctx, [x + 0.45, y + 0.35, x + 1.45, y + 1.35], 0, 8, 'cut', 0.09);
      walls(ctx, x + 0.7, y + 0.6, 0.5, 0.5, 8, 14, 'marble', { posts: false });
      for (let i = 0; i < 4; i++) { const [px, py] = iso(x + 0.5 + i * 0.3, y + 1.38, 8); ctx.fillStyle = T('marble'); ctx.fillRect(px - 1.3, py - 16, 2.6, 16); }
      tileRoof(ctx, x + 0.45, y + 0.35, x + 1.45, y + 1.35, 23, 9);
      break;
    }
    case 'curia': { // senate house: a tall plain brick box with bronze doors
      walls(ctx, x + 0.4, y + 0.3, 1.0, 0.9, 0, 24, 'brick', { n: 3, post: 'timber' });
      quadOnY(ctx, y + 1.2, x + 0.75, x + 1.05, 0, 12, T('bronze'));
      tileRoof(ctx, x + 0.4, y + 0.3, x + 1.4, y + 1.2, 24, 8);
      break;
    }
    case 'school': { // schoolroom under a portico
      for (const u of [0.3, 1.7]) for (const v of [0.35, 1.35]) { const [px, py] = iso(x + u, y + v, 0); ctx.fillStyle = T('travertine'); ctx.fillRect(px - 1.3, py - 16, 2.6, 16); }
      box(ctx, x + 0.25, y + 0.25, 1.5, 1.2, 3, faceCols(T('travertine')), 16);
      for (let i = 0; i < 4; i++) { const [px, py] = iso(x + 0.5 + i * 0.3, y + 1.1, 4); ctx.fillStyle = T('timber'); ctx.fillRect(px - 3, py - 2, 6, 2); }
      break;
    }
    case 'rostra': { // speakers' platform with statues
      box(ctx, x + 0.35, y + 0.55, 1.3, 0.85, 8, faceCols(T('travertine')));
      for (const u of [0.55, 1.0, 1.45]) statue(ctx, x + u, y + 1.05, 8);
      /* columns at the back */ for (const u of [0.45, 1.55]) { const [px, py] = iso(x + u, y + 0.5, 8); ctx.fillStyle = T('marble'); ctx.fillRect(px - 1.5, py - 20, 3, 20); }
      break;
    }
    default: { // library: a colonnaded hall of scrolls
      walls(ctx, x + 0.2, y + 0.3, 1.4, 0.9, 0, 16, 'stuccoWhite', { n: 4, post: 'timber' });
      for (let i = 0; i < 4; i++) { const [px, py] = iso(x + 0.35 + i * 0.35, y + 1.22, 5); ctx.fillStyle = dim('#d9c48a'); ctx.fillRect(px - 2, py - 2, 4, 2); }
      tileRoof(ctx, x + 0.2, y + 0.3, x + 1.6, y + 1.2, 16, 7);
      break;
    }
  }
}

function drawYard(ctx, x, y, kind, t = 0, seed = 0) {
  if (WORKS.includes(kind)) return drawWork(ctx, x, y, kind, t, seed);
  return drawPiece(ctx, x, y, kind, t);
}

export { WORKS, YARDS, worksOf, worksAt, yardOf, drawYard, drawWork, drawPiece, cypress, roundTree, statue };
