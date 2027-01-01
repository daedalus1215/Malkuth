// malkuth's memory across restarts: which agents were running, so the map can come back as it was.
//
// The file is rewritten every few seconds while anything changes, and every 30s regardless (so its
// timestamp tracks when malkuth last ran). On start, agents that were running last time, or that died
// within GRACE_MS of malkuth stopping (a reboot kills everything in no particular order), and aren't
// running now come back as sleepers. Agents you close while malkuth is watching just go to history.
//
// It also remembers each project folder agents have worked in (a lot on the map), so the lot stays after its
// last agent stops: for LOT_KEEP_MS after an agent was last seen there, or until you clear it. Folders of one repo
// share a lot unless you split one off, and you can join one lot onto another (lib/lots.js): both are kept here too.
//
// And the terminal each session ran in (lib/terminals.js), by session key, so a window left open after its agent exits
// can be found again, across a restart too: kept while it's open, for KEEP_MS at most.
//
// And the names you've given agents, by session key, so a rename outlives the process: it comes back with the
// sleeper, the resume, and in History. A name is kept for NAME_KEEP_MS after its agent was last seen.
//
// And how long each session has actually worked: its busy scans added up (thinking, tools, writing back — the idle
// waits aren't counted), carried across sleeps and resumes, and across restarts too. The scan puts it on the agent,
// so the chat menu and the panel can show it.
//
// And the succession of keys a chat went through under one process (a /clear): the old key → the new one, beside the
// names and kept as long as they are, so the prompt history can show a chat across its sessions. The last prompt of
// the old session is carried over to the new key until it says something itself.
//
// And the groups of chats you've made (lib/groups.js), so every page and box sees the same ones.
//
// And every session that's done with (rested): closed while malkuth watched, put to rest, or asleep past KEEP_MS, if it
// did any work. The themes that build (the city's towers, the park's rides) leave its building standing, so the town
// builds up over the days; the others don't show them. Kept till you take its building down (demolish), or resume it
// (it's live again, and when it's done again it's rested again). REST_MAX at most, the oldest going first.
import fs from 'node:fs';
import path from 'node:path';
import { HOME } from './util.js';
import { keyOf, resolve } from './sessions.js';
import { emptyTowns, mergeTowns } from './towns.js';
import { spreadTownsOnce } from './park-spread.js';
import { Groups } from './groups.js';
// malkuth-bridge:begin
import net from 'node:net';
// malkuth-bridge:end

// (the park's rides, for spreadTownsOnce: what you can build that's a ride, and so takes a ride's ground)
const PARK_RIDES = new Set(['ferris', 'carousel', 'teacups', 'swing', 'droptower', 'pirateship', 'bumpercars', 'helterskelter',
  'octopus', 'coaster', 'dinocoaster', 'logflume', 'haunted']);

const DIR = path.join(process.env.XDG_STATE_HOME || path.join(HOME, '.local/state'), 'malkuth');
const FILE = path.join(DIR, 'memory.json');
const GRACE_MS = 2 * 60e3;
const KEEP_MS = 7 * 86400e3;
export const LOT_KEEP_MS = 14 * 86400e3;
const NAME_KEEP_MS = 60 * 86400e3;
const REST_MAX = 3000;
export const NAME_MAX = 80;
const BUSY = new Set(['thinking', 'tool', 'responding']);
const WORKED_CAP_MS = 60e3; // (a stalled scan or a jumped clock: don't count the whole gap as work)

function liveRecord(a, now) {
  return {
    key: keyOf(a),
    harness: a.harness,
    sessionId: a.sessionId,
    transcript: a.transcript || null,
    dbFile: a.dbFile || null,
    cwd: a.cwd,
    homeCwd: a.homeCwd || null,
    project: a.project,
    name: a.name,
    title: a.title || null,
    ownTitle: a.renamed ? a.ownTitle || null : a.title || null,
    model: a.model || null,
    provider: a.provider || null,
    profile: a.profile || null,
    branch: a.branch || null,
    lastPrompt: a.lastPrompt || null,
    question: a.question || null,
    state: a.state,
    activity: a.activity,
    lastActivityAt: a.lastActivityAt || null,
    startedAt: a.startedAt || null,
    tokensUsed: a.tokensUsed || null,
    cost: a.cost ?? null,
    costEstimated: a.cost != null ? !!a.costEstimated : null,
    tmuxSession: a.control?.session || null,
    seenAt: now,
  };
}

