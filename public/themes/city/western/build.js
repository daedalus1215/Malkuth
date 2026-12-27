// Western's Build menu (W24-W27): each piece keeps its City rules (price, size, facing, stops, behaviour) and gets a
// Western name and look, in rows Buildings · Trades, plus the Livery stable of Western's own (110, 2x2).
import { SANS, iso, hash, ellipse, poly, glow, alpha, faceCols, quadOnY } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, walls, roof, scaffold } from '../../../fieldguide/japan.js';
import { regulars } from '../js/cafe.js';
import { cheering } from '../js/build.js';
import { drawBoard } from '../js/board.js';
import { gasLevel } from '../js/industry.js';
import { person } from './people.js';

const T = (n) => dim(mat(n));
const night = () => darkness() > 0.3;
const PIECES = {
  stagestop: { city: 'busstop', title: 'Stage stop', row: 'Buildings' },
  generalstore: { city: 'shop', title: 'General store', row: 'Buildings' },
  saloon: { city: 'cafe', title: 'Saloon', row: 'Buildings' },
  grove: { city: 'pocket', title: 'Cottonwood grove', row: 'Buildings' },
  wellplaza: { city: 'fountain', title: 'Town well plaza', row: 'Buildings' },
  timberbridge: { city: 'bridge', title: 'Timber footbridge', row: 'Buildings' },
  telegraphpole: { city: 'mast', title: 'Telegraph pole', row: 'Buildings' },
  stagestation: { city: 'station', title: 'Stage station', row: 'Buildings' },
  rodeo: { city: 'stadium', title: 'Rodeo arena', row: 'Buildings' },
  liverystable: { own: { price: 110, size: 2, turns: true }, title: 'Livery stable', plain: 'Livery stable', row: 'Buildings' },
  watertank: { city: 'watertower', title: 'Painted water tank', row: 'Trades' },
  grainelevator: { city: 'gasholder', title: 'Grain elevator', row: 'Trades' },
  freightyard: { city: 'yard', title: 'Freight yard', row: 'Trades' },
  builders: { city: 'site', title: "Builders' site", row: 'Trades' },
  // kept, not drawn under Western (no supply/railway)
  pylon: { city: 'pylon', title: 'Pylon', row: 'Trades' },
  turbine: { city: 'turbine', title: 'Wind turbine', row: 'Trades' },
  substation: { city: 'substation', title: 'Substation', row: 'Trades' },
  nuclear: { city: 'nuclear', title: 'Nuclear plant', row: 'Trades' },
  track: { city: 'track', title: 'Freight railway', row: 'Trades' },
};
const ROWS = ['Buildings', 'Trades'];
const TURNS = { watertank: ['#a44836', '#2f5f8a', '#6f8a4a', '#c99a2a'] };
const HIDDEN = new Set(['pylon', 'turbine', 'substation', 'nuclear', 'track']);

function tablesOf(cityKinds) {
  const kinds = {};
  const counterparts = {};
  for (const [own, P] of Object.entries(PIECES)) {
    if (HIDDEN.has(own)) continue; // kept out of Western menu/registry
    const K = P.own || cityKinds[P.city];
    kinds[own] = { title: P.title, size: K.size, price: K.price };
    if (P.city) counterparts[P.city] = own;
  }
  return { kinds, counterparts, direct: { 'japan.edo': { bathhouse: 'liverystable' } }, turnColours: TURNS };
}
const busyOf = (lv) => Math.max(0, Math.min(1, (lv - 0.1) / 0.8));
const ownKinds = () => Object.fromEntries(Object.entries(PIECES).filter(([, P]) => P.own).map(([k, P]) => [`city.western:${k}`, { title: P.title, ...P.own, tall: 60 }]));

function catalogOf(cityCatalog, english, have) {
  const byCity = new Map(cityCatalog().map((c) => [c.kind, c]));
  const out = [];
  for (const [own, P] of Object.entries(PIECES)) {
    const c = P.city ? byCity.get(P.city) : null;
    if (P.city && !c) continue;
    if (HIDDEN.has(own)) continue;
    const price = c ? c.price : P.own.price;
    const title = english && P.plain ? P.plain : P.title;
    out.push({ ...(c || { ride: false, laid: false }), kind: `city.western:${own}`, title, price, afford: c ? c.afford : price <= have, group: P.row === 'Buildings' ? null : P.row });
  }
  return out.sort((a, b) => ROWS.indexOf(a.group || 'Buildings') - ROWS.indexOf(b.group || 'Buildings') || a.price - b.price);
}

