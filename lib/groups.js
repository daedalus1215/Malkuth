// Groups of chats: chats that belong together (one feature's agents across worktrees, a lead and its helpers, a
// review pass), named and kept together. Kept in memory.json (lib/state.js), so every page and box sees the same
// groups, and they outlast a reload and the agents' sleeping and waking.
//
// A group's members are sessions, by session key (an outpost's prefixed with its box, `box/key`, as the pages see
// it). One group per chat: adding a chat to a group takes it out of any other. A chat keeps its place when its session
// changes under it:
//   - the same process in a new session (Claude's /clear): the agent's id stays and its key changes;
//   - a session that ended, and a new one started in its folder (a restart): the new one takes its place, if it
//     started after the old one was last seen running and isn't in a group of its own.
// A member not seen running (nor asleep) for MEMBER_KEEP_MS is forgotten; a group stays until it's broken up.
// A member that moves to a new key is reported to `observe`'s `onMove`, so whatever is kept by key goes with it (the
// site's building, lib/state.js `followSite`).
import crypto from 'node:crypto';

export const GROUP_NAME_MAX = 40;
export const MEMBER_KEEP_MS = 60 * 86400e3;
// each group's colour (a hue), clear of the states' orange, yellow, red and cyan
export const HUES = [270, 150, 320, 95, 230, 35, 190, 0];

const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, GROUP_NAME_MAX);

export class Groups {
  /** saved: what toJSON() gave, from memory.json (or nothing). */
  constructor(saved) {
    this.list = (Array.isArray(saved) ? saved : [])
      .filter((g) => g && typeof g.id === 'string' && Array.isArray(g.members))
      .map((g) => ({
        id: g.id,
        name: cleanName(g.name) || 'Group',
        hue: Number.isFinite(g.hue) ? g.hue : HUES[0],
        members: g.members.filter((m) => m && typeof m.key === 'string').map((m) => ({ key: m.key, cwd: m.cwd || null, at: m.at || 0 })),
      }));
    this.keyById = new Map(); // agent id -> its session key, as last seen: to follow it into a new session
  }

  /** The group a session's in, or null. */
  of(key) {
    return this.list.find((g) => g.members.some((m) => m.key === key)) || null;
  }

  byId(id) {
    return this.list.find((g) => g.id === id) || null;
  }

  /**
   * A new group of these chats (agents as the pages see them: { key, cwd }), each taken out of any group it was in.
   * Returns the group.
   */
  create(name, agents, now = Date.now()) {
    const used = new Set(this.list.map((g) => g.hue));
    const hue = HUES.find((h) => !used.has(h)) ?? HUES[this.list.length % HUES.length];
    const g = { id: crypto.randomUUID().slice(0, 8), name: cleanName(name) || `Group ${this.list.length + 1}`, hue, members: [] };
    this.list.push(g);
    for (const a of agents) this.add(g.id, a, now);
    return g;
  }

  /** Puts a chat in a group (out of any other). False if there's no such group, or the chat has no session yet. */
  add(groupId, a, now = Date.now()) {
    const g = this.byId(groupId);
    if (!g || !a?.key) return false;
    this.take(a.key);
    g.members.push({ key: a.key, cwd: a.cwd || null, at: now });
    return true;
  }

  /** Takes a chat out of its group. False if it wasn't in one. */
  take(key) {
    const g = this.of(key);
    if (!g) return false;
    g.members = g.members.filter((m) => m.key !== key);
    return true;
  }

  /** Renames a group; an empty name leaves it as it was. Returns the name it has, or null if there's no such group. */
  rename(groupId, name) {
    const g = this.byId(groupId);
    if (!g) return null;
    const n = cleanName(name);
    if (n) g.name = n;
    return g.name;
  }

  /** Breaks a group up: the group goes, its chats stay (in no group). */
  remove(groupId) {
    const n = this.list.length;
    this.list = this.list.filter((g) => g.id !== groupId);
    return this.list.length < n;
  }

  /**
   * After each look at the running agents (every box's, as the pages see them: { id, key, cwd, startedAt }), and the
   * keys of those asleep: members follow their sessions, and the long-gone are forgotten. True if anything changed.
   * `onMove(from, to)` is told of each member whose key moved (the site's building goes with it, lib/state.js).
   */
  observe(agents, asleep = [], now = Date.now(), onMove = null) {
    let changed = false;
    const live = new Map(agents.filter((a) => a.key).map((a) => [a.key, a]));
    // the same process in a new session: its member moves to the new key
    const ids = new Map();
    for (const a of agents) {
      if (!a.id || !a.key) continue;
      ids.set(a.id, a.key);
      const was = this.keyById.get(a.id);
      if (was && was !== a.key && this.of(was) && !this.of(a.key)) {
        const m = this.of(was).members.find((x) => x.key === was);
        m.key = a.key;
        m.cwd = a.cwd || m.cwd;
        changed = true;
        onMove?.(was, a.key, now);
      }
    }
    this.keyById = ids;
    // a new session in a gone member's folder, in no group, started after it was last seen: it takes the member's place
    for (const a of agents) {
      if (!a.key || !a.cwd || this.of(a.key)) continue;
      let best = null;
      for (const g of this.list) {
        for (const m of g.members) {
          if (m.cwd !== a.cwd || live.has(m.key) || !m.at || (a.startedAt || 0) < m.at) continue;
          if (!best || m.at > best.at) best = m;
        }
      }
      if (best) {
        const from = best.key;
        best.key = a.key;
        best.at = now;
        changed = true;
        onMove?.(from, a.key, now);
      }
    }
    // running or asleep: still about; gone past MEMBER_KEEP_MS: forgotten
    const sleeping = new Set(asleep);
    for (const g of this.list) {
      const keep = g.members.filter((m) => live.has(m.key) || sleeping.has(m.key) || now - (m.at || 0) <= MEMBER_KEEP_MS);
      if (keep.length !== g.members.length) { g.members = keep; changed = true; }
      for (const m of g.members) if (live.has(m.key)) m.at = now;
    }
    return changed;
  }

  /** For the pages: [{ id, name, hue, members: [session key] }], in the order they were made. */
  view() {
    return this.list.map((g) => ({ id: g.id, name: g.name, hue: g.hue, members: g.members.map((m) => m.key) }));
  }

  /** For memory.json. */
  toJSON() {
    return this.list;
  }
}
