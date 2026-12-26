// Claude Code adapter.
//   Live sessions:  ~/.claude/sessions/<pid>.json   (pid, sessionId, cwd, name, status busy|idle|waiting, waitingFor)
//   Transcripts:    ~/.claude/projects/<cwd-slug>/<sessionId>.jsonl
//   Subagents:      ~/.claude/projects/<cwd-slug>/<sessionId>/subagents/agent-*.{jsonl,meta.json}
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HOME, trunc, stripReminders, textOf, firstLine, toolCategory, toolSummary, toolActivity, idleActivity, editedFiles } from './util.js';
import { JsonlTail } from './tail.js';
import { repoRoot } from './git.js';
import { Feed } from './feed.js';
import { readStat, cmdline, ttyName, cwdOf } from './proc.js';

const ROOT = path.join(HOME, '.claude');
const REGISTRY = path.join(ROOT, 'sessions');
const PROJECTS = path.join(ROOT, 'projects');

const trackers = new Map(); // pid -> ClaudeTracker

const slug = (cwd) => cwd.replace(/[^a-zA-Z0-9]/g, '-');

/**
 * The folder a session was started in. Claude files the transcript under that folder's slug and only finds
 * the session again from there, but the transcript's `cwd` field follows every `cd` the agent's shell makes.
 * So pick the seen folder (or a parent of one: the agent usually cd's downwards) whose slug matches.
 */
export function homeFolder(file, seen) {
  const want = path.basename(path.dirname(file));
  for (const cwd of seen) {
    for (let p = cwd; p; p = path.dirname(p) === p ? null : path.dirname(p)) if (slug(p) === want) return p;
  }
  return seen[0] || null;
}

// ---------- where a VS Code session is really working ----------
// The VS Code extension starts every session in the workspace's first folder and adds the others with --add-dir,
// so `cwd` says nothing about the project. Place those sessions by what they touch instead: files their tools
// read and edit, folders their shell cd's into, and files you open or select in the editor.

/** The project a path belongs to: its git repo, else the --add-dir folder it's in. */
function projectOf(p, roots) {
  if (typeof p !== 'string' || !p.startsWith('/')) return null;
  let dir = p;
  try { if (!fs.statSync(p).isDirectory()) dir = path.dirname(p); } catch { dir = path.dirname(p); }
  const repo = repoRoot(dir);
  if (repo) return repo;
  let best = null;
  for (const r of roots) if ((dir === r || dir.startsWith(`${r}/`)) && (!best || r.length > best.length)) best = r;
  return best;
}

