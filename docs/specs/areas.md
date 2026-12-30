# Spec: Areas, the places a Group is given on the map

Charted by the map *[Wayfinder: Areas, arranging your chats into spots you make](https://github.com/daedalus1215/Malkuth/issues/85)*. Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository ([ADR 0002](../adr/0002-malkuth-starts-with-a-fresh-history.md)); a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (Area, Group, Lot, Site, Town flow, Core feature, Sheet, Flow, Group flag, Map key, Map view, Landmark, Chat menu, Lift, Drop target, Look, Zone) are defined in `GLOSSARY.md`.

Status when this spec was written: nothing here is built yet. The gestures were settled against a throwaway prototype on branch `prototype/area-gestures` at `583e805`, never merged, loaded only with `?prototype=areas` on the golden stub. The spec is the handoff to build.

## 1. What is being built

- **Areas**: a **Group**'s optional place on the map. A group gains one **Area** — its own fixed 10×10 cell in the slot grid shared with lots — and its members' buildings stand there, from any folder on the same box (`#86`, `#87`). A chat in no area stands on its lot as today; a chat in an area still counts its work to its folder's lot.
- **Making and arranging them** with the group's menu and the existing hold-lift-drop: *Give it an area*, *Move the area*, *Give up its area*; dropping on an area's ground stands a building there (joining is dropping on a member's building); lifting every standing member of an area together moves the whole area; lifting some rearranges them inside it; a toast with **Undo** follows every change (`#88`). No new settings, no new menu, no new **Chat menu**.
- **Each Town-flow sheet draws its own area** as a **Core feature**: the lot's yard ground, the sheet's lot edge with at most one hue touch, a hued centrepiece on the hall's squares, and an always-on sign with the group's name and the area's agent time. Flags stay on its buildings; one new **Map key** row; buildings keep their lot's tint under a **Map view**. Park calls an Area a *garden* (`#89`).
- **Nothing area-only beyond that**: no Agents list axis or badge, no console card, no hotkey to frame or cycle areas, no agent time outside the sign, and no other surface of its own (`#91`).

## 2. Architecture: where each part lives

From *What an area is: its word, and how it stands to a Group and a Lot* ([#86](https://github.com/daedalus1215/Malkuth/issues/86)), *Where areas stand on the land, and how big they are* ([#87](https://github.com/daedalus1215/Malkuth/issues/87)), *Making and arranging an area: the gestures* ([#88](https://github.com/daedalus1215/Malkuth/issues/88)), *How each sheet draws an area* ([#89](https://github.com/daedalus1215/Malkuth/issues/89)) and *What an area needs beyond placement* ([#91](https://github.com/daedalus1215/Malkuth/issues/91)).

### 2.1 The seam with themes

- **An area is Town flow's; each sheet supplies its drawing.** Each Town-flow sheet supplies an area as a Core feature (`area: { drawArea }`, roughly), beside its **Group flag** and the rest of `FEATURES` in `public/townflow/theme.js`. A sheet without it is refused as a sheet without the flag is. The flow owns the block, the shared yard ground and layout, the slot grid, the placement rules and the gestures; each sheet draws the area in its own idiom (§6).
- **Placement on an area is the flow's, as on a lot.** The rules in `public/townflow/placement.js` (`placesFor`, `freeSpot`, `moveSite`) serve an area's block exactly as they serve a lot's, with the area in the lot's role. Blocks take their slots on the 10×10 block, then spill ring by ring onto the lawns round it. An area is not a lot: it gets no land features of a lot (zone yards, harbour, suburbs, landmarks, hall, power grid, rally point), and nothing in the flow checks its folder because it has none.
- **The sheet's word is used wherever the menu, pointer label or toast names an area.** City, Japan and Warcraft Town say *area*; Park says *garden*, because Park already says *area* for a lot (`public/themes/park.js` `copy.lot: 'area'`). Park's lot word is unchanged.

### 2.2 What the server keeps and writes

- **The area lives on its Group.** No new collection, id or name: a group in `lib/groups.js`, kept in `memory.json`, gains an optional

  ```js
  group.area = { slot, sites: { [chatKey]: at } }
  ```

  `slot` is an index into the shared `SLOTS` list (`public/world.js`); `sites` holds each member chat's place on the area's block, `at` measured from the area block's corner, as a lot's Site is measured from its block's corner. The area's identity, name and hue are the group's own. An area exists exactly when its group has `area`; a group without one is as today.
- **One slot list for lots and areas.** The server allocates *Give it an area* the next free `SLOTS` index against the lots' kept slots (`lib/towns.js` `slots`) and every existing group's area slot, and keeps it. *Give up its area* and *Break it up* free it for the next lot or area. An empty group with an area keeps its slot. With no free slot the request is refused with the reason (`No free cell for an area`).
- **The route.** The existing `POST /api/groups` in `server.js` gains the area's lifecycle beside `create`, `add`, `take`, `rename` and `break` — give it an area, move the area to a free slot, give up its area, and recording building places inside an area. `take` removes the chat's place from its old group's area on the way out; `add` walks a chat into a group's area when it has one; `break` removes the group's area with it. The `groups` view sent over the event stream includes each group's `area` (`slot` and `sites`), as it already includes its members and hue.
- **Two remembered places per chat at most.** A lot's **Site** (`{ lot, at, kind, crown, seed }` in `towns.sites`, `lib/towns.js`) is left untouched while the chat stands in an area, so leaving can restore its old place (`#86` point 6, `#87` point 5). The area keeps its own place in `group.area.sites`. When a chat leaves the group its area place is removed and its lot Site is what it goes home to; when it joins a group with an area it gets a place there and its lot Site stays as it was. Undo through the route restores membership and both sets of places as they were.
- **Places follow the chat.** The same key-follow rule that moves a Group member and its lot Site moves its place inside the area: a `/clear` or `/resume` under the same pid (`lib/state.js` `followSite`), and a folder restart by the group's rule (`lib/groups.js` `observe`). One follow rule, shared with groups and sites.
- **What stands follows the lot's rules.** Sleepers stay; a finished chat stays until its lot would clear it; a member not seen running or asleep for 60 days (`MEMBER_KEEP_MS`) is forgotten, and its place goes with it. An area with no members left stays until it is given up or its group is broken up. The area's agent time is derived from its members' work as the lot's is; no separate area work record or store is added.

### 2.3 The client

- **Groups and their areas** arrive as today through `public/app/groups.js` (`send`, `onGroups`) and the world's group view; the area's lifecycle actions go through the same `send`, and `world` receives the area slots and places beside the group flags. A chat menu, group header, list row or drag that changes a group continues to go through this one path, so Undo is inverse writes through it as it already is (`putBack`, `dropOnto`).
- **The area's placement** joins the shared flow placement (`public/townflow/placement.js`): an area's block and its members' places are laid beside the lots' blocks, in the same slot space, with the lot's own placement left as it is. The lot Site stays on the lot's block; only where a member is drawn changes.
- **Moving an area** uses the world's placement path (`public/world/placing.js` `slotAt` and the `startMovingLot` click-to-place flow), extended so the free-cell check sees areas as well as lots and an area's own cell is its own cell. The whole-area drag and the drop rules live in the shared lift and drop code (`public/world/lift.js`, `input.js`, `drawing.js`, `placing.js`), which already owns hold-lift-drop (`docs/specs/chat-list.md` §7–§9). The prototype's hook points — begin lift, lift to pointer, drop, click hit, map menu, place — show where the flow's area rules attach.
- **The group menu** is the one Chat menu from `public/chatmenu.js` and `public/app/chatmenu.js`: its group items gain the area's items, and clicking an area's sign or centrepiece or right-clicking either opens the same group menu at that point. No separate area menu is built.
- **Each sheet's drawing** sits behind its `area` Core feature and the shared Town-flow layout: the yard ground and its shared fittings in the shared ground/layout path, the edge, centrepiece and sign in each sheet's own drawing, and the Map key row in the sheet's `mapKey` (`public/townflow/key.js`). Map-view drawing keeps a building's own lot tint by its `plotKey` while drawing the area's own ground, edge, centrepiece and sign under the plain fade.
- **The goldens** gain a fixture area and new shots only (`tools/golden/fixture.mjs`, `golden.mjs`); no existing golden is re-baselined (§6.6).

### 2.4 Build order

Each step is a slice that leaves the app working:

1. **The record and placement**: the `group.area` shape, shared slot allocation, area block placement and lawn spill, area places following keys, and the give/move/give-up/break semantics, including the lot Site left untouched. The group menu gets the lifecycle items so an area can be made and seen as standing ground.
2. **The core feature and each sheet's drawing**: the required area hook, shared yard ground, each sheet's edge, centrepiece and sign, flags staying, the Map key row, map-view tint rules and Park's garden word (§6).
3. **The gestures**: whole-area drag and *Move the area* click-to-place, dropping on an area's ground to join, rearranging within an area, dragging off staying in it, clicking the sign or centrepiece opening the group menu, and toast with Undo for every change (§5).
4. **New goldens**: the fixture's area in slot 4 with two buildings from different lots, new shots per Town sheet (day, close, one map view), existing goldens untouched (§6.6).

## 3. What an Area is

From *What an area is: its word, and how it stands to a Group and a Lot* ([#86](https://github.com/daedalus1215/Malkuth/issues/86)).

- **An Area is a Group's place.** It is not a second thing beside the Group: a Group gains an optional Area, and a group with one puts its members' buildings there; a group without one is as today. A group has one area at most, a chat is in one group at most, so a chat is in one area at most. A chat-list group's "grouping never moves it" (`docs/specs/chat-list.md` §8.4) no longer holds for a group with an area: joining walks the building in; a group with no area still never moves a building.
- **Any folder, on the same box.** A building in an area leaves its own lot and stands in the area, while the chat's folder, its lot in the lists and its terminal do not change. An area can hold chats from several folders and several lots on the same box. An area spanning boxes (hub and outposts) stays out of scope: each box's areas are its own.
- **A chat still counts to its folder's lot.** Its work counts to its folder's lot for landmarks, power, suburbs and the lot's other tallies. The area is only where the building stands; it has no folder, repo, zone or work of its own. Everything of the lot stays on the lot's block (`§6.4`).
- **A chat in no area** (in no group, or in a group without an area) stands on its lot as today.
- **The word is Area.** The glossary entry is added with this spec: *the place on the map a Group is given; its members' buildings stand there whatever their folder*; a sheet may name it in its own words as it names zones. Avoid *district*, *quarter*, *ward*, *zone*, *spot*. **Park calls an Area a garden**, because Park already calls a lot an *area*; Park's lot word is unchanged and the glossary notes the clash.
- **Joining, leaving and giving up.** Joining a group with an area walks the building into the area. Leaving the group — through the existing chat menu or list chip — sends the building back to its old place on its lot if that is still clear, otherwise to the next free spot. *Give it an area* is a group-menu item; making a group (dropping one building on another, or *Group them*) never makes an area by itself. *Give up its area* sends its buildings home and keeps the group. *Break it up* removes the group and its area. An empty area stays until it is given up or its group is broken up.
- **What outlasts what.** What stands follows the lot's rules: sleepers stay, a finished chat stays until its lot would clear it, and a member forgotten after 60 days goes too. `/clear` and folder restarts carry the member and its place as they carry its group membership and Site. The lot Site is kept untouched while the chat is in an area, so leaving restores it.

## 4. Where areas stand, and how big they are

From *Where areas stand on the land, and how big they are* ([#87](https://github.com/daedalus1215/Malkuth/issues/87)).

- **An area is its own cell.** It takes a fixed **10×10** block in the slot grid, like a lot's block but tied to a group rather than a folder. ADR 0001's block and cell grid are unchanged for every sheet. There is no resize, no growing with chats, and no free-drawn shape: the block is always the same.
- **One slot list for lots and areas.** An area shares `SLOTS` with the lots. *Give it an area* takes the next free `SLOTS` index and keeps it; *Give up its area* or *Break it up* frees that index for the next lot or area. An empty area keeps its slot. A slot is never held by both a lot and an area.
- **Fixed size, never full.** Buildings take the block's slots in the sheet's order (City's 10; the sheet's own slots on the block), then spill onto the lawns round it ring by ring, as a lot's do (`placesFor`, `freeSpot`). Unmoved buildings take the n-th free spot in start order. An area's ground is its block and the lawns its buildings already hold, by the same rule as a lot's.
- **An area moves whole.** Like *Move the hall*, an area can be moved to any free cell: the cell, its buildings and their places in it move together, and the buildings keep their relative places. Its slot changes; its `sites` offsets from the block's corner stay as they are. Moving is by *Move the area* or by whole-area drag (§5).
- **Two remembered places per chat at most.** The lot's Site `{ lot, at }` stays untouched while the chat stands in an area, so leaving can return it. The area keeps its own places on the group (`group.area.sites`, `at` from the area block). A chat in no area has only its lot Site; a chat in an area has that kept lot Site and its area place.
- **Drop rule mirrors the lot's.** A building in an area drops on its area's block or the lawns its area's buildings already hold to rearrange there (`moveSite` with the area in the lot's role). Anywhere else it may also be put, standing there free (§5.2).
- **Park** adds an area as one more plot in Park's wider grid, with the same slot space and the same rules; how it looks and the word it uses are §6 and §9.

## 5. Making and arranging an area: the gestures

From *Making and arranging an area: the gestures* ([#88](https://github.com/daedalus1215/Malkuth/issues/88)). The prototype — branch `prototype/area-gestures` at `583e805`, never merged, `?prototype=areas` on the golden stub — tested these with the owner; its drawing was a stand-in (§6), it kept nothing, and it touched no state. The three switches it offered were settled as fixed defaults, not settings.

### 5.1 Making, moving, removing

- **The group menu carries them**, in its **Keep** part beside *Rename it*: ***Give it an area*** when the group has none; ***Move the area*** and ***Give up its area*** when it has one. On Park the word is *garden* (§9).
- **No other way makes an area.** It is not on the lot menu, not on the Chat menu, and not made by dragging out ground; making a group does not make one. *Give it an area* takes the next free `SLOTS` cell (§4). An empty area stays until given up.
- **Naming is the group's rename.** An area has no name of its own; the group's existing rename renames it and its sign shows the group's name.
- ***Move the area*** starts the click-to-place move, as *Move the hall* does: a ghost of the 10×10 cell follows the pointer, green on a free cell and red where it cannot land, and a click puts the whole area there. Its buildings keep their places in it (§4). Esc or right-click cancels without a change.
- **Lifting every standing member of an area at once moves the area.** With all its members picked out (or the group picked out), hold-lift one member and drop it on a free cell: a dashed cell ghost follows the pointer, green where it can land and red where it can't, and the cell, sign, centrepiece, members and their places move together. Dropping on its own cell is a no-op; a red cell goes back silently. Lifting only some of its members rearranges them within the area instead (§5.2). A lift that covers every standing member of the area moves the area; one that covers some of them moves only those members inside it.
- ***Give up its area*** sends its buildings home and keeps the group; its slot is freed. ***Break it up*** removes the group and its area, its chats staying in no group; the slot is freed. No resize.
- **Undo:** giving an area, giving it up, and moving it (by the menu or by whole-area drag) each toast with **Undo**, which restores the previous slot, places and membership as they were.

### 5.2 Putting chats in and taking them out

- **Dropping on an area's ground stands the building there without joining that group**, from any folder on the same box: it is a free place on the area's block, kept like any other (a member dropping on its own area rearranges inside it, as below). The existing hold-lift-drop applies: hold still, lift, drop green, with the ground cue and the building cue (§7 of the chat-list spec). Dropping on a member's *building* still joins the group under the existing drop rule (§8.1 of the chat-list spec), and joining a group with an area brings the building into the area.
- **Several picked out at once move together**, keeping their arrangement, and all or nothing as a set does on a lot (chat-list spec §9.6): every member of the set lands on the area's ground or the set goes back.
- **Dropping a member within its own area rearranges it** on the area's ground under the lot's rules (§4). A drop on red goes back silently; a move gets the toast with Undo (chat-list spec §7.3, §9.7).
- **Dragging a member off its area's ground does not take it out of the group.** It stands where it is put — any lot, any zone, the lawns round any lot — in its group still, its flag flying; its place in the area is kept, so leaving the group or walking back in restores it. Leaving a group is the existing chat menu's *Take it out of \<group>* or the list's no-group chip; that sends its building back to its old lot place if still clear, otherwise the next free spot (§3).
- **Undo covers every change**: joining, leaving, rearranging, giving an area, giving it up, and moving the area by menu or whole-area drag. A refused or no-op drop changes nothing and stays silent, so it has no toast. No confirm dialog replaces Undo.

### 5.3 Seeing and clicking

- **Clicking an area's sign or centrepiece opens the group menu** at that point, as right-clicking either does. No click on them frames the area or starts a move by itself.
- **Framing stays on the group header** and its *The map round to them* item, as it already does (`docs/specs/chat-list.md` §6.3); moving stays on *Move the area* and the whole-area drag.
- **An empty area** still draws its ground, edge, centrepiece and sign and its sign and centrepiece still open its group menu.
- **No new settings.** The prototype's three switches settle as fixed behaviour: dragging out stays in the area; dropping on the ground joins the group; clicking the sign opens the menu. Existing *Left drag* and group settings are unchanged.

## 6. How each sheet draws an area

From *How each sheet draws an area* ([#89](https://github.com/daedalus1215/Malkuth/issues/89)).

### 6.1 A Core feature, and its shared ground

- **Each Town-flow sheet supplies its area drawing** (`area: { drawArea }`, roughly) as a Core feature, refused if missing as the Group flag is. It draws the area in the sheet's own idiom.
- **The ground is a lot's**: the same `yard` on every sheet, with the shared layout's lamps at three corners — always lit, unpowered; power is a lot's — and the stepped path from the plaza. An area gets none of a lot's fittings: no car park or hitching rail, landmarks, well, zone yards, harbour, rally point or power lights.
- **The group's hue is an accent only** — centrepiece, and the edge's one hue touch where a sheet has one — and the rest is the sheet's own materials.
- **The centrepiece stands on the hall's squares**, `[1,1,3,3]` of the area block, in the group's hue, static: it does not grow with hours.

### 6.2 Each sheet's drawing

| Sheet | Edge | Centrepiece on the hall's squares |
|---|---|---|
| **City** | the lot's own kerb, no hue (the hue lives on the centrepiece) | a small paved square with a tall flagpole flying a large group pennant |
| **Japan — Edo** | the *kido* gate at the corner, hung with a hue *noren* | a *hiroba* with a notice post and a tall *nobori* |
| **Japan — Sengoku** | its board fence with a hue banner | a *jinmaku* camp-curtain enclosure round a stool and standard |
| **Warcraft Town** (every race) | the lot's own kerb, no hue | a pavilion tent with a banner standard and gilt finial |
| **Park** | a low clipped hedge with a gate arch in hue bunting | a bandstand or fountain with hue bunting |

An edge has at most one hue touch; the hue is never the edge's whole colour.

### 6.3 The sign and the centrepiece

- **The sign always shows**, in the lot sign's place and idiom — City's green board, Edo's *kōsatsu*, Sengoku's plank, Park's sign; Warcraft Town inherits City's — with the **group's name** and the **area's agent time**, and no git changes (an area is no repo). There is no setting for it, as the lot's sign has none.
- **At night** the centrepiece and sign light as the lot's sign does per sheet (Warcraft Town by its own night). An empty area still draws ground, edge, centrepiece and sign.

### 6.4 Flags and what stays with the lot

- **Flags stay** on buildings inside an area: the **Group flag** means membership, wherever the building stands.
- **Everything of the lot stays with the lot**: hall, landmarks, power, rally point, suburbs and sign remain on the lot's block. A lot whose chats are all in areas is its hall and landmarks with empty slots. Nothing on the map ties an area's building to its lot (its tag names the folder, as the group tag precedent does); the flow places it in the area, not on the lot.

### 6.5 Map key and map views

- **The Map key** gains one *Area* row per Town sheet, in *Your agents* beside the flag: its swatch the sheet's centrepiece, saying "An area: a group's place; its chats stand here, whatever their folder" in the sheet's words. Park has no Map key, so no row there.
- **Under a Map view**, each building in an area keeps its own lot's tint, through its `plotKey` as lawn buildings do. The area's ground, edge, centrepiece and sign take the plain fade, with no town tint. Flags fade with everything else, never staying in their hue.

### 6.6 Park

- **Park calls an Area a *garden*** in its own words, because Park already calls a lot an *area* (`public/themes/park.js` `copy.lot`). Park's lot word is unchanged; the glossary's Area entry notes the clash. Park's garden uses the shared ground and its own edge, centrepiece and sign above, and its own word in menus, labels and toasts; Park has no Map key.

### 6.7 Goldens

- The fixture gains **one group with an area in slot 4**, holding **two buildings from different lots**. Each Town sheet gets **new shots** — day, a close shot, and one Map view. **Nothing is re-baselined**: the existing goldens stay exactly as they are, and new area goldens are the only additions (`#89`). The prototype query `?prototype=areas` is never set in golden runs.

## 7. What an area needs beyond placement

From *What an area needs beyond placement* ([#91](https://github.com/daedalus1215/Malkuth/issues/91)). All of it is held back; the existing group affordances, §5's gestures and §6's drawing and Map key row are the whole area surface.

- **No Agents list section, axis or badge.** The list already sections by Group by default and shows the group as a chip on rows under other axes; an area is one group's place, so the Groups axis covers it. The group header already frames and lights its members. No area-only marker, and no History or Prompt-history axis.
- **No area console card.** Only Park has a console; it already shows a picked-out group as a grid of its chats and a picked-out hall/lot as its own card. An area card would repeat the group's name, its chats, the agent time already on the sign, and verbs already on the group header and menu.
- **No area hotkey** to frame or cycle areas. Framing stays on the group header and *The map round to them*; control groups cover sets; cycling areas would be cycling groups by another name.
- **No agent time outside the map sign.** The area's agent time stays on its map sign only: no header time, list time, dashboard or History roll-up.
- **Nothing else area-only**: no separate area name (the group's name is the sign), no area menu distinct from the group's, no separate alerts or map-view toggle, no separate area selection surface. Clicking the sign or centrepiece opens the group menu (§5.3), and that is all the click does.

## 8. Settings

From *Making and arranging an area: the gestures* ([#88](https://github.com/daedalus1215/Malkuth/issues/88)) and *What an area needs beyond placement* ([#91](https://github.com/daedalus1215/Malkuth/issues/91)).

**Areas add no setting**: no name, default or place in Options. The existing settings that touch the same ground apply unchanged:

| Setting | Where | Values | Default | Kept |
|---|---|---|---|---|
| **Left drag** | Options, **Game** fieldset (existing) | Selects, Moves the map | Selects | `malkuth.drag`, unchanged |
| **Groups on the map** | Options, **Game** fieldset (existing) | Always, When one is selected | Always | `malkuth.groupsOnMap`, unchanged |

The prototype's three switches — drag out: stays in the area / leaves the group; drop on the ground: joins the group / only onto a building; click the sign: opens the menu / frames them / starts the move — were settled as one fixed behaviour each (§5.1–§5.3), not settings. There is no setting for an area's size, its sign, or any area surface. No new hotkeys or shortcuts.

## 9. Words

From *What an area is: its word, and how it stands to a Group and a Lot* ([#86](https://github.com/daedalus1215/Malkuth/issues/86)), *Making and arranging an area: the gestures* ([#88](https://github.com/daedalus1215/Malkuth/issues/88)) and *How each sheet draws an area* ([#89](https://github.com/daedalus1215/Malkuth/issues/89)).

- **Glossary: Area** (added to `GLOSSARY.md` with this spec): *the place on the map a Group is given; its members' buildings stand there whatever their folder.* A sheet may name it in its own words; **Park calls it a garden**, because Park already calls a lot an *area*. Avoid: *district*, *quarter*, *ward*, *zone*, *spot*.
- **Group menu items** (in **Keep**, after *Rename it*): *Give it an area*; *Move the area*; *Give up its area*; the existing *Break it up (its chats stay)* removes the group and its area too. Where the showing sheet names an area, its word is used: on Park, *Give it a garden*, *Move the garden*, *Give up its garden*.
- **Ground and pointer words:** over an area's ground a dropped building simply lands there (green/red with the reason, as on any lot); only a drop on a member's building joins the group, named as the existing drop targets name it (*Joins \<group>*). **Toasts**, in plain words with **Undo**: *\<Group> has an area*, *\<Group> moved*, *\<Group> gave up its area: its chats went home*, *\<Chat> joined \<Group>*, *\<Chat> went home*, *Moved in \<Group>*, and the plain *Moved* for a building put anywhere else; a set uses the count in place of one chat, as the chat-list spec's toasts do.
- **Sign and Map key:** the sign shows the group's name and the area's agent time; the Map key row is *Area* (Park's word *garden*, with no Park key), saying *An area: a group's place; its chats stand here, whatever their folder* in the sheet's words.

## 10. Held back and out of scope

From the map's **Out of scope** ([#85](https://github.com/daedalus1215/Malkuth/issues/85)), *What an area is* ([#86](https://github.com/daedalus1215/Malkuth/issues/86)) and *What an area needs beyond placement* ([#91](https://github.com/daedalus1215/Malkuth/issues/91)).

- **Nested areas**.
- **Changing the 10×10 block or the cell grid for one sheet only** (ADR 0001); resizing or growing an area, or drawing its ground freely.
- **Auto-sorting chats into areas by topic.**
- **An area spanning boxes** (hub and outposts): an area is kept to one box; each box's areas are its own. It returns only as a fresh effort.
- **Area-only surfaces**: an Agents list section, axis or badge; a console card; a hotkey to frame or cycle areas; agent time outside the map sign; a separate area name, menu, alerts, map-view toggle, History axis or Prompt-history axis.
- **A separate area record, folder, zone or work tally**; an area with its own name, look or settings; changing a chat's lot by being in an area.
- **The prototype's branches and switch bar**: `prototype/area-gestures` is throwaway and never merged; the `?prototype=areas` query stays a golden-stub debugging aid only and is never in a shipped page or a golden shot.

## 11. Reconciliations made while writing this spec

- **"Grouping never moves it" now has one exception.** `docs/specs/chat-list.md` §8.4 says grouping never moves a building; *What an area is* ([#86](https://github.com/daedalus1215/Malkuth/issues/86)) makes a group's optional area move its members' buildings. The spec keeps the old rule for a group without an area and states the exception for one with it. A drop on a member's building still joins the group, and joining a group with an area brings the building into the area.
- **Leaving restores the lot, and the lot Site is untouched.** *What an area is* says leaving sends a building back to its old place; *Where areas stand* ([#87](https://github.com/daedalus1215/Malkuth/issues/87)) settles how: the lot Site is left untouched while the chat is in the area, and the area holds its own places on the group. Both are kept here as two remembered places per chat at most (§2.2, §4).
- **Area is the glossary word; Park's clash is recorded.** Marking tickets said no new glossary term because the term lands with the spec ([#86](https://github.com/daedalus1215/Malkuth/issues/86), [#87](https://github.com/daedalus1215/Malkuth/issues/87)); *How each sheet draws an area* ([#89](https://github.com/daedalus1215/Malkuth/issues/89)) found Park already calls a lot an *area*. The Area entry lands here with the note that Park calls an Area a *garden*, and Park's lot word stays unchanged.
- **No ADR and no new settings, despite the ticket's "settings" ask.** #87 and #89 say no ADR: this extends ADR 0001 without changing it. #88 and #91 settle that areas add no settings, and the prototype's three switches are fixed behaviour; §8 records that plainly rather than inventing names, defaults or places for Options.
- **Clicking the sign and centrepiece.** #89 left what clicking does to #88; #88 settles it as opening the group menu (as right-click does), not framing or starting a move. Framing stays on the group header and its *The map round to them* item, and moving stays on *Move the area* and the whole-area drag (§5.3).
- **The lot's sign sheds light on the area's.** #89 says the area's sign shows the group's name and the area's agent time, in the lot sign's place and idiom; the lot sign already shows a name and agent time today, and an area has no git changes to show. The spec reads this as the lot sign's idiom with the area's own facts and no git line (§6.3).
- **Goldens are new, never re-baselined.** #89 asks for an area shot per Town sheet and says nothing of existing shots; the spec keeps every existing golden and adds the area fixture and shots only (§6.7).
