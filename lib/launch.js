// Start a new agent in its own tmux session (optionally with a terminal window attached).
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { HOME, which } from './util.js';
import { newSession, openTerminal, sessionExists } from './tmux.js';
import * as hermes from './hermes.js';
import { opencodeModels, opencodeEnv, offers } from './opencode.js';
import { grokBin, grokReady, assertGrokReady } from './grok.js';

// A prompt that starts with "-" would be parsed as a flag; a leading space is harmless to the model.
const safePrompt = (p) => (p.startsWith('-') ? ` ${p}` : p);

const HARNESSES = {
  claude: {
    label: 'Claude Code',
    bin: 'claude',
    // aliases: the CLI maps each to that family's current model, so these never go stale
    models: ['opus', 'sonnet', 'haiku', 'fable'],
    argv: ({ model, prompt, name }) => [
      ...(model ? ['--model', model] : []),
      ...(name ? ['-n', name] : []),
      ...(prompt ? [safePrompt(prompt)] : []),
    ],
  },
  omp: {
    label: 'omp',
    bin: 'omp',
    // no profile is omp's own default, under ~/.omp/agent
    profiles: () => ({ names: ompProfiles(), models: {}, active: null }),
    // a profile brings its own model and settings: with one, omp is left to it
    argv: ({ model, prompt, profile }) => [
      ...(profile ? [`--profile=${profile}`] : model ? [`--model=${model}`] : []),
      ...(prompt ? [safePrompt(prompt)] : []),
    ],
  },
  pi: {
    label: 'pi',
    bin: 'pi',
    argv: ({ model, prompt }) => [...(model ? ['--model', model] : []), ...(prompt ? [safePrompt(prompt)] : [])],
  },
  hermes: {
    label: 'Hermes',
    bin: 'hermes',
    // a bare `hermes` runs in whichever profile `hermes profile use` left sticky, so the dialog always names one
    profiles: hermes.profiles,
    profileRequired: true,
    // -p goes before the subcommand; like omp's, a profile brings its own model (and provider)
    argv: ({ model, prompt, profile }) => [
      ...(profile ? ['-p', profile] : []),
      'chat',
      ...(!profile && model ? ['-m', model] : []),
      ...(prompt ? ['-q', safePrompt(prompt)] : []),
    ],
  },
  opencode: {
    label: 'opencode',
    bin: 'opencode',
    // the TUI takes no model flag (2.x refuses --model): a picked model pre-creates the session with it
    // through the background service, and the TUI then opens that session with -s (see launch() below)
    argv: ({ prompt }) => (prompt ? ['--prompt', safePrompt(prompt)] : []),
  },
  grok: {
    label: 'Grok',
    bin: 'cursor-agent',
    models: ['grok-4.7', 'grok-4.6'],
    argv: ({ model, prompt }) => [
      '--trust',
      ...(model ? ['--model', model] : []),
      ...(prompt ? [safePrompt(prompt)] : []),
    ],
  },
};

function listDirs(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.endsWith('.git'))
      .map((d) => path.join(dir, d.name));
  } catch {
    return [];
  }
}

// Where your projects live: MALKUTH_PROJECT_DIRS (colon- or comma-separated), else the usual suspects that exist.
const PROJECT_ROOTS = ['Projects', 'projects', 'programming', 'programming2', 'code', 'src', 'dev', 'work', 'repos'];
function projectRoots() {
  const env = process.env.MALKUTH_PROJECT_DIRS;
  const raw = env ? env.split(/[:,]/).map((d) => d.trim()).filter(Boolean) : PROJECT_ROOTS.map((d) => path.join(HOME, d));
  return raw.map((d) => (d === '~' || d.startsWith('~/') ? path.join(HOME, d.slice(1)) : d));
}

const ompProfiles = () => listDirs(path.join(HOME, '.omp/profiles')).map((p) => path.basename(p));

/** The newest files under each of dirs whose name passes keep, newest first. */
function newestFiles(dirs, keep, n) {
  const files = [];
  for (const dir of dirs) {
    try {
      for (const name of fs.readdirSync(dir)) {
        if (!keep(name)) continue;
        const p = path.join(dir, name);
        files.push([p, fs.statSync(p).mtimeMs]);
      }
    } catch { /* unreadable */ }
  }
  return files.sort((a, b) => b[1] - a[1]).slice(0, n).map(([p]) => p);
}