const ABS_PATH = /(?:^|[\s'"=(])(\/(?:Users|home)\/[^\s'";|&)]+)/g;
const IDE_PATH = /<ide_(?:opened_file|selection)>[^<]*?(\/(?:Users|home)\/[^\n<]+?\.[A-Za-z0-9]+)(?=[\s:<]| in the IDE)/g;

function noteWork(d, roots, p, weight) {
  const root = projectOf(p, roots);
  if (!root) return;
  for (const [k, v] of d.work) d.work.set(k, v * 0.92); // recent work counts most: sessions wander between repos
  d.work.set(root, (d.work.get(root) || 0) + weight);
  let best = null;
  for (const [k, v] of d.work) if (v >= 2 && (!best || v > d.work.get(best))) best = k;
  d.workDir = best;
}

/**
 * The locator a transcript record carries: an assistant turn's message id (one turn can be several records: its
 * thinking, then its tool call), else the record's own uuid (a prompt, a tool result).
 */
export function locator(o) {
  if (o?.type === 'assistant' && typeof o.message?.id === 'string' && o.message.id) return o.message.id;
  return typeof o?.uuid === 'string' && o.uuid ? o.uuid : null;
}

/** The record a fork cuts before: the first one this locator names (a turn's records share one id). */
export function cutAt(records, loc) {
  if (!loc) return -1;
  for (let i = 0; i < records.length; i++) if (locator(records[i]) === loc) return i;
  return -1;
}

export function findTranscript(cwd, sid) {
  const direct = cwd ? path.join(PROJECTS, slug(cwd), `${sid}.jsonl`) : null;
  if (direct && fs.existsSync(direct)) return direct;
  try {
    for (const d of fs.readdirSync(PROJECTS)) {
      const p = path.join(PROJECTS, d, `${sid}.jsonl`);
      if (fs.existsSync(p)) return p;
    }
  } catch { /* no projects dir yet */ }
  return null;
}

const REWIND_TIMEOUT = 120e3; // a files restore is a quick standalone run; a hang is a failure, not a wait

/**
 * Restore files with claude's own --rewind-files, in the form its docs give for the bare CLI: a print-mode run
 * beside --resume that puts the working tree back to the state at a user message and exits (it takes no prompt of
 * its own). A rewind without CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING set errors — "the bare CLI never sets it" —
 * so the child is given it. It runs while the transcript is still whole: the message and its file-history snapshot
 * are in it. Whatever claude prints to stderr, a non-zero exit or a hang becomes the error; the caller's transcript
 * is untouched at that point.
 */
export function rewindFiles(bin, cwd, sessionId, userMessage) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['-p', '--resume', sessionId, '--rewind-files', userMessage], {
      cwd, env: { ...process.env, CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING: 'true' }, stdio: ['ignore', 'ignore', 'pipe'],
    });
    let err = '';
    child.stderr.on('data', (c) => { if (err.length < 4000) err += c; });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('Restoring the files timed out'));
    }, REWIND_TIMEOUT);
    child.on('error', (e) => { clearTimeout(timer); reject(new Error(`claude could not run: ${e.message}`)); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`claude could not restore the files${err.trim() ? `: ${err.trim()}` : code != null ? ` (exit ${code})` : ''}`));
    });
  });
}

function readSubagents(file, now) {
  const dir = path.join(file.replace(/\.jsonl$/, ''), 'subagents');
  let names;
  try { names = fs.readdirSync(dir); } catch { return []; }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.jsonl')) continue;
    const base = n.slice(0, -6);
    let mtime;
    try { mtime = fs.statSync(path.join(dir, n)).mtimeMs; } catch { continue; }
    if (now - mtime > 10 * 60e3) continue; // stale: finished long ago or crashed
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(dir, `${base}.meta.json`), 'utf8')); } catch { /* older layout */ }
    if (meta.finished === true) continue;
    out.push({
      id: base,
      description: trunc(meta.description || meta.agentType || 'subagent', 100),
      type: meta.agentType || null,
      lastActivityAt: mtime,
    });
  }
  return out;
}

const fresh = () => ({
  model: null, title: null, customTitle: null, branch: null, cwd: null, cwds: [], lastPrompt: null, lastText: null,
  ctx: 0, lastKind: null, lastT: 0, open: new Map(), error: null,
  used: 0, usage: new Map(), // the tokens it's used (see tokensUsed), and each reply's as last seen, by its id
  vscode: false, work: new Map(), workDir: null,
  bgAsked: new Map(), bg: new Map(), // background shell jobs: asked for (by tool call id), and running (see bgNotice)
});

/**
 * A reply's tokens, onto the count of all it's used (d.used): its new input, what it cached and its output (a cache read
 * is the same context read again, every turn: left out). A reply comes in a record per block, each with its usage so
 * far: counted once, from the most each has said (d.usage, by the reply's id).
 */
function addUsage(d, m) {
  const u = m.usage;
  const now = [u.input_tokens || 0, u.cache_creation_input_tokens || 0, u.output_tokens || 0];
  const was = m.id ? d.usage.get(m.id) || [0, 0, 0] : [0, 0, 0];
  const most = now.map((v, i) => Math.max(v, was[i]));
  d.used += most[0] + most[1] + most[2] - was[0] - was[1] - was[2];
  if (m.id) d.usage.set(m.id, most);
}

