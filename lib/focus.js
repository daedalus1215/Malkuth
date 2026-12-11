// Find (and focus) the terminal window an agent runs in.
// Walk up the agent's process tree until we hit a pid that owns a Hyprland window.
// If we pass through a tmux server instead, find the pane, then the tmux client attached to it, then its window.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ancestors, readStat, DARWIN } from './proc.js';
import { openTerminal, fmt, FS } from './tmux.js';
import * as hypr from './hypr.js';
import * as mac from './mac.js';

const wm = DARWIN ? mac : hypr;

const run = promisify(execFile);

async function sh(cmd, args) {
  const { stdout } = await run(cmd, args, { timeout: 2500, maxBuffer: 4 << 20 });
  return stdout;
}

const rows = (out, keys) => out.trim().split('\n').filter(Boolean).map((l) => {
  const parts = l.split(FS);
  return Object.fromEntries(keys.map((k, i) => [k, parts[i]]));
});

let cache = { at: 0, clients: null, panes: [], tmuxClients: [] };

async function environment() {
  const now = Date.now();
  if (now - cache.at < 2000) return cache;
  let clients = null;
  let panes = [];
  let tmuxClients = [];
  if (!DARWIN) {
    try { clients = JSON.parse(await sh('hyprctl', ['clients', '-j'])); } catch { /* not on Hyprland */ }
  }
  try {
    panes = rows(await sh('tmux', ['list-panes', '-a', '-F', fmt('#{pane_pid}', '#{pane_id}', '#{session_name}', '#{window_id}', '#{window_index}', '#{pane_current_command}')]),
      ['pid', 'pane', 'session', 'win', 'idx', 'cmd']).map((r) => ({ ...r, pid: Number(r.pid) }));
    tmuxClients = rows(await sh('tmux', ['list-clients', '-F', fmt('#{client_pid}', '#{session_name}')]), ['pid', 'session'])
      .map((r) => ({ ...r, pid: Number(r.pid) }));
  } catch { /* no tmux server */ }
  cache = { at: now, clients, panes, tmuxClients };
  return cache;
}

function pickWindow(wins, hint) {
  if (wins.length === 1 || !hint) return wins[0];
  return wins.find((w) => w.title && w.title.includes(hint)) || wins[0];
}

const describe = (w) => ({
  address: w.address,
  pid: w.pid, // the terminal's own process: with the address, what tells this window from a later one at the same address
  workspace: w.workspace?.name ?? null,
  title: w.title || null,
  class: w.class || null,
});

export async function locate(pid, hint) {
  const env = await environment();
  const byPid = new Map();
  for (const w of env.clients || []) {
    if (!byPid.has(w.pid)) byPid.set(w.pid, []);
    byPid.get(w.pid).push(w);
  }
  // The window a process in the chain owns: a Hyprland client, or on macOS the first app bundle up the tree.
  const windowOf = (st, tty) => {
    if (DARWIN) return mac.windowOf(st, tty);
    const wins = byPid.get(st.pid);
    return wins ? describe(pickWindow(wins, hint)) : null;
  };
  const chain = ancestors(pid);
  const chainPids = new Set(chain.map((s) => s.pid));
  const tty = chain[0]?.tty || null;
  for (const st of chain) {
    const win = windowOf(st, tty);
    if (win) return win;
    if (st.comm.startsWith('tmux')) {
      const pane = env.panes.find((p) => chainPids.has(p.pid));
      if (!pane) return null;
      for (const c of env.tmuxClients.filter((x) => x.session === pane.session)) {
        const ctty = readStat(c.pid)?.tty || null;
        for (const a of ancestors(c.pid)) {
          const w = windowOf(a, ctty);
          if (w) return { ...w, tmux: pane };
        }
      }
      return { address: null, workspace: null, title: null, class: 'tmux', tmux: pane };
    }
  }
  return null;
}

/** What's open now: Hyprland's windows (null if they couldn't be read) and tmux's panes. fresh: not the last look's. */
export async function openNow(fresh = false) {
  if (fresh) cache.at = 0;
  const env = await environment();
  return { clients: env.clients, panes: env.panes };
}

/**
 * Takes you to a terminal an agent has left (lib/terminals.js): its tmux pane picked in its window, and its window
 * focused; a pane with no window left showing it gets a terminal opened on its session.
 */
export async function focusKept(term, open) {
  if (term.pane) {
    await sh('tmux', ['select-window', '-t', term.pane]);
    await sh('tmux', ['select-pane', '-t', term.pane]);
  }
  if (open.window) await wm.focusWindow(term.address);
  else if (term.pane) openTerminal(term.session);
  else throw new Error('Its window is closed');
  return { opened: !open.window };
}

export async function focus(pid, hint, cwd) {
  cache.at = 0; // windows may have moved since the last background refresh
  const loc = await locate(pid, hint);
  if (!loc || (!loc.address && !loc.tmux)) throw new Error("Couldn't find this agent's terminal window");
  if (loc.tmux) {
    await sh('tmux', ['select-window', '-t', loc.tmux.win]);
    await sh('tmux', ['select-pane', '-t', loc.tmux.pane]);
  }
  if (loc.address) await wm.focusWindow(loc.address);
  else if (loc.tmux) {
    // Running headless in tmux (nobody attached): open a terminal on it instead.
    openTerminal(loc.tmux.session, cwd || undefined);
    loc.opened = true;
  }
  return loc;
}
