// Outposts: malkuth running on other boxes, shown on this map. Each box runs its own malkuth (on its loopback,
// as usual) and this one reaches it through an ssh tunnel to a unix socket, subscribes to its stream, and passes the
// browser's requests for that box's agents through. Nothing on the outpost changes, and nothing listens on the network.
//
// Ids and folders from an outpost are namespaced so they can't meet this box's: an agent `claude:123` on studio
// is `studio/claude:123`, its session key `studio/claude:<uuid>`, and its folder `studio:/home/x/app`.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { STATE_FILE } from './state.js';
import { DAYS_DIR, dateKey } from './day.js';

export const SOCK_DIR = path.join(path.dirname(STATE_FILE), 'outposts');

/**
 * Where a box's tunnel ends: beside malkuth's state, or, where that path is too long for a unix socket (108 bytes on
 * Linux, 104 on macOS), in a short private folder of the session's own, named for that state folder so two
 * malkuths never share one.
 */
export function sockPath(name, dir = SOCK_DIR) {
  const p = path.join(dir, `${name}.sock`);
  if (Buffer.byteLength(p) <= 100) return p;
  const tag = crypto.createHash('sha1').update(dir).digest('hex').slice(0, 10);
  return path.join(process.env.XDG_RUNTIME_DIR || os.tmpdir(), `malkuth-${tag}`, `${name}.sock`);
}
const NAME = /^[a-z0-9][a-z0-9._-]{0,39}$/i;
const KINDS = ['agents', 'sleepers', 'rested', 'lots', 'today', 'git'];

/**
 * MALKUTH_OUTPOSTS: comma-separated boxes. Each is an ssh alias (`studio`), or `name=target` where target is
 * `user@host` for ssh or `http://host:port` to reach a malkuth directly (no tunnel; for one you've bound to the LAN).
 * A target may end in `#port` for an outpost malkuth that isn't on 4747.
 */
export function parseOutposts(spec) {
  const out = [];
  for (const part of String(spec || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('=');
    const name = (eq > 0 ? part.slice(0, eq) : part).trim();
    let target = (eq > 0 ? part.slice(eq + 1) : part).trim();
    if (!NAME.test(name)) throw new Error(`Outpost name "${name}" should be letters, digits, . _ or -`);
    if (out.some((o) => o.name === name)) throw new Error(`Outpost "${name}" is listed twice`);
    if (/^https?:\/\//.test(target)) {
      out.push({ name, direct: new URL(target) });
      continue;
    }
    let port = 4747;
    const hash = target.lastIndexOf('#');
    if (hash > 0) {
      port = Number(target.slice(hash + 1));
      target = target.slice(0, hash);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`Outpost "${name}": bad port`);
    }
    if (!/^[\w.@-]+$/.test(target) || target.startsWith('-')) throw new Error(`Outpost "${name}": bad ssh target "${target}"`);
    out.push({ name, ssh: target, port });
  }
  return out;
}

// ---------- namespacing ----------

const pre = (host, s) => (s == null ? s : `${host}/${s}`);
const preDir = (host, d) => (d == null ? d : `${host}:${d}`);
const preKeys = (host, obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [preDir(host, k), v]));

