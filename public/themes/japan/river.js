// Japan's river (docs/specs/japan-theme.md §5.4): its bridges and boats, over City's river (Town flow's course, where
// its streets cross, the boats' comings and goings). The waterfall at the rim is kept.
//   Edo: timber bridges on piles, their railings rising to the middle, a giboshi (an onion-topped cap) on each end
//     post; poled cargo barges with bales or casks, and in the evening a roofed yanebune, its lanterns lit.
//   Sengoku: plain plank bridges on piles, a low rail; poled flat boats with rice bales, and a ferry with its passengers.
//   Meiji: stone double-arch bridges (after Nihonbashi, 1911, and megane-bashi) with cast-iron gas-lamp posts; small
//     paddle/screw river steamers (the one-sen Sumida steamers), poled cargo barges, and evening yanebune (M41).
import { iso, hash2, ellipse, poly, glow, alpha, faceCols } from '../../draw.js';
import { box } from '../../fieldguide/ink.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, chochin } from '../../fieldguide/japan.js';
import { person } from './people.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../../townflow/boats.js';
import { hourNow } from '../../townflow/light.js';

const night = () => darkness() > 0.3;
const HUMP = 5; // (how far a railing rises to the bridge's middle)

/** Stone parapet and gas-lamp posts along a Meiji stone double-arch bridge (M41). */
function meijiParapet(ctx, { xa, xb }, y) {
  const stone = faceCols(dim(mat('cutStone')));
  // solid cut-stone balustrade wall with coping
  poly(ctx, [iso(xa, y, 0), iso(xb, y, 0), iso(xb, y, 5.5), iso(xa, y, 5.5)], stone.left);
  ctx.strokeStyle = dim(mat('stoneJoint'));
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(...iso(xa, y, 5.5)); ctx.lineTo(...iso(xb, y, 5.5));
  for (let x = xa + 0.35; x < xb - 0.1; x += 0.35) { ctx.moveTo(...iso(x, y, 1)); ctx.lineTo(...iso(x, y, 5.5)); }
  ctx.stroke();
  // carved granite piers at ends and centre, with cast-iron gas lamps on top
  const xm = (xa + xb) / 2;
  for (const x of [xa + 0.06, xm, xb - 0.06]) {
    box(ctx, x - 0.08, y - 0.08, 0.16, 0.16, 7.5, stone, 0);
  }
  const [lx, ly] = iso(xm, y, 7.5);
  ctx.strokeStyle = dim(mat('iron'));
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 13);
  ctx.moveTo(lx - 2.4, ly - 10); ctx.lineTo(lx + 2.4, ly - 10);
  ctx.stroke();
  const on = night();
  poly(ctx, [[lx - 2.2, ly - 13], [lx + 2.2, ly - 13], [lx + 1.6, ly - 17], [lx - 1.6, ly - 17]], on ? mat('lampLight') : dim(mat('glass')));
  poly(ctx, [[lx - 2.8, ly - 17], [lx, ly - 19.5], [lx + 2.8, ly - 17]], dim(mat('iron')));
  if (on) glow(ctx, lx, ly - 15, 20, alpha(mat('lampLight'), 0.5 * darkness()));
}

/** A railing along the bridge's side at row y, from xa to xb: posts, a rail rising to the middle; giboshi on its end posts (Edo). */
function railing(ctx, B, y, era) {
  if (era === 'meiji') return meijiParapet(ctx, B, y);
  const { xa, xb } = B;
  const edo = era === 'edo';
  const zAt = (x) => (edo ? 6 + HUMP * Math.sin(((x - xa) / (xb - xa)) * Math.PI) : 4);
  ctx.strokeStyle = dim(mat(edo ? 'timber' : 'board'));
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = xa; x <= xb + 1e-6; x += (xb - xa) / 6) { ctx.moveTo(...iso(x, y, 0)); ctx.lineTo(...iso(x, y, zAt(x))); }
  for (let x = xa; x <= xb + 1e-6; x += (xb - xa) / 24) ctx[x === xa ? 'moveTo' : 'lineTo'](...iso(x, y, zAt(x)));
  ctx.stroke();
  if (edo) for (const x of [xa, xb]) { const [px, py] = iso(x, y, zAt(x) + 1.5); ellipse(ctx, px, py, 1.8, 2, dim(mat('goldTrim'))); poly(ctx, [[px - 1, py - 1.5], [px, py - 4], [px + 1, py - 1.5]], dim(mat('goldTrim'))); }
}
/** The deck: planks over the water (Edo/Sengoku), or Meiji's stone double-arch spandrel & macadam/brick-edged deck. */
function deck(era) {
  return (ctx, B) => {
    const { xa, xb, y0, y1 } = B;
    if (era === 'meiji') {
      const xm = (xa + xb) / 2;
      // stone double-arch spandrel face toward +y, with two dark arched openings over the water
      poly(ctx, [iso(xa, y1, -9), iso(xb, y1, -9), iso(xb, y1, 0), iso(xa, y1, 0)], dim(mat('cutStone'), 0.88));
      for (const [a, b] of [[xa + 0.16, xm - 0.08], [xm + 0.08, xb - 0.16]]) {
        const pts = [];
        for (let i = 0; i <= 10; i++) {
          const k = i / 10;
          pts.push(iso(a + (b - a) * k, y1, -9 + Math.sin(k * Math.PI) * 6.8));
        }
        poly(ctx, pts, dim('#23323d'));
        ctx.strokeStyle = dim(mat('mortar'));
        ctx.lineWidth = 1;
        ctx.beginPath();
        pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](px, py));
        ctx.stroke();
      }
      // central cutwater pier
      box(ctx, xm - 0.09, y1 - 0.06, 0.18, 0.14, 9, faceCols(dim(mat('cutStone'))), -9);
      // macadam roadway deck with brick pavements along both sides
      poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], dim('#8c8982'));
      for (const [ya, yb] of [[y0, y0 + 0.22], [y1 - 0.22, y1]]) {
        poly(ctx, [iso(xa, ya), iso(xb, ya), iso(xb, yb), iso(xa, yb)], dim(mat('brick'), 0.92));
      }
      return;
    }
    ctx.fillStyle = dim(mat('darkwood'));
    for (let x = xa + 0.3; x < xb; x += 0.7) for (const y of [y0 + 0.15, y1 - 0.15]) { const [px, py] = iso(x, y, -10); ctx.fillRect(px - 1, py - 10, 2, 10); } // (its piles)
    poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], dim(mat(era === 'edo' ? 'timber' : 'board')));
    ctx.strokeStyle = dim(mat('darkwood'));
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = xa + 0.12; x < xb; x += 0.12) { ctx.moveTo(...iso(x, y0)); ctx.lineTo(...iso(x, y1)); } // (its planks, across)
    ctx.stroke();
  };
}

