// A feed message's menu (docs/specs/chat-list.md §5.9): a right-click on a message in a chat's feed. It forks the
// chat, or rolls this same chat back before that message (with or without restoring the files its tail changed).
import { esc } from '../panel.js';
import { feedItems } from '../chatmenu.js';
import { forkOne, rollbackOne } from './sleepers.js';

let menu = null;

/**
 * The menu on a message of a chat's feed. `msg` is the message's locator, or null when it has none. A rollback
 * refusal is shown greyed in this rendering of the menu; a fresh right-click tries the service afresh.
 */
export function openFeedMenu(self, msg, x, y, rollbackError = null) {
  const a = self.agent;
  if (!a) return;
  closeFeedMenu();
  const items = feedItems(a, a.asleep ? 'asleep' : 'live', msg, rollbackError);
  menu = document.createElement('div');
  menu.id = 'feed-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = items.map((it) => `<button type="button" role="menuitem" data-id="${it.id}"${it.danger ? ' class="danger"' : ''}${it.grey ? ` aria-disabled="true" title="${esc(it.grey)}"` : ''}>`
    + `<span>${esc(it.label)}</span><small>${esc(it.grey || it.about)}</small></button>`).join('');
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  const buttons = [...menu.querySelectorAll('button')];
  const run = async (id) => {
    if (items.find((it) => it.id === id)?.grey) return;
    closeFeedMenu();
    if (id === 'rollback' || id === 'rollbackFiles') {
      const files = id === 'rollbackFiles';
      const name = a.title || a.name || 'this chat';
      const warning = files
        ? 'That message and everything after it will be permanently removed, and files they changed will be restored in the working tree.'
        : 'That message and everything after it will be permanently removed from the conversation. Files stay as they are.';
      if (!confirm(`Roll back ${name} to before that message? ${warning} Its session id stays the same.`)) return;
      const r = await rollbackOne(a, { before: msg, files, openTerminal: localStorage.getItem('malkuth.resumeTerminal') !== '0' }, self);
      if (!r.ok && !menu) openFeedMenu(self, msg, x, y, r.error || 'the agent refused the rollback');
      return;
    }
    forkOne(a, localStorage.getItem('malkuth.resumeTerminal') !== '0', id === 'before' ? msg : null);
  };
  menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) run(b.dataset.id); });
  menu.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); buttons[(i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length].focus(); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeFeedMenu(); }
  });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  menu.tabIndex = -1;
  function outside(e) {
    if (menu?.contains(e.target)) return;
    document.removeEventListener('pointerdown', outside, true);
    closeFeedMenu();
  }
}

export function closeFeedMenu() {
  menu?.remove();
  menu = null;
}