/** An outpost's events, rewritten into this map's namespace and tagged with the box they came from. */
export const rewrite = {
  agents: (host, list) => (list || []).map((a) => ({
    ...a,
    host,
    id: pre(host, a.id),
    key: pre(host, a.key),
    cwd: preDir(host, a.cwd),
    homeCwd: preDir(host, a.homeCwd),
    lot: preDir(host, a.lot),
    conflicts: a.conflicts ? a.conflicts.map((c) => ({ ...c, id: pre(host, c.id), root: preDir(host, c.root) })) : a.conflicts,
  })),
  // a sleeper's id is `sleep:<key>`, and the page makes it from the key again, so both carry the box
  sleepers: (host, list) => (list || []).map((s) => ({
    ...s, host, id: s.key ? `sleep:${pre(host, s.key)}` : s.id, key: pre(host, s.key), cwd: preDir(host, s.cwd), homeCwd: preDir(host, s.homeCwd), lot: preDir(host, s.lot),
  })),
  // and a rested one's the same (a session done with, whose building stands: lib/state.js)
  rested: (host, list) => (list || []).map((s) => ({
    ...s, host, id: s.key ? `sleep:${pre(host, s.key)}` : s.id, key: pre(host, s.key), cwd: preDir(host, s.cwd), homeCwd: preDir(host, s.homeCwd), lot: preDir(host, s.lot),
  })),
  lots: (host, list) => (list || []).map((l) => ({ ...l, host, cwd: preDir(host, l.cwd), ...(l.folders ? { folders: l.folders.map((f) => preDir(host, f)) } : {}) })),
  today: (host, t) => ({
    date: t?.date,
    projects: preKeys(host, t?.projects),
    work: Object.fromEntries(Object.entries(t?.work || {}).map(([k, v]) => [preDir(host, k), v.map(([key, ...r]) => [pre(host, key), ...r])])),
    allTime: preKeys(host, t?.allTime),
    ...(t?.costs ? { costs: preKeys(host, t.costs) } : {}),
  }),
  git: (host, g) => Object.fromEntries(Object.entries(g || {}).map(([k, v]) => [preDir(host, k), { ...v, root: preDir(host, v.root) }])),
};

/**
 * A day of an outpost's (its /api/day, or one day of its week), namespaced: each session keeps the lot that box put
 * it on, so its time counts on the same lot here as on the map. Whether it's running is the hub's to say (its agents).
 */
export function rewriteDay(host, d) {
  const lots = new Map();
  for (const p of d?.projects || []) for (const k of p.sessions || []) lots.set(k, p.cwd);
  return (d?.sessions || []).map(({ liveId, kept, ...s }) => ({
    ...s, host, key: pre(host, s.key), cwd: preDir(host, s.cwd), lot: preDir(host, lots.get(s.key) ?? s.cwd), transcript: preDir(host, s.transcript),
  }));
}

// ---------- their days, kept here ----------
// Each box keeps its own days, but a box that's down (or gone) would take its time out of this one's Day tab with it,
// so what each has answered is kept here too: DAYS_DIR/outposts/<box>/<date>.json, its sessions as namespaced. Apart
// from this box's own days, so nothing here (all-time totals, the park's tickets) counts them as this box's.

export const KEPT_DIR = path.join(DAYS_DIR, 'outposts');
const keptFile = (host, date, dir) => path.join(dir, host, `${date}.json`);

export function keepDay(host, date, sessions, dir = KEPT_DIR) {
  if (!sessions.length) return;
  try {
    fs.mkdirSync(path.join(dir, host), { recursive: true });
    const file = keptFile(host, date, dir);
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, savedAt: Date.now(), host, date, sessions }));
    fs.renameSync(tmp, file);
  } catch { /* read-only home? next time */ }
}

export function keptDay(host, date, dir = KEPT_DIR) {
  try { return JSON.parse(fs.readFileSync(keptFile(host, date, dir), 'utf8')).sessions || null; } catch { return null; }
}

/** Which outpost an id belongs to, and the id as that outpost knows it. Sleepers' ids are `sleep:<key>`, so `sleep:studio/<key>`. */
export function splitId(id, names) {
  const m = /^(sleep:)?([^/:]+)\/(.+)$/.exec(String(id || ''));
  if (!m || !names.has(m[2])) return null;
  return { host: m[2], id: (m[1] || '') + m[3] };
}

/** `studio:/home/x/app` (or `studio:~/app`) → { host, dir }, for a configured outpost. */
export function splitDir(dir, names) {
  const m = /^([^/:]+):((?:\/|~).*)$/.exec(String(dir || '').trim());
  return m && names.has(m[1]) ? { host: m[1], dir: m[2] } : null;
}

// ---------- the connection ----------

/**
 * ssh's last word, with what to do about the usual one: a key that has a passphrase, which ssh in BatchMode can't ask
 * for, so the server's "publickey" refusal is really "load your key into ssh-agent".
 */
