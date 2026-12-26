// Field guide's Japan part (docs/specs/japan-theme.md §2.4): the pieces both of Japan's eras build with, drawn as City
// is (iso, inked edges, dimmed at night by dim()). Roofs (tile, board, stone-weighted board, thatch), walls (plaster,
// black board, namako), stone bases (cut and rough), lanterns (chōchin, stone, andon), timber frames and scaffolding,
// noren and nobori. Each is built from named materials (MATERIALS), not colours of its own, so a palette remaps them
// (setMaterials) and every piece follows. Moved on from the Edo prototype (prototype/edo-agent).
import { iso, poly, rr, ellipse, glow, faceCols, alpha, quadOnY, quadOnX, hash2 } from '../draw.js';
import { box, inkPoly, stroke } from './ink.js';
import { dim, darkness } from './dim.js';

// ---------- materials: what a piece is made of, by name; a palette remaps them ----------

const MATERIALS = Object.freeze({
  tile: '#5f646c', // (fired roof tile, grey)
  ridge: '#2f3237', // (a ridge's and its end tiles)
  board: '#7a6248', // (shingle and board roofing, weathered)
  boardStone: '#8f8a80', // (the stones that weight a board roof)
  thatch: '#a98d5a',
  thatchDark: '#7d6740',
  plaster: '#eee8da', // (white plaster)
  blackBoard: '#2c2a29', // (black-lacquered or charred cladding)
  blackBoardShade: '#3d3b3e', // (its shaded side, where a palette sets it apart)
  gold: '#e0b23c', // (gilding: shachi, crests, a keep's tiles)
  goldTrim: '#c9a23c',
  vermilion: '#a8503a', // (lacquered red: temples, gates, a tea house's rail)
  namako: '#6f747b', // (namako's grey tiles)
  namakoSeam: '#f2efe8', // (and their white seams)
  cutStone: '#a9a397', // (dressed ashlar)
  roughStone: '#948d80', // (piled field stone)
  stoneJoint: '#6d675d',
  timber: '#8a6646', // (posts and beams)
  darkwood: '#4e3a2a', // (lattice, rails, battens)
  newTimber: '#d6b07a', // (a frame going up, fresh-cut)
  bamboo: '#c2ad6a', // (scaffolding)
  paper: '#f1e7cc', // (paper lanterns and screens, unlit)
  shoji: '#ffd58a', // (paper lit from inside)
  lanternRed: '#b8402e', // (a chōchin's paint)
  cloth: '#2e4a7a', // (a noren's or nobori's cloth, unless it's given one: the band's)
  clothMark: '#f4efe2', // (what's dyed into it: a mon)
  pole: '#5c4632',
  leaf: '#4a5e3e', // (a tree's crown, and where the light catches it; its trunk)
  leafLight: '#62784f',
  trunk: '#5b4636',
  lampLight: '#ffd890', // (the light a lantern throws)
  brick: '#a84838', // (Meiji red brick: Ginza, Yokohama, Tomioka)
  brickDark: '#7c3226',
  mortar: '#e2dcd0', // (stone quoins, lintels and mortar bands)
  stucco: '#f0ece0', // (giyōfū white stucco and clapboard)
  iron: '#343a40', // (cast and wrought iron: lamps, railings, bridges, lookouts)
  copper: '#4e8a78', // (verdigris copper domes)
  brass: '#d4a63e', // (clock rims, finials, cannon)
  glass: '#89afc4', // (window panes and photographer's skylights by day)
});
let MAT = { ...MATERIALS };
/** A palette's remap of the materials ({ name: colour }, any of them; the rest as ever). */
const setMaterials = (remap = {}) => { MAT = { ...MATERIALS, ...remap }; };
/** A material's colour, as the palette has it now (not dimmed). */
const mat = (name) => MAT[name] ?? name;
/** A material's colour under the sky now. */
const M = (name, k = 1) => dim(mat(name), k);

