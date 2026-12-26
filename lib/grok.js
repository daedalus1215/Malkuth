// Grok / Cursor adapter.
//   IDE chats:     ~/.cursor/projects/<slug>/agent-transcripts/<id>/<id>.jsonl
//   titles:        ~/Library/Application Support/Cursor/User/globalStorage/conversation-search.db
//   CLI sessions:  cursor-agent / agent processes, matched to the transcript they resume or the newest in their folder
// Cursor writes a chat's transcript as it works; there is no per-chat process, so live IDE chats are the ones
// whose transcript (or conversation row) moved recently while Cursor is running.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { HOME, trunc, stripReminders, textOf, firstLine, toolCategory, toolSummary, toolActivity, idleActivity, editedFiles, which } from './util.js';
import { JsonlTail } from './tail.js';
import { Feed } from './feed.js';
import { cwdOf, ttyName } from './proc.js';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* titles fall back to the first prompt */ }

const projectsRoot = () => process.env.MALKUTH_CURSOR_PROJECTS || path.join(HOME, '.cursor/projects');
const searchDb = () => process.env.MALKUTH_CURSOR_SEARCH
  || path.join(HOME, 'Library/Application Support/Cursor/User/globalStorage/conversation-search.db');
const LIVE_MS = 12 * 60 * 60e3; // an IDE chat stays on the map this long after its last write, while Cursor is up
const QUIET_MS = 15 * 60e3;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUNDLED = path.join(HOME, 'Library/Application Support/Cursor/User/globalStorage/anysphere.cursor-agent-worker/agent-cli/.local/bin/cursor-agent');

const trackers = new Map(); // session id or `cli:${pid}` -> GrokTracker
let search = { at: 0, byId: new Map() };
let binCache = { key: '', bin: null };
let readyCache = { at: 0, bin: '', value: null };
let hidden = null; // sessionId -> hiddenAt

const fresh = () => ({
  lastKind: null, lastText: '', lastPrompt: null, lastT: 0, title: null, model: null,
  open: new Map(), error: null, toolSeq: 0,
});

/** One path segment as Cursor writes it: leading dots dropped, remaining dots become dashes. */
const slugSeg = (name) => String(name || '').replace(/^\.+/, '').replace(/[/\\:.]/g, '-');

/** Cursor's project folder name for a workspace path: slashes and dots become dashes, the leading slash dropped. */
export const slugOf = (cwd) => String(cwd || '').replace(/^\//, '').split(/[/\\:]/).filter(Boolean).map(slugSeg).join('-');

const slugName = slugSeg;

/**
 * The folder a Cursor project slug stands for. Cursor turns `/` and `.` into `-` and drops a leading dot
 * on a folder (`.claude` → `claude`), so a folder whose own name has a dash or a dot is ambiguous; walk the
 * real filesystem and take the longest matching child at each step.
 */
export function unslug(slug) {
  let rest = String(slug || '');
  if (!rest) return null;
  let cur = '/';
  while (rest) {
    let names;
    try { names = fs.readdirSync(cur); } catch { return null; }
    let best = null;
    for (const name of names) {
      const s = slugName(name);
      if (rest !== s && !rest.startsWith(`${s}-`)) continue;
      try { if (!fs.statSync(path.join(cur, name)).isDirectory()) continue; } catch { continue; }
      if (!best || s.length > slugName(best).length) best = name;
    }
    if (!best) return null;
    cur = path.join(cur, best);
    const s = slugName(best);
    rest = rest === s ? '' : rest.slice(s.length + 1);
  }
  try { return fs.statSync(cur).isDirectory() ? cur : null; } catch { return null; }
}

const executable = (p) => {
  try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile() ? p : null; } catch { return null; }
};

const realOf = (p) => {
  try { return fs.realpathSync(p); } catch { return p; }
};

/** PATH `agent` only counts when it is Cursor's CLI, not some other program of that name. */
function pathAgent() {
  const p = which('agent');
  if (!p) return null;
  return /cursor-agent/.test(realOf(p)) || /cursor-agent/.test(p) ? p : null;
}

