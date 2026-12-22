// A feed message's menu (docs/specs/chat-list.md §5.9): a right-click on a message in a chat's feed. It forks the
// chat — the whole of it, or the history up to that message. The parent is left alone either way.
import { esc } from '../panel.js';
import { feedItems } from '../chatmenu.js';
import { forkOne } from './sleepers.js';

let menu = null;

/**
 * The menu on a message of a chat's feed: `Fork it` (the whole chat) and `Before that message` (the chat up to
 * that message). `msg` is the message's locator, or null when it has none (the second item is then greyed).
 */
export function openFeedMenu(self, msg, x, y) {
  const a = self.agent;
  if (!a) return;
  closeFeedMenu();
  const items = feedItems(a, a.asleep ? 'asleep' : 'live', msg);
  menu = document.createElement('div');
  menu.id = 'feed-menu';
  menu.setAttribute('role', 'menu');
  menu.innerHTML = items.map((it) => `<button type="button" role="menuitem" data-id="${it.id}"${it.grey ? ` aria-disabled="true" title="${esc(it.grey)}"` : ''}>`
    + `<span>${esc(it.label)}</span><small>${esc(it.grey || it.about)}</small></button>`).join('');
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`;
  const buttons = [...menu.querySelectorAll('button')];
  const run = (id) => {
    if (items.find((it) => it.id === id)?.grey) return;
    closeFeedMenu();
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
