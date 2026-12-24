// Roman's landmarks (R29–R34, R33): earned at City's hours (10, 25, 60, 120) in City's places on the insula.
//   Sundial (hemicyclium) on a carved pedestal; a triumphal arch in the project's colour; an honorific column with a
//   gilded statue; and a gilded quadriga on the basilica (drawn by the basilica). The moment one is earned: rose petals
//   drift over the lot and the braziers flare; no fireworks.
import { iso, hash, clamp, ellipse, poly, glow, alpha, faceCols, quadOnY } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { earnedOf, hasOf, landmarksIn } from '../../../townflow/ladder.js';
import { hourNow } from '../../../townflow/light.js';
import { SHOWS, showsNow } from '../js/landmarks.js';

const TIERS = [
  { id: 'sundial', name: 'Sundial · solarium', plain: 'Sundial', hours: 10 },
  { id: 'arch', name: 'Triumphal arch', hours: 25 },
  { id: 'column', name: 'Column of honour', hours: 60 },
  { id: 'crown', name: 'Quadriga', hours: 120 },
];
const tiersOf = (english = false) => TIERS.map((t) => ({ ...t, name: english && t.plain ? t.plain : t.name }));
const PLACES = {
  garden: [0.15, 8.3, 1.65, 9.8],
  arch: [1.95, 9.05, 3.25, 9.45],
  statue: [3.48, 8.82, 4.16, 9.5],
};
const earned = (ms) => earnedOf(TIERS, ms || 0);
const has = (ms, id) => hasOf(TIERS, ms || 0, id);
const landmarksOf = (english) => (key, lot) => landmarksIn(tiersOf(english), lot?.allTimeMs || 0);
const lit = () => darkness() > 0.3;

// ---------- sundial ----------
function sundial(ctx, ox, oy, t) {
  const [x0, y0, x1, y1] = PLACES.statue;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  const [sx, sy] = iso(gx, gy);
  const S = faceCols(dim(mat('marble')));
  box(ctx, gx - 0.34, gy - 0.34, 0.68, 0.68, 3, faceCols(dim(mat('travertine'))), 0);
  box(ctx, gx - 0.22, gy - 0.22, 0.44, 0.44, 14, S, 3);
  box(ctx, gx - 0.3, gy - 0.3, 0.6, 0.6, 2, S, 17);
  // carved panel
  quadOnY(ctx, gy + 0.22, gx - 0.12, gx + 0.12, 7, 14, dim(mat('marble'), 0.8));
  ctx.strokeStyle = dim(mat('stoneJoint'));
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  for (let z = 8; z < 14; z += 2) { ctx.moveTo(...iso(gx - 0.1, gy + 0.22, z)); ctx.lineTo(...iso(gx + 0.1, gy + 0.22, z)); }
  ctx.stroke();
  // the hemicyclium: a marble bowl on the pedestal, its gnomon and the shadow marking the real hour
  const [cx, cy] = iso(gx, gy, 19);
  ctx.beginPath(); ctx.ellipse(cx, cy, 15, 7, 0, Math.PI, 0); ctx.fillStyle = dim(mat('travertine')); ctx.fill();
  stroke(ctx, dim(mat('stoneJoint')), 0.8);
  ellipse(ctx, cx, cy, 12, 5, dim('#d8ccb4'));
  ellipse(ctx, cx, cy, 9, 3.4, dim('#bfb197'));
  const h = hourNow();
  const a = ((h % 12) / 12) * Math.PI - Math.PI / 2;
  ctx.strokeStyle = dim('#6b5a45');
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(cx, cy - 1); ctx.lineTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy - 1); ctx.lineTo(cx, cy - 8); ctx.stroke();
  ellipse(ctx, cx, cy - 8, 1.6, 1.6, dim(mat('bronze')));
  if (lit()) { const [lx, ly] = iso(gx, gy, 21); glow(ctx, lx, ly, 18, alpha(mat('lampLight'), 0.35 * darkness())); }
  return { x0: sx - 20, y0: sy - 50, x1: sx + 20, y1: sy + 12 };
}

// ---------- triumphal arch ----------
function arch(ctx, ox, oy, accent) {
  const [ax0, ay0, ax1, ay1] = PLACES.arch;
  const [x0, x1] = [ox + ax0, ox + ax1];
  const [y0, y1] = [oy + ay0, oy + ay0 + 0.38];
  const S = faceCols(dim(mat('marble')));
  const P = 0.3;
  for (const px of [x0, x1 - P]) {
    box(ctx, px - 0.03, y0 - 0.03, P + 0.06, y1 - y0 + 0.06, 4, S);
    box(ctx, px, y0, P, y1 - y0, 24, S, 4);
    box(ctx, px - 0.02, y0 - 0.02, P + 0.04, y1 - y0 + 0.04, 2, S, 28);
  }
  const [a, b] = [x0 + P, x1 - P];
  box(ctx, x0, y0, x1 - x0, y1 - y0, 10, S, 30);
  const curve = [];
  for (let i = 0; i <= 10; i++) {
    const u = a + ((b - a) * i) / 10;
    curve.push(iso(u, y1, 22 + 8 * Math.sin((Math.PI * i) / 10)));
  }
  inkPoly(ctx, [iso(a, y1, 30.5), ...curve, iso(b, y1, 30.5)], S.left);
  // inscription panel in the project's colour, and a garland across it
  box(ctx, x0 - 0.02, y0 - 0.02, x1 - x0 + 0.04, y1 - y0 + 0.04, 4, faceCols(dim(accent)), 40);
  ctx.fillStyle = dim('#3b2c22');
  for (let i = 0; i < 5; i++) {
    const [px, py] = iso(x0 + 0.28 + i * 0.18, y1 - 0.02, 42);
    ctx.fillRect(px - 1.6, py - 1, 3.2, 1.8);
  }
  box(ctx, x0 - 0.04, y0 - 0.04, x1 - x0 + 0.08, y1 - y0 + 0.08, 2, S, 44);
  // garlands hanging on the piers
  ctx.strokeStyle = dim(mat('leaf'));
  ctx.lineWidth = 1.6;
  for (const px of [x0 + P / 2, x1 - P / 2]) {
    const [gx, gy] = iso(px, y1 + 0.02, 27);
    ctx.beginPath(); ctx.moveTo(gx - 5, gy); ctx.quadraticCurveTo(gx, gy + 9, gx + 5, gy); ctx.stroke();
    for (const dx of [-3, 0, 3]) ellipse(ctx, gx + dx, gy + 5 - Math.abs(dx) * 0.8, 1.8, 1.2, dim('#9a3a3a'));
  }
  if (lit()) for (const px of [x0 + P / 2, x1 - P / 2]) {
    const [lx, ly] = iso(px, y1 + 0.02, 22);
    ellipse(ctx, lx, ly, 1.4, 1.8, '#ffcf85');
    glow(ctx, lx, ly, 12, `rgba(255,190,110,${0.5 * darkness()})`);
  }
}

