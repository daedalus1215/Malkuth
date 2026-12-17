// The issue source (#72; the Saved prompts map, #69): a GitHub issue of the repo of a chat's folder, found and read
// through `gh` run in that folder, made into a saved prompt's raw text (title, link and state, body, comments). Pulled
// on demand, never watched. What can't run here (no gh, not signed in, no GitHub remote) comes back as the reason the
// page greys *From an issue…* with.
import { execFile } from 'node:child_process';
import { TEXT_MAX, NAME_MAX } from './prompts.js';

const LIMIT = 20; // issues a search lists

/** What's typed in the search, if it names one issue: a number, #n, or an issue's URL (whatever its repo). */
export function parseRef(q) {
  const s = String(q ?? '').trim();
  let m;
  if ((m = /^#?(\d+)$/.exec(s))) return { n: Number(m[1]) };
  if ((m = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+\/[\w.-]+)\/issues\/(\d+)(?:[/?#].*)?$/i.exec(s))) return { n: Number(m[2]), repo: m[1] };
  return null;
}

/** Why gh couldn't, in a line for the greyed button: from a failed run's { code, exit, err }. */
export function ghReason({ code, exit, err = '' } = {}) {
  if (code === 'ENOENT') return "gh isn't installed here";
  if (exit === 4 || /gh auth login|not logged in/i.test(err)) return "gh isn't signed in: run gh auth login";
  if (/no git remotes|known GitHub host/i.test(err)) return 'This folder has no GitHub remote';
  if (/not a git repository/i.test(err)) return "This folder isn't a git repository";
  const line = String(err).split('\n').map((l) => l.trim()).find(Boolean);
  return line ? `gh: ${line}` : 'gh failed';
}

/** A saved prompt's name for it: #n and its title. */
export function issueName(i) {
  const s = `#${i.number} ${String(i.title ?? '').replace(/\s+/g, ' ').trim()}`;
  return s.length <= NAME_MAX ? s : `${s.slice(0, NAME_MAX - 1)}…`;
}

const CUT = '… (cut: too long to keep)';

/**
 * The issue as raw text: its title, link and state, its body verbatim, then every comment, oldest first. Over `max`,
 * the oldest comments are left out (a note says how many); a body too long by itself is cut.
 */
export function issueText(i, max = TEXT_MAX) {
  const head = `# ${i.title} (#${i.number})\n${i.url} · ${String(i.state).toLowerCase()}\n\n${String(i.body ?? '').trim() || '(no description)'}`;
  const said = (i.comments || []).map((c) => `**${c.author?.login || 'someone'}**, ${String(c.createdAt || '').slice(0, 10)}:\n${String(c.body ?? '').trim()}`);
  for (let skip = 0; skip <= said.length; skip++) {
    const kept = said.slice(skip);
    const note = skip ? `(${skip} earlier comment${skip === 1 ? '' : 's'} left out: too long to keep)\n\n` : '';
    const t = kept.length || skip ? `${head}\n\n## Comments\n\n${note}${kept.join('\n\n')}`.trimEnd() : head;
    if (t.length <= max) return t;
  }
  return `${head.slice(0, max - CUT.length)}${CUT}`;
}

/** gh's issues as the page lists them: open first, each kept in gh's order (newest updated first). */
export function sortIssues(list, repo) {
  const row = (x) => ({ n: x.number, title: x.title, state: String(x.state).toLowerCase(), updated: x.updatedAt, ...(repo ? { repo } : {}) });
  return [...list.filter((x) => x.state === 'OPEN'), ...list.filter((x) => x.state !== 'OPEN')].map(row);
}

/** Runs gh in `cwd`: { ok, out } or { ok: false, code, exit, err }. Never asks anything (no prompts, no colour). */
export function runGh(args, cwd) {
  return new Promise((resolve) => {
    execFile('gh', args, { cwd, timeout: 15000, maxBuffer: 8 << 20, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1', GH_NO_UPDATE_NOTIFIER: '1' } },
      (e, out, err) => resolve(e ? { ok: false, code: e.code, exit: typeof e.code === 'number' ? e.code : null, err: String(err || e.message) } : { ok: true, out }));
  });
}

/** The source, over a way to run gh (runGh; a fake in the tests). */
export function makeIssues(run = runGh) {
  const json = (r) => { try { return JSON.parse(r.out); } catch { return null; } };
  /** The folder's repo (owner/name), or why not. */
  async function check(cwd) {
    const r = await run(['repo', 'view', '--json', 'nameWithOwner'], cwd);
    if (!r.ok) return { ok: false, reason: ghReason(r) };
    const repo = json(r)?.nameWithOwner;
    return repo ? { ok: true, repo } : { ok: false, reason: 'gh: no repo' };
  }
  /** Up to 20 issues matching `q` (open first); empty: the open ones lately updated. A #n or URL: that one alone. */
  async function search(cwd, q) {
    const c = await check(cwd);
    if (!c.ok) return c;
    const ref = parseRef(q);
    if (ref) {
      const repo = ref.repo || c.repo;
      const r = await run(['issue', 'view', String(ref.n), '-R', repo, '--json', 'number,title,state,updatedAt'], cwd);
      const i = r.ok && json(r);
      return { ok: true, repo: c.repo, issues: i ? sortIssues([i], ref.repo) : [] };
    }
    const words = String(q ?? '').trim();
    const r = await run(['issue', 'list', '-R', c.repo, '--state', words ? 'all' : 'open', '--search', `${words} sort:updated-desc`.trim(),
      '--limit', String(LIMIT), '--json', 'number,title,state,updatedAt'], cwd);
    if (!r.ok) return { ok: false, reason: ghReason(r) };
    return { ok: true, repo: c.repo, issues: sortIssues(json(r) || []) };
  }
  /** One issue as a saved prompt's { name, text } with its url, from its repo (the folder's, unless named). */
  async function fetch(cwd, { n, repo } = {}) {
    if (!Number.isInteger(n) || n < 1) return { ok: false, reason: 'Which issue?' };
    if (repo != null && !/^[\w.-]+\/[\w.-]+$/.test(repo)) return { ok: false, reason: 'Which repo?' };
    let where = repo;
    if (!where) {
      const c = await check(cwd);
      if (!c.ok) return c;
      where = c.repo;
    }
    const r = await run(['issue', 'view', String(n), '-R', where, '--json', 'number,title,state,url,body,comments'], cwd);
    if (!r.ok) return { ok: false, reason: ghReason(r) };
    const i = json(r);
    if (!i) return { ok: false, reason: 'gh: unreadable answer' };
    return { ok: true, name: issueName(i), text: issueText(i), url: i.url };
  }
  return { check, search, fetch };
}