/** A session that's done with, as kept for the building it leaves (rested): what's drawn, named, and resumed from. */
function restRecord(r, now, was) {
  const keep = ['key', 'harness', 'sessionId', 'transcript', 'dbFile', 'cwd', 'homeCwd', 'project', 'name', 'title', 'ownTitle',
    'model', 'provider', 'profile', 'branch', 'lastPrompt', 'lastActivityAt', 'startedAt', 'tokensUsed', 'cost', 'costEstimated', 'workedMs', 'host'];
  const out = Object.fromEntries(keep.filter((k) => r[k] != null).map((k) => [k, r[k]]));
  out.restedAt = was?.restedAt || now; // (when it was first done with: the order they're kept in)
  return out;
}
/** Whether a session did anything worth a building: a prompt, or tokens used. */
const worked = (r) => !!(r?.lastPrompt || r?.tokensUsed > 0);

/**
 * A rested session, in the shape the UI shows: as a sleeper (its id too, `sleep:<key>`, a past session's, as History's),
 * but rested: its building stands, and it's not in the list.
 */
function restedView(r) {
  return {
    ...r,
    id: `sleep:${r.key}`,
    asleep: true,
    rested: true,
    state: 'rested',
    reason: 'rested',
    outcome: 'finished',
    activity: 'Done with',
    stateSince: r.restedAt,
    subagents: [],
    control: null,
    window: null,
  };
}

/** A remembered agent, in the shape the UI shows for sleepers. */
function sleeperView(r) {
  const outcome = BUSY.has(r.state) ? 'mid-task' : r.state === 'blocked' ? 'blocked' : r.state === 'error' ? 'error' : r.question ? 'asked' : 'finished';
  let activity = r.activity || '';
  if (outcome === 'mid-task') activity = `Was working: ${activity}`;
  else if (outcome === 'finished') activity = activity && activity !== 'Ready for a task' ? `Finished: ${activity}` : 'Was idle';
  return {
    ...r,
    id: `sleep:${r.key}`,
    asleep: true,
    state: 'asleep',
    outcome,
    activity,
    stateSince: r.lastActivityAt || r.sleptAt,
    subagents: [],
    control: null,
    window: null,
  };
}

export class Memory {
  constructor() {
    this.live = new Map();
    this.ended = new Map();
    this.sleepers = new Map();
    this.woken = false;
    this.savedSig = '';
    this.savedAt = 0;
    let saved = null;
    try { saved = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* first run */ }
    this.prev = { at: saved?.updatedAt || 0, live: saved?.live || {}, ended: saved?.ended || {} };
    for (const [k, r] of Object.entries(saved?.sleepers || {})) this.sleepers.set(k, r);
    this.rested = new Map(Object.entries(saved?.rested || {}).filter(([, r]) => r && typeof r === 'object')); // session key -> restRecord
    this.lots = new Map(Object.entries(saved?.lots || {}));
    this.names = new Map(Object.entries(saved?.names || {}));
    // old key -> { to, at }: a chat's sessions under one process (/clear); and key -> { prompt, at }: the last prompt
    // carried over to a session that hasn't said anything yet
    this.succession = new Map(Object.entries(saved?.succession || {}).filter(([k, v]) => k && v && typeof v.to === 'string'));
    this.carried = new Map(Object.entries(saved?.carried || {}).filter(([k, v]) => k && v && typeof v.prompt === 'string'));
    this.joins = saved?.joins && typeof saved.joins === 'object' ? { ...saved.joins } : {}; // lot -> the lot it's joined onto
    this.terms = new Map(Object.entries(saved?.terms || {})); // session key -> the terminal it ran in
    this.groups = new Groups(saved?.groups); // groups of chats (lib/groups.js)
    this.splits = Array.isArray(saved?.splits) ? saved.splits.filter((s) => typeof s === 'string') : []; // folders off their repo's lot
    // the town (lib/towns.js): kept here, so every page sees the same map
    this.towns = { ...emptyTowns(), ...(saved?.towns || {}) };
    // (the park's rides put down under its old, smaller plots: spread out to the new ones, once)
    this.towns = spreadTownsOnce(this.towns, (k) => PARK_RIDES.has(k));
  }

  /** What a page sent of its town, merged in; true if anything changed (then saved at once). */
  mergeTowns(incoming, now = Date.now()) {
    const r = mergeTowns(this.towns, incoming);
    if (!r.changed) return false;
    this.towns = r.towns;
    this.save(now, true); // (its changes are in fields the save's signature leaves out)
    return true;
  }

