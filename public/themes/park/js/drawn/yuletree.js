// The yule tree, drawn (Field guide): the square's Christmas tree, standing in its fountain from the first of December
// to Twelfth Night, or all winter when winter's chosen (seasons.js yuleOn; grounds.js drawCenter draws it in the
// fountain's place). Its frames as its Blender strip's (lit0 to lit3: its lights twinkling, four steps round).
//
// The fountain's round stone basin, frozen over, its rim outlined; a fir of five tiers in the season's needles (the
// pine's, tree.js: unlined, as greenery is), lit from the left; a string of coloured bulbs round each tier's skirt;
// a gold star at its tip; presents on the ice at its foot. The bulbs and the star are its lights: each its own colour
// once it's dark enough (Field guide's lit()), its glow recorded (light()); a quarter of the bulbs dark at any one
// frame, a different quarter each frame, so the string twinkles. Snow in winter (snowy()): on the top tier's slopes,
// in a fringe along what shows of each tier below the next, and along the basin's rim; never on what's lit, nor on
// the presents' paper.
import { iso, shade, alpha, softShadow, hash2 } from '../../../../draw.js';
import { dim, lit, light, darkness } from '../../../../fieldguide/dim.js';
import { inkPoly, box, stroke } from '../../../../fieldguide/ink.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { PALETTE } from '../palette.js';
import { greensOf, BARK } from './tree.js';
import { drum } from './arcade.js';

const META = { kind: 'scenery', size: 2, height: 2.1, frames: ['lit0', 'lit1', 'lit2', 'lit3'] };

const STONE = '#b9b2a4'; // (the fountain's, as the arcade's stone)
const ICE = '#cfe4ea';
const STAR = '#ffd45a';
// the bulbs' colours, as the Blender strip kept them: red, yellow, blue, green
const BULBS = ['#fd806a', '#f6e07e', '#77a8e1', '#8bef9a'];
const PAPER = ['#d8423a', '#4f7fc4', '#3f9a5a', '#f4efe4', '#b892ff']; // (the presents' wrapping)
const R = 1.2; // (the basin's radius, in tiles: the fountain's, near enough its whole footprint)
const RIM = 6; // (its rim's height, pixels)
const ICE_Z = 4; // (the ice, a little under the rim)
// the tiers, bottom up: half its width, its foot and its tip (pixels over the ground)
const TIERS = [[47, 10, 33], [39, 23, 46], [30, 36, 58], [21, 48, 70], [12, 60, 81]];
const TIP = 84; // (the star's middle)
// the presents, back to front: where each is on the ice (x, y on the map), its size a side, its height, its paper
const PRESENTS = [[-0.5, 0.55, 0.2, 5, 0], [-0.2, 0.72, 0.14, 3, 1], [0.75, -0.05, 0.18, 4, 2], [0.05, 0.75, 0.17, 4, 4],
  [0.55, 0.5, 0.24, 6, 3]];

/** A ring of points round the basin's middle at z up, r tiles across. */
const ring = (r, z, n = 24) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return iso(r * Math.cos(a), r * Math.sin(a), z);
});

