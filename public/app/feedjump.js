// Pure helpers for jumping the Feed to a moment (§9, over §3's depth path).
// Rendered rows are [{ seq, t }] in feed order; `t` is the moment (a turn's time).

/** The seq of the first rendered event at or after `t`, or null when the window hasn't reached it yet. */
export function jumpTargetSeq(rendered, t) {
  const hit = (rendered || []).find((r) => r.t >= t);
  return hit ? hit.seq : null;
}

/** Whether the jump is settled: the moment is rendered, or the depth path has no more. */
export function jumpSettled(rendered, t, hasMoreBefore) {
  return jumpTargetSeq(rendered, t) != null || !hasMoreBefore;
}
