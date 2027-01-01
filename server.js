#!/usr/bin/env node
// malkuth: watches your coding agents and serves their map.
import './lib/env.js'; // first: loads .env before anything reads process.env
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { snapshot as procSnapshot } from './lib/proc.js';
import * as claude from './lib/claude.js';
import * as pi from './lib/pi.js';
import * as hermes from './lib/hermes.js';
import * as opencode from './lib/opencode.js';
import * as grok from './lib/grok.js';
import { locate, focus, openNow, focusKept } from './lib/focus.js';
import { termOf, sameTerm, stillOpen, canTell, resumeLine } from './lib/terminals.js';
import { paneFor, screen, parseMenu, sendText, sendKey, sendWheel, choose, openShell, openInTerminal, openFiles } from './lib/tmux.js';
import { shq } from './lib/mac.js';
import { options as launchOptions, fillCatalogModels, launch, resolveDir } from './lib/launch.js';
import * as sessions from './lib/sessions.js';
import { Memory, STATE_FILE } from './lib/state.js';
// malkuth-bridge:begin
import { bridgeState } from './lib/state.js';
// malkuth-bridge:end
import * as day from './lib/day.js';
import { stopAgent, running } from './lib/stop.js';
import { errMsg, HOME } from './lib/util.js';
import { Watch, conflicts } from './lib/watch.js';
import { Orders } from './lib/orders.js';
import { Prompts } from './lib/prompts.js';
import * as git from './lib/git.js';
import { autoLot, ownLot, split as splitLots, resolve as resolveLot, join as joinLots, joinedOnto, rejoin } from './lib/lots.js';
import { SLOTS } from './public/slots.js';
import crypto from 'node:crypto';
import os from 'node:os';
import { Outposts, parseOutposts, splitId, splitDir } from './lib/outposts.js';
import { commandsFor } from './lib/commands.js';
import { makeIssues } from './lib/issues.js';
import { makeCondense } from './lib/condense.js';

const argv = process.argv.slice(2);
if (argv.includes('-h') || argv.includes('--help')) {
  console.log(`malkuth [--port 4747] [--host 127.0.0.1] [--allow-host <names>] [--notes-dir <dir>] [--outposts <boxes>] [--open]

Watches running Claude Code, omp, pi, Hermes, opencode and Grok sessions and serves an isometric
map view of them at http://127.0.0.1:4747.

  --port <n>   port to listen on (env MALKUTH_PORT)
  --host <h>   interface to bind (env MALKUTH_HOST); keep it on loopback,
               the feed exposes your transcripts
  --allow-host <names>
               comma-separated hostnames/addresses the page may be reached by
               besides localhost (env MALKUTH_ALLOW_HOST); needed with --host
               0.0.0.0, since requests under any other name are refused
  --notes-dir <dir>
               where your huddle/brag notes live: the folder the Day tab's
               "Draft notes" agent starts in (env MALKUTH_NOTES_DIR)
  --outposts <boxes>
               other boxes running malkuth to show on this map, comma-separated
               ssh aliases or name=user@host (name=user@host#port when theirs isn't
               on 4747), reached through ssh tunnels (env MALKUTH_OUTPOSTS)
  --open       open the page in your browser once the server is up`);
  process.exit(0);
}
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};
const PORT = Number(opt('--port', process.env.MALKUTH_PORT || 4747));
const HOST = opt('--host', process.env.MALKUTH_HOST || '127.0.0.1').toLowerCase();
const ALLOW = opt('--allow-host', process.env.MALKUTH_ALLOW_HOST || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const NOTES_DIR = (() => {
  const d = opt('--notes-dir', process.env.MALKUTH_NOTES_DIR || '');
  return d === '~' || d.startsWith('~/') ? path.join(HOME, d.slice(1)) : d || null;
})();
const VERSION = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;
let outposts;
try {
  outposts = new Outposts(parseOutposts(opt('--outposts', process.env.MALKUTH_OUTPOSTS || '')), onOutpost);
} catch (e) {
  console.error(`[malkuth] outposts: ${errMsg(e)}`);
  process.exit(1);
}
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const SCAN_MS = 1000;
const WINDOW_MS = 4000;
const DAYS_RANGE_MAX = 60; // the most days /api/days gives at once (the prompt history reads it)

let trackers = new Map(); // agent id -> tracker (has .feed)
let agents = [];
let unplaced = []; // Claude processes that haven't registered and aren't known to be in tmux yet
let agentsJson = '[]';
let sleepersJson = '[]';
let restedJson = '[]';
let lotsJson = '[]';
let todayJson = '{}'; // { date, projects: { cwd: agent ms today } }, for the lot signs
let procStart = new Map(); // pid -> start ticks, as of the last scan: what "this agent's process" means
// malkuth-bridge:begin
// grigori's state folder, copied before the memory reads it, and only while the port is free (lib/state.js)
try {
  const did = await bridgeState({ port: PORT, host: HOST });
  const to = path.dirname(STATE_FILE);
  if (did === 'copied') console.log(`[malkuth] grigori's state folder copied to ${to}, and left as it was`);
  if (did === 'held') {
    // out now, as the listen would fail anyway: going on, something (an outpost's tunnel) makes malkuth's state folder
    // first, and the start that gets the port then finds it made and never copies grigori's
    console.error(`[malkuth] port ${PORT} is taken (grigori still running there?), so grigori's state folder isn't copied yet; free the port and start again`);
    process.exit(1);
  }
} catch (e) {
  console.error(`[malkuth] couldn't copy grigori's state folder: ${errMsg(e)}`);
  process.exit(1);
}
// malkuth-bridge:end
const memory = new Memory();
// A folder's lot: its repo's, unless it's been split off (lib/lots.js), then whatever that's been joined onto. The Day
// tab groups by it too.
const homeLot = (cwd) => ownLot(cwd, memory.splits);
const joinedLot = (key) => resolveLot(key, memory.joins);
const lotOf = (cwd) => joinedLot(homeLot(cwd));
day.setLotOf(lotOf);
// A session's group (lib/groups.js); a chat keeps its group across /clear, so follow its succession too.
const groupOf = (key) => {
  if (!key) return null;
  let k = key;
  const seen = new Set();
  while (k && !seen.has(k)) {
    seen.add(k);
    const g = memory.groups.of(k);
    if (g) return g;
    k = memory.successionView()[k];
  }
  return null;
};
day.setGroupOf(groupOf);
const orders = new Orders();
const issues = makeIssues(); // the issue source (#72): gh, run in a chat's folder
const condenser = makeCondense(); // Condense (#82): a harness once in print mode, a source's raw text into a brief
const prompts = new Prompts(); // the Library: this box's own, never an outpost's (a hub's pages save through it)
const watches = new Map(); // agent id -> Watch (edited files, stuck)
let keyById = new Map(); // agent id -> its session key at the last scan, so a name and queue follow it into a new session
let gitJson = '{}'; // { cwd: { root, changed } }: uncommitted files per lot, for the signs
const windows = new Map(); // pid -> located window
const streams = new Set();
const warned = new Set();
// Drop slow SSE clients instead of buffering without bound (a pushed feed makes this reachable).
const MAX_SSE_BUFFER = 256 * 1024;

function warnOnce(key, e) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[malkuth] ${key}: ${errMsg(e)}`);
}

function sseWrite(res, msg) {
  if (res.writableLength > MAX_SSE_BUFFER) { try { res.end(); } catch {} streams.delete(res); return false; }
  try { res.write(msg); } catch { streams.delete(res); return false; }
  return true;
}

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${data}\n\n`;
  for (const res of [...streams]) if (!res.own) sseWrite(res, msg);
}

/** To hubs watching this box (their stream asked for own=1): this box's own, never what it has from its outposts. */
const sentOwn = { agents: '[]', sleepers: '[]', rested: '[]', lots: '[]', today: '{}', git: '{}' };
function broadcastOwn(kind, value) {
  const json = JSON.stringify(value);
  if (json === sentOwn[kind]) return;
  sentOwn[kind] = json;
  const msg = `event: ${kind}\ndata: ${json}\n\n`;
  for (const res of [...streams]) if (res.own) sseWrite(res, msg);
}

// Feed push (Slice 1 / #132 #133): delivery-side only. The feed log (seq+epoch) is the source of truth;
// we broadcast deltas over the existing /api/stream and keep the poll endpoint as bootstrap/fallback.
const feedCursors = new Map(); // agent id -> { epoch, seq }
function broadcastFeeds(active) {
  for (const [id, tr] of active) {
    const f = tr.feed;
    if (!f) continue;
    const cur = feedCursors.get(id);
    if (!cur || cur.epoch !== f.epoch) {
      // Fresh epoch (new session / restart): tell clients to reset, and give them the current window.
      feedCursors.set(id, { epoch: f.epoch, seq: f.seq });
      const events = f.since(0);
      const hasMoreBefore = events.length ? events[0].seq > f.oldestSeq() : false;
      broadcast('feed', JSON.stringify({ id, epoch: f.epoch, reset: true, gap: false, seq: f.seq, events, hasMoreBefore }));
      continue;
    }
    if (f.seq === cur.seq) continue;
    const gap = f.gap(cur.seq); // we fell behind the ring: client must catch up
    const events = f.since(cur.seq);
    feedCursors.set(id, { epoch: f.epoch, seq: f.seq });
    const hasMoreBefore = events.length ? events[0].seq > f.oldestSeq() : f.seq + 1 > f.oldestSeq();
    broadcast('feed', JSON.stringify({ id, epoch: f.epoch, reset: false, gap, seq: f.seq, events, hasMoreBefore }));
  }
  for (const id of feedCursors.keys()) if (!active.has(id)) feedCursors.delete(id);
}

// Scan-wake seam (Slice 1 / #142): pluggable, delivery-side. A future fs.watch/inotify hook calls
// trigger() to break the 1s floor without touching harness adapters or the feed/transport. Debounced
// so a burst of file events coalesces into one existing discovery pass.
const scanWake = (() => {
  let timer = null;
  const watchers = new Map(); // dir -> FSWatcher
  const trigger = (ms = 150) => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; try { scan(); } catch (e) { console.error('[malkuth] scan wake:', errMsg(e)); } }, ms);
    if (timer.unref) timer.unref();
  };
  const watchDir = (dir) => {
    if (!dir || watchers.has(dir)) return;
    try {
      const w = fs.watch(dir, { persistent: false }, () => trigger());
      w.on('error', () => { watchers.delete(dir); try { w.close(); } catch {} });
      watchers.set(dir, w);
    } catch { /* best-effort: the 1s scan floor remains */ }
  };
  const close = () => { for (const w of watchers.values()) try { w.close(); } catch {} watchers.clear(); clearTimeout(timer); timer = null; };
  return { trigger, watchDir, close, get size() { return watchers.size; } };
})();

