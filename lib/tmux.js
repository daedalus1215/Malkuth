// Two-way control of agents that run inside tmux: read the screen, type, press keys, pick menu options.
// Every action re-resolves the pane from the agent's own process tree, so input can only reach that agent.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { ancestors, DARWIN } from './proc.js';
import { terminalCommand as macTerminal, shq } from './mac.js';
import { HOME, which, sleep } from './util.js';

const run = promisify(execFile);

// Never inherit the caller's tmux context: new sessions must not nest, and attach must not refuse.
const ENV = { ...process.env };
delete ENV.TMUX;
delete ENV.TMUX_PANE;

export async function tmux(args) {
  const { stdout } = await run('tmux', args, { timeout: 4000, maxBuffer: 8 << 20, env: ENV });
  return stdout;
}

let paneCache = { at: 0, panes: [] };

/**
 * Between the fields of a -F format: ':', which tmux allows in none of them (session names can't have one). Not a
 * tab: a tmux server started without a UTF-8 locale (over ssh, with no LANG) prints a tab in a format as `\t`.
 */
export const FS = ':';
export const fmt = (...fields) => fields.join(FS);

async function listPanes(fresh) {
  if (!fresh && Date.now() - paneCache.at < 1000) return paneCache.panes;
  let panes = [];
  try {
    const out = await tmux(['list-panes', '-a', '-F', fmt('#{pane_pid}', '#{pane_id}', '#{session_name}', '#{window_id}', '#{pane_width}',
      '#{pane_height}', '#{pane_in_mode}', '#{session_attached}', '#{alternate_on}', '#{mouse_standard_flag}#{mouse_button_flag}#{mouse_any_flag}',
      '#{mouse_sgr_flag}')]);
    panes = out.trim().split('\n').filter(Boolean).map((l) => {
      const [pid, pane, session, win, cols, rows, inMode, attached, alt, mouse, sgr] = l.split(FS);
      return {
        pid: Number(pid), pane, session, win, cols: Number(cols), rows: Number(rows), inMode: inMode === '1', attached: Number(attached),
        // a fullscreen app (alternate screen) keeps no tmux scrollback; it scrolls itself, by mouse wheel if it asks for the mouse
        alt: alt === '1', wheel: /1/.test(mouse || '') && sgr === '1',
      };
    });
  } catch { /* no tmux server */ }
  paneCache = { at: Date.now(), panes };
  return panes;
}

/** The tmux pane whose process is this agent or one of its ancestors. */
export async function paneFor(pid, fresh = false) {
  const panes = await listPanes(fresh);
  if (!panes.length) return null;
  const chain = new Set(ancestors(pid).map((s) => s.pid));
  return panes.find((p) => chain.has(p.pid)) || null;
}

export async function sessionExists(name) {
  try {
    await tmux(['has-session', '-t', `=${name}`]);
    return true;
  } catch {
    return false;
  }
}

// ---------- reading the screen ----------

const ESCAPES = /\x1b\[[0-9;:?<=>]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][0-9A-Za-z]|\x1b[@-_]/g;
export const stripAnsi = (s) => s.replace(ESCAPES, '');

// history: how many scrollback lines to include above the visible screen
export async function capture(pane, history = 0) {
  return tmux(['capture-pane', '-p', '-e', ...(history > 0 ? ['-S', `-${history}`] : []), '-t', pane.pane]);
}

const OPTION = /^[\s│┃|]*([❯›>▶►→➤])?\s*(\d{1,2})[.)]\s+(.*?)[\s│┃|]*$/;
const BORDER = /^[\s│┃|─━═╌┄┈╭╮╰╯┌┐└┘]*$/;
// A full-width rule or a box top: where a dialog (Claude's permission prompt, say) begins.
const RULE = /^[\s│┃|]*[─━═╭┌]{8,}/;
// Key hints under a live menu: "Esc to cancel · Tab to amend", "↑/↓ to navigate · ⏎ select".
const HINT = /\s·\s|[↑↓←→⏎⎋⇧]|\b(esc|enter|return|tab|space|ctrl)\b/i;
// What only a live selection menu's footer says: "Enter to confirm · Esc to cancel", "⏎ select".
const CONFIRM = /(\benter\b|\breturn\b|⏎)\s+(to\s+)?(confirm|select|choose)\b/i;
// A line with the cursor on it: the marker, then a label.
const CURSOR = /^[\s│┃|]*[❯›>▶►→➤]\s+(?=\S)/;
const unbox = (l) => l.replace(/[│┃|─━═╌┄┈╭╮╰╯┌┐└┘]/g, ' ').trim();
const sigOf = (v) => createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 16);

