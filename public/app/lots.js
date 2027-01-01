// A lot's card and what it can do: its folders, joining and splitting, a terminal or files there.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { esc, postJson, ago, fmtCost } from '../panel.js';
import { store, world, tip, lotPop } from '../app.js';
import { tildify } from './util.js';
import { toast } from './panels.js';
import { render } from './chrome.js';
import { openLaunch } from './launch.js';
import { renderTickets } from './parkitems.js';
import { placePop, renderBuildPick } from './buildings.js';
import { hallWord } from './words.js';
import { viewRow } from './views.js';

function showLot(plot, x, y) {
  const lot = store.lots.find((l) => l.cwd === plot.key);
  const live = plot.ents.filter((e) => e.gone == null && !e.a?.rested).length;
  const standing = plot.ents.filter((e) => e.gone == null && e.a?.rested).length; // (done with: their buildings stand, and keep the lot)
  const hall = hallWord(world.lotInfo?.(plot.key)); // (the theme's word for it: a castle, a keep)
  tip.hidden = true;
  const left = standing ? ` ${standing} left standing.` : '';
  const about = live ? `${live} agent${live === 1 ? '' : 's'} working here.${left}`
    : standing ? `Nobody working here.${left} The lot stays while they do.`
    : lot?.lastSeen ? `Last agent here ${ago(Date.now() - lot.lastSeen)} ago. The lot stays for 14 days after that.` : 'Nobody working here.';
  const cost = store.today?.costs?.[plot.key];
  const costRow = cost > 0
    ? `<div class="lp-row lp-race"><span class="muted">Cost</span><span title="Opencode sessions in this folder, priced from their tokens at model list prices (or as opencode recorded them)">${esc(fmtCost(cost))} on opencode here, all time</span></div>` : '';
  lotPop.innerHTML = `<div class="tt-name">${esc(plot.name)}</div>
    <div class="tt-sub">${esc(tildify(plot.key))}</div>
    <div class="tt-act">${about}</div>
    ${costRow}
    <div class="lp-row"><button data-lp="new" class="primary">New agent here</button><button data-lp="term">Open terminal here</button><button data-lp="movelot" title="Move this lot, ${esc(hall)}, town and all, to another spot on the map">Move ${esc(hall)}</button>${getTheme().placeSite ? `<button data-lp="rally">${world.rally[plot.key] ? 'Move rally point' : 'Rally point'}</button>${world.rally[plot.key] ? '<button data-lp="unrally">Clear rally point</button>' : ''}` : ''}${live || standing ? '' : '<button data-lp="clear">Clear lot</button>'}${world.plots.size > 1 ? '<button data-lp="joinpick" title="Put this lot together with another: its agents, its time and its changes count there">Join onto…</button>' : ''}</div>${lotFolders(plot, lot)}${joinedRow(lot)}${splitRow(lot)}${zoneRow(plot.key)}${powerRow(plot.key)}${landmarkRow(plot.key)}${viewRow(plot)}`;
  lotPop.dataset.cwd = plot.key;
  placePop(x, y);
}
/** A lot key's folder, short: `~/Projects/app`, or `app @box` for one on an outpost. */
const lotLabel = (key) => {
  const box = /^([^/:]+):\//.exec(key)?.[1];
  return box ? `${tildify(key.slice(box.length + 1))} @${box}` : tildify(key);
};
/**
 * The other folders whose agents work on this lot (a repo's subfolders and worktrees, and those of lots joined onto
 * it), each with a ✕ to split it off into a lot of its own (this box's: an outpost's folders are its to group).
 */
