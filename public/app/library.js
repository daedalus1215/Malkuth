// The Library on the page (#70): your saved prompts as the hub keeps them (/api/prompts), the name field a save asks
// (the box's Save control and Ctrl+S, a history row's Save, the chat menu's Save its last prompt), the dialog that
// writes or edits one (New prompt…, Edit…) with its Condense (#82), and a Saved row's menu. app/promptpop.js draws
// the Saved tab.
import { esc, postJson } from '../panel.js';
import { load, save } from './util.js';
import { toast } from './panels.js';
import { openLaunch } from './launch.js';
import { firstWords, condenseSettings, condenseBody } from '../saved.js';

let list = [];
let loaded = null;

/** The saved prompts as last read (read() to read them again). */
export const library = () => list;

export function readLibrary() {
  loaded = fetch('/api/prompts').then((r) => r.json()).then((j) => { if (j.ok) list = j.prompts; return list; }).catch(() => list);
  return loaded;
}

async function post(body) {
  const r = await postJson('/api/prompts', body);
  if (r.ok) list = r.prompts;
  else toast(r.error || 'That did not go through', true);
  onChange();
  return r;
}

let onChange = () => {};
/** What to redraw when the Library changes (the Saved tab). */
export function onLibraryChange(fn) { onChange = fn; }

/** A chat's project, as a saved prompt keeps it: its lot's folder. */
export const projectOf = (a) => a?.lot || a?.cwd || null;
const base = (folder) => String(folder || '').replace(/\/+$/, '').split(/[/:]/).pop();

/** Saves a prompt to the Library; a toast says so, with Undo. */
export async function savePrompt({ name, text, project = null, origin = 'typed' }) {
  const r = await post({ action: 'add', name, text, project, origin });
  if (r.ok) toast(`Saved as ${r.prompt.name}`, false, () => post({ action: 'remove', id: r.prompt.id }));
  return r;
}

export const usePrompt = (id) => postJson('/api/prompts', { action: 'use', id }).then((r) => { if (r.ok) list = r.prompts; });

// ---------- the name field: just above the box, its first six words, selected ----------

let ask = null;

/**
 * Asks only a name for `text`, then saves it. Over `anchor` (the box's row of controls) when it's showing, else at
 * the foot of the screen. Enter saves, Esc leaves it. Nothing to save: says so.
 */
export function askSave(anchor, text, { project = null, origin = 'typed', done = () => {} } = {}) {
  if (!String(text || '').trim()) { toast('Nothing to save', true); return; }
  if (!ask) {
    ask = document.createElement('form');
    ask.id = 'save-ask';
    ask.hidden = true;
    ask.innerHTML = '<label>Save as <input name="title" maxlength="80" autocomplete="off" spellcheck="false" aria-label="Its name"></label>'
      + '<button type="submit" class="primary">Save</button><button type="button" class="sa-x" aria-label="Cancel" title="Cancel (Esc)">×</button>';
    document.body.appendChild(ask);
  }
  const input = ask.elements.title;
  const close = () => { ask.hidden = true; ask.onsubmit = null; done(); };
  ask.onsubmit = async (e) => {
    e.preventDefault();
    const r = await savePrompt({ name: input.value, text, project, origin });
    if (r.ok) close();
  };
  ask.querySelector('.sa-x').onclick = close;
  input.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const r = anchor?.getBoundingClientRect();
  if (r?.width) Object.assign(ask.style, { left: `${r.left}px`, width: `${r.width}px`, bottom: `${window.innerHeight - r.top + 6}px`, transform: '' });
  else Object.assign(ask.style, { left: '50%', width: 'min(520px, calc(100vw - 32px))', bottom: '72px', transform: 'translateX(-50%)' });
  ask.hidden = false;
  input.value = firstWords(text);
  input.focus();
  input.select();
}

// ---------- New prompt… and Edit…: one dialog ----------

let dlg = null;

/**
 * Writes a new saved prompt (p null) or edits one. `chatProject`: the project of the chat it was opened from. `draft`:
 * a new one's name, text and origin, filled in for you to trim (a source's raw text: From an issue…).
 */
