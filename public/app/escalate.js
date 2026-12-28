// Escalation timing (§10 fast-loop spec): when a first alert gets repeated, and when it goes quiet.
// Pure: needs.js owns the session-only episode map and fires alertFor when a step comes due.

const MIN = 60e3;

/** Repeat offsets from the first alert, per kind. Done and error never escalate. */
export function escalationSteps(kind) {
  if (kind === 'blocked') return [5 * MIN, 15 * MIN, 60 * MIN]; // needs-you (blocked/question)
  if (kind === 'stuck' || kind === 'conflict') return [15 * MIN];
  return [];
}

/**
 * How many of an episode's steps are due at `now` in total (episode: { kind, at }).
 * The caller compares with episode.fired and fires alertFor per newly-due step.
 */
export function dueEscalations(episode, now) {
  if (!episode) return 0;
  return escalationSteps(episode.kind).filter((s) => now >= episode.at + s).length;
}
