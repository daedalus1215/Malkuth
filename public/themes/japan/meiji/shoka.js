// Meiji's agent (docs/grills/asia-meiji.md M4–M15): a shophouse (shōka) that modernises as it grows on Edo's exact
// 7-step token table, so switching Edo ↔ Meiji is a time-lapse of the same house:
//   1. one bay: a timber machiya with a red-brick party wall;
//   2. two bays: a red-brick street front with an arcade (colonnade);
//   3. an upper floor with an iron-railed veranda;
//   4. three bays;
//   5. a red-brick warehouse behind (in place of Edo's plaster kura);
//   6. a corner tower with a verdigris cupola;
//   7. a second brick warehouse.
// Its trade shows by its bunmei kaika wares (raw silk, tea, Western goods, anpan bakery, photographer's studio skylight);
// its shop front keeps a dark noren under a striped canvas awning in one of 8 aniline colours; a hanging signboard on a
// wrought-iron bracket carries its harness glyph; and a gas lamp on an iron bracket off the highest roof is its state
// beacon. While working, bamboo scaffolding with brick hods rises on the next part, and a chimney-pot crown curls coal
// smoke. On a ward fed by the electric grid, electric bulbs brighten its windows after dark.
import { iso, rr, ellipse, poly, glow, alpha, faceCols, quadOnY, quadOnX } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, lattice, scaffold, noren } from '../../../fieldguide/japan.js';
import { stepOf } from '../../../townflow/ladder.js';
import { FOOT } from '../../city/js/sites.js';
import { STATE } from '../../city/js/palette.js';

const LADDER = { steps: [0, 15e3, 40e3, 70e3, 110e3, 170e3, 280e3] };
const STEPS = [
  'one bay, brick party wall',
  'two bays, brick arcade',
  'two bays, upper floor and veranda',
  'three bays, upper floor and veranda',
  'a brick warehouse behind',
  'a corner tower with cupola',
  'a second brick warehouse',
];
const BUSY = new Set(['thinking', 'tool', 'responding']);
const LIT = new Set(['thinking', 'tool', 'responding', 'blocked', 'done', 'error']);
const P = (pts) => pts.map((p) => iso(...p));
const seg = (ctx, a, b) => { ctx.moveTo(...iso(...a)); ctx.lineTo(...iso(...b)); };
const lit = () => darkness() > 0.3;

// ---------- the crowns (M8, M15) ----------

