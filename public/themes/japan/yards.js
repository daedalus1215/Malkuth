// Japan's other zones, as its industry is (works.js; docs/specs/japan-theme.md §5.3):
// never by swapping an agent's building or the keep. A ward zoned residential, commercial, harbor or civic shows its zone
// in the yard round the keep: one of the era's five pieces for that zone, by the ward's seed, where an industrial ward's
// works stand (worksAt). Its agents stay the era's (machiya, yagura).
//   Edo, residential: a nagaya row · a samurai house's gate (nagaya-mon) · a well and washing yard · a garden with a pond ·
//     a rice store (komegura).
//   Edo, commercial: a kabuki theatre's drum tower (yagura) and banners · a teahouse · a bathhouse (sentō) · a dry-goods
//     shop under its noren · a soba stall.
//   Edo, harbor: a kitamaebune at a timber quay · quay kura · a stone lighthouse (tōmyōdai) · a fish market · a ferry
//     landing.
//   Edo, civic: a temple gate (sanmon) · a shrine's torii and hall · a terakoya (a temple school) · a magistrate's office
//     (bugyōsho) · a fire lookout (hinomi yagura).
//   Sengoku, residential: a thatched minka · ashigaru barracks · a retainer's house · a well · vegetable plots.
//   Sengoku, commercial: a hatago inn · a sake seller · a tea-ceremony hut · a toll barrier (sekisho) · a pedlar's stall.
//   Sengoku, harbor: a war junk (atakebune) at its landing · boat sheds · a beacon fire · a salt pan · a ferry landing.
//   Sengoku, civic: a temple and its bell · a shrine · a watchtower · a council hall · a notice board (kōsatsu).
// Where the eras share a piece (the well's yard, the shrine, the ferry) Sengoku's is in its own materials.
// What moves (the works' way): smoke and steam, banners and washing in the wind, the ferry's oar, lanterns after dark.
import { iso, hash, ellipse, poly, glow, alpha, faceCols, quadOnY, quadOnX } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { ZONES as CITY_ZONES } from '../city/js/zones.js';
import { mat, roof, walls, lattice, namakoSkirt, noren, nobori, stoneLantern, chochin, base } from '../../fieldguide/japan.js';

/** The zones a yard piece shows (industry is works.js's). */
const YARD_ZONES = ['residential', 'commercial', 'harbor', 'civic'];
/** Each era's five per zone (an era with none for a zone shows nothing there: the keep as ever). */
const YARDS = {
  edo: {
    residential: ['nagaya', 'nagayamon', 'well', 'pond', 'komegura'],
    commercial: ['kabuki', 'teahouse', 'sento', 'gofuku', 'soba'],
    harbor: ['kitamaebune', 'quaykura', 'tomyodai', 'uoichi', 'ferry'],
    civic: ['sanmon', 'shrine', 'terakoya', 'bugyosho', 'hinomi'],
  },
  sengoku: {
    residential: ['minka', 'barracks', 'retainer', 'well', 'plots'],
    commercial: ['hatago', 'sakaya', 'chashitsu', 'sekisho', 'pedlar'],
    harbor: ['atakebune', 'boatsheds', 'beacon', 'saltpan', 'ferry'],
    civic: ['temple', 'shrine', 'watchtower', 'council', 'kosatsu'],
  },
  meiji: {
    residential: ['nagaya', 'yokan', 'pumpwell', 'pond', 'geshuku'],
    commercial: ['kankoba', 'shinbun', 'kabuki', 'photostudio', 'bank'],
    harbor: ['steamship', 'godowns', 'lighthouse', 'customs', 'coalyard'],
    civic: ['postoffice', 'school', 'koban', 'telegraph', 'shrine'],
  },
};
const night = () => darkness() > 0.3;
const M = (name) => dim(mat(name));
/** Smoke or steam rising from screen (x, y) (t: the time). */
function smoke(ctx, x, y, t, k = 1, col = '220,220,214') {
  for (let i = 0; i < 4; i++) {
    const r = (t * 0.6 + i * 0.25) % 1;
    ellipse(ctx, x + r * 8 + i, y - r * 26, (3 + r * 5) * k, (2.4 + r * 3.5) * k, `rgba(${col},${0.5 * (1 - r)})`);
  }
}
/** A pine, its foot at (gx, gy), s its size. */
function pine(ctx, gx, gy, s = 1) {
  const [x, y] = iso(gx, gy);
  ctx.fillStyle = M('trunk'); ctx.fillRect(x - 1, y - 14 * s, 2, 14 * s);
  for (const [dx, dy, r] of [[-5, -14, 7], [5, -17, 6], [0, -22, 6]]) ellipse(ctx, x + dx * s, y + dy * s, r * s, r * 0.55 * s, M('leaf'));
  ellipse(ctx, x + 1, y - 23 * s, 4 * s, 2 * s, M('leafLight'));
}
/** Water over [x0, y0, x1, y1] on the ground. */
const water = (ctx, x0, y0, x1, y1, col = '#3e7fa8') => poly(ctx, [iso(x0, y0), iso(x1, y0), iso(x1, y1), iso(x0, y1)], dim(col));
/** A lantern hung at map point (gx, gy, z): lit after dark. */
const lantern = (ctx, gx, gy, z, col) => chochin(ctx, ...iso(gx, gy, z), { k: 0.8, ...(col ? { col } : {}) });
/** Cloth (washing, a banner's) hung from (gx, gy, z) along +x for len, h deep, in col, stirring (t). */
function cloth(ctx, gx, gy, z, len, h, col, t, ph = 0) {
  const [ax, ay] = iso(gx, gy, z), [bx, by] = iso(gx + len, gy, z), s = Math.sin(t * 2 + ph) * 1.5;
  poly(ctx, [[ax, ay], [bx, by], [bx + s, by + h], [ax + s, ay + h]], dim(col));
}
/** A boat along +y at (gx, gy): its hull len long; a mast and sail if sail. */
function boat(ctx, gx, gy, len, { sail = false, t = 0, z = 0 } = {}) {
  box(ctx, gx - 0.16, gy - len / 2, 0.32, len, 4, faceCols(M('timber')), z);
  box(ctx, gx - 0.12, gy - len / 2 - 0.12, 0.24, 0.16, 6, faceCols(M('darkwood')), z + 1);
  if (!sail) return;
  const [mx, my] = iso(gx, gy, z + 4);
  ctx.fillStyle = M('pole'); ctx.fillRect(mx - 0.8, my - 40, 1.6, 40);
  const s = Math.sin(t * 0.8) * 2;
  poly(ctx, [[mx - 12, my - 38], [mx + 12, my - 38], [mx + 12 + s, my - 12], [mx - 12 + s, my - 12]], dim('#efe6cf'));
  ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 0.5; ctx.beginPath();
  for (let i = -8; i <= 8; i += 4) { ctx.moveTo(mx + i, my - 38); ctx.lineTo(mx + i + s, my - 12); }
  ctx.stroke();
}
/** A torii at (gx, gy) across +x, w wide, h high, in vermilion. */
function torii(ctx, gx, gy, w, h) {
  const [ax, ay] = iso(gx, gy), [bx, by] = iso(gx + w, gy);
  ctx.fillStyle = M('vermilion'); ctx.fillRect(ax - 1.4, ay - h, 2.8, h); ctx.fillRect(bx - 1.4, by - h, 2.8, h);
  const [k0x, k0y] = iso(gx - 0.12, gy, h + 3), [k1x, k1y] = iso(gx + w + 0.12, gy, h + 3);
  poly(ctx, [[k0x, k0y - 3], [k1x, k1y - 3], [k1x, k1y], [k0x, k0y]], M('ridge')); // (its kasagi)
  const [n0x, n0y] = iso(gx - 0.04, gy, h - 4), [n1x, n1y] = iso(gx + w + 0.04, gy, h - 4);
  poly(ctx, [[n0x, n0y - 2], [n1x, n1y - 2], [n1x, n1y], [n0x, n0y]], M('vermilion')); // (its nuki)
}

// ---------- Edo ----------

