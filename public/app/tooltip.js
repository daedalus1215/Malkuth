// The tooltip.
// (Moved out of app.js as it was: see its head for the whole app.)
import { STATE, HARNESS, getTheme } from '../world.js';
import { duration, shortModel, esc, fmtCost } from '../panel.js';
import { store, world, tip } from '../app.js';
import { lookup } from './boxes.js';
import { ticketMark } from './words.js';
import { viewLine } from './views.js';

/** What an agent's building shows of it (a town theme's: its beacon or its counterpart now, its step and its crane), as card lines. */
function signsOf(id) {
  const lines = getTheme()?.agentSigns?.(world.ents?.get(id)) || [];
  return lines.map((l) => `<div class="tt-sub">${esc(l)}</div>`).join('');
}

function hover(id, x, y, plot, item) {
  if (item?.traffic && !id) {
    tip.innerHTML = `<div class="tt-name">${esc(getTheme()?.copy?.traffic?.title || 'Traffic')}</div><div class="tt-sub">Click: how many there are on the ways, and why</div>`;
    plot = null;
  } else if (item && !id) {
    tip.innerHTML = `<div class="tt-name">${esc(`Your ${item.title.toLowerCase()}`)}</div><div class="tt-sub">Built with ${item.price} ${ticketMark()} · not a chat · click to ${item.ride ? 'run it, move it' : 'move it'} or take it down</div>`;
    plot = null;
  } else if (!id && !plot) {
    tip.hidden = true;
    return;
  }
  if (id) {
    const a = lookup(id);
    if (!a) { tip.hidden = true; return; }
    const st = STATE[a.vs] || STATE.idle;
    tip.innerHTML = `<div class="tt-name">${esc(a.title || a.name)}</div>
      <div class="tt-sub">${esc(HARNESS[a.harness]?.label || a.harness)} · ${esc(shortModel(a.model))} · ${esc(a.project)}</div>
      <div class="tt-act"><span class="dot" style="background:${st.color}"></span>${esc(a.activity)}</div>${signsOf(id)}`;
  } else if (plot) {
    const live = plot.ents.filter((e) => e.gone == null && !e.a?.rested); // (its agents: not those done with, standing there)
    const act = live.length ? `${live.length} agent${live.length === 1 ? '' : 's'} · click to open the one that needs you most, right-click for options` : 'Nobody working here · click for options';
    const ms = store.today?.projects?.[plot.key] || 0;
    const today = ms >= 60e3 ? `<div class="tt-act">${duration(ms)} of agent time here today</div>` : '';
    const older = world.lotInfo?.(plot.key)?.older || 0; // (sessions past the few a theme shows a lot: in History, #208)
    const held = older ? `<div class="tt-sub">${older} older session${older === 1 ? '' : 's'} · in History</div>` : '';
    const cost = store.today?.costs?.[plot.key];
    const costLine = cost > 0 ? `<div class="tt-act">${esc(fmtCost(cost))} on opencode here, all time</div>` : '';
    tip.innerHTML = `<div class="tt-name">${esc(plot.name)}</div><div class="tt-sub">${esc(plot.key)}</div><div class="tt-act">${act}</div>${today}${held}${costLine}${viewLine(plot)}`;
  }
  tip.hidden = false;
  const w = tip.offsetWidth;
  tip.style.left = `${Math.min(x + 16, innerWidth - w - 12)}px`;
  tip.style.top = `${y + 18}px`;
}

export { hover };
