// Western's headquarters (W18-W20): a county courthouse on every block (porch columns, cupola with bell, project colour
// banner). On an industrial block it becomes a mine/assay office (timber office with porch, ore scales and claim maps).
// At 120 h the cupola gains a gilded star and bold trim.
import { iso, hash, ellipse, poly, glow, alpha, castShadow, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls } from '../../../fieldguide/japan.js';
import { HQ } from '../js/tower.js';

const T = (n) => dim(mat(n));
const lit = () => darkness() > 0.3;
const formOf = (key) => {
  const h = hash(String(key || ''));
  return { storeys: 2 + (h % 2), cols: (h & 2) ? 4 : 2, cupola: ((h >> 2) & 1) ? 'oct' : 'square', seed: h % 997 };
};

function drawCourthouse(ctx, p, { t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#a44836';
  const { storeys, cols, cupola } = formOf(p.key);
  const h = 18 + storeys * 8;
  castShadow(ctx, [iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)], 5, 0.22);
  // main body: timber/stone
  box(ctx, x, y, w, d, h, faceCols(T('clapboard')), 0);
  // porch
  box(ctx, x + 0.2, y + d, w - 0.4, 0.45, 3, faceCols(T('boardwalk')), 0);
  const colN = cols;
  for (let i = 0; i < colN; i++) {
    const u = x + 0.45 + i * ((w - 0.9) / Math.max(1, colN - 1));
    ctx.strokeStyle = T('plaster'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(...iso(u, y + d + 0.38, 3)); ctx.lineTo(...iso(u, y + d + 0.38, h - 2)); ctx.stroke();
  }
  // pediment / false-front parapet
  const [a, b, c, d1] = [iso(x, y + d, h), iso(x + w, y + d, h), iso(x + w / 2, y + d, h + 10), iso(x, y + d, h)];
  poly(ctx, [a, b, c], dim(accent));
  stroke(ctx, dim(accent), 0.8);
  // banner in project colour
  const [bx0, by0] = iso(x + w * 0.35, y + d + 0.05, h - 8);
  ctx.fillStyle = dim(accent); ctx.fillRect(bx0, by0, 18, 10);
  ctx.strokeStyle = alpha('#f2e6c8', 0.6); ctx.lineWidth = 0.6; ctx.strokeRect(bx0, by0, 18, 10);
  // roof
  roof(ctx, [x, y, x + w, y + d], h, 8, 0.16, 'board');
  // windows
  for (let row = 0; row < storeys; row++) {
    for (let i = 0; i < 3; i++) {
      const wx = x + 0.45 + i * ((w - 0.9) / 2);
      const wz = 6 + row * 8;
      const [wxp, wyp] = iso(wx, y + d + 0.02, wz);
      const on = lit() && hash2(formOf(p.key).seed, row * 3 + i) > 0.4;
      ctx.fillStyle = on ? alpha(mat('shoji'), 0.9) : dim('#3a2a20');
      ctx.fillRect(wxp - 2.2, wyp - 3.2, 4.4, 5.2);
      ctx.strokeStyle = T('timber'); ctx.lineWidth = 0.6; ctx.strokeRect(wxp - 2.2, wyp - 3.2, 4.4, 5.2);
    }
  }
  // cupola with bell
  const cx = x + w / 2, cy = y + d / 2;
  box(ctx, cx - 0.35, cy - 0.35, 0.7, 0.7, 12, faceCols(T('boardwalk')), h + 6);
  const [bellX, bellY] = iso(cx, cy, h + 14);
  ellipse(ctx, bellX, bellY, 3, 3.2, T('gold'));
  if (cupola === 'oct') {
    const topZ = h + 24;
    poly(ctx, [[...iso(cx - 0.45, cy, h + 18)], [...iso(cx, cy - 0.45, h + 18)], [...iso(cx + 0.45, cy, h + 18)], [...iso(cx, cy + 0.45, h + 18)]], T('boardwalk'));
    ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(cx, cy, h + 18)); ctx.lineTo(...iso(cx, cy, topZ)); ctx.stroke();
  } else {
    poly(ctx, [[...iso(cx - 0.5, cy - 0.5, h + 18)], [...iso(cx + 0.5, cy - 0.5, h + 18)], [...iso(cx, cy, h + 26)]], dim(accent));
  }
  // 120h gilded star
  if (crowned) {
    const [sx, sy] = iso(cx, cy, h + 30);
    glow(ctx, sx, sy, 16, alpha(mat('gold'), lit() ? 0.35 : 0.18));
    ctx.fillStyle = T('gold');
    star(ctx, sx, sy - 2, 5, 6, 2.6);
    ctx.strokeStyle = T('goldTrim'); ctx.lineWidth = 1; ctx.stroke();
  }
  // porch lanterns
  if (lit()) {
    for (const u of [x + 0.5, x + w - 0.5]) { const [lx, ly] = iso(u, y + d + 0.35, 8); glow(ctx, lx, ly, 14, alpha('#ffb86a', 0.35 * darkness())); ellipse(ctx, lx, ly, 1.5, 2.2, '#ffca72'); }
  }
  return { top: iso(cx, cy, h + (crowned ? 38 : 28))[1] };
}

function drawMineOffice(ctx, p, { t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#a44836';
  castShadow(ctx, [iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)], 4, 0.2);
  box(ctx, x, y, w, d, 16, faceCols(T('clapboardDark')), 0);
  roof(ctx, [x, y, x + w, y + d], 16, 7, 0.14, 'board');
  box(ctx, x + 0.2, y + d, w - 0.4, 0.4, 2.5, faceCols(T('boardwalk')), 0);
  // ore scales / crates
  box(ctx, x + 0.3, y - 0.2, 0.6, 0.5, 4, faceCols(T('timber')), 0);
  box(ctx, x + w - 0.9, y - 0.2, 0.5, 0.5, 5, faceCols(dim('#7a5a3a')), 0);
  // claim maps sign
  const [sx, sy] = iso(x + w / 2, y + d + 0.05, 10);
  ctx.fillStyle = dim(accent); ctx.fillRect(sx - 14, sy - 6, 28, 10);
  ctx.fillStyle = '#f2e6c8'; ctx.font = `700 7px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ASSAY', sx, sy - 1); ctx.textAlign = 'start';
  // small cupola/star if crowned
  if (crowned) { const [gx, gy] = iso(x + w / 2, y + d / 2, 28); glow(ctx, gx, gy, 12, alpha(mat('gold'), lit() ? 0.3 : 0.15)); ctx.fillStyle = T('gold'); star(ctx, gx, gy - 2, 5, 5, 2.2); }
  if (lit()) { const [lx, ly] = iso(x + 0.5, y + d + 0.35, 8); glow(ctx, lx, ly, 12, alpha('#ffb86a', 0.3 * darkness())); ellipse(ctx, lx, ly, 1.4, 2.1, '#ffca72'); }
  return { top: iso(x + w / 2, y + d / 2, crowned ? 34 : 24)[1] };
}

function star(ctx, x, y, points, outer, inner) {
  let rot = -Math.PI / 2;
  const step = Math.PI / points;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) { const r = i % 2 === 0 ? outer : inner; ctx.lineTo(x + Math.cos(rot) * r, y + Math.sin(rot) * r); rot += step; }
  ctx.closePath(); ctx.fill();
}
function hash2(a, b) { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }

const hqShadow = (ctx, p, industrial = false) => {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  castShadow(ctx, [iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)], 6, 0.22);
};

export { drawCourthouse, drawMineOffice, hqShadow };
