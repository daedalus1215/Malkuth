import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';

export const HOME = os.homedir();

/** Absolute path of an executable on PATH, or null. */
export function which(cmd) {
  for (const dir of String(process.env.PATH || '').split(':')) {
    if (!dir) continue;
    const p = path.join(dir, cmd);
    try {
      fs.accessSync(p, fs.constants.X_OK);
      if (fs.statSync(p).isFile()) return p;
    } catch { /* not here */ }
  }
  return null;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function trunc(s, n) {
  if (s == null) return '';
  s = String(s);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

export function stripReminders(s) {
  return unwrapPasted(String(s ?? '')
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, ''))
    .trim();
}

/** Claude Code wraps a pasted block as <pasted_content id="…">…</pasted_content>: keep the text, drop the tags. */
export function unwrapPasted(s) {
  return String(s ?? '').replace(/<pasted_content\b[^>]*>\n?/g, '').replace(/\n?<\/pasted_content\b[^>]*>/g, '');
}

/** First meaningful line of a (markdown-ish) message, for one-line activity text. */
export function firstLine(s, n = 140) {
  const line = String(s ?? '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('```')) || '';
  return trunc(line.replace(/^#+\s*/, '').replace(/\*\*/g, '').replace(/`/g, ''), n);
}

/** If a reply ends by asking the user something, return that question (it is waiting on a decision). */
export function trailingQuestion(s) {
  const text = String(s ?? '').trim().replace(/[*_`]+$/, '');
  if (!text.endsWith('?')) return null;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const last = lines[lines.length - 1].replace(/\*\*/g, '').replace(/`/g, '').replace(/^[-*>\d.)\s]+/, '');
  const sentence = last.match(/[^.!?]*\?$/)?.[0]?.trim();
  return trunc(sentence && sentence.length >= 8 ? sentence : last, 180);
}

/** One-line activity for an agent that has stopped: its question if it asked one, else its opening line. */
export function idleActivity(lastText) {
  const q = trailingQuestion(lastText);
  if (q) return { activity: `Asks: ${q}`, question: q };
  return { activity: lastText ? firstLine(lastText) : 'Ready for a task', question: null };
}

/** Flatten the many shapes "content" takes across harnesses into plain text. */
export function textOf(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) {
    return c
      .map((b) => (typeof b === 'string' ? b : b?.type === 'text' ? b.text : b?.type === 'image' ? '[image]' : ''))
      .filter(Boolean)
      .join('\n');
  }
  if (typeof c === 'object' && typeof c.text === 'string') return c.text;
  try { return JSON.stringify(c); } catch { return String(c); }
}

export function tildify(s) {
  return String(s ?? '').split(HOME).join('~');
}

// Order matters: first match wins.
const CATEGORY_RULES = [
  ['ask', /ask.*(user|question)|^question|clarif/i],
  ['plan', /todo|^task(create|update|list|get|stop|output)|plan|checklist/i],
  ['agent', /^(task|agent)$|subagent|delegate|spawn|^fork/i],
  ['web', /web|fetch|http|browser|url|chrome|navigate|crawl/i],
  ['shell', /bash|shell|terminal|exec|command|^run|python|powershell|process|(^|_)kill/i],
  ['edit', /edit|write|patch|replace|create|notebook|apply|insert|delete|move|rename/i],
  ['search', /grep|glob|search|find|ast|lsp|symbol|lookup/i],
  ['read', /read|view|cat|open|^ls$|list|tree|stat/i],
];

export function toolCategory(name) {
  const n = String(name || '').split('__').pop();
  for (const [cat, re] of CATEGORY_RULES) if (re.test(n)) return cat;
  return 'other';
}

const MAIN_KEYS = ['command', 'cmd', 'file_path', 'path', 'filePath', 'notebook_path', 'pattern', 'query', 'url',
  'skill', 'subject', 'name', 'prompt', 'code'];

/** Pull a short human summary (and an optional stated intent) out of a tool call's arguments. */
export function toolSummary(name, input) {
  let i = input;
  if (typeof i === 'string') {
    try { i = JSON.parse(i); } catch { return { summary: trunc(tildify(i).replace(/\s+/g, ' '), 220), intent: null }; }
  }
  if (!i || typeof i !== 'object') return { summary: '', intent: null };
  const intent = i.i ?? i.intent ?? i.description ?? null;
  let main = '';
  for (const k of MAIN_KEYS) if (typeof i[k] === 'string' && i[k].trim()) { main = i[k]; break; }
  if (!main && Array.isArray(i.todos)) main = `${i.todos.length} todos`;
  if (!main && Array.isArray(i.questions)) main = i.questions.map((q) => q?.question).filter(Boolean).join(' / ');
  if (!main) {
    const v = Object.values(i).find((v) => typeof v === 'string' && v.trim());
    if (v) main = v;
  }
  if (main === i.pattern && typeof i.path === 'string') main = `${i.pattern}  in ${i.path}`;
  main = tildify(main).replace(/\s+/g, ' ').trim();
  return {
    summary: trunc(main, 220),
    intent: intent && typeof intent === 'string' ? trunc(intent.replace(/\s+/g, ' ').trim(), 120) : null,
  };
}

const FILE_KEYS = ['file_path', 'path', 'filePath', 'notebook_path', 'file', 'target_file'];
const PATCH_FILE = /^\*\*\* (?:Update|Add|Delete) File: (.+)$/gm;

/**
 * The files an editing tool call changes (as given: absolute, or relative to the agent's folder), or [] for any
 * other call. Edits made through the shell (sed -i, a script) aren't seen; git sees those.
 */
export function editedFiles(name, input) {
  if (toolCategory(name) !== 'edit') return [];
  let i = input;
  if (typeof i === 'string') {
    try { i = JSON.parse(i); } catch { i = { patch: i }; }
  }
  if (!i || typeof i !== 'object') return [];
  const out = new Set();
  for (const k of FILE_KEYS) if (typeof i[k] === 'string' && i[k].trim()) out.add(i[k].trim());
  for (const k of ['edits', 'files', 'changes']) {
    if (Array.isArray(i[k])) for (const e of i[k]) for (const f of FILE_KEYS) if (typeof e?.[f] === 'string') out.add(e[f].trim());
  }
  // apply_patch style: "*** Update File: src/x.js"
  for (const v of [i.patch, i.input, i.diff]) {
    if (typeof v === 'string') for (const m of v.matchAll(PATCH_FILE)) out.add(m[1].trim());
  }
  return [...out].filter(Boolean).slice(0, 50);
}

export function toolActivity(tool) {
  const detail = tool.intent || tool.summary;
  return detail ? `${tool.name} · ${detail}` : tool.name;
}

export function errMsg(e) {
  return e && e.message ? e.message : String(e);
}