const P = (pts) => pts.map((p) => iso(...p));
const seg = (ctx, a, b) => { ctx.moveTo(...iso(...a)); ctx.lineTo(...iso(...b)); };
const lit = () => darkness() > 0.3;

// ---------- roofs ----------

/**
 * A hip roof over footprint [x0, y0, x1, y1], its eaves out by over and drooping a little below z, its ridge rise
 * above z; of material kind: 'tile', 'board', 'stoneBoard' or 'thatch'. Returns { zr (the ridge's height), R1, R2 (its
 * ends), eave: [a0, b0, a1, b1, ze] }, for what stands on it.
 */
function roof(ctx, [x0, y0, x1, y1], z, rise, over, kind = 'tile') {
  const thatch = kind === 'thatch';
  const [a0, b0, a1, b1] = [x0 - over, y0 - over, x1 + over, y1 + over];
  const ze = z - Math.min(thatch ? 5 : 3, over * (thatch ? 12 : 8));
  const zr = z + rise;
  const along = a1 - a0 >= b1 - b0;
  const hd = along ? (b1 - b0) / 2 : (a1 - a0) / 2;
  const [cx, cy] = [(a0 + a1) / 2, (b0 + b1) / 2];
  const r = Math.max(0, (along ? a1 - a0 : b1 - b0) / 2 - hd);
  const [R1, R2] = along ? [[cx - r, cy, zr], [cx + r, cy, zr]] : [[cx, cy - r, zr], [cx, cy + r, zr]];
  const [E00, E10, E11, E01] = [[a0, b0, ze], [a1, b0, ze], [a1, b1, ze], [a0, b1, ze]];
  const col = mat(kind === 'stoneBoard' ? 'board' : kind);
  const C = faceCols(dim(col));
  if (along) {
    inkPoly(ctx, P([E00, E10, R2, R1]), C.top, C.left);
    inkPoly(ctx, P([E00, R1, E01]), C.top, C.left);
    inkPoly(ctx, P([E01, R1, R2, E11]), C.left);
    inkPoly(ctx, P([E10, E11, R2]), C.right, C.left);
  } else {
    inkPoly(ctx, P([E00, E01, R2, R1]), C.top, C.left);
    inkPoly(ctx, P([E00, E10, R1]), C.top, C.left);
    inkPoly(ctx, P([E10, E11, R2, R1]), C.right, C.left);
    inkPoly(ctx, P([E01, E11, R2]), C.left);
  }
  const [rx0, rx1, ry0, ry1] = [Math.min(R1[0], R2[0]), Math.max(R1[0], R2[0]), Math.min(R1[1], R2[1]), Math.max(R1[1], R2[1])];
  // (where a line up the near slopes meets the hip: f of the way up)
  const upY = (u) => Math.min(1, (u - a0) / Math.max(1e-3, rx0 - a0), (a1 - u) / Math.max(1e-3, a1 - rx1));
  const upX = (v) => Math.min(1, (v - b0) / Math.max(1e-3, ry0 - b0), (b1 - v) / Math.max(1e-3, b1 - ry1));
  if (kind === 'tile') { // (the tiles' rows up the two slopes you see, stopping at the hips)
    ctx.beginPath();
    for (let u = a0 + 0.1; u < a1 - 0.02; u += 0.1) { const f = upY(u); seg(ctx, [u, b1, ze], [u, b1 - f * (b1 - ry1), ze + f * (zr - ze)]); }
    for (let v = b0 + 0.1; v < b1 - 0.02; v += 0.1) { const f = upX(v); seg(ctx, [a1, v, ze], [a1 - f * (a1 - rx1), v, ze + f * (zr - ze)]); }
    stroke(ctx, dim(col), 0.45);
  } else if (kind === 'board' || kind === 'stoneBoard') { // (boards laid in courses across the slope, battens down it)
    ctx.beginPath();
    for (let k = 0.2; k < 1; k += 0.2) {
      const zz = ze + k * (zr - ze);
      seg(ctx, [a0 + k * (rx0 - a0), b1 - k * (b1 - ry1), zz], [a1 - k * (a1 - rx1), b1 - k * (b1 - ry1), zz]);
      seg(ctx, [a1 - k * (a1 - rx1), b0 + k * (ry0 - b0), zz], [a1 - k * (a1 - rx1), b1 - k * (b1 - ry1), zz]);
    }
    stroke(ctx, M('darkwood'), 0.5);
    ctx.beginPath();
    for (let u = a0 + 0.35; u < a1 - 0.1; u += 0.35) { const f = upY(u); seg(ctx, [u, b1, ze], [u, b1 - f * (b1 - ry1), ze + f * (zr - ze)]); }
    for (let v = b0 + 0.35; v < b1 - 0.1; v += 0.35) { const f = upX(v); seg(ctx, [a1, v, ze], [a1 - f * (a1 - rx1), v, ze + f * (zr - ze)]); }
    stroke(ctx, M('darkwood'), 0.8);
    if (kind === 'stoneBoard') { // (round stones along the courses, holding the boards down)
      for (let k = 0.3; k < 0.95; k += 0.3) {
        const zz = ze + k * (zr - ze);
        for (let u = a0 + 0.25; u < a1 - 0.15; u += 0.32) if (upY(u) >= k) { const [px, py] = iso(u, b1 - k * (b1 - ry1), zz); ellipse(ctx, px, py - 0.8, 1.6, 1.1, M('boardStone')); }
        for (let v = b0 + 0.25; v < b1 - 0.15; v += 0.32) if (upX(v) >= k) { const [px, py] = iso(a1 - k * (a1 - rx1), v, zz); ellipse(ctx, px, py - 0.8, 1.6, 1.1, M('boardStone')); }
      }
    }
  } else if (thatch) { // (thick, soft: its eaves' cut edge, and a few combed strokes)
    ctx.beginPath();
    seg(ctx, E01, E11);
    seg(ctx, E11, E10);
    stroke(ctx, M('thatchDark'), 2.6);
    ctx.beginPath();
    for (let u = a0 + 0.17; u < a1 - 0.05; u += 0.17) { const f = upY(u) * (0.55 + 0.3 * hash2(u * 31, 7)); seg(ctx, [u, b1, ze], [u, b1 - f * (b1 - ry1), ze + f * (zr - ze)]); }
    for (let v = b0 + 0.17; v < b1 - 0.05; v += 0.17) { const f = upX(v) * (0.55 + 0.3 * hash2(v * 31, 9)); seg(ctx, [a1, v, ze], [a1 - f * (a1 - rx1), v, ze + f * (zr - ze)]); }
    stroke(ctx, M('thatchDark'), 0.5);
  }
  // the ridge: a dark cap and its end tiles (a thatch's: a thick ridge of its own)
  ctx.beginPath();
  seg(ctx, R1, R2);
  stroke(ctx, thatch ? M('thatchDark') : M('ridge'), thatch ? 3.4 : 2.2);
  if (!thatch) for (const R of r > 0.05 ? [R1, R2] : []) { const [px, py] = iso(...R); rr(ctx, px - 1.6, py - 4, 3.2, 4, 0.8, M('ridge')); }
  return { zr, R1, R2, eave: [a0, b0, a1, b1, ze] };
}

