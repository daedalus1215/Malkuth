// Pure helpers for the Feed's optimistic echo (§4 fast-loop spec).
// Kept dependency-free so node --test can import it.

export const ECHO_GRACE_MS = 5000;

// Same truncation shape as lib/util.trunc (4000-char feed prefix, ellipsis when cut).
export function truncFeedText(s, n = 4000) {
  if (s == null) return '';
  s = String(s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

// The key used to reconcile a pending echo with an incoming kind:'user' feed event.
export function echoMatchKey(text, n = 4000) {
  return truncFeedText(text, n);
}

export function echoMatchesEvent(pendingKey, eventText, n = 4000) {
  if (!pendingKey) return false;
  return pendingKey === echoMatchKey(eventText, n);
}
