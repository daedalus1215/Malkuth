// The Saved tab of the prompt history popover (the Library, #70): its order, search and parts, and what a dropped
// file becomes. No page here, so the tests can read it; app/promptpop.js draws the tab.

/** The Saved order setting's values, the default first. */
export const SAVED_ORDERS = [
  { id: 'used', label: 'last used' },
  { id: 'name', label: 'name' },
  { id: 'newest', label: 'newest saved' },
];

const SORTS = {
  used: (a, b) => (b.usedAt || b.at || 0) - (a.usedAt || a.at || 0),
  name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  newest: (a, b) => (b.at || 0) - (a.at || 0),
};

const base = (folder) => String(folder || '').replace(/\/+$/, '').split(/[/:]/).pop() || String(folder || '');

/**
 * The tab's rows in parts: [{ part: 'here' | 'rest', label, rows }]. 'here' is the saved prompts of the chat's project
 * (its lot's folder), 'rest' every other; an empty part is left out. q searches the name and the text.
 */
export function savedParts(list, { project = null, q = '', order = 'used' } = {}) {
  const words = String(q || '').trim().toLowerCase();
  const rows = (list || []).filter((p) => !words || p.name.toLowerCase().includes(words) || p.text.toLowerCase().includes(words));
  const sort = SORTS[order] || SORTS.used;
  const here = project ? rows.filter((p) => p.project === project).sort(sort) : [];
  const rest = rows.filter((p) => !here.includes(p)).sort(sort);
  return [
    here.length && { part: 'here', label: base(project), rows: here },
    rest.length && { part: 'rest', label: 'Everywhere', rows: rest },
  ].filter(Boolean);
}

/** A save's default name: its first six words. */
export const firstWords = (text, n = 6) => String(text || '').split(/\s+/).filter(Boolean).slice(0, n).join(' ');

/** A dropped file as a saved prompt ({ name, text, origin }), or null: only .md and .txt, and not empty. */
export function fromFile(fileName, text) {
  const m = String(fileName || '').match(/^(.*)\.(md|txt)$/i);
  if (!m || !String(text || '').trim()) return null;
  return { name: m[1], text: String(text), origin: 'file' };
}

// ---------- the issue source (#72): From an issue… in the Saved tab ----------

/**
 * The From an issue… button, by the chat's folder and what the server said of it ({ ok, repo } | { ok: false, reason };
 * undefined while asking): { disabled, title }.
 */
export function issueButton(project, check) {
  if (!project) return { disabled: true, title: 'This chat has no folder' };
  if (check === undefined) return { disabled: true, title: 'Asking gh about this folder…' };
  if (!check?.ok) return { disabled: true, title: check?.reason || 'gh failed' };
  return { disabled: false, title: `Save one of ${check.repo}'s issues as a prompt` };
}

/** An issue as its search row shows it: #n (with its repo when another's), the title, open/closed, its last day. */
export const issueRow = (x) => ({
  ref: `${x.repo ? x.repo : ''}#${x.n}`,
  title: String(x.title ?? ''),
  state: x.state === 'open' ? 'open' : 'closed',
  when: /^\d{4}-\d\d-\d\d/.test(String(x.updated)) ? String(x.updated).slice(0, 10) : '',
});

// ---------- Condense (#82): the editor's verb for trimming a source's raw text ----------

const CONDENSE_HARNESSES = ['claude', 'omp', 'pi', 'hermes', 'opencode'];

/** The Condense with / Condense runs on settings, as kept (anything unknown: the default). */
export const condenseSettings = (raw = {}) => ({
  harness: CONDENSE_HARNESSES.includes(raw.harness) ? raw.harness : 'claude',
  model: String(raw.model ?? '').trim(),
  runsOn: raw.runsOn === 'hub' ? 'hub' : 'folder',
});

/** The body of a /api/condense call: the folder only when it runs on the folder's box (with none, the hub runs it). */
export function condenseBody(action, s, folder, { text, instructions } = {}) {
  return {
    action,
    harness: s.harness,
    ...(action === 'run' ? { model: s.model, text, instructions } : {}),
    ...(s.runsOn === 'folder' && folder ? { cwd: folder } : {}),
  };
}
