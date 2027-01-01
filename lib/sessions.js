// Sessions that no live process owns: history from disk, read-only review, and resume.
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { HOME, firstLine, toolActivity, trailingQuestion } from './util.js';
import * as claude from './claude.js';
import * as pi from './pi.js';
import * as hermes from './hermes.js';
import * as opencode from './opencode.js';
import * as grok from './grok.js';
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
    ...(s.tokensUsed != null ? { tokensUsed: s.tokensUsed } : {}),
    ...(s.cost != null ? { cost: s.cost, costEstimated: !!s.costEstimated } : {}),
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
    case 'grok': {
      const file = exists(rec.transcript) || grok.findTranscript(rec.sessionId);
      return file ? grok.openTranscript(file, opts) : null;
    }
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
  for (const f of grok.recentSessions(since, limit)) {
    summaries.push(skim(f.path, `${f.mtime}:${f.size}`, () => grok.openTranscript(f.path, SKIM)));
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

/** What picks a session back up: its harness's command (argv) and the folder to run it in. Throws when it can't.
 *  `carry: false` reopens an omp session without carrying on the turn its last process left unfinished — a
 *  rollback's: the cut is where the chat ends until it is asked something again. */
export function resumePlan(rec, { carry = true } = {}) {
  const bin = binFor(rec.harness);
  if (!bin) throw new Error(`${rec.harness} is not on malkuth's PATH`);
  let argv;
  if (rec.harness === 'claude') {
    argv = [bin, '--resume', rec.sessionId, ...(rec.model && /^claude-[\w.-]+$/.test(rec.model) ? ['--model', rec.model] : [])];
  } else if (rec.harness === 'omp' || rec.harness === 'pi') {
    const file = exists(rec.transcript) || pi.findSessionFile(rec.sessionId);
    if (!file) throw new Error('The session file is gone');
    // omp --restore also carries on the turn (and subagents) the last process left unfinished; --resume does not
    argv = rec.harness === 'omp'
      ? [bin, `${carry ? '--restore' : '--resume'}=${file}`, ...(rec.profile ? [`--profile=${rec.profile}`] : [])]
      : [bin, '--session', file];
  } else if (rec.harness === 'hermes') {
    // Sessions live in their profile's database, so name the profile or Hermes looks in the sticky one.
    argv = [bin, ...hermes.profileArgs(rec), 'chat', '--resume', rec.sessionId];
  } else if (rec.harness === 'opencode') {
    argv = [bin, '--session', rec.sessionId];
  } else if (rec.harness === 'grok') {
    argv = [bin, '--trust', '--resume', rec.sessionId, ...(rec.model ? ['--model', rec.model] : [])];
  } else {
    throw new Error('Unknown harness');
  }
  return { argv, cwd: sessionCwd(rec) };
}

/** The folder a session runs in, checking it is still there (Claude needs its own project folder). */
function sessionCwd(rec) {
  // A VS Code session is shown where it works, but Claude only finds it again from the folder it started in.
  const home = rec.homeCwd || rec.cwd;
  const cwd = home && isDir(home) ? home : null;
  if (cwd) return cwd;
  // Claude finds sessions by project folder, so it can't resume from anywhere else.
  if (rec.harness === 'claude') throw new Error(`The project folder ${home || '(unknown)'} no longer exists`);
  return HOME;
}

export async function resume(rec, { openTerminal = true, carry = true } = {}) {
  if (rec.harness === 'grok') grok.assertGrokReady();
  const { argv, cwd } = resumePlan(rec, { carry });
  return startInTmux({ name: rec.title || rec.name || `${rec.harness}-${rec.project}`, cwd, argv, openTerminal });
}

// ---------- fork ----------

/**
 * A transcript's records, each with the line it came from (a line that isn't JSON — half written, or not a record
 * at all — is left out).
 */
function records(file) {
  const raw = fs.readFileSync(file, 'utf8');
  const lines = raw.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  const out = [];
  for (const line of lines) {
    let o = null;
    try { o = JSON.parse(line); } catch { /* a line that isn't JSON */ }
    if (o) out.push({ o, line });
  }
  return out;
}

/**
 * Where a session file's cut lands: its records, the index of the session header, and the index the `before`
 * message sits at (the end of the file when there is no `before`). Throws where the file has no header or the
 * message isn't in it — the lookup a fork and an in-place rollback cut with.
 */
function cutAt(file, before) {
  const recs = records(file);
  const hi = recs.findIndex((r) => r.o.type === 'session');
  if (hi < 0) throw new Error('Its transcript has no session header');
  const cut = before ? recs.findIndex((r) => r.o.id === before) : recs.length;
  if (before && cut < 0) throw new Error("That message isn't in its transcript");
  return { recs, hi, cut };
}

/**
 * Harnesses whose fork is a new JSONL beside the parent's (omp, pi): a new session header, the parent linked,
 * and the entries copied. With `before`, only the entries before that message are copied: the fork's history
 * stops there.
 */
function forkSessionFile(rec, file, before) {
  const { recs, hi, cut } = cutAt(file, before);
  if (cut < hi) throw new Error('That message is before its session header');
  const parent = recs[hi].o;
  const at = new Date();
  const id = randomUUID();
  const header = { ...parent, id, timestamp: at.toISOString(), parentSession: parent.id || rec.sessionId };
  const kept = recs.slice(0, cut).map((r, i) => (i === hi ? JSON.stringify(header) : r.line));
  const out = path.join(path.dirname(file), `${at.toISOString().replace(/[:.]/g, '-')}_${id}.jsonl`);
  fs.writeFileSync(out, `${kept.join('\n')}\n`, { flag: 'wx' });
  return { file: out, id };
}

/**
 * Claude's own transcripts: a fork before a message is the parent's records up to that message, in a session of
 * its own (a new id, its own file beside the parent's). The parent's file is never touched.
 */
function claudeCut(file, before) {
  const recs = records(file);
  const at = claude.cutAt(recs.map((r) => r.o), before);
  if (at < 0) throw new Error("That message isn't in its transcript");
  const id = randomUUID();
  // Claude reads a transcript only when it is compact JSON, and each record names the session it belongs to.
  const kept = recs.slice(0, at).map((r) => (
    r.o.sessionId ? JSON.stringify({ ...r.o, sessionId: id }) : r.line
  ));
  const out = path.join(path.dirname(file), `${id}.jsonl`);
  fs.writeFileSync(out, `${kept.join('\n')}\n`, { flag: 'wx' });
  return { file: out, id };
}

/**
 * Claude's rollback cut, in place: the same records a fork keeps, but the session's own file. The records already
 * carry the original sessionId, and Claude reads a transcript only when it is compact JSON, so the head is kept
 * exactly as Claude wrote it. Written to a temp file and renamed over the original, so a reader mid-tail sees the
 * file replaced and starts over rather than a half-cut one.
 */
function claudeRollbackCut(file, before) {
  const recs = records(file);
  const at = claude.cutAt(recs.map((r) => r.o), before);
  if (at < 0) throw new Error("That message isn't in its transcript");
  const { mode } = fs.statSync(file);
  const tmp = `${file}.${process.pid}.${Date.now()}.${++claudeCutSeq}.cut`;
  try {
    fs.writeFileSync(tmp, `${recs.slice(0, at).map((r) => r.line).join('\n')}\n`, { mode });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.rmSync(tmp, { force: true }); } catch { /* already renamed over */ }
  }
  return at;
}

