// opencode adapter. opencode 2.x keeps everything in one SQLite database, written by its background service
// (`opencode serve --service`); each `opencode` TUI is a client of that service:
//   ~/.local/share/opencode/opencode.db
//   session_v2(id, parent_id, directory, title, model, agent, tokens_*, time_created, time_updated,
//              time_busy, time_idle, idle_outcome, time_archived, ...)
//   session_message(id, session_id, type, seq, time_created, time_updated, data)  type: user | assistant | idle | system | synthetic
//   session_part(message_id, session_id, ordinal, type, call_id, time_updated, data)
// An assistant's blocks (text, reasoning, tool) are its parts, one row each, updated in place as they stream; sessions
// migrated from 1.x keep them inline in the message's data.content instead. A tool block is
//   { type: 'tool', id, name, state: { status: streaming|pending|running|completed|error, input, content, error } }
//   (streaming rows carry no input yet and are ignored until the arguments land).
// Live TUI processes are found in /proc and matched to the session they're on (the optional malkuth TUI plugin's
// report if installed, else by -s, or by folder and time).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { HOME, which, trunc, stripReminders, toolCategory, toolSummary, toolActivity, idleActivity, editedFiles } from './util.js';
import { Feed } from './feed.js';
import { cwdOf, ttyName } from './proc.js';
import { branch as gitBranch, repoRoot } from './git.js';

let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch { /* Node without sqlite: opencode support disabled */ }

const DATA = process.env.XDG_DATA_HOME ? path.join(process.env.XDG_DATA_HOME, 'opencode') : path.join(HOME, '.local/share/opencode');
export const DB_FILE = path.join(DATA, 'opencode.db');
const QUIET_MS = 15 * 60e3;
// A TUI started with --prompt sends it within a second or two; one still unsent after this is stuck (most often on a
// model opencode no longer offers: the TUI keeps the prompt and says nothing anywhere malkuth can read).
const PROMPT_GRACE_MS = 20e3;
const OFFERED_TTL_MS = 60e3;
// Options that take a value, so the value isn't mistaken for the directory or a subcommand.
const VALUE_OPTS = new Set(['-s', '--session', '--prompt', '--server', '--log-level', '-m', '--model', '--agent',
  '--replay-limit', '--port', '--hostname']);
// Subcommands that run the agent interactively; every other one (serve, run, session, auth, …) is tooling.
const INTERACTIVE = new Set(['mini']);
const SUBCOMMANDS = new Set(['upgrade', 'update', 'uninstall', 'acp', 'api', 'debug', 'auth', 'mcp', 'plugin', 'models',
  'stats', 'mini', 'run', 'session', 'service', 'reload', 'machine', 'pair', 'serve', 'web', 'export', 'import',
  'github', 'agent', 'tui', 'attach']);

const trackers = new Map(); // pid -> OpencodeTracker
let conn = null;

function db() {
  if (!DatabaseSync) return null;
  if (conn) return conn;
  if (!fs.existsSync(DB_FILE)) return null;
  try {
    conn = new DatabaseSync(DB_FILE, { readOnly: true });
    return conn;
  } catch {
    return null;
  }
}

/** Whether the database has opencode 2's tables (an older opencode, or one not run since its upgrade, has none). */
let v2 = null;
function hasV2(c) {
  if (v2 === true) return true;
  try { v2 = !!c.prepare("select 1 from sqlite_master where type = 'table' and name = 'session_v2'").get(); } catch { v2 = false; }
  return v2;
}

/** The user-facing args of an opencode process, or null if it isn't one. opencode 2.x ships its binary as
 *  `opencode.exe` (npm's @opencode/cli, however it was installed — mise's shim execs it under that name). */
function opencodeArgs(argv) {
  const idx = argv.findIndex((a, i) => i < 3 && /^opencode(-ai)?(\.exe)?$/.test(path.basename(a || '')));
  return idx >= 0 ? argv.slice(idx + 1) : null;
}

/** The subcommand, directory, session, --continue and whether there's a --prompt in an opencode command line (the args after the binary). */
export function parseArgs(rest) {
  const out = { sub: null, dir: null, session: null, cont: false, prompt: false };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    const flag = eq > 0 ? a.slice(0, eq) : a;
    if (VALUE_OPTS.has(flag)) {
      const v = eq > 0 ? a.slice(eq + 1) : rest[++i];
      if ((flag === '-s' || flag === '--session') && !out.session) out.session = v || null;
      if (flag === '--prompt' && v) out.prompt = true;
      continue;
    }
    if (flag === '-c' || flag === '--continue') { out.cont = true; continue; }
    if (a.startsWith('-')) continue;
    if (!out.sub && !out.dir && SUBCOMMANDS.has(a)) out.sub = a;
    else if (!out.dir && (!out.sub || INTERACTIVE.has(out.sub))) out.dir = a;
  }
  return out;
}

/** An agent is the TUI (`opencode [dir]`) or `opencode mini`; serve, run and the rest are tooling. */
export function isOpencode(argv) {
  const rest = opencodeArgs(argv);
  if (!rest) return false;
  const { sub } = parseArgs(rest);
  return !sub || INTERACTIVE.has(sub);
}

const parseJson = (s) => {
  try { return JSON.parse(s); } catch { return null; }
};

/** "provider/model" from a session's or message's model ({ id, providerID, variant? } or { modelID, providerID }). */
function modelOf(m) {
  const j = typeof m === 'string' ? parseJson(m) : m;
  if (!j) return { model: null, provider: null, variant: null };
  return { model: j.id || j.modelID || null, provider: j.providerID || null, variant: j.variant || null };
}

// ---------- what the models cost ----------
// opencode's model catalog (models.dev, cached in its kv table as a gzipped JSON blob) has each model's list
// prices per million tokens, tiers and all. When opencode records a session's cost (metered providers) that's
// what we show; for flat-rate/free ones (opencode-go, opencode) it records 0, so the session's tokens are priced
// at those list prices, which is also how Go counts usage against its allowance.

let priceTable = null; // Map("provider/model" -> cost entries); reloaded when the catalog changes
let priceTableAt = 0;
let priceStamp = null; // the catalog version the table was built from
let priceGen = 0; // bumps when the table changes, so cached session costs re-price
const PRICE_TTL_MS = 10 * 60e3;
const sessionCostCache = new Map(); // session id -> { sig, result: { cost, estimated } | null }

/** Load the model prices from opencode's cached catalog. Empty when there is no catalog (an older opencode). */
function prices(c) {
  if (priceTable && Date.now() - priceTableAt < PRICE_TTL_MS) return priceTable;
  priceTableAt = Date.now();
  try {
    const rows = c.prepare("select value from kv where key like 'models-dev:%:catalog'").all();
    let cat = null;
    for (const r of rows) {
      const j = parseJson(r.value);
      if (j && (!cat || (j.updatedAt || 0) > (cat.updatedAt || 0))) cat = j;
    }
    if (!cat?.base) {
      if (!priceTable) { priceTable = new Map(); priceGen++; }
      return priceTable;
    }
    const stamp = `${cat.updatedAt || 0}|${cat.digest || ''}`;
    if (priceTable && stamp === priceStamp) return priceTable;
    const table = new Map();
    const providers = JSON.parse(gunzipSync(Buffer.from(cat.base, 'base64')).toString('utf8'));
    for (const p of Array.isArray(providers) ? providers : []) {
      const pid = p?.info?.id;
      if (!pid) continue;
      for (const m of p.models || []) {
        const mid = m?.id || m?.modelID;
        if (!mid || !Array.isArray(m.cost) || !m.cost.length) continue;
        table.set(`${pid}/${mid}`, m.cost);
      }
    }
    priceTable = table;
    priceStamp = stamp;
    priceGen++;
  } catch { /* no catalog yet, or another shape */ }
  if (!priceTable) { priceTable = new Map(); priceGen++; }
  return priceTable;
}

