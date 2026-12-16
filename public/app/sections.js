// Sectioning the two lists: the Agents list and History are each cut by one axis at a time (what a section is under
// each axis, the order its sections run in, which rows a fold hides and which rows the number keys reach), and the
// settings those need, with the migration from the old box layout and the two old fold stores.
// Pure: no DOM and nothing from the app, so it is tested on plain objects (test/sections.test.js); the lists draw
// what this lays out (panel.js, app/chrome.js).

/** The Agents list's axes, in the order the control offers them. */
export const AGENT_AXES = [
  { id: 'groups', label: 'Groups' },
  { id: 'project', label: 'Project' },
  { id: 'box', label: 'Box' },
  { id: 'harness', label: 'Harness' },
  { id: 'state', label: 'State' },
  { id: 'none', label: 'None' },
];

/** History's axes: its own, with no box while outposts do not feed History. */
export const HISTORY_AXES = [
  { id: 'day', label: 'Day' },
  { id: 'project', label: 'Project' },
  { id: 'harness', label: 'Harness' },
  { id: 'outcome', label: 'How it ended' },
  { id: 'group', label: 'Group' },
  { id: 'none', label: 'None' },
];

export const SECTIONS_KEY = 'malkuth.sections';
export const HISTORY_SECTIONS_KEY = 'malkuth.historySections';
export const RAIL_KEY = 'malkuth.rail';
export const FOLDS_KEY = 'malkuth.folds';

const known = (list, id) => list.some((a) => a.id === id);

/** A `<select>`'s options for an axis list, `selected` the one shown. */
export const axisOptions = (list, selected) => list.map((a) => `<option value="${a.id}"${a.id === selected ? ' selected' : ''}>${a.label}</option>`).join('');

// ---------- the Agents list ----------

/** The state axis's sections, in order: needs you, done, error, working, idle, then asleep at the tail. */
export const STATE_SECTIONS = [
  { id: 'needs', label: 'Needs you', of: (vs) => vs === 'blocked' },
  { id: 'done', label: 'Done', of: (vs) => vs === 'done' },
  { id: 'error', label: 'Error', of: (vs) => vs === 'error' },
  { id: 'working', label: 'Working', of: (vs) => vs === 'tool' || vs === 'thinking' || vs === 'responding' },
  { id: 'idle', label: 'Idle', of: (vs) => vs === 'idle' },
  { id: 'asleep', label: 'Asleep', of: (vs) => vs === 'asleep' },
];

/**
 * The Agents list's sections under `axis`: [{ id, name, rows, … }] in the order shown. A section with `head: false`
 * is a plain list with no header (the none axis, and groups with none made); `keep` marks a section that stays with
 * no rows (a group to drop a chat on, a box to say it can't be reached).
 *
 * ctx: groups [{ id, name, hue, members }], sort (rows) => rows (the state-then-recency order), boxNames (this box
 * first, then as configured), boxLabel (box) => name, boxState (box) => { state, error } | null, lotKey (row) => key,
 * lotName (key, row) => name (the lot as the map cuts it), harnessLabel (harness) => name.
 */
export function agentSections(rows, axis, ctx = {}) {
  const { groups = [], sort = (list) => list, boxNames = [], boxLabel = (b) => b || 'this box', boxState = () => null,
    lotKey = (r) => r.lot || r.cwd || '?', lotName = (key) => key, harnessLabel = (h) => h } = ctx;
  const list = sort(rows);
  const groupOf = (r) => (r.key ? groups.find((g) => g.members.includes(r.key)) || null : null);
  switch (axis) {
    case 'project':
      return named(list, lotKey, (key, section) => lotName(key, section[0])).map((s) => ({ ...s, lot: s.id }));
    case 'box': {
      const names = [...boxNames];
      for (const r of list) { const b = r.host || ''; if (!names.includes(b)) names.push(b); } // a box that left the config
      return names.map((b) => ({ id: b, name: boxLabel(b), box: b, state: boxState(b), keep: true, rows: list.filter((r) => (r.host || '') === b) }));
    }
    case 'harness':
      return named(list, (r) => r.harness || '?', (key) => harnessLabel(key));
    case 'state':
      return STATE_SECTIONS.map((s) => ({ id: s.id, name: s.label, rows: list.filter((r) => s.of(r.vs)) })).filter((s) => s.rows.length);
    case 'none':
      return [{ id: null, name: null, head: false, rows: list }];
    case 'groups':
    default: {
      if (!groups.length) return [{ id: null, name: null, head: false, rows: list }]; // no groups made: a plain list
      const out = groups.map((g) => ({ id: g.id, name: g.name, hue: g.hue, group: g.id, drop: g.id, keep: true, rows: list.filter((r) => groupOf(r) === g) }));
      out.push({ id: '', name: 'Not in a group', drop: '', keep: true, tail: true, rows: list.filter((r) => !groupOf(r)) });
      return out;
    }
  }
}

