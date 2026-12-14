# What prompt record the server already keeps per chat

Research for issue #48 (part of the #42 map). Read against this repo's code only, on main at `90bd8b4`. Every claim carries a `file:line` pointer to the code that owns it.

## The question

Before the prompt history gets a store of its own: what does the server already keep of what you've said to each chat? Which harnesses' prompts are recorded, for how long, keyed how (session key, agent id)? Do a chat's prompts survive `/clear` and a restart the way group membership follows them in `lib/groups.js`? Can an all-chats view be built from what's there? Is a new store needed, and if so what must it add?

## Short answer

- The server keeps your prompts in **four places**, and only one of them is a persistent, per-chat, multi-prompt record: the **days** under `$XDG_STATE_HOME/malkuth/days/YYYY-MM-DD.json` (`lib/day.js`). The other three are the live feed ring (in memory, per process), `memory.json`'s `lastPrompt` (one prompt per session) and the browser's `PromptHistory` (in memory, per panel).
- **All four harness families** (Claude Code, omp/pi, Hermes, opencode) are recorded the same way: each adapter pushes a `kind: 'user'` feed event per prompt, and `lib/day.js` digests those events into turns.
- Everything persistent is keyed by **session key** `harness:sessionId`; agent ids (`harness:pid`) only key live trackers and their feeds.
- A chat's prompts **do not follow it across `/clear`** the way its name, its queued orders and its group membership do. The old session stays readable on disk, but nothing records that the new session key is the same chat. They **do survive a malkuth restart** (the days are on disk; the feed is rebuilt from the transcript).
- An **all-chats view can be built from the days** today, with one new route (or N `/api/day` calls): prompts cut to 600 characters, split by calendar day, with no chat identity across `/clear`.
- A new store is **not needed for the record itself**. What is missing is small and specific: a **key-succession record** (old key → new key on `/clear`) if the view must show one chat across `/clear`, and optionally longer prompt text than the digest's 600-character cut. The right place to feed either is the one spot in `server.js` that already sees both keys.

## Where a prompt lives

### 1. The live feed: per agent, in memory, this process only

Each tracker owns a `Feed`, an append-only ring of normalized events (`lib/feed.js:1-26`). The ring holds `max` events, 600 by default, and trims to the last 600 when it passes 750 (`lib/feed.js:5-17`). A fresh `epoch` on construction tells clients to drop what they have (`lib/feed.js:9-10`).

Every harness adapter pushes a prompt as a `{ kind: 'user', t, text }` event, the text cut to 4000 characters, and sets `lastPrompt` to the same text cut to 300:

| Harness | Push | Source read |
|---|---|---|
| Claude Code | `lib/claude.js:309-310` (`userText`) | `~/.claude/projects/<slug>/<sessionId>.jsonl`, `lib/claude.js:2-4` |
| omp / pi | `lib/pi.js:251-252` | `~/.omp/agent/sessions`, `~/.pi/agent/sessions`, `~/.omp/profiles/*/agent/sessions`, `lib/pi.js:15-21` |
| Hermes | `lib/hermes.js:238` | `~/.hermes/state.db` `messages` table, `lib/hermes.js:1-4` |
| opencode | `lib/opencode.js:235` | `~/.local/share/opencode/opencode.db` `session_message`, `lib/opencode.js:1-7` |

Claude also folds the transcript's own `last-prompt` record into `lastPrompt` (`lib/claude.js:232`). `<system-reminder>` blocks are stripped before anything is kept (`lib/util.js:28-32`, called at `lib/claude.js:273`, `lib/pi.js:249`, `lib/hermes.js:237`, `lib/opencode.js:234`).

Two things the feed counts as a prompt that are not what you said to the model: a `!` shell line is pushed as `kind: 'user'` with a `! ` prefix (`lib/claude.js:287-289`, `lib/pi.js:290`). Slash commands are pushed as `kind: 'system'`, not `user` (`lib/claude.js:276-279`), so they are not prompts anywhere downstream.

**Keyed by agent id.** Live trackers are held by pid in each adapter (`lib/claude.js:17`) and by agent id in the server (`server.js:83`); the id is `claude:<pid>` (`lib/claude.js:390`). The feed is served at `GET /api/agents/<id>/feed?after=<seq>&epoch=<epoch>` (`server.js:811-820`); a mismatched epoch resets the client to seq 0 (`server.js:818-819`).

**Lifetime: the process's, and shorter on `/clear`.** When the Claude registry entry's `sessionId` changes under the same pid (`/clear`, `/resume`), the tracker drops its state, feed and subagents and starts a new `Feed` (`lib/claude.js:169-178`). A rewritten transcript resets it too (`lib/claude.js:190`). A server restart loses every feed; the `epoch` exists precisely so clients notice (`lib/feed.js:9`).

