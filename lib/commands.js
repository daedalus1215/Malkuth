// What an agent answers to after a "/": its skills and commands, for the message box to complete as you type.
//
// Claude Code:
//   - the skills it told the model about this session: a `skill_listing` attachment in the transcript (the first
//     with isInitial, then deltas as skills turn up). This is the whole list as Claude sees it: your skills, the
//     project's, plugins' and the ones built into Claude Code.
//   - skills and commands on disk, for what the listing leaves out (skills only you may start, with
//     disable-model-invocation) and for a session with no transcript yet:
//       ~/.claude/skills/<name>/SKILL.md, ~/.claude/commands/**/*.md,
//       <folder>/.claude/skills and <folder>/.claude/commands from where it started up to (not including) home
//   - its built-in commands (BUILTIN, from Claude Code 2.1.330's own list).
// A session that has no listing of its own yet borrows the skills that aren't on disk (Claude Code's own, plugins')
// from another Claude session's listing.
//
// opencode:
//   - what its background service reports for the session's folder (`opencode api get /api/skill` and
//     `/api/command`, with the folder as `?location[directory]=`): every skill OpenCode itself can load there,
//     and its user-defined commands.
//   - skills and commands on disk, when the service doesn't answer: .opencode/skills|commands and
//     .claude/skills|commands and .agents/skills in the folder's ancestors, the same under home (~/.config/opencode
//     first), plus the `skills` paths and `commands` in opencode.json(c).
//   - its built-in TUI commands (OPENCODE_BUILTIN; the service only reports user-defined ones).
//   Picking a skill fills in @<id> (how opencode loads one by hand); a command fills in /<name>.
//
// omp:
//   - what omp itself reports for the session's folder (`omp skill list --json`, under the session's profile when
//     it runs with one): the skills its own "/" menu completes, hidden from the model ones included (its menu
//     offers them to you, as this does).
//   - the skill folders on disk when the CLI doesn't answer: .omp, .claude and .agents in the folder's ancestors,
//     the same under home, plus the `customDirectories` in the omp config the session's profile uses.

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { HOME, which } from './util.js';
import { opencodeEnv } from './opencode.js';

/** Claude Code's built-in commands that make sense from here (2.1.330), with its own descriptions where it has one. */
export const BUILTIN = [
  ['add-dir', 'Add a working directory'],
  ['branch', 'Create a branch of the current conversation at this point'],
  ['btw', 'Ask a side question without interrupting Claude'],
  ['clear', 'Start a new session with empty context; the old one stays in /resume'],
  ['compact', 'Free up context by summarizing the conversation so far'],
  ['config', 'Open settings'],
  ['context', 'Show what fills the context'],
  ['copy', 'Copy the last response to clipboard (/copy 2 for the one before)'],
  ['doctor', 'Check the health of your Claude Code install'],
  ['effort', "Set the model's effort level"],
  ['exit', 'Exit Claude Code'],
  ['export', 'Export this session to a file or clipboard'],
  ['fast', 'Toggle fast mode'],
  ['feedback', 'Send feedback to Anthropic or report a bug'],
  ['focus', 'Toggle focus view: just your prompt, summary, and response'],
  ['fork', 'Copy this conversation into a new background session and keep working here'],
  ['goal', 'Set a goal Claude checks before stopping'],
  ['help', 'Show help and available commands'],
  ['hooks', 'View hook configurations for tool events'],
  ['ide', 'Manage IDE integrations and show status'],
  ['keybindings', 'Open your keyboard shortcuts file'],
  ['login', 'Sign in with your Anthropic account'],
  ['logout', 'Sign out from your Anthropic account'],
  ['mcp', 'Manage MCP servers'],
  ['memory', 'Edit CLAUDE.md files and memory settings'],
  ['model', 'Set the AI model for Claude Code'],
  ['output-style', 'List output styles or switch to one'],
  ['permissions', 'Manage allow and deny tool permission rules'],
  ['plan', 'Turn on plan mode or view the plan'],
  ['plugin', 'Manage Claude Code plugins'],
  ['recap', 'Generate a one-line session recap now'],
  ['release-notes', 'View release notes'],
  ['reload-skills', 'Pick up skills added or changed on disk during this session'],
  ['resume', 'Resume a conversation'],
  ['rewind', 'Restore earlier code, conversation, or both'],
  ['skills', 'List available skills'],
  ['status', 'Show version, account, model, MCP servers, and setup warnings'],
  ['statusline', 'Set up the status line'],
  ['tasks', "View and manage this session's background work"],
  ['theme', 'Change the theme'],
  ['usage', 'Show session cost, plan usage, and activity stats'],
  ['version', "Show this session's version"],
].map(([name, description]) => ({ name, description, kind: 'command' }));

