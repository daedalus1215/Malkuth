// Japan's building hooks (Town flow's core feature: the agent's building), for an era: each agent's own building (Edo's
// machiya, Sengoku's yagura), or its pagoda, where its station is; its picture in its panel; its subagents' own
// counterpart (Edo's kago with bearers, Sengoku's packhorse with panniers), in their chat's colour; their shadows on the
// ward; and Change look and Change crown by the era's look rules (kept under its own sheet); and its group's nobori.
// Where each stands is Town flow's placement, as City's.
import { iso, castShadow, softShadow, faceCols, rr, ellipse } from '../../draw.js';
import { darkness, dim } from '../../fieldguide/dim.js';
import { inkPoly, box } from '../../fieldguide/ink.js';
import { mat } from '../../fieldguide/japan.js';
import { HARNESS, BUSY } from '../city/js/palette.js';
import { AT, FOOT } from '../city/js/sites.js';
import { drawPagoda, LADDER as PAGODA } from './pagoda.js';
import { stepOf } from '../../townflow/ladder.js';
import { powered } from '../../townflow/power.js';
import { eraLooks } from './looks.js';
import { walker } from './traffic.js';

// ---------- the subagents' own counterpart in each era, in their chat's colour ----------

/** Edo's subagent: a kago hung from its carrying pole between two bearers, its box and their kimono in its chat's colour. */
function drawKagoMinion(ctx, x, y, o, band, era) {
  const s = (o.scale || 0.5) / 0.5; // (the world's half size, as it grows in)
  const dress = era === 'sengoku' ? 'sengoku' : 'edo'; // (the bearers' kimono: Edo's, unless another era says otherwise)
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 2, 2, 16, 6, 0.28 * (1 - darkness() * 0.5));
  // bearers standing one at each end, in its chat's kimono and a hachimaki (one seed: the pair is dressed alike)
  for (const dx of [-0.36, 0.36]) {
    const w = walker(ctx, dx, 0, { dir: 'E', seed: o.seed || 0, era: dress, pose: 'stand', top: band, cap: 'band' });
    // walker only gives its cap to modelled people: on the drawn stand-in, a hachimaki at the hairline in the same white
    if (!w.modelled) rr(ctx, w.px - 2, w.py - 12.4, 4, 1.2, 0.4, dim('#efeae0'));
  }
  box(ctx, -0.15, -0.1, 0.3, 0.2, 5.5, faceCols(dim(band)), 3.5); // (its box, hung under the pole)
  box(ctx, -0.17, -0.12, 0.34, 0.24, 1, faceCols(dim(mat('darkwood'))), 9); // (its little roof)
  ctx.strokeStyle = dim(mat('darkwood')); // (the pole along its roof, shoulder to shoulder)
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...iso(-0.46, 0, 10.7));
  ctx.lineTo(...iso(0.46, 0, 10.7));
  ctx.stroke();
  ctx.restore();
}

/** Sengoku's subagent: a packhorse with panniers and a pack cloth in its chat's colour over its back. */
function drawPackhorseMinion(ctx, x, y, o, band) {
  const s = (o.scale || 0.5) / 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 0, 0, 16, 6, 0.28 * (1 - darkness() * 0.5));
  const hide = faceCols(dim('#6b4a30')), head = faceCols(dim('#63432b')), straw = faceCols(dim('#d8c48a'), 1, 0.92, 0.85);
  const dark = dim('#4a3020');
  const leg = (u, v) => { // one leg down to the ground (z = 0)
    ctx.beginPath();
    ctx.moveTo(...iso(u, v, 5));
    ctx.lineTo(...iso(u, v, 0));
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = dark;
    ctx.lineCap = 'round';
    ctx.stroke();
  };
  // tail off the rump, reaching well past the body's left silhouette
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...iso(-0.22, 0.02, 7.8));
  ctx.lineTo(...iso(-0.36, 0.06, 3));
  ctx.stroke();
  leg(-0.18, -0.06); leg(0.16, -0.06); // (far legs, behind its body)
  box(ctx, -0.05, -0.15, 0.16, 0.06, 3, straw, 5.4); // (far pannier, at its far flank: its top peeks over its back)
  box(ctx, -0.22, -0.08, 0.44, 0.16, 4.4, hide, 3.8); // (its body along x, z 3.8..8.2, legs standing below it)
  box(ctx, -0.13, -0.1, 0.2, 0.2, 0.6, faceCols(dim(band)), 8.2); // (its pack cloth, a thin sheet in its chat's colour on its back)
  box(ctx, -0.05, 0.09, 0.16, 0.06, 3, straw, 5.4); // (near pannier, a straw basket on its near flank between its legs)
  leg(-0.18, 0.06); leg(0.16, 0.06); // (near legs, outside the pannier down to the ground)
  box(ctx, 0.18, -0.045, 0.1, 0.09, 5.4, head, 7.2); // (its neck, rising from its shoulder up to z = 12.6)
  box(ctx, 0.25, -0.05, 0.12, 0.1, 2.6, head, 10.8); // (its head, ahead of its neck and above the pack cloth, to z = 13.4)
  ctx.strokeStyle = dark; // (two ears pricked on top of its skull)
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(...iso(0.26, -0.03, 13.2)); ctx.lineTo(...iso(0.26, -0.03, 14.8));
  ctx.moveTo(...iso(0.26, 0.025, 13.2)); ctx.lineTo(...iso(0.26, 0.025, 14.8));
  ctx.stroke();
  ctx.restore();
}