/** The fountain's basin, frozen: its stone rim (snow along its top in winter), the ice inside it. */
function basin(ctx) {
  drum(ctx, 0, 0, R, 0, RIM, dim(STONE), { top: false });
  const top = ring(R, RIM);
  inkPoly(ctx, top, dim(shade(STONE, 1.08)), dim(STONE));
  snowy(ctx, top, { fill: dim(STONE) });
  // its inside: the far wall in shade, the ice a little down
  const inner = ring(R - 0.14, RIM);
  inkPoly(ctx, inner, dim(shade(STONE, 0.62)), dim(STONE));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...inner[0]);
  for (const p of inner.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.clip();
  const ice = ring(R - 0.14, ICE_Z);
  ctx.beginPath();
  ctx.moveTo(...ice[0]);
  for (const p of ice.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = dim(ICE);
  ctx.fill();
  ctx.restore();
}

/** A present on the ice at (x, y) on the map, s tiles a side, h high, wrapped in paper, a ribbon round it. */
function present(ctx, x, y, s, h, paper) {
  const p = dim(paper);
  const ribbon = dim(paper === PAPER[3] ? '#d8423a' : '#f6e07e');
  box(ctx, x - s / 2, y - s / 2, s, s, h, { top: shade(p, 1.12), left: p, right: shade(p, 0.78), bare: true }, ICE_Z);
  ctx.beginPath(); // (its ribbon, over its top and down its two faces toward you)
  const z = ICE_Z + h;
  for (const [a, b] of [[iso(x, y - s / 2, z), iso(x, y + s / 2, z)], [iso(x - s / 2, y, z), iso(x + s / 2, y, z)],
    [iso(x, y + s / 2, z), iso(x, y + s / 2, ICE_Z)], [iso(x + s / 2, y, z), iso(x + s / 2, y, ICE_Z)]]) {
    ctx.moveTo(...a);
    ctx.lineTo(...b);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = ribbon;
  ctx.stroke();
}

/** Where along a tier's skirt (half width w, foot f, its sag toward you) s is, from -1 (its left) to 1: [x, y]. */
const skirt = (w, f, sag, s) => [s * w, -f + sag * (1 - s * s)];

/** A tier's outline (half width w, foot f, tip t, pixels, its skirt sagging sag toward you), as a path. */
function tierPath(ctx, w, f, t, sag) {
  ctx.beginPath();
  ctx.moveTo(0, -t);
  ctx.lineTo(-w, -f);
  ctx.quadraticCurveTo(-w * 0.5, -f + sag, 0, -f + sag);
  ctx.quadraticCurveTo(w * 0.5, -f + sag, w, -f);
  ctx.closePath();
}

/**
 * One tier of the fir (half width w, foot f, tip t, pixels), in greens cs (its shade first), and its snow: the top
 * one's on its upper slopes; one with another over it (over: that one's [w, f]), along what shows of it below that
 * one's skirt, a wavy fringe, kept inside its own outline.
 */
function tier(ctx, w, f, t, cs, over = null) {
  const [shadeC, body] = [cs[0], cs[cs.length - 1]];
  const sag = w * 0.22;
  tierPath(ctx, w, f, t, sag);
  ctx.fillStyle = dim(body);
  ctx.fill();
  ctx.beginPath(); // (its right side, in shade)
  ctx.moveTo(0, -t);
  ctx.lineTo(w * 0.12, -f + sag);
  ctx.quadraticCurveTo(w * 0.55, -f + sag, w, -f);
  ctx.closePath();
  ctx.fillStyle = dim(shadeC);
  ctx.fill();
  if (!over) {
    const k = 0.5;
    const at = (u) => -t + (t - f) * u;
    snowy(ctx, [[0, -t], [w * k, at(k)], [w * 0.2, at(k * 0.85)], [-w * 0.25, at(k * 1.05)], [-w * k, at(k)]]);
    return;
  }
  const [w2, f2] = over;
  const sag2 = w2 * 0.22;
  const n = 8;
  const along = Array.from({ length: n + 1 }, (_, i) => skirt(w2, f2, sag2, -1 + (2 * i) / n));
  const fringe = along.map(([x, y], i) => [x, y + 2.2 + hash2(i, f) * 2.4]).reverse();
  ctx.save();
  tierPath(ctx, w, f, t, sag);
  ctx.clip();
  snowy(ctx, [...along.map(([x, y]) => [x, y - 1]), ...fringe]);
  ctx.restore();
}

/**
 * Whether bulb n is on at frame phase (0-3): three in four of them, a different quarter dark each frame, scattered
 * (not every fourth in a row), so the string twinkles rather than chases.
 */
const bulbOn = (n, phase) => (n * 3 + Math.floor(n / 4) + phase) % 4 !== 0;

/** The bulbs round a tier's skirt (half width w, foot f), the first numbered n0: lit or dark at phase. Returns how many. */
function bulbs(ctx, w, f, n0, phase) {
  const sag = w * 0.22;
  const n = Math.max(3, Math.round(w / 5.5));
  for (let i = 0; i < n; i++) {
    const s = -0.92 + (1.84 * i) / (n - 1);
    const [x, y] = skirt(w, f, sag, s);
    const p = [x, y - 1.6];
    const k = n0 + i;
    const c = BULBS[k % BULBS.length];
    const on = bulbOn(k, phase);
    ctx.beginPath();
    ctx.arc(p[0], p[1], 1.5, 0, Math.PI * 2);
    ctx.fillStyle = on ? lit(c) : dim(shade(c, 0.42));
    ctx.fill();
    stroke(ctx, on ? lit(c) : dim(shade(c, 0.42)), 0.6);
    if (on) light(p, 6, alpha(c, 0.5));
  }
  return n;
}

/** The star at the tip: five points, gold, lit after dark, outlined, its glow recorded. */
function star(ctx) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 2.4 : 5.6;
    pts.push([Math.cos(a) * r, -TIP + Math.sin(a) * r]);
  }
  inkPoly(ctx, pts, lit(STAR), dim(STAR), 0.8);
  light([0, -TIP], 16, alpha(PALETTE.lights, 0.6));
}

function draw(ctx, { frame = 'lit0' } = {}) {
  const phase = Number(/(\d)$/.exec(frame)?.[1] || 0) % 4;
  basin(ctx);
  // (its shadow on the ice, its trunk, the fir tier by tier and its bulbs, the star, then the presents in front of it)
  softShadow(ctx, 3, -ICE_Z + 1, 34, 13, 0.3 * (1 - darkness() * 0.6));
  ctx.fillStyle = dim(BARK);
  ctx.fillRect(-2.5, -12, 5, 8);
  const cs = greensOf('needle');
  let n = 0;
  for (const [i, [w, f, t]] of TIERS.entries()) {
    tier(ctx, w, f, t, cs, TIERS[i + 1] || null);
    n += bulbs(ctx, w, f, n, phase);
  }
  star(ctx);
  for (const [x, y, s, h, c] of PRESENTS) present(ctx, x, y, s, h, PAPER[c]);
}

export { META, BULBS, STAR, bulbOn, draw };
