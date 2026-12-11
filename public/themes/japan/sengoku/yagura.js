// Sengoku's agent (docs/specs/japan-theme.md §5.2): a tiered turret (yagura) on a stone plinth, a tier at a time with its
// tokens (five tiers, at 0, 30K, 70K, 130K and 250K). Four kinds (the white-and-black turret, black plaster, namako,
// timber and shingle), five crowns on its point (sōrin, shachi, bell, stone lantern, pine), a rail round its top tier in
// the agent's banner colour, an upright plaque under its top eave with its harness's mark, and a jewel (hōju) lit on
// top of whatever crown it wears as its beacon. While it's at work the next tier's frame stands on its roof in
// scaffolding. Built from Field guide's materials, so the palette remaps it. Moved on from the Edo prototype (variant B).
import { iso, rr, ellipse, poly, glow, alpha, faceCols } from '../../../draw.js';
import { box, bandCols } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, skirt, walls, namakoSkirt, lattice, sorin, frame, scaffold } from '../../../fieldguide/japan.js';
import { stepOf } from '../../../townflow/ladder.js';
import { FOOT } from '../../city/js/sites.js';
import { STATE } from '../../city/js/palette.js';

const LADDER = { steps: [0, 30e3, 70e3, 130e3, 250e3] };
const BUSY = new Set(['thinking', 'tool', 'responding']);
const LIT = new Set(['thinking', 'tool', 'responding', 'blocked', 'done', 'error']); // (the states its jewel's lit in)
const TIER = 16;
const STEP = 0.11;
const PLINTH = 6;

// its kinds, each its walls, its roof, its posts (if they show), and what else marks it
const KINDS = {
  turret: { wall: 'plaster', roof: 'tile', lower: 'blackBoard' }, // (the white-and-black: black weatherboards along its foot)
  plaster: { wall: 'blackBoard', roof: 'tile' }, // (black plaster, lacquered)
  namako: { wall: 'plaster', roof: 'tile', post: 'timber', namako: true },
  timber: { wall: 'timber', roof: 'board', post: 'darkwood' }, // (timber and shingle)
};

/** A crown on its point (gx, gy, z): the screen height it reaches to. */
function crownOn(ctx, crown, gx, gy, z) {
  const [px, py] = iso(gx, gy, z);
  switch (crown) {
    case 'sorin': return sorin(ctx, gx, gy, z, 22)[1];
    case 'shachi': // (a pair of golden fish at the ridge's ends)
      for (const dx of [-5, 5]) { ctx.save(); ctx.translate(px + dx, py - 4); ctx.scale(dx < 0 ? -1 : 1, 1); poly(ctx, [[0, 4], [3, 0], [2, -5], [-1, -2], [-2, 3]], dim(mat('gold'))); ctx.restore(); }
      return py - 10;
    case 'bell':
      poly(ctx, [[px - 7, py - 10], [px, py - 15], [px + 7, py - 10]], dim(mat('tile')));
      ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(px - 5, py - 10, 1.2, 10); ctx.fillRect(px + 4, py - 10, 1.2, 10);
      rr(ctx, px - 2.4, py - 9, 4.8, 6, 2, dim('#8a6a3a'));
      return py - 16;
    case 'lantern': // (a stone lantern, tōrō, on the roof's point)
      ctx.fillStyle = dim(mat('cutStone')); ctx.fillRect(px - 1, py - 6, 2, 6);
      rr(ctx, px - 3, py - 11, 6, 5, 0.8, darkness() > 0.3 ? mat('shoji') : dim('#c9c3b6'));
      if (darkness() > 0.3) glow(ctx, px, py - 8.5, 8, alpha(mat('lampLight'), 0.5 * darkness()));
      poly(ctx, [[px - 5, py - 11], [px, py - 15], [px + 5, py - 11]], dim(mat('cutStone')));
      return py - 16;
    case 'pine':
      ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(px - 0.8, py - 8, 1.6, 8);
      ellipse(ctx, px - 3, py - 9, 5, 2.4, dim('#3e6b3a')); ellipse(ctx, px + 3, py - 12, 4.5, 2.2, dim('#4f8048'));
      return py - 15;
    default: return py;
  }
}

/** Its plaque: an upright board under its top eave on the +y face, its harness's mark on it. */
function plaque(ctx, u, y, z, H, asleep) {
  const [sx, sy] = iso(u, y + 0.02, z);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.transform(1, 0.5, 0, 1, 0, 0);
  rr(ctx, -3, -6, 6, 12, 1, dim('#3a2b20'));
  ctx.strokeStyle = dim(mat('goldTrim'));
  ctx.lineWidth = 0.8;
  rr(ctx, -2, -5, 4, 10, 1);
  ctx.stroke();
  ctx.fillStyle = asleep ? dim('#8a8f99') : H.light;
  ctx.font = '800 7px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(H.glyph, 0, 0.5);
  ctx.restore();
}