/** What a model's tokens cost at its list prices, in dollars. `cost` is the catalog model's cost entries (one per tier). */
export function costOfTokens(cost, tokens) {
  if (!Array.isArray(cost) || !cost.length || !tokens) return 0;
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const input = num(tokens.input), output = num(tokens.output), reasoning = num(tokens.reasoning);
  const cacheRead = num(tokens.cache?.read), cacheWrite = num(tokens.cache?.write);
  const ctx = input + cacheRead + cacheWrite;
  const tier = cost
    .filter((c) => c?.tier?.type === 'context' && typeof c.tier.size === 'number' && ctx > c.tier.size)
    .sort((a, b) => (b.tier.size || 0) - (a.tier.size || 0))[0] || cost.find((c) => !c?.tier);
  if (!tier) return 0;
  return (input * num(tier.input) + (output + reasoning) * num(tier.output)
    + cacheRead * num(tier.cache?.read) + cacheWrite * num(tier.cache?.write)) / 1e6;
}

/**
 * What opencode has spent on a session, or what its tokens add up to at list prices: { cost, estimated } or null.
 * Recorded message costs win; messages opencode recorded as 0 (a flat-rate or free model) are priced from the
 * catalog, so a Go session — or a metered one switched to Go — shows what it counts against the allowance.
 */
export function sessionCost(c, sid, row) {
  if (!c || !sid) return null;
  const table = prices(c);
  const sig = [priceGen, row ? [row.cost, row.tokens_input, row.tokens_output, row.tokens_reasoning, row.tokens_cache_read, row.tokens_cache_write]
    .map((x) => x ?? '').join('|') : ''].join('::');
  const hit = row && sessionCostCache.get(sid);
  if (hit && hit.sig === sig) return hit.result;
  let result = null;
  try {
    let total = 0, priced = false, estimated = false;
    const msgs = c.prepare("select data from session_message where session_id = ? and type = 'assistant'").all(sid);
    for (const m of msgs) {
      const data = parseJson(m.data) || {};
      if (data.cost > 0) { total += data.cost; priced = true; continue; }
      const { model, provider } = modelOf(data.model);
      const price = provider && model ? table.get(`${provider}/${model}`) : null;
      const tk = data.tokens;
      if (!price || !tk) continue;
      total += costOfTokens(price, tk);
      priced = true;
      if (tk.input || tk.output || tk.reasoning || tk.cache?.read || tk.cache?.write) estimated = true;
    }
    if (!estimated && row?.cost > 0) result = { cost: row.cost, estimated: false };
    else if (priced) result = { cost: total, estimated };
  } catch { result = null; }
  if (row) sessionCostCache.set(sid, { sig, result });
  return result;
}

/** All opencode sessions' cost by project folder (dollars), for the lot cards and tooltips. `lotOf` maps a folder to its lot. */
export function costsByDirectory(lotOf = (d) => d) {
  const c = db();
  if (!c || !hasV2(c)) return {};
  const out = {};
  try {
    const rows = c.prepare(`select id, directory, cost, tokens_input, tokens_output, tokens_reasoning,
      tokens_cache_read, tokens_cache_write from session_v2 where directory is not null and directory != ''`).all();
    for (const row of rows) {
      const r = sessionCost(c, row.id, row);
      if (!r || !(r.cost > 0)) continue;
      const k = lotOf(row.directory) || row.directory;
      out[k] = (out[k] || 0) + r.cost;
    }
  } catch { /* older schema */ }
  return out;
}

/** `provider/model`, with `#variant` unless it's the default one. */
const modelName = ({ provider, model, variant }) => `${provider}/${model}${variant && variant !== 'default' ? `#${variant}` : ''}`;

/**
 * Whether a service's model list (modelNames' form) offers this model: its provider/model, and its variant when one
 * other than the default is named (the list never carries `#default`; opencode records that variant itself).
 */
export function offers(list, providerID, modelID, variant = null) {
  const base = `${providerID}/${modelID}`;
  return list.includes(base) && (!variant || variant === 'default' || list.includes(`${base}#${variant}`));
}

const textOfResult = (st) => {
  if (st?.error) return typeof st.error === 'string' ? st.error : st.error.message || JSON.stringify(st.error);
  const c = st?.content ?? st?.output;
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((x) => (typeof x === 'string' ? x : x?.text || '')).filter(Boolean).join('\n');
  return '';
};

const fresh = () => ({
  lastRole: null, finish: null, error: null, errorClearedAt: null, lastPrompt: null, lastText: null, lastT: 0, ctx: 0,
  open: new Map(), // call id -> tool, while it runs
  seen: new Set(), // call ids already in the feed
  settled: new Set(), // text/reasoning blocks already in the feed (message id + ordinal)
  msgs: new Map(), // assistant message id -> { data, parts: Map(ordinal -> block) }, while it's being written
});

export class OpencodeTracker {
  constructor(proc) {
    this.pid = proc.pid;
    this.startedAt = proc.startedAt;
    this.sid = null;
    this.cursor = 0; // time_updated of the newest row read
    this.feed = new Feed();
    this.d = fresh();
    this.row = null;
    this.prevState = null;
    this.stateSince = null;
    this.subagents = [];
    this.backgroundJobs = [];
    this.branchCache = { cwd: null, branch: null, at: 0 };
    this.aloneSince = null; // (see scan)
    this.prompted = false; // started with --prompt (scan sets it from the command line)
    this.promptLanded = false; // a turn since it started, on any session it's been on: its --prompt went in
  }

  rebind(sid, force = false) {
    if (sid === this.sid && !force) return;
    this.sid = sid;
    this.cursor = 0;
    this.feed = new Feed();
    this.d = fresh();
    this.row = null;
    this.prevState = null;
    this.subagents = [];
    this.backgroundJobs = [];
    this.branchCache = { cwd: null, branch: null, at: 0 };
  }

  push(ev) { this.feed.push(ev); }

  /** A user or assistant message from `t`: one since this TUI started means its --prompt went in. */
  turnAt(t) {
    if (!this.promptLanded && t && t >= this.startedAt - 5000) this.promptLanded = true;
  }

