// The "needs you" set (§6.1): blocked + stuck + error + done. Pure: no DOM, no store.
const ATTENTION_ORDER = { blocked: 0, stuck: 1, error: 2, done: 3 };

/** The drawer/attention category for an agent, or null if it needs nothing. Order: blocked → stuck → error → done (§6.1). */
export function attentionKind(a) {
  if (!a) return null;
  if (a.vs === 'blocked') return 'blocked';
  if (a.stuck) return 'stuck';
  if (a.vs === 'error') return 'error';
  if (a.vs === 'done') return 'done';
  return null;
}

/** Agents that need you, in drawer order (§6.1): blocked → stuck → error → done, stable within. */
export function attentionList(agents) {
  return (agents || []).filter((a) => attentionKind(a)).sort((a, b) => {
    const d = (ATTENTION_ORDER[attentionKind(a)] ?? 9) - (ATTENTION_ORDER[attentionKind(b)] ?? 9);
    return d || (b.stateSince || 0) - (a.stateSince || 0);
  });
}

/** A short "why" for the drawer row (§6.1). */
export function attentionWhy(a) {
  const kind = attentionKind(a);
  if (kind === 'blocked') return a.question ? 'Has a question' : 'Needs you';
  if (kind === 'stuck') return 'Stuck';
  if (kind === 'error') return 'Error';
  if (kind === 'done') return 'Finished';
  return '';
}