function crownOn(ctx, crown, R1, R2, busy = false, t = 0) {
  const [cx, cy, z] = [(R1[0] + R2[0]) / 2, (R1[1] + R2[1]) / 2, R1[2]];
  switch (crown) {
    case 'shrine': { // (↔ rooftop Inari shrine)
      box(ctx, cx - 0.12, cy - 0.1, 0.24, 0.2, 5, faceCols(dim(mat('vermilion'))), z);
      const [px, py] = iso(cx, cy, z + 5);
      poly(ctx, [[px - 6, py + 2], [px, py - 4], [px + 6, py + 2]], dim(mat('tile')));
      return 10;
    }
    case 'ladder': { // (↔ fire-watch ladder and bell)
      ctx.beginPath();
      seg(ctx, [cx - 0.08, cy, z], [cx - 0.08, cy, z + 18]);
      seg(ctx, [cx + 0.08, cy, z], [cx + 0.08, cy, z + 18]);
      for (let k = 3; k < 18; k += 3) seg(ctx, [cx - 0.08, cy, z + k], [cx + 0.08, cy, z + k]);
      stroke(ctx, dim(mat('iron')), 0.9);
      box(ctx, cx - 0.16, cy - 0.16, 0.32, 0.32, 1.2, faceCols(dim(mat('iron'))), z + 18);
      const [px, py] = iso(cx, cy, z + 24);
      poly(ctx, [[px - 5, py + 2], [px, py - 2], [px + 5, py + 2]], dim(mat('tile')));
      ellipse(ctx, px, py + 4.5, 1.6, 1.8, dim(mat('brass')));
      return 26;
    }
    case 'cupola': { // (⇄ a small giyōfū roof cupola with verdigris dome)
      box(ctx, cx - 0.16, cy - 0.16, 0.32, 0.32, 7, faceCols(dim(mat('stucco'))), z);
      const [px, py] = iso(cx, cy, z + 7);
      ellipse(ctx, px, py - 2, 6, 4.5, dim(mat('copper')));
      poly(ctx, [[px - 5.5, py - 1.5], [px, py - 8], [px + 5.5, py - 1.5]], dim(mat('copper')));
      ctx.strokeStyle = dim(mat('brass')); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(px, py - 8); ctx.lineTo(px, py - 13); ctx.stroke();
      return 20;
    }
    case 'weathercock': { // (⇄ wrought-iron lightning rod and gilded weathercock)
      const [px, py] = iso(cx, cy, z);
      ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px, py); ctx.lineTo(px, py - 18);
      ctx.moveTo(px - 4, py - 10); ctx.lineTo(px + 4, py - 10);
      ctx.stroke();
      poly(ctx, [[px - 3.5, py - 14], [px + 2, py - 16.5], [px + 4, py - 14], [px + 1, py - 12.5]], dim(mat('brass')));
      return 20;
    }
    case 'chimney': { // (⇄ brick stove flue with terracotta chimney pots, curling coal smoke while working)
      box(ctx, cx - 0.14, cy - 0.12, 0.28, 0.24, 9, faceCols(dim(mat('brick'))), z - 1);
      box(ctx, cx - 0.16, cy - 0.14, 0.32, 0.28, 1.4, faceCols(dim(mat('mortar'))), z + 8);
      for (const u of [-0.06, 0.06]) {
        const [px, py] = iso(cx + u, cy, z + 9.4);
        rr(ctx, px - 1.4, py - 3.6, 2.8, 3.6, 0.7, dim('#b85d3b'));
      }
      if (busy) {
        const [sx, sy] = iso(cx, cy, z + 13);
        for (let i = 0; i < 3; i++) {
          const r = (t * 0.55 + i / 3) % 1;
          ellipse(ctx, sx + r * 7 + i * 0.8, sy - r * 18, 2.2 + r * 3.5, 1.6 + r * 2.4, `rgba(175,178,184,${0.46 * (1 - r)})`);
        }
      }
      return 14;
    }
    default: return 3;
  }
}

// ---------- its trade, by its bunmei kaika wares (M6) ----------

