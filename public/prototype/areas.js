// PROTOTYPE — throwaway. Not production.
//
// Question: what does it feel like to make an area and fill it?
//
// Loaded only with ?prototype=areas, on the golden stub (a scratch server: no state, never 4747).
// The drawing is a stand-in so the gestures can be felt. How each sheet draws an area is already
// decided (wayfinder ticket "How each sheet draws an area"); this is not that.
//
// Settled, and embodied here, not offered as switches:
//   an area is a group's place; Give it an area is a group-menu item; fixed 10×10 cell in the
//   slot grid; the lot's Site stays put and the area keeps its own places; leaving sends the
//   building home; an empty area stays until given up; Break it up removes both;
//   lifting every standing member of an area and dropping on a free cell moves the area itself
//   (cell, sign, centrepiece, members, their places), as Move the area does; lifting some of
//   its members rearranges them within the area.
//
// Still open, and the bar's three switches (the ticket: where two gestures both work, keep both):
//   dragging a building out — refused, or it leaves the group and goes home;
//   dropping on an area's ground — joins the group, or only a drop on a member's building does;
//   clicking the sign or the centrepiece — opens the group menu, frames them, or starts the move.

import { iso, SANS } from '../draw.js';
import { cellOf, PLOT, SLOTS, theme } from '../world.js';
import { store, world } from '../app.js';
import { onGroups } from '../app/groups.js';
import { openForGroup } from '../app/chatmenu.js';

const SPOTS = [[5.3, 0.7], [7.8, 0.7], [5.3, 3.2], [7.8, 3.2], [5.3, 5.7], [7.8, 5.7], [5.3, 8.1], [7.8, 8.1], [0.7, 6.4], [3.0, 6.4]];
const AT = [0.4, 1.55]; // City's point, from a tower's top corner (sites.js)
const FOOT = 1.8;
const HUES = [270, 150, 320, 95, 230, 35, 190, 0];

const settings = { out: 'stay', drop: 'ground', sign: 'menu' };
const list = []; // groups, as the page sees them: { id, name, hue, members: [key] }
const areas = new Map(); // id -> { id, slot, sites: { key: { at: [x, y] } } }  at is the corner, from the block
const log = [];
let seeded = false;
let placed = false;

