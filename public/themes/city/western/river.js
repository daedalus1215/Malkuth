// Western's river (W41): timber trestle bridges where streets cross (piles, planked decks, timber rails and cross
// bracing, oil lanterns after dark); flatboats, poled keelboats and canoes on the water (no steamboats); the boats and
// bridges draw through bridges.js's style hooks (eraRiver: glints, boats, deck, far, near), the waterfall kept.
import { iso, poly, quadOnY, ellipse, glow, alpha } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { person } from './people.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../../../townflow/boats.js';
import { DIP, inView } from '../js/river.js';

const T = (n) => dim(mat(n));
const night = () => darkness() > 0.3;
const WOOD = () => T('boardwalk');

/** A point on boat P (placeOf's { cx, cy, ux, uy } in grid squares): u along its heading, v across it, at height z. */
function at(P, u, v, z) {
  return iso(P.cx + P.ux * u - P.uy * v, P.cy + P.uy * u + P.ux * v, z);
}

/** A timber bridge deck at the street's level (z 0), its piles down into the water and its plank seams. */
function deck(ctx, B) {
  const { xa, xb, y0, y1 } = B;
  ctx.strokeStyle = T('darkwood');
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let x = xa + 0.25; x < xb; x += 0.6) {
    for (const y of [y0 + 0.08, y1 - 0.08]) { ctx.moveTo(...iso(x, y, -DIP - 2)); ctx.lineTo(...iso(x, y, 0)); }
  }
  ctx.stroke();
  quadOnY(ctx, y1, xa, xb, -4.5, 0, T('darkwood'));
  quadOnY(ctx, y0, xa, xb, -4, -0.5, T('timber'));
  poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], WOOD());
  ctx.strokeStyle = T('plank');
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  for (let x = xa + 0.14; x < xb; x += 0.18) { ctx.moveTo(...iso(x, y0 + 0.1)); ctx.lineTo(...iso(x, y1 - 0.1)); }
  ctx.stroke();
  // timber kerb logs along both edges of the roadway
  for (const [a, b] of [[y0, y0 + 0.1], [y1 - 0.1, y1]]) poly(ctx, [iso(xa, a), iso(xb, a), iso(xb, b), iso(xa, b)], T('timber'));
}

/** A timber trestle railing along y = yg: posts, top and mid rails, and cross bracing between posts. */
function railSide(ctx, B, yg) {
  const { xa, xb } = B;
  const n = 5;
  ctx.lineCap = 'butt';
  // cross braces first (behind posts)
  ctx.strokeStyle = alpha(dim(mat('timber')), 0.85);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const x0 = xa + ((xb - xa) * i) / n, x1 = xa + ((xb - xa) * (i + 1)) / n;
    ctx.moveTo(...iso(x0, yg, 1)); ctx.lineTo(...iso(x1, yg, 10));
    ctx.moveTo(...iso(x0, yg, 10)); ctx.lineTo(...iso(x1, yg, 1));
  }
  ctx.stroke();
  ctx.strokeStyle = T('darkwood');
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(...iso(xa, yg, 5.5)); ctx.lineTo(...iso(xb, yg, 5.5));
  ctx.stroke();
  ctx.strokeStyle = T('timber');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(...iso(xa, yg, 10.5)); ctx.lineTo(...iso(xb, yg, 10.5));
  for (let i = 0; i <= n; i++) {
    const x = xa + ((xb - xa) * i) / n;
    ctx.moveTo(...iso(x, yg, 0)); ctx.lineTo(...iso(x, yg, 12));
  }
  ctx.stroke();
  if (night()) { // oil lanterns on the end posts
    for (const x of [xa + 0.05, xb - 0.05]) {
      const [lx, ly] = iso(x, yg, 13);
      glow(ctx, lx, ly, 18, alpha('#ffb86a', 0.38 * darkness()));
      ellipse(ctx, lx, ly, 1.4, 2.2, '#ffca72');
    }
  }
}

const far = (ctx, B) => railSide(ctx, B, B.y0 + 0.04);
const near = (ctx, B) => railSide(ctx, B, B.y1 - 0.04);

