// Sessions that no live process owns: history from disk, read-only review, and resume.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, firstLine, toolActivity, trailingQuestion } from './util.js';
import * as claude from './claude.js';
import * as pi from './pi.js';
import * as hermes from './hermes.js';
import * as opencode from './opencode.js';
import { binFor, startInTmux } from './launch.js';

export const keyOf = (a) => (a?.sessionId && a?.harness ? `${a.harness}:${a.sessionId}` : null);

function parseKey(key) {
  const i = String(key).indexOf(':');
  return i > 0 ? { harness: key.slice(0, i), sessionId: key.slice(i + 1) } : null;
}

const exists = (p) => (p && fs.existsSync(p) ? p : null);
const isDir = (p) => {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
};

/** The shape the UI shows for a session that isn't running. */
export function recordFromSummary(s, extra = {}) {
  const key = keyOf(s);
  const q = s.outcome === 'finished' ? trailingQuestion(s.lastText) : null;
  const outcome = q ? 'asked' : s.outcome;
  const activity = {
    'mid-task': s.tool ? `Stopped mid-task: ${toolActivity(s.tool)}` : 'Stopped mid-task',
    asked: `Asked: ${q}`,
    finished: `Finished: ${firstLine(s.lastText)}`,
    interrupted: 'Interrupted',
    error: `Stopped on an error${s.error ? `: ${s.error}` : ''}`,
    empty: 'No messages',
  }[outcome] || '';
  const cwd = s.cwd || null;
  return {
    id: `sleep:${key}`,
    key,
    asleep: true,
    state: 'asleep',
    harness: s.harness,
    sessionId: s.sessionId,
    transcript: s.transcript || null,
    dbFile: s.dbFile || null,
    cwd,
    homeCwd: s.homeCwd || null,
    project: cwd ? path.basename(cwd) : '?',
    name: s.title || (cwd ? path.basename(cwd) : s.sessionId),
    title: s.title || null,
    model: s.model,
    provider: s.provider,
    profile: s.profile,
    branch: s.branch,
    lastPrompt: s.lastPrompt,
    activity,
    question: q,
    outcome,
    lastActivityAt: s.lastActivityAt,
    stateSince: s.lastActivityAt,
    subagents: [],
    control: null,
    window: null,
    ...extra,
  };
}

// ---------- reading a dormant session ----------

function openDormant(rec, opts) {
  switch (rec.harness) {
    case 'claude': {
      const file = exists(rec.transcript) || claude.findTranscript(rec.homeCwd || rec.cwd, rec.sessionId);
      return file ? claude.openTranscript(file, opts) : null;
    }
    case 'omp':
    case 'pi': {
      const file = exists(rec.transcript) || pi.findSessionFile(rec.sessionId);
      return file ? pi.openTranscript(file, opts) : null;
    }
    case 'hermes':
      return hermes.openSession(rec.sessionId, exists(rec.dbFile) || undefined);
    case 'opencode':
      return opencode.openSession(rec.sessionId);
    default:
      return null;
  }
}

const dormantCache = new Map(); // key -> tracker (most recently used last)

/** A tracker over a session's full transcript, for the feed of a sleeping or past agent. */
export function dormant(rec) {
  if (!rec?.key) return null;
  let tr = dormantCache.get(rec.key);
  if (tr) {
    dormantCache.delete(rec.key);
    tr.poll(Date.now());
  } else {
    tr = openDormant(rec);
    if (!tr) return null;
  }
  dormantCache.set(rec.key, tr);
  while (dormantCache.size > 12) dormantCache.delete(dormantCache.keys().next().value);
  return tr;
}

// ---------- history ----------

const SKIM = { maxInitial: 192 * 1024 }; // the tail is enough to know how a session ended
const summaryCache = new Map(); // source -> { sig, summary }
let historyCache = { at: 0, list: [] };

function skim(source, sig, open) {
  const hit = summaryCache.get(source);
  if (hit && hit.sig === sig) return hit.summary;
  let summary = null;
  try { summary = open()?.summary() || null; } catch { /* unreadable */ }
  summaryCache.set(source, { sig, summary });
  return summary;
}