let claudeCutSeq = 0; // two cuts of the same file in the same millisecond must not share a temp name

/**
 * The user message a files rollback restores to: the record the cut lands on when it is a prompt itself, else the
 * prompt that starts that record's turn — Claude's --rewind-files takes a user message's uuid, while a conversation
 * cut may land on an assistant turn's message id. Tool results, meta records and sidechain records are not prompts.
 * null when no prompt is at or before the cut.
 */
function claudeFileCut(recs, at) {
  for (let i = Math.min(at, recs.length - 1); i >= 0; i--) {
    const o = recs[i].o;
    if (o?.type !== 'user' || o.isSidechain || o.isMeta || o.isCompactSummary) continue;
    const c = o.message?.content;
    const prompt = typeof c === 'string'
      ? c.trim() !== ''
      : Array.isArray(c) && c.some((b) => (b?.type === 'text' && String(b.text || '').trim() !== '') || b?.type === 'image');
    if (prompt && typeof o.uuid === 'string' && o.uuid) return o.uuid;
  }
  return null;
}

/** Whether the transcript a past session forks from is gone from disk (the fork item's tooltip). */
export function transcriptGone(rec) {
  const sessionId = rec.sessionId || (String(rec.key || '').includes(':') ? String(rec.key).slice(String(rec.key).indexOf(':') + 1) : null);
  if (!sessionId) return true;
  if (rec.harness === 'claude') return !(exists(rec.transcript) || claude.findTranscript(rec.homeCwd || rec.cwd, sessionId));
  if (rec.harness === 'omp' || rec.harness === 'pi') return !(exists(rec.transcript) || pi.findSessionFile(sessionId));
  if (rec.harness === 'grok') return !(exists(rec.transcript) || grok.findTranscript(sessionId));
  return false;
}