### 2. The dormant feed: a sleeping or past session, read back from disk

For an id of the form `sleep:<key>`, the feed route opens the session from disk instead (`server.js:815`, `lib/sessions.js:93-106`): the transcript for Claude and pi/omp, the database row set for Hermes and opencode (`lib/sessions.js:70-88`). The result is cached by session key, most recently used last, 12 at most (`lib/sessions.js:90, 104`).

This feed is still a 600-event `Feed`, so on a long session the oldest prompts are gone from it. For Claude and pi/omp the read starts at most 16 MB from the end of the file (`lib/tail.js:4, 31-34`); for Hermes and opencode it starts from the last 300 rows (`lib/hermes.js:219-220`, `lib/opencode.js:188`).

**Keyed by session key** `harness:sessionId` (`lib/sessions.js:11`), wrapped as the id `sleep:<key>` (`lib/sessions.js:38`). **Lifetime:** as long as the harness keeps its transcript, plus 15 seconds of history cache (`lib/sessions.js:147`).

### 3. `memory.json`: one prompt per session

`lib/state.js` writes `$XDG_STATE_HOME/malkuth/memory.json` (`lib/state.js:39-40`). Of a session's prompts it keeps exactly one field, `lastPrompt`, in the live record (`lib/state.js:66`) and in the rested record (`lib/state.js:80-81`). There is no turn list. `lastPrompt` is also what decides a session "worked" and so earns a building (`lib/state.js:86-87`).

**Keyed by session key** (`lib/state.js:51`), in four maps: `live`, `ended`, `sleepers`, `rested` (`lib/state.js:131-134, 142`). **Lifetimes:** `ended` for 4 minutes (`lib/state.js:41, 220`); sleepers for `KEEP_MS` = 7 days, then rested (`lib/state.js:42, 221-225`); rested until demolished or past `REST_MAX` = 3000 records (`lib/state.js:45, 264-272`); names for 60 days (`lib/state.js:44, 232-235`). The file is reloaded on start (`lib/state.js:139-147`), so `lastPrompt` survives a restart for every sleeping and rested session.

### 4. Days: the persistent, per-session, multi-prompt record

`lib/day.js` is the only place that keeps every prompt of a session, on disk, across harnesses.

**How it is built.** `readRange` lists every Claude and pi/omp `.jsonl` modified since the range began (`lib/day.js:186-195`), every Hermes CLI session active since then (up to 500, `lib/day.js:203-209`) and every top-level opencode session (up to 500, `lib/day.js:210-216`). Each is opened with a `DayFeed`, a `Feed` with no cap that keeps only events inside `[start, end)` (`lib/day.js:95-106`), reading the whole transcript (`BIG` = 64 MB, `lib/day.js:19`) or the last 20 000 database rows (`HERMES_ROWS`, `lib/day.js:20`). The parse is cached by `mtime:size` per file and range (`lib/day.js:172-180`).

`digestSession` turns those events into **turns**: each `kind: 'user'` event opens a turn with `prompt: oneLine(text, 600)` (`lib/day.js:114`), the next assistant text becomes its `reply`, cut to 800 (`lib/day.js:117, 127`), and the turn's main tool category is kept (`lib/day.js:128`). A turn that began the day before has `prompt: null` (`lib/day.js:116`). Whitespace is collapsed to one line (`lib/day.js:87`).

The per-session record carries `key, harness, sessionId, cwd, project, title, name, model, branch, transcript` plus the digest's `first, last, activeMs, spans, turns, tools, actions, links` (`lib/day.js:154-167, 132`). **Keyed by session key**, falling back to the file path when the summary has none (`lib/day.js:156`).

**How it is kept.** While malkuth runs, `keepDays` saves today (and yesterday, once more after midnight) every 15 minutes to `DAYS_DIR/YYYY-MM-DD.json` and a `.md` digest (`lib/day.js:16, 523-546`). Reading a day merges what was saved with what the logs show now, the log winning, and marks a session whose log has gone `kept: true` (`lib/day.js:221-225`), so a session stays in its day after the harness deletes its transcript (`lib/day.js:4-5`; tested at `test/day.test.js:124-125`). The days directory is never pruned: all-time totals read every file in it (`lib/day.js:297-315`).

**Other boxes.** A hub keeps each outpost's days too, under `DAYS_DIR/outposts/<box>/<date>.json`, the sessions' keys prefixed `box/key` (`lib/outposts.js:102-131`), so prompts said to chats on other boxes are in the record as well.

