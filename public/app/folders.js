// The folder picker: search the map's lots, running agents' folders and your project folders.
// (Moved out of app.js as it was: see its head for the whole app.)
import { shortModel, esc } from '../panel.js';
import { store, form, launchPrefs, dirList } from '../app.js';
import { tildify, $ } from './util.js';
import { launchOpts, cwdBoxChanged, modelPrefKey } from './launch.js';

let dirChoices = []; // { path, base, parent, here }: here = it has a lot on the map
let dirShown = [];
let dirActive = -1;
let dirTyped = false; // filter only once they type; on focus, show everything
let modelStash = null; // the remembered model, set aside while the model field is focused (see bindFolders)

function setDirChoices() {
  const here = new Set(store.lots.map((l) => tildify(l.cwd)));
  for (const a of store.agents) if (a.cwd) here.add(tildify(a.cwd));
  const seen = new Set();
  dirChoices = [];
  for (const d of [...here, ...launchOpts.dirs.map(tildify)]) {
    if (!d || seen.has(d)) continue;
    seen.add(d);
    const cut = d.replace(/\/+$/, '').lastIndexOf('/');
    dirChoices.push({ path: d, base: cut < 0 ? d : d.slice(cut + 1) || d, parent: cut < 0 ? '' : d.slice(0, cut + 1), here: here.has(d) });
  }
}

/** Every word must appear in the path; a hit in the folder's own name ranks above one in its parents. */
function dirScore(c, words) {
  const full = c.path.toLowerCase();
  const base = c.base.toLowerCase();
  let score = 0;
  for (const w of words) {
    const i = full.indexOf(w);
    if (i < 0) return -1;
    const b = base.indexOf(w);
    score += b === 0 ? 0 : b > 0 ? 1 : 3;
  }
  return score + (c.here ? 0 : 0.5);
}

function highlight(text, words) {
  if (!words.length) return esc(text);
  const lower = text.toLowerCase();
  const mark = new Array(text.length).fill(false);
  for (const w of words) for (let i = lower.indexOf(w); i >= 0; i = lower.indexOf(w, i + w.length)) mark.fill(true, i, i + w.length);
  let out = '';
  for (let i = 0; i < text.length;) {
    let j = i;
    while (j < text.length && mark[j] === mark[i]) j++;
    out += mark[i] ? `<mark>${esc(text.slice(i, j))}</mark>` : esc(text.slice(i, j));
    i = j;
  }
  return out;
}

function showDirs() {
  const q = dirTyped ? form.cwd.value.trim().toLowerCase() : '';
  const words = q.split(/\s+/).filter(Boolean);
  dirShown = words.length
    ? dirChoices.map((c) => ({ c, s: dirScore(c, words) })).filter((x) => x.s >= 0).sort((a, b) => a.s - b.s).map((x) => x.c)
    : [...dirChoices].sort((a, b) => b.here - a.here);
  dirShown = dirShown.slice(0, 80);
  if (!dirTyped) dirActive = dirShown.findIndex((c) => c.path === form.cwd.value.trim());
  else dirActive = dirShown.length ? 0 : -1;
  dirList.innerHTML = dirShown.length
    ? dirShown.map((c, i) => `<li role="option" id="l-dir-${i}" data-i="${i}"${i === dirActive ? ' class="on" aria-selected="true"' : ''}>
        <span class="ld-base">${highlight(c.base, words)}</span><span class="ld-parent">${highlight(c.parent, words)}</span>${c.here ? '<span class="ld-here" title="Has a lot on the map">on the map</span>' : ''}</li>`).join('')
    : `<li class="ld-none">No project matches. Enter starts it in ${esc(form.cwd.value.trim() || 'that folder')} as typed.</li>`;
  dirList.hidden = false;
  form.cwd.setAttribute('aria-expanded', 'true');
  syncDirActive();
}

function syncDirActive() {
  for (const li of dirList.querySelectorAll('[data-i]')) {
    const on = Number(li.dataset.i) === dirActive;
    li.classList.toggle('on', on);
    li.setAttribute('aria-selected', String(on));
  }
  const li = dirActive >= 0 && dirList.querySelector(`#l-dir-${dirActive}`);
  if (li) { li.scrollIntoView({ block: 'nearest' }); form.cwd.setAttribute('aria-activedescendant', li.id); }
  else form.cwd.removeAttribute('aria-activedescendant');
}

function hideDirs() {
  dirList.hidden = true;
  form.cwd.setAttribute('aria-expanded', 'false');
  form.cwd.removeAttribute('aria-activedescendant');
}

function pickDir(i) {
  const c = dirShown[i];
  if (!c) return;
  form.cwd.value = c.path;
  dirTyped = false;
  hideDirs();
  cwdBoxChanged(c.path, false); // a picked folder on another box brings that box's options (without reopening the list)
}

let harnessModels = []; // the picked harness's models, `provider/model#variant`s included

/**
 * The model suggestions for what's typed: each model once, its `#variant`s left out (opencode offers up to six a
 * model, and they'd bury the rest), until the text names a model and a `#`: then that model's variants as well.
 */
function fillModels(text) {
  const hash = text.indexOf('#');
  const base = hash < 0 ? null : text.slice(0, hash);
  const shown = harnessModels.filter((m) => !m.includes('#') || (base && m.startsWith(`${base}#`)));
  $('#l-models').innerHTML = shown.map((m) => `<option value="${esc(m)}">`).join('');
}

