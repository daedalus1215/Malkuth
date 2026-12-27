// Western's landmarks (W29-W34): earned at City's hours (10, 25, 60, 120) in City's places on the block.
// Town bell, ranch gateway arch, wind pump, gilded star on the courthouse. Celebration: golden sparks and drifting
// woodsmoke (silent).
import { iso, hash, clamp, ellipse, poly, glow, alpha, faceCols } from '../../../draw.js';
import { box, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { earnedOf, hasOf, landmarksIn } from '../../../townflow/ladder.js';
import { SHOWS, showsNow } from '../js/landmarks.js';

const TIERS = [
  { id: 'bell', name: 'Town bell', hours: 10 },
  { id: 'arch', name: 'Ranch arch', hours: 25 },
  { id: 'windpump', name: 'Wind pump', hours: 60 },
  { id: 'crown', name: 'Gilded star', hours: 120 },
];
const tiersOf = (english = false) => TIERS.map((t) => ({ ...t }));
const PLACES = {
  garden: [0.15, 8.3, 1.65, 9.8],
  arch: [1.95, 9.05, 3.25, 9.45],
  statue: [3.48, 8.82, 4.16, 9.5],
};
const earned = (ms) => earnedOf(TIERS, ms || 0);
const has = (ms, id) => hasOf(TIERS, ms || 0, id);
const landmarksOf = (english) => (key, lot) => landmarksIn(tiersOf(english), lot?.allTimeMs || 0);
const lit = () => darkness() > 0.3;

function bell(ctx, ox, oy, t = 0) {
  const [x0, y0, x1, y1] = PLACES.statue;
  const [gx, gy] = [ox + (x0 + x1) / 2, oy + (y0 + y1) / 2];
  const [sx, sy] = iso(gx, gy);
  // timber frame
  ctx.strokeStyle = dim(mat('darkwood')); ctx.lineWidth = 2;
  for (const [u, v] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { ctx.beginPath(); ctx.moveTo(...iso(gx + u, gy + v, 0)); ctx.lineTo(...iso(gx + u, gy + v, 22)); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(...iso(gx - 0.2, gy - 0.18, 20)); ctx.lineTo(...iso(gx + 0.2, gy - 0.18, 20)); ctx.moveTo(...iso(gx - 0.2, gy + 0.18, 20)); ctx.lineTo(...iso(gx + 0.2, gy + 0.18, 20)); ctx.stroke();
  // roof cap
  poly(ctx, [iso(gx - 0.28, gy - 0.24, 22), iso(gx + 0.28, gy - 0.24, 22), iso(gx, gy, 28)], dim(mat('boardwalk')));
  // bell
  const swing = Math.sin(t * 0.7) * 0.08;
  const [bx, by] = iso(gx + swing, gy, 18);
  ellipse(ctx, bx, by, 4.5, 3.5, dim(mat('iron')));
  ellipse(ctx, bx, by + 2.5, 4.8, 1.8, dim(mat('iron')));
  ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(gx, gy, 20)); ctx.lineTo(bx, by - 2); ctx.stroke();
  if (lit()) glow(ctx, bx, by + 2, 10, alpha('#ffb86a', 0.2 * darkness()));
  return { x0: sx - 18, y0: sy - 46, x1: sx + 18, y1: sy + 10 };
}

function arch(ctx, ox, oy, accent) {
  const [ax0, ay0, ax1, ay1] = PLACES.arch;
  const [x0, x1] = [ox + ax0, ox + ax1];
  const [y0, y1] = [oy + ay0, oy + ay0 + 0.35];
  const W = faceCols(dim(mat('timber')));
  for (const px of [x0, x1 - 0.22]) box(ctx, px, y0, 0.22, y1 - y0, 22, W);
  // cross-piece
  box(ctx, x0 - 0.05, y0 - 0.05, x1 - x0 + 0.1, y1 - y0 + 0.1, 3, faceCols(dim(mat('boardwalk'))), 22);
  // hanging sign in project colour
  const [sx, sy] = iso((x0 + x1) / 2, y1 + 0.02, 18);
  ctx.fillStyle = dim(accent); ctx.fillRect(sx - 14, sy - 6, 28, 10);
  ctx.strokeStyle = alpha('#f2e6c8', 0.7); ctx.lineWidth = 0.8; ctx.strokeRect(sx - 14, sy - 6, 28, 10);
  // pennants
  ctx.strokeStyle = dim(mat('rope')); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(...iso(x0, y0, 25)); ctx.lineTo(...iso(x1, y0, 25)); ctx.stroke();
  for (let i = 0; i < 5; i++) { const [px, py] = iso(x0 + 0.2 + i * ((x1 - x0 - 0.4) / 4), y0, 25); ctx.fillStyle = dim([accent, '#f2e6c8', '#2f5f8a'][i % 3]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 3, py + 5); ctx.lineTo(px - 3, py + 5); ctx.closePath(); ctx.fill(); }
}

function windpump(ctx, ox, oy, t = 0) {
  const [x0, y0, x1, y1] = PLACES.garden;
  const [gx, gy] = [ox + (x0 + x1) / 2 + 0.2, oy + (y0 + y1) / 2];
  const [bx, by] = iso(gx, gy);
  // lattice tower
  ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1.2;
  for (const [u, v] of [[-0.12,-0.12],[0.12,-0.12],[-0.12,0.12],[0.12,0.12]]) { ctx.beginPath(); ctx.moveTo(...iso(gx+u, gy+v, 0)); ctx.lineTo(...iso(gx+u*0.3, gy+v*0.3, 52)); ctx.stroke(); }
  for (let z = 8; z < 50; z += 8) { ctx.beginPath(); ctx.moveTo(...iso(gx-0.1, gy-0.1, z)); ctx.lineTo(...iso(gx+0.1, gy+0.1, z)); ctx.moveTo(...iso(gx+0.1, gy-0.1, z)); ctx.lineTo(...iso(gx-0.1, gy+0.1, z)); ctx.stroke(); }
  // platform and tail
  box(ctx, gx - 0.12, gy - 0.12, 0.24, 0.24, 2, faceCols(dim(mat('iron'))), 52);
  ctx.strokeStyle = dim(mat('iron')); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(gx, gy, 54)); ctx.lineTo(...iso(gx - 0.45, gy, 52)); ctx.stroke();
  // wheel
  const [wx, wy] = iso(gx + 0.05, gy, 54);
  const ang = t * 1.2;
  ctx.strokeStyle = dim(mat('tin')); ctx.lineWidth = 0.9;
  for (let i = 0; i < 12; i++) { const a = ang + (i / 12) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * 9, wy + Math.sin(a) * 9 * 0.5); ctx.stroke(); }
  ctx.beginPath(); ctx.ellipse(wx, wy, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(wx, wy, 2, 1, 0, 0, Math.PI * 2); ctx.fillStyle = dim(mat('iron')); ctx.fill();
}

function landmarkScenery(p, n) {
  const out = [];
  const o = p.ox + p.oy;
  const accent = p.roof || '#a44836';
  const at = (id) => { const [x0, , x1, y1] = PLACES[id]; return o + (x0 + x1) / 2 + y1; };
  if (n >= 1) out.push({ kind: 'bell', d: at('statue'), draw: (ctx, t) => bell(ctx, p.ox, p.oy, t || 0) });
  if (n >= 2) out.push({ kind: 'arch', d: at('arch'), draw: (ctx) => arch(ctx, p.ox, p.oy, accent) });
  if (n >= 3) out.push({ kind: 'windpump', d: at('garden') - 0.4, draw: (ctx, t) => windpump(ctx, p.ox, p.oy, t || 0) });
  return out;
}

// celebration: golden sparks and drifting woodsmoke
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
    for (let i = 0; i < 24; i++) {
      const h = (i * 2654435761) >>> 0;
      const ph = ((age * 0.35 + (h % 100) / 100) % 1);
      const x = fx + ((h % 160) - 80) + Math.sin(age * 2 + i) * 10 - ph * 18;
      const y = fy - 110 + ((h >> 8) % 70) + ph * 110;
      const smoke = i % 4 === 0;
      ctx.globalAlpha = fade * (smoke ? 0.22 * (1 - ph) : 0.85 - ph * 0.5);
      if (smoke) ellipse(ctx, x, y - 10, 6 + ph * 6, 4 + ph * 4, '#8a8278');
      else ellipse(ctx, x, y, 2.2 + (i % 3) * 0.4, 1.4, ['#ffd06a', '#ffb040', '#f0d8a0', '#ff8a40'][i % 4]);
    }
    ctx.restore();
  };
}

export { TIERS, PLACES, tiersOf, earned, has, landmarksOf, landmarkScenery, celebrate, bell, arch, windpump };