**What the routes expose.** Only `GET /api/day?date=` returns prompt text (`server.js:1102-1111`, through `day.readDay`). `/api/week` sends `slimSession`, which keeps each prompt's time but replaces its text with `true` (`lib/day.js:370-373`, `server.js:1127`); `/api/metrics` sends `metricsSession`, which does the same (`lib/day.js:437-443`, `server.js:1158`). So the client today sees prompt text one day at a time. The Day tab's `dayRecord` derives `lastPrompt` from the newest turn with a prompt (`public/panel.js:169-179`) and counts prompts per session (`public/panel.js:194-197`); `publishToday` sends the pages each prompt's time and tool, not its text (`server.js:1411-1418`).

### Two things that look like prompt stores but are not

- **History** (`lib/sessions.js:146-168`, `GET /api/history`, `server.js:1095-1100`) is a list of recent sessions, 7 days by default and 30 at most, 80 rows, built from a 192 KB skim of each transcript's tail (`lib/sessions.js:110`). It carries `lastPrompt` only (`lib/sessions.js:55`).
- **Orders** (`lib/orders.js`) are prompts **not yet sent**, queued per session key in `orders.json` (`lib/orders.js:1-2, 8, 17`). An order is removed as it lands in the terminal (`server.js:363, 890`), so the queue is never a record of what was said. Sending from the panel goes straight to the tmux pane and records nothing on the server (`server.js:1072-1079`).

### The browser's `PromptHistory`

`public/history.js` is the ↑/↓ history of the message box: an in-memory list, 200 at most, oldest first (`public/history.js:4-9`). The panel fills it from the feed's `kind: 'user'` events (`public/panel.js:1477`) and from what you send (`public/panel.js:840-841`), and empties it when you open another agent (`public/panel.js:577`) or the feed resets (`public/panel.js:1457`). Nothing of it is in `localStorage`; the keys there are the composer height, thinking toggle and the like (`public/panel.js:360, 424, 441, 501`). It is per panel, per agent, and only as deep as the feed it was filled from.

## Keyed how

| Record | Key | Where the key is made |
|---|---|---|
| Live tracker and its feed | agent id `harness:pid` | `lib/claude.js:390`, `server.js:83` |
| Dormant feed | `sleep:<session key>` | `lib/sessions.js:38`, `server.js:815` |
| `memory.json` (live, ended, sleepers, rested, names, terms) | session key `harness:sessionId` | `lib/sessions.js:11`, `lib/state.js:51` |
| Days | session key (file path as fallback) | `lib/day.js:156` |
| Groups | session key, `box/key` for an outpost's | `lib/groups.js:5-6, 62` |
| Orders | session key | `lib/orders.js:2, 17` |

The server maps agent id to session key each scan (`server.js:271, 279, 308`), and the panel addresses a sleeper by `sleep:<key>` (`public/panel.js:172, 196`).

## Does a chat's prompts survive `/clear`? A restart?

**How groups, names and orders follow a chat.** On a scan, the server notices the same agent id with a new session key (`server.js:273-278`): it copies the name to the new key (`lib/state.js:187-192`) and moves the order queue (`lib/orders.js:97-102`). Groups do the same from their own id map (`lib/groups.js:32, 97-109`; tested at `test/groups.test.js:42`), and when a session ended and a new one started in its folder after it, the new one takes the member's place (`lib/groups.js:111-126`). Note that each of these **overwrites** the key (`lib/groups.js:105`, `lib/orders.js:101-102`): none of them remembers the old key afterwards. The only old-to-new map is `keyById`, in memory, replaced each scan (`server.js:308`).

**Prompts on `/clear`.** Claude Code's `/clear` keeps the pid and starts a new transcript, so the agent id stays and the session key changes (`lib/claude.js:169-171`). Then:

- The live feed is replaced by an empty one (`lib/claude.js:172-177`); the panel sees the new epoch and empties its `PromptHistory` (`public/panel.js:1453-1457`).
- `memory.json` moves the old key's record to `ended`, then `rested` (`lib/state.js:210-214`), with its `lastPrompt`; the new key starts with none. Nothing is copied forward; `follow` copies the name only (`lib/state.js:184-192`).
- The days record the old and new sessions as two records with two keys on the same day (`lib/day.js:136-152`); neither carries the pid or any link to the other (`lib/day.js:154-167`).
- The old transcript is still on disk, so its prompts stay readable as `sleep:<old key>` and in that day's record. What is lost is only the knowledge that the two keys are one chat.

So: **the prompts survive, the chat's identity across them does not.** Group membership follows the chat forward; the prompt record stays with the session.

**Prompts on a malkuth restart.** Feeds are gone, but the panel refills from the live tracker's re-read of the transcript (a Claude transcript is read up to 16 MB from the tail, `lib/tail.js:4`) or the dormant one; `memory.json` and the days are read back from disk (`lib/state.js:139-147`, `lib/day.js:275-277`). Nothing of the record depends on the process.