  /** The name you gave the session with this key, if any. */
  nameOf(key) {
    return (key && this.names.get(key)?.name) || null;
  }

  /** Names a session (an empty name gives it back the harness's own). Returns the name it now has. */
  rename(key, name, now = Date.now()) {
    const n = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (n) this.names.set(key, { name: n, at: now });
    else this.names.delete(key);
    for (const map of [this.sleepers, this.ended, this.live, this.rested]) {
      const r = map.get(key);
      if (!r) continue;
      const own = 'ownTitle' in r ? r.ownTitle : r.title; // the harness's own title, under any rename
      map.set(key, { ...r, ownTitle: own, title: n || own || null });
    }
    return n || null;
  }

  /**
   * The same agent in a new session (Claude's /clear starts one): it keeps the name you gave it, unless the new
   * session has one of its own already, and the site its building was put on. Returns the name it carries, or null.
   */
  follow(fromKey, toKey, now = Date.now()) {
    const name = this.nameOf(fromKey);
    if (!toKey || fromKey === toKey) return null;
    this.followSite(fromKey, toKey);
    if (!name || this.names.has(toKey)) return null;
    this.names.set(toKey, { name, at: now });
    return name;
  }

  /**
   * The same chat's next session, when it's one malkuth has never seen: a /clear, not a /resume onto an older session
   * (which keeps its own prompts, unspliced). The old key is recorded as succeeding to the new one, the old record's
   * last prompt is carried over until the new session says something, and the site goes with it. False if not fresh.
   */
  succeed(fromKey, toKey, now = Date.now()) {
    if (!toKey || fromKey === toKey || !this.freshKey(toKey)) return false;
    this.succession.set(fromKey, { to: toKey, at: now });
    const was = this.get(fromKey);
    if (was?.lastPrompt) this.carried.set(toKey, { prompt: was.lastPrompt, at: now });
    this.followSite(fromKey, toKey);
    return true;
  }

  /** Whether malkuth knows nothing yet of this session: no record, name, group, site, ride or succession, and no transcript that has been asked anything. */
  freshKey(key) {
    if (!key) return false;
    if (this.get(key) || this.names.has(key) || this.succession.has(key) || this.groups.of(key) || this.groups.areaSiteOf(key) || this.towns.sites?.[key] || this.towns.rides?.[key]) return false;
    try { return !resolve(key)?.lastPrompt; } catch { return false; } // (can't tell: leave it be)
  }

  /** The last prompt carried over to a session that hasn't said anything yet (the scan puts it on the agent). */
  lastPromptOf(key) {
    return this.carried.get(key)?.prompt || null;
  }

  /** A session has a last prompt of its own: nothing is carried over to it any more. */
  ownPrompt(key) {
    this.carried.delete(key);
  }

  /**
   * A site's building goes with its chat to the chat's new key, and so does the park's ride where it was put (Park's
   * site: docs/specs/chat-list.md §9.3). False if it had neither, or the new key has its own.
   */
  followSite(fromKey, toKey) {
    if (!fromKey || !toKey || fromKey === toKey) return false;
    let moved = false;
    for (const part of ['sites', 'rides', 'motes']) { // (and where its mote was put, on Matter)
      const kept = this.towns[part] || {};
      if (!kept[fromKey] || kept[toKey]) continue;
      const next = { ...kept, [toKey]: kept[fromKey] };
      delete next[fromKey];
      this.towns = { ...this.towns, [part]: next };
      moved = true;
    }
    if (this.groups?.followAreaSite(fromKey, toKey)) moved = true;
    return moved;
  }

  /** For the prompt history: old key → new key, as recorded. */
  successionView() {
    return Object.fromEntries([...this.succession].map(([from, v]) => [from, v.to]));
  }

