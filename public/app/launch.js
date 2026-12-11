// Launching new agents.
// (Moved out of app.js as it was: see its head for the whole app.)
import { HARNESS, getTheme } from '../world.js';
import { esc, postJson } from '../panel.js';
import { store, dlg, form, launchPrefs } from '../app.js';
import { tildify, $, save } from './util.js';
import { toast } from './panels.js';
import { chime } from './notify.js';
import { setDirChoices, setHarness, showDirs, launchModelValue } from './folders.js';
import { pickedBox } from './boxes.js';

let launchOpts = null;
let optsBox = ''; // the box launchOpts is for ('' = this one)
let optsSeq = 0; // the latest options fetch wins; a slower, older answer must not land over it

/** Where a harness's remembered model lives: per box, since boxes offer different models (a local
 *  `provider/model#variant` may not exist there at all, and a prefilled value leaves the datalist
 *  with nothing to show). This box keeps the plain harness key it always had. */
function modelPrefKey(id) {
  return optsBox ? `${optsBox}:${id}` : id;
}

/** The box a folder is on, from its `name:dir` form; '' is this box. */
function boxOfCwd(v) {
  const s = String(v || '');
  const i = s.indexOf(':');
  const b = i > 0 ? s.slice(0, i) : '';
  return b && (store.outposts.some((o) => o.name === b) || store.agents.some((a) => a.host === b)) ? b : '';
}

/** The box's own options: what it has installed, and the models, profiles and folders it can launch with. */
async function fetchOpts(box) {
  let r;
  try {
    r = await fetch(`/api/launch/options${box ? `?box=${encodeURIComponent(box)}` : ''}`);
  } catch {
    throw new Error('Server unreachable');
  }
  const o = await r.json().catch(() => null);
  if (!r.ok || !o?.harnesses) throw new Error(o?.error || 'Server unreachable');
  return o;
}

/** The dialog's harness buttons, from the current box's options. */
function renderHarnesses() {
  $('#l-harness').innerHTML = launchOpts.harnesses.map((h) => {
    const H = HARNESS[h.id] || {};
    return `<button type="button" role="radio" data-h="${h.id}" style="--c:${H.body}" ${h.available ? '' : 'disabled title="Not installed"'}>
      <span class="g">${esc(H.glyph || '')}</span>${esc(h.label)}</button>`;
  }).join('');
}

async function openLaunch(cwd, preset = {}) {
  const startCwd = tildify(cwd || store.byId.get(store.selected)?.cwd || launchPrefs.cwd || '');
  const startBox = boxOfCwd(startCwd);
  optsSeq++; // a box-change fetch still in flight from a previous dialog must not land over this one
  try {
    launchOpts = await fetchOpts(startBox);
    optsBox = startBox;
  } catch (e) {
    toast(e?.message || 'Server unreachable', true);
    return;
  }
  if (!launchOpts.tmux) {
    toast('tmux is not installed; the server uses it to run agents you can talk to', true);
    return;
  }
  renderHarnesses();
  setDirChoices();
  const avail = launchOpts.harnesses.filter((h) => h.available);
  setHarness(avail.find((h) => h.id === launchPrefs.harness)?.id || avail[0]?.id);
  $('#l-title').textContent = getTheme().copy?.launchTitle || 'New agent';
  form.cwd.value = startCwd;
  form.name.value = preset.name || '';
  form.prompt.value = preset.prompt || '';
  form.dataset.notes = preset.notes ? '1' : '';
  form.openTerminal.checked = launchPrefs.openTerminal !== false;
  $('#l-error').hidden = true;
  dlg.showModal();
  // a box with no folder yet (`studio:~/`): the folder is what's left to type
  const open = !form.cwd.value || /:~\/$/.test(form.cwd.value);
  (open ? form.cwd : form.prompt).focus();
  if (open) form.cwd.setSelectionRange(form.cwd.value.length, form.cwd.value.length);
}

/**
 * New agent on a given box: '' is this one (the folder as usual), an outpost's name starts the folder at
 * `name:~/`, the form the server sends there. Its last folder on that box if you've started one there before.
 */