/** A skirt roof round a tier (a pagoda's, a keep's): from its eaves (out by over, at ze) up to the tier above (inner) at zt. */
function skirt(ctx, [x0, y0, x1, y1], inner, ze, zt, over, kind = 'tile') {
  const [a0, b0, a1, b1] = [x0 - over, y0 - over, x1 + over, y1 + over];
  const [i0, j0, i1, j1] = inner;
  const col = mat(kind === 'stoneBoard' ? 'board' : kind);
  const C = faceCols(dim(col));
  inkPoly(ctx, P([[a0, b0, ze], [a1, b0, ze], [i1, j0, zt], [i0, j0, zt]]), C.top, C.left);
  inkPoly(ctx, P([[a0, b0, ze], [i0, j0, zt], [i0, j1, zt], [a0, b1, ze]]), C.top, C.left);
  inkPoly(ctx, P([[a0, b1, ze], [i0, j1, zt], [i1, j1, zt], [a1, b1, ze]]), C.left);
  inkPoly(ctx, P([[a1, b0, ze], [a1, b1, ze], [i1, j1, zt], [i1, j0, zt]]), C.right, C.left);
  ctx.beginPath();
  const n = kind === 'tile' ? 0.1 : 0.3;
  for (let u = a0 + n; u < a1; u += n) seg(ctx, [u, b1, ze], [i0 + ((u - a0) / (a1 - a0)) * (i1 - i0), j1, zt]);
  for (let v = b0 + n; v < b1; v += n) seg(ctx, [a1, v, ze], [i1, j0 + ((v - b0) / (b1 - b0)) * (j1 - j0), zt]);
  stroke(ctx, kind === 'tile' ? dim(col) : M('darkwood'), kind === 'tile' ? 0.4 : 0.6);
}