// ---------- this box and its outposts, as one map ----------

const local = {}; // kind -> this box's own latest
// kind -> JSON last sent. The boxes go first, so a page knows them before it sorts their agents into sections.
const sent = { outposts: '{}', agents: '[]', sleepers: '[]', rested: '[]', lots: '[]', today: '{}', git: '{}' };
sent.towns = JSON.stringify(memory.towns); // every page hears the town as it stands, when it connects
sent.terminals = '{}'; // { session key: its terminal, still open after it exited (lib/terminals.js) }: this box's own
sent.groups = JSON.stringify(memory.groups.view()); // the groups of chats (lib/groups.js): this box's, over every box's chats

/** This box's latest of one kind with every outpost's added in. */
function combined(kind) {
  const mine = local[kind];
  if (!outposts.list.length) return mine ?? JSON.parse(sent[kind]);
  const theirs = outposts.merged(kind);
  if (kind === 'today') {
    const costs = { ...mine?.costs, ...theirs.costs };
    return {
      ...mine,
      date: mine?.date || day.dateKey(),
      projects: { ...mine?.projects, ...theirs.projects },
      work: { ...mine?.work, ...theirs.work },
      allTime: { ...mine?.allTime, ...theirs.allTime },
      ...(Object.keys(costs).length ? { costs } : {}),
    };
  }
  if (kind === 'git') return { ...mine, ...theirs };
  return [...(mine || []), ...theirs];
}

/**
 * What a page gets of a kind: every box's together, the lots joined (lib/lots.js), each lot saying what's joined onto
 * it, and one split off its repo's the lot it came off (splitFrom).
 */
function forPages(kind) {
  const v = rejoin(kind, combined(kind), joinedLot);
  if (kind !== 'lots' || (!Object.keys(memory.joins).length && !memory.splits.length)) return v;
  return v.map((l) => {
    const joined = joinedOnto(l.cwd, memory.joins);
    const from = memory.splits.includes(l.cwd) ? autoLot(l.cwd) : null;
    return joined.length || from ? { ...l, ...(joined.length ? { joined } : {}), ...(from ? { splitFrom: from } : {}) } : l;
  });
}

/** The lots changed shape (a join or a split): saved, the days added up afresh, and every page told. */
function lotsChanged() {
  memory.save(Date.now(), true);
  day.setLotOf(lotOf); // (the days add up afresh, on the lots as they are now)
  for (const a of agents) a.lot = homeLot(a.cwd); // (a split moves agents; a join only what the pages get: forPages)
  agentsJson = JSON.stringify(agents);
  publish('agents', agents);
  publishSleepers();
  publishLots();
  for (const kind of ['sleepers', 'rested', 'lots', 'git']) publish(kind);
  publishToday();
  refreshGit(); // (a split-off lot's changes are its own)
}

/** Sends a kind to every page if, with the outposts', it changed. `value` is this box's new own value, if that's what changed. */
function publish(kind, value) {
  if (value !== undefined) {
    local[kind] = value;
    broadcastOwn(kind, value);
  }
  const json = JSON.stringify(forPages(kind));
  if (json === sent[kind]) return;
  sent[kind] = json;
  broadcast(kind, json);
}

/** The outposts as the top bar shows them, flagging one running a different version from this one. */
const outpostStatus = () => outposts.status().map((s) => ({ ...s, mismatch: !!s.version && s.version !== VERSION }));
/** For the page: this box's own name (the list's first section), its version, and the outposts. */
const HERE = os.hostname().split('.')[0];
const boxesView = () => ({ here: HERE, version: VERSION, boxes: outpostStatus() });
sent.outposts = JSON.stringify(boxesView()); // a page always hears this box's name, outposts or not

function onOutpost(o, kind) {
  if (kind === 'status') {
    const json = JSON.stringify(boxesView());
    if (json !== sent.outposts) {
      sent.outposts = json;
      broadcast('outposts', json);
    }
    const line = o.state === 'up' ? 'connected' : `${o.state}${o.error ? ` (${o.error})` : ''}`;
    if (o.logged !== line) { // once per change, not per retry
      o.logged = line;
      (o.state === 'up' ? console.log : console.warn)(`[malkuth] outpost ${o.name}: ${line}`);
    }
    publish('agents'); // up or lost: its agents look different
    return;
  }
  publish(kind);
}

function windowInfo(pid) {
  const w = windows.get(pid);
  if (!w) return null;
  return {
    workspace: w.workspace,
    title: w.title,
    app: w.class,
    tmux: w.tmux ? `${w.tmux.session}:${w.tmux.idx}` : null,
    hasWindow: !!w.address,
    focusable: !!(w.address || w.tmux),
  };
}

// Agents in tmux can be talked to from the UI.
function controlInfo(pid) {
  const t = windows.get(pid)?.tmux;
  // own: the pane runs the agent itself (as malkuth starts them), so it closes when the agent exits
  return t ? { kind: 'tmux', session: t.session, pane: t.pane, own: t.pid === pid } : null;
}

function scan() {
  const now = Date.now();
  let procs = [];
  try { procs = procSnapshot(); } catch (e) { warnOnce('proc', e); }
  procStart = new Map(procs.map((p) => [p.pid, p.startTicks]));
  const found = [];
  for (const [name, mod] of [['claude', claude], ['pi', pi], ['hermes', hermes], ['opencode', opencode], ['grok', grok]]) {
    try { found.push(...mod.scan(now, procs)); } catch (e) { warnOnce(name, e); }
  }
  const next = new Map();
  const keys = new Map();
  const list = [];
  const waiting = [];
  for (const tr of found) {
    let snap;
    try { snap = tr.snapshot(now); } catch (e) { warnOnce('snapshot', e); continue; }
    snap.key = sessions.keyOf(snap);
    if (snap.key) {
      // same process, new session (Claude's /clear): it's still the agent you named and gave orders to
      const was = keyById.get(snap.id);
      if (was && was !== snap.key) {
        memory.succeed(was, snap.key, now); // (the prompt history's record of it: only when the new key is fresh)
        memory.follow(was, snap.key, now);
        memory.save(now, true);
        publishTowns();
        orders.follow(was, snap.key);
      }
      keys.set(snap.id, snap.key);
      // a chat that was cleared keeps the last prompt it was given until it says something itself
      if (snap.lastPrompt) memory.ownPrompt(snap.key);
      else snap.lastPrompt = memory.lastPromptOf(snap.key);
    }
    named(snap);
    snap.window = windowInfo(snap.pid);
    // IDE Grok chats live in Cursor, not a terminal: Focus still brings Cursor forward.
    if (snap.harness === 'grok' && snap.kind === 'ide' && snap.pid) {
      snap.window = snap.window || { app: 'Cursor', focusable: true, hasWindow: true, tmux: null, workspace: null, title: snap.title };
    }
    snap.control = controlInfo(snap.pid);
    // Not registered yet (Claude's folder-trust dialog, say): only worth showing where we can read and answer it.
    if (snap.pending && !snap.control) { waiting.push(snap); continue; }
    // A selection menu on a tmux agent's screen means it's waiting on you, whatever its transcript says.
    const menu = snap.control ? menus.get(snap.pid) : null;
    snap.menu = menu || null;
    if (menu && snap.state !== 'blocked') {
      snap.state = 'blocked';
      snap.activity = `Waiting on you: ${menu.title || 'pick an option'}`;
    }
    // An opencode question is a pending form in its service, not a screen menu: the snapshot carries it so the
    // panel can render and answer it without the terminal pane (see refreshForms).
    const form = snap.harness === 'opencode' && snap.sessionId ? forms.get(snap.sessionId) || null : null;
    snap.form = form;
    if (form && snap.state !== 'blocked') {
      snap.state = 'blocked';
      snap.activity = `Asking: ${(form.fields[0]?.description || form.title || 'a question').slice(0, 140)}`;
    }
    // Likewise an opencode permission request (a tool that may run, edit or fetch): it waits in its service, so the
    // panel carries the request and can allow or reject it without the terminal pane (see refreshPermissions).
    const permission = snap.harness === 'opencode' && snap.sessionId ? (permissions.get(snap.sessionId) || [])[0] || null : null;
    snap.permission = permission;
    if (permission && snap.state !== 'blocked') {
      snap.state = 'blocked';
      snap.activity = `Permission: ${(permission.summary || permission.action || 'waiting').slice(0, 140)}`;
    }
    next.set(snap.id, tr);
    list.push(snap);
  }
  list.sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
  for (const a of list) a.lot = homeLot(a.cwd); // (the joins go on as it's sent: forPages)
  watchAgents(list, next, now);
  trackers = next;
  keyById = keys;
  agents = list;
  unplaced = waiting;
  // Delivery-side seam: watch transcript file dirs so a future wake can break the 1s floor (#142).
  for (const tr of next.values()) { const f = tr.file; if (typeof f === 'string' && f) scanWake.watchDir(path.dirname(f)); }
  broadcastFeeds(next);
  memory.observe(list, now); // (before the publish: it adds up each agent's workedMs, which goes out with the scan)
  const json = JSON.stringify(list);
  if (json !== agentsJson) {
    agentsJson = json;
    publish('agents', list);
  }
  observeGroups(now);
  publishSleepers();
  publishRested();
  publishLots();
  dispatchOrders();
}

/** Reads what's new in each agent's feed: what it edited, whether it's stuck, who it's working alongside, its orders. */
function watchAgents(list, next, now) {
  const recent = [];
  for (const snap of list) {
    let w = watches.get(snap.id);
    if (!w) watches.set(snap.id, (w = new Watch()));
    try { w.read(next.get(snap.id)?.feed, snap.homeCwd || snap.cwd, now); } catch (e) { warnOnce('watch', e); }
    snap.stuck = w.stuck(snap, now);
    snap.edited = w.files.size;
    recent.push({ id: snap.id, name: snap.title || snap.name, files: w.recentFiles(now) });
    const q = orders.list(snap.key);
    snap.orders = q.length ? q.map((o) => ({ id: o.id, text: o.text })) : null;
    const readiness = q.length ? orders.readiness(snap, now) : null;
    snap.ordersStatus = readiness?.why || null;
    snap.ordersNowBlocked = readiness?.nowBlocked || null; // (§7.3: why its "now" button is disabled, if it is)
  }
  for (const id of watches.keys()) if (!next.has(id)) watches.delete(id);
  const c = conflicts(recent);
  for (const snap of list) {
    const mine = c.get(snap.id) || [];
    snap.conflicts = mine.length ? mine : null;
  }
}