function lotFolders(plot, lot) {
  const dirs = new Set(lot?.folders || []);
  for (const e of plot.ents) if (e.a.cwd && e.a.cwd !== plot.key) dirs.add(e.a.cwd);
  for (const k of lot?.joined || []) dirs.delete(k); // (those have their own row, to split them off)
  if (!dirs.size) return '';
  const list = [...dirs].sort();
  const MAX = 6;
  // short: a subfolder by where it is in the lot's folder (tools/park-render), anything else by its name (app-feature)
  const short = (d) => (d.startsWith(`${plot.key}/`) ? d.slice(plot.key.length + 1) : lotName(d));
  const one = (d) => (d.startsWith('/')
    ? `<button data-lp="splitoff" data-folder="${esc(d)}" title="${esc(lotLabel(d))}: split it off into a lot of its own">${esc(short(d))} ✕</button>`
    : `<span title="${esc(lotLabel(d))}">${esc(short(d))}</span>`);
  const more = list.length > MAX ? `<span class="muted" title="${esc(list.slice(MAX).map(lotLabel).join('\n'))}">and ${list.length - MAX} more</span>` : '';
  return `<div class="lp-row lp-race lp-join"><span class="muted">Also here</span>${list.slice(0, MAX).map(one).join('')}${more}</div>`;
}
/** A folder split off its repo's lot: back onto it. */
function splitRow(lot) {
  if (!lot?.splitFrom) return '';
  return `<div class="lp-row lp-race lp-join"><span class="muted">Split off ${esc(lotName(lot.splitFrom))}</span><button data-lp="unsplit" title="Put ${esc(lotLabel(lot.cwd))} back on ${esc(lotLabel(lot.splitFrom))}'s lot">Back onto ${esc(lotName(lot.splitFrom))}</button></div>`;
}
/** The lots joined onto this one by hand, each to split off again. */
function joinedRow(lot) {
  if (!lot?.joined?.length) return '';
  return `<div class="lp-row lp-race lp-join"><span class="muted">Joined here</span>${lot.joined.map((k) => `<button data-lp="split" data-from="${esc(k)}" title="Split ${esc(lotLabel(k))} off into a lot of its own again">${esc(lotName(k))} ✕</button>`).join('')}</div>`;
}
const lotName = (key) => key.replace(/^[^/:]+:(?=\/)/, '').split('/').filter(Boolean).pop() || key;
/** "Join onto…": the other lots, to pick the one this one goes onto. */
function showJoinPick(key) {
  const others = [...world.plots.values()].filter((p) => p.key !== key).sort((a, b) => a.name.localeCompare(b.name));
  lotPop.innerHTML = `<div class="tt-name">Join ${esc(lotName(key))} onto…</div>
    <div class="tt-act">Its agents move to that lot, and their time and changes count there. Split it off again from that lot's menu.</div>
    <div class="lp-row">${others.map((p) => `<button data-lp="join" data-to="${esc(p.key)}" title="${esc(lotLabel(p.key))}">${esc(p.name)}</button>`).join('')}<button data-lp="close">Cancel</button></div>`;
  lotPop.dataset.cwd = key;
  lotPop.hidden = false;
  lotPop.style.top = `${Math.max(12, Math.min(parseFloat(lotPop.style.top) || 12, innerHeight - lotPop.offsetHeight - 12))}px`; // (taller now)
}
/** A lot with nobody working there, taken off the map (its menu's Clear lot, or its card's). */
async function clearLot(cwd) {
  const r = await postJson('/api/lots/clear', { cwd }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  toast(r.ok ? `Cleared the ${tildify(cwd)} lot` : r.error || 'Could not clear it', !r.ok);
}

/** A theme with zones (the city's): what this lot's block is zoned for, one of the theme's zones (downtown, industrial, …). */
function zoneRow(key) {
  const t = getTheme();
  if (!t.zones?.length || !t.zoneOf) return '';
  const mine = t.zoneOf(key);
  return `<div class="lp-row lp-race"><span class="muted">Zone</span>${t.zones.map((z) => `<button data-lp="zone" data-zone="${esc(z.id)}" class="${z.id === mine ? 'on' : ''}" aria-pressed="${z.id === mine}" title="${esc(z.title)}">${esc(z.label)}</button>`).join('')}</div>`;
}

/** A theme with power (the city's grid): whether it reaches this lot's block, and what feeds it; or how to get it there. */
function powerRow(key) {
  const P = getTheme().power?.(key);
  if (!P) return '';
  return `<div class="lp-row lp-race"><span class="muted">Power</span><span class="${P.on ? '' : 'muted'}">${esc(P.says)}</span></div>`;
}

/** Agent time still to go, short: "38 h", or under an hour "25 min". */
const toGo = (ms) => (ms >= 3600e3 ? `${Math.ceil(ms / 3600e3)} h` : `${Math.max(1, Math.ceil(ms / 60e3))} min`);
/**
 * A theme with landmarks (the city's): what this lot's block has earned with all the agent time on it, and how much
 * more till the next ("Spire in 38 h").
 */
function landmarkRow(key) {
  const L = getTheme().landmarksOf?.(key, world.lotInfo(key));
  if (!L) return '';
  const have = L.have.length ? `<span>${L.have.map(esc).join(' · ')}</span>` : '<span class="muted">None yet</span>';
  const next = L.next ? `<span class="muted" title="Earned with agent time on this project, all told">· ${esc(L.next.name)} in ${toGo(L.next.ms)}</span>` : '';
  return `<div class="lp-row lp-race"><span class="muted">Landmarks</span>${have}${next}</div>`;
}

async function terminalHere(cwd) {
  const r = await postJson('/api/terminal', { cwd }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  toast(r.ok ? `Opened a terminal in ${tildify(r.cwd)}` : r.error || 'Could not open a terminal', !r.ok);
}

async function filesHere(cwd) {
  const r = await postJson('/api/files', { cwd }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  toast(r.ok ? `Opened ${tildify(r.cwd)} in your file manager` : r.error || 'Could not open the folder', !r.ok);
}

/** Clicks on a lot's card (its folders, joining, a terminal or files there); and it closes on a click away, or Esc. (Once, as the page loads: app.js.) */
function bindLots() {
  lotPop.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-lp]');
    if (!b) return;
    const cwd = lotPop.dataset.cwd;
    lotPop.hidden = true;
    if (b.dataset.lp === 'imove') {
      const why = world.startPlacingItem({ id: lotPop.dataset.item });
      const turns = getTheme().itemInfo?.(lotPop.dataset.item)?.turns;
      toast(why || `Click where it should go${turns ? ' · R to turn it' : ''} · Esc to leave it where it is`, !!why);
      return;
    }
    if (b.dataset.lp === 'iturn') {
      getTheme().turnItem?.(lotPop.dataset.item);
      world.wake?.();
      return;
    }
    if (b.dataset.lp === 'iraze') {
      if (getTheme().removeItem?.(lotPop.dataset.item)) { renderTickets(); renderBuildPick(); }
      return;
    }
    if (b.dataset.lp === 'irun') { // (a ride of yours: it calls for riders now, and goes)
      const t = getTheme();
      toast(t.runItem?.(lotPop.dataset.item) ? 'Boarding: guests are on their way to its gate' : "It's going already", false);
      return;
    }
    if (b.dataset.lp === 'close') return;
    if (b.dataset.lp === 'czone') { // (a cell of the city's land, zoned from its card: an industrial estate, or back)
      const said = getTheme().zoneCell?.(lotPop.dataset.cell, b.dataset.zone);
      if (said) {
        world.layout({ refit: false });
        world.wake?.();
        renderTickets();
        renderBuildPick();
        toast(said);
      }
      return;
    }
    if (b.dataset.lp === 'zone') {
      const t = getTheme();
      const z = t.zones?.find((Z) => Z.id === b.dataset.zone);
      if (z && t.chooseZone?.(cwd, z.id)) {
        world.wake?.();
        render();
        toast(`The ${lotName(cwd)} block is zoned ${z.label.toLowerCase()}${z.says ? `: ${z.says}` : ''}`);
      }
      return;
    }
    if (b.dataset.lp === 'joinpick') { showJoinPick(cwd); return; }
    if (b.dataset.lp === 'join' || b.dataset.lp === 'split') {
      const from = b.dataset.lp === 'join' ? cwd : b.dataset.from;
      const to = b.dataset.lp === 'join' ? b.dataset.to : null;
      const r = await postJson('/api/lots/join', { from, to }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      toast(r.ok ? (to ? `${lotName(from)} joined onto ${lotName(to)}` : `${lotName(from)} is a lot of its own again`) : r.error || 'Could not do that', !r.ok);
      return;
    }
    if (b.dataset.lp === 'irazeall') { // (a whole walkway: every square joined to that one)
      const t = getTheme();
      if (t.removeItems?.(t.walkwayOf?.(lotPop.dataset.item) || [])) { renderTickets(); renderBuildPick(); }
      return;
    }
    if (b.dataset.lp === 'splitoff' || b.dataset.lp === 'unsplit') {
      const on = b.dataset.lp === 'splitoff';
      const folder = on ? b.dataset.folder : cwd;
      const back = store.lots.find((l) => l.cwd === cwd)?.splitFrom;
      const r = await postJson('/api/lots/split', { folder, split: on }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      toast(r.ok ? (on ? `${lotName(folder)} has a lot of its own now` : `${lotName(folder)} is back on ${lotName(back || '') || 'its repo'}'s lot`) : r.error || 'Could not do that', !r.ok);
      return;
    }
    if (b.dataset.lp === 'new') { openLaunch(cwd); return; }
    if (b.dataset.lp === 'term') { terminalHere(cwd); return; }
    if (b.dataset.lp === 'movelot') {
      const why = world.startMovingLot(cwd);
      toast(why || 'Click where the lot should go: its hall, its town and its workers go with it · Esc or right-click to cancel', !!why);
      return;
    }
    if (b.dataset.lp === 'rally') {
      world.startRally(cwd);
      toast('Click where new agents here should build · Esc or right-click to cancel');
      return;
    }
    if (b.dataset.lp === 'unrally') { world.clearRally(cwd); toast('Rally point cleared'); return; }
    clearLot(cwd);
  });
  addEventListener('mousedown', (e) => { if (!lotPop.hidden && !lotPop.contains(e.target)) lotPop.hidden = true; }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') lotPop.hidden = true; });
}

export { showLot, clearLot, terminalHere, filesHere, bindLots };