/** A small Meiji river steamer (one-sen Sumida paddle/screw steamer), puffing steam (M41). */
function riverSteamer(ctx, bt, P, t) {
  const { cx, cy, ux, uy } = P;
  const [vx, vy] = [-uy, ux];
  const pt = (u, v, z = 0) => iso(cx + ux * u + vx * v, cy + uy * u + vy * v, z - 3);
  const L = 0.56, W = 0.19;
  const hull = [pt(-L, -W * 0.85), pt(L * 0.72, -W), pt(L, 0), pt(L * 0.72, W), pt(-L, W * 0.85)];
  poly(ctx, hull.map(([x, y]) => [x, y + 2.5]), dim('#1f252c'));
  poly(ctx, hull, dim('#323a44'));
  // cream wooden passenger cabin with windows (lit at night)
  const cab = [pt(-0.32, -0.13, 2), pt(0.24, -0.13, 2), pt(0.24, 0.13, 2), pt(-0.32, 0.13, 2)];
  const cabTop = [pt(-0.34, -0.14, 8.5), pt(0.26, -0.14, 8.5), pt(0.26, 0.14, 8.5), pt(-0.34, 0.14, 8.5)];
  poly(ctx, [cab[3], cab[2], cabTop[2], cabTop[3]], dim(mat('stucco'), 0.92));
  poly(ctx, [cab[1], cab[2], cabTop[2], cabTop[1]], dim(mat('stucco'), 0.82));
  poly(ctx, cabTop, dim('#707882'));
  const winCol = night() ? '#ffd98a' : dim('#476278');
  for (const u of [-0.22, -0.05, 0.12]) {
    const [wx, wy] = pt(u, 0.135, 5.5);
    ellipse(ctx, wx, wy, 2, 1.8, winCol);
  }
  // side paddle-wheel box & white wake foam
  const [px, py] = pt(-0.04, 0.18, 2.5);
  ellipse(ctx, px, py, 4.5, 2.8, dim(mat('brick')));
  const [wkx, wky] = pt(-L - 0.08, 0, 0.5);
  ellipse(ctx, wkx, wky, 4.2, 2, 'rgba(235,244,248,0.55)');
  // tall thin black funnel with red band & puffing white steam
  const [fx, fy] = pt(0.06, 0, 8.5);
  ctx.fillStyle = dim('#1e2228');
  ctx.fillRect(fx - 1.5, fy - 12, 3, 12);
  ctx.fillStyle = dim('#c4382c');
  ctx.fillRect(fx - 1.5, fy - 9, 3, 2.2);
  for (let i = 0; i < 3; i++) {
    const r = (t * 0.9 + bt.n * 0.23 + i / 3) % 1;
    ellipse(ctx, fx - ux * r * 9, fy - 13 - r * 11, 2 + r * 3.6, 1.5 + r * 2.4, `rgba(238,240,242,${0.55 * (1 - r)})`);
  }
  if (night()) glow(ctx, ...pt(0.32, 0, 6), 14, alpha(mat('lampLight'), 0.45 * darkness()));
}

