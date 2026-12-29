// Western's traffic and responders (W21-W23, W39): riders on horseback, buckboards, pack mules and people on foot;
// a stagecoach for the bus; a freight wagon for the lorry; frontier townsfolk; a volunteer bucket brigade for fire;
// a sheriff/deputy or posse for "needs you".
import { iso, hash2, ellipse, glow, alpha, faceCols } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { figure, flatStride } from '../../../fieldguide/figure.js';
import { mat } from '../../../fieldguide/japan.js';
import { busAt, ALONG_X, SIGN } from '../../../townflow/traffic.js';
import { modelledAt, peopleHow, policeHow } from './people.js';
import { drawPony } from './building.js';

const H = 12;
const T = (n) => dim(mat(n));
const FACING = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
const night = () => darkness() > 0.3;
const TOPS = ['#efe2c8', '#b5563a', '#2f5f8a', '#6f8a4a', '#c99a2a', '#8a6a4a', '#d8c9a8'];
const walkedOf = (gx, gy, dir) => SIGN[dir] * (ALONG_X[dir] ? gx : gy);
const modelled = (ctx, kind, gx, gy, dir, pose, o = {}) => modelledAt(ctx, kind, gx, gy, { pose, facing: FACING[dir], walked: pose === 'walk' ? walkedOf(gx, gy, dir) : 0, ...o });

function walker(ctx, gx, gy, { dir = 'E', seed = 0, pose = 'walk', kind = null, top = null, cap = '' } = {}) {
  const [px, py] = iso(gx, gy);
  const off = hash2(seed, 13);
  const k = top || TOPS[Math.floor(hash2(seed, 3) * TOPS.length)];
  const kk = kind || (hash2(seed, 5) < 0.28 ? 'dress' : 'townsfolk');
  if (modelled(ctx, kk, gx, gy, dir, pose, { off, tint: k, cap })) return { f: null, px, py, modelled: true };
  const phase = pose === 'walk' ? flatStride(px, H, off * Math.PI * 2) : 0;
  return { f: figure(ctx, px, py, { who: `western:${seed}:${kk}`, kit: { top: k, legs: [dim('#5a4632'), dim('#3a2a20')], hat: dim('#7a5a3a') }, height: H, pose, phase, facing: FACING[dir], renderer: 'flat' }), px, py };
}
function light(ctx, px, py) { if (!night()) return; glow(ctx, px + 3, py - 12, 14, alpha('#ffb86a', 0.5 * darkness())); ellipse(ctx, px + 3, py - 12, 1.3, 2.2, '#ffc87a'); }

function drawRider(ctx, c) {
  const [x, y] = iso(c.x, c.y);
  // horse body
  box(ctx, c.x - 0.16, c.y - 0.1, 0.32, 0.2, 6, faceCols(dim('#6a4e34')), 4);
  box(ctx, c.x + (ALONG_X[c.dir] ? SIGN[c.dir] * 0.14 : 0), c.y + (ALONG_X[c.dir] ? 0 : SIGN[c.dir] * 0.14), 0.1, 0.1, 4, faceCols(dim('#5a4028')), 7);
  for (const [u, v] of [[-0.12, -0.08], [0.08, -0.08], [-0.12, 0.08], [0.08, 0.08]]) box(ctx, c.x + u, c.y + v, 0.04, 0.04, 4, faceCols(dim('#4a3424')), 0);
  // rider
  const [px, py] = iso(c.x, c.y, 10);
  if (!modelled(ctx, 'townsfolk', c.x, c.y, c.dir, 'stand', { off: hash2(c.seed, 2), tint: TOPS[c.seed % TOPS.length], k: 0.85 })) {
    figure(ctx, px, py - 2, { who: `wr:${c.seed}`, kit: { top: TOPS[c.seed % TOPS.length], legs: [dim('#5a4632'), dim('#3a2a20')], hat: dim('#7a5a3a') }, height: 10, pose: 'stand', facing: FACING[c.dir], renderer: 'flat' });
  }
}

