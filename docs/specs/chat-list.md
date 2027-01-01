# Spec: The chat list, its menu, its groups and your prompts

Charted by the map *Wayfinder: the chat list, its menu, its groups and your prompts*. Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository ([ADR 0002](../adr/0002-malkuth-starts-with-a-fresh-history.md)); a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (Chat, Group, Group flag, Chat menu, Shortcut sheet, Drop target, Lift, Sectioning, Prompt, Prompt history, Site, Lot, Flow, Sheet, Map key, Landmark, Look) are defined in `GLOSSARY.md`.

## 1. What is being built

The **chat list** and everything that hangs off it, in one effort:

- The **Agents** list **sectioned** one axis at a time — groups by default, or project, box, harness, state, or none — with the rail of boxes as a filter of its own.
- The **History** list sectioned one axis at a time with a setting of its own — day by default, or project, harness, how it ended, group, or none.
- One **Chat menu** on a row in either list, on a group's header, on a building on the map, and on several chats picked out at once.
- **Groups of chats** that show on the map: a **Group flag** on each member's building, selection rings, and a group's header lighting and framing its chats.
- The **building drag**: hold a building, lift it, drop it on its lot's ground to move it (kept as a **Site**) or on another chat's building to group the two.
- **Prompt history**: the message box's ↑ and ↓, a browse-and-search popover opened from the box, a chat's prompts following it across `/clear`, and the row's last-prompt line.
- The **Shortcut sheet** brought up to date with the gestures above.

The gestures that exist today are listed in `public/keys.js`; the menu gathers them and never replaces them. Right-clicking a building opens the chat menu; a hall, a landmark and empty ground keep the lot's menu. The lot menu and the Build menu keep every item they have ([#55](https://github.com/daedalus1215/Malkuth/issues/55)). The chat feed is not part of this effort ([#42](https://github.com/daedalus1215/Malkuth/issues/42)), save for the actions §5.9 gives it: a right-click on a message forks the chat up to that message, or rolls a chat back to it.