  /** Call after every scan with the live agents. */
  observe(agents, now) {
    const liveNow = new Map();
    for (const a of agents) {
      const k = keyOf(a);
      if (!k) continue;
      const r = liveRecord(a, now);
      // The time it has actually worked, added up over the scans it's been busy. Each scan interval counts as work
      // when the scan before it found it busy (so a gap that starts busy counts, one that starts idle doesn't), and
      // the total comes from the record it had before (asleep, rested, ended, or the last run's): so it survives
      // sleeps, resumes and restarts.
      const prior = this.live.get(k);
      const seed = prior || this.ended.get(k) || this.sleepers.get(k) || this.rested.get(k) || this.prev.live[k];
      const delta = prior && BUSY.has(prior.state) ? Math.min(now - prior.seenAt, WORKED_CAP_MS) : 0;
      r.workedMs = (seed?.workedMs || 0) + delta;
      a.workedMs = r.workedMs; // (goes out with the scan, so the menu and the panel can show it)
      liveNow.set(k, r);
    }
    if (!this.woken) {
      this.woken = true;
      const candidates = { ...this.prev.ended, ...this.prev.live };
      for (const [k, r] of Object.entries(candidates)) {
        if (liveNow.has(k) || this.sleepers.has(k)) continue;
        if (r.endedAt && this.prev.at - r.endedAt > GRACE_MS) continue;
        this.sleepers.set(k, { ...r, sleptAt: r.endedAt || this.prev.at, reason: 'stopped' });
      }
    }
    for (const [k, r] of this.live) {
      if (liveNow.has(k)) continue;
      this.ended.set(k, { ...r, endedAt: now });
      this.rest(k, r, now); // (closed while we watched: done with, its building left standing)
    }
    for (const k of liveNow.keys()) {
      this.sleepers.delete(k); // resumed: awake again
      this.ended.delete(k);
      this.rested.delete(k);
    }
    for (const [k, r] of this.ended) if (now - r.endedAt > GRACE_MS * 2) this.ended.delete(k);
    for (const [k, r] of this.sleepers) {
      if (now - (r.sleptAt || 0) <= KEEP_MS) continue;
      this.sleepers.delete(k);
      this.rest(k, r, now); // (asleep a week: done with too)
    }
    this.live = liveNow;
    for (const a of agents) {
      if (a.cwd && a.cwd !== '?') this.lots.set(a.cwd, { cwd: a.cwd, project: a.project || path.basename(a.cwd), lastSeen: now });
    }
    for (const [k, l] of this.lots) if (now - (l.lastSeen || 0) > LOT_KEEP_MS) this.lots.delete(k);
    for (const [k, t] of this.terms) if (!liveNow.has(k) && now - (t.seenAt || 0) > KEEP_MS) this.terms.delete(k);
    for (const [k, n] of this.names) {
      if (liveNow.has(k) || this.sleepers.has(k) || this.rested.has(k)) n.at = now;
      else if (now - (n.at || 0) > NAME_KEEP_MS) this.names.delete(k);
    }
    // a succession is kept as long as a name is; a carried prompt only matters while the session is about
    for (const [k, v] of this.succession) {
      if (liveNow.has(k) || this.sleepers.has(k) || this.rested.has(k)) v.at = now;
      else if (now - (v.at || 0) > NAME_KEEP_MS) this.succession.delete(k);
    }
    for (const [k, c] of this.carried) {
      if (liveNow.has(k)) c.at = now;
      else if (now - (c.at || 0) > NAME_KEEP_MS) this.carried.delete(k);
    }
  }

  /** Project folders to keep a lot for, whether or not an agent is there now. */
  lotsView() {
    return [...this.lots.values()].sort((a, b) => a.cwd.localeCompare(b.cwd));
  }

  /** Forgets the folders whose lot is `key` (under `lotOf`), so the lot goes; false if there were none. */
  clearLot(key, lotOf = (cwd) => cwd) {
    let any = false;
    for (const cwd of [...this.lots.keys()]) if (cwd === key || lotOf(cwd) === key) any = this.lots.delete(cwd) || any;
    return any;
  }

  get(key) {
    return this.sleepers.get(key) || this.ended.get(key) || this.live.get(key) || this.rested.get(key) || null;
  }

  /** Puts a sleeper to rest: it's done with, and leaves its building standing (rested). False if it wasn't asleep. */
  dismiss(key, now = Date.now()) {
    const r = this.sleepers.get(key);
    if (!r) return false;
    this.sleepers.delete(key);
    this.rest(key, r, now);
    return true;
  }

  /** Keeps session key as done with (rested), if it did any work: its record, as it was last seen. */
  rest(key, r, now = Date.now()) {
    if (!key || !worked(r)) return false;
    this.rested.set(key, restRecord({ ...r, key }, now, this.rested.get(key)));
    if (this.rested.size > REST_MAX) {
      const old = [...this.rested].sort((a, b) => (a[1].restedAt || 0) - (b[1].restedAt || 0));
      for (const [k] of old.slice(0, this.rested.size - REST_MAX)) this.rested.delete(k);
    }
    return true;
  }

  /** Takes a rested session's building down: it's forgotten here (it stays in History). False if it wasn't rested. */
  demolish(key) {
    return this.rested.delete(key);
  }