function drawWalker() { return (ctx, c) => {
  const kind = hash2(c.seed, 11);
  if (kind > 0.72) { drawRider(ctx, c); return; }
  if (kind > 0.56) { // buckboard / small wagon
    const s = SIGN[c.dir], along = ALONG_X[c.dir];
    const at = (u) => (along ? [c.x + s * u, c.y] : [c.x, c.y + s * u]);
    const [hx, hy] = at(0.3);
    box(ctx, hx - 0.12, hy - 0.1, 0.24, 0.2, 5, faceCols(dim('#7a5a40')), 4);
    box(ctx, c.x - 0.2, c.y - 0.14, 0.38, 0.28, 4, faceCols(dim('#a07a56')), 3);
    for (const [u, v] of [[-0.14, -0.16], [0.14, -0.16], [-0.14, 0.16], [0.14, 0.16]]) { const [wx, wy] = iso(c.x + (along ? s * u : v), c.y + (along ? v : s * u), 2.5); ellipse(ctx, wx, wy, 2.4, 3.2, dim('#5a4030')); }
    walker(ctx, ...at(-0.1), { dir: c.dir, seed: c.seed, pose: 'walk' });
    return;
  }
  if (kind > 0.46) { // pack mule
    const s = SIGN[c.dir]; const [mx, my] = ALONG_X[c.dir] ? [c.x + s * 0.2, c.y] : [c.x, c.y + s * 0.2];
    const [sx, sy] = iso(mx, my); box(ctx, mx - 0.1, my - 0.1, 0.2, 0.2, 5, faceCols(dim('#7a6044')), 4); box(ctx, mx + 0.1, my - 0.08, 0.1, 0.16, 3, faceCols(dim('#6a5238')), 6);
    box(ctx, mx - 0.16, my - 0.14, 0.08, 0.05, 3, faceCols(dim(TOPS[c.seed % TOPS.length])), 5); box(ctx, mx - 0.16, my + 0.09, 0.08, 0.05, 3, faceCols(dim(TOPS[c.seed % TOPS.length])), 5);
    walker(ctx, ...((p) => ALONG_X[c.dir] ? [c.x + s * 0.45, c.y] : [c.x, c.y + s * 0.45])(null), { dir: c.dir, seed: c.seed }); return;
  }
  const w = walker(ctx, c.x, c.y, { dir: c.dir, seed: c.seed });
  light(ctx, w.px, w.py);
}; }

function drawPathWalker(ctx, w, x, y) {
  const was = ctx.globalAlpha; ctx.globalAlpha = was * w.k;
  const p = walker(ctx, x, y, { dir: w.dir, seed: 8001 + w.seed, pose: w.wait ? 'stand' : 'walk' });
  light(ctx, p.px, p.py); ctx.globalAlpha = was;
}

/** Stagecoach: Concord coach with team, stopping at stops. */
function drawStagecoach() {
  return (ctx, c) => {
    const [bx, by] = busAt(c);
    const along = ALONG_X[c.dir], s = SIGN[c.dir];
    const at = (u, v = 0) => (along ? [bx + s * u, by + v] : [bx + v, by + s * u]);
    // team (two horses)
    for (const v of [-0.12, 0.12]) {
      const [hx, hy] = at(0.5, v);
      box(ctx, hx - 0.14, hy - 0.1, 0.28, 0.2, 6, faceCols(dim('#6a4e34')), 4);
      for (const [u2, v2] of [[-0.1, -0.08], [0.08, -0.08], [-0.1, 0.08], [0.08, 0.08]]) box(ctx, hx + u2, hy + v2, 0.04, 0.04, 4, faceCols(dim('#4a3424')), 0);
    }
    // coach body
    box(ctx, bx - 0.24, by - 0.18, 0.48, 0.36, 10, faceCols(dim('#8a4a34')), 5);
    // roof
    box(ctx, bx - 0.26, by - 0.2, 0.52, 0.4, 2, faceCols(dim('#5a3a2a')), 15);
    // wheels
    for (const [u, v] of [[-0.18, -0.22], [0.18, -0.22], [-0.18, 0.22], [0.18, 0.22]]) { const [wx, wy] = iso(bx + (along ? s * u : v), by + (along ? v : s * u), 3); ellipse(ctx, wx, wy, 2.8, 3.8, dim('#5a4030')); ctx.strokeStyle = dim('#8a7a5a'); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(wx, wy, 1.4, 2, 0, 0, Math.PI * 2); ctx.stroke(); }
    // driver
    const [dx, dy] = at(-0.02);
    walker(ctx, dx, dy, { dir: c.dir, seed: (c.seed || 0) + 4, pose: c.served && c.pause > 0 ? 'stand' : 'walk', kind: 'townsfolk' });
    if (night()) { const [lx, ly] = iso(...at(-0.2), 12); glow(ctx, lx, ly, 14, alpha('#ffb86a', 0.35 * darkness())); }
  };
}

/** Freight wagon: loaded wagon with team/driver. */
function drawFreightWagon() {
  return (ctx, c) => {
    const s = SIGN[c.dir], along = ALONG_X[c.dir];
    const at = (u, v = 0) => (along ? [c.x + s * u, c.y + v] : [c.x + v, c.y + s * u]);
    // team
    const [hx, hy] = at(0.42);
    box(ctx, hx - 0.14, hy - 0.12, 0.28, 0.24, 6, faceCols(dim('#6a4e34')), 4);
    for (const [u2, v2] of [[-0.1, -0.1], [0.08, -0.1], [-0.1, 0.1], [0.08, 0.1]]) box(ctx, hx + u2, hy + v2, 0.04, 0.04, 4, faceCols(dim('#4a3424')), 0);
    // wagon bed
    box(ctx, c.x - 0.3, c.y - 0.2, 0.56, 0.4, 4, faceCols(dim('#a07a56')), 4);
    // cargo (barrels/crates)
    for (let i = 0; i < 3; i++) { const [cxp, cyp] = iso(c.x + (along ? s * (-0.12 + i * 0.14) : 0), c.y + (along ? 0 : s * (-0.12 + i * 0.14)), 8); ellipse(ctx, cxp, cyp, 3.2, 2.2, dim(i % 2 ? '#8a6040' : '#a07a56')); }
    // wheels
    for (const [u, v] of [[-0.22, -0.24], [0.22, -0.24], [-0.22, 0.24], [0.22, 0.24]]) { const [wx, wy] = iso(c.x + (along ? s * u : v), c.y + (along ? v : s * u), 3); ellipse(ctx, wx, wy, 3.2, 4.2, dim('#5a4030')); }
    // driver
    walker(ctx, ...at(-0.08), { dir: c.dir, seed: (c.seed || 0) + 3, pose: 'walk', kind: 'townsfolk' });
  };
}

