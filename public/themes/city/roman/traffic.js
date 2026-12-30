// Roman's traffic and responders (R14, R21–R23, R39): people on foot, porters with amphorae, mules with panniers
// and the odd litter in the street; a raeda (four-wheeled carriage drawn by two mules) for the bus; an ox cart
// (plaustrum) for the lorry; modelled or drawn tunics, togas and stolae on the paths; vigiles with a bucket line and
// hand siphon for an error; two lictors with fasces (or a unit of urban cohort soldiers across the road, by the Police
// setting) for one waiting on you.
import { iso, hash2, ellipse, poly, glow, alpha, softShadow, faceCols } from '../../../draw.js';
import { box } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { figure, flatStride } from '../../../fieldguide/figure.js';
import { mat } from '../../../fieldguide/japan.js';
import { busAt, ALONG_X, SIGN } from '../../../townflow/traffic.js';
import { modelledAt, peopleHow, policeHow } from './people.js';
import { drawMule } from './building.js';

const H = 12;
const T = (n) => dim(mat(n));
const FACING = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 };
const night = () => darkness() > 0.3;
const TUNICS = ['#e6dcc2', '#b5563a', '#c99a4a', '#5a6a8a', '#6f8a5a', '#8a6a4a', '#d9c9a8'];
const walkedOf = (gx, gy, dir) => SIGN[dir] * (ALONG_X[dir] ? gx : gy);
const modelled = (ctx, kind, gx, gy, dir, pose, o = {}) =>
  modelledAt(ctx, kind, gx, gy, { pose, facing: FACING[dir], walked: pose === 'walk' ? walkedOf(gx, gy, dir) : 0, ...o });

function walker(ctx, gx, gy, { dir = 'E', seed = 0, pose = 'walk', kind = null, top = null, cap = '' } = {}) {
  const [px, py] = iso(gx, gy);
  const off = hash2(seed, 13);
  const k = top || TUNICS[Math.floor(hash2(seed, 3) * TUNICS.length)];
  const kk = kind || (hash2(seed, 5) < 0.24 ? 'stola' : hash2(seed, 7) < 0.42 ? 'toga' : 'tunic');
  if (modelled(ctx, kk, gx, gy, dir, pose, { off, tint: k, cap })) return { f: null, px, py, modelled: true };
  const phase = pose === 'walk' ? flatStride(px, H, off * Math.PI * 2) : 0;
  return { f: figure(ctx, px, py, { who: `roman:${seed}:${kk}`, kit: { top: k, legs: [dim('#8a6a4a'), dim('#6a5038')], hat: kk === 'toga' ? '#f0e9d8' : null }, height: H, pose, phase, facing: FACING[dir], renderer: 'flat' }), px, py };
}
function light(ctx, px, py) {
  if (!night()) return;
  glow(ctx, px + 3, py - 12, 14, alpha('#ff9a40', 0.55 * darkness()));
  ellipse(ctx, px + 3, py - 12, 1.3, 2.2, '#ffc04a');
}

