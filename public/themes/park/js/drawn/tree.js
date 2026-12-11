// Trees, drawn (Field guide): an oak and a pine (its frames, as its Blender strip's: oak, pine), the wild ones about the
// park and the ones you build. Round and unlined, as City's are (fieldguide/ink.js: trees and the ground get none), in
// the season's greens (palette.js greenery) lit from the upper left: an oak in leaf, blossom on it in spring, turning
// in clumps in autumn, bare twigs under the snow in winter; a pine in its needles all year, snow on each tier. Its
// crowns and their snow are the other planting's too (the bush, the garden's topiary, the picnic lawn's tree).
import { rgb, rr, ellipse, softShadow, hash2 } from '../../../../draw.js';
import { dim, darkness } from '../../../../fieldguide/dim.js';
import { snowy } from '../../../../fieldguide/snow.js';
import { greenery } from '../palette.js';
import { SEASON } from '../seasons.js';

const META = { kind: 'scenery', height: 1.7, frames: ['oak', 'pine'] };

const BARK = '#7a5a40';
const lum = (c) => { const [r, g, b] = rgb(c); return 0.3 * r + 0.59 * g + 0.11 * b; };
/** A role's greens in season, darkest first (its shade, its body, where the light catches it: the rest between). */
const greensOf = (role, season = SEASON) => [...(greenery(role, season) || greenery(role, 'summer'))].sort((a, b) => lum(a) - lum(b));
/** Whether an oak's (or a bush's) leaves are down in season: winter's are bare twigs. */
const bare = (season = SEASON) => season === 'winter';

/** The soft shadow at a tree's foot (x, y), r across, fading as it darkens (no sun to cast it). */
const shadowAt = (ctx, x, y, r, a = 0.35) => softShadow(ctx, x + r * 0.27, y, r, r * 0.4, a * (1 - darkness() * 0.6));

/**
 * Snow on a round crown's top (its middle (x, y), rx by ry): the upper part of it, down to depth of the way to its
 * middle (0 its top, 1 its middle), wavy along its foot (seed: how). Only in winter, as snow's set (fieldguide/snow.js).
 */
function crownSnow(ctx, x, y, rx, ry, seed = 0, depth = 0.82) {
  const pts = [];
  const a0 = Math.asin(Math.min(1, Math.max(0, 1 - depth))); // (where its foot meets the crown's edge)
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI + a0 + (i / 8) * (Math.PI - 2 * a0);
    pts.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]);
  }
  const half = Math.cos(a0) * rx;
  for (let i = 4; i >= 0; i--) {
    const u = x - half + (i / 4) * half * 2;
    pts.push([u, y - ry * (1 - depth) + (hash2(i, seed + 3) - 0.5) * ry * 0.35]);
  }
  return snowy(ctx, pts);
}

/**
 * A round crown of radius r at (x, y) on the screen, in role's greens: its shaded side down to the lower right, its
 * body, the light on its upper left (City's canopy); autumn's other colours in clumps, spring's blossom over it.
 */
function crown(ctx, x, y, r, role = 'leaf', season = SEASON, seed = 0) {
  const cs = greensOf(role, season);
  const [shade, light] = [cs[0], cs[cs.length - 1]];
  const body = cs[Math.floor((cs.length - 1) / 2)];
  ellipse(ctx, x + r * 0.1, y + r * 0.08, r, r * 0.95, dim(shade));
  ellipse(ctx, x - r * 0.1, y - r * 0.08, r * 0.86, r * 0.8, dim(body));
  for (let i = 0; i < cs.length - 3; i++) { // (autumn's: the turning leaves, in clumps)
    const a = hash2(i, seed + 5) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.4, r * 0.42, r * 0.36, dim(cs[cs.length - 2 - i]));
  }
  ellipse(ctx, x - r * 0.36, y - r * 0.38, r * 0.4, r * 0.34, dim(light));
  const blossom = role === 'leaf' ? greenery('blossom', season) : null;
  if (blossom) {
    for (let i = 0; i < 11; i++) {
      const a = hash2(i, seed + 7) * Math.PI * 2;
      const d = Math.sqrt(hash2(i, seed + 11)) * r * 0.78;
      ellipse(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, r * 0.12, r * 0.1, dim(blossom[i % blossom.length]));
    }
  }
}

