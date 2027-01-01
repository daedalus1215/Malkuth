// The sessions done with that a theme keeps on its map. City and Park keep every one (each a building standing where
// it stood); a theme that sets restedPerLot keeps only each lot's latest few — Matter, where each is a mote of its
// own and hundreds of them (a few months of sessions) only crowd the lot. The rest stay in History.

/**
 * rested, cut to each lot's latest per (by when each was done with); per null keeps them all. The one selected
 * (keep: its id) is kept whatever, so the panel's session doesn't vanish from under it.
 */
export function fewestRested(rested, per, keep = null) {
  if (per == null) return rested;
  const byLot = new Map();
  for (const r of rested) {
    const k = r.lot ?? r.cwd ?? '';
    if (!byLot.has(k)) byLot.set(k, []);
    byLot.get(k).push(r);
  }
  const kept = new Set();
  const when = (r) => r.restedAt ?? r.lastActivityAt ?? 0;
  for (const list of byLot.values()) for (const r of list.sort((a, b) => when(b) - when(a)).slice(0, per)) kept.add(r);
  return rested.filter((r) => kept.has(r) || (keep != null && r.id === keep));
}

/**
 * How many sessions done with each lot holds past those fewestRested shows of it ({ lot key: count }; only lots with
 * some): a theme that keeps only a few a lot shows how much more history it holds (#208). per null: none held back.
 */
export function olderRested(rested, per, keep = null) {
  if (per == null) return {};
  const shown = new Set(fewestRested(rested, per, keep));
  const out = {};
  for (const r of rested) if (!shown.has(r)) { const k = r.lot ?? r.cwd ?? ''; out[k] = (out[k] || 0) + 1; }
  return out;
}
