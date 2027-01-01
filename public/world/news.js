// What the server says: the agents, each lot's folders, the day, git.
// (World's methods, moved out of world.js as they were: world.js puts them on World.prototype.)
import { hash } from '../draw.js';

const news = {
  setAgents(list, { drop = false } = {}) {
    this.wake();
    const ids = new Set(list.map((a) => a.id));
    // A session keeps its place (its building, where it stood) when it comes back under another id: closed and done
    // with, put to rest, or woken from asleep. And one an agent's gone on from to a new session (Claude's /clear) keeps
    // the place it had, the agent taking a new one. By the session's key: the one leaving's, and the one gone on from.
    const placeOf = (e) => ({ station: e.station, plotKey: e.plotKey, gx: e.gx, gy: e.gy });
    for (const a of list) {
      const e = this.ents.get(a.id);
      if (e && e.a?.key && a.key !== e.a.key) Object.assign(e, { pastKey: e.a.key, pastPlace: placeOf(e) });
    }
    const leaving = new Map();
    const past = new Map();
    for (const e of this.ents.values()) {
      if (!ids.has(e.id) && e.a?.key) leaving.set(e.a.key, e);
      if (e.pastKey && e.pastPlace) past.set(e.pastKey, e);
    }
    for (const a of list) {
      let e = this.ents.get(a.id);
      const isNew = !e;
      if (!e) {
        e = { id: a.id, a, born: this.t, gone: null, seed: (hash(a.id) % 1000) / 160, particles: [], station: null, plotKey: null };
        // one started while you watch (not one already running when the page opened): it heads for its lot's rally point
        e.fresh = this.fitted && !a.asleep && Date.now() - (a.startedAt || 0) < 5 * 60e3;
        this.ents.set(a.id, e);
      }
      if (a.key && (isNew || a.key !== e.a?.key)) {
        const was = leaving.get(a.key);
        const from = past.get(a.key);
        if (was && was !== e) { // (the one it was goes at once: no fading out, no growing in)
          Object.assign(e, placeOf(was), { fresh: false }, isNew ? { born: was.born } : {});
          this.ents.delete(was.id);
          leaving.delete(a.key);
        } else if (from && from !== e) { // (and the agent gone on from it, if it's still there, to a place of its own)
          const at = from.pastPlace;
          const still = from.station === at.station && from.plotKey === at.plotKey;
          const taken = [...this.ents.values()].some((o) => o !== from && o !== e && o.plotKey === at.plotKey && o.station === at.station && at.station != null);
          if (still) from.station = null;
          if (!taken) Object.assign(e, at, { fresh: false }); // (a place since taken by another: it finds its own)
          Object.assign(from, { pastKey: null, pastPlace: null });
          past.delete(a.key);
        }
      }
      e.gone = null;
      e.a = a;
    }
    for (const e of this.ents.values()) {
      if (ids.has(e.id)) continue;
      if (drop) this.ents.delete(e.id);
      else if (e.gone == null) e.gone = this.t;
    }
    this.layout();
    if (!this.fitted && list.length) {
      this.fit(false);
      this.fitted = true;
    }
  },

  /** Agent time today per project folder ({ cwd: ms }), shown on the lot signs. */
  setToday(map) {
    this.today = map || {};
  },

  /**
   * The rest of the server's today: each project's sessions with their working time today and when each of the day's
   * prompts was sent, and what each mostly did ({ cwd: [[key, ms, model, [prompt ms…], [tool category or null…]]] }) and
   * its agent time since malkuth started keeping days ({ cwd: ms }). A theme builds from these.
   */
  setDay({ date = null, work = {}, allTime = {} } = {}) {
    this.date = date;
    this.work = work;
    this.allTime = allTime;
    this.workByKey = new Map(Object.values(work).flat().map(([k, ms]) => [k, ms]));
    this.promptsByKey = new Map(Object.values(work).flat().map(([k, , , prompts]) => [k, prompts || []])); // when each prompt today was sent
    this.toolsByKey = new Map(Object.values(work).flat().map(([k, , , , tools]) => [k, tools || []])); // each prompt's main tool
    if (this.landOf()?.sig !== this.land?.sig) this.layout({ refit: false }); // (more time put in: the city's suburbs grow)
    this.wake();
  },

  /** What a theme may want to know about a lot: today's and all-time agent time, its sessions' work, its repo, and how
   * many sessions done with it holds past those on the map (older: a theme that shows only a few a lot, #208). */
  lotInfo(key) {
    const g = this.git?.[key];
    return {
      date: this.date || null,
      todayMs: this.today?.[key] || 0,
      allTimeMs: this.allTime?.[key] || 0,
      work: this.work?.[key] || [],
      commits: g?.commits || 0,
      changed: g?.changed || 0,
      older: this.older?.[key] || 0,
    };
  },

  /** Uncommitted files per project folder ({ cwd: { root, changed } }), shown on the lot signs. */
  setGit(map) {
    this.git = map || {};
  },

  /** Project folders whose lots stay on the map with nobody working there (from the server). */
  setLots(list) {
    this.lots = list || [];
    this.wake();
    this.layout();
  },
};

export { news };