// ---------- walls ----------

/**
 * Walls: a box from x, y (w by d, h high, at z), of kind 'plaster' (white, its posts and a rail in timber if posts),
 * 'blackBoard' (dark boards in courses, battens over them) or 'namako' (grey tiles under white diagonal seams); or any
 * other material, its posts in post (a shop front's timber, its posts darker).
 */
function walls(ctx, x, y, w, d, z, h, kind = 'plaster', { posts = true, n = 3, post = 'timber' } = {}) {
  box(ctx, x, y, w, d, h, faceCols(M(kind)), z);
  if (kind === 'namako') return namakoFaces(ctx, x, y, w, d, z, h);
  ctx.beginPath();
  if (kind === 'blackBoard') {
    for (let zz = z + 4; zz < z + h; zz += 4) { seg(ctx, [x, y + d, zz], [x + w, y + d, zz]); seg(ctx, [x + w, y, zz], [x + w, y + d, zz]); }
    stroke(ctx, dim('#4a4542'), 0.5);
    ctx.beginPath();
    for (let i = 1; i < n * 2; i++) { seg(ctx, [x + (w * i) / (n * 2), y + d, z], [x + (w * i) / (n * 2), y + d, z + h]); seg(ctx, [x + w, y + (d * i) / (n * 2), z], [x + w, y + (d * i) / (n * 2), z + h]); }
    stroke(ctx, M('darkwood'), 0.7);
    return;
  }
  if (!posts) return;
  for (let i = 1; i < n; i++) { seg(ctx, [x + (w * i) / n, y + d, z], [x + (w * i) / n, y + d, z + h]); seg(ctx, [x + w, y + (d * i) / n, z], [x + w, y + (d * i) / n, z + h]); }
  seg(ctx, [x, y + d, z + h * 0.55], [x + w, y + d, z + h * 0.55]);
  seg(ctx, [x + w, y, z + h * 0.55], [x + w, y + d, z + h * 0.55]);
  stroke(ctx, M(post), 0.9);
}
/** Namako's seams over the two faces you see of a box (its tiles: walls' fill), h high from z. */
function namakoFaces(ctx, x, y, w, d, z, h) {
  ctx.beginPath();
  for (let u = x; u < x + w - 1e-6; u += 0.22) { const e = Math.min(x + w, u + 0.22); seg(ctx, [u, y + d, z], [e, y + d, Math.min(z + h, z + (e - u) / 0.22 * 4.4)]); seg(ctx, [e, y + d, z], [u, y + d, Math.min(z + h, z + 4.4)]); }
  for (let v = y; v < y + d - 1e-6; v += 0.22) { const e = Math.min(y + d, v + 0.22); seg(ctx, [x + w, v, z], [x + w, e, Math.min(z + h, z + 4.4)]); seg(ctx, [x + w, e, z], [x + w, v, Math.min(z + h, z + 4.4)]); }
  for (let zz = z + 4.4; zz < z + h - 0.5; zz += 4.4) { // (the lattice, course over course)
    for (let u = x; u < x + w - 1e-6; u += 0.22) { const e = Math.min(x + w, u + 0.22); seg(ctx, [u, y + d, zz], [e, y + d, Math.min(z + h, zz + 4.4)]); seg(ctx, [e, y + d, zz], [u, y + d, Math.min(z + h, zz + 4.4)]); }
    for (let v = y; v < y + d - 1e-6; v += 0.22) { const e = Math.min(y + d, v + 0.22); seg(ctx, [x + w, v, zz], [x + w, e, Math.min(z + h, zz + 4.4)]); seg(ctx, [x + w, e, zz], [x + w, v, Math.min(z + h, zz + 4.4)]); }
  }
  ctx.strokeStyle = M('namakoSeam');
  ctx.lineWidth = 0.7;
  ctx.stroke();
}
/** A band of namako along the foot of a wall's two near faces, h high (as a kura's skirt). */
function namakoSkirt(ctx, x, y, w, d, z, h) {
  quadOnY(ctx, y + d, x, x + w, z, z + h, M('namako'));
  quadOnX(ctx, x + w, y, y + d, z, z + h, M('namako', 1.1));
  namakoFaces(ctx, x, y, w, d, z, h);
}
/** A latticed (kōshi) front on the +y face, or a paper screen: lit from inside after dark (lit: whether anyone's in). */
function lattice(ctx, y, u0, u1, z0, z1, on = true) {
  quadOnY(ctx, y, u0, u1, z0, z1, lit() && on ? mat('shoji') : dim('#6b5240'));
  ctx.beginPath();
  for (let u = u0 + 0.05; u < u1; u += 0.05) seg(ctx, [u, y, z0], [u, y, z1]);
  stroke(ctx, M('darkwood'), 0.6);
}
/** The same on the +x face. */
function latticeX(ctx, x, v0, v1, z0, z1, on = true) {
  quadOnX(ctx, x, v0, v1, z0, z1, lit() && on ? mat('shoji') : dim('#5f4838'));
  ctx.beginPath();
  for (let v = v0 + 0.05; v < v1; v += 0.05) seg(ctx, [x, v, z0], [x, v, z1]);
  stroke(ctx, M('darkwood'), 0.6);
}

