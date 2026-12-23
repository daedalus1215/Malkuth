# Malkuth

*Named for Malkuth, the Kingdom: the tenth sephirah of the Tree of Life, where what happens above takes visible form.*

An isometric map that shows the coding agents you have running (Claude Code, omp, pi, Hermes, opencode and Grok in Cursor) and what each one is doing right now. It opens on the **City** (the other themes are below):

- Each **project** (working directory) is a city **block**, with its headquarters on it. A Claude session from the VS Code extension always starts in the workspace's first folder, so Malkuth places it by what it's working on instead: the repo (or workspace folder) of the files it reads and edits, the folders its shell moves into, and the files you open or select in the editor, with recent work counting most. Resume still starts it from its original folder.
- Each **agent** is a **tower** on its project's block. The sign near its top shows the harness: Claude's coral ✳, omp's blue π, pi's teal π, Hermes's gold ☤, opencode's silver ▣, Grok's rust ✦. The band round its top is coloured by model, so two omps on different models look different. It rises with the tokens the agent uses, and a crane stands on its roof while it works and has storeys to go. Its running subagents are delivery vans at its door.
- The **beacon** on its roof is lit in its state's colour, and a sign over the tower says what it's doing: a thought bubble while it thinks, the kind of tool it's running (💻 shell, ✏️ edit, 📖 read, 🔍 search, 🌐 web, 🤖 subagent…), 💬 while it replies. Once it stops, the sign says why:
  - **!** (yellow): it finished and you haven't looked at it yet. The flag drops after 45 minutes.
  - **?** (yellow): it ended by asking you something. This one stays until you look.
  - **needs you** (orange): Claude is blocked on a permission prompt or a question. A police car waits at the kerb by its tower.
  - **✕** (red): it hit an error, and a fire engine comes to it.
  - **z z** (dim): idle, and you've already seen it.

  Clicked one by accident? **Mark unread** (or `U`) in its panel brings its **!** or **?** back and lets it go.

Click a tower, or its row in the list on the left, to open the detail panel: harness, model, branch, context size, your last prompt, and a live feed of the transcript (prompts, replies, tool calls with their results, thinking). **Focus terminal** brings that agent's terminal window forward, including the right tmux pane. **⤢ Taller** / **⤢ Expand** (or `E`, or `Ctrl+E` even while typing in the message box) steps the panel through three views: the default; taller, which keeps the width but folds the header details away so the feed has more height; and expanded, which widens the panel across the map with larger text, for reading long replies. It stays in the view you pick until you change it. **A−** / **A+** (or `-` / `=`) make the feed's text smaller or larger, in either width; double-click them to reset. The size is remembered.

**The map key** (`Shift+K`, in a town theme: City, Japan) lists each signal on the map and what it means, in the showing sheet's words: the beacon and its colour for each state (Edo's lantern, Sengoku's jewel), the bubbles, the crane, the vans, the traffic and the responders, lit windows, fireworks and the stadium's cheer. Hover over an agent's building and its card says what its sign shows now and how far up it's grown (Storey 7 of 24, going up: a crane on its roof).

**Copy** sits in the corner of every quote and code block in a reply. When you ask an agent to draft a message for someone, it usually puts it in a `>` quote, which the feed shows as a quote block; **Copy** puts its plain text (line breaks kept, no `>` or `**`) on your clipboard, ready to paste outside. If the agent didn't quote it, ask it to.

