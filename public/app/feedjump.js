// Pure helpers for jumping the Feed to a moment (§9, over §3's depth path).
// Rendered rows are [{ seq, t }] in feed order; `t` is the moment (a turn's time).

/** The seq of the first rendered event at or after `t`, or null when the window hasn't reached it yet.
 *  Note: when `t` is older than the whole window this returns the window's first row, which is NOT
 *  the moment — check jumpNeedsPaging before treating it as a hit. */
export function jumpTargetSeq(rendered, t) {
  const hit = (rendered || []).find((r) => r.t >= t);
  return hit ? hit.seq : null;
}

/** Whether paging backward can still bring the moment into the window: the window starts after `t`
 *  and older retained events remain. */
export function jumpNeedsPaging(rendered, t, hasMoreBefore) {
  return !!(rendered || []).length && rendered[0].t > t && !!hasMoreBefore;
}

/** Whether the jump is settled: the moment is in the window, paging back can no longer reach it
 *  (the depth path ran out), or the moment is past the rendered tail (paging back cannot help). */
export function jumpSettled(rendered, t, hasMoreBefore) {
  if (!(rendered || []).length) return !hasMoreBefore;
  if (jumpNeedsPaging(rendered, t, hasMoreBefore)) return false;
  return true;
}