// ---------- stone bases ----------

/**
 * A battered stone base (ishigaki) under footprint [x0, y0, x1, y1], h high from z0, leaning in by lean at its top:
 * kind 'cut' (dressed courses, the corners in long-and-short) or 'rough' (piled field stones). Returns its top
 * footprint.
 */
function base(ctx, [x0, y0, x1, y1], z0, h, kind = 'cut', lean = 0.12) {
  const [t0, s0, t1, s1] = [x0 + lean, y0 + lean, x1 - lean, y1 - lean];
  const z1 = z0 + h;
  const col = mat(kind === 'rough' ? 'roughStone' : 'cutStone');
  const C = faceCols(dim(col));
  inkPoly(ctx, P([[x0, y1, z0], [x1, y1, z0], [t1, s1, z1], [t0, s1, z1]]), C.left);
  inkPoly(ctx, P([[x1, y0, z0], [x1, y1, z0], [t1, s1, z1], [t1, s0, z1]]), C.right, C.left);
  inkPoly(ctx, P([[t0, s0, z1], [t1, s0, z1], [t1, s1, z1], [t0, s1, z1]]), C.top, C.left);
  const at = (k, u, side) => (side === 'y' ? [u, y1 - k * lean, z0 + k * h] : [x1 - k * lean, u, z0 + k * h]); // (a point on a face, k up it)
  ctx.beginPath();
  if (kind === 'cut') {
    const rows = Math.max(2, Math.round(h / 3.2));
    for (let i = 1; i < rows; i++) {
      const k = i / rows;
      seg(ctx, at(k, x0 + k * lean, 'y'), at(k, x1 - k * lean, 'y'));
      seg(ctx, at(k, y0 + k * lean, 'x'), at(k, y1 - k * lean, 'x'));
      for (let u = x0 + 0.18 + (i % 2) * 0.16; u < x1 - 0.1; u += 0.32) seg(ctx, at(k, u, 'y'), at((i + 1) / rows, u, 'y'));
      for (let v = y0 + 0.18 + (i % 2) * 0.16; v < y1 - 0.1; v += 0.32) seg(ctx, at(k, v, 'x'), at((i + 1) / rows, v, 'x'));
    }
  } else {
    for (let i = 0; i * 2.6 < h; i++) {
      const k = (i * 2.6) / h;
      const km = Math.min(1, k + 0.5 * (2.6 / h)); // (each course's middle: its stones inside the face there, as it leans in)
      for (let u = x0 + km * lean + 0.08; u < x1 - km * lean - 0.08; u += 0.16 + 0.1 * hash2(u * 17, i)) {
        const [px, py] = iso(...at(km, u, 'y'));
        ctx.moveTo(px + 2.4, py); ctx.ellipse(px, py, 2.4 + 1.2 * hash2(u, i * 3), 1.2, 0, 0, Math.PI * 2);
      }
      for (let v = y0 + km * lean + 0.08; v < y1 - km * lean - 0.08; v += 0.16 + 0.1 * hash2(v * 13, i)) {
        const [px, py] = iso(...at(km, v, 'x'));
        ctx.moveTo(px + 2.4, py); ctx.ellipse(px, py, 2.4 + 1.2 * hash2(v, i * 5), 1.2, 0, 0, Math.PI * 2);
      }
    }
  }
  stroke(ctx, M('stoneJoint'), 0.45);
  return [t0, s0, t1, s1];
}

