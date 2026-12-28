// The live connection to the server.
// (Moved out of app.js as it was: see its head for the whole app.)
import { store, world, panel } from '../app.js';
import { setTickets } from '../tickets.js';
import { $ } from './util.js';
import { multiBox, mapLots, lookup } from './boxes.js';
import { pushWorld } from './themes.js';
import { pins } from './panels.js';
import { onAgents } from './needs.js';
import { render, updateInsets } from './chrome.js';
import { onSleepers, onRested } from './sleepers.js';
import { onTowns } from './town.js';
import { renderTickets } from './parkitems.js';
import { onGroups } from './groups.js';

/** The other boxes this map shows (MALKUTH_OUTPOSTS), as a chip by the connection light: how many are reachable. */
function showOutposts({ here = '', version = '', boxes: list = [] } = {}) {
  const had = multiBox();
  store.here = here;
  store.outposts = list;
  if (had !== multiBox()) { // the rail and the box sections come and go with the outposts
    pushWorld(true);
    world.setLots(mapLots());
    updateInsets();
  }
  render();
  let el = $('#outposts');
  if (!list.length) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('span');
    el.id = 'outposts';
    $('#conn').after(el);
  }
  const up = list.filter((o) => o.state === 'up').length;
  el.className = `outposts ${up === list.length ? 'ok' : up ? 'part' : 'bad'}`;
  el.textContent = `${up}/${list.length} box${list.length === 1 ? '' : 'es'}`;
  el.title = list.map((o) => {
    const v = !o.mismatch ? '' : o.version === 'old' ? ' · runs an older version: update it there' : ` · runs ${o.version}, not this one's ${version}`;
    return o.state === 'up' ? `${o.name}: ${o.agents} agent${o.agents === 1 ? '' : 's'}${v}` : `${o.name}: ${o.state}${o.error ? ` · ${o.error}` : ''}`;
  }).join('\n');
}

function connect() {
  const conn = $('#conn');
  const es = new EventSource('/api/stream');
  es.addEventListener('agents', (ev) => {
    conn.textContent = 'live';
    conn.className = 'conn ok';
    try { onAgents(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  es.addEventListener('terminals', (ev) => {
    try {
      store.terminals = JSON.parse(ev.data);
      // an ended chat's Focus terminal and Resume here come and go with its terminal
      for (const p of [panel, ...pins]) {
        const a = p.id && lookup(p.id);
        if (a?.asleep) p.update(a, Date.now());
      }
    } catch (err) { console.error(err); }
  });
  es.addEventListener('sleepers', (ev) => {
    try { onSleepers(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  es.addEventListener('rested', (ev) => {
    try { onRested(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  es.addEventListener('today', (ev) => {
    try {
      store.today = JSON.parse(ev.data);
      setTickets(store.today.parkEarned ?? 0); // (the tickets you build with, in the park and the city alike)
      renderTickets();
      world.setToday(store.today.projects);
      world.setDay(store.today);
    } catch (err) { console.error(err); }
  });
  es.addEventListener('git', (ev) => {
    try { world.setGit?.(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  es.addEventListener('towns', (ev) => onTowns(JSON.parse(ev.data)));
  es.addEventListener('groups', (ev) => {
    try { onGroups(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  es.addEventListener('lots', (ev) => {
    try {
      store.lots = JSON.parse(ev.data);
      world.setLots(mapLots());
    } catch (err) { console.error(err); }
  });
  es.addEventListener('outposts', (ev) => {
    try { showOutposts(JSON.parse(ev.data)); } catch (err) { console.error(err); }
  });
  // Feed push (Slice 1): per-agent deltas over the existing stream. Poll stays as bootstrap/fallback.
  es.addEventListener('feed', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (panel?.id === msg.id) panel.applyFeedPush(msg);
      for (const p of pins) if (p.id === msg.id) p.applyFeedPush(msg);
    } catch (err) { console.error(err); }
  });
  es.onerror = () => {
    conn.textContent = 'reconnecting…';
    conn.className = 'conn bad';
  };
}

export { connect };