  poll() {
    const c = db();
    if (!c || !this.sid || !hasV2(c)) return;
    try {
      this.row = c.prepare(`select id, title, directory, model, agent, time_created, time_updated, time_busy, time_idle,
        idle_outcome, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, cost
        from session_v2 where id = ?`).get(this.sid) || this.row;
      // Rows are updated in place as they stream, so read by time_updated (>=: several can share a millisecond).
      const msgs = this.cursor === 0
        ? c.prepare(`select * from (select id, type, seq, time_created, time_updated, data from session_message
            where session_id = ? order by seq desc limit ?) order by seq`).all(this.sid, this.firstRows || 300)
        : c.prepare(`select id, type, seq, time_created, time_updated, data from session_message
            where session_id = ? and time_updated >= ? order by seq`).all(this.sid, this.cursor);
      const parts = this.cursor === 0
        ? (msgs.length ? c.prepare(`select message_id, ordinal, time_updated, data from session_part
            where session_id = ? and message_id >= ? order by message_id, ordinal`).all(this.sid, msgs[0].id) : [])
        : c.prepare(`select message_id, ordinal, time_updated, data from session_part
            where session_id = ? and time_updated >= ? order by message_id, ordinal`).all(this.sid, this.cursor);
      const byMsg = new Map();
      for (const p of parts) {
        if (!byMsg.has(p.message_id)) byMsg.set(p.message_id, []);
        byMsg.get(p.message_id).push(p);
        if (p.time_updated > this.cursor) this.cursor = p.time_updated;
      }
      for (const m of msgs) {
        if (m.time_updated > this.cursor) this.cursor = m.time_updated;
        try { this.ingest(m, byMsg.get(m.id) || []); } catch { /* skip an odd row */ }
        byMsg.delete(m.id);
      }
      // parts of a message whose own row didn't change (a tool finishing mid-turn)
      for (const [id, ps] of byMsg) {
        const m = this.d.msgs.get(id);
        if (m) this.assistant(id, m.data, ps, m.t);
        else for (const p of ps) {
          // the message header is gone (or never loaded): a late tool part still counts
          const b = parseJson(p.data);
          if (b?.type === 'tool') this.tool(b, b.time?.created || p.time_created, id);
        }
      }
      this.subagents = this.children(c);
      this.backgroundJobs = this.fetchBackgroundJobs(c);
    } catch {
      // schema drift or a locked db: keep the last good state
    }
  }

  ingest(m, parts) {
    const d = this.d;
    const data = parseJson(m.data) || {};
    const t = data.time?.created || m.time_created || null;
    if (t && t > d.lastT) d.lastT = t;
    switch (m.type) {
      case 'user': {
        this.turnAt(t);
        if (d.settled.has(m.id)) return;
        d.settled.add(m.id);
        const txt = stripReminders(data.text || '');
        if (txt) { this.push({ kind: 'user', t, text: trunc(txt, 4000), msg: m.id }); d.lastPrompt = trunc(txt, 300); }
        d.lastRole = 'user';
        d.finish = null;
        d.error = null;
        return;
      }
      case 'assistant':
        this.assistant(m.id, data, parts, t);
        return;
      case 'idle':
        if (data.outcome === 'failed' && data.error) { d.error = data.error.message || 'failed'; d.errorClearedAt = null; }
        else if (data.outcome === 'succeeded') { d.error = null; d.errorClearedAt = t; }
        return;
      case 'model-switched': {
        d.error = null;
        d.errorClearedAt = t;
        const to = modelOf(data.model);
        if (to.model && !d.settled.has(m.id)) {
          d.settled.add(m.id);
          const from = modelOf(data.previous);
          this.push({ kind: 'system', t, text: `Model → ${modelName(to)}${from.model ? ` (was ${modelName(from)})` : ''}`, msg: m.id });
        }
        return;
      }
      default: // system notes and the "Called the X tool" context opencode injects: not the conversation
    }
  }

  /** An assistant message: its blocks as they are now (its parts, else its inline content), each fed in once. */
  assistant(id, data, parts, t) {
    const d = this.d;
    let m = d.msgs.get(id);
    if (!m) { m = { data, parts: new Map(), t }; d.msgs.set(id, m); }
    m.data = data;
    if (parts.length) for (const p of parts) m.parts.set(p.ordinal, parseJson(p.data));
    else if (!m.parts.size) (data.content || []).forEach((b, i) => m.parts.set(i, b));
    const done = !!data.time?.completed || !!data.finish;
    this.turnAt(t);
    const blocks = [...m.parts.entries()].sort((a, b) => a[0] - b[0]);
    blocks.forEach(([ord, b], i) => {
      if (!b) return;
      const last = i === blocks.length - 1;
      const key = `${id}:${ord}`;
      if (b.type === 'text' || b.type === 'reasoning') {
        // a block still streaming is fed in once it's done: the message finished, or a later block began
        if ((last && !done) || d.settled.has(key) || !b.text?.trim()) return;
        d.settled.add(key);
        if (b.type === 'reasoning') this.push({ kind: 'thinking', t, text: trunc(b.text, 3000), msg: id });
        else { this.push({ kind: 'assistant', t, text: trunc(b.text, 6000), msg: id }); d.lastText = b.text; }
      } else if (b.type === 'tool') this.tool(b, t, id);
    });
    d.lastRole = 'assistant';
    d.finish = data.finish || null;
    const tk = data.tokens;
    if (tk) {
      const c = (tk.input || 0) + (tk.cache?.read || 0) + (tk.cache?.write || 0);
      if (c > 0) d.ctx = c; // the context this step was sent with (session_v2's totals are cumulative, not context)
    }
    if (data.finish === 'error' || data.error) d.error = data.error?.message || 'error';
    else { d.error = null; if (t) d.errorClearedAt = t; }
    if (done) {
      // keep the last few messages: a tool part can still change after the message row is done, and its
      // update arrives without the row (the byMsg path in poll) — dropping the header would drop the part
      d.msgs.delete(id);
      d.msgs.set(id, m);
      while (d.msgs.size > 50) d.msgs.delete(d.msgs.keys().next().value);
    }
  }

  tool(b, t, msg) {
    const d = this.d;
    const st = b.state || {};
    // while the arguments are still streaming the input is empty or partial: wait until they land, or the
    // feed (and Watch, reading edited files from it) would lock in a blank summary for this call
    if (st.status === 'streaming') return;
    const id = b.id;
    const input = st.input || {};
    const on = msg ? { msg } : {};
    if (!d.seen.has(id)) {
      d.seen.add(id);
      const s = toolSummary(b.name, input);
      const tool = { id, name: b.name || 'tool', cat: toolCategory(b.name), summary: s.summary, intent: s.intent, t: st.time?.start || b.time?.created || t };
      this.push({ kind: 'tool', t: tool.t, ...tool, ...on, files: editedFiles(b.name, input) });
      d.open.set(id, tool);
    }
    if ((st.status === 'completed' || st.status === 'error') && d.open.has(id)) {
      d.open.delete(id);
      const at = st.time?.end || b.time?.completed || t;
      if (at && at > d.lastT) d.lastT = at;
      this.push({ kind: 'result', t: at, ref: id, ...on, text: trunc(textOfResult(st), 2000), isError: st.status === 'error' });
    }
  }

  /** Subagents: child sessions (the task tool's) still working. */
  children(c) {
    try {
      return c.prepare(`select id, title, agent, time_updated from session_v2 where parent_id = ? and time_busy is not null
        and (time_idle is null or time_busy > time_idle) and time_updated > ?`).all(this.sid, Date.now() - 10 * 60e3)
        .map((r) => ({ id: r.id, description: trunc(r.title || r.agent || 'subagent', 100), type: r.agent || null, lastActivityAt: r.time_updated }));
    } catch {
      return [];
    }
  }

