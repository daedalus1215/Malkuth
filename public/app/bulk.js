// What a lot holds, for taking buildings down and lots off the map (public/app/lots.js): the chats working there,
// and the sessions done with whose buildings still stand. Kept apart from the theme's drawings on purpose: a theme
// that keeps only a few resting buildings a lot (Matter: each lot's latest three) draws just those, and the rail of
// boxes may be picking one box out. What isn't drawn still stands, and still has to be counted here.

/** A chat's lot key, as the map puts it: the server's lot (a repo's folders together, and the lots joined), else its folder. */
export const lotKeyOf = (a) => a?.lot || a?.cwd || null;

/**
 * One lot's own: its live chats (never touched by a take-down, and they keep the lot from clearing), and the resting
 * buildings standing on it, each with the record the server wants (`sleep:<key>`) to take it down.
 * `drawn`: what the map has on the lot ({ id, a }); `agents`, `sleepers`, `rested`: what the server said, whole;
 * `lookup`: a record by id (public/app/boxes.js), for the names the asks and the toasts use.
 */
export function lotHolds(key, { drawn = [], agents = [], sleepers = [], rested = [], lookup = () => null } = {}) {
  const liveIds = new Set(drawn.filter((e) => !e.a?.rested).map((e) => e.id));
  for (const a of [...agents, ...sleepers]) if (lotKeyOf(a) === key) liveIds.add(a.id);
  const standing = new Map(drawn.filter((e) => e.a?.rested).map((e) => [e.id, { id: e.id, rec: lookup(e.id), key: e.a?.key }]));
  for (const r of rested) if (lotKeyOf(r) === key && !standing.has(r.id)) standing.set(r.id, { id: r.id, rec: r, key: r.key });
  // (a live chat whose record went missing still counts as one: the lot must not look empty)
  const live = [...liveIds].map((id) => lookup(id) || { id, name: id });
  return { key, live, standing: [...standing.values()] };
}

/**
 * The picked lots' totals: what the menu says, and which of its buttons are live. A lot clears only once it's empty;
 * a resting building's take-down needs no lot of its own, so a lot a live chat is on can still have its old buildings
 * taken down (what it can't have is the lot cleared, with the chat still working there).
 */
export function lotsBulk(holds) {
  const empty = holds.filter((h) => !h.live.length && !h.standing.length).length;
  const standingOnly = holds.filter((h) => !h.live.length && h.standing.length).length;
  const standingLots = holds.filter((h) => h.standing.length).length;
  const standingCount = holds.reduce((n, h) => n + h.standing.length, 0);
  const liveBlocked = holds.filter((h) => h.live.length).length;
  return {
    lots: holds.length, empty, standingOnly, standingLots, standingCount, liveBlocked,
    canClear: empty > 0,
    canDemolish: standingCount > 0,
    canForce: holds.some((h) => !h.live.length),
  };
}
