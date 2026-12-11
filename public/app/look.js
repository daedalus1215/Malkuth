// The panels' colours (Menu → Game, or Shift+L): dark, light, or as the desktop has it. The panels only: the chats,
// the list, the top bar, the menus, the tooltips and pop-ups. The map keeps its own time of day (Season and time
// of day). The looks themselves are style.css's, under :root[data-look="light"].

/** What the panels wear, 'light' or 'dark', for the option ('dark' | 'light' | 'system') and the desktop's preference. */
function lookFor(pref, desktopLight) {
  if (pref === 'light' || pref === 'dark') return pref;
  if (pref === 'system') return desktopLight ? 'light' : 'dark';
  return 'dark'; // (anything else: as they always were)
}

const lightQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
let pref = 'dark';

/** Dresses the panels as pref has them; while it's 'system', they follow the desktop as it switches. */
function dressLook(p) {
  pref = p;
  document.documentElement.dataset.look = lookFor(pref, !!lightQuery?.matches);
}
lightQuery?.addEventListener('change', () => { if (pref === 'system') dressLook(pref); });

/** What the switch (Shift+L, a chat's ☀ / ☾) turns them to: the other of what they show now, even from 'system'. */
const flipped = () => (document.documentElement.dataset.look === 'light' ? 'dark' : 'light');

export { lookFor, dressLook, flipped };