/** Models actually used recently, read from the head of the newest omp/pi session files. */
function recentPiModels() {
  const roots = [path.join(HOME, '.omp/agent/sessions'), path.join(HOME, '.pi/agent/sessions'),
    ...ompProfiles().map((p) => path.join(HOME, '.omp/profiles', p, 'agent/sessions'))];
  const seen = new Set();
  for (const f of newestFiles(roots.flatMap(listDirs), (n) => n.endsWith('.jsonl'), 40)) {
    try {
      const fd = fs.openSync(f, 'r');
      const buf = Buffer.alloc(8192);
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      fs.closeSync(fd);
      for (const m of buf.subarray(0, n).toString('utf8').matchAll(/"type":"model_change"[^\n]*?"model":"([^"]+)"/g)) seen.add(m[1]);
    } catch { /* skip */ }
  }
  return [...seen].slice(0, 12);
}

/** Full Claude model IDs used recently, read from the tail of the newest transcripts (replies carry the model). */
function recentClaudeModels() {
  const seen = new Set();
  for (const f of newestFiles(listDirs(path.join(HOME, '.claude/projects')), (n) => n.endsWith('.jsonl'), 40)) {
    try {
      const fd = fs.openSync(f, 'r');
      const size = fs.fstatSync(fd).size;
      const buf = Buffer.alloc(Math.min(size, 65536));
      const n = fs.readSync(fd, buf, 0, buf.length, size - buf.length);
      fs.closeSync(fd);
      for (const m of buf.subarray(0, n).toString('utf8').matchAll(/"model":"(claude-[\w.-]+)"/g)) seen.add(m[1]);
    } catch { /* skip */ }
  }
  return [...seen].slice(0, 12);
}

/** MALKUTH_<HARNESS>_MODELS (comma-separated) replaces a harness's model suggestions, e.g. MALKUTH_CLAUDE_MODELS=opus,claude-sonnet-5-5. */
function modelsFromEnv(id) {
  const raw = process.env[`MALKUTH_${id.toUpperCase()}_MODELS`];
  return raw == null ? null : raw.split(',').map((m) => m.trim()).filter(Boolean);
}

function suggestedModels(id, piModels) {
  const env = modelsFromEnv(id);
  if (env) return env;
  if (id === 'claude') return [...new Set([...HARNESSES.claude.models, ...recentClaudeModels()])];
  if (id === 'grok') return HARNESSES.grok.models;
  return id === 'omp' || id === 'pi' ? piModels() : [];
}

// ---------- every model a harness offers, for the dialog's suggestions ----------
// omp and pi both list the models their configured providers actually offer (the same list their own
// model pickers show), so the dialog needn't be limited to the models recent sessions happened to use.
// Claude has no such listing (its aliases above are the choices its CLI guarantees) and Hermes's picker
// is interactive-only (a profile already names its model), so those two keep what they have. Like
// opencode's list in lib/opencode.js, a successful fetch — an empty answer included — is cached five
// minutes and a failure isn't.

const catalogCache = {}; // harness id -> { at, models }

/** `omp models --json`: { models: [{ provider, id, selector }] } — selector is omp's `provider/id` form. */
export function parseOmpModels(stdout) {
  try {
    const text = String(stdout || '');
    const j = JSON.parse(text.slice(text.indexOf('{')));
    const list = Array.isArray(j?.models) ? j.models : [];
    return [...new Set(list
      .filter((m) => m?.provider && (m.selector || m.id))
      .map((m) => m.selector || `${m.provider}/${m.id}`))];
  } catch { return []; }
}

/** `pi --list-models`: a `provider model …` table, one line per model (the rest is context/out columns). */
export function parsePiModels(stdout) {
  const models = [];
  for (const line of String(stdout || '').split('\n')) {
    const t = line.trim().split(/\s+/).filter(Boolean);
    if (t.length < 4) continue;
    const [provider, model] = t;
    if (provider === 'provider' && model === 'model') continue; // the header
    if (!/^[\w][\w.-]*$/.test(provider) || line.startsWith('No models')) continue; // warnings, notices
    models.push(`${provider}/${model}`);
  }
  return [...new Set(models)];
}

async function catalogModels(id, { ttlMs = 5 * 60e3, timeoutMs = 5000 } = {}) {
  const hit = catalogCache[id];
  if (hit && Date.now() - hit.at < ttlMs) return hit.models;
  const bin = which(HARNESSES[id].bin);
  if (!bin) return [];
  const args = id === 'omp' ? ['models', '--json'] : ['--list-models'];
  const stdout = await new Promise((resolve) => {
    execFile(bin, args, { timeout: timeoutMs, maxBuffer: 8 << 20 }, (err, out) => resolve(err ? null : out));
  });
  if (stdout == null) return []; // a failure is not cached, so the next dialog open retries it
  const models = id === 'omp' ? parseOmpModels(stdout) : parsePiModels(stdout);
  // An empty answer is cached too — it is the tool's answer (pi before its first login has no models),
  // and not caching it made every dialog open spawn the tool again: the wait before the New agent dialog.
  catalogCache[id] = { at: Date.now(), models };
  return models;
}