/** opencode's built-in TUI commands (the service's /api/command only reports user-defined ones). */
export const OPENCODE_BUILTIN = [
  ['agent', 'Switch agent'],
  ['compact', 'Free up context by summarizing the conversation so far'],
  ['connect', 'Connect a provider and sign in'],
  ['exit', 'Exit opencode'],
  ['help', 'Show help and available commands'],
  ['mcps', 'Manage MCP servers'],
  ['models', 'Switch model'],
  ['new', 'Start a new session'],
  ['redo', 'Redo the last change'],
  ['reload', 'Reload configuration'],
  ['share', 'Share this session'],
  ['themes', 'Change the theme'],
  ['undo', 'Undo the last change'],
].map(([name, description]) => ({ name, description, kind: 'command' }));

// ---------- a SKILL.md's or command's frontmatter ----------

/** The `key: value` pairs of a Markdown file's frontmatter (folded and quoted values too), and the body after it. */
export function frontmatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z0-9_-]+):[ \t]*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^[>|][+-]?$/.test(v)) {
      // a block: the indented lines under it (">" folds them into one line, "|" keeps the breaks)
      const block = [];
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) block.push(lines[++i].trim());
      v = v[0] === '>' ? block.filter(Boolean).join(' ') : block.join('\n').trim();
    } else if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'");
    meta[kv[1]] = v;
  }
  return { meta, body: text.slice(m[0].length) };
}

const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
const no = (v) => /^(false|no|off)$/i.test(String(v ?? ''));

/** The skills in a skills folder: each <dir>/SKILL.md, named by its frontmatter (else the folder). */
export function skillsIn(dir) {
  const out = [];
  let names;
  try { names = fs.readdirSync(dir); } catch { return out; }
  for (const d of names.sort()) {
    const text = read(path.join(dir, d, 'SKILL.md'));
    if (text == null) continue;
    const { meta } = frontmatter(text);
    if (no(meta['user-invocable'])) continue; // only the model may start it: Claude leaves it out of its menu
    out.push({ name: meta.name || d, description: meta.description || '', kind: 'skill' });
  }
  return out;
}

/**
 * The skills in an opencode skills folder, as opencode discovers them: a root-level <id>.md, each <dir>/SKILL.md,
 * and SKILL.md nested in grouping folders (up to six deep; a skill folder isn't searched inside). An opencode
 * skill's ID is its file or folder name, not frontmatter's display name, and picking one fills in `@<id>`.
 */