function wares(ctx, kind, x0, x1, y1, topRoof) {
  switch (kind) {
    case 'silk': { // (export bales of raw silk bound in red and indigo cords)
      box(ctx, x0 + 0.06, y1 + 0.06, 0.58, 0.22, 1.2, faceCols(dim('#8f6b46')));
      for (const [u, z] of [[0.09, 1.2], [0.35, 1.2], [0.22, 5]]) {
        box(ctx, x0 + u, y1 + 0.08, 0.23, 0.17, 3.8, faceCols(dim('#f2eee2')), z);
        const [bx, by] = iso(x0 + u + 0.11, y1 + 0.25, z + 2);
        ctx.strokeStyle = dim('#c4302b'); ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(bx - 3, by - 1); ctx.lineTo(bx + 3, by + 1); ctx.stroke();
      }
      break;
    }
    case 'tea': { // (stencilled wooden export tea chests and green label)
      for (const [u, z] of [[0.08, 0], [0.36, 0], [0.22, 4.5]]) {
        box(ctx, x0 + u, y1 + 0.07, 0.25, 0.2, 4.5, faceCols(dim('#b58954')), z);
        quadOnY(ctx, y1 + 0.271, x0 + u + 0.05, x0 + u + 0.2, z + 1.2, z + 3.4, dim('#3d7a47'));
      }
      break;
    }
    case 'yohin': { // (Western goods: open bat-wing umbrella, bowler hat on stand, brass lamp)
      const [ux, uy] = iso(x0 + 0.2, y1 + 0.18, 0);
      ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(ux - 0.6, uy - 13, 1.2, 13);
      poly(ctx, [[ux - 8, uy - 10], [ux, uy - 15], [ux + 8, uy - 10]], dim('#6e2236'));
      const [hx, hy] = iso(x0 + 0.48, y1 + 0.16, 4);
      ellipse(ctx, hx, hy, 3.6, 1.4, dim('#22242a'));
      ellipse(ctx, hx, hy - 1.6, 2.4, 2, dim('#2c2f36'));
      const [lx, ly] = iso(x1 - 0.18, y1 + 0.16, 3);
      ellipse(ctx, lx, ly, 1.8, 2.4, dim('#d4a63e'));
      ellipse(ctx, lx, ly - 2.6, 1.5, 2, dim('#f5e6b8'));
      break;
    }
    case 'bakery': { // (Kimuraya anpan bakery: glass-topped showcase of golden round anpan loaves)
      box(ctx, x0 + 0.08, y1 + 0.07, 0.56, 0.2, 4.5, faceCols(dim('#7a5230')));
      box(ctx, x0 + 0.09, y1 + 0.08, 0.54, 0.18, 3, faceCols(dim('#bcd6e6')), 4.5);
      for (const u of [0.17, 0.31, 0.45]) {
        const [ax, ay] = iso(x0 + u, y1 + 0.17, 5.4);
        ellipse(ctx, ax, ay, 2.3, 1.6, dim('#c98236'));
        ellipse(ctx, ax, ay - 0.6, 0.7, 0.5, dim('#4a2c1d'));
      }
      break;
    }
    default: { // ('photo': photographer's studio glass skylight in the roof + tripod camera out front)
      if (topRoof) {
        const [a0, , a1, b1, ze] = topRoof.eave;
        const u0 = a0 + (a1 - a0) * 0.24, u1 = a0 + (a1 - a0) * 0.74;
        const ry = topRoof.R1[1], zr = topRoof.zr;
        const f0 = 0.2, f1 = 0.78;
        const yA = b1 - f0 * (b1 - ry), yB = b1 - f1 * (b1 - ry);
        const zA = ze + f0 * (zr - ze) + 0.4, zB = ze + f1 * (zr - ze) + 0.4;
        const pane = lit() ? dim('#ffe8a6') : dim('#9ec9e2');
        inkPoly(ctx, P([[u0, yA, zA], [u1, yA, zA], [u1, yB, zB], [u0, yB, zB]]), pane, dim(mat('iron')));
        ctx.beginPath();
        for (let k = 1; k < 3; k++) {
          const u = u0 + ((u1 - u0) * k) / 3;
          seg(ctx, [u, yA, zA], [u, yB, zB]);
        }
        stroke(ctx, dim(mat('iron')), 0.6);
      }
      const [cx, cy] = iso(x0 + 0.24, y1 + 0.18, 0);
      ctx.strokeStyle = dim(mat('timber')); ctx.lineWidth = 0.9;
      ctx.beginPath();
      for (const dx of [-3, 0, 3]) { ctx.moveTo(cx + dx, cy); ctx.lineTo(cx, cy - 8); }
      ctx.stroke();
      box(ctx, x0 + 0.18, y1 + 0.12, 0.14, 0.14, 3.2, faceCols(dim('#3a2a20')), 8);
      break;
    }
  }
}

// ---------- brick warehouse, corner tower, awning, signboard & gas beacon ----------

