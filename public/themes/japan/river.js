// Japan's river (docs/specs/japan-theme.md §5.4): its bridges and boats, over City's river (Town flow's course, where
// its streets cross, the boats' comings and goings). The waterfall at the rim is kept.
//   Edo: timber bridges on piles, their railings rising to the middle, a giboshi (an onion-topped cap) on each end
//     post; poled cargo barges with bales or casks, and in the evening a roofed yanebune, its lanterns lit.
//   Sengoku: plain plank bridges on piles, a low rail; poled flat boats with rice bales, and a ferry with its passengers.
import { iso, hash2, ellipse, poly, glow, alpha } from '../../draw.js';
import { dim, darkness } from '../../fieldguide/dim.js';
import { mat, chochin } from '../../fieldguide/japan.js';
import { person } from './people.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../../townflow/boats.js';
import { hourNow } from '../../townflow/light.js';

const night = () => darkness() > 0.3;
const HUMP = 5; // (how far a railing rises to the bridge's middle)

/** A railing along the bridge's side at row y, from xa to xb: posts, a rail rising to the middle; giboshi on its end posts (Edo). */
function railing(ctx, { xa, xb }, y, era) {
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
/** The deck: planks over the water, the street's earth either end; its piles below it. */
function deck(era) {
  return (ctx, B) => {
    const { xa, xb, y0, y1 } = B;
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

/** A boat at P ({ cx, cy, ux, uy }: where, which way), n its number: a barge, a yanebune, a flat boat or a ferry. */
function boat(ctx, bt, P, era, evening) {
  const { cx, cy, ux, uy } = P;
  const [vx, vy] = [-uy, ux];
  const pt = (u, v, z = 0) => iso(cx + ux * u + vx * v, cy + uy * u + vy * v, z - 3);
  const L = 0.5;
  const W = 0.17;
  const hull = [pt(-L, -W), pt(L * 0.8, -W), pt(L, 0), pt(L * 0.8, W), pt(-L, W)];
  poly(ctx, hull.map(([x, y]) => [x, y + 2]), dim(mat('darkwood')));
  poly(ctx, hull, dim(mat(era === 'edo' ? 'timber' : 'board')));
  const kind = hash2(bt.n, 41);
  if (era === 'edo' && evening && kind < 0.45) { // (a yanebune: a roof on posts, its lanterns lit)
    for (const [u, v] of [[-0.35, -0.13], [0.3, -0.13], [-0.35, 0.13], [0.3, 0.13]]) { const [a, b] = pt(u, v); const [c, d] = pt(u, v, 9); ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
    poly(ctx, [pt(-0.42, -0.18, 9), pt(0.37, -0.18, 9), pt(0.37, 0.18, 9), pt(-0.42, 0.18, 9)], dim(mat('tile')));
    for (const u of [-0.3, 0.2]) { const [lx, ly] = pt(u, 0.18, 7); chochin(ctx, lx, ly, { col: mat('lanternRed'), on: true, k: 0.4 }); }
  } else if (era === 'sengoku' && kind < 0.3) { // (a ferry: passengers stood in it)
    for (const u of [-0.25, 0, 0.25]) { const [fx, fy] = pt(u, 0); person(ctx, fx, fy, { who: `ferry:${bt.n}:${u}`, kit: { top: '#5a4636' }, height: 9, renderer: 'flat' }); }
  } else { // (its cargo: bales, or casks)
    const casks = era === 'edo' && kind > 0.75;
    for (const u of [-0.25, 0, 0.25]) {
      const [bx, by] = pt(u, 0, 2);
      if (casks) ellipse(ctx, bx, by - 2, 2.6, 3, dim('#b98f5a'));
      else poly(ctx, [[bx - 3, by], [bx + 3, by], [bx + 3, by - 4], [bx - 3, by - 4]], dim('#d8c48a'));
    }
  }
  const [sx, sy] = pt(-L + 0.08, 0); // (the boatman at its stern, poling)
  person(ctx, sx, sy, { who: `boatman:${bt.n}`, kit: { top: era === 'edo' ? '#2e4a7a' : '#5a4636' }, height: 10, pose: 'stand', renderer: 'flat' });
  ctx.strokeStyle = dim(mat('bamboo')); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(sx + 2, sy - 8); ctx.lineTo(sx - 4, sy + 6); ctx.stroke();
  if (night() && !(era === 'edo' && evening && kind < 0.45)) glow(ctx, ...pt(L * 0.6, 0, 4), 8, alpha(mat('lampLight'), 0.4 * darkness()));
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
      boat(ctx, bt, P, era, evening);
      ctx.restore();
    }
  };
}

/** The era's river style for City's bridges (useBridges). */
function eraRiver(era) {
  return {
    glints: () => {}, // (no lanterns on girders to glint)
    boats: boats(era),
    deck: deck(era),
    far: (ctx, B) => railing(ctx, B, B.y0, era),
    near: (ctx, B) => railing(ctx, B, B.y1, era),
  };
}

export { eraRiver };