// ---------- art ----------
const mid = (at, n) => [at[0] + n / 2, at[1] + n / 2];
const hit = (at, n, tall) => { const [x, y] = iso(...mid(at, n)); return { x0: x - n * 32, y0: y - n * 16 - tall, x1: x + n * 32, y1: y + n * 16 }; };
const dirt = (ctx, at, n) => poly(ctx, [iso(at[0], at[1]), iso(at[0] + n, at[1]), iso(at[0] + n, at[1] + n), iso(at[0], at[1] + n)], dim(mat('dust'), 0.92));
function post(ctx, x, y, z0, z1, w = 1.2) {
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(...iso(x, y, z0)); ctx.lineTo(...iso(x, y, z1)); ctx.stroke();
}
function boardwalk(ctx, x0, y0, w, d) {
  poly(ctx, [iso(x0, y0), iso(x0 + w, y0), iso(x0 + w, y0 + d), iso(x0, y0 + d)], T('boardwalk'));
  ctx.strokeStyle = T('plank'); ctx.lineWidth = 0.5; ctx.beginPath();
  for (let u = x0; u < x0 + w; u += 0.18) { ctx.moveTo(...iso(u, y0)); ctx.lineTo(...iso(u, y0 + d)); }
  ctx.stroke();
}
function people(ctx, [gx, gy], n, seed = 0) {
  for (let i = 0; i < n; i++) {
    const [px, py] = iso(gx - 0.35 + (i % 3) * 0.35, gy + 0.3 + Math.floor(i / 3) * 0.18);
    person(ctx, px, py, { who: `western-build:${seed}:${i}`, kit: { top: ['#efe2c8', '#a44836', '#2f5f8a', '#6f8a4a'][(seed + i) % 4] }, height: 10, pose: 'stand', renderer: 'flat' });
  }
}
function footbridge(ctx, at, side, j) {
  const P = side === 1 ? (u, v) => [at[0] + v, at[1] + u] : (u, v) => [at[0] + u, at[1] + v];
  const pt = (u, v, z) => iso(...P(u, v), z);
  if (j == null) {
    const hs = [0, 1, 2, 3].map((k) => footbridge(ctx, at, side, k));
    return { x0: Math.min(...hs.map((h) => h.x0)), y0: Math.min(...hs.map((h) => h.y0)), x1: Math.max(...hs.map((h) => h.x1)), y1: Math.max(...hs.map((h) => h.y1)) };
  }
  const zAt = (v) => (v <= 0.2 || v >= 3.8 ? 0 : 12 * Math.sin((Math.PI * (v - 0.2)) / 3.6) + 1);
  const [v0, v1] = [j, j + 1];
  const wood = T('boardwalk');
  poly(ctx, [pt(0.18, v0, zAt(v0)), pt(0.82, v0, zAt(v0)), pt(0.82, v1, zAt(v1)), pt(0.18, v1, zAt(v1))], wood);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.7; ctx.beginPath();
  for (let k = 1; k < 4; k++) { const v = v0 + k / 4; ctx.moveTo(...pt(0.18, v, zAt(v))); ctx.lineTo(...pt(0.82, v, zAt(v))); }
  ctx.stroke();
  for (const u of [0.18, 0.82]) {
    ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath();
    ctx.moveTo(...pt(u, v0, zAt(v0) + 5)); ctx.lineTo(...pt(u, v1, zAt(v1) + 5));
    ctx.moveTo(...pt(u, v0, zAt(v0))); ctx.lineTo(...pt(u, v0, zAt(v0) + 5));
    ctx.moveTo(...pt(u, v1, zAt(v1))); ctx.lineTo(...pt(u, v1, zAt(v1) + 5)); ctx.stroke();
  }
  const [x, y] = pt(0.5, j + 0.5, 0);
  return { x0: x - 32, y0: y - 28, x1: x + 32, y1: y + 16 };
}