export function hint(line) {
  if (line && /Permission denied \(.*publickey/.test(line)) {
    return `${line} If your key has a passphrase, load it into ssh-agent first (ssh-add), or log in once with ssh: malkuth can't type it.`;
  }
  return line;
}

const BACKOFF = [2e3, 5e3, 15e3, 30e3, 60e3];

class Outpost {
  constructor(cfg, onChange) {
    Object.assign(this, cfg);
    this.onChange = onChange;
    this.state = 'connecting'; // connecting | up | down
    this.since = Date.now();
    this.error = null;
    this.data = {}; // kind -> rewritten value, as last heard
    this.version = null;
    this.tries = 0;
    this.sock = this.ssh ? sockPath(this.name) : null;
    this.stopped = false;
    this.keptDir = cfg.keptDir || KEPT_DIR; // where its days are kept here
  }

  /** Where requests go: the tunnel's socket, or the outpost's own address. */
  reqOpts(extra = {}) {
    const headers = { ...extra.headers };
    if (this.ssh) {
      headers.host = `127.0.0.1:${this.port}`; // the outpost answers only requests addressed to its loopback
      return { socketPath: this.sock, ...extra, headers };
    }
    headers.host = this.direct.host;
    return { host: this.direct.hostname, port: this.direct.port || 80, ...extra, headers };
  }

  set(state, error = null) {
    if (this.state !== state) this.since = Date.now();
    this.state = state;
    this.error = error;
    this.onChange(this, 'status');
  }

  start() {
    if (this.ssh) this.tunnel();
    else this.subscribe();
  }

  tunnel() {
    fs.mkdirSync(path.dirname(this.sock), { recursive: true, mode: 0o700 });
    try { fs.unlinkSync(this.sock); } catch { /* none left over */ }
    const args = [
      '-N', '-T',
      '-o', 'BatchMode=yes', // never stop at a password or passphrase prompt: there's nobody to answer it
      '-o', 'ExitOnForwardFailure=yes',
      '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3',
      '-o', 'ConnectTimeout=10',
      '-L', `${this.sock}:127.0.0.1:${this.port}`,
      '--', this.ssh,
    ];
    const child = spawn('ssh', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    this.child = child;
    let err = '';
    child.stderr.on('data', (c) => { err = (err + c).slice(-2000); });
    child.on('error', (e) => { err = e.message; });
    // the socket appears once ssh has logged in and is forwarding
    const wait = setInterval(() => {
      if (!fs.existsSync(this.sock)) return;
      clearInterval(wait);
      this.subscribe();
    }, 250);
    child.on('exit', () => {
      clearInterval(wait);
      this.child = null;
      this.closeStream?.();
      const last = err.trim().split('\n').filter((l) => !/^Warning: Permanently added/.test(l)).pop();
      this.retry(hint(last) || 'ssh exited');
    });
  }

  retry(error) {
    if (this.stopped) return;
    this.set('down', error);
    const ms = BACKOFF[Math.min(this.tries++, BACKOFF.length - 1)];
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.start(), ms);
    this.timer.unref?.();
  }

  subscribe() {
    let over = false;
    const end = (error) => { // once per request, however it ends
      if (over) return;
      over = true;
      req.destroy();
      if (!this.stopped) this.lostStream(error);
    };
    // own=1: only its own agents. An outpost that's a hub too would otherwise pass its outposts on (twice over, or round
    // and round between two boxes that list each other).
    const req = http.get(this.reqOpts({ path: '/api/stream?own=1', headers: { accept: 'text/event-stream' } }), (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        end(`its malkuth answered ${res.statusCode}`);
        return;
      }
      this.tries = 0;
      this.set('up');
      this.fetchVersion();
      res.setEncoding('utf8');
      let buf = '';
      res.on('data', (chunk) => {
        buf += chunk;
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          this.onEvent(buf.slice(0, i));
          buf = buf.slice(i + 2);
        }
      });
      res.on('end', () => end('its malkuth closed the stream'));
      res.on('error', (e) => end(e.message === 'aborted' ? 'its malkuth stopped' : e.message));
    });
    req.on('error', (e) => end(['ECONNREFUSED', 'ECONNRESET', 'EPIPE'].includes(e.code)
      ? `malkuth isn't running there (nothing on 127.0.0.1:${this.port || this.direct.port})`
      : e.message));
    // Quietly, from our side (ssh exited, or stopping): whoever closes it deals with what comes next.
    this.closeStream = () => { over = true; req.destroy(); };
  }

  fetchVersion() {
    http.get(this.reqOpts({ path: '/api/version' }), (res) => {
      let s = '';
      res.on('data', (c) => { s += c; });
      res.on('end', () => {
        try { this.version = res.statusCode === 200 ? JSON.parse(s).version : 'old'; } catch { this.version = 'old'; }
        this.onChange(this, 'status');
      });
    }).on('error', () => {});
  }

  /** The stream broke. With the tunnel still up (malkuth restarting there, say), subscribe again over it; else start over. */
  lostStream(error) {
    if (!this.ssh || !this.child) { this.retry(error); return; }
    this.set('down', error);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (this.child) this.subscribe(); }, BACKOFF[Math.min(this.tries++, BACKOFF.length - 1)]);
    this.timer.unref?.();
  }

  onEvent(block) {
    let event = 'message';
    let data = '';
    for (const line of block.split('\n')) {
      if (line.startsWith('event: ')) event = line.slice(7);
      else if (line.startsWith('data: ')) data += line.slice(6);
    }
    if (!KINDS.includes(event) || !data) return;
    try { this.data[event] = rewrite[event](this.name, JSON.parse(data)); } catch { return; }
    this.onChange(this, event);
  }

  /** Pass a request from the browser through to this outpost, and its answer back. */
  /** `timeout`: how long its answer may take (30 s; a Condense run, longer). The page giving up gives up there too. */
  forward(req, res, pathAndQuery, body, { timeout = 30e3 } = {}) {
    const headers = { 'x-malkuth': '1' };
    // malkuth-bridge:begin
    headers['x-grigori'] = '1'; // (the old name's too, for an outpost still on grigori)
    // malkuth-bridge:end
    if (req.headers['content-type']) headers['content-type'] = req.headers['content-type'];
    if (body) headers['content-length'] = body.length;
    const up = http.request(this.reqOpts({ method: req.method, path: pathAndQuery, headers }), (r) => {
      res.writeHead(r.statusCode, { 'content-type': r.headers['content-type'] || 'application/json', 'cache-control': 'no-store' });
      r.pipe(res);
    });
    up.setTimeout(timeout, () => up.destroy(new Error('timed out')));
    res.on('close', () => { if (!res.writableEnded) up.destroy(); });
    up.on('error', (e) => {
      if (res.headersSent) { res.destroy(); return; }
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: `Can't reach ${this.name}: ${e.message}` }));
    });
    up.end(body || undefined);
  }

  /** A request of our own to this outpost, its JSON answer. */
  ask(method, pathAndQuery, body, timeoutMs = 30e3) {
    return new Promise((resolve, reject) => {
      const buf = body === undefined ? null : Buffer.from(JSON.stringify(body));
      const headers = { 'x-malkuth': '1', ...(buf ? { 'content-type': 'application/json', 'content-length': buf.length } : {}) };
      // malkuth-bridge:begin
      headers['x-grigori'] = '1'; // (the old name's too, for an outpost still on grigori)
      // malkuth-bridge:end
      const req = http.request(this.reqOpts({ method, path: pathAndQuery, headers }), (res) => {
        let s = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { s += c; });
        res.on('end', () => {
          try { resolve({ status: res.statusCode, body: JSON.parse(s) }); } catch { reject(new Error(`${this.name} answered ${res.statusCode}`)); }
        });
      });
      req.setTimeout(timeoutMs, () => req.destroy(new Error('timed out')));
      req.on('error', (e) => reject(new Error(`Can't reach ${this.name}: ${e.message}`)));
      req.end(buf || undefined);
    });
  }

  /** Its sessions on a day, namespaced, asked of it (only its own: own=1) and kept. Throws if it can't say. */
  async dayOf(date, timeoutMs) {
    const r = await this.ask('GET', `/api/day?own=1&date=${encodeURIComponent(date)}`, undefined, timeoutMs);
    if (!r.body?.ok) throw new Error(r.body?.error || `${this.name} answered ${r.status}`);
    const sessions = rewriteDay(this.name, r.body);
    keepDay(this.name, date, sessions, this.keptDir);
    return sessions;
  }

  /**
   * Its sessions on each day of the week `date` is in, cut down to what the totals need ({ date: [session] }). Not
   * kept: they're not the whole of a session. Throws for a malkuth too old to give its week's sessions.
   */
  async weekOf(date, timeoutMs) {
    const r = await this.ask('GET', `/api/week?own=1&sessions=1&date=${encodeURIComponent(date)}`, undefined, timeoutMs);
    if (!r.body?.ok || !Array.isArray(r.body.days)) throw new Error(r.body?.error || `${this.name} gave no days`);
    return Object.fromEntries(r.body.days.map((d) => [d.date, rewriteDay(this.name, d)]));
  }

  /** Its sessions on each day of a date range, cut down to what the metrics totals need. Throws for a malkuth too old to give its range. */
  async rangeOf(dates, timeoutMs) {
    if (!dates.length) return {};
    const r = await this.ask('GET', `/api/metrics?own=1&sessions=1&start=${encodeURIComponent(dates[0])}&end=${encodeURIComponent(dates[dates.length - 1])}`, undefined, timeoutMs);
    if (!r.body?.ok || !Array.isArray(r.body.days)) throw new Error(r.body?.error || `${this.name} gave no days`);
    return Object.fromEntries(r.body.days.map((d) => [d.date, rewriteDay(this.name, d)]));
  }

  /**
   * Its sessions on each day of a date range with the text of every turn, and its own key succession, all namespaced
   * ({ days: { date: [session] }, succession: { old key: new key } }): what the prompt history reads. Kept, so a box
   * that's down stands in with what it last answered. Throws for a malkuth too old to give its days with their text.
   */
  async rangeDaysOf(dates, timeoutMs) {
    if (!dates.length) return { days: {}, succession: {} };
    const r = await this.ask('GET', `/api/days?own=1&start=${encodeURIComponent(dates[0])}&end=${encodeURIComponent(dates[dates.length - 1])}`, undefined, timeoutMs);
    if (!r.body?.ok || !Array.isArray(r.body.days)) throw new Error(r.body?.error || `${this.name} gave no days`);
    const days = {};
    for (const d of r.body.days) {
      days[d.date] = rewriteDay(this.name, d);
      keepDay(this.name, d.date, days[d.date], this.keptDir);
    }
    const succession = Object.fromEntries(Object.entries(r.body.succession || {}).map(([from, to]) => [pre(this.name, from), pre(this.name, to)]));
    return { days, succession };
  }

  /** What to show of it: live data while it's up, and while it's down its agents greyed out as last seen. */
  view(kind) {
    const d = this.data[kind];
    if (this.state === 'up' || !d) return d;
    if (kind === 'agents') {
      return d.map((a) => ({ ...a, lost: this.since, activity: `Lost contact with ${this.name}`, control: null, menu: null }));
    }
    return d;
  }

  status() {
    return { name: this.name, target: this.ssh || this.direct.href, state: this.state, since: this.since, error: this.error, version: this.version, agents: this.data.agents?.length || 0 };
  }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.closeStream?.();
    this.child?.kill();
    if (this.sock) try { fs.unlinkSync(this.sock); } catch { /* gone */ }
  }
}