/** Meiji's subagent (M14): a rickshaw (jinrikisha) with spoked wheels, puller in hanten, and hood in its chat's band colour. */
function drawRickshawMinion(ctx, x, y, o, band) {
  const s = (o.scale || 0.5) / 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  softShadow(ctx, 1, 2, 16, 6, 0.28 * (1 - darkness() * 0.5));
  const iron = dim(mat('iron')), lacquer = faceCols(dim('#242226')), hood = faceCols(dim(band));
  // far spoked wheel
  const [fwx, fwy] = iso(-0.08, -0.14, 4);
  ellipse(ctx, fwx, fwy, 4.4, 5.2, iron);
  ellipse(ctx, fwx, fwy, 3.1, 3.8, dim('#cbc4b6'));
  // lacquered carriage seat & footboard
  box(ctx, -0.2, -0.11, 0.26, 0.22, 4.2, lacquer, 3.4);
  // folding hood in the parent chat's band colour, tilted up over the seat
  box(ctx, -0.22, -0.12, 0.18, 0.24, 5.6, hood, 7.2);
  // shafts forward to the puller
  ctx.strokeStyle = dim(mat('darkwood'));
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const v of [-0.09, 0.09]) {
    ctx.moveTo(...iso(0.05, v, 4.6));
    ctx.lineTo(...iso(0.36, v, 6.2));
  }
  ctx.stroke();
  // near spoked wheel
  const [nwx, nwy] = iso(-0.08, 0.14, 4);
  ellipse(ctx, nwx, nwy, 4.6, 5.4, iron);
  ellipse(ctx, nwx, nwy, 3.2, 3.9, dim('#d8d0c2'));
  ellipse(ctx, nwx, nwy, 1.1, 1.2, iron);
  // puller between the shafts, wearing a hanten trimmed in the chat's colour
  const w = walker(ctx, 0.34, 0, { dir: 'E', seed: o.seed || 0, era: 'meiji', pose: 'stand', top: '#2b3448', kind: 'fireman', cap: 'band' });
  if (!w.modelled) rr(ctx, w.px - 2, w.py - 12.4, 4, 1.2, 0.4, dim('#efeae0'));
  ctx.restore();
}

/**
 * The building hooks for an era's sheet, over City's (a sheet on City's hooks spreads the rest). own: the era's building:
 * draw(ctx, x, y, o) -> { top }, heightAt(tokens).
 */