  /** Background shell jobs still running (OpenCode's `job` table), as ClaudeTracker's background list. */
  fetchBackgroundJobs(c) {
    try {
      return c.prepare(`select id, title, time_created from job where session_id = ? and kind = 'shell'
        and status = 'running' order by time_created`).all(this.sid)
        .map((r) => ({ id: r.id, description: trunc(r.title || 'background shell', 100), since: r.time_created || null }));
    } catch {
      return [];
    }
  }

  /** session_v2's last idle outcome was a failure malkuth hasn't since seen cleared (recovery, a model switch). */
  failedIdle(row) {
    if (row?.idle_outcome !== 'failed') return false;
    const cleared = this.d.errorClearedAt;
    return !(cleared && row.time_idle && row.time_idle <= cleared);
  }

  /** The cwd's git branch, refreshed in the background at most every 30s (snapshot is sync, every scan). */
  branchNow(cwd) {
    const c = this.branchCache;
    const now = Date.now();
    if (cwd && (c.cwd !== cwd || now - c.at > 30e3)) {
      c.cwd = cwd;
      c.at = now; // stamped first: a slow git call shouldn't re-fire on the next snapshot
      const root = repoRoot(cwd);
      if (root) gitBranch(root).then((b) => { if (this.branchCache.cwd === cwd) this.branchCache.branch = b; }).catch(() => {});
      else c.branch = null;
    }
    return c.cwd === cwd ? c.branch : null;
  }

  busy() {
    const r = this.row;
    return !!(r?.time_busy && (!r.time_idle || r.time_busy > r.time_idle));
  }

  /**
   * Started with --prompt, and still nothing has gone in a while after: no turn on the session it opened (the one
   * malkuth made for it with -s, or one it made or continued as it started; a session /new'd since is left alone).
   */
  promptStuck(now) {
    if (!this.prompted || this.promptLanded || this.busy() || now - this.startedAt < PROMPT_GRACE_MS) return false;
    return !this.sid || !(this.row?.time_created > this.startedAt + PROMPT_GRACE_MS);
  }

  /** Why a --prompt hasn't gone in, as the agent's activity: its session's model, if the service no longer offers it. */
  stuckActivity(cwd, now) {
    const m = modelOf(this.row?.model);
    const list = m.model && m.provider && cwd ? offeredIn(cwd, now) : null;
    if (list?.length && !offers(list, m.provider, m.model, m.variant)) {
      return `opencode doesn't offer ${modelName(m)}: pick another model in its terminal`;
    }
    return 'Its first prompt hasn\'t gone in: see its terminal';
  }

  snapshot(now) {
    const d = this.d;
    const row = this.row || {};
    const open = [...d.open.values()];
    const tool = open.length ? open[open.length - 1] : null;
    const busy = this.busy();
    const quiet = now - Math.max(d.lastT || 0, row.time_updated || 0);
    let state;
    let activity;
    let question = null;
    const cwd = row.directory || cwdOf(this.pid) || '';
    if (this.promptStuck(now)) { state = 'blocked'; activity = this.stuckActivity(cwd, now); }
    else if (!this.sid) { state = 'idle'; activity = 'Ready for a task'; }
    else if (tool && tool.name === 'question') { state = 'blocked'; activity = `Asking: ${tool.summary || 'a question'}`; question = tool.summary || null; }
    else if (tool && busy) { state = 'tool'; activity = toolActivity(tool); }
    else if (busy) {
      if (quiet > QUIET_MS) { state = 'idle'; activity = 'Quiet for a while'; }
      else { state = 'thinking'; activity = 'Thinking…'; }
    } else if (d.error || this.failedIdle(row)) { state = 'error'; activity = `Error: ${trunc(d.error || 'failed', 120)}`; }
    else if (d.lastRole === 'assistant') { state = 'idle'; ({ activity, question } = idleActivity(d.lastText)); }
    else { state = 'idle'; activity = 'Ready for a task'; }

    if (state !== this.prevState) {
      this.stateSince = this.prevState === null ? (d.lastT || this.startedAt) : now;
      this.prevState = state;
    }
    const { model, provider } = modelOf(row.model);
    const title = row.title && !/^New session - \d{4}-/.test(row.title) ? row.title : null;
    const cs = sessionCost(db(), this.sid, row);
    return {
      id: `opencode:${this.pid}`,
      harness: 'opencode',
      pid: this.pid,
      name: title ? trunc(title, 60) : path.basename(cwd) || 'opencode',
      title,
      cwd,
      project: path.basename(cwd) || cwd,
      branch: this.branchNow(cwd),
      model,
      provider,
      profile: null,
      kind: row.agent || null,
      state,
      busy,
      activity,
      question,
      tool: tool ? { name: tool.name, cat: tool.cat, summary: tool.summary, intent: tool.intent, since: tool.t } : null,
      stateSince: this.stateSince,
      startedAt: this.startedAt,
      lastActivityAt: d.lastT || null,
      contextTokens: d.ctx || null,
      tokens: row.tokens_input != null ? { input: row.tokens_input, output: row.tokens_output, cacheRead: row.tokens_cache_read } : null,
      tokensUsed: row.tokens_input != null ? row.tokens_input + (row.tokens_output || 0) + (row.tokens_cache_write || 0) || null : null, // (as Claude's: cache reads left out)
      cost: cs?.cost ?? null,
      costEstimated: cs?.estimated ?? false,
      subagents: this.subagents,
      background: this.backgroundJobs,
      tty: ttyName(this.pid),
      lastPrompt: d.lastPrompt,
      sessionId: this.sid,
      epoch: this.feed.epoch,
    };
  }

  summary() {
    const d = this.d;
    const row = this.row || {};
    const tool = [...d.open.values()].pop() || null;
    let outcome;
    if (tool) outcome = 'mid-task';
    else if (d.error || this.failedIdle(row)) outcome = 'error';
    else if (d.lastRole === 'assistant') outcome = d.finish === 'tool-calls' ? 'mid-task' : 'finished';
    else outcome = d.lastRole ? 'mid-task' : 'empty';
    const { model, provider } = modelOf(row.model);
    const title = row.title && !/^New session - \d{4}-/.test(row.title) ? row.title : null;
    const cs = sessionCost(db(), this.sid, row);
    return {
      harness: 'opencode',
      sessionId: this.sid,
      cwd: row.directory || null,
      title,
      model,
      provider,
      profile: null,
      branch: this.branchCache.cwd === row.directory ? this.branchCache.branch : null,
      lastPrompt: d.lastPrompt,
      lastText: d.lastText,
      tool,
      error: d.error,
      outcome,
      tokensUsed: row.tokens_input != null ? row.tokens_input + (row.tokens_output || 0) + (row.tokens_cache_write || 0) || null : null,
      cost: cs?.cost ?? null,
      costEstimated: cs?.estimated ?? false,
      lastActivityAt: d.lastT || row.time_updated || null,
    };
  }
}