/** The message id a fork or rollback cuts before; empty values mean no cut. */
const cutPoint = (before) => {
  const cut = typeof before === 'string' ? before.trim() : '';
  return cut || null;
};

/**
 * What forks a session: the harness's own fork where it has one (opencode's service, Claude's --fork-session),
 * else a new JSONL with the parent linked (omp, pi). With `before`, the fork stops at that message: only the
 * history before it is carried over. Returns the command and folder to start it in; the parent is never touched.
 * Throws with the reason where the harness can't fork or the transcript is gone.
 */
export async function forkPlan(rec, { before } = {}) {
  before = cutPoint(before);
  if (rec.harness === 'hermes') throw new Error('Hermes can\'t fork');
  const bin = binFor(rec.harness);
  if (!bin) throw new Error(`${rec.harness} is not on malkuth's PATH`);
  if (!rec.sessionId) throw new Error('It has no session to fork');
  let argv;
  if (rec.harness === 'claude') {
    const file = exists(rec.transcript) || claude.findTranscript(rec.homeCwd || rec.cwd, rec.sessionId);
    if (!file) throw new Error('Its transcript is gone');
    const model = rec.model && /^claude-[\w.-]+$/.test(rec.model) ? ['--model', rec.model] : [];
    if (before) {
      // Claude cannot fork at a message, so the transcript is cut here and the copy is the session resumed.
      const cut = claudeCut(file, before);
      argv = [bin, '--resume', cut.id, ...model];
    } else {
      argv = [bin, '--resume', rec.sessionId, '--fork-session', ...model];
    }
  } else if (rec.harness === 'omp' || rec.harness === 'pi') {
    const file = exists(rec.transcript) || pi.findSessionFile(rec.sessionId);
    if (!file) throw new Error('Its transcript is gone');
    const fork = forkSessionFile(rec, file, before);
    argv = rec.harness === 'omp'
      ? [bin, `--restore=${fork.file}`, ...(rec.profile ? [`--profile=${rec.profile}`] : [])]
      : [bin, '--session', fork.file];
  } else if (rec.harness === 'opencode') {
    const id = await opencode.forkSession(rec.sessionId, { before });
    argv = [bin, '--session', id];
  } else {
    throw new Error('Unknown harness');
  }
  return { argv, cwd: sessionCwd(rec) };
}

export async function fork(rec, { openTerminal = true, before } = {}) {
  const { argv, cwd } = await forkPlan(rec, { before });
  return startInTmux({ name: rec.title || rec.name || `${rec.harness}-${rec.project}`, cwd, argv, openTerminal });
}

// ---------- rollback ----------

/** The same-session rollback to ask for. opencode's service moves the history (and files, when asked); a grok or
 *  claude transcript and omp's session file are cut in place. Files stay put unless explicitly included. */
export async function rollbackPlan(rec, { before, files = false } = {}) {
  if (rec.harness === 'grok') return grokRollbackPlan(rec, { before, files });
  if (rec.harness === 'omp') return ompRollbackPlan(rec, { before, files });
  if (rec.harness === 'claude') return claudeRollbackPlan(rec, { before, files });
  if (rec.harness !== 'opencode') throw new Error('Only opencode, grok, omp and claude chats can roll back in place');
  if (!rec.sessionId) throw new Error('It has no session to roll back');
  const cut = cutPoint(before);
  if (!cut) throw new Error('Choose a message to roll back before');
  if (rec.busy) throw Object.assign(new Error('It is busy: wait for opencode to finish'), { code: 409 });
  return { key: rec.key || keyOf(rec), sessionId: rec.sessionId, before: cut, files: files === true };
}