function binVersion(bin) {
  try {
    return String(execFileSync(bin, ['--version'], {
      timeout: 2000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    })).trim();
  } catch { return ''; }
}

const versionKey = (v) => {
  const m = String(v || '').match(/(\d{4})\.(\d{2})\.(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : '';
};

/** The Cursor CLI to start: MALKUTH_GROK_BIN, else the newest of PATH and the copy Cursor ships. */
export function grokBin() {
  const key = `${process.env.MALKUTH_GROK_BIN || ''}|${process.env.PATH || ''}|${HOME}`;
  if (binCache.key === key) return binCache.bin;
  const named = process.env.MALKUTH_GROK_BIN && executable(process.env.MALKUTH_GROK_BIN);
  let bin = named || null;
  if (!bin) {
    const cands = [];
    for (const p of [which('cursor-agent'), pathAgent(), executable(BUNDLED)]) {
      if (p && !cands.includes(p)) cands.push(p);
    }
    let best = null;
    let bestKey = '';
    for (const p of cands) {
      const k = versionKey(binVersion(p));
      if (!best || k > bestKey) { best = p; bestKey = k; }
    }
    bin = best;
  }
  binCache = { key, bin };
  return bin;
}

const hasApiKey = () => !!(process.env.CURSOR_API_KEY || process.env.GROK_BUILD_API_KEY
  || process.env.CURSOR_AUTH_TOKEN || process.env.CURSOR_API_KEY_FILE);

function loginHint(bin) {
  return `Grok's CLI is not logged in. Run \`${bin} login\` in a terminal, then start the agent again. Cursor being signed in is not enough.`;
}

/** Whether a new Grok agent can start: the CLI is there, and it is logged in or has an API key. */
export function grokReady() {
  const bin = grokBin();
  if (!bin) return { ok: false, bin: null, error: 'cursor-agent is not installed' };
  if (hasApiKey()) return { ok: true, bin };
  if (readyCache.bin === bin && Date.now() - readyCache.at < 30e3) return readyCache.value;
  let out = '';
  try {
    out = String(execFileSync(bin, ['status'], {
      timeout: 4000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NO_OPEN_BROWSER: '1' },
    }));
  } catch (e) {
    out = `${e.stdout || ''}\n${e.stderr || ''}\n${e.message || ''}`;
  }
  const text = out.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
  const ok = text.trim().length > 0
    && !/not logged in|authentication required|starting login|please (log|sign) in/i.test(text);
  const value = ok ? { ok: true, bin } : { ok: false, bin, error: loginHint(bin) };
  readyCache = { at: Date.now(), bin, value };
  return value;
}

export function assertGrokReady() {
  const ready = grokReady();
  if (!ready.ok) throw new Error(ready.error);
  return ready.bin;
}

const hiddenFile = () => path.join(process.env.XDG_STATE_HOME || path.join(HOME, '.local/state'), 'malkuth', 'grok-hidden.json');

function loadHidden() {
  if (hidden) return hidden;
  hidden = new Map();
  try {
    const raw = JSON.parse(fs.readFileSync(hiddenFile(), 'utf8'));
    if (raw && typeof raw === 'object') {
      for (const [id, at] of Object.entries(raw)) if (UUID.test(id) && Number(at)) hidden.set(id, Number(at));
    }
  } catch { /* none yet */ }
  return hidden;
}

function saveHidden() {
  const file = hiddenFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(Object.fromEntries(loadHidden()))}\n`);
}

/** Take an IDE chat off the map without signalling Cursor. It comes back if that chat writes again. */
export function hideIde(sessionId, at = Date.now()) {
  if (!sessionId || !UUID.test(sessionId)) return false;
  loadHidden().set(sessionId, at);
  saveHidden();
  return true;
}

function isHidden(sessionId, mtime) {
  const at = loadHidden().get(sessionId);
  if (at == null) return false;
  if (mtime > at) {
    hidden.delete(sessionId);
    saveHidden();
    return false;
  }
  return true;
}

const SUBCOMMANDS = new Set(['mcp', 'login', 'logout', 'status', 'whoami', 'models', 'about', 'update', 'upgrade',
  'create-chat', 'generate-rule', 'rule', 'help', 'worker', 'persist', 'install-shell-integration',
  'uninstall-shell-integration', 'plugin', 'team', 'bedrock', 'ls', 'resume']);
const HEADLESS = /^(-p|--print|--output-format|--stream-partial-output|-v|--version|-h|--help|--list-models)(=|$)/;

/**
 * Args after the Cursor CLI binary, or null when this is not an interactive session.
 * macOS `ps` splits on spaces, and Cursor's own CLI lives under `Application Support`, so the
 * path arrives as several argv tokens; join them back before looking for the binary.
 */
function cliArgs(argv) {
  const cmd = argv.join(' ').trim();
  if (!cmd) return null;
  const node = cmd.match(/^(?:.*\/)?(?:node|bun)\s+(.*)$/);
  if (node) {
    const script = node[1].match(/^(.*?cursor-agent.*?index\.m?js)(?:\s+(.*))?$/);
    if (!script) return null;
    return (script[2] || '').split(/\s+/).filter(Boolean);
  }
  const bins = [...cmd.matchAll(/(?:^|\/)(?:cursor-agent|grok)(?=\s|$)/g)];
  if (bins.length) {
    const last = bins[bins.length - 1];
    const rest = cmd.slice(last.index + last[0].length).trim();
    return rest ? rest.split(/\s+/) : [];
  }
  // `agent` is too common a name: only when the path itself is Cursor's CLI.
  if (/(?:^|\/)agent(?=\s|$)/.test(cmd) && /cursor-agent/.test(cmd)) {
    const rest = cmd.replace(/^.*?\/agent\s*/, '');
    return rest === cmd ? [] : rest.split(/\s+/).filter(Boolean);
  }
  return null;
}

function interactiveFilter(args) {
  if (!args) return null;
  if (args.some((a) => a === 'worker' || a === 'worker-server' || a === '--endpoint')) return null;
  if (args[0] && SUBCOMMANDS.has(args[0])) return null;
  if (args.some((a) => HEADLESS.test(a))) return null;
  return args;
}

/** Interactive `cursor-agent` / `agent` args, or null for workers, subcommands and print-mode runs. */
export function interactiveArgs(argv) {
  if (!argv?.length) return null;
  const b0 = path.basename(argv[0] || '');
  let args = null;
  if (b0 === 'cursor-agent' || b0 === 'grok') args = argv.slice(1);
  else if (b0 === 'agent' && /cursor-agent/.test(argv[0] || '')) args = argv.slice(1);
  else if (/^(node|bun)$/.test(b0) && /cursor-agent/.test(argv[1] || '')) {
    args = argv.slice(2);
    if (args[0] && /\.m?js$/.test(args[0])) args = args.slice(1);
  } else {
    args = cliArgs(argv);
  }
  return interactiveFilter(args);
}

const flag = (args, ...names) => {
  for (let i = 0; i < args.length; i++) {
    for (const n of names) {
      if (args[i] === n && args[i + 1] && !String(args[i + 1]).startsWith('-')) return args[i + 1];
      if (n.startsWith('--') && String(args[i]).startsWith(`${n}=`)) return args[i].slice(n.length + 1) || null;
    }
  }
  return null;
};

function cursorProc(procs) {
  return (procs || []).find((p) => (p.argv || []).some((a) => /Cursor\.app\/Contents\/MacOS\/Cursor$/.test(a)))
    || (procs || []).find((p) => p.comm === 'Cursor')
    || null;
}

function titles() {
  if (Date.now() - search.at < 5000) return search.byId;
  const byId = new Map();
  const dbPath = searchDb();
  if (DatabaseSync && fs.existsSync(dbPath)) {
    try {
      const db = new DatabaseSync(dbPath, { readOnly: true });
      for (const r of db.prepare('select id, title, updated_at from conversations').all()) {
        if (r?.id) byId.set(r.id, { title: r.title || null, at: Number(r.updated_at) || 0 });
      }
      db.close();
    } catch { /* db locked or missing */ }
  }
  search = { at: Date.now(), byId };
  return byId;
}

/** Every parent-chat transcript under Cursor's projects folder. */
export function transcriptFiles(since = 0) {
  const out = [];
  let projects;
  const rootDir = projectsRoot();
  try { projects = fs.readdirSync(rootDir); } catch { return out; }
  for (const slug of projects) {
    const root = path.join(rootDir, slug, 'agent-transcripts');
    let ids;
    try { ids = fs.readdirSync(root); } catch { continue; }
    for (const id of ids) {
      if (!UUID.test(id)) continue;
      const file = path.join(root, id, `${id}.jsonl`);
      try {
        const st = fs.statSync(file);
        if (st.isFile() && st.mtimeMs >= since) out.push({ path: file, mtime: st.mtimeMs, size: st.size, sessionId: id, slug, cwd: unslug(slug) });
      } catch { /* gone */ }
    }
  }
  return out;
}

export function findTranscript(sessionId) {
  if (!sessionId) return null;
  for (const f of transcriptFiles(0)) if (f.sessionId === sessionId) return f.path;
  return null;
}

/**
 * The byte offset a message's cut lands on. Grok transcript lines carry no ids, so a message is named by the byte
 * offset its line starts at — a feed event's `msg`. The offset must still name the start of a line in that file
 * (the file's beginning, or right after a newline); anything else means the message is gone or the transcript has
 * moved on since it was read.
 */
export function resolveCut(file, before) {
  const text = String(before ?? '').trim();
  const off = /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isSafeInteger(off)) throw new Error("That message isn't in its transcript");
  let size;
  try { size = fs.statSync(file).size; } catch { throw new Error('Its transcript is gone'); }
  if (off > size) throw new Error("That message isn't in its transcript");
  if (off > 0) {
    const fd = fs.openSync(file, 'r');
    let atLineStart = false;
    try {
      const b = Buffer.alloc(1);
      atLineStart = fs.readSync(fd, b, 0, 1, off - 1) === 1 && b[0] === 10;
    } finally { fs.closeSync(fd); }
    if (!atLineStart) throw new Error("That message isn't in its transcript");
  }
  return off;
}

const CUT_CHUNK = 1 << 20; // how much of the head is copied at a time
let cutSeq = 0; // two cuts of the same file in the same millisecond must not share a temp name

/**
 * Cut a transcript in place: the lines before the cut stay — whole, trailing newline intact — and the cut line and
 * everything after it go. The head is copied in chunks, so a transcript far larger than the cut is never read into
 * memory whole. Written to a temp file and renamed over the same path, so the session keeps its id and a reader
 * mid-tail sees the file replaced and starts over rather than a half-written one.
 */
export function cutTranscript(file, before) {
  const off = resolveCut(file, before);
  const { mode } = fs.statSync(file);
  const tmp = `${file}.${process.pid}.${Date.now()}.${++cutSeq}.cut`;
  try {
    const inFd = fs.openSync(file, 'r');
    const outFd = fs.openSync(tmp, 'w', mode);
    try {
      const chunk = Buffer.allocUnsafe(CUT_CHUNK);
      let left = off;
      let at = 0;
      while (left > 0) {
        const n = fs.readSync(inFd, chunk, 0, Math.min(chunk.length, left), at);
        if (!n) break; // the file shrank under us: what was read is still a valid head
        let written = 0;
        while (written < n) written += fs.writeSync(outFd, chunk, written, n - written);
        at += n;
        left -= n;
      }
    } finally {
      fs.closeSync(inFd);
      fs.closeSync(outFd);
    }
    fs.renameSync(tmp, file);
  } finally {
    try { fs.rmSync(tmp, { force: true }); } catch { /* already renamed over */ }
  }
  return off;
}

function userText(raw) {
  const s = String(raw ?? '');
  const q = s.match(/<user_query>\s*([\s\S]*?)\s*<\/user_query>/);
  return stripReminders(q ? q[1] : s).trim();
}

function stampOf(raw, fallback) {
  const m = String(raw ?? '').match(/<timestamp>([^<]+)<\/timestamp>/);
  if (m) {
    const t = Date.parse(m[1]);
    if (t) return t;
  }
  return fallback;
}

class GrokTracker {
  constructor({ pid, startedAt, sessionId, file, cwd, cli }) {
    this.pid = pid || 0;
    this.startedAt = startedAt || 0;
    this.sessionId = sessionId || null;
    this.file = file || null;
    this.cwd = cwd || null;
    this.cli = !!cli;
    this.feed = new Feed();
    this.d = fresh();
    this.tail = file ? new JsonlTail(file) : null;
    this.turnAt = null; // byte offset of the turn's user line being read: what a cut lands on
    this.prevState = null;
    this.stateSince = startedAt || 0;
    this.subagents = [];
    this.nextSubScan = 0;
  }

  bind({ pid, startedAt, sessionId, file, cwd, cli }) {
    if (pid) this.pid = pid;
    if (startedAt) this.startedAt = startedAt;
    if (cwd) this.cwd = cwd;
    this.cli = !!cli;
    if (sessionId) this.sessionId = sessionId;
    if (file && file !== this.file) {
      this.file = file;
      this.tail = new JsonlTail(file);
      this.d = fresh();
      this.feed = new Feed();
      this.turnAt = null;
      this.prevState = null;
    }
  }

  poll(now) {
    if (this.tail) {
      const { lines, offsets, reset, missing } = this.tail.read();
      if (missing) { this.file = null; this.tail = null; }
      else {
        if (reset) { this.d = fresh(); this.feed = new Feed(); this.turnAt = null; }
        const fallback = this.tail.mtime || now;
        for (let i = 0; i < lines.length; i++) {
          try { this.ingest(lines[i], fallback, offsets[i]); } catch { /* skip odd record */ }
        }
      }
    }
    if (now >= this.nextSubScan) {
      this.nextSubScan = now + 2000;
      this.scanSubs(now);
    }
    const named = this.sessionId && titles().get(this.sessionId);
    if (named?.title) this.d.title = named.title;
  }

  tick(t) {
    const d = this.d;
    const at = t || (d.lastT ? d.lastT + 1 : Date.now());
    d.lastT = Math.max(d.lastT, at);
    return d.lastT;
  }

  push(ev) {
    this.feed.push(ev);
  }

  /**
   * One transcript record. `at` is the byte offset the line starts at: every event of a turn carries the offset of
   * the turn's user line as its `msg`, so a fork or rollback cut at any message of the turn drops the whole turn
   * instead of landing mid-turn and leaving a tool call without its answer.
   */
  ingest(o, fallback, at = null) {
    const d = this.d;
    if (o?.type === 'turn_ended') {
      const t = this.tick(fallback);
      d.open.clear();
      const msg = this.turnAt != null ? String(this.turnAt) : null;
      if (o.status === 'error') {
        d.lastKind = 'error';
        d.error = trunc(o.error || 'Turn failed', 160);
        this.push({ kind: 'system', t, text: d.error, isError: true, msg });
      } else if (o.status === 'cancelled' || o.status === 'canceled') {
        d.lastKind = 'interrupt';
        this.push({ kind: 'system', t, text: 'Interrupted', msg });
      } else {
        d.lastKind = d.lastKind === 'assistant' ? 'assistant' : (d.lastKind || 'assistant');
      }
      return;
    }
    const role = o?.role;
    const content = o?.message?.content;
    if (role === 'user') {
      const msg = at != null ? String(at) : null;
      const raw = textOf(content);
      const t = this.tick(stampOf(raw, fallback));
      const txt = userText(raw);
      if (txt) {
        // Only a prompt re-anchors the turn: a textless user line (if the format has one) must not move the cut
        // point mid-turn and leave a tool call without its answer.
        if (at != null) this.turnAt = at;
        this.push({ kind: 'user', t, text: trunc(txt, 4000), msg });
        d.lastPrompt = trunc(txt, 300);
        if (!d.title) d.title = firstLine(txt, 60);
      }
      d.lastKind = 'user';
      return;
    }
    if (role === 'assistant') {
      const t = this.tick(fallback);
      const msg = this.turnAt != null ? String(this.turnAt) : (at != null ? String(at) : null);
      for (const b of Array.isArray(content) ? content : []) {
        if (b?.type === 'text' && b.text?.trim()) {
          this.push({ kind: 'assistant', t, text: trunc(b.text, 6000), msg });
          d.lastText = b.text;
          d.lastKind = 'assistant';
        } else if (b?.type === 'thinking' && (b.thinking || b.text)?.trim()) {
          this.push({ kind: 'thinking', t, text: trunc(b.thinking || b.text, 3000), msg });
          d.lastKind = 'thinking';
        } else if (b?.type === 'tool_use') {
          const id = b.id || `t${++d.toolSeq}`;
          const s = toolSummary(b.name, b.input);
          const tool = { id, name: b.name, cat: toolCategory(b.name), summary: s.summary, intent: s.intent, t };
          this.push({ kind: 'tool', t, ...tool, files: editedFiles(b.name, b.input), msg });
          d.open.set(id, tool);
          d.lastKind = 'tool';
        }
      }
    }
  }

  scanSubs(now) {
    this.subagents = [];
    if (!this.file) return;
    const dir = path.join(path.dirname(this.file), 'subagents');
    let names;
    try { names = fs.readdirSync(dir); } catch { return; }
    for (const n of names) {
      if (!n.endsWith('.jsonl')) continue;
      const p = path.join(dir, n);
      try {
        const st = fs.statSync(p);
        if (now - st.mtimeMs > 10 * 60e3) continue;
        this.subagents.push({ id: n.slice(0, -6), name: 'subagent', state: 'tool', activity: 'Working…' });
      } catch { /* gone */ }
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
    else if (d.lastKind === 'error') { state = 'error'; activity = d.error; }
    else if (d.lastKind === 'thinking' || d.lastKind === 'user' || d.lastKind === 'tool') {
      if (quiet > QUIET_MS) { state = 'idle'; activity = 'Quiet for a while'; }
      else { state = 'thinking'; activity = 'Thinking…'; }
    } else if (d.lastKind === 'assistant') {
      state = 'idle';
      ({ activity, question } = idleActivity(d.lastText));
    } else { state = 'idle'; activity = 'Ready for a task'; }

    if (state !== this.prevState) {
      this.stateSince = this.prevState === null ? (d.lastT || this.startedAt || now) : now;
      this.prevState = state;
    }
    const cwd = this.cwd || '';
    const title = d.title;
    return {
      id: this.cli ? `grok:${this.pid}` : `grok:${this.sessionId}`,
      harness: 'grok',
      pid: this.pid,
      name: title ? trunc(title, 60) : path.basename(cwd) || 'Grok',
      title,
      cwd,
      project: path.basename(cwd) || cwd,
      branch: null,
      model: d.model,
      provider: 'cursor',
      profile: null,
      kind: this.cli ? 'cli' : 'ide',
      state,
      activity,
      question,
      tool: tool ? { name: tool.name, cat: tool.cat, summary: tool.summary, intent: tool.intent, since: tool.t } : null,
      stateSince: this.stateSince,
      startedAt: this.startedAt || d.lastT || null,
      lastActivityAt: d.lastT || this.tail?.mtime || null,
      contextTokens: null,
      tokensUsed: null,
      subagents: this.subagents,
      tty: this.cli ? ttyName(this.pid) : null,
      lastPrompt: d.lastPrompt,
      sessionId: this.sessionId,
      transcript: this.file,
      epoch: this.feed.epoch,
    };
  }
}

function summarize(tr) {
  const d = tr.d;
  const tool = [...d.open.values()].pop() || null;
  let outcome;
  if (tool) outcome = 'mid-task';
  else if (d.lastKind === 'error') outcome = 'error';
  else if (d.lastKind === 'interrupt') outcome = 'interrupted';
  else if (d.lastKind === 'assistant') outcome = 'finished';
  else outcome = d.lastKind ? 'mid-task' : 'empty';
  return {
    harness: 'grok',
    sessionId: tr.sessionId || path.basename(tr.file || '', '.jsonl'),
    transcript: tr.file,
    cwd: tr.cwd,
    title: d.title,
    model: d.model,
    provider: 'cursor',
    profile: null,
    branch: null,
    lastPrompt: d.lastPrompt,
    lastText: d.lastText,
    tool,
    error: d.error,
    outcome,
    lastActivityAt: d.lastT || null,
  };
}

export function openTranscript(file, { maxInitial, feed } = {}) {
  const sessionId = path.basename(file, '.jsonl');
  const slug = path.basename(path.dirname(path.dirname(path.dirname(file))));
  const tr = new GrokTracker({ pid: 0, startedAt: 0, sessionId, file, cwd: unslug(slug), cli: false });
  if (feed) tr.feed = feed;
  if (maxInitial) tr.tail = new JsonlTail(file, { maxInitial });
  tr.poll(Date.now());
  tr.summary = () => summarize(tr);
  return tr;
}

function newestIn(cwd, since, taken) {
  const slug = slugOf(cwd);
  let best = null;
  for (const f of transcriptFiles(since)) {
    if (f.slug !== slug || taken.has(f.path)) continue;
    if (!best || f.mtime > best.mtime) best = f;
  }
  return best;
}

export function scan(now, procs = []) {
  const cursor = cursorProc(procs);
  const seen = new Set();
  const claimed = new Set();

  for (const p of procs) {
    const args = interactiveArgs(p.argv);
    if (!args) continue;
    const key = `cli:${p.pid}`;
    seen.add(key);
    let tr = trackers.get(key);
    if (!tr || tr.startedAt !== p.startedAt) {
      tr = new GrokTracker({ pid: p.pid, startedAt: p.startedAt, cli: true });
      trackers.set(key, tr);
    }
    const cwd = cwdOf(p.pid) || tr.cwd;
    const named = flag(args, '--resume');
    const file = (named && findTranscript(named)) || newestIn(cwd, (p.startedAt || now) - 60e3, claimed)?.path || tr.file;
    if (file) claimed.add(file);
    tr.bind({
      pid: p.pid, startedAt: p.startedAt, cwd, cli: true,
      sessionId: named || (file ? path.basename(file, '.jsonl') : tr.sessionId),
      file,
    });
    tr.poll(now);
  }

  if (cursor) {
    const recent = titles();
    for (const f of transcriptFiles(now - LIVE_MS)) {
      if (claimed.has(f.path)) continue;
      const row = recent.get(f.sessionId);
      const at = Math.max(f.mtime, row?.at || 0);
      if (now - at > LIVE_MS) continue;
      if (isHidden(f.sessionId, at)) continue;
      const key = f.sessionId;
      seen.add(key);
      let tr = trackers.get(key);
      if (!tr) {
        tr = new GrokTracker({
          pid: cursor.pid, startedAt: f.mtime, sessionId: f.sessionId, file: f.path, cwd: f.cwd, cli: false,
        });
        trackers.set(key, tr);
      } else {
        tr.bind({ pid: cursor.pid, sessionId: f.sessionId, file: f.path, cwd: f.cwd, cli: false });
      }
      tr.poll(now);
    }
  }

  for (const key of trackers.keys()) if (!seen.has(key)) trackers.delete(key);
  return [...trackers.values()];
}

export function recentSessions(since, limit = 80) {
  return transcriptFiles(since).sort((a, b) => b.mtime - a.mtime).slice(0, limit);
}

export const _test = {
  GrokTracker, userText, stampOf, cursorProc, versionKey,
  reset() { binCache = { key: '', bin: null }; readyCache = { at: 0, bin: '', value: null }; hidden = null; search = { at: 0, byId: new Map() }; },
};