/** Read a session no live process owns (for review, history and resume). */
export function openSession(sid, { feed, firstRows } = {}) {
  const c = db();
  if (!c || !hasV2(c)) return null;
  try { if (!c.prepare('select 1 from session_v2 where id = ?').get(sid)) return null; } catch { return null; }
  const tr = new OpencodeTracker({ pid: 0, startedAt: 0 });
  tr.rebind(sid);
  if (feed) tr.feed = feed;
  if (firstRows) tr.firstRows = firstRows;
  tr.poll();
  return tr;
}

/** Top-level sessions active since `sinceMs`, newest first. */
export function recentSessions(sinceMs, limit = 30) {
  const c = db();
  if (!c || !hasV2(c)) return [];
  try {
    return c.prepare(`select id, time_updated as at from session_v2 where parent_id is null and time_archived is null
      and time_updated >= ? order by time_updated desc limit ?`).all(sinceMs, limit).map((r) => ({ sid: r.id, at: r.at }));
  } catch {
    return [];
  }
}

/** Where the optional malkuth TUI plugin (tools/opencode-malkuth/) reports each TUI's active session. */
export const PLUGIN_STATE_DIR = path.join(process.env.XDG_STATE_HOME || path.join(HOME, '.local/state'), 'malkuth', 'opencode-sessions');
const PLUGIN_FRESH_MS = 15e3; // the plugin heartbeats every couple of seconds; older than this is not trusted

/**
 * The session the malkuth TUI plugin reports for `pid`, or null. Trusted only when the file is fresh and, when
 * both sides recorded start ticks, they match (a reused pid from a dead TUI must not bind a new one).
 */
export function pluginSession(pid, startTicks, dir = PLUGIN_STATE_DIR, now = Date.now()) {
  try {
    const f = path.join(dir, `${pid}.json`);
    if (now - fs.statSync(f).mtimeMs > PLUGIN_FRESH_MS) return null;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!j || j.pid !== pid || typeof j.sessionID !== 'string' || !j.sessionID) return null;
    if (typeof j.t === 'number' && now - j.t > PLUGIN_FRESH_MS) return null;
    if (startTicks != null && j.startTicks != null && String(j.startTicks) !== String(startTicks)) return null;
    return j.sessionID;
  } catch { return null; }
}

/**
 * The plugin report for a TUI process, looking through its opencode descendants: an npm install's node shim is
 * the outermost process scan() keeps, but the plugin runs (and names its file) in the real binary it spawned.
 */
export function pluginSidForProc(p, candidates, dir = PLUGIN_STATE_DIR, now = Date.now()) {
  const children = new Map();
  for (const c of candidates || []) {
    if (!children.has(c.ppid)) children.set(c.ppid, []);
    children.get(c.ppid).push(c);
  }
  const seen = new Set();
  const queue = [p];
  while (queue.length) {
    const cur = queue.shift();
    if (!cur || seen.has(cur.pid)) continue;
    seen.add(cur.pid);
    const sid = pluginSession(cur.pid, cur.startTicks, dir, now);
    if (sid) return sid;
    for (const ch of children.get(cur.pid) || []) queue.push(ch);
  }
  return null;
}

const within = (dir, root) => dir === root || dir.startsWith(`${root}/`);

export function scan(now, procs) {
  if (!DatabaseSync) return [];
  const all = procs.filter((p) => isOpencode(p.argv));
  // An npm install runs a node shim that execs the real binary as its child: keep only the outermost.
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
  const c = live.length ? db() : null;
  if (c && hasV2(c)) {
    const claimed = new Set();
    const folderOf = (p, args) => {
      const procCwd = cwdOf(p.pid) || '';
      return args.dir ? path.resolve(procCwd || '/', args.dir.replace(/^~(?=\/|$)/, HOME)) : procCwd;
    };
    const procs2 = live.map((p) => {
      const args = parseArgs(opencodeArgs(p.argv) || []);
      return { p, args, cwd: folderOf(p, args), pluginSid: pluginSidForProc(p, all) };
    });
    // Without a plugin report nothing records which TUI is on which session, so where several share a folder,
    // a session made there can't be told apart: there each keeps the one it took first instead of following a /new.
    const sharing = (cwd) => procs2.filter((x) => within(x.cwd, cwd) || within(cwd, x.cwd)).length > 1;
    // plugin-bound ones first (their report is exact), then bound ones (they keep theirs before an unbound
    // one looks); then the oldest first
    const bound = (x) => (trackers.get(x.p.pid)?.startedAt === x.p.startedAt && trackers.get(x.p.pid)?.sid ? 1 : 0);
    procs2.sort((a, b) => (b.pluginSid ? 1 : 0) - (a.pluginSid ? 1 : 0) || bound(b) - bound(a) || a.p.startedAt - b.p.startedAt);
    for (const { p, args, cwd, pluginSid } of procs2) {
      seen.add(p.pid);
      let tr = trackers.get(p.pid);
      if (!tr || tr.startedAt !== p.startedAt) { tr = new OpencodeTracker(p); trackers.set(p.pid, tr); }
      tr.prompted = args.prompt;
      // since when it's been the only TUI in its folder: only a session made since then can be its /new
      if (sharing(cwd)) tr.aloneSince = null;
      else tr.aloneSince ??= tr.sid ? now : p.startedAt - 5000;
      let sid = null;
      try {
        const get = (id) => c.prepare('select id, time_created from session_v2 where id = ?').get(id);
        const mine = tr.sid ? get(tr.sid) : null;
        // A session made in its folder since it started (its first prompt, or a /new since), newest first.
        const made = c.prepare(`select id, directory, time_created from session_v2 where parent_id is null
          and time_created >= ? order by time_created desc limit 40`).all(p.startedAt - 5000)
          .filter((r) => !claimed.has(r.id) && within(r.directory, cwd));
        if (pluginSid && !claimed.has(pluginSid) && get(pluginSid)) {
          sid = pluginSid; // the TUI plugin's own word: exact, and follows /new and switches anywhere
        } else if (mine && !claimed.has(mine.id)) {
          // keep it, unless it's /new'd: a session made after it (when it's the only TUI in its folder)
          sid = (tr.aloneSince != null
            && made.find((r) => r.time_created > mine.time_created && r.time_created >= tr.aloneSince)?.id) || mine.id;
        } else if (args.session && get(args.session) && !claimed.has(args.session)) {
          sid = args.session; // -s <id>
        } else if (made.length) {
          // alone in its folder: the newest (it may have /new'd). Sharing it: the first made since it started, which
          // an older TUI there would have made before this one started, so each finds its own after a restart.
          sid = (sharing(cwd) ? made[made.length - 1] : made[0]).id;
        } else if (args.cont) {
          // -c: the newest session in its folder from before it started
          sid = c.prepare(`select id, directory from session_v2 where parent_id is null and time_archived is null
            order by time_updated desc limit 40`).all().find((r) => !claimed.has(r.id) && within(r.directory, cwd))?.id || null;
        }
      } catch { /* incompatible schema */ }
      if (sid) {
        claimed.add(sid);
        tr.rebind(sid);
      }
      tr.poll();
    }
  }
  for (const pid of trackers.keys()) if (!seen.has(pid)) trackers.delete(pid);
  return [...trackers.values()];
}

/** Rewritten history can't arrive through the tracker cursor: start every live view of this session afresh. */
export function invalidateSession(sessionId) {
  for (const tr of trackers.values()) if (tr.sid === sessionId) {
    tr.rebind(sessionId, true);
    tr.poll();
  }
}