// ---------- lanterns ----------

/**
 * A paper lantern (chōchin) hung with its top at screen (px, py), k its size: col its paint (a state's colour, or the
 * red of a shop's), on whether it's lit. Returns its middle's height on the screen.
 */
function chochin(ctx, px, py, { col = mat('lanternRed'), on = lit(), k = 1, pulse = 1 } = {}) {
  const [rx, ry] = [3.4 * k, 4.6 * k];
  const cy = py + ry + 1.5 * k;
  ellipse(ctx, px, cy, rx, ry, on ? col : dim(col === mat('lanternRed') ? col : mat('paper')));
  ctx.beginPath();
  ctx.ellipse(px, cy, rx, ry, 0, 0, Math.PI * 2);
  for (const f of [-0.45, 0, 0.45]) { ctx.moveTo(px - rx * Math.sqrt(1 - f * f), cy + ry * f); ctx.lineTo(px + rx * Math.sqrt(1 - f * f), cy + ry * f); }
  stroke(ctx, on ? '#5a2a20' : dim('#b8a983'), 0.6);
  ctx.fillStyle = dim('#2b2622');
  ctx.fillRect(px - rx * 0.6, cy - ry - 1.4 * k, rx * 1.2, 1.6 * k);
  ctx.fillRect(px - rx * 0.6, cy + ry - 0.2, rx * 1.2, 1.6 * k);
  if (on) glow(ctx, px, cy, 18 * k, alpha(col, 0.55 * pulse));
  return cy;
}
/** A stone lantern (tōrō) at (gx, gy): its base, post, fire box (lit after dark) and roof, h high. */
function stoneLantern(ctx, gx, gy, h = 16) {
  const s = (w) => [gx - w / 2, gy - w / 2, w, w];
  const st = faceCols(M('cutStone'));
  box(ctx, ...s(0.3), h * 0.12, st, 0);
  box(ctx, ...s(0.12), h * 0.4, st, h * 0.12);
  box(ctx, ...s(0.26), h * 0.08, st, h * 0.52);
  box(ctx, ...s(0.2), h * 0.18, faceCols(lit() ? mat('shoji') : M('stoneJoint')), h * 0.6);
  const zr = h * 0.78;
  inkPoly(ctx, P([[gx - 0.22, gy - 0.22, zr], [gx + 0.22, gy - 0.22, zr], [gx + 0.22, gy + 0.22, zr], [gx, gy, h], [gx - 0.22, gy + 0.22, zr]]), M('cutStone'), M('stoneJoint'));
  inkPoly(ctx, P([[gx - 0.22, gy + 0.22, zr], [gx + 0.22, gy + 0.22, zr], [gx, gy, h]]), faceCols(M('cutStone')).left, M('stoneJoint'));
  inkPoly(ctx, P([[gx + 0.22, gy - 0.22, zr], [gx + 0.22, gy + 0.22, zr], [gx, gy, h]]), faceCols(M('cutStone')).right, M('stoneJoint'));
  if (lit()) { const [px, py] = iso(gx, gy, h * 0.69); glow(ctx, px, py, 16, alpha(mat('lampLight'), 0.5 * darkness())); }
}
/** A standing street lantern-sign (andon) at (gx, gy): a paper box on a post, glyph (a mark, in colour ink) on its face. */
function andon(ctx, gx, gy, { glyph = '', ink = '#3a2b20' } = {}) {
  const on = lit();
  ctx.beginPath(); seg(ctx, [gx, gy, 0], [gx, gy, 6]); stroke(ctx, M('darkwood'), 1.6);
  box(ctx, gx - 0.11, gy - 0.11, 0.22, 0.22, 14, faceCols(on ? '#fff1c8' : M('paper')), 6);
  box(ctx, gx - 0.14, gy - 0.14, 0.28, 0.28, 1.6, faceCols(M('darkwood')), 20);
  const [px, py] = iso(gx - 0.02, gy + 0.11, 13);
  if (glyph) {
    ctx.fillStyle = on ? ink : dim(ink);
    ctx.font = '800 8px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, px - 1, py);
  }
  if (on) glow(ctx, px, py, 20, alpha(mat('lampLight'), 0.45 * darkness()));
}