function eraBuilding(sheet, { draw, heightAt }) {
  const era = sheet.id.split('.').at(-1);
  const L = eraLooks(sheet);
  const corner = (e) => [e.gx - AT[0], e.gy - AT[1]];
  const plotOf = (e) => e.plotKey ?? e.plot?.key;
  const lookNow = (e) => L.lookOf(e.id, e.station, plotOf(e), e.a?.key);
  const pagodaTop = (tokens) => 17 * stepOf(PAGODA, tokens).n + 30;
  /** An agent a's building at (x, y), in look K: { top }. */
  function building(ctx, x, y, a, vs, t, band, K, power = false) {
    if (K.kind === 'pagoda') return { top: drawPagoda(ctx, x, y, { tokens: a.tokensUsed, band, busy: BUSY.has(vs), t, seed: K.seed }).y0 };
    return draw(ctx, x, y, { tokens: a.tokensUsed, kind: K.kind, crown: K.crown, vs, t, band, harness: HARNESS[a.harness] || HARNESS.claude, seed: K.seed, power });
  }
  const heightOf = (a, K) => (K.kind === 'pagoda' ? pagodaTop(a?.tokensUsed) : heightAt(a?.tokensUsed));
  return {
    /** The agent's building, where its station is (the world's drawStation): where it's to be clicked. */
    drawStation(ctx, e, { vs, t, band }) {
      const [x, y] = corner(e);
      const pk = plotOf(e);
      if (e.station != null) L.places.set(e.id, [e.station, pk]);
      const { top } = building(ctx, x, y, e.a || {}, vs, t, band, lookNow(e), era === 'meiji' && pk ? powered(pk) : false);
      e.towerTop = top; // (for what floats over it this frame)
      e.works = false; // (a ward's industry is in its yard, never its agents' buildings)
      const [mx, my] = iso(x + FOOT / 2, y + FOOT / 2);
      return { x0: mx - FOOT * 32, y0: top - 10, x1: mx + FOOT * 32, y1: my + FOOT * 16 };
    },
    /** For its card (Town flow's key.js): the ladder it climbs, and whether it wears the state sign (a pagoda doesn't). */
    growthOf: (e) => (lookNow(e).kind === 'pagoda' ? { ladder: PAGODA, sign: false } : { ladder: sheet.ladder, sign: true }),
    /** On the map, nothing (its building's its station) but its subagents; in its panel, its building, small. */
    drawAgent(ctx, x, y, o) {
      if (o.minion) { // (its agent's subagents: the era's own, in its chat's colour; never City's van)
        const band = o.parentBand || o.band || sheet.defaultBand;
        if (era === 'meiji') return drawRickshawMinion(ctx, x, y, o, band);
        return era === 'sengoku' ? drawPackhorseMinion(ctx, x, y, o, band) : drawKagoMinion(ctx, x, y, o, band, era);
      }
      if (!o.agent) return;
      const a = o.agent;
      const K = L.lookOf(a.id, null, null, a.key);
      const k = Math.min(0.5, 58 / (heightOf(a, K) + 60));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      building(ctx, -FOOT / 2, -FOOT / 2, a, a.vs || a.state || 'idle', o.t || 0, o.band, K);
      ctx.restore();
    },
    /** The shadows of a ward's agents' buildings, on its ground before anything stands. */
    shadows(ctx, p) {
      for (const e of p.ents || []) {
        if (e.gone != null || e.gx == null) continue;
        const [x, y] = corner(e);
        castShadow(ctx, x + 0.1, y + 0.1, FOOT - 0.2, FOOT - 0.2, heightOf(e.a, lookNow(e)), 0.26 * (1 - darkness() * 0.75));
      }
    },
    changeLook(e, part, step) {
      const r = L.changeLook(e, part, step);
      if (!r) return r;
      const { bare, ...rest } = r;
      return { ...rest, works: false };
    },
    lookHas: L.lookHas,
    lookOf: L.lookOf,
    /**
     * Its group's flag (Town flow's flag): a nobori, the tall banner a shop stands out at its front, on its pole by the
     * building's front corner, in the group's colour (color), its loops down the pole's side. No name on it.
     */
    drawFlag(ctx, e, { t, color }) {
      const [x, y] = corner(e);
      const [px, py] = iso(x + 0.15, y + FOOT + 0.2);
      const tip = py - 50;
      const sway = Math.sin(t * 2.1 + (e.seed || 0)) * 1.2;
      ctx.beginPath(); // (its pole, and the crossbar the banner hangs from)
      ctx.moveTo(px, py);
      ctx.lineTo(px, tip);
      ctx.moveTo(px, tip + 2);
      ctx.lineTo(px + 11, tip + 2);
      ctx.strokeStyle = dim('#5a4632');
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      const [b0, b1] = [tip + 3, tip + 36];
      inkPoly(ctx, [[px + 1, b0], [px + 11, b0], [px + 11 + sway, b1], [px + 1 + sway * 0.6, b1]], dim(color, 0.5)); // (a signal: the night reaches it halfway)
      ctx.fillStyle = dim('#f1ece0'); // (the loops round the pole)
      for (let i = 0; i < 4; i++) ctx.fillRect(px - 1, b0 + 3 + i * 8, 3, 2);
    },
  };
}

export { eraBuilding };
