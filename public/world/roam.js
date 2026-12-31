// The roam capability (#180, the free-movement prototype): position and velocity as a generic flow capability a
// sheet drives. The sheet's `roam` config (theme.roam) says how its motes move; the flow owns the rest: each ent's
// drawn position — e.pos, which the world already reads for feet, depth, hit boxes, box selection, pings and the
// minimap — so hit-testing, rings, flags and names follow the drawn mote wherever it roams. The anchor survives as
// identity and as the far-view condense target: zoomed out, the anchor's pull wins and the mote settles into its
// anchor's drift (#176's "structure reasserts at distance", kept). State lives in the physics: busy swirls, waiting
// orbits, error scatters, idle settles, a group coheres — and, near enough to each other, a flock answers to
// its neighbourhood: cohesion, separation, alignment.
// (World's methods, as world/'s other parts: world.js puts them on World.prototype.)
import { clamp, hash, iso, TW, TH } from '../draw.js';
import { theme, BUSY, cellOf, PLOT } from '../world.js';
import { dropRule, dropWords } from './lift.js';

const TAU = Math.PI * 2;
const EPS = 0.02; // below this a mote counts as still
const TRAIL_MS = 110; // the pointer's last stretch, kept for the fling's velocity
const WAKE_MS = 250; // how long the frame stays smooth past the last mote in motion

// where each mote was put: kept on the server (lib/towns.js motes: session key -> lot or Area key), so every page and
// box sees the same; the first build kept it in this browser only, under this key — handed up once, then let go
const LOCAL_KEY = 'malkuth.matter.zones';
const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || {}; } catch { return {}; } };

const smooth = (k) => k * k * (3 - 2 * k); // (the condense, eased: no snap as the zoom crosses)

// screenToWorld answers in the camera's iso space; e.pos and the physics live in map (grid) space — this is
// draw.js's iso inverted, so a held mote rides under the pointer instead of flying off by a second projection.
const uniso = (ix, iy) => [ix / TW + iy / TH, iy / TH - ix / TW];

/** What a state does to the mote, by pose — the sheet's roam.states, keyed by these. */
const poseOf = (vs) => (vs === 'error' ? 'error' : vs === 'blocked' ? 'wait' : BUSY.has(vs) ? 'busy' : vs === 'asleep' || vs === 'rested' ? 'rest' : 'idle');

