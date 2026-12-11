// Hermes adapter. Hermes keeps sessions and messages in SQLite:
//   ~/.hermes/state.db  (and ~/.hermes/profiles/<p>/state.db)
//   sessions(id, cwd, model, title, started_at, ended_at, last_activity_description, ...)
//   messages(id, session_id, role, content, tool_calls, tool_call_id, tool_name, timestamp, finish_reason, reasoning)
// Live processes are found in /proc and matched to the newest open CLI session.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, trunc, stripReminders, toolCategory, toolSummary, toolActivity, idleActivity, editedFiles } from './util.js';
import { Feed } from './feed.js';
import { cwdOf, ttyName, envVar } from './proc.js';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* Node without sqlite: hermes support disabled */ }

const HROOT = path.join(HOME, '.hermes');
const QUIET_MS = 15 * 60e3;
// Options that take a value, so the value isn't mistaken for a subcommand (`hermes -p kimi gateway run`).
const VALUE_OPTS = new Set(['-p', '--profile', '-z', '--usage-file', '-m', '--model', '--provider', '--reasoning',
  '-t', '--toolsets', '--resume', '-r', '--in', '-s', '--skills', '--format']);

const conns = new Map();
const trackers = new Map(); // pid -> HermesTracker

function db(file) {
  if (!DatabaseSync) return null;
  let c = conns.get(file);
  if (c) return c;
  try {
    c = new DatabaseSync(file, { readOnly: true });
    conns.set(file, c);
    return c;
  } catch {
    return null;
  }
}

/** Every Hermes home: the root (the "default" profile) and one per named profile. */
function homes() {
  const out = [HROOT];
  try {
    for (const p of fs.readdirSync(path.join(HROOT, 'profiles'))) out.push(path.join(HROOT, 'profiles', p));
  } catch { /* no profiles */ }
  return out;
}

export function dbFiles() {
  return homes().map((h) => path.join(h, 'state.db')).filter((f) => fs.existsSync(f));
}

