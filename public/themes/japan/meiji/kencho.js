// Meiji's headquarters (docs/grills/asia-meiji.md M18–M20, M33, M45): the castle keep is gone (abolition order of
// 1873). On the keep's old battered cut-stone base stands a giyōfū prefectural government office (kenchō, after the
// Kaichi School, 1876): two storeys of white stucco with corner quoins, grey tile roof, a central columned porch with
// a curved karahafu gable, and a cupola tower (octagonal, square or domed by project seed, with 2 or 3 window bays
// each side) flying a flag in the project's colour. At 120 hours (crowned), its cupola becomes a Tokeidai clock tower
// with a gilt dome, lightning rod and gilded shachi on the main ridge ends.
import { iso, hash, ellipse, poly, glow, alpha, castShadow, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, base as stoneBase } from '../../../fieldguide/japan.js';
import { hourNow } from '../../../townflow/light.js';
import { HQ } from '../../city/js/tower.js';

const BASE = 18;
const P = (pts) => pts.map((p) => iso(...p));
const seg = (ctx, a, b) => { ctx.moveTo(...iso(...a)); ctx.lineTo(...iso(...b)); };
const lit = () => darkness() > 0.3;

/** Per-project variation (M19): cupola shape ('octagonal' | 'square' | 'domed') and 2 or 3 window bays a side. */
function kenchoForm(key) {
  const h = hash(String(key || ''));
  const cupolas = ['octagonal', 'square', 'domed'];
  return { cupola: cupolas[h % 3], bays: 2 + ((h >> 3) & 1), seed: h % 997 };
}

/** Gilded shachi at a ridge end (M33: Edo keep's crown carried onto a giyōfū roof). */
function shachi(ctx, R, flip, k = 1.6) {
  const [px, py] = iso(...R);
  ctx.save();
  ctx.translate(px, py - 3);
  ctx.scale(flip ? -k : k, k);
  poly(ctx, [[0, 3], [3, -1], [2, -6], [-1, -3], [-2, 2]], dim(mat('gold')));
  ctx.restore();
}

/** Cast-iron gas lamp post at (gx, gy, z0), h high. */
function entryGasLamp(ctx, gx, gy, z0 = 0, h = 15) {
  const [px, py] = iso(gx, gy, z0);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(px, py); ctx.lineTo(px, py - h);
  ctx.moveTo(px - 2.5, py - h + 3); ctx.lineTo(px + 2.5, py - h + 3);
  ctx.stroke();
  const on = lit();
  poly(ctx, [[px - 2.4, py - h], [px + 2.4, py - h], [px + 1.8, py - h - 4.2], [px - 1.8, py - h - 4.2]], on ? mat('lampLight') : dim(mat('glass')));
  poly(ctx, [[px - 3, py - h - 4.2], [px, py - h - 6.5], [px + 3, py - h - 4.2]], dim(mat('iron')));
  if (on) glow(ctx, px, py - h - 2, 18, alpha(mat('lampLight'), 0.52 * darkness()));
}

