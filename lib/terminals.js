// The terminal an agent ran in, remembered after it exits. Quit Claude and leave its window open at a shell prompt, and
// malkuth still knows the window: while it stays open (and no other agent has taken it), the chat can take you back to
// it (Focus terminal) and pick the session up again there (Resume here), rather than in a new tmux session.
//
// A terminal, as kept (memory.json's `terms`, by session key): { address, pid } of its window (the pid is the
// terminal's own process, which owns the window: a closed window's address can come round again, its pid with it
// can't), { pane, session } if it ran in a tmux pane, and when it was last seen with its agent in it (seenAt). Nothing
// that changes while it's open (a title, a workspace) is kept: those are read off the window when it's shown.
import path from 'node:path';
import { shq } from './mac.js';

const SHELLS = new Set(['bash', 'zsh', 'fish', 'sh', 'dash', 'ksh', 'mksh', 'nu', 'xonsh', 'elvish', 'tcsh', 'csh']);

/**
 * What to keep of the terminal a live agent is in (lib/focus.js's locate()): its window, and its tmux pane if it's in
 * one. Null when nothing there outlives the agent: no window found, or a tmux pane that runs the agent itself (as the
 * sessions malkuth starts do), which closes when it exits, and its window with it.
 */
export function termOf(loc, agentPid, now = Date.now()) {
  if (!loc) return null;
  if (loc.tmux && loc.tmux.pid === agentPid) return null;
  const win = loc.address && Number.isInteger(loc.pid) ? { address: loc.address, pid: loc.pid } : null;
  const pane = loc.tmux?.pane ? { pane: loc.tmux.pane, session: loc.tmux.session } : null;
  if (!win && !pane) return null;
  return { ...win, ...pane, seenAt: now };
}

/** The same terminal (what's kept of it, seenAt aside)? */
export const sameTerm = (a, b) => !!a && !!b && a.address === b.address && a.pid === b.pid && a.pane === b.pane && a.session === b.session;

/**
 * A kept terminal, if it's still open and free: what the page is told of it ({ workspace, title, app, tmux (its
 * session's name), shell (its pane is at a shell prompt: true, or not: false; a plain window can't tell: null), window
 * (its window is still there) }), else null. `env`: what's open now ({ clients: Hyprland's windows, or null when they
 * couldn't be read; panes: tmux's, each with its current command }); `taken`: the windows and panes live agents are in.
 * A tmux pane goes by the pane (its window is wherever its client is now); a plain window by its address and pid.
 */
export function stillOpen(term, env, taken) {
  if (!term) return null;
  const win = term.address ? (env.clients || []).find((c) => c.address === term.address && c.pid === term.pid) || null : null;
  const about = { workspace: win?.workspace?.name ?? null, title: win?.title || null, app: win?.class || null, window: !!win };
  if (term.pane) {
    const p = (env.panes || []).find((x) => x.pane === term.pane && x.session === term.session);
    if (!p || taken.has(term.pane)) return null;
    return { ...about, tmux: term.session, shell: SHELLS.has(path.basename(String(p.cmd || '')).replace(/^-/, '')) };
  }
  if (!win || taken.has(term.address)) return null;
  return { ...about, tmux: null, shell: null };
}

/** Can `env` tell whether this terminal is gone (rather than not having been able to look)? */
export const canTell = (term, env) => !!term?.pane || Array.isArray(env.clients);

const word = (s) => (/^[\w@%+=:,./-]+$/.test(String(s)) ? String(s) : shq(s));

/** The line that resumes a session at a shell prompt (lib/sessions.js's resumePlan): into its folder, then its command. */
export function resumeLine({ argv, cwd }) {
  return `cd -- ${word(cwd)} && ${[path.basename(argv[0]), ...argv.slice(1)].map(word).join(' ')}`;
}
