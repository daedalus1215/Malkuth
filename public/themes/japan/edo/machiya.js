// Edo's agent (docs/specs/japan-theme.md §5.2): a merchant's house (machiya) that widens with its tokens, a step at a
// time: one bay, two bays, an upper floor, three bays, a kura (storehouse) behind, the kura to three storeys, a second
// kura. Its trade shows by its wares out front (sake, rice, tea, timber, pottery), a crown stands on its ridge, its
// noren is in the agent's dye, a standing andon at the street carries its harness's mark, and a lantern up a tall pole
// off its highest roof is its beacon, in its state's colour. While it's at work, the next step shows: the next bay's
// timber frame beside it, or scaffolding on the kura. Built from Field guide's materials, so the palette remaps it.
// Moved on from the Edo prototype (prototype/edo-agent, variant C).
import { iso, rr, ellipse, poly, faceCols } from '../../../draw.js';
import { box, inkPoly, stroke } from '../../../fieldguide/ink.js';
import { dim, darkness } from '../../../fieldguide/dim.js';
import { mat, roof, walls, namakoSkirt, lattice, chochin, andon, frame, scaffold, noren } from '../../../fieldguide/japan.js';
import { stepOf } from '../../../townflow/ladder.js';
import { FOOT } from '../../city/js/sites.js';
import { STATE } from '../../city/js/palette.js';

const LADDER = { steps: [0, 15e3, 40e3, 70e3, 110e3, 170e3, 280e3] };
const STEPS = ['one bay', 'two bays', 'two bays, an upper floor', 'three bays, an upper floor', 'a kura behind', 'the kura three storeys', 'a second kura'];
const BUSY = new Set(['thinking', 'tool', 'responding']);
const P = (pts) => pts.map((p) => iso(...p));
const seg = (ctx, a, b) => { ctx.moveTo(...iso(...a)); ctx.lineTo(...iso(...b)); };
const lit = () => darkness() > 0.3;

// ---------- the crowns: what stands on its ridge ----------

/** A crown on the ridge (R1 to R2), band its colour where one shows. How high it reaches over the ridge. */
function crownOn(ctx, crown, R1, R2, band) {
  const [cx, cy, z] = [(R1[0] + R2[0]) / 2, (R1[1] + R2[1]) / 2, R1[2]];
  switch (crown) {
    case 'buckets': { // (rooftop fire buckets, tensui-oke, stacked)
      const [px, py] = iso(cx, cy, z);
      for (const [dx, dy] of [[-4, 0], [0, 0], [4, 0], [-2, -3.5], [2, -3.5], [0, -7]]) {
        rr(ctx, px + dx - 1.8, py + dy - 3.5, 3.6, 3.5, 0.8, dim('#8b5a2b'));
        ctx.fillStyle = dim('#e1c06c'); ctx.fillRect(px + dx - 1.8, py + dy - 2.2, 3.6, 0.6);
      }
      return 11;
    }
    case 'ladder': { // (a fire-watch ladder up to a little platform, its bell)
      ctx.beginPath();
      seg(ctx, [cx - 0.08, cy, z], [cx - 0.08, cy, z + 18]);
      seg(ctx, [cx + 0.08, cy, z], [cx + 0.08, cy, z + 18]);
      for (let k = 3; k < 18; k += 3) seg(ctx, [cx - 0.08, cy, z + k], [cx + 0.08, cy, z + k]);
      stroke(ctx, dim(mat('darkwood')), 0.9);
      box(ctx, cx - 0.16, cy - 0.16, 0.32, 0.32, 1.2, faceCols(dim(mat('timber'))), z + 18);
      const [px, py] = iso(cx, cy, z + 24);
      poly(ctx, [[px - 5, py + 2], [px, py - 2], [px + 5, py + 2]], dim(mat('tile')));
      ellipse(ctx, px, py + 4.5, 1.6, 1.8, dim(mat('goldTrim')));
      return 26;
    }
    case 'deck': { // (a drying deck, monohoshi, on posts, a cloth in the band's colour)
      box(ctx, cx - 0.25, cy - 0.2, 0.5, 0.4, 1.2, faceCols(dim(mat('timber'))), z + 6);
      ctx.beginPath();
      for (const [u, v] of [[-0.22, 0.18], [0.22, 0.18], [0.22, -0.18]]) seg(ctx, [cx + u, cy + v, z], [cx + u, cy + v, z + 6]);
      seg(ctx, [cx - 0.25, cy + 0.15, z + 13], [cx + 0.25, cy + 0.15, z + 13]);
      stroke(ctx, dim(mat('darkwood')), 0.9);
      inkPoly(ctx, P([[cx - 0.1, cy + 0.15, z + 13], [cx + 0.15, cy + 0.15, z + 13], [cx + 0.15, cy + 0.15, z + 8], [cx - 0.1, cy + 0.15, z + 8]]), dim(band));
      return 14;
    }
    case 'firewalls': { // (udatsu: plastered firewalls standing up at both ends, each with its little roof)
      for (const R of [R1, R2]) {
        box(ctx, R[0] - 0.05, R[1] - 0.25, 0.1, 0.5, 9, faceCols(dim(mat('plaster'))), z - 6);
        const [px, py] = iso(R[0], R[1], z + 3);
        poly(ctx, [[px - 8, py + 4], [px, py - 1], [px + 8, py + 4], [px, py + 8]], dim(mat('tile')));
      }
      return 6;
    }
    case 'shrine': { // (a little vermilion rooftop shrine, yane-inari)
      box(ctx, cx - 0.12, cy - 0.1, 0.24, 0.2, 5, faceCols(dim(mat('vermilion'))), z);
      const [px, py] = iso(cx, cy, z + 5);
      poly(ctx, [[px - 6, py + 2], [px, py - 4], [px + 6, py + 2]], dim(mat('tile')));
      return 10;
    }
    default: return 3; // ('plain': its ridge alone)
  }
}