// ---------- what's going up ----------

/** The bare timber frame of what's going up over [x0, y0, x1, y1]: posts at its corners and middles, k of the way up h. */
function frame(ctx, [x0, y0, x1, y1], z, h, k) {
  const zz = z + h * k;
  const [xm, ym] = [(x0 + x1) / 2, (y0 + y1) / 2];
  ctx.beginPath();
  for (const [px, py] of [[x0, y0], [xm, y0], [x1, y0], [x0, ym], [x0, y1], [xm, y1], [x1, y1], [x1, ym]]) seg(ctx, [px, py, z], [px, py, zz]);
  if (k > 0.8) for (const [a, b] of [[[x0, y0], [x1, y0]], [[x0, y0], [x0, y1]], [[x0, y1], [x1, y1]], [[x1, y0], [x1, y1]]]) seg(ctx, [...a, zz], [...b, zz]);
  stroke(ctx, M('newTimber'), 1.4);
}
/** Bamboo scaffolding round [x0, y0, x1, y1] from z0 to z1, lashed in lifts, a workman on it (t: the time, seed: his). */
function scaffold(ctx, [x0, y0, x1, y1], z0, z1, t = 0, seed = 0) {
  const m = 0.1;
  const [a0, b0, a1, b1] = [x0 - m, y0 - m, x1 + m, y1 + m];
  ctx.beginPath();
  for (const u of [a0, (a0 + a1) / 2, a1]) seg(ctx, [u, b1, z0], [u, b1, z1 + 4]);
  for (const v of [b0, (b0 + b1) / 2]) seg(ctx, [a1, v, z0], [a1, v, z1 + 4]);
  for (let z = z0 + 5; z <= z1 + 1; z += 6) { seg(ctx, [a0, b1, z], [a1, b1, z]); seg(ctx, [a1, b0, z], [a1, b1, z]); }
  seg(ctx, [a0, b1, z0], [a1, b1, z1]);
  stroke(ctx, M('bamboo'), 1);
  const f = 0.5 + 0.4 * Math.sin(t * 0.6 + seed);
  const [wx, wy] = iso(a0 + (a1 - a0) * f, b1 + 0.02, z1 - 1);
  ctx.fillStyle = M('cloth');
  ctx.fillRect(wx - 1.3, wy - 5, 2.6, 5);
  ellipse(ctx, wx, wy - 6.3, 1.4, 1.4, dim('#e2b58e'));
  const hm = Math.sin(t * 8 + seed) > 0 ? -2 : 0;
  ctx.fillStyle = M('darkwood');
  ctx.fillRect(wx + 1.2, wy - 6 + hm, 2.4, 1.2);
}