/**
 * Find the selection menu an agent is showing: consecutive "1. …", "2. …" lines where exactly one line carries a
 * cursor marker (❯, >, ›…), with nothing below it but borders and key hints. Plain numbered lists in a reply have
 * no marker; an echoed prompt ("❯ 1. fix this / 2. then that") has the agent's output below it.
 *
 * Unnumbered menus (Claude's folder-trust dialog: "❯ No, exit / Yes, I trust this folder") are picked by position,
 * and need more proof: their labels line up under the cursor's, and the footer under them says Enter confirms or
 * selects. Without that, a message typed over several lines in the input box would look the same.
 *
 * `context` is what's being asked about: the dialog's lines above the title (the command, the file…).
 * `sig` covers title, context and labels but not the cursor, so it tells two look-alike prompts apart.
 * `numbered` is false for a menu whose options have no number key.
 */
export function parseMenu(text) {
  const lines = text.replace(/\s+$/, '').split('\n').slice(-60);
  const menu = numberedMenu(lines) || bareMenu(lines);
  if (!menu) return null;
  let t = menu.start - 1;
  while (t >= 0 && !unbox(lines[t])) t--;
  const hasTitle = t >= 0 && menu.start - t <= 4 && !RULE.test(lines[t]);
  let title = hasTitle ? unbox(lines[t]) : null;
  const context = [];
  for (let i = (hasTitle ? t : menu.start) - 1; i >= Math.max(0, menu.start - 30) && context.length < 12; i--) {
    if (RULE.test(lines[i])) break;
    const l = unbox(lines[i]);
    if (l && !/^tip:/i.test(l)) context.unshift(l); // Claude's rotating tips aren't part of the question
  }
  // Claude's folder-trust dialog: the line above its options is a "Security guide" link, not the question.
  if (menu.options.some((o) => /\btrust this folder\b/i.test(o.label))) title = 'Trust this folder?';
  const { options, selected, numbered } = menu;
  return { title, context, options, selected, numbered, sig: sigOf([title, context, options.map((o) => o.label)]) };
}

/** Is everything below line `last` blank, a border or a key hint (and, if `confirm`, does a hint say Enter picks)? */
function footerOnly(lines, last, confirm) {
  let confirms = false;
  for (let i = last + 1; i < lines.length; i++) {
    const l = unbox(lines[i]);
    if (!l) continue;
    if (!(l.length < 120 && HINT.test(l))) return false;
    if (CONFIRM.test(l)) confirms = true;
  }
  return confirms || !confirm;
}

function numberedMenu(lines) {
  let best = null;
  let run = null;
  const close = () => {
    if (run && run.options.length >= 2 && run.marked.length === 1) best = run;
    run = null;
  };
  lines.forEach((line, i) => {
    const m = line.match(OPTION);
    if (m) {
      const n = Number(m[2]);
      const opt = { n, label: m[3].trim(), col: line.indexOf(m[3]) };
      if (run && n === run.options.length + 1) {
        run.options.push(opt);
      } else {
        close();
        if (n !== 1) return;
        run = { start: i, options: [opt], marked: [] };
      }
      run.last = i;
      if (m[1]) run.marked.push(n);
      return;
    }
    // Indented lines under an option don't break the menu: a wrapped label (same column) or a description.
    if (run && line.trim() && /^\s{3,}/.test(line) && !BORDER.test(line)) {
      const opt = run.options[run.options.length - 1];
      if (line.search(/\S/) === opt.col && !opt.described) opt.label = `${opt.label} ${line.trim()}`;
      else opt.described = true;
      run.last = i;
      return;
    }
    close();
  });
  close();
  // A menu that's still waiting is the last thing on screen.
  if (!best || !footerOnly(lines, best.last, false)) return null;
  const options = best.options.map(({ n, label }) => ({ n, label }));
  return { start: best.start, options, selected: best.marked[0], numbered: true };
}