export const ompCatalogModels = (opts) => catalogModels('omp', opts);
export const piCatalogModels = (opts) => catalogModels('pi', opts);

/**
 * Merge each harness's catalog into an options answer's suggestions (recent models first, then anything
 * else the harness offers), the way the server fills opencode's list from its service. A
 * MALKUTH_<HARNESS>_MODELS list replaces the suggestions, catalog included, so it isn't merged over.
 */
export async function fillCatalogModels(opts, fetchers = { omp: ompCatalogModels, pi: piCatalogModels }) {
  await Promise.all((opts?.harnesses || []).map(async (h) => {
    const fetch = fetchers[h.id];
    if (!fetch || modelsFromEnv(h.id)) return;
    const models = await fetch().catch(() => []);
    if (models.length) h.models = [...new Set([...(h.models || []), ...models])];
  }));
  return opts;
}

const harnessBin = (id) => (id === 'grok' ? grokBin() : which(HARNESSES[id]?.bin));

export function options(agents) {
  const dirs = [];
  const add = (d) => { if (d && !dirs.includes(d)) dirs.push(d); };
  for (const a of agents) add(a.cwd);
  for (const root of projectRoots()) for (const d of listDirs(root).sort((a, b) => a.localeCompare(b))) add(d);
  add(HOME);
  let pi;
  const piModels = () => (pi ??= recentPiModels());
  const harnesses = Object.entries(HARNESSES).map(([id, h]) => {
    const p = h.profiles?.() || { names: [], models: {}, active: null };
    const ready = id === 'grok' ? grokReady() : null;
    return {
      id,
      label: h.label,
      available: !!harnessBin(id),
      models: suggestedModels(id, piModels),
      profiles: p.names,
      profileModels: p.models,
      activeProfile: p.active,
      profileRequired: !!h.profileRequired,
      ...(ready && !ready.ok ? { note: ready.error } : {}),
    };
  });
  return { harnesses, dirs: dirs.slice(0, 160), tmux: !!which('tmux') };
}

export const sanitize = (s) => String(s || '').trim().replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

export const binFor = (harness) => (HARNESSES[harness] ? harnessBin(harness) : null);

/** Run argv in a new tmux session (unique name), optionally with a terminal window attached. */
export async function startInTmux({ name, cwd, argv, openTerminal: withTerminal = true }) {
  if (!which('tmux')) throw new Error('tmux is not installed');
  const base = sanitize(name) || 'agent';
  let session = base;
  for (let i = 2; await sessionExists(session); i++) session = `${base}-${i}`;
  await newSession({ name: session, cwd, argv });
  const terminal = withTerminal ? openTerminal(session, cwd)[0] : null;
  return { session, cwd, terminal };
}

export function resolveDir(input) {
  let d = String(input || '').trim();
  if (!d) throw new Error('Pick a folder for the agent to work in');
  if (d === '~' || d.startsWith('~/')) d = path.join(HOME, d.slice(1));
  if (!path.isAbsolute(d)) throw new Error('Use an absolute folder path (or start it with ~/)');
  let st;
  try { st = fs.statSync(d); } catch { throw new Error(`No such folder: ${d}`); }
  if (!st.isDirectory()) throw new Error(`Not a folder: ${d}`);
  return path.resolve(d);
}

