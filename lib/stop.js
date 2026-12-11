// Stopping an agent from the map: its process, and (when asked) the terminal it ran in.
//
// The pid is only signalled if it still has the start time malkuth saw it with, so a pid the kernel has since
// handed to some other process is never touched. SIGTERM first; SIGKILL if it hasn't exited after a few seconds.
import { readStat } from './proc.js';
import * as hypr from './hypr.js';
import * as mac from './mac.js';
import { DARWIN } from './proc.js';
import { tmux, closeWithSession, onlyPane } from './tmux.js';
import { sleep } from './util.js';

/** Is this exact process (pid + start time) still running? A zombie has exited. */
export function running(pid, startTicks) {
  const st = readStat(pid);
  return !!st && st.state !== 'Z' && st.startTicks === startTicks;
}

async function exited(pid, startTicks, ms) {
  for (let waited = 0; waited < ms; waited += 100) {
    if (!running(pid, startTicks)) return true;
    await sleep(100);
  }
  return !running(pid, startTicks);
}

/**
 * Stop the agent process `pid` (which started at `startTicks`), then deal with its terminal:
 * - in a tmux pane that ran the agent itself (how malkuth starts agents): tmux closes the pane, the session and
 *   any terminal attached to it on its own;
 * - in a tmux pane under a shell: the pane is closed only if `closeTerminal`;
 * - in a plain terminal window: the window is closed only if `closeTerminal` (Hyprland; Terminal and iTerm2 on macOS).
 * Returns { forced: SIGKILL was needed, closed: 'tmux' | 'pane' | 'window' | null }.
 */
export async function stopAgent({ pid, startTicks, pane = null, window = null }, { closeTerminal = false, termMs = 5000, killMs = 2000 } = {}) {
  if (!pid || startTicks == null || !running(pid, startTicks)) throw new Error('That agent has already exited');
  // Its own pane closes with it; make sure terminals attached to the session close too rather than switch over.
  if (pane?.pid === pid && pane.session) await closeWithSession(pane.session);
  process.kill(pid, 'SIGTERM');
  let forced = false;
  if (!(await exited(pid, startTicks, termMs))) {
    forced = true;
    try { process.kill(pid, 'SIGKILL'); } catch { /* exited just now */ }
    if (!(await exited(pid, startTicks, killMs))) throw new Error("It didn't exit, even after SIGKILL");
  }
  let closed = null;
  if (pane?.pid === pid) closed = 'tmux';
  else if (closeTerminal && pane?.pane) {
    if (pane.session && (await onlyPane(pane.pane))) await closeWithSession(pane.session); // the session ends with it
    await tmux(['kill-pane', '-t', pane.pane]).catch(() => {});
    closed = 'pane';
  } else if (closeTerminal && window?.address) {
    await (DARWIN ? mac : hypr).closeWindow(window.address).catch(() => {});
    closed = 'window';
  }
  return { forced, closed };
}