export function openEditor(p, chatProject = null, draft = null) {
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'pp-edit';
    dlg.innerHTML = `<form method="dialog">
      <h3></h3>
      <label>Name <input name="title" maxlength="80" autocomplete="off" spellcheck="false"></label>
      <label>Shown first in <select name="project"></select></label>
      <label class="pe-text">Prompt <textarea name="text" rows="9" spellcheck="true" placeholder="What to say (paste a file's text here)"></textarea></label>
      <div class="pe-condense">
        <button type="button" class="pe-cbtn" disabled>Condense</button>
        <button type="button" class="pe-ccancel" hidden>Cancel</button>
        <button type="button" class="pe-back" hidden>Back to raw text</button>
        <span class="pe-cnote"></span>
      </div>
      <details class="pe-instr"><summary>Condense instructions <small>(for this press only)</small></summary><textarea name="instr" rows="7" spellcheck="false"></textarea></details>
      <p class="pe-err" hidden></p>
      <div class="pe-actions"><button type="button" value="cancel" class="pe-cancel">Cancel</button><button type="submit" class="primary">Save</button></div>
    </form>`;
    document.body.appendChild(dlg);
    dlg.querySelector('.pe-cancel').addEventListener('click', () => dlg.close());
    dlg.querySelector('.pe-cbtn').addEventListener('click', runCondense);
    dlg.querySelector('.pe-ccancel').addEventListener('click', () => cond.run?.abort());
    dlg.querySelector('.pe-back').addEventListener('click', () => {
      const f = dlg.querySelector('form');
      if (cond.raw != null) f.text.value = cond.raw;
      cond.raw = null;
      dlg.querySelector('.pe-back').hidden = true;
      f.text.focus();
    });
    // Esc while condensing stops the run only; the editor stays, on the raw text
    dlg.addEventListener('cancel', (e) => { if (cond.run) { e.preventDefault(); cond.run.abort(); } });
    // closing it (Save, Cancel, a second Esc) stops a run too: no process outlives the dialog
    dlg.addEventListener('close', () => { cond.run?.abort(); cond.raw = null; });
  }
  const f = dlg.querySelector('form');
  dlg.querySelector('h3').textContent = p ? 'Edit the saved prompt' : 'New prompt';
  const projects = [...new Set([p?.project, chatProject].filter(Boolean))];
  f.project.innerHTML = '<option value="">every chat alike</option>'
    + projects.map((x) => `<option value="${esc(x)}">${esc(base(x))}</option>`).join('');
  f.project.value = p ? p.project || '' : chatProject || '';
  f.elements.title.value = p?.name || draft?.name || '';
  f.text.value = p?.text || draft?.text || '';
  f.text.scrollTop = 0;
  f.text.setSelectionRange(0, 0);
  const err = dlg.querySelector('.pe-err');
  err.hidden = true;
  openCondense(chatProject || p?.project || null);
  f.onsubmit = async (e) => {
    e.preventDefault();
    if (cond.run) return; // (the brief isn't in yet)
    const body = { name: f.elements.title.value || firstWords(f.text.value), text: f.text.value, project: f.project.value || null };
    const r = p ? await post({ action: 'edit', id: p.id, ...body }) : await post({ action: 'add', origin: draft?.origin || 'typed', ...body });
    if (!r.ok) { err.textContent = r.error; err.hidden = false; return; }
    dlg.close();
    toast(p ? `Saved ${r.prompt.name}` : `Saved as ${r.prompt.name}`);
  };
  dlg.showModal();
  (p ? f.text : f.elements.title).focus();
}

// ---------- Condense (#82): a source's raw text into a brief, by a harness run once in print mode ----------

const cond = { folder: null, check: null, run: null, raw: null, seq: 0 };

/** The Condense with / Condense runs on settings (Options, Prompt history), per browser. */
export const loadCondense = () => condenseSettings({ harness: load('malkuth.condenseHarness', 'claude'), model: load('malkuth.condenseModel', ''), runsOn: load('malkuth.condenseRunsOn', 'folder') });
export function setCondense(v) {
  const s = condenseSettings(v);
  save('malkuth.condenseHarness', s.harness);
  save('malkuth.condenseModel', s.model);
  save('malkuth.condenseRunsOn', s.runsOn);
  return s;
}

