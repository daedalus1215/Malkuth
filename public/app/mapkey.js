// The map key (Shift+K): one panel listing each signal on the map and what it means, as the showing sheet says it
// (Town flow's key.js: City's beacon, Edo's lantern, Human's state signs), each agent state a row in its own colour.
// A theme off Town flow (Park) has none: Shift+K says so.
import { getTheme } from '../world.js';
import { esc } from '../panel.js';
import { $ } from './util.js';
import { toast } from './panels.js';

/** The key's body (HTML), from the theme's sections: [{ title, rows: [{ sign, says, swatch? }] }]. */
function renderMapKey(sections) {
  const row = (r) => `<dt${r.swatch ? ' class="mk-state"' : ''}>${r.swatch ? `<span class="mk-dot" style="background:${esc(r.swatch)}"></span>` : ''}${esc(r.sign)}</dt><dd>${esc(r.says)}</dd>`;
  return sections.map((s) => `<section><h3>${esc(s.title)}</h3><dl>${s.rows.map(row).join('')}</dl></section>`).join('');
}

/** Shift+K: the map key opened (or closed, if it's open). Whether the theme has one. */
function toggleMapKey() {
  const el = $('#map-key');
  if (el.open) { el.close(); return true; }
  const t = getTheme();
  const sections = t?.mapKey?.();
  if (!sections?.length) { toast('This theme has no map key: Shift+K is for a town theme (City, Japan, Warcraft Town)', true); return false; }
  const sheet = t.sheetLabel && t.sheetLabel !== t.label ? ` · ${t.sheetLabel}` : ''; // (Japan · Edo, Warcraft Town · Human)
  $('#map-key-title').textContent = `Map key · ${t.label || 'the map'}${sheet}`;
  $('#map-key-body').innerHTML = renderMapKey(sections);
  el.showModal();
  el.scrollTop = 0; // (from the top: its Done button, focused, would have it scrolled to the end)
  return true;
}

export { renderMapKey, toggleMapKey };
