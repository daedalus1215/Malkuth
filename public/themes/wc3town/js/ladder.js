// Warcraft Town's ladder at work, shared by every race (docs/specs/warcraft-town.md §5.1, §5.4): where tokens are on
// a race's step table, a storey going up in sixths, and the upgrade moment played when a building crosses a tier on
// the screen. A race's Ladder (its step table) and its tiers are its own, on its sheet.

export const SIXTHS = 6;      // (a storey goes up in sixths: each its own look)
export const MOMENT = 5, RISEN = 4; // (the upgrade moment's length, and when its scaffold comes off: seconds)

/**
 * Where tokens are on a step table (steps: the tokens at each step), as Town flow's stepOf works it out
 * (townflow/ladder.js; the art reads no Town flow, so it's walked here, and the tests hold the two the same):
 * { n (1 at the first step), next (0–1 to the next) }.
 */
export function stepIn(steps, tokens) {
  const t = Math.max(0, tokens || 0);
  let n = 1;
  while (n < steps.length && t >= steps[n]) n++;
  return n >= steps.length ? { n, next: 0 } : { n, next: (t - steps[n - 1]) / (steps[n] - steps[n - 1]) };
}

/**
 * Each building's tier as it was last seen, and its upgrade moment if one's playing: seen (a Map, its key → { tier,
 * at }). A building first seen just stands at its tier. One crossing a tier while on the screen (onScreen) starts its
 * moment at t (seconds); off the screen it just stands at the new one. A jump across both tiers is one moment, to the
 * tier reached. Returns { since (seconds into it), rise (the new top's sixths up, 0–5; null once it's risen), cue (true
 * the one frame the scaffold comes off) } while it plays, else null.
 */
export function momentOf(seen, key, tier, t, onScreen = true) {
  const m = seen.get(key);
  if (!m) { seen.set(key, { tier, at: null, cued: false }); return null; }
  if (tier > m.tier) { m.at = onScreen ? t : null; m.cued = false; }
  m.tier = tier;
  if (m.at == null) return null;
  const since = t - m.at;
  if (since < 0 || since >= MOMENT) { m.at = null; return null; }
  const risen = since >= RISEN, cue = risen && !m.cued;
  if (cue) m.cued = true;
  return { since, rise: risen ? null : Math.min(SIXTHS - 1, Math.floor((since / RISEN) * SIXTHS)), cue };
}
