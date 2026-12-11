// Town flow's ladders: how an agent's building grows with its tokens, how a block hands out looks so neighbours never
// match, and the landmarks a town earns with all the agent time spent on it. The rules are the flow's; each sheet hands
// in its own data (spec §2.2, §2.3, §3.6).

// ---------- an agent's building: its ladder ----------

/**
 * Where tokens put a building on ladder: { n (the step it's on: 1 at the first), next (0 to 1: how far toward the next
 * step, for its working sign; 0 past the last) }. A ladder is either a curve (tokens -> { n, next }, City's storeys) or
 * a step table: { steps: [tokens at which each step is reached, the first at 0] } (Japan's eras). Past the last step
 * nothing grows.
 */
export function stepOf(ladder, tokens) {
  if (ladder.curve) return ladder.curve(tokens);
  const t = Math.max(0, tokens || 0);
  const s = ladder.steps;
  let n = 1;
  while (n < s.length && t >= s[n]) n++;
  return n >= s.length ? { n, next: 0 } : { n, next: (t - s[n - 1]) / (s[n] - s[n - 1]) };
}

// ---------- looks: by place on the block, weighted ----------

/**
 * The order a block hands out names (its kinds, or its crowns) in, station by station: each name as often as its weight
 * says, its turns spread evenly round the cycle (each name at its own even spacing, a little further round than the
 * last; ties going to the name listed first), so
 * neighbours match only when one name outweighs all the rest put together. No weights, or all the same: the names in
 * their own order, as City has always had them.
 */
export function cycleOf(names, weights = null) {
  const w = names.map((k) => Math.max(0, Number(weights?.[k] ?? 1)));
  if (w.every((v) => v === w[0])) return names.slice();
  const scale = w.every(Number.isInteger) ? 1 : 1000;
  const W = w.map((v) => Math.round(v * scale));
  const g = W.filter(Boolean).reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }); // (the cycle's shortest whole length)
  const count = W.map((v) => v / g);
  const L = count.reduce((a, b) => a + b, 0);
  const turns = [];
  // (each name's turns evenly apart, each name a little further round than the one before, so even ones interleave)
  count.forEach((c, k) => { for (let j = 0; j < c; j++) turns.push([((j + (k + 0.5) / names.length) * L) / c, k]); });
  turns.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return turns.map(([, k]) => names[k]);
}

// ---------- landmarks: earned with all the agent time on a project ----------

const HOUR_MS = 3600e3;
/** How many of a sheet's landmarks (tiers: [{ id, name, hours }], in order) all-time agent time ms has earned. */
export const earnedOf = (tiers, ms) => tiers.filter((t) => (ms || 0) >= t.hours * HOUR_MS).length;
/** Whether all-time agent time ms has earned landmark id. */
export const hasOf = (tiers, ms, id) => earnedOf(tiers, ms) > tiers.findIndex((t) => t.id === id);
/** What a block has earned, and the next (for its card): { have: [names], next: { name, ms still to go } or null }. */
export function landmarksIn(tiers, ms) {
  const n = earnedOf(tiers, ms || 0);
  const t = tiers[n];
  return { have: tiers.slice(0, n).map((x) => x.name), next: t ? { name: t.name, ms: t.hours * HOUR_MS - (ms || 0) } : null };
}
/**
 * The landmarks earned since the last look (seen: lot key -> how many it had), each block's count kept in seen: one
 * already there when the page first looks isn't new. [{ p (the block), n (how many it has now) }].
 */
export function crossings(tiers, seen, plots, lotInfo) {
  const out = [];
  for (const p of plots.values()) {
    const n = earnedOf(tiers, lotInfo(p.key).allTimeMs);
    const was = seen.get(p.key);
    seen.set(p.key, n);
    if (was == null || n <= was) continue;
    out.push({ p, n });
  }
  return out;
}