function bareMenu(lines) {
  let c = lines.length - 1;
  while (c >= 0 && !CURSOR.test(lines[c])) c--;
  if (c < 0) return null;
  const col = lines[c].match(CURSOR)[0].length;
  // An unmarked option: nothing but spaces (or a box edge) before the cursor line's label column.
  const option = (l) => l != null && /\S/.test(l[col] || '') && /^[\s│┃|]*$/.test(l.slice(0, col));
  let start = c;
  let last = c;
  while (option(lines[start - 1])) start--;
  while (option(lines[last + 1])) last++;
  const labels = lines.slice(start, last + 1).map((l) => l.slice(col).replace(/[\s│┃|]+$/, ''));
  if (labels.length < 2 || labels.length > 9 || labels.some((l) => l.length > 80 || OPTION.test(l))) return null;
  if (!footerOnly(lines, last, true)) return null;
  return { start, options: labels.map((label, i) => ({ n: i + 1, label })), selected: c - start + 1, numbered: false };
}

// `text` is always just the visible screen (what menus are parsed from); `ansi` also carries
// up to `history` lines of scrollback above it.
export async function screen(pane, history = 0) {
  const ansi = await capture(pane, history);
  const lines = ansi.replace(/\n$/, '').split('\n');
  const visible = history > 0 && pane.rows ? lines.slice(-pane.rows).join('\n') : ansi;
  return { ansi, text: stripAnsi(visible), cols: pane.cols, rows: pane.rows };
}

// ---------- writing ----------

async function ready(pane) {
  // If someone scrolled the pane in tmux copy-mode, keys would go to copy-mode instead of the agent.
  if (pane.inMode) await tmux(['send-keys', '-t', pane.pane, '-X', 'cancel']).catch(() => {});
}

/** Pastes text into the pane and presses Enter. pasted() runs once the text is in, before Enter, which may still fail. */
export async function sendText(pane, text, submit = true, pasted = null) {
  await ready(pane);
  const buf = `malkuth-${process.pid}-${Date.now()}`;
  await tmux(['set-buffer', '-b', buf, '--', text]);
  // -p: bracketed paste, so multi-line text arrives as one paste instead of several submits
  await tmux(['paste-buffer', '-p', '-d', '-b', buf, '-t', pane.pane]);
  pasted?.();
  if (submit) {
    await sleep(150);
    await tmux(['send-keys', '-t', pane.pane, 'Enter']);
  }
}

