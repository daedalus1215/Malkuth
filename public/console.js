// The console along the bottom of the screen, for a theme that has one (theme.console: its art and where its parts
// sit in it): the selected agent's portrait, animated and talking while it writes, who and what it is, and a
// command card of what you can do with it. Every command is one of the panel's own buttons, pressed for you, so the
// two never disagree about what's allowed.
import { STATE, HARNESS, modelColor, getTheme } from './world.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmtTok = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));
const fmtCost = (n) => (n > 0 && n < 0.01 ? '<$0.01' : `$${(Number(n) || 0).toFixed(2)}`);
const ago = (ms) => {
  const m = Math.floor(ms / 60e3);
  return m < 1 ? 'just now' : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

export class Console {
  /**
   * root: the #console element. hooks: { reveal(id): put the map on it, close(), pick(id): bring one of a group to the
   * fore, only(id): narrow the group down to that one, drop(id): take
   * that one out of the group, minimap(ctx, w, h, id): draw the map small, look(x, y, w, h, animate): a spot on it clicked, layout(): it's
   * come or gone }.
   */
  constructor(root, hooks) {
    this.root = root;
    this.hooks = hooks;
    this.agent = null;
    this.raf = 0;
    this.built = null;
    root.addEventListener('click', (e) => {
      // one click on a unit in the group: it to the fore, the group kept; a second on the same one, quickly: it alone
      // (counted here, not by dblclick, since the first click redraws the grid under the pointer)
      const unit = e.target.closest('[data-pick]');
      if (unit) {
        const id = unit.dataset.pick;
        if (e.shiftKey) return this.hooks.drop?.(id); // shift-click: out of the group
        const again = this.lastPick?.id === id && e.timeStamp - this.lastPick.at < 400;
        this.lastPick = again ? null : { id, at: e.timeStamp };
        return again ? this.hooks.only?.(id) : this.hooks.pick?.(id);
      }
      const b = e.target.closest('[data-cmd]');
      if (b && !b.disabled) this.run(b.dataset.cmd, { shift: e.shiftKey, at: [e.clientX, e.clientY] });
    });
    // the minimap: click to look there, drag to sweep the camera across, as the game's
    let sweeping = false;
    const look = (e, animate) => {
      const r = e.target.getBoundingClientRect();
      this.hooks.look?.(e.clientX - r.left, e.clientY - r.top, r.width, r.height, animate);
    };
    root.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.target.classList.contains('c-minimap')) return;
      sweeping = true;
      e.target.setPointerCapture(e.pointerId);
      look(e, true);
    });
    root.addEventListener('pointermove', (e) => { if (sweeping) look(e, false); });
    for (const ev of ['pointerup', 'pointercancel']) root.addEventListener(ev, () => { sweeping = false; });
    root.addEventListener('pointerover', (e) => this.tip(e.target.closest('[data-cmd], [data-pick]')));
    root.addEventListener('pointerout', (e) => {
      if (!e.relatedTarget || !this.root.contains(e.relatedTarget)) this.tip(null);
    });
  }

  get visible() { return !this.root.hidden; }

  /** Lays out the console for the theme's art, once per theme. */
  build(c) {
    const pct = (v, of) => `${(v / of) * 100}%`;
    const box = (r) => `left:${pct(r[0], c.w)};top:${pct(r[1], c.h)};width:${pct(r[2] - r[0], c.w)};height:${pct(r[3] - r[1], c.h)}`;
    this.root.style.setProperty('--console-aspect', `${c.w} / ${c.h}`);
    const slots = c.card.rows.flatMap((y) => c.card.cols.map((x) => [x[0], y[0], x[1], y[1]]));
    this.root.innerHTML = `
      <div class="c-info-back" style="${box(c.info)}"></div>
      <canvas class="c-portrait" style="${box(c.portrait)}"></canvas>
      <img class="c-art" src="${c.art}" alt="">
      <canvas class="c-minimap" style="${box(c.minimap)}"></canvas>
      <div class="c-state" style="${box(c.bars)}"></div>
      <div class="c-info" style="${box(c.info)}"></div>
      <div class="c-group" style="${box(c.info)}" hidden></div>
      ${slots.map((s, i) => `<button class="c-cmd" data-slot="${i}" style="${box(s)}" hidden></button>`).join('')}
      <div class="c-tip" hidden></div>
      <div class="c-hgrip" title="Drag to set the console height · double-click to reset"></div>`;
    this.built = c;
    this.applySavedHeight();
    this.wireHeightGrip();
  }

  applySavedHeight() {
    const saved = Number((() => { try { return localStorage.getItem('malkuth.consoleH'); } catch { return ''; } })());
    if (saved) this.setConsoleHeight(saved);
  }

  setConsoleHeight(px) {
    const h = Math.max(144, Math.min(Math.round(px), Math.round(window.innerHeight * 0.45)));
    this.root.style.height = `${h}px`;
    this.root.style.width = 'auto';
    return h;
  }

  clearConsoleHeight() {
    this.root.style.height = '';
    this.root.style.width = '';
  }

  wireHeightGrip() {
    const grip = this.root.querySelector('.c-hgrip');
    if (!grip) return;
    grip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const startY = e.clientY;
      const startH = this.root.getBoundingClientRect().height;
      let pending = null;
      let lastH = startH;
      document.body.classList.add('resizing-console');
      const move = (ev) => {
        lastH = Math.max(144, Math.min(startH + (startY - ev.clientY), Math.round(window.innerHeight * 0.45)));
        if (pending != null) return;
        pending = requestAnimationFrame(() => {
          pending = null;
          this.setConsoleHeight(lastH);
          this.hooks.layout?.();
        });
      };
      const end = () => {
        grip.removeEventListener('pointermove', move);
        if (pending != null) { cancelAnimationFrame(pending); pending = null; }
        const h = this.setConsoleHeight(lastH);
        document.body.classList.remove('resizing-console');
        try { localStorage.setItem('malkuth.consoleH', String(h)); } catch { /* ignore */ }
        this.hooks.layout?.();
      };
      grip.addEventListener('pointermove', move);
      grip.addEventListener('pointerup', end, { once: true });
      grip.addEventListener('pointercancel', end, { once: true });
    });
    grip.addEventListener('dblclick', () => {
      this.clearConsoleHeight();
      try { localStorage.removeItem('malkuth.consoleH'); } catch { /* ignore */ }
      this.hooks.layout?.();
    });
  }

  /**
   * Shows the console for agent a (or hides it, given none, or a theme without one). group: the agents picked out
   * with it, when there are several: the middle of the console shows them all, as the game shows a group of units.
   * lot: with no agent, a lot picked out by its hall.
   */
  update(a, now = Date.now(), group = null, lot = null) {
    const c = getTheme().console;
    this.agent = a || null;
    this.lot = !a && lot && c?.lotCommands ? lot : null;
    if (this.lot) return this.showLot(c, this.lot);
    const show = !!(c && a);
    if (this.root.hidden === show) {
      this.root.hidden = !show;
      document.body.classList.toggle('has-console', show);
      this.hooks.layout?.();
    }
    if (!show) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.tip(null);
      return;
    }
    if (this.built !== c) this.build(c);
    const st = STATE[a.vs] || STATE.idle;
    const H = HARNESS[a.harness] || {};
    const $ = (s) => this.root.querySelector(s);
    $('.c-state').innerHTML = `<span style="color:${st.color}">${esc(st.label)}</span>`;
    const rows = [
      a.cwd ? ['hall', `${esc(a.cwd.replace(/^\/home\/[^/]+|^\/Users\/[^/]+/, '~'))}${a.branch ? ` · ${esc(a.branch)}` : ''}`] : null,
      a.contextTokens ? ['supply', `${fmtTok(a.contextTokens)} tokens of context`] : null,
      a.cost != null ? ['cost', `${a.costEstimated && a.cost > 0 ? '≈ ' : ''}${fmtCost(a.cost)}${a.costEstimated ? ' (estimated)' : ''}`] : null,
      a.startedAt ? ['clock', `Working ${ago(now - a.startedAt)}`] : null,
      // what it's still keeping an eye on (a console that shows it: the park's), its turn over or not
      getTheme().console?.crew && (a.subagents?.length || a.background?.length) ? ['crew', [
        a.subagents?.length ? `${a.subagents.length} subagent${a.subagents.length > 1 ? 's' : ''}` : '',
        a.background?.length ? `${a.background.length} in the background` : '',
      ].filter(Boolean).join(' · ')] : null,
    ].filter(Boolean);
    $('.c-info').innerHTML = `
      <div class="c-name">${esc(a.title || a.name)}</div>
      <div class="c-unit"><span class="c-band" style="background:${modelColor(a.model)}"></span>${esc(H.unit || 'Worker')} · ${esc(H.label || a.harness)}${a.model ? ` · ${esc(a.model)}` : ''}</div>
      <div class="c-act">${esc(a.activity || st.label)}</div>
      <div class="c-stats">${rows.map(([icon, text]) => `<div class="c-stat"><i class="c-i-${icon}"></i>${text}</div>`).join('')}</div>`;
    // a group: each of them as the game shows a unit in one (its icon, how it's doing, whose it is), a page of twelve
    const many = (group || []).filter(Boolean);
    this.group = many.length > 1 ? many : null;
    $('.c-info').hidden = !!this.group;
    $('.c-group').hidden = !this.group;
    if (this.group) {
      // each icon as big as two rows of six leave room for, with its bars under it
      const area = $('.c-group');
      area.style.setProperty('--u', `${Math.floor(Math.min(area.clientHeight * 0.3, area.clientWidth / 7.4))}px`);
      const shown = this.group.slice(0, 12);
      const more = this.group.length - shown.length;
      $('.c-group').innerHTML = shown.map((u, i) => {
        const s = STATE[u.vs] || STATE.idle;
        if (more > 0 && i === 11) return `<div class="c-more">+${more + 1}</div>`;
        return `<button class="c-u${u.id === a.id ? ' on' : ''}" data-pick="${esc(u.id)}" style="--st:${s.color};--band:${modelColor(u.model)}${c.unitIcon ? `;background-image:url('${c.unitIcon(u)}')` : ''}" aria-label="${esc(u.title || u.name)}">
          <i class="c-u-bar st"></i><i class="c-u-bar band"></i></button>`;
      }).join('');
    }
    // the command card: each of the theme's commands that the panel allows for this agent, in its own slot
    const btns = this.root.querySelectorAll('.c-cmd');
    btns.forEach((b) => { b.hidden = true; });
    for (const cmd of this.commands()) {
      const b = btns[cmd.slot];
      if (!b) continue;
      const target = cmd.panel ? this.hooks.panelEl?.()?.querySelector('#' + cmd.panel) : null; // the panel's own button (the one you're looking at)
      // (a panel button folded away only by the panel's taller or wider view still counts: it's there, just not drawn)
      const folded = !!target?.closest('.panel.tall .p-actions, .panel.reading .p-actions') && !target.closest('[hidden]');
      const shown = cmd.panel ? !!target && !target.hidden && (target.offsetParent !== null || folded) : cmd.when ? cmd.when(a) : true;
      if (!shown) continue;
      b.hidden = false;
      b.disabled = !!target?.disabled;
      b.dataset.cmd = cmd.id;
      b.style.backgroundImage = `url("${cmd.icon}")`;
      b.innerHTML = cmd.key ? `<kbd>${esc(cmd.key)}</kbd>` : '';
    }
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /**
   * A lot picked out by its hall (a theme whose console has lotCommands: the park's). l: { key, name, folder, live (its
   * chats about), working, needs (waiting on you), idle, asleep, todayMs, changed (files uncommitted), lastSeen }. Its
   * portrait is the hall, and its card what you can do there (the theme's lotCommands(l)).
   */
  showLot(c, l) {
    if (this.root.hidden) {
      this.root.hidden = false;
      document.body.classList.add('has-console');
      this.hooks.layout?.();
    }
    if (this.built !== c) this.build(c);
    const $ = (s) => this.root.querySelector(s);
    const tone = (vs) => (STATE[vs] || STATE.idle).color;
    $('.c-state').innerHTML = l.working ? `<span style="color:${tone('tool')}">${l.working} at work</span>`
      : l.live ? `<span style="color:${tone('idle')}">Quiet</span>` : `<span style="color:${tone('asleep')}">Nobody here</span>`;
    const counts = [[l.working, 'working', 'tool'], [l.needs, 'need you', 'blocked'], [l.idle, 'idle', 'idle'], [l.asleep, 'asleep', 'asleep']]
      .filter(([n]) => n).map(([n, what, vs]) => `<span style="color:${tone(vs)}">${n} ${what}</span>`);
    const rows = [
      ['hall', esc(l.folder)],
      l.todayMs >= 60e3 ? ['clock', `${ago(l.todayMs)} of work here today`] : null,
      l.cost > 0 ? ['cost', `${fmtCost(l.cost)} on opencode here, all time`] : null,
      l.changed ? ['changes', `${l.changed} file${l.changed === 1 ? '' : 's'} changed, not committed`] : null,
    ].filter(Boolean);
    $('.c-info').innerHTML = `
      <div class="c-name">${esc(l.name)}</div>
      <div class="c-unit">Hall · ${l.live ? `${l.live} chat${l.live === 1 ? '' : 's'}` : 'no chats'}</div>
      <div class="c-act">${counts.length ? counts.join(' · ') : l.lastSeen ? `Last chat here ${ago(Date.now() - l.lastSeen)} ago` : 'Nobody working here'}</div>
      <div class="c-stats">${rows.map(([icon, text]) => `<div class="c-stat"><i class="c-i-${icon}"></i>${text}</div>`).join('')}</div>`;
    $('.c-info').hidden = false;
    $('.c-group').hidden = true;
    this.group = null;
    const cmds = c.lotCommands(l) || [];
    this.cmds = cmds;
    const btns = this.root.querySelectorAll('.c-cmd');
    btns.forEach((x) => { x.hidden = true; });
    for (const cmd of cmds) {
      const x = btns[cmd.slot];
      if (!x) continue;
      x.hidden = false;
      x.disabled = false;
      x.dataset.cmd = cmd.id;
      x.style.backgroundImage = `url("${cmd.icon}")`;
      x.innerHTML = cmd.key ? `<kbd>${esc(cmd.key)}</kbd>` : '';
    }
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** The commands on the card now: a lot's, or the theme's for an agent. */
  commands() {
    if (this.lot) return this.cmds || [];
    return getTheme().console?.commands || [];
  }

  /** A command from the card: the panel's button for it, or one of the console's own. (shift: the ride, the one before) */
  run(id, { shift = false, at = null } = {}) {
    if (this.lot) {
      const cmd = this.commands().find((c) => c.id === id);
      if (cmd) this.hooks.lotCmd?.(this.lot, cmd, { shift, at });
      return;
    }
    const cmd = getTheme().console?.commands.find((c) => c.id === id);
    if (!cmd || !this.agent) return;
    const pe = this.hooks.panelEl?.();
    if (cmd.panel) pe?.querySelector('#' + cmd.panel)?.click();
    else if (id === 'message') pe?.querySelector('#c-text')?.focus();
    else if (id === 'reveal') this.hooks.reveal?.(this.agent.id);
    else if (id === 'build') this.hooks.build?.(this.agent.id);
    else if (id === 'ride') this.hooks.changeRide?.(this.agent.id, { shift });
    else if (id === 'close') this.hooks.close?.();
  }

  /** The tooltip over the command card, as the game's: what it does, and its key. */
  tip(b) {
    const tip = this.root.querySelector('.c-tip');
    if (!tip) return;
    // a unit of the group: who it is and what it's doing
    const unit = b?.dataset.pick && this.group?.find((u) => u.id === b.dataset.pick);
    if (unit) {
      const s = STATE[unit.vs] || STATE.idle;
      tip.innerHTML = `<div class="c-tip-title">${esc(unit.title || unit.name)}</div><div class="c-tip-body"><span style="color:${s.color}">${esc(s.label)}</span> · ${esc(unit.activity || '')}</div>`;
      tip.hidden = false;
      return;
    }
    const cmd = b && this.commands().find((c) => c.id === b.dataset.cmd);
    if (!cmd) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = `<div class="c-tip-title">${esc(cmd.label)}${cmd.key ? ` (<b>${esc(cmd.key)}</b>)` : ''}</div><div class="c-tip-body">${esc(cmd.about || '')}</div>`;
    tip.hidden = false;
  }

  /** fit a canvas to its box, at the screen's pixel density (up to 2x) */
  fit(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return canvas.getContext('2d');
  }

  /** Each frame while a lot's picked out by its hall: its portrait and the minimap. */
  frameLot(ms) {
    if (ms - (this.lastDraw || 0) >= 100) {
      this.lastDraw = ms;
      const cv = this.root.querySelector('.c-portrait');
      const ctx = this.fit(cv);
      ctx.clearRect(0, 0, cv.width, cv.height);
      // (none while the console's squeezed to nothing, a chat across the window: a theme's needn't draw 0 wide)
      if (cv.width && cv.height) getTheme().drawPortrait?.(ctx, cv.width, cv.height, { t: ms / 1000, hall: this.lot.key });
      const mm = this.root.querySelector('.c-minimap');
      const mctx = this.fit(mm);
      mctx.clearRect(0, 0, mm.width, mm.height);
      this.hooks.minimap?.(mctx, mm.width, mm.height, null);
    }
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  /** Each frame while it's up: the portrait (talking while the agent writes) and the minimap. */
  frame(ms) {
    this.raf = 0;
    if (this.visible && this.lot) return this.frameLot(ms);
    if (!this.visible || !this.agent) return;
    const a = this.agent;
    // the portrait talks at ~30fps; a quiet one and the minimap need far less than every display refresh
    const talking = a.vs === 'responding' || a.vs === 'thinking';
    if (ms - (this.lastDraw || 0) < (talking ? 30 : 100)) {
      this.raf = requestAnimationFrame((t) => this.frame(t));
      return;
    }
    this.lastDraw = ms;
    const cv = this.root.querySelector('.c-portrait');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const fit = (canvas) => {
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      return canvas.getContext('2d');
    };
    const ctx = fit(cv);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.filter = a.asleep || a.vs === 'asleep' ? 'grayscale(1) brightness(0.6)' : 'none';
    const hall = this.hooks.hall?.() ?? null; // picked out by its hall: the hall's portrait, not the worker's
    if (cv.width && cv.height) getTheme().drawPortrait?.(ctx, cv.width, cv.height, { talking: talking && !hall, t: ms / 1000, hall, agent: a, ground: this.hooks.ground });
    ctx.filter = 'none';
    const mm = this.root.querySelector('.c-minimap');
    const mctx = fit(mm);
    mctx.clearRect(0, 0, mm.width, mm.height);
    this.hooks.minimap?.(mctx, mm.width, mm.height, a.id);
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }
}