/** One pending form (opencode's `question` tool arrives as one: title "Questions", one field per question, options with descriptions, `custom` allowing a typed answer) trimmed to what the panel renders. */
export function normalizeForm(form) {
  if (!form?.id || !form?.sessionID || !Array.isArray(form.fields)) return null;
  const fields = form.fields.filter((f) => f && typeof f.key === 'string' && f.key).map((f) => ({
    key: f.key,
    title: typeof f.title === 'string' ? f.title : '',
    description: typeof f.description === 'string' ? f.description : '',
    type: typeof f.type === 'string' ? f.type : 'string',
    multiple: f.type === 'multiselect',
    custom: !!f.custom,
    required: f.required !== false,
    options: (Array.isArray(f.options) ? f.options : []).map((o) => ({
      value: String(o?.value ?? o?.label ?? ''),
      label: String(o?.label ?? o?.value ?? ''),
      description: typeof o?.description === 'string' ? o.description : '',
    })).filter((o) => o.value),
  }));
  return fields.length ? { id: form.id, sessionID: form.sessionID, title: typeof form.title === 'string' ? form.title : '', fields } : null;
}

/** The pending form waiting on a session, if any (forms arrive per location; a location can hold several sessions). */
export function formForSession(forms, sessionID) {
  if (!sessionID) return null;
  for (const f of forms || []) {
    const n = normalizeForm(f);
    if (n && n.sessionID === sessionID) return n;
  }
  return null;
}

/** Validate answers from the panel against a normalized form and shape them for the form reply API (`{ key: value | values }`). Throws a user-readable reason. */
export function buildFormAnswer(form, answers) {
  if (!form) throw new Error('There is no question waiting any more');
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new Error('No answer to send');
  const byKey = new Map(form.fields.map((f) => [f.key, f]));
  for (const k of Object.keys(answers)) if (!byKey.has(k)) throw new Error(`Unknown question: ${k}`);
  const okValue = (field, v) => {
    if (typeof v !== 'string' || !v.trim()) throw new Error(`An answer for ${field.title || field.key} is empty`);
    if (field.options.length && !field.custom && !field.options.some((o) => o.value === v)) throw new Error(`"${v}" is not one of the choices for ${field.title || field.key}`);
    return v;
  };
  const out = {};
  for (const field of form.fields) {
    const v = answers[field.key];
    if (field.multiple) {
      const vals = v == null ? [] : (Array.isArray(v) ? v : [v]);
      const checked = vals.map((x) => okValue(field, x));
      if (field.required && !checked.length) throw new Error(`Pick an answer for ${field.title || field.key}`);
      if (checked.length) out[field.key] = checked;
    } else if (v != null) {
      out[field.key] = okValue(field, v);
    } else if (field.required) {
      throw new Error(`Pick an answer for ${field.title || field.key}`);
    }
  }
  return out;
}

/**
 * The environment for an `opencode api` call. The CLI finds its background service through
 * $XDG_STATE_HOME/opencode/service.json, so when malkuth runs under a state home of its own (a scratch server, a unit
 * with its own state folder) and the service's file is only under the default ~/.local/state, the call goes without
 * XDG_STATE_HOME; otherwise it inherits malkuth's environment, so someone who runs opencode under a custom state home
 * everywhere keeps it. Looked up on every call: the service can start or stop at any time.
 */
export function opencodeEnv(env = process.env, home = os.homedir()) {
  const has = (stateHome) => fs.existsSync(path.join(stateHome, 'opencode', 'service.json'));
  if (!env.XDG_STATE_HOME || has(env.XDG_STATE_HOME) || !has(path.join(home, '.local/state'))) return env;
  const { XDG_STATE_HOME, ...rest } = env;
  return rest;
}

function apiCall(args) {
  return new Promise((resolve, reject) => {
    const bin = which('opencode');
    if (!bin) return reject(new Error('opencode is not on the PATH'));
    execFile(bin, args, { timeout: 8000, maxBuffer: 8 << 20, env: opencodeEnv() }, (err, out, stderr) => {
      if (err) {
        const text = String(out || '');
        let body = null;
        try { body = JSON.parse(text.slice(text.indexOf('{'))) } catch { /* not a JSON error response */ }
        const detail = typeof body?.error === 'string' ? body.error : body?.error?.message || body?.message;
        const status = String(stderr || '').trim().split('\n').find((l) => l.trim()) || '';
        const fallback = String(stderr || out || '').trim();
        const error = new Error(detail || (fallback ? fallback.split('\n').find((l) => l.trim()) : err.message));
        const code = Number(status.match(/^HTTP (\d{3})\b/)?.[1]);
        if (code >= 400 && code < 600) error.code = code;
        else if (/SessionBusyError|Session is busy/i.test(`${text}\n${stderr}`)) error.code = 409;
        return reject(error);
      }
      const i = out.indexOf('{');
      try { resolve(i >= 0 ? JSON.parse(out.slice(i)) : null); } catch { resolve(null); }
    });
  });
}

/** Fork a session through the background service, whole history or up to a message id; returns the new session's id. */
export async function forkSession(sessionId, { before } = {}) {
  if (!sessionId) throw new Error('It has no session to fork');
  const j = await apiCall(['api', 'post', `/api/session/${sessionId}/fork`, '--data', JSON.stringify(before ? { before } : {})]);
  const id = j?.data?.id;
  if (!id) throw new Error('opencode\'s service gave no forked session back');
  return id;
}

/** Stage a reversible boundary: opencode hides the named message and its tail, restoring their files unless asked not to. */
export async function stageRevert(sessionId, { before, files = false } = {}) {
  if (!sessionId) throw new Error('It has no session to roll back');
  if (!before) throw new Error('Choose a message to roll back before');
  const j = await apiCall(['api', 'post', `/api/session/${sessionId}/revert/stage`, '--data', JSON.stringify({ messageID: before, files })]);
  if (j?.data?.messageID !== before) {
    // The stage request landed but its answer didn't confirm: clear it so neither history nor files are left half moved.
    await clearRevert(sessionId).catch(() => { /* nothing staged to clear */ });
    throw new Error('opencode\'s service did not stage that rollback');
  }
  return j.data;
}

/** Commit a staged boundary, permanently dropping its message tail from the same session. */
export async function commitRevert(sessionId) {
  await apiCall(['api', 'post', `/api/session/${sessionId}/revert/commit`]);
}

/** Clear a staged boundary, putting back any files its stage restored. */
export async function clearRevert(sessionId) {
  await apiCall(['api', 'delete', `/api/session/${sessionId}/revert`]);
}

/** Stage and commit as one action. If the commit fails, clear the stage so neither history nor files are left half moved. */
export async function rollbackSession(sessionId, { before, files = false } = {}) {
  const staged = await stageRevert(sessionId, { before, files });
  try {
    await commitRevert(sessionId);
    return staged;
  } catch (error) {
    try {
      await clearRevert(sessionId);
    } catch (clearError) {
      const combined = new Error(`${error.message}; also couldn't clear the staged rollback: ${clearError.message}`);
      if (error.code) combined.code = error.code;
      throw combined;
    }
    throw error;
  }
}

