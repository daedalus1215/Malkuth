// The map views (V, Shift+V, Esc: Town flow's views.js), as the page shows them: the key stepping them, a small
// legend in the map's corner naming the view and its scale in the sheet's words, and a town's card and hover saying
// the number behind its tint. A theme off Town flow (Park) has no views: V does
// nothing there, and the legend's away.
import { getTheme } from '../world.js';
import { esc } from '../panel.js';
import { world } from '../app.js';

let legendEl = null;
/** The legend's element, made the first time it's wanted (in the page, under the panels). */
function legendBox() {
  if (!legendEl) {
    legendEl = document.createElement('div');
    legendEl.id = 'map-legend';
    legendEl.hidden = true;
    legendEl.setAttribute('role', 'status');
    document.body.append(legendEl);
  }
  return legendEl;
}

/** The legend as the view on has it (the theme's: none off Town flow, or on the normal map). */
function renderLegend() {
  const L = getTheme()?.legend?.();
  if (!L && !legendEl) return;
  const el = legendBox();
  el.hidden = !L;
  if (!L) return;
  el.dataset.view = L.view;
  el.innerHTML = `<div class="ml-title">${esc(L.title)}</div>`
    + `<div class="ml-scale">${L.steps.map((s) => `<span class="ml-step"><i style="background:${s.swatch}"></i>${esc(s.label || '')}</span>`).join('')}</div>`
    + '<div class="ml-hint"><kbd>V</kbd> next · <kbd>Esc</kbd> normal map</div>';
}

/** V (dir 1) or Shift+V (-1): the next map view, or the one before, round through the normal map. Whether the theme has views. */
function stepMapView(dir) {
  const t = getTheme();
  if (!t?.stepView) return false;
  t.stepView(dir);
  renderLegend();
  world.wake?.();
  return true;
}
/** Esc: back to the normal map, if a view's on (whether one was). */
function endMapView() {
  if (!getTheme()?.endView?.()) return false;
  renderLegend();
  world.wake?.();
  return true;
}

/** The number behind a town's tint in the view on, as a card's row (HTML), or ''. */
function viewRow(plot) {
  const V = getTheme()?.viewOf?.(plot);
  if (!V) return '';
  const dot = V.swatch ? `<span class="ml-dot" style="background:${V.swatch}"></span>` : '';
  return `<div class="lp-row lp-race"><span class="muted">${esc(V.title)}</span><span>${dot}${esc(V.says)}</span></div>`;
}
/** The same, as a hover's line (HTML), or ''. */
function viewLine(plot) {
  const V = getTheme()?.viewOf?.(plot);
  if (!V) return '';
  return `<div class="tt-act">${V.swatch ? `<span class="dot" style="background:${V.swatch}"></span>` : ''}${esc(V.title)}: ${esc(V.says)}</div>`;
}

export { renderLegend, stepMapView, endMapView, viewRow, viewLine };