// ---------- street traffic ----------
function drawWalker() { return (ctx, c) => {
  const kind = hash2(c.seed, 11);
  if (kind > 0.82) { // mule with panniers
    const s = SIGN[c.dir];
    const [mx, my] = ALONG_X[c.dir] ? [c.x + s * 0.2, c.y] : [c.x, c.y + s * 0.2];
    const [sx, sy] = iso(mx, my);
    drawMule(ctx, sx, sy, { scale: 0.72, band: TUNICS[c.seed % TUNICS.length] });
    const [lx, ly] = ALONG_X[c.dir] ? [c.x + s * 0.45, c.y] : [c.x, c.y + s * 0.45];
    const w = walker(ctx, lx, ly, { dir: c.dir, seed: c.seed });
    light(ctx, w.px, w.py);
    return;
  }
  if (kind > 0.68) { // litter (lectica) with two bearers and a passenger (box takes grid squares, like the cart below)
    const along = ALONG_X[c.dir], s = SIGN[c.dir];
    const at = (u, v = 0) => (along ? [c.x + s * u, c.y + v] : [c.x + v, c.y + s * u]);
    const chair = () => {
      // two carrying poles along the way at shoulder height, then the chair on them and the passenger in it
      ctx.strokeStyle = dim('#5a4030'); ctx.lineWidth = 1.1; ctx.beginPath();
      for (const v of [-0.12, 0.12]) { const a = at(-0.4, v), b = at(0.4, v); ctx.moveTo(...iso(a[0], a[1], 8)); ctx.lineTo(...iso(b[0], b[1], 8)); }
      ctx.stroke();
      const [gx, gy] = at(0);
      box(ctx, gx - 0.16, gy - 0.14, 0.32, 0.28, 5, faceCols(dim('#8a5a34')), 8);
      box(ctx, gx - 0.18, gy - 0.16, 0.36, 0.32, 1.6, faceCols(dim('#b98f5a')), 13);
      const [hx, hy] = iso(gx, gy, 16);
      ellipse(ctx, hx, hy, 2.3, 2.5, dim('#e0b08a'));
      ellipse(ctx, hx, hy - 1.4, 2.4, 1.3, dim('#5a3b22'));
    };
    // far bearer, then poles and chair, then near bearer (larger x + y is nearer the viewer)
    const bearers = [-0.32, 0.32].map((u) => ({ p: at(u), sd: c.seed + Math.round(u * 10) })).sort((a, b) => (a.p[0] + a.p[1]) - (b.p[0] + b.p[1]));
    const bearer = ({ p, sd }) => { const w = walker(ctx, p[0], p[1], { dir: c.dir, seed: sd, pose: 'walk', top: '#6a5a48' }); light(ctx, w.px, w.py); };
    bearer(bearers[0]);
    chair();
    bearer(bearers[1]);
    return;
  }
  const porter = kind > 0.52;
  const w = walker(ctx, c.x, c.y, { dir: c.dir, seed: c.seed, kind: 'tunic', cap: porter ? 'amphora' : '' });
  if (porter && !w.modelled) {
    const [ax, ay] = iso(c.x, c.y, 5);
    ellipse(ctx, ax + 3, ay, 2.4, 3.6, dim('#b98f5a'));
  }
  light(ctx, w.px, w.py);
}; }

function drawPathWalker(ctx, w, x, y) {
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * w.k;
  const p = walker(ctx, x, y, { dir: w.dir, seed: 8001 + w.seed, pose: w.wait ? 'stand' : 'walk' });
  light(ctx, p.px, p.py);
  ctx.globalAlpha = was;
}

/** A raeda: four-wheeled carriage drawn by two mules, with a driver. */
function drawRaeda() {
  return (ctx, c) => {
    const [bx, by] = busAt(c);
    const along = ALONG_X[c.dir], s = SIGN[c.dir];
    const at = (u) => (along ? [bx + s * u, by] : [bx, by + s * u]);
    // two mules ahead
    for (const v of [-0.12, 0.12]) {
      const [mx, my] = along ? [bx + s * 0.38, by + v] : [bx + v, by + s * 0.38];
      const [sx, sy] = iso(mx, my);
      softShadow(ctx, sx + 2, sy + 1, 9, 4, 0.22 * (1 - darkness() * 0.5));
      box(ctx, mx - 0.1, my - 0.1, 0.2, 0.2, 5, faceCols(dim('#7a6044')), 4);
      box(ctx, mx + (along ? s * 0.12 : 0), my + (along ? 0 : s * 0.12), 0.09, 0.09, 3, faceCols(dim('#6a5238')), 7);
    }
    // carriage body and four wheels
    const [cx, cy] = iso(bx, by);
    const body = dim('#8a5a3a');
    box(ctx, bx - 0.18, by - 0.14, 0.36, 0.28, 8, faceCols(body), 5);
    for (const [u, v] of [[-0.13, -0.17], [0.13, -0.17], [-0.13, 0.17], [0.13, 0.17]]) {
      const [wx, wy] = iso(bx + (along ? s * u : v), by + (along ? v : s * u), 3);
      ellipse(ctx, wx, wy, 2.4, 3.2, dim('#5a4030'));
    }
    ctx.strokeStyle = T('timber'); ctx.lineWidth = 1; ctx.beginPath();
    if (along) { ctx.moveTo(...iso(bx + s * 0.16, by, 8)); ctx.lineTo(...iso(bx + s * 0.42, by, 7)); }
    else { ctx.moveTo(...iso(bx, by + s * 0.16, 8)); ctx.lineTo(...iso(bx, by + s * 0.42, 7)); }
    ctx.stroke();
    // driver
    const [dx, dy] = at(-0.1);
    const w = walker(ctx, dx, dy, { dir: c.dir, seed: (c.seed || 0) + 4, pose: c.served && c.pause > 0 ? 'stand' : 'walk', kind: 'tunic' });
    light(ctx, w.px, w.py);
  };
}