// ---------- its trade, by its wares ----------

/** Its wares out front of its shop (x0 to x1 along the street at y1), as its trade has them: their own colours, under every palette. */
function wares(ctx, kind, x0, x1, y1) {
  switch (kind) {
    case 'sake': { // (a cedar ball, sugidama, under the eave; a cask by the door)
      const [px, py] = iso(x0 + 0.15, y1 + 0.15, 9);
      ellipse(ctx, px, py, 4, 4, dim('#5f7a3a')); ellipse(ctx, px - 1, py - 1, 2, 2, dim('#7f9a4a'));
      box(ctx, x1 - 0.3, y1 + 0.05, 0.22, 0.22, 6, faceCols(dim('#b98f5a')));
      break;
    }
    case 'rice': for (const [u, z] of [[0, 0], [0.28, 0], [0.14, 4]]) box(ctx, x0 + 0.1 + u, y1 + 0.08, 0.26, 0.18, 4, faceCols(dim('#d8c48a')), z); break; // (straw bales)
    case 'tea': { // (a bench out front, a red parasol over it)
      box(ctx, x1 - 0.6, y1 + 0.12, 0.5, 0.16, 3, faceCols(dim('#b5432f')));
      const [px, py] = iso(x1 - 0.35, y1 + 0.2, 16);
      ctx.fillStyle = dim(mat('darkwood')); ctx.fillRect(px - 0.6, py, 1.2, 16);
      poly(ctx, [[px - 10, py + 3], [px, py - 3], [px + 10, py + 3]], dim('#c8412c'));
      break;
    }
    case 'timber': for (let i = 0; i < 3; i++) box(ctx, x0 + 0.05, y1 + 0.06 + i * 0.07, 0.7, 0.06, 2.5, faceCols(dim('#c9a070')), i * 0.5); break; // (planks stacked)
    default: for (const u of [0.1, 0.42]) { const [px, py] = iso(x0 + u, y1 + 0.18); ellipse(ctx, px, py - 3.5, 3.2, 3.8, dim('#8a5a3a')); ellipse(ctx, px, py - 7, 2, 0.8, dim('#5a3a2a')); } // (pots)
  }
}

// ---------- the house ----------

/** A kura (storehouse) over [x0, y0, x1, y1], n storeys: plaster over a namako skirt, a small shuttered window, its tile roof. */
function kura(ctx, [x0, y0, x1, y1], n, asleep) {
  walls(ctx, x0, y0, x1 - x0, y1 - y0, 0, 16 * n, 'plaster', { posts: false });
  namakoSkirt(ctx, x0, y0, x1 - x0, y1 - y0, 0, 6);
  ctx.beginPath();
  const zw = 16 * n - 10;
  const q = P([[x1, y0 + 0.2, zw], [x1, y0 + 0.42, zw], [x1, y0 + 0.42, zw + 6], [x1, y0 + 0.2, zw + 6]]);
  ctx.moveTo(...q[0]); for (const v of q.slice(1)) ctx.lineTo(...v); ctx.closePath();
  ctx.fillStyle = lit() && !asleep ? mat('shoji') : dim('#2d2a28');
  ctx.fill();
  return roof(ctx, [x0, y0, x1, y1], 16 * n, 9, 0.14, 'tile');
}
/** The step it's on, from its tokens (1 to 7), and how far to the next. */
const stepAt = (tokens) => stepOf(LADDER, tokens);
/** How high its highest roof stands, at its tokens (for its shadow, before it's drawn). */
function heightAt(tokens) {
  const s = stepAt(tokens).n - 1;
  const shop = (s >= 2 ? 30 : 17) + 7;
  return s >= 4 ? Math.max(shop, 16 * (s >= 5 ? 3 : 2) + 9) : shop;
}

/**
 * A machiya with its top corner at (x, y): o { tokens, kind (its trade), crown, band (its noren's dye), vs, harness
 * ({ glyph, shade }), t, seed }. Returns { top (the screen height of its beacon's top), step (what it's grown to), next }.
 */
