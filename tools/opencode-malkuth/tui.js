// malkuth's opencode TUI plugin: reports which session each TUI is showing, so malkuth can bind a TUI process
// to its exact session even when several TUIs share a folder (the SQLite + /proc heuristic cannot tell those
// apart). Opt-in: malkuth never installs this for you; see the "opencode session plugin" section of the README.
//
// It writes one binding-only state file per TUI process:
//   ~/.local/state/malkuth/opencode-sessions/<pid>.json   { pid, sessionID, t, startTicks }
// No transcript, no prompts. lib/opencode.js reads it only while fresh and with matching start ticks.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function stateDir() {
  const base = process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local/state');
  return path.join(base, 'malkuth', 'opencode-sessions');
}

/** This process's start time in clock ticks (/proc/self/stat field 22), or null off Linux. */
function startTicks() {
  try {
    const stat = fs.readFileSync('/proc/self/stat', 'utf8');
    const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    return Number(fields[19]) || null; // fields[0] is field 3 (state), so field 22 sits at index 19
  } catch { return null; }
}

/** The session this TUI is showing, across the V2 (route.name/params) and V1 (router.type) shapes. */
function routeSession(api) {
  try {
    const r = api.route?.current;
    if (r?.name === 'session') return r.params?.sessionID;
    if (r?.type === 'session') return r.sessionID;
    const r2 = api.ui?.router?.current?.();
    if (r2) return r2.sessionID || r2.params?.sessionID;
  } catch { /* shape changed: the poll simply reports nothing this round */ }
  return undefined;
}

async function tui(api) {
  const dir = stateDir();
  const file = path.join(dir, `${process.pid}.json`);
  const mine = startTicks();
  let disposed = false;
  let last = null;
  let lastWrite = 0;

  function sync() {
    if (disposed) return;
    const sid = routeSession(api);
    const now = Date.now();
    if (!sid || (sid === last && now - lastWrite <= 2000)) return; // changed session, or a 2s heartbeat
    try {
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ pid: process.pid, sessionID: sid, t: now, startTicks: mine }));
      fs.renameSync(tmp, file);
      last = sid;
      lastWrite = now;
    } catch { /* state dir unwritable: malkuth falls back to its heuristic */ }
  }

  const timer = setInterval(sync, 250);
  timer.unref?.();
  api.lifecycle?.onDispose?.(() => {
    disposed = true;
    clearInterval(timer);
    try { fs.unlinkSync(file); } catch { /* already gone */ }
  });
  sync();
}

export default {
  id: 'malkuth.opencode.session',
  // opencode 2.4.x's loader rejects a module whose default export has no `setup` function
  // ("Invalid V2 TUI plugin module") and calls setup(api); newer SDKs call tui(api). Same function.
  setup: tui,
  tui,
};