function artOf() {
  const art = (ctx, kind, at, t, { id = '', n = 1, side = 0, floor: withFloor = true, part } = {}) => {
    const own = kind.split(':')[1] || kind;
    if (own === 'timberbridge') return footbridge(ctx, at, side, part);
    const [gx, gy] = mid(at, n);
    const [x0, y0] = at;
    const seed = hash(String(id)) % 97;
    if (withFloor) dirt(ctx, at, n);
    switch (own) {
      case 'stagestop': {
        boardwalk(ctx, x0 + 0.1, y0 + 0.55, 0.8, 0.28);
        box(ctx, x0 + 0.2, y0 + 0.62, 0.55, 0.1, 4, faceCols(T('timber')));
        post(ctx, x0 + 0.72, y0 + 0.2, 0, 20); post(ctx, x0 + 0.8, y0 + 0.2, 0, 20);
        ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.72, y0 + 0.2, 8)); ctx.lineTo(...iso(x0 + 0.8, y0 + 0.2, 8)); ctx.stroke();
        box(ctx, x0 + 0.22, y0 + 0.18, 0.18, 0.08, 10, faceCols(T('boardwalk')));
        ctx.fillStyle = dim('#f0e4c8'); ctx.font = `700 5px ${SANS}`; const [tx, ty] = iso(x0 + 0.31, y0 + 0.16, 10); ctx.save(); ctx.translate(tx, ty - 5); ctx.rotate(-0.2); ctx.fillText('STAGE', -8, 0); ctx.restore();
        return hit(at, n, 28);
      }
      case 'generalstore': {
        walls(ctx, x0 + 0.1, y0 + 0.2, 0.8, 0.5, 0, 14, 'clapboard', { posts: false });
        roof(ctx, [x0 + 0.08, y0 + 0.18, x0 + 0.92, y0 + 0.72], 14, 3, 0.08, 'board');
        boardwalk(ctx, x0 + 0.08, y0 + 0.72, 0.84, 0.16);
        for (const u of [0.2, 0.5, 0.8]) { const [px, py] = iso(x0 + u, y0 + 0.7, 0); ctx.fillStyle = dim('#8a6040'); ctx.beginPath(); ctx.ellipse(px, py - 2, 3, 2, 0, 0, Math.PI * 2); ctx.fill(); }
        box(ctx, x0 + 0.35, y0 + 0.12, 0.3, 0.04, 20, faceCols(T('clapboardDark')));
        ctx.fillStyle = dim('#f2e2b8'); ctx.font = `700 6px ${SANS}`; const [sx, sy] = iso(x0 + 0.5, y0 + 0.1, 18); ctx.fillText('STORE', sx - 11, sy);
        return hit(at, n, 30);
      }
      case 'saloon': {
        walls(ctx, x0 + 0.1, y0 + 0.2, 0.8, 0.5, 0, 14, 'clapboardDark', { posts: false });
        roof(ctx, [x0 + 0.08, y0 + 0.18, x0 + 0.92, y0 + 0.72], 14, 3, 0.08, 'board');
        boardwalk(ctx, x0 + 0.08, y0 + 0.72, 0.84, 0.16);
        box(ctx, x0 + 0.38, y0 + 0.22, 0.24, 0.04, 10, faceCols(dim('#6a4028')));
        const k = Math.min(4, regulars(id, Date.now()).length);
        people(ctx, [gx, gy + 0.15], k, seed);
        ctx.fillStyle = dim('#f2ddb0'); ctx.font = `700 6px ${SANS}`; const [sx, sy] = iso(x0 + 0.5, y0 + 0.12, 19); ctx.fillText('SALOON', sx - 13, sy);
        return hit(at, n, 30);
      }
      case 'grove': {
        for (const [u, v] of [[0.4, 0.45], [1.5, 0.5], [0.5, 1.45], [1.45, 1.45]]) {
          const [px, py] = iso(x0 + u, y0 + v);
          ctx.fillStyle = T('trunk'); ctx.fillRect(px - 1.2, py - 8, 2.4, 8);
          ellipse(ctx, px, py - 20, 10, 7, T('leaf')); ellipse(ctx, px - 3, py - 24, 6, 4.5, T('leafLight'));
        }
        box(ctx, x0 + 0.85, y0 + 0.95, 0.35, 0.1, 4, faceCols(T('timber')));
        return hit(at, n, 42);
      }
      case 'wellplaza': {
        box(ctx, x0 + 0.5, y0 + 0.45, 0.9, 0.75, 4, faceCols(T('cutStone')));
        poly(ctx, [iso(x0 + 0.58, y0 + 0.52, 4), iso(x0 + 1.32, y0 + 0.52, 4), iso(x0 + 1.32, y0 + 1.12, 4), iso(x0 + 0.58, y0 + 1.12, 4)], dim('#6d9ab8'));
        for (const [u, v] of [[0.95, 0.3], [0.95, 1.35]]) { post(ctx, x0 + u, y0 + v, 0, 18); }
        ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.95, y0 + 0.3, 18)); ctx.lineTo(...iso(x0 + 0.95, y0 + 1.35, 18)); ctx.stroke();
        post(ctx, x0 + 1.25, y0 + 0.85, 4, 12);
        if (night()) { glow(ctx, ...iso(x0 + 1.25, y0 + 0.85, 12), 16, alpha('#ffb86a', 0.35 * darkness())); }
        return hit(at, n, 34);
      }
      case 'telegraphpole': {
        post(ctx, x0 + 0.5, y0 + 0.5, 0, 92, 2.4);
        for (const z of [62, 74, 86]) { ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.2, y0 + 0.5, z)); ctx.lineTo(...iso(x0 + 0.8, y0 + 0.5, z)); ctx.stroke(); for (const u of [0.24, 0.38, 0.62, 0.76]) ellipse(ctx, ...iso(x0 + u, y0 + 0.5, z + 1), 1, 1.2, T('tin')); }
        if (night()) { glow(ctx, ...iso(x0 + 0.5, y0 + 0.5, 70), 10, alpha('#9fd3ff', 0.12 * darkness())); }
        return hit(at, n, 110);
      }
      case 'stagestation': {
        walls(ctx, x0 + 0.15, y0 + 0.2, 1.7, 1.1, 0, 16, 'clapboard', { posts: false });
        roof(ctx, [x0 + 0.12, y0 + 0.16, x0 + 1.88, y0 + 1.34], 16, 8, 0.14, 'board');
        boardwalk(ctx, x0 + 0.12, y0 + 1.34, 1.76, 0.18);
        box(ctx, x0 + 1.25, y0 + 1.48, 0.5, 0.08, 16, faceCols(T('darkwood')));
        drawBoard(ctx, ...((p) => [p[0] - 14, p[1] - 24, 26, 20, 0.5])(iso(x0 + 1.5, y0 + 1.52, 4)));
        for (const u of [0.3, 0.7, 1.1]) { post(ctx, x0 + u, y0 + 1.48, 0, 10); ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(x0 + u, y0 + 1.48, 8)); ctx.lineTo(...iso(x0 + u + 0.2, y0 + 1.48, 8)); ctx.stroke(); }
        return hit(at, n, 44);
      }
      case 'rodeo': {
        const [cx, cy] = iso(gx, gy);
        ellipse(ctx, cx, cy, 74, 37, dim('#d0b080'));
        ellipse(ctx, cx, cy, 52, 26, T('dust'));
        ctx.strokeStyle = T('timber'); ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 58, 29, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 29); ctx.lineTo(cx + Math.cos(a) * 58, cy + Math.sin(a) * 29 - 10); ctx.stroke(); }
        const cheer = cheering();
        for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2; const jump = cheer ? Math.abs(Math.sin(t * 8 + i)) * 2.5 * cheer.k : 0; ellipse(ctx, cx + Math.cos(a) * 66, cy + Math.sin(a) * 33 - 4 - jump, 1.8, 2.4, dim(['#a44836', '#efe2c8', '#c99a2a', '#2f5f8a'][i % 4])); }
        box(ctx, x0 + 1.2, y0 + 0.2, 0.6, 0.25, 10, faceCols(T('boardwalk')));
        return hit(at, n, 58);
      }
      case 'liverystable': {
        walls(ctx, x0 + 0.1, y0 + 0.2, 1.8, 1.2, 0, 16, 'clapboardDark', { posts: false });
        roof(ctx, [x0 + 0.08, y0 + 0.18, x0 + 1.92, y0 + 1.42], 16, 10, 0.16, 'board');
        for (const u of [0.35, 0.75, 1.15, 1.55]) { box(ctx, x0 + u, y0 + 0.25, 0.18, 0.04, 9, faceCols(dim('#3a2a20'))); const [hx, hy] = iso(x0 + u + 0.09, y0 + 0.35, 8); ellipse(ctx, hx, hy, 2.2, 2.4, dim('#7a5a40')); }
        box(ctx, x0 + 0.25, y0 + 1.45, 1.5, 0.25, 3, faceCols(T('boardwalk')));
        if (night()) { const [lx, ly] = iso(x0 + 0.2, y0 + 1.2, 10); glow(ctx, lx, ly, 18, alpha('#ffb86a', 0.35 * darkness())); ellipse(ctx, lx, ly, 1.6, 2.4, '#ffca72'); }
        return hit(at, n, 46);
      }
      case 'watertank': {
        const col = TURNS.watertank[(side ?? 0) % 4];
        for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) post(ctx, x0 + u, y0 + v, 0, 34);
        const [cx, cy] = iso(x0 + 0.5, y0 + 0.5, 34);
        ellipse(ctx, cx, cy, 18, 9, T('timber'));
        ctx.strokeStyle = dim(col); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, 18, 9, 0, 0, Math.PI * 2); ctx.stroke();
        ellipse(ctx, cx, cy - 12, 18, 9, dim(col));
        ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy - 12, 18, 9, 0, 0, Math.PI * 2); ctx.stroke();
        return hit(at, n, 58);
      }
      case 'grainelevator': {
        walls(ctx, x0 + 0.25, y0 + 0.25, 1.5, 0.7, 0, 44, 'clapboard', { posts: false });
        roof(ctx, [x0 + 0.22, y0 + 0.22, x0 + 1.78, y0 + 0.98], 44, 10, 0.2, 'board');
        box(ctx, x0 + 1.2, y0 + 1.1, 0.5, 0.5, 10, faceCols(T('timber')));
        const lv = gasLevel(id || 'ghost', t);
        const rows = 1 + Math.round(lv * 3);
        for (let r = 0; r < rows; r++) for (let i = 0; i < 4 - (r >> 1); i++) box(ctx, x0 + 0.35 + i * 0.35, y0 + 1.15 + (r % 2) * 0.16, 0.3, 0.35, 4, faceCols(dim('#d8c48a')), r * 4);
        return hit(at, n, 68);
      }
      case 'freightyard': {
        box(ctx, x0 + 0.2, y0 + 0.3, 1.6, 0.8, 6, faceCols(T('boardwalk')));
        for (let i = 0; i < 6; i++) box(ctx, x0 + 0.35 + (i % 3) * 0.35, y0 + 0.45 + Math.floor(i / 3) * 0.25, 0.25, 0.2, 5, faceCols(dim(['#8a6040', '#a07a56', '#7a5a3a'][i % 3])), 6);
        post(ctx, x0 + 0.25, y0 + 1.35, 0, 18); post(ctx, x0 + 1.75, y0 + 1.35, 0, 18);
        ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(x0 + 0.25, y0 + 1.35, 18)); ctx.lineTo(...iso(x0 + 1.75, y0 + 1.35, 18)); ctx.stroke();
        return hit(at, n, 34);
      }
      case 'builders': {
        const busy = gasLevel(id || 'ghost', t) > 0.15;
        for (const [u, v] of [[0.3, 0.4], [1.6, 0.4], [0.3, 1.4], [1.6, 1.4]]) post(ctx, x0 + u, y0 + v, 0, 44, 1.8);
        ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(...iso(x0 + 0.3, y0 + 0.4, 30)); ctx.lineTo(...iso(x0 + 1.6, y0 + 0.4, 30)); ctx.lineTo(...iso(x0 + 1.6, y0 + 1.4, 30)); ctx.lineTo(...iso(x0 + 0.3, y0 + 1.4, 30)); ctx.closePath(); ctx.stroke();
        const [wx, wy] = iso(x0 + 1.0, y0 + 1.0, 34);
        ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(wx, wy, 10, 16, 0, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + (busy ? t : 0); ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 10, wy + Math.sin(a) * 16); ctx.stroke(); }
        box(ctx, x0 + 0.85, y0 + 1.2, 0.4, 0.2, 3, faceCols(T('timber')), busy ? 16 + ((t * 4) % 12) : 4);
        return hit(at, n, 56);
      }
      default:
        return hit(at, n, 20);
    }
  };
  return art;
}

export { tablesOf, ownKinds, catalogOf, artOf, ROWS, PIECES, TURNS };
