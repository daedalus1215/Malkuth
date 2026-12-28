# Spec: The fast loop — see, answer, prompt, monitor, verify

Charted by the map [Wayfinder: the fast loop — turbocharging the human↔agent page](https://github.com/daedalus1215/Malkuth/issues/131). Every section names the ticket that decided it; a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (**Chat**, **Feed**, **panel**, **pin**, **roster**, **console**, **Drawer**, **Menu**, **Form**, **Group**, **Prompt history**, **Orders**, **Saved prompt**, **History**, **Day**, **Digest**, **Map**, **Map view**, **Map key**) are defined in `GLOSSARY.md`.

## 1. What is being built

The whole page rebuilt around the human↔agent cycle — **see it needs you → answer → prompt → monitor → verify** — as one coherent spec. The **Chat** **Feed** is the flagship fix: instant delivery and real depth. The page's real estate expands and shares so several **Chats** can be watched at once. Lists, the **Map**, the **console** and **Menus** are swept for whatever the loop touches.

This spec is the handoff artifact; implementation sessions follow it. It locks decisions, not code. The gestures and shortcuts that exist today stay as they are; this effort extends them and never replaces them (the rule `docs/specs/chat-list.md` set).

**Standing targets every section inherits** (from the map):

- **Snappy, measured.** Your own sent message appears instantly (optimistic echo). Another agent's activity lands within ~500 ms (push, not poll). No jank when resizing, pinning, or changing sections.
- **Real estate.** The spec ships all three models as switchable options (AGENTS.md's design-choices-as-options rule) and fixes sensible defaults: *adjustable* (draggable widths, foldable regions, remembered), *auto-dense* (padding and folding adapt to state), *more layouts* (tiled pins, full-bleed single chat). Tighter padding when real estate is tight; expand and share real estate.

**Facts already gathered** (2026-12-26 scout; baselines, not decisions): the transcript is client-polled — `GET /api/agents/:id/feed?after=seq` (`server.js:851`), poll timers in `public/panel.js:1577-1612`; agent state is already SSE (`server.js:843`, `public/app/live.js`); the feed is a 600-event ring (`lib/feed.js:5`); day transcripts are never pruned (`lib/day.js`); input is tmux-only (`lib/tmux.js:211`); pins cap at 8 (`public/app/panels.js:23`); queues pause silently on question/error/menu (`lib/orders.js`); send→see catch-up is `setTimeout(poll, 600)` (`panel.js:920`).

**Prior art:** `docs/specs/chat-list.md` (explicitly excluded the Feed) and `docs/specs/saved-prompts.md`. **Related open issues** (cross-reference, do not absorb): [#17](https://github.com/daedalus1215/Malkuth/issues/17) (groups discoverability), [#16](https://github.com/daedalus1215/Malkuth/issues/16) (groups console/town opening), [#11](https://github.com/daedalus1215/Malkuth/issues/11) (bottom console), [#19](https://github.com/daedalus1215/Malkuth/issues/19) (docking glide), [#12](https://github.com/daedalus1215/Malkuth/issues/12) (Country zone).

## 2. Transport: push the Feed over the existing stream

From [What would it cost to push the transcript over Malkuth's existing stream?](https://github.com/daedalus1215/Malkuth/issues/132) and [Push or poll: what carries the transcript, and how does it resume?](https://github.com/daedalus1215/Malkuth/issues/133).

- **Push on the existing global SSE stream** (`/api/stream`) as a `feed` event kind. The poll (`GET /api/agents/:id/feed?after=seq`) is **demoted to bootstrap and fallback**, not removed. The feed is already an event log (`seq` + `epoch` + replay) and the adapters already emit deltas, so the cost is delivery plumbing (~100 server + ~50 client lines) over the existing SSE — which already carries more (the full agents list, every scan while busy) than a feed push would add.
- **Resume** via per-agent `seq` replay plus pushed `epoch` resets. The feed log is the single source of truth (including for the optimistic echo, §4).
- **Gap recovery.** Clients behind the ring get an explicit gap marker — refined to a transient **"catching up…"** state plus a session-start **History** hand-off (§3) — and recover through the one depth path. Slow clients use a **drop-and-reconnect** backpressure policy.
- **The 1s scan floor** stays in v1. Push removes poll latency; the residual is ~0.5 s expected / ~1 s worst, so the ~500 ms target is average-only until the floor is broken. The spec locks a **pluggable delivery-side scan-wake seam** (e.g. debounced inotify/`fs.watch` triggering existing discovery) so the floor can be broken later without reworking the push transport or the feed log. The wake stays on the delivery side of harness-adapter internals, and outpost parity remains a cross-box concern. (From [Do we break the 1s scan floor with a file-watch trigger, or accept ~0.5–1s latency?](https://github.com/daedalus1215/Malkuth/issues/142).)

### 2.1 The terminal mirror

From [Can the terminal mirror ride tmux control-mode events instead of its 900ms poll?](https://github.com/daedalus1215/Malkuth/issues/144).

- The terminal mirror rides push **only as a wake signal**, not as a byte stream. Malkuth holds no persistent tmux connection (every op is a one-shot `execFile`, `lib/tmux.js`) and tmux's event channels (control-mode `%output`, `pipe-pane`) deliver raw output bytes, not the composed screen the mirror renders.
- The cheapest push that keeps the mirror: a **debounced event-wake + `capture-pane` snapshot** emitted as a `term` event on the existing `/api/stream`, **scoped to agents with ≥1 watcher** (same transport, backpressure and outpost tunnel as the feed push). The poll stays as fallback. Gains ~900 ms → ~250–500 ms latency and zero traffic while idle.
- Full-fidelity push would need a server-side terminal emulator — not worth it. If nothing is built, the 900 ms poll stands.

## 3. Feed depth and history

From [How deep does the feed go, and how does old history arrive?](https://github.com/daedalus1215/Malkuth/issues/135).

- **Depth is session-complete.** The day transcripts (never pruned, stitched across midnight) are the depth; the 600-event ring is live transport only. A **Chat**'s **Feed** can reach its whole recorded day, not the ring's tail.
- **Old history arrives by load-older-on-scroll-up** from a new backward-paging depth endpoint (`?before=`). There is **one depth path** for gap-fill, scroll-up and dormant opens (the same path the push gap marker and the terminal/search jumps use).
- **Gap / session-start hand-off.** The `#133` gap marker is a transient **"catching up…"** state (not a dead end) plus a session-start **History** hand-off into the depth path, so a client that missed the ring recovers into real history.
- **Windowed rendering.** The **Feed**'s rendered DOM becomes a **windowed, re-fetchable** view (~1000 rows) replacing the silent 700-row trim. Scrolling back re-fetches; the window is not a one-way discard.
- **Fidelity.** Old chunks carry day fidelity (prompts cut to 4000 characters). The cut is accepted as-is (raising storage cuts is out of scope for this effort — a storage decision, not a search one; see §9).

## 4. Your own message appears instantly

From [How does your own message appear instantly, and how does it reconcile?](https://github.com/daedalus1215/Malkuth/issues/134).

- **Optimistic echo.** On submit, a pending `ev user` block appears at the **Feed** tail immediately (full sent text + a quiet **"Sending…"** tag). It is upgraded in place by the first matching `kind: 'user'` event (text match, 4000-character prefix). If no match arrives within a ~5 s grace, its tag drops and late matches are absorbed silently.
- **Failures.** A failed send becomes an inline **"Not sent · \<reason\>"** row with a per-**Chat** **Retry** that reuses the original uploads. Failed sends stay silent (no chime; §10).
- **Orders.** An **Order** confirms in the **Orders** list and reaches the **Feed** only on delivery (no optimistic echo at queue time).
- **Groups and epoch.** Sends to picked-out chats get per-chat echoes (a **Group** stays the named server-kept collection). An `epoch` reset clears pending echoes.
- The feed log is the single source of truth for reconciliation (§2).
## 5. Real estate: adjust, densify, re-layout

From [What's the default real-estate model the page ships with?](https://github.com/daedalus1215/Malkuth/issues/136), [What can the user grab and fold — the adjustment controls?](https://github.com/daedalus1215/Malkuth/issues/137), [How do you watch many chats at once — tiled pins and full-bleed?](https://github.com/daedalus1215/Malkuth/issues/138), [What triggers dense mode, and what folds when space is tight?](https://github.com/daedalus1215/Malkuth/issues/139), and [Is there a map-focus layout — the chats recede so the map is the focus?](https://github.com/daedalus1215/Malkuth/issues/147).

Three models ship as switchable options; the default is a blend.

### 5.1 The default (blend)

- ***Adjustable* is the base.** Draggable widths, foldable regions, remembered — already built and persisted.
- ***Auto-dense* is an automatic fallback** when cramped (the column-deficit rule, §5.4). It never overwrites a saved setting.
- ***More layouts* are opt-in** (tiled grid, full-bleed, map-focus; §5.3, §5.5). Row stays the default baseline.

The **Map** stays the full-screen identity: **panels** cover it, never replace or squeeze it. The **roster** (300 px) folds first when contested, then the **Map** recedes visually — the **Feed** keeps its width as the flagship (**panel** default 540 px, up from 460; **pins** 380 px).

**At a glance (row, defaults):** 1 chat = panel + roster + Map; 3 = active panel + 2 pinned columns + Map; 8+ = single columns + "waiting for room" + flags (auto-tiling is opt-in, not default).

### 5.2 Adjustment controls and persistence

- **Grips (existing):** panel width, stack height, composer, dock.
- **New grips:** roster width 240–480 px (`malkuth.rosterW`) and console height ~144 px–45 vh (`malkuth.consoleH`).
- **Roster fold is now persisted** (`malkuth.rosterFolded`, repairing #136's claim that it was already remembered).
- The **Map never folds by hand.** A map-focus layout is a *more-layouts* option (§5.5), not a fold.
- **Persistence is per-browser `localStorage` only.** Cross-box layout sync is out of v1.
- **No-jank contract:** rAF-coalesced writes + **Feed** containment; measured, not assumed.

### 5.3 More layouts: tiled grid and full-bleed (opt-in)

Both ship as opt-in *more-layouts* options; **row stays the default baseline**. Prototype (never merged): branch `prototype/watch-many-chats`; run `node tools/golden/stub.mjs`; `?variant=row|grid|bleed`.

**Tiled grid.** Every live **Chat** is a tile showing state + activity, the **Feed**'s last line, a needs-you/question/done/error badge, and sub-agent count. The 8-**pin** cap is dissolved; as many tiles as fit render and the rest scroll. Clicking a tile docks the real **panel** beside the grid — the grid shrinks and stays watchable (expand-and-share) — Esc puts the **Chat** back.

**Full-bleed.** One **Chat** covers the screen (the **Map** stays behind; identity is never replaced). A filmstrip of tiles switches chats and opens on whoever needs you; the live view of the others trades down to strip flags.

Dense mode's automatic ladder does **not** apply in grid/bleed (they keep #138's own behaviour; §5.4).

### 5.4 Auto-dense (the column-deficit ladder)

Dense engages on a **column deficit**: `open columns' widths + a 260 px map-comfort band > window width`. The deficit is computed from **natural widths** (your folds/drags and the reading-view count); **dense's own reductions never feed back**, so it cannot flap. An **80 px deadband** applies (engage when > 0, release when < −80).

**Ceiling rule.** Dense never overwrites a saved setting; manual folds are sticky; only dense's own folds auto-reverse.

**The ladder** (applied in order, reversed in order):

1. padding + **Feed**-scale cap (floor 0.7)
2. reading view wide → tall → off
3. header details
4. **roster** width
5. **roster** fold
6. **pins** then **panel** shrink toward `PIN_MIN`
7. oldest **pins** wait for room

The **Map** never folds. The **console** and condense sit outside the ladder. No vertical ladder in v1. Row-mode only (grid/bleed keep §5.3's behaviour). No manual toggle. `≤ 900 px` keeps today's behaviour. #136's "~1000–1100 px or panel < 400 px" is refined into this deficit — those numbers fall out at defaults.

### 5.5 Map-focus layout (opt-in)

From [#147](https://github.com/daedalus1215/Malkuth/issues/147). The third *more-layouts* option (opt-in via Options, remembered, peer of grid/bleed): **roster/console/pins fold** under §5.4's ceiling rule (and restore on exit); the top-bar chip + **Drawer** survive (§6); the **Map** keeps all its controls. Clicking a building exits map-focus and opens that **Chat** (≤ 1 hop). `Esc` exits to row; full-bleed's `Esc` stays row. No dedicated key in v1 (the sheet's mnemonic keys are all taken); a quiet entry hint ships.

#136's "map recedes visually" stays the automatic degradation step — a different concept from this deliberate layout.
## 6. See what needs you: the Drawer and the signals

From [Is there a single 'what needs me now' surface, or do we sharpen the signals?](https://github.com/daedalus1215/Malkuth/issues/140) and [Can you triage from the map — what should a Map view convey beyond where?](https://github.com/daedalus1215/Malkuth/issues/152).

### 6.1 The Drawer (the inbox)

- A transient **Drawer** is the inbox. It drops from a new top-bar count chip (hidden at zero). Rows show **Chat** + why + age; clicking a row opens the **Chat** (≤ 1 hop). It closes on `Esc`, click-away, or when empty.
- **The set** = blocked + done + error + stuck. This is the same set as the grid tiles' badge, so row / tile / title / **Drawer** agree. Conflict stays a pairwise ⚡ (not a drawer row kind of its own).
- **Order** is static: blocked → stuck → error → done. Time-based escalation is out of the drawer's ordering (see §10 for escalation over time).
- The **roster**'s Needs-you section stays as the persistent list (same data source as the **Drawer**). The **Drawer** is the fast transient view; the **roster** is the persistent one.

### 6.2 The Map's role in the loop

The **Map**'s role is one sentence: **Map = where, roster/Drawer = what/how-many, Space = there.**

Triage from the **Map** needs no new surface. The **Map** already carries the triage signals: buildings' state signs, the police cars for agents waiting on you and fire engines for agents in error, the trouble **Map view**'s per-town error/blocked counts (named in the sheet's words), and the **Map key**'s explanations. The **roster**/**Drawer** stay the what/how-many list. (From [#152](https://github.com/daedalus1215/Malkuth/issues/152).)

### 6.3 Map signal legibility at density

From [Are the map's state signals readable at density?](https://github.com/daedalus1215/Malkuth/issues/153).

- **Density bar:** clustered ~6 agents/block (hard) + spread worst-day / overview.
- **Bubble = the per-agent discriminator** (glyph + colour). **Beacon = the at-a-distance colour cue** (enlarged to ~4 px + thin dark outline, same colours/blink/pulse, no new shapes). **Responder = the blocked/error-only amplifier** (unchanged).
- **Rings** (blocked/done) are de-duped per building and shrunk so they do not blob.
- **Bubbles** are stacked/offset per agent so every glyph stays visible.
- Prototype (never merged): branch `prototype/map-signal-density-153` (`tools/prototypes/proto-153-map-signal-density.mjs`).

## 7. Answer and prompt: remove the friction

From [Where does the answer-and-prompt path fall short of instant?](https://github.com/daedalus1215/Malkuth/issues/141).

Four minimal changes; the rest stays as it is:

1. **Menus stay button-click.** Keep the typed-refusal rule. Add a **"type in its terminal"** fallback when `parseMenu` reads nothing. Keep `choose()`'s defensive confirmation. (Direct-number send for numbered menus is noted as a tested follow-up, not a v1 commitment.)
2. **opencode Forms get no new surface.** Multi-field is already one submit; the **Drawer**'s 2-hop open stands. (A **Form** is answered through opencode's service, never off the screen — per `GLOSSARY.md`.)
3. **Orders stall honestly.** Readiness stops promising "send now" when a **Form**/**Menu**/permission is up, and the *now* button disables with that reason. The refusal stays.
4. **Group sends and picture uploads go parallel** (per-item error counting; §4's per-chat echoes preserved).

**Saved prompts** and the slash menu stay as they are.

## 8. Verify: what did it change

From [What does the loop's verify step show — what should 'what did it change' surface when an agent finishes?](https://github.com/daedalus1215/Malkuth/issues/148).

- **Verify = what it touched.** **Feed = narrative, Changes = artifact — never a third thing.** The verify surface lives in the **Chat**, not as a separate view.
- **The path (two interactions):** **Drawer** done row (≤ 1 hop) → **Feed** completion marker — **"Finished · N files changed, not committed"** + a **Review changes** button, page-local, cleared by reload/`epoch` reset (§2) → `G` → list → diff.
- **Done-row clearing.** A done row clears on open (`finished && !acked`). The fresh window governs the chime only (§10 owns cadence).
- **Commit gap is accepted** with an honest empty state: "Its edits are committed" + a settled note. No preview economy, no sweep surface.
- **Grid tiles** (§5.3) dock into the same path.

## 9. Search the Feed

From [What does search cover — your Prompt history, agents' replies, or both — and where does it live?](https://github.com/daedalus1215/Malkuth/issues/150).

- **Search covers the Feed too**, in both existing popover scopes (**This chat** / **All chats**) behind a **You / Agents / Both** content filter (default Both). The filter lives inside those tabs — no fourth tab, no new surface, entry points as built. The **roster** stays browse-only; no new global key (chat-less global search = follow-up).
- **Hits are snippets only, pick-to-jump.** Prompt hits reuse as today. Agent rows open the **Chat** and jump the **Feed** to the moment via §3's depth path — the **panel** stays the only transcript surface, and search (not Ctrl+F) is how a moment is found in the windowed DOM.
- **v1 cuts (accepted):** client-side over the ≤ 60-day payload; no coverage past 60 days or the 800-char reply cut. A server-side `?q=` is a noted follow-up; raising the storage cuts is out (a storage decision, not a search one).

## 10. Notifications and sound

From [What is the notification and sound cadence — which loop events chime or notify, and when do they escalate?](https://github.com/daedalus1215/Malkuth/issues/149).

- **The sound set stands as built** (blocked, done/question, error, stuck, conflict, start + the response chimes). Verify rides the done chime. Failed sends stay silent.
- **One fix:** error routes through `alertFor`, gaining the desktop alert and the Space cycle #140 missed.
- **Escalation (the only new behaviour).** Needs-you repeats at +5 / +15 / +60 min then quiet forever. Stuck/conflict once at +15. Done/error never (done retires via the 45-min window). Escalation is session-only, stopping on ack/open/state-change/epoch reset (§2).
- **`store.alerts`** (last 8, kind + timestamp) persists across reload. The first-tick silence stands — pre-existing needs surface visually; sound is for transitions only.
- The three Options toggles stay; no per-event muting.

## 11. History and Day in the loop

From [How do the History and Day lists serve the loop — what read-back do they give, and do digests belong?](https://github.com/daedalus1215/Malkuth/issues/151).

- **History is the read-back surface.** The spec records its role: session-level browse/resume, §3's hand-off target, and §9 keeps it browse-only. No new surfacing. #148's verify stays in the **Chat** (transient, page-local); **History**'s outcome is the persistent record — the two do not overlap.
- **Day gains each session's outcome** — the trailing-question logic **History** computes live, as a small day-store addition — keeping the split **Day = where the time went / History = what the sessions were**.
- **Deferred / follow-up (not a ticket):** jump-to-date (the **Day** stays browse-only in v1).
- **Glossary alignment (spec-time note):** `GLOSSARY.md` defines **History** as the **roster**'s list of sessions (not prompts) and defines **Day**/**Digest**; the spec uses those words per the glossary.

## 12. Out of scope

Ruled out by the map (scope, not fog); nothing here graduates unless the destination is redrawn.

- **Theme/art/sheet visuals** (Field guide, themes, eras, the **Map**'s look) — ruled out by the owner 2026-12-26; **Map** *interaction* and layout are in.
- **Harness adapters' internals** — how Malkuth reads Claude/omp/pi/Hermes/opencode/Grok is not touched; only what the page shows and does with it.
- **Token-level streaming** — harness side; transcripts carry per-message granularity today (a harness-adapter boundary, surfaced by #132).
- **Replacing existing keyboard shortcuts** — extended, never replaced.
- **Cross-box layout sync** — ruled out of v1 by [#137](https://github.com/daedalus1215/Malkuth/issues/137); layout is per-browser `localStorage` by design.
- **Absorbing #17, #16, #11, #19 (and #12) into this spec** — ruled out by the owner 2026-12-27: cross-reference only; the spec stays orthogonal and those issues remain independent work.
- **The loop across boxes/outposts** — ruled out of v1 by the owner 2026-12-27; the spec covers local chats. Outpost parity stays a separate concern (as #142 noted).
- **The day digest and the notes workflow** (the day's `.md`, Draft notes, the brag-doc/huddle agent) — ruled out of the loop spec by the owner 2026-12-27 in [#151](https://github.com/daedalus1215/Malkuth/issues/151): end-of-day notes rhythm, not the fast loop. The spec cross-references the **Day** tab and Draft notes as they are; what the **Day** tab surfaces for read-back is in (§11).

## 13. Implementation notes (for the sessions that follow)

- **Build on what exists.** Push rides the existing `/api/stream` SSE and the feed's existing `seq`/`epoch`/ring log; do not invent a parallel transport. The poll and terminal poll remain as fallbacks.
- **Vocabulary is the glossary.** Use **Chat, Feed, panel, pin, roster, console, Drawer, Menu, Form, Group, Prompt history, Orders, Saved prompt, History, Day, Digest** as defined in `GLOSSARY.md`. Do not reintroduce "session/window/tab/log/sidebar" for these concepts.
- **One depth path.** Gap-fill, scroll-up, dormant opens, and search jumps all resolve through the §3 backward-paging path.
- **No-jank is a contract.** Layout writes are rAF-coalesced; the **Feed** is contained; dense reductions never feed back into the deficit (§5.4).
- **Cross-reference, don't absorb.** #17/#16/#11/#19/#12 stay independent. Outpost parity and the scan-wake seam are noted seams, not this spec's deliverables.
- **Prototypes are reference, never merged:** `prototype/watch-many-chats` (#138) and `prototype/map-signal-density-153` (#153).