const roam = {
  /** Whether agent id's mote roams: a theme with roam on, the chat's (a session, running), standing, not done with. */
  roamable(id) {
    const e = this.ents.get(id);
    return !!(theme.roam && e && e.gone == null && e.gx != null && e.a?.key && !e.a.rested);
  },

  /** A mote's roam state, at its anchor: fresh for a new ent (and a new session's), kept across frames. */
  roamOf(e) {
    let [x, y] = [e.gx + 0.5, e.gy + 0.5];
    // one dragged into another zone (Zoned): it comes back there, not at its cell (a reload, a new page), a step off its centre
    if (theme.roam?.contain === 'zone' && e.a?.key && this.roamKept?.[e.a.key]) {
      const z = this.roamZones().byKey.get(this.roamKept[e.a.key]);
      if (z) {
        const ang = ((hash(e.id) % 360) * Math.PI) / 180;
        [x, y] = [(z.x0 + z.x1) / 2 + Math.cos(ang) * 1.5, (z.y0 + z.y1) / 2 + Math.sin(ang) * 1.5];
      }
    }
    return { x, y, vx: 0, vy: 0, ax: 0, ay: 0, vs: null, sign: hash(e.id) % 2 ? 1 : -1 };
  },

  /** The zones on the map, as ground: every lot's and every Area's, each the cells it covers (its own, and any
   * its motes' anchors stand on), as a rectangle of map squares inset from the streets. { byKey, cells }. */
  roamZones() {
    const cell = cellOf();
    const cellKey = (x, y) => `${Math.floor((x + 4) / cell)},${Math.floor((y + 4) / cell)}`;
    const byKey = new Map();
    const cells = new Map();
    const add = (key, name, x, y) => {
      const ck = cellKey(x, y);
      if (cells.has(ck) && cells.get(ck) !== key) return; // (a cell is one zone's: the first to claim it)
      cells.set(ck, key);
      const [cx, cy] = ck.split(',').map(Number);
      const z = byKey.get(key) || { key, name, cx0: cx, cy0: cy, cx1: cx, cy1: cy };
      z.cx0 = Math.min(z.cx0, cx); z.cy0 = Math.min(z.cy0, cy); z.cx1 = Math.max(z.cx1, cx); z.cy1 = Math.max(z.cy1, cy);
      byKey.set(key, z);
    };
    for (const a of this.areas?.values?.() || []) if (a.ox != null) add(a.key, a.name, a.ox + 1, a.oy + 1);
    for (const p of this.plots?.values?.() || []) if (p.ox != null) add(p.key, p.name, p.ox + 1, p.oy + 1);
    for (const e of this.ents.values()) {
      const k = e.areaKey ?? e.plotKey;
      if (e.gx != null && e.gone == null && byKey.has(k)) add(k, byKey.get(k).name, e.gx, e.gy);
    }
    for (const z of byKey.values()) { // (the ground: the cells' plots, half a square in from their edge)
      z.x0 = z.cx0 * cell - 4 + 0.5;
      z.y0 = z.cy0 * cell - 4 + 0.5;
      z.x1 = z.cx1 * cell - 4 + PLOT - 0.5;
      z.y1 = z.cy1 * cell - 4 + PLOT - 0.5;
    }
    return { byKey, cells, at: (x, y) => cells.get(cellKey(x, y)) ?? null };
  },

  /** The zone mote e answers to: the one it was dragged into (while it's on the map), else its group's Area, else its lot. */
  roamZoneOf(e, zones) {
    const kept = e.a?.key ? this.roamKept?.[e.a.key] : null;
    if (kept && (!zones || zones.byKey.has(kept))) return kept;
    return e.areaKey ?? e.plotKey ?? null;
  },

  /** Where each chat's mote was put, as the server keeps it (app/town.js, on every towns message). The first time,
   * any this browser kept on its own (the first build's) and the server hasn't are handed up, and let go here. */
  setMotes(map) {
    this.roamKept = { ...(map || {}) };
    if (this.roamHanded) return;
    this.roamHanded = true;
    const local = loadLocal();
    const up = Object.fromEntries(Object.entries(local).filter(([k, v]) => typeof v === 'string' && !(k in this.roamKept)));
    if (Object.keys(up).length) {
      Object.assign(this.roamKept, up);
      this.hooks.onMotes?.(up);
    }
    try { localStorage.removeItem(LOCAL_KEY); } catch { /* private mode */ }
  },

  /** Motes ids put into lot or Area key (named name, for the toast): kept on the server, with an Undo. Into their own
   * lot or Area: the kept place let go. */
  roamSetZone(ids, key, name) {
    const kept = (this.roamKept ??= {});
    const changes = {};
    const was = {};
    for (const id of ids) {
      const e = this.ents.get(id);
      if (!e?.a?.key) continue;
      was[e.a.key] = kept[e.a.key] ?? null;
      changes[e.a.key] = key === (e.areaKey ?? e.plotKey) ? null : key;
    }
    const apply = (m) => { // (on the map as it is then: a towns message since may have put a new one in its place)
      const now = (this.roamKept ??= {});
      for (const [k, v] of Object.entries(m)) { if (v == null) delete now[k]; else now[k] = v; }
    };
    if (!Object.keys(changes).length) return;
    apply(changes);
    const n = Object.keys(changes).length;
    this.hooks.onMotes?.(changes, () => { apply(was); this.hooks.onMotes?.(was); this.wake(); }, `${n > 1 ? `${n} moved` : 'Moved'} into ${name || 'that lot'}`);
  },

  /** A press on a mote that roams (input.js): the grab's candidate, with the rest of the selection if it's in one.
   * True when this one is to be grabbed. */
  roamPress(id) {
    if (this.roamHold && !this.roamHold.active) this.roamHold = null; // (a press that never grabbed, left over: let go)
    if (!this.roamable(id) || this.placing || this.lift || this.roamHold) return false;
    const inSel = this.selected === id || !!this.group?.has(id);
    const mates = inSel ? [...(this.group || []), this.selected].filter((x) => x != null && x !== id && this.roamable(x)) : [];
    this.roamHold = { id, ids: [id, ...mates], sx: 0, sy: 0, active: false, trail: [], target: null, rule: null };
    return true;
  },

  /** The press became a drag (past the threshold): the mote — and the selection with it, keeping its arrangement —
   * leaves its anchor for the pointer. */
  roamActivate() {
    const H = this.roamHold;
    if (!H || H.active) return;
    const lead = this.ents.get(H.id);
    if (!lead) return;
    const lr = lead.roam || (lead.roam = this.roamOf(lead));
    H.offs = H.ids.map((x) => {
      const e = this.ents.get(x);
      const r = e?.roam || (e && (e.roam = this.roamOf(e)));
      return r ? [r.x - lr.x, r.y - lr.y] : null;
    });
    H.active = true;
    this.holdEnd();
    this.box = null;
    this.cv.dataset.cursor = 'grabbing';
    this.hovered = H.id; // (its ring and its name ride with it)
    this.wake();
  },

  /** The held set rides under the pointer (the arrangement kept); its last stretch is kept, for the fling. */
  roamDrag(sx, sy) {
    const H = this.roamHold;
    if (!H?.active) return;
    const lead = this.ents.get(H.id);
    if (!lead || lead.gone != null) return this.roamCancel(); // (its chat went while it was held)
    const [ix, iy] = this.screenToWorld(sx, sy);
    const [wx, wy] = uniso(ix, iy);
    const lr = lead.roam;
    Object.assign(lr, { x: wx, y: wy, vx: 0, vy: 0 });
    this.put(lead, wx, wy);
    H.ids.slice(1).forEach((x, i) => {
      const e = this.ents.get(x);
      const off = H.offs?.[i + 1];
      if (!e || e.gone != null || !off) return;
      const r = e.roam || (e.roam = this.roamOf(e));
      Object.assign(r, { x: wx + off[0], y: wy + off[1], vx: 0, vy: 0 });
      this.put(e, r.x, r.y);
    });
    Object.assign(H, { sx, sy, wx, wy });
    const now = performance.now();
    H.trail.push({ t: now, x: wx, y: wy });
    while (H.trail.length > 2 && now - H.trail[0].t > TRAIL_MS) H.trail.shift();
    // over another chat's mote: the drop groups them, as the building drag's does (§8.1)
    const h = this.hitAt(sx, sy);
    const t = h?.id && !H.ids.includes(h.id) ? this.ents.get(h.id) : null;
    H.target = t && t.gone == null && t.gx != null && t.a?.key && !t.a.rested ? t.id : null;
    H.rule = H.target ? dropRule(H.ids.map((x) => this.groupOfEnt(this.ents.get(x))), this.groupOfEnt(t)) : null;
    // over a zone's ground (Motion: Zoned): the drop puts the set in that zone
    if (!H.target && theme.roam?.contain === 'zone') {
      H.zones ??= this.roamZones();
      const zk = H.zones.at(wx, wy);
      H.zone = zk && zk !== this.roamZoneOf(lead, H.zones) ? H.zones.byKey.get(zk) : null;
    } else H.zone = null;
    this.wake();
  },

  /** Let go: over another chat's mote, the set groups with it (the app's dropOnto: a toast and an Undo with it);
   * anywhere else, the set is flung with the pointer's last velocity, and the physics takes it from there. */
  roamRelease() {
    const H = this.roamHold;
    this.roamHold = null;
    this.cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
    if (!H?.active) return; // (never moved: the click it always was)
    const lead = this.ents.get(H.id);
    if (!lead || lead.gone != null) return;
    if (H.target) {
      const rule = H.rule || dropRule(H.ids.map((x) => this.groupOfEnt(this.ents.get(x))), this.groupOfEnt(this.ents.get(H.target)));
      if (rule.kind !== 'none') this.hooks.onDropOn?.(H.ids, H.target, rule);
      return this.wake();
    }
    if (H.zone) this.roamSetZone(H.ids, H.zone.key, H.zone.name); // (dropped on another lot's or Area's ground: it's theirs now)
    const now = performance.now();
    while (H.trail.length > 2 && now - H.trail[0].t > TRAIL_MS) H.trail.shift();
    const tr = H.trail;
    if (tr.length >= 2 && now - tr[tr.length - 1].t <= TRAIL_MS) { // (let go while still moving: held still, the set drops from rest)
      const a = tr[0];
      const b = tr[tr.length - 1];
      const dt = Math.max(0.016, (b.t - a.t) / 1000);
      const max = theme.roam?.flingMax || 16;
      let vx = (b.x - a.x) / dt;
      let vy = (b.y - a.y) / dt;
      const sp = Math.hypot(vx, vy);
      if (sp > max) { vx *= max / sp; vy *= max / sp; }
      for (const x of H.ids) {
        const e = this.ents.get(x);
        if (!e || e.gone != null) continue;
        const r = e.roam || (e.roam = this.roamOf(e));
        r.vx = vx + (Math.random() - 0.5) * 0.6; // (a breath between them, so a flung set doesn't ride as one)
        r.vy = vy + (Math.random() - 0.5) * 0.6;
      }
    }
    this.wake();
  },

  /** The grab let go of early (a cancel, the window losing focus, the theme changing): the motes stay where held. */
  roamCancel() {
    if (!this.roamHold) return;
    this.roamHold = null;
    this.cv.dataset.cursor = this.hovered ? 'pointer' : 'default';
    this.wake();
  },

  /** One frame of the physics (loop.update): every live mote's drawn position, under the sheet's roam config.
   * With no config (another theme, or Motion set to Anchored), every mote is back at its anchor. */
  roamStep(dt) {
    const cfg = theme.roam;
    if (!cfg) {
      this.roamCancel();
      for (const e of this.ents.values()) if (e.pos) e.pos = null;
      return;
    }
    const live = [];
    for (const e of this.ents.values()) if (e.gx != null && e.gone == null) live.push(e);
    for (const e of live) if (!e.roam) e.roam = this.roamOf(e);
    // the flock: a mote's lot is its flock — lotmates answer to each other's centre (cohesion), match the motion
    // of the ones close by (alignment) and lean apart when too close (separation), and the three together keep
    // them circulating round each other inside their lot. A group is the stronger flock: groupmates count from
    // any lot and weigh groupWeight against a lotmate's 1, so a group gathers across lots. Motes of other lots
    // and groups only keep their distance (a wider berth). The ones at rest and the one in hand are scenery the
    // flock flows round: they push, they are not drawn toward (and a sleeper is not pushed).
    // The user's scales (the sheet's tune(): Options' sliders, read live each frame) multiply the four forces.
    const T = cfg.tune?.() || {};
    const kSep = T.separation ?? 1;
    const kCoh = T.cohesion ?? 1;
    const kAlign = T.alignment ?? 1;
    const kCirc = T.circulation ?? 1;
    const R = cfg.sepRadius ?? 2.2;
    const RS = cfg.sepStranger ?? R * 1.5;
    const SEP = (cfg.sepForce ?? 6) * kSep;
    const AR = cfg.flock?.alignRadius ?? 4;
    const kSpace = T.groupSpacing ?? 1;
    // a mote's zone: its group's Area when it stands in one (the group hovers over the place it's been given), else
    // its project's lot — the zone is its flock and holds it with a soft wall
    const contain = cfg.contain === 'zone';
    const zones = contain ? this.roamZones() : null;
    const zoneOf = (e) => (contain ? this.roamZoneOf(e, zones) : e.areaKey ?? e.plotKey ?? null);
    const GW = cfg.flock?.groupWeight ?? 4;
    const heldId = this.roamHold?.active ? this.roamHold.id : null;
    const rest = new Set(live.filter((e) => poseOf(e.a.vs || e.a.state) === 'rest'));
    const social = (e) => e.id !== heldId && !rest.has(e);
    const gid = new Map(live.map((e) => [e, this.groupOfEnt(e)?.id ?? null]));
    const near = new Map(); // each live mote: its neighbourhood's weighted centre, and its groupmates' motion, summed so far
    for (const e of live) { e.roam.ax = 0; e.roam.ay = 0; near.set(e, { x: 0, y: 0, w: 0, close: [], lead: e }); }
    for (let i = 0; i < live.length; i++) {
      const ea = live[i];
      const a = ea.roam;
      for (let j = i + 1; j < live.length; j++) {
        const eb = live[j];
        const b = eb.roam;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 === 0) continue;
        // a sleeper holds its place: it pushes the awake round it, and nothing pushes it — so a crowd of sleepers
        // never spreads (hundreds of them, all leaning apart, spilt past their lot and stacked against the map's rim)
        const ra = rest.has(ea);
        const rb = rest.has(eb);
        if (ra && rb) continue;
        const mates = gid.get(ea) != null && gid.get(ea) === gid.get(eb);
        const lotmates = zoneOf(ea) != null && zoneOf(ea) === zoneOf(eb);
        const r0 = mates || lotmates ? R : RS;
        if (d2 < r0 * r0) {
          const d = Math.sqrt(d2);
          const f = (SEP * (1 - d / r0)) / d; // (the closer, the harder, along the pair's axis)
          if (!ra) { a.ax += dx * f; a.ay += dy * f; }
          if (!rb) { b.ax -= dx * f; b.ay -= dy * f; }
        }
        if (!social(ea) || !social(eb) || !(mates || lotmates)) continue;
        const w = mates ? GW : 1;
        const na = near.get(ea);
        const nb = near.get(eb);
        na.x += b.x * w; na.y += b.y * w; na.w += w; if (String(eb.id) < String(na.lead.id)) na.lead = eb;
        nb.x += a.x * w; nb.y += a.y * w; nb.w += w; if (String(ea.id) < String(nb.lead.id)) nb.lead = ea;
        if (d2 < AR * AR) { na.close.push(eb); nb.close.push(ea); } // (the ones close by, for alignment)
      }
    }
    // the groups' centres: cohesion pulls each group's motes together
    const centres = new Map();
    for (const e of live) {
      const g = gid.get(e);
      if (g == null || !social(e)) continue;
      const c = centres.get(g) || { x: 0, y: 0, n: 0, area: false, px: 0, py: 0 };
      c.x += e.roam.x; c.y += e.roam.y; c.n++;
      if (e.areaKey) c.area = true;
      centres.set(g, c);
    }
    // the groups keep apart: each group's centre pushes other groups' within groupSpacing squares (the Group
    // spacing scale stretches it; 0 turns it off), so groups with no Area settle into places of their own. A group
    // with an Area pushes but is not pushed: its Area is its place.
    const GS = (cfg.groupSpacing ?? 10) * kSpace;
    const GF = cfg.groupRepel ?? 3;
    const gl = [...centres.values()].filter((c) => c.n > 1);
    for (const c of gl) { c.x /= c.n; c.y /= c.n; c.mean = true; }
    for (const c of centres.values()) if (!c.mean) { c.x /= c.n; c.y /= c.n; }
    if (GS > 0) {
      for (let i = 0; i < gl.length; i++) {
        for (let j = i + 1; j < gl.length; j++) {
          const A = gl[i];
          const B = gl[j];
          const dx = A.x - B.x;
          const dy = A.y - B.y;
          const d = Math.hypot(dx, dy);
          if (d >= GS) continue;
          const [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [1, 0]; // (two on one spot: apart along x)
          const k = GF * (1 - d / GS);
          if (!A.area) { A.px += ux * k; A.py += uy * k; }
          if (!B.area) { B.px -= ux * k; B.py -= uy * k; }
        }
      }
    }
    // each lot's region: round its anchors' centre, as wide as they spread and a margin — a lot's motes are held
    // inside it by a soft wall (the fling still carries one out; the wall brings it back)
    const lots = new Map();
    for (const e of live) {
      const z = zoneOf(e);
      if (z == null) continue;
      const L = lots.get(z) || { x: 0, y: 0, n: 0, r: 0, list: [] };
      L.x += e.gx + 0.5; L.y += e.gy + 0.5; L.n++; L.list.push(e);
      lots.set(z, L);
    }
    for (const L of lots.values()) {
      L.x /= L.n; L.y /= L.n;
      for (const e of L.list) L.r = Math.max(L.r, Math.hypot(e.gx + 0.5 - L.x, e.gy + 0.5 - L.y));
      L.r += cfg.lotMargin ?? 3;
    }
    // the condense: zoomed out, the anchor's pull wins and the town reasserts (#176's far view, kept)
    const from = cfg.condenseFrom ?? 0.8;
    const to = cfg.condenseTo ?? 0.35;
    const condense = smooth(clamp((from - this.cam.z) / (from - to || 1), 0, 1));
    const far = cfg.far || {};
    // each flocking mote's way round its flock's centre: its speed along the circle (for alignment, below — on a
    // ring, the neighbours' plain average velocity is about nothing, so matching it would only brake the circling;
    // alignment here is going round the same way, at the neighbours' pace)
    const round = new Map();
    for (const e of live) {
      const f = near.get(e);
      if (!f.w) continue;
      const dx = e.roam.x - f.x / f.w;
      const dy = e.roam.y - f.y / f.w;
      const d = Math.hypot(dx, dy) || 1;
      round.set(e, (dx * e.roam.vy - dy * e.roam.vx) / d); // (signed: + is anticlockwise)
    }
    // no home (the sheet's roam.home 'none', Motion: Free): nothing pulls a mote to its cell or its zone — a
    // lone mote's centre is a hover point that trails it, so it stays where it's left (or flung) and a busy one's
    // swirl wanders with it; a sleeper settles where it is. Only the far view still condenses.
    const homeless = cfg.home === 'none';
    const follow = cfg.hoverFollow ?? 0.6;
    let active = heldId != null;
    for (const e of live) {
      const r = e.roam;
      if (r.hx == null) { r.hx = r.x; r.hy = r.y; }
      const fk = Math.min(1, dt * follow);
      r.hx += (r.x - r.hx) * fk; // (the hover point trails the mote, held or not)
      r.hy += (r.y - r.hy) * fk;
      if (e.id === heldId) { this.put(e, r.x, r.y); continue; } // (riding under the pointer: the physics waits on it)
      const pose = poseOf(e.a.vs || e.a.state);
      const st = cfg.states?.[pose] || {};
      if (st.frozen) { this.put(e, r.x, r.y); continue; } // (a sheet that wants its sleepers left where they were)
      const resting = pose === 'rest'; // (asleep, at rest: no flock, no group — it drifts slowly home to its anchor, or with no home settles where it is)
      const ax0 = e.gx + 0.5;
      const ay0 = e.gy + 0.5;
      const c = !resting && gid.get(e) != null ? centres.get(gid.get(e)) || null : null;
      const together = !!(c && c.n > 1);
      const f = near.get(e);
      const flocking = !resting && f.w > 0;
      // the centre it answers to: its flock's (its group weighing most), or its anchor's — and, the further zoomed out, the anchor's
      const mx = flocking ? f.x / f.w : !homeless ? ax0 : resting ? r.x : r.hx;
      const my = flocking ? f.y / f.w : !homeless ? ay0 : resting ? r.y : r.hy;
      const cx = mx + (ax0 - mx) * condense;
      const cy = my + (ay0 - my) * condense;
      // error: a burst the moment it turns to error — it scatters from where it stood
      if (pose === 'error' && r.vs != null && r.vs !== 'error' && st.burst) { // (not on its first frame: an error from before the page opened has already scattered)
        const ang = Math.atan2(r.y - cy, r.x - cx) + (Math.random() - 0.5) * 1.6;
        r.vx += Math.cos(ang) * st.burst;
        r.vy += Math.sin(ang) * st.burst;
        active = true;
      }
      r.vs = pose;
      // the spring home, eased into the anchor's as the zoom draws out — capped, so a far flockmate leans
      // gently instead of slingshotting; the cap lifts as the condense's anchor-law takes over
      const spring = (st.spring ?? 1) * (flocking ? kCoh : 1) + ((far.spring ?? 8) - (st.spring ?? 1) * (flocking ? kCoh : 1)) * condense;
      const swirl = (st.swirl ?? 0) + ((far.swirl ?? 0) - (st.swirl ?? 0)) * condense;
      const damp = (st.damp ?? 2) + ((far.damp ?? 3) - (st.damp ?? 2)) * condense;
      let sx = (cx - r.x) * spring;
      let sy = (cy - r.y) * spring;
      const cap = (cfg.springMax ?? 2) * (flocking ? kCoh : 1) + ((far.spring ?? 8) * 3) * condense; // (the Cohesion scale lifts the cap with the pull)
      const sm = Math.hypot(sx, sy);
      if (sm > cap) { sx *= cap / sm; sy *= cap / sm; }
      r.ax += sx;
      r.ay += sy;
      // which way it turns: a lone mote its own; in a flock, the flock's — a group turns its group's way, lotmates
      // their lot's lead's (the lowest id, so it's stable) — since neighbours circling against each other collide
      // and stall (measured: four in a cluster crawl at a ninth of a lone mote's speed)
      const gs = gid.get(e);
      const turn = !flocking ? r.sign : gs != null && together ? (hash(String(gs)) % 2 ? 1 : -1) : f.lead.roam.sign;
      // the circulation: a flock's motes go round their centre, all one way — every awake mote in a lot with
      // company, not only the busy (whose swirl adds to it)
      const circ = flocking ? (cfg.circulate ?? 0) * kCirc * (1 - condense) : 0;
      if (circ) {
        const dx = r.x - cx;
        const dy = r.y - cy;
        const d = Math.hypot(dx, dy);
        if (d > 0.25) {
          r.ax += (-dy / d) * circ * turn;
          r.ay += (dx / d) * circ * turn;
        }
      }
      // the swirl round its centre: busy motes circle it
      if (swirl) {
        let dx = r.x - cx;
        let dy = r.y - cy;
        let d = Math.hypot(dx, dy);
        if (d < 0.25) { // (at the centre — where every mote begins: a seed's angle, so the swirl has something to turn on)
          dx = Math.cos(e.seed || 0);
          dy = Math.sin(e.seed || 0);
          d = 1;
        }
        r.ax += (-dy / d) * swirl * turn;
        r.ay += (dx / d) * swirl * turn;
      }
      // the jitter of an error, and the lean of a group's cohesion
      if (st.jitter) {
        r.ax += (Math.random() - 0.5) * st.jitter;
        r.ay += (Math.random() - 0.5) * st.jitter;
        active = true;
      }
      if (together) { // (its group's shove from the other groups: the whole group moves, as one)
        r.ax += c.px * (1 - condense);
        r.ay += c.py * (1 - condense);
      }
      if (together && cfg.groupCohesion) {
        const pull = cfg.groupCohesion * kCoh * (1 - condense);
        r.ax += (c.x - r.x) * pull;
        r.ay += (c.y - r.y) * pull;
      }
      // the flock's motion: match the neighbourhood's velocity, and lean weakly home even in its arms
      if (flocking) {
        const close = f.close.filter((x) => round.has(x));
        if (close.length) { // (the flockmates close by: match their pace round the centre, the flock's way)
          const al = (cfg.flock?.align ?? 0) * kAlign * (1 - condense);
          const dx = r.x - cx;
          const dy = r.y - cy;
          const d = Math.hypot(dx, dy);
          if (d > 0.25) {
            const pace = Math.abs(close.reduce((t, x) => t + round.get(x), 0) / close.length);
            const mine = round.get(e) * turn;
            const k = (pace - mine) * al; // (behind them: a push along; ahead: a brake)
            r.ax += (-dy / d) * turn * k;
            r.ay += (dx / d) * turn * k;
            // and no drift across the circle: the motion off it is damped, as alignment's
            const vr = (dx * r.vx + dy * r.vy) / d;
            r.ax -= (dx / d) * vr * al * 0.5;
            r.ay -= (dy / d) * vr * al * 0.5;
          }
        }
        const home = homeless ? 0 : (cfg.anchorPull ?? 0) * (1 - condense);
        r.ax += (ax0 - r.x) * home;
        r.ay += (ay0 - r.y) * home;
      }
      // its zone's soft wall: outside its lot's or Area's region, a pull back in (not for a group gathered across lots, nor a sleeper)
      // (Zoned: its zone's ground holds it — the one it was dragged into, its group's Area, or its lot — whatever its
      // state; a group with no Area gathers across zones unwalled, unless a member was dragged into a zone of its own)
      const Z = contain && (!together || e.areaKey || zoneOf(e) !== (e.areaKey ?? e.plotKey)) ? zones.byKey.get(zoneOf(e)) : null;
      if (Z) {
        const k = (cfg.lotWall ?? 3) * (1 - condense);
        if (r.x < Z.x0) r.ax += (Z.x0 - r.x) * k; else if (r.x > Z.x1) r.ax -= (r.x - Z.x1) * k;
        if (r.y < Z.y0) r.ay += (Z.y0 - r.y) * k; else if (r.y > Z.y1) r.ay -= (r.y - Z.y1) * k;
      }
      const L = !contain && !homeless && !resting && (e.areaKey || !together) ? lots.get(zoneOf(e)) : null; // (an Area holds its group; a group with none gathers across lots, unwalled)
      if (L) {
        const dx = r.x - L.x;
        const dy = r.y - L.y;
        const d = Math.hypot(dx, dy);
        if (d > L.r) {
          const k = (cfg.lotWall ?? 3) * (d - L.r) * (1 - condense) / d;
          r.ax -= dx * k;
          r.ay -= dy * k;
        }
      }
      // integrate: semi-implicit Euler, damped
      r.vx = (r.vx + r.ax * dt) * Math.exp(-damp * dt);
      r.vy = (r.vy + r.ay * dt) * Math.exp(-damp * dt);
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      // the map's rim: a soft wall, so a fling stays on the map
      const b = this.bounds;
      const m = cfg.bounds ?? 2;
      if (r.x < b.minX - m) { r.x = b.minX - m; r.vx = Math.abs(r.vx) * 0.4; }
      else if (r.x > b.maxX + m) { r.x = b.maxX + m; r.vx = -Math.abs(r.vx) * 0.4; }
      if (r.y < b.minY - m) { r.y = b.minY - m; r.vy = Math.abs(r.vy) * 0.4; }
      else if (r.y > b.maxY + m) { r.y = b.maxY + m; r.vy = -Math.abs(r.vy) * 0.4; }
      // settled and still: keep it so, so the frame can rest
      if (!swirl && !circ && !st.jitter && Math.abs(r.vx) < EPS && Math.abs(r.vy) < EPS) {
        r.vx = 0; r.vy = 0;
      } else if (Math.abs(r.vx) > EPS || Math.abs(r.vy) > EPS) active = true;
      this.put(e, r.x, r.y);
    }
    if (active) this.wake(WAKE_MS);
  },

  /** An ent's drawn position, set in place (the world reads e.pos for feet, depth, hits, box selection, pings). */
  put(e, x, y) {
    if (e.pos) { e.pos[0] = x; e.pos[1] = y; } else e.pos = [x, y];
  },

  /** While a mote is held: the word by the pointer (what the drop would do) and the target ringed round its mote,
   * as the building drag's are (§7.3, §7.4). */
  drawRoamDrag(ctx) {
    const H = this.roamHold;
    if (!H?.active) return;
    const t = H.target && this.ents.get(H.target);
    if (t) {
      const [x, y] = this.feet(t);
      ctx.save();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = H.rule?.group?.color || theme.boxLine || '#36e04a';
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -(this.t * 40) % 13;
      ctx.beginPath();
      ctx.ellipse(x, y - 9, 15, 15, 0, 0, TAU); // (round the mote, where it hangs over its feet)
      ctx.stroke();
      ctx.restore();
    }
    if (H.zone) { // (the zone the drop would put it in: its ground outlined)
      const z = H.zone;
      const pts = [[z.x0, z.y0], [z.x1, z.y0], [z.x1, z.y1], [z.x0, z.y1]].map(([x, y]) => iso(x, y));
      ctx.save();
      ctx.lineWidth = 2;
      ctx.strokeStyle = theme.boxLine || '#7aa2ff';
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = -(this.t * 40) % 13;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    const word = H.rule ? dropWords(H.rule, H.ids.length) : H.zone ? `Into ${H.zone.name || 'this zone'}` : null;
    if (word) {
      const dpr = this.dpr || 1;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = '600 12px system-ui, sans-serif';
      const w = ctx.measureText(word).width + 16;
      const x = Math.max(8, Math.min(H.sx + 16, this.W - w - 8));
      const y = Math.max(8, Math.min(H.sy + 18, this.H - 30));
      ctx.fillStyle = H.rule?.kind === 'none' ? 'rgba(154,163,184,0.9)' : H.rule?.group?.color || 'rgba(122,162,255,0.95)';
      ctx.beginPath();
      ctx.roundRect(x, y, w, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#101418';
      ctx.fillText(word, x + 8, y + 15);
      ctx.restore();
    }
    this.wake();
  },
};

export { roam, poseOf };