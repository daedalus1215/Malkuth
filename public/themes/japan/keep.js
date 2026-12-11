// The castle keep (docs/specs/japan-theme.md §5.3): every ward's headquarters and focus, the same every day, with no
// growth. It stands on every ward whatever its zone (an industrial ward shows its zone in the yard round the keep, never
// by swapping it). Filling the headquarters' three squares by three, its stone base the plot; no moat or outer walls.
// Each varies by its project's seed: three, four or five tiers, and which of them have gables. It stands clearly above
// a grown agent and below City's tallest towers.
//   Edo: white plaster on a cut-stone base, grey tile, gold shachi; the project's colour as a mon on the main gable;
//        stone lanterns at its foot, lit after dark. Its Keep setting's Base only: the tenshudai alone, with its gates and
//        corner turrets, as Edo Castle stood after 1657.
//   Sengoku: black boards and gold tiles on rough stone; a palisade stub and war banners (nobori) in the project's
//        colour; torches at its gate after dark.
import { iso, hash, ellipse, poly, glow, alpha, castShadow, faceCols } from '../../draw.js';
import { box, inkPoly } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, roof, skirt, walls, base as stoneBase, stoneLantern, nobori, lattice, latticeX } from '../../fieldguide/japan.js';
import { HQ } from '../city/js/tower.js';

const BASE = 22; // (the stone base's height)
const P = (pts) => pts.map((p) => iso(...p));
/** The keep's tiers' heights, by how many it has (fewer, taller, so it always stands over a grown agent). */
const TIERS = { 3: [32, 27, 23], 4: [28, 24, 20, 18], 5: [26, 22, 19, 17, 16] };
const lit = () => darkness() > 0.3;

/** Its tiers and gables, by its project's seed: { n (3 to 5), gables: which tiers have one toward you }. */
function formOf(key) {
  const h = hash(String(key || ''));
  const n = 3 + (h % 3);
  return { n, gables: TIERS[n].map((_, i) => i < n - 1 && ((h >> (i + 3)) & 1) === 1), seed: h % 997 };
}

/** A gable (chidori-hafu) on the +y face of a tier at the middle um, from zt up, of the era's wall and roof. */
function gable(ctx, um, yy, zt, wall, roofMat) {
  inkPoly(ctx, P([[um - 0.42, yy, zt - 1], [um + 0.42, yy, zt - 1], [um, yy - 0.1, zt + 9]]), dim(mat(wall)), dim(mat(roofMat)));
  ctx.beginPath();
  ctx.moveTo(...iso(um - 0.5, yy + 0.02, zt - 2)); ctx.lineTo(...iso(um, yy - 0.1, zt + 10)); ctx.lineTo(...iso(um + 0.5, yy + 0.02, zt - 2));
  ctx.strokeStyle = dim(mat('ridge')); ctx.lineWidth = 2.2; ctx.stroke();
}
/** A shachi (a golden carp, tail up) at the ridge's end R, facing away from the middle (flip). */
function shachi(ctx, R, flip, k = 1) {
  const [px, py] = iso(...R);
  ctx.save(); ctx.translate(px, py - 3); ctx.scale(flip ? -k : k, k);
  poly(ctx, [[0, 3], [3, -1], [2, -6], [-1, -3], [-2, 2]], dim(mat('gold')));
  ctx.restore();
}
/** A small corner turret (sumi-yagura) over [x0, y0, x1, y1] on the base, two storeys. */
function turret(ctx, [x0, y0, x1, y1], z, wall, roofMat) {
  walls(ctx, x0, y0, x1 - x0, y1 - y0, z, 12, wall, { posts: false });
  skirt(ctx, [x0, y0, x1, y1], [x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1], z + 10, z + 14, 0.15, roofMat);
  walls(ctx, x0 + 0.1, y0 + 0.1, x1 - x0 - 0.2, y1 - y0 - 0.2, z + 14, 8, wall, { posts: false });
  roof(ctx, [x0 + 0.1, y0 + 0.1, x1 - 0.1, y1 - 0.1], z + 22, 6, 0.15, roofMat);
}
/** A gate (a roofed opening) at the middle of the base's +y face, um its middle. */
function gate(ctx, um, yy, wall, roofMat) {
  box(ctx, um - 0.35, yy - 0.3, 0.7, 0.3, 12, faceCols(dim(mat(wall))), 0);
  inkPoly(ctx, P([[um - 0.18, yy, 0], [um + 0.18, yy, 0], [um + 0.18, yy, 9], [um - 0.18, yy, 9]]), dim(mat('darkwood')));
  roof(ctx, [um - 0.42, yy - 0.36, um + 0.42, yy + 0.04], 12, 5, 0.1, roofMat);
}