// ---------- honorific column ----------
function column(ctx, ox, oy, t) {
  const [x0, y0, x1, y1] = PLACES.garden;
  const [gx, gy] = [ox + (x0 + x1) / 2 + 0.25, oy + (y0 + y1) / 2];
  const S = faceCols(dim(mat('marble')));
  box(ctx, gx - 0.36, gy - 0.36, 0.72, 0.72, 6, faceCols(dim(mat('travertine'))), 0);
  box(ctx, gx - 0.26, gy - 0.26, 0.52, 0.52, 4, S, 6);
  // fluted shaft with a spiral frieze
  const [bx, by] = iso(gx, gy, 10);
  ctx.fillStyle = S.left;
  ctx.fillRect(bx - 4.5, by - 88, 9, 88);
  ctx.fillStyle = S.right;
  ctx.fillRect(bx, by - 88, 4.5, 88);
  stroke(ctx, dim(mat('stoneJoint')), 0.7);
  ctx.strokeStyle = dim(mat('stoneJoint'));
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const y = by - 8 - i * 6.6;
    ctx.moveTo(bx - 4.5, y); ctx.lineTo(bx + 4.5, y);
    ctx.moveTo(bx - 4.5, y); ctx.lineTo(bx + 4.5, y - 5);
  }
  ctx.stroke();
  box(ctx, gx - 0.3, gy - 0.3, 0.6, 0.6, 5, S, 98);
  // gilded statue: a small standing figure holding a sceptre
  const [sx, sy] = iso(gx, gy, 104);
  ctx.fillStyle = dim(mat('gold'));
  ctx.fillRect(sx - 3, sy - 18, 6, 18);
  ellipse(ctx, sx, sy - 21, 2.4, 2.6, dim(mat('gold')));
  ctx.strokeStyle = dim(mat('gold'));
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(sx + 3, sy - 12); ctx.lineTo(sx + 7, sy - 27); ctx.stroke();
  if (lit()) glow(ctx, sx, sy - 18, 20, alpha(mat('lampLight'), 0.4 * darkness()));
}

// ---------- scenery and celebration ----------
function landmarkScenery(p, n) {
  const out = [];
  const o = p.ox + p.oy;
  const accent = p.roof || '#8f3a2b';
  const at = (id) => { const [x0, , x1, y1] = PLACES[id]; return o + (x0 + x1) / 2 + y1; };
  if (n >= 1) out.push({ kind: 'sundial', d: at('statue'), draw: (ctx, t) => sundial(ctx, p.ox, p.oy, t || 0) });
  if (n >= 2) out.push({ kind: 'arch', d: at('arch'), draw: (ctx, t) => arch(ctx, p.ox, p.oy, accent) });
  if (n >= 3) out.push({ kind: 'column', d: at('garden') - 0.4, draw: (ctx, t) => column(ctx, p.ox, p.oy, t || 0) });
  return out;
}

/** Rose petals over the lot, the moment a landmark is earned; silent, and gone after six seconds. */
function celebrate() {
  return (ctx, t = 0) => {
    if (!SHOWS.length) return;
    const now = showsNow();
    const live = SHOWS.filter((s) => now - s.t0 < 6);
    for (let i = SHOWS.length - 1; i >= 0; i--) if (now - SHOWS[i].t0 > 6) SHOWS.splice(i, 1);
    if (!live.length) return;
    const [fx, fy] = live[0].from;
    const age = clamp(now - live[0].t0, 0, 6);
    const fade = Math.min(1, age / 0.6) * Math.min(1, (6 - age) / 1.5);
    ctx.save();
    for (let i = 0; i < 26; i++) {
      const h = (i * 2654435761) >>> 0;
      const ph = ((age * 0.35 + (h % 100) / 100) % 1);
      const x = fx + ((h % 180) - 90) + Math.sin(age * 2 + i) * 10 - ph * 20;
      const y = fy - 120 + ((h >> 8) % 80) + ph * 120;
      ctx.globalAlpha = fade * (0.9 - ph * 0.5);
      ellipse(ctx, x, y, 2.4 + (i % 3) * 0.4, 1.5, ['#d46a7e', '#e9a0a8', '#f2c9ce', '#c24d62'][i % 4]);
    }
    ctx.restore();
  };
}

export { TIERS, PLACES, tiersOf, earned, has, landmarksOf, landmarkScenery, celebrate, sundial, arch, column };