function openLaunchOn(box) {
  if (!box) { openLaunch(); return; }
  const last = launchPrefs.boxCwd?.[box];
  const cur = store.byId.get(store.selected)?.cwd || '';
  openLaunch(last || (cur.startsWith(`${box}:`) ? cur : `${box}:~/`));
}

/** The folder field's box changed: that box's options are a different set, so fetch them and re-render.
 *  (bindFolders, on input and when a folder is picked; `reopen` refreshes the list under the cursor while typing.) */
export async function cwdBoxChanged(value, reopen = true) {
  const box = boxOfCwd(value);
  if (!launchOpts || box === optsBox) return;
  const seq = ++optsSeq;
  let opts;
  try {
    opts = await fetchOpts(box);
  } catch { return; } // keep the old box's options; the launch itself will say what's wrong
  if (seq !== optsSeq) return;
  launchOpts = opts;
  optsBox = box;
  renderHarnesses();
  setDirChoices();
  if (reopen && document.activeElement === form.cwd) showDirs(); // still typing there: refresh under the cursor (not after they've tabbed away)
  const id = form.dataset.harness;
  setHarness(launchOpts.harnesses.some((h) => h.id === id) ? id : launchOpts.harnesses.find((h) => h.available)?.id || '');
}

/** The launch dialog: its harness, Cancel, Enter and Tab in the prompt, launching; and New agent. (Once, as the page loads: app.js.) */
function bindLaunch() {
  $('#l-harness').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-h]');
    if (b && !b.disabled) setHarness(b.dataset.h);
  });
  $('#l-cancel').addEventListener('click', () => dlg.close());
  form.prompt.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      form.requestSubmit();
    } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      // straight to Start agent, so Tab then Enter starts it; the checkboxes and Cancel are a Shift+Tab back from there
      e.preventDefault();
      $('#l-go').focus();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      harness: form.dataset.harness,
      cwd: form.cwd.value,
      model: form.profile.value ? '' : launchModelValue(),
      profile: form.profile.value,
      name: form.name.value,
      prompt: form.prompt.value,
      openTerminal: form.openTerminal.checked,
    };
    const go = $('#l-go');
    go.disabled = true;
    go.textContent = 'Starting…';
    const r = await postJson('/api/launch', body).catch(() => ({ ok: false, error: 'Server unreachable' }));
    go.disabled = false;
    go.textContent = 'Start agent';
    if (!r.ok) {
      $('#l-error').textContent = r.error || 'Could not start the agent';
      $('#l-error').hidden = false;
      return;
    }
    const onBox = /^([\w.-]+):/.exec(body.cwd)?.[1]; // started on an outpost: its folder is the next one there
    if (onBox) launchPrefs.boxCwd = { ...launchPrefs.boxCwd, [onBox]: body.cwd };
    const modelKey = onBox ? `${onBox}:${body.harness}` : body.harness;
    Object.assign(launchPrefs, { harness: body.harness, openTerminal: body.openTerminal, cwd: body.cwd, models: { ...launchPrefs.models, [modelKey]: body.profile ? launchPrefs.models?.[modelKey] || '' : body.model },
      profiles: { ...launchPrefs.profiles, [body.harness]: body.profile } });
    if (form.dataset.notes) launchPrefs.notesDir = body.cwd; // the next "Draft notes" starts there too
    save('malkuth.launch', launchPrefs);
    dlg.close();
    chime('ack');
    const label = (HARNESS[body.harness]?.label || body.harness) + (body.profile ? ` (${body.profile})` : '');
    toast(`Starting ${label} in ${tildify(r.cwd)} · tmux session “${r.session}”`);
    store.pending = { session: r.session };
    setTimeout(() => {
      if (store.pending?.session !== r.session) return;
      store.pending = null;
      toast(`Nothing has shown up from “${r.session}” yet. It may still be starting, or it exited right away (a bad model name does that).`, true);
    }, 30000);
  });
  $('#btn-new').addEventListener('click', () => openLaunchOn(pickedBox() ?? '')); // the box the rail has picked, if any
}

export { launchOpts, openLaunch, openLaunchOn, bindLaunch, modelPrefKey };
