// macOS: finding, focusing and closing the terminal window an agent runs in, and opening new ones.
// There's no window-manager API like Hyprland's here; the terminal app is the first `.app` bundle in the agent's
// process tree, and its tab is found by tty through the app's own AppleScript dictionary (Terminal, iTerm2).
// Other apps are only brought to the front as a whole.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readStat } from './proc.js';

const run = promisify(execFile);
const OPTS = { timeout: 4000 };

const ADDRESS = /^mac:(\d+):([\w/]*)$/; // "mac:<app pid>:<tty name>"

export const shq = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`; // for sh
const asq = (s) => `"${String(s).replace(/[\\"]/g, '\\$&')}"`; // for an AppleScript string literal

async function osascript(script) {
  const { stdout } = await run('osascript', ['-e', script], OPTS);
  return stdout.trim();
}

/** The window descriptor for a process in an agent's ancestry, if it belongs to a GUI app; else null. */
export function windowOf(stat, tty) {
  if (!stat?.app) return null;
  return { address: `mac:${stat.pid}:${tty || ''}`, workspace: null, title: null, class: stat.app };
}

function parse(address) {
  const m = ADDRESS.exec(String(address));
  if (!m) throw new Error('Bad window address');
  return { pid: Number(m[1]), tty: m[2] ? `/dev/${m[2]}` : null };
}

/** The app a window address belongs to, from its process (no AppleScript round trip, and no permission prompt). */
const appName = (pid) => readStat(pid)?.app || null;

export async function focusWindow(address) {
  const { pid, tty } = parse(address);
  const app = appName(pid);
  if (!app) throw new Error('That terminal window is gone');
  if (app === 'Terminal' && tty) {
    await osascript(`tell application "Terminal"
  activate
  repeat with w in windows
    repeat with t in tabs of w
      if tty of t is ${asq(tty)} then
        set selected tab of w to t
        set index of w to 1
      end if
    end repeat
  end repeat
end tell`);
  } else if (/^iTerm2?$/.test(app) && tty) {
    await osascript(`tell application "iTerm2"
  activate
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if tty of s is ${asq(tty)} then
          tell w to select
          tell t to select
          tell s to select
        end if
      end repeat
    end repeat
  end repeat
end tell`);
  } else {
    await run('open', ['-a', app], OPTS); // brings the app forward; which window is up to it
  }
}

/** Close the agent's tab (Terminal: its window, when that tab is the only one). Other apps: nothing to do. */
export async function closeWindow(address) {
  const { pid, tty } = parse(address);
  const app = appName(pid);
  if (!tty || !app) return false;
  if (app === 'Terminal') {
    await osascript(`tell application "Terminal"
  repeat with w in windows
    if (count of tabs of w) is 1 and tty of (tab 1 of w) is ${asq(tty)} then close w
  end repeat
end tell`);
    return true;
  }
  if (/^iTerm2?$/.test(app)) {
    await osascript(`tell application "iTerm2"
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if tty of s is ${asq(tty)} then close s
      end repeat
    end repeat
  end repeat
end tell`);
    return true;
  }
  return false;
}

/**
 * The command line that opens a terminal window running `line` (a shell command) in `cwd`.
 * `app` is "Terminal" (default) or "iTerm2"; set MALKUTH_TERMINAL to either name to choose.
 */
export function terminalCommand(app, cwd, line) {
  const cmd = `cd ${shq(cwd)}${line ? ` && ${line}` : ''}`;
  if (/^iterm2?$/i.test(app)) {
    return ['osascript', '-e', `tell application "iTerm2"
  activate
  set w to (create window with default profile)
  tell current session of w to write text ${asq(cmd)}
end tell`];
  }
  return ['osascript', '-e', `tell application "Terminal"
  activate
  do script ${asq(cmd)}
end tell`];
}
