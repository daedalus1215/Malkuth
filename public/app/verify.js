// Pure helpers for verify (§8 fast-loop spec).
// Kept dependency-free so node --test can import it.

/** The Feed completion marker's text (§8): the console's uncommitted count, or plain "Finished" until it lands. */
export function finishedMarkerText(n) {
  if (n == null) return 'Finished';
  if (n === 1) return 'Finished · 1 file changed, not committed';
  if (n > 0) return `Finished · ${n} files changed, not committed`;
  return 'Finished · no uncommitted changes';
}

/**
 * Whether a Chat's done row is up (§8): it finished (busy → idle, seen by this
 * page) and hasn't been opened since. Independent of the shouting state's fresh
 * window — that governs the chime only (§10 owns cadence).
 */
export function isFinishedUnacked(a, finishedAt, ackedAt) {
  if (!a || a.asleep || a.state !== 'idle') return false;
  return finishedAt > 0 && finishedAt > (ackedAt || 0);
}

/**
 * The Changes tab's empty state (§8). When *Its edits* is empty because its
 * edited files are all settled (committed or put back), say so honestly; the
 * settled note itself is rendered below by the panel.
 */
export function changesEmptyText(scope, total, settledCount) {
  if (scope === 'mine' && settledCount > 0) return 'Its edits are committed.';
  if (scope === 'mine' && total > 0) {
    return `None of the ${total} uncommitted file${total === 1 ? '' : 's'} here came from its edit tools. Changes it made through the shell show under <b>All uncommitted</b>.`;
  }
  return 'Nothing uncommitted in this repository.';
}
