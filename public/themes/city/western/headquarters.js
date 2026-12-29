// Western's headquarters (W18-W20, W32): a county courthouse on every block (porch of square columns, false-front
// parapet and pediment, cupola with its bell, the project's colour as a hanging banner). On an industrial block it
// becomes a mine/assay office (timber office with porch, ore scales and claim maps). At 120 h the cupola gains a
// gilded star.
import { iso, hash, ellipse, poly, glow, alpha, castShadow, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { HQ } from '../js/tower.js';

const T = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const formOf = (key) => {
  const h = hash(String(key || ''));
  return { storeys: 2 + (h % 2), cols: (h & 2) ? 4 : 2, cupola: ((h >> 2) & 1) ? 'oct' : 'square', seed: h % 997 };
};
const hash2 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
function roofBoards(ctx, x, y, w, d, z) {
  poly(ctx, [iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z)], T('tile'));
  ctx.beginPath();
  for (let k = 0.25; k < d; k += 0.25) { ctx.moveTo(...iso(x, y + k, z)); ctx.lineTo(...iso(x + w, y + k, z)); }
  ctx.strokeStyle = alpha(dim(mat('darkwood')), 0.35);
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

function siding(ctx, x0, y0, w, d, h) {
  ctx.beginPath();
  for (let z = 4; z < h - 2; z += 3.5) {
    ctx.moveTo(...iso(x0, y0 + d, z)); ctx.lineTo(...iso(x0 + w, y0 + d, z));
    ctx.moveTo(...iso(x0 + w, y0, z)); ctx.lineTo(...iso(x0 + w, y0 + d, z));
  }
  ctx.strokeStyle = alpha(dim('#3a2a1c'), 0.14);
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

function drawCourthouse(ctx, p, { t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#a44836';
  const { storeys, cols, cupola } = formOf(p.key);
  const h = 18 + storeys * 9;
  castShadow(ctx, x, y, w, d, h + 10, 0.22);

  // main clapboard-and-stone body
  const W = faceCols(T('clapboard'), 1, 0.92, 0.78);
  box(ctx, x, y, w, d, h, W, 0);
  siding(ctx, x, y, w, d, h);

  // windows on both near faces, above and beside the portico
  const glass = (a, b) => (lit() && hash2(formOf(p.key).seed, a * 5 + b) > 0.35 ? alpha(mat('shoji'), 0.92) : dim('#3a2a20'));
  for (let row = 0; row < storeys; row++) {
    const z0 = row === 0 ? 4.5 : 18 + (row - 1) * ((h - 21) / (storeys - 1)), z1 = row === 0 ? 12 : z0 + 6.5;
    for (let i = 0; i < 4; i++) {
      const a = x + 0.4 + i * ((w - 0.8) / 4), b = a + 0.32;
      quadOnY(ctx, y + d, a, b, z0, z1, glass(row, i));
    }
    for (let i = 0; i < 3; i++) {
      const a = y + 0.45 + i * ((d - 0.9) / 3), b = a + 0.34;
      quadOnX(ctx, x + w, a, b, z0, z1, glass(row + 4, i));
    }
  }

  // flat shingle roof slab behind the false front and pediment
  roofBoards(ctx, x, y, w, d, h);

  // false-front parapet across the front with a cornice, and a stone pediment above it (W18)
  box(ctx, x - 0.03, y + d - 0.12, w + 0.06, 0.12, 7, faceCols(T('clapboard'), 1, 0.98, 0.82), h);
  box(ctx, x - 0.08, y + d - 0.16, w + 0.16, 0.2, 2, faceCols(T('timber')), h + 7);
  const pedA = [x + 0.15, y + d], pedB = [x + w - 0.15, y + d], pedM = [x + w / 2, y + d];
  poly(ctx, [iso(pedA[0], pedA[1] - 0.12, h + 9), iso(pedM[0], pedM[1] - 0.12, h + 17), iso(pedB[0], pedB[1] - 0.12, h + 9)], faceCols(T('plaster')).right);
  poly(ctx, [iso(pedA[0], pedA[1], h + 9), iso(pedB[0], pedB[1], h + 9), iso(pedM[0], pedM[1], h + 17)], faceCols(T('plaster')).top);
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.1; ctx.beginPath();
  ctx.moveTo(...iso(x - 0.05, y + d + 0.01, h + 8.5)); ctx.lineTo(...iso(pedM[0], pedM[1] + 0.01, h + 17.5)); ctx.lineTo(...iso(x + w + 0.05, y + d + 0.01, h + 8.5));
  ctx.stroke();

  // hanging banner in the project colour on the false front below the pediment (W18)
  quadOnY(ctx, y + d + 0.03, x + w * 0.34, x + w * 0.66, h + 1.2, h + 6.6, dim(accent));

  // porch of square columns and its portico roof, in front of the facade
  const px = x + 0.15, pw = w - 0.3, pd = 0.55, portZ = 15.5;
  box(ctx, px - 0.1, y + d, pw + 0.2, pd, 2, faceCols(T('boardwalk')), 0); // porch floor
  // hanging banners of the project colour flanking the door beneath the portico
  for (const u of [x + w * 0.2, x + w * 0.74]) quadOnY(ctx, y + d + 0.02, u, u + 0.26, 4, 13.5, dim(accent));
  const colN = cols;
  for (let i = 0; i < colN; i++) {
    const u = px + 0.12 + i * ((pw - 0.24 - 0.12) / Math.max(1, colN - 1));
    box(ctx, u, y + d + pd - 0.14, 0.11, 0.11, portZ - 2, faceCols(T('plaster')), 2); // square column
  }
  box(ctx, px - 0.14, y + d - 0.02, pw + 0.28, pd + 0.04, 2.5, faceCols(T('timber')), portZ); // portico entablature

  // door behind the portico columns
  quadOnY(ctx, y + d + 0.01, x + w / 2 - 0.28, x + w / 2 + 0.28, 2, 13, dim('#4a3020'));

  // cupola with its bell on the roof behind the pediment
  const cx = x + w / 2, cy = y + d * 0.48;
  const cz = h + 2;
  box(ctx, cx - 0.36, cy - 0.36, 0.72, 0.72, 13, faceCols(T('plaster')), cz);
  // open belfry arch with the gold bell on the front
  quadOnY(ctx, cy + 0.365, cx - 0.2, cx + 0.2, cz + 3, cz + 11, dim('#3a2c22'));
  const [bellX, bellY] = iso(cx, cy + 0.36, cz + 6);
  ellipse(ctx, bellX, bellY, 3, 3.2, T('gold'));
  // cupola roof cap
  const capZ = cz + 13;
  if (cupola === 'oct') {
    const pts = [[-0.44, -0.22], [-0.22, -0.44], [0.22, -0.44], [0.44, -0.22], [0.44, 0.22], [0.22, 0.44], [-0.22, 0.44], [-0.44, 0.22]].map(([a, b]) => iso(cx + a, cy + b, capZ));
    poly(ctx, [...pts, iso(cx, cy, capZ + 8)], dim(accent));
  } else {
    box(ctx, cx - 0.44, cy - 0.44, 0.88, 0.88, 2, faceCols(T('timber')), capZ);
    poly(ctx, [iso(cx - 0.44, cy - 0.44, capZ + 2), iso(cx + 0.44, cy - 0.44, capZ + 2), iso(cx, cy, capZ + 10)], dim(accent));
    poly(ctx, [iso(cx + 0.44, cy - 0.44, capZ + 2), iso(cx + 0.44, cy + 0.44, capZ + 2), iso(cx, cy, capZ + 10)], dim(accent));
    poly(ctx, [iso(cx - 0.44, cy + 0.44, capZ + 2), iso(cx + 0.44, cy + 0.44, capZ + 2), iso(cx, cy, capZ + 10)], dim(accent));
  }

  // 120 h landmark: the gilded five-point star above the cupola (W32)
  const [sx, sy] = iso(cx, cy, capZ + 14);
  ctx.strokeStyle = T('goldTrim'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...iso(cx, cy, capZ + (cupola === 'oct' ? 8 : 10))); ctx.lineTo(sx, sy); ctx.stroke();
  if (crowned) {
    glow(ctx, sx, sy, 20, alpha(mat('gold'), lit() ? 0.45 : 0.25));
    ctx.fillStyle = T('gold');
    star(ctx, sx, sy - 3, 5, 7, 3);
    ctx.strokeStyle = T('goldTrim'); ctx.lineWidth = 1; ctx.stroke();
  } else {
    // lightning rod finial below 120 h
    ellipse(ctx, sx, sy, 1.8, 1.8, T('goldTrim'));
  }

  // porch lanterns after dark
  if (lit()) {
    for (const u of [x + 0.45, x + w - 0.45]) { const [lx, ly] = iso(u, y + d + 0.3, 12); glow(ctx, lx, ly, 16, alpha('#ffb86a', 0.38 * darkness())); ellipse(ctx, lx, ly, 1.5, 2.2, '#ffca72'); }
  }
  const [hx, hy] = iso(cx, cy);
  const topY = iso(cx, cy, capZ + (crowned ? 24 : 16))[1];
  return { x0: hx - 90, y0: topY - 6, x1: hx + 90, y1: hy + 30 };
}

function drawMineOffice(ctx, p, { t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#a44836';
  castShadow(ctx, x, y, w, d, 24, 0.2);
  box(ctx, x, y, w, d, 16, faceCols(T('clapboardDark')), 0);
  siding(ctx, x, y, w, d, 16);
  roofBoards(ctx, x, y, w, d, 16);
  box(ctx, x - 0.03, y + d - 0.1, w + 0.06, 0.1, 7, faceCols(T('clapboardDark'), 1, 0.95, 0.8), 16);
  box(ctx, x - 0.06, y + d - 0.13, w + 0.12, 0.15, 1.6, faceCols(T('darkwood')), 23);
  // ASSAY sign on the false front
  quadOnY(ctx, y + d + 0.005, x + 0.35, x + w - 0.35, 17.2, 22.5, dim(accent));
  const [sx0, sy0] = iso(x + w / 2, y + d + 0.02, 20);
  ctx.fillStyle = '#f4e8cc'; ctx.font = `700 6.5px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ASSAY', sx0, sy0 + 0.5); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
  // porch and posts
  box(ctx, x + 0.2, y + d, w - 0.4, 0.42, 2, faceCols(T('boardwalk')), 0);
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.6; ctx.beginPath();
  for (const u of [x + 0.3, x + w - 0.3]) { ctx.moveTo(...iso(u, y + d + 0.34, 2)); ctx.lineTo(...iso(u, y + d + 0.34, 13)); }
  ctx.stroke();
  poly(ctx, [iso(x + 0.15, y + d, 16), iso(x + w - 0.15, y + d, 16), iso(x + w - 0.15, y + d + 0.42, 13), iso(x + 0.15, y + d + 0.42, 13)], T('tile'));
  quadOnY(ctx, y + d, x + w / 2 - 0.25, x + w / 2 + 0.25, 2, 11, dim('#3a2418'));
  // ore scales, crates and claim maps by the porch
  box(ctx, x + 0.3, y + d + 0.5, 0.45, 0.4, 4, faceCols(T('timber')), 0);
  box(ctx, x + w - 0.8, y + d + 0.5, 0.4, 0.4, 5, faceCols(dim('#7a5a3a')), 0);
  for (let i = 0; i < 3; i++) { const [wx, wy] = iso(x + 0.6 + i * 0.6, y + d, 9); quadOnY(ctx, y + d + 0.01, x + 0.6 + i * 0.6 - 0.16, x + 0.6 + i * 0.6 + 0.16, 7, 11, dim('#efe2c8')); }
  if (crowned) {
    const [gx, gy] = iso(x + w / 2, y + d * 0.5, 22);
    glow(ctx, gx, gy - 2, 14, alpha(mat('gold'), lit() ? 0.4 : 0.2));
    ctx.fillStyle = T('gold'); star(ctx, gx, gy - 2, 5, 5.5, 2.4);
  }
  if (lit()) { const [lx, ly] = iso(x + 0.5, y + d + 0.35, 8); glow(ctx, lx, ly, 14, alpha('#ffb86a', 0.32 * darkness())); ellipse(ctx, lx, ly, 1.4, 2.1, '#ffca72'); }
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  return { x0: hx - 90, y0: iso(x + w / 2, y + d, 26)[1], x1: hx + 90, y1: hy + 30 };
}

function star(ctx, x, y, points, outer, inner) {
  let rot = -Math.PI / 2;
  const step = Math.PI / points;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) { const r = i % 2 === 0 ? outer : inner; ctx.lineTo(x + Math.cos(rot) * r, y + Math.sin(rot) * r); rot += step; }
  ctx.closePath(); ctx.fill();
}

const hqShadow = (ctx, p) => {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  castShadow(ctx, x, y, w, d, 40, 0.22);
};

export { drawCourthouse, drawMineOffice, hqShadow };