/** The tokens in the start of a transcript the tail didn't parse (bytes 0 to end), onto d: its replies' usage only. */
function usageBefore(file, end, d) {
  const CHUNK = 4 << 20;
  const buf = Buffer.allocUnsafe(CHUNK);
  let rest = '';
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    for (let at = 0; at < end;) {
      const n = fs.readSync(fd, buf, 0, Math.min(CHUNK, end - at), at);
      if (!n) break;
      at += n;
      const lines = (rest + buf.toString('utf8', 0, n)).split('\n');
      rest = lines.pop();
      for (const l of lines) {
        if (!l.includes('"usage"') || !l.includes('"assistant"')) continue;
        try {
          const o = JSON.parse(l);
          if (o.type === 'assistant' && o.message?.usage) addUsage(d, o.message);
        } catch { /* a torn line */ }
      }
    }
  } catch { /* gone: what's counted stands */ } finally {
    if (fd != null) fs.closeSync(fd);
  }
}

const BG_STARTED = /running in background with ID: (\w+)/;
const BG_ENDED = /^(completed|failed|killed|stopped|error)$/i;

class ClaudeTracker {
  constructor(pid) {
    this.pid = pid;
    this.sid = null;
    this.file = null;
    this.tail = null;
    this.feed = new Feed();
    this.msg = null; // the transcript record's uuid, carried on the events it feeds (the fork cut point)
    this.d = fresh();
    this.subagents = [];
    this.nextSubScan = 0;
    this.nextLookup = 0;
    this.roots = []; // the workspace folders VS Code passed (--add-dir), for folders that aren't git repos
  }

  bind(reg, now) {
    if (!this.roots.length) this.roots = [reg.cwd, ...addDirs(cmdline(this.pid))];
    this.reg = reg;
    if (reg.sessionId !== this.sid) {
      // /clear, /resume or a fresh start: this terminal is now on a different transcript.
      this.sid = reg.sessionId;
      this.file = null;
      this.tail = null;
      this.d = fresh();
      this.feed = new Feed();
      this.subagents = [];
      this.nextLookup = 0;
    }
    if (!this.file && now >= this.nextLookup) {
      this.nextLookup = now + 3000;
      this.file = findTranscript(reg.cwd, reg.sessionId);
      if (this.file) this.tail = new JsonlTail(this.file);
    }
  }

  poll(now) {
    if (!this.tail) return;
    const { lines, reset, missing, skipped } = this.tail.read();
    if (missing) { this.file = null; this.tail = null; return; }
    if (reset) { this.d = fresh(); this.feed = new Feed(); }
    if (skipped) usageBefore(this.file, skipped, this.d); // (a huge transcript: its tokens from the start still count)
    for (const o of lines) {
      try { this.ingest(o); } catch { /* one odd record shouldn't stall the feed */ }
    }
    if (now >= this.nextSubScan) {
      this.nextSubScan = now + 3000;
      this.subagents = readSubagents(this.file, now);
    }
  }

  push(ev) {
    if (this.msg && ev.msg == null) ev.msg = this.msg;
    this.feed.push(ev);
  }

  /** A background job's word that it's over (a <task-notification> with a finished status): off the running list. */
  bgNotice(text) {
    if (!text.startsWith('<task-notification>')) return;
    const status = text.match(/<status>([^<]*)<\/status>/)?.[1]?.trim();
    if (!status || !BG_ENDED.test(status)) return;
    const ref = text.match(/<tool-use-id>([^<]*)<\/tool-use-id>/)?.[1];
    const id = text.match(/<task-id>([^<]*)<\/task-id>/)?.[1];
    if (ref) this.d.bg.delete(ref);
    if (id) for (const [k, j] of this.d.bg) if (j.id === id) this.d.bg.delete(k);
  }

  /** The background jobs still running: those started since this process did (a job dies with the one that ran it). */
  background(startedAt) {
    const since = (startedAt || 0) - 5000;
    return [...this.d.bg.values()].filter((j) => !j.since || j.since >= since).map((j) => ({ id: j.id, description: j.description, since: j.since || null }));
  }