const profileOf = (file) => file.match(/\/\.hermes\/profiles\/([^/]+)\//)?.[1] || null;

/** `-p <profile>` for the profile a session's database belongs to; the root database is the "default" profile. */
export function profileArgs(rec) {
  const name = rec.profile || (rec.dbFile ? profileOf(rec.dbFile) || (path.dirname(rec.dbFile) === HROOT ? 'default' : null) : null);
  return name ? ['-p', name] : [];
}

export function stickyProfile() {
  try { return fs.readFileSync(path.join(HROOT, 'active_profile'), 'utf8').trim() || null; } catch { return null; }
}

const unquote = (s) => s.replace(/\s+#.*$/, '').trim().replace(/^(['"])(.*)\1$/, '$2') || null;

/** The model a Hermes config.yaml names: `model: <name>`, or a `model:` block with its own `default:`. */
export function configModel(text) {
  const lines = String(text || '').split(/\r?\n/);
  const i = lines.findIndex((l) => /^model:/.test(l));
  if (i < 0) return null;
  const inline = unquote(lines[i].slice('model:'.length));
  if (inline) return inline;
  let indent = null;
  for (const l of lines.slice(i + 1)) {
    if (!l.trim() || /^\s*#/.test(l)) continue;
    const pad = l.match(/^\s*/)[0].length;
    if (!pad) break; // the block is over
    indent ??= pad;
    const m = pad === indent && l.match(/^\s+default:(.*)$/);
    if (m) return unquote(m[1]);
  }
  return null;
}

const homeFor = (name) => (name === 'default' ? HROOT : path.join(HROOT, 'profiles', name));

/** Named profiles under ~/.hermes/profiles, sorted. Only names `hermes -p` can take as a plain value. */
export function profileNames() {
  try {
    return fs.readdirSync(path.join(HROOT, 'profiles'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'default' && /^\w[\w.-]*$/.test(d.name))
      .map((d) => d.name)
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

/**
 * The profiles a new agent can start in, once there's more than the root: `default` (~/.hermes) and each named one,
 * with the model its config.yaml sets and which one `hermes profile use` made sticky. Empty with no named profiles.
 */
export function profiles() {
  const named = profileNames();
  if (!named.length) return { names: [], models: {}, active: null };
  const names = ['default', ...named];
  const models = {};
  for (const n of names) {
    try {
      const m = configModel(fs.readFileSync(path.join(homeFor(n), 'config.yaml'), 'utf8'));
      if (m) models[n] = m;
    } catch { /* no config of its own */ }
  }
  const sticky = stickyProfile();
  return { names, models, active: names.includes(sticky) ? sticky : 'default' };
}

/** The user-facing args of a Hermes process, or null if it isn't one. */
function hermesArgs(argv) {
  // A direct entrypoint: .../hermes [args]
  const idx = argv.findIndex((a, i) => i < 2 && path.basename(a) === 'hermes');
  if (idx >= 0) return argv.slice(idx + 1);
  // The installed launcher execs: python3 -I -c '<bootstrap that imports hermes_bootstrap>' [args]
  const c = argv.indexOf('-c');
  if (c > 0 && c < 4 && /hermes_bootstrap|hermes-agent/.test(argv[c + 1] || '')) return argv.slice(c + 2);
  return null;
}

/** The subcommand, profile and resumed session id in a Hermes command line (args after the entrypoint). */
export function parseArgs(rest) {
  const out = { sub: null, profile: null, resume: null };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    const flag = eq > 0 ? a.slice(0, eq) : a;
    if (VALUE_OPTS.has(flag)) {
      const v = eq > 0 ? a.slice(eq + 1) : rest[++i];
      if ((flag === '-p' || flag === '--profile') && !out.profile) out.profile = v || null;
      if ((flag === '--resume' || flag === '-r') && !out.resume && v !== 'latest') out.resume = v || null;
      continue;
    }
    if (!a.startsWith('-') && !out.sub) out.sub = a;
  }
  return out;
}

/** An interactive agent is `hermes [options]` or `hermes chat …`; every other subcommand is tooling. */
export function isHermes(argv) {
  const rest = hermesArgs(argv);
  if (!rest) return false;
  const { sub } = parseArgs(rest);
  return !sub || sub === 'chat';
}

/** The Hermes home a process works in: `-p`, then its HERMES_HOME, then the sticky `hermes profile use` choice. */
function homeOf(pid, args) {
  if (args.profile) return args.profile === 'default' ? HROOT : path.join(HROOT, 'profiles', args.profile);
  const env = envVar(pid, 'HERMES_HOME');
  if (env) return env;
  const sticky = stickyProfile();
  return sticky && sticky !== 'default' ? path.join(HROOT, 'profiles', sticky) : HROOT;
}

/** Live-session leases. Each Hermes home (the root and every profile) keeps its own registry. */
function readActive() {
  const out = [];
  for (const home of homes()) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(home, 'runtime/active_sessions.json'), 'utf8'));
      if (Array.isArray(j?.entries)) for (const e of j.entries) out.push({ ...e, home });
    } catch { /* no registry in this home */ }
  }
  return out;
}

function parseCalls(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

const fresh = () => ({ lastRole: null, finish: null, lastPrompt: null, lastText: null, lastT: 0, open: new Map() });

export class HermesTracker {
  constructor(proc) {
    this.pid = proc.pid;
    this.startedAt = proc.startedAt;
    this.sid = null;
    this.dbFile = null;
    this.lastId = 0;
    this.feed = new Feed();
    this.d = fresh();
    this.row = null;
    this.prevState = null;
    this.stateSince = null;
  }

  rebind(sid, dbFile) {
    if (sid === this.sid && dbFile === this.dbFile) return;
    this.sid = sid;
    this.dbFile = dbFile;
    this.lastId = 0;
    this.feed = new Feed();
    this.d = fresh();
    this.prevState = null;
  }

  push(ev) { this.feed.push(ev); }

  poll() {
    const c = this.dbFile && db(this.dbFile);
    if (!c || !this.sid) return;
    try {
      this.row = c.prepare(`select title, model, cwd, git_branch, started_at, ended_at, last_activity_at,
        last_activity_description, input_tokens, output_tokens, cache_read_tokens from sessions where id = ?`).get(this.sid) || this.row;
      const cols = 'id, role, content, tool_call_id, tool_calls, tool_name, timestamp, finish_reason, coalesce(reasoning, reasoning_content) as reasoning';
      const rows = this.lastId === 0
        ? c.prepare(`select * from (select ${cols} from messages where session_id = ? order by id desc limit ?) order by id`).all(this.sid, this.firstRows || 300)
        : c.prepare(`select ${cols} from messages where session_id = ? and id > ? order by id`).all(this.sid, this.lastId);
      for (const r of rows) {
        this.lastId = r.id;
        try { this.ingest(r); } catch { /* skip odd row */ }
      }
    } catch {
      // schema drift or a locked db: keep the last good state
    }
  }

  ingest(r) {
    const d = this.d;
    const t = r.timestamp ? Math.round(r.timestamp * 1000) : null;
    if (t) d.lastT = t;
    switch (r.role) {
      case 'user': {
        const txt = stripReminders(r.content);
        if (txt) { this.push({ kind: 'user', t, text: trunc(txt, 4000) }); d.lastPrompt = trunc(txt, 300); }
        d.lastRole = 'user';
        return;
      }
      case 'assistant': {
        if (r.reasoning?.trim()) this.push({ kind: 'thinking', t, text: trunc(r.reasoning, 3000) });
        if (r.content?.trim()) { this.push({ kind: 'assistant', t, text: trunc(r.content, 6000) }); d.lastText = r.content; }
        for (const call of parseCalls(r.tool_calls)) {
          const fn = call.function || call;
          const id = call.id || call.call_id;
          const s = toolSummary(fn.name, fn.arguments);
          const tool = { id, name: fn.name || 'tool', cat: toolCategory(fn.name), summary: s.summary, intent: s.intent, t };
          this.push({ kind: 'tool', t, ...tool, files: editedFiles(fn.name, fn.arguments) });
          if (id) d.open.set(id, tool);
        }
        d.lastRole = 'assistant';
        d.finish = r.finish_reason;
        return;
      }
      case 'tool':
        if (r.tool_call_id) d.open.delete(r.tool_call_id);
        this.push({ kind: 'result', t, ref: r.tool_call_id, text: trunc(r.content || '', 2000), isError: /^\s*\{?\s*"?error/i.test(r.content || '') });
        d.lastRole = 'tool';
        return;
      default:
    }
  }

  snapshot(now) {
    const d = this.d;
    const row = this.row || {};
    const open = [...d.open.values()];
    const tool = open.length ? open[open.length - 1] : null;
    const quiet = now - Math.max(d.lastT || 0, (row.last_activity_at || 0) * 1000);
    let state;
    let activity;
    let question = null;
    if (!this.sid) { state = 'idle'; activity = 'Starting up…'; }
    else if (tool) { state = 'tool'; activity = toolActivity(tool); }
    else if (d.lastRole === 'assistant') {
      if (d.finish === 'tool_calls') { state = 'thinking'; activity = 'Thinking…'; }
      else if (d.finish === 'error') { state = 'error'; activity = 'Model error'; }
      else { state = 'idle'; ({ activity, question } = idleActivity(d.lastText)); }
    } else if (d.lastRole === 'user' || d.lastRole === 'tool') {
      if (quiet > QUIET_MS) { state = 'idle'; activity = 'Quiet for a while'; }
      else { state = 'thinking'; activity = row.last_activity_description || 'Thinking…'; }
    } else { state = 'idle'; activity = 'Ready for a task'; }

    if (state !== this.prevState) {
      this.stateSince = this.prevState === null ? (d.lastT || this.startedAt) : now;
      this.prevState = state;
    }
    const cwd = row.cwd || cwdOf(this.pid) || '';
    const model = row.model || null;
    return {
      id: `hermes:${this.pid}`,
      harness: 'hermes',
      pid: this.pid,
      name: row.title ? trunc(row.title, 60) : path.basename(cwd) || 'hermes',
      title: row.title || null,
      cwd,
      project: path.basename(cwd) || cwd,
      branch: row.git_branch || null,
      model,
      provider: null,
      profile: this.dbFile ? profileOf(this.dbFile) : null,
      kind: null,
      state,
      activity,
      question,
      tool: tool ? { name: tool.name, cat: tool.cat, summary: tool.summary, intent: tool.intent, since: tool.t } : null,
      stateSince: this.stateSince,
      startedAt: this.startedAt,
      lastActivityAt: d.lastT || null,
      contextTokens: null,
      tokens: row.input_tokens != null ? { input: row.input_tokens, output: row.output_tokens, cacheRead: row.cache_read_tokens } : null,
      tokensUsed: row.input_tokens != null ? row.input_tokens + (row.output_tokens || 0) || null : null, // (as Claude's: cache reads left out)
      subagents: [],
      tty: ttyName(this.pid),
      lastPrompt: d.lastPrompt,
      sessionId: this.sid,
      dbFile: this.dbFile,
      epoch: this.feed.epoch,
    };
  }

  summary() {
    const d = this.d;
    const row = this.row || {};
    const tool = [...d.open.values()].pop() || null;
    let outcome;
    if (tool) outcome = 'mid-task';
    else if (d.lastRole === 'assistant') outcome = d.finish === 'tool_calls' ? 'mid-task' : d.finish === 'error' ? 'error' : 'finished';
    else outcome = d.lastRole ? 'mid-task' : 'empty';
    return {
      harness: 'hermes',
      sessionId: this.sid,
      dbFile: this.dbFile,
      cwd: row.cwd || null,
      title: row.title || null,
      model: row.model || null,
      provider: null,
      profile: this.dbFile ? profileOf(this.dbFile) : null,
      branch: row.git_branch || null,
      lastPrompt: d.lastPrompt,
      lastText: d.lastText,
      tool,
      error: null,
      outcome,
      lastActivityAt: d.lastT || (row.last_activity_at ? row.last_activity_at * 1000 : null),
    };
  }
}

/** Which state.db holds this session id. */
export function findSession(sid) {
  for (const f of dbFiles()) {
    try {
      if (db(f)?.prepare('select 1 from sessions where id = ?').get(sid)) return f;
    } catch { /* schema drift */ }
  }
  return null;
}

/** Read a session no live process owns (for review, history and resume). */
export function openSession(sid, dbFile = findSession(sid), { feed, firstRows } = {}) {
  if (!dbFile) return null;
  const tr = new HermesTracker({ pid: 0, startedAt: 0 });
  tr.rebind(sid, dbFile);
  if (feed) tr.feed = feed;
  if (firstRows) tr.firstRows = firstRows;
  tr.poll();
  return tr;
}

/** CLI sessions active since `sinceMs`, newest first. */
export function recentSessions(sinceMs, limit = 30) {
  const out = [];
  for (const f of dbFiles()) {
    try {
      const c = db(f);
      if (!c) continue;
      // Newer Hermes stores CLI chats as source='local', created_source='cli'; older databases lack the column.
      const query = (where) => c.prepare(`select id, coalesce(last_activity_at, ended_at, started_at) as at from sessions
        where ${where} and coalesce(last_activity_at, ended_at, started_at) >= ? order by at desc limit ?`);
      let stmt;
      try { stmt = query("(source = 'cli' or created_source = 'cli')"); } catch { stmt = query("source = 'cli'"); }
      const rows = stmt.all(sinceMs / 1000, limit);
      for (const r of rows) out.push({ sid: r.id, dbFile: f, at: r.at * 1000 });
    } catch { /* schema drift */ }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit);
}

export function scan(now, procs) {
  if (!DatabaseSync) return [];
  const all = procs.filter((p) => isHermes(p.argv));
  // Tool subprocesses Hermes spawns can look like Hermes too; only keep the outermost one.
  const pids = new Set(all.map((p) => p.pid));
  const byPid = new Map(procs.map((p) => [p.pid, p]));
  const nested = (p) => {
    let cur = byPid.get(p.ppid);
    for (let i = 0; cur && i < 8; i++) {
      if (pids.has(cur.pid)) return true;
      cur = byPid.get(cur.ppid);
    }
    return false;
  };
  const live = all.filter((p) => !nested(p)).sort((a, b) => b.startedAt - a.startedAt);
  const seen = new Set();
  if (live.length) {
    const active = readActive();
    const claimed = new Set();
    for (const p of live) {
      const args = parseArgs(hermesArgs(p.argv) || []);
      const ent = active.find((e) => Number(e?.pid ?? e?.process_id) === p.pid);
      const entSid = ent && (ent.metadata?.live_session_id || ent.session_id || ent.sessionId || ent.id);
      // Search the database this process works in first: its lease's home, else its profile's home.
      const own = path.join(ent?.home || homeOf(p.pid, args), 'state.db');
      const files = fs.existsSync(own) ? [own, ...dbFiles().filter((f) => f !== own)] : dbFiles();
      seen.add(p.pid);
      let tr = trackers.get(p.pid);
      if (!tr || tr.startedAt !== p.startedAt) { tr = new HermesTracker(p); trackers.set(p.pid, tr); }
      const cwd = cwdOf(p.pid);
      let best = null; // { id, started_at, dbFile }
      const where = (sql, id) => {
        for (const f of files) {
          const c = db(f);
          try { if (c?.prepare(sql).get(id)) return { id, started_at: 0, dbFile: f }; } catch { /* incompatible schema */ }
        }
        return null;
      };
      // 1. The session its lease names. Hermes 0.22 leases carry an id of their own ("20261108_175356_9a0c06") that
      //    no database has, so when it isn't found, fall through to the other ways instead of giving up.
      if (entSid) best = where('select 1 from sessions where id = ?', entSid);
      // 2. `chat --resume <id>` reopens an old row, which keeps its original started_at: bind to it while it's open.
      if (!best && args.resume && !claimed.has(args.resume)) best = where('select 1 from sessions where id = ? and ended_at is null', args.resume);
      // 3. The newest still-open session that began after this process started (it may have /new'd since).
      if (!best) {
        for (const f of files) {
          const c = db(f);
          if (!c) continue;
          try {
            const rows = c.prepare(`select id, cwd, started_at from sessions where ended_at is null and started_at >= ?
              order by started_at desc limit 10`).all(p.startedAt / 1000 - 30);
            const pick = rows.find((r) => !claimed.has(r.id) && r.cwd === cwd) || rows.find((r) => !claimed.has(r.id));
            if (pick && (!best || pick.started_at > best.started_at)) best = { ...pick, dbFile: f };
          } catch { /* incompatible schema */ }
        }
      }
      if (best) {
        claimed.add(best.id);
        tr.rebind(best.id, best.dbFile);
      }
      tr.poll();
    }
  }
  for (const pid of trackers.keys()) if (!seen.has(pid)) trackers.delete(pid);
  return [...trackers.values()];
}