export function opencodeSkillsIn(dir) {
  const out = [];
  const walk = (current, depth) => {
    let ents;
    try { ents = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const e of ents.sort((a, b) => a.name.localeCompare(b.name))) {
      const f = path.join(current, e.name);
      if (e.isDirectory() || (e.isSymbolicLink() && isDir(f))) {
        if (e.name.startsWith('.') || e.name === 'node_modules') continue;
        const text = read(path.join(f, 'SKILL.md'));
        if (text != null) {
          const { meta } = frontmatter(text);
          out.push({ name: e.name, description: meta.description || '', kind: 'skill', invoke: '@' });
          continue; // a skill folder is one skill: opencode doesn't search inside it
        }
        if (depth < 6) walk(f, depth + 1);
        continue;
      }
      if (depth === 0 && e.name.endsWith('.md') && e.name !== 'SKILL.md') {
        const text = read(f);
        if (text == null) continue;
        const { meta, body } = frontmatter(text);
        const first = body.split(/\r?\n/).map((l) => l.replace(/^#+\s*/, '').trim()).find(Boolean) || '';
        out.push({ name: e.name.slice(0, -3), description: (meta.description || first).slice(0, 200), kind: 'skill', invoke: '@' });
      }
    }
  };
  walk(dir, 0);
  return out;
}

/** The commands in a commands folder: each .md file, a subfolder's named with a colon (frontend/test.md → frontend:test).
 *  opencode names nested commands with a slash instead (team/review.md → team/review), and calls them commands. */
export function commandsIn(dir, prefix = '', { sep = ':', kind = 'skill' } = {}) {
  const out = [];
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents.sort((a, b) => a.name.localeCompare(b.name))) {
    const f = path.join(dir, e.name);
    if (e.isDirectory() || (e.isSymbolicLink() && isDir(f))) {
      if (prefix.split(sep).length < 4) out.push(...commandsIn(f, `${prefix}${e.name}${sep}`, { sep, kind }));
      continue;
    }
    if (!e.name.endsWith('.md')) continue;
    const text = read(f);
    if (text == null) continue;
    const { meta, body } = frontmatter(text);
    const first = body.split(/\r?\n/).map((l) => l.replace(/^#+\s*/, '').trim()).find(Boolean) || '';
    const hint = meta['argument-hint'] ? ` ${meta['argument-hint']}` : '';
    out.push({ name: `${prefix}${e.name.slice(0, -3)}`, description: (meta.description || first).slice(0, 200), kind, hint: hint.trim() || undefined });
  }
  return out;
}

/** The folders a session started in `cwd` takes project skills from: it and each one above it, short of home. */
export function projectDirs(cwd, home = HOME) {
  const out = [];
  if (!cwd || !path.isAbsolute(cwd)) return out;
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    if (d === home) break;
    out.push(d);
    if (path.dirname(d) === d) break;
  }
  return out;
}

/** What's on disk for a Claude session started in `cwd`: the project's nearest first, then yours. */
export function claudeOnDisk(cwd, home = HOME) {
  const out = [];
  for (const d of projectDirs(cwd, home)) {
    out.push(...skillsIn(path.join(d, '.claude', 'skills')), ...commandsIn(path.join(d, '.claude', 'commands')));
  }
  out.push(...skillsIn(path.join(home, '.claude', 'skills')), ...commandsIn(path.join(home, '.claude', 'commands')));
  return out;
}

// ---------- opencode: on disk, in config, and from its service ----------

/**
 * What's on disk for an opencode session started in `cwd`, nearest project first, then yours:
 * .opencode, .claude and .agents in the folder's ancestors, then ~/.config/opencode, ~/.claude, ~/.agents.
 * Nested commands keep opencode's own spelling (team/review), not Claude's colon.
 */
export function opencodeOnDisk(cwd, home = HOME) {
  const out = [];
  const from = (base) => {
    out.push(
      ...opencodeSkillsIn(path.join(base, '.opencode', 'skills')),
      ...commandsIn(path.join(base, '.opencode', 'commands'), '', { sep: '/', kind: 'command' }),
      ...commandsIn(path.join(base, '.opencode', 'command'), '', { sep: '/', kind: 'command' }),
      ...opencodeSkillsIn(path.join(base, '.claude', 'skills')),
      ...opencodeSkillsIn(path.join(base, '.agents', 'skills')),
    );
  };
  for (const d of projectDirs(cwd, home)) from(d);
  const global = path.join(home, '.config', 'opencode');
  out.push(
    ...opencodeSkillsIn(path.join(global, 'skills')),
    ...commandsIn(path.join(global, 'commands'), '', { sep: '/', kind: 'command' }),
    ...commandsIn(path.join(global, 'command'), '', { sep: '/', kind: 'command' }),
  );
  out.push(...opencodeSkillsIn(path.join(home, '.claude', 'skills')));
  out.push(...opencodeSkillsIn(path.join(home, '.agents', 'skills')));
  return out;
}

const parseJsonc = (text) => {
  try { return JSON.parse(text); } catch { /* comments and trailing commas: strip tolerantly */ }
  try { return JSON.parse(text.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/,\s*([}\]])/g, '$1')); } catch { return null; }
};