function drawFlatboat(ctx, bt, P) {
  const w = -DIP;
  poly(ctx, [at(P, -0.85, -0.28, w + 0.4), at(P, 0.8, -0.28, w + 0.4), at(P, 0.95, 0, w + 0.4), at(P, 0.8, 0.28, w + 0.4), at(P, -0.85, 0.28, w + 0.4)], T('timber'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.9; ctx.beginPath();
  for (const p of [[-0.85, -0.28], [0.8, -0.28], [0.95, 0], [0.8, 0.28], [-0.85, 0.28], [-0.85, -0.28]]) ctx.lineTo(...at(P, p[0], p[1], w + 0.4));
  ctx.stroke();
  // cargo crates and barrels on deck
  for (const u of [-0.4, -0.05, 0.3]) { const [cx, cy] = at(P, u, 0, w + 1.6); ellipse(ctx, cx, cy, 3, 2.4, dim('#a07a56')); }
  const m = at(P, -0.62, -0.1, w + 2.5);
  person(ctx, m[0], m[1], { who: `boat:${bt.n}`, kit: { top: '#8a6a4a' }, height: 9, pose: 'stand', renderer: 'flat' });
  const p0 = at(P, -0.5, -0.2, w + 10), p1 = at(P, -0.75, -0.2, w - 2);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
}

function drawCanoe(ctx, bt, P) {
  const w = -DIP + 0.4;
  ctx.fillStyle = dim('#7a5a3a');
  ctx.beginPath();
  ctx.moveTo(...at(P, 0.72, 0, w));
  ctx.quadraticCurveTo(...at(P, 0, -0.18, w), ...at(P, -0.72, 0, w));
  ctx.quadraticCurveTo(...at(P, 0, 0.18, w), ...at(P, 0.72, 0, w));
  ctx.fill();
  const m = at(P, -0.05, 0, w + 1.2);
  person(ctx, m[0], m[1], { who: `canoe:${bt.n}`, kit: { top: '#6a5a48' }, height: 8.5, pose: 'stand', renderer: 'flat' });
  const p0 = at(P, 0.1, -0.2, w + 8), p1 = at(P, -0.15, 0.2, w - 2);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
}

function drawKeelboat(ctx, bt, P) {
  const w = -DIP;
  poly(ctx, [at(P, -0.9, -0.24, w + 0.5), at(P, 0.75, -0.24, w + 0.5), at(P, 1.05, 0, w + 0.5), at(P, 0.75, 0.24, w + 0.5), at(P, -0.9, 0.24, w + 0.5)], dim('#8a6a4a'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.9; ctx.beginPath();
  for (const p of [[-0.9, -0.24], [0.75, -0.24], [1.05, 0], [0.75, 0.24], [-0.9, 0.24], [-0.9, -0.24]]) ctx.lineTo(...at(P, p[0], p[1], w + 0.5));
  ctx.stroke();
  // mast and two boatmen with poles
  const m0 = at(P, 0.15, 0, w + 0.5), m1 = at(P, 0.15, 0, w + 20);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...m0); ctx.lineTo(...m1); ctx.stroke();
  for (const u of [-0.45, 0.55]) {
    const m = at(P, u, -0.06, w + 2.5);
    person(ctx, m[0], m[1], { who: `kb:${bt.n}:${u}`, kit: { top: '#8a6a4a' }, height: 9, pose: 'stand', renderer: 'flat' });
  }
}

/** The river's boats for bridges.js (style.boats(ctx, t, b, busy, v, inView)): Town flow's advanceBoats, Western's hulls. */
function boats(ctx, t, b, busy, v, view) {
  if (!b) return;
  advanceBoats(t, b, busy, (bt) => bt);
  const inV = view || inView;
  const turnAt = b.maxY - SHORT;
  const list = BOATS.list.map((bt) => [bt, placeOf(bt, turnAt)]).filter(([, P]) => inV(v, P.cx, P.cy, -DIP)).sort((p, q) => p[1].cx + p[1].cy - (q[1].cx + q[1].cy));
  for (const [bt, P] of list) {
    const fade = Math.max(0, Math.min(1, (P.cy - b.minY) / 1.2));
    if (fade <= 0) continue;
    ctx.save();
    ctx.globalAlpha *= fade;
    if (bt.n % 3 === 0) drawCanoe(ctx, bt, P);
    else if (bt.n % 3 === 1) drawKeelboat(ctx, bt, P);
    else drawFlatboat(ctx, bt, P);
    ctx.restore();
  }
}

function eraRiver() {
  return { glints: () => {}, boats, deck, far, near };
}

export { eraRiver };
