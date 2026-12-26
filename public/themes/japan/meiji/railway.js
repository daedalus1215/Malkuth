// Meiji's narrow-gauge railway (docs/grills/asia-meiji.md M25n, M46): the 3'6" (1067 mm) line introduced in 1872,
// drawn over Town flow's shared railway rules via rail.js useRailArt and train.js useTrainArt.
//   Track: narrower 3'6" gauge on warm stone ballast, dark timber sleepers, and timber planked level-crossing decks.
//   Train: a small British-built black steam tank engine (side water tanks, brass steam dome, tall chimney puffing
//     steam, red buffer beam, oil headlamp) hauling wooden open and box wagons loaded with silk bales, coal or crates.
//   By the line: red-brick engine sheds with grey tiled roofs and smoke louvres; timber buffer beams; and level
//     crossings with a tile-roofed wooden keeper's hut, a hand-lowered black-and-white striped bar, and a gas lantern.
import { iso, ellipse, poly, glow, alpha, shade, softShadow, faceCols } from '../../../draw.js';
import { box as ibox, stroke, inkOf } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls } from '../../../fieldguide/japan.js';
import { fbox, onFace, frameOf } from '../../city/js/frame.js';
import { obox, oside } from '../../city/js/train.js';

const night = () => darkness() > 0.3;

const MEIJI_RAIL = {
  gauge: 0.11, // 3'6" narrow gauge (vs City's 0.15 standard gauge)
  width: 0.3,
  sleeperWidth: 0.23,
  panelWidth: 0.38,
  ballast: '#9d9486',
  ballastEdge: '#7d7568',
  sleeper: '#5e432c',
  panel: '#856544', // timber planks across the macadam street
  steel: '#464c54',
  shine: '#c5cbd2',
  railWidth: 1.5,
};

/** Draws a British-built Meiji steam tank locomotive or a wooden freight wagon along P, clipped to [lo, hi]. */
function drawMeijiCar(ctx, c, P, lo, hi, t, moving) {
  const h = c.len / 2;
  const cut = (u0, u1) => [Math.max(u0, lo), Math.min(u1, hi)];
  const cbox = (u0, u1, w, z0, z1, col) => { const [a, b] = cut(u0, u1); if (b > a) obox(ctx, P, a, b, w, z0, z1, col); };
  const [sx, sy] = iso(P.cx, P.cy);
  const [a0, a1] = cut(-h, h);
  if (a1 <= a0) return null;
  softShadow(ctx, sx + 2, sy + 2, 11 + 9 * (a1 - a0), 7, 0.26 * (1 - darkness() * 0.5));
  const iron = dim('#24272c');
  const frame = dim('#363a42');
  cbox(-h + 0.04, h - 0.04, 0.11, 0.6, 2.4, iron); // narrow-gauge wheelset & motion
  cbox(-h, h, 0.135, 2.4, 3.6, frame); // underframe

  if (c.kind === 'loco') {
    // Small British-built 2-4-0T / 0-6-0T black tank engine (Shimbashi–Yokohama 1872)
    const black = dim('#22252b');
    const tank = dim('#2b3038');
    const red = dim('#b8342a');
    const brass = dim(mat('brass'));
    // red buffer beams fore and aft
    cbox(h - 0.04, h, 0.14, 2.2, 4.2, red);
    cbox(-h, -h + 0.04, 0.14, 2.2, 4.2, red);
    // rear cab & coal bunker
    cbox(-h + 0.04, -0.05, 0.145, 3.6, 13.8, black);
    cbox(-h + 0.02, -0.03, 0.155, 13.8, 14.8, dim('#484e58'));
    const [g0, g1] = cut(-h + 0.09, -0.09);
    oside(ctx, P, 0.146, g0, g1, 8.8, 12.4, night() ? '#ffe29a' : dim(mat('glass')));
    // boiler barrel & side water tanks
    cbox(-0.05, h - 0.06, 0.105, 4.4, 10.6, black);
    cbox(-0.05, h - 0.18, 0.142, 3.6, 8.4, tank);
    const [l0, l1] = cut(-0.03, h - 0.2);
    oside(ctx, P, 0.143, l0, l1, 5.6, 6.3, red); // fine red lining stripe on side tank
    // gleaming brass steam dome in the middle of the boiler
    if (lo <= 0.12 && hi >= 0.12) {
      const [dx, dy] = iso(P.cx + P.ux * 0.12, P.cy + P.uy * 0.12, 10.6);
      ellipse(ctx, dx, dy - 1.8, 2.4, 3, brass);
    }
    // tall copper-capped chimney near the smokebox front, puffing white steam
    const chU = h - 0.14;
    if (lo <= chU && hi >= chU) {
      const [cx, cy] = iso(P.cx + P.ux * chU, P.cy + P.uy * chU, 10.6);
      ctx.fillStyle = black;
      ctx.fillRect(cx - 1.5, cy - 6.5, 3, 6.5);
      ellipse(ctx, cx, cy - 6.6, 2.1, 1, brass);
      for (let i = 0; i < 4; i++) {
        const k = ((moving ? t * 2.1 : t * 0.5) + i / 4) % 1;
        const r = moving ? 2.2 + k * 4.6 : 1.5 + k * 2.2;
        ellipse(ctx, cx - P.ux * k * (moving ? 9 : 3), cy - 8 - k * (moving ? 16 : 9), r, r * 0.72, `rgba(242,244,246,${(moving ? 0.62 : 0.35) * (1 - k)})`);
      }
    }
    // brass oil headlamp on the smokebox front
    if (hi >= h - 0.02) {
      const [lx, ly] = iso(P.cx + P.ux * (h - 0.02), P.cy + P.uy * (h - 0.02), 6.5);
      ellipse(ctx, lx, ly, 1.5, 1.5, night() ? '#fff3c4' : brass);
      if (night()) glow(ctx, ...iso(P.cx + P.ux * (h + 0.75), P.cy + P.uy * (h + 0.75), 2), 28, alpha('#ffe8a6', 0.48 * darkness()), 0.55);
    }
  } else if (c.kind === 'van' || c.kind === 'tank') {
    // Covered wooden goods van (grey-brown or oxide-red timber planking with curved canvas roof)
    const wood = dim(c.kind === 'tank' ? '#6d4c38' : '#7c3a2d');
    cbox(-h + 0.03, h - 0.03, 0.14, 3.6, 10.8, wood);
    cbox(-h + 0.02, h - 0.02, 0.148, 10.8, 11.7, dim('#96928a'));
    const [d0, d1] = cut(-0.1, 0.1);
    oside(ctx, P, 0.141, d0, d1, 4.2, 10.2, shade(wood, 0.78));
  } else {
    // Open wooden planked wagon carrying raw-silk bales, wooden crates, or coal
    const plank = dim('#8a6542');
    cbox(-h + 0.03, h - 0.03, 0.14, 3.6, 7.4, plank);
    const loadCol = c.kind === 'hopper' ? dim('#2a2c32') : dim(c.two ? '#efeae0' : '#c9a06c');
    cbox(-h + 0.07, h - 0.07, 0.11, 7.4, 10.2, loadCol);
  }
  return { x0: sx - 24, y0: sy - 24, x1: sx + 24, y1: sy + 12 };
}

