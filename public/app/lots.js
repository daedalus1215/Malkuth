// A lot's card and what it can do: its folders, joining and splitting, a terminal or files there.
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { esc, postJson, ago, fmtCost } from '../panel.js';
import { store, world, tip, lotPop } from '../app.js';
import { tildify } from './util.js';
import { toast } from './panels.js';
import { lookup } from './boxes.js';
import { render } from './chrome.js';
import { openLaunch } from './launch.js';
import { renderTickets } from './parkitems.js';
import { placePop, renderBuildPick } from './buildings.js';
import { lotHolds, lotsBulk } from './bulk.js';
import { hallWord } from './words.js';
import { viewRow } from './views.js';

function showLot(plot, x, y) {
  const lot = store.lots.find((l) => l.cwd === plot.key);
  const s = lotStatus(plot.key);
  const live = s.live.length;
  const standing = s.standing.length; // (done with: their buildings stand, and keep the lot — drawn or not)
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
    <div class="lp-row"><button data-lp="new" class="primary">New agent here</button><button data-lp="term">Open terminal here</button><button data-lp="movelot" title="Move this lot, ${esc(hall)}, town and all, to another spot on the map">Move ${esc(hall)}</button>${getTheme().placeSite ? `<button data-lp="rally">${world.rally[plot.key] ? 'Move rally point' : 'Rally point'}</button>${world.rally[plot.key] ? '<button data-lp="unrally">Clear rally point</button>' : ''}` : ''}${standing ? `<button data-lp="demolish" class="danger" title="Take down the ${standing} rested building${standing === 1 ? '' : 's'} standing here. They stay in History${live ? '; live agents here are not touched' : ''}">Take down ${standing} rested building${standing === 1 ? '' : 's'}</button>` : ''}${live || standing ? '' : '<button data-lp="clear">Clear lot</button>'}${world.plots.size > 1 ? '<button data-lp="joinpick" title="Put this lot together with another: its agents, its time and its changes count there">Join onto…</button>' : ''}</div>${lotFolders(plot, lot)}${joinedRow(lot)}${splitRow(lot)}${zoneRow(plot.key)}${powerRow(plot.key)}${landmarkRow(plot.key)}${viewRow(plot)}`;
  lotPop.dataset.cwd = plot.key;
  delete lotPop.dataset.lots;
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
  delete lotPop.dataset.lots;
  lotPop.hidden = false;
  lotPop.style.top = `${Math.max(12, Math.min(parseFloat(lotPop.style.top) || 12, innerHeight - lotPop.offsetHeight - 12))}px`; // (taller now)
}
/** A lot with nobody working there, taken off the map (its menu's Clear lot, or its card's). */
async function clearLot(cwd) {
  const r = await postJson('/api/lots/clear', { cwd }).catch(() => ({ ok: false, error: 'Server unreachable' }));
  toast(r.ok ? `Cleared the ${tildify(cwd)} lot` : r.error || 'Could not clear it', !r.ok);
}

/** A lot's own, as the map and the server have it (bulk.js): who's working there, and what still stands there. */
function lotStatus(key) {
  const plot = world.plots.get(key);
  const drawn = (plot?.ents || []).filter((e) => e.gone == null);
  const h = lotHolds(key, { drawn, agents: store.agents, sleepers: store.sleepers, rested: store.rested, lookup });
  return { ...h, name: plot?.name || key };
}

/** One rested building taken down: its session's record is the id the server wants (`sleep:<key>`). */
async function takeDown(b) {
  const id = b.rec?.id || b.id;
  if (!id) return { ok: false, error: 'no record of it left' };
  return postJson('/api/sessions/demolish', { id }).catch(() => ({ ok: false, error: 'Server unreachable' }));
}
const bName = (b) => b.rec?.title || b.rec?.name || b.key || 'a building';

/**
 * Takes down the rested buildings standing on these lots. Not a lot clear: the lots stay, and a live agent there is
 * never touched (so a lot a live agent is on — a lot that can't be cleared — can still have its old buildings taken
 * down, one at a time or all of them at once).
 */
async function demolishResting(keys) {
  const uniq = [...new Set(keys)].filter((k) => world.plots.has(k));
  if (!uniq.length) return;
  const stats = uniq.map(lotStatus);
  const all = stats.flatMap((s) => s.standing);
  if (!all.length) { toast('No rested buildings standing on the selected lots', true); return; }
  const liveLots = lotsBulk(stats).liveBlocked;
  const names = all.slice(0, 6).map(bName).join(', ') + (all.length > 6 ? `, +${all.length - 6} more` : '');
  // (a lot a live agent is on can't be cleared, but its old buildings still go — and the agent is never touched)
  const live = liveLots === 1 ? 'One of the lots has a live agent: it is left alone, and its lot stays.'
    : liveLots ? `${liveLots} of the lots have live agents: they are left alone, and those lots stay.`
    : 'The lots stay on the map.';
  if (!confirm(`Take down ${all.length} rested building${all.length === 1 ? '' : 's'}?\n\n${names}\n\nTheir buildings go; their sessions stay in History, and can still be resumed. ${live}`)) return;
  let demolished = 0; const failed = [];
  for (const b of all) {
    const r = await takeDown(b);
    if (r.ok) demolished++; else failed.push(`${bName(b)}: ${r.error || 'failed'}`);
  }
  toast(`Took down ${demolished} rested building${demolished === 1 ? '' : 's'}${failed.length ? ` · ${failed.length} failed` : ''}`, failed.length > 0);
  if (failed.length) console.warn('[malkuth] buildings not taken down:', failed);
}

async function clearLots(keys, { force = false } = {}) {
  const uniq = [...new Set(keys)].filter((k) => world.plots.has(k));
  if (!uniq.length) return;
  const stats = uniq.map(lotStatus);
  const b = lotsBulk(stats);
  const empty = stats.filter((s) => !s.live.length && !s.standing.length);

  if (!force) {
    const targets = empty;
    if (!targets.length) {
      const why = b.liveBlocked && b.standingOnly
        ? `${b.standingOnly} have standing buildings, ${b.liveBlocked} have live agents`
        : b.standingOnly ? `${b.standingOnly} have standing buildings — take them down, or Force clear` : `${b.liveBlocked} have live agents`;
      toast(`No empty lots to clear: ${why}`, true);
      return;
    }
    const names = targets.slice(0, 6).map((s) => s.name).join(', ') + (targets.length > 6 ? `, +${targets.length - 6} more` : '');
    if (!confirm(`Clear ${targets.length} empty lot${targets.length === 1 ? '' : 's'}?\n\n${names}${b.standingOnly || b.liveBlocked ? `\n\nSkipped: ${b.standingOnly} with standing buildings, ${b.liveBlocked} with live agents.` : ''}`)) return;
    let cleared = 0; const failed = [];
    for (const s of targets) {
      const r = await postJson('/api/lots/clear', { cwd: s.key }).catch(() => ({ ok: false, error: 'Server unreachable' }));
      if (r.ok) cleared++; else failed.push(`${s.name}: ${r.error || 'failed'}`);
    }
    toast(`Cleared ${cleared} lot${cleared === 1 ? '' : 's'}${b.standingOnly ? ` · skipped ${b.standingOnly} with standing buildings` : ''}${b.liveBlocked ? ` · skipped ${b.liveBlocked} with live agents` : ''}${failed.length ? ` · ${failed.length} failed` : ''}`, failed.length > 0);
    if (failed.length) console.warn('[malkuth] lots not cleared:', failed);
    if (cleared) (await import('./buildings.js')).setPickedLots([]);
    return;
  }

  // Force: take the rested buildings down, then clear; never touch live agents.
  const targets = stats.filter((s) => !s.live.length); // empty or only standing
  if (!targets.length) { toast(`No lots can be force-cleared: all ${b.liveBlocked} selected lot${b.liveBlocked === 1 ? ' has' : 's have'} live agents`, true); return; }
  const standCount = targets.reduce((n, s) => n + s.standing.length, 0);
  const names = targets.slice(0, 6).map((s) => s.name).join(', ') + (targets.length > 6 ? `, +${targets.length - 6} more` : '');
  if (!confirm(`Force clear ${targets.length} lot${targets.length === 1 ? '' : 's'}?\n\n${names}\n\nThis takes down ${standCount} rested building${standCount === 1 ? '' : 's'}, for good, and clears the lots. Their sessions stay in History.${b.liveBlocked ? `\n\n${b.liveBlocked} lot${b.liveBlocked === 1 ? '' : 's'} with live agents ${b.liveBlocked === 1 ? 'is' : 'are'} skipped: a live agent is never stopped, and keeps its lot.` : ''}`)) return;
  let cleared = 0, demolished = 0; const failed = [];
  for (const s of targets) {
    let ok = true;
    for (const x of s.standing) {
      const r = await takeDown(x);
      if (r.ok) demolished++; else { ok = false; failed.push(`${s.name}: ${bName(x)} not taken down (${r.error || 'failed'})`); }
    }
    if (!ok) continue;
    const r = await postJson('/api/lots/clear', { cwd: s.key }).catch(() => ({ ok: false, error: 'Server unreachable' }));
    if (r.ok) cleared++; else failed.push(`${s.name}: ${r.error || 'failed'}`);
  }
  toast(`Force-cleared ${cleared} lot${cleared === 1 ? '' : 's'} — took down ${demolished} rested building${demolished === 1 ? '' : 's'}${b.liveBlocked ? ` · skipped ${b.liveBlocked} with live agents` : ''}${failed.length ? ` · ${failed.length} failed` : ''}`, failed.length > 0);
  if (failed.length) console.warn('[malkuth] lots not force-cleared:', failed);
  if (cleared) (await import('./buildings.js')).setPickedLots([]);
}

/** Right-click menu for a set of selected lots. */
function showLotsMenu(keys, x, y) {
  const uniq = [...new Set((keys || []).filter((k) => world.plots.has(k)))];
  if (!uniq.length) return false;
  const b = lotsBulk(uniq.map(lotStatus));
  tip.hidden = true;
  lotPop.innerHTML = `<div class="tt-name">${b.lots} lot${b.lots === 1 ? '' : 's'} selected</div>
    <div class="tt-sub">${b.empty} empty · ${b.standingLots} with ${b.standingCount} rested building${b.standingCount === 1 ? '' : 's'} · ${b.liveBlocked} with live agents</div>
    <div class="lp-row"><button data-lp="clear-many" class="primary" ${b.canClear ? '' : 'disabled'} title="Clear only lots with no agents and no standing buildings">Clear ${b.empty} empty lot${b.empty === 1 ? '' : 's'}</button></div>
    <div class="lp-row"><button data-lp="demolish-many" class="danger" ${b.canDemolish ? '' : 'disabled'} title="Take down the rested buildings standing on the selected lots. Their lots stay, and live agents are never touched — a lot a live agent is on, which can't be cleared, can still have its old buildings taken down.">Take down ${b.standingCount} rested building${b.standingCount === 1 ? '' : 's'}</button></div>
    <div class="lp-row"><button data-lp="force-clear-many" class="danger" ${b.canForce ? '' : 'disabled'} title="Take down rested buildings, then clear the lots that have no live agents. Lots with live agents are skipped.">Force clear…</button></div>
    <div class="lp-row"><button data-lp="clear-selection">Clear selection</button></div>`;
  lotPop.dataset.lots = JSON.stringify(uniq);
  delete lotPop.dataset.cwd;
  delete lotPop.dataset.item;
  delete lotPop.dataset.cell;
  placePop(x, y);
  return true;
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
    const lotsSel = lotPop.dataset.lots ? JSON.parse(lotPop.dataset.lots) : null;
    lotPop.hidden = true;
    if (b.dataset.lp === 'clear-many') { await clearLots(lotsSel || [], { force: false }); return; }
    if (b.dataset.lp === 'demolish-many') { await demolishResting(lotsSel || []); return; }
    if (b.dataset.lp === 'force-clear-many') { await clearLots(lotsSel || [], { force: true }); return; }
    if (b.dataset.lp === 'clear-selection') { const { setPickedLots } = await import('./buildings.js'); setPickedLots([]); return; }
    if (b.dataset.lp === 'imove') { // (park items and zone cells have no lot key: these must not be gated on cwd)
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
    if (b.dataset.lp === 'irazeall') { // (a whole walkway: every square joined to that one)
      const t = getTheme();
      if (t.removeItems?.(t.walkwayOf?.(lotPop.dataset.item) || [])) { renderTickets(); renderBuildPick(); }
      return;
    }
    if (!cwd) return;
    if (b.dataset.lp === 'demolish') { await demolishResting([cwd]); return; }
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

export { showLot, clearLot, clearLots, demolishResting, lotStatus, showLotsMenu, terminalHere, filesHere, bindLots };