/** A boat at P ({ cx, cy, ux, uy }: where, which way), n its number: a steamer (Meiji), barge, yanebune, flat boat or ferry. */
function boat(ctx, bt, P, era, evening, t = 0) {
  const kind = hash2(bt.n, 41);
  if (era === 'meiji' && !(evening && kind < 0.3) && kind < 0.68) {
    return riverSteamer(ctx, bt, P, t);
  }
  const { cx, cy, ux, uy } = P;
  const [vx, vy] = [-uy, ux];
  const pt = (u, v, z = 0) => iso(cx + ux * u + vx * v, cy + uy * u + vy * v, z - 3);
  const L = 0.5;
  const W = 0.17;
  const hull = [pt(-L, -W), pt(L * 0.8, -W), pt(L, 0), pt(L * 0.8, W), pt(-L, W)];
  poly(ctx, hull.map(([x, y]) => [x, y + 2]), dim(mat('darkwood')));
  poly(ctx, hull, dim(mat(era === 'sengoku' ? 'board' : 'timber')));
  const yane = (era === 'edo' || era === 'meiji') && evening && kind < (era === 'meiji' ? 0.3 : 0.45);
  if (yane) { // (a yanebune: a roof on posts, its lanterns lit — kept in Meiji evenings too)
    for (const [u, v] of [[-0.35, -0.13], [0.3, -0.13], [-0.35, 0.13], [0.3, 0.13]]) { const [a, b] = pt(u, v); const [c, d] = pt(u, v, 9); ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
    poly(ctx, [pt(-0.42, -0.18, 9), pt(0.37, -0.18, 9), pt(0.37, 0.18, 9), pt(-0.42, 0.18, 9)], dim(mat('tile')));
    for (const u of [-0.3, 0.2]) { const [lx, ly] = pt(u, 0.18, 7); chochin(ctx, lx, ly, { col: mat('lanternRed'), on: true, k: 0.4 }); }
  } else if (era === 'sengoku' && kind < 0.3) { // (a ferry: passengers stood in it)
    for (const u of [-0.25, 0, 0.25]) { const [fx, fy] = pt(u, 0); person(ctx, fx, fy, { who: `ferry:${bt.n}:${u}`, kit: { top: '#5a4636' }, height: 9, renderer: 'flat' }); }
  } else { // (its cargo: bales, crates or casks)
    const casks = era === 'edo' ? kind > 0.75 : era === 'meiji' && kind > 0.78;
    for (const u of [-0.25, 0, 0.25]) {
      const [bx, by] = pt(u, 0, 2);
      if (casks) ellipse(ctx, bx, by - 2, 2.6, 3, dim('#b98f5a'));
      else poly(ctx, [[bx - 3, by], [bx + 3, by], [bx + 3, by - 4], [bx - 3, by - 4]], dim('#d8c48a'));
    }
  }
  const [sx, sy] = pt(-L + 0.08, 0); // (the boatman at its stern, poling)
  person(ctx, sx, sy, { who: `boatman:${bt.n}`, kit: { top: era === 'sengoku' ? '#5a4636' : '#2e4a7a' }, height: 10, pose: 'stand', renderer: 'flat' });
  ctx.strokeStyle = dim(mat('bamboo')); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(sx + 2, sy - 8); ctx.lineTo(sx - 4, sy + 6); ctx.stroke();
  if (night() && !yane) glow(ctx, ...pt(L * 0.6, 0, 4), 8, alpha(mat('lampLight'), 0.4 * darkness()));
}
/** The boats on to time t, each drawn as the era's, those on the screen, back to front (fading in at the back edge). */
function boats(era) {
  const dress = (bt) => bt; // (an era's boat's look is by its number, as it's drawn)
  return (ctx, t, b, busy, v, inView) => {
    advanceBoats(t, b, busy, dress); // (Town flow moves them on)
    const h = hourNow();
    const evening = h >= 17 || h < 2;
    const turnAt = b.maxY - SHORT;
    const list = BOATS.list.map((bt) => [bt, placeOf(bt, turnAt)]).filter(([, P]) => inView(v, P.cx, P.cy)).sort((p, q) => p[1].cx + p[1].cy - (q[1].cx + q[1].cy));
    for (const [bt, P] of list) {
      const fade = Math.max(0, Math.min(1, (P.cy - b.minY) / 1.2));
      if (fade <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= fade;
      boat(ctx, bt, P, era, evening, t);
      ctx.restore();
    }
  };
}

/** Gas-lamp reflections shimmering in the river below Meiji's stone bridges after dark. */
function meijiGlints(ctx, t, list) {
  if (!night()) return;
  for (const B of list) {
    const [lx, ly] = iso((B.xa + B.xb) / 2, B.y1 + 0.15, -6);
    glow(ctx, lx, ly + 8, 9, alpha(mat('lampLight'), 0.35 * darkness()), 1.8);
  }
}

/** The era's river style for City's bridges (useBridges). */
function eraRiver(era) {
  return {
    glints: era === 'meiji' ? meijiGlints : () => {},
    boats: boats(era),
    deck: deck(era),
    far: (ctx, B) => railing(ctx, B, B.y0, era),
    near: (ctx, B) => railing(ctx, B, B.y1, era),
  };
}

export { eraRiver };