function brickWarehouse(ctx, [x0, y0, x1, y1], n, asleep, power) {
  const h = 16 * n;
  walls(ctx, x0, y0, x1 - x0, y1 - y0, 0, h, 'brick', { posts: false });
  // white stone quoins and band course
  ctx.beginPath();
  seg(ctx, [x0, y1, h * 0.52], [x1, y1, h * 0.52]);
  seg(ctx, [x1, y0, h * 0.52], [x1, y1, h * 0.52]);
  stroke(ctx, dim(mat('mortar')), 0.9);
  for (let z = 2; z < h - 2; z += 4) {
    quadOnY(ctx, y1 + 0.004, x0, x0 + 0.06, z, z + 2, dim(mat('mortar')));
    quadOnY(ctx, y1 + 0.004, x1 - 0.06, x1, z, z + 2, dim(mat('mortar')));
    quadOnX(ctx, x1 + 0.004, y1 - 0.06, y1, z, z + 2, dim(mat('mortar')));
  }
  const zw = h - 10;
  const winCol = lit() && !asleep ? (power ? '#fff7dc' : mat('shoji')) : dim(mat('iron'));
  quadOnX(ctx, x1 + 0.005, y0 + 0.22, y0 + 0.46, zw, zw + 6, winCol);
  quadOnY(ctx, y1 + 0.005, x0 + 0.24, x0 + 0.48, zw, zw + 6, winCol);
  return roof(ctx, [x0, y0, x1, y1], h, 8, 0.12, 'tile');
}

/** Striped aniline canvas awning projecting over the shopfront (M9–M10). */
function stripedAwning(ctx, y1, u0, u1, zTop, band) {
  const n = Math.max(4, Math.round((u1 - u0) * 9));
  const cream = dim('#f5efe0');
  const col = dim(band);
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n;
    const b = u0 + ((u1 - u0) * (i + 1)) / n;
    poly(ctx, P([[a, y1 + 0.01, zTop], [b, y1 + 0.01, zTop], [b, y1 + 0.2, zTop - 3.4], [a, y1 + 0.2, zTop - 3.4]]), i % 2 ? cream : col);
  }
  ctx.beginPath();
  seg(ctx, [u0, y1 + 0.2, zTop - 3.4], [u1, y1 + 0.2, zTop - 3.4]);
  stroke(ctx, col, 0.8);
}

/** Hanging signboard on a wrought-iron bracket over the shopfront (M11). */
function bracketSign(ctx, gx, gy, z, { glyph = '', ink = '#3a2b20' } = {}) {
  const [px, py] = iso(gx, gy, z);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px - 10, py);
  ctx.moveTo(px, py - 3);
  ctx.quadraticCurveTo(px - 5, py - 3, px - 8, py);
  ctx.stroke();
  rr(ctx, px - 10, py + 1.2, 9.5, 9.5, 1.2, dim('#f6f0e0'));
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 0.8;
  ctx.strokeRect(px - 9.6, py + 1.6, 8.7, 8.7);
  if (glyph) {
    ctx.fillStyle = lit() ? ink : dim(ink);
    ctx.font = '800 7.5px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, px - 5.2, py + 6.2);
  }
}

/** Gas lamp on a wrought-iron bracket off the highest roof (M12). */
function gasBeacon(ctx, px, py, vs, t, seed) {
  const blink = vs === 'blocked' ? Math.sin(t * 10 + seed) > 0 : true;
  const on = LIT.has(vs) && blink;
  const pulse = vs === 'done' ? 0.6 + 0.4 * Math.sin(t * 2.5 + seed) : BUSY.has(vs) ? 0.78 + 0.22 * Math.sin(t * 5 + seed) : 1;
  const col = on ? STATE[vs].color : dim(mat('glass'));
  // wrought-iron bracket up and out
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px, py - 12);
  ctx.lineTo(px + 5, py - 12);
  ctx.moveTo(px, py - 8);
  ctx.lineTo(px + 3.5, py - 12);
  ctx.stroke();
  const [lx, ly] = [px + 5, py - 11];
  // hexagonal gas lantern glass & iron cap
  poly(ctx, [[lx - 3.4, ly - 2], [lx + 3.4, ly - 2], [lx + 2.4, ly + 4], [lx - 2.4, ly + 4]], col);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(lx - 3.4, ly - 2); ctx.lineTo(lx + 3.4, ly - 2); ctx.lineTo(lx + 2.4, ly + 4); ctx.lineTo(lx - 2.4, ly + 4); ctx.closePath();
  ctx.stroke();
  poly(ctx, [[lx - 4.2, ly - 2], [lx, ly - 5.2], [lx + 4.2, ly - 2]], dim(mat('iron')));
  if (on) glow(ctx, lx, ly + 1, 16, alpha(STATE[vs].color, 0.58 * pulse));
  return ly - 5;
}

