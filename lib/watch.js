// Reads each live agent's feed as it grows, for what no single snapshot shows:
//   - the files it has edited, so two agents changing the same file can be told about each other (conflicts);
//   - whether it's stuck: the same tool failing again and again, the same call repeated, a command that has been
//     running for ages, or a busy agent that has gone quiet.
// Works from the normalized feed events, so it's the same for every harness.
import path from 'node:path';
import { repoRoot } from './git.js';
import { firstLine, trunc } from './util.js';

export const ERROR_STREAK = 4; // tool calls failing in a row
export const REPEAT_STREAK = 4; // the same call (tool and arguments) in a row
export const LONG_TOOL_MS = 10 * 60e3; // one tool call running this long
export const SILENT_MS = 10 * 60e3; // busy, but nothing written for this long
export const CONFLICT_MS = 30 * 60e3; // edits this close together count as at the same time

const BUSY = new Set(['thinking', 'tool', 'responding']);

export class Watch {
  constructor() {
    this.reset(null);
  }

  reset(epoch) {
    this.epoch = epoch;
    this.seq = 0;
    this.files = new Map(); // absolute path -> last edit time
    this.errStreak = 0;
    this.lastError = null;
    this.errSince = null;
    this.sig = null;
    this.repeat = 0;
    this.repeatSince = null;
    this.repeatLabel = null;
  }

  /** Takes in what's new in the feed. cwd resolves the relative paths some harnesses give. */
  read(feed, cwd, now = Date.now()) {
    if (!feed) return;
    if (feed.epoch !== this.epoch) this.reset(feed.epoch);
    const events = feed.since(this.seq, Infinity);
    for (const ev of events) this.ingest(ev, cwd, now);
    this.seq = feed.seq;
  }

  ingest(ev, cwd, now) {
    if (ev.kind === 'tool') {
      const t = ev.t || now;
      for (const f of ev.files || []) {
        const abs = path.isAbsolute(f) ? path.normalize(f) : cwd ? path.resolve(cwd, f) : null;
        if (abs) this.files.set(abs, t);
      }
      const sig = `${ev.name}\0${ev.summary || ''}`;
      if (sig === this.sig) this.repeat++;
      else { this.sig = sig; this.repeat = 1; this.repeatSince = t; this.repeatLabel = `${ev.name}${ev.summary ? ` · ${trunc(ev.summary, 80)}` : ''}`; }
    } else if (ev.kind === 'result') {
      if (ev.isError) {
        if (!this.errStreak) this.errSince = ev.t || now;
        this.errStreak++;
        this.lastError = firstLine(ev.text, 140) || 'error';
      } else {
        this.errStreak = 0;
      }
    } else if (ev.kind === 'user') {
      // you stepped in: whatever it was stuck on, you know about it
      this.errStreak = 0;
      this.repeat = 0;
      this.sig = null;
    }
  }

  /** Files edited within `ms` of now. */
  recentFiles(now, ms = CONFLICT_MS) {
    const out = [];
    for (const [f, t] of this.files) if (now - t <= ms) out.push(f);
    return out;
  }

  /** Why the agent looks stuck ({ kind, text, since }), or null. Only for an agent that's still at it. */
  stuck(snap, now = Date.now()) {
    if (!BUSY.has(snap.state)) return null;
    if (this.errStreak >= ERROR_STREAK) {
      return { kind: 'errors', text: `${this.errStreak} tool calls in a row failed: ${this.lastError}`, since: this.errSince };
    }
    if (this.repeat >= REPEAT_STREAK) {
      return { kind: 'repeat', text: `Same call ${this.repeat}× in a row: ${this.repeatLabel}`, since: this.repeatSince };
    }
    const tool = snap.tool;
    if (tool?.since && now - tool.since >= LONG_TOOL_MS) {
      return { kind: 'long', text: `${tool.name} has been running for ${minutes(now - tool.since)}${tool.summary ? `: ${trunc(tool.summary, 80)}` : ''}`, since: tool.since };
    }
    const last = snap.lastActivityAt || snap.stateSince;
    if (!tool && last && now - last >= SILENT_MS) {
      return { kind: 'silent', text: `Busy, but nothing new for ${minutes(now - last)}`, since: last };
    }
    return null;
  }
}

const minutes = (ms) => {
  const m = Math.floor(ms / 60e3);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

/**
 * Agents working on the same thing at once. For each agent: [{ id, name, kind, files }], where kind 'file' means
 * both edited the same files recently (files: those, relative to the repo), and 'tree' that both recently edited
 * files in the same work tree, so one's tests, builds and commits see the other's half-done changes.
 * entries: [{ id, name, files: [absolute paths edited recently] }]
 */
export function conflicts(entries) {
  const out = new Map(entries.map((e) => [e.id, []]));
  const info = entries.map((e) => {
    const byRoot = new Map();
    for (const f of e.files) {
      const root = repoRoot(path.dirname(f));
      if (!root) continue;
      if (!byRoot.has(root)) byRoot.set(root, new Set());
      byRoot.get(root).add(f);
    }
    return { ...e, byRoot };
  });
  for (let i = 0; i < info.length; i++) {
    for (let j = i + 1; j < info.length; j++) {
      const a = info[i];
      const b = info[j];
      for (const [root, fa] of a.byRoot) {
        const fb = b.byRoot.get(root);
        if (!fb) continue;
        const both = [...fa].filter((f) => fb.has(f)).map((f) => path.relative(root, f)).sort();
        const kind = both.length ? 'file' : 'tree';
        out.get(a.id).push({ id: b.id, name: b.name, kind, root, files: both });
        out.get(b.id).push({ id: a.id, name: a.name, kind, root, files: both });
      }
    }
  }
  return out;
}