/** The editor opens: asks whether the harness is on the box it would run on; greyed with the reason until it is. */
function openCondense(folder) {
  const seq = ++cond.seq;
  Object.assign(cond, { folder, check: null, raw: null });
  const s = loadCondense();
  const btn = dlg.querySelector('.pe-cbtn');
  const note = dlg.querySelector('.pe-cnote');
  Object.assign(btn, { disabled: true, textContent: 'Condense', title: 'Asking whether the harness is here…' });
  dlg.querySelector('.pe-ccancel').hidden = true;
  dlg.querySelector('.pe-back').hidden = true;
  dlg.querySelector('form').text.readOnly = false;
  note.textContent = '';
  dlg.querySelector('form').instr.value = '';
  postJson('/api/condense', condenseBody('check', s, folder)).catch(() => ({ ok: false, reason: 'Server unreachable' })).then((r) => {
    if (seq !== cond.seq) return;
    cond.check = r.ok ? r : null;
    if (!r.ok) { btn.title = r.reason || r.error || 'Condense is not available'; note.textContent = btn.title; return; }
    btn.disabled = false;
    btn.title = `Turn the text into a brief with ${r.label}${s.model ? ` (${s.model})` : ''}; you can go back to the raw text`;
    note.textContent = `with ${r.label}${s.model ? ` · ${s.model}` : ''}`;
    const f = dlg.querySelector('form');
    if (!f.instr.value) f.instr.value = r.instructions;
  });
}

async function runCondense() {
  const f = dlg.querySelector('form');
  const err = dlg.querySelector('.pe-err');
  const btn = dlg.querySelector('.pe-cbtn');
  const stop = dlg.querySelector('.pe-ccancel');
  if (!cond.check || cond.run) return;
  err.hidden = true;
  if (!f.text.value.trim()) { err.textContent = 'Nothing to condense'; err.hidden = false; return; }
  const s = loadCondense();
  const raw = f.text.value;
  const ac = new AbortController();
  cond.run = ac;
  f.text.readOnly = true;
  Object.assign(btn, { disabled: true, textContent: `Condensing with ${cond.check.label}…` });
  stop.hidden = false;
  let r;
  try {
    const res = await fetch('/api/condense', {
      method: 'POST', signal: ac.signal, headers: { 'x-malkuth': '1', 'content-type': 'application/json' },
      body: JSON.stringify(condenseBody('run', s, cond.folder, { text: raw, instructions: f.instr.value })),
    });
    r = await res.json().catch(() => ({ ok: false, reason: `The server answered ${res.status}` }));
  } catch (e) {
    r = e.name === 'AbortError' ? { ok: false, cancelled: true } : { ok: false, reason: 'Server unreachable' };
  }
  cond.run = null;
  f.text.readOnly = false;
  Object.assign(btn, { disabled: false, textContent: 'Condense' });
  stop.hidden = true;
  if (!dlg.open) return;
  if (r.ok) {
    cond.raw = raw;
    f.text.value = r.text;
    dlg.querySelector('.pe-back').hidden = false;
    f.text.focus();
    f.text.setSelectionRange(0, 0);
    f.text.scrollTop = 0;
    return;
  }
  if (r.cancelled) { f.text.focus(); return; } // the raw text, untouched
  err.textContent = r.reason || r.error || 'Condense failed';
  err.hidden = false;
}

// ---------- a Saved row's menu ----------

let menu = null;

/**
 * The menu of a saved prompt, at (x, y). `chat`: the chat whose box the popover is over ({ a, panel }); `rename`
 * starts renaming it in place; `after` runs when it closes.
 */
