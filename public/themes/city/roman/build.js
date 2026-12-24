// Roman's Build menu (R24–R27, R42): each piece keeps its City rules (price, size, facing, stops, behaviour) and gets
// a Roman name and look, in rows Buildings · Trades · Aqueduct, plus Thermae of Roman's own (110, 2x2, direct pair
// with Edo's bathhouse).
import { SANS, iso, hash, ellipse, poly, glow, alpha, faceCols, quadOnY } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, base as stoneBase, stoneLantern, frame, scaffold } from '../../../fieldguide/japan.js';
import { regulars } from '../js/cafe.js';
import { cheering } from '../js/build.js';
import { drawBoard } from '../js/board.js';
import { gasLevel } from '../js/industry.js';
import { grid } from '../js/infra.js';
import { person } from './people.js';

const T = (n) => dim(mat(n));
const night = () => darkness() > 0.3;
const PIECES = {
  raedahalt: { city: 'busstop', title: 'Raeda halt', row: 'Buildings' },
  thermopolium: { city: 'shop', title: 'Thermopolium', row: 'Buildings' },
  caupona: { city: 'cafe', title: 'Caupona', row: 'Buildings' },
  hortus: { city: 'pocket', title: 'Hortus', row: 'Buildings' },
  nymphaeum: { city: 'fountain', title: 'Nymphaeum', row: 'Buildings' },
  stonebridge: { city: 'bridge', title: 'Stone arch footbridge', row: 'Buildings' },
  signaltower: { city: 'mast', title: 'Signal tower', row: 'Buildings' },
  mansio: { city: 'station', title: 'Mansio', row: 'Buildings' },
  amphitheatre: { city: 'stadium', title: 'Amphitheatre', row: 'Buildings' },
  thermae: { own: { price: 110, size: 2, turns: true }, title: 'Thermae · baths', plain: 'Baths', row: 'Buildings' },
  dyers: { city: 'watertower', title: "Dyer's vats", row: 'Trades' },
  granary: { city: 'gasholder', title: 'Granary', row: 'Trades' },
  amphorayard: { city: 'yard', title: 'Amphora yard', row: 'Trades' },
  builders: { city: 'site', title: "Builders' site", row: 'Aqueduct' },
  aqueduct: { city: 'pylon', title: 'Aqueduct arch', row: 'Aqueduct' },
  lacus: { city: 'turbine', title: 'Street fountain', row: 'Aqueduct' },
  castellum: { city: 'substation', title: 'Castellum divisorium', row: 'Aqueduct' },
  aqueducthead: { city: 'nuclear', title: 'Aqueduct head', row: 'Aqueduct' },
};
const ROWS = ['Buildings', 'Trades', 'Aqueduct'];
const TURNS = { dyers: ['#7a2e4a', '#2e4a7a', '#a8332a', '#c99a2a'] };

function tablesOf(cityKinds) {
  const kinds = {};
  const counterparts = {};
  for (const [own, P] of Object.entries(PIECES)) {
    const K = P.own || cityKinds[P.city];
    kinds[own] = { title: P.title, size: K.size, price: K.price };
    if (P.city) counterparts[P.city] = own;
  }
  return { kinds, counterparts, direct: { 'japan.edo': { bathhouse: 'thermae' } }, turnColours: TURNS };
}
const steamOf = (lv) => Math.max(0, Math.min(1, (lv - 0.1) / 0.8));
const ownKinds = () => Object.fromEntries(Object.entries(PIECES).filter(([, P]) => P.own).map(([k, P]) => [`city.roman:${k}`, { title: P.title, ...P.own, tall: 60 }]));

function catalogOf(cityCatalog, english, have) {
  const byCity = new Map(cityCatalog().map((c) => [c.kind, c]));
  const out = [];
  for (const [own, P] of Object.entries(PIECES)) {
    const c = P.city ? byCity.get(P.city) : null;
    if (P.city && !c) continue;
    const price = c ? c.price : P.own.price;
    const title = english && P.plain ? P.plain : P.title;
    out.push({ ...(c || { ride: false, laid: false }), kind: `city.roman:${own}`, title, price, afford: c ? c.afford : price <= have, group: P.row === 'Buildings' ? null : P.row });
  }
  return out.sort((a, b) => ROWS.indexOf(a.group || 'Buildings') - ROWS.indexOf(b.group || 'Buildings') || a.price - b.price);
}