export class Outposts {
  constructor(list, onChange) {
    this.list = list.map((c) => new Outpost(c, onChange));
    this.names = new Set(this.list.map((o) => o.name));
  }

  start() { for (const o of this.list) o.start(); }
  stop() { for (const o of this.list) o.stop(); }
  get(name) { return this.list.find((o) => o.name === name) || null; }
  status() { return this.list.map((o) => o.status()); }

  /**
   * Every outpost's sessions on one day, namespaced: asked of those that are up, and from what was kept of the ones
   * that are down or don't answer in time.
   */
  async dayOf(date, { timeoutMs = 8000 } = {}) {
    const parts = await Promise.all(this.list.map(async (o) => {
      const got = o.state === 'up' ? await o.dayOf(date, timeoutMs).catch(() => null) : null;
      return got ?? keptDay(o.name, date, o.keptDir) ?? [];
    }));
    return parts.flat();
  }

  /** The same for each day of the week `date` is in ({ date: [session] }), a day a box can't give being what was kept. */
  async weekOf(dates, { timeoutMs = 8000 } = {}) {
    const out = Object.fromEntries(dates.map((d) => [d, []]));
    await Promise.all(this.list.map(async (o) => {
      const got = o.state === 'up' ? await o.weekOf(dates[0], timeoutMs).catch(() => null) : null;
      for (const d of dates) out[d].push(...(got?.[d] ?? keptDay(o.name, d, o.keptDir) ?? []));
    }));
    return out;
  }