/**
 * The claude cut to make in place. Claude has no rewind of its own for a live session, so the transcript is
 * rewritten up to the chosen message — the session's own records, under its own id — and the session resumed under
 * that id. Files, when asked, go back with Claude's own --rewind-files before the cut, at the user message that
 * starts the cut's turn (the cut message itself when it is a prompt): the message and its file-history snapshot
 * have to still be in the transcript, and a failed restore leaves the chat untouched to retry.
 */
function claudeRollbackPlan(rec, { before, files }) {
  if (!rec.sessionId) throw new Error('It has no session to roll back');
  const cut = cutPoint(before);
  if (!cut) throw new Error('Choose a message to roll back before');
  const file = exists(rec.transcript) || claude.findTranscript(rec.homeCwd || rec.cwd, rec.sessionId);
  if (!file) throw new Error('Its transcript is gone');
  const recs = records(file);
  const at = claude.cutAt(recs.map((r) => r.o), cut);
  if (at < 0) throw new Error("That message isn't in its transcript"); // refused before anything is stopped or cut
  let userMessage = null;
  if (files === true) {
    if (!binFor('claude')) throw new Error('claude is not on malkuth\'s PATH');
    sessionCwd(rec); // the folder has to still be there: claude restores files from it
    userMessage = claudeFileCut(recs, at);
    if (!userMessage) throw new Error('There is no message before this one to restore files to');
  }
  return { key: rec.key || keyOf(rec), sessionId: rec.sessionId, before: cut, file, userMessage };
}

/**
 * The grok cut to make in place. cursor-agent has no rewind of its own, so the transcript is rewritten up to the
 * chosen message and the session resumed under the same id. It is conversation only — cursor-agent restores no
 * files — and Cursor's IDE chats are refused: Cursor keeps them in memory and could write the tail back.
 */
function grokRollbackPlan(rec, { before, files }) {
  if (files === true) throw new Error('Grok\'s CLI can\'t restore files');
  if (!rec.sessionId) throw new Error('It has no session to roll back');
  if (rec.kind === 'ide') throw new Error('Cursor keeps that chat in memory: a rollback here could be overwritten');
  const cut = cutPoint(before);
  if (!cut) throw new Error('Choose a message to roll back before');
  const file = exists(rec.transcript) || grok.findTranscript(rec.sessionId);
  if (!file) throw new Error('Its transcript is gone');
  const offset = grok.resolveCut(file, cut); // the locator still names a line, before anything is stopped or cut
  return { key: rec.key || keyOf(rec), sessionId: rec.sessionId, before: cut, file, offset };
}

/**
 * The omp cut to make in place. omp's own rewind branches into a new session, so the session file is rewritten up
 * to the chosen message instead — every entry before it stays, its header, id and file name with them — and the
 * session is reopened from the same file. It is conversation only: omp restores no files, and the subagents'
 * transcripts beside the session are left as they are.
 */
function ompRollbackPlan(rec, { before, files }) {
  if (files === true) throw new Error("omp can't restore files");
  if (!rec.sessionId) throw new Error('It has no session to roll back');
  const cut = cutPoint(before);
  if (!cut) throw new Error('Choose a message to roll back before');
  const file = exists(rec.transcript) || pi.findSessionFile(rec.sessionId);
  if (!file) throw new Error('Its transcript is gone');
  const { hi, cut: at } = cutAt(file, cut); // a stale or header-level cut is refused before anything is stopped
  if (at <= hi) throw new Error('That message is before its session header');
  return { key: rec.key || keyOf(rec), sessionId: rec.sessionId, before: cut, file };
}

let ompCutSeq = 0; // two cuts of the same file in the same millisecond must not share a temp name

/** The rewrite ompRollbackPlan asks for: the lines before the message stay — whole — and it and everything after
 *  go, in the same file under the same id. Written to a temp file and renamed over, so a reader mid-tail sees the
 *  file replaced rather than a half-written one. */