// ---------- queued orders ----------

let dispatching = false;
async function dispatchOrders() {
  if (dispatching) return;
  dispatching = true;
  try {
    const now = Date.now();
    for (const a of agents) {
      if (!orders.readiness(a, now)?.ready) continue;
      const order = orders.list(a.key)[0];
      if (!orders.claim(order.id)) continue; // a "now" click is sending it
      try {
        const pane = await paneFor(a.pid, true);
        if (!pane) continue;
        if (parseMenu((await screen(pane)).text)) continue; // a menu came up since the last look
        // off the queue as soon as it's typed in: should Enter then fail, a retry would type it a second time
        await sendText(pane, order.text, true, () => orders.shift(a.key, order.id));
      } catch (e) { warnOnce(`orders ${a.id}`, e); } finally { orders.release(order.id); }
    }
  } finally {
    dispatching = false;
  }
}

// ---------- uncommitted changes per lot ----------

let readingGit = false;
const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
async function refreshGit() {
  if (readingGit) return;
  readingGit = true;
  try {
    // each lot's folders: a repo's subfolders and worktrees are one lot
    const folders = new Map();
    const add = (lot, cwd) => {
      if (!folders.has(lot)) folders.set(lot, new Set([lot]));
      folders.get(lot).add(cwd);
    };
    for (const a of agents) if (a.lot) add(a.lot, a.cwd);
    for (const l of memory.lotsView()) add(homeLot(l.cwd), l.cwd);
    const out = {};
    const byRoot = new Map();
    for (const [lot, dirs] of folders) {
      const roots = [...new Set([...dirs].map((d) => git.repoRoot(d)).filter(Boolean))];
      for (const root of roots) {
        if (byRoot.has(root)) continue;
        try {
          const [st, commits] = await Promise.all([git.status(root), git.commitsSince(root, midnight())]);
          byRoot.set(root, { changed: st.length, commits });
        } catch { byRoot.set(root, null); }
      }
      const read = roots.filter((r) => byRoot.get(r) != null);
      if (!read.length) continue;
      // what's uncommitted is each worktree's own; the commits are the repo's, whichever worktree made them (once)
      const changed = read.reduce((n, r) => n + byRoot.get(r).changed, 0);
      const commits = read.find((r) => r === lot) ? byRoot.get(lot).commits : byRoot.get(read[0]).commits;
      out[lot] = { root: git.repoRoot(lot) || read[0], changed, commits };
    }
    const json = JSON.stringify(out);
    if (json !== gitJson) {
      gitJson = json;
      publish('git', out);
    }
  } finally {
    readingGit = false;
  }
}

/** What an agent has changed: its repo's uncommitted files, the ones it edited marked as its own, and their diff. */
async function changesFor(id, scope) {
  const live = agents.find((a) => a.id === id);
  const rec = live || (id.startsWith('sleep:') ? recordFor(id.slice(6)) : null);
  if (!rec) throw Object.assign(new Error('Agent not found'), { code: 404 });
  const root = git.repoRoot(rec.cwd);
  if (!root) return { root: null, files: [], diff: '', truncated: false };
  const w = live ? watches.get(id) : null;
  const edited = new Set(w ? [...w.files.keys()].filter((f) => f.startsWith(`${root}/`)).map((f) => path.relative(root, f)) : []);
  const [files, branch] = await Promise.all([git.status(root), git.branch(root)]);
  for (const f of files) f.mine = edited.has(f.path);
  const all = scope === 'all' || !w;
  const shown = files.filter((f) => all || f.mine);
  const untracked = new Set(files.filter((f) => f.status === '??').map((f) => f.path));
  const d = await git.diff(root, shown.map((f) => f.path), untracked);
  // what it edited that's no longer uncommitted: committed (by it or you) or put back
  const settled = [...edited].filter((p) => !files.some((f) => f.path === p)).sort();
  return { root, branch, files, scope: all ? 'all' : 'mine', tracked: !!w, diff: d.text, truncated: d.truncated, settled };
}

/** The groups' members follow their sessions (every box's agents, as the pages see them); saved and sent if that moved any. */
function observeGroups(now = Date.now()) {
  const asleep = (combined('sleepers') || []).map((s) => s.key).filter(Boolean);
  // a member that moves to a new key takes its site's building with it (lib/groups.js `observe`)
  let moved = false;
  const changed = memory.groups.observe(combined('agents') || [], asleep, now, (from, to) => { if (memory.followSite(from, to)) moved = true; });
  if (changed) groupsChanged(now);
  else if (moved) memory.save(now, true);
  if (moved) publishTowns();
}

/** The groups changed: saved, and every page told. */
function groupsChanged(now = Date.now()) {
  memory.save(now, true);
  const json = JSON.stringify(memory.groups.view());
  if (json === sent.groups) return;
  sent.groups = json;
  broadcast('groups', json);
}

/** The towns (lib/towns.js), to every page. Not merged with the outposts': a hub keeps its whole map's. */
function publishTowns() {
  const json = JSON.stringify(memory.towns);
  if (json === sent.towns) return;
  sent.towns = json;
  broadcast('towns', json);
}

function publishLots() {
  // A lot's lastSeen moves on every scan while an agent works there, but it's only shown once the lot is empty. Sent
  // as it was, it would change every second, and every tab would rebuild its map (and its ground) each time.
  const here = new Set(agents.map((a) => a.lot));
  // a repo's folders as one lot (the joins go on as it's sent: forPages)
  const lots = rejoin('lots', memory.lotsView(), homeLot).map(({ cwd, project, lastSeen, folders }) => ({ cwd, project, lastSeen: here.has(cwd) ? null : lastSeen, ...(folders ? { folders } : {}) }));
  const json = JSON.stringify(lots);
  if (json === lotsJson) return;
  lotsJson = json;
  publish('lots', lots);
}

/** A record with the fork item's `forkGone` flag when its transcript is no longer on disk. */
const forkMarked = (s) => (sessions.transcriptGone(s) ? { ...s, forkGone: true } : s);

function publishSleepers() {
  const view = memory.view().map((s) => ({ ...forkMarked(s), lot: homeLot(s.cwd) }));
  const json = JSON.stringify(view);
  if (json === sleepersJson) return;
  sleepersJson = json;
  publish('sleepers', view);
}

/** The sessions done with (lib/state.js: rested), whose buildings the city and the park leave standing. */
function publishRested() {
  const view = memory.restedView().map((s) => ({ ...forkMarked(s), lot: homeLot(s.cwd) }));
  const json = JSON.stringify(view);
  if (json === restedJson) return;
  restedJson = json;
  publish('rested', view);
}

/** Any session by key: remembered by malkuth, or found on disk. */
const recordFor = (key) => {
  const r = memory.get(key) || sessions.resolve(key);
  return r ? named({ ...r }) : null;
};

/**
 * The session a fork or rollback acts on: a running one (its own transcript, folder and model, which the remembered
 * record of the same key doesn't carry) or one malkuth remembers. `id` may be a chat's id (`harness:pid`), its key
 * (`harness:sessionId`), or a sleeper's (`sleep:key`).
 */
const sessionRecord = (id) => {
  const raw = String(id || '');
  const key = raw.replace(/^sleep:/, '');
  const live = agents.find((a) => a.id === raw || a.key === key);
  if (!live) return recordFor(key);
  return named({ ...(memory.get(live.key) || {}), ...live, key: live.key });
};
/**
 * A day, with the names you gave its sessions (copies: readDay's own records are cached). `extra`: the outposts'
 * sessions that day, for the Day tab; the notes, and the days this box keeps, are its own.
 */
const readDay = (date, extra) => {
  const d = day.readDay(date, extra);
  return { ...d, sessions: d.sessions.map((s) => named({ ...s })) };
};

/**
 * Puts the name you gave a session (if any) over the harness's own title, keeping that as ownTitle: what its terminal
 * window is still called, for finding it.
 */
function named(s) {
  const n = s && memory.nameOf(s.key || sessions.keyOf(s));
  if (n && s.title !== n) Object.assign(s, { ownTitle: s.renamed ? s.ownTitle : s.title || null, title: n, renamed: true });
  return s;
}
/** What to look for in a window's title to find an agent's terminal: what the harness calls it, not what you do. */
const windowHint = (a) => (a.renamed ? a.ownTitle : a.title) || a.name;

const forms = new Map(); // sessionID -> pending opencode form (its `question` tool) waiting on that session
let readingForms = false;
async function refreshForms() {
  if (readingForms) return;
  readingForms = true;
  try {
    // Only poll where a question is actually open (or one we already know about, to notice it answered in the TUI).
    const relevant = agents.filter((a) => a.harness === 'opencode' && a.sessionId && (a.tool?.name === 'question' || forms.has(a.sessionId)));
    const cwds = [...new Set(relevant.map((a) => a.cwd).filter(Boolean))];
    if (!cwds.length) return;
    const live = new Set();
    await Promise.all(cwds.map(async (cwd) => {
      for (const f of await opencode.pendingForms(cwd, { ttlMs: 0 })) {
        const n = opencode.normalizeForm(f);
        if (n) { live.add(n.sessionID); forms.set(n.sessionID, n); }
      }
    }));
    const polled = new Set(relevant.map((a) => a.sessionId));
    for (const sid of [...forms.keys()]) if (polled.has(sid) && !live.has(sid)) forms.delete(sid);
    const alive = new Set(agents.filter((a) => a.harness === 'opencode').map((a) => a.sessionId));
    for (const sid of [...forms.keys()]) if (!alive.has(sid)) forms.delete(sid);
  } finally {
    readingForms = false;
  }
}