export function jsonlFilesUnder(roots, since) {
  const out = [];
  for (const root of roots) {
    let dirs;
    try { dirs = fs.readdirSync(root); } catch { continue; }
    for (const d of dirs) {
      const dir = path.join(root, d);
      let names;
      try { names = fs.readdirSync(dir); } catch { continue; }
      for (const n of names) {
        if (!n.endsWith('.jsonl')) continue;
        const p = path.join(dir, n);
        try {
          const st = fs.statSync(p);
          if (st.isFile() && st.mtimeMs >= since) out.push({ path: p, mtime: st.mtimeMs, size: st.size });
        } catch { /* gone */ }
      }
    }
  }
  return out;
}

/** Recent sessions across all harnesses, newest first. */
export function history({ days = 7, limit = 80 } = {}) {
  if (Date.now() - historyCache.at < 15000) return historyCache.list;
  const since = Date.now() - days * 86400e3;
  const files = [
    ...jsonlFilesUnder([path.join(HOME, '.claude/projects')], since).map((f) => ({ ...f, kind: 'claude' })),
    ...jsonlFilesUnder(pi.sessionRoots(), since).map((f) => ({ ...f, kind: 'pi' })),
  ].sort((a, b) => b.mtime - a.mtime).slice(0, limit * 2);
  const summaries = files.map((f) => skim(f.path, `${f.mtime}:${f.size}`,
    () => (f.kind === 'claude' ? claude.openTranscript(f.path, SKIM) : pi.openTranscript(f.path, SKIM))));
  for (const r of hermes.recentSessions(since, limit)) {
    summaries.push(skim(`hermes:${r.sid}`, String(r.at), () => hermes.openSession(r.sid, r.dbFile)));
  }
  for (const r of opencode.recentSessions(since, limit)) {
    summaries.push(skim(`opencode:${r.sid}`, String(r.at), () => opencode.openSession(r.sid)));
  }
  const list = summaries
    .filter((s) => s && s.outcome !== 'empty' && (s.lastPrompt || s.lastText))
    .map((s) => recordFromSummary(s, { reason: 'history' }))
    .sort((a, b) => (b.lastActivityAt || 0) - (a.lastActivityAt || 0))
    .slice(0, limit);
  historyCache = { at: Date.now(), list };
  return list;
}

/** Find a session by key: in history if we've seen it, otherwise straight from disk. */
export function resolve(key) {
  const hit = historyCache.list.find((r) => r.key === key);
  if (hit) return hit;
  const k = parseKey(key);
  if (!k) return null;
  const tr = openDormant({ ...k, key }, SKIM);
  return tr ? recordFromSummary(tr.summary(), { reason: 'history' }) : null;
}

// ---------- resume ----------

/** What picks a session back up: its harness's command (argv) and the folder to run it in. Throws when it can't be. */
export function resumePlan(rec) {
  const bin = binFor(rec.harness);
  if (!bin) throw new Error(`${rec.harness} is not on malkuth's PATH`);
  let argv;
  if (rec.harness === 'claude') {
    argv = [bin, '--resume', rec.sessionId, ...(rec.model && /^claude-[\w.-]+$/.test(rec.model) ? ['--model', rec.model] : [])];
  } else if (rec.harness === 'omp' || rec.harness === 'pi') {
    const file = exists(rec.transcript) || pi.findSessionFile(rec.sessionId);
    if (!file) throw new Error('The session file is gone');
    // omp --restore also carries on the turn (and subagents) the last process left unfinished
    argv = rec.harness === 'omp'
      ? [bin, `--restore=${file}`, ...(rec.profile ? [`--profile=${rec.profile}`] : [])]
      : [bin, '--session', file];
  } else if (rec.harness === 'hermes') {
    // Sessions live in their profile's database, so name the profile or Hermes looks in the sticky one.
    argv = [bin, ...hermes.profileArgs(rec), 'chat', '--resume', rec.sessionId];
  } else if (rec.harness === 'opencode') {
    argv = [bin, '--session', rec.sessionId];
  } else {
    throw new Error('Unknown harness');
  }
  // A VS Code session is shown where it works, but Claude only finds it again from the folder it started in.
  const home = rec.homeCwd || rec.cwd;
  let cwd = home && isDir(home) ? home : null;
  if (!cwd) {
    // Claude finds sessions by project folder, so it can't resume from anywhere else.
    if (rec.harness === 'claude') throw new Error(`The project folder ${home || '(unknown)'} no longer exists`);
    cwd = HOME;
  }
  return { argv, cwd };
}

export async function resume(rec, { openTerminal = true } = {}) {
  const { argv, cwd } = resumePlan(rec);
  return startInTmux({ name: rec.title || rec.name || `${rec.harness}-${rec.project}`, cwd, argv, openTerminal });
}