// ---------- art ----------
const nightOn = () => darkness() > 0.3;
const mid = (at, n) => [at[0] + n / 2, at[1] + n / 2];
const hit = (at, n, tall) => { const [x, y] = iso(...mid(at, n)); return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 }; };
const paved = (ctx, at, n) => poly(ctx, [iso(at[0], at[1]), iso(at[0] + n, at[1]), iso(at[0] + n, at[1] + n), iso(at[0], at[1] + n)], dim(mat('travertine'), 0.92));
function people(ctx, [gx, gy], n, seed = 0) {
  for (let i = 0; i < n; i++) {
    const [px, py] = iso(gx - 0.3 + (i % 3) * 0.3, gy + 0.32 + Math.floor(i / 3) * 0.15);
    person(ctx, px, py, { who: `roman-build:${seed}:${i}`, kit: { top: ['#e6dcc2', '#b5563a', '#c99a4a', '#5a6a8a'][(seed + i) % 4] }, height: 10, pose: 'stand', renderer: 'flat' });
  }
}
function stall(ctx, x0, y0, w, d, h, colour) {
  walls(ctx, x0, y0, w, d, 0, 4, 'stuccoWhite', { posts: false });
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath();
  for (const [u, v] of [[0, 0], [w, 0], [0, d], [w, d]]) { ctx.moveTo(...iso(x0 + u, y0 + v, 4)); ctx.lineTo(...iso(x0 + u, y0 + v, h)); }
  ctx.stroke();
  poly(ctx, [iso(x0 - 0.1, y0 - 0.08, h), iso(x0 + w + 0.1, y0 - 0.08, h), iso(x0 + w + 0.1, y0 + d + 0.1, h - 3), iso(x0 - 0.1, y0 + d + 0.1, h - 3)], dim(colour || '#a8332a'));
}
function amphora(ctx, gx, gy, z = 0) {
  const [x, y] = iso(gx, gy, z);
  ellipse(ctx, x, y - 3, 3, 4.4, dim('#b98f5a'));
  ellipse(ctx, x, y - 7, 1.3, 1, dim('#8a6440'));
}
function footbridge(ctx, at, side, j) {
  const P = side === 1 ? (u, v) => [at[0] + v, at[1] + u] : (u, v) => [at[0] + u, at[1] + v];
  const pt = (u, v, z) => iso(...P(u, v), z);
  if (j == null) {
    const hs = [0, 1, 2, 3].map((k) => footbridge(ctx, at, side, k));
    return { x0: Math.min(...hs.map((h) => h.x0)), y0: Math.min(...hs.map((h) => h.y0)), x1: Math.max(...hs.map((h) => h.x1)), y1: Math.max(...hs.map((h) => h.y1)) };
  }
  const zAt = (v) => (v <= 0.2 || v >= 3.8 ? 0 : 13 * Math.sin((Math.PI * (v - 0.2)) / 3.6) + 1);
  const [v0, v1] = [j, j + 1];
  const stone = T('travertine');
  // arch body / ramp
  const top = [pt(0.18, v0, zAt(v0)), pt(0.82, v0, zAt(v0)), pt(0.82, v1, zAt(v1)), pt(0.18, v1, zAt(v1))];
  poly(ctx, top, stone);
  ctx.strokeStyle = T('stoneJoint'); ctx.lineWidth = 0.6;
  ctx.beginPath(); for (let k = 1; k < 4; k++) { const v = v0 + k / 4; ctx.moveTo(...pt(0.18, v, zAt(v))); ctx.lineTo(...pt(0.82, v, zAt(v))); } ctx.stroke();
  // parapets
  for (const u of [0.18, 0.82]) {
    ctx.strokeStyle = T('marble'); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(...pt(u, v0, zAt(v0) + 5)); ctx.lineTo(...pt(u, v1, zAt(v1) + 5));
    ctx.moveTo(...pt(u, v0, zAt(v0))); ctx.lineTo(...pt(u, v0, zAt(v0) + 5));
    ctx.moveTo(...pt(u, v1, zAt(v1))); ctx.lineTo(...pt(u, v1, zAt(v1) + 5)); ctx.stroke();
  }
  const [x, y] = pt(0.5, j + 0.5, 0);
  return { x0: x - 32, y0: y - 28, x1: x + 32, y1: y + 16 };
}