/** Meiji red-brick engine shed with white quoins, grey tiled gable roof and ridge smoke louvre. */
function drawMeijiShed(ctx, at, side) {
  const f = frameOf(at, 1, side);
  const brick = dim(mat('brick'));
  const tile = dim(mat('tile'));
  const H = 18, RIDGE = 27;
  fbox(ctx, f, 0.07, 0.08, 0.93, 0.96, H, { top: tile, left: shade(brick, 0.88), right: shade(brick, 0.7) });
  fbox(ctx, f, 0.05, 0.06, 0.95, 0.98, 1.2, faceCols(dim(mat('mortar'))), H);
  const facePoly = (pts, fill, ink) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    stroke(ctx, ink, 0.8);
  };
  const gable = (v) => facePoly([iso(...f(0.07, v), H + 1.2), iso(...f(0.93, v), H + 1.2), iso(...f(0.5, v), RIDGE)], shade(brick, side < 2 ? 0.88 : 0.74), brick);
  const slope = (u) => facePoly([iso(...f(u, 0.03), H + 0.6), iso(...f(u, 1), H + 0.6), iso(...f(0.5, 1), RIDGE + 0.5), iso(...f(0.5, 0.03), RIDGE + 0.5)],
    shade(tile, u < 0.5 === (side === 0 || side === 3) ? 0.84 : 1), tile);
  if (side < 2) gable(0.08); else gable(0.96);
  const near = (u) => { const [gx, gy] = f(u, 0.5); return gx + gy; };
  for (const u of [0, 1].sort((a, b) => near(a) - near(b))) slope(u);
  // raised timber smoke vent along the ridge
  fbox(ctx, f, 0.4, 0.3, 0.6, 0.75, 2.5, faceCols(dim(mat('darkwood'))), RIDGE - 0.5);
  // arched loco doorway
  onFace(ctx, f, side, 0.08, 0.25, 0.75, 0, 13.5, dim('#231e1b'));
  onFace(ctx, f, side, 0.08, 0.23, 0.77, 13.5, 15, dim(mat('mortar')));
  if (side < 2 && night()) glow(ctx, ...iso(...f(0.5, 0.03), 15), 20, alpha(mat('lampLight'), 0.4 * darkness()));
}