/** An `opencode api` path asked about the folder `dir`. Without a location in the query the service answers for its own
 *  (home) folder, missing what a project's own opencode config adds; the folder is encoded so a `&`, `#` or `+` in it
 *  reaches the service intact. (`--param directory=` is no substitute: v2.3.2 ignores it.) */
export const atLocation = (pathname, dir) => `${pathname}?location[directory]=${encodeURIComponent(dir)}`;

let formsCache = new Map(); // cwd -> { at, forms }: the CLI spawn is the slow part, and a 2.5s-old answer is still an answer

/** Every pending form in a location, from opencode's service (the `question` tool's wait states live here, not in the TUI screen). Empty when the service is not answering. */
export async function pendingForms(cwd, { ttlMs = 2500 } = {}) {
  const hit = formsCache.get(cwd);
  if (hit && Date.now() - hit.at < ttlMs) return hit.forms;
  try {
    const j = await apiCall(['api', 'get', atLocation('/api/form', cwd)]);
    const forms = Array.isArray(j?.data) ? j.data : [];
    formsCache.set(cwd, { at: Date.now(), forms });
    return forms;
  } catch { return hit?.forms || []; }
}

/** Answer a pending form: the agent's question tool returns with these answers, whether or not its TUI pane is focused. */
export async function replyForm(sessionID, formID, answer) {
  await apiCall(['api', 'post', `/api/session/${sessionID}/form/${formID}/reply`, '--data', JSON.stringify({ answer })]);
  formsCache = new Map();
}

/** Dismiss a pending form (the TUI's Esc): the question tool is cancelled. */
export async function cancelForm(sessionID, formID) {
  await apiCall(['api', 'delete', `/api/session/${sessionID}/form/${formID}`]);
  formsCache = new Map();
}

const PERMISSION_ALIASES = new Map([['bash', 'shell'], ['task', 'subagent'], ['apply_patch', 'patch']]);

/** The canonical name of a permission action (`bash` is `shell`, `task` is `subagent`, `apply_patch` is `patch`). */
export function permissionAction(action) {
  const s = String(action || '').trim().toLowerCase();
  return PERMISSION_ALIASES.get(s) || s;
}

const metaString = (m, ...keys) => {
  for (const k of keys) if (typeof m?.[k] === 'string' && m[k].trim()) return m[k].trim();
  return '';
};

/** A one-line summary of what a permission request would allow (the command, the path, the pattern, …). */
export function permissionSummary(req) {
  const m = req?.metadata && typeof req.metadata === 'object' && !Array.isArray(req.metadata) ? req.metadata : {};
  const action = permissionAction(req?.action);
  const resources = (Array.isArray(req?.resources) ? req.resources : []).filter((r) => typeof r === 'string' && r.trim()).map((r) => r.trim());
  const files = Array.isArray(m.files) ? m.files.filter((f) => f && typeof f === 'object') : [];
  if (action === 'external_directory') return metaString(m, 'description', 'command', 'parentDir') || resources[0] || '';
  if (action === 'webfetch') return metaString(m, 'url') || resources[0] || '';
  if (action === 'websearch') return metaString(m, 'query') || resources[0] || '';
  if (action === 'grep' || action === 'glob') return metaString(m, 'pattern') || resources[0] || '';
  if (action === 'read' || action === 'edit' || action === 'write' || action === 'patch') {
    if (files.length > 1) return `${files.length} files`;
    const one = files.length === 1 ? metaString(files[0], 'path', 'filePath', 'filepath', 'file', 'absolute') : '';
    if (one) return one;
    if (resources.length > 1) return `${resources.length} files`;
    return metaString(m, 'filePath', 'filepath', 'path') || resources[0] || '';
  }
  if (action === 'shell') return metaString(m, 'command') || resources[0] || '';
  if (action === 'subagent') return metaString(m, 'description', 'agent', 'subagent_type') || resources[0] || '';
  return metaString(m, 'description', 'command') || resources[0] || '';
}

/** The human details to show before allowing a permission request: command, paths, URLs, patterns, … */
export function permissionDetails(req) {
  const m = req?.metadata && typeof req.metadata === 'object' && !Array.isArray(req.metadata) ? req.metadata : {};
  const action = permissionAction(req?.action);
  const resources = (Array.isArray(req?.resources) ? req.resources : []).filter((r) => typeof r === 'string' && r.trim()).map((r) => r.trim());
  const lines = [];
  const shown = new Set();
  const add = (line) => { if (line && !lines.includes(line)) lines.push(line); };
  const field = (label, value) => { if (value) add(label ? `${label}: ${value}` : value); };
  const use = (value) => { if (value) shown.add(value.trim()); };
  if (action === 'shell') {
    const command = metaString(m, 'command');
    if (command) { add(`$ ${command}`); use(command); }
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
  } else if (action === 'edit' || action === 'write' || action === 'patch' || action === 'read') {
    const filePaths = [];
    for (const f of Array.isArray(m.files) ? m.files : []) {
      const p = f && typeof f === 'object' ? metaString(f, 'path', 'filePath', 'filepath', 'file', 'absolute') : '';
      if (p) filePaths.push(p);
    }
    for (const p of filePaths) { field('File', p); use(p); }
    const path = metaString(m, 'filePath', 'filepath', 'path', 'file');
    if (path && !filePaths.includes(path)) { field('Path', path); use(path); }
    if (metaString(m, 'patch') || metaString(m, 'patchText') || metaString(m, 'diff')) add('Changes: a diff is included');
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
  } else if (action === 'external_directory') {
    const dir = metaString(m, 'parentDir', 'filepath', 'path');
    if (dir) { field('Directory', dir); use(dir); }
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
    if (metaString(m, 'command')) field('Command', metaString(m, 'command'));
  } else if (action === 'webfetch') {
    const url = metaString(m, 'url');
    if (url) { field('URL', url); use(url); }
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
  } else if (action === 'websearch') {
    const query = metaString(m, 'query');
    if (query) { field('Query', query); use(query); }
    if (metaString(m, 'provider')) field('Provider', metaString(m, 'provider'));
  } else if (action === 'grep' || action === 'glob') {
    const pattern = metaString(m, 'pattern');
    if (pattern) { field('Pattern', pattern); use(pattern); }
    const path = metaString(m, 'path');
    if (path) { field('Path', path); use(path); }
  } else if (action === 'subagent') {
    const agent = metaString(m, 'agent', 'subagent_type');
    if (agent) { field('Agent', agent); use(agent); }
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
  } else {
    if (metaString(m, 'description')) field('Description', metaString(m, 'description'));
    if (metaString(m, 'command')) field('Command', metaString(m, 'command'));
  }
  for (const r of resources) if (!shown.has(r)) add(`- ${r}`);
  return lines;
}

/** One pending permission request (a tool asking to run, edit, read or fetch) trimmed to what the panel renders. */
export function normalizePermission(req) {
  if (!req?.id || !req?.sessionID || typeof req.action !== 'string' || !req.action.trim()) return null;
  const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : []);
  const metadata = req.metadata && typeof req.metadata === 'object' && !Array.isArray(req.metadata) ? req.metadata : {};
  const source = req.source && typeof req.source === 'object' && !Array.isArray(req.source)
    ? { type: typeof req.source.type === 'string' ? req.source.type : 'tool',
        messageID: typeof req.source.messageID === 'string' ? req.source.messageID : '',
        id: typeof req.source.id === 'string' ? req.source.id : '' }
    : null;
  const n = {
    id: String(req.id),
    sessionID: String(req.sessionID),
    action: req.action.trim(),
    resources: strings(req.resources),
    save: strings(req.save),
    metadata,
    source,
    message: typeof req.message === 'string' ? req.message : '',
  };
  n.summary = permissionSummary(n);
  n.details = permissionDetails(n);
  return n;
}