export function openRowMenu(p, x, y, { chat, rename, after = () => {}, keys = false }) {
  closeRowMenu();
  const a = chat?.a;
  const items = [
    { id: 'queue', label: 'Queue it', about: a ? `onto ${a.title || a.name}'s orders` : '', grey: !a ? 'Open a chat first' : a.control ? null : 'Not in tmux, so orders can only be sent to agents started in tmux' },
    { id: 'start', label: 'Start a chat with it', about: 'a new agent, this its first prompt' },
    { id: 'copy', label: 'Copy it' },
    { id: 'edit', label: 'Edit…' },
    { id: 'rename', label: 'Rename it' },
    { id: 'delete', label: 'Delete it', danger: true },
  ];
  menu = document.createElement('div');
  menu.id = 'pp-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = items.map((it) => `<button type="button" role="menuitem" data-id="${it.id}"${it.grey ? ` aria-disabled="true" title="${esc(it.grey)}"` : ''} class="${it.danger ? 'danger' : ''}">`
    + `<span>${esc(it.label)}</span>${it.about ? `<small>${esc(it.about)}</small>` : ''}${it.grey ? `<small>${esc(it.grey)}</small>` : ''}</button>`).join('');
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  const buttons = [...menu.querySelectorAll('button')];
  const finish = () => { closeRowMenu(); after(); };
  const run = async (id) => {
    if (items.find((it) => it.id === id)?.grey) return;
    closeRowMenu();
    if (id === 'queue') {
      const q = await postJson(`/api/agents/${encodeURIComponent(a.id)}/orders`, { action: 'add', text: p.text });
      if (q.ok) { usePrompt(p.id); toast(`Queued ${p.name}`); } else toast(q.error || 'Could not queue it', true);
    } else if (id === 'start') {
      usePrompt(p.id);
      openLaunch(p.project || a?.cwd || undefined, { prompt: p.text });
    } else if (id === 'copy') {
      navigator.clipboard?.writeText(p.text).then(() => toast(`Copied ${p.name}`), () => toast('Could not copy it', true));
    } else if (id === 'edit') {
      openEditor(p, projectOf(a));
    } else if (id === 'rename') {
      rename();
      return;
    } else if (id === 'delete') {
      const r = await post({ action: 'remove', id: p.id });
      if (r.ok && r.removed) toast(`Deleted ${p.name}`, false, () => post({ action: 'restore', prompt: r.removed }));
    }
    after();
  };
  menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) run(b.dataset.id); });
  menu.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus(); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); finish(); }
  });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  if (keys) buttons[0].focus();
  else menu.tabIndex = -1;
  function outside(e) {
    if (menu?.contains(e.target)) return;
    document.removeEventListener('pointerdown', outside, true);
    closeRowMenu();
  }
}

export function closeRowMenu() {
  menu?.remove();
  menu = null;
}

/** Renames a saved prompt in place: the name becomes a field on its row. */
export function renameInPlace(p, nameEl, after) {
  const input = document.createElement('input');
  input.className = 'pp-rename';
  input.value = p.name;
  input.maxLength = 80;
  input.setAttribute('aria-label', 'Its new name');
  nameEl.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = async (keep) => {
    if (done) return;
    done = true;
    if (keep && input.value.trim() && input.value.trim() !== p.name) {
      const r = await post({ action: 'edit', id: p.id, name: input.value });
      if (r.ok) toast(`Renamed to ${r.prompt.name}`);
    }
    after();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
  input.addEventListener('click', (e) => e.stopPropagation());
}

// ---------- the issue source (#72): gh in the chat's folder, through the hub (or the outpost the folder's on) ----------

const CHECK_MS = 5 * 60e3;
const checks = new Map(); // folder → { at, got: Promise }

/** Whether gh works in this folder ({ ok, repo } | { ok: false, reason }), asked once per folder in 5 minutes. */
export function issueCheck(dir) {
  const had = checks.get(dir);
  if (had && Date.now() - had.at < CHECK_MS) return had.got;
  const got = postJson('/api/issues', { action: 'check', cwd: dir })
    .then((r) => (r.ok || r.reason ? r : { ok: false, reason: r.error || 'gh failed' }), () => ({ ok: false, reason: 'Server unreachable' }));
  checks.set(dir, { at: Date.now(), got });
  return got;
}
/** The folder's issues matching q (or the one a #n or URL names): { ok, repo, issues } | { ok: false, reason }. */
export const issueSearch = (dir, q) => postJson('/api/issues', { action: 'search', cwd: dir, q });
/** One issue as { ok, name, text, url } | { ok: false, reason }. */
export const issueFetch = (dir, { n, repo }) => postJson('/api/issues', { action: 'fetch', cwd: dir, n, repo });