/** Heavy baulk-timber buffer stop at the end of a short siding. */
function drawMeijiBuffers(ctx, at, side) {
  const f = frameOf(at, 1, side);
  const wood = faceCols(dim(mat('timber')));
  const iron = faceCols(dim(mat('iron')));
  for (const u of [0.3, 0.7]) fbox(ctx, f, u - 0.045, 0.74, u + 0.045, 0.84, 5.2, wood);
  fbox(ctx, f, 0.2, 0.72, 0.8, 0.79, 3.2, wood, 4.4);
  for (const u of [0.33, 0.67]) fbox(ctx, f, u - 0.045, 0.66, u + 0.045, 0.72, 2, iron, 5);
}

/**
 * Meiji level crossing (M46): a tile-roofed wooden keeper's hut beside the first post, a hand-lowered black-and-white
 * striped bamboo/timber bar on a counterweight pivot, and a warm oil/gas warning lantern.
 */
function drawMeijiBarrier(ctx, b, k, on, t, idx = 0) {
  const [px, py] = b.post;
  if (idx === 0) {
    // small tile-roofed wooden crossing keeper's hut set just back from the post onto the verge
    const hx = px - b.arm[0] * 0.34 - (b.arm[1] ? 0.24 : 0);
    const hy = py - b.arm[1] * 0.34 - (b.arm[0] ? 0.24 : 0);
    walls(ctx, hx - 0.18, hy - 0.18, 0.36, 0.36, 0, 9.5, 'timber', { posts: false });
    roof(ctx, [hx - 0.18, hy - 0.18, hx + 0.18, hy + 0.18], 9.5, 4.2, 0.06, 'tile');
    if (night()) glow(ctx, ...iso(hx, hy + 0.18, 5), 12, alpha(mat('lampLight'), 0.38 * darkness()));
  }
  const [x, y] = iso(px, py);
  const postCol = dim(mat('darkwood'));
  ctx.lineCap = 'round';
  ctx.strokeStyle = inkOf(postCol);
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 13); ctx.stroke();
  ctx.strokeStyle = postCol;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // hand-lowered black-and-white striped bamboo/timber bar with iron counterweight butt
  const th = (Math.PI / 2) * (1 - k);
  const z = 7.5;
  const reach = b.L * Math.cos(th);
  const [ex, ey] = iso(px + b.arm[0] * reach, py + b.arm[1] * reach, z + b.L * 28 * Math.sin(th));
  const [qx, qy] = [x, y - z];
  ctx.lineWidth = 3;
  ctx.strokeStyle = inkOf('#e8e4da');
  ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(ex, ey); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = i % 2 ? dim('#f2eee2') : dim('#23252a'); // Meiji black-and-white fumikiri stripes
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(qx + ((ex - qx) * i) / 5, qy + ((ey - qy) * i) / 5);
    ctx.lineTo(qx + ((ex - qx) * (i + 1)) / 5, qy + ((ey - qy) * (i + 1)) / 5);
    ctx.stroke();
  }
  // wooden X crossbuck sign & single oil/gas lantern (glowing red/amber when shut or after dark)
  ctx.strokeStyle = dim('#f4efe2');
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 3.2, y - 18); ctx.lineTo(x + 3.2, y - 14);
  ctx.moveTo(x + 3.2, y - 18); ctx.lineTo(x - 3.2, y - 14);
  ctx.stroke();
  const lampOn = on || night();
  const lampCol = on ? '#ff5436' : '#ffd88a';
  ibox(ctx, px - 0.04, py - 0.04, 0.08, 0.08, 3, faceCols(dim(mat('iron'))), 10);
  ellipse(ctx, x, y - 11.2, 1.6, 1.8, lampOn ? lampCol : dim(mat('glass')));
  if (lampOn) glow(ctx, x, y - 11.2, 11, alpha(lampCol, on ? 0.55 : 0.35 * darkness()));
}

const MEIJI_TRAIN = {
  car: drawMeijiCar,
  shed: drawMeijiShed,
  buffers: drawMeijiBuffers,
  barrier: drawMeijiBarrier,
};

export { MEIJI_RAIL, MEIJI_TRAIN, drawMeijiCar, drawMeijiShed, drawMeijiBuffers, drawMeijiBarrier };