let permissionsCache = new Map(); // cwd -> { at, requests }: like forms, the CLI spawn is the slow part

/** Every pending permission request in a location, from opencode's service. Empty when the service is not answering. */
export async function pendingPermissions(cwd, { ttlMs = 2500 } = {}) {
  const hit = permissionsCache.get(cwd);
  if (hit && Date.now() - hit.at < ttlMs) return hit.requests;
  try {
    const j = await apiCall(['api', 'get', atLocation('/api/permission/request', cwd)]);
    const requests = Array.isArray(j?.data) ? j.data : [];
    permissionsCache.set(cwd, { at: Date.now(), requests });
    return requests;
  } catch { return hit?.requests || []; }
}

/** Answer a pending permission request: allow once, always allow the request's saved patterns, or reject with a reason. */
export async function replyPermission(sessionID, requestID, decision, message) {
  if (!sessionID || !requestID) throw new Error('There is no permission request waiting any more');
  if (!['once', 'always', 'reject'].includes(decision)) throw new Error('Choose allow once, always allow, or reject');
  const body = { decision };
  if (message != null) {
    if (typeof message !== 'string') throw new Error('The rejection reason must be text');
    if (message.trim()) body.message = message.trim();
  }
  await apiCall(['api', 'post', `/api/session/${sessionID}/permission/${requestID}/reply`, '--data', JSON.stringify(body)]);
  permissionsCache = new Map();
}

let modelCache = null; // { at, models }: the service's list, fetched now and then, not on every dialog open
const offered = new Map(); // folder -> { at, models, asking }: asked only for agents whose --prompt is stuck

/**
 * The models the service offers in `dir` as last heard (null until it has answered), asked again in the background
 * once a minute while something wants it: snapshots are synchronous, and the CLI call is the slow part.
 */
export function offeredIn(dir, now = Date.now()) {
  let e = offered.get(dir);
  if (!e) { e = { at: 0, models: null, asking: false }; offered.set(dir, e); }
  if (!e.asking && now - e.at > OFFERED_TTL_MS) {
    e.asking = true;
    e.at = now;
    opencodeModels({ dir }).then((m) => { if (m.length) e.models = m; }).catch(() => {}).finally(() => { e.asking = false; });
  }
  return e.models;
}

/** `provider/model` per offered model, plus `provider/model#variant` per variant it carries. */
export function modelNames(list) {
  const seen = new Set();
  const out = [];
  for (const m of list || []) {
    if (!m?.providerID || !(m.modelID || m.id) || m.enabled === false) continue;
    const base = `${m.providerID}/${m.modelID || m.id}`;
    if (!seen.has(base)) { seen.add(base); out.push(base); }
    for (const v of m.variants || []) {
      const name = v?.id ? `${base}#${v.id}` : base;
      if (!seen.has(name)) { seen.add(name); out.push(name); }
    }
  }
  return out;
}

/**
 * Every model opencode's background service offers — `provider/model`, with a `provider/model#variant`
 * per variant — for the launch dialog's suggestions (the dialog still takes any typed provider/model).
 * With `dir`, the models offered in that folder, whose own opencode config can add providers: asked live
 * every time and kept out of the cache, which stays the dialog's one list (the service's home folder's).
 * Empty when opencode or its service isn't answering within `timeoutMs`; a failure isn't cached, so the next ask retries.
 * A service that's just starting answers with no models: without `dir`, the last list it gave (however old) stands in.
 */
export async function opencodeModels({ ttlMs = 5 * 60e3, dir = null, timeoutMs = 5000 } = {}) {
  if (!dir && modelCache && Date.now() - modelCache.at < ttlMs) return modelCache.models;
  const bin = which('opencode');
  if (!bin) return [];
  const pathname = dir ? atLocation('/api/model', dir) : '/api/model';
  const stdout = await new Promise((resolve) => {
    execFile(bin, ['api', 'get', pathname], { timeout: timeoutMs, maxBuffer: 8 << 20, env: opencodeEnv() },
      (err, out) => resolve(err ? null : out));
  });
  let models = [];
  try {
    const j = JSON.parse(stdout.slice(stdout.indexOf('{')));
    models = modelNames(Array.isArray(j?.data) ? j.data : []);
  } catch { /* service answered something else */ }
  if (dir) return models;
  if (models.length) modelCache = { at: Date.now(), models };
  else if (modelCache) models = modelCache.models;
  return models;
}

const CLI_CACHE_TTL_MS = 60e3; // the CLI fallback's memo: brief, so a service that comes up is heard of at once
let cliCache = null; // { at, models }: `opencode models`' last answer — see dialogModels

/**
 * The launch dialog's opencode models: the service's list (see opencodeModels), or — when the service has
 * none and never had — `opencode models` (base models, no variants). The service is asked first on every
 * call, so its own list wins as soon as it has one; the CLI's answer is then memoized for a minute, so a
 * service that isn't answering doesn't make every dialog open spawn the CLI again. `partial` marks that
 * fallback: the dialog mustn't take a model missing from it as gone. One deadline, `timeoutMs`, covers both
 * asks. A folder's list stays the service's alone (launch checks a pick against it, and the CLI's list isn't
 * what the service will accept), so this has no `dir`.
 */
export async function dialogModels({ ttlMs, timeoutMs = 5000, cliTtlMs = CLI_CACHE_TTL_MS } = {}) {
  const deadline = Date.now() + timeoutMs;
  const models = await opencodeModels({ ttlMs, timeoutMs }).catch(() => []);
  if (models.length) return { models, partial: false };
  if (cliCache && Date.now() - cliCache.at < cliTtlMs) return { models: cliCache.models, partial: cliCache.models.length > 0 };
  const bin = which('opencode');
  const left = deadline - Date.now();
  if (!bin || left < 250) return { models: [], partial: false };
  const cli = await cliModels(bin, left);
  if (cli) cliCache = { at: Date.now(), models: cli }; // an empty answer is cached; a failure isn't
  return { models: cli || [], partial: (cli || []).length > 0 };
}

/** `provider/model` per line of `opencode models`; empty or null input yields an empty list. An exec
 * failure resolves `null` in `cliModels`, so `dialogModels` never caches it. */
export function parseCliModels(text) {
  const out = [];
  for (const line of String(text || '').split('\n')) {
    const m = line.trim();
    if (/^[\w.-]+\/[^\s#]+$/.test(m) && !out.includes(m)) out.push(m);
  }
  return out;
}

function cliModels(bin, timeoutMs) {
  return new Promise((resolve) => {
    execFile(bin, ['models'], { timeout: timeoutMs, maxBuffer: 8 << 20, env: opencodeEnv() },
      (err, out) => resolve(err ? null : parseCliModels(out)));
  });
}