function artOf() {
  const art = (ctx, kind, at, t, { id = '', n = 1, side = 0, floor: withFloor = true, part } = {}) => {
    const own = kind.split(':')[1] || kind;
    if (own === 'stonebridge') return footbridge(ctx, at, side, part);
    const [gx, gy] = mid(at, n);
    const [x0, y0] = at;
    const seed = hash(String(id)) % 97;
    if (withFloor) paved(ctx, at, n);
    switch (own) {
      case 'raedahalt': { // mounting block, bench and milestone
        box(ctx, x0 + 0.15, y0 + 0.35, 0.4, 0.3, 5, faceCols(T('travertine')));
        box(ctx, x0 + 0.2, y0 + 0.78, 0.6, 0.1, 4, faceCols(T('timber')));
        box(ctx, x0 + 0.72, y0 + 0.2, 0.12, 0.12, 16, faceCols(T('marble')));
        return hit(at, n, 24);
      }
      case 'thermopolium': { // hot-food counter with sunken dolia, awning
        stall(ctx, x0 + 0.12, y0 + 0.2, 0.75, 0.45, 12, '#a8332a');
        box(ctx, x0 + 0.18, y0 + 0.74, 0.64, 0.12, 4, faceCols(T('travertine')));
        for (const u of [0.28, 0.5, 0.72]) { const [jx, jy] = iso(x0 + u, y0 + 0.68, 4); ellipse(ctx, jx, jy, 3, 2, T('travertine')); ellipse(ctx, jx, jy - 0.5, 2, 1.4, dim('#9a5a3a')); }
        return hit(at, n, 30);
      }
      case 'caupona': { // benches under a vine pergola, a figure per agent at work
        stall(ctx, x0 + 0.1, y0 + 0.1, 0.8, 0.5, 11, '#6f8a4a');
        box(ctx, x0 + 0.12, y0 + 0.75, 0.72, 0.12, 4, faceCols(T('timber')));
        const k = Math.min(4, regulars(id, Date.now()).length);
        people(ctx, [gx, gy + 0.15], k, seed);
        return hit(at, n, 24);
      }
      case 'hortus': { // cypresses, box hedges, a herm
        for (const [u, v] of [[0.35, 0.4], [1.55, 0.45], [0.45, 1.5]]) {
          const [px, py] = iso(x0 + u, y0 + v);
          ctx.fillStyle = T('trunk'); ctx.fillRect(px - 1, py - 5, 2, 5);
          ellipse(ctx, px, py - 19, 4.5, 15, T('leaf')); ellipse(ctx, px - 1, py - 21, 2.5, 10, T('leafLight'));
        }
        box(ctx, x0 + 0.85, y0 + 0.9, 0.22, 0.22, 12, faceCols(T('marble')));
        ellipse(ctx, ...iso(x0 + 0.96, y0 + 1.01, 15), 2.4, 2.8, T('marble'));
        return hit(at, n, 40);
      }
      case 'nymphaeum': { // apsed fountain house, water spilling into a basin
        walls(ctx, x0 + 0.25, y0 + 0.2, 1.1, 0.55, 0, 15, 'marble', { n: 3, post: 'timber' });
        const [apx, apy] = iso(x0 + 0.8, y0 + 0.25, 15);
        ellipse(ctx, apx, apy - 4, 18, 9, T('travertine'));
        roof(ctx, [x0 + 0.25, y0 + 0.2, x0 + 1.35, y0 + 0.75], 15, 7, 0.1, 'tile');
        box(ctx, x0 + 0.4, y0 + 1.0, 1.2, 0.6, 5, faceCols(T('travertine')));
        poly(ctx, [iso(x0 + 0.48, y0 + 1.08, 5), iso(x0 + 1.52, y0 + 1.08, 5), iso(x0 + 1.52, y0 + 1.52, 5), iso(x0 + 0.48, y0 + 1.52, 5)], dim('#6d9ab8'));
        for (let i = 0; i < 3; i++) { const r = (t * 0.7 + i / 3) % 1; ellipse(ctx, ...iso(x0 + 1.0, y0 + 0.95, 13 - r * 8), 2 + r * 3, 1.5 + r * 2, 'rgba(220,245,255,0.65)'); }
        return hit(at, n, 44);
      }
      case 'signaltower': { // timber tower with fire beacon and horn
        for (const [u, v] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) { const [px, py] = iso(x0 + u, y0 + v); ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(...iso(x0 + 0.5 + (u - 0.5) * 0.6, y0 + 0.5 + (v - 0.5) * 0.6, 100)); ctx.stroke(); }
        for (let z = 20; z < 100; z += 18) { ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.23, y0 + 0.77, z)); ctx.lineTo(...iso(x0 + 0.77, y0 + 0.77, z)); ctx.strokeStyle = T('timber'); ctx.lineWidth = 1; ctx.stroke(); }
        box(ctx, x0 + 0.3, y0 + 0.3, 0.4, 0.4, 2, faceCols(T('timber')), 100);
        roof(ctx, [x0 + 0.3, y0 + 0.3, x0 + 0.7, y0 + 0.7], 100, 8, 0.08, 'board');
        const [bx, by] = iso(x0 + 0.5, y0 + 0.5, 108);
        ellipse(ctx, bx, by, 4, 2, T('bronze'));
        if (night()) { glow(ctx, bx, by - 4, 40, alpha('#ff8a3a', 0.6 * darkness())); ellipse(ctx, bx, by - 4, 2.4, 3.4, '#ffb24a'); }
        return hit(at, n, 128);
      }
      case 'mansio': { // posting inn with notice board (album)
        walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 1.2, 0, 17, 'stuccoWhite', { n: 4, post: 'timber' });
        roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.3], 17, 10, 0.14, 'tile');
        const [bx, by] = iso(x0 + 1.5, y0 + 1.55, 4);
        box(ctx, x0 + 1.25, y0 + 1.45, 0.5, 0.06, 18, faceCols(T('darkwood')));
        drawBoard(ctx, bx - 14, by - 26, 26, 20, 0.5);
        return hit(at, n, 48);
      }
      case 'amphitheatre': { // ring of arches, striped velarium, crowd (no combat)
        const [cx, cy] = iso(gx, gy);
        ellipse(ctx, cx, cy, 78, 39, T('travertine'));
        ellipse(ctx, cx, cy, 56, 28, T('marble'));
        ellipse(ctx, cx, cy, 40, 20, dim('#d9b48a'));
        ctx.strokeStyle = T('stoneJoint'); ctx.lineWidth = 1;
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 28); ctx.lineTo(cx + Math.cos(a) * 78, cy + Math.sin(a) * 39); ctx.stroke(); }
        const cheer = cheering();
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const jump = cheer ? Math.abs(Math.sin(t * 9 + i)) * 3 * cheer.k : 0;
          ellipse(ctx, cx + Math.cos(a) * 65, cy + Math.sin(a) * 32 - 5 - jump, 1.8, 2.4, dim(['#a8332a', '#e6dcc2', '#c99a4a', '#5a6a8a'][i % 4]));
        }
        for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
          const [px, py] = iso(gx + u, gy + v, 0);
          ctx.strokeStyle = T('timber'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 36); ctx.stroke();
        }
        poly(ctx, [iso(gx - 0.55, gy - 0.55, 36), iso(gx + 0.55, gy - 0.55, 36), iso(gx + 0.55, gy + 0.55, 36), iso(gx - 0.55, gy + 0.55, 36)], dim('#a8332a'));
        for (let i = 0; i < 6; i++) {
          const u0 = -0.55 + i * 0.183, u1 = u0 + 0.15;
          poly(ctx, [iso(gx + u0, gy - 0.55, 36), iso(gx + u1, gy - 0.55, 36), iso(gx + u1, gy + 0.55, 36), iso(gx + u0, gy + 0.55, 36)], dim(i % 2 ? '#efe6cf' : '#a8332a'));
        }
        return hit(at, n, 70);
      }
      case 'thermae': { // baths: hypocaust hall, pool, steam while agents work
        walls(ctx, x0 + 0.15, y0 + 0.2, 1.7, 1.1, 0, 18, 'brick', { n: 4, post: 'timber' });
        roof(ctx, [x0 + 0.14, y0 + 0.18, x0 + 1.86, y0 + 1.32], 20, 10, 0.16, 'tile');
        box(ctx, x0 + 0.35, y0 + 1.45, 1.3, 0.4, 5, faceCols(T('travertine')));
        poly(ctx, [iso(x0 + 0.42, y0 + 1.52, 5), iso(x0 + 1.58, y0 + 1.52, 5), iso(x0 + 1.58, y0 + 1.78, 5), iso(x0 + 0.42, y0 + 1.78, 5)], dim('#6d9ab8'));
        box(ctx, x0 + 0.25, y0 + 0.25, 0.22, 0.22, 44, faceCols(T('brick')));
        const steam = steamOf(gasLevel(id || 'ghost', t));
        const [sx, sy] = iso(x0 + 0.36, y0 + 0.36, 46);
        if (steam > 0) for (let i = 0; i < 4; i++) { const r = (t * 0.35 + i / 4) % 1; ellipse(ctx, sx + r * 8, sy - r * (12 + 22 * steam), (3 + r * 5) * (0.6 + 0.6 * steam), (2 + r * 3.5) * (0.6 + 0.6 * steam), `rgba(240,240,236,${0.5 * steam * (1 - r)})`); }
        return hit(at, n, 66);
      }
      case 'dyers': { // cloth drying frames, turning changes the dye
        const col = TURNS.dyers[(side ?? 0) % 4];
        for (const u of [0.2, 0.8]) { const [px, py] = iso(x0 + u, y0 + 0.5, 0); ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 36); ctx.stroke(); }
        const [a, b] = [iso(x0 + 0.2, y0 + 0.5, 34), iso(x0 + 0.8, y0 + 0.5, 34)];
        poly(ctx, [a, b, [b[0], b[1] + 24 + Math.sin(t) * 2], [a[0], a[1] + 24]], dim(col));
        return hit(at, n, 42);
      }
      case 'granary': { // horreum: grain heaps rise with agents at work
        walls(ctx, x0 + 0.1, y0 + 0.1, 1.8, 0.4, 0, 17, 'brick', { posts: false });
        walls(ctx, x0 + 0.1, y0 + 0.1, 0.4, 1.8, 0, 17, 'brick', { posts: false });
        const lv = gasLevel(id || 'ghost', t);
        const rows = 1 + Math.round(lv * 4);
        for (let r = 0; r < rows; r++) for (let i = 0; i < 4 - (r >> 1); i++) box(ctx, x0 + 0.62 + i * 0.3, y0 + 0.62 + (r % 2) * 0.15, 0.26, 0.4, 4, faceCols(dim('#d8c48a')), r * 4);
        roof(ctx, [x0 + 0.1, y0 + 0.1, x0 + 1.9, y0 + 1.9], 17, 9, 0.12, 'tile');
        return hit(at, n, 40);
      }
      case 'amphorayard': { // stacked amphorae under a shed, ox carts call
        stall(ctx, x0 + 0.1, y0 + 0.15, 0.9, 0.55, 12, '#8a6a4a');
        for (let i = 0; i < 8; i++) amphora(ctx, x0 + 0.65 + (i % 4) * 0.22, y0 + 0.75 + Math.floor(i / 4) * 0.25, Math.floor(i / 4) * 3);
        return hit(at, n, 32);
      }
      case 'builders': { // builders' site: treadwheel crane lifting a column drum
        const busy = gasLevel(id || 'ghost', t) > 0.15;
        for (const [u, v] of [[0.4, 0.4], [1.5, 0.4], [0.4, 1.4], [1.5, 1.4]]) { const [px, py] = iso(x0 + u, y0 + v); ctx.strokeStyle = T('timber'); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 55); ctx.stroke(); }
        const [wx, wy] = iso(x0 + 1.0, y0 + 1.0, 42);
        ctx.strokeStyle = T('timber'); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(wx, wy, 12, 20, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + (busy ? t : 0); ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 12, wy + Math.sin(a) * 20); ctx.stroke(); }
        const [cx, cy] = iso(x0 + 1.1, y0 + 1.3, busy ? 28 + ((t * 4) % 14) : 12);
        ellipse(ctx, cx, cy, 10, 6, T('marble'));
        return hit(at, n, 60);
      }
      case 'aqueduct': { // aqueduct arch: a pier and arch carrying the channel
        walls(ctx, x0 + 0.32, y0 + 0.25, 0.4, 0.4, 0, 38, 'travertine', { posts: false });
        box(ctx, x0 + 0.25, y0 + 0.18, 0.54, 0.54, 4, faceCols(T('travertine')), 38);
        poly(ctx, [iso(x0 + 0.34, y0 + 0.24, 42), iso(x0 + 0.72, y0 + 0.24, 42), iso(x0 + 0.72, y0 + 0.68, 42), iso(x0 + 0.34, y0 + 0.68, 42)], dim('#6d9ab8'));
        return hit(at, n, 52);
      }
      case 'lacus': { // street fountain: spout runs while agents work
        box(ctx, x0 + 0.25, y0 + 0.35, 0.5, 0.45, 7, faceCols(T('travertine')));
        poly(ctx, [iso(x0 + 0.32, y0 + 0.42, 7), iso(x0 + 0.68, y0 + 0.42, 7), iso(x0 + 0.68, y0 + 0.73, 7), iso(x0 + 0.32, y0 + 0.73, 7)], dim('#6d9ab8'));
        box(ctx, x0 + 0.62, y0 + 0.32, 0.12, 0.12, 18, faceCols(T('marble')));
        const busy = gasLevel(id || 'ghost', t) > 0.15;
        const [sx, sy] = iso(x0 + 0.55, y0 + 0.45, 16);
        if (busy) for (let i = 0; i < 3; i++) { const r = (t * 1.4 + i / 3) % 1; ellipse(ctx, sx - r * 5, sy + r * 10, 1.2, 2, 'rgba(220,245,255,0.75)'); }
        return hit(at, n, 30);
      }
      case 'castellum': { // castellum divisorium: distribution house where the mains branch
        box(ctx, x0 + 0.3, y0 + 0.3, 1.4, 1.4, 12, faceCols(T('travertine')));
        poly(ctx, [iso(x0 + 0.42, y0 + 0.42, 12), iso(x0 + 1.58, y0 + 0.42, 12), iso(x0 + 1.58, y0 + 1.58, 12), iso(x0 + 0.42, y0 + 1.58, 12)], dim('#6d9ab8'));
        roof(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.7, y0 + 1.7], 14, 6, 0.1, 'tile');
        for (const u of [0.4, 1.6]) for (const v of [0.4, 1.6]) { const [px, py] = iso(x0 + u, y0 + v, 0); ellipse(ctx, px, py, 4, 2.4, T('travertine')); }
        return hit(at, n, 30);
      }
      case 'aqueducthead': { // spring-house and reservoir behind a dam, its spill rising with more agents
        stoneBase(ctx, [x0 + 0.1, y0 + 0.2, x0 + 2.9, y0 + 1.0], 0, 16, 'cut', 0.1);
        poly(ctx, [iso(x0 + 0.1, y0 + 1.1), iso(x0 + 2.9, y0 + 1.1), iso(x0 + 2.9, y0 + 2.9), iso(x0 + 0.1, y0 + 2.9)], dim('#6d9ab8'));
        walls(ctx, x0 + 0.3, y0 + 0.3, 0.9, 0.7, 16, 14, 'stuccoWhite', { n: 3, post: 'timber' });
        roof(ctx, [x0 + 0.3, y0 + 0.3, x0 + 1.2, y0 + 1.0], 30, 7, 0.1, 'tile');
        const lv = gasLevel(id || 'ghost', t);
        for (let i = 0; i < 10; i++) { const [px, py] = iso(x0 + 0.3 + i * 0.25, y0 + 1.3, 2); ellipse(ctx, px, py - lv * 8 - Math.abs(Math.sin(t * 3 + i)) * 4 * lv, 3, 2, 'rgba(240,248,250,0.7)'); }
        return hit(at, n, 46);
      }
      default: return null;
    }
  };
  art.cables = () => { // Roman conduit: stone channels along the ground from arch to arch
    const net = grid();
    const out = [];
    for (const [i, j] of net.links) {
      const [a, b] = [net.nodes[i].c, net.nodes[j].c];
      out.push({ d: Math.min(a[0] + a[1], b[0] + b[1]) + 0.2, draw: (ctx) => {
        const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
        const L = Math.hypot(ux, uy) || 1;
        const [nx, ny] = [(-uy / L) * 0.1, (ux / L) * 0.1];
        poly(ctx, [iso(a[0] + nx, a[1] + ny, 1), iso(b[0] + nx, b[1] + ny, 1), iso(b[0] - nx, b[1] - ny, 1), iso(a[0] - nx, a[1] - ny, 1)], T('travertine'));
        poly(ctx, [iso(a[0] + nx * 0.4, a[1] + ny * 0.4, 2), iso(b[0] + nx * 0.4, b[1] + ny * 0.4, 2), iso(b[0] - nx * 0.4, b[1] - ny * 0.4, 2), iso(a[0] - nx * 0.4, a[1] - ny * 0.4, 2)], dim('#6d9ab8'));
        return null;
      } });
    }
    return out;
  };
  return art;
}

export { PIECES, ROWS, TURNS, tablesOf, ownKinds, catalogOf, artOf };
