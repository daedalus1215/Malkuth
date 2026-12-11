// The news ticker: a Town-flow theme's news (its news hook: townflow/news.js), a headline at a time in a strip
// along the bottom of the map, clear of the roster, the panels and a theme's console. It's the page's, over the map,
// so it costs the canvas nothing. A new headline slides in; with nothing new the next of the last few steps in. A
// click picks out its agent, as a click on it on the map does, or its town (a burst's, a landmark's, or one whose agent
// has gone), as a click on its hall does. Options' News ticker turns it off; a theme with no news hook has none.
import { getTheme } from '../world.js';
import { esc } from '../panel.js';
import { store, world } from '../app.js';
import { $ } from './util.js';
import { lookup } from './boxes.js';
import { select } from './selection.js';
import { answer } from './notify.js';

const TICK_MS = 500; // (how often it looks for what's on: the news steps every few seconds)
let SHOWN = null; // (the headline in the strip: { key, text, town, agents, at })

const pad2 = (n) => String(n).padStart(2, '0');
const hhmm = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

/** The strip as the news has it now: the headline on, slid in when it's another, or hidden with none (or turned off). */
function showNews() {
  const strip = $('#ticker');
  const h = store.news ? getTheme()?.news?.(Date.now()) ?? null : null;
  strip.hidden = !h;
  if (!h) { SHOWN = null; return; }
  const line = $('#ticker-line');
  if (h.key !== SHOWN?.key || h.text !== SHOWN?.text) {
    const one = h.agents.length === 1;
    line.innerHTML = `<span class="tk-at">${hhmm(h.at)}</span> <span class="tk-text">${esc(h.text)}</span>`;
    line.title = one ? 'Pick out its agent' : `Pick out its ${getTheme()?.copy?.lot || 'town'}`;
    if (h.key !== SHOWN?.key) { // (another headline: it slides in)
      line.classList.remove('in');
      void line.offsetWidth; // (so the slide starts again)
      line.classList.add('in');
    }
  }
  SHOWN = h;
}

/** A click on the headline: its agent picked out, if it's one and still about; else its town, as its hall's click does. */
function pickNews() {
  const h = SHOWN;
  if (!h) return;
  const live = h.agents.filter((id) => lookup(id));
  if (h.agents.length === 1 && live.length === 1) {
    select(live[0]);
    answer(live[0]);
    return;
  }
  const plot = world.plots.get(h.town.key);
  if (!plot) return;
  world.focusOnLot(plot.key);
  const r = $('#ticker-line').getBoundingClientRect();
  world.hooks.onSelectPlot?.(plot.ents.filter((e) => e.gone == null && !e.a?.rested).map((e) => e.id), plot, r.left + r.width / 2, r.top - 8);
}

/** The strip's click, and its look at the news every TICK_MS. (Once, as the page loads: app.js.) */
function bindTicker() {
  $('#ticker-line').addEventListener('click', pickNews);
  setInterval(showNews, TICK_MS);
}

export { showNews, bindTicker };
