// Prompt history (docs/specs/chat-list.md §10): what you've said, read from the days through the text-bearing range
// route (/api/days), joined into chats. A chat is a group's members (the group's rule) or, for any other, a session
// and those it succeeded under one process (/clear, /resume: the succession record). No page here, so the tests can
// read it; app/promptpop.js draws the popover and panel.js seeds the box's ↑ from it.

export const NEWEST = 200; // the rows the popover shows and the prompts ↑ loads (§10.2, §10.4)

const isShell = (text) => /^\s*!/.test(text); // a `!` shell line is not a prompt (§10.1)

/**
 * The chats in a range: [{ id, keys, name, project, cwd, hue, joined: 'group' | 'clear' | null, prompts: [{ t, text }] }],
 * prompts oldest first, the chat with the newest prompt first. `range` is /api/days' answer; `groups` the server's.
 */
export function chatsOf(range, groups = []) {
  const sessions = new Map(); // key -> { key, name, project, cwd, last, prompts }
  for (const d of range?.days || []) {
    for (const s of d.sessions || []) {
      const e = sessions.get(s.key) || { key: s.key, name: null, project: s.project, cwd: s.cwd, lot: s.lot || s.cwd, last: 0, prompts: [], turns: [] };
      e.name = s.name || s.title || e.name || s.key;
      // session meta a dormant (sleep:) record is rebuilt from, when an agent row is picked (§9)
      Object.assign(e, { harness: s.harness, sessionId: s.sessionId, transcript: s.transcript, model: s.model, title: s.title, branch: s.branch });
      for (const t of s.turns || []) {
        // every text-bearing turn, for searching the Feed too (§9): you-rows drop shell lines as prompts do
        e.turns.push({ t: t.t, key: s.key, prompt: t.prompt && !isShell(t.prompt) ? t.prompt : null, reply: t.reply || null });
        if (!t.prompt || isShell(t.prompt)) continue;
        e.prompts.push({ t: t.t, text: t.prompt });
        e.last = Math.max(e.last, t.t || 0);
      }
      sessions.set(s.key, e);
    }
  }
  // each key's chat: its group's, or the end of its succession chain
  const owner = new Map();
  for (const g of groups || []) for (const m of g.members || []) owner.set(typeof m === 'string' ? m : m.key, `group:${g.id}`);
  const succ = range?.succession || {};
  const end = (key) => {
    const seen = new Set();
    let k = key;
    while (succ[k] && !seen.has(k)) { seen.add(k); k = succ[k]; }
    return k;
  };
  const chats = new Map();
  for (const s of sessions.values()) {
    const id = owner.get(s.key) || owner.get(end(s.key)) || end(s.key);
    const c = chats.get(id) || { id, keys: [], sessions: [] };
    c.keys.push(s.key);
    c.sessions.push(s);
    chats.set(id, c);
  }
  const out = [];
  for (const c of chats.values()) {
    const prompts = c.sessions.flatMap((s) => s.prompts).sort((a, b) => a.t - b.t);
    const turns = c.sessions.flatMap((s) => s.turns).sort((a, b) => a.t - b.t);
    if (!prompts.length) continue;
    const g = c.id.startsWith('group:') ? groups.find((x) => `group:${x.id}` === c.id) : null;
    const newest = [...c.sessions].sort((a, b) => b.last - a.last)[0];
    const current = g ? newest : sessions.get(c.id) || newest; // a chain's current session is its end
    out.push({
      id: c.id, keys: c.keys, name: current.name, project: current.project, cwd: current.cwd, lot: current.lot, hue: g?.hue ?? null,
      groupName: g?.name ?? null, joined: g ? 'group' : c.keys.length > 1 ? 'clear' : null, prompts, turns, sessions: c.sessions,
    });
  }
  return out.sort((a, b) => b.prompts.at(-1).t - a.prompts.at(-1).t);
}

/** The chat a session key belongs to, or null. */
export const chatFor = (chats, key) => (key ? chats.find((c) => c.keys.includes(key) || c.id === key) || null : null);

/**
 * What the popover lists: { rows: [{ t, text, chat }], total }, newest first, the newest `max` of `total`. scope 'chat'
 * is the chat of `key`; 'all' every chat interleaved by time, where the search matches the chat's name too.
 */
export function promptRows(chats, { scope = 'chat', key = null, q = '', max = NEWEST } = {}) {
  const words = String(q || '').trim().toLowerCase();
  const from = scope === 'chat' ? [chatFor(chats, key)].filter(Boolean) : chats;
  let rows = from.flatMap((chat) => chat.prompts.map((p) => ({ t: p.t, text: p.text, chat })));
  if (words) {
    rows = rows.filter((r) => r.text.toLowerCase().includes(words)
      || (scope === 'all' && String(r.chat.name || '').toLowerCase().includes(words)));
  }
  rows.sort((a, b) => b.t - a.t);
  return { rows: rows.slice(0, max), total: rows.length };
}

/**
 * What the popover searches (§9): prompts and replies merged, newest first. Rows are
 * { kind: 'you' | 'agent', t, text, chat, key } — `key` is the session a reply row jumps
 * from. `filter` is 'both' (default), 'you' or 'agents'. As promptRows, the search matches
 * the chat's name too in scope 'all'.
 */
export function searchRows(chats, { scope = 'chat', key = null, q = '', filter = 'both', max = NEWEST } = {}) {
  const words = String(q || '').trim().toLowerCase();
  const from = scope === 'chat' ? [chatFor(chats, key)].filter(Boolean) : chats;
  const hits = (r) => !words || r.text.toLowerCase().includes(words)
    || (scope === 'all' && String(r.chat.name || '').toLowerCase().includes(words));
  let rows = [];
  if (filter !== 'agents') rows.push(...from.flatMap((chat) => chat.prompts.map((p) => ({ kind: 'you', t: p.t, text: p.text, chat, key: null }))));
  if (filter !== 'you') {
    rows.push(...from.flatMap((chat) => (chat.turns || [])
      .filter((t) => t.reply)
      .map((t) => ({ kind: 'agent', t: t.t, text: t.reply, chat, key: t.key }))));
  }
  rows = rows.filter(hits).sort((a, b) => b.t - a.t);
  return { rows: rows.slice(0, max), total: rows.length };
}

const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/** A day header's words: Today, Yesterday, then the weekday and date. */
export function dayLabel(t, now = Date.now()) {
  if (dayKey(t) === dayKey(now)) return 'Today';
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (dayKey(t) === dayKey(y.getTime())) return 'Yesterday';
  return new Date(t).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}

/** Rows (newest first) under a header for each day: [{ label, rows }]. */
export function daySections(rows, now = Date.now()) {
  const out = [];
  for (const r of rows) {
    const label = dayLabel(r.t, now);
    if (out.at(-1)?.label !== label) out.push({ label, rows: [] });
    out.at(-1).rows.push(r);
  }
  return out;
}

/** A chat's last `n` prompts, newest first: the row's last-prompt line, expanded (§10.5). */
export const lastPrompts = (chat, n = 3) => (chat ? chat.prompts.slice(-n).reverse() : []);

/** A chat's newest `max` prompts' texts, oldest first: what the box's ↑ loads (§10.3). */
export const chainPrompts = (chat, max = NEWEST) => (chat ? chat.prompts.slice(-max).map((p) => p.text) : []);