// ---------- History ----------

/** The how-it-ended axis's sections, in order; a session still running sits under Running. */
export const OUTCOME_SECTIONS = [
  { id: 'running', label: 'Running', of: (r) => !!r.liveId },
  { id: 'asked', label: 'Asked you', of: (r) => !r.liveId && r.outcome === 'asked' },
  { id: 'blocked', label: 'Was waiting on you', of: (r) => !r.liveId && r.outcome === 'blocked' },
  { id: 'error', label: 'Error', of: (r) => !r.liveId && r.outcome === 'error' },
  { id: 'mid-task', label: 'Stopped mid-task', of: (r) => !r.liveId && r.outcome === 'mid-task' },
  { id: 'interrupted', label: 'Interrupted', of: (r) => !r.liveId && r.outcome === 'interrupted' },
  { id: 'finished', label: 'Finished', of: (r) => !r.liveId && r.outcome === 'finished' },
];

const pad2 = (n) => String(n).padStart(2, '0');
/** A moment's local day, as YYYY-MM-DD (the key a day section folds under). */
export function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
/** A day's header: Today, Yesterday, then the weekday and date. */
export function dayName(key, now = Date.now()) {
  if (key === dateKey(now)) return 'Today';
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key === dateKey(y.getTime())) return 'Yesterday';
  return new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

/**
 * History's sections under `axis`: [{ id, name, rows, … }] in the order shown, the rows in the list's own order
 * (newest first) within each. A session files under the day of its last activity.
 *
 * ctx: groups, now (for Today and Yesterday), projectKey (row) => key, projectName (row) => name,
 * harnessLabel (harness) => name.
 */
export function historySections(rows, axis, ctx = {}) {
  const { groups = [], now = Date.now(), projectKey = (r) => r.cwd || r.project || '?', projectName = (r) => r.project || r.cwd || '?',
    harnessLabel = (h) => h } = ctx;
  const list = rows;
  const groupOf = (r) => (r.key ? groups.find((g) => g.members.includes(r.key)) || null : null);
  switch (axis) {
    case 'project':
      return named(list, projectKey, (key, section) => projectName(section[0]));
    case 'harness':
      return named(list, (r) => r.harness || '?', (key) => harnessLabel(key));
    case 'outcome':
      return OUTCOME_SECTIONS.map((s) => ({ id: s.id, name: s.label, rows: list.filter(s.of) })).filter((s) => s.rows.length);
    case 'group': {
      const out = groups.map((g) => ({ id: g.id, name: g.name, hue: g.hue, group: g.id, drop: g.id, keep: true, rows: list.filter((r) => groupOf(r) === g) }));
      out.push({ id: '', name: 'Not in a group', drop: '', keep: true, tail: true, rows: list.filter((r) => !groupOf(r)) });
      return out;
    }
    case 'none':
      return [{ id: null, name: null, head: false, rows: list }];
    case 'day':
    default: {
      const by = new Map();
      for (const r of list) {
        const k = dateKey(r.lastActivityAt || 0);
        if (!by.has(k)) by.set(k, []);
        by.get(k).push(r);
      }
      return [...by].sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0)) // newest first
        .map(([id, section]) => ({ id, name: dayName(id, now), rows: section }));
    }
  }
}

