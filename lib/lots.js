// Which lot (a project's plot on the map) an agent goes to.
//
// A git repo is one lot: a session started in one of its subfolders, or in one of its worktrees, goes to the repo's
// lot (a worktree's to its main checkout's), and its time counts there. A folder outside any repo is a lot of its own.
// A folder in a repo can be split off into a lot of its own (a worktree for a long side job, say): the splits, a
// list of folders, each with whatever's under it. On top of that come the lots you've joined by hand, one onto another
// (a frontend's onto its backend's, say): the joins, { from: to }. The server keeps both in memory.json, so every page
// sees the same map.
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot } from './git.js';

const mains = new Map(); // work tree root -> its main checkout's root, cached for the life of the server

/**
 * The main checkout of a linked worktree, whose .git is a file pointing into the main repo's .git/worktrees/; for
 * anything else (an ordinary repo, a submodule, a worktree of a bare repo) the root itself.
 */
export function mainRoot(root) {
  if (mains.has(root)) return mains.get(root);
  let main = root;
  try {
    const dotgit = path.join(root, '.git');
    if (fs.statSync(dotgit).isFile()) {
      const gitdir = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotgit, 'utf8'))?.[1]?.trim();
      const dir = gitdir && path.resolve(root, gitdir);
      // (a submodule's gitdir has no commondir: it's its own repo, and its own lot)
      const common = dir && path.resolve(dir, fs.readFileSync(path.join(dir, 'commondir'), 'utf8').trim());
      if (common && path.basename(common) === '.git' && fs.existsSync(path.dirname(common))) main = path.dirname(common);
    }
  } catch { /* not a worktree */ }
  mains.set(root, main);
  return main;
}

/** The lot a folder's agents go to on its own: its repo's (the main checkout's, for a worktree), else the folder. */
export function autoLot(cwd) {
  if (!cwd || cwd === '?') return cwd;
  const root = repoRoot(cwd);
  return root ? mainRoot(root) : cwd;
}

/** A folder's own lot: the nearest folder split off its repo's (it, or one it's in), else its repo's (autoLot). */
export function ownLot(cwd, splits) {
  if (splits?.length && cwd && cwd !== '?') {
    let best = null;
    for (const s of splits) if ((cwd === s || cwd.startsWith(`${s}/`)) && (!best || s.length > best.length)) best = s;
    if (best) return best;
  }
  return autoLot(cwd);
}

/** The splits with `folder` split off its repo's lot (on true) or back onto it (false). Throws on one that's no split. */
export function split(splits, folder, on) {
  const list = (splits || []).filter((s) => s !== folder);
  if (!on) return list;
  if (typeof folder !== 'string' || !folder.startsWith('/') || folder.length > 1024) throw new Error('Which folder?');
  if (autoLot(folder) === folder) throw new Error('That folder is a lot of its own already');
  return [...list, folder].sort();
}

/** Where a lot has been joined to, following the joins on (a onto b, b onto c: a is on c); itself if not joined. */
export function resolve(key, joins) {
  let k = key;
  const seen = new Set();
  while (k != null && joins?.[k] != null && !seen.has(k)) {
    seen.add(k);
    k = joins[k];
  }
  return k;
}

/** The joins with `from` joined onto `to`, or split off again (to null). Throws on a join that would go round in a loop. */
export function join(joins, from, to) {
  const out = { ...joins };
  if (typeof from !== 'string' || !from || from.length > 1024) throw new Error('Which lot?');
  if (to == null) {
    delete out[from];
    return out;
  }
  if (typeof to !== 'string' || !to || to.length > 1024) throw new Error('Onto which lot?');
  if (resolve(to, joins) === from || to === from) throw new Error('That lot is already joined onto this one');
  out[from] = to;
  return out;
}

/** The lots joined onto `key`, directly or through another: [from…]. */
export const joinedOnto = (key, joins) => Object.keys(joins || {}).filter((k) => k !== key && resolve(k, joins) === key).sort();

/** A lot key's name: its folder's, less any `box:` an outpost's carries. */
const nameOf = (key) => path.basename(String(key).replace(/^[^/:]+:(?=\/)/, '')) || String(key);

/**
 * One kind of what the server sends the pages, with every lot key put through `to` (the joins), and what lands on the
 * same lot merged: agents and sleepers get their `lot`, lots are merged into one per lot, and today's time and the git
 * counts are added up.
 */
export function rejoin(kind, value, to) {
  if (value == null) return value;
  if (kind === 'agents' || kind === 'sleepers' || kind === 'rested') return value.map((a) => (a.lot == null ? a : { ...a, lot: to(a.lot) }));
  if (kind === 'lots') {
    const out = new Map();
    for (const l of value) {
      const k = to(l.cwd);
      const was = out.get(k);
      const folders = [...new Set([...(was?.folders || []), ...(l.folders || []), ...(l.cwd !== k ? [l.cwd] : [])])].sort();
      if (!was) out.set(k, { ...l, cwd: k, project: l.cwd === k ? l.project : nameOf(k), folders });
      else {
        // (a lot an agent's on now has no lastSeen: the merged one is in use if any of its parts is)
        const lastSeen = was.lastSeen == null || l.lastSeen == null ? null : Math.max(was.lastSeen, l.lastSeen);
        out.set(k, { ...was, ...(l.cwd === k ? { project: l.project, host: l.host } : {}), lastSeen, folders });
      }
    }
    return [...out.values()].map((l) => (l.folders.length ? l : (({ folders, ...rest }) => rest)(l)));
  }
  if (kind === 'today') {
    const sum = (m) => {
      const out = {};
      for (const [k, v] of Object.entries(m || {})) out[to(k)] = (out[to(k)] || 0) + (v || 0);
      return out;
    };
    const work = {};
    for (const [k, v] of Object.entries(value.work || {})) work[to(k)] = [...(work[to(k)] || []), ...(v || [])];
    const costs = value.costs ? sum(value.costs) : null;
    return { ...value, projects: sum(value.projects), work, allTime: sum(value.allTime),
      ...(costs && Object.keys(costs).length ? { costs } : {}) };
  }
  if (kind === 'git') {
    const out = {};
    for (const [k, g] of Object.entries(value)) {
      const was = out[to(k)];
      out[to(k)] = was ? { ...was, changed: (was.changed || 0) + (g.changed || 0), commits: (was.commits || 0) + (g.commits || 0) } : g;
    }
    return out;
  }
  return value;
}