function drawResponder() {
  return (ctx, c, t = 0) => {
    const [bx, by] = [c.x, c.y];
    const along = ALONG_X[c.dir], s = SIGN[c.dir];
    const at = (u, v = 0) => (along ? [bx + s * u, by + v * c.kerb] : [bx + v * c.kerb, by + s * u]);
    const pose = c.served ? 'stand' : 'walk';
    if (c.kind === 'fire') { // bucket brigade with hose cart
      for (const [u, v, sd] of [[0.35, 0, 1], [0.12, 0.1, 2], [-0.12, 0, 3], [-0.36, 0.1, 4]]) {
        const w = walker(ctx, ...at(u, v), { dir: c.dir, seed: sd, pose, kind: 'brigade', top: '#b5563a' });
        if (sd === 1) light(ctx, w.px, w.py);
      }
      // hand-drawn hose cart / water barrel, in grid squares (box() calls iso itself, like the freight wagon above)
      const [gx, gy] = at(0.22, 0.18);
      box(ctx, gx - 0.16, gy - 0.1, 0.32, 0.2, 5, faceCols(dim('#8a5a3a')), 0);
      const [tx, ty] = iso(gx, gy, 5);
      ellipse(ctx, tx, ty, 5, 3, dim('#6a4a32')); // the water barrel on the cart's top
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(...iso(...at(-0.45, 0.2), 0)); ctx.lineTo(...iso(...at(-0.45, 0.2), 16)); ctx.stroke();
      if (night() && c.on) glow(ctx, ...iso(gx, gy, 8), 24, alpha('#ffb86a', 0.4 * darkness()));
    } else if (policeHow() === 'unit') { // posse across the road
      const crew = [0.32, 0.1, -0.12, -0.34].map((v, i) => [at(0.06, v), () => {
        const w = walker(ctx, ...at(0.06, v), { dir: c.dir, seed: 31 + i, pose, kind: 'sheriff', top: '#5a4632', cap: 'rifle' });
        if (i === 1 && night()) light(ctx, w.px, w.py);
      }]);
      crew.sort((p, q) => p[0][0] + p[0][1] - (q[0][0] + q[0][1])).forEach(([, draw]) => draw());
      // a horse held nearby
      const [hx, hy] = at(-0.35, -0.35); box(ctx, hx - 0.12, hy - 0.1, 0.24, 0.2, 6, faceCols(dim('#6a4e34')), 4);
    } else { // sheriff and deputy at kerb
      walker(ctx, ...at(0.12, 0), { dir: c.dir, seed: 21, pose, kind: 'sheriff', top: '#5a4632' });
      walker(ctx, ...at(-0.16, 0.08), { dir: c.dir, seed: 22, pose, kind: 'sheriff', top: '#6a5a48' });
      if (night()) { const [lx, ly] = iso(...at(0.18, 0.05), 0); glow(ctx, lx, ly - 14, 20, alpha('#ffb86a', 0.4 * darkness())); ellipse(ctx, lx, ly - 14, 1.4, 2.4, '#ffc87a'); }
    }
    const [cx, cy] = iso(bx, by);
    return { id: c.id, x0: cx - 26, y0: cy - 36, x1: cx + 26, y1: cy + 10 };
  };
}

const STREET = 0.5;
function eraRoster(city) {
  const thin = (n) => n * STREET;
  return {
    car: { ...city.car, quiet: thin(city.car.quiet), perBusy: thin(city.car.perBusy), most: thin(city.car.most), speed: 0.62, lit: true, draw: drawWalker() },
    walker: { ...city.walker, crossing: 'gap', lit: true, draw: drawPathWalker },
    lorry: { ...city.lorry, lit: true, draw: drawFreightWagon() },
    bus: { ...city.bus, lit: false, draw: drawStagecoach() },
    call: { ...city.call, rush: 1.6, lit: true, draw: drawResponder(), get blocks() { return { fire: 'lane', police: policeHow() === 'unit' ? 'street' : 'lane' }; } },
  };
}

export { eraRoster, walker, walkedOf, drawPathWalker, STREET };
