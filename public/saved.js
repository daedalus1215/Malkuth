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
