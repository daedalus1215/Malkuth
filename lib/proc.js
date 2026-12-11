// Thin, read-only helpers over the process table: Linux /proc, or `ps`/`lsof` on macOS.
//
// Every process carries a `startTicks`: an opaque start-time token that, with the pid, names *this* process and not
// one the kernel later hands the same pid to. On Linux it's the kernel's start tick; on macOS it's the `lstart`
// string, which is also what Claude writes to its registry as `procStart` there.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

export const DARWIN = process.platform === 'darwin';

// ---------- Linux: /proc ----------

const CLK_TCK = 100; // USER_HZ; 100 on every mainstream Linux build
let bootMs = null;

function bootTimeMs() {
  if (bootMs == null) {
    try {
      const m = fs.readFileSync('/proc/stat', 'utf8').match(/^btime (\d+)/m);
      bootMs = m ? Number(m[1]) * 1000 : 0;
    } catch { bootMs = 0; }
  }
  return bootMs;
}

function linuxStat(pid) {
  try {
    const s = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
    const close = s.lastIndexOf(')');
    const comm = s.slice(s.indexOf('(') + 1, close);
    const f = s.slice(close + 2).split(' ');
    // f[0] is field 3 (state); starttime is field 22 -> f[19]; utime/stime fields 14/15 -> f[11]/f[12]
    return {
      pid: Number(pid),
      comm,
      state: f[0],
      ppid: Number(f[1]),
      startTicks: Number(f[19]),
      cpuTicks: Number(f[11]) + Number(f[12]),
    };
  } catch {
    return null;
  }
}

const linuxStartedAt = (stat) => bootTimeMs() + (stat.startTicks * 1000) / CLK_TCK;

function linuxCmdline(pid) {
  try {
    return fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0').filter(Boolean);
  } catch {
    return [];
  }
}

function linuxSnapshot() {
  let names;
  try { names = fs.readdirSync('/proc'); } catch { return []; }
  const out = [];
  for (const n of names) {
    if (n.charCodeAt(0) < 48 || n.charCodeAt(0) > 57) continue;
    const st = linuxStat(n);
    if (!st || st.state === 'Z') continue;
    const argv = linuxCmdline(n);
    if (!argv.length) continue; // kernel threads
    out.push({ ...st, argv, startedAt: linuxStartedAt(st) });
  }
  return out;
}

// ---------- macOS: ps / lsof ----------
// One `ps -ax` (~50ms) gives the whole table; it's cached briefly so walking a process tree doesn't fork per hop.
// `command=` joins the arguments with spaces, so argv here is a best-effort split: fine for spotting a harness and
// its flags, not for arguments that contain spaces.

const PS_COLS = ['pid=', 'ppid=', 'stat=', 'tty=', 'lstart=', 'command='];
// "  123  1 S    ttys003  Fri Nov  6 14:45:00 2026 /usr/bin/foo --bar"
const PS_LINE = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(\w{3} \w{3} [ \d]\d \d\d:\d\d:\d\d \d{4})\s+(.*)$/;
const TABLE_MS = 400;
let table = { at: 0, rows: new Map() };