  ingest(o) {
    const d = this.d;
    // The record this event belongs to: an assistant turn's message id (one turn can be several records: thinking,
    // then a tool call), else the record's own uuid (a prompt, a tool result).
    const mid = o.type === 'assistant' && typeof o.message?.id === 'string' ? o.message.id : null;
    this.msg = mid || (typeof o.uuid === 'string' && o.uuid ? o.uuid : null);
    const t = o.timestamp ? Date.parse(o.timestamp) : null;
    if (o.gitBranch) d.branch = o.gitBranch;
    if (o.entrypoint) d.vscode = o.entrypoint === 'claude-vscode';
    if (o.cwd && o.cwd !== d.cwd) {
      d.cwd = o.cwd;
      if (!d.cwds.includes(o.cwd)) d.cwds.push(o.cwd);
    }
    switch (o.type) {
      case 'ai-title': if (o.aiTitle) d.title = o.aiTitle; return;
      case 'custom-title': if (o.customTitle) d.customTitle = o.customTitle; return;
      case 'last-prompt': if (typeof o.lastPrompt === 'string' && o.lastPrompt.trim()) d.lastPrompt = trunc(stripReminders(o.lastPrompt), 300); return;
      case 'user': if (!o.isSidechain) this.user(o, t); return;
      case 'assistant': if (!o.isSidechain) this.assistant(o, t); return;
      case 'queue-operation': if (typeof o.content === 'string') this.bgNotice(o.content); return;
      case 'attachment': if (typeof o.attachment?.prompt === 'string') this.bgNotice(o.attachment.prompt); return;
      case 'system':
        if (/compact/i.test(o.subtype || '')) this.push({ kind: 'system', t, text: 'Context compacted' });
        return;
      default:
    }
  }

  user(o, t) {
    const d = this.d;
    if (o.isMeta) return;
    if (o.isCompactSummary) { this.push({ kind: 'system', t, text: 'Context compacted' }); return; }
    const c = o.message?.content;
    if (typeof c === 'string') { this.userText(c, t); return; }
    if (!Array.isArray(c)) return;
    const texts = [];
    for (const b of c) {
      if (b?.type === 'tool_result') {
        // a tool's answer belongs to the turn that asked for it: a fork cut here drops that whole turn, so the
        // tool call and its answer go together
        const tool = d.open.get(b.tool_use_id);
        const turn = tool?.msg || this.msg;
        d.open.delete(b.tool_use_id);
        const ask = d.bgAsked.get(b.tool_use_id);
        if (ask) {
          d.bgAsked.delete(b.tool_use_id);
          const m = textOf(b.content).match(BG_STARTED);
          if (m) d.bg.set(b.tool_use_id, { id: m[1], description: ask.description, since: ask.t || t });
        }
        this.push({ kind: 'result', t, ref: b.tool_use_id, msg: turn, text: trunc(textOf(b.content), 2000), isError: !!b.is_error });
        d.lastKind = 'result';
        if (t) d.lastT = t;
      } else if (b?.type === 'text') texts.push(b.text);
      else if (b?.type === 'image') texts.push('[image]');
    }
    if (texts.length) this.userText(texts.join('\n'), t);
  }