export const KEYS = new Set(['Enter', 'Escape', 'Up', 'Down', 'Left', 'Right', 'Tab', 'BTab', 'Space', 'BSpace', 'C-c',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', 'y', 'n']);

export async function sendKey(pane, key) {
  if (!KEYS.has(key)) throw new Error(`Key not allowed: ${key}`);
  await ready(pane);
  await tmux(['send-keys', '-t', pane.pane, key]);
}

/** Scroll a fullscreen agent the way a terminal would: SGR mouse-wheel events over the middle of the pane. */
export async function sendWheel(pane, up, n = 1) {
  if (!pane.wheel) throw new Error('This agent does not take mouse scrolling');
  const count = Math.min(Math.max(Math.round(n) || 1, 1), 15);
  const ev = `\x1b[<${up ? 64 : 65};${Math.ceil(pane.cols / 2)};${Math.ceil(pane.rows / 2)}M`;
  const hex = [...ev.repeat(count)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'));
  await ready(pane);
  await tmux(['send-keys', '-t', pane.pane, '-H', ...hex]);
}

const choosing = new Set(); // panes with a choice in flight

/**
 * Pick option n of the on-screen menu: check it's still the menu the user saw (`expect.sig`, else the label),
 * move the cursor there, check it landed, press Enter, and hold the pane until that menu has gone, so a second
 * click can't fall through to whatever prompt comes next.
 */
export async function choose(pane, n, expect = {}) {
  if (choosing.has(pane.pane)) throw new Error('Still answering the previous choice');
  choosing.add(pane.pane);
  try {
    const menu = parseMenu((await screen(pane)).text);
    if (!menu) throw new Error('There is no menu on screen any more');
    const opt = menu.options.find((o) => o.n === n);
    if (!opt) throw new Error(`The menu has no option ${n}`);
    if ((expect.sig && menu.sig !== expect.sig) || (expect.label && opt.label !== expect.label)) {
      throw new Error('The menu changed since you looked; check the screen and try again');
    }
    await ready(pane);
    const delta = n - menu.selected;
    if (delta) await tmux(['send-keys', '-t', pane.pane, '-N', String(Math.abs(delta)), delta > 0 ? 'Down' : 'Up']);
    let landed = false;
    for (const wait of [120, 250, 500]) {
      await sleep(wait);
      const now = parseMenu((await screen(pane)).text);
      if (now && now.sig === menu.sig && now.selected === n) { landed = true; break; }
    }
    if (!landed) throw new Error("Couldn't move the selection there; use the keys under the terminal view instead");
    await tmux(['send-keys', '-t', pane.pane, 'Enter']);
    for (const wait of [100, 200, 400, 800]) {
      await sleep(wait);
      const now = parseMenu((await screen(pane)).text);
      if (!now || now.sig !== menu.sig) break;
    }
    return opt;
  } finally {
    choosing.delete(pane.pane);
  }
}

// ---------- sessions & terminals ----------

/**
 * malkuth's own systemd unit, from /proc/self/cgroup: 'malkuth.service' when tools/autostart.sh's unit runs it, an
 * 'app-….scope' when it's started from a terminal; null where there's none (macOS, no systemd).
 */
export function ownUnit(text = readCgroup()) {
  const last = String(text || '').trim().split('\n').pop().split('/').pop();
  return /\.(service|scope)$/.test(last) ? last : null;
}
function readCgroup() {
  try { return fs.readFileSync('/proc/self/cgroup', 'utf8'); } catch { return ''; }
}
/**
 * Whether a new tmux session goes through a scope of its own: when malkuth runs as a systemd service. A tmux
 * server it started (the first agent launched after a reboot) would otherwise be in the service's cgroup, and stopping
 * or restarting the service would take every agent with it. (Not INVOCATION_ID: on a uwsm desktop every process has
 * the session's.)
 */
export const scoped = (unit = ownUnit()) => !DARWIN && /\.service$/.test(unit || '') && !!which('systemd-run');
/** The command that starts a tmux session: tmux new-session, or as a service, in a scope of its own (scoped). */
export function sessionCommand({ name, cwd, argv }, { env = process.env, unit = ownUnit() } = {}) {
  const args = ['new-session', '-d', '-s', name, '-c', cwd, '-x', '160', '-y', '48', '-e', `PATH=${env.PATH || ''}`, '--', ...argv];
  return scoped(unit) ? ['systemd-run', '--user', '--scope', '--quiet', '--collect', '--', 'tmux', ...args] : ['tmux', ...args];
}

export async function newSession(spec) {
  const [cmd, ...args] = sessionCommand(spec);
  try {
    await run(cmd, args, { timeout: 8000, env: ENV });
  } catch (err) {
    // (systemd-run with no user manager to ask, say: started as by hand, rather than not at all)
    if (cmd === 'tmux' || (await sessionExists(spec.name))) throw err;
    await tmux(sessionCommand(spec, { unit: null }).slice(1));
  }
  await closeWithSession(spec.name);
}

/**
 * When this session ends, detach its clients (so a terminal window attached to it closes) instead of moving them
 * to another session. With `detach-on-destroy off` in tmux.conf, a terminal opened for an agent that stopped
 * would otherwise jump to a different agent, and what you type next would go there. Set on this session only.
 */
export async function closeWithSession(session) {
  // "=name:": an exact session match. set-option takes a pane target, where a bare "=name" isn't accepted.
  await tmux(['set-option', '-t', `=${session}:`, 'detach-on-destroy', 'on']).catch(() => { /* already gone */ });
}

/** Is this pane the only one in its session (so closing it ends the session)? */
export async function onlyPane(pane) {
  try {
    const [wins, panes] = (await tmux(['display-message', '-p', '-t', pane, '#{session_windows} #{window_panes}'])).trim().split(' ');
    return wins === '1' && panes === '1';
  } catch {
    return false;
  }
}

const RUN_FLAGS = new Set(['-e', '-x', '--', '--command']); // "run this command" flags, dropped for a plain shell

/** The command line for a terminal window in `cwd` running `inner`, or a plain shell there if `inner` is empty. */
function terminalCommand(cwd, inner) {
  const custom = process.env.MALKUTH_TERMINAL; // e.g. "alacritty -e"; on macOS also "Terminal" or "iTerm2"
  if (DARWIN && (!custom || /^(terminal|iterm2?)$/i.test(custom))) {
    return macTerminal(custom || 'Terminal', cwd, inner.length ? `exec ${inner.map(shq).join(' ')}` : '');
  }
  if (custom) {
    const parts = custom.split(/\s+/).filter(Boolean);
    if (!inner.length) while (parts.length > 1 && RUN_FLAGS.has(parts[parts.length - 1])) parts.pop();
    return [...parts, ...inner];
  }
  if (which('xdg-terminal-exec')) {
    // A plain shell changes into the folder itself: a single-instance terminal (Omarchy's Ghostty) hands the new
    // window to the one already running, which ignores --dir and opens wherever its focused window was.
    const run = inner.length ? inner : ['sh', '-c', 'cd -- "$1" && exec "${SHELL:-/bin/sh}"', 'sh', cwd];
    const base = ['xdg-terminal-exec', `--dir=${cwd}`, '--', ...run];
    return which('uwsm-app') ? ['uwsm-app', '--', ...base] : base;
  }
  for (const t of ['alacritty', 'kitty', 'foot', 'ghostty']) if (which(t)) return inner.length ? [t, '-e', ...inner] : [t];
  return null;
}

function spawnTerminal(cmd, cwd) {
  if (!cmd) throw new Error('No terminal emulator found; set MALKUTH_TERMINAL, e.g. "alacritty -e"');
  const child = spawn(cmd[0], cmd.slice(1), { detached: true, stdio: 'ignore', env: ENV, cwd });
  child.on('error', () => {});
  child.unref();
  return cmd;
}

/** Open a terminal window with your shell in `cwd`, no agent. Detached, and not tracked by the map. */
export function openShell(cwd) {
  return spawnTerminal(terminalCommand(cwd, []), cwd);
}

/** Open a terminal window attached to a tmux session. Detached, so it outlives the server. */
export function openTerminal(session, cwd = HOME) {
  return spawnTerminal(terminalCommand(cwd, ['tmux', 'attach-session', '-t', `=${session}`]), cwd);
}

/** Open a terminal window running `inner` (an ssh into an outpost, say). Detached, like the others. */
export function openInTerminal(inner, cwd = HOME) {
  return spawnTerminal(terminalCommand(cwd, inner), cwd);
}

/**
 * How to show `dir` in the file manager: MALKUTH_FILES if set (e.g. "nautilus" or "thunar"), else the desktop's own:
 * macOS's open (the Finder), or xdg-open on Linux (through uwsm-app where there is one, as the terminal is, so it
 * starts as an app of the session). Null where there's none.
 */
function filesCommand(dir) {
  const custom = process.env.MALKUTH_FILES;
  if (custom) return [...custom.split(/\s+/).filter(Boolean), dir];
  if (DARWIN) return ['open', dir];
  if (!which('xdg-open')) return null;
  return which('uwsm-app') ? ['uwsm-app', '--', 'xdg-open', dir] : ['xdg-open', dir];
}

/** Open `dir` in a file manager window. Detached, like the terminals. */
export function openFiles(dir) {
  const cmd = filesCommand(dir);
  if (!cmd) throw new Error('No file manager found; set MALKUTH_FILES, e.g. "nautilus"');
  const child = spawn(cmd[0], cmd.slice(1), { detached: true, stdio: 'ignore', env: ENV, cwd: dir });
  child.on('error', () => {});
  child.unref();
  return cmd;
}

export const _test = { terminalCommand, filesCommand, FS, fmt };