const permissions = new Map(); // sessionID -> [pending opencode permission requests] waiting on that session
let readingPermissions = false;
async function refreshPermissions() {
  if (readingPermissions) return;
  readingPermissions = true;
  try {
    // Permissions can be asked by any tool, so poll the location of every opencode agent that is working (or has an
    // open tool, even if it went quiet), plus any session with a known request (to notice it answered in the TUI).
    // A folder's answer covers all sessions in it, and idle agents stay off the poll.
    const active = (a) => (a.state !== 'idle' && a.state !== 'error') || !!a.tool || !!a.question || permissions.has(a.sessionId);
    const cwds = [...new Set(agents.filter((a) => a.harness === 'opencode' && a.sessionId && a.cwd && active(a)).map((a) => a.cwd))];
    if (!cwds.length) return;
    const live = new Map(); // sessionID -> normalized requests
    await Promise.all(cwds.map(async (cwd) => {
      for (const p of await opencode.pendingPermissions(cwd, { ttlMs: 0 })) {
        const n = opencode.normalizePermission(p);
        if (!n) continue;
        if (!live.has(n.sessionID)) live.set(n.sessionID, []);
        live.get(n.sessionID).push(n);
      }
    }));
    const polled = new Set(cwds);
    const alive = new Set();
    for (const a of agents) {
      if (a.harness !== 'opencode' || !a.sessionId) continue;
      alive.add(a.sessionId);
      if (!polled.has(a.cwd)) continue;
      const list = live.get(a.sessionId);
      if (list?.length) permissions.set(a.sessionId, list);
      else permissions.delete(a.sessionId);
    }
    for (const sid of [...permissions.keys()]) if (!alive.has(sid)) permissions.delete(sid);
  } finally {
    readingPermissions = false;
  }
}

const menus = new Map(); // pid -> menu currently on that agent's tmux screen
let readingMenus = false;
async function refreshMenus() {
  if (readingMenus) return;
  readingMenus = true;
  try {
    const live = new Set();
    for (const a of agents) {
      if (!a.control) continue;
      live.add(a.pid);
      try {
        const pane = await paneFor(a.pid);
        const menu = pane ? parseMenu((await screen(pane)).text) : null;
        if (menu) menus.set(a.pid, menu);
        else menus.delete(a.pid);
      } catch { /* pane vanished */ }
    }
    for (const pid of menus.keys()) if (!live.has(pid)) menus.delete(pid);
  } finally {
    readingMenus = false;
  }
}

let locating = false;
async function refreshWindows() {
  if (locating) return;
  locating = true;
  try {
    const live = new Set();
    for (const a of [...agents, ...unplaced]) {
      live.add(a.pid);
      try {
        const loc = await locate(a.pid, windowHint(a));
        if (loc) windows.set(a.pid, loc);
        else windows.delete(a.pid);
      } catch { /* leave the last known value */ }
    }
    for (const pid of windows.keys()) if (!live.has(pid)) windows.delete(pid);
    await keepTerminals();
  } finally {
    locating = false;
  }
}

/** The windows and tmux panes live agents are in: a terminal one of them is in isn't one left open for another. */
function takenTerminals() {
  const taken = new Set();
  for (const loc of windows.values()) {
    if (loc.address) taken.add(loc.address);
    if (loc.tmux?.pane) taken.add(loc.tmux.pane);
  }
  return taken;
}

/**
 * Remembers the terminal each live agent is in, and tells the pages which sessions that have ended still have theirs
 * open (and free): the chat then offers Focus terminal and Resume here (lib/terminals.js). One that's closed is forgotten.
 */
async function keepTerminals(now = Date.now()) {
  const live = new Set();
  let changed = false;
  for (const a of agents) {
    if (!a.key) continue;
    live.add(a.key);
    const loc = windows.get(a.pid);
    if (!loc) continue; // (not found this time: keep what was known)
    const t = termOf(loc, a.pid, now);
    const was = memory.terms.get(a.key);
    if (!t) { if (was) { memory.terms.delete(a.key); changed = true; } continue; }
    if (!sameTerm(was, t)) changed = true;
    memory.terms.set(a.key, t);
  }
  const env = await openNow();
  const taken = takenTerminals();
  const view = {};
  for (const [key, t] of memory.terms) {
    if (live.has(key)) continue;
    const open = stillOpen(t, env, taken);
    if (open) view[key] = open;
    else if (canTell(t, env)) { memory.terms.delete(key); changed = true; }
  }
  if (changed) memory.save(now, true);
  const json = JSON.stringify(view);
  if (json === sent.terminals) return;
  sent.terminals = json;
  broadcast('terminals', json);
}

/** Copies text to the desktop's clipboard; false if there's no clipboard to copy to. */
function toClipboard(text) {
  const cmd = process.platform === 'darwin' ? 'pbcopy' : process.env.WAYLAND_DISPLAY ? 'wl-copy' : null;
  if (!cmd) return Promise.resolve(false);
  return new Promise((resolve) => {
    // (wl-copy stays behind to serve the clipboard: its first process exiting is the copy done)
    const p = spawn(cmd, [], { stdio: ['pipe', 'ignore', 'ignore'] });
    const t = setTimeout(() => resolve(false), 3000);
    p.on('error', () => { clearTimeout(t); resolve(false); });
    p.on('exit', (code) => { clearTimeout(t); resolve(code === 0); });
    p.stdin.on('error', () => {});
    p.stdin.end(text);
  });
}

// ---------- pictures attached to messages ----------
// Saved as files and sent as their paths: Claude Code turns a pasted image path into an attached image,
// and the other harnesses can read the file.
const UPLOADS = path.join(path.dirname(STATE_FILE), 'uploads');
const IMAGE_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const UPLOAD_KEEP_MS = 7 * 86400e3;

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('That picture is too large (20 MB max)')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function pruneUploads(now = Date.now()) {
  let names = [];
  try { names = fs.readdirSync(UPLOADS); } catch { return; }
  for (const n of names) {
    const f = path.join(UPLOADS, n);
    try { if (now - fs.statSync(f).mtimeMs > UPLOAD_KEEP_MS) fs.unlinkSync(f); } catch { /* gone already */ }
  }
}
pruneUploads();
setInterval(pruneUploads, 6 * 3600e3).unref();

function readJson(req, limit = 64 * 1024) {
  if (req.malkuthBody) return Promise.resolve(req.malkuthBody); // read already, to see whether it's for an outpost
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('Request too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('Bad JSON')); }
    });
    req.on('error', reject);
  });
}

/** The tmux pane for an agent, re-resolved from its process tree right now. */
async function controlPane(agent) {
  const pane = await paneFor(agent.pid, true);
  if (!pane) throw Object.assign(new Error('This agent is not running inside tmux, so the map can only watch it'), { code: 409 });
  return pane;
}

function sendJson(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  // a theme's sounds and lettering: a browser won't play audio it's told is just bytes (Firefox), and fetches it a
  // piece at a time (Safari), so these go out as what they are, a range of them when that's what's asked for
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.ogg': 'audio/ogg',
  '.ttf': 'font/ttf',
};

