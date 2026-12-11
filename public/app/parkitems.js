// Your park: building what no chat stands for (the park's scenery and rides, paid for in tickets).
// (Moved out of app.js as it was: see its head for the whole app.)
import { getTheme } from '../world.js';
import { esc } from '../panel.js';
import { store, world, tip, lotPop, buildPick } from '../app.js';
import { $ } from './util.js';
import { toast } from './panels.js';
import { renderBuildPick, placePop } from './buildings.js';
import { ticketIcon, ticketMark, ticketWord } from './words.js';

/** Takings an hour, as the park shows them: '+2.9/h'. */
const perHour = (rate) => `+${rate >= 10 ? Math.round(rate) : (Math.round(rate * 10) / 10).toFixed(1)}/h`;
let ticketsShown = null; // (what the Build button last said: what you've built takes more in as it stands)
/** The tickets you have, on the Build button (a theme that builds only). */
function renderTickets() {
  const t = getTheme();
  const btn = $('#btn-build');
  btn.hidden = !t.catalog;
  if (!t.catalog) return;
  const { have, owed = 0, work, takings = 0, rate = 0, spent, start = 100, prompts, tools, perPrompt, perTool } = t.tickets();
  ticketsShown = have;
  $('#tickets').innerHTML = `${ticketMark()} ${have}`;
  const from = prompts == null ? '' : ` (${prompts} prompts × ${perPrompt}, ${tools} tool calls × ${perTool})`;
  btn.title = `Build ${t.copy?.buildWhat || 'scenery and rides'} of your own (B) · ${have} ${ticketWord()}: a start of ${start}, ${work} from work${from}, `
    + `${takings} taken in by what you've built (${perHour(rate)} now), ${spent} standing`
    + (owed ? ` · ${owed} owed: what stands costs more than you've had (prices up, or days lost), and new work pays it off first` : '');
  btn.classList.toggle('on', !!store.parkBuild); // (a force of undefined would flip it each time)
}
/** Opens the park's build menu, or closes it (on: which). True if it changed. */
function toggleParkBuild(on = !store.parkBuild) {
  if (on === store.parkBuild) return false;
  store.parkBuild = on;
  if (!on && world.placing?.item) world.cancelPlacing();
  renderBuildPick();
  renderTickets();
  if (on) { const { perPrompt = 1, perTool = 0 } = getTheme().tickets(); toast(`Pick what to build · it costs ${ticketWord()}: ${perPrompt} for each prompt your agents get, ${perTool} for each tool call they make, and what you've built takes more in as it stands · Esc to close`); }
  return true;
}
/** Starts putting one of kind down (or stops, if it's the one already in hand). */
function pickItem(kind) {
  const t = getTheme();
  const c = t.catalog().find((x) => x.kind === kind);
  if (!c) return;
  if (world.placing?.item?.kind === kind) { world.cancelPlacing(); return; }
  if (!c.afford) return toast(t.cantBuild({ kind }), true);
  world.cancelPlacing();
  const why = world.startPlacingItem({ kind });
  const how = c.how || (c.laid
    ? `Drag across the grass to lay a ${c.title.toLowerCase()}, ${c.price} ${ticketIcon()} a square · guests walk faster on paving · Ctrl-drag to take some up · Esc to stop`
    : `Click ${t.copy?.buildGround || 'the grass'} to put your ${c.title.toLowerCase()} there${c.ride ? '' : ' · Shift-click for another'}${t.turns?.(kind) ? ' · R to turn it' : ''} · Esc to stop`);
  toast(why || how, !!why);
  renderBuildPick();
}
function renderParkPick() {
  const list = getTheme().catalog();
  buildPick.hidden = !list.length;
  const on = world.placing?.item?.kind || null;
  const btn = (c, n) => `<button type="button" data-item="${esc(c.kind)}" class="${c.kind === on ? 'on' : ''}${c.afford ? '' : ' poor'}${c.ride ? ' ride' : ''}" title="${esc(c.title)} · ${c.price} ${ticketWord()}${c.laid ? c.tip ?? ' a square · drag to lay a run · guests walk faster on it' : ''}${c.ride ? ' · runs on its own, never a chat' : ''}${c.does ? ` · ${esc(c.does)}` : ''}">${n <= 9 ? `<kbd>${n}</kbd>` : ''}${esc(c.title)} <span class="bp-price">${c.price}<span class="bp-unit"> ${ticketMark()}</span></span></button>`;
  const row = (title, cs) => `<div class="bp-row"><span class="bp-title">${title}</span>${cs.map((c) => btn(c, list.indexOf(c) + 1)).join('')}</div>`;
  const t = getTheme().tickets();
  const rides = list.filter((c) => c.ride);
  const groups = [...new Set(list.filter((c) => !c.ride && c.group).map((c) => c.group))]; // (rows of their own: the city's industrial pieces)
  buildPick.innerHTML = `<div class="bp-head">Build · ${ticketMark()} ${t.have} <span class="bp-hint">${t.perPrompt} a prompt, ${t.perTool} a tool call, ${perHour(t.rate || 0)} from what you've built · taking one down gives its ${ticketWord()} back</span></div>`
    + row(esc(getTheme().copy?.buildRow || 'Scenery'), list.filter((c) => !c.ride && !c.group))
    + groups.map((g) => row(esc(g), list.filter((c) => !c.ride && c.group === g))).join('')
    + (rides.length ? row('Rides <small>(yours: they run on their own, never a chat)</small>', rides) : '')
    + hiddenRow();
}
/** What's kept but not drawn under this theme (another sheet's, with no counterpart here): each to take down. */
function hiddenRow() {
  const list = getTheme().hiddenItems?.() || [];
  if (!list.length) return '';
  return `<div class="bp-row"><span class="bp-title">Kept, not drawn here</span>${list.map((h) => `<button type="button" data-hidden="${esc(h.id)}" title="${h.does ? `${esc(h.does)} · ` : ''}Take it down: its ${ticketWord()} back">${esc(h.name)} ✕</button>`).join('')}</div>`;
}
/** Where a ride of yours is in its run, said: the guests about it board it every couple of minutes, or on Run it now. */
function rideGoing(item) {
  const next = item.next == null ? '' : item.next < 90 ? `${item.next} s` : `${Math.round(item.next / 60)} min`;
  return { board: 'boarding: guests are queueing at its gate', run: 'running, its riders aboard', off: 'letting its riders off' }[item.going]
    || `runs on its own${next ? `, next in ${next}` : ''}: guests about it queue and ride`;
}
/** The railway station's train, said: who's aboard, and whether it's in or when it's due. */
function trainSaid({ aboard, due }) {
  const who = aboard ? `${aboard} aboard` : 'nobody aboard';
  return due ? `the train's due in ${due < 90 ? `${due} s` : `${Math.round(due / 60)} min`}, ${who}: guests about it ride it` : `the train's in, ${who}`;
}
/** What it does (a theme with a line for it: the same its Build menu button says), its own line on its card. */
const doesLine = (item) => (item.does ? `<div class="tt-sub">${esc(item.does)}</div>` : '');
/** Something you built, clicked: what it is, Run it now (a ride), Move, and Take down (its tickets back). Or the traffic's card. */
function showItem(item, x, y) {
  tip.hidden = true;
  if (item.traffic) { // a car, a bus or a lorry (whatever the sheet draws for it): the one Traffic card, how many and why
    const c = getTheme().trafficCard?.();
    if (!c) return;
    lotPop.innerHTML = `<div class="tt-name">${esc(c.title)}</div>${c.lines.map((l) => `<div class="tt-sub tt-wrap">${esc(l)}</div>`).join('')}`;
    delete lotPop.dataset.item;
    placePop(x, y);
    return;
  }
  if (item.cell) { // a cell of the city's land, nothing built on it there: what it is, and its Zone row
    const z = item.zones.find((Z) => !Z.on);
    const warn = z?.down ? `<div class="tt-sub">Zoning it ${esc(z.label.toLowerCase())} takes down ${esc(z.down.what)} (+${z.down.back} ${ticketMark()})</div>` : '';
    lotPop.innerHTML = `<div class="tt-name">${esc(item.title)}</div>
      <div class="tt-sub">${esc(item.says)}</div>${warn}
      <div class="lp-row lp-race"><span class="muted">Zone</span>${item.zones.map((Z) => `<button data-lp="czone" data-zone="${esc(Z.id)}" class="${Z.on ? 'on' : ''}" aria-pressed="${Z.on}">${esc(Z.label)}</button>`).join('')}</div>`;
    lotPop.dataset.cell = item.cell;
    placePop(x, y);
    return;
  }
  if (item.laid) { // a square of a walkway: that square, or the whole walkway it's part of, taken up
    const { run } = item;
    lotPop.innerHTML = `<div class="tt-name">${esc(`Your ${item.title.toLowerCase()}`)}</div>
      <div class="tt-sub">${run.n} square${run.n === 1 ? '' : 's'}, ${item.price} ${ticketMark()} each · not a chat · ${item.says ? esc(item.says) : 'guests walk faster on paving'}</div>
      ${doesLine(item)}
      <div class="tt-sub">Taken in ${run.takings} ${ticketMark()} so far · ${perHour(run.rate)} now, slowing as it ages · kept if you take it up</div>
      <div class="lp-row"><button data-lp="iraze" class="danger">Take up this square (+${item.price} ${ticketMark()})</button>${run.n > 1 ? `<button data-lp="irazeall" class="danger">Take up all ${run.n} (+${run.price} ${ticketMark()})</button>` : ''}</div>`;
    lotPop.dataset.item = item.id;
    placePop(x, y);
    return;
  }
  lotPop.innerHTML = `<div class="tt-name">${esc(`Your ${item.title.toLowerCase()}`)}</div>
    <div class="tt-sub">Built with ${item.price} ${ticketMark()} · not a chat${item.ride ? ` · ${rideGoing(item)}` : ''}${item.train ? ` · ${trainSaid(item.train)}` : ''}${item.says ? ` · ${esc(item.says)}` : ''}</div>
    ${doesLine(item)}
    ${item.takings == null ? '' : `<div class="tt-sub">Taken in ${item.takings} ${ticketMark()} so far · ${perHour(item.rate)} now, slowing as it ages · kept if you take it down</div>`}
    <div class="lp-row">${item.ride ? `<button data-lp="irun" class="primary"${item.going && item.going !== 'wait' ? ' disabled' : ''}>Run it now</button>` : ''}<button data-lp="imove">Move</button>${item.turns ? `<button data-lp="iturn" title="${esc(item.turnTip || 'A quarter round: to face a path, the lake or a ride')}">Turn</button>` : ''}<button data-lp="iraze" class="danger">Take down (+${item.price} ${ticketMark()})</button></div>`;
  lotPop.dataset.item = item.id;
  placePop(x, y);
}

export { ticketsShown, renderTickets, toggleParkBuild, pickItem, renderParkPick, showItem };
