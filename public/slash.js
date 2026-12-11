// The menu over the message box when it starts with "/": the agent's skills and commands, as Claude Code's own prompt
// offers them. ↑ ↓ pick one, Tab or Enter fills it in (Enter on one already typed in full sends it), Esc puts it away.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** What's typed after a "/" that starts the box, while the cursor's still in that word; else null. */
export function slashQuery(value, cursor) {
  const m = /^\/(\S*)/.exec(String(value ?? ''));
  if (!m || cursor < 1 || cursor > m[0].length) return null;
  return m[1];
}

/** In order, though not side by side: "cmt" in "compact". */
const fuzzy = (n, q) => {
  let i = 0;
  for (const ch of n) if (ch === q[i] && ++i === q.length) return true;
  return false;
};

/** The commands that match what's typed after the "/", best first: the whole name, its start, a word's start, inside, in order. */
export function rankCommands(list, query) {
  const q = String(query ?? '').toLowerCase();
  const out = [];
  for (const c of list || []) {
    const n = String(c?.name ?? '').toLowerCase();
    if (!n) continue;
    let s;
    if (!q || n === q) s = 0;
    else if (n.startsWith(q)) s = 1;
    else if (n.split(/[-:_.]/).some((w) => w.startsWith(q))) s = 2;
    else if (n.includes(q)) s = 3;
    else if (q.length > 2 && fuzzy(n, q)) s = 4;
    else continue;
    out.push([s, c]);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map((x) => x[1]);
}

export class SlashMenu {
  /** `load()`: a promise of the agent's commands, [{ name, description, kind, hint?, invoke? }]. */
  constructor(text, el, load) {
    this.text = text;
    this.el = el;
    this.load = load;
    this.items = [];
    this.sel = 0;
    this.q = null;
    this.away = null; // the word it was put away on (Esc): it stays away until that changes
    this.ticket = 0;
    el.addEventListener('pointerdown', (e) => {
      const row = e.target.closest('[data-i]');
      e.preventDefault(); // the box keeps the cursor
      if (!row) return;
      this.sel = Number(row.dataset.i);
      this.pick();
    });
    el.addEventListener('pointermove', (e) => {
      const row = e.target.closest('[data-i]');
      if (row && Number(row.dataset.i) !== this.sel) { this.sel = Number(row.dataset.i); this.mark(false); }
    });
  }

  get shown() { return !this.el.hidden; }

  /** After the box changed or its cursor moved: open, narrow or close. */
  async refresh() {
    const t = this.text;
    const q = t.selectionStart === t.selectionEnd ? slashQuery(t.value, t.selectionStart) : null;
    if (q == null) { this.away = null; this.hide(); return; }
    if (q === this.away) return;
    this.away = null;
    const ticket = ++this.ticket;
    const list = await this.load();
    if (ticket !== this.ticket) return; // typed on meanwhile: that one's newer
    const items = rankCommands(list, q).slice(0, 60);
    if (!items.length) { this.hide(); return; }
    if (q !== this.q) this.sel = 0;
    this.q = q;
    this.items = items;
    this.sel = Math.min(this.sel, items.length - 1);
    this.render();
  }

  render() {
    const q = this.q.toLowerCase();
    const name = (n) => (q && n.toLowerCase().startsWith(q) ? `<b>${esc(n.slice(0, q.length))}</b>${esc(n.slice(q.length))}` : esc(n));
    this.el.innerHTML = `<ul role="listbox" aria-label="Skills and commands">${this.items.map((c, i) => `<li role="option" data-i="${i}" title="${esc(c.description || '')}">`
      + `<span class="cs-name">${esc(c.invoke || '/')}${name(c.name)}${c.hint ? ` <i>${esc(c.hint)}</i>` : ''}</span>`
      + `<span class="cs-desc">${esc(c.description || '')}</span><span class="cs-kind">${c.kind === 'command' ? '' : 'skill'}</span></li>`).join('')}</ul>`
      + '<div class="cs-foot"><kbd>Tab</kbd> or <kbd>Enter</kbd> fills it in · <kbd>Esc</kbd> closes</div>';
    this.el.hidden = false;
    this.mark(true);
  }

  mark(scroll) {
    this.el.querySelectorAll('[data-i]').forEach((li) => li.setAttribute('aria-selected', String(Number(li.dataset.i) === this.sel)));
    if (scroll) this.el.querySelector(`[data-i="${this.sel}"]`)?.scrollIntoView({ block: 'nearest' });
  }

  hide() {
    this.ticket++;
    if (this.el.hidden) return;
    this.el.hidden = true;
    this.el.innerHTML = '';
    this.items = [];
    this.q = null;
  }

  /** Puts the picked one in the box, in place of the word typed: "/name " (or "@name " for a skill opencode
   *  loads by mention), the cursor after it, ready for more. */
  pick() {
    const c = this.items[this.sel];
    if (!c) return;
    const t = this.text;
    const rest = t.value.replace(/^[/@]\S*/, '').replace(/^[ \t]+/, '');
    const head = `${c.invoke || '/'}${c.name} `;
    t.value = head + rest;
    t.setSelectionRange(head.length, head.length);
    this.hide();
    t.dispatchEvent(new Event('input', { bubbles: true })); // the box grows, and the history lets go, as for typing
  }

  /** A key in the box while the menu's up: true if it was the menu's. */
  keydown(e) {
    if (!this.shown || e.isComposing || e.ctrlKey || e.metaKey) return false;
    const n = this.items.length;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey && !e.shiftKey) {
      e.preventDefault();
      this.sel = (this.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      this.mark(true);
      return true;
    }
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey) { e.preventDefault(); this.pick(); return true; }
    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      // typed in full already: Enter sends it, as it would have without the menu
      if (this.items[this.sel]?.name === this.q) { this.hide(); return false; }
      e.preventDefault();
      this.pick();
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      this.away = this.q;
      this.hide();
      return true;
    }
    return false;
  }
}
