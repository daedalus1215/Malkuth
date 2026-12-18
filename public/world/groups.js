// Groups of chats on the map (docs/specs/chat-list.md §6): which buildings fly their group's flag, which wear the lesser
// ring in its hue (the rest of the selected one's group, or of a group whose header's pointed at in a list), and the
// camera round to a group's buildings. The groups are the server's; the app hands them in by session key.
// (World's methods, as world/'s other parts: world.js puts them on World.prototype.)
import { hslHex } from '../draw.js';

/** A group's colour on the map, from its hue: as the roster's chips have it, a shade the buildings' ink reads over. */
const colourOf = (hue) => hslHex(hue, 65, 52);

const groups = {
  /**
   * The groups ([{ id, name, hue, members: [session key], area?: { slot, sites } }]): each member's building knows its
   * group by its key, and a group with an area has its block and its members' places.
   */
  setGroups(list) {
    const prev = this.areas || new Map();
    const hadAreas = [...prev.values()].some((a) => a?.area);
    this.groupOfKey = new Map();
    this.areas = new Map();
    for (const g of list || []) {
      const shown = { id: g.id, name: g.name, hue: g.hue, color: colourOf(g.hue) };
      if (g.area && Number.isInteger(g.area.slot) && g.area.slot >= 0) {
        const old = prev.get(g.id);
        const sites = {};
        for (const [k, at] of Object.entries(g.area.sites || {})) if (Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)) sites[k] = [at[0], at[1]];
        const area = {
          key: `area:${g.id}`, id: g.id, groupId: g.id, name: g.name, hue: g.hue, color: colourOf(g.hue), slot: g.area.slot,
          members: [...(g.members || [])], sites, ox: old?.ox ?? 0, oy: old?.oy ?? 0, ents: [], area: true,
        };
        this.areas.set(g.id, area);
        shown.area = area;
      } else shown.area = null;
      for (const k of g.members || []) this.groupOfKey.set(k, shown);
    }
    this.wake();
    if (this.layout && (hadAreas || this.areas.size)) this.layout({ refit: false });
  },

  /** Groups on the map (Options): 'always', or 'selected' (only the selected chat's group flies its flags). */
  setGroupsOnMap(v) {
    this.groupsOnMap = v === 'selected' ? 'selected' : 'always';
    this.wake();
  },

  /** A group's header pointed at in a list (its id), or null: its buildings lit as the selected one's group's are. */
  lightGroup(id) {
    if ((this.litGroup ?? null) === (id ?? null)) return;
    this.litGroup = id ?? null;
    this.wake();
  },

  /** The group an ent's chat is in, as the map shows it ({ id, name, hue, color }), or null. */
  groupOfEnt(e) {
    return (e?.a?.key && this.groupOfKey?.get(e.a.key)) || null;
  },

  /** The selected chat's group, or null. */
  selectedGroup() {
    return this.selected ? this.groupOfEnt(this.ents.get(this.selected)) : null;
  },

  /** Whether group g is lit now: the selected chat's, or the one whose header's pointed at. */
  groupLit(g) {
    return !!g && (g.id === this.litGroup || g.id === this.selectedGroup()?.id);
  },

  /** The group whose flag e's building flies now, or null: every group's always, or only a lit one's. */
  flagOf(e) {
    const g = this.groupOfEnt(e);
    if (!g || e.gone != null) return null;
    return this.groupsOnMap === 'selected' && !this.groupLit(g) ? null : g;
  },

  /** The lesser ring's colour for e (a member of a lit group that isn't itself picked out), or null. */
  kinOf(e) {
    if (e.gone != null || this.selected === e.id || this.group?.has(e.id)) return null;
    const g = this.groupOfEnt(e);
    return this.groupLit(g) ? g.color : null;
  },

  /** The ids of group id's buildings on the map, running or standing. */
  idsOfGroup(id) {
    return [...this.ents.values()].filter((e) => e.gone == null && e.gx != null && this.groupOfEnt(e)?.id === id).map((e) => e.id);
  },

  /** The camera round to group id's buildings (as a control group pressed twice): whether it has any on the map. */
  frameGroup(id) {
    const ids = this.idsOfGroup(id);
    if (ids.length) this.focusOnMany(ids);
    return ids.length > 0;
  },
};

export { groups, colourOf };