  /** The same for each day of a date range ({ date: [session] }), a day a box can't give being what was kept. */
  async rangeOf(dates, { timeoutMs = 8000 } = {}) {
    const out = Object.fromEntries(dates.map((d) => [d, []]));
    await Promise.all(this.list.map(async (o) => {
      const got = o.state === 'up' ? await o.rangeOf(dates, timeoutMs).catch(() => null) : null;
      for (const d of dates) out[d].push(...(got?.[d] ?? keptDay(o.name, d, o.keptDir) ?? []));
    }));
    return out;
  }

  /**
   * Every box's sessions on each day of a date range with the text of every turn, and their key successions
   * ({ days: { date: [session] }, succession: { old key: new key } }): what the prompt history reads. A box that can't
   * give a day stands in with what was kept (its succession with what it last answered).
   */
  async rangeDaysOf(dates, { timeoutMs = 8000 } = {}) {
    const out = { days: Object.fromEntries(dates.map((d) => [d, []])), succession: {} };
    await Promise.all(this.list.map(async (o) => {
      const got = o.state === 'up' ? await o.rangeDaysOf(dates, timeoutMs).catch(() => null) : null;
      Object.assign(out.succession, got?.succession || {});
      for (const d of dates) out.days[d].push(...(got?.days?.[d] ?? keptDay(o.name, d, o.keptDir) ?? []));
    }));
    return out;
  }

