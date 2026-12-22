// omp (oh-my-pi) and pi adapter. Both write the same JSONL session format.
//   omp sessions:  ~/.omp/agent/sessions/<slug>/<ts>_<id>.jsonl   (+ ~/.omp/profiles/<p>/agent/sessions)
//   pi sessions:   ~/.pi/agent/sessions/<slug>/<ts>_<id>.jsonl
// No registry, so we find live processes in /proc and match each one to the session file it holds open.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, trunc, stripReminders, textOf, firstLine, toolCategory, toolSummary, toolActivity, idleActivity, editedFiles } from './util.js';
import { JsonlTail } from './tail.js';
import { Feed } from './feed.js';
import { openFiles, cwdOf, ttyName } from './proc.js';

const trackers = new Map(); // pid -> PiTracker
const QUIET_MS = 15 * 60e3;

export function sessionRoots() {
  const roots = [path.join(HOME, '.omp/agent/sessions'), path.join(HOME, '.pi/agent/sessions')];
  try {
    for (const p of fs.readdirSync(path.join(HOME, '.omp/profiles'))) roots.push(path.join(HOME, '.omp/profiles', p, 'agent/sessions'));
  } catch { /* no profiles */ }
  return roots;
}

function ompSlug(cwd) {
  let rel;
  if (cwd === HOME) rel = '';
  else if (cwd.startsWith(HOME + '/')) rel = cwd.slice(HOME.length + 1);
  else rel = cwd.replace(/^\//, '');
  return '-' + rel.replace(/[/\\:]/g, '-');
}
const piSlug = (cwd) => `--${cwd.replace(/^[/\\]/, '').replace(/[/\\:]/g, '-')}--`;

export function classify(argv) {
  if (argv.some((a) => a.startsWith('__omp_worker'))) return null;
  const a0 = argv[0] || '';
  const a1 = argv[1] || '';
  const b0 = path.basename(a0);
  const b1 = path.basename(a1);
  const viaRuntime = /^(node|bun|deno)$/.test(b0);
  if (b0 === 'omp' || /oh-my-pi/.test(a0)) return 'omp';
  if (viaRuntime && (b1 === 'omp' || /oh-my-pi/.test(a1))) return 'omp';
  if (b0 === 'pi' || (viaRuntime && (b1 === 'pi' || /pi-coding-agent/.test(a1)))) return 'pi';
  return null;
}

function fileFromFds(pid) {
  const files = openFiles(pid).filter((f) => /\/sessions\/[^/]+\/[^/]+\.jsonl$/.test(f));
  if (files.length <= 1) return files[0] || null;
  let best = null;
  let bestM = -1;
  for (const f of files) {
    try {
      const m = fs.statSync(f).mtimeMs;
      if (m > bestM) { best = f; bestM = m; }
    } catch { /* gone */ }
  }
  return best;
}

/** The value of `--name=v` or `--name v` (any of the given spellings) in a command line. */
function flag(argv, names) {
  for (let i = 0; i < argv.length; i++) {
    for (const n of names) {
      if (argv[i] === n && argv[i + 1] && !argv[i + 1].startsWith('-')) return argv[i + 1];
      if (n.startsWith('--') && argv[i].startsWith(`${n}=`)) return argv[i].slice(n.length + 1) || null;
    }
  }
  return null;
}

/**
 * Where one agent process keeps its sessions, and the session its command line names (a resume), if any.
 * omp: --profile picks ~/.omp/profiles/<p>; pi: ~/.pi. Both take --session-dir.
 */
export function sessionSpec(argv, harness) {
  const dir = flag(argv, ['--session-dir']);
  const profile = harness === 'omp' ? flag(argv, ['--profile']) : null;
  const roots = dir ? [dir]
    : harness === 'pi' ? [path.join(HOME, '.pi/agent/sessions')]
      : [profile ? path.join(HOME, '.omp/profiles', profile, 'agent/sessions') : path.join(HOME, '.omp/agent/sessions')];
  const named = harness === 'omp' ? flag(argv, ['--restore', '--resume', '-r']) : flag(argv, ['--session', '--session-id']);
  return { roots, profile, named, slug: harness === 'pi' ? piSlug : ompSlug };
}

/** The file a command-line session reference points at: a path, or a session id / id prefix under the roots. */
function namedFile(spec, cwd) {
  const ref = spec.named;
  if (!ref) return null;
  if (ref.endsWith('.jsonl') || ref.includes('/')) {
    const p = path.resolve(cwd || HOME, ref);
    return fs.existsSync(p) ? p : null;
  }
  for (const root of spec.roots) {
    let dirs;
    try { dirs = fs.readdirSync(root); } catch { continue; }
    if (cwd) dirs.sort((a, b) => (b === spec.slug(cwd)) - (a === spec.slug(cwd))); // its own folder first
    for (const d of [...dirs, '']) {
      let names;
      try { names = fs.readdirSync(path.join(root, d)); } catch { continue; }
      // omp names files <timestamp>_<id>.jsonl, so match the id or a prefix of it
      const hit = names.find((n) => n.endsWith('.jsonl') && (n.startsWith(ref) || n.includes(`_${ref}`)));
      if (hit) return path.join(root, d, hit);
    }
  }
  return null;
}

/** The newest session file in this agent's own folder that's been written since it started and no other agent owns. */
function fileByCwd(spec, cwd, since, free) {
  let best = null;
  let bestM = 0;
  for (const root of spec.roots) {
    for (const dir of [path.join(root, spec.slug(cwd)), root]) {
      let names;
      try { names = fs.readdirSync(dir); } catch { continue; }
      for (const n of names) {
        if (!n.endsWith('.jsonl')) continue;
        const p = path.join(dir, n);
        if (!free(p)) continue;
        try {
          const m = fs.statSync(p).mtimeMs;
          if (m >= since && m > bestM) { best = p; bestM = m; }
        } catch { /* gone */ }
      }
    }
  }
  return best;
}

const profileOf = (file) => file?.match(/\/\.omp\/profiles\/([^/]+)\//)?.[1] || null;

const fresh = () => ({
  model: null, provider: null, title: null, cwd: null, thinking: null, lastPrompt: null, lastText: null,
  ctx: 0, used: 0, lastRole: null, stopReason: null, errorMessage: null, lastT: 0, open: new Map(),
});

class PiTracker {
  constructor(proc, harness) {
    this.pid = proc.pid;
    this.harness = harness;
    this.startedAt = proc.startedAt;
    this.spec = sessionSpec(proc.argv || [], harness);
    this.file = null;
    this.how = null; // 'fd' | 'named' | 'cwd': how this.file was found
    this.tail = null;
    this.feed = new Feed();
    this.d = fresh();
    this.nextLookup = 0;
    this.prevState = null;
    this.stateSince = null;
  }

  /**
   * Find this agent's session file. The file it holds open is authoritative. Until there is one (a fresh agent
   * writes nothing before its first turn), use the session its command line names, else guess by folder.
   * `owner` maps files to the agent that has them, so a guess never takes another agent's file, and a guess
   * that another agent turns out to hold open is dropped.
   */
  bind(now, fdFile, owner) {
    const free = (f) => !owner.has(f) || owner.get(f) === this.pid;
    let f = fdFile;
    let how = 'fd';
    if (!f && this.file && this.how !== 'cwd') { f = this.file; how = this.how; } // fds can miss for a moment
    if (!f && this.spec.named && now >= this.nextLookup) {
      f = namedFile(this.spec, this.cwd);
      how = 'named';
    }
    if (!f && this.file && free(this.file)) { f = this.file; how = 'cwd'; }
    if (!f && now >= this.nextLookup && this.cwd) {
      this.nextLookup = now + 5000;
      f = fileByCwd(this.spec, this.cwd, this.startedAt - 60e3, free);
      how = 'cwd';
    }
    if (!f && this.spec.named) this.nextLookup = Math.max(this.nextLookup, now + 5000);
    f = f || null;
    if (f !== this.file) {
      this.file = f;
      this.tail = f ? new JsonlTail(f) : null;
      this.d = fresh();
      this.feed = new Feed();
      this.prevState = null;
    }
    this.how = f ? how : null;
  }

  poll() {
    if (!this.tail) return;
    const { lines, reset, missing } = this.tail.read();
    if (missing) { this.file = null; this.tail = null; return; }
    if (reset) { this.d = fresh(); this.feed = new Feed(); }
    for (const o of lines) {
      try { this.ingest(o); } catch { /* skip odd record */ }
    }
  }

  push(ev) {
    if (this.msg && ev.msg == null) ev.msg = this.msg;
    this.feed.push(ev);
  }

  ingest(o) {
    const d = this.d;
    // The entry this event belongs to (its own id): a message entry is one turn, so the id says which message
    // a fork from here would cut at.
    this.msg = typeof o.id === 'string' && o.id ? o.id : null;
    const t = o.timestamp ? Date.parse(o.timestamp) : null;
    switch (o.type) {
      case 'session':
        d.cwd = o.cwd || d.cwd;
        if (o.title) d.title = o.title;
        if (t) d.lastT = Math.max(d.lastT, t);
        return;
      case 'title':
      case 'title_change':
        if (o.title) d.title = o.title;
        return;
      case 'model_change': {
        const full = String(o.model || '');
        const slash = full.indexOf('/');
        if (d.model) this.push({ kind: 'system', t, text: `Model → ${full}` });
        if (slash > 0) { d.provider = full.slice(0, slash); d.model = full.slice(slash + 1); } else d.model = full || d.model;
        return;
      }
      case 'thinking_level_change':
        d.thinking = o.thinkingLevel || d.thinking;
        return;
      case 'compaction':
        this.push({ kind: 'system', t, text: 'Context compacted' });
        return;
      case 'custom':
        if (o.customType === 'tool_execution_start' && o.data) {
          const tool = d.open.get(o.data.toolCallId);
          if (tool && o.data.intent) tool.intent = trunc(o.data.intent, 120);
        }
        return;
      case 'custom_message': {
        const label = o.customType === 'async-result' ? 'Background job finished' : o.customType || 'Notice';
        const body = firstLine(stripReminders(textOf(o.content)).replace(/<\/?system-notice>/g, ''), 200);
        this.push({ kind: 'system', t, text: body ? `${label}: ${body}` : label });
        d.lastRole = 'notice'; // these wake the model up for another turn
        if (t) d.lastT = t;
        return;
      }
      case 'message':
        this.message(o.message || {}, t);
        return;
      default:
    }
  }

  message(m, t) {
    const d = this.d;
    if (t) d.lastT = t;
    switch (m.role) {
      case 'user': {
        const txt = stripReminders(textOf(m.content));
        if (txt) {
          this.push({ kind: 'user', t, text: trunc(txt, 4000) });
          d.lastPrompt = trunc(txt, 300);
        }
        d.lastRole = 'user';
        return;
      }
      case 'assistant': {
        if (m.model) d.model = m.model;
        if (m.provider) d.provider = m.provider;
        for (const b of m.content || []) {
          if (b.type === 'text' && b.text?.trim()) {
            this.push({ kind: 'assistant', t, text: trunc(b.text, 6000) });
            d.lastText = b.text;
          } else if (b.type === 'thinking' && b.thinking?.trim()) {
            this.push({ kind: 'thinking', t, text: trunc(b.thinking, 3000) });
          } else if (b.type === 'toolCall') {
            const s = toolSummary(b.name, b.arguments);
            const tool = { id: b.id, name: b.name, cat: toolCategory(b.name), summary: s.summary, intent: s.intent, t };
            this.push({ kind: 'tool', t, ...tool, files: editedFiles(b.name, b.arguments) });
            d.open.set(b.id, { ...tool, msg: this.msg }); // the entry it belongs to: a fork cut at its answer drops both
          }
        }
        d.lastRole = 'assistant';
        d.stopReason = m.stopReason || null;
        d.errorMessage = m.errorMessage || null;
        const snap = m.contextSnapshot?.promptTokens;
        if (snap) d.ctx = snap;
        else if (m.usage) d.ctx = (m.usage.input || 0) + (m.usage.cacheRead || 0) + (m.usage.cacheWrite || 0);
        if (m.usage) d.used += (m.usage.input || 0) + (m.usage.cacheWrite || 0) + (m.usage.output || 0); // (all told: as Claude's, cache reads left out)
        if (m.stopReason === 'error') this.push({ kind: 'system', t, text: trunc(m.errorMessage || 'Model error', 300), isError: true });
        if (m.stopReason === 'aborted') { this.push({ kind: 'system', t, text: 'Interrupted' }); d.open.clear(); }
        return;
      }
      case 'toolResult': {
        // a tool's answer belongs to the entry that asked for it: a fork cut here drops that whole exchange
        const tool = d.open.get(m.toolCallId);
        d.open.delete(m.toolCallId);
        this.push({ kind: 'result', t, ref: m.toolCallId, msg: tool?.msg || this.msg, text: trunc(textOf(m.content), 2000), isError: !!m.isError });
        d.lastRole = 'toolResult';
        return;
      }
      case 'bashExecution':
        this.push({ kind: 'user', t, text: `! ${m.command || ''}` });
        if (m.output) this.push({ kind: 'system', t, text: trunc(m.output, 600) });
        return;
      default: {
        const txt = textOf(m.content);
        if (txt) this.push({ kind: 'system', t, text: trunc(txt, 400) });
      }
    }
  }

  snapshot(now) {
    const d = this.d;
    const open = [...d.open.values()];
    const tool = open.length ? open[open.length - 1] : null;
    const quiet = now - Math.max(this.tail?.mtime || 0, d.lastT || 0);
    let state;
    let activity;
    let question = null;
    if (!this.file) { state = 'idle'; activity = 'Starting up…'; }
    else if (tool) { state = 'tool'; activity = toolActivity(tool); }
    else if (d.lastRole === 'assistant') {
      if (d.stopReason === 'error') { state = 'error'; activity = trunc(d.errorMessage || 'Model error', 160); }
      else if (d.stopReason === 'toolUse') { state = 'thinking'; activity = 'Thinking…'; }
      else { state = 'idle'; ({ activity, question } = idleActivity(d.lastText)); }
    } else if (d.lastRole === 'user' || d.lastRole === 'toolResult' || d.lastRole === 'notice') {
      if (quiet > QUIET_MS) { state = 'idle'; activity = 'Quiet for a while'; }
      else { state = 'thinking'; activity = 'Thinking…'; }
    } else { state = 'idle'; activity = 'Ready for a task'; }

    if (state !== this.prevState) {
      this.stateSince = this.prevState === null ? (d.lastT || this.startedAt) : now;
      this.prevState = state;
    }
    const cwd = d.cwd || this.cwd || '';
    return {
      id: `${this.harness}:${this.pid}`,
      harness: this.harness,
      pid: this.pid,
      name: d.title ? trunc(d.title.replace(/^\p{Extended_Pictographic}\s*/u, ''), 60) : path.basename(cwd),
      title: d.title,
      cwd,
      project: path.basename(cwd) || cwd,
      branch: null,
      model: d.model,
      provider: d.provider,
      profile: profileOf(this.file),
      thinkingLevel: d.thinking,
      kind: null,
      state,
      activity,
      question,
      tool: tool ? { name: tool.name, cat: tool.cat, summary: tool.summary, intent: tool.intent, since: tool.t } : null,
      stateSince: this.stateSince,
      startedAt: this.startedAt,
      lastActivityAt: d.lastT || null,
      contextTokens: d.ctx || null,
      tokensUsed: d.used || null,
      subagents: [],
      tty: ttyName(this.pid),
      lastPrompt: d.lastPrompt,
      sessionId: this.file ? path.basename(this.file, '.jsonl') : null,
      transcript: this.file,
      epoch: this.feed.epoch,
    };
  }
}

/** The first lines of a session file carry its (latest) title and working directory. */
function readHead(file) {
  const out = {};
  try {
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(16384);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    for (const line of buf.subarray(0, n).toString('utf8').split('\n').slice(0, 4)) {
      try {
        const o = JSON.parse(line);
        if (o.type === 'title' && o.title) out.title = o.title;
        if (o.type === 'session') { out.cwd = o.cwd; out.title ||= o.title; }
      } catch { /* partial line */ }
    }
  } catch { /* unreadable */ }
  return out;
}

export function findSessionFile(sessionId) {
  for (const root of sessionRoots()) {
    let dirs;
    try { dirs = fs.readdirSync(root); } catch { continue; }
    for (const d of dirs) {
      const p = path.join(root, d, `${sessionId}.jsonl`);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

export const harnessOf = (file) => (/\/\.pi\//.test(file) ? 'pi' : 'omp');

/** Read a session file that no live process owns (for review, history and resume). */
export function openTranscript(file, { maxInitial, feed } = {}) {
  const tr = new PiTracker({ pid: 0, startedAt: 0 }, harnessOf(file));
  if (feed) tr.feed = feed;
  tr.file = file;
  tr.tail = new JsonlTail(file, maxInitial ? { maxInitial } : undefined);
  const head = readHead(file);
  tr.poll();
  if (!tr.d.cwd) tr.d.cwd = head.cwd || null;
  if (head.title) tr.d.title = head.title;
  tr.summary = () => {
    const d = tr.d;
    const tool = [...d.open.values()].pop() || null;
    let outcome;
    if (tool) outcome = 'mid-task';
    else if (d.lastRole === 'assistant') {
      outcome = d.stopReason === 'error' ? 'error' : d.stopReason === 'aborted' ? 'interrupted' : d.stopReason === 'toolUse' ? 'mid-task' : 'finished';
    } else outcome = d.lastRole ? 'mid-task' : 'empty';
    return {
      harness: tr.harness,
      sessionId: path.basename(file, '.jsonl'),
      transcript: file,
      cwd: d.cwd,
      title: d.title ? d.title.replace(/^\p{Extended_Pictographic}\s*/u, '') : null,
      model: d.model,
      provider: d.provider,
      profile: profileOf(file),
      branch: null,
      lastPrompt: d.lastPrompt,
      lastText: d.lastText,
      tool,
      error: d.errorMessage,
      outcome,
      lastActivityAt: d.lastT || null,
    };
  };
  return tr;
}

export function scan(now, procs) {
  const candidates = new Map();
  for (const p of procs) {
    const h = classify(p.argv);
    if (h) candidates.set(p.pid, { p, h });
  }
  // A pi/omp spawned by another pi/omp (task subagents) is part of its parent, not a new agent.
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const isNested = (p) => {
    let cur = byPid.get(p.ppid);
    for (let i = 0; cur && i < 8; i++) {
      if (candidates.has(cur.pid)) return true;
      cur = byPid.get(cur.ppid);
    }
    return false;
  };
  const seen = new Set();
  const live = [];
  for (const { p, h } of candidates.values()) {
    if (isNested(p)) continue;
    seen.add(p.pid);
    let tr = trackers.get(p.pid);
    if (!tr || tr.startedAt !== p.startedAt) { tr = new PiTracker(p, h); trackers.set(p.pid, tr); }
    tr.cwd = cwdOf(p.pid) || tr.cwd;
    live.push({ tr, fd: fileFromFds(p.pid) });
  }
  // Open files first: they're certain. Then each remaining agent claims what it binds, in start order.
  const owner = new Map();
  for (const { tr, fd } of live) if (fd) owner.set(fd, tr.pid);
  live.sort((a, b) => a.tr.startedAt - b.tr.startedAt);
  for (const { tr, fd } of live) {
    tr.bind(now, fd, owner);
    if (tr.file && !owner.has(tr.file)) owner.set(tr.file, tr.pid);
    tr.poll();
  }
  for (const pid of trackers.keys()) if (!seen.has(pid)) trackers.delete(pid);
  return [...trackers.values()];
}