export function parsePs(text) {
  const rows = new Map();
  for (const line of text.split('\n')) {
    const m = line.match(PS_LINE);
    if (!m) continue;
    const argv = m[6].split(' ').filter(Boolean);
    const startedAt = Date.parse(m[5]);
    const app = m[6].match(/^\S*?\/([^/]+)\.app\//)?.[1] || null; // "Visual Studio Code" for a GUI app's process
    rows.set(Number(m[1]), {
      pid: Number(m[1]),
      ppid: Number(m[2]),
      state: m[3][0], // first letter: S, R, Z…
      tty: m[4] === '??' ? null : m[4],
      startTicks: m[5], // lstart, verbatim: Claude's registry stores the same string as procStart
      startedAt: Number.isFinite(startedAt) ? startedAt : 0,
      cpuTicks: 0,
      comm: app || (argv[0] || '').split('/').pop(),
      app,
      argv,
    });
  }
  return rows;
}

function macTable(fresh = false) {
  if (!fresh && Date.now() - table.at < TABLE_MS) return table.rows;
  let rows = new Map();
  try {
    rows = parsePs(execFileSync('ps', ['-axo', PS_COLS.join(','), '-ww'], { encoding: 'utf8', maxBuffer: 32 << 20 }));
  } catch { /* ps missing?! keep the old table */ rows = table.rows; }
  table = { at: Date.now(), rows };
  return rows;
}

function macStat(pid) {
  const hit = macTable().get(Number(pid));
  if (hit) return hit;
  // Not in the cached table: it may have started since (a child spawned a moment ago), so look once more.
  return Date.now() - table.at > 20 ? macTable(true).get(Number(pid)) || null : null;
}

const cwdCache = new Map(); // pid -> { token, at, cwd }
const CWD_MS = 15000;

/** `lsof` is slow (~100ms), so the answer is kept for a while per process. */
function macCwd(pid) {
  const st = macStat(pid);
  if (!st) return null;
  const hit = cwdCache.get(st.pid);
  if (hit && hit.token === st.startTicks && Date.now() - hit.at < CWD_MS) return hit.cwd;
  let cwd = null;
  try {
    const out = execFileSync('lsof', ['-a', '-p', String(st.pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8', timeout: 4000, stdio: ['ignore', 'pipe', 'ignore'] });
    cwd = out.split('\n').find((l) => l.startsWith('n/'))?.slice(1) || null;
  } catch { /* gone, or not ours */ }
  cwdCache.set(st.pid, { token: st.startTicks, at: Date.now(), cwd });
  if (cwdCache.size > 500) for (const k of cwdCache.keys()) { if (!macTable().has(k)) cwdCache.delete(k); }
  return cwd;
}

function macEnvVar(pid, key) {
  try {
    // `ps -E` appends the environment to the command line (for your own processes).
    const out = execFileSync('ps', ['-Eww', '-o', 'command=', '-p', String(pid)], { encoding: 'utf8', timeout: 4000 });
    const m = out.match(new RegExp(`(?:^|\\s)${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=(\\S*)`));
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function macOpenFiles(pid) {
  try {
    const out = execFileSync('lsof', ['-p', String(pid), '-Fn'], { encoding: 'utf8', timeout: 4000, maxBuffer: 16 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
    return out.split('\n').filter((l) => l.startsWith('n/')).map((l) => l.slice(1));
  } catch {
    return [];
  }
}

// ---------- the shared surface ----------

export function readStat(pid) {
  return DARWIN ? macStat(pid) : linuxStat(pid);
}

export function startedAtMs(stat) {
  return DARWIN ? stat.startedAt : linuxStartedAt(stat);
}

export function cmdline(pid) {
  return DARWIN ? macStat(pid)?.argv || [] : linuxCmdline(pid);
}

export function cwdOf(pid) {
  if (DARWIN) return macCwd(pid);
  try { return fs.readlinkSync(`/proc/${pid}/cwd`); } catch { return null; }
}

export function ttyName(pid) {
  if (DARWIN) return macStat(pid)?.tty ?? null;
  try {
    const l = fs.readlinkSync(`/proc/${pid}/fd/0`);
    return l.startsWith('/dev/') ? l.slice(5) : null;
  } catch {
    return null;
  }
}

export function envVar(pid, key) {
  if (DARWIN) return macEnvVar(pid, key);
  try {
    const prefix = `${key}=`;
    const hit = fs.readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').find((l) => l.startsWith(prefix));
    return hit ? hit.slice(prefix.length) : null;
  } catch {
    return null;
  }
}

export function openFiles(pid) {
  if (DARWIN) return macOpenFiles(pid);
  let fds;
  try { fds = fs.readdirSync(`/proc/${pid}/fd`); } catch { return []; }
  const out = [];
  for (const fd of fds) {
    try { out.push(fs.readlinkSync(`/proc/${pid}/fd/${fd}`)); } catch { /* fd closed mid-scan */ }
  }
  return out;
}

export function ancestors(pid, max = 40) {
  const out = [];
  let cur = Number(pid);
  while (cur > 1 && out.length < max) {
    const st = readStat(cur);
    if (!st) break;
    out.push(st);
    cur = st.ppid;
  }
  return out;
}

/** Snapshot of every process we can see: [{pid, ppid, comm, argv, startTicks, startedAt}] */
export function snapshot() {
  if (!DARWIN) return linuxSnapshot();
  return [...macTable(true).values()].filter((p) => p.state !== 'Z' && p.argv.length);
}