/** The lorry: an ox cart (plaustrum) loaded with amphorae, with its driver. */
function drawOxCart() {
  return (ctx, c) => {
    const s = SIGN[c.dir], along = ALONG_X[c.dir];
    const at = (u) => (along ? [c.x + s * u, c.y] : [c.x, c.y + s * u]);
    const [ox, oy] = at(0.34);
    const [oxs, oys] = iso(ox, oy);
    box(ctx, ox - 0.14, oy - 0.14, 0.28, 0.28, 7, faceCols(dim('#6a5238')), 3);
    box(ctx, ox + (along ? s * 0.14 : 0), oy + (along ? 0 : s * 0.14), 0.12, 0.12, 4, faceCols(dim('#5a4430')), 7);
    const [x, y] = at(-0.08);
    box(ctx, x - 0.26, y - 0.18, 0.5, 0.36, 3, faceCols(dim('#a8865a')), 4);
    for (const v of [-0.16, 0.16]) { const [wx, wy] = iso(along ? x : x + v, along ? y + v : y, 3); ellipse(ctx, wx, wy, 3.2, 4, dim('#5a4030')); }
    for (const u of [-0.16, 0.05, 0.24]) { // amphorae loaded
      const [ax, ay] = iso(...at(-0.04).map((v, i) => (i === 0 ? v + (along ? s * u : 0) : v + (along ? 0 : s * u))), 7);
      ellipse(ctx, ax, ay - 3, 2.8, 4.4, dim('#b98f5a'));
      ellipse(ctx, ax, ay - 7, 1.2, 1, dim('#8a6440'));
    }
    const [dx, dy] = at(-0.52);
    const w = walker(ctx, dx, dy, { dir: c.dir, seed: (c.seed || 0) + 3, pose: 'walk', kind: 'tunic' });
    light(ctx, w.px, w.py);
  };
}