/** An oak, its foot at (x, y), s its size: in leaf, or bare under the snow in winter. */
function oak(ctx, x, y, s = 1, season = SEASON, seed = 0) {
  shadowAt(ctx, x, y, 15 * s);
  if (bare(season)) {
    const [twig, branch] = greensOf('leaf', season).reverse();
    rr(ctx, x - 1.8 * s, y - 20 * s, 3.6 * s, 20 * s, 1.5 * s, dim(BARK));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = dim(branch);
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    for (const [a, b, c, d] of [[0, -18, -9, -31], [0, -17, 9, -34], [0, -20, -2, -40], [0, -15, 11, -25], [0, -14, -12, -23]]) {
      ctx.moveTo(x + a * s, y + b * s);
      ctx.lineTo(x + c * s, y + d * s);
    }
    ctx.stroke();
    ctx.globalAlpha *= 0.55; // (the twigs, a haze round the boughs)
    ellipse(ctx, x, y - 30 * s, 12.5 * s, 11.5 * s, dim(twig));
    ctx.restore();
    crownSnow(ctx, x - 0.5 * s, y - 31 * s, 10 * s, 8.5 * s, seed, 0.45); // (on the boughs' tops)
    return;
  }
  rr(ctx, x - 1.8 * s, y - 16 * s, 3.6 * s, 16 * s, 1.5 * s, dim(BARK));
  crown(ctx, x, y - 29 * s, 13 * s, 'leaf', season, seed);
}

// a pine's tiers, bottom up: half its width, its foot and its tip (pixels over the ground)
const TIERS = [[20, 9, 27], [16, 19, 36], [11, 29, 46]];
/** A pine, its foot at (x, y), s its size: three tiers of needles, the light on their left, snow on each in winter. */
function pine(ctx, x, y, s = 1, season = SEASON) {
  shadowAt(ctx, x, y, 14 * s);
  rr(ctx, x - 1.6 * s, y - 10 * s, 3.2 * s, 10 * s, 1.2 * s, dim(BARK));
  const cs = greensOf('needle', season);
  const [shade, body] = [cs[0], cs[cs.length - 1]];
  for (const [w0, f0, t0] of TIERS) {
    const [w, f, t] = [w0 * s, y - f0 * s, y - t0 * s];
    const sag = w * 0.22; // (its skirt, curving down toward you)
    ctx.beginPath();
    ctx.moveTo(x, t);
    ctx.lineTo(x - w, f);
    ctx.quadraticCurveTo(x - w * 0.5, f + sag, x, f + sag);
    ctx.quadraticCurveTo(x + w * 0.5, f + sag, x + w, f);
    ctx.closePath();
    ctx.fillStyle = dim(body);
    ctx.fill();
    ctx.beginPath(); // (its right side, in shade)
    ctx.moveTo(x, t);
    ctx.lineTo(x + w * 0.12, f + sag);
    ctx.quadraticCurveTo(x + w * 0.55, f + sag, x + w, f);
    ctx.closePath();
    ctx.fillStyle = dim(shade);
    ctx.fill();
    const k = 0.55; // (snow, on its upper slopes)
    snowy(ctx, [[x, t], [x + w * k, t + (f - t) * k], [x + w * 0.2, t + (f - t) * k * 0.85], [x - w * 0.25, t + (f - t) * k * 1.05], [x - w * k, t + (f - t) * k]]);
  }
}

function draw(ctx, { frame } = {}) {
  if (frame === 'pine') pine(ctx, 0, 0);
  else oak(ctx, 0, 0);
}

export { META, BARK, greensOf, bare, shadowAt, crownSnow, crown, oak, pine, draw };
