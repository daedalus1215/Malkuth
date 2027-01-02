// The keyboard.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { renderKeys } from '../keys.js';
import { store, world, dlg, buildPick, gameConsole, lotPop, panel } from '../app.js';
import { $, save } from './util.js';
import { lookup } from './boxes.js';
import { activePanel, toast, unpin, pinCurrent, stepActive, movePin } from './panels.js';
import { markUnread } from './needs.js';
import { picked, pickOut, updateInsets } from './chrome.js';
import { select, closePanel, cycle, nextNeeding, focusTerminal } from './selection.js';
import { escapeClose } from './close-action.js';
import { openOptions, stepBox, flipLook } from './options.js';
import { openLaunch } from './launch.js';
import { setRosterTab } from './sleepers.js';
import { startBuild } from './town.js';
import { pickItem, toggleParkBuild } from './parkitems.js';
import { lotCommand, pickOutLot } from './buildings.js';
import { terminalHere, filesHere } from './lots.js';
import { stepMapView, endMapView } from './views.js';
import { toggleMapKey } from './mapkey.js';
import { openOnSelected } from './chatmenu.js';
import { closeDrawer } from './drawer.js';
import { alertIds } from './alertlog.js';

let alertStep = 0; // how far back Space has gone through the alerts
let groupTap = { k: null, at: 0 }; // the control group's number last pressed, and when: twice quickly centres on it

/** The shortcut sheet: every key and click, as the Options have the left drag set. */
function openKeys() {
  $('#keys-body').innerHTML = renderKeys(store.drag);
  $('#keys-sheet').showModal();
}
/** Who a control group holds, in words: "3 agents". */
const groupWords = (ids) => `${ids.length} agent${ids.length === 1 ? '' : 's'}`;

/** The folder of the agent the keys go to: the chat you're in (a pinned one too), else whoever's picked out on the map. */
function keysCwd() {
  const id = activePanel()?.id || store.selected;
  return (id && lookup(id)?.cwd) || null;
}