/** One section per key, in the order the rows came, sorted by name. */
function named(list, keyOf, nameOf) {
  const by = new Map();
  for (const r of list) {
    const k = String(keyOf(r));
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  return [...by].map(([id, section]) => ({ id, name: nameOf(id, section), rows: section }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.id).localeCompare(String(b.id)));
}

// ---------- laying a list out: folds and the number keys ----------

/**
 * What a list shows, section by section: { sections: [{ section, folded, rows: [{ row, kbd }] }], order }.
 *   folded (section) => bool       is its header folded
 *   showThrough (row) => bool      a row a folded section still shows (the Agents list's rows that need you)
 *   number (row) => bool           a row the number keys reach (1–9 on the first nine, in the order shown)
 *   hideEmpty                      leave out a section with no rows at all (the filter's: it hides what it emptied)
 */
export function layout(sections, { folded = () => false, showThrough = () => false, number = () => false, hideEmpty = false } = {}) {
  const order = [];
  let n = 0;
  const out = [];
  for (const section of sections) {
    if (hideEmpty && !section.rows.length) continue;
    const shut = section.head !== false && !!folded(section);
    const rows = (shut ? section.rows.filter(showThrough) : section.rows).map((row) => {
      let kbd = null;
      if (number(row)) { order.push(row); kbd = n < 9 ? ++n : (n++, null); }
      return { row, kbd };
    });
    out.push({ section, folded: shut, rows });
  }
  return { sections: out, order };
}

// ---------- folds, kept per axis in this browser ----------

const read = (storage, key) => {
  try { return JSON.parse(storage?.getItem(key)) ?? null; } catch { return null; }
};
const tidy = (f) => ({ agents: { ...(f?.agents || {}) }, history: { ...(f?.history || {}) } });

/**
 * The fold store, with the two old ones brought in: `malkuth.groupFold` as the Agents list's groups axis and
 * `malkuth.boxClosed` as its box axis. `migrated`: nothing was saved under the new key, so what this returns is
 * worth saving.
 */
export function loadFolds(storage) {
  const saved = read(storage, FOLDS_KEY);
  if (saved && typeof saved === 'object') return { folds: tidy(saved), migrated: false };
  const group = read(storage, 'malkuth.groupFold');
  const box = read(storage, 'malkuth.boxClosed');
  return { folds: tidy({ agents: { groups: group && typeof group === 'object' ? group : {}, box: box && typeof box === 'object' ? box : {} } }), migrated: true };
}

/** Is this section folded, on this list under this axis? */
export const isFolded = (folds, list, axis, key) => !!folds?.[list]?.[axis]?.[String(key)];

/** Folds or opens a section; returns whether it is folded now. */
export function toggleFold(folds, list, axis, key) {
  const perAxis = ((folds[list] ||= {})[axis] ||= {});
  if (perAxis[String(key)]) delete perAxis[String(key)];
  else perAxis[String(key)] = true;
  return !!perAxis[String(key)];
}

/** Drops the folds under one axis whose sections are gone (a group broken up), keeping those in `keep`. */
export function pruneFolds(folds, list, axis, keep) {
  const perAxis = folds?.[list]?.[axis];
  if (!perAxis) return false;
  let changed = false;
  for (const key of Object.keys(perAxis)) if (!keep.includes(key)) { delete perAxis[key]; changed = true; }
  return changed;
}

// ---------- the settings ----------

/**
 * The Agents list's axis and whether the rail of boxes is on, with `malkuth.boxLayout` migrated as the spec has it:
 * a section per box → the box axis, rail off; a rail → rail on, the groups axis; all together → the none axis, rail
 * off; nothing saved → groups, rail off. `migrated`: the new keys aren't there yet, so what this returns is worth
 * saving.
 */
export function loadAgentSections(storage) {
  const axis = read(storage, SECTIONS_KEY);
  if (known(AGENT_AXES, axis)) return { axis, rail: read(storage, RAIL_KEY) === true, migrated: false };
  const old = read(storage, 'malkuth.boxLayout');
  return { axis: old === 'sections' ? 'box' : old === 'mixed' ? 'none' : 'groups', rail: old === 'rail', migrated: true };
}

/** History's own axis (day unless saved). `migrated`: nothing saved yet. */
export function loadHistoryAxis(storage) {
  const axis = read(storage, HISTORY_SECTIONS_KEY);
  return known(HISTORY_AXES, axis) ? { axis, migrated: false } : { axis: 'day', migrated: true };
}