function serveStatic(pathname, res, req) {
  let rel;
  try { rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, ''); } catch { rel = ''; }
  const file = path.resolve(PUBLIC, rel);
  if (!rel || !file.startsWith(PUBLIC + path.sep)) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    // the page's code never kept: a tab the browser brings back (restarted, or reopened) takes what it has kept without
    // asking, no-cache or not, so it ran code from hours back, a fix for a hang it still had never reaching it; the
    // art and sounds (most of what's sent, and harmless a little old) are still kept, and asked after each time
    const cache = /^\.(html|js|css|json)$/.test(path.extname(file)) ? 'no-store' : 'no-cache';
    const range = /^bytes=(\d*)-(\d*)$/.exec(req?.headers.range || '');
    if (range && (range[1] || range[2])) {
      // part of it: from..to, or the last N bytes (bytes=-N)
      const from = range[1] ? Number(range[1]) : Math.max(0, buf.length - Number(range[2]));
      const to = range[1] && range[2] ? Math.min(Number(range[2]), buf.length - 1) : buf.length - 1;
      if (from >= buf.length || from > to) {
        res.writeHead(416, { 'content-range': `bytes */${buf.length}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'content-type': type, 'cache-control': cache, 'accept-ranges': 'bytes',
        'content-range': `bytes ${from}-${to}/${buf.length}`, 'content-length': to - from + 1,
      });
      res.end(buf.subarray(from, to + 1));
      return;
    }
    res.writeHead(200, { 'content-type': type, 'cache-control': cache, 'accept-ranges': 'bytes' });
    res.end(buf);
  });
}

// Only answer requests addressed to a name we expect, however we're bound. A DNS-rebinding page reaches us
// under its own hostname, and since it is then same-origin it can also send the x-malkuth header, so the
// Host check is what keeps it from reading transcripts or driving agents.
const bracket = (h) => (h.includes(':') && !h.startsWith('[') ? `[${h}]` : h);
const WILDCARD = ['0.0.0.0', '::', '[::]'].includes(HOST);
const ALLOWED_HOSTS = new Set(
  ['127.0.0.1', 'localhost', '[::1]', ...(WILDCARD ? [] : [bracket(HOST)]), ...ALLOW.map(bracket)]
    .flatMap((h) => (PORT === 80 ? [h, `${h}:80`] : [`${h}:${PORT}`])),
);

const server = http.createServer(async (req, res) => {
  if (!ALLOWED_HOSTS.has(String(req.headers.host || '').toLowerCase())) {
    res.writeHead(403);
    res.end('forbidden host');
    return;
  }
  const url = new URL(req.url, 'http://local');
  const p = url.pathname;
  let m;
  // malkuth-bridge:begin
  if (req.headers['x-grigori'] === '1') req.headers['x-malkuth'] = '1'; // (a hub still on grigori sends its own header)
  // malkuth-bridge:end
  // A custom header forces a CORS preflight, which we never grant: other sites can't trigger actions.
  if (req.method === 'POST' && req.headers['x-malkuth'] !== '1') {
    sendJson(res, 403, { error: 'missing header' });
    return;
  }
  const agentFrom = (seg) => agents.find((x) => x.id === decodeURIComponent(seg));
  try {
    if (outposts.list.length && await outpostRoute(req, res, url)) return;
    if (p === '/api/version' && req.method === 'GET') {
      sendJson(res, 200, { version: VERSION });
      return;
    }
    if (p === '/api/outposts' && req.method === 'GET') {
      sendJson(res, 200, boxesView());
      return;
    }
    if (p === '/api/agents' && req.method === 'GET') {
      sendJson(res, 200, { agents: combined('agents') || [], now: Date.now() });
      return;
    }
    if (p === '/api/stream' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.own = url.searchParams.get('own') === '1'; // a hub, wanting only this box's own agents
      res.write(`retry: 2000\n\n${Object.entries(res.own ? sentOwn : sent).map(([k, v]) => `event: ${k}\ndata: ${v}\n\n`).join('')}`);
      streams.add(res);
      req.on('close', () => streams.delete(res));
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/feed$/)) && req.method === 'GET') {
      const id = decodeURIComponent(m[1]);
      let tr = trackers.get(id);
      // a sleeping or past session: read its transcript from disk
      if (!tr && id.startsWith('sleep:')) tr = sessions.dormant(recordFor(id.slice(6)));
      if (!tr) { sendJson(res, 404, { error: 'agent not found' }); return; }
      const feed = tr.feed;
      const before = Number(url.searchParams.get('before') || 0);
      const limit = Math.max(1, Math.min(500, Number(url.searchParams.get('limit') || (before ? 200 : 400))));
      // Backward page (the one depth path — §3): events older than `before`, in seq order.
      if (before > 0) {
        const events = feed.before(before, limit);
        const oldest = feed.oldestSeq();
        const first = events.length ? events[0].seq : before;
        sendJson(res, 200, {
          epoch: feed.epoch, reset: false, gap: false, seq: feed.seq,
          events, before, oldestSeq: oldest, hasMoreBefore: first > oldest,
        });
        return;
      }
      const reset = url.searchParams.get('epoch') !== feed.epoch;
      const after = reset ? 0 : Number(url.searchParams.get('after') || 0);
      const gap = feed.gap(after);
      const events = feed.since(after, limit);
      const oldest = feed.oldestSeq();
      const first = events.length ? events[0].seq : (feed.seq + 1);
      sendJson(res, 200, {
        epoch: feed.epoch, reset, gap, seq: feed.seq, events,
        oldestSeq: oldest, hasMoreBefore: first > oldest,
      });
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/commands$/)) && req.method === 'GET') {
      // its skills and commands, for the message box to complete after a "/"
      const a = agentFrom(m[1]);
      if (!a) { sendJson(res, 404, { ok: false, error: 'agent not found' }); return; }
      const others = agents.filter((x) => x.harness === a.harness && x.id !== a.id).map((x) => ({ transcript: x.transcript, cwd: x.homeCwd || x.cwd }));
      sendJson(res, 200, { ok: true, commands: await commandsFor(a, others) });
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/focus$/)) && req.method === 'POST') {
      const a = agentFrom(m[1]);
      if (!a) { sendJson(res, 404, { error: 'agent not found' }); return; }
      try {
        const loc = await focus(a.pid, windowHint(a), a.cwd);
        setTimeout(refreshWindows, 1500);
        sendJson(res, 200, { ok: true, opened: !!loc.opened, workspace: loc.workspace ?? null, tmux: loc.tmux ? loc.tmux.pane : null });
      } catch (e) {
        sendJson(res, 409, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/stop$/)) && req.method === 'POST') {
      const a = agentFrom(m[1]);
      if (!a) { sendJson(res, 404, { error: 'agent not found' }); return; }
      try {
        const body = await readJson(req);
        if (a.harness === 'grok' && a.kind === 'ide' && !a.control) {
          grok.hideIde(a.sessionId);
          scan();
          sendJson(res, 200, { ok: true, closed: 'map' });
          return;
        }
        const pane = await paneFor(a.pid, true);
        const w = windows.get(a.pid);
        const result = await stopAgent(
          { pid: a.pid, startTicks: procStart.get(a.pid), pane, window: w?.address ? w : null },
          { closeTerminal: body.closeTerminal === true },
        );
        scan();
        sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        sendJson(res, 409, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/changes$/)) && req.method === 'GET') {
      try {
        sendJson(res, 200, { ok: true, ...(await changesFor(decodeURIComponent(m[1]), url.searchParams.get('scope'))) });
      } catch (e) {
        sendJson(res, e.code === 404 ? 404 : 500, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/orders$/)) && req.method === 'POST') {
      const a = agentFrom(m[1]);
      if (!a?.key) { sendJson(res, 404, { ok: false, error: 'agent not found' }); return; }
      try {
        const body = await readJson(req);
        const id = String(body.orderId || '');
        if (body.action === 'add') {
          if (!a.control) throw new Error('Orders can only be sent to agents running in tmux');
          orders.add(a.key, body.text);
        } else if (body.action === 'remove') orders.remove(a.key, id);
        else if (body.action === 'move') orders.move(a.key, id, Number(body.by));
        else if (body.action === 'clear') orders.clear(a.key);
        else if (body.action === 'send') {
          // send it now, whatever the agent is doing (it queues up in the agent the way typing would)
          const order = orders.list(a.key).find((o) => o.id === id);
          if (!order) throw new Error('That order is gone');
          if (!orders.claim(id)) throw new Error('That order is already being sent');
          try {
            const pane = await controlPane(a);
            if (a.form) throw new Error('The agent is asking you a question; answer it in its panel first (or dismiss it)');
            if (a.permission) throw new Error('The agent is waiting for permission; allow or reject it in its panel first');
            if (parseMenu((await screen(pane)).text)) throw new Error('The agent is showing a menu; answer it first (or press Esc)');
            await sendText(pane, order.text, true, () => orders.remove(a.key, id));
          } finally {
            orders.release(id);
          }
        } else throw new Error('Unknown action');
        scan();
        sendJson(res, 200, { ok: true, orders: orders.list(a.key) });
      } catch (e) {
        sendJson(res, e.code === 409 ? 409 : 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/agents/rename' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const id = String(body.id || '');
        const key = agents.find((a) => a.id === id)?.key || (id.startsWith('sleep:') ? id.slice(6) : id);
        if (!key || !recordFor(key)) throw new Error('Agent not found');
        const name = memory.rename(key, body.name);
        memory.save(Date.now(), true);
        scan();
        sendJson(res, 200, { ok: true, name });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/prompts' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, prompts: prompts.list() });
      return;
    }
    if (p === '/api/prompts' && req.method === 'POST') {
      // the Library (lib/prompts.js): save, edit, use, delete and put back a saved prompt
      try {
        const body = await readJson(req, 128 * 1024);
        const id = String(body.id || '');
        let prompt = null;
        let removed = null;
        if (body.action === 'add') prompt = prompts.add(body);
        else if (body.action === 'edit') prompt = prompts.edit(id, { name: body.name, text: body.text, project: body.project });
        else if (body.action === 'use') prompt = prompts.use(id);
        else if (body.action === 'remove') removed = prompts.remove(id);
        else if (body.action === 'restore') prompt = prompts.restore(body.prompt);
        else throw new Error('Unknown action');
        sendJson(res, 200, { ok: true, prompt, removed, prompts: prompts.list() });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/condense' && req.method === 'POST') {
      // Condense (lib/condense.js): is the harness here, and a run of it. The page sends the chat's folder when the
      // setting says Folder's box, so a folder on an outpost was sent there (BY_DIR); the run itself needs no folder.
      // The page giving up (Cancel, Esc, the editor closed) closes the request, and that kills the run.
      try {
        const body = await readJson(req, 256 * 1024);
        const harness = String(body.harness || '');
        if (body.action === 'check') { sendJson(res, 200, condenser.check(harness)); return; }
        if (body.action !== 'run') throw new Error('Unknown action');
        const ac = new AbortController();
        res.on('close', () => { if (!res.writableEnded) ac.abort(); });
        const r = await condenser.condense({
          harness, model: String(body.model || '').trim(), instructions: String(body.instructions || '').slice(0, 8000),
          text: String(body.text || '').slice(0, 40000), signal: ac.signal,
        });
        if (!res.destroyed) sendJson(res, 200, r);
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/issues' && req.method === 'POST') {
      // the issue source (lib/issues.js): is gh usable in this folder, its issues matching a search, one as raw text.
      // A folder on an outpost was sent there (BY_DIR), so gh runs where the folder is.
      try {
        const body = await readJson(req);
        const cwd = resolveDir(body.cwd);
        let r;
        if (body.action === 'check') r = await issues.check(cwd);
        else if (body.action === 'search') r = await issues.search(cwd, String(body.q ?? '').slice(0, 300));
        else if (body.action === 'fetch') r = await issues.fetch(cwd, { n: Number(body.n), repo: body.repo ?? undefined });
        else throw new Error('Unknown action');
        sendJson(res, 200, r);
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/groups' && req.method === 'POST') {
      // make, change or break up a group of chats; the chats by id, as the page knows them (an outpost's too), or a
      // past session's, whose id is `sleep:<key>` and whose folder comes from its History row
      try {
        const body = await readJson(req);
        const g = memory.groups;
        const known = [...(combined('agents') || []), ...(combined('sleepers') || []), ...(combined('rested') || [])];
        const chatOf = (id) => {
          const hit = known.find((a) => a.id === id);
          if (hit?.key) return hit;
          const key = String(id).startsWith('sleep:') ? String(id).slice(6) : String(id);
          const past = sessions.resolve(key);
          return past ? { key: past.key, cwd: past.cwd } : null;
        };
        const chats = (Array.isArray(body.ids) ? body.ids : []).map(chatOf).filter((a) => a?.key);
        const group = String(body.group || '');
        const lotSlots = () => Object.values(memory.towns?.slots || {}).filter(Number.isInteger);
        let made = null;
        if (body.action === 'create') {
          if (!chats.length) throw new Error('Pick out the chats to group first');
          made = g.create(body.name, chats).id;
        } else if (body.action === 'add') {
          if (!g.byId(group)) throw new Error('That group is gone');
          for (const a of chats) g.add(group, a);
          if (body.sites && typeof body.sites === 'object') g.setAreaSites(group, body.sites);
        } else if (body.action === 'take') {
          for (const a of chats) g.take(a.key);
        } else if (body.action === 'rename') {
          if (g.rename(group, body.name) == null) throw new Error('That group is gone');
        } else if (body.action === 'break') {
          if (!g.remove(group)) throw new Error('That group is gone');
        } else if (body.action === 'giveArea') {
          if (!g.byId(group)) throw new Error('That group is gone');
          if (g.byId(group).area) throw new Error('It has an area already');
          const explicit = body.slot != null ? Number(body.slot) : null;
          const used = lotSlots();
          if (explicit != null && (!Number.isInteger(explicit) || explicit < 0 || explicit >= SLOTS.length || used.includes(explicit) || g.areaSlotTaken(explicit))) throw new Error('That cell is taken');
          if (!g.giveArea(group, used, explicit, body.sites && typeof body.sites === 'object' ? body.sites : null)) throw new Error('No free cell for an area');
        } else if (body.action === 'moveArea') {
          const slot = body.slot === null || body.slot === '' || body.slot === undefined ? NaN : Number(body.slot);
          if (!g.byId(group)) throw new Error('That group is gone');
          if (!g.byId(group).area) throw new Error('That group has no area');
          if (!Number.isInteger(slot) || slot < 0 || slot >= SLOTS.length) throw new Error('Too far out for an area');
          if (lotSlots().includes(slot) || g.areaSlotTaken(slot, group)) throw new Error('That cell is taken');
          if (!g.moveArea(group, slot, lotSlots())) throw new Error('That cell is taken');
        } else if (body.action === 'giveUpArea') {
          if (!g.byId(group)) throw new Error('That group is gone');
          if (!g.giveUpArea(group)) throw new Error('It has no area');
        } else if (body.action === 'areaSites') {
          if (!g.byId(group)) throw new Error('That group is gone');
          if (!g.byId(group).area) throw new Error('That group has no area');
          g.setAreaSites(group, body.sites);
        } else throw new Error('Unknown action');
        groupsChanged();
        sendJson(res, 200, { ok: true, group: made, groups: g.view() });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/terminal' && req.method === 'POST') {
      try {
        const cwd = resolveDir((await readJson(req)).cwd);
        openShell(cwd);
        sendJson(res, 200, { ok: true, cwd });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/files' && req.method === 'POST') {
      // the folder in the file manager (the Finder; on Linux, whatever xdg-open opens folders with)
      try {
        const cwd = resolveDir((await readJson(req)).cwd);
        openFiles(cwd);
        sendJson(res, 200, { ok: true, cwd });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/uploads' && req.method === 'POST') {
      try {
        const ext = IMAGE_EXT[String(req.headers['content-type'] || '').split(';')[0].trim()];
        if (!ext) throw new Error('Only PNG, JPEG, GIF and WebP pictures can be attached');
        const buf = await readBody(req, 20 * 1024 * 1024);
        if (!buf.length) throw new Error('Empty picture');
        fs.mkdirSync(UPLOADS, { recursive: true });
        const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
        const file = path.join(UPLOADS, `${stamp}-${crypto.randomBytes(3).toString('hex')}.${ext}`);
        fs.writeFileSync(file, buf);
        sendJson(res, 200, { ok: true, path: file });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/towns' && req.method === 'POST') {
      try {
        const opened = memory.towns?.park?.opened;
        if (memory.mergeTowns(await readJson(req, 512 * 1024))) publishTowns();
        if (!opened && memory.towns?.park?.opened) publishToday(); // (the first build, the park's or the city's: the tickets count from now)
        sendJson(res, 200, { ok: true });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/lots/clear' && req.method === 'POST') {
      try {
        const { cwd } = await readJson(req);
        if (agents.some((a) => lotOf(a.cwd) === cwd) || memory.view().some((s) => lotOf(s.cwd) === cwd)) throw new Error('Agents are still there; a lot clears once it is empty');
        if (!memory.clearLot(String(cwd), lotOf)) throw new Error('No such lot');
        memory.save(Date.now(), true);
        publishLots();
        sendJson(res, 200, { ok: true });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    // a folder split off its repo's lot into one of its own ({ folder, split: true }), or put back (split: false)
    if (p === '/api/lots/split' && req.method === 'POST') {
      try {
        const { folder, split } = await readJson(req);
        if (!split && !memory.splits.includes(folder)) throw new Error('That folder is not split off');
        if (split && memory.splits.includes(folder)) throw new Error('Already a lot of its own');
        memory.splits = splitLots(memory.splits, folder, !!split);
        lotsChanged();
        sendJson(res, 200, { ok: true, splits: memory.splits });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    // one lot joined onto another ({ from, to }), or split off again ({ from, to: null }): kept here, for every page
    if (p === '/api/lots/join' && req.method === 'POST') {
      try {
        const { from, to } = await readJson(req);
        if (to != null && from in memory.joins && memory.joins[from] === to) throw new Error('Already joined there');
        if (to == null && !(from in memory.joins)) throw new Error('That lot is not joined onto another');
        memory.joins = joinLots(memory.joins, from, to);
        lotsChanged();
        sendJson(res, 200, { ok: true, joins: memory.joins });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/screen$/)) && req.method === 'GET') {
      const a = agentFrom(m[1]);
      if (!a) { sendJson(res, 404, { error: 'agent not found' }); return; }
      try {
        const pane = await paneFor(a.pid);
        if (!pane) { sendJson(res, 409, { ok: false, error: 'not in tmux' }); return; }
        const history = Math.min(Math.max(Number(url.searchParams.get('history')) || 0, 0), 5000);
        const s = await screen(pane, history);
        sendJson(res, 200, { ok: true, cols: s.cols, rows: s.rows, ansi: s.ansi, menu: parseMenu(s.text), pane: pane.pane, alt: pane.alt, wheel: pane.wheel });
      } catch (e) {
        sendJson(res, 500, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if ((m = p.match(/^\/api\/agents\/([^/]+)\/input$/)) && req.method === 'POST') {
      const a = agentFrom(m[1]);
      if (!a) { sendJson(res, 404, { error: 'agent not found' }); return; }
      try {
        const body = await readJson(req);
        // Answered through opencode's service, not the pane: works unfocused, and for agents outside tmux.
        if (body.action === 'permission') {
          if (a.harness !== 'opencode' || !a.sessionId) throw new Error('Only opencode agents have permissions to answer');
          const pending = permissions.get(a.sessionId) || [];
          const perm = pending.find((p) => p.id === String(body.requestID || ''));
          if (!perm) throw new Error('That permission request is no longer waiting');
          const decision = String(body.decision || '');
          if (!['once', 'always', 'reject'].includes(decision)) throw new Error('Choose allow once, always allow, or reject');
          if (decision === 'always' && !perm.save?.length) throw new Error('This permission cannot be saved for the project');
          const message = typeof body.message === 'string' ? body.message : '';
          if (message && decision !== 'reject') throw new Error('A message goes only with a rejection');
          await opencode.replyPermission(a.sessionId, perm.id, decision, decision === 'reject' ? message : undefined);
          const rest = pending.filter((p) => p.id !== perm.id);
          if (rest.length) permissions.set(a.sessionId, rest);
          else permissions.delete(a.sessionId);
          scan();
          sendJson(res, 200, { ok: true });
          return;
        }
        if (body.action === 'form' || body.action === 'form-cancel') {
          if (a.harness !== 'opencode' || !a.sessionId) throw new Error('Only opencode agents have forms to answer');
          const form = forms.get(a.sessionId) || null;
          if (body.formID && form && String(body.formID) !== form.id) throw new Error('That question has changed; look at the screen and try again');
          if (body.action === 'form-cancel') {
            if (!form) throw new Error('There is no question waiting any more');
            await opencode.cancelForm(a.sessionId, form.id);
          } else {
            const answer = opencode.buildFormAnswer(form, body.answers);
            await opencode.replyForm(a.sessionId, form.id, answer);
          }
          forms.delete(a.sessionId);
          scan();
          sendJson(res, 200, { ok: true });
          return;
        }
        const pane = await controlPane(a);
        if (body.action === 'send') {
          const text = String(body.text ?? '');
          if (!text.trim()) throw new Error('Nothing to send');
          if (text.length > 20000) throw new Error('That message is too long (20k characters max)');
          if (a.form) throw new Error('The agent is asking you a question; answer it in its panel first (or dismiss it)');
          if (a.permission) throw new Error('The agent is waiting for permission; allow or reject it in its panel first');
          // Typed text landing on a menu would pick options by accident.
          if (parseMenu((await screen(pane)).text)) throw new Error('The agent is showing a menu; answer it first (or press Esc)');
          await sendText(pane, text, body.submit !== false);
        } else if (body.action === 'key') {
          await sendKey(pane, String(body.key));
        } else if (body.action === 'wheel') {
          await sendWheel(pane, body.dir === 'up', Number(body.n));
        } else if (body.action === 'choose') {
          await choose(pane, Number(body.n), { label: body.label ? String(body.label) : null, sig: body.sig ? String(body.sig) : null });
        } else {
          throw new Error('Unknown action');
        }
        sendJson(res, 200, { ok: true });
      } catch (e) {
        sendJson(res, e.code === 409 ? 409 : 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/history' && req.method === 'GET') {
      const liveByKey = new Map(agents.filter((a) => a.key).map((a) => [a.key, a.id]));
      const days = Math.min(30, Math.max(1, Number(url.searchParams.get('days')) || 7));
      const list = sessions.history({ days }).map((r) => named({ ...forkMarked(r), liveId: liveByKey.get(r.key) || null }));
      sendJson(res, 200, { sessions: list });
      return;
    }
    if (p === '/api/day' && req.method === 'GET') {
      try {
        const date = url.searchParams.get('date') || day.dateKey();
        day.bounds(date); // (before asking the outposts about it)
        // own=1: a hub asking for this box's own (lib/outposts.js), so not what this box has from its outposts
        const mine = url.searchParams.get('own') === '1' || !outposts.list.length;
        const d = readDay(date, mine ? [] : await outposts.dayOf(date));
        const liveByKey = new Map((mine ? agents : combined('agents') || []).filter((a) => a.key && !a.lost).map((a) => [a.key, a.id]));
        for (const s of d.sessions) s.liveId = liveByKey.get(s.key) || null;
        sendJson(res, 200, { ok: true, today: day.dateKey(), ...d });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/days' && req.method === 'GET') {
      // A range of days with the text of every turn, as /api/day gives one day: what the prompt history reads
      // (the popover and the rows' last-prompt lines). /api/week and /api/metrics keep stripping the text.
      // ?days=N&end=DATE (7 by default), or ?start=DATE&end=DATE; own=1: this box's own, for a hub (lib/outposts.js).
      try {
        const today = day.dateKey();
        const wantedEnd = url.searchParams.get('end') || today;
        day.bounds(wantedEnd); // (before asking the outposts about it)
        const end = wantedEnd > today ? today : wantedEnd;
        let dates;
        if (url.searchParams.get('start')) {
          dates = day.datesBetween(url.searchParams.get('start'), end);
          if (!dates.length) throw new Error('That range ends before it starts');
          if (dates.length > DAYS_RANGE_MAX) throw new Error(`Use a range of at most ${DAYS_RANGE_MAX} days`);
        } else {
          dates = day.rangeDates(end, Math.min(DAYS_RANGE_MAX, Math.max(1, Number(url.searchParams.get('days')) || 7)));
        }
        const mine = url.searchParams.get('own') === '1' || !outposts.list.length;
        const theirs = mine ? { days: {}, succession: {} } : await outposts.rangeDaysOf(dates);
        const days = day.readDays(dates, today, theirs.days);
        const liveByKey = new Map((mine ? agents : combined('agents') || []).filter((a) => a.key && !a.lost).map((a) => [a.key, a.id]));
        for (const d of days) for (const s of d.sessions) s.liveId = liveByKey.get(s.key) || null;
        sendJson(res, 200, {
          ok: true, today, dates,
          // a chat's sessions under one process: old key -> new key (lib/state.js `succeed`), for joining its prompts
          succession: { ...memory.successionView(), ...theirs.succession },
          days: days.filter((d) => d.date <= today).map((d) => ({ date: d.date, projects: d.projects, sessions: d.sessions })),
        });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/week' && req.method === 'GET') {
      try {
        const today = day.dateKey();
        const dates = day.weekDates(url.searchParams.get('date') || today);
        const mine = url.searchParams.get('own') === '1' || !outposts.list.length;
        const days = day.readDays(dates, today, mine ? {} : await outposts.weekOf(dates));
        const body = { ok: true, today, ...day.summarizeWeek(dates, days) };
        // sessions=1: a hub adding this box's week to its own, which needs the sessions to add them up with its own
        if (url.searchParams.get('sessions') === '1') {
          body.days = days.filter((d) => d.date <= today).map((d) => ({
            date: d.date, projects: d.projects.map((p) => ({ cwd: p.cwd, sessions: p.sessions })), sessions: d.sessions.map(day.slimSession),
          }));
        }
        sendJson(res, 200, body);
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/metrics' && req.method === 'GET') {
      try {
        const today = day.dateKey();
        // ?days=N&end=DATE (the dashboard), or ?start=DATE&end=DATE (a hub asking this box for its range).
        day.bounds(url.searchParams.get('end') || today);
        const wantedEnd = url.searchParams.get('end') || today;
        const end = wantedEnd > today ? today : wantedEnd;
        let dates;
        if (url.searchParams.get('start') && url.searchParams.get('end')) {
          dates = day.datesBetween(url.searchParams.get('start'), end);
          if (!dates.length || dates.length > 366) throw new Error('Use a range of at most 366 days');
        } else {
          const n = Math.min(366, Math.max(1, Number(url.searchParams.get('days')) || 30));
          dates = day.rangeDates(end, n);
        }
        // own=1: a hub asking for this box's own (lib/outposts.js), so not what this box has from its outposts
        const mine = url.searchParams.get('own') === '1' || !outposts.list.length;
        if (url.searchParams.get('sessions') === '1') {
          const range = day.readDays(dates, today);
          sendJson(res, 200, {
            ok: true, today, dates,
            days: range.filter((d) => d.date <= today).map((d) => ({
              date: d.date, projects: d.projects.map((p) => ({ cwd: p.cwd, project: p.project, sessions: p.sessions })), sessions: d.sessions.map(day.metricsSession),
            })),
          });
        } else {
          const days = day.readDays(dates, today, mine ? {} : await outposts.rangeOf(dates));
          // Other boxes' sessions carry the groups this box keeps; local ones were grouped as their day was read.
          if (!mine) {
            for (const d of days) {
              d.sessions = d.sessions.map((s) => {
                if (s.group) return s;
                const g = groupOf(s.key);
                return g ? { ...s, group: g.name, ...(g.hue != null ? { groupHue: g.hue } : {}) } : s;
              });
            }
          }
          sendJson(res, 200, { ok: true, today, ...day.summarizeRange(dates, days) });
        }
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/day/notes' && req.method === 'POST') {
      try {
        const { date = day.dateKey() } = await readJson(req);
        const d = readDay(String(date));
        if (!d.sessions.length) throw new Error('No agent sessions that day');
        const files = day.saveDay(d);
        sendJson(res, 200, { ok: true, date: d.date, digest: files.md, prompt: day.notesPrompt(d.date, files.md), notesDir: NOTES_DIR, name: `notes-${d.date}` });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/sessions/resume' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const key = String(body.id || '').replace(/^sleep:/, '');
        if (agents.some((a) => a.key === key)) throw new Error('That session is already running');
        const rec = recordFor(key);
        if (!rec) throw new Error('Session not found');
        const result = await sessions.resume(rec, { openTerminal: body.openTerminal !== false });
        for (const ms of [700, 2000, 5000]) setTimeout(refreshWindows, ms);
        sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/sessions/fork' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const rec = sessionRecord(body.id);
        if (!rec) throw new Error('Session not found');
        const result = await sessions.fork(rec, { openTerminal: body.openTerminal !== false, before: body.before || null });
        for (const ms of [700, 2000, 5000]) setTimeout(refreshWindows, ms);
        sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/sessions/rollback' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const rec = sessionRecord(body.id);
        if (!rec) throw new Error('Session not found');
        // A live grok CLI, omp or claude session appends to the transcript the rollback rewrites: refuse a bad cut
        // first, then stop the process, so the cut lands on a file nothing is writing. (Cursor's IDE chats are
        // refused in the plan.) The same check decides what comes back: a chat that was running is brought up on
        // the cut history; one that ended on its own in the meantime stays ended, like any other dormant chat.
        const wasRunning = rec.pid && running(rec.pid, procStart.get(rec.pid))
          && (rec.harness === 'claude' || rec.harness === 'omp' || (rec.harness === 'grok' && rec.kind === 'cli'));
        if (wasRunning) {
          await sessions.rollbackPlan(rec, { before: body.before || null, files: body.files === true });
          const pane = await paneFor(rec.pid, true);
          const w = windows.get(rec.pid);
          try {
            await stopAgent({ pid: rec.pid, startTicks: procStart.get(rec.pid), pane, window: w?.address ? w : null });
          } catch (e) {
            // It exited on its own between the check and the stop: nothing to stop, carry on with the cut.
            if (running(rec.pid, procStart.get(rec.pid))) throw e;
          }
          scan();
        }
        const result = await sessions.rollback(rec, {
          before: body.before || null, files: body.files === true, openTerminal: body.openTerminal !== false,
          revive: !!wasRunning,
        });
        if (result.session) for (const ms of [700, 2000, 5000]) setTimeout(refreshWindows, ms); // the window it came back up in
        sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        sendJson(res, e.code === 409 ? 409 : 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    // the terminal a session that's ended was in, if it's still open: { id, action: 'focus' } goes to it; 'resume' picks
    // the session up there: typed at its tmux pane's shell prompt, else onto the clipboard (or sent back, if there's no
    // clipboard: the page copies it) to paste at the window's prompt, and the window focused
    if (p === '/api/sessions/terminal' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const key = String(body.id || '').replace(/^sleep:/, '');
        if (agents.some((a) => a.key === key)) throw new Error('That session is running: Focus terminal goes to it');
        const t = memory.terms.get(key);
        const open = t && stillOpen(t, await openNow(true), takenTerminals());
        if (!open) throw new Error('Its terminal has been closed');
        if (body.action === 'resume') {
          const rec = recordFor(key);
          if (!rec) throw new Error('Session not found');
          const line = resumeLine(sessions.resumePlan(rec));
          let how = 'typed';
          if (t.pane && open.shell) await sendText({ pane: t.pane }, line, true);
          else how = (await toClipboard(line)) ? 'copied' : 'line';
          const r = how === 'line' ? {} : await focusKept(t, open); // (the page copies it first, then asks for the focus)
          for (const ms of [700, 2000, 5000]) setTimeout(refreshWindows, ms);
          sendJson(res, 200, { ok: true, how, line, workspace: open.workspace, opened: !!r.opened });
        } else {
          const r = await focusKept(t, open);
          sendJson(res, 200, { ok: true, workspace: open.workspace, tmux: t.session || null, opened: r.opened });
        }
      } catch (e) {
        sendJson(res, 409, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/sessions/dismiss' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const keys = body.all ? [...memory.sleepers.keys()] : [String(body.id || '').replace(/^sleep:/, '')];
        for (const k of keys) memory.dismiss(k);
        publishSleepers();
        publishRested(); // (its building stays standing, where a theme builds)
        sendJson(res, 200, { ok: true, dismissed: keys.length });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    // a session done with (rested): its building taken down, in the city and the park (it stays in History)
    if (p === '/api/sessions/demolish' && req.method === 'POST') {
      try {
        const body = await readJson(req);
        const key = String(body.id || '').replace(/^sleep:/, '');
        const gone = memory.demolish(key);
        if (gone) {
          publishRested(); // (first: so no page, its building still there, keeps it standing again)
          // (and where it stood, and what it was, the city's and the park's, and its look under every sheet: a resume
          // puts up a new one)
          const sheetLooks = Object.fromEntries(Object.keys(memory.towns.sheetLooks || {}).map((sheet) => [sheet, { [key]: null }]));
          if (memory.mergeTowns({ sites: { [key]: null }, rides: { [key]: null }, kinds: { [key]: null }, looks: { [key]: null }, sheetLooks })) publishTowns();
          memory.save(Date.now(), true);
        }
        sendJson(res, gone ? 200 : 404, gone ? { ok: true } : { ok: false, error: 'Nothing of that session is standing' });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p === '/api/launch/options' && req.method === 'GET') {
      // ?box=<outpost>: that box's own options, for the launch dialog when its folder is there, so it offers only
      // what that box can run (its installed harnesses, its profiles, the models it offers and folders it holds).
      // An outpost answers from its own server, which fills in its own model catalogs exactly as below, so a
      // remote box's choices come from that box's providers and credentials, not this one's.
      const boxName = url.searchParams.get('box') || '';
      const box = outposts.get(boxName);
      if (boxName && !box) { sendJson(res, 404, { ok: false, error: `Unknown box "${boxName}"` }); return; }
      if (box) {
        if (box.state !== 'up') { sendJson(res, 502, { ok: false, error: `Lost contact with ${box.name}: ${box.error || 'reconnecting'}` }); return; }
        try {
          const r = await box.ask('GET', '/api/launch/options');
          const body = r.body && typeof r.body === 'object' ? r.body : {};
          sendJson(res, r.status, {
            ...body,
            box: box.name,
            notesDir: body.notesDir ? `${box.name}:${body.notesDir}` : NOTES_DIR,
            dirs: (Array.isArray(body.dirs) ? body.dirs : []).map((d) => `${box.name}:${d}`),
          });
        } catch (e) {
          sendJson(res, 502, { ok: false, error: `Lost contact with ${box.name}: ${errMsg(e)}` });
        }
        return;
      }
      const opts = launchOptions(agents);
      await fillCatalogModels(opts); // omp/pi: every model their catalogs offer, merged over the recent ones
      const oc = opts.harnesses.find((h) => h.id === 'opencode');
      if (oc && process.env.MALKUTH_OPENCODE_MODELS == null) { // an env list replaces the suggestions, this included
        const { models, partial } = await opencode.dialogModels().catch(() => ({ models: [] }));
        if (models.length) oc.models = models; // the service's own list, for the dialog's suggestions
        if (partial) oc.modelsPartial = true; // `opencode models`' stand-in: base models only, no variants
      }
      sendJson(res, 200, { ...opts, box: '', notesDir: NOTES_DIR });
      return;
    }
    if (p === '/api/launch' && req.method === 'POST') {
      try {
        const result = await launch(await readJson(req));
        for (const ms of [700, 2000, 5000]) setTimeout(refreshWindows, ms);
        sendJson(res, 200, { ok: true, ...result });
      } catch (e) {
        sendJson(res, 400, { ok: false, error: errMsg(e) });
      }
      return;
    }
    if (p.startsWith('/api/')) { sendJson(res, 404, { error: 'not found' }); return; }
    serveStatic(p, res, req);
  } catch (e) {
    sendJson(res, 500, { error: errMsg(e) });
  }
});

// ---------- requests for an outpost's agents ----------

/**
 * A terminal window here, ssh'd into an outpost and running `cmd` there. A terminal the box has no terminfo for
 * (Ghostty's xterm-ghostty, kitty's xterm-kitty) would leave tmux refusing to start, so it falls back to xterm-256color.
 */
function sshTerminal(o, cmd) {
  return openInTerminal(['ssh', '-t', o.ssh, `infocmp "$TERM" >/dev/null 2>&1 || export TERM=xterm-256color; ${cmd}`]);
}

/** An outpost's agent, from the merged list: what the browser last saw of it. */
const remoteAgent = (id) => (combined('agents') || []).find((a) => a.id === id);

/**
 * Handles a request that's about an outpost's agent or folder: passed through to that box, or (focusing, a terminal
 * there) done here over ssh. False when it's about this box.
 */
async function outpostRoute(req, res, url) {
  const p = url.pathname;
  let m;
  if ((m = p.match(/^\/api\/agents\/([^/]+)\/([a-z]+)$/))) {
    const id = decodeURIComponent(m[1]);
    const at = splitId(id, outposts.names);
    if (!at) return false;
    const o = outposts.get(at.host);
    if (m[2] === 'focus' && req.method === 'POST') {
      const a = remoteAgent(id);
      if (!o.ssh) { sendJson(res, 409, { ok: false, error: `${o.name} is reached over http, not ssh, so there's no terminal to attach` }); return true; }
      if (!a?.control?.session) { sendJson(res, 409, { ok: false, error: `This agent isn't in tmux on ${o.name}, so there's nothing to attach to` }); return true; }
      sshTerminal(o, `exec tmux attach-session -t ${shq(`=${a.control.session}`)}`);
      sendJson(res, 200, { ok: true, opened: true, attached: o.name });
      return true;
    }
    if (o.state !== 'up') { sendJson(res, 502, { ok: false, error: `Lost contact with ${o.name}: ${o.error || 'reconnecting'}` }); return true; }
    const body = req.method === 'POST' ? await readBody(req, 64 * 1024) : null;
    o.forward(req, res, `/api/agents/${encodeURIComponent(at.id)}/${m[2]}${url.search}`, body);
    return true;
  }
  if (p === '/api/uploads' && req.method === 'POST') {
    // a picture for an agent on an outpost is saved there, where the agent can read it
    const at = splitId(url.searchParams.get('for'), outposts.names);
    if (!at) return false;
    outposts.get(at.host).forward(req, res, '/api/uploads', await readBody(req, 20 * 1024 * 1024));
    return true;
  }
  const BY_ID = ['/api/agents/rename', '/api/sessions/resume', '/api/sessions/fork', '/api/sessions/rollback', '/api/sessions/dismiss', '/api/sessions/demolish'];
  const BY_DIR = ['/api/lots/clear', '/api/terminal', '/api/launch', '/api/files', '/api/issues', '/api/condense'];
  if ((BY_ID.includes(p) || BY_DIR.includes(p)) && req.method === 'POST') {
    const raw = await readBody(req, p === '/api/condense' ? 256 * 1024 : 64 * 1024);
    let body;
    try { body = JSON.parse(raw.toString('utf8') || '{}'); } catch { sendJson(res, 400, { ok: false, error: 'Bad JSON' }); return true; }
    const at = BY_ID.includes(p) ? splitId(body.id, outposts.names) : splitDir(body.cwd, outposts.names);
    if (!at) {
      req.malkuthBody = body; // already read: the local handler takes it from here
      return false;
    }
    const o = outposts.get(at.host);
    if (p === '/api/files') {
      // its folder's on that box, not this one: there's no file manager here can show it
      sendJson(res, 409, { ok: false, error: `That folder is on ${o.name}: open a terminal there instead (Terminal here)` });
      return true;
    }
    if (p === '/api/terminal') {
      if (!o.ssh) { sendJson(res, 409, { ok: false, error: `${o.name} is reached over http, not ssh` }); return true; }
      sshTerminal(o, `cd -- ${shq(at.dir)} && exec "\${SHELL:-/bin/sh}" -l`);
      sendJson(res, 200, { ok: true, cwd: body.cwd });
      return true;
    }
    if (o.state !== 'up') { sendJson(res, 502, { ok: false, error: `Lost contact with ${o.name}: ${o.error || 'reconnecting'}` }); return true; }
    if (p === '/api/launch' || p === '/api/sessions/resume' || p === '/api/sessions/fork') {
      // started in tmux there, with no window (it has no screen to put one on); a window here attaches over ssh
      const r = await o.ask('POST', p, { ...body, ...(p === '/api/launch' ? { cwd: at.dir } : { id: at.id }), openTerminal: false });
      if (r.body.ok && r.body.session && body.openTerminal !== false && o.ssh) {
        sshTerminal(o, `exec tmux attach-session -t ${shq(`=${r.body.session}`)}`);
      }
      sendJson(res, r.status, r.body.ok && r.body.cwd ? { ...r.body, cwd: `${o.name}:${r.body.cwd}` } : r.body);
      return true;
    }
    const fwd = Buffer.from(JSON.stringify(BY_ID.includes(p) ? { ...body, id: at.id } : { ...body, cwd: at.dir }));
    // a Condense run may take its two minutes there
    o.forward({ method: 'POST', headers: { 'content-type': 'application/json' } }, res, p, fwd, p === '/api/condense' ? { timeout: 130e3 } : {});
    return true;
  }
  return false;
}

setInterval(() => { for (const res of streams) res.write(': ping\n\n'); }, 15000);

scan();
setInterval(scan, SCAN_MS);
outposts.start();
outposts.keepDays(); // (their days, kept here too: lib/outposts.js)
refreshWindows();
setInterval(refreshWindows, WINDOW_MS);
setInterval(refreshMenus, 2000);
setInterval(refreshForms, 2000);
setInterval(refreshPermissions, 2000);
setTimeout(refreshGit, 1500);
setInterval(refreshGit, 10000);
setInterval(() => memory.save(Date.now()), 3000);
day.keepDays();

// Agent time per project so far today, for the signs on the lots, and what the themes build from it: each session's
// working time today and each project's time since malkuth started keeping days, and when each prompt of the day was
// sent (the park puts up a building for each). Re-reads only the logs that changed.
function publishToday() {
  try {
    const d = day.readDay(day.dateKey());
    const byKey = new Map(d.sessions.map((x) => [x.key, x]));
    const prompts = (s) => (s?.turns || []).filter((t) => t.prompt).map((t) => t.t);
    const tools = (s) => (s?.turns || []).filter((t) => t.prompt).map((t) => t.tool || null);
    const work = Object.fromEntries(d.projects.map((p) => [p.cwd, p.sessions.map((k) => [k, byKey.get(k)?.activeMs || 0, byKey.get(k)?.model || null, prompts(byKey.get(k)), tools(byKey.get(k))])]));
    const allTime = day.allTime(d);
    // what the tickets you build with are earned from (the park's and the city's: one balance): the prompts sent and
    // tool calls made since you first built, in either
    const opened = memory.towns?.park?.opened;
    const parkEarned = opened ? day.workSince(opened, d) : { prompts: 0, tools: 0 };
    const costs = opencode.costsByDirectory(homeLot);
    const t = { date: d.date, projects: Object.fromEntries(d.projects.map((p) => [p.cwd, p.agentMs])), work, allTime, parkEarned,
      ...(Object.keys(costs).length ? { costs } : {}) };
    const json = JSON.stringify(t);
    if (json === todayJson) return;
    todayJson = json;
    publish('today', t);
  } catch (e) { warnOnce('today', e); }
}
setTimeout(publishToday, 5000);
setInterval(publishToday, 60e3);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    outposts.stop();
    memory.save(Date.now(), true);
    process.exit(0);
  });
}

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Try --port <n>.` : e);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const url = `http://${WILDCARD ? '127.0.0.1' : bracket(HOST)}:${PORT}`;
  const counts = agents.reduce((acc, a) => ({ ...acc, [a.harness]: (acc[a.harness] || 0) + 1 }), {});
  const summary = Object.entries(counts).map(([h, n]) => `${n} ${h}`).join(', ') || 'no agents yet';
  const asleep = memory.sleepers.size ? `, ${memory.sleepers.size} asleep from last time` : '';
  console.log(`malkuth → ${url}   (${summary}${asleep})`);
  console.log(`memory: ${STATE_FILE}`);
  if (HOST !== '127.0.0.1' && HOST !== 'localhost' && HOST !== '::1') {
    const names = [...new Set([...ALLOWED_HOSTS].map((h) => h.replace(/:\d+$/, '')))];
    console.log(`listening on ${HOST}; answering only requests addressed to ${names.join(', ')}`);
  }
  if (argv.includes('--open')) execFile(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], () => {});
});