/** Clock face on the tokeidai belfry (side 'y' or 'x'), showing the map's local hour. */
function clockFace(ctx, gx, gy, z, side, r = 4.4) {
  const [cx, cy] = iso(gx, gy, z);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.transform(1, side === 'y' ? 0.5 : -0.5, 0, 1, 0, 0);
  ellipse(ctx, 0, 0, r + 1, r + 1, dim(mat('brass')));
  ellipse(ctx, 0, 0, r, r, lit() ? '#fff6d6' : dim('#f7f3e6'));
  const h = hourNow() % 12;
  ctx.strokeStyle = '#1f232a';
  ctx.lineCap = 'round';
  for (const [a, len, lw] of [[(h / 12) * Math.PI * 2, r * 0.52, 1.2], [(hourNow() % 1) * Math.PI * 2, r * 0.78, 0.9]]) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.sin(a) * len, -Math.cos(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  if (lit()) glow(ctx, cx, cy, 14, alpha('#fff3c0', 0.35 * darkness()));
}

function drawKencho(ctx, p, { t = 0, crowned = false, power = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#c0563a';
  const { cupola, bays, seed } = kenchoForm(p.key);

  // 1. The keep's old cut-stone base (tenshudai) with wide stone steps up its front
  const top0 = stoneBase(ctx, [x, y, x + w, y + d], 0, BASE, 'cut', 0.2);
  const um = x + w / 2;
  for (let i = 0; i < 4; i++) {
    const k = i / 4;
    box(ctx, um - 0.42, y + d - 0.18 + k * 0.06, 0.84, 0.22 - k * 0.04, BASE * (1 - k * 0.75), faceCols(dim(mat('cutStone'))), 0);
  }

  // 2. Two storeys of white giyōfū stucco with stone quoins and cornice bands
  const [x0, y0, x1, y1] = [top0[0] + 0.14, top0[1] + 0.14, top0[2] - 0.14, top0[3] - 0.14];
  const [bw, bd] = [x1 - x0, y1 - y0];
  const H1 = 15, H2 = 14, zTop = BASE + H1 + H2;
  walls(ctx, x0, y0, bw, bd, BASE, H1 + H2, 'stucco', { posts: false });
  // brick plinth skirt and white stone belt courses
  box(ctx, x0 - 0.02, y0 - 0.02, bw + 0.04, bd + 0.04, 3, faceCols(dim(mat('brick'))), BASE);
  box(ctx, x0 - 0.03, y0 - 0.03, bw + 0.06, bd + 0.06, 1.4, faceCols(dim(mat('mortar'))), BASE + H1);
  box(ctx, x0 - 0.04, y0 - 0.04, bw + 0.08, bd + 0.08, 1.6, faceCols(dim(mat('mortar'))), zTop - 1.2);
  // stone corner quoins up the near corners
  for (let zz = BASE + 3.5; zz < zTop - 1.5; zz += 3.6) {
    quadOnY(ctx, y1 + 0.005, x0, x0 + 0.1, zz, zz + 1.9, dim(mat('brick')));
    quadOnY(ctx, y1 + 0.005, x1 - 0.1, x1, zz, zz + 1.9, dim(mat('brick')));
    quadOnX(ctx, x1 + 0.005, y1 - 0.1, y1, zz, zz + 1.9, dim(mat('brick')));
    quadOnX(ctx, x1 + 0.005, y0, y0 + 0.1, zz, zz + 1.9, dim(mat('brick')));
  }

  // tall arched/pedimented windows on both storeys (2 or 3 bays each side, plus flank of porch)
  const cols = bays + 1;
  for (let floor = 0; floor < 2; floor++) {
    const z0 = BASE + (floor ? H1 + 3 : 4.2);
    const z1 = z0 + 8.2;
    for (let c = 0; c < cols; c++) {
      const on = power || ((seed >> (floor * 3 + c)) & 1) === 0;
      const win = lit() && on ? (power ? '#fff7dc' : mat('shoji')) : dim(mat('glass'));
      const u0 = x0 + ((c + 0.24) / cols) * bw, u1 = x0 + ((c + 0.76) / cols) * bw;
      if (!(floor === 0 && Math.abs((u0 + u1) / 2 - um) < 0.36)) {
        quadOnY(ctx, y1 + 0.006, u0, u1, z0, z1, win);
        quadOnY(ctx, y1 + 0.007, u0 - 0.02, u1 + 0.02, z1, z1 + 1.1, dim(mat('brick')));
      }
      const v0 = y0 + ((c + 0.24) / cols) * bd, v1 = y0 + ((c + 0.76) / cols) * bd;
      quadOnX(ctx, x1 + 0.006, v0, v1, z0, z1, win);
      quadOnX(ctx, x1 + 0.007, v0 - 0.02, v1 + 0.02, z1, z1 + 1.1, dim(mat('brick')));
    }
  }
  if (lit() && power) glow(ctx, ...iso(um, y1, BASE + H1), 36, alpha('#fff3c4', 0.34 * darkness()));

  // 3. Central giyōfū entrance porch with columns, upper balcony and curved karahafu pediment
  const [px0, px1, py1] = [um - 0.46, um + 0.46, y1 + 0.34];
  box(ctx, px0, y1, px1 - px0, 0.34, 1.5, faceCols(dim(mat('cutStone'))), BASE);
  quadOnY(ctx, y1 + 0.01, um - 0.2, um + 0.2, BASE + 1.5, BASE + 12.5, dim(mat('darkwood')));
  for (const u of [px0 + 0.05, px1 - 0.11]) {
    box(ctx, u, py1 - 0.08, 0.07, 0.07, H1 - 1.5, faceCols(dim(mat('stucco'))), BASE + 1.5);
  }
  box(ctx, px0 - 0.03, y1 - 0.02, px1 - px0 + 0.06, 0.38, 2.2, faceCols(dim(mat('stucco'))), BASE + H1);
  // balcony iron railing & giyōfū karahafu gable over the porch
  ctx.beginPath();
  seg(ctx, [px0, py1, BASE + H1 + 5], [px1, py1, BASE + H1 + 5]);
  for (let u = px0; u <= px1 + 1e-4; u += 0.15) seg(ctx, [u, py1, BASE + H1 + 2.2], [u, py1, BASE + H1 + 5]);
  stroke(ctx, dim(mat('iron')), 0.85);
  inkPoly(ctx, P([[px0 - 0.06, y1 + 0.04, zTop - 0.5], [px1 + 0.06, y1 + 0.04, zTop - 0.5], [um, y1 + 0.04, zTop + 8]]), dim(mat('stucco')), dim(mat('tile')));
  const [gx, gy] = iso(um, y1 + 0.05, zTop + 3.5);
  ellipse(ctx, gx, gy, 3.2, 3.2, dim(mat('gold')));
  ellipse(ctx, gx, gy, 2, 2, dim(accent));

  // 4. Hipped grey tile roof (with gilded ridge and shachi when 120 h Tokeidai is earned!)
  const mainRoof = roof(ctx, [x0, y0, x1, y1], zTop, 11, 0.18, 'tile');
  if (crowned) {
    ctx.beginPath();
    ctx.moveTo(...iso(...mainRoof.R1));
    ctx.lineTo(...iso(...mainRoof.R2));
    ctx.strokeStyle = dim(mat('gold'));
    ctx.lineWidth = 2.4;
    ctx.stroke();
    shachi(ctx, mainRoof.R1, true, 1.8);
    shachi(ctx, mainRoof.R2, false, 1.8);
  }

  // 5. Cupola tower (or 120 h Tokeidai clock tower with gilt dome & lightning rod)
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const cw = crowned ? 0.86 : 0.74;
  const ch = crowned ? 20 : 12;
  const cz0 = zTop + 5;
  const [cx0, cy0, cx1, cy1] = [cx - cw / 2, cy - cw / 2, cx + cw / 2, cy + cw / 2];
  walls(ctx, cx0, cy0, cw, cw, cz0, ch, 'stucco', { posts: false });
  box(ctx, cx0 - 0.03, cy0 - 0.03, cw + 0.06, cw + 0.06, 1.5, faceCols(dim(mat('mortar'))), cz0 + ch);

  if (crowned) {
    // Tokeidai clock faces on both visible faces + louver vents below
    quadOnY(ctx, cy1 + 0.006, cx - 0.16, cx + 0.16, cz0 + 2.5, cz0 + 7.5, dim(mat('iron')));
    quadOnX(ctx, cx1 + 0.006, cy - 0.16, cy + 0.16, cz0 + 2.5, cz0 + 7.5, dim(mat('iron')));
    clockFace(ctx, cx, cy1 + 0.02, cz0 + 13.5, 'y', 4.5);
    clockFace(ctx, cx1 + 0.02, cy, cz0 + 13.5, 'x', 4.5);
  } else {
    const cwin = lit() ? (power ? '#fff7dc' : mat('shoji')) : dim(mat('glass'));
    quadOnY(ctx, cy1 + 0.006, cx - 0.15, cx + 0.15, cz0 + 3, cz0 + 9.5, cwin);
    quadOnX(ctx, cx1 + 0.006, cy - 0.15, cy + 0.15, cz0 + 3, cz0 + 9.5, cwin);
  }

  const dz = cz0 + ch + 1.5;
  const domeMat = crowned ? 'gold' : 'copper';
  let topZ = dz + 14;
  if (cupola === 'square' && !crowned) {
    const cr = roof(ctx, [cx0, cy0, cx1, cy1], dz, 9, 0.08, 'copper');
    topZ = cr.zr + 14;
  } else {
    const [dx, dy] = iso(cx, cy, dz);
    const rad = crowned ? 15 : cupola === 'domed' ? 13.5 : 12.5;
    const rise = crowned ? 16 : cupola === 'domed' ? 13 : 11;
    ellipse(ctx, dx, dy - 2, rad, rad * 0.62, dim(mat(domeMat)));
    poly(ctx, [
      [dx - rad * 0.95, dy - 1.5],
      [dx - rad * 0.55, dy - rise * 0.78],
      [dx, dy - rise],
      [dx + rad * 0.55, dy - rise * 0.78],
      [dx + rad * 0.95, dy - 1.5],
    ], dim(mat(domeMat)));
    topZ = dz + rise + 14;
  }

  // Flagstaff / lightning rod on the cupola, flying the project's colour flag
  const [fx, fy] = iso(cx, cy, dz + (crowned ? 14 : 9));
  const mastH = crowned ? 18 : 15;
  ctx.strokeStyle = dim(mat(crowned ? 'gold' : 'iron'));
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(fx, fy);
  ctx.lineTo(fx, fy - mastH);
  ctx.stroke();
  if (crowned) ellipse(ctx, fx, fy - mastH, 2, 2, dim(mat('gold')));
  const wave = Math.sin(t * 2.1 + seed) * 1.4;
  inkPoly(ctx, [
    [fx + 0.8, fy - mastH + 2],
    [fx + 13, fy - mastH + 3 + wave],
    [fx + 13, fy - mastH + 10 + wave],
    [fx + 0.8, fy - mastH + 9],
  ], dim(accent, 0.55));

  // Gas lamps flanking the entrance steps
  entryGasLamp(ctx, um - 0.75, y + d + 0.3, 0, 15);
  entryGasLamp(ctx, um + 0.75, y + d + 0.3, 0, 15);

  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(cx, cy, topZ);
  return { x0: hx - 100, y0: ty - 8, x1: hx + 100, y1: hy + 30 };
}

function kenchoShadow(ctx, p, { crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const h = BASE + 29 + (crowned ? 36 : 24);
  castShadow(ctx, x + 0.25, y + 0.25, w - 0.5, d - 0.5, h, 0.3 * (1 - darkness() * 0.75));
}

export { drawKencho, kenchoShadow, kenchoForm };