  userText(raw, t) {
    const d = this.d;
    for (const m of String(raw).matchAll(IDE_PATH)) noteWork(d, this.roots, m[1].trim(), 3);
    const s = stripReminders(raw);
    if (!s) return;
    let m;
    if ((m = s.match(/<command-name>([\s\S]*?)<\/command-name>/))) {
      const args = s.match(/<command-args>([\s\S]*?)<\/command-args>/)?.[1]?.trim();
      this.push({ kind: 'system', t, text: trunc(`${m[1].trim()} ${args || ''}`.trim(), 300) });
      return;
    }
    if (/^<local-command-caveat>/.test(s)) return;
    if (/^<local-command-(stdout|stderr)>/.test(s)) {
      const out = s.replace(/<\/?local-command-(stdout|stderr)>/g, '').trim();
      if (out) this.push({ kind: 'system', t, text: trunc(out, 400) });
      return;
    }
    if ((m = s.match(/^<bash-input>([\s\S]*?)<\/bash-input>/))) {
      this.push({ kind: 'user', t, text: `! ${m[1].trim()}` });
      return;
    }
    if (/^<bash-(stdout|stderr)>/.test(s)) {
      const out = s.replace(/<\/?bash-(stdout|stderr)>/g, '').trim();
      if (out) this.push({ kind: 'system', t, text: trunc(out, 600) });
      return;
    }
    if (/^<task-notification>/.test(s)) {
      this.bgNotice(s);
      const sum = s.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] || 'Background task update';
      this.push({ kind: 'system', t, text: trunc(sum.trim(), 300) });
      d.lastKind = 'notice';
      return;
    }
    if (s.startsWith('[Request interrupted')) {
      this.push({ kind: 'system', t, text: 'Interrupted by user' });
      d.open.clear();
      d.lastKind = 'interrupt';
      return;
    }
    this.push({ kind: 'user', t, text: trunc(s, 4000) });
    d.lastPrompt = trunc(s, 300);
    d.lastKind = 'user';
    if (t) d.lastT = t;
  }

  assistant(o, t) {
    const d = this.d;
    const m = o.message || {};
    if (m.model && m.model !== '<synthetic>') d.model = m.model;
    const u = m.usage;
    if (u) d.ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    if (u) addUsage(d, m);
    if (o.isApiErrorMessage) {
      d.error = firstLine(textOf(m.content), 200) || 'API error';
      this.push({ kind: 'system', t, text: d.error, isError: true });
      d.lastKind = 'error';
      if (t) d.lastT = t;
      return;
    }
    for (const b of m.content || []) {
      if (b.type === 'text' && b.text?.trim()) {
        this.push({ kind: 'assistant', t, text: trunc(b.text, 6000) });
        d.lastText = b.text;
        d.lastKind = 'assistant';
      } else if (b.type === 'thinking' || b.type === 'redacted_thinking') {
        if (b.thinking?.trim()) this.push({ kind: 'thinking', t, text: trunc(b.thinking, 3000) });
        d.lastKind = 'thinking';
      } else if (b.type === 'tool_use') {
        const s = toolSummary(b.name, b.input);
        const tool = { id: b.id, name: b.name, cat: toolCategory(b.name), summary: s.summary, intent: s.intent, t };
        this.noteTool(o, b.input || {});
        if (b.input?.run_in_background && b.name === 'Bash') d.bgAsked.set(b.id, { description: trunc(b.input.description || s.summary || 'Background job', 100), t });
        this.push({ kind: 'tool', t, ...tool, files: editedFiles(b.name, b.input) });
        d.open.set(b.id, { ...tool, msg: this.msg }); // the turn it belongs to: a fork cut at its answer drops both
        d.lastKind = 'tool';
      }
    }
    if (t) d.lastT = t;
  }

  noteTool(o, input) {
    const d = this.d;
    for (const k of ['file_path', 'path', 'notebook_path']) if (input[k]) noteWork(d, this.roots, input[k], 1);
    if (typeof input.command === 'string') {
      // the shell's folder (it follows cd's), and any absolute paths the command names
      if (o.cwd && o.cwd !== d.cwds[0]) noteWork(d, this.roots, o.cwd, 1);
      for (const m of input.command.matchAll(ABS_PATH)) noteWork(d, this.roots, m[1], 0.5);
    }
  }

  /** Where to put this session on the map, if that isn't the folder it was started in. */
  workFolder(home) {
    const d = this.d;
    return d.vscode && d.workDir && d.workDir !== home ? d.workDir : null;
  }

  snapshot() {
    const r = this.reg;
    const d = this.d;
    const open = [...d.open.values()];
    const tool = open.length ? open[open.length - 1] : null;
    let state;
    let activity;
    let question = null;
    const work = this.workFolder(r.cwd);
    if (r.status === 'waiting') {
      state = 'blocked';
      activity = (r.waitingFor ? `Waiting on you: ${r.waitingFor}` : 'Needs your input') + (tool ? ` — ${toolActivity(tool)}` : '');
    } else if (r.status === 'busy') {
      if (tool) { state = 'tool'; activity = toolActivity(tool); }
      else if (d.lastKind === 'assistant') { state = 'responding'; activity = 'Writing a reply…'; }
      else { state = 'thinking'; activity = 'Thinking…'; }
    } else if (d.lastKind === 'error') {
      state = 'error';
      activity = d.error;
    } else {
      state = 'idle';
      ({ activity, question } = idleActivity(d.lastText));
    }
    return {
      id: `claude:${this.pid}`,
      harness: 'claude',
      pid: this.pid,
      name: r.name || path.basename(r.cwd),
      title: d.customTitle || d.title || null,
      cwd: work || r.cwd,
      homeCwd: work ? r.cwd : null, // where it was started: Claude can only resume it from there
      project: path.basename(work || r.cwd) || r.cwd,
      branch: d.branch,
      model: d.model,
      provider: 'anthropic',
      profile: null,
      kind: r.kind || null,
      state,
      activity,
      question,
      tool: tool ? { name: tool.name, cat: tool.cat, summary: tool.summary, intent: tool.intent, since: tool.t } : null,
      // The registry timestamp only moves on busy/idle/waiting flips; within "busy" use the transcript.
      stateSince: (tool && r.status === 'busy' ? tool.t : null)
        || (r.status === 'busy' ? Math.max(d.lastT || 0, r.statusUpdatedAt || 0) : null)
        || r.statusUpdatedAt || d.lastT || r.startedAt,
      startedAt: r.startedAt,
      lastActivityAt: Math.max(d.lastT || 0, r.statusUpdatedAt || 0) || null,
      contextTokens: d.ctx || null,
      tokensUsed: d.used || null, // (all told this session: new input, cache writes and output; see assistant)
      subagents: this.subagents,
      background: this.background(r.startedAt),
      tty: ttyName(this.pid),
      lastPrompt: d.lastPrompt,
      sessionId: this.sid,
      transcript: this.file,
      epoch: this.feed.epoch,
      version: r.version || null,
      tmux: r.tmux || null,
    };
  }
}

