// Town flow's looks: which kind and crown an agent's building wears (its block's, by station; one you've chosen; or the
// one it was left standing with), and Change look and Change crown stepping through them. The rules are the flow's;
// the sheet hands in its kinds, crowns, weights and words (spec §2.3). Moved from City's skyline.js, unchanged.
import { cycleOf } from './ladder.js';

/**
 * The look rules over a sheet's data:
 *   kindsOn    plotKey -> the kinds a block hands out (City: the towers, or the works on an industrial block)
 *   kinds      every kind Change look steps through, in order;  crowns: every crown
 *   weights    { kind, crown }: each name's weight (null: all alike)
 *   titles     name -> what its panel calls it;  bare: kind -> whether it has no crown to choose (City's works)
 *   hash       string -> a whole number;  places: id -> [station, plotKey], as its building was last drawn
 *   siteOf, chosenLook, chooseLook   the sites and the chosen looks (stores.js), as the sheet sees them
 */
export function lookRules(s) {
  const { kindsOn, kinds, crowns, weights, titles, bare, hash, places, siteOf, chosenLook, chooseLook } = s;
  /**
   * The look its block gives an agent's building: its kind and crown, and the seed for which of its windows are lit (by
   * the agent). The kind and crown go by its station on its block, so neighbours never match, in the order the weights
   * hand them out; crowns three apart. Where it stands isn't known (its picture, before the map's drawn it), by the agent.
   */
  function blockLook(id, station, plotKey) {
    const h = hash(String(id || ''));
    const seed = h % 997;
    if (station == null) [station, plotKey] = places.get(id) || [];
    if (station == null) { const plain = kindsOn(null); return { kind: plain[h % plain.length], crown: crowns[(h >>> 8) % crowns.length], seed }; }
    const b = hash(String(plotKey || ''));
    const ks = cycleOf(kindsOn(plotKey), weights.kind);
    const cs = cycleOf(crowns, weights.crown);
    return { kind: ks[(b + station) % ks.length], crown: cs[(b + station * 3) % cs.length], seed };
  }
  /** An agent's look: the kind and crown you've chosen for it (by its session key), else its block's; or, for one done with, the look it was left with. */
  function lookOf(id, station, plotKey, key) {
    const L = blockLook(id, station, plotKey);
    const site = siteOf(key);
    if (site) {
      if (kinds.includes(site.kind)) L.kind = site.kind;
      if (crowns.includes(site.crown)) L.crown = site.crown;
      if (site.seed != null) L.seed = site.seed;
    }
    const mine = chosenLook(key);
    if (kinds.includes(mine?.kind)) L.kind = mine.kind;
    if (crowns.includes(mine?.crown)) L.crown = mine.crown; // (one not known here, as from a newer page: the block's)
    return L;
  }
  const PARTS = { kind: kinds, crown: crowns };
  /**
   * Steps e's look's kind (part 'kind') or crown ('crown') on to the next (step -1: the one before), as chosen from now
   * on; stepping round to its block's lets that part go back to the block's. { part, name, title, chosen, bare }, or
   * null where it can't be kept: no session key yet.
   */
  function changeLook(e, part, step = 1) {
    const key = e?.a?.key;
    const names = PARTS[part];
    if (!key || !names) return null;
    const plotKey = e.plotKey ?? e.plot?.key;
    const name = names[(names.indexOf(lookOf(e.id, e.station, plotKey, key)[part]) + step + names.length) % names.length];
    const kept = siteOf(key)?.[part]; // (one done with: the look it was left with is its own)
    const chosen = name !== (names.includes(kept) ? kept : blockLook(e.id, e.station, plotKey)[part]);
    const mine = { ...chosenLook(key) };
    if (chosen) mine[part] = name;
    else delete mine[part];
    chooseLook(key, mine);
    return { part, name, title: titles[name] || name, chosen, bare: bare(lookOf(e.id, e.station, plotKey, key).kind) };
  }
  /** Whether e's look has that part to choose (its panel's buttons). */
  const lookHas = (e, part) => part !== 'crown' || !bare(lookOf(e?.id, e?.station, e?.plotKey ?? e?.plot?.key, e?.a?.key).kind);
  return { blockLook, lookOf, changeLook, lookHas };
}
