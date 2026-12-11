// Built items: what you've built that no agent stands for, and what it costs and takes in. Below every flow (spec
// §2.4): Park flow and Town flow each keep one store of their own (park, city), set up with their kinds and where they
// keep them, and each keeps its own rules about where things may go above it (its site check). Merged from what Park
// and City each had (themes/park/js/items.js, themes/city/js/build.js), which were the same.
//
// An item as kept: { kind, at: [x, y] (its top corner, whole squares), built (when it was put down: what it takes in
// counts from then, a move and all), side (which way it faces, 0 to 3, if it does), rev (when a page last changed
// it) }. Kept by the server with the town (lib/towns.js: park, city), every page's word winning; what each item taken
// down had taken in is kept by its id. The tickets are one balance (public/tickets.js): each store is in its ledger.
import { takingsOf as takenBy, rateOf as rateBy, ledger, tickets as balance } from './tickets.js';

const dateOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * A store of built items. opts:
 *   key        where the server keeps them in the town ('park', 'city'), and their name in the tickets' ledger
 *   priceOf    kind -> its price in tickets
 *   keeps      it -> whether an item the server has is one of this store's (default: any with a kind and a place)
 *   openedOf   (own, doc) -> the day you first built, as the server has it (default: doc.park.opened)
 *   newId      () -> a new item's id
 *   clock      () -> the time of day, ms (what's built counts from when it was)
 *   today      () -> the date to keep as the day you first built (default: the clock's)
 *   onChange   () -> called each time what's built changes (what's worked out from it is worked out again)
 *   onOpened   (day) -> called when the day you first built changes
 */
export function itemStore(opts) {
  const { key, priceOf, newId } = opts;
  const keeps = opts.keeps || ((it) => !!it?.kind && Array.isArray(it.at));
  const openedOf = opts.openedOf || ((own, doc) => doc?.park?.opened || null);
  const clock = opts.clock || (() => Date.now());
  const today = opts.today || (() => dateOf(new Date(clock())));
  const onChange = opts.onChange || (() => {});
  const onOpened = opts.onOpened || (() => {});
  const items = new Map();
  const taken = new Map();
  let opened = null;
  let sink = null;
  const setOpened = (v) => { opened = v; onOpened(v); };
  const send = (patch) => sink?.({ [key]: patch });
  /** When item it was put down (one from before that was kept: its last move), for what it's taken in since. */
  const sinceOf = (it) => it.built ?? it.rev;
  /** The day you first built: kept and sent, the first time anything's built, here or under the other flow. */
  const open = () => { if (!opened) { setOpened(today()); sink?.({ park: { opened } }); } };

  // this store's in the balance: what stands, and what's been taken down took in
  ledger(key, () => ({ standing: [...items.values()].map((it) => ({ price: priceOf(it.kind), since: sinceOf(it) })),
    kept: [...taken.values()].reduce((n, v) => n + v, 0) }));

  const store = {
    items,
    taken,
    get opened() { return opened; },
    setOpened,
    sinceOf,
    /** What item it has taken in so far, in tickets (not yet whole). */
    takingsOf: (it, now = clock()) => takenBy(priceOf(it.kind), sinceOf(it), now),
    /** What item it takes in an hour, as it is now. */
    rateOf: (it, now = clock()) => rateBy(priceOf(it.kind), sinceOf(it), now),
    /** The tickets to spend, every store's together. */
    tickets: () => balance(clock()),
    /** What the server has (own: its { items, takings } for this store; doc: the town): every page's word. True if anything changed. */
    adopt(own, doc) {
      const before = JSON.stringify([opened, [...items], [...taken]]);
      setOpened(openedOf(own, doc));
      items.clear();
      for (const [id, it] of Object.entries(own?.items || {})) if (keeps(it)) items.set(id, it);
      taken.clear();
      for (const [id, n] of Object.entries(own?.takings || {})) if (Number.isFinite(n) && n > 0) taken.set(id, n);
      onChange();
      return JSON.stringify([opened, [...items], [...taken]]) !== before;
    },
    /** From now on, each item built, moved, turned or taken down goes to to. */
    sync(to) { sink = to; },
    /** Puts up a new item it ({ kind, at, ... }: built and rev are set here). Its id. */
    put(it) {
      const id = newId();
      const now = clock();
      const { kind, at, ...rest } = it;
      const made = { kind, at, built: now, ...rest, rev: now }; // (in the order the server keeps them)
      items.set(id, made);
      onChange();
      open();
      send({ items: { [id]: made } });
      return id;
    },
    /** Item id as it is now (moved, turned): kept and sent. */
    set(id, it) {
      items.set(id, it);
      onChange();
      send({ items: { [id]: it } });
    },
    /** Takes item id down: its tickets come back, and what it took in is kept. Whether there was one. */
    remove(id) {
      const it = items.get(id);
      if (!it) return false;
      items.delete(id);
      onChange();
      const kept = Math.floor(store.takingsOf(it));
      if (kept > 0) taken.set(id, kept);
      send({ items: { [id]: null }, ...(kept > 0 ? { takings: { [id]: kept } } : {}) });
      return true;
    },
    /**
     * Takes ids down at once (a whole walkway, a line of track), each one's tickets back. What they'd taken in is kept,
     * whole: their fractions add up, the extra going to the first, so one taken up a square at a time loses none.
     */
    removeMany(ids) {
      const gone = [...new Set(ids)].map((id) => [id, items.get(id)]).filter(([, it]) => it);
      if (!gone.length) return false;
      const now = clock();
      const each = gone.map(([, it]) => store.takingsOf(it, now));
      let extra = Math.floor(each.reduce((a, b) => a + b, 0)) - each.reduce((a, b) => a + Math.floor(b), 0);
      const out = {};
      const takings = {};
      gone.forEach(([id], i) => {
        items.delete(id);
        out[id] = null;
        const kept = Math.floor(each[i]) + (extra > 0 ? 1 : 0);
        if (extra > 0) extra--;
        if (kept > 0) { taken.set(id, kept); takings[id] = kept; }
      });
      onChange();
      send({ items: out, ...(Object.keys(takings).length ? { takings } : {}) });
      return true;
    },
    /** Lays kind on each square of ats (whole squares, already found free), as far as the tickets go: the new ids. */
    lay(kind, ats) {
      const price = priceOf(kind);
      let { have } = store.tickets();
      if (!ats.length || have < price) return [];
      const now = clock();
      const out = {};
      const ids = [];
      for (const at of ats) {
        if (have < price) break;
        const id = newId();
        const it = { kind, at: [at[0], at[1]], built: now, rev: now };
        items.set(id, it);
        out[id] = it;
        ids.push(id);
        have -= price;
      }
      onChange();
      open();
      send({ items: out });
      return ids;
    },
  };
  return store;
}
