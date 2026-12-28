// The Drawer (§6.1): a transient inbox of what needs you, dropped from the top-bar chip.
import { store } from '../app.js';
import { $ } from './util.js';
import { esc, ago } from '../panel.js';
import { select } from './selection.js';
import { attentionKind, attentionList, attentionWhy, attentionAgeMs } from './needs.js';
const KIND_COLOR = {
  blocked: 'var(--blocked)',
  stuck: 'var(--tool)',      // stuck is a working-but-trouble state
  error: 'var(--error)',
  done: 'var(--done)',
};

let open = false;

function countEl() { return $('#drawer-count'); }
function chipEl() { return $('#btn-drawer'); }
function drawerEl() { return $('#drawer'); }
function listEl() { return $('#drawer-list'); }

function attentionSince(a) {
  return attentionAgeMs(a) || a.stateSince || a.lastActivityAt || 0;
}

function rowHtml(a) {
  const kind = attentionKind(a);
  const color = KIND_COLOR[kind] || 'var(--dim)';
  const why = attentionWhy(a);
  const since = attentionSince(a);
  const age = since > 0 ? ago(Date.now() - since) : '';
  const name = a.title || a.name || a.id;
  return `<li class="drawer-row" data-id="${esc(a.id)}" style="--dcol:${color}" title="Open ${esc(name)}">
    <span class="drawer-dot" aria-hidden="true"></span>
    <span class="drawer-name">${esc(name)}</span>
    <span class="drawer-why">${esc(why)}</span>
    <span class="drawer-age">${esc(age)}</span>
  </li>`;
}

function renderDrawer() {
  const list = attentionList(store.agents);
  const n = list.length;
  const chip = chipEl();
  const count = countEl();
  if (count) count.textContent = String(n);
  if (chip) {
    chip.hidden = n === 0;
    chip.setAttribute('aria-expanded', String(open && n > 0));
    chip.title = n ? `${n} need${n === 1 ? 's' : ''} you — open the inbox` : 'Nothing needs you';
  }
  const drawer = drawerEl();
  if (!drawer) return;
  if (open && n === 0) { // closes when empty
    open = false;
    drawer.hidden = true;
    chip?.setAttribute('aria-expanded', 'false');
    return;
  }
  drawer.hidden = !open;
  if (!open) return;
  const ul = listEl();
  if (!ul) return;
  ul.innerHTML = list.length
    ? list.map(rowHtml).join('')
    : '<li class="drawer-empty">Nothing needs you.</li>';
}

function openDrawer() {
  const list = attentionList(store.agents);
  if (!list.length) return;
  open = true;
  renderDrawer();
  // place it under the chip
  const chip = chipEl();
  const drawer = drawerEl();
  if (chip && drawer) {
    const r = chip.getBoundingClientRect();
    const left = Math.max(12, Math.min(r.left, window.innerWidth - 440));
    drawer.style.left = `${left}px`;
  }
  listEl()?.focus?.();
}

function closeDrawer() {
  if (!open) return false;
  open = false;
  const drawer = drawerEl();
  if (drawer) drawer.hidden = true;
  chipEl()?.setAttribute('aria-expanded', 'false');
  return true;
}

function toggleDrawer() {
  if (open) closeDrawer(); else openDrawer();
}

function isDrawerOpen() { return open; }

function bindDrawer() {
  chipEl()?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleDrawer();
  });
  listEl()?.addEventListener('click', (e) => {
    const row = e.target.closest('.drawer-row[data-id]');
    if (!row) return;
    const id = row.dataset.id;
    closeDrawer();
    select(id); // open the Chat (≤1 hop)
  });
  // click-away closes
  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    const drawer = drawerEl();
    const chip = chipEl();
    if (drawer?.contains(e.target) || chip?.contains(e.target)) return;
    closeDrawer();
  });
}

export { renderDrawer, bindDrawer, closeDrawer, toggleDrawer, isDrawerOpen, attentionKind };
