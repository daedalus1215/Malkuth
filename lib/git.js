// Git, read-only: which repo a folder is in, what's uncommitted there, and the diff of it.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { HOME } from './util.js';

const roots = new Map(); // dir -> git root (or null), cached for the life of the server

/** The git work tree a folder is in (a .git dir or a worktree's .git file), or null. Never ~ itself. */
export function repoRoot(dir) {
  if (!dir || typeof dir !== 'string') return null;
  if (roots.has(dir)) return roots.get(dir);
  let root = null;
  const parent = path.dirname(dir);
  if (dir === HOME || parent === dir) root = null; // a dotfiles repo in ~ would claim everything
  else if (fs.existsSync(path.join(dir, '.git'))) root = dir;
  else root = repoRoot(parent);
  roots.set(dir, root);
  return root;
}

const MAX_BUFFER = 8 * 1024 * 1024;

function git(cwd, args, { ok = [0] } = {}) {
  return new Promise((resolve, reject) => {
    execFile('git', ['-C', cwd, '-c', 'core.quotepath=off', '-c', 'diff.mnemonicPrefix=false', '-c', 'diff.noprefix=false', ...args], { maxBuffer: MAX_BUFFER, timeout: 10000, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } },
      (err, stdout) => {
        if (err && !ok.includes(err.code)) reject(err);
        else resolve(stdout);
      });
  });
}

/** Parses `git status --porcelain=v1 -z` into [{ path, status }] (status: the two XY letters, trimmed). */
export function parseStatus(out) {
  const parts = String(out).split('\0');
  const files = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.length < 4) continue;
    const xy = p.slice(0, 2);
    files.push({ path: p.slice(3), status: xy.trim() || xy });
    if (xy[0] === 'R' || xy[0] === 'C') i++; // a rename carries its old name in the next field
  }
  return files;
}

/** Parses `git diff --numstat -z` into a map path -> { add, del } (binary files count as null). */
export function parseNumstat(out) {
  const m = new Map();
  const parts = String(out).split('\0');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const f = /^(-|\d+)\t(-|\d+)\t(.*)$/s.exec(p);
    if (!f) continue;
    let name = f[3];
    if (!name) { name = parts[i + 2]; i += 2; } // a rename: "a\tb\t\0old\0new"
    m.set(name, { add: f[1] === '-' ? null : Number(f[1]), del: f[2] === '-' ? null : Number(f[2]) });
  }
  return m;
}

const hasHead = async (root) => git(root, ['rev-parse', '--verify', '-q', 'HEAD']).then(() => true, () => false);

/** What's uncommitted in a repo: [{ path, status, add, del }], against HEAD (staged and not). */
export async function status(root) {
  const [st, head] = await Promise.all([git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']), hasHead(root)]);
  const files = parseStatus(st);
  const nums = head ? parseNumstat(await git(root, ['diff', 'HEAD', '--no-ext-diff', '--numstat', '-z'])) : new Map();
  for (const f of files) {
    Object.assign(f, nums.get(f.path) || { add: null, del: null });
    if (f.status === '??' && f.add == null) f.add = lineCount(path.join(root, f.path));
    if (f.status === '??' && f.add != null) f.del = 0;
  }
  return files;
}

/** Lines in a new (untracked) text file, or null for a binary or a big one. */
function lineCount(file) {
  try {
    if (fs.statSync(file).size > 2 * 1024 * 1024) return null;
    const buf = fs.readFileSync(file);
    if (buf.subarray(0, 8000).includes(0)) return null;
    let n = 0;
    for (const b of buf) if (b === 10) n++;
    return n + (buf.length && buf[buf.length - 1] !== 10 ? 1 : 0);
  } catch { return null; }
}

/** How many commits (not merges) were made in a repo since a moment, on any branch. */
export async function commitsSince(root, ms) {
  if (!(await hasHead(root))) return 0;
  const out = await git(root, ['log', '--all', '--no-merges', `--since=${new Date(ms).toISOString()}`, '--format=%H']);
  return new Set(out.split('\n').filter(Boolean)).size;
}

/** The branch a repo is on (or a short commit, detached). */
export async function branch(root) {
  const b = (await git(root, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => '')).trim();
  if (b && b !== 'HEAD') return b;
  return (await git(root, ['rev-parse', '--short', 'HEAD']).catch(() => '')).trim() || null;
}

const DIFF_MAX = 600 * 1024;

/**
 * The diff of some of a repo's uncommitted files against HEAD (paths relative to the root), untracked ones shown as
 * new. Capped at DIFF_MAX characters; { text, truncated }.
 */
export async function diff(root, paths, untracked = new Set()) {
  if (!paths.length) return { text: '', truncated: false };
  const tracked = paths.filter((p) => !untracked.has(p));
  const head = await hasHead(root);
  let text = '';
  if (tracked.length) text += await git(root, head ? ['diff', 'HEAD', '--no-ext-diff', '--no-color', '--', ...tracked] : ['diff', '--cached', '--no-ext-diff', '--no-color', '--', ...tracked]);
  for (const p of paths.filter((x) => untracked.has(x))) {
    if (text.length > DIFF_MAX) break;
    // exits 1 when there are differences, which there always are against /dev/null
    text += await git(root, ['diff', '--no-ext-diff', '--no-color', '--no-index', '--', '/dev/null', p], { ok: [0, 1] }).catch(() => '');
  }
  const truncated = text.length > DIFF_MAX;
  return { text: truncated ? text.slice(0, DIFF_MAX) : text, truncated };
}