// ---------- finials ----------

/** A sōrin: a pagoda's spire, a pole with its nine rings and a jewel on top, h high from (gx, gy, z). Its top's screen point. */
function sorin(ctx, gx, gy, z, h = 22) {
  const [bx, by] = iso(gx, gy, z);
  ctx.fillStyle = M('goldTrim', 0.9);
  ctx.fillRect(bx - 0.8, by - h, 1.6, h);
  for (let i = 0; i < 9; i++) ellipse(ctx, bx, by - 5 - (i * (h - 9)) / 9, 2.6 - i * 0.12, 0.9, M('gold', 0.9));
  ellipse(ctx, bx, by - h - 1.5, 1.6, 2, M('gold', 0.9));
  return [bx, by - h - 2];
}

// ---------- cloth ----------

/** A noren (shop curtain) in col hanging over a door on the +y face (y), from u0 to u1, its top at ztop, h long: slit in three. */
function noren(ctx, y, u0, u1, ztop, h, col = mat('cloth')) {
  const c = dim(col);
  for (let i = 0; i < 3; i++) {
    const a = u0 + ((u1 - u0) * i) / 3 + 0.012;
    const b = u0 + ((u1 - u0) * (i + 1)) / 3 - 0.012;
    inkPoly(ctx, P([[a, y + 0.02, ztop], [b, y + 0.02, ztop], [b, y + 0.02, ztop - h], [a, y + 0.02, ztop - h]]), c);
  }
  ctx.beginPath(); seg(ctx, [u0 - 0.04, y + 0.03, ztop], [u1 + 0.04, y + 0.03, ztop]); stroke(ctx, M('darkwood'), 1.4);
}
/**
 * A nobori (a tall banner on its pole, hung from an L of crossbar) standing at (gx, gy), h high: its cloth in col, a mon
 * (a ring) dyed near its top, stirring a little in the wind (t).
 */
function nobori(ctx, gx, gy, h = 46, col = mat('cloth'), t = 0, seed = 0) {
  const [bx, by] = iso(gx, gy, 0);
  ctx.fillStyle = M('pole');
  ctx.fillRect(bx - 0.8, by - h, 1.6, h);
  const top = by - h + 2;
  const w = 7;
  const sway = Math.sin(t * 1.4 + seed) * 0.8;
  ctx.fillRect(bx, top, w + 1, 1.2); // (its crossbar)
  poly(ctx, [[bx + 0.8, top + 1], [bx + w + 0.8, top + 1], [bx + w + 0.8 + sway, top + h * 0.62], [bx + 0.8 + sway * 0.6, top + h * 0.66]], dim(col));
  ctx.beginPath();
  ctx.moveTo(bx + 0.8, top + 1); ctx.lineTo(bx + w + 0.8, top + 1); ctx.lineTo(bx + w + 0.8 + sway, top + h * 0.62); ctx.lineTo(bx + 0.8 + sway * 0.6, top + h * 0.66); ctx.closePath();
  stroke(ctx, dim(col), 0.8);
  ctx.beginPath();
  ctx.arc(bx + w / 2 + 0.8 + sway * 0.1, top + 7, 2.3, 0, Math.PI * 2);
  ctx.strokeStyle = M('clothMark');
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

export { MATERIALS, setMaterials, mat, roof, skirt, sorin, walls, namakoSkirt, lattice, latticeX, base, chochin, stoneLantern, andon, frame, scaffold, noren, nobori };
