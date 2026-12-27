// Western's river (W41): timber trestle/covered-style bridges where streets cross; flatboats, poled keelboats and canoes;
// timber quays in town and earth banks in the country; waterfall kept.
import { iso, hash2, ellipse, poly, glow, alpha } from '../../../draw.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat } from '../../../fieldguide/japan.js';
import { person } from './people.js';
import { advanceBoats, BOATS, placeOf, SHORT } from '../../../townflow/boats.js';
import { DIP } from '../js/river.js';

const T = (n) => dim(mat(n));
const night = () => darkness() > 0.3;
const WOOD = () => T('boardwalk');

function deck(ctx, B) {
  const { xa, xb, y0, y1 } = B;
  poly(ctx, [iso(xa, y0), iso(xb, y0), iso(xb, y1), iso(xa, y1)], WOOD());
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 0.7; ctx.beginPath();
  for (let x = xa + 0.15; x < xb; x += 0.18) { ctx.moveTo(...iso(x, y0)); ctx.lineTo(...iso(x, y1)); }
  ctx.stroke();
}
function rail(ctx, xa, xb, y, z = 5) {
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1.2; ctx.beginPath();
  ctx.moveTo(...iso(xa, y, z)); ctx.lineTo(...iso(xb, y, z));
  for (let x = xa + 0.2; x < xb; x += 0.45) { ctx.moveTo(...iso(x, y, 0)); ctx.lineTo(...iso(x, y, z)); }
  ctx.stroke();
}
function truss(ctx, B) {
  const { xa, xb, y0, y1 } = B;
  // timber piles
  for (const x of [xa + 0.35, (xa + xb) / 2, xb - 0.35]) {
    for (const y of [y0 + 0.15, y1 - 0.15]) {
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(...iso(x, y, -DIP)); ctx.lineTo(...iso(x, y, 1)); ctx.stroke();
    }
  }
  // side rails
  rail(ctx, xa, xb, y0 + 0.05, 5);
  rail(ctx, xa, xb, y1 - 0.05, 5);
  // simple cross bracing
  ctx.strokeStyle = T('timber'); ctx.lineWidth = 1; ctx.beginPath();
  for (const y of [y0 + 0.1, y1 - 0.1]) { ctx.moveTo(...iso(xa + 0.4, y, 0)); ctx.lineTo(...iso((xa + xb) / 2, y, -DIP + 1)); ctx.lineTo(...iso(xb - 0.4, y, 0)); }
  ctx.stroke();
}

function drawDeck(ctx, B) { deck(ctx, B); }
function drawFar(ctx, B) { truss(ctx, B); }
function drawNear(ctx, B) { /* near rail already drawn as part of truss/deck view; keep light */ rail(ctx, B.xa, B.xb, B.y1 - 0.05, 5); }

function lamplight(ctx, B) {
  if (!night()) return;
  for (const x of [B.xa + 0.6, B.xb - 0.6]) {
    for (const y of [B.y0 + 0.1, B.y1 - 0.1]) {
      const [lx, ly] = iso(x, y, 6);
      glow(ctx, lx, ly, 16, alpha('#ffb86a', 0.3 * darkness()));
      ellipse(ctx, lx, ly, 1.4, 2.2, '#ffc87a');
    }
  }
}

function drawFlatboat(ctx, b, x, y) {
  const p = placeOf(b, x, y);
  const dir = b.dir === 'down' ? 1 : -1;
  const len = 18, wid = 7;
  const bow = p.at((len / 2 + 3) * dir, 0, -DIP + 1.5);
  const stern = p.at(-(len / 2) * dir, 0, -DIP + 1.5);
  const l = p.at(0, -wid, -DIP + 1.5); const r = p.at(0, wid, -DIP + 1.5);
  poly(ctx, [bow, p.at((len / 2) * dir, -wid, -DIP + 1.5), p.at(-(len / 2) * dir, -wid, -DIP + 1.5), stern, p.at(-(len / 2) * dir, wid, -DIP + 1.5), p.at((len / 2) * dir, wid, -DIP + 1.5)], T('timber'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.stroke();
  // cargo crates
  for (let i = 0; i < 3; i++) { const c = p.at((-6 + i * 6) * dir, 0, -DIP + 3.5); ellipse(ctx, c[0], c[1], 3.2, 2.2, dim('#a07a56')); }
  // poleman
  const m = p.at(-2 * dir, -2, -DIP + 4);
  person(ctx, m[0], m[1], { who: `boat:${b.n}`, kit: { top: '#8a6a4a' }, height: 9, pose: 'stand', renderer: 'flat' });
  // pole
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m[0] + 2 * dir, m[1] - 6); ctx.lineTo(m[0] - 4 * dir, m[1] + 8); ctx.stroke();
}

function drawCanoe(ctx, b, x, y) {
  const p = placeOf(b, x, y);
  const dir = b.dir === 'down' ? 1 : -1;
  const bow = p.at(12 * dir, 0, -DIP + 1.2); const stern = p.at(-12 * dir, 0, -DIP + 1.2);
  const l = p.at(0, -4, -DIP + 1.2); const r = p.at(0, 4, -DIP + 1.2);
  ctx.fillStyle = dim('#7a5a3a'); ctx.beginPath(); ctx.moveTo(...bow); ctx.quadraticCurveTo(...l, ...stern); ctx.quadraticCurveTo(...r, ...bow); ctx.fill();
  const m = p.at(-1 * dir, 0, -DIP + 2.5);
  person(ctx, m[0], m[1], { who: `canoe:${b.n}`, kit: { top: '#6a5a48' }, height: 8.5, pose: 'stand', renderer: 'flat' });
}

function drawKeelboat(ctx, b, x, y) {
  const p = placeOf(b, x, y);
  const dir = b.dir === 'down' ? 1 : -1;
  const len = 20, wid = 6;
  const bow = p.at((len / 2 + 4) * dir, 0, -DIP + 1.5);
  const stern = p.at(-(len / 2) * dir, 0, -DIP + 1.5);
  poly(ctx, [bow, p.at((len / 2) * dir, -wid, -DIP + 1.5), p.at(-(len / 2) * dir, -wid, -DIP + 1.5), stern, p.at(-(len / 2) * dir, wid, -DIP + 1.5), p.at((len / 2) * dir, wid, -DIP + 1.5)], dim('#8a6a4a'));
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.stroke();
  // mast/pole
  const mast = p.at(0, 0, -DIP + 2);
  ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(...mast); ctx.lineTo(...p.at(0, 0, -DIP + 18)); ctx.stroke();
  // two boatmen
  for (const off of [-5, 4]) { const m = p.at(off * dir, -2, -DIP + 3.5); person(ctx, m[0], m[1], { who: `kb:${b.n}:${off}`, kit: { top: '#8a6a4a' }, height: 9, pose: 'stand', renderer: 'flat' }); }
}

function drawBoatsWestern(ctx, t, rows, b, onScreen) {
  const list = advanceBoats(t, b);
  for (const boat of list) {
    const { x, y } = placeOf(boat, boat.at).xy();
    if (!onScreen(x, y, -DIP)) continue;
    if ((boat.n % 3) === 0) drawCanoe(ctx, boat, x, y);
    else if ((boat.n % 3) === 1) drawKeelboat(ctx, boat, x, y);
    else drawFlatboat(ctx, boat, x, y);
  }
}

function eraRiver() {
  return { drawDeck, drawFar, drawNear, lamplight, drawBoats: drawBoatsWestern, kinds: BOATS };
}

export { eraRiver };