/** The command line (after the binary) for a launch request, once its model and profile check out. */
export function argvFor(req) {
  const h = HARNESSES[req.harness];
  if (!h) throw new Error('Unknown harness');
  const model = String(req.model || '').trim() || null;
  if (model && !/^[\w.:/@+#[\]-]{1,160}$/.test(model)) throw new Error('That model name has characters I won\'t pass along');
  const profile = String(req.profile || '').trim() || null;
  if (profile && !(h.profiles?.().names || []).includes(profile)) throw new Error('Unknown profile');
  const prompt = String(req.prompt || '').trim().slice(0, 20000) || null;
  return h.argv({ model, prompt, profile, name: String(req.name || '').trim() || null });
}

/** An opencode model as picked in the dialog — `provider/model`, optionally `provider/model#variant` — as the
 *  service's Model.Ref ({ providerID, id, variant? }). The form `opencode run --model` takes. */
export function opencodeModelRef(text) {
  const s = String(text || '').trim();
  const slash = s.indexOf('/');
  const providerID = slash > 0 ? s.slice(0, slash) : '';
  let modelID = slash > 0 ? s.slice(slash + 1) : '';
  let variant = null;
  const hash = modelID.indexOf('#');
  if (hash >= 0) {
    variant = modelID.slice(hash + 1) || null;
    modelID = modelID.slice(0, hash);
  }
  if (!providerID || !modelID || (hash >= 0 && !variant) || /\s/.test(s)) {
    throw new Error('That opencode model needs to look like provider/model (e.g. anthropic/claude-sonnet-4-5)');
  }
  return { providerID, modelID, ...(variant ? { variant } : {}) };
}

/** What an `opencode api` failure actually said, without echoing the whole command back. */
export function serviceErrorDetail(e) {
  const lines = `${e.stdout || ''}\n${e.stderr || ''}`.split('\n').map((s) => s.trim()).filter(Boolean);
  if (lines.length) return lines.slice(-2).join(' — ');
  return e.code != null && e.code !== '' ? `its service exited (code ${e.code})` : 'its service did not answer';
}

/** A fresh opencode session in `cwd`, on the picked model, made through its background service — the TUI refuses
 *  --model, but opens an existing session with -s, model already on it. Throws (with the service's words) if the
 *  session can't be made, so a launch never silently starts on some other model than the one picked. */
async function createOpencodeSession(bin, cwd, ref, label, title) {
  const body = { location: { directory: cwd }, model: { id: ref.modelID, providerID: ref.providerID, ...(ref.variant ? { variant: ref.variant } : {}) }, ...(title ? { title } : {}) };
  const out = await new Promise((resolve, reject) => {
    execFile(bin, ['api', 'post', '/api/session', '--data', JSON.stringify(body)], { timeout: 15000, maxBuffer: 1024 * 1024, env: opencodeEnv() },
      (err, stdout, stderr) => (err ? reject(Object.assign(err, { stdout, stderr })) : resolve(stdout)));
  }).catch((e) => {
    throw new Error(`Could not start an opencode session on ${label}: ${serviceErrorDetail(e)}`);
  });
  let id = null;
  try { id = JSON.parse(out.slice(out.indexOf('{')))?.data?.id || null; } catch { /* answered something else */ }
  if (!id) throw new Error(`Could not start an opencode session on ${label}: its service gave no session back`);
  return id;
}

export async function launch(req) {
  if (!which('tmux')) throw new Error('tmux is not installed');
  const h = HARNESSES[req.harness];
  if (!h) throw new Error('Unknown harness');
  const bin = harnessBin(req.harness);
  if (!bin) throw new Error(`${h.bin} is not on the server's PATH`);
  if (req.harness === 'grok') assertGrokReady();
  const cwd = resolveDir(req.cwd);
  const base = sanitize(req.name) || sanitize(`${req.harness}-${path.basename(cwd)}`) || req.harness;
  let name = base;
  for (let i = 2; await sessionExists(name); i++) name = `${base}-${i}`;
  const args = argvFor({ ...req, name });
  let argv = [bin, ...args];
  if (req.harness === 'opencode' && String(req.model || '').trim()) {
    const label = String(req.model).trim();
    const ref = opencodeModelRef(label);
    // The service accepts any model string at session creation, and a TUI opened on one it doesn't offer just
    // keeps its prompt, unsent, saying nothing malkuth can see: so check the pick against the service's own list
    // first, and don't make the session unchecked. A typo, or a model opencode has since dropped or moved to
    // another provider, should fail the launch, not the agent. The list for the launch folder, asked live: a
    // project's own opencode config can add providers the dialog's home-folder suggestions don't have, and a model
    // connected since the dialog opened shouldn't be refused. Given time: a service that's just starting is slow.
    const known = await opencodeModels({ dir: cwd, timeoutMs: 15000 }).catch(() => []);
    if (!known.length) {
      throw new Error(`opencode's service didn't list its models, so ${label} couldn't be checked — try again in a moment (it may still be starting)`);
    }
    if (!offers(known, ref.providerID, ref.modelID, ref.variant)) {
      throw new Error(`opencode's service doesn't offer ${label} — pick one of its models (provider/model, optionally #variant)`);
    }
    const id = await createOpencodeSession(bin, cwd, ref, label, String(req.name || '').trim().slice(0, 80) || null);
    argv = [bin, '-s', id, ...args];
  }
  return startInTmux({ name, cwd, argv, openTerminal: req.openTerminal !== false });
}