function ompCutSession(file, before) {
  const { recs, hi, cut } = cutAt(file, before);
  if (cut <= hi) throw new Error('That message is before its session header');
  const kept = recs.slice(0, cut).map((r) => r.line);
  const { mode } = fs.statSync(file);
  const tmp = `${file}.${process.pid}.${Date.now()}.${++ompCutSeq}.cut`;
  try {
    fs.writeFileSync(tmp, `${kept.join('\n')}\n`, { mode });
    fs.renameSync(tmp, file);
  } finally {
    try { fs.rmSync(tmp, { force: true }); } catch { /* already renamed over */ }
  }
  return cut;
}

/** Restore the files a rolled-back tail changed with claude's own --rewind-files: a standalone run that puts the
 *  working tree back to a user message's state and exits. It runs before the transcript cut. */
async function claudeRewindFiles(rec, plan) {
  const bin = binFor('claude');
  if (!bin) throw new Error('claude is not on malkuth\'s PATH');
  await claude.rewindFiles(bin, sessionCwd(rec), plan.sessionId, plan.userMessage);
}

/** Roll this session itself back, then make every cached view read its rewritten history from scratch. `revive`
 *  says the chat was running when the rollback was asked for: the server has stopped its process, so the cut lands
 *  on a static file and the chat is brought back up on the cut history. One that ended on its own stays ended. */
export async function rollback(rec, { before, files = false, openTerminal = true, revive = true } = {}) {
  if (rec.harness === 'omp') {
    const plan = await rollbackPlan(rec, { before, files });
    // A live omp session appends to the session file the rollback rewrites: the server stops its process before
    // the rewrite (it knows the process), so by here the file is static.
    ompCutSession(plan.file, plan.before);
    dormantCache.delete(plan.key);
    summaryCache.delete(plan.file);
    historyCache = { at: 0, list: [] };
    const result = { key: plan.key, sessionId: plan.sessionId, before: plan.before };
    if (revive && rec.pid) {
      // The chat was running: bring it back up on the cut history, from the same file under the same id — with
      // --resume, not --restore, so the cut is not carried on with the turn it interrupts.
      try {
        const r = await resume(rec, { openTerminal, carry: false });
        result.session = r.session;
      } catch (e) {
        result.resumeError = e.message || String(e);
      }
    }
    return result;
  }
  if (rec.harness === 'claude') {
    const plan = await rollbackPlan(rec, { before, files });
    // Files go back before the cut: claude's --rewind-files finds the user message (and its file-history snapshot)
    // in the transcript, so it runs while the transcript is still whole, and a failed restore leaves the chat
    // untouched. A live session appends to the transcript: the server stops its process before the rewrite (it
    // knows the process), so by here the file is static.
    if (plan.userMessage) await claudeRewindFiles(rec, plan);
    claudeRollbackCut(plan.file, plan.before);
    dormantCache.delete(plan.key);
    summaryCache.delete(plan.file);
    historyCache = { at: 0, list: [] };
    const result = { key: plan.key, sessionId: plan.sessionId, before: plan.before };
    if (revive && rec.pid) {
      // The chat was running: bring it back up on the cut history, under the same session id.
      try {
        const r = await resume(rec, { openTerminal });
        result.session = r.session;
      } catch (e) {
        result.resumeError = e.message || String(e);
      }
    }
    return result;
  }
  if (rec.harness === 'grok') {
    const plan = await rollbackPlan(rec, { before, files });
    // A live CLI session appends to the transcript: the server stops its process before the rewrite (it knows the
    // process), so by here the file is static.
    grok.cutTranscript(plan.file, plan.before);
    dormantCache.delete(plan.key);
    summaryCache.delete(plan.file);
    historyCache = { at: 0, list: [] };
    const result = { key: plan.key, sessionId: plan.sessionId, before: plan.before };
    if (revive && rec.pid && rec.kind === 'cli') {
      // The chat was running: bring it back up on the cut history, under the same session id.
      try {
        const r = await resume(rec, { openTerminal });
        result.session = r.session;
      } catch (e) {
        result.resumeError = e.message || String(e);
      }
    }
    return result;
  }
  const plan = await rollbackPlan(rec, { before, files });
  await opencode.rollbackSession(plan.sessionId, plan);
  opencode.invalidateSession(plan.sessionId);
  dormantCache.delete(plan.key);
  summaryCache.delete(`opencode:${plan.sessionId}`);
  historyCache = { at: 0, list: [] };
  return plan;
}
