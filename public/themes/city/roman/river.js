// Roman's river (R41): stone arch bridges (one to three arches, after the Pons Fabricius) where streets cross; towed
// barges with amphorae and a small oared passenger boat; the waterfall at the rim is kept.
import { iso, hash2, ellipse, poly, glow, alpha } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { person } from './people.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../../../townflow/boats.js';
import { hourNow } from '../../../townflow/light.js';
import { DIP } from '../js/river.js';

const T = (n) => dim(mat(n));
const night = () => darkness() > 0.3;
const STONE = () => T('travertine');

/** Stone arch bridge deck: dressed slabs, joints, ruts. */
function deck(ctx, B) {
  const { xa, xb, y0, y1 } = B;
  const col = STONE();
  poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], col);
  ctx.strokeStyle = T('stoneJoint');
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let x = xa + 0.16; x < xb; x += 0.16) { ctx.moveTo(...iso(x, y0)); ctx.lineTo(...iso(x, y1)); }
  for (const y of [y0 + 0.5, y0 + 1.5]) { ctx.moveTo(...iso(xa, y)); ctx.lineTo(...iso(xb, y)); }
  ctx.stroke();
}
/** A stone parapet along y, with a balustrade, a pier and its cutwater; arch ribs on the near side. */
function parapet(ctx, B, y, near) {
  const { xa, xb } = B;
  const c = STONE();
  const C = { top: dim(mat('travertine'), 1.08), left: c, right: dim(c, 0.82) };
  // low wall
  ctx.beginPath();
  for (const [x, z] of [[xa, 0], [xa, 4], [xb, 4], [xb, 0]]) ctx.lineTo(...iso(x, y, z));
  ctx.closePath();
  ctx.fillStyle = C.left;
  ctx.fill();
  ctx.strokeStyle = T('stoneJoint');
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // piers and capstones
  for (let x = xa; x <= xb + 1e-6; x += (xb - xa) / 3) {
    const [px, py] = iso(x, y, 4);
    ctx.fillStyle = T('travertine'); ctx.fillRect(px - 2.6, py - 7, 5.2, 8);
    ctx.fillStyle = dim(mat('travertine'), 1.1); ctx.fillRect(px - 3.2, py - 9, 6.4, 2.4);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 0, 0, 0);
  if (near) { // arch ribs and keystones beneath the deck, along the near face
    const n = Math.max(1, Math.round((xb - xa) / 1.0));
    const span = (xb - xa) / n;
    for (let i = 0; i < n; i++) {
      const x0 = xa + i * span, xm = x0 + span / 2;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, x = x0 + span * t;
        const z = -5 + 5 * Math.abs(Math.cos((t - 0.5) * Math.PI));
        const [px, py] = iso(x, y + 0.02, z);
        if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = T('stoneJoint');
      ctx.lineWidth = 2.2;
      ctx.stroke();
      const [kx, ky] = iso(xm, y + 0.03, 0.5);
      ctx.fillStyle = dim(mat('marble')); ctx.fillRect(kx - 2, ky - 2, 4, 3);
    }
  }
}

function boat(ctx, bt, P, evening) {
  const { cx, cy, ux, uy } = P;
  const [vx, vy] = [-uy, ux];
  const pt = (u, v, z = 0) => iso(cx + ux * u + vx * v, cy + uy * u + vy * v, z - 3);
  const L = 0.52, W = 0.17;
  const hull = [pt(-L, -W), pt(L * 0.75, -W), pt(L, 0), pt(L * 0.75, W), pt(-L, W)];
  poly(ctx, hull.map(([x, y]) => [x, y + 2]), T('darkwood'));
  poly(ctx, hull, T('timber'));
  const kind = hash2(bt.n, 41);
  if (kind < 0.35) { // oared passenger boat with a small canopy
    for (const [u, v] of [[-0.3, -0.12], [0.22, -0.12], [-0.3, 0.12], [0.22, 0.12]]) {
      const [a, b] = pt(u, v), [c, d] = pt(u, v, 8);
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke();
    }
    poly(ctx, [pt(-0.36, -0.17, 8), pt(0.28, -0.17, 8), pt(0.28, 0.17, 8), pt(-0.36, 0.17, 8)], T('terracotta'));
    for (const u of [-0.2, 0, 0.18]) { const [fx, fy] = pt(u, 0, 2); person(ctx, fx, fy, { who: `passenger:${bt.n}:${u}`, kit: { top: '#e8dcc0' }, height: 9, renderer: 'flat' }); }
    // oars either side
    for (const sd of [-1, 1]) { const [a, b] = pt(0.2, sd * 0.12, 4), [c, d] = pt(-0.1, sd * 0.5, -1); ctx.strokeStyle = T('timber'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); }
  } else { // towed cargo barge with amphorae
    for (const u of [-0.25, 0, 0.25]) {
      const [bx, by] = pt(u, 0, 3);
      ellipse(ctx, bx, by - 2, 2.8, 4.2, dim('#b98f5a'));
      ellipse(ctx, bx, by - 6, 1.3, 1, dim('#8a6440'));
    }
    const [mx, my] = pt(-0.15, 0, 5);
    ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - 28); ctx.stroke();
    poly(ctx, [[mx, my - 27], [mx + 12, my - 22], [mx, my - 14]], dim('#efe6cf'));
  }
  const [sx, sy] = pt(-L + 0.08, 0);
  person(ctx, sx, sy, { who: `boatman:${bt.n}`, kit: { top: '#8a5a3a' }, height: 10, pose: 'stand', renderer: 'flat' });
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(sx + 2, sy - 8); ctx.lineTo(sx - 4, sy + 6); ctx.stroke();
  if (night()) glow(ctx, ...pt(L * 0.6, 0, 4), 8, alpha(mat('lampLight'), 0.35 * darkness()));
}

function boats() {
  return (ctx, t, b, busy, v, inView) => {
    advanceBoats(t, b, busy, (bt) => bt);
    const h = hourNow();
    const evening = h >= 17 || h < 2;
    const turnAt = b.maxY - SHORT;
    const list = BOATS.list.map((bt) => [bt, placeOf(bt, turnAt)]).filter(([, P]) => inView(v, P.cx, P.cy)).sort((p, q) => p[1].cx + p[1].cy - (q[1].cx + q[1].cy));
    for (const [bt, P] of list) {
      const fade = Math.max(0, Math.min(1, (P.cy - b.minY) / 1.2));
      if (fade <= 0) continue;
      ctx.save(); ctx.globalAlpha *= fade;
      boat(ctx, bt, P, evening);
      ctx.restore();
    }
  };
}

function eraRiver() {
  return {
    glints: () => {},
    boats: boats(),
    deck,
    far: (ctx, B) => parapet(ctx, B, B.y0, false),
    near: (ctx, B) => parapet(ctx, B, B.y1, true),
  };
}

export { eraRiver };