const stepAt = (tokens) => stepOf(LADDER, tokens);
/** How high its roof's point stands, at its tokens (for its shadow, before it's drawn). */
function heightAt(tokens) {
  const { n } = stepAt(tokens);
  let z = PLINTH;
  for (let i = 0; i < n; i++) z += TIER - i * 0.6 + (i < n - 1 ? 2 : 0);
  return z + 8 + 14;
}

/**
 * A yagura with its top corner at (x, y): o { tokens, kind, crown, vs, harness ({ glyph, light }), t, band, seed }.
 * Returns { top (the screen height of its jewel's top), step (how many tiers), next }.
 */
function drawYagura(ctx, x, y, o) {
  const { tokens = 0, kind = 'turret', crown = 'sorin', vs = 'idle', t = 0, band = '#c8422c', harness = { glyph: '✳', light: '#ffa77d' }, seed = 1 } = o;
  const K = KINDS[kind] || KINDS.turret;
  const asleep = vs === 'asleep';
  const { n, next } = stepAt(tokens);
  const fp = [x + 0.22, y + 0.22, x + FOOT - 0.22, y + FOOT - 0.22];
  box(ctx, fp[0] - 0.05, fp[1] - 0.05, fp[2] - fp[0] + 0.1, fp[3] - fp[1] + 0.1, PLINTH, faceCols(dim(mat('roughStone')))); // (its stone plinth)
  let z = PLINTH;
  let f = fp;
  let top = null;
  for (let i = 0; i < n; i++) {
    const h = TIER - i * 0.6;
    walls(ctx, f[0], f[1], f[2] - f[0], f[3] - f[1], z, h, K.wall, { posts: !!K.post, n: 3, post: K.post || 'timber' });
    if (K.namako && i === 0) namakoSkirt(ctx, f[0], f[1], f[2] - f[0], f[3] - f[1], z, h * 0.4);
    if (K.lower && i === 0) walls(ctx, f[0], f[1], f[2] - f[0], f[3] - f[1], z, 5, K.lower);
    lattice(ctx, f[3], f[0] + (f[2] - f[0]) * 0.36, f[0] + (f[2] - f[0]) * 0.64, z + 2, z + h - 3, i === 0 && !asleep);
    if (i === n - 1) box(ctx, f[0] - 0.04, f[1] - 0.04, f[2] - f[0] + 0.08, f[3] - f[1] + 0.08, 2, bandCols(dim(band)), z); // (its rail, in its banner's colour)
    const zt = z + h;
    if (i === n - 1) {
      top = roof(ctx, f, zt, 8, 0.18, K.roof);
      top.wallTop = zt;
      top.fp = f;
    } else {
      const g = [f[0] + STEP, f[1] + STEP, f[2] - STEP, f[3] - STEP];
      skirt(ctx, f, g, zt - 2, zt + 2, 0.18, K.roof);
      f = g;
      z = zt + 2;
    }
  }
  plaque(ctx, (top.fp[0] + top.fp[2]) / 2 - 0.22, top.fp[3], top.wallTop - 6, harness, asleep);
  const cx = (top.R1[0] + top.R2[0]) / 2;
  const cy = (top.R1[1] + top.R2[1]) / 2;
  let high;
  if (BUSY.has(vs) && n < LADDER.steps.length) { // (the next tier's frame on its roof, in scaffolding)
    const g = [top.fp[0] + 0.1, top.fp[1] + 0.1, top.fp[2] - 0.1, top.fp[3] - 0.1];
    frame(ctx, g, top.zr - 4, 12, Math.max(0.2, next));
    scaffold(ctx, g, top.wallTop, top.zr + 6, t, seed);
    high = iso(cx, cy, top.zr + 14)[1];
  } else high = crownOn(ctx, crown, cx, cy, top.zr);
  // its beacon: a jewel (hōju) lit on the very top, in its state's colour
  const [bx] = iso(cx, cy);
  const blink = vs === 'blocked' ? Math.sin(t * 10 + seed) > 0 : true;
  const on = LIT.has(vs) && blink;
  ellipse(ctx, bx, high - 2, 2.4, 2.4, on ? STATE[vs].color : dim('#5d6470'));
  poly(ctx, [[bx - 1.4, high - 3.6], [bx, high - 6.4], [bx + 1.4, high - 3.6]], on ? STATE[vs].color : dim('#5d6470'));
  if (on) glow(ctx, bx, high - 2, 16, alpha(STATE[vs].color, 0.6));
  return { top: high - 7, step: `${n} tier${n > 1 ? 's' : ''}`, next };
}

export { LADDER, KINDS, drawYagura, heightAt, crownOn };