/** Every key the app takes (the shortcut sheet lists them), and the sheet's "more" button. (Once, as the page loads: app.js.) */
function bindKeys() {
  $('#keys-more').addEventListener('click', openKeys);

  addEventListener('keydown', (e) => {
    if (dlg.open || ($('#keys-sheet').open && e.key !== '?') || ($('#map-key').open && e.key !== 'K')) return; // the sheet's own Esc closes it (the map key's too)
    if (e.target.closest?.('[role="menu"]')) return; // an open menu takes the keys until it closes
    // Ctrl+E (⌘E) steps the panel through its views from anywhere, typing in the message box too
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'e' && activePanel()) {
      e.preventDefault();
      activePanel().toggleReading();
      return;
    }
    const typing = e.target.closest('input, textarea, select, [contenteditable]');
    // placing something that turns (a park bench): R turns it a quarter round, before it's put down
    const pl = world.placing?.item;
    if (pl && !typing && (e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = getTheme();
      const kind = pl.kind || t.itemInfo?.(pl.id)?.kind;
      if (t.turns?.(kind)) {
        e.preventDefault();
        pl.side = ((pl.side ?? t.itemInfo?.(pl.id)?.side ?? 0) + 1) % 4;
        world.wake?.();
        return;
      }
    }
    // the build menu open: a number picks what goes up
    const num = /^Digit([0-9])$/.exec(e.code)?.[1] ?? (/^[0-9]$/.test(e.key) ? e.key : null);
    if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && !buildPick.hidden && num != null) {
      e.preventDefault();
      const c = store.parkBuild && getTheme().catalog ? getTheme().catalog()[Number(num) - 1] : null;
      if (c) pickItem(c.kind);
      return;
    }
    // control groups, as the game's: Ctrl+number keeps who's picked out under it, Shift+number adds them to it, the
    // number picks them out again (by e.code, since Shift turns the key into a symbol)
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (digit && !typing && !e.altKey && !e.metaKey && (e.ctrlKey || e.shiftKey)) {
      e.preventDefault();
      const now = picked();
      const was = (store.ctrlGroups[digit] || []).filter((id) => lookup(id));
      const ids = e.ctrlKey ? now : [...was, ...now.filter((id) => !was.includes(id))];
      if (ids.length) store.ctrlGroups[digit] = ids;
      else delete store.ctrlGroups[digit];
      save('malkuth.ctrlGroups', store.ctrlGroups);
      toast(ids.length ? `Group ${digit}: ${groupWords(ids)}` : `Group ${digit} cleared`);
      return;
    }
    // The Terminal tab up, and not typing in the message box: the keys go to the agent's terminal — the arrows,
    // Enter, Tab, Esc and Ctrl+C press what the ⋯ menu's "Send a key" buttons do, so answering a prompt needs no menu.
    if (!typing) {
      const ap = activePanel();
      const key = ap?.termKey(e);
      if (key) { e.preventDefault(); void ap.key(key); return; }
    }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k === 'L') { e.preventDefault(); flipLook(); return; } // Shift+L: the panels light or dark (ahead of a card's L, which is lower case)
    if (k === 'K') { e.preventDefault(); toggleMapKey(); return; } // Shift+K: the map key, what each signal on the map means (k alone: the agent before)
    // a lot picked out by its hall: its card's keys (C its chats, A a new agent there, B moves it, O and L its folder)
    if (store.lot && !store.selected && k.length === 1) {
      const cmd = gameConsole.commands().find((c) => c.key?.toLowerCase() === k.toLowerCase());
      if (cmd) {
        e.preventDefault();
        lotCommand(store.lot, cmd);
        return;
      }
    }
    if (k === '?') {
      e.preventDefault();
      if ($('#keys-sheet').open) $('#keys-sheet').close(); else openKeys();
      return;
    }
    if (k === ' ') {
      // Space: the camera to the last agent pinged, and on back through the ones before it, as the game's
      e.preventDefault();
      const live = alertIds(store.alerts).filter((id) => lookup(id));
      if (!live.length) return toast('No alerts lately');
      world.focusOn(live[live.length - 1 - (alertStep++ % live.length)]);
      return;
    }
    if (k === 'a') { e.preventDefault(); openLaunch(); }
    else if (k === 'h') { e.preventDefault(); if (document.body.classList.contains('roster-collapsed')) $('#btn-roster').click(); setRosterTab(store.rtab === 'history' ? 'agents' : 'history'); }
    else if (k === 'o') {
      const cwd = keysCwd();
      if (cwd) terminalHere(cwd); else toast('Select an agent first: O opens a terminal in its folder', true);
    }
    else if (k === 'v' || k === 'V') { if (stepMapView(k === 'V' ? -1 : 1)) e.preventDefault(); } // the map views (Town flow's), Shift+V back
    else if (k === 'l') {
      const cwd = keysCwd();
      if (cwd) filesHere(cwd); else toast('Select an agent first: L opens its folder in your file manager', true);
    }
    else if (k === 'd') { e.preventDefault(); if (document.body.classList.contains('roster-collapsed')) $('#btn-roster').click(); setRosterTab(store.rtab === 'day' ? 'agents' : 'day'); }
    // the panel's keys go to the one you're looking at, or the newest pinned chat if it's closed
    else if (k === 't') { const ap = activePanel(); if (ap) ap.toggleTab(); }
    else if (k === 'g') { const ap = activePanel(); if (ap) ap.toggleChanges(); }
    else if (k === 'e') { const ap = activePanel(); if (ap) ap.toggleReading(); }
    else if (k === 'P') { // pin the chat the keys go to, or let it go
      const ap = activePanel();
      if (!ap) toast('Pick an agent first: Shift+P pins its chat', true);
      else if (ap.pinned) unpin(ap.id);
      else pinCurrent(ap.id);
    }
    else if (k === ',' || k === '.') stepActive(k === ',' ? -1 : 1); // the keys to the chat to the left / right
    else if (k === '<' || k === '>') movePin(k === '<' ? -1 : 1); // the active pinned chat, a place left / right
    else if (k === '-' || k === '=' || k === '+') { const ap = activePanel(); if (ap) ap.stepFont(k === '-' ? -1 : 1); }
    else if (k === '/' || k === 'i') { const ap = activePanel(); if (ap?.focusComposer()) e.preventDefault(); }
    else if (k === 'Escape') {
      // The Drawer (§6.1): a transient inbox — Esc closes it first.
      if (closeDrawer()) return;
      // a building lifted: Esc drops it back, silently (§7.5); placing a site: Esc just stops that; then a map view,
      // back to the normal map; then the park's build menu; then a hall picked out (its menu first, if that's open);
      // map-focus: back to row (§5.5); otherwise the chat the keys go to closes (the map pick-out stays until a second Esc)
      if (!world.cancelLift() && !world.cancelPlacing() && !endMapView() && !(store.parkBuild && toggleParkBuild(false))) {
        if (store.layout === 'map') {
          store.layout = 'row';
          document.body.classList.remove('map-focus');
          try { localStorage.setItem('malkuth.layout', 'row'); } catch { /* ignore */ }
          updateInsets('smooth');
          return;
        }
        const ap = activePanel();
        if (store.lot && !store.selected) { if (lotPop.hidden) pickOutLot(); }
        else {
          // the chat the keys go to closes; the map pick-out stays until a second Esc (a pinned one is let go)
          const act = escapeClose(ap, { main: panel, mainOpen: panel.isOpen });
          if (act === 'unpin') unpin(ap.id);
          else if (act === 'close') closePanel();
          else select(null);
        }
      }
    }
    else if (k === 'Tab' || k === 'j' || k === 'ArrowDown') { e.preventDefault(); cycle(e.shiftKey ? -1 : 1); }
    else if (k === 'k' || k === 'ArrowUp') { e.preventDefault(); cycle(-1); }
    else if (k === 'n') nextNeeding();
    else if (k === 'f') { const ap = activePanel(); if (ap?.id) focusTerminal(ap.id, ap); else if (store.selected) focusTerminal(store.selected); }
    else if (k === 'u') { const ap = activePanel(); const id = ap?.id || store.selected; if (id) markUnread(id); }
    else if (k === 'F2') { const ap = activePanel(); if (ap) { e.preventDefault(); ap.askRename(); } }
    else if (k === '0') world.fit(true);
    else if (k === 'm') $('#btn-sound').click();
    else if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') { e.preventDefault(); openOnSelected(); } // the selected chat's menu
    else if (e.key === 'F10') {
      e.preventDefault();
      if ($('#options').open) $('#options').close();
      else openOptions();
    }
    else if (k === 'M' && !$('#btn-music').hidden) $('#btn-music').click(); // Shift+M: the music, beside M's sound
    else if (k === 'r') $('#btn-roster').click();
    else if (k === 'b' && store.selected && getTheme().agentSites !== false) startBuild(store.selected); // (its agent's: a site, or its ride moved)
    else if (k === 'b' && getTheme().catalog) toggleParkBuild();
    else if (k === '[' || k === ']') stepBox(k === ']' ? 1 : -1);
    else if (/^[1-9]$/.test(k)) {
      // its control group, if one's kept under it; pressed twice quickly, the map round to
      // them too, as the game's; otherwise the Nth agent in the list
      const kept = (store.ctrlGroups[k] || []).filter((id) => lookup(id));
      const again = groupTap.k === k && e.timeStamp - groupTap.at < 450;
      groupTap = again ? { k: null, at: 0 } : { k, at: e.timeStamp };
      if (kept.length) {
        pickOut(kept, store.selected);
        if (again) world.focusOnMany(kept);
      } else {
        const a = store.order[Number(k) - 1];
        if (a) select(a.id);
      }
    } else return;
  });
}

// (set from the other modules: what's imported can't be assigned to)
const setAlertStep = (v) => (alertStep = v);

export { bindKeys, setAlertStep };