The prototypes named in this spec are throwaway, on their own branches, never merged: `prototype/chat-menu` ([#49](https://github.com/daedalus1215/Malkuth/issues/49)), `prototype/prompt-history` ([#50](https://github.com/daedalus1215/Malkuth/issues/50)), `prototype/building-drag` ([#51](https://github.com/daedalus1215/Malkuth/issues/51)).

## 2. Architecture: where each part lives

### 2.1 The seam with themes

From *A group's presence on the map* ([#43](https://github.com/daedalus1215/Malkuth/issues/43)) and *Where a dragged building's place is kept* ([#45](https://github.com/daedalus1215/Malkuth/issues/45)).

- **The Group flag is a core feature every sheet supplies.** Each sheet draws its own mark on each member's building — City a pennant, Japan a *nobori* banner, Warcraft Town a pennant on the tower, Park's on the ride — in the group's hue (`lib/groups.js`). Never an outline: a hue outline fights the Field guide's darker-own-colour ink and the state rings at the building's foot. The flag carries no name; the hover and selected tag gets the hue chip the roster rows wear, and that is where the group's name shows. Each sheet supplies its **Map key** row saying what a flag means.
- **Placement on the lot is the flow's.** The Town flow exposes the move (`moveAgent`, `agentSiteAt`) to Japan and Warcraft Town exactly as it does to City, and each sheet draws the footprint ghost and the dashed footprint its own way on the shared placement. On Park the drag moves the chat's ride, kept in Park's ride record as today. Nothing drags a whole town; *Move the hall* stays in the lot menu.
- **The sheet's word is used everywhere the menu, cue and toast name a building** — tower, machiya, yagura, works, ride — as the showing sheet gives it (`copy`). Park has no building look, so *Its look…* is absent there.
- **A subagent's building counts as its chat's** on the map: a drop on the small copy beside a chat is a drop on the chat, and the copy opens the chat's menu. Subagents can't be dragged; they aren't chats in either list.

### 2.2 What the server keeps and writes

From *What prompt record the server already keeps per chat* ([#48](https://github.com/daedalus1215/Malkuth/issues/48)), *Does a chat's prompt history follow it across /clear* ([#53](https://github.com/daedalus1215/Malkuth/issues/53)), *What dropping a building on another does* ([#44](https://github.com/daedalus1215/Malkuth/issues/44)) and *Where a dragged building's place is kept* ([#45](https://github.com/daedalus1215/Malkuth/issues/45)).

**No new prompt store is built.** The days (`lib/day.js`) already keep every harness's prompts per session key, never pruned; the live feed and `memory.json`'s `lastPrompt` hold less. Four small additions stand on what exists:

1. **The cut.** The stored turn keeps **4000 characters** — the feed's own cut (`lib/claude.js:309`) — instead of 600 (`lib/day.js:114`). The `.md` digest still prints 600 and the reply stays 800.
2. **A text-bearing range route.** One route returns a range of days' turns with their text, as `/api/day` does for a single day; `/api/week` and `/api/metrics` keep stripping text. The popover and the row's last-prompt line read it.
3. **A succession record.** On a key change under the same pid (`/clear`, `/resume`) the server writes old key → new key into a `succession` map in `memory.json`, beside the names and kept as long as they are (`NAME_KEEP_MS`, 60 days), chained through repeated clears. It is written where `memory.follow` and `orders.follow` already run (`server.js:273-278`), and only when the new key is fresh: a `/resume` onto an older session keeps that session's own prompts, unspliced. The folder-restart half is a **Group**'s rule only (`lib/groups.js:111-126`): a new session in a gone member's folder, started after it was last seen, in no chat of its own, takes its place. One follow rule, shared with groups.
4. **Sites and groups' keys.** A site follows the chat's new key server-side next to the name's follow (`lib/state.js` `follow`), by the same restart rule. `/api/groups` accepts a History key as a member, taking its folder from the History row; the 60-day keep runs from when it was grouped.

**The last-prompt copy.** At succession the old record's `lastPrompt` is copied onto the new key when the new key has none, so the row, *Copy its last prompt*, the building's tag and the menu's title block keep the chat's last prompt until it says something new. A cleared session therefore counts as worked before it does anything (`lib/state.js:86-87`); harmless, its building already stands.

The feed is not changed: every harness already pushes each prompt as a `kind: 'user'` event cut to 4000 characters, and `digestSession` turns those into the days' turns.

### 2.3 The client

- **The lists** (`public/panel.js`, `public/app/chrome.js`, `public/app/groups.js`, `public/app/boxes.js`) render sections, folds, headers and chips for both lists; one per-axis fold store replaces `malkuth.groupFold` and `malkuth.boxClosed`.
- **The chat menu** is one module reached from a row in either list, a group's header, a building on the map, and a picked-out set; it opens on right-click or Shift+F10 / the Menu key.
- **The drag** lives in `public/world/input.js` and `public/world/drawing.js` over the flow's placement (`public/townflow/placement.js` `moveTo`, `lib/towns.js` `sites`).
- **Prompt history** lives in the message box (`public/panel.js`, `public/history.js`): `PromptHistory` gains `picked` for a picked prompt and the draft it replaced; the popover is a new panel module over the box; the row's last-prompt line is part of `rowHtml`.
- **The shortcut sheet** is `public/keys.js`, updated in place ([#55](https://github.com/daedalus1215/Malkuth/issues/55)).

### 2.4 Build order

Each step is a slice that leaves the app working:

1. The server additions: the 4000 cut, the range route, succession and the last-prompt copy, History keys in groups, sites following the chat.
2. The lists: live sectioning and the rail filter's migration, then History sectioning.
3. The chat menu and the pick-out selection in both lists.
4. Group flags on the map, the Map key row, selection rings and header hover/click.
5. The building drag, the drop rules, sites, and *Move its building* in the menu.
6. Prompt history: the message box's ↑/↓ over the chain, the popover, the row's last-prompt line, and the shortcut sheet.

## 3. The Agents list: sectioning

From *Sectioning the list by one axis: what each axis shows* ([#46](https://github.com/daedalus1215/Malkuth/issues/46)).

### 3.1 One axis, chosen on the list and in Options

- The Agents list is cut by **one axis at a time**: **groups** (default), **project**, **box**, **harness**, **state**, or **none**.
- The axis is picked from a compact control in the bar over the list — *Sections: Groups ▾* — and the same choice sits in Options under an **Agent list** fieldset.
- The default is **groups everywhere**. With no groups made, that is a plain list with no headers. Users with outposts, who got box sections by default before, get groups too and can pick box.

### 3.2 Box is one axis; the rail is a filter

- Today's *Agent list: a section per box / a rail / all together* (`store.boxLayout`) splits in two:
  - **sectioning by box** is the box axis, joined by the other axes;
  - **the rail of boxes** becomes its own on/off setting that only decides which box's chats are in the list — one picked, or all — with whatever axis is chosen sectioning what's in it. "Rail with all picked gives box sections" goes.
- **Migration** from the saved `malkuth.boxLayout`: `sections` → axis `box`, rail off; `rail` → rail on, axis `groups`; `mixed` → axis `none`, rail off. No saved value → axis `groups`, rail off.
- *With the rail, the map shows* (only the picked box / every box) stays as it is.

### 3.3 One header shape

- Every section header carries the **fold caret**, the **worst-state dot**, the **name** and the **count**; a box or group header keeps its hue.
- Extras by axis:
  - **box** and **project** headers get the **+** for a new agent there — on the box, or in the lot's own folder as the lot menu's *New agent here*;
  - a **group** header keeps rename on double-click (and its ⧉ and ×, as today);
  - **harness** and **state** headers get nothing more;
  - the box header's word tally ("3 agents · 1 needs you") moves into the header's tooltip.

### 3.4 Order of sections and rows

| Axis | Section order |
|---|---|
| groups | groups in the server's order, then *Not in a group* at the tail |
| project | by name; a section is a **Lot** as the map cuts lots (`lib/lots.js`): a repo's worktrees and subfolders under the repo, joined folders under the lot they joined, named as the lot's hall is |
| box | this box first, then as configured |
| harness | by name |
| state | needs you, done, error, working, idle, then asleep |
| none | one list, no headers |

Within a section, rows keep the state-then-recency sort (`public/panel.js` `rosterOrder`). An asleep chat sits in its section under every axis; under state it is an **Asleep** section at the tail.

### 3.5 Folds

- Which sections are folded is kept **per axis** in this browser. Today's `malkuth.groupFold` and `malkuth.boxClosed` become one store keyed by axis, so switching axes brings back how each was left.
- A folded section still shows its **rows that need you** under every axis.
- Keys: `1`–`9`, Tab and `N` number rows in the order shown, section by section, skipping a folded section's hidden rows (`store.order`), as today.

### 3.6 Group chips

When the axis is not groups, a grouped row wears its group's chip, and the strip of group chips stands over the list, as today when boxes are sectioned.

## 4. The History list: sectioning of its own

From *Does the History list get sectioning of its own* ([#54](https://github.com/daedalus1215/Malkuth/issues/54)) and *What the chat menu offers a past session* ([#47](https://github.com/daedalus1215/Malkuth/issues/47)).

### 4.1 Axis and control

- History is sectioned by **one axis at a time** with its own setting, separate from the Agents list's: **day** (default), **project**, **harness**, **how it ended**, **group**, or **none**.
- On the History panel the choice is `Sections: Day ▾` beside the filter; the same choice is the *History sections* select in Options.
- There is **no box axis** while outposts do not feed History, and there is **no numbered keys or legend** in History.
- Sectioning adds **no keys** to History, and folding changes no keys anywhere.

### 4.2 Day and outcome sections

- Under **day**, a session files under the **day of its last activity**, not the day it started. Day headers read Today, Yesterday, then the weekday and date; days run newest first.
- Under **how it ended**, sections run in this order: **Running**, **Asked you**, **Was waiting on you**, **Error**, **Stopped mid-task**, **Interrupted**, **Finished**. A running session sits under Running; the rest under their outcome as the History row's outcome tag names them today.

### 4.3 Headers, order and folds

- The header is **caret, name, count** — no hue, no +, no rename. The row's outcome tag stays as it is.
- Section order by axis: day newest first; project by name; harness by name; how it ended in the order above; group in the server's order with *Not in a group* at the tail. Within a section rows keep the list's recency order.
- Folds are kept per axis, **with no needs-you show-through**: a folded History section shows only its header.

### 4.4 The filter and grouping

- The filter narrows **within** the sections and hides a section left empty.
- **Any History row can be grouped**, not only a sleeper: *Put it in a group* and *Take it out of its group* are on every past row ([#47](https://github.com/daedalus1215/Malkuth/issues/47)). Under any axis but groups, a grouped row wears its group's chip, and the group's section under the groups axis has the same header shape as the rest.

### 4.5 Selection and keys

- History keeps **click**, **Ctrl+click** multi-select, its **chat menu**, and **Shift+F10 / the Menu key** on the selected chat, as settled in §5.
- The two lists never hold separate selections: picking in one clears the other (§5.8).
- `1`–`9`, Tab, J/K and N stay the live list's alone.

## 5. The Chat menu

From *The chat menu* ([#49](https://github.com/daedalus1215/Malkuth/issues/49)), *What the chat menu offers a past session* ([#47](https://github.com/daedalus1215/Malkuth/issues/47)) and *The shortcut sheet and the lot and Build menus* ([#55](https://github.com/daedalus1215/Malkuth/issues/55)).

### 5.1 One menu, one rule for what doesn't apply

- The chat menu is the **one menu** on a live row in Agents, a past row in History, a group's header, a building on the map, and several chats picked out.
- An item that can **never** apply to a past session (*Mark it unread*, *Stop it*, *Move its building* when it has no building) is **hidden**. An item that applies in principle but can't right now (*Resume it here, in its terminal* with no terminal kept, *Focus its terminal* likewise, a folder action with the folder gone) is **greyed**, with the reason in its tooltip.
- **The menu follows the chat, never the list.** A running session's History row (it carries the live id) gets the live menu, identical to its Agents row. A sleeper (a session left over from before a restart, which sits in both lists today) gets the past-session menu in both lists and on its building.
- A past session's menu opens with **Resume it** (a new terminal in its folder, as the panel's button does today, `lib/sessions.js` `resumePlan`, all five harnesses), **Resume it here, in its terminal** and **Fork it** (a new chat carrying the parent's transcript, launched the same way; greyed when the harness can't fork or its transcript is gone, `lib/sessions.js` `forkPlan`). A live row has **Fork it** too — a running chat forks as well as a past one (§5.9) — and no resume items; its first item is *Write to it*. A cleared chat's old key is a past session like any other: *Resume it* forks a fresh process on the old transcript while the live chat carries on, with no special case and no warning.

### 5.2 Shape and wording

**Variant B, Headed** (`prototype/chat-menu`, `public/app/prototype-chat-menu.js`) wins.

- A **title block** first: the chat's name with its state dot; a line of state and folder; how long it has worked — the time it was actually busy (thinking, tools, writing back), not the idle waits — when it has; its last prompt in quotes, one line, cut.
- Below it the items in named parts with small uppercase headings: **Now**, **Keep**, **Group**, **Copy**, **Folder**, then two unheaded parts for the building and the end. The key sits on the right of an item that has one; every item with a key shows it.
- Greyed items keep their place with the reason in the tooltip; hidden ones leave no gap.
- **Every item is a verb and "it"**: *Write to it*, *Its terminal*, *Focus its terminal*; *Pin it* / *Unpin it*, *Mark it unread*, *Rename it*; *Put it in a group* ▸ / *Move it to a group* ▸ and *Take it out of \<group>*; *Copy its last prompt*, *Copy its session id*; *A terminal in its folder*, *Open its folder*, *New agent in its folder*; *Move its \<building>* and *Its look…* in the showing sheet's word (§13); *Stop it*.
- The group submenu lists the groups with their hue dots and *A new group…* last.

### 5.3 A live row's items

| Part | Items | Notes |
|---|---|---|
| Now | Write to it · Its terminal · Focus its terminal · Fork it | `Write to it` is first; `/` or `I` writes; `T` its terminal; `F` focuses its terminal; *Fork it* forks the chat, running or not (§5.9) |
| Keep | Pin it / Unpin it · Mark it unread · Rename it | `Shift+P`, `U`, `F2`; *Mark it unread* is hidden on past rows |
| Group | Put it in a group ▸ / Move it to a group ▸ · Take it out of \<group> | the submenu lists groups with hue dots and *A new group…* last |
| Copy | Copy its last prompt · Copy its session id | |
| Folder | A terminal in its folder · Open its folder · New agent in its folder | `O`, `L`; greyed with the reason when the folder is gone |
| Building (unheaded) | Move its \<building> · Its look… | *Move its building* starts today's click-to-place flow; *Its look…* is absent on Park |
| End (unheaded) | Stop it | |

### 5.4 A past session's items

- Opens with **Resume it** (in bold), **Resume it here, in its terminal** (greyed when its terminal is closed) and **Fork it** (greyed when Hermes, or when its transcript is gone).
- Then *Pin it*, *Rename it*; the group items; the copy items; *Focus its terminal* (greyed likewise) with the folder items.
- *Move its \<building>* for a sleeper; *Its look…* where the sheet has one.
- At the tail, for a sleeper: *Put it to rest · its \<building> stays standing*; once rested: *Demolish its \<building>* (Park: *Take the ride down*). A **log-only** row (a History row with no sleeper record: nothing to put to rest, no building) has no building or tail items.
- History gains no hide-this-row action in this effort.

### 5.5 A group's header

| Part | Items |
|---|---|
| Now | Open the group: its chats side by side · Open it stacked, two high · The map round to them |
| Keep | Pin its chats (n) · Rename it |
| End | Stop its chats · Break it up (its chats stay) |

Items that need running chats grey out when the group has none.

### 5.6 Several picked out

The title says ***n* picked out**.

- **Now:** *Write to all n* (greyed when some aren't running), *Resume the n that aren't running*, *Open them side by side*.
- **Group:** *Group them* / *Move them to a group* ▸ / *Take them out of \<group>* when all are in one.
- **Keep:** *Pin all n*.
- **Copy:** *Copy their last prompts*.
- **End:** *Stop the n running*.

### 5.7 Where it opens, and the keyboard

- **A row in either list** — and a row of the **Day tab's**, which is the only list an outpost's past sessions are in — by right-click, or **Shift+F10 / the Menu key** on the selected chat's row. A Day row whose session is done with opens the past session's menu, so its building can be taken down from there, whether or not the theme draws it (Matter keeps only each lot's latest three).
- **A group's header**, by right-click, and on the header's own menu items (§5.5).
- **A building on the map** (a subagent's copy counts) opens its chat's menu, the same as its row. A **hall, a landmark and empty ground** keep the lot's menu; the lot menu is unchanged ([#55](https://github.com/daedalus1215/Malkuth/issues/55)).
- **Keyboard:** Shift+F10 or the Menu key opens the menu beside the selected chat's row; ↑↓ move, → opens a submenu and ← closes it, Enter runs, Esc closes, and a typed letter jumps to the next item starting with it. Any item the menu does that has a key shows that key.

### 5.8 Selection and the two lists

- **Ctrl+click** rows in **either** list picks several out: there is one selection across the two lists, a chat is in one group at most, and picking in one list clears the other ([#47](https://github.com/daedalus1215/Malkuth/issues/47), [#55](https://github.com/daedalus1215/Malkuth/issues/55)).
- A box select or a control group on the map picks several out too; right-clicking a selected building or opening the menu on the pick-out gives the same *n picked out* menu ([#49](https://github.com/daedalus1215/Malkuth/issues/49)).
- *Put in a group* / *Group them* acts on the picked rows as the list's **Group them** does, naming the new group at once.
- **The list follows the chat you pick.** Selecting a chat anywhere — the map, the keys, the console, a pinned chat coming to the fore, a row of either list — scrolls the Agents list the least it takes to bring that chat's row into view. It only scrolls: it never opens a folded section, switches the list's tab or moves the rail to another box, so a chat whose row the list isn't showing is left alone.
- **It follows the chat the keys go to as well.** Clicking into a pinned chat, or `,` / `.`, brings that chat's row into view, and that row wears a **bold accent edge** — the ring its window wears — so it reads as the chat the keys go to even when it isn't the selected one (the selection keeps its own tint).

### 5.9 Forking and rolling back a chat

**A fork is a new chat that carries the old one's history.** The parent is left alone: its transcript, its id and its history are as they were, and the fork opens as a chat of its own, in the parent's folder (`homeCwd || cwd`), not in the parent's group.

**A rollback rewrites the current chat in place instead.** Its session id, row, title, group and pins stay as they were. *Roll back to before that message* drops the chosen message and its tail from the conversation only; *Roll back chat + files to before that message* also restores files that tail changed — opencode's service and claude's own `--rewind-files` can restore files, so for a grok or omp chat that item is greyed. Both ask for confirmation. An opencode chat stages and commits its own revert boundary; a grok chat's transcript is cut in place up to the chosen message, and an omp chat's session file and a claude chat's transcript are cut in place the same way — omp's cut keeps every entry before the message, its header and file name with them — and a chat that was running is stopped first and brought back up on the cut history under the same session id. An omp chat comes back up with `omp --resume`, which (unlike `--restore`) does not carry on the turn the cut interrupts. Claude's files restore runs claude's `--rewind-files` **before** the cut, at the user message that starts the cut's turn (the cut message itself when it is a prompt): the message and its file-history snapshot have to still be in the transcript, and a failed restore leaves the chat untouched to retry. They are greyed with the reason when the message has no locator, the session is missing, another harness is in use, opencode is busy, or the service has just refused the action.

- **From the chat menu**, *Fork it* is on a live row and on a past one (§5.3, §5.4). A running chat forks as well as a past one.
- **From the feed**, a right-click on a message opens its own menu: *Fork it* (the whole chat), *Before that message* (a fork of the chat up to that message), and the two rollback actions. Every cut keeps everything **before** that message and drops the message itself and everything after it. Cut and rollback items are greyed when the message has no place to cut at.
- **Each harness forks its own way** (`lib/sessions.js` `forkPlan`): opencode asks its service to fork the session (`POST /api/session/<id>/fork`, with the message when there is one); Claude forks its own session (`claude --resume <id> --fork-session`), and for a cut the transcript is copied up to the message into a new session of its own, the parent's file untouched; omp and pi get a new session file beside the parent's, the parent linked in its header, and for a cut only the entries before the message are copied.
- **Hermes can't fork**: the item is greyed, with the reason in its tooltip. opencode, grok, omp and claude can roll back in place (`lib/sessions.js` `rollbackPlan`): opencode's service stages `POST /api/session/<id>/revert/stage` with `files` false or true, then commits it; a failed commit is cleared where possible. cursor-agent has no rewind of its own, so a grok chat's transcript is cut in place up to the chosen message (`lib/grok.js` `cutTranscript`), a live chat's process stopped before the cut and resumed after it. omp's own rewind branches into a new session, so an omp chat's session file is rewritten in place up to the chosen message instead (`lib/sessions.js` `ompCutSession`), the same cut lookup a fork uses: a live chat's process is stopped before the rewrite and the session reopened from the same file with `omp --resume`. Claude has no rewind of its own for a live session either, so its transcript is cut in place the same way, the records kept as claude wrote them under the session's own id (`lib/sessions.js` `claudeRollbackCut`); with files, claude's `--rewind-files` runs before the cut. Cursor's IDE chats are refused: Cursor keeps them in memory and could write the tail back. Live and dormant Malkuth trackers start a fresh feed epoch after the rewrite.

## 6. Groups of chats: presence on the map

From *A group's presence on the map* ([#43](https://github.com/daedalus1215/Malkuth/issues/43)).

### 6.1 Setting and mark

- A group shows on the map **all the time**, and a drop is confirmed on the spot. Setting: **Groups on the map: always / when one is selected**, default **always**. Under *when one is selected*, only the group of the selected chat shows its flags.
- On the map each member's building wears its sheet's **Group flag** in the group's hue (§2.1). Never an outline. The flag carries no name; the hover and selected tag gets the hue chip the roster rows wear, with the group's name. The **Map key** gets a row saying what a flag means.

### 6.2 Selection lights the group

- Selecting one member puts a **lesser ring in the group's hue** on every other member, and the minimap rings them too, as a control group's pick-out does today (`public/world/pieces.js`, `public/world/camera.js`). The selected one keeps its own full ring.

### 6.3 The list and the map

- **Folding** a group's section changes nothing on the map.
- **Hovering** a group's header in either list lights its members with the lesser rings; **clicking** the header pans the camera round to all of them, as a control group pressed twice does (`camera.js`), and the caret folds it ([#55](https://github.com/daedalus1215/Malkuth/issues/55)).

### 6.4 Across lots and boxes

Nothing is drawn between members on different lots, or between an outpost's lot and a local one. Each wears its flag; the camera frames them on request.

### 6.5 Under a map view (V)

The flags fade with everything else, never staying in their hue.

## 7. The building drag: hold, lift, drop

From *The building drag: hold, lift, drop* ([#51](https://github.com/daedalus1215/Malkuth/issues/51)).

### 7.1 The hold

- A left press on a chat's building, **no modifier**, held still for **350 ms**, lifts it; a ring fills under the pointer over those 350 ms, so a hold shows it's doing something.
- A press that moves before the hold is up is a box or a pan, as today and as the *Left drag* setting says; a press-and-release is the click it always was. There is no grab-at-once.
- Trackpad: click and hold. Touch stays in the fog.

### 7.2 Lifted

- The building itself rides under the pointer, **half-seen and floating a little**, with a dashed footprint left where it stood; the cursor is a grabbing hand. Not lift-in-place: a lone footprint under the pointer would read like the Build menu's placing, which this isn't.

### 7.3 The ground cue

- The footprint goes **green** where the set can land and **red** where it can't, with the reason beside the pointer while it's red (another lot, a hall, a landmark), so you know before you let go.
- A drop on red is silent: the building goes home, no toast. A drop on green moves it, with the toast and Undo from §9.

### 7.4 The building cue

- Over another chat's building (a **Drop target**, §8.4) the target rings in its group's hue, or the selection colour when it has none, and the pointer label names the result: *Joins \<group>*, *A new group of the two*.
- A hall, a landmark and an ended session's building aren't targets and show red.

### 7.5 Esc and right-click

Esc or right-click while lifted drops the set back where it was, **silently**: nothing changed, so no toast. The toast with Undo is for a drop that moved or grouped something.

### 7.6 Selection and sets

- Lifting leaves the selection alone, and so does dropping: a click selects, a hold moves, the two don't mix.
- A lifted building that is in the selection takes the rest of the selection **on its lot** with it, keeping their arrangement, and the set lands together or not at all; one that isn't in the selection lifts alone; selected mates on other lots stay where they are.

### 7.7 Pan and zoom

No edge pan while lifted (the view doesn't scroll; a move still lands only on its own lot, and another lot is red ground unless over a building it can group with); the wheel still zooms, and the lifted set follows the pointer.

### 7.8 Settings

None. One fixed gesture; the *Left drag* setting (select or pan) stays the only hand setting. The hold length, hold-versus-grab and lift-versus-carry are not settings.

## 8. The drop rules

From *What dropping a building on another does* ([#44](https://github.com/daedalus1215/Malkuth/issues/44)).

### 8.1 One rule

**The dragged chat ends up wherever the target is.**

- Dropped on a building whose chat is in a group, it **joins that group**, leaving its own.
- Dropped on one in no group, **a new group of the two**, the dragged chat leaving any it was in.
- Both already in the same group: nothing, the building drops back.
- Two groups are never merged by a drag; to grow a group by an outsider, drag the outsider onto a member.
- A group left with one member, or none, stays until it's broken up, as the list leaves it today (`lib/groups.js`, `take`).

### 8.2 Naming

A new group gets the auto name (`Group N`) and its header in the list goes straight into rename, exactly as *Group them* does (`public/app/groups.js`, `makeGroup`). No dialog on the map; with the list hidden, a toast says what was made.

### 8.3 No drag-out on the map

Leaving a group is the chat menu's job (and the list's "no group" chip). A drop on empty ground within the lot is a move (§9); there is no Shift-drop.

### 8.4 Not targets, and what counts

- A **hall**, a **landmark** and an **ended session's building** are not targets: nothing happens, the building goes back to where it was lifted, and none lights as you pass over it. (An ended session's building shows red.)
- A **subagent's building counts as its chat's**: dropping on the small copy beside a chat is dropping on the chat. Subagents can't be dragged.
- **Across lots and boxes** is allowed, since groups already span both. The dragged building goes back to its own lot's spot afterwards: grouping never moves it.

### 8.5 Undo, not confirm

After a drop that changed a group, a toast says what happened ("Alpha joined Review pass") with an **Undo** that puts the chat back in its old group, or none. No confirm dialog.

### 8.6 Asleep and ended

A **sleeping** chat's building, where the sheet draws it, is a target and can be dragged. A session that has **ended** is neither.

## 9. Where a dragged building's place is kept

From *Where a dragged building's place is kept* ([#45](https://github.com/daedalus1215/Malkuth/issues/45)).

### 9.1 Nothing new is kept

A building dropped on empty ground is kept as the panel's *Move* keeps it today: a **Site** — the block it stands on (its own lot's, another project's, or an area's), an offset from that block's corner, and the look that block's zone gives it — the same record that keeps a finished agent's tower standing, in the server's town (`lib/towns.js` `sites`, `public/townflow/placement.js` `moveTo`), so every page and sheet sees it. The blocks' relayout goes round a site wherever it stands: a sited building stays put, newcomers take the stations round it, and a moved block carries the sites on it. A site put on purpose outside the block its chat belongs to (its lot, or its group's area) is marked *free*, so it stands there even in a group with an area; joining such a group, or the group gaining an area, lets go of the mark and it walks in.

### 9.2 Any lot's ground, any zone

A building goes anywhere on any lot's block or the lawns round any lot, in any zone, and on an area's ground — beside buildings of other projects and other groups, its own project and group unchanged (a drop on a building still groups, §8). A drop that is neither a target nor a free place goes back too, with the reason as a toast. Changing a chat's lot stays the lot menu's *Join onto…*; where its building stands is its own.

### 9.3 Placement is the flow's

Japan and Warcraft Town expose the move exactly as City does (`moveAgent`, `agentSiteAt`), each drawing the footprint ghost its own way on the shared placement. On Park the drag moves the chat's ride, kept in Park's ride record as today. Nothing drags a whole town; *Move the hall* stays in the lot menu.

### 9.4 It follows the chat

A site is keyed by session key. It now **follows the new key** server-side next to the name's follow (`lib/state.js` `follow`), and a restart follows the group's rule (`lib/groups.js`: a new session in the gone member's folder, started after it was last seen, in no site of its own, takes its place). One follow rule, shared with groups.

### 9.5 No clock

A site is kept for good, as today. The 60-day clock stays the group's; a site goes only when its rested tower is taken down from History (*Demolish its \<building>* / *Take the ride down*).

### 9.6 Several together

When the dragged building is part of the current selection (a box select, a control group, a group picked out from the list), every selected building lifts and drops with it, on any lot, keeping their arrangement, each kept as its own site. **All or nothing**: if one has no free spot, the ghost shows it and the set goes back.

### 9.7 Undo, and the menu

- A move ends with the toast-with-Undo a grouping drop has; Undo puts the building (or the set) back on its previous spot, or its station if it had none.
- The chat menu gains ***Move its \<building>***, starting today's click-to-place flow; the panel's *Move* stays. The drag is the direct way, the menu's the way without a mouse.

## 10. Prompt history

From *What prompt record the server already keeps per chat* ([#48](https://github.com/daedalus1215/Malkuth/issues/48)), *Does a chat's prompt history follow it across /clear* ([#53](https://github.com/daedalus1215/Malkuth/issues/53)), *The prompt history popover* ([#50](https://github.com/daedalus1215/Malkuth/issues/50)) and the map's settled notes.

### 10.1 What a prompt is

Every `kind: 'user'` turn except `!` shell lines (`lib/claude.js:287-289`, `lib/pi.js:290`); slash commands are already `kind: 'system'`. Prompts typed in the terminal, typed in the panel and sent as orders all count; subagent transcripts never reach the days (`lib/sessions.js:123-140`). Repeats stay separate entries with their times; ↑/↓ goes on de-duping as today. The stored prompt keeps 4000 characters (§2.2); the `.md` digest still prints 600.

### 10.2 One chat across sessions

- On `/clear` or `/resume` the succession record joins a chat's sessions (§2.2). A **grouped** chat also joins a folder restart by the group's rule; an ungrouped chat's folder restart is a new chat, as its name, orders and site already are.
- **The all-chats view is one entry per chat**: a chat's prompts across its sessions appear under its current name, interleaved by time. Clears from before the record existed cannot be joined and stay separate.
- **How much ↑ loads**: the chain's **newest 200** on open, with what you send appended; the popover is where you browse further.

### 10.3 The message box's ↑ and ↓

The box's ↑ steps back through what you said one at a time (again for older; ↓ back forward to your draft). It loads the chat's newest 200 of its **Prompt history** (the chain of §10.2); what you send is appended. A picked prompt (§10.4) enters the box as the newest thing said, so ↑ steps back from it and ↓ past it brings back the text it replaced (`PromptHistory.picked`).

### 10.4 The popover

A popover over the message box, opened by a caret and by **Ctrl+↑**, newest first with day headers, searching as you type, a two-way switch between this chat and all chats, and a pick that replaces the box's text and leaves what it replaced as the draft ↓ brings back.

**How it opens.**

- A caret (`⌃`) at the left of the message box, before 📎, the same 36 px as the attach button: it is about the box's text, so it sits with it, not with Send. Its tooltip names the key.
- The key is **Ctrl+↑** from the message box: ↑ alone still steps back one prompt, Ctrl+↑ opens the browse of them all. Ctrl+R was never a candidate (the browser reloads); Ctrl+Shift+H and Alt+↑ lost — the first to a three-key chord beside a plain H that already means History, the second to text fields and IMEs that take Alt+↑.

**Searching as you type.**

- The search field takes the focus when it opens, so the first thing typed is the search. It filters on the prompt's text, case-insensitively; in the all-chats view it matches the chat's name too (the chip on each row), so "wayfinder" finds that chat's prompts without knowing what you said.
- It filters the rows already in hand: no request per keystroke.
- Newest first, under a **header for the day** (Today, Yesterday, then the weekday and date). The setting **Day headers** turns them off; with the header off the rows run on.

**The switch.**

- Two buttons at the top, ***This chat*** (the default) and ***All chats***; it opens on the chat whose box it came from.
- *All chats* is **one list interleaved by time**, each row carrying its chat's name and, for a grouped chat, its hue — not a section per chat: you are looking for something you said, and the chat is how you recognise it.
- *This chat* walks the chat's sessions: for a grouped chat, its group's members; for any other, the succession record (§10.2). The heading says the chat, its project and how its sessions are joined.

**What a pick does.**

- It **replaces** the box's text, puts the cursor at the end, and closes the popover.
- What it replaced is not lost: the picked prompt goes into the box as the newest thing said, so ↑ steps back from it to the prompt before, and ↓ past it brings back the text it replaced — the box's own draft rule, applied to a pick (`PromptHistory.picked`).
- *Append after what's there* was the other way and lost: building a message from two prompts is rare next to asking the same thing again, and a click that looks final shouldn't quietly add.

**The shape.** The popover won over the sheet (a dialog with a scrim) and the drawer (full panel width, dense): it stays with the box it belongs to, keeps the feed readable behind it, and is as wide as the message box, so nothing moves when it opens.

**The store and the count.**

- Read from the days through the **text-bearing range route** (§2.2), one call for the range in hand, not one per keystroke.
- The newest **200** rows; the count at the foot says how many there are ("newest 200 of 545"). `!` shell lines are out; repeats stay, each with its time.

### 10.5 The row's last-prompt line

The map's settled notes: *A row keeps one last-prompt line that expands to the last three; the menu gains Copy last prompt.*

- Both lists' rows keep **one last-prompt line**, cut to one line with an ellipsis, under the row's activity line.
- Pointing at the line (or, on touch, tapping it) **expands it in place to the chat's last three prompts**, newest first, each with its time; leaving (or tapping again) folds it back.
- The three come from the same record the popover reads (§10.4): for a running chat the newest prompts of its **Prompt history**; for a past row the newest of its days' sessions.
- *Copy its last prompt* on the menu takes the newest of them.

## 11. The Shortcut sheet, the lot menu and the Build menu

From *The shortcut sheet and the lot and Build menus, now the chat menu and the drag exist* ([#55](https://github.com/daedalus1215/Malkuth/issues/55)).

### 11.1 The sheet updates in place

`public/keys.js` keeps its **eight sections and their order**; the new gestures join the section they happen in, in the sheet's own voice. These rows are the whole change; every other row stays as it is.

**On the map**, in this order (Click and Shift + click move in beside the hold, and the two right-clicks split):

| Gesture | What it does |
|---|---|
| Click a building | select an agent |
| Hold a building still | lift it: a ring fills under the pointer, then it rides with it; a selected one takes the selection too |
| Shift + click | add an agent (or a hall's agents) to the selection, or take it out |
| Drop it on the ground | move it there: any lot's ground or lawns, any zone, or an area's ground; where it can't go, it goes back |
| Drop it on a building | group the two chats: join its group, or a new group of the two |
| Esc or right-click while lifted | drop it back where it was |
| Click a hall | select the lot's agents (again: the lot's menu) |
| Click an empty lot | its menu: new agent, terminal, moving it |
| Right-click a building | its chat menu |
| Right-click a hall, a landmark or empty ground | the lot's menu |

Then the Left drag, Shift + left drag, Right / middle drag, Wheel, `0`, `V`, `Shift+K`, car/bus/lorry and `Space` rows as they are.

**The selected agent**, among its rows:

| Gesture | What it does |
|---|---|
| ↑ | what you said before, one at a time (again for older; ↓ back to your draft) |
| ⌃ at the box's left or Ctrl+↑ | the prompt history: search what you said, this chat or all chats; ↑↓ to pick, Enter puts it back |
| Shift+F10 or the Menu key | its chat menu (also a right-click on its row) |

The rest of the section stays as it is.

**Groups of chats:**

| Gesture | What it does |
|---|---|
| Ctrl+click rows in either list, then Group them | make a group of those chats, and name it (one selection across the two lists; a chat is in one group at most) |
| Right-click a group's header | its menu: open it, pin its chats, rename it, break it up |
| Click a group's header | the map round to its chats; its caret folds it (a folded group's chats that need you still show) |

The drag-a-row, double-click rename, ⧉ and × rows stay. The header click row is brought in line with *A group's presence on the map* ([#43](https://github.com/daedalus1215/Malkuth/issues/43)): the header frames its chats, the caret folds.

### 11.2 The lot menu keeps every item

The lot's menu is about the lot: **New agent here**, **Open terminal here**, **Move the hall** (the whole lot), **Rally point / Clear it**, **Take down *n* rested buildings**, **Clear lot**, **Join onto…**, its folders and joined lots, zone, power, landmarks where the theme has them, and the views. The chat menu's *Move its building* moves one chat's building (or ride), and the drag is the direct way; neither replaces *Move the hall*. *Join onto…* stays the only way a chat's lot changes, and grouping a drop on another building never moves the dragged chat to that lot.

*Take down n rested buildings* is the lot's own bulk take-down (§11.4): every building of a session done with that stands there, asked for at once. It counts them whole — not as the theme draws them, so a lot Matter shows three cells of still says how many really stand — and it never stops a live agent, so it is there on a lot a live agent is on, where *Clear lot* can't be.

### 11.3 The Build menu is unchanged

The Build menu is only what you build that isn't a chat — the park's scenery and rides, a town's pieces. `B` opens and closes it, numbers pick, Esc closes.

### 11.4 Lots picked out, and what a set of them can be cleared of

**Picking lots out.** A drag box over the map picks out the lots its box covers (`world/drawing.js` `lotsInBox`), along with the chats in it; **Shift+click** a lot's ground adds it to the pick-out or takes it out again. A picked-out lot wears the same picked mark as a hall picked out by its own click. Picking a chat out, or picking a lot's hall, lets the pick-out go; so does *Clear selection*.

**Their menu.** A right-click on any lot of the pick-out opens the set's menu. It takes precedence over a chat's menu there — a building of a session done with is what its actions act on, so a drag across a town (which picks its chats out too) still asks for its lots — unless the building under the pointer is a **live** chat that's picked out, whose *n picked out* menu is about the chats (§5.6). It says what the set holds — *n empty · m with k rested buildings · j with live agents* — and then:

| Item | What it does |
|---|---|
| **Clear *n* empty lots** | the lots with no live agent and nothing standing, off the map (`/api/lots/clear`, one lot at a time). Greyed when there are none. |
| **Take down *n* rested buildings** | every building of a session done with on the picked lots, taken down (`/api/sessions/demolish`). Their lots stay, and a live agent is never touched — so a lot a live agent is on, which can never be cleared, can still have its old buildings taken down. Greyed when nothing stands. |
| **Force clear…** | the two together, on the lots that have no live agent: their rested buildings taken down, then the lots cleared. A lot with a live agent is skipped, and said so in the ask and the toast. |
| **Clear selection** | lets the pick-out go, and changes nothing. |

Each destructive one asks first, naming the lots (six, then *+n more*) and what goes; each toasts what it did, what it skipped and what failed. A session taken down stays in History and in the Day tab, and can still be resumed — nothing here deletes a conversation, and nothing here stops a live agent.

**Counted whole, not as drawn.** What stands on a lot is read from the server's rested records as well as the map's (`public/app/bulk.js`): a theme that keeps only a few resting buildings a lot (Matter: each lot's latest three) draws just those, and the rail of boxes may be picking one box out, so the drawings alone would under-count — and a take-down asked of them would leave the rest standing.

## 12. Settings

| Setting | Where | Values | Default | Kept |
|---|---|---|---|---|
| **Sections** | Options, **Agent list** fieldset; and the `Sections: Groups ▾` control in the bar over the Agents list | Groups, Project, Box, Harness, State, None | Groups | `malkuth.sections`; old `malkuth.boxLayout` migrates (§3.2) |
| **History sections** | Options, **Agent list** fieldset; and the `Sections: Day ▾` control beside the History filter | Day, Project, Harness, How it ended, Group, None | Day | `malkuth.historySections`, its own key |
| **Rail of boxes** | Options, **Boxes** fieldset (outposts only) | On, Off | Off | `malkuth.rail`; old `malkuth.boxLayout` migrates (§3.2) |
| **With the rail, the map shows** | Options, **Boxes** fieldset (outposts only) | Only the picked box, Every box | Only the picked box | `malkuth.boxMap`, unchanged |
| **Groups on the map** | Options, **Game** fieldset, beside *Left drag* | Always, When one is selected | Always | `malkuth.groupsOnMap` |
| **Day headers** | Options, **Prompt history** fieldset | On, Off | On | `malkuth.promptDays` |
| **Left drag** | Options, **Game** fieldset (existing) | Selects, Moves the map | Selects | `malkuth.drag`, unchanged |

Folds for both lists are kept per axis in one browser store (`malkuth.folds`), migrating `malkuth.groupFold` (as the group axis) and `malkuth.boxClosed` (as the box axis). The drag adds no setting (§7.8); the menu adds none; the shortcut sheet adds none.

## 13. Words

From *The chat menu* ([#49](https://github.com/daedalus1215/Malkuth/issues/49)), *The building drag* ([#51](https://github.com/daedalus1215/Malkuth/issues/51)) and *What dropping a building on another does* ([#44](https://github.com/daedalus1215/Malkuth/issues/44)).

Every menu item is a verb and "it". The chat menu's title block, group submenu and parts take the showing sheet's building word; the drag's pointer label and the toasts say what happened in plain words.

| | City | Japan | Warcraft Town | Park |
|---|---|---|---|---|
| An agent's building, in the menu | tower | machiya (Edo), yagura (Sengoku) | tower; works on an industrial lot | ride |
| Move its … | Move its tower | Move its machiya / yagura | Move its tower / works | Move its ride |
| Its look… | Its look… | Its look… | Its look… | — (no look) |
| Take it down | Demolish its tower | Demolish its machiya / yagura | Demolish its tower / works | Take the ride down |
| Group flag | pennant | *nobori* banner | pennant on the tower | on the ride |

- **Menu items, fixed words:** *Write to it*, *Its terminal*, *Focus its terminal*, *Stop it*, *Pin it* / *Unpin it*, *Mark it unread*, *Rename it*, *Put it in a group*, *Move it to a group*, *Take it out of \<group>*, *Copy its last prompt*, *Copy its session id*, *A terminal in its folder*, *Open its folder*, *New agent in its folder*, *A new group…*; past: *Resume it*, *Resume it here, in its terminal*, *Fork it*, *Put it to rest · its \<building> stays standing*; group header and pick-out items as in §5.5 and §5.6. The feed's own menu (§5.9): *Fork it*, *Before that message*, *Roll back to before that message*, *Roll back chat + files to before that message*.
- **History outcome sections:** Running, Asked you, Was waiting on you, Error, Stopped mid-task, Interrupted, Finished.
- **Pointer label while lifted over a building:** *Joins \<group>*, *A new group of the two*. **Toast after a drop:** *Alpha joined Review pass* (a member joining a group), *A new group of the two*, with **Undo**; the empty-list text and counts are unchanged.
- **Sheet words** for *lot*, *hall* and *agent* in the list's section headers and the lot menu are the showing sheet's, as the town specs set them; the section header for a project axis is named as the lot's hall is.

## 14. Held back and out of scope

**Out of scope** ([#42](https://github.com/daedalus1215/Malkuth/issues/42), [#45](https://github.com/daedalus1215/Malkuth/issues/45), [#47](https://github.com/daedalus1215/Malkuth/issues/47)):

- The **feed** (the chat's transcript view): its own effort, save for the fork and rollback §5.9 gives it.
- **Nested groups**: not worth their folding rules.
- An **order you set by dragging rows** within the list: it fights the state-then-recency sort.
- **Moving a building onto another project's lot by dragging** is in (§9.2): the building stands there, but the chat's lot is unchanged — a lot is a folder, so a chat's lot changes only by the lot menu's *Join onto…*.
- **Room to arrange**: a lot that can be grown, or a project holding more than one lot. It changes the lot model every theme shares and the spec doesn't depend on it: its own effort when wanted.
- A **box axis in History** while outposts don't feed History; numbered keys or a legend in History; hiding a History row.
- **Grab-at-once** on the map, a Shift-drop out of a group, and merging two groups by a drag.

**Held back in the fog:**

- **Touch and the building drag**: how the hold-to-lift works without a mouse or a trackpad. A trackpad clicks and holds; touch stays in the fog until a touch gesture is designed.
- **Touch and the row's last-prompt line** is settled here as a tap that expands and a tap again that folds; whether a hover cue is needed alongside it is not.

## 15. Reconciliations made while writing this spec

- **The row's last-prompt line and the popover.** The map's charting notes settled "a row keeps one last-prompt line that expands to the last three", before *The prompt history popover* (#50) added the full browse. The spec keeps both: the row line is the one-line glance with its last three on hover (tap on touch), and the popover is the browse, search and pick. The three come from the same store, so the line, the popover and *Copy its last prompt* never disagree.
- **Sectioning is no longer the live list's alone.** The map's charting notes said "sectioning is the live list's"; *Does the History list get sectioning of its own* (#54) gave History its own axis and setting, separate from the Agents list's. The note's other half stands: the two lists keep their own folds and keys.
- **The group header's click.** *A group's presence on the map* (#43) had clicking the header frame the group; *The shortcut sheet* (#55) brings the sheet's row in line: the header frames, the caret folds, and folded groups still show chats that need you. The change applies in both lists.
- **Settings names and places.** The map's *Not yet specified* asked for the settings' names, defaults and places in Options. This spec settles them in §12: *Sections* and *History sections* in an **Agent list** fieldset and on the lists' bars; *Rail of boxes* and *With the rail, the map shows* in **Boxes**; *Groups on the map* in **Game**; *Day headers* in **Prompt history**; the fold store under `malkuth.folds`; the `malkuth.boxLayout` migration as #46 gave it.
- **Placement is the flow's, the sheet draws it.** *Where a dragged building's place is kept* (#45) settled the fog this way; the spec keeps the sheets' drawing hooks (the footprint ghost and the dashed footprint) and the flow's rules (the site check, the all-or-nothing set, the site record).
- **Touch.** *The building drag* (#51) left touch in the fog; the row's last-prompt line gets a tap in §10.5, while the drag's touch gesture stays held back.