/** Bamboo scaffolding with brick hods climbing up (M13). */
function brickScaffold(ctx, rect, z0, z1, t, seed) {
  scaffold(ctx, rect, z0, z1, t, seed);
  const [x0, , x1, y1] = rect;
  const lift = 0.25 + 0.65 * (((t * 0.35 + seed * 0.13) % 1 + 1) % 1);
  const hz = z0 + (z1 - z0) * lift;
  box(ctx, (x0 + x1) / 2 - 0.1, y1 + 0.02, 0.2, 0.12, 2.6, faceCols(dim(mat('brick'))), hz);
  box(ctx, x0 + 0.06, y1 + 0.12, 0.22, 0.14, 2.4, faceCols(dim(mat('brick'))), 0);
}

const stepAt = (tokens) => stepOf(LADDER, tokens);
function heightAt(tokens) {
  const s = stepAt(tokens).n - 1;
  const shop = (s >= 2 ? 31 : 18) + (s >= 5 ? 19 : 7);
  return s >= 4 ? Math.max(shop, 32 + 8) : shop;
}

function drawShoka(ctx, x, y, o) {
  const {
    tokens = 0, kind = 'silk', crown = 'plain', vs = 'idle', t = 0,
    band = '#d12c38', harness = { glyph: '✳', shade: '#b4552e' }, seed = 1, power = false,
  } = o;
  const asleep = vs === 'asleep';
  const busy = BUSY.has(vs);
  const { n, next } = stepAt(tokens);
  const s = n - 1;
  const bays = s === 0 ? 1 : s <= 2 ? 2 : 3;
  const brickFront = s >= 1;
  const two = s >= 2;
  const hasTower = s >= 5;
  const w = 0.6 * bays;
  const winGlow = lit() && !asleep ? (power ? '#fff7dc' : mat('shoji')) : dim('#324250');

  let highest = null;
  // rear brick warehouses (steps 5 & 7, in Edo's exact kura slots)
  if (s >= 6) highest = brickWarehouse(ctx, [x + 0.05, y + 0.05, x + 0.75, y + 0.75], 2, asleep, power);
  if (s >= 4) {
    const r = brickWarehouse(ctx, [x + FOOT - 0.85, y + 0.05, x + FOOT - 0.05, y + 0.85], 2, asleep, power);
    if (!highest || r.zr > highest.zr) highest = r;
  }

  const [x0, y0, x1, y1] = [x + (FOOT - w), y + 0.95, x + FOOT, y + FOOT];
  if (!brickFront) {
    // Step 1: 1-bay timber machiya with a red-brick party wall on the left
    walls(ctx, x0, y0, w, y1 - y0, 0, 17, 'timber', { n: 2, post: 'darkwood' });
    box(ctx, x0 - 0.06, y0 - 0.02, 0.08, y1 - y0 + 0.06, 20, faceCols(dim(mat('brick'))), 0);
    box(ctx, x0 - 0.07, y0 - 0.03, 0.1, y1 - y0 + 0.08, 1.4, faceCols(dim(mat('mortar'))), 20);
    lattice(ctx, y1, x0 + 0.06, x0 + w * 0.44, 3, 13, !asleep);
    quadOnY(ctx, y1, x0 + w * 0.5, x1 - 0.05, 0, 13, lit() && !asleep ? winGlow : dim('#2b221b'));
    noren(ctx, y1, x0 + w * 0.5, x1 - 0.05, 12.5, 5, '#2b3f6b');
    stripedAwning(ctx, y1, x0 + 0.04, x1 - 0.03, 15.2, band);
  } else {
    // Steps 2–7: red-brick Ginza street front with colonnade arcade at street level
    walls(ctx, x0, y0, w, y1 - y0, 0, 18, 'brick', { posts: false });
    // recessed shop interior behind the brick arcade
    quadOnY(ctx, y1 - 0.01, x0 + 0.07, x1 - 0.07, 0, 14, lit() && !asleep ? winGlow : dim('#2c2420'));
    // shop noren in the right bay, behind the arcade arch
    const doorU0 = x1 - 0.52, doorU1 = x1 - 0.1;
    noren(ctx, y1 - 0.005, doorU0, doorU1, 11.5, 4.8, '#2b3f6b');
    // brick arcade piers & lintel arches along the street front
    for (let b = 0; b <= bays; b++) {
      const px = x0 + b * 0.6;
      const pw = b === 0 || b === bays ? 0.08 : 0.09;
      const u = b === bays ? px - pw : b === 0 ? px : px - pw / 2;
      box(ctx, u, y1 - 0.04, pw, 0.07, 15, faceCols(dim(mat('brick'))), 0);
      quadOnY(ctx, y1 + 0.032, u, u + pw, 10.5, 12, dim(mat('mortar'))); // springer stone
    }
    // arcade spandrel band and keystones
    box(ctx, x0, y1 - 0.04, w, 0.07, 3.5, faceCols(dim(mat('brick'))), 14.5);
    for (let b = 0; b < bays; b++) {
      const um = x0 + (b + 0.5) * 0.6;
      quadOnY(ctx, y1 + 0.033, um - 0.035, um + 0.035, 14.2, 16.8, dim(mat('mortar')));
    }
    // stone cornice above ground floor
    box(ctx, x0 - 0.02, y0 - 0.02, w + 0.04, y1 - y0 + 0.06, 1.4, faceCols(dim(mat('mortar'))), 18);
    stripedAwning(ctx, y1 + 0.03, x0 + 0.04, x1 - 0.04, 14.6, band);
  }

  let z = brickFront ? 19.4 : 17;
  let fp = [x0, y0, x1, y1];
  if (two) {
    // Steps 3–7: upper floor with white quoins, sash windows, and iron-railed veranda
    const ux0 = x0 + 0.03, uy0 = y0 + 0.03, uw = w - 0.06, ud = y1 - y0 - 0.2;
    walls(ctx, ux0, uy0, uw, ud, 19.4, 12, 'brick', { posts: false });
    // corner quoins
    for (let zz = 20; zz < 30; zz += 3.2) {
      quadOnY(ctx, uy0 + ud + 0.004, ux0, ux0 + 0.06, zz, zz + 1.6, dim(mat('mortar')));
      quadOnY(ctx, uy0 + ud + 0.004, ux0 + uw - 0.06, ux0 + uw, zz, zz + 1.6, dim(mat('mortar')));
      quadOnX(ctx, ux0 + uw + 0.004, uy0 + ud - 0.06, uy0 + ud, zz, zz + 1.6, dim(mat('mortar')));
    }
    for (let b = 0; b < bays; b++) {
      const wu0 = ux0 + 0.14 + b * 0.58, wu1 = wu0 + 0.28;
      quadOnY(ctx, uy0 + ud + 0.005, wu0, wu1, 21.5, 28.8, winGlow);
      quadOnY(ctx, uy0 + ud + 0.006, wu0 - 0.02, wu1 + 0.02, 28.8, 29.8, dim(mat('mortar')));
      if (lit() && !asleep && power) glow(ctx, ...iso((wu0 + wu1) / 2, uy0 + ud, 25), 14, alpha('#fff3c4', 0.35 * darkness()));
    }
    // iron-railed veranda along the street front at z = 19.4
    const vy = y1 + 0.05;
    poly(ctx, P([[x0, uy0 + ud, 19.4], [x1, uy0 + ud, 19.4], [x1, vy, 19.4], [x0, vy, 19.4]]), dim(mat('iron')));
    ctx.beginPath();
    seg(ctx, [x0, vy, 23.6], [x1, vy, 23.6]);
    seg(ctx, [x1, uy0 + ud, 23.6], [x1, vy, 23.6]);
    for (let u = x0; u <= x1 + 1e-4; u += 0.15) seg(ctx, [u, vy, 19.4], [u, vy, 23.6]);
    stroke(ctx, dim(mat('iron')), 0.85);
    z = 31.4;
    fp = [ux0, uy0, ux0 + uw, uy0 + ud];
  }

  const top = roof(ctx, fp, z, 7, 0.12, 'tile');
  if (!highest || top.zr > highest.zr) highest = top;

  let towerPeak = null;
  if (hasTower) {
    // Step 6: giyōfū corner tower with cupola rising on the front-right corner
    const [tx0, ty0, tx1, ty1] = [x1 - 0.56, y1 - 0.62, x1 - 0.02, y1 - 0.08];
    const tz0 = z - 2;
    walls(ctx, tx0, ty0, tx1 - tx0, ty1 - ty0, tz0, 12, 'stucco', { posts: false });
    box(ctx, tx0 - 0.02, ty0 - 0.02, tx1 - tx0 + 0.04, ty1 - ty0 + 0.04, 1.3, faceCols(dim(mat('mortar'))), tz0 + 12);
    quadOnY(ctx, ty1 + 0.005, tx0 + 0.14, tx1 - 0.14, tz0 + 3, tz0 + 9.5, winGlow);
    quadOnX(ctx, tx1 + 0.005, ty0 + 0.14, ty1 - 0.14, tz0 + 3, tz0 + 9.5, winGlow);
    const [cx, cy] = [(tx0 + tx1) / 2, (ty0 + ty1) / 2];
    const dz = tz0 + 13.3;
    const [dx, dy] = iso(cx, cy, dz);
    ellipse(ctx, dx, dy - 2, 10, 6.5, dim(mat('copper')));
    poly(ctx, [[dx - 9.5, dy - 1.5], [dx - 5, dy - 10], [dx, dy - 13], [dx + 5, dy - 10], [dx + 9.5, dy - 1.5]], dim(mat('copper')));
    ctx.strokeStyle = dim(mat('brass')); ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(dx, dy - 13); ctx.lineTo(dx, dy - 19); ctx.stroke();
    ellipse(ctx, dx, dy - 14, 1.6, 1.6, dim(mat('brass')));
    towerPeak = [cx, cy, dz + 14];
    highest = { zr: dz + 14, R1: towerPeak, R2: [tx1, ty1, tz0 + 13] };
  }

  const c = hasTower ? 4 : crownOn(ctx, crown, top.R1, top.R2, busy, t);
  wares(ctx, kind, x0, x1, y1, top);

  if (lit() && !asleep && power) {
    glow(ctx, ...iso((x0 + x1) / 2, y1 + 0.05, 8), 22, alpha('#fff3c4', 0.32 * darkness()));
  }

  // working sign: bamboo scaffolding with brick hods on the next bay or warehouse (M13)
  if (busy && bays < 3) {
    brickScaffold(ctx, [x0 - 0.58, y0, x0 - 0.02, y1], 0, (two ? 30 : 18) * Math.max(0.35, next), t, seed);
  } else if (busy && s < 6) {
    const rect = s >= 4 ? [x + 0.05, y + 0.05, x + 0.75, y + 0.75] : [x + FOOT - 0.85, y + 0.05, x + FOOT - 0.05, y + 0.85];
    brickScaffold(ctx, rect, 0, 16 * Math.max(1, next * 2), t, seed);
  }

  // hanging signboard on a wrought-iron bracket (M11)
  bracketSign(ctx, x0 + 0.02, y1 + 0.04, 15.5, { glyph: harness.glyph, ink: asleep ? '#8a8f99' : harness.shade });

  // gas lamp beacon on an iron bracket off the highest roof (M12)
  const pr = highest.R2;
  const [qx, qy] = iso(pr[0], pr[1], pr[2]);
  const ly = gasBeacon(ctx, qx, qy, vs, t, seed);
  const roofTop = towerPeak ? iso(...towerPeak)[1] - 6 : iso(top.R1[0], top.R1[1], top.zr + c)[1];
  return { top: Math.min(ly - 4, roofTop), step: STEPS[s], next };
}

export { LADDER, STEPS, drawShoka, heightAt, crownOn, wares };