const spotKey = ([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`;
const spotOf = (n) => (n < SPOTS.length ? SPOTS[n] : [10.6 + 2.5 * Math.floor((n - SPOTS.length) / 4), 0.7 + 2.5 * ((n - SPOTS.length) % 4)]);
const nameOf = (id) => list.find((g) => g.id === id)?.name || 'the area';
const hueOf = (id) => list.find((g) => g.id === id)?.hue ?? 270;
const areaOfKey = (key) => {
  const g = list.find((x) => x.members.includes(key));
  return g ? areas.get(g.id) || null : null;
};
const plotOf = (area) => {
  const [ci, cj] = SLOTS[area.slot] || [0, 0];
  const cell = cellOf();
  return { ox: ci * cell - 4, oy: cj * cell - 4 };
};
const overBlock = (plot, at) => at[0] >= plot.ox - 0.3 && at[0] < plot.ox + PLOT + 0.3 && at[1] >= plot.oy - 0.3 && at[1] < plot.oy + PLOT + 0.3;
const areaUnder = (at) => {
  for (const a of areas.values()) if (overBlock(plotOf(a), at)) return a;
  return null;
};

function note(text) {
  log.unshift(text);
  if (log.length > 8) log.pop();
  renderBar();
}

function say(text, bad = false, undo = null) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = text;
  if (undo) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast-undo';
    b.textContent = 'Undo';
    b.addEventListener('click', () => { t.hidden = true; undo(); }, { once: true });
    t.append(' ', b);
  }
  t.classList.toggle('bad', !!bad);
  t.hidden = false;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => { t.hidden = true; }, bad || undo ? 9000 : 4500);
  note(text);
}

function view() {
  return list.map((g) => ({ id: g.id, name: g.name, hue: g.hue, members: [...g.members] }));
}
function pushGroups() {
  onGroups(view());
}

function nextSlot() {
  const used = new Set([...(world.plots?.values() || [])].map((p) => p.slot));
  for (const a of areas.values()) used.add(a.slot);
  for (let s = 0; s < SLOTS.length; s++) if (!used.has(s)) return s;
  return null;
}

/** Everyone in the group who is on the map gets an explicit place, the n-th free spot in start order. */
function materialize(area) {
  const g = list.find((x) => x.id === area.id);
  if (!g) return;
  for (const k of Object.keys(area.sites)) if (!g.members.includes(k)) delete area.sites[k];
  const onMap = [...world.ents.values()].filter((e) => e.gone == null && e.a?.key && g.members.includes(e.a.key));
  onMap.sort((a, b) => (a.a.startedAt || 0) - (b.a.startedAt || 0) || String(a.a.key).localeCompare(b.a.key));
  const used = new Set(Object.values(area.sites).map((s) => spotKey(s.at)));
  let n = 0;
  for (const e of onMap) {
    if (area.sites[e.a.key]) continue;
    let spot = spotOf(n++);
    while (used.has(spotKey(spot)) && n < 48) spot = spotOf(n++);
    used.add(spotKey(spot));
    area.sites[e.a.key] = { at: spot };
  }
}

function placeAll() {
  if (placed) return;
  placed = true;
  try {
    for (const area of areas.values()) {
      materialize(area);
      const { ox, oy } = plotOf(area);
      const g = list.find((x) => x.id === area.id);
      if (!g) continue;
      for (const e of world.ents.values()) {
        const site = e.a?.key && area.sites[e.a.key];
        if (!site || !g.members.includes(e.a.key) || e.gone != null) continue;
        e.gx = ox + site.at[0] + AT[0];
        e.gy = oy + site.at[1] + AT[1];
      }
    }
  } finally {
    placed = false;
  }
}

function layout() {
  world.layout({ refit: false });
  world.wake();
}

function frameArea(id) {
  const ids = world.idsOfGroup(id);
  if (ids.length) {
    world.focusOnMany(ids);
    return;
  }
  const area = areas.get(id);
  if (!area) return;
  const { ox, oy } = plotOf(area);
  const [wx, wy] = iso(ox + 5, oy + 5);
  world.goal = world.goalFor(wx, wy, Math.max(world.cam.z, 0.9));
  world.wake();
}

function giveArea(id) {
  if (areas.has(id)) return say(`${nameOf(id)} already has an area`);
  const slot = nextSlot();
  if (slot == null) return say('No free cell for an area', true);
  const snap = null;
  areas.set(id, { id, slot, sites: {} });
  layout();
  frameArea(id);
  say(`${nameOf(id)} has an area`, false, () => giveUp(id, { quiet: true, was: snap }));
}

function giveUp(id, { quiet = false, was = null } = {}) {
  const area = areas.get(id);
  if (!area) return;
  const saved = { slot: area.slot, sites: structuredClone(area.sites) };
  areas.delete(id);
  layout();
  if (!quiet) say(`${nameOf(id)} gave up its area: its chats went home`, false, () => {
    areas.set(id, { id, slot: saved.slot, sites: saved.sites });
    layout();
    frameArea(id);
  });
  void was;
}

function startMove(id) {
  const area = areas.get(id);
  if (!area) return say(`${nameOf(id)} has no area`, true);
  world.placing = { area: id, key: `area:${id}`, n: 0, res: null };
  world.cv.dataset.cursor = 'place';
  world.wake();
  say(`Click a free cell to move ${nameOf(id)} · Esc or right-click to leave it`);
}

function slotFor(at, areaId) {
  const r = world.slotAt(at, `__area_${areaId}`);
  if (!r.ok) return r;
  const other = [...areas.values()].find((a) => a.slot === r.slot && a.id !== areaId);
  if (other) return { ...r, ok: false, why: `${nameOf(other.id)} is there` };
  return r;
}

function nearestFree(area, at, skip, also = null) {
  const { ox, oy } = plotOf(area);
  const taken = new Set(also || []);
  for (const [k, site] of Object.entries(area.sites)) if (!skip.has(k)) taken.add(spotKey(site.at));
  let best = null;
  let bd = Infinity;
  for (const spot of SPOTS) {
    if (taken.has(spotKey(spot))) continue;
    const d = Math.hypot(ox + spot[0] + FOOT / 2 - at[0], oy + spot[1] + FOOT / 2 - at[1]);
    if (d < bd) { bd = d; best = spot; }
  }
  if (!best || bd > FOOT + 0.6) return null;
  return best;
}

function considerArea(L) {
  const lead = world.ents.get(L.id);
  const key = lead?.a?.key;
  if (!key) return false;
  const at = L.at;
  const over = areaUnder(at);
  const home = areaOfKey(key);
  const onBuilding = L.target && world.ents.get(L.target);

  const mark = (extra) => {
    Object.assign(L, { target: null, label: '', rule: null, ok: false, home: false, why: null, res: {}, areaHandled: true, ...extra });
  };

  // Every standing member lifted together: the drag moves the area itself to a free cell, keeping their places.
  if (L.areaWhole) {
    const area = areas.get(L.areaWhole);
    if (!area) { L.areaWhole = null; L.areaGhost = null; return false; }
    const r = slotFor(at, area.id);
    const here = r.ok && r.slot === area.slot;
    L.areaGhost = r;
    mark({ ok: r.ok && !here, home: here, why: r.ok ? null : r.why, areaSlot: r.slot });
    return true;
  }
  L.areaGhost = null;
  if (onBuilding) return false; // the existing drop: join that chat's group, or make one

  if (over && (!home || home.id !== over.id)) {
    if (settings.drop === 'building') {
      mark({ why: `Drop it on one of ${nameOf(over.id)}` });
      return true;
    }
    const skip = new Set(L.ids.map((id) => world.ents.get(id)?.a?.key).filter(Boolean));
    const { ox, oy } = plotOf(over);
    const res = {};
    const used = new Set();
    for (const id of L.ids) {
      const e = world.ents.get(id);
      const spot = nearestFree(over, [at[0] + ((e?.gx || 0) - (lead.gx || 0)), at[1] + ((e?.gy || 0) - (lead.gy || 0))], skip, used) || spotOf(Object.keys(over.sites).length + used.size);
      used.add(spotKey(spot));
      res[id] = { spot: [ox + spot[0], oy + spot[1]], foot: FOOT, ok: true, at: spot };
    }
    mark({
      target: `area:${over.id}`,
      label: L.ids.length === 1 ? `Joins ${nameOf(over.id)}` : `${L.ids.length} join ${nameOf(over.id)}`,
      rule: { group: { color: `hsl(${hueOf(over.id)} 65% 52%)` } },
      ok: true,
      res,
    });
    return true;
  }

  if (home && over?.id === home.id) {
    const skip = new Set(L.ids.map((id) => world.ents.get(id)?.a?.key).filter(Boolean));
    const res = {};
    let ok = true;
    let why = null;
    const used = new Set();
    for (const id of L.ids) {
      const e = world.ents.get(id);
      const spot = nearestFree(home, [at[0] + ((e?.gx || 0) - (lead.gx || 0)), at[1] + ((e?.gy || 0) - (lead.gy || 0))], skip);
      if (!spot || used.has(spotKey(spot))) { ok = false; why = spot ? 'They would stand on each other' : "Can't put it there"; }
      used.add(spot ? spotKey(spot) : '');
      const { ox, oy } = plotOf(home);
      res[id] = spot ? { spot: [ox + spot[0], oy + spot[1]], foot: FOOT, ok: !!spot, at: spot } : { ok: false };
    }
    const here = ok && L.ids.every((id) => {
      const e = world.ents.get(id);
      const site = home.sites[e?.a?.key];
      const r = res[id];
      return site && r?.at && spotKey(site.at) === spotKey(r.at);
    });
    mark({ ok: ok && !here, home: here, why: here ? null : why, res, areaMove: home.id });
    return true;
  }

  if (home && !over) {
    if (settings.out === 'stay') {
      mark({ why: `It stays in ${nameOf(home.id)}` });
      return true;
    }
    mark({
      target: 'leave',
      label: L.ids.length === 1 ? `Leaves ${nameOf(home.id)}` : `${L.ids.length} leave ${nameOf(home.id)}`,
      rule: { group: { color: `hsl(${hueOf(home.id)} 65% 52%)` } },
      ok: true,
      areaLeave: home.id,
    });
    return true;
  }
  return false;
}

function keysOf(ids) {
  return ids.map((id) => world.ents.get(id)?.a?.key).filter(Boolean);
}

function finishAreaDrop(L) {
  const ids = [...L.ids];
  const keys = keysOf(ids);
  world.endLift();
  if (L.areaWhole) {
    if (!L.ok) return; // (red, or dropped on its own cell: it goes back silently)
    const area = areas.get(L.areaWhole);
    if (!area) return;
    const before = area.slot;
    area.slot = L.areaSlot;
    layout();
    frameArea(area.id);
    say(`${nameOf(area.id)} moved`, false, () => {
      area.slot = before;
      layout();
      frameArea(area.id);
    });
    return;
  }
  if (String(L.target || '').startsWith('area:')) {
    const gid = L.target.slice(5);
    const g = list.find((x) => x.id === gid);
    if (!g) return;
    const was = new Map(keys.map((k) => [k, list.find((x) => x.members.includes(k))?.id || '']));
    const area = areas.get(gid);
    if (area) {
      for (const id of ids) {
        const e = world.ents.get(id);
        const r = L.res[id];
        if (e?.a?.key && r?.at) area.sites[e.a.key] = { at: r.at };
      }
    }
    for (const other of list) other.members = other.members.filter((k) => !keys.includes(k));
    for (const k of keys) if (!g.members.includes(k)) g.members.push(k);
    pushGroups();
    layout();
    const said = keys.length === 1 ? `${titleOf(keys[0])} joined ${g.name}` : `${keys.length} chats joined ${g.name}`;
    say(said, false, () => restoreGroups(was));
    return;
  }
  if (L.areaLeave) {
    const g = list.find((x) => x.id === L.areaLeave);
    const was = new Map(keys.map((k) => [k, L.areaLeave]));
    if (g) g.members = g.members.filter((k) => !keys.includes(k));
    pushGroups();
    layout();
    say(keys.length === 1 ? `${titleOf(keys[0])} went home` : `${keys.length} chats went home`, false, () => restoreGroups(was));
    return;
  }
  if (L.areaMove && L.ok) {
    const area = areas.get(L.areaMove);
    if (!area) return;
    const before = structuredClone(area.sites);
    for (const id of ids) {
      const e = world.ents.get(id);
      const r = L.res[id];
      if (!e?.a?.key || !r?.at) continue;
      area.sites[e.a.key] = { at: r.at };
    }
    layout();
    say(`Moved in ${nameOf(area.id)}`, false, () => { area.sites = before; layout(); });
  }
}

function titleOf(key) {
  const e = [...world.ents.values()].find((x) => x.a?.key === key);
  return e?.a?.title || e?.a?.name || key;
}

function restoreGroups(was) {
  for (const g of list) g.members = g.members.filter((k) => !was.has(k));
  for (const [k, gid] of was) {
    const g = list.find((x) => x.id === gid);
    if (g && !g.members.includes(k)) g.members.push(k);
  }
  pushGroups();
  layout();
}

function chatOf(id) {
  const all = [...(store.agents || []), ...(store.sleepers || []), ...(store.rested || [])];
  return all.find((a) => a.id === id || a.key === id) || null;
}

function handleGroups(body) {
  const chats = (Array.isArray(body.ids) ? body.ids : []).map(chatOf).filter((a) => a?.key);
  const gid = String(body.group || '');
  let made = null;
  if (body.action === 'create') {
    if (!chats.length) return { ok: false, error: 'Pick out the chats to group first' };
    const used = new Set(list.map((g) => g.hue));
    const hue = HUES.find((h) => !used.has(h)) ?? HUES[list.length % HUES.length];
    const g = { id: Math.random().toString(16).slice(2, 10), name: `Group ${list.length + 1}`, hue, members: [] };
    list.push(g);
    for (const a of chats) {
      for (const other of list) other.members = other.members.filter((k) => k !== a.key);
      g.members.push(a.key);
    }
    made = g.id;
  } else if (body.action === 'add') {
    const g = list.find((x) => x.id === gid);
    if (!g) return { ok: false, error: 'That group is gone' };
    for (const a of chats) {
      for (const other of list) other.members = other.members.filter((k) => k !== a.key);
      if (!g.members.includes(a.key)) g.members.push(a.key);
    }
  } else if (body.action === 'take') {
    const keys = chats.map((a) => a.key);
    for (const g of list) g.members = g.members.filter((k) => !keys.includes(k));
  } else if (body.action === 'rename') {
    const g = list.find((x) => x.id === gid);
    if (!g) return { ok: false, error: 'That group is gone' };
    const n = String(body.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (n) g.name = n;
  } else if (body.action === 'break') {
    const i = list.findIndex((x) => x.id === gid);
    if (i < 0) return { ok: false, error: 'That group is gone' };
    list.splice(i, 1);
    areas.delete(gid);
  } else return { ok: false, error: 'Unknown action' };
  queueMicrotask(() => layout());
  return { ok: true, group: made, groups: view() };
}

function onSignClick(id, sx, sy) {
  if (settings.sign === 'frame') return frameArea(id);
  if (settings.sign === 'move') return startMove(id);
  openForGroup(id, sx, sy);
}

function paintGround(ctx) {
  for (const area of areas.values()) {
    const { ox, oy } = plotOf(area);
    const hue = hueOf(area.id);
    ctx.save();
    ctx.beginPath();
    [iso(ox, oy), iso(ox + PLOT, oy), iso(ox + PLOT, oy + PLOT), iso(ox, oy + PLOT)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.fillStyle = 'rgba(214, 206, 188, 0.92)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `hsl(${hue} 45% 38%)`;
    ctx.stroke();
    ctx.restore();
  }
}

function paintMarks(ctx) {
  const hits = [];
  for (const area of areas.values()) {
    const { ox, oy } = plotOf(area);
    const hue = hueOf(area.id);
    const name = nameOf(area.id);
    // centrepiece: a pole and a pennant on the hall's squares, in the group's hue
    const [cx, cy] = [ox + 2, oy + 2];
    ctx.save();
    ctx.strokeStyle = '#5d6470';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...iso(cx, cy, 0));
    ctx.lineTo(...iso(cx, cy, 26));
    ctx.stroke();
    ctx.fillStyle = `hsl(${hue} 70% 48%)`;
    ctx.beginPath();
    const [px, py] = iso(cx, cy, 26);
    const [qx, qy] = iso(cx + 1.4, cy, 20);
    const [rx, ry] = iso(cx, cy, 16);
    ctx.moveTo(px, py);
    ctx.lineTo(qx, qy);
    ctx.lineTo(rx, ry);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const [hx, hy] = iso(cx, cy, 13);
    hits.push({ areaId: area.id, x0: hx - 18, y0: hy - 22, x1: hx + 28, y1: hy + 16 });

    // the sign, in the lot sign's place: the group's name, and how many stand here
    const n = Object.keys(area.sites).length;
    const label = name.length > 22 ? `${name.slice(0, 21)}…` : name;
    const time = ` · ${n}`;
    const [sx, sy] = iso(ox + 2.6, oy + 4.75);
    ctx.save();
    ctx.font = `700 12px ${SANS}`;
    const lw = ctx.measureText(label).width;
    ctx.font = `600 11px ${SANS}`;
    const tw = ctx.measureText(time).width;
    const w = Math.max(60, Math.min(280, lw + tw + 22));
    ctx.fillStyle = '#1f5a45';
    ctx.fillRect(sx - w / 2, sy - 43, w, 21);
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - w / 2 + 2, sy - 41, w - 4, 17);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 12px ${SANS}`;
    ctx.fillStyle = '#f4f1ea';
    ctx.fillText(label, sx - (lw + tw) / 2, sy - 32);
    ctx.font = `600 11px ${SANS}`;
    ctx.fillStyle = '#ffe08a';
    ctx.fillText(time, sx - (lw + tw) / 2 + lw, sy - 32);
    ctx.restore();
    hits.push({ areaId: area.id, x0: sx - w / 2, y0: sy - 43, x1: sx + w / 2, y1: sy - 22 });
  }
  if (hits.length) world.hits.unshift(...hits);

  const pl = world.placing;
  const L = world.lift;
  const ghost = pl?.area ? pl.res : L?.areaWhole && !L.home ? L.areaGhost : null;
  if (ghost?.ox != null) {
    const { ox, oy, ok } = ghost;
    ctx.save();
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    ctx.strokeStyle = ok ? 'rgba(110,230,120,0.95)' : 'rgba(240,90,80,0.95)';
    ctx.fillStyle = ok ? 'rgba(110,230,120,0.12)' : 'rgba(240,90,80,0.12)';
    ctx.beginPath();
    [iso(ox, oy), iso(ox + PLOT, oy), iso(ox + PLOT, oy + PLOT), iso(ox, oy + PLOT)].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function install() {
  if (world.__areaProto) return;
  world.__areaProto = true;

  const origFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    if (String(url).includes('/api/groups') && opts?.method === 'POST') {
      let body = {};
      try { body = JSON.parse(opts.body || '{}'); } catch { /* empty */ }
      const result = handleGroups(body);
      return new Response(JSON.stringify(result), {
        status: result.ok ? 200 : 400,
        headers: { 'content-type': 'application/json' },
      });
    }
    return origFetch(url, opts);
  };

  const origLayout = world.layout.bind(world);
  world.layout = function (opts) {
    const r = origLayout(opts);
    placeAll();
    return r;
  };
  const origDraw = world.draw.bind(world);
  world.draw = function () {
    this.lastSig = ''; // the area's ground has to be redrawn with the backdrop, under the buildings
    const t = theme;
    const prev = t.drawOnGround;
    t.drawOnGround = (g, bounds, visible) => {
      prev?.call(t, g, bounds, visible);
      paintGround(g);
    };
    try { origDraw(); }
    finally { t.drawOnGround = prev; }
    paintMarks(this.ctx);
  };
  const origLiftTo = world.liftTo.bind(world);
  world.liftTo = function (sx, sy) {
    origLiftTo(sx, sy);
    const L = this.lift;
    if (!L) return;
    L.areaHandled = considerArea(L);
  };
  const origDrop = world.dropLift.bind(world);
  world.dropLift = function (sx, sy) {
    this.liftTo(sx, sy);
    const L = this.lift;
    if (L?.areaHandled) return finishAreaDrop(L);
    return origDrop(sx, sy);
  };
  const origBegin = world.beginLift.bind(world);
  world.beginLift = function (id, sx, sy) {
    origBegin(id, sx, sy);
    const L = this.lift;
    if (!L) return;
    const lead = this.ents.get(id);
    const area = areaOfKey(lead?.a?.key);
    if (!area) return;
    const inSel = this.selected === id || !!this.group?.has(id);
    const before = L.ids.length;
    if (inSel) {
      const extra = [...(this.group || []), this.selected].filter((x) => {
        if (x == null || L.ids.includes(x)) return false;
        const e = this.ents.get(x);
        return e && areaOfKey(e.a?.key)?.id === area.id && this.liftable(x);
      });
      for (const x of extra) {
        L.ids.push(x);
        L.foot[x] = theme.agentFootprint?.(this.ents.get(x)) || null;
      }
    }
    // Grabbing every standing member of an area at once moves the area itself; grabbing some of them rearranges them.
    const g = list.find((x) => x.id === area.id);
    const standing = [...this.ents.values()]
      .filter((e) => e.gone == null && e.gx != null && e.a?.key && g?.members.includes(e.a.key) && this.liftable(e.id))
      .map((e) => e.id);
    const onlyArea = L.ids.every((x) => areaOfKey(this.ents.get(x)?.a?.key)?.id === area.id);
    L.areaWhole = standing.length && onlyArea && standing.every((x) => L.ids.includes(x)) ? area.id : null;
    if (L.ids.length !== before) this.liftTo(sx, sy);
  };
  const origClick = world.click.bind(world);
  world.click = function (sx, sy, shift) {
    const h = this.hitAt(sx, sy);
    if (h?.areaId && !this.placing) return onSignClick(h.areaId, sx, sy);
    return origClick(sx, sy, shift);
  };
  const origMenu = world.menuAt.bind(world);
  world.menuAt = function (sx, sy) {
    const h = this.hitAt(sx, sy);
    if (h?.areaId) return openForGroup(h.areaId, sx, sy);
    return origMenu(sx, sy);
  };
  const origAim = world.aim.bind(world);
  world.aim = function (sx, sy) {
    if (this.placing?.area) {
      this.placing.res = slotFor(this.screenToGrid(sx, sy), this.placing.area);
      this.wake();
      return;
    }
    return origAim(sx, sy);
  };
  const origPlace = world.place.bind(world);
  world.place = function (sx, sy, shift) {
    if (this.placing?.area) {
      const id = this.placing.area;
      const r = this.placing.res;
      if (!r?.ok) return this.hooks.onPlaceFail?.(r?.why || "Can't put it there");
      const area = areas.get(id);
      if (area) area.slot = r.slot;
      this.cancelPlacing();
      layout();
      frameArea(id);
      say(`${nameOf(id)} moved`);
      return;
    }
    return origPlace(sx, sy, shift);
  };

  globalThis.__areaProto = {
    groupItems(g) {
      if (!areas.has(g.id)) return [{ id: 'aGive', label: 'Give it an area', part: 'keep' }];
      return [
        { id: 'aMove', label: 'Move the area', part: 'keep' },
        { id: 'aGiveUp', label: 'Give up its area', part: 'keep' },
      ];
    },
    onMenu(id, g) {
      if (id === 'aGive') giveArea(g.id);
      else if (id === 'aMove') startMove(g.id);
      else if (id === 'aGiveUp') giveUp(g.id);
      else return false;
      return true;
    },
  };
}

function seed() {
  if (seeded || !store.agents?.length) return;
  seeded = true;
  const key = (harness, project, n) => `${harness}:${project}-${n}`;
  const billing = { id: 'bill', name: 'Billing', hue: 270, members: [key('claude', 'alpha', 1), key('claude', 'alpha', 2)] };
  const auth = { id: 'auth', name: 'Auth', hue: 150, members: [key('claude', 'beta', 1), key('claude', 'gamma', 1)] };
  list.push(billing, auth);
  areas.set(auth.id, { id: auth.id, slot: nextSlot() ?? 4, sites: {} });
  pushGroups();
  layout();
  frameArea(auth.id);
  note('Auth already has an area (beta and gamma). Billing does not: right-click its header, Give it an area. Select every member of an area and lift one to move the whole area.');
  renderBar();
}

function renderBar() {
  const root = document.getElementById('area-proto');
  if (!root) return;
  const sel = (name, options) => `<label>${options.label} <select data-set="${name}">${options.items.map(([v, t]) => `<option value="${v}"${settings[name] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const groups = list.map((g) => {
    const area = areas.get(g.id);
    const where = area ? `cell ${area.slot}` : 'no area';
    const who = g.members.map((k) => titleOf(k)).join(', ') || 'empty';
    return `<div><b>${g.name}</b> · ${where} · ${who}</div>`;
  }).join('');
  root.innerHTML = `
    <div class="ap-q">Prototype · what does it feel like to make an area and fill it? <span>Hold a building still to lift it. Drawing is a stand-in. Nothing is kept.</span></div>
    <div class="ap-row">
      ${sel('out', { label: 'Drag out', items: [['stay', 'Stays in the area'], ['leave', 'Leaves the group, goes home']] })}
      ${sel('drop', { label: 'Drop on the ground', items: [['ground', 'Joins the group'], ['building', 'Only onto a building']] })}
      ${sel('sign', { label: 'Click the sign', items: [['menu', 'Opens the menu'], ['frame', 'Frames them'], ['move', 'Starts the move']] })}
      <button type="button" data-act="billing">Give Billing an area</button>
      <button type="button" data-act="reset">Start over</button>
    </div>
    <div class="ap-state">${groups || '<div>Waiting for the map…</div>'}${log[0] ? `<div class="ap-log">${log.map((l) => esc(l)).join('<br>')}</div>` : ''}</div>`;
  root.querySelectorAll('select').forEach((el) => el.addEventListener('change', () => {
    settings[el.dataset.set] = el.value;
    note(`${el.closest('label').childNodes[0].textContent.trim()}: ${el.selectedOptions[0].textContent}`);
  }));
  root.querySelector('[data-act="billing"]')?.addEventListener('click', () => giveArea('bill'));
  root.querySelector('[data-act="reset"]')?.addEventListener('click', () => { location.reload(); });
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function mount() {
  const style = document.createElement('style');
  style.textContent = `
    #area-proto { position: fixed; z-index: 80; left: 50%; bottom: 14px; transform: translateX(-50%);
      width: min(920px, calc(100% - 24px)); background: #14181e; color: #f4f1ea; border: 1px solid #f4f1ea;
      border-radius: 12px; box-shadow: 0 8px 28px rgba(0,0,0,.35); font: 13px/1.35 ${SANS}; padding: 8px 12px 10px; }
    #area-proto .ap-q { font-weight: 650; margin-bottom: 6px; }
    #area-proto .ap-q span { font-weight: 450; color: #c5bfb2; }
    #area-proto .ap-row { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }
    #area-proto label { display: flex; gap: 6px; align-items: center; color: #c5bfb2; }
    #area-proto select, #area-proto button { font: inherit; color: #14181e; background: #f4f1ea; border: 0; border-radius: 6px; padding: 3px 8px; }
    #area-proto button { cursor: pointer; }
    #area-proto .ap-state { margin-top: 6px; color: #d9d3c7; }
    #area-proto .ap-log { margin-top: 4px; color: #ffe08a; }
  `;
  document.head.append(style);
  const toast = document.getElementById('toast');
  if (toast) { toast.style.bottom = '132px'; toast.style.zIndex = '81'; }
  const root = document.createElement('div');
  root.id = 'area-proto';
  document.body.append(root);
  renderBar();
}

install();
mount();
const wait = setInterval(() => {
  if (!store.agents?.length || (world.plots?.size || 0) < 4) return;
  clearInterval(wait);
  seed();
}, 200);