function drawMachiya(ctx, x, y, o) {
  const { tokens = 0, kind = 'sake', crown = 'plain', vs = 'idle', t = 0, band = '#2e4a7a', harness = { glyph: '✳', shade: '#b4552e' }, seed = 1 } = o;
  const asleep = vs === 'asleep';
  const busy = BUSY.has(vs);
  const { n, next } = stepAt(tokens);
  const s = n - 1;
  const bays = s === 0 ? 1 : s <= 2 ? 2 : 3;
  const two = s >= 2;
  const w = 0.6 * bays;
  let highest = null;
  // the kura behind first: they stand behind the shop
  if (s >= 6) highest = kura(ctx, [x + 0.05, y + 0.05, x + 0.75, y + 0.75], 2, asleep);
  if (s >= 4) { const r = kura(ctx, [x + FOOT - 0.85, y + 0.05, x + FOOT - 0.05, y + 0.85], s >= 5 ? 3 : 2, asleep); if (!highest || r.zr > highest.zr) highest = r; }
  const [x0, y0, x1, y1] = [x + (FOOT - w), y + 0.95, x + FOOT, y + FOOT];
  walls(ctx, x0, y0, w, y1 - y0, 0, 17, 'timber', { n: bays * 2, post: 'darkwood' });
  lattice(ctx, y1, x0 + 0.06, x0 + w * 0.45, 3, 13, !asleep);
  ctx.beginPath(); // (its open shop front, lit after dark)
  const q = P([[x0 + w * 0.52, y1, 0], [x1 - 0.06, y1, 0], [x1 - 0.06, y1, 13], [x0 + w * 0.52, y1, 13]]);
  ctx.moveTo(...q[0]); for (const v of q.slice(1)) ctx.lineTo(...v); ctx.closePath();
  ctx.fillStyle = lit() && !asleep ? mat('shoji') : dim('#2d241d');
  ctx.fill();
  noren(ctx, y1, x0 + w * 0.52, x1 - 0.06, 13, 6, band);
  let z = 17;
  let fp = [x0, y0, x1, y1];
  if (two) { // (an eave over the shop, the upper floor set back behind it)
    roof(ctx, [x0, y1 - 0.18, x1, y1], 17, 3, 0.12, 'tile');
    walls(ctx, x0 + 0.04, y0 + 0.04, w - 0.08, y1 - y0 - 0.26, 18, 12, 'plaster', { posts: false });
    for (let b = 0; b < bays; b++) lattice(ctx, y1 - 0.22, x0 + 0.15 + b * 0.6, x0 + 0.4 + b * 0.6, 22, 27, !asleep);
    z = 30;
    fp = [x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.22];
  }
  const top = roof(ctx, fp, z, 7, 0.13, 'tile');
  if (!highest || top.zr > highest.zr) highest = top;
  const c = crownOn(ctx, crown, top.R1, top.R2, band);
  wares(ctx, kind, x0, x1, y1);
  // the next step going up: the next bay's frame beside it, or scaffolding on the kura
  if (busy && bays < 3) frame(ctx, [x0 - 0.6, y0, x0 - 0.02, y1], 0, two ? 30 : 17, Math.max(0.25, next));
  else if (busy && s < 6) scaffold(ctx, s >= 4 && s < 6 ? [x + 0.05, y + 0.05, x + 0.75, y + 0.75] : [x + FOOT - 0.85, y + 0.05, x + FOOT - 0.05, y + 0.85], 0, 16 * Math.max(1, next * 2), t, seed);
  // its sign: an andon at the street; its beacon: a lantern up a tall pole off its highest roof, in its state's colour
  andon(ctx, x0 - 0.12, y1 + 0.22, { glyph: harness.glyph, ink: asleep ? '#8a8f99' : harness.shade });
  const pr = highest.R2;
  const [qx, qy] = iso(pr[0], pr[1], pr[2]);
  ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy - 16); stroke(ctx, dim(mat('darkwood')), 1.2);
  ctx.beginPath(); ctx.moveTo(qx, qy - 16); ctx.lineTo(qx + 4, qy - 16); stroke(ctx, dim(mat('darkwood')), 0.8);
  const ly = beacon(ctx, qx + 4, qy - 16, vs, t, seed);
  return { top: Math.min(ly - 6, iso(top.R1[0], top.R1[1], top.zr + c)[1]), step: STEPS[s], next };
}

/** Its beacon: a chōchin in its state's colour, lit while it's at work, needs you (blinking) or has finished (glowing). */
const LIT = new Set(['thinking', 'tool', 'responding', 'blocked', 'done', 'error']); // (the states its lantern's lit in)
function beacon(ctx, px, py, vs, t, seed) {
  const blink = vs === 'blocked' ? Math.sin(t * 10 + seed) > 0 : true;
  const on = LIT.has(vs) && blink;
  const pulse = vs === 'done' ? 0.6 + 0.4 * Math.sin(t * 2.5 + seed) : BUSY.has(vs) ? 0.75 + 0.25 * Math.sin(t * 5 + seed) : 1;
  return chochin(ctx, px, py, { col: on ? STATE[vs].color : mat('paper'), on, pulse, k: 0.8 });
}

export { LADDER, STEPS, drawMachiya, heightAt, crownOn, wares };