/**
 * The keep on ward p (its corner ox, oy; key, its project's; roof, its colour): o { era ('edo', 'sengoku'), base
 * (Edo's Base only), t, crowned (its fourth landmark: Edo's gilded shachi, Sengoku's Azuchi crown) }. Returns its hit
 * box on the screen.
 */
function drawKeep(ctx, p, { era = 'edo', base = false, t = 0, crowned = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const accent = p.roof || '#c0563a';
  const edo = era === 'edo';
  const [wall, roofMat, stone] = edo ? ['plaster', 'tile', 'cut'] : ['blackBoard', 'tile', 'rough'];
  const { n, gables, seed } = formOf(p.key);
  const top0 = stoneBase(ctx, [x, y, x + w, y + d], 0, BASE, stone, 0.22);
  let topZ = BASE;
  let crest = null;
  if (base && edo) { // (the tenshudai alone: its corner turrets and its gate)
    turret(ctx, [top0[0], top0[1], top0[0] + 0.7, top0[1] + 0.7], BASE, wall, roofMat);
    turret(ctx, [top0[2] - 0.7, top0[3] - 0.7, top0[2], top0[3]], BASE, wall, roofMat);
    if (crowned) { // (Shachi · gilded keep, under Base only: on its corner turret)
      const [cx, cy] = [top0[2] - 0.35, top0[3] - 0.35];
      shachi(ctx, [cx - 0.12, cy, BASE + 30], true, 1.8);
      shachi(ctx, [cx + 0.12, cy, BASE + 30], false, 1.8);
    }
    gate(ctx, x + w / 2, y + d + 0.02, wall, roofMat);
    topZ = BASE + 30;
  } else {
    const H = TIERS[n];
    let f = [top0[0] + 0.12, top0[1] + 0.12, top0[2] - 0.12, top0[3] - 0.12];
    let z = BASE;
    let top = null;
    for (let i = 0; i < n; i++) {
      const h = H[i];
      walls(ctx, f[0], f[1], f[2] - f[0], f[3] - f[1], z, h, wall, { posts: false });
      const cols = Math.max(2, Math.round((f[2] - f[0]) * 2.2));
      for (let c = 0; c < cols; c++) { // (its windows, some lit after dark)
        const u0 = f[0] + ((c + 0.3) / cols) * (f[2] - f[0]);
        const u1 = f[0] + ((c + 0.7) / cols) * (f[2] - f[0]);
        const v0 = f[1] + ((c + 0.3) / cols) * (f[3] - f[1]);
        const v1 = f[1] + ((c + 0.7) / cols) * (f[3] - f[1]);
        lattice(ctx, f[3], u0, u1, z + h * 0.55, z + h * 0.85, ((seed >> (i + c)) & 3) === 0);
        latticeX(ctx, f[2], v0, v1, z + h * 0.55, z + h * 0.85, ((seed >> (i + c + 2)) & 3) === 0);
      }
      const zt = z + h;
      if (i === n - 1 && crowned && !edo) { // (the Azuchi crown: an octagonal vermilion storey, a gold-walled one above)
        const g = [f[0] + 0.15, f[1] + 0.15, f[2] - 0.15, f[3] - 0.15];
        skirt(ctx, f, g, zt - 1, zt + 3, 0.18, roofMat);
        walls(ctx, g[0], g[1], g[2] - g[0], g[3] - g[1], zt + 3, 12, 'vermilion', { posts: false });
        const q = [g[0] + 0.12, g[1] + 0.12, g[2] - 0.12, g[3] - 0.12];
        skirt(ctx, g, q, zt + 14, zt + 18, 0.16, roofMat);
        walls(ctx, q[0], q[1], q[2] - q[0], q[3] - q[1], zt + 18, 11, 'gold', { posts: false });
        top = roof(ctx, q, zt + 29, 10, 0.24, roofMat);
        crest = [(q[0] + q[2]) / 2, q[3], zt + 37];
      } else if (i === n - 1) {
        top = roof(ctx, f, zt, 14, 0.3, roofMat);
        crest = [(f[0] + f[2]) / 2, f[3], zt + 8];
      } else {
        const g = [f[0] + 0.2, f[1] + 0.2, f[2] - 0.2, f[3] - 0.2];
        skirt(ctx, f, g, zt - 1, zt + 3, 0.18, roofMat); // (short skirts: its walls show between them)
        if (gables[i]) gable(ctx, (f[0] + f[2]) / 2, f[3] + 0.05, zt, wall, roofMat);
        f = g;
        z = zt + 3;
      }
    }
    const gild = crowned && edo; // (Shachi · gilded keep: gilded, bold enough to read across the map; gold on its ridge)
    if (gild) { ctx.beginPath(); ctx.moveTo(...iso(...top.R1)); ctx.lineTo(...iso(...top.R2)); ctx.strokeStyle = dim(mat('gold')); ctx.lineWidth = 2.6; ctx.stroke(); }
    shachi(ctx, top.R1, true, gild ? 2 : 1);
    shachi(ctx, top.R2, false, gild ? 2 : 1);
    topZ = top.zr + 8;
    if (edo) { // (the project's mon, on the main gable)
      gable(ctx, crest[0], crest[1] + 0.05, crest[2] - 8, crowned ? 'gold' : wall, roofMat);
      const [mx, my] = iso(crest[0], crest[1] + 0.05, crest[2] - 3);
      ellipse(ctx, mx, my, 3.4, 3.4, dim('#f4f1ea'));
      ellipse(ctx, mx, my, 2.4, 2.4, dim(accent));
    }
  }
  if (edo) { // (stone lanterns at its foot)
    stoneLantern(ctx, x + w * 0.2, y + d + 0.35, 14);
    stoneLantern(ctx, x + w * 0.8, y + d + 0.35, 14);
  } else { // (a palisade stub along its front, its war banners in the project's colour, torches at its gate)
    ctx.beginPath();
    for (let u = 0.05; u < w; u += 0.16) { ctx.moveTo(...iso(x + u, y + d + 0.25, 0)); ctx.lineTo(...iso(x + u, y + d + 0.25, 9)); }
    ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 1.6; ctx.stroke();
    for (const [u, k] of [[-0.15, 0], [w + 0.15, 1], [w * 0.15, 2]]) nobori(ctx, x + u, y + d + 0.4, 44, accent, t, seed + k);
    if (lit()) {
      for (const u of [0.38, 0.62]) {
        const [lx, ly] = iso(x + w * u, y + d + 0.3, 10);
        glow(ctx, lx, ly, 18, alpha('#ff9a40', 0.55 * darkness()));
        ellipse(ctx, lx, ly, 1.8, 3, '#ffb24a');
      }
    }
  }
  const [hx, hy] = iso(x + w / 2, y + d / 2);
  const [, ty] = iso(x + w / 2, y + d / 2, topZ);
  return { x0: hx - 100, y0: ty, x1: hx + 100, y1: hy + 30 };
}

/** The keep's shadow on its ward. */
function keepShadow(ctx, p, { base = false } = {}) {
  const [x, y, w, d] = [p.ox + HQ[0], p.oy + HQ[1], HQ[2], HQ[3]];
  const { n } = formOf(p.key);
  const h = base ? BASE + 22 : BASE + TIERS[n].reduce((a, b) => a + b + 3, 0) + 14;
  castShadow(ctx, x + 0.25, y + 0.25, w - 0.5, d - 0.5, h, 0.3 * (1 - darkness() * 0.75));
}

export { drawKeep, keepShadow, formOf };
