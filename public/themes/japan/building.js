// Japan's building hooks (Town flow's core feature: the agent's building), for an era: each agent's own building (Edo's
// machiya, Sengoku's yagura), or its pagoda, where its station is; its picture in its panel; their shadows on the ward;
// and Change look and Change crown by the era's look rules (kept under its own sheet); and its group's nobori. Where each
// stands is Town flow's placement, as City's.
import { iso, castShadow } from '../../draw.js';
import { darkness, dim } from '../../fieldguide/dim.js';
import { inkPoly } from '../../fieldguide/ink.js';
import { HARNESS, BUSY } from '../city/js/palette.js';
import { AT, FOOT } from '../city/js/sites.js';
import { drawPagoda, LADDER as PAGODA } from './pagoda.js';
import { stepOf } from '../../townflow/ladder.js';
import { eraLooks } from './looks.js';

/**
 * The building hooks for an era's sheet, over City's (cityFeatures: its drawing for what the era doesn't draw yet: the
 * vans). own: the era's building: draw(ctx, x, y, o) -> { top }, heightAt(tokens).
 */
function eraBuilding(sheet, cityFeatures, { draw, heightAt }) {
  const L = eraLooks(sheet);
  const corner = (e) => [e.gx - AT[0], e.gy - AT[1]];
  const plotOf = (e) => e.plotKey ?? e.plot?.key;
  const lookNow = (e) => L.lookOf(e.id, e.station, plotOf(e), e.a?.key);
  const pagodaTop = (tokens) => 17 * stepOf(PAGODA, tokens).n + 30;
  /** An agent a's building at (x, y), in look K: { top }. */
  function building(ctx, x, y, a, vs, t, band, K) {
    if (K.kind === 'pagoda') return { top: drawPagoda(ctx, x, y, { tokens: a.tokensUsed, band, busy: BUSY.has(vs), t, seed: K.seed }).y0 };
    return draw(ctx, x, y, { tokens: a.tokensUsed, kind: K.kind, crown: K.crown, vs, t, band, harness: HARNESS[a.harness] || HARNESS.claude, seed: K.seed });
  }
  const heightOf = (a, K) => (K.kind === 'pagoda' ? pagodaTop(a?.tokensUsed) : heightAt(a?.tokensUsed));
  return {
    /** The agent's building, where its station is (the world's drawStation): where it's to be clicked. */
    drawStation(ctx, e, { vs, t, band }) {
      const [x, y] = corner(e);
      if (e.station != null) L.places.set(e.id, [e.station, plotOf(e)]);
      const { top } = building(ctx, x, y, e.a || {}, vs, t, band, lookNow(e));
      e.towerTop = top; // (for what floats over it this frame)
      e.works = false; // (a ward's industry is in its yard, never its agents' buildings)
      const [mx, my] = iso(x + FOOT / 2, y + FOOT / 2);
      return { x0: mx - FOOT * 32, y0: top - 10, x1: mx + FOOT * 32, y1: my + FOOT * 16 };
    },
    /** For its card (Town flow's key.js): the ladder it climbs, and whether it wears the state sign (a pagoda doesn't). */
    growthOf: (e) => (lookNow(e).kind === 'pagoda' ? { ladder: PAGODA, sign: false } : { ladder: sheet.ladder, sign: true }),
    /** On the map, nothing (its building's its station) but its subagents; in its panel, its building, small. */
    drawAgent(ctx, x, y, o) {
      if (o.minion || !o.agent) return cityFeatures.building.drawAgent(ctx, x, y, o);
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