/** How a (possibly dead) session's transcript ends. */
function summarize(tr) {
  const d = tr.d;
  const tool = [...d.open.values()].pop() || null;
  let outcome;
  if (tool) outcome = 'mid-task';
  else if (d.lastKind === 'error') outcome = 'error';
  else if (d.lastKind === 'interrupt') outcome = 'interrupted';
  else if (d.lastKind === 'assistant') outcome = 'finished';
  else outcome = d.lastKind ? 'mid-task' : 'empty';
  const home = homeFolder(tr.file, d.cwds);
  const work = tr.workFolder(home);
  return {
    harness: 'claude',
    sessionId: path.basename(tr.file, '.jsonl'),
    transcript: tr.file,
    cwd: work || home,
    homeCwd: work ? home : null,
    title: d.customTitle || d.title,
    model: d.model,
    provider: 'anthropic',
    profile: null,
    branch: d.branch,
    lastPrompt: d.lastPrompt,
    lastText: d.lastText,
    tool,
    error: d.error,
    outcome,
    lastActivityAt: d.lastT || null,
  };
}

/** Read a transcript that no live process owns (for review, history and resume). */
export function openTranscript(file, { maxInitial, feed } = {}) {
  const tr = new ClaudeTracker(0);
  if (feed) tr.feed = feed; // e.g. one that keeps a whole day, not the last few hundred events
  tr.file = file;
  tr.tail = new JsonlTail(file, maxInitial ? { maxInitial } : undefined);
  tr.nextSubScan = Infinity;
  tr.poll(Date.now());
  tr.summary = () => summarize(tr);
  return tr;
}

function alive(reg) {
  const st = readStat(reg.pid);
  if (!st) return false;
  if (reg.procStart != null && String(st.startTicks) === String(reg.procStart)) return true;
  // procStart missing or in a different unit: fall back to "is this still a claude process?"
  return cmdline(reg.pid).some((a) => /claude/.test(a));
}