  view() {
    return [...this.sleepers.values()].map(sleeperView).sort((a, b) => (b.lastActivityAt || 0) - (a.lastActivityAt || 0));
  }

  /** The sessions done with (rested), oldest first: not the ones live or asleep again (they show as that). */
  restedView() {
    return [...this.rested.values()].filter((r) => !this.live.has(r.key) && !this.sleepers.has(r.key))
      .sort((a, b) => (a.restedAt || 0) - (b.restedAt || 0)).map(restedView);
  }

  save(now, force = false) {
    if (!this.woken) return; // never overwrite the last run's memory before we've read it
    const body = {
      live: Object.fromEntries(this.live),
      ended: Object.fromEntries(this.ended),
      sleepers: Object.fromEntries(this.sleepers),
      rested: Object.fromEntries(this.rested),
      lots: Object.fromEntries(this.lots),
      names: Object.fromEntries(this.names),
      succession: Object.fromEntries(this.succession),
      carried: Object.fromEntries(this.carried),
      joins: this.joins,
      splits: this.splits,
      terms: Object.fromEntries(this.terms),
      towns: this.towns,
      groups: this.groups.toJSON(),
    };
    // Timestamps that move on every scan don't count as a change (the 30s save keeps them fresh enough).
    const sig = JSON.stringify(body, (k, v) => (k === 'seenAt' || k === 'lastSeen' || k === 'at' ? undefined : v));
    if (!force && sig === this.savedSig && now - this.savedAt < 30e3) return;
    try {
      fs.mkdirSync(DIR, { recursive: true });
      const tmp = `${FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ version: 1, updatedAt: now, ...body }));
      fs.renameSync(tmp, FILE);
      this.savedSig = sig;
      this.savedAt = now;
    } catch { /* read-only home? keep running */ }
  }
}

export const STATE_FILE = FILE;
// malkuth-bridge:begin
// The bridge from grigori, Malkuth's old name: temporary, and taken out with every region marked like this one once
// every box has moved. At start, before the memory is read: with no malkuth state folder yet and a grigori one beside
// it, grigori's is copied, never moved or changed, with village.json as memory.json and the town's dead keys left
// behind. Only while nothing holds the port: a start that's about to fail on it (grigori still running there) mustn't
// make the copy, or the start that gets the port would find it made and miss what grigori wrote in between. Nor may it
// make malkuth's folder some other way, so server.js stops a 'held' start before anything can.

/** The town's keys that only Game flow kept (its buildings and their day, its soldiers and their rally points). */
const DEAD_TOWN_KEYS = ['lots', 'troops', 'brally', 'date'];

/** Whether port on host is free to take: taken for a moment, and let go. */
function portFree(port, host) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen({ port, host, exclusive: true }, () => probe.close(() => resolve(true)));
  });
}

/**
 * Copies grigori's state folder (from) to malkuth's (to), as above: folders and files only (the tunnels' sockets are
 * made again each run), into a folder beside it that's renamed into place once whole. Returns what it did: 'copied',
 * 'held' (the port's taken, so nothing yet) or 'none' (malkuth's folder is there already, or there's no grigori one).
 */
export async function bridgeState({ port, host = '127.0.0.1', to = DIR, from = path.join(DIR, '../grigori') }) {
  if (fs.existsSync(to) || !fs.existsSync(from)) return 'none';
  if (!(await portFree(port, host))) return 'held';
  const tmp = `${to}.bridge-${process.pid}`;
  try {
    const plain = (src) => { const s = fs.lstatSync(src); return s.isDirectory() || s.isFile(); };
    fs.cpSync(from, tmp, { recursive: true, preserveTimestamps: true, filter: plain });
    const old = path.join(tmp, 'village.json');
    if (fs.existsSync(old)) {
      let text = fs.readFileSync(old, 'utf8');
      try {
        const saved = JSON.parse(text);
        if (saved?.towns && typeof saved.towns === 'object') for (const k of DEAD_TOWN_KEYS) delete saved.towns[k];
        text = JSON.stringify(saved);
      } catch { /* not JSON: it comes as it is, and the memory reads it as grigori's would have */ }
      fs.writeFileSync(path.join(tmp, 'memory.json'), text);
      fs.rmSync(old);
    }
    fs.renameSync(tmp, to);
  } catch (e) {
    fs.rmSync(tmp, { recursive: true, force: true });
    throw e;
  }
  return 'copied';
}
// malkuth-bridge:end