**Prompts on an agent restart** (a new session in the same folder): the days keep both sessions; the groups re-place the member by folder and start time (`lib/groups.js:111-126`); nothing joins the two sessions' prompts.

**When the harness deletes its transcript:** the day's saved copy keeps the session, turns included (`lib/day.js:221-225`); the dormant feed and History lose it (`lib/sessions.js:73-74, 162`).

## Can an all-chats view be built from what's there?

Yes, from the days, and only from the days. For any range of dates, `readDays` returns every session with its turns and prompt text, across every harness and every outpost (`lib/day.js:354-358`), already keyed by session key and tagged with `cwd`, `project`, `harness`, `model` and `title`. What it would take:

- A route that returns the turns with their text for a range. Today's `/api/week` and `/api/metrics` deliberately strip the text (`lib/day.js:370-373, 437-443`); `/api/day` returns it for one day. Either a `?text=1` on the range routes or a `GET /api/prompts?days=N` built on `readDays` would do; the outposts' sessions come through `outposts.rangeOf` the same way `/api/metrics` already asks for them (`server.js:1162`).
- A client view. `dayRecord` already shapes a day's session the way the panel shows a past one (`public/panel.js:169-179`), so each prompt can open its chat as `sleep:<key>`.

What the view would be subject to, given what the record is:

- **Prompt text is one line, cut to 600 characters** (`lib/day.js:87, 114`); a long prompt is its first 600 characters. The feed event it came from held 4000 (`lib/claude.js:309`), and the transcript holds all of it.
- **Chats are split at midnight** (`lib/day.js:136-152`), and a turn that straddles it has `prompt: null` on the second day (`lib/day.js:116`). A view by chat must merge records with the same key across days.
- **No chat identity across `/clear`**: see above.
- **`!` shell lines count as prompts** (`lib/claude.js:287-289`); a view may want to drop texts starting with `! `.
- **Cost:** reading a range parses every transcript modified in it once, then serves from the `mtime:size` cache (`lib/day.js:172-180, 186-195`); a saved day is only a fallback for logs that have gone (`lib/day.js:221-225`). A 30-day view re-parses every transcript touched in 30 days on its first request and after each change. The server already pays this for `/api/metrics` (`server.js:1148-1163`).
- **Depth on Hermes and opencode** is the last 20 000 rows of a session (`lib/day.js:20, 206, 213`).
- **Today is live**, read from the logs on request; the saved file lags by up to 15 minutes (`lib/day.js:532`).

## Is a new store needed?

**Not for the record.** The days already are a per-session, per-prompt, timestamped, cross-harness, cross-box record on disk that survives `/clear`, restarts and the harness deleting its transcript, keyed the same way groups and orders are. A second parse of the transcripts into a second file would duplicate `digestSession` and drift from it; the Day tab, the notes digest, tickets and metrics all read this one (`lib/day.js:3, 253, 331-341, 451-514`).

**What is missing, if the view needs it, is small:**

1. **Key succession.** If an all-chats view must show one chat across `/clear`, something must remember `oldKey → newKey, at`. The place that knows both is `server.js:274-278`, where names and orders already follow; today each of them overwrites rather than records. A `succession` map in `memory.json` (old key → new key, kept for `NAME_KEEP_MS` like names, `lib/state.js:44, 232-235`) is enough for the view to chain day records. This is an addition to `lib/state.js`, not a new store. Groups could use the same record to stop depending on the in-memory `keyById` (`lib/groups.js:32`).
2. **Longer text**, if 600 characters is too short. The cheapest change is the cut at `lib/day.js:114` (it is applied to the saved JSON and the `.md` digest alike, `lib/day.js:586`); the full text is always one click away in the transcript via `sleep:<key>`.
3. **Origin**, if the view should tell what you typed in the panel from what you typed in the terminal or what an order sent. Nothing records it today: the panel sends straight to the pane (`server.js:1079`) and the transcript shows no difference. It would have to be noted at send time (`server.js:1072-1079, 890, 363`), keyed by session key and time, and matched to the turn. Only worth it if the view actually asks.

**If a store is built anyway** (for instance to index months of prompts without re-parsing transcripts), it should be fed from the same `kind: 'user'` feed events the server already walks each scan in `watchAgents` (`server.js:325-330`, `lib/watch.js:63` already branches on them), carry the session key, the time, the text and the origin, and record succession on `/clear` where the server sees it (`server.js:274-278`). It should not parse transcripts a third way.

## Glossary and ADR check

No conflict with `docs/adr/`. Terms used as the glossary has them: *chat*, *group*; "session key" and "agent id" are the code's names (`lib/sessions.js:11`, `lib/claude.js:390`). The glossary has no entry for the prompt record itself; if one is added, "day" (the saved record of a date) and "turn" (a prompt and the reply that ended it, `lib/day.js:97-100`) are the words the code uses.