export function scan(now, procs = []) {
  let files = [];
  try { files = fs.readdirSync(REGISTRY).filter((f) => /^\d+\.json$/.test(f)); } catch { /* claude never ran */ }
  const seen = new Set();
  const listed = new Set(files.map((f) => Number(f.slice(0, -5))));
  for (const f of files) {
    let reg;
    try { reg = JSON.parse(fs.readFileSync(path.join(REGISTRY, f), 'utf8')); } catch { continue; }
    if (!reg?.pid || !reg.sessionId || !reg.cwd || !alive(reg)) continue;
    seen.add(reg.pid);
    let tr = trackers.get(reg.pid);
    if (!tr) { tr = new ClaudeTracker(reg.pid); trackers.set(reg.pid, tr); }
    tr.bind(reg, now);
    tr.poll(now);
  }
  for (const pid of trackers.keys()) if (!seen.has(pid)) trackers.delete(pid);
  return [...trackers.values(), ...unregistered(procs, listed)];
}

// ---------- before the session registers ----------
// Claude writes its registry entry only once the session has started, and in a folder nobody has trusted yet it
// first waits on the trust dialog. Until then the process is all there is. These show as "starting"; the server
// only puts them on the map when they run in tmux, where the dialog can be read and answered.

const SUBCOMMANDS = new Set(['mcp', 'config', 'doctor', 'update', 'upgrade', 'install', 'setup-token', 'plugin',
  'plugins', 'migrate-installer', 'api-key', 'auth', 'login', 'logout']);
const HEADLESS = /^(-p|--print|--output-format|--input-format|--sdk-url|-v|--version|-h|--help)(=|$)/;

/** The arguments of an interactive `claude` session, or null for anything else (subcommands, -p runs, SDK use). */
export function interactiveArgs(argv) {
  const bin = path.basename(argv[0] || '');
  let args;
  if (bin === 'claude') args = argv.slice(1);
  else if (/^node(js)?$/.test(bin) && /claude-code\/cli\.m?js$/.test(argv[1] || '')) args = argv.slice(2);
  else return null;
  if (args[0] && SUBCOMMANDS.has(args[0])) return null;
  if (args.some((a) => HEADLESS.test(a))) return null;
  return args;
}

function addDirs(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--add-dir' && argv[i + 1]) out.push(argv[++i]);
    else if (argv[i].startsWith('--add-dir=')) out.push(argv[i].slice(10));
  }
  return out;
}

const flag = (args, ...names) => {
  const i = args.findIndex((a) => names.includes(a));
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : null;
};

const pendings = new Map(); // pid -> PendingClaude

class PendingClaude {
  constructor(p, args) {
    this.pid = p.pid;
    this.startTicks = p.startTicks;
    this.startedAt = p.startedAt || null;
    this.args = args;
    this.cwd = cwdOf(p.pid);
    this.feed = new Feed();
  }

  snapshot() {
    const cwd = this.cwd || '?';
    return {
      id: `claude:${this.pid}`, // the id it keeps once registered, so it stays the same robot
      harness: 'claude',
      pid: this.pid,
      pending: true,
      name: flag(this.args, '-n', '--name') || path.basename(cwd),
      title: null,
      cwd,
      project: path.basename(cwd) || cwd,
      branch: null,
      model: flag(this.args, '--model'),
      provider: 'anthropic',
      profile: null,
      kind: null,
      state: 'idle',
      activity: 'Starting…',
      question: null,
      tool: null,
      stateSince: this.startedAt,
      startedAt: this.startedAt,
      lastActivityAt: null,
      contextTokens: null,
      subagents: [],
      tty: ttyName(this.pid),
      lastPrompt: null,
      sessionId: null,
      transcript: null,
      epoch: this.feed.epoch,
      version: null,
      tmux: null,
    };
  }
}

function unregistered(procs, listed) {
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const live = new Set();
  for (const p of procs) {
    if (listed.has(p.pid)) continue;
    const args = interactiveArgs(p.argv);
    if (!args) continue;
    const parent = byPid.get(p.ppid);
    if (parent && interactiveArgs(parent.argv) !== null) continue; // a helper Claude started, not a session
    live.add(p.pid);
    const known = pendings.get(p.pid);
    if (!known || known.startTicks !== p.startTicks) pendings.set(p.pid, new PendingClaude(p, args));
  }
  for (const pid of pendings.keys()) if (!live.has(pid)) pendings.delete(pid);
  return [...pendings.values()];
}

export const _test = { unregistered, ClaudeTracker };