function setHarness(id) {
  form.dataset.harness = id || '';
  for (const b of $('#l-harness').querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.h === id);
    b.setAttribute('aria-checked', String(b.dataset.h === id));
  }
  const h = launchOpts?.harnesses.find((x) => x.id === id);
  harnessModels = h?.models || [];
  fillModels('');
  form.model.value = launchPrefs.models?.[modelPrefKey(id)] || '';
  modelStash = null;
  // a remembered opencode model this box doesn't offer (stale list, older server): clear it, or the
  // datalist — which only shows options matching the field's text — looks empty. The service's list
  // never carries a `#default` variant (opencode records that variant itself), but launch validation
  // accepts one on an offered base model, so keep a remembered one the same way.
  const offered = (v) => h.models.includes(v) || (v.endsWith('#default') && h.models.includes(v.slice(0, -'#default'.length)));
  const note = $('#l-model-note');
  note.hidden = true;
  if (h?.note) {
    note.textContent = h.note;
    note.hidden = false;
  }
  // a stand-in list (the service still starting) lacks variants and isn't the service's word, so it clears nothing
  if (id === 'opencode' && form.model.value && h?.models?.length && !h.modelsPartial && !offered(form.model.value)) {
    // say so, rather than let it vanish: opencode drops models and moves them between providers, and the last one
    // used going missing is the first sign of it (with where it's gone, if the same model is offered elsewhere)
    const gone = form.model.value;
    const bare = gone.slice(gone.indexOf('/') + 1).split('#')[0];
    const moved = h.models.find((m) => !m.includes('#') && m !== gone && m.slice(m.indexOf('/') + 1) === bare);
    form.model.value = '';
    note.textContent = `opencode no longer offers ${gone}, the model you used last${moved ? `; it has ${moved}` : ''}.`;
    note.hidden = false;
  }
  const profiles = h?.profiles || [];
  const models = h?.profileModels || {};
  $('#l-profile-wrap').hidden = !profiles.length;
  // omp's "no profile" is its own default; Hermes's bare command means the sticky profile, so it always names one
  form.profile.innerHTML = (h?.profileRequired ? '' : '<option value="">default</option>') + profiles.map((p) => {
    const label = `${p}${models[p] ? ` · ${shortModel(models[p])}` : ''}${p === h.activeProfile ? ' (active)' : ''}`;
    return `<option value="${esc(p)}"${models[p] ? ` title="${esc(models[p])}"` : ''}>${esc(label)}</option>`;
  }).join('');
  const last = launchPrefs.profiles?.[id];
  form.profile.value = profiles.includes(last) ? last
    : h?.profileRequired ? (profiles.includes(h.activeProfile) ? h.activeProfile : profiles[0] || '') : '';
  syncProfile();
}

/** A profile brings its own model (omp --profile, hermes -p): while one is picked, there's no model to choose.
 *  (opencode's model is picked here too: the server pre-creates its session on it, as its TUI takes no model flag.) */
function syncProfile() {
  $('#l-model-wrap').hidden = !!form.profile.value;
}

/** The folder field: typing in it, moving through what it offers, picking one; the profile it launches with. (Once, as the page loads: app.js.) */
function bindFolders() {
  form.cwd.addEventListener('focus', () => { dirTyped = false; showDirs(); });
  form.cwd.addEventListener('click', () => { if (dirList.hidden) { dirTyped = false; showDirs(); } });
  form.cwd.addEventListener('input', () => { dirTyped = true; showDirs(); cwdBoxChanged(form.cwd.value); });
  form.cwd.addEventListener('blur', hideDirs);
  form.cwd.addEventListener('keydown', (e) => {
    const open = !dirList.hidden;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { showDirs(); return; }
      if (!dirShown.length) return;
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      dirActive = dirActive < 0 ? (dir > 0 ? 0 : dirShown.length - 1) : (dirActive + dir + dirShown.length) % dirShown.length;
      syncDirActive();
    } else if (e.key === 'Enter' && open && dirActive >= 0) {
      e.preventDefault(); // pick it, don't start the agent yet
      pickDir(dirActive);
    } else if (e.key === 'Tab' && open && dirTyped && dirActive >= 0 && !e.shiftKey) {
      pickDir(dirActive); // accept and move on
    } else if (e.key === 'Escape' && open) {
      e.preventDefault(); // close the list, not the dialog
      e.stopPropagation();
      hideDirs();
    }
  });
  dirList.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the field
  dirList.addEventListener('click', (e) => {
    const li = e.target.closest('[data-i]');
    if (li) pickDir(Number(li.dataset.i));
  });
  form.profile.addEventListener('change', syncProfile);
  // The model field comes prefilled with the remembered model, and a datalist only shows options
  // matching the field's text — so focusing it would offer just that one model. Set the remembered
  // value aside while focused (an untouched field gets it back on blur; typing or picking owns it).
  form.model.addEventListener('focus', () => { modelStash = form.model.value; form.model.value = ''; fillModels(''); });
  form.model.addEventListener('input', () => { modelStash = null; $('#l-model-note').hidden = true; fillModels(form.model.value); });
  form.model.addEventListener('blur', () => {
    if (modelStash && !form.model.value) form.model.value = modelStash;
    modelStash = null;
  });
}

/** The model to launch with: what's in the field, or the remembered value set aside while focused. */
function launchModelValue() {
  return form.model.value || modelStash || '';
}

export { setDirChoices, setHarness, showDirs, syncProfile, bindFolders, launchModelValue };