/** One Edo yard piece of kind at (x, y) on the map (its top corner; about 2 by 1.7 squares, as works.js's). */
function edoPiece(ctx, x, y, kind, t) {
  switch (kind) {
    // residential
    case 'nagaya': { // (a row house under one board roof, its doors in a row, washing on a pole before it)
      walls(ctx, x, y, 1.8, 0.6, 0, 11, 'timber', { n: 5, post: 'darkwood' });
      for (let i = 0; i < 5; i++) lattice(ctx, y + 0.6, x + 0.06 + i * 0.36, x + 0.24 + i * 0.36, 1, 8);
      roof(ctx, [x, y, x + 1.8, y + 0.6], 11, 6, 0.1, 'board');
      const [p0x, p0y] = iso(x + 0.3, y + 1.1), [p1x, p1y] = iso(x + 1.5, y + 1.1);
      ctx.fillStyle = M('bamboo'); ctx.fillRect(p0x - 0.6, p0y - 16, 1.2, 16); ctx.fillRect(p1x - 0.6, p1y - 16, 1.2, 16);
      ['#2e4a7a', '#f1e7cc', '#a8503a'].forEach((c, i) => cloth(ctx, x + 0.4 + i * 0.36, y + 1.1, 15, 0.3, 7, c, t, i));
      break;
    }
    case 'nagayamon': { // (a samurai house's gate: a long white row of rooms over a black-boarded skirt, its gate in the middle)
      walls(ctx, x, y + 0.3, 1.9, 0.5, 0, 14, 'plaster', { posts: false });
      namakoSkirt(ctx, x, y + 0.3, 1.9, 0.5, 0, 6);
      box(ctx, x + 0.75, y + 0.78, 0.4, 0.04, 11, faceCols(M('blackBoard')));
      roof(ctx, [x, y + 0.3, x + 1.9, y + 0.8], 14, 7, 0.12, 'tile');
      pine(ctx, x + 0.5, y + 0.1, 0.9); pine(ctx, x + 1.5, y, 1.1); // (the house's garden over the wall)
      break;
    }
    case 'well': { // (a shared well under its little roof, a washing yard round it: tubs, a line of washing)
      const [cx, cy] = iso(x + 0.8, y + 0.8);
      ellipse(ctx, cx, cy - 4, 9, 5, M('cutStone')); ellipse(ctx, cx, cy - 6, 7, 3.6, dim('#2c3a44'));
      ctx.fillStyle = M('timber'); ctx.fillRect(cx - 9, cy - 22, 1.6, 18); ctx.fillRect(cx + 7.4, cy - 22, 1.6, 18);
      roof(ctx, [x + 0.55, y + 0.6, x + 1.05, y + 1.0], 18, 5, 0.06, 'board');
      for (const [u, v] of [[0.2, 1.3], [1.3, 1.2], [1.5, 0.5]]) { const [tx, ty] = iso(x + u, y + v); ellipse(ctx, tx, ty - 2, 5, 2.6, M('timber')); ellipse(ctx, tx, ty - 3, 4, 2, dim('#6d9ab8')); }
      for (const u of [0.04, 1.7]) { const [px, py] = iso(x + u, y + 0.1); ctx.fillStyle = M('bamboo'); ctx.fillRect(px - 0.6, py - 17, 1.2, 17); }
      ['#f1e7cc', '#2e4a7a', '#f1e7cc', '#6a3d7a'].forEach((c, i) => cloth(ctx, x + 0.1 + i * 0.4, y + 0.1, 16, 0.32, 8, c, t, i));
      break;
    }
    case 'pond': { // (a stroll garden: a pond, its stone bridge, a stone lantern, raked gravel, a pine)
      poly(ctx, [iso(x, y + 0.2), iso(x + 1.8, y + 0.2), iso(x + 1.8, y + 1.6), iso(x, y + 1.6)], dim('#d8d0bc'));
      water(ctx, x + 0.3, y + 0.5, x + 1.3, y + 1.3);
      box(ctx, x + 0.7, y + 0.4, 0.14, 1.0, 2, faceCols(M('cutStone')));
      stoneLantern(ctx, x + 1.55, y + 0.5, 16);
      pine(ctx, x + 1.5, y + 1.3, 1.2);
      for (const [u, v] of [[0.15, 0.4], [1.5, 0.9], [0.2, 1.45]]) { const [sx, sy] = iso(x + u, y + v); ellipse(ctx, sx, sy - 2, 4, 2.4, M('roughStone')); }
      break;
    }
    case 'komegura': { // (a rice store: a white kura on its stone base, namako skirt, bales stacked at its door)
      const top = base(ctx, [x + 0.2, y + 0.2, x + 1.3, y + 1.2], 0, 4, 'cut', 0.04);
      walls(ctx, top[0], top[1], top[2] - top[0], top[3] - top[1], 4, 20, 'plaster', { posts: false });
      namakoSkirt(ctx, top[0], top[1], top[2] - top[0], top[3] - top[1], 4, 7);
      roof(ctx, top, 24, 9, 0.12, 'tile');
      for (let i = 0; i < 5; i++) { const [bx, by] = iso(x + 1.45 + (i % 2) * 0.24, y + 0.4 + Math.floor(i / 2) * 0.3, (i > 3 ? 5 : 0)); ellipse(ctx, bx, by - 3, 5, 3.4, M('thatch')); }
      break;
    }
    // commercial
    case 'kabuki': { // (a theatre: its hall, the drum tower (yagura) over its door, banners in a row)
      walls(ctx, x, y + 0.2, 1.6, 1.0, 0, 18, 'blackBoard', { n: 4 });
      roof(ctx, [x, y + 0.2, x + 1.6, y + 1.2], 18, 8, 0.12, 'tile');
      box(ctx, x + 0.6, y + 0.9, 0.4, 0.3, 10, faceCols(dim('#e8dcc0')), 26);
      poly(ctx, [iso(x + 0.6, y + 1.2, 33), iso(x + 1.0, y + 1.2, 33), iso(x + 1.0, y + 1.2, 28), iso(x + 0.6, y + 1.2, 28)], dim('#a8332a')); // (its curtain round the tower)
      ['#a8332a', '#2e4a7a', '#d6b43c', '#3f7a4a'].forEach((c, i) => nobori(ctx, x + 0.15 + i * 0.4, y + 1.45, 36, c, t, i));
      break;
    }
    case 'teahouse': { // (a teahouse: its bench under a red parasol, lanterns, a cherry by it)
      walls(ctx, x, y, 1.1, 0.8, 0, 12, 'timber', { n: 3, post: 'darkwood' });
      lattice(ctx, y + 0.8, x + 0.1, x + 1.0, 1, 10);
      roof(ctx, [x, y, x + 1.1, y + 0.8], 12, 6, 0.12, 'thatch');
      box(ctx, x + 0.1, y + 1.0, 0.8, 0.22, 4, faceCols(dim('#c8422c')));
      const [px, py] = iso(x + 1.3, y + 1.1);
      ctx.fillStyle = M('pole'); ctx.fillRect(px - 0.6, py - 22, 1.2, 22);
      ellipse(ctx, px, py - 22, 13, 5, dim('#c8422c'));
      lantern(ctx, x + 0.2, y + 0.82, 11); lantern(ctx, x + 0.9, y + 0.82, 11);
      const [cx, cy] = iso(x + 1.6, y + 0.3); ctx.fillStyle = M('trunk'); ctx.fillRect(cx - 1, cy - 12, 2, 12); ellipse(ctx, cx, cy - 16, 9, 6, dim('#efb6c4'));
      break;
    }
    case 'sento': { // (a bathhouse: its hall, a tall chimney steaming, its noren)
      walls(ctx, x, y, 1.4, 1.0, 0, 15, 'timber', { n: 4, post: 'darkwood' });
      noren(ctx, y + 1.0, x + 0.45, x + 0.95, 11, 6, '#2e4a7a');
      roof(ctx, [x, y, x + 1.4, y + 1.0], 15, 8, 0.12, 'tile');
      box(ctx, x + 1.5, y + 0.2, 0.18, 0.18, 34, faceCols(M('blackBoard')));
      smoke(ctx, ...iso(x + 1.59, y + 0.29, 36), t, 0.9, '240,240,236');
      break;
    }
    case 'gofuku': { // (a dry-goods shop: two storeys, its long noren, its sign board, bolts of cloth on show)
      walls(ctx, x, y, 1.6, 0.9, 0, 10, 'timber', { n: 4, post: 'darkwood' });
      walls(ctx, x + 0.05, y, 1.5, 0.85, 10, 9, 'plaster', { posts: false });
      roof(ctx, [x - 0.05, y, x + 1.65, y + 0.95], 10, 2, 0.1, 'tile');
      roof(ctx, [x + 0.05, y, x + 1.55, y + 0.85], 19, 7, 0.1, 'tile');
      noren(ctx, y + 0.9, x + 0.1, x + 1.5, 9, 6, '#2e4a7a');
      box(ctx, x + 0.3, y + 0.85, 1.0, 0.04, 4, faceCols(dim('#2c2a29')), 20); // (its sign board)
      ['#a8332a', '#d6b43c', '#6a3d7a'].forEach((c, i) => box(ctx, x + 0.3 + i * 0.35, y + 1.05, 0.2, 0.3, 3, faceCols(dim(c))));
      break;
    }
    case 'soba': { // (a soba stall on its carrying pole, its lantern, steam off the pot, a customer on a bench)
      box(ctx, x + 0.5, y + 0.6, 0.5, 0.35, 10, faceCols(M('timber')));
      roof(ctx, [x + 0.45, y + 0.55, x + 1.05, y + 1.0], 18, 3, 0.04, 'board');
      ctx.fillStyle = M('timber'); for (const [u, v] of [[0.5, 0.6], [1.0, 0.95]]) { const [px, py] = iso(x + u, y + v, 10); ctx.fillRect(px - 0.7, py - 8, 1.4, 8); }
      lantern(ctx, x + 1.05, y + 0.95, 14);
      smoke(ctx, ...iso(x + 0.75, y + 0.75, 12), t, 0.6, '244,244,240');
      box(ctx, x + 0.4, y + 1.2, 0.6, 0.16, 3, faceCols(M('darkwood')));
      break;
    }
    // harbor
    case 'kitamaebune': { // (a coastal trader at a timber quay, its great square sail)
      water(ctx, x, y, x + 0.8, y + 1.8);
      box(ctx, x + 0.8, y, 0.3, 1.8, 2, faceCols(M('timber')));
      for (let i = 0; i < 5; i++) { const [px, py] = iso(x + 0.8, y + 0.1 + i * 0.4); ctx.fillStyle = M('darkwood'); ctx.fillRect(px - 0.8, py - 1, 1.6, 6); }
      boat(ctx, x + 0.4, y + 0.9, 1.3, { sail: true, t });
      for (let i = 0; i < 3; i++) { const [bx, by] = iso(x + 1.3, y + 0.4 + i * 0.4); ellipse(ctx, bx, by - 3, 5, 3.4, M('thatch')); }
      break;
    }
    case 'quaykura': { // (kura in a row along the quay, their doors to the water)
      water(ctx, x, y, x + 0.5, y + 1.8);
      box(ctx, x + 0.5, y, 0.12, 1.8, 3, faceCols(M('cutStone')));
      for (let i = 0; i < 2; i++) {
        const yy = y + 0.05 + i * 0.85;
        walls(ctx, x + 0.75, yy, 0.8, 0.7, 0, 18, 'plaster', { posts: false });
        namakoSkirt(ctx, x + 0.75, yy, 0.8, 0.7, 0, 6);
        roof(ctx, [x + 0.75, yy, x + 1.55, yy + 0.7], 18, 8, 0.1, 'tile');
        box(ctx, x + 1.53, yy + 0.25, 0.04, 0.2, 10, faceCols(M('blackBoard')));
      }
      break;
    }
    case 'tomyodai': { // (a stone lighthouse: a tall lantern tower on its stone base at the water's edge, lit after dark)
      water(ctx, x, y, x + 0.7, y + 1.8);
      const top = base(ctx, [x + 0.7, y + 0.5, x + 1.5, y + 1.3], 0, 10, 'rough', 0.1);
      const [cx, cy] = [(top[0] + top[2]) / 2, (top[1] + top[3]) / 2];
      box(ctx, cx - 0.14, cy - 0.14, 0.28, 0.28, 22, faceCols(M('cutStone')), 10);
      box(ctx, cx - 0.2, cy - 0.2, 0.4, 0.4, 10, faceCols(night() ? dim('#ffd890') : M('paper')), 32);
      roof(ctx, [cx - 0.26, cy - 0.26, cx + 0.26, cy + 0.26], 42, 8, 0.05, 'tile');
      if (night()) glow(ctx, ...iso(cx, cy, 37), 40, alpha(mat('lampLight'), 0.6 * darkness()));
      break;
    }
    case 'uoichi': { // (a fish market: an open shed, fish on its boards, tubs, a boat landing behind)
      water(ctx, x, y, x + 0.5, y + 1.8);
      for (const [u, v] of [[0.6, 0.1], [1.7, 0.1], [0.6, 1.5], [1.7, 1.5]]) { const [px, py] = iso(x + u, y + v); ctx.fillStyle = M('timber'); ctx.fillRect(px - 0.8, py - 14, 1.6, 14); }
      for (let i = 0; i < 3; i++) {
        box(ctx, x + 0.7 + i * 0.36, y + 0.4, 0.28, 0.9, 5, faceCols(M('timber')));
        for (let j = 0; j < 3; j++) { const [fx, fy] = iso(x + 0.84 + i * 0.36, y + 0.6 + j * 0.25, 5); ellipse(ctx, fx, fy, 4, 1.4, dim(['#9fb4c0', '#c8a080', '#a8b0b8'][(i + j) % 3])); }
      }
      roof(ctx, [x + 0.6, y + 0.1, x + 1.8, y + 1.6], 14, 5, 0.06, 'board');
      boat(ctx, x + 0.25, y + 0.9, 0.9);
      break;
    }
    case 'ferry': { // (a ferry landing: its steps, a waiting hut, the ferry poled across)
      water(ctx, x, y, x + 1.0, y + 1.8);
      for (let i = 0; i < 3; i++) box(ctx, x + 1.0 - i * 0.12, y + 0.6, 0.12, 0.6, 3 - i, faceCols(M('cutStone')));
      walls(ctx, x + 1.2, y + 0.1, 0.6, 0.5, 0, 10, 'timber', { n: 2, post: 'darkwood' });
      roof(ctx, [x + 1.2, y + 0.1, x + 1.8, y + 0.6], 10, 5, 0.06, 'thatch');
      const v = 0.4 + 0.35 * Math.sin(t * 0.25);
      boat(ctx, x + 0.5, y + 0.4 + v, 0.8);
      const [ox, oy] = iso(x + 0.55, y + 0.5 + v, 4); ctx.strokeStyle = M('pole'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ox, oy - 12); ctx.lineTo(ox + 6 + Math.sin(t) * 3, oy + 6); ctx.stroke();
      stoneLantern(ctx, x + 1.4, y + 1.4, 14);
      break;
    }
    // civic
    case 'sanmon': { // (a temple gate: two storeys on vermilion posts, its great roofs)
      const [x0, y0, x1, y1] = [x + 0.3, y + 0.5, x + 1.6, y + 1.2];
      for (const u of [0, 0.42, 0.85, 1.25]) for (const v of [0, 0.66]) box(ctx, x0 + u, y0 + v, 0.06, 0.06, 14, faceCols(M('vermilion')));
      roof(ctx, [x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05], 14, 4, 0.14, 'tile');
      walls(ctx, x0 + 0.1, y0 + 0.08, x1 - x0 - 0.2, y1 - y0 - 0.16, 18, 9, 'vermilion', { n: 3, post: 'darkwood' });
      roof(ctx, [x0, y0, x1, y1], 27, 10, 0.16, 'tile');
      break;
    }
    case 'shrine': { // (a shrine: its torii, a path of stones, its hall, a pair of lanterns)
      walls(ctx, x + 0.9, y + 0.1, 0.8, 0.7, 2, 12, 'timber', { n: 3, post: 'vermilion' });
      box(ctx, x + 0.85, y + 0.05, 0.9, 0.8, 2, faceCols(M('cutStone')));
      roof(ctx, [x + 0.85, y + 0.05, x + 1.75, y + 0.85], 14, 9, 0.14, 'board');
      for (let i = 0; i < 4; i++) box(ctx, x + 1.2, y + 0.95 + i * 0.2, 0.2, 0.12, 0.6, faceCols(M('cutStone')));
      torii(ctx, x + 1.05, y + 1.6, 0.5, 22);
      stoneLantern(ctx, x + 0.9, y + 1.2, 12); stoneLantern(ctx, x + 1.6, y + 1.2, 12);
      pine(ctx, x + 0.3, y + 0.4, 1.2);
      break;
    }
    case 'terakoya': { // (a temple school: a long room, its screens open, low desks in rows inside, an ink-stone sign)
      walls(ctx, x, y, 1.7, 0.9, 0, 12, 'timber', { n: 5, post: 'darkwood' });
      quadDesks(ctx, x, y);
      roof(ctx, [x, y, x + 1.7, y + 0.9], 12, 7, 0.12, 'tile');
      box(ctx, x + 1.8, y + 0.7, 0.04, 0.18, 12, faceCols(dim('#e8dcc0')));
      pine(ctx, x + 0.2, y + 1.4, 0.8);
      break;
    }
    case 'bugyosho': { // (a magistrate's office: a walled compound, its black gate, its hall's roof over the wall)
      walls(ctx, x + 0.4, y, 1.2, 0.9, 0, 15, 'plaster', { posts: false });
      roof(ctx, [x + 0.4, y, x + 1.6, y + 0.9], 15, 9, 0.12, 'tile');
      walls(ctx, x, y + 1.1, 1.9, 0.12, 0, 8, 'plaster', { posts: false }); namakoSkirt(ctx, x, y + 1.1, 1.9, 0.12, 0, 4);
      roof(ctx, [x, y + 1.1, x + 1.9, y + 1.22], 8, 2, 0.04, 'tile');
      box(ctx, x + 0.75, y + 1.2, 0.4, 0.06, 14, faceCols(M('blackBoard')));
      roof(ctx, [x + 0.7, y + 1.12, x + 1.2, y + 1.3], 14, 4, 0.06, 'tile');
      break;
    }
    case 'hinomi': { // (a fire lookout: a tall timber tower, ladder and all, its alarm bell at the top)
      const [cx, cy] = [x + 1.0, y + 0.8], H = 54;
      for (const [u, v] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(ctx, cx + u - 0.03, cy + v - 0.03, 0.06, 0.06, H, faceCols(M('timber')));
      ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 0.8; ctx.beginPath();
      for (let z = 8; z < H; z += 12) { const a = iso(cx - 0.2, cy + 0.2, z), b = iso(cx + 0.2, cy + 0.2, z + 12), c = iso(cx + 0.2, cy + 0.2, z), d = iso(cx - 0.2, cy + 0.2, z + 12); ctx.moveTo(...a); ctx.lineTo(...b); ctx.moveTo(...c); ctx.lineTo(...d); }
      ctx.stroke();
      box(ctx, cx - 0.26, cy - 0.26, 0.52, 0.52, 2, faceCols(M('timber')), H);
      roof(ctx, [cx - 0.22, cy - 0.22, cx + 0.22, cy + 0.22], H + 10, 6, 0.04, 'board');
      const [bx, by] = iso(cx, cy, H + 6); ellipse(ctx, bx, by, 3, 3.6, dim('#8a6a3a'));
      break;
    }
    default: break;
  }
}
/** The terakoya's desks, in rows, seen through its open front. */
function quadDesks(ctx, x, y) {
  lattice(ctx, y + 0.9, x + 0.1, x + 1.6, 1, 9, false);
  for (let i = 0; i < 6; i++) box(ctx, x + 0.15 + i * 0.24, y + 0.94, 0.14, 0.08, 2, faceCols(M('darkwood')));
}

// ---------- Sengoku ----------

/** A palisade of sharpened stakes along +x from (gx, gy), len long, h high. */
function palisade(ctx, gx, gy, len, h = 12) {
  ctx.fillStyle = M('timber');
  for (let u = 0; u <= len; u += 0.1) { const [px, py] = iso(gx + u, gy); ctx.fillRect(px - 1, py - h, 2, h); poly(ctx, [[px - 1, py - h], [px + 1, py - h], [px, py - h - 3]], M('timber')); }
}
/** A field stone heap (a wall's end, a hearth) at (gx, gy). */
const stones = (ctx, gx, gy, n = 3) => { for (let i = 0; i < n; i++) { const [sx, sy] = iso(gx + i * 0.09, gy + (i % 2) * 0.06); ellipse(ctx, sx, sy - 2 - (i % 2), 3.4, 2.2, M('roughStone')); } };
/** Fire at screen (x, y), flickering (t), k its size. */
function fire(ctx, x, y, t, k = 1) {
  const f = 0.8 + 0.2 * Math.sin(t * 11);
  poly(ctx, [[x - 4 * k, y], [x + 4 * k, y], [x + 1 * k, y - 10 * k * f], [x - 1 * k, y - 7 * k]], dim('#ff8a2a'));
  poly(ctx, [[x - 2 * k, y], [x + 2 * k, y], [x, y - 6 * k * f]], dim('#ffd35a'));
  glow(ctx, x, y - 4 * k, 18 * k, alpha('#ff8a3a', night() ? 0.6 : 0.25));
}

/** One Sengoku yard piece of kind at (x, y) on the map (its top corner; about 2 by 1.7 squares). */
function sengokuPiece(ctx, x, y, kind, t) {
  switch (kind) {
    // residential
    case 'minka': { // (a farmhouse under a deep thatch, its earth-floored door, smoke through the gable)
      walls(ctx, x + 0.2, y + 0.2, 1.4, 0.9, 0, 10, 'timber', { n: 4, post: 'darkwood' });
      roof(ctx, [x + 0.2, y + 0.2, x + 1.6, y + 1.1], 10, 16, 0.16, 'thatch');
      box(ctx, x + 0.7, y + 1.08, 0.3, 0.04, 8, faceCols(dim('#3a2b20')));
      smoke(ctx, ...iso(x + 0.3, y + 0.65, 24), t, 0.7);
      stones(ctx, x + 1.6, y + 1.3);
      break;
    }
    case 'barracks': { // (ashigaru barracks: a long board shed, spears racked along it, a palisade)
      walls(ctx, x, y, 1.8, 0.6, 0, 10, 'board', { n: 6, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.8, y + 0.6], 10, 6, 0.1, 'stoneBoard');
      ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 0.8; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const [px, py] = iso(x + 0.15 + i * 0.2, y + 0.72); ctx.moveTo(px, py); ctx.lineTo(px + 1, py - 26); }
      ctx.stroke();
      palisade(ctx, x, y + 1.5, 1.8, 10);
      break;
    }
    case 'retainer': { // (a retainer's house: a board house in a hedged plot, its plain gate)
      walls(ctx, x + 0.4, y + 0.1, 1.2, 0.8, 0, 12, 'timber', { n: 4, post: 'darkwood' });
      lattice(ctx, y + 0.9, x + 0.5, x + 1.5, 1, 9);
      roof(ctx, [x + 0.4, y + 0.1, x + 1.6, y + 0.9], 12, 9, 0.14, 'stoneBoard');
      box(ctx, x, y + 1.3, 1.9, 0.12, 6, faceCols(M('leaf')));
      for (const u of [0.8, 1.15]) box(ctx, x + u, y + 1.28, 0.05, 0.05, 14, faceCols(M('timber')));
      box(ctx, x + 0.75, y + 1.26, 0.5, 0.1, 2, faceCols(M('darkwood')), 14);
      break;
    }
    case 'well': { // (a well of field stone, its bucket on a pole-sweep)
      const [cx, cy] = iso(x + 0.9, y + 0.8);
      ellipse(ctx, cx, cy - 4, 9, 5, M('roughStone')); ellipse(ctx, cx, cy - 6, 7, 3.6, dim('#2c3a44'));
      const [fx, fy] = iso(x + 1.4, y + 0.8); ctx.fillStyle = M('timber'); ctx.fillRect(fx - 1, fy - 16, 2, 16);
      const a = Math.sin(t * 0.7) * 0.2; ctx.strokeStyle = M('pole'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(fx + 14, fy - 16 + 10 * a - 8); ctx.lineTo(cx, cy - 18 - 10 * a); ctx.stroke(); // (its sweep)
      for (const [u, v] of [[0.3, 1.3], [1.5, 1.3]]) { const [tx, ty] = iso(x + u, y + v); ellipse(ctx, tx, ty - 2, 5, 2.6, M('timber')); }
      break;
    }
    case 'plots': { // (vegetable plots in rows, a scarecrow, a field hut)
      for (let i = 0; i < 4; i++) {
        poly(ctx, [iso(x + 0.1, y + 0.1 + i * 0.4), iso(x + 1.3, y + 0.1 + i * 0.4), iso(x + 1.3, y + 0.4 + i * 0.4), iso(x + 0.1, y + 0.4 + i * 0.4)], dim('#7a5a3a'));
        for (let j = 0; j < 6; j++) { const [px, py] = iso(x + 0.2 + j * 0.2, y + 0.25 + i * 0.4); ellipse(ctx, px, py - 2, 3, 2, dim(i % 2 ? '#6f9a3a' : '#4f7d43')); }
      }
      const [sx, sy] = iso(x + 0.7, y + 0.9); ctx.fillStyle = M('pole'); ctx.fillRect(sx - 0.7, sy - 18, 1.4, 18); ctx.fillRect(sx - 7, sy - 14, 14, 1.4); ellipse(ctx, sx, sy - 20, 6, 2.2, M('thatch'));
      walls(ctx, x + 1.45, y + 0.4, 0.45, 0.45, 0, 8, 'board', { n: 1 }); roof(ctx, [x + 1.45, y + 0.4, x + 1.9, y + 0.85], 8, 6, 0.06, 'thatch');
      break;
    }
    // commercial
    case 'hatago': { // (a post-road inn: two storeys of board, lanterns at its door, a packhorse tied)
      walls(ctx, x, y, 1.5, 0.9, 0, 10, 'board', { n: 4, post: 'darkwood' });
      walls(ctx, x + 0.05, y, 1.4, 0.85, 10, 9, 'board', { n: 4, post: 'darkwood' });
      roof(ctx, [x - 0.05, y, x + 1.55, y + 0.95], 10, 2, 0.1, 'stoneBoard');
      roof(ctx, [x + 0.05, y, x + 1.45, y + 0.85], 19, 7, 0.1, 'stoneBoard');
      lantern(ctx, x + 0.4, y + 0.92, 9); lantern(ctx, x + 1.1, y + 0.92, 9);
      noren(ctx, y + 0.9, x + 0.55, x + 0.95, 9, 5, '#6a4a2a');
      break;
    }
    case 'sakaya': { // (a sake seller: a board shop, its sugidama, casks out front)
      walls(ctx, x, y, 1.3, 0.9, 0, 13, 'board', { n: 4, post: 'darkwood' });
      roof(ctx, [x, y, x + 1.3, y + 0.9], 13, 8, 0.12, 'stoneBoard');
      const [bx, by] = iso(x + 0.3, y + 0.95, 11); ellipse(ctx, bx, by, 4, 4, dim('#5f7a3a')); ellipse(ctx, bx - 1, by - 1, 2, 2, dim('#7f9a4a'));
      for (let i = 0; i < 4; i++) { const [cx, cy] = iso(x + 1.45 + (i % 2) * 0.25, y + 0.3 + Math.floor(i / 2) * 0.35); ellipse(ctx, cx, cy - 4, 4.4, 5, M('timber')); ellipse(ctx, cx, cy - 8, 4, 1.8, dim('#b98f5a')); }
      break;
    }
    case 'chashitsu': { // (a tea-ceremony hut: small, thatched, its crawl-in door, a stone basin, stepping stones)
      walls(ctx, x + 0.8, y + 0.3, 0.7, 0.6, 0, 9, 'plaster', { n: 2, post: 'timber' });
      roof(ctx, [x + 0.8, y + 0.3, x + 1.5, y + 0.9], 9, 9, 0.12, 'thatch');
      box(ctx, x + 1.05, y + 0.88, 0.16, 0.03, 4, faceCols(M('darkwood')));
      for (let i = 0; i < 5; i++) { const [px, py] = iso(x + 0.2 + i * 0.2, y + 1.2 - i * 0.05); ellipse(ctx, px, py - 1, 3.6, 2, M('cutStone')); }
      const [bx, by] = iso(x + 0.4, y + 0.6); ellipse(ctx, bx, by - 3, 5, 3, M('roughStone')); ellipse(ctx, bx, by - 4, 3, 1.6, dim('#6d9ab8'));
      pine(ctx, x + 0.3, y + 0.2, 0.9);
      break;
    }
    case 'sekisho': { // (a toll barrier: its gate across the road, a guard house, the barrier pole)
      walls(ctx, x + 1.1, y + 0.1, 0.7, 0.6, 0, 11, 'board', { n: 2, post: 'darkwood' });
      roof(ctx, [x + 1.1, y + 0.1, x + 1.8, y + 0.7], 11, 7, 0.1, 'stoneBoard');
      for (const u of [0.2, 0.9]) box(ctx, x + u, y + 1.0, 0.07, 0.07, 22, faceCols(M('darkwood')));
      box(ctx, x + 0.15, y + 0.98, 0.87, 0.1, 3, faceCols(M('darkwood')), 22);
      const up = Math.max(0, Math.sin(t * 0.4)) * 10; const [ax, ay] = iso(x + 0.2, y + 1.3, 8), [bx, by] = iso(x + 0.95, y + 1.3, 8 + up);
      ctx.strokeStyle = dim('#c8422c'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      palisade(ctx, x, y + 1.6, 0.18, 12); palisade(ctx, x + 1.0, y + 1.6, 0.8, 12);
      break;
    }
    case 'pedlar': { // (a pedlar resting: his pack frame, goods on a mat, an awning on poles)
      for (const [u, v] of [[0.5, 0.6], [1.3, 0.6]]) { const [px, py] = iso(x + u, y + v); ctx.fillStyle = M('pole'); ctx.fillRect(px - 0.6, py - 14, 1.2, 14); }
      poly(ctx, [iso(x + 0.4, y + 0.5, 14), iso(x + 1.4, y + 0.5, 14), iso(x + 1.4, y + 1.0, 10), iso(x + 0.4, y + 1.0, 10)], dim('#2e4a7a'));
      poly(ctx, [iso(x + 0.5, y + 1.0), iso(x + 1.3, y + 1.0), iso(x + 1.3, y + 1.4), iso(x + 0.5, y + 1.4)], dim('#c9b48a'));
      ['#a8332a', '#d6b43c', '#6f9a3a', '#6a3d7a'].forEach((c, i) => { const [px, py] = iso(x + 0.62 + i * 0.18, y + 1.2); ellipse(ctx, px, py - 1.5, 2.4, 1.8, dim(c)); });
      box(ctx, x + 1.5, y + 1.1, 0.2, 0.14, 14, faceCols(M('timber')));
      break;
    }
    // harbor
    case 'atakebune': { // (a war junk at its landing: a boxed deck, its tower, banners)
      water(ctx, x, y, x + 1.0, y + 1.8);
      box(ctx, x + 1.0, y + 0.2, 0.3, 1.4, 2, faceCols(M('timber')));
      box(ctx, x + 0.2, y + 0.15, 0.6, 1.5, 5, faceCols(M('darkwood')));
      box(ctx, x + 0.22, y + 0.25, 0.56, 1.3, 9, faceCols(M('blackBoard')), 5); // (its armoured sides)
      walls(ctx, x + 0.32, y + 0.6, 0.36, 0.5, 14, 8, 'blackBoard');
      roof(ctx, [x + 0.3, y + 0.58, x + 0.7, y + 1.12], 22, 6, 0.04, 'tile');
      ['#c8422c', '#d9b43c'].forEach((c, i) => nobori(ctx, x + 0.3 + i * 0.4, y + 0.3 + i * 1.1, 34, c, t, i));
      break;
    }
    case 'boatsheds': { // (boat sheds on the shore, a boat drawn up under each)
      water(ctx, x, y, x + 0.5, y + 1.8);
      for (let i = 0; i < 2; i++) {
        const yy = y + 0.1 + i * 0.85;
        for (const [u, v] of [[0.6, 0], [1.7, 0], [0.6, 0.6], [1.7, 0.6]]) { const [px, py] = iso(x + u, yy + v); ctx.fillStyle = M('timber'); ctx.fillRect(px - 0.8, py - 10, 1.6, 10); }
        boat(ctx, x + 1.1, yy + 0.3, 0.6);
        roof(ctx, [x + 0.6, yy, x + 1.75, yy + 0.65], 10, 6, 0.06, 'thatch');
      }
      break;
    }
    case 'beacon': { // (a beacon fire on its stone cairn, its wood stacked, a watchman's hut)
      const top = base(ctx, [x + 0.5, y + 0.4, x + 1.3, y + 1.2], 0, 8, 'rough', 0.12);
      const [cx, cy] = iso((top[0] + top[2]) / 2, (top[1] + top[3]) / 2, 8);
      ellipse(ctx, cx, cy, 10, 5, M('darkwood'));
      fire(ctx, cx, cy, t, 1.6);
      for (let i = 0; i < 3; i++) { const [px, py] = iso(x + 1.5, y + 0.4 + i * 0.2, 2 + i * 2); ellipse(ctx, px, py, 6, 1.8, dim('#a67c52')); }
      walls(ctx, x + 1.4, y + 1.1, 0.45, 0.45, 0, 7, 'board', { n: 1 }); roof(ctx, [x + 1.4, y + 1.1, x + 1.85, y + 1.55], 7, 5, 0.05, 'thatch');
      break;
    }
    case 'saltpan': { // (salt pans: raked sand fields by the sea, a boiling hut steaming)
      water(ctx, x, y, x + 0.4, y + 1.8);
      for (let i = 0; i < 3; i++) poly(ctx, [iso(x + 0.5, y + 0.1 + i * 0.55), iso(x + 1.3, y + 0.1 + i * 0.55), iso(x + 1.3, y + 0.55 + i * 0.55), iso(x + 0.5, y + 0.55 + i * 0.55)], dim(i % 2 ? '#e8e2d2' : '#d8d0bc'));
      walls(ctx, x + 1.4, y + 0.5, 0.5, 0.6, 0, 9, 'board', { n: 2 }); roof(ctx, [x + 1.4, y + 0.5, x + 1.9, y + 1.1], 9, 6, 0.06, 'thatch');
      smoke(ctx, ...iso(x + 1.65, y + 0.8, 18), t, 0.8, '244,244,240');
      break;
    }
    // civic (the shrine and the ferry are drawn as Edo's, in the era's materials as the palette has them)
    case 'temple': { // (a temple hall under its great roof, its bell in an open bell house)
      walls(ctx, x + 0.2, y + 0.1, 1.2, 0.9, 0, 14, 'timber', { n: 4, post: 'darkwood' });
      roof(ctx, [x + 0.2, y + 0.1, x + 1.4, y + 1.0], 14, 14, 0.16, 'board');
      const [cx, cy] = [x + 1.65, y + 1.25];
      for (const [u, v] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) box(ctx, cx + u - 0.025, cy + v - 0.025, 0.05, 0.05, 16, faceCols(M('timber')));
      roof(ctx, [cx - 0.22, cy - 0.22, cx + 0.22, cy + 0.22], 16, 6, 0.04, 'board');
      const [bx, by] = iso(cx, cy, 12); ellipse(ctx, bx, by, 3.6, 5, dim('#7a6a4a'));
      break;
    }
    case 'watchtower': { // (a watchtower of rough timber on a stone footing, its lookout's roof)
      const [cx, cy] = [x + 1.0, y + 0.8], H = 44;
      base(ctx, [cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3], 0, 5, 'rough', 0.06);
      for (const [u, v] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(ctx, cx + u - 0.03, cy + v - 0.03, 0.06, 0.06, H - 5, faceCols(M('timber')), 5);
      walls(ctx, cx - 0.26, cy - 0.26, 0.52, 0.52, H, 7, 'board', { n: 2 });
      roof(ctx, [cx - 0.3, cy - 0.3, cx + 0.3, cy + 0.3], H + 7, 7, 0.06, 'stoneBoard');
      break;
    }
    case 'council': { // (a council hall: a long hall, its curtain (maku) round the court in the lord's mon)
      walls(ctx, x + 0.2, y, 1.4, 0.8, 0, 13, 'timber', { n: 4, post: 'darkwood' });
      roof(ctx, [x + 0.2, y, x + 1.6, y + 0.8], 13, 10, 0.14, 'stoneBoard');
      for (let i = 0; i < 4; i++) {
        const u = x + 0.1 + i * 0.45;
        poly(ctx, [iso(u, y + 1.4, 10), iso(u + 0.42, y + 1.4, 10), iso(u + 0.42, y + 1.4, 2), iso(u, y + 1.4, 2)], dim('#f1ece2'));
        const [mx, my] = iso(u + 0.21, y + 1.4, 6); ellipse(ctx, mx, my, 2.4, 2.4, dim('#2c2a29'));
      }
      break;
    }
    case 'kosatsu': { // (a notice board: posted edicts under a little roof, on a stone base, a fence before it)
      base(ctx, [x + 0.5, y + 0.6, x + 1.5, y + 1.0], 0, 4, 'rough', 0.04);
      for (const u of [0.6, 1.4]) box(ctx, x + u, y + 0.78, 0.05, 0.05, 26, faceCols(M('timber')), 4);
      poly(ctx, [iso(x + 0.6, y + 0.8, 26), iso(x + 1.45, y + 0.8, 26), iso(x + 1.45, y + 0.8, 14), iso(x + 0.6, y + 0.8, 14)], dim('#cdb88e'));
      ctx.fillStyle = dim('#3a3530'); for (let i = 0; i < 4; i++) { const [px, py] = iso(x + 0.7 + i * 0.2, y + 0.81, 24); ctx.fillRect(px - 0.6, py, 1.2, 8); }
      roof(ctx, [x + 0.52, y + 0.66, x + 1.52, y + 0.94], 30, 5, 0.1, 'board');
      palisade(ctx, x + 0.4, y + 1.35, 1.2, 6);
      break;
    }
    default: edoPiece(ctx, x, y, kind, t); // (the shrine, the ferry)
  }
}

// ---------- Meiji (M43: 5 yard pieces per zone) ----------

function meijiGasLamp(ctx, gx, gy, h = 16) {
  const [px, py] = iso(gx, gy);
  ctx.fillStyle = M('iron'); ctx.fillRect(px - 0.7, py - h, 1.4, h);
  poly(ctx, [[px - 2, py - h], [px + 2, py - h], [px + 1.5, py - h - 3.5], [px - 1.5, py - h - 3.5]], night() ? mat('lampLight') : M('glass'));
  if (night()) glow(ctx, px, py - h - 2, 16, alpha(mat('lampLight'), 0.5 * darkness()));
}

function meijiPiece(ctx, x, y, kind, t) {
  const win = night() ? mat('shoji') : M('glass');
  switch (kind) {
    // residential: nagaya, yokan, pumpwell, pond, geshuku
    case 'nagaya': {
      walls(ctx, x, y, 1.8, 0.62, 0, 11, 'timber', { n: 5, post: 'darkwood' });
      for (let i = 0; i < 5; i++) lattice(ctx, y + 0.62, x + 0.06 + i * 0.36, x + 0.24 + i * 0.36, 1, 8);
      roof(ctx, [x, y, x + 1.8, y + 0.62], 11, 6, 0.1, 'tile');
      const [p0x, p0y] = iso(x + 0.3, y + 1.1), [p1x, p1y] = iso(x + 1.5, y + 1.1);
      ctx.fillStyle = M('bamboo'); ctx.fillRect(p0x - 0.6, p0y - 16, 1.2, 16); ctx.fillRect(p1x - 0.6, p1y - 16, 1.2, 16);
      ['#1d4e89', '#f1e7cc', '#d12c38'].forEach((c, i) => cloth(ctx, x + 0.4 + i * 0.36, y + 1.1, 15, 0.3, 7, c, t, i));
      break;
    }
    case 'yokan': { // (a Western clapboard villa, yōkan, attached to a tiled Japanese wing)
      walls(ctx, x + 0.05, y + 0.3, 0.85, 0.72, 0, 12, 'timber', { n: 3, post: 'darkwood' });
      lattice(ctx, y + 1.02, x + 0.15, x + 0.75, 1.5, 9);
      roof(ctx, [x + 0.05, y + 0.3, x + 0.9, y + 1.02], 12, 6, 0.1, 'tile');
      // pale sage/cream Western yōkan wing with brick chimney & bay window
      box(ctx, x + 0.88, y + 0.18, 0.88, 0.88, 19, faceCols(dim('#dce6d8')), 0);
      quadOnY(ctx, y + 1.065, x + 1.05, x + 1.32, 3, 9.5, win);
      quadOnY(ctx, y + 1.065, x + 1.05, x + 1.55, 11.5, 16.8, win);
      roof(ctx, [x + 0.88, y + 0.18, x + 1.76, y + 1.06], 19, 8, 0.1, 'copper');
      box(ctx, x + 1.54, y + 0.24, 0.16, 0.16, 26, faceCols(M('brick')), 0);
      pine(ctx, x + 0.35, y + 1.4, 0.9);
      break;
    }
    case 'pumpwell': { // (shared stone well fitted with a green cast-iron hand pump)
      const [cx, cy] = iso(x + 0.85, y + 0.85);
      ellipse(ctx, cx, cy - 3, 10, 5.5, M('cutStone'));
      box(ctx, x + 0.62, y + 0.62, 0.46, 0.46, 1.5, faceCols(M('timber')), 3);
      // cast-iron hand pump column, spout & lever
      const [px, py] = iso(x + 0.85, y + 0.85, 4.5);
      ctx.fillStyle = dim('#2f5e48'); ctx.fillRect(px - 1.8, py - 12, 3.6, 12);
      ellipse(ctx, px, py - 12.5, 2.8, 1.8, dim('#2f5e48'));
      ctx.strokeStyle = M('iron'); ctx.lineWidth = 1.4;
      const dip = Math.sin(t * 1.4) * 2.5;
      ctx.beginPath(); ctx.moveTo(px + 1.5, py - 8); ctx.lineTo(px + 6, py - 6.5); ctx.moveTo(px - 1, py - 12); ctx.lineTo(px - 9, py - 8 + dip); ctx.stroke();
      for (const [u, v] of [[0.35, 1.25], [1.3, 1.15]]) { const [tx, ty] = iso(x + u, y + v); ellipse(ctx, tx, ty - 2, 4.5, 2.4, M('timber')); ellipse(ctx, tx, ty - 3, 3.5, 1.8, dim('#6d9ab8')); }
      break;
    }
    case 'geshuku': { // (two-storey student boarding house with upper wooden rail balcony and desk lamps)
      walls(ctx, x + 0.08, y + 0.15, 1.65, 0.88, 0, 11, 'timber', { n: 5, post: 'darkwood' });
      walls(ctx, x + 0.1, y + 0.18, 1.61, 0.82, 11, 10, 'plaster', { n: 5, post: 'timber' });
      for (let i = 0; i < 4; i++) {
        lattice(ctx, y + 1.03, x + 0.18 + i * 0.38, x + 0.42 + i * 0.38, 2, 8.5);
        lattice(ctx, y + 1.01, x + 0.18 + i * 0.38, x + 0.42 + i * 0.38, 12.5, 19);
      }
      ctx.strokeStyle = M('darkwood'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(...iso(x + 0.1, y + 1.06, 14.5)); ctx.lineTo(...iso(x + 1.71, y + 1.06, 14.5)); ctx.stroke();
      roof(ctx, [x + 0.08, y + 0.15, x + 1.73, y + 1.03], 21, 7, 0.12, 'tile');
      meijiGasLamp(ctx, x + 1.55, y + 1.38, 15);
      break;
    }
    // commercial: kankoba, shinbun, kabuki, photostudio, bank
    case 'kankoba': { // (kankōba indoor arcade bazaar, 1878: brick-and-stucco two-storey front, arched passage & flags)
      walls(ctx, x + 0.06, y + 0.15, 1.7, 0.98, 0, 19, 'brick', { posts: false });
      box(ctx, x + 0.04, y + 0.13, 1.74, 1.02, 1.4, faceCols(M('mortar')), 10);
      quadOnY(ctx, y + 1.135, x + 0.68, x + 1.14, 0, 9.5, night() ? '#ffe6a3' : dim('#2b231e')); // central bazaar arcade opening
      for (const u of [0.2, 1.28]) {
        quadOnY(ctx, y + 1.135, x + u, x + u + 0.34, 2.5, 8.5, win);
        quadOnY(ctx, y + 1.135, x + u, x + u + 0.34, 12, 17, win);
      }
      roof(ctx, [x + 0.06, y + 0.15, x + 1.76, y + 1.13], 19, 7.5, 0.12, 'tile');
      for (const [u, col] of [[0.55, '#d12c38'], [1.27, '#1d4e89']]) nobori(ctx, x + u, y + 1.38, 30, col, t, u * 5);
      break;
    }
    case 'shinbun': { // (newspaper office, shinbun-sha, with hanging gōgai extra bulletins & gas lamp)
      walls(ctx, x + 0.1, y + 0.2, 1.55, 0.9, 0, 17, 'brick', { posts: false });
      box(ctx, x + 0.08, y + 0.18, 1.59, 0.94, 1.4, faceCols(M('mortar')), 17);
      for (const u of [0.22, 0.72, 1.18]) quadOnY(ctx, y + 1.105, x + u, x + u + 0.28, 3, 13, win);
      roof(ctx, [x + 0.1, y + 0.2, x + 1.65, y + 1.1], 18.4, 7, 0.1, 'tile');
      // gōgai extra-edition sheets posted on a board out front
      box(ctx, x + 0.25, y + 1.3, 0.75, 0.1, 11, faceCols(M('darkwood')), 0);
      for (let i = 0; i < 3; i++) quadOnY(ctx, y + 1.405, x + 0.3 + i * 0.22, x + 0.48 + i * 0.22, 3.5, 9.8, dim('#f6f2e8'));
      meijiGasLamp(ctx, x + 1.45, y + 1.35, 16);
      break;
    }
    case 'kabuki': { // (kabuki theatre, Shintomi-za 1878: drum tower & banners, now fronted by cast-iron gas lamps!)
      edoPiece(ctx, x, y, 'kabuki', t);
      for (const u of [0.35, 1.25]) meijiGasLamp(ctx, x + u, y + 1.55, 15);
      break;
    }
    case 'photostudio': { // (photographer's studio, shashin-kan: clapboard two-storey building with broad glass skylight)
      walls(ctx, x + 0.15, y + 0.2, 1.5, 0.95, 0, 17, 'stucco', { posts: false });
      quadOnY(ctx, y + 1.155, x + 0.3, x + 0.75, 2.5, 10, win);
      quadOnY(ctx, y + 1.155, x + 0.95, x + 1.25, 0, 10, M('darkwood'));
      const r = roof(ctx, [x + 0.15, y + 0.2, x + 1.65, y + 1.15], 17, 9, 0.1, 'tile');
      // broad slanted glass skylight across the near roof slope
      poly(ctx, [iso(x + 0.35, y + 1.12, 17.5), iso(x + 1.45, y + 1.12, 17.5), iso(x + 1.3, y + 0.72, r.zr - 1), iso(x + 0.5, y + 0.72, r.zr - 1)], night() ? '#ffe8a6' : dim('#9ec9e2'));
      break;
    }
    case 'bank': { // (giyōfū bank, ginkō: dressed stone & brick hall with columned stone porch and pediment)
      walls(ctx, x + 0.12, y + 0.15, 1.6, 0.95, 0, 19, 'cutStone', { posts: false });
      box(ctx, x + 0.08, y + 0.11, 1.68, 1.03, 1.8, faceCols(M('mortar')), 19);
      for (const u of [0.24, 1.34]) quadOnY(ctx, y + 1.105, x + u, x + u + 0.24, 4, 15, win);
      // stone portico columns & pediment
      for (const u of [0.64, 1.14]) box(ctx, x + u, y + 1.12, 0.09, 0.09, 15, faceCols(M('mortar')), 0);
      quadOnY(ctx, y + 1.105, x + 0.78, x + 1.06, 0, 12, M('iron'));
      poly(ctx, [iso(x + 0.58, y + 1.2, 15), iso(x + 1.26, y + 1.2, 15), iso(x + 0.92, y + 1.2, 21)], M('mortar'));
      roof(ctx, [x + 0.12, y + 0.15, x + 1.72, y + 1.1], 20.8, 6.5, 0.08, 'copper');
      break;
    }
    // harbor: steamship, godowns, lighthouse, customs, coalyard
    case 'steamship': { // (black-hulled coastal steamship moored at a riveted iron pier, funnel smoking)
      water(ctx, x, y, x + 0.95, y + 1.8);
      box(ctx, x + 0.92, y + 0.15, 0.34, 1.5, 2.5, faceCols(M('iron')));
      // steamship hull, white superstructure & raked red-banded funnel
      box(ctx, x + 0.22, y + 0.18, 0.46, 1.44, 5.5, faceCols(dim('#232830')));
      box(ctx, x + 0.27, y + 0.48, 0.36, 0.82, 4.5, faceCols(M('stucco')), 5.5);
      box(ctx, x + 0.39, y + 0.78, 0.13, 0.13, 12, faceCols(dim('#1d2026')), 10);
      box(ctx, x + 0.385, y + 0.775, 0.14, 0.14, 2.4, faceCols(dim('#c4382c')), 17);
      smoke(ctx, ...iso(x + 0.45, y + 0.84, 23), t, 0.95);
      for (const v of [0.35, 1.15]) box(ctx, x + 1.35, y + v, 0.28, 0.24, 4, faceCols(dim('#c69c68')));
      break;
    }
    case 'godowns': { // (twin red-brick harbour godowns along a dressed-stone quay)
      water(ctx, x, y, x + 0.52, y + 1.8);
      box(ctx, x + 0.52, y, 0.14, 1.8, 3.2, faceCols(M('cutStone')));
      for (let i = 0; i < 2; i++) {
        const yy = y + 0.06 + i * 0.86;
        walls(ctx, x + 0.74, yy, 0.86, 0.72, 0, 17, 'brick', { posts: false });
        box(ctx, x + 0.72, yy - 0.02, 0.9, 0.76, 1.2, faceCols(M('mortar')), 9.5);
        roof(ctx, [x + 0.74, yy, x + 1.6, yy + 0.72], 17, 7, 0.1, 'tile');
        box(ctx, x + 1.58, yy + 0.24, 0.05, 0.22, 9, faceCols(M('iron')));
      }
      break;
    }
    case 'lighthouse': { // (Brunton-style white cylindrical Western lighthouse on a stone base)
      water(ctx, x, y, x + 0.72, y + 1.8);
      const top = base(ctx, [x + 0.72, y + 0.48, x + 1.52, y + 1.28], 0, 9, 'cut', 0.08);
      const [cx, cy] = [(top[0] + top[2]) / 2, (top[1] + top[3]) / 2];
      // tapering white tower in three stacked rings + iron gallery + glass lantern + red dome
      for (let i = 0; i < 3; i++) {
        const w = 0.4 - i * 0.05;
        box(ctx, cx - w / 2, cy - w / 2, w, w, 9, faceCols(M('stucco')), 9 + i * 9);
      }
      box(ctx, cx - 0.22, cy - 0.22, 0.44, 0.44, 1.6, faceCols(M('iron')), 36);
      box(ctx, cx - 0.16, cy - 0.16, 0.32, 0.32, 7, faceCols(night() ? '#fff3b8' : M('glass')), 37.6);
      const [dx, dy] = iso(cx, cy, 44.6);
      poly(ctx, [[dx - 7, dy], [dx, dy - 7], [dx + 7, dy]], dim('#b8362c'));
      if (night()) glow(ctx, ...iso(cx, cy, 41), 46, alpha('#fff3b8', 0.68 * darkness()));
      break;
    }
    case 'customs': { // (customs house, zeikan: stucco hall with arched veranda, flagstaff & inspection shed)
      water(ctx, x, y, x + 0.45, y + 1.8);
      box(ctx, x + 0.45, y, 0.14, 1.8, 3, faceCols(M('cutStone')));
      walls(ctx, x + 0.72, y + 0.2, 1.02, 0.92, 0, 17, 'stucco', { posts: false });
      for (const v of [0.34, 0.76]) quadOnX(ctx, x + 1.745, y + v, y + v + 0.2, 3.5, 13, win);
      roof(ctx, [x + 0.72, y + 0.2, x + 1.74, y + 1.12], 17, 7, 0.1, 'tile');
      const [fx, fy] = iso(x + 0.78, y + 1.4, 0);
      ctx.fillStyle = M('iron'); ctx.fillRect(fx - 0.7, fy - 30, 1.4, 30);
      poly(ctx, [[fx + 0.7, fy - 29], [fx + 10, fy - 27], [fx + 10, fy - 21], [fx + 0.7, fy - 22]], dim('#d12c38'));
      break;
    }
    case 'coalyard': { // (bunker coal yard: black coal heaps, timber coal trestle & coaling barge)
      water(ctx, x, y, x + 0.5, y + 1.8);
      boat(ctx, x + 0.25, y + 0.9, 0.95);
      for (const [u, v, r] of [[0.95, 0.65, 12], [1.45, 0.95, 10], [1.05, 1.35, 9]]) {
        const [px, py] = iso(x + u, y + v);
        poly(ctx, [[px - r, py], [px - r * 0.3, py - r * 0.7], [px + r * 0.4, py - r * 0.6], [px + r, py]], dim('#24262b'));
      }
      box(ctx, x + 0.6, y + 0.2, 1.1, 0.18, 10, faceCols(M('timber')));
      break;
    }
    // civic: postoffice, school, koban, telegraph, shrine
    case 'postoffice': { // (Meiji post office, yūbin-kyoku, with round red pillar postbox at its door)
      walls(ctx, x + 0.15, y + 0.18, 1.5, 0.92, 0, 17, 'brick', { posts: false });
      box(ctx, x + 0.12, y + 0.15, 1.56, 0.98, 1.4, faceCols(M('mortar')), 17);
      for (const u of [0.28, 1.24]) quadOnY(ctx, y + 1.105, x + u, x + u + 0.26, 3.5, 13.5, win);
      quadOnY(ctx, y + 1.105, x + 0.76, x + 1.04, 0, 12, M('darkwood'));
      roof(ctx, [x + 0.15, y + 0.18, x + 1.65, y + 1.1], 18.4, 7.5, 0.1, 'tile');
      // round red pillar postbox at the door
      const [px, py] = iso(x + 1.28, y + 1.36);
      ctx.fillStyle = dim('#c43028'); ctx.fillRect(px - 2.4, py - 10, 4.8, 9.5);
      ellipse(ctx, px, py - 10.5, 2.8, 1.8, dim('#d63a30'));
      break;
    }
    case 'school': { // (giyōfū elementary school, shōgakkō: white clapboard, balcony porch & cupola belfry)
      walls(ctx, x + 0.08, y + 0.15, 1.68, 0.88, 0, 18, 'stucco', { posts: false });
      for (let i = 0; i < 4; i++) {
        const u = x + 0.2 + i * 0.39;
        if (i !== 1 && i !== 2) quadOnY(ctx, y + 1.035, u, u + 0.22, 3, 8.5, win);
        quadOnY(ctx, y + 1.035, u, u + 0.22, 11, 16, win);
      }
      box(ctx, x + 0.72, y + 1.02, 0.42, 0.24, 10, faceCols(M('stucco')), 0);
      roof(ctx, [x + 0.08, y + 0.15, x + 1.76, y + 1.03], 18, 7, 0.1, 'tile');
      box(ctx, x + 0.8, y + 0.46, 0.26, 0.26, 7, faceCols(M('stucco')), 22);
      const [cx, cy] = iso(x + 0.93, y + 0.59, 29);
      poly(ctx, [[cx - 5.5, cy], [cx, cy - 6.5], [cx + 5.5, cy]], M('copper'));
      break;
    }
    case 'koban': { // (neighborhood red-brick police box, kōban, with peaked roof & glowing red night lamp)
      walls(ctx, x + 0.52, y + 0.42, 0.82, 0.74, 0, 14, 'brick', { posts: false });
      quadOnY(ctx, y + 1.165, x + 0.64, x + 0.86, 3.5, 10.5, win);
      quadOnY(ctx, y + 1.165, x + 0.96, x + 1.2, 0, 10.5, M('darkwood'));
      roof(ctx, [x + 0.52, y + 0.42, x + 1.34, y + 1.16], 14, 7, 0.1, 'copper');
      const [lx, ly] = iso(x + 0.93, y + 1.2, 12.5);
      ellipse(ctx, lx, ly, 2, 2, '#e63b2e');
      if (night()) glow(ctx, lx, ly, 16, alpha('#ff4a3a', 0.6 * darkness()));
      // notice board beside the kōban
      box(ctx, x + 1.5, y + 0.85, 0.34, 0.1, 12, faceCols(M('darkwood')), 0);
      break;
    }
    case 'telegraph': { // (telegraph office, denshin-kyoku: brick building with roof insulator rack & tall pole)
      walls(ctx, x + 0.15, y + 0.22, 1.35, 0.88, 0, 16, 'brick', { posts: false });
      for (const u of [0.3, 0.88]) quadOnY(ctx, y + 1.105, x + u, x + u + 0.28, 3.5, 12.5, win);
      roof(ctx, [x + 0.15, y + 0.22, x + 1.5, y + 1.1], 16, 7, 0.1, 'tile');
      // roof wire rack and tall multi-arm telegraph pole
      const [px, py] = iso(x + 1.68, y + 1.05, 0);
      ctx.strokeStyle = M('pole'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 38); ctx.stroke();
      ctx.lineWidth = 1.2;
      for (const dy of [35, 30, 25]) {
        ctx.beginPath(); ctx.moveTo(px - 7, py - dy); ctx.lineTo(px + 7, py - dy); ctx.stroke();
        for (const dx of [-5.5, -2, 2, 5.5]) ellipse(ctx, px + dx, py - dy - 1, 1, 1.2, dim('#eef4f7'));
      }
      break;
    }
    default: edoPiece(ctx, x, y, kind, t); // ('pond', 'shrine')
  }
}

// ---------- the ward's ----------

/** What each zone says on an era's sheet (its card's Zone row, the toast): its yard's pieces, its agents as ever. */
const WORDS = {
  edo: {
    residential: ['Its yard is a residential ward: a nagaya row, a samurai gate, a well, a garden or a rice store. Its agents stay machiya', 'its yard is a residential ward now'],
    commercial: ['Its yard is a merchant ward: a kabuki theatre, a teahouse, a bathhouse, a dry-goods shop or a soba stall. Its agents stay machiya', 'its yard is a merchant ward now'],
    harbor: ['Its yard is the waterfront: a coastal trader at its quay, quay kura, a stone lighthouse, a fish market or a ferry landing. Its agents stay machiya', 'its yard is the waterfront now'],
    civic: ['Its yard is a temple and office ward: a temple gate, a shrine, a terakoya, the magistrate\'s office or a fire lookout. Its agents stay machiya', 'its yard is a temple ward now'],
  },
  sengoku: {
    residential: ["Its yard is where the castle's people live: a thatched minka, the ashigaru's barracks, a retainer's house, a well or vegetable plots. Its agents stay yagura", 'its yard is a residential ward now'],
    commercial: ['Its yard is the road\'s trade: a hatago inn, a sake seller, a tea hut, a toll barrier or a pedlar\'s stall. Its agents stay yagura', 'its yard is a market ward now'],
    harbor: ['Its yard is the landing: a war junk, boat sheds, a beacon fire, salt pans or a ferry. Its agents stay yagura', 'its yard is the landing now'],
    civic: ['Its yard is a temple and council ward: a temple and its bell, a shrine, a watchtower, the council hall or the notice board. Its agents stay yagura', 'its yard is a temple ward now'],
  },
  meiji: {
    downtown: ['Brick town: its agents are shōka shophouses round the prefectural office, modernising as their tokens grow', 'its ward is brick town again', 'Brick town'],
    industry: ['Mills: a silk-reeling mill, brick kiln, steam brewery, steam rice mill or red-brick warehouse stands in the yard. Its agents stay shōka', 'its yard has mills now', 'Mills'],
    residential: ['Its yard is a residential ward: a nagaya row, a Western yōkan villa, a hand-pump well, a pond garden or a student boarding house. Its agents stay shōka', 'its yard is a residential ward now'],
    commercial: ['Its yard is a commercial ward: a kankōba bazaar, a newspaper office, a gaslit kabuki theatre, a photographer\'s studio or a giyōfū bank. Its agents stay shōka', 'its yard is a commercial ward now'],
    harbor: ['Its yard is the treaty port: a steamship at an iron pier, brick godowns, a white Western lighthouse, a customs house or a coal yard. Its agents stay shōka', 'its yard is the port now'],
    civic: ['Its yard is a public ward: a post office with its red postbox, a giyōfū elementary school, a red-brick kōban, a telegraph office or a shrine. Its agents stay shōka', 'its yard is a public ward now'],
  },
};
/** City's zones in era's words, where it has them (the rest City's as they are). */
const zonesOf = (era) => CITY_ZONES.map((z) => {
  const w = WORDS[era]?.[z.id];
  return w ? { ...z, ...(w[2] ? { label: w[2] } : {}), title: w[0], says: w[1] } : z;
});

/** The yard piece ward p shows on era's sheet: { zone, kind } for a zone with pieces, by its seed; or null. */
function yardOf(p, era, zone) {
  const set = YARDS[era]?.[zone];
  return set ? { zone, kind: set[hash(String(p.key || '')) % set.length] } : null;
}
/** Draws the piece of kind for era at (x, y) on the map (its top corner), t the time. */
function drawYard(ctx, x, y, kind, era, t = 0) {
  if (era === 'meiji') meijiPiece(ctx, x, y, kind, t);
  else if (era === 'edo') edoPiece(ctx, x, y, kind, t);
  else if (era === 'sengoku') sengokuPiece(ctx, x, y, kind, t);
}

export { YARD_ZONES, YARDS, yardOf, drawYard, zonesOf };
