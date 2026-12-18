# Spec: Saved prompts, made on the fly and from your sources

Charted by the map *Wayfinder: Saved prompts, made on the fly and from your sources* ([#69](https://github.com/daedalus1215/Malkuth/issues/69)). Every section names the ticket that decided it, and the tickets are kept in the archive outside this repository; a ticket's resolution comment holds the reasoning. Words in **bold** that are capitalised (**Saved prompt**, **Library**, **Source**, **Prompt history**, **Orders**, **Group**) are defined in `GLOSSARY.md`.

Status when this spec was written: the **Library**, the **Saved** tab and the issue **Source** are built ([#70](https://github.com/daedalus1215/Malkuth/issues/70), PR #77; [#72](https://github.com/daedalus1215/Malkuth/issues/72), PR #79). **Condense** is built too ([#73](https://github.com/daedalus1215/Malkuth/issues/73), built in #82, PR #83); §7 describes it. **Granola** as a **Source** was dropped on 2026-12-17 and is held back in §8 ([#71](https://github.com/daedalus1215/Malkuth/issues/71), closed not planned).

## 1. What is being built

- The **Library**: **Saved prompts** you keep and send again — name, text, optionally the project they show first in, and where they came from — kept by the hub, never in a project's repo.
- Making them on the fly: save the message box's text, save a **Prompt history** row, *Save its last prompt* from the chat menu, and *New prompt…* written cold.
- Picking them from a third tab, ***Saved***, in the **Prompt history** popover (`docs/specs/chat-list.md` §10), beside *This chat* and *All chats*: same search-as-you-type, a pick replaces the box as a history pick does.
- Managing them in that tab: a row menu with *Queue it* (onto the open chat's **Orders**), *Start a chat with it*, *Copy it*, *Edit…*, *Rename it*, *Delete it*.
- One built **Source**: *From an issue…*, which pulls a GitHub issue of the chat's repo raw into the editor for you to trim and save. *Condense* (§7) is the editor's verb for trimming any **Source**'s raw text.

File and clipboard are no **Source** of their own: paste into *New prompt…*, or drop a `.md`/`.txt` onto the **Saved** tab (§3).

## 2. Architecture: where each part lives

From *The Library* ([#70](https://github.com/daedalus1215/Malkuth/issues/70)) and *The issue source* ([#72](https://github.com/daedalus1215/Malkuth/issues/72)).

- **The store is the hub's.** `lib/prompts.js` (`Prompts`, like `Orders`) keeps the **Library** in `prompts.json` in the hub's own state directory, beside `memory.json` and `orders.json` (`STATE_FILE`'s directory). Never version-controlled, never synced between installs, and never forwarded to an outpost: `/api/prompts` is in neither `BY_DIR` nor `BY_ID`, so an outpost's chats read and save through the hub, as **Prompt history** does.
- **The route.** `GET /api/prompts` lists; `POST /api/prompts` takes one action — `add`, `edit`, `use`, `remove`, `restore` (a removed prompt put back for Undo) — and answers with the prompt(s) and the whole list. The page (`public/app/library.js`) caches that list and redraws the **Saved** tab on change (`onLibraryChange`).
- **A saved prompt** is `{ id, name, text, project, origin, at, usedAt }`: `project` is a lot's folder or `null`; `origin` is one of `typed`, `history`, `file`, `granola`, `issue` (an unknown origin is kept as `typed`); `at` is when it was saved, `usedAt` when it was last picked, queued or started from. `granola` is a reserved origin (§8): the store and the tab's origin marks already know it, but no Granola **Source** is built.
- **Limits.** Text up to **20,000 characters** (as an **Order**'s), name up to **80**. No cap on how many the **Library** holds. Refused, with the reason said: nothing to save, text too long, and **the same text twice** — compared trimmed, naming the prompt it already is ("Already saved as ‹name›"); editing onto another prompt's text is refused the same way, its own text is no clash. A broken or missing `prompts.json` is an empty **Library**.
- **The pure half** (`public/saved.js`, no page, so the tests can read it): the tab's parts and order (`savedParts`), a dropped file as a prompt (`fromFile`), the default name (`firstWords`, six words), and the issue **Source**'s button and row shapes (§6). `public/app/promptpop.js` draws the popover, the **Saved** tab and the issue search on top of it.
- **One editor** (`openEditor` in `public/app/library.js`): *New prompt…*, *Edit…* and a **Source**'s draft are the same dialog — name, *Shown first in* (project), prompt text (§3).

## 3. Making a saved prompt

From *The Library* ([#70](https://github.com/daedalus1215/Malkuth/issues/70)).

**From the box.** A Save control (☆) by the message box, beside the ⌃ history caret, and **Ctrl+S** in the box save the box's text, asking only a name: a small name field just above the box, pre-filled with the text's first six words and selected. Enter saves (a toast says so, with Undo removing it), Esc cancels. An empty box toasts "Nothing to save". Origin `typed`, project the chat's.

**From history.** A hover **Save** on a *This chat* / *All chats* row saves that prompt (origin `history`, the row's chat's project). ***Save its last prompt*** on the chat menu, in its Copy part beside *Copy its last prompt*, does the same for a chat's newest prompt, on live and past chats, greyed the same way as the copy item.

**Cold, and edited.** *New prompt…* in the **Saved** tab's sub line and *Edit…* on a row open the one editor (§2). Its *Shown first in* select offers *every chat alike* (`null`) plus the offered projects only: the open chat's project, and — when editing — the prompt's own. A new prompt defaults to the open chat's project; editing defaults to its own; either can be cleared to *every chat alike*. There is no arbitrary third project to pick in the editor. A blank name in the editor falls back to the text's first six words. Saving from the editor is refused inline (the duplicate-text refusal shows in the dialog, not as a toast) and the dialog stays open.

**A chat's project** is its lot's folder (`projectOf`: the lot, else its folder), shown in the editor and the tab under the lot's name.

**Dropped files.** Dropping `.md` or `.txt` files on the popover saves one prompt per file — named after the file without its extension, origin `file`, the open chat's project. Anything else is refused with a toast ("only .md and .txt files can be saved as prompts"); so is an empty file, and a file of 512 KiB or more is not read at all.

## 4. The Saved tab: picking and managing

From *The Library* ([#70](https://github.com/daedalus1215/Malkuth/issues/70)), extending the popover of `docs/specs/chat-list.md` §10.

**The tab.** A third tab, ***Saved***, beside *This chat* and *All chats*; Tab cycles the three. It opens on **Saved** again if that is where it was left (`malkuth.promptTab` remembers `saved`, else `chat`). The sub line reads "Your Library · n saved · drop a .md or .txt here to save it", then *From an issue…* and *New prompt…* (§6).

**Order and parts.** This chat's project's prompts first, under a header naming the lot, then the rest under *Everywhere*; an empty part is left out. Within a part, the **Saved order** setting (§9): **Last used** (default — a pick, *Queue it* or *Start a chat with it* counts as a use via `usedAt`; never used sorts by when saved), **Name**, or **Newest saved**. There are no day headers in this tab; the **Day headers** setting is *This chat* / *All chats* only.

**Searching and picking.** Same as the other tabs: the search field takes the focus on open, filters the rows in hand (name and text, case-insensitively) with no request per keystroke, ↑↓ move, Enter picks. A pick **replaces** the box's text, puts the cursor at the end, closes the popover, and leaves what it replaced as the draft ↓ brings back — the history pick's rule (§10.4 of the chat-list spec). The foot says how many saved prompts match.

**A row** is the name in bold, then the first non-empty line of its text cut with an ellipsis, an origin mark, and a **⋯** menu button. The marks: ✎ typed, ↺ from your **Prompt history**, ▤ from a file, ◎ from Granola, # from an issue.

**The row menu** — by right-click, the **⋯**, or Shift+F10 / the Menu key on the row — in order: ***Queue it***, ***Start a chat with it***, ***Copy it***; ***Edit…***, ***Rename it***; ***Delete it*** (red). *Queue it* queues onto the chat whose box the popover opened from **only**, greyed with the reason when there is no such chat or it is not in tmux. *Start a chat with it* opens the launch dialog with the prompt preset. *Copy it* copies its text. *Rename it* edits the name in place on the row (Enter saves, Esc cancels). *Delete it* toasts with Undo.

## 5. Sources in general

From the map's Notes ([#69](https://github.com/daedalus1215/Malkuth/issues/69)) and *The issue source* ([#72](https://github.com/daedalus1215/Malkuth/issues/72)).

- A **Source** is pulled **on demand, never watched**. What it gives arrives **raw, as written there**, in the New prompt editor — name, text, the chat's project, its origin — for you to trim before it's saved. Saving stays the deliberate step.
- A **Source** that can't run here is **greyed with the reason** in its button's tooltip, keeping its place beside the other buttons.
- The same **Source** item again is allowed when its text changed (new comments); identical text is refused as everywhere (§2).
- *Condense* (§7) acts on that raw text in the editor. It is the editor's verb, not a **Source** of its own and never a save.

## 6. The issue source

From *The issue source* ([#72](https://github.com/daedalus1215/Malkuth/issues/72)). Built: `lib/issues.js` behind `POST /api/issues` (`check`, `search`, `fetch`), tested against a fake `gh` runner as `gh` itself is never run in the tests.

**Where.** *From an issue…* in the **Saved** tab's sub line, beside *New prompt…*. Nowhere else.

**Greying.** Checked once per folder the first time the **Saved** tab opens, kept five minutes (`issueCheck` in `public/app/library.js`). Greyed with the reason when the folder can't use it: this chat has no folder; `gh` isn't installed here; `gh` isn't signed in — run `gh auth login`; this folder has no GitHub remote (or isn't a git repository); otherwise `gh`'s own first error line. The check is `gh repo view` in the chat's folder, which also names the repo the search heading shows.

**Searching.** Clicking it turns the **Saved** tab into a search of that repo: the same search box ("Search issues, or paste #n or a URL"), a heading "Issues of ‹owner/repo› · open first · Enter reads one into a new prompt" with a *← Saved* button, Esc back to **Saved**. Rows are `#n title`, an open/closed state, and the last-updated day. Typing searches after a short pause (300 ms; a later search's answer wins). Issues only, not PRs; open and closed, **open first**, twenty at a time, each part in `gh`'s own order (newest updated first); an empty search lists recently updated open ones. A pasted number, `#n` or issue URL — another repo's included — lists just that one; a pull-request URL is no issue. Failures and empty results are said in the list area ("searching…", "Asking GitHub…", "No issue matches that.").

**Reading one.** Enter (or clicking a row) fetches it and opens the editor pre-filled: name `#n ‹title›` (cut to eighty characters), the raw text below, the chat's project, origin `issue`. A failed read toasts the reason and leaves you in the search.

**The raw text** is the issue as written: a `# ‹title› (#n)` head, its link and state, its body verbatim, then `## Comments`, each comment oldest first as `**‹login›**, ‹date›:` and its body. Over the 20,000-character limit the **oldest comments drop first**, with a note saying how many were left out; a body too long by itself is cut, marked "… (cut: too long to keep)".

**Where `gh` runs.** In the chat's folder — so `/api/issues` is a `BY_DIR` route: a folder on an outpost is forwarded there and `gh` runs on that box, as launches and Clear do. The run itself (`runGh`) asks nothing: no prompts, no colour, no update notifier, fifteen seconds' timeout.

## 7. Condense

From *Condense: which model and harness, how it runs* ([#73](https://github.com/daedalus1215/Malkuth/issues/73)). **Built** in #82 (PR #83), as this section describes. It serves the issue **Source** today and any future **Source** unchanged; it knows nothing Granola-specific.

**What it is.** *Condense* turns a **Source**'s raw text into a brief you then edit and save. The button lives in the **New prompt / Edit editor**, acting on the textarea text whatever its origin — an issue draft, a cold paste, an *Edit…*. Name, project and origin are untouched. It is not on **Saved** rows and not in the message box: a saved prompt is already curated, and *Edit…* is one click away. **Condense never saves.**

**Which harness and model, and where it runs** — two settings in **Options → Prompt history** (§9), remembered per browser like **Saved order**:

- ***Condense with*** — a harness pick (default **Claude**) plus its model (blank = that harness's own default).
- ***Condense runs on*** — **Folder's box** (default) or **Hub**: the box the chat's folder is on, forwarded as the issue **Source** and launches are (`BY_DIR`), or the hub; with no folder the hub runs it either way. Availability is checked against the chosen box.

**How it runs.** A **direct print-mode call**, never a chat: the server runs the chosen harness non-interactively and captures its reply — no tmux session, no building on the town, no Agents row, nothing kept in **Prompt history** where the harness offers an ephemeral mode (`claude -p --no-session-persistence`, `omp -p --no-session`, `opencode run --archived`; `hermes chat -q` for Hermes; pi's print equivalent where installed). May be cancelled by killing the process. Text-only, tools disabled where the harness allows (`omp --no-tools`, Claude tools disallowed): the source text can be untrusted — anyone's issue comments — and the call needs no files. The build follows the `/api/issues` shape (`lib/` module over an injectable runner, tested against fakes; a POST route forwarded `BY_DIR` when *Folder's box* is chosen) with a run that can be cancelled on request or on the editor closing, and times out at about 120 seconds.

**The instructions.** Editable **per run** in the editor: a field prefilled with the built-in default, edits applying to that press only — not a saved setting. The default asks for a **working brief**: turn the text into a brief prompt ready to send to a coding agent, keeping the goal, important context, decisions, constraints, acceptance criteria (verbatim where given) and every link/issue/file reference; dropping discussion, chatter, duplicates and resolved threads; written as direct instructions, **output only the brief** — no preamble, no mention of condensing; anything material that's unclear stays as an open question rather than an invented answer.

**While it runs, and on success.** The textarea locks and the button reads *Condensing with ‹harness›…* beside a **Cancel**. An empty textarea has nothing to condense. On success the brief **replaces** the textarea, with a one-level ***Back to raw text*** restoring exactly what was there before (until save or close). **Cancel** or the first **Esc** stops the run only — the editor stays open on the raw text; closing the editor also cancels, so no orphan process (or bill) outlives the dialog. Cancelling never replaces text and never saves.

**Failure, and no harness available.** **No silent fallback.** If the chosen harness isn't installed on the box it would run on, *Condense* is greyed with the reason, as *From an issue…* is. If a run fails, times out, or answers empty, the editor shows the error inline, the raw text is untouched, and you can retry or change the setting. It never quietly condenses with a different model than the setting names.

**Glossary.** No new term: *Condense* is the editor's verb for trimming a **Source**'s raw text, which **Source** already covers.

## 8. Granola, held back

From *Granola as a source* ([#71](https://github.com/daedalus1215/Malkuth/issues/71)): **dropped 2026-12-17** and closed not planned, at the user's direction to keep **Saved prompts** a simple feature. Nothing in §§2–7 depends on it, and this spec settles none of it.

What is already true: the store's origins include `granola` and the tab already shows its ◎ mark (§2, §4), so a future source needs no store change. Facts verified from Granola's docs while #71 was open, for whenever it is revived under its own ticket: the sanctioned headless route is the official REST API (`public-api.granola.ai/v1`, a personal `grn_` key, Business/Enterprise plans, notes carrying a generated summary, a markdown summary and private notes among their fields, and a paginated transcript endpoint for oversized transcripts); an official MCP server (browser OAuth) and webhooks exist besides. Reading the desktop cache or its internal API stays out of scope (encrypted, against the terms).

## 9. Settings

| Setting | Where | Values | Default | Kept |
|---|---|---|---|---|
| **Saved order** | Options, **Prompt history** fieldset | Last used first, By name, Newest saved first | Last used first | `malkuth.savedOrder` (`used` / `name` / `newest`) |
| **Day headers** | Options, **Prompt history** fieldset (existing, chat-list spec §10) | On, Off | On | `malkuth.promptDays`; governs *This chat* / *All chats* only, never **Saved** |
| **Condense with** | Options, **Prompt history** fieldset | Harness pick, plus a model field (blank = the harness's own default) | Claude, blank | `malkuth.condenseHarness`, `malkuth.condenseModel` |
| **Condense runs on** | Options, **Prompt history** fieldset | Folder's box, Hub | Folder's box | `malkuth.condenseRunsOn` |

Not Options settings, but kept per browser the same way: the popover remembers the **Saved** tab as the tab it opens on (`malkuth.promptTab`: `saved` if left there, else `chat`, §4). The issue **Source**'s five-minute grey check is a cache, not a setting (§6).

## 10. Words

- **Buttons and items:** ☆ Save (by the box, and Ctrl+S), *Save* (on a history row), *Save its last prompt*, *New prompt…*, *From an issue…*, *Queue it*, *Start a chat with it*, *Copy it*, *Edit…*, *Rename it*, *Delete it*; in the editor: *Name*, *Shown first in*, *Prompt*, and (§7) *Condense*, *Condensing with ‹harness›…*, *Back to raw text*, *Cancel*.
- **Origin marks:** ✎ typed, ↺ **Prompt history**, ▤ file, ◎ Granola, # issue — the mark's tooltip says which, in words.
- **Glossary:** **Saved prompt**, **Library**, **Source**, **Prompt history** and **Orders**. *Saved prompt* and *Library* landed with #70 and *Source* with #72; this spec adds no term (§7, on *Condense*).

## 11. Build order

1. **The popover** ([#75](https://github.com/daedalus1215/Malkuth/issues/75), found missing under #42 and built first): the **Prompt history** popover this tab extends. Built.
2. **The Library** ([#70](https://github.com/daedalus1215/Malkuth/issues/70)): the store, `/api/prompts`, the **Saved** tab, saving from the box and from history, the row menu. Built (PR #77).
3. **The issue Source** ([#72](https://github.com/daedalus1215/Malkuth/issues/72)): `gh` in the chat's folder, raw text into the editor. Built (PR #79).
4. **Condense** ([#73](https://github.com/daedalus1215/Malkuth/issues/73)): §7 above — the editor button, its two settings, the direct print-mode run. Built (#82, PR #83).
5. **Granola**: held back (§8). If revived, it gets its own decisions (route, where its key lives, picking a meeting, what a meeting becomes as raw text) before any build.

Each step leaves the app working; steps 2–4 left theirs working as they landed. Tests are `npm test` (`node --test`): the store and the pure tab half (`test/prompts.test.js`, `test/saved.test.js`), the routes end to end on a scratch server (`test/prompts-server.test.js`, `test/issues-server.test.js`), and the sources against fake runners — a fake `gh` in `test/issues.test.js`, print-mode fakes for *Condense* — never a real key, a real `gh` account or a live 4747 server.

## 12. Held back and out of scope

From the map's Notes and *Not yet specified* ([#69](https://github.com/daedalus1215/Malkuth/issues/69)):

- **Granola as a Source** (§8) — dropped for now; its reserved origin and mark stay.
- **Fill-in blanks** (`{branch}`), which would make a saved prompt a template.
- **A URL as a Source**; **another chat's transcript as a Source**.
- **Exporting** a saved prompt as a harness's own command or skill file.
- **A "new meetings" badge** on a future Granola source.
- **Watching sources** and filling the **Library** unasked — sources are pulled on demand only (§5).
- **Version-controlling the Library** in this repo, or syncing it between installs.
- **Reading Granola's desktop cache or its internal API** (§8).
- *Condense* on **Saved** rows or in the message box (§7).

## 13. Reconciliations made while writing this spec

- **The glossary terms are already there.** #74 asked for **Saved prompt** and **Library** to be added to `GLOSSARY.md`; both landed with #70 (and **Source** with #72), so this spec adds none and duplicates none.
- **Granola is dropped, not pending.** The map's Notes and #73's Answer both speak of Granola as the next source ("Granola later"); the user dropped it on 2026-12-17 (§8). §7's "the editor button on any text, whatever its origin" stands without it.
- **Condense is a print-mode call, not "an agent".** The map's Notes say a **Source**'s raw text comes with "a *Condense* button that has an agent turn it into a brief"; #73 settled the sharper form — a direct print-mode call, never a chat (§7) — and this spec follows #73.
- **The reserved `granola` origin.** The store and tab marks know `granola` from #70, before any Granola **Source** existed; with the source dropped (§8) it stays as a reserved slot, not a promise.