**Panel colours** (**Menu → Game**, `Shift+L`, or the ☀ / ☾ in a chat's header) put the chats, the list, the top bar, the menus and the tooltips in dark text on a light ground, or back in the theme's dark, without touching the map's time of day. Each theme keeps its own colours: pale concrete in the city (Japan wears it too, with its own lines), and cream under the park's awning. *As your desktop's* follows your system's light or dark setting, and switches when it does; `Shift+L` and the header's switch flip whatever the panels show and keep it. The Terminal tab stays dark either way, like the terminal it mirrors, and so does a theme's console along the bottom.

**Pinned chats** (`📌` in a panel's header, or `Shift+P`) keep a chat on the screen while you look at the others: it stands up as its own panel to the left of the one you're looking at, live and fully usable (feed, terminal, changes, messages, menus, queued orders), and the panel goes on to whoever you pick next. Up to **eight** pinned chats at a time, so nine chats on the screen; they share the width they have, shrinking to fit, and when even that's too tight the oldest wait until there's room. Pick a pinned chat (its row or its building on the map) and it comes to the fore, where the panel is. Click into a chat and the keys go to that one (it gets a ring): `E` steps *it* through taller and expanded, and `T`, `G`, `F`, `/`, `-` `=`, `F2` and `Esc` all act on it; `,` and `.` move the keys to the chat to the left or right, and `<` `>` move a chat a column along. **Drag a chat by its header** to dock it, as in VS Code: over another chat a shaded box shows where it would land: its left or right edge gives it a column of its own on that side, its top or bottom half stacks it above or below that chat, the two sharing the column's height (drag the edge between them to share it out; double-click it to share evenly). The one you're looking at can be docked too, and the next agent you pick opens where it stands. The columns, the stacks and their heights are remembered. **Shift+click** a row in the list pins that agent without opening it, or lets a pinned one go; pinned agents' rows wear a 📌. Expanding a chat while others are pinned widens it across the map with the others kept beside it, narrower, or, if you'd rather (**Menu → Game**), shows it alone while the others wait. Drag a chat's left edge to set its width (double-click the edge to let it go back); the widths are remembered. When a chat you're not in finishes, asks you something or needs you, it pulses in that colour, with a chime, until you click into it (or, if it's waiting for room, you're told). An agent that exits keeps its pinned chat, read from disk with a Resume button, and it goes live again if the agent comes back; you can pin a sleeping session too, to read it beside the others. `📌` again, or its ×, lets it go. Pinned chats, and the view each was in, are remembered in the browser, and come back on a reload for the agents that are still about.

**Groups** keep chats that belong together: one feature's agents across worktrees, a lead and its helpers, a review pass. Ctrl+click rows in the list (or pick out a lot's agents) and press **Group them**, then type its name. In the list each group gets a header: its colour, name, how many chats it has, and a dot for the worst of them (needs you, error, busy). Its chats sit under the header and the ones in no group come after, under **Not in a group**. Click a group's header to take the map round to its chats, and its caret ▾ to fold it. A folded group still shows its chats that need you, so folding never hides one, and folding changes nothing on the map. Drag a row onto a group to add it, or onto **Not in a group** to take it out. A chat is in one group at most, so adding it to another moves it. Double-click a group's name to rename it, and × breaks it up (its chats stay). **⧉** opens the whole group in one move: the one that needs you most comes to the fore, the rest are pinned beside it (Shift+click stacks them two high), and they're all picked out together, so a message can go to each. With the list sectioned some other way (**Sections**, below), each grouped row carries its group's chip instead, and a strip of the groups' chips over the list does what the headers do. Groups are kept in `memory.json`, so every tab and box sees the same ones, and they outlast a reload and the agents' sleeping and waking. A chat keeps its place when its session changes under it: a Claude agent that `/clear`s stays in, and so does a new session started in a chat's folder after that chat has ended. A chat not seen for 60 days drops out of its group.

On the map each grouped chat's building flies its group's flag in the group's colour: a pennant off a City tower, a *nobori* banner by a Japan townhouse or yagura, a pennant off a Park ride. The flag has no name on it: point at the building, or select it, and its name tag carries the group's chip. Selecting one chat of a group rings the rest in the group's colour, on the minimap too, and pointing at a group's header in either list does the same. Nothing is drawn between a group's chats on different lots or boxes, and in a map view (<kbd>V</kbd>) the flags fade with the rest. **Groups on the map** (in **Menu** / <kbd>F10</kbd> under Game) shows the flags **always** (the default) or only **when one is selected**, the selected chat's group's. The map key (<kbd>Shift+K</kbd>) says what a flag means.

**Drag a building** to move it or to group its chat. Hold the left button still on a chat's building: a ring fills under the pointer, and after a moment the building lifts and rides with the pointer, half-seen, a dashed footprint left where it stood (a press that moves sooner is a box or a pan, as ever, and a quick one a click). Over its own lot's ground or the lawns round it, the spot it would take shows green; let go and it's moved there, kept as the panel's **Move** keeps it, on every page, and it stays put across a `/clear`. On Park it's the chat's ride. Anywhere it can't go shows red with the reason by the pointer, and letting go there puts it back. Over another chat's building that one rings and the pointer says what a drop would do: the dragged chat **joins its group**, or the two make **a new group** (named at once, as **Group them** does); the building stays where it stood, and it works across lots and boxes. A hall, a landmark and a finished session's building aren't for dropping on. <kbd>Esc</kbd> or a right-click while it's lifted puts it back. A building that's in the selection takes the rest of the selection on its lot with it, keeping their arrangement, and they land together or not at all. A move or a grouping ends with a toast whose **Undo** puts things back as they were. The chat menu's **Move its tower** (machiya, yagura, works, ride) is the same move without a drag: click where it should go.

**Sections** (the control over the list, and in **Menu** / <kbd>F10</kbd> under Agent list) cuts the Agents list one way at a time: by **group** (the default: with no groups made, a plain list), **project** (a section per lot, as the map has them, with a **+** for a new agent there), **box**, **harness**, **state** (needs you, done, error, working, idle, then asleep), or **none**. Every header has the same shape: fold caret, worst-state dot, name, count; hover a box's for its tally. Within a section the rows keep their order, what needs you first and then the most recent. Each way keeps its own folds in this browser, so switching back finds them as you left them. A folded section still shows its chats that need you, and 1–9, <kbd>Tab</kbd> and <kbd>N</kbd> go in the order you see, skipping what's folded away.

**The chat menu**: right-click a chat's row in either list, or its building on the map (a subagent's copy counts as its chat's), or press <kbd>Shift+F10</kbd> or the Menu key on the selected chat. It opens with the chat's name and state, its folder and its last prompt, then what you can do with it in parts: **Now** (write to it, its terminal, focus its terminal), **Keep** (pin, mark unread, rename), **Group** (put it in a group, or move it to another, or take it out), **Copy** (its last prompt, its session id), **Folder** (a terminal there, open it, a new agent there), then moving its building or its look, and stopping it. A past session's menu opens with **Resume it** and **Resume it here, in its terminal**, and ends with putting it to rest or taking its building down. The menu follows the chat, not the list: a running session's History row gets the same menu as its Agents row. What can never apply isn't there; what can't be done just now is greyed, and hovering it says why. Each item with a key shows it. A group's header has its own menu (open it, the map round to its chats, pin them, rename, stop them, break it up), and so do several chats picked out (Ctrl+click rows in either list, or a box on the map): write to all of them, resume the ones that aren't running, group them, pin, copy their last prompts, stop them. Picking out in one list lets go of what was picked out in the other. In the menu ↑↓ move, → opens a submenu and ← closes it, <kbd>Enter</kbd> runs, <kbd>Esc</kbd> closes, and a letter jumps to the next item starting with it. A hall, a landmark and empty ground keep the lot's menu.

**Rename** (or `F2`) gives an agent a name of your own, in place of the one its harness made up. The name belongs to the session, not the process, so it stays when the agent sleeps, comes back when you resume it, and shows in History and Day. A Claude agent that `/clear`s into a new session keeps it (and any queued orders). Clear the box (or press **Reset**) to go back to the harness's name. Names live in `memory.json` beside the rest of Malkuth's memory, and are forgotten 60 days after the agent was last seen.

## Talking to agents

Agents that run inside **tmux** (marked ⌨ in the list) can be driven from the panel:

- **Pictures**: 📎, paste (⌘V / Ctrl+V) or drop images onto the message box. They're saved under `~/.local/state/malkuth/uploads/` (kept 7 days) and sent as file paths after your text; Claude Code turns each path into an attached image, and other harnesses can read the file.
- **Message box**: type and press Enter. Multi-line text is sent as a single paste. If the agent is busy, it's queued the way typing into the terminal would be.
- **Skills and commands**: type `/` at the start of the message box and a menu offers the agent's skills and commands, as Claude Code's own prompt does, each with what it's for: yours, the project's, plugins', and Claude Code's own (`/simplify`, `/compact`, `/model`…). Type on to narrow it (`/gri` finds `/grilling`, `/docx` a plugin's `anthropic-skills:docx`). ↑ ↓ pick one, and Tab or Enter fills it in, ready for whatever you want to add after it; Enter on one you've typed in full sends it. Esc puts the menu away. Claude, omp and opencode agents. For Claude the list is the one Claude gave the model for that session (in its transcript), plus the skills and commands in `~/.claude/` and the project's `.claude/` folders (where the ones only you may start live), plus Claude Code's built-in commands; a session that hasn't had a prompt yet borrows Claude Code's own skills from another session's list. For omp it's the skills omp itself reports for the agent's folder (`omp skill list` — the same list its own "/" menu completes, under the session's profile when it runs with one, and the ones hidden from the model included, as its menu offers them), falling back to the skill folders on disk (`.omp/`, `.claude/`, `.agents/`, in the folder's ancestors and under home) and the `customDirectories` in omp's config when its CLI can't answer. For opencode it's what opencode's own background service reports for the agent's folder (every skill it can load and its user commands), plus the skills and commands on disk (`.opencode/`, `~/.config/opencode/`, `.claude/`, `.agents/`) and in its `opencode.json(c)`, plus opencode's built-in TUI commands (`/new`, `/compact`, `/models`, `/connect`, …). Picking a command fills in `/name`; picking an opencode skill fills in `@name`, the form opencode's TUI loads a skill from (a Claude or omp skill picked the same way fills in `/name`, as both expect).
- **Menus**: when the agent shows a selection menu (a Claude permission prompt, an omp question…), the options appear as buttons under its status. Clicking one moves the cursor there, checks that it landed, and only then presses Enter. If the menu changed since you looked, nothing is sent. A menu on screen also flags the agent as **needs you**, whatever harness it is. Unnumbered menus count too when their footer says Enter confirms. One example is Claude's folder-trust dialog, whose cursor starts on **No, exit**. A Claude agent in tmux appears on the map while that dialog is up, before Claude has registered the session.
- **OpenCode questions**: opencode's `question` tool waits as a pending form in its service, not as a menu on its screen (its dialog shows no cursor marker to scrape). Malkuth reads those forms from the service, so the panel shows the question, each option with its description, and a type-your-own box where one is allowed — as buttons you can answer from the map with no terminal in focus, across all its questions at once, or **Dismiss** to cancel it. A lone single-choice question submits on the click. Answering in the pane works too, as before; a typed message is refused while a question is up so it cannot land inside the dialog.
- **Terminal tab**: a live, coloured mirror of the agent's screen. Scroll up to read back: it shows tmux scrollback (and holds still while you're scrolled up), or, for fullscreen UIs like Claude Code's that keep no scrollback, passes the mouse wheel to the agent so it scrolls its own view.
- **Keys**: Esc (interrupt), ↑ ↓ Enter Tab ⇧Tab, and Ctrl-C (asks first).

Typed text is refused while a menu is on screen, so a message can't accidentally pick an option.

### Queued orders

**Queue** (or Alt+Enter) instead of **Send** holds the message until the agent finishes what it's doing, then sends it. Queue several and they go one at a time, each once the agent has finished the last. A queue pauses when the agent ends by asking you something, stops on an error, or shows a menu, since the next order may not make sense any more. Answer it, or press **now** on an order to send it anyway. Each order can be moved up or down or dropped. In the roster, ☰ shows how many are waiting. Queues belong to the conversation, and are kept in `~/.local/state/malkuth/orders.json`, so they survive a restart of Malkuth.

When several agents are picked out together (by clicking their lot, or dragging a box over the map; Shift-drag if you set **Left drag** to move the map), the message box offers **also to the others picked out**: Send or Queue then goes to each of them.

## Watching for trouble

- **Looks stuck** (⚠ in the list, a red **!** badge on the map, a desktop notification with 🔔 on): a working agent whose last four tool calls all failed, that made the same call (same tool, same arguments) four times in a row, that has had one tool call running for 10 minutes, or that has written nothing for 10 minutes. The panel says which, and since when. A prompt from you clears the first two.
- **Same files** (⚡): two agents edited the same file within half an hour of each other. A dashed line joins them on the map, and each one's panel names the other and the files, with a link to it. Two agents editing different files in the same work tree get a quieter note, since each one's tests, builds and commits see the other's half-done work. A git worktree each keeps them apart.

Edits are seen from the agents' own edit tools (Edit, Write, apply_patch and the like). A file changed with `sed -i` or a script doesn't count toward a clash, though git still sees it (below).

### What it changed

The **Changes** tab (`G`) shows the uncommitted changes in the agent's git repo, against HEAD. **Its edits** lists the files its edit tools touched that are still uncommitted, with their diff. **All uncommitted** shows everything in the repo, including changes it made through the shell and changes from you or other agents, with its own files marked. Files it edited that have since been committed or put back are listed below. It refreshes every 5 seconds while open. Each lot's sign shows its repo's uncommitted file count as `±N`, checked every 10 seconds.

Agents in plain terminal windows stay watch-only. There's no clean way to type into another program's terminal without root.

Grok chats in Cursor are the same: Malkuth reads their transcripts and can bring Cursor forward, but typing goes through Cursor. **Stop** on one of those chats takes it off the map; Cursor itself keeps running, and the chat comes back if it writes again. A `cursor-agent` started in tmux (from **+ New agent**, or by hand) can be driven and stopped from the panel like the other harnesses. Malkuth starts the newest Cursor CLI it can find (the copy Cursor ships, or `cursor-agent` on PATH). That CLI has to be logged in (`cursor-agent login`); Cursor itself being signed in is not enough.

### Starting agents from the map

**+ New agent** (or `A`, or **New agent here** in a panel) picks a harness, folder, model or profile, an optional name and first prompt. The folder box searches as you type: the map's lots, running agents' folders and the folders in your project directories (`MALKUTH_PROJECT_DIRS`), with every word you type matched anywhere in the path and hits in the folder's own name first. ↑ ↓ and Enter pick one, or type any path. In the first prompt, `Tab` goes straight to **Start agent** (then `Enter` starts it), or `Ctrl+Enter` starts it at once. Each agent gets its own tmux session named after it:

```
claude --model <m> -n <name> "<prompt>"
omp --model=<m> "<prompt>"        # or --profile=<p>, which brings its own model
pi --model <m> "<prompt>"
hermes -p <p> chat -q "<prompt>"  # or chat -m <m>, when there are no named profiles
opencode -s <id> --prompt "<prompt>"  # with a model picked: the session is made on it first (below)
opencode --prompt "<prompt>"          # no model: the TUI starts on the model you last picked in it
cursor-agent --trust --model <m> "<prompt>"
```

For opencode the model box offers every model its background service reports, each also as `provider/model#variant` for its variants; picking one makes the session on that model (and variant) through the service first — the TUI itself refuses `--model` — and the **Name** becomes the session's title. When the service answers its model list, a pick it doesn't offer fails the launch with that said, rather than starting an agent that errors on its first prompt; if the service isn't answering, the launch goes ahead unchecked, as before. That check asks for the launch folder's own list, so a model a project's own opencode config adds goes through in that project, though the suggestions (one list for every folder) don't show it. A profile brings its own model, so picking one hides the model box. omp's profiles are the folders in `~/.omp/profiles`, and "default" leaves the flag off. Hermes lists `default` (the root `~/.hermes`) and each `~/.hermes/profiles/<name>`, with the model each one's `config.yaml` sets. The dialog always names one, because a bare `hermes` runs in whichever profile `hermes profile use` left active. It starts on the active one, marked "(active)", and then remembers your last pick.

Tick **Open a terminal window too** to also get an Alacritty window attached to it, via `uwsm-app -- xdg-terminal-exec`, like Super+Enter. Untick it to run the agent headless and work with it only from the map; **Open terminal** in its panel attaches a window later. Set `MALKUTH_TERMINAL="alacritty -e"` to use a different terminal.

To make an agent you start yourself controllable, run it in tmux: `tmux new -s fix-auth claude`.

#### opencode session plugin (optional)

opencode doesn't write down which session each of its TUIs is showing, so where several TUIs run in the same folder Malkuth matches them to sessions by folder and start time — and can't follow a `/new` or a session switch in the TUI. The small plugin in `tools/opencode-malkuth/` closes that gap: a TUI plugin that reports the session its TUI is on (`~/.local/state/malkuth/opencode-sessions/<pid>.json`, pid and session only), which Malkuth then trusts over its guesswork. Without it, everything works exactly as before.

To install it (once, by hand — Malkuth never edits your opencode config):

```sh
cp -r tools/opencode-malkuth ~/.config/opencode/malkuth-opencode
# then add "./malkuth-opencode" to "plugins" in ~/.config/opencode/cli.json
```

### Stopping agents, and empty lots

**Stop** in an agent's panel ends it after a confirm. It works on any agent, in tmux or not. Malkuth sends SIGTERM, and SIGKILL if the agent hasn't exited after 5 seconds. It only signals the pid if that process still has the start time Malkuth saw, so a reused pid is never hit. Its chat then closes; the conversation stays in History, where you can resume it (the Stop in the chat menu, and Stop its chats on a group, also close the chat).

- **Agents Malkuth started** (or any agent that is the only process in its tmux pane): the tmux session ends with the agent, and any terminal window attached to it closes.
- **An agent under a shell in tmux, or in a plain terminal window**: a checkbox also closes that tmux pane or (on Hyprland) that window. Unticked, the shell stays.

The sessions Malkuth starts set tmux's `detach-on-destroy on` for themselves. With `detach-on-destroy off` in your `tmux.conf`, a terminal attached to an agent that exits would otherwise jump to another session, possibly another agent's, and what you type next would go there. Stop sets the same option on an agent's own session just before stopping it.

A project keeps its **lot** after its last agent leaves, for 14 days after an agent was last seen there. Click an empty lot (or right-click any lot) for **New agent here**, **Open terminal here** and, when it's empty, **Clear lot**. Lots are kept in `memory.json`, so every browser sees the same map.

A lot is a **project**, not a folder: a git repo is one lot, so an agent started in one of its subfolders, or in one of its worktrees, works on the repo's lot (a worktree's on its main checkout's), and its time, changes and commits count there. The lot's menu lists the other folders working on it under **Also here**, each with a ✕ that splits it off into a lot of its own (a worktree for a long side job, say), with whatever is under it; that lot's menu has **Back onto** to put it back. For projects in separate folders that belong together (a frontend and its backend, say), **Join onto…** in a lot's menu puts it onto another: its agents move there, and its time and changes count there, on the signs and in the Day tab. The lot it went onto lists it under **Joined here**, and its ✕ splits it off again. Joins and splits are kept in `memory.json` too.

**Open terminal here** (in the lot menu, **Terminal here** in a panel, or `O`) opens a terminal window in that folder with just your shell, no agent. It's your default terminal (`xdg-terminal-exec --dir=…`, like Super+Enter, or `MALKUTH_TERMINAL`), and Malkuth doesn't track it.

**Move hall** (in the lot menu) moves a lot, hall and all, to another spot on the map: click where it should go, and the free spot for a lot nearest your click (outlined green, or red where another lot stands) takes it. Its town goes with it, and the server keeps where it is, so every page and every browser shows it there (one open elsewhere sees it move).

**Files here** (in a panel, or `L`) opens that folder in your file manager: the Finder on macOS, and on Linux whatever opens folders for `xdg-open` (through `uwsm-app` where there is one), or `MALKUTH_FILES` (e.g. `nautilus`). An agent on another box keeps its folder there, so for one of those it says to open a terminal instead.

## Other boxes (outposts)

Agents on other machines can live on the same map. Each box runs its own Malkuth, as usual and on its own loopback, and this one reaches it over ssh:

```sh
# in .env, or MALKUTH_OUTPOSTS=… / --outposts …
MALKUTH_OUTPOSTS=studio,attic=me@192.0.2.10
```

Each entry is an ssh alias from `~/.ssh/config`, or `name=user@host`. Add `#port` (`gpu=me@gpu#4800`) if that box's Malkuth isn't on 4747. For each box Malkuth keeps an `ssh -N -L` tunnel open to a unix socket under `~/.local/state/malkuth/outposts/`, reconnecting when it drops. It uses `BatchMode`, so a key with a passphrase has to be loaded into your ssh-agent first (`ssh-add`, or log in to the box once with `AddKeysToAgent yes` in your ssh config): nobody is there to type it. Boxes that take only a password need a key set up (`ssh-copy-id`). Nothing on the other box listens on the network, and nothing on it changes.

Its agents show up with the box's name beside them (`studio`), and its projects get lots of their own (`app @studio`). Everything in the panel works as it does here (feed, terminal mirror, messages, menus, queued orders, Changes, Stop, Rename), passed through to that box's Malkuth. **Focus terminal** opens a terminal here running `ssh -t <box> tmux attach` on the agent's session, and **Terminal here** opens a shell on the box in that folder. Pictures you attach are saved on the box, where the agent can read them. **New agent** starts one there when you give the folder as `studio:~/app`, and **Resume** of one of its sessions starts it there; either way it runs in tmux on that box, and a terminal window here attaches to it.

`⇄ 1/2 boxes` in the top bar shows how many are reachable; hover it for why one isn't. When a box drops out, its agents stay where they were, marked *Lost contact with <box>* (and no longer controllable), until it's back.

With outposts, pick **Box** under **Sections** (above) for this machine first, then each box, each under a header with its count, the worst of its agents' states, whether it's reachable, and a **+** for a new agent there.

**Rail of boxes** (in **Menu** / <kbd>F10</kbd>, under Boxes, once there are outposts) puts a strip left of the list, a button per box (and **All**) with a badge for what needs you there and a dot while something's working. Pick one and the list shows only that box's agents, sectioned as the list is, and, with **the map shows only the picked box** (the default), so does the map. <kbd>[</kbd> and <kbd>]</kbd> step through them.

Each box keeps its own colour everywhere it's shown. An outpost only ever passes on its own agents, so a box that's a hub of its own boxes doesn't bring them along, and two boxes that list each other don't echo.

A box can also be reached directly, without ssh, as `name=http://host:4747` (with that Malkuth started with `--host 0.0.0.0 --allow-host <its address>`). Anyone on the network can then read and drive its agents, so only do this on a network that's yours alone.

## Coming back after a restart

Malkuth remembers which agents were running. When you start it again (after a reboot, a crash, or just stopping it), any of those that aren't running any more come back **asleep**: greyed where they stood, under a **z z**. A banner sums them up, for example *"3 agents were running when malkuth last stopped · 1 mid-task, 1 waiting on you"*, with **Resume all**, **Review** and **Put to rest**.

- **Review**: click a sleeping agent to read its whole transcript from disk, and see how it ended (was working on…, asked you…, finished…).
- **Resume**: starts it again in a new tmux session, in its own project folder, with "open a terminal window" optional:
  - `claude --resume <id>` (same model)
  - `omp --restore=<session file>`: also carries on the turn and subagents the last process left unfinished
  - `pi --session <file>`
  - `hermes chat --resume <id>`
  - `opencode --session <id>`
- **Resume here**, when the terminal it ran in is still open (you quit the agent but left its window at a shell prompt): picks it back up there instead. In a tmux pane at a shell prompt Malkuth types the resume command in; in any other window it puts the command on your clipboard and takes you to the window, to paste at the prompt. **Focus terminal** (`F`) goes back to that terminal too. Malkuth remembers the window each agent runs in (a window by its address and the terminal's process, a tmux pane by its id), across restarts, and forgets it once it closes or another agent starts in it. Agents in the tmux sessions Malkuth starts don't leave one behind: their pane closes with them.
- **Put to rest**: takes it off the list. It stays in History. In the City and the Theme park its building stays standing (below).

An agent that dies within two minutes before Malkuth stops counts as "was running", since a reboot kills terminals and Malkuth in no particular order. Agents you close while Malkuth is watching don't come back asleep; they're in History. If you're looking at an agent when it exits, its panel stays open with a Resume button.

### Buildings left standing

In the **City** and the **Theme park** an agent's building outlasts it. When a session is done with (you close it, put it to rest, or it's been asleep a week), its tower or ride stays where it stood, as it was, so the town builds up over the days. Only a session that did some work (a prompt, or tokens used) leaves one. Click one to see its session: it's **At rest**, **Resume** picks it back up in the same building, and **Take down** removes the building for good (the session stays in History). In the city, once a block's ten places are taken, its towers go up on the lawns round it, nearest first; a new block never goes up over them, and nothing you build goes on one. Their names show close up, or when you point at one. Malkuth keeps them in its memory (the newest 3,000), and where each stands, and its look, is kept with the town, so every page shows the same city. The other themes don't show them.

Resuming brings back the conversation, not processes: dev servers, background shells and half-finished commands are gone. Claude reopens with its context loaded and waits for you. omp `--restore` tries to carry on by itself.

**History** (`H`, or the tab above the agent list) lists the last 7 days of sessions from every harness, read from their transcripts. Each shows how it ended, and a filter box searches titles, projects, models and prompts. **Sections** beside the filter cuts it by **day** (the day each session was last active: Today, Yesterday, then the date; the default), **project**, **harness**, **how it ended** (Running, Asked you, Was waiting on you, Error, Stopped mid-task, Interrupted, Finished), **group**, or **none**. Click a header to fold it (a group's header takes the map round to its chats instead, and its caret folds it); the filter narrows within the sections. Any past session can be grouped: under **group**, drag it onto a group's header (or onto **Not in a group** to take it out); under the others a grouped session wears its group's chip. Any of them can be reviewed and resumed. It covers whatever the harnesses keep: Claude deletes transcripts after 30 days unless you set `cleanupPeriodDays`.

The memory lives in `~/.local/state/malkuth/memory.json`.

## The day, and notes from it

**Day** (`D`, or the third tab) shows what the agents did on one day, grouped by project. Every project shows its **agent time**, and every session its time range, working time and prompt count. Click a session to read it or resume it. The arrows and the date box step through days.

**Week** (the toggle above the date) shows Monday to Sunday instead: each project's agent time for the week with a bar per day, and a row for all projects. Click a bar to open that day; the arrows step a week at a time. Each project's sign on the map shows its agent time so far today, updated every minute.

**Dashboard** (the Dashboard button in the Day tab, or `/dashboard.html`) is the same day data over a longer range: 7, 30 or 90 days ending today (or at `?end=YYYY-MM-DD`), each total compared with the previous period of the same length. It shows daily agent time stacked by project, a per-project table (agent and wall time, sessions, prompts, tool calls, git/GitHub actions, links), breakdowns by harness, model and box, tool-call counts by kind, and a by-day table. `GET /api/metrics?days=30` serves it (`lib/day.js` `summarizeRange`); a hub asks its outposts for their range (`own=1&sessions=1&start=…&end=…`) and adds them in, kept days standing in for a box that can't answer.

Agent time adds up each agent's working time: from each prompt to the agent's last action before it went idle. Time spent waiting for your next prompt doesn't count, and neither does any pause over 5 minutes, such as a permission prompt nobody answered. Two agents working for an hour in parallel make 2h. **Wall time**, in the summary line, is how long at least one agent was working.

**Draft notes** saves a digest of the day: for each session, its prompts with the reply each one ended on, git and GitHub commands, GitHub links, tool counts and times. It then opens **New agent** with a first prompt that asks the agent to draft that day's brag doc and the next working day's huddle from the digest. The agent follows the layout and style of the notes already in its folder and adds to existing files rather than replacing them. Edit the prompt, pick the harness and model, and start it. To have the folder filled in for you, start Malkuth with `--notes-dir ~/path/to/notes` (or `MALKUTH_NOTES_DIR`). Otherwise it remembers the last folder you drafted notes in.

While Malkuth runs, it saves each day every 15 minutes to `~/.local/state/malkuth/days/YYYY-MM-DD.json`, with the digest beside it as `.md`. Reading a day merges in what was saved, so a session stays in its day after the harness has deleted its transcript.

## Themes

The look is a **theme**, picked from the menu in the top bar and remembered in the browser (or forced with `?theme=japan` in the URL). A theme supplies everything you see and hear: the sprites, stations, buildings and scenery on the canvas, the palette and shape of the panels, the words on the buttons, and the sounds.

- **City**, the default, is a downtown of its own. Each project is a city block with its headquarters on it, and every agent is a tower on the block, its own: no two neighbours look alike (glass, brick, stone, deco or modern, crowned with a spire, a dome, antennas, a helipad, a pyramid, a roof garden, a stepped top or a water tank), banded in its model's colour, with its harness's sign near the top (✳, π, ☤) and a beacon on the roof in its state's colour. **Change look** and **Change crown** in its panel choose its tower for yourself (Shift-click steps back); the choice goes by its session, so the tower stays as you set it when the agent is restarted or resumed, and every page shows it. Stepping round to the one its block gave it hands that part back to the block. It rises with the tokens the agent has used this session (new input, cache writes and output: cache reads, the same context read again every turn, don't count; the panel shows it as **Used**), quickly at first, and at its tallest, twenty-four storeys, by two million; while the agent works and the tower has storeys to go, a crane stands on its roof. Its subagents are delivery vans at its door, its picture in its panel is its tower, and the block's car park has a car for each. A block can be zoned (click it: the Zone row in its card, Downtown, Industrial, Residential, Commercial, Harbor or Civic, kept with the town so every page agrees). When it's **zoned industrial**: There, its agents are works instead of towers, five kinds by station so neighbours differ: a factory (a hall under a ribbed sawtooth roof, its brick chimney), a power station (a cooling tower, a flue stack, a turbine hall), a refinery (storage tanks, a column with platforms up it, a flare stack), a grain mill (silos under their head-house, a conveyor up from the intake shed) and a depot (a high-bay store, stacks of containers, a gantry crane). Each grows on the towers' curve: its chimney, stack, column, silos or store rise to a little over the tallest tower by two million tokens, and a refinery adds tanks and a depot stacks its containers higher as it goes. While the agent works its stacks smoke, the cooling tower steams, the flare burns, the furnace windows glow and the crane and conveyor run. Each keeps its model's band, its harness's sign and its state's beacon. The block's headquarters becomes a works office with a sawtooth shed, its paving is concrete with yellow lines round each works, its car park holds lorries, and lorries join the traffic: one while there are any works, and one more for each works at work. **Change look** goes on through the five works after the five towers, so any agent can be one (a works has no crown, so **Change crown** is greyed for it). The other four zones each have five buildings of their own, handed out the same way and rising on the same curve. **Residential**: rowhouses, walk-up flats, a tower block, a villa, a mansion block. **Commercial**: a high-street parade, a department store, a mall with its car park, a cinema, a hotel; their shop glass stays lit after dark. **Harbor**: a warehouse, a container crane, a ferry terminal, a lighthouse, a dry dock, all round a quay. **Civic**: a town hall, a library, a school, a hospital, a museum. Change look reaches all of them. Every other sheet with zones has its own sets. Japan never swaps an agent's building or its keep, so its zones show in the yard round the keep instead: one of the era's five pieces for the zone (a nagaya row or a kabuki theatre in Edo, a thatched minka or a war junk in Sengoku), by the ward's seed. **Build** (B) puts up buildings of your own on the lawns: a bus stop, a corner shop, a café, a pocket park, a fountain plaza, a footbridge, a radio mast, a station and a stadium. They're paid for in the park's tickets, one balance, since the same work earns both. They never go on a street, a footpath, the square or a project's block, and a new project's block goes up on a cell you haven't built on. The footbridge is the one over a street: it snaps across the one you point at, with its stairs on the lawn either side, and the traffic passes under it. A bus stop, shop, café or station faces the street it's by (R or Turn turns it). Buses come along that street to each stop and the station, pull in to the kerb, wait, and drive on. A stadium's scoreboard keeps the score, agents at work to agents finished, and when one finishes its crowd cheers and the scoreboard names it. The menu's **Industry** row has three more. A water tower's band is red, blue, green or gold, the colour you turn it to. A gasholder's bell rises in its guide frame as more agents work and settles slowly as they stop. A container yard faces the street it's by, and a flatbed lorry calls along that street: it pulls in, the yard's gantry crane lifts the top container off the middle stack, runs it out over the street and sets it on the lorry, and the lorry drives off with it. The next lorry comes half a minute later, or sooner while agents are at work. The row's last is a **freight railway**, laid rather than put up: drag across the lawns to lay track, 6 tickets a square (Ctrl-drag takes some up). Each square joins the track next to it, but never more than two, so a line runs one way and never branches. It crosses a street straight over both lanes at a level crossing, never at a junction, with barriers and flashing lights either side. A line of six squares or more has a goods train: a diesel and its wagons (containers on flats, tanks, hoppers, vans) come out of the goods shed at one end, run the line and go into the shed at the other, and the next comes back the other way. One runs every 80 seconds, or every 35 while agents are at work, with two wagons and one more for each agent at work, up to eight. As it comes, the crossings' barriers come down and the cars, buses and lorries wait at the line. A loop's train stands at a halt and goes once round. Click the track for its line's card: how long it is, when its train is due, and Take up all. The menu's **Infrastructure** row has five more. **Pylons** string themselves together with sagging cables: each to the nearest pylon within four squares (diagonals too), and as many more as join each run of them into one line, never round in a loop; and into a substation or a nuclear plant within four squares (two of those are never wired straight to each other). Each stands square across its line, and halfway round at a corner, its wires keeping to their sides; while you place one, its ghost shows how it would be strung. A **wind turbine** faces the town's wind, its rotor toward you: its blades turn while agents work, faster the more there are, and slow to a stop when they stop, and its light flashes red after dark in time with every other turbine's. A **construction site** has hoarding round it, its cabins, a digger in its pit and a frame going up, with a tower crane that lifts steel, skips and pallets of bricks off its pile and swings them over onto the frame; while agents work, the crane lifts and the digger digs, and when they stop, both stop where they are. A **substation** is a fenced yard of transformers under the gantry its lines come in to, with its control hut. A **nuclear plant** has two cooling towers that steam the harder the more agents work, and never quite stop, beside its reactor's dome, its stack, its turbine hall and the gantry its lines leave from. The grid carries **power**, too. A block is on it when a pylon stands within four squares of its edge, or a substation within eight, on a line that reaches a source: a nuclear plant, always on; a wind turbine, joined to the nearest pylon within four squares by a short cable of its own, while its blades turn (while agents work); or a block zoned industrial with a power station on it, while that agent works (it lights its own block, and feeds every line it's on). There's no limit to how many blocks a source feeds. After dark a powered block is lit up: more of its windows, its lobbies glazed all along and lit, their light out on the pavement, floodlights up its crowns, and street lights all along its kerbs (their posts stand by day too, unlit while its source is idle). A block off the grid looks as it always has, so nobody's city gets darker for not building; a wind-powered block dims when the agents stop for the night, while one on the nuclear plant stays lit. The houses and the street lights elsewhere need no power, and the cables don't glow. A block's card has a **Power** row (what feeds it, or how to get it on the grid), a nuclear plant's or a turbine's card says how many blocks it powers, and a pylon's or a substation's what its line carries. It's worked out again only when something's built, moved or taken down, a block moves, or agents start or stop work. Like the houses, what stands still of them is pre-drawn once for each zoom, so a wind farm costs little frame time. With sound on, you hear a bus pulling in where you can see it, and the crowd's cheer. A café has a figure for each agent at work, in its harness's colour, up to six (four at its tables outside, two in its window): one walks in from the kerb and sits down as its agent starts work, and gets up and goes when it stops. A station has a departures board under its canopy, a row for each running agent in its state's colour, those that need you first, then those at work ("+N more" past four); zoom in close and each row gives the agent's name and state. The houses and trees where you build give way, and a click on a building moves it, turns it or takes it down for its tickets back. Its card says what it does, and what it shows now where it shows something (2 at work, 1 finished, on a stadium; 3 at its tables, on a café); one only for looks says so; and its button in the Build menu says the same as its hint, before you buy it. Each project's block also earns **landmarks**, free, with all the agent time spent on it since Malkuth started keeping days, and keeps them: a bronze statue at 10 hours, a clock arch over the way in from the street (telling the time) at 25, a garden court with a fountain at 60, and an observation spire on its headquarters at 120. They stand along the block's front kerb, where no tower ever goes, so a busy block's towers never hide them. The moment a block earns one with the page open, fireworks go up over it, and a stadium's crowd cheers it with a star by the project's name on the scoreboard. The block's card lists what it has and how long until the next (Spire in 38 h). A grid of two-lane streets (centre lines, zebra crossings at the junctions) runs between the blocks and on out across the suburbs, little houses lining them. The suburbs grow with the work: a new city has one cell of them (a cell is the ten squares a side between the streets, where a block would go), and another starts for every five hours of agent time put in, all told, over all the days Malkuth has kept, nearest the middle first, in the order the blocks take their places. A cell's streets are laid first, then its houses go up a few at a time over those five hours; so a city that's been worked in a while has its suburbs at once, and they never shrink back. Past the last of them, out to the edge of the land, lies a cell's breadth of country: fields in strips of wheat, barley, rape, pasture, ploughland and meadow, hedged round, with a tree here and there in the hedgerows; a farm now and then, its farmhouse, red barn, silo and bales of hay in a yard by the lane; and cattle and sheep out at grass. The streets go on through it as narrower lanes, with no kerbs and no lights. Some of what you build belongs out there (where each piece may go: just below). Click a cell's lawn, anywhere nothing's built, for its card: a suburb, the country or an industrial estate, with its **Zone** row, kept with the town so every page agrees. Zone a cell industrial and its houses or fields make way for an **industrial estate**: concrete hardstanding behind a chain-link fence, a gate in each side, lorries parked in its yellow-lined bays, stacks of containers down its middle and floodlights at two corners, lit after dark; the streets round one out in the country are streets, not lanes. Where each piece may go depends on the land. Heavy industry (a nuclear plant, a gasholder, a container yard) goes only on industrial land: an estate, or the lawn within four squares of a block zoned industrial (which stays the neighbourhood's too, so the café across the street from one keeps its place). A nuclear plant goes six squares or more from any house as well. Wind turbines and substations go out in the country or on industrial land. What the neighbourhoods are for (a bus stop, a corner shop, a café, a pocket park, a fountain plaza, a station, a stadium) goes only in the suburbs or the park. Pylons, building sites, the water tower, the footbridge, the radio mast and the railway go anywhere. Build's ghost says why when a spot won't do. Zoning a cell takes down whatever you'd built there that its new zone doesn't take, its tickets back (its card says what, before you do); and the first time a page opens with these rules, so does anything that was already standing where they say it mayn't. After that the suburbs growing out over a wind turbine leave it be. There's traffic on all of it: a few cars on a quiet day, three more for every agent at work (a rush hour while they're busy), and more the more land there is, as many to each cell of it; each turning at the junctions as it pleases, with headlights and tail lights after dark (click a car, a bus or a lorry for the **Traffic** card: how many there are and why; a van at a tower's door for its agent); in the middle, a park with four footpaths in to the civic square, whose clock tower tells the time. The whole town floats in the sky on an island cut away at its edge, the way an illustrated field guide draws one: turf, topsoil and layers of rock under it. Where a street runs off the edge, the cut shows what's buried beneath it: a water main, a gas line, a sewer and cables. A bank of cloud lies round its foot. Its buildings are drawn the same way, in a field guide's inked linework: each outlined in a darker shade of its own colour (never black), pale walls with signal-coloured bands, cranes and beacons, mullioned windows, air conditioners and stair housings on the roofs, ribbed metal on the works, red and slate roofs on the houses with a white picket fence round each garden and a path to the door, round trees and a few palms in the park, and a building site round a tower while its crane is up (hoarding, a site cabin, cones). The houses, trees, shrubs and farms are pre-drawn once for each zoom (a tree once for each step of its sway in the breeze), and the ground's shapes once each time it's laid, so the linework and the country cost little frame time. It keeps your local hour (`&hour=21` in the URL tries another): a pale sky and fair-weather clouds by day, a warm dusk, lit windows and street lights at night. It's all drawn in the browser and its cues are synthesised; the code is in `public/themes/city/js/`.
- **Japan** is a castle town drawn in one era at a time, chosen with the **Era** setting: **Edo** (the default) or **Sengoku**. Each project is a ward round its castle keep. In Edo an agent is a merchant's house (*machiya*) that widens bay by bay and builds a kura behind, its beacon a lantern up a pole; in Sengoku it's a tiered turret (*yagura*), its beacon a lit jewel on its top. A ward's zone shows as a piece in the keep's yard, its tickets are *mon*, and nothing out of its era stands in it.
- **Theme park** makes each project an area of a park round a fountain, its hall in the corner and a crowd of guests about it. Each chat is a cluster of buildings: its first prompt puts up its **ride**, and each prompt after that a **stall** (ice creams, hot dogs, balloons, a games booth, drinks), going up on a fenced plot while its turn runs. A ride boards guests from the crowd when a prompt goes in, runs while its chat works, lets them off when the turn ends, and stalls with its riders on while the chat needs you. Its console runs along the bottom, with a card for a hall you pick out (its **Rally point** says where new rides there go up). **Build** (`B`) lays walkways and puts up what a park has, paid for in tickets, and the park has seasons, rainy days, nights with the rides lit, and a band organ on ♫. It's drawn in the City's inked style (Field guide), or in its older Blender renders (Options → **Art style**). `PARK.md` has the whole of it.
A theme is one module in `public/themes/` exporting the object whose whole contract `test/themes.test.js` checks, for every theme; add it to `themes/index.js` and to the palette block in `style.css` and it appears in the menu. A big one can put its object together from a folder of modules, as `city.js` does from `themes/city/js/` (a module per part of it, each saying what it is at its head). **/sprites.html** draws every theme's sprites in every state, with the stations and scenery, for working on one without a running server.

## Run it

```sh
cd ~/Projects/Malkuth
node server.js            # then open http://127.0.0.1:4747
node server.js --open     # opens your browser too
node server.js --port 5000
node server.js --notes-dir ~/notes   # where "Draft notes" starts its agent
```

It needs Node ≥ 22.13 and has no npm dependencies; Hermes and opencode support use the built-in `node:sqlite`. As its own window on Omarchy:

```sh
omarchy-launch-webapp http://127.0.0.1:4747
```

### Start it at login

```sh
tools/autostart.sh install           # a systemd user service: starts at login, restarts if it crashes
tools/autostart.sh install --watch   # the same with node --watch (restarts on edits; a crash then waits for one)
tools/autostart.sh status            # logs: journalctl --user -u malkuth -f
tools/autostart.sh uninstall
```

It writes `~/.config/systemd/user/malkuth.service` for this checkout and the `node` on your PATH, and runs it in the
graphical session, so **Focus terminal** and opening terminals get Hyprland's environment (with no desktop, at login).
The agents it launches get the PATH you installed it from. If something already listens on its port (a Malkuth you
started by hand), it's enabled but not started: stop that one and `systemctl --user start malkuth`. Run as a service,
Malkuth starts each agent's tmux session in a scope of its own (`systemd-run --scope`), so a tmux server it starts
outlives a restart of the service and the agents with it.

**New agent** offers the folders under `~/Projects`, `~/programming`, `~/code`, `~/src` and a few other usual names, whichever exist. Set `MALKUTH_PROJECT_DIRS=~/work:~/oss` to choose.

The model box is free text, and left empty it passes no model, so the harness uses its own default. For Claude it suggests the aliases `opus`, `sonnet`, `haiku` and `fable` (the CLI maps each to that family's current model — Claude has no command that lists its models) and the exact models in your recent transcripts. For omp and pi it suggests the models in your recent sessions and every model their own catalogs offer (`omp models --json`, `pi --list-models`, cached five minutes), and for opencode every model its background service offers. On an outpost, that box's own Malkuth answers with its own catalogs, so a remote folder's dialog offers that box's models. Set `MALKUTH_CLAUDE_MODELS=opus,claude-sonnet-5-5` (or `MALKUTH_OMP_MODELS`, `MALKUTH_PI_MODELS`, `MALKUTH_HERMES_MODELS`, `MALKUTH_OPENCODE_MODELS`) to list your own instead.

Any of these `MALKUTH_*` settings can also go in a `.env` file in Malkuth's folder, one `NAME=value` per line, which Malkuth reads when it starts. It's gitignored, as is `.omp/` (omp's settings for this repo), so each machine keeps its own. A variable set in your shell wins over the file.

### macOS

It runs on macOS too (`brew install tmux` for the two-way parts). Processes are read with `ps` and `lsof` instead of `/proc`, and the Claude registry's `procStart` there is the same `lstart` string `ps` prints, so a reused pid is still never confused with the agent it belonged to.

- **Focus terminal** finds the first app in the agent's process tree. In Terminal and iTerm2 it selects the exact tab (by tty); for anything else (VS Code, Cursor, Ghostty…) it brings the app forward. The first time, macOS asks you to allow the terminal running Malkuth to control Terminal or iTerm2.
- **Open a terminal window** opens a Terminal.app window by default. `MALKUTH_TERMINAL=iTerm2` uses iTerm2 instead; `MALKUTH_TERMINAL="alacritty -e"` and the like still work for terminals on your PATH.
- **Stop … also close its terminal window** closes a Terminal window whose only tab was the agent's, or the iTerm2 session. Other apps keep their window.
- `--open` uses `open`.

## Keys

| Key | |
|---|---|
| `1`–`9` | select the Nth agent in the list |
| `Tab` / `Shift+Tab`, `j` / `k` | next / previous agent |
| `N` | jump to the next agent that needs you |
| `F` | focus the selected agent's terminal |
| `Esc` | close the panel |
| `A` | start a new agent |
| `/` or `I` | jump to the message box |
| `T` | switch between Feed and Terminal |
| `G` | switch between Feed and Changes |
| `Alt+Enter` | in the message box: queue it instead of sending |
| `H` | switch the list to History and back |
| `D` | switch the list to Day and back |
| `O` | open a terminal in the selected agent's folder (no agent) |
| `0` | fit the whole map |
| `M` | sound and notifications on/off |
| `R` | show/hide the agent list |
| `?` | the shortcut sheet: every key and click |

Right- or middle-drag to pan (a left drag picks out everyone in a box; **Left drag** in the Options swaps them), and scroll to zoom. Clicking a project's hall opens the agent there that most needs you.

With 🔔 on, a chime plays when an agent finishes or gets blocked. If the tab is in the background you also get a desktop notification; the browser asks for permission the first time you turn it on.

## How it finds agents

Watching is read-only. The only things that change anything are the explicit actions: focusing a window, starting an agent, and sending input to a tmux agent. Those require a custom request header, so other websites can't trigger them. The server only listens on `127.0.0.1`, and it refuses requests addressed to any name but localhost, which stops DNS-rebinding pages. To reach it from another machine, bind with `--host 0.0.0.0` and list the names it may be reached by with `--allow-host myhost,192.0.2.20`.

| Harness | Live sessions | Transcript |
|---|---|---|
| Claude Code | `~/.claude/sessions/<pid>.json` (Claude's own registry, including `busy` / `idle` / `waiting`) | `~/.claude/projects/<cwd>/<session>.jsonl`, subagents under `<session>/subagents/` |
| omp | `omp` processes in `/proc`, matched to the session file each one holds open | `~/.omp/agent/sessions/…` and `~/.omp/profiles/<profile>/agent/sessions/…` |
| pi | `pi` processes in `/proc`, same as omp | `~/.pi/agent/sessions/…` |
| Hermes | Hermes CLI processes in `/proc` (the gateway is skipped), matched to the newest open session in their `HERMES_HOME` | `state.db` (SQLite) |
| opencode (2.x) | `opencode` TUI processes in `/proc` (the background `serve --service` and tooling subcommands are skipped), matched to the session made in their folder since they started, or the one `-s` names | `~/.local/share/opencode/opencode.db` (SQLite, `session_v2` / `session_message` / `session_part`) |
| Grok (Cursor) | Grok chats in Cursor whose transcript moved in the last 12 hours, while Cursor is running; `cursor-agent` in a terminal is matched like the other CLIs | `~/.cursor/projects/<workspace>/agent-transcripts/<id>/<id>.jsonl` |

New lines are read incrementally, about once a second. Window focus walks up the process tree to the owning Hyprland window via `hyprctl clients`; for tmux it goes pane → tmux client → window.

## Notes and limits

- Linux only, since detection reads `/proc`. Focusing terminals needs Hyprland; on other desktops everything else still works.
- Claude reports blocked-on-permission exactly. opencode's session row says whether it's busy, and a running `question` tool shows as needs you. For omp, pi and Hermes, working / idle is inferred from the transcript: a pending tool call means working, and a final reply means idle.
- omp and pi are matched to the session file each process holds open. Before an agent's first write, it uses the session named on its command line (a resume), else the newest file in its own profile's folder that no other agent owns. Hermes sessions are matched by working directory and start time. Two agents started in the same directory at the same moment could be swapped.
- opencode records no link between a TUI and the session it shows, so each TUI is matched by its folder: alone in a folder it follows `/new`; with two or more opencode TUIs in one folder, each keeps the session it took first, and one that `/new`s keeps showing its old session until it's alone there (or you start it with `-s <id>`). Switching to an older session from inside the TUI isn't seen either. opencode 1.x (before its 2.0 database) isn't read.
- The feed keeps the last ~600 events per agent. Very large transcripts are read from their last 16 MB.
- Layout (which project sits where), what you've already seen, and the sound setting are stored in the browser's localStorage.

## Files

```
server.js        HTTP server, scan loop, SSE stream
lib/claude.js    Claude Code adapter
lib/pi.js        omp + pi adapter
lib/hermes.js    Hermes adapter (SQLite)
lib/opencode.js  opencode adapter (SQLite)
lib/grok.js      Grok / Cursor adapter
lib/focus.js     find and focus terminal windows (hyprctl, tmux)
lib/tmux.js      read screens, send text/keys, pick menu options, open terminals
lib/launch.js    start new agents in tmux sessions
lib/state.js     memory across restarts (who was running → sleepers, project lots)
lib/watch.js     per-agent edited files and "looks stuck", clashes between agents
lib/orders.js    queued orders, and when an agent can take the next one
lib/git.js       repo roots, uncommitted files, diffs (read-only)
lib/stop.js      stop an agent, and its tmux pane or terminal window
lib/hypr.js      Hyprland dispatches (Lua syntax first, then the classic one)
lib/sessions.js  history from disk, reading past sessions, resume
lib/day.js       one day's work per project, agent time, the notes digest
public/ansi.js   terminal colours → HTML for the mirror
lib/proc.js      /proc helpers
lib/tail.js      incremental JSONL reader
lib/feed.js      per-agent event ring buffer
public/world.js  isometric canvas renderer: the World class, the theme it draws with
public/world/    World's methods, a part per file: layout, camera, input, the loop, drawing, …
public/panel.js  roster, detail panel, feed
public/app.js    the app's state, and what runs as the page loads
public/app/      the app, a module per part: panels, "needs you", keys, sound, options, …
```

## Licence

Malkuth is under the [PolyForm Noncommercial License 1.0.0](LICENSE). Commercial licences are available from [the owner](https://github.com/daedalus1215).

It includes three.js r170 (`public/solid/vendor/three.module.js`), under the MIT licence, which is beside it in [`public/solid/vendor/three.module.js.LICENSE`](public/solid/vendor/three.module.js.LICENSE).