// ---------- responders ----------
function drawResponder() {
  return (ctx, c, t = 0) => {
    const [bx, by] = [c.x, c.y];
    const along = ALONG_X[c.dir], s = SIGN[c.dir];
    const at = (u, v = 0) => (along ? [bx + s * u, by + v * c.kerb] : [bx + v * c.kerb, by + s * u]);
    const pose = c.served ? 'stand' : 'walk';
    if (c.kind === 'fire') { // vigiles: four running in with buckets, a hand siphon and hooks
      for (const [u, v, sd] of [[0.35, 0, 1], [0.12, 0.1, 2], [-0.12, 0, 3], [-0.36, 0.1, 4]]) {
        const w = walker(ctx, ...at(u, v), { dir: c.dir, seed: sd, pose, kind: 'vigile', top: '#a84a35' });
        if (sd === 1) light(ctx, w.px, w.py);
      }
      const [gx, gy] = at(0.25, 0.18); // the hand siphon pump beside the runners, in grid squares (box() calls iso itself, like the cart above)
      box(ctx, gx - 0.16, gy - 0.1, 0.32, 0.2, 5, faceCols(dim('#8a5a3a')), 0); // its body on the ground
      box(ctx, gx - 0.055, gy - 0.055, 0.11, 0.11, 4, faceCols(dim('#7a6a52')), 5); // its tank on top
      ctx.strokeStyle = T('darkwood'); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(...iso(...at(-0.5, 0.2), 0)); ctx.lineTo(...iso(...at(-0.5, 0.2), 19)); ctx.stroke(); // long hook
      if (night() && c.on) glow(ctx, ...iso(gx, gy, 8), 26, alpha('#ff9a40', 0.45 * darkness()));
    } else if (policeHow() === 'unit') { // urban cohort squad across the road
      const zoom = (ctx.getTransform?.().a || 1) / (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1);
      const fl = 0.86 + 0.14 * Math.sin(t * 6.3 + c.seed);
      const a = (0.3 + 0.32 * darkness()) * fl * (c.served ? 1 : 0.65);
      glow(ctx, ...iso(...at(-0.05, -0.5), 0), Math.max(54, 22 / Math.max(zoom, 0.05)), `rgba(255,170,80,${a.toFixed(3)})`, 0.55);
      const crew = [0.32, 0.1, -0.12, -0.34].map((v, i) => [at(0.06, v), () => {
        const w = walker(ctx, ...at(0.06, v), { dir: c.dir, seed: 31 + i, pose, kind: 'soldier', top: '#a83a2c', cap: 'police' });
        if (i === 1 && night()) light(ctx, w.px, w.py);
      }]);
      crew.sort((p, q) => p[0][0] + p[0][1] - (q[0][0] + q[0][1])).forEach(([, draw]) => draw());
      const [sx, sy] = iso(...at(-0.3, -0.45), 0);
      ctx.fillStyle = T('darkwood'); ctx.fillRect(sx - 0.8, sy - 36, 1.6, 36);
      poly(ctx, [[sx - 8, sy - 34], [sx + 8, sy - 34], [sx + 8, sy - 22], [sx - 8, sy - 22]], dim('#a83a2c'));
      ellipse(ctx, sx, sy - 28, 3.2, 3.2, dim('#d9b24a'));
    } else { // two lictors at the kerb with fasces
      walker(ctx, ...at(0.12, 0), { dir: c.dir, seed: 21, pose, kind: 'lictor', top: '#efe8d6' });
      walker(ctx, ...at(-0.16, 0.08), { dir: c.dir, seed: 22, pose, kind: 'lictor', top: '#efe8d6' });
      if (night()) { const [lx, ly] = iso(...at(0.18, 0.05), 0); glow(ctx, lx, ly - 14, 22, alpha('#ffb060', 0.45 * darkness())); ellipse(ctx, lx, ly - 14, 1.4, 2.4, '#ffc46a'); }
    }
    const [cx, cy] = iso(bx, by);
    return { id: c.id, x0: cx - 26, y0: cy - 36, x1: cx + 26, y1: cy + 10 };
  };
}

const STREET = 0.5;
function eraRoster(city) {
  const thin = (n) => n * STREET;
  return {
    car: { ...city.car, quiet: thin(city.car.quiet), perBusy: thin(city.car.perBusy), most: thin(city.car.most), speed: 0.55, lit: true, draw: drawWalker() },
    walker: { ...city.walker, crossing: 'zebra', lit: true, draw: drawPathWalker },
    lorry: { ...city.lorry, lit: true, draw: drawOxCart() },
    bus: { ...city.bus, lit: false, draw: drawRaeda() },
    call: { ...city.call, rush: 1.6, lit: true, draw: drawResponder(), get blocks() { return { fire: 'lane', police: policeHow() === 'unit' ? 'street' : 'lane' }; } },
  };
}

export { eraRoster, walker, walkedOf, drawPathWalker, STREET };
