// Pure helpers for answer-and-prompt (§7 fast-loop spec).
// Kept dependency-free so node --test can import it.

/**
 * Whether the panel should offer the "type in its terminal" fallback (§7.1):
 * the Chat is blocked on its own screen, but parseMenu read no Menu as buttons
 * (and no Form/permission card owns the box instead). Menus that did parse show
 * buttons (menu / a.menu); Forms and permissions are answered through opencode's
 * service, never off the screen.
 */
export function menuFallback(a, menu) {
  if (!a || a.asleep || !a.control) return false;
  if (menu || a.menu) return false;
  if (a.form || a.permission) return false;
  return a.state === 'blocked' || a.vs === 'blocked';
}

/**
 * Upload every attached picture at once (§7.4): distinct files, so they go in
 * parallel. uploadOne(pic) resolves { ok, path, error? }. Paths are cached on
 * pic.paths[box] as they land (a retry after a partial failure reuses them, §4),
 * the returned paths keep picture order, and the first failure by picture order
 * is reported.
 */
export async function uploadPictures(pics, box, uploadOne) {
  const paths = new Array(pics.length);
  const failures = await Promise.all(pics.map(async (p, i) => {
    p.paths ||= {};
    if (!p.paths[box]) {
      const r = await uploadOne(p).catch((e) => ({ ok: false, error: e?.message || 'Server unreachable' }));
      if (!r?.ok) return r?.error || 'Could not attach that picture';
      p.paths[box] = r.path; // a retry after a failed send doesn't upload it again
    }
    paths[i] = p.paths[box];
    return null;
  }));
  const failed = failures.findIndex(Boolean);
  return failed >= 0 ? { paths, error: failures[failed] } : { paths, error: null };
}

/**
 * Send to many Chats at once (§7.4): each target is a different terminal, so
 * they go in parallel. sendOne(item) resolves { ok, error? }; a throw counts
 * as a miss for that item. Returns per-item results in item order and the
 * missed count for the "N refused" tally.
 */
export async function sendToMany(items, sendOne) {
  const results = await Promise.all(items.map(async (item) => {
    try {
      const r = await sendOne(item);
      return r?.ok ? { ok: true } : { ok: false, error: r?.error || 'error' };
    } catch (e) {
      return { ok: false, error: e?.message || 'error' };
    }
  }));
  return { results, missed: results.filter((r) => !r.ok).length };
}