  /** Keep each box's today (and yesterday, to finish it off) here every so often, whether or not anyone looks. */
  keepDays({ everyMs = 15 * 60e3, firstAfterMs = 90e3 } = {}) {
    if (!this.list.length) return;
    const tick = () => {
      const today = dateKey();
      for (const date of [dateKey(Date.now() - 86400e3), today]) {
        for (const o of this.list) if (o.state === 'up') o.dayOf(date, 60e3).catch(() => { /* next time */ });
      }
    };
    setTimeout(tick, firstAfterMs).unref?.();
    setInterval(tick, everyMs).unref?.();
  }

  /** Every outpost's latest of one kind, flattened (lists) or merged (maps). */
  merged(kind) {
    const parts = this.list.map((o) => o.view(kind)).filter(Boolean);
    if (kind === 'agents' || kind === 'sleepers' || kind === 'rested' || kind === 'lots') return parts.flat();
    if (kind === 'git') return Object.assign({}, ...parts);
    if (kind === 'today') {
      return parts.reduce((acc, t) => ({
        projects: { ...acc.projects, ...t.projects },
        work: { ...acc.work, ...t.work },
        allTime: { ...acc.allTime, ...t.allTime },
        costs: { ...acc.costs, ...(t.costs || {}) },
      }), { projects: {}, work: {}, allTime: {}, costs: {} });
    }
    return null;
  }
}