/** The `skills` paths and `commands` in an opencode session's opencode.json(c) files (nearest first, then global). */
export function opencodeConfigEntries(cwd, home = HOME) {
  const files = [];
  const add = (d) => { for (const n of ['opencode.json', 'opencode.jsonc']) files.push(path.join(d, n)); };
  for (const d of projectDirs(cwd, home)) { add(d); add(path.join(d, '.opencode')); }
  add(path.join(home, '.config', 'opencode'));
  const skillDirs = [];
  const commands = [];
  for (const f of files) {
    const text = read(f);
    if (text == null) continue;
    const cfg = parseJsonc(text);
    if (!cfg || typeof cfg !== 'object') continue;
    if (Array.isArray(cfg.skills)) for (const s of cfg.skills) {
      if (typeof s !== 'string' || /^https?:\/\//.test(s)) continue; // a remote catalog can't be read from disk
      const dir = s === '~' || s.startsWith('~/') ? path.join(home, s.slice(1))
        : path.isAbsolute(s) ? s
        : cwd ? path.resolve(cwd, s) : null; // relative paths are from the working directory
      if (dir && !skillDirs.includes(dir)) skillDirs.push(dir);
    }
    if (cfg.commands && typeof cfg.commands === 'object') for (const [name, c] of Object.entries(cfg.commands)) {
      if (c && typeof c === 'object') commands.push({ name, description: String(c.description || ''), kind: 'command' });
    }
  }
  return { skillDirs, commands };
}

/** One list from the opencode background service for `cwd` (its skills, or its user commands), or null. */
async function opencodeServiceList(kind, cwd) {
  const bin = which('opencode');
  if (!bin || !cwd || !path.isAbsolute(cwd)) return null;
  // the folder goes in the query (encoded): v2.3.2 ignores `--param directory=` and answers for its home folder
  const pathname = `${kind === 'skill' ? '/api/skill' : '/api/command'}?location[directory]=${encodeURIComponent(cwd)}`;
  const stdout = await new Promise((resolve) => {
    execFile(bin, ['api', 'get', pathname], { timeout: 3000, maxBuffer: 8 << 20, env: opencodeEnv() },
      (err, out) => resolve(err ? null : out));
  });
  if (!stdout) return null;
  try {
    const j = JSON.parse(stdout.slice(stdout.indexOf('{')));
    return Array.isArray(j?.data) ? j.data : null;
  } catch { return null; }
}

/**
 * What an opencode session answers to after a "/": its service's own list first (skills it can actually load,
 * user commands), then what's on disk and in its config, then opencode's built-in TUI commands.
 */
export async function opencodeCommands({ cwd, home = HOME, service = true } = {}) {
  const [svcSkills, svcCommands] = service && cwd && path.isAbsolute(cwd)
    ? await Promise.all([opencodeServiceList('skill', cwd), opencodeServiceList('command', cwd)])
    : [null, null];
  const fromService = [
    ...(svcSkills || []).filter((s) => s?.id && s.description).map((s) => ({ name: s.id, description: String(s.description), kind: 'skill', invoke: '@' })),
    ...(svcCommands || []).filter((c) => c?.name).map((c) => ({ name: c.name, description: String(c.description || ''), kind: 'command' })),
  ];
  const { skillDirs, commands } = opencodeConfigEntries(cwd, home);
  const fromDisk = [...opencodeOnDisk(cwd, home), ...skillDirs.flatMap((d) => opencodeSkillsIn(d))];
  return merge(fromService, fromDisk, commands, OPENCODE_BUILTIN);
}

// ---------- omp ----------

/**
 * What omp reports for `cwd` (`omp skill list --json`, the list its own "/" menu completes skills from), or null
 * when the CLI doesn't answer: no binary, a folder that isn't there, or output that isn't its list. The
 * `--profile` flag goes before the subcommand: omp's parser only knows it on the top command.
 */
async function ompSkillList(cwd, profile) {
  const bin = which('omp');
  if (!bin || !cwd || !path.isAbsolute(cwd)) return null;
  const args = [...(profile ? ['--profile', String(profile)] : []), 'skill', 'list', '--json'];
  const stdout = await new Promise((resolve) => {
    execFile(bin, args, { timeout: 5000, maxBuffer: 8 << 20, cwd }, (err, out) => resolve(err ? null : out));
  });
  if (!stdout) return null;
  try {
    const j = JSON.parse(stdout.slice(stdout.indexOf('{')));
    return Array.isArray(j?.skills) ? j.skills : null;
  } catch { return null; }
}

/** The paths under an omp config.yml's `customDirectories:` (its extra skill folders), resolved against `base`. */
function ompConfigSkillDirs(file, base, home = HOME) {
  const text = read(file);
  if (text == null) return [];
  const lines = text.split('\n');
  const at = lines.findIndex((l) => /^\s*customDirectories\s*:/.test(l));
  if (at < 0) return [];
  const indent = lines[at].search(/\S/);
  const dirs = [];
  for (const l of lines.slice(at + 1)) {
    const bare = l.trim();
    if (!bare || bare.startsWith('#')) continue;
    if (l.search(/\S/) <= indent) break; // the list is over: a key or an item at this level or shallower
    const m = /^-\s*(.+)$/.exec(bare);
    if (!m) break;
    const p = m[1].trim().replace(/^['"]|['"]$/g, '');
    const dir = p === '~' ? home : p.startsWith('~/') ? path.join(home, p.slice(2))
      : path.isAbsolute(p) ? p : path.resolve(base, p);
    if (!dirs.includes(dir)) dirs.push(dir);
  }
  return dirs;
}

/**
 * What's on disk for an omp session when its CLI can't answer, as omp discovers them: .omp, .claude and .agents
 * skill folders in the session's folder and each one above it, the same under home, and the `customDirectories`
 * in the omp config the session runs under — a profile's config replaces the default's, as omp reads it.
 */
export function ompOnDisk(cwd, profile, home = HOME) {
  const out = [];
  for (const d of projectDirs(cwd, home)) {
    for (const sub of ['.omp', '.claude', '.agents']) out.push(...skillsIn(path.join(d, sub, 'skills')));
    for (const p of ompConfigSkillDirs(path.join(d, '.omp', 'config.yml'), d, home)) out.push(...skillsIn(p));
  }
  const agentDir = profile
    ? path.join(home, '.omp', 'profiles', String(profile), 'agent')
    : path.join(home, '.omp', 'agent');
  for (const p of ompConfigSkillDirs(path.join(agentDir, 'config.yml'), home, home)) out.push(...skillsIn(p));
  for (const sub of ['.claude', '.agents']) out.push(...skillsIn(path.join(home, sub, 'skills')));
  return out;
}

/**
 * What an omp session answers to after a "/": the skills omp itself reports for the session's folder, then what's
 * on disk and in its config when the CLI doesn't answer. Skills omp hides from the model stay in: its own menu
 * offers them to you, as this one does.
 */
export async function ompCommands({ cwd, profile, home = HOME, cli = true } = {}) {
  const fromCli = cli ? await ompSkillList(cwd, profile) : null;
  if (fromCli) {
    return merge(fromCli.filter((s) => s?.name)
      .map((s) => ({ name: String(s.name), description: String(s.description || '').trim(), kind: 'skill' })));
  }
  return merge(ompOnDisk(cwd, profile, home));
}

// ---------- the listing in a transcript ----------

const MARK = Buffer.from('"skill_listing"');
const CHUNK = 1 << 22;
const listings = new Map(); // transcript -> { ino, offset, skills: Map name -> description, at }

/**
 * The descriptions in a listing's text ("- name: what it's for", one a line) for its names, by what you'd type: a
 * skill listed with another name to type ("- ship-local (ship): …") goes by that one.
 */
export function listingDescriptions(content, names) {
  const byLen = [...names].sort((a, b) => b.length - a.length);
  const out = new Map(names.map((n) => [n, '']));
  let cur = null;
  for (const line of String(content || '').split('\n')) {
    let hit = null;
    if (line.startsWith('- ')) {
      for (const x of byLen) {
        const m = line.startsWith(`- ${x}`) && /^(?: \(([^)\s]+)\))?(?::|$)/.exec(line.slice(x.length + 2));
        if (m) { hit = { x, alias: m[1], rest: line.slice(x.length + 2 + m[0].length) }; break; }
      }
    }
    if (hit) {
      cur = hit.alias || hit.x;
      if (hit.alias) out.delete(hit.x);
      out.set(cur, hit.rest.trim());
    } else if (cur && line.trim()) out.set(cur, `${out.get(cur)} ${line.trim()}`);
  }
  return out;
}

function take(line, c) {
  let a;
  try { a = JSON.parse(line).attachment; } catch { return; }
  if (a?.type !== 'skill_listing' || !Array.isArray(a.names)) return;
  if (a.isInitial) c.skills = new Map();
  for (const [n, d] of listingDescriptions(a.content, a.names)) c.skills.set(n, d);
  c.at = Date.now();
}

/**
 * The skills a Claude transcript's listing gave (name → description), or null when it has none yet. Reads only what
 * was added since the last look.
 */
export function transcriptSkills(file) {
  if (!file) return null;
  let st;
  try { st = fs.statSync(file); } catch { return null; }
  let c = listings.get(file);
  if (!c || c.ino !== st.ino || st.size < c.offset) c = { ino: st.ino, offset: 0, skills: null, at: 0 };
  if (st.size > c.offset) {
    let fd;
    try {
      fd = fs.openSync(file, 'r');
      const buf = Buffer.allocUnsafe(CHUNK);
      while (c.offset < st.size) {
        const n = fs.readSync(fd, buf, 0, Math.min(CHUNK, st.size - c.offset), c.offset);
        if (!n) break;
        const end = buf.lastIndexOf(10, n - 1);
        if (end < 0) {
          if (n < CHUNK) break; // a line still being written: wait for the rest
          c.offset += n; // one line longer than a chunk (a huge tool result): no listing is that big
          continue;
        }
        const view = buf.subarray(0, end + 1);
        for (let i = view.indexOf(MARK); i !== -1; i = view.indexOf(MARK, i + 1)) {
          const s = view.lastIndexOf(10, i) + 1;
          const e = view.indexOf(10, i);
          take(view.toString('utf8', s, e), c);
          i = e;
        }
        c.offset += end + 1;
      }
    } catch { /* gone mid-read: what we have */ } finally {
      if (fd != null) fs.closeSync(fd);
    }
  }
  listings.set(file, c);
  if (listings.size > 200) listings.delete(listings.keys().next().value);
  return c.skills;
}

// ---------- all of it ----------

/** Order: the listing's (Claude's own words), then what's only on disk, then the built-in commands; one of each name. */
function merge(...lists) {
  const seen = new Map();
  for (const list of lists) {
    for (const x of list) {
      if (!x?.name || seen.has(x.name)) continue;
      seen.set(x.name, x);
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * What a Claude session answers to after a "/". `others`: other Claude sessions' transcripts, to borrow Claude
 * Code's own and plugins' skills from while this one has no listing yet.
 */
export function claudeCommands({ cwd, transcript, others = [], home = HOME } = {}) {
  const disk = claudeOnDisk(cwd, home);
  let listed = transcriptSkills(transcript);
  if (!listed) {
    // borrow: the newest other listing, minus whatever came from that session's folders or yours
    const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
    const best = others.filter((o) => o?.transcript && o.transcript !== transcript)
      .map((o) => ({ o, skills: transcriptSkills(o.transcript), t: mtime(o.transcript) }))
      .filter((x) => x.skills?.size)
      .sort((a, b) => b.t - a.t)[0];
    if (best) {
      const theirs = new Set(claudeOnDisk(best.o.cwd, home).map((x) => x.name));
      listed = new Map([...best.skills].filter(([n]) => !theirs.has(n)));
    }
  }
  const fromListing = [...(listed || [])].map(([name, description]) => ({ name, description, kind: 'skill' }));
  return merge(fromListing, disk, BUILTIN);
}

/** What an agent answers to after a "/", by harness; [] for one this doesn't know yet. (Async: opencode's list
 *  may come from its background service.) */
export async function commandsFor(agent, others = []) {
  if (agent?.harness === 'claude') return claudeCommands({ cwd: agent.homeCwd || agent.cwd, transcript: agent.transcript, others });
  if (agent?.harness === 'opencode') return opencodeCommands({ cwd: agent.homeCwd || agent.cwd });
  if (agent?.harness === 'omp') return ompCommands({ cwd: agent.homeCwd || agent.cwd, profile: agent.profile });
  return [];
}
