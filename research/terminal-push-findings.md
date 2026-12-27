# Terminal mirror push research (ticket #144, map #131)

Question: can the Terminal tab ride tmux pane-output events instead of its 900ms poll, now that the transcript
feed is decided to go push on the global stream (#133)?

**Bottom line: events exist, but Malkuth holds no channel that delivers them today, and what tmux delivers is raw
output bytes, not the rendered screen. The cheapest push that keeps the mirror exactly as it is — event-wake plus
`capture-pane` snapshot on the existing `/api/stream` — is a real option (~watch-scoped, debounce-capped, silent
when idle); a full-fidelity push would need a server-side terminal emulator and isn't worth it. If nothing is built,
the 900ms poll stands: it is the only path Malkuth has, and its cost is bounded.**

Measured on this machine, tmux 3.8, 2026-12-26, against the code at `ca04023`.

## 1. What Malkuth's tmux connection already receives: nothing — there is no connection

Malkuth has **no persistent connection to tmux at all**. Every tmux operation is a one-shot subprocess:

- `lib/tmux.js:18-21` — `tmux()` is `promisify(execFile)('tmux', args)` with a 4s timeout and 8MB buffer. No
  control mode (`tmux -C`), no `pipe-pane`, no attached client, nothing long-lived anywhere in `lib/`.
- Reading the screen is the only read path: `capture()` at `lib/tmux.js:75-77` runs
  `capture-pane -p -e [-S -<history>] -t <pane>`, and `screen()` (`lib/tmux.js:196-201`) adds the stripped text
  menus are parsed from.
- Writing is equally stateless: `set-buffer` + `paste-buffer -p` (bracketed paste) + `send-keys Enter`
  (`lib/tmux.js:211-223`); keys via `send-keys` (`lib/tmux.js:227-231`); wheel passthrough by feeding SGR mouse
  escape codes with `send-keys -H` (`lib/tmux.js:234-241`).
- Pane identity is re-resolved from the agent's process tree on every action (`lib/tmux.js:1-2` header comment;
  `paneFor` with a 1s `list-panes` cache, `lib/tmux.js:33-53`), which is why nothing can hold a long-lived
  attachment: the pane target changes when an agent restarts.

So the screen scrape is not just the current path — it is the *only* path, and there is no existing channel on
which pane-output events could already be arriving. The ticket's premise ("Malkuth's existing tmux control-mode
connection") doesn't hold: there is no control-mode connection.

## 2. What tmux *could* deliver: two documented event channels, both raw output

From the tmux 3.8 man page (primary source):

- **Control mode** (`tmux -C`, man "CONTROL MODE"): a text protocol where tmux pushes notifications. Among them:
  - `%output pane-id value` — "A window pane produced output. value escapes non-printable characters and backslash
    as octal \xxx." (plus `%extended-output pane-id age ...` when the `pause-after` flag is set).
  - Lifecycle events too: `%window-add`, `%window-close`, `%pane-mode-changed`, `%sessions-changed`,
    `%layout-change`, `%subscription-changed` (format subscriptions via `refresh-client -B`).
  - It is a *client* protocol: one control client attaches to one session (`%exit` fires "because it is not
    attached to any session"). Malkuth runs one tmux session per agent (`new-session -s <name>`,
    `lib/tmux.js:304-307`), so observing every agent means one control client per agent session — or a client
    that `switch-client`s between them. Either way: N persistent subprocesses plus a `%begin`/`%end` framing
    parser Malkuth would have to write.
- **`pipe-pane [-IOo] -t target-pane shell-command`** (man "pipe-pane"): "Pipe output sent by the program in
  target-pane to a shell command" — the raw PTY byte stream, `-O` direction piping pane output into the command's
  stdin. Constraints: "A pane may only be connected to one command at a time"; removing the pipe means running
  `pipe-pane` with no command.

**Neither channel delivers screen state.** Both carry the raw bytes the program wrote to the pane — not tmux's
composed screen, not scrollback, not the alt-screen. The mirror Malkuth shows today is a *snapshot* product of
`capture-pane`: the composed screen (+ scrollback when asked), rendered client-side by `public/ansi.js`
(`panel.js:1240`). Turning raw output into that snapshot in-process would mean building a server-side terminal
emulator (ANSI screen state, scrollback, alternate screen) — a new component with its own bug surface, and the
client already does the rendering. The realistic use of the event channels is therefore as a **wake signal**:
something happened in the pane → re-run `capture-pane` → push the snapshot.

## 3. Shape and volume (measured, with assumptions)

Snapshot sizes (`capture-pane -p -e`, the exact command the poll route runs, `server.js:1173-1187`), live panes on
this box:

| pane | size | screen only | with `-S -2000` |
|---|---|---|---|
| opencode, 160×48 | `%36` | 12.3 KB | 12.2 KB (little scrollback) |
| opencode, 208×53 | `%35` | 15.0 KB | 15.0 KB |
| omp, 208×53 | `%3` | 7.5 KB | **331.5 KB** (scrollback-heavy) |

Assumptions: Malkuth starts agent sessions at 160×48 (`-x 160 -y 48`, `lib/tmux.js:304-307`); the client requests
`history=2000` (`TERM_HISTORY`, `panel.js:103`), the server caps it at 5000 (`server.js:1179`); this box's global
`history-limit` is 50000 (Malkuth never sets it — no `history-limit` anywhere in the repo), so a text-heavy pane's
scrollback fetch is the worst case: **a few hundred KB per poll**, which the current 900ms poll already pays
whenever a scrollback-heavy pane's term tab is open and stuck to the bottom.

Raw output volume of a busy pane (`pipe-pane` into a file, 3s window, isolated throwaway session):

- A continuously-writing stand-in program (102 B every 30 ms): **~3.4 KB/s** of raw pane output.
- Assumption for a real agent: an idle pane produces ~nothing; a Claude-family agent mid-turn (token stream plus
  spinner/redraw frames) is in this range or above — tens of KB/s at peak. A fullscreen app redrawing constantly
  pushes the raw stream high, but note the *wake* design is immune to this: whatever the raw rate, the debounce
  (below) caps captures at a few per second.

Cost today, for contrast: one open term tab = one `tmux` subprocess per 900ms (2s on other tabs, 10s hidden —
`panel.js:1254`), payload 7.5–331 KB depending on scrollback, **paid even when the agent is idle**. An
event-wake design pays nothing while idle and ~2–4 captures/s (debounced) while busy.

## 4. Fan-out: ride the same global stream, scoped to watchers

The push infrastructure already exists and #133's feed decision is the template:

- `/api/stream` SSE (`server.js:843-851`) with `broadcast()` to every connected page (`server.js:139-141`),
  consumed by `public/app/live.js:41-100` today for `agents`/`terminals`/`sleepers`/… kinds. 15s keepalive ping
  (`server.js:1616`).
- Outposts: `/api/agents/<id>/<word>` requests (including `screen`) are tunneled through the existing
  `o.forward()` path (`server.js:1549-1566`) — the same tunnel #133 relies on; a box's `term` events would ride
  its own stream and be re-broadcast by the hub the way other kinds are merged.

Two design consequences the feed decision doesn't settle:

1. **The server doesn't know who watches which terminal today** — the client just polls
   `/api/agents/:id/screen`. A `term` event is 7.5–331 KB, far too big to broadcast to every page for every busy
   agent, so the server must scope events to agents with ≥1 watcher. SSE is one-way (EventSource can't send), so
   the watch has to travel on connect: e.g. a `?watch=<ids>` query param the client sets when a term tab opens /
   the last one closes (reconnect to change it — exactly the "client takes over reconnecting" mechanism #133
   already chose for per-agent seq positions), or a small POST alongside. Per-agent streams were rejected in #133
   (9 tunneled connections per outpost agent) and the same dealbreaker applies here.
2. **Backpressure and resume carry over as-is**: #133's drop-and-reconnect on a backed-up write buffer, and a
   fresh snapshot on reconnect (the screen endpoint already *is* the snapshot — resume is trivially "re-capture",
   no seq ring needed, unlike the feed).

Client-side cost is small: `pollScreen` already skips re-render when the HTML is unchanged (`panel.js:1240-1245`),
so an unchanged snapshot push is a no-op; the server can dedupe the same way (`sent`/`broadcastOwn` compare JSON
before writing, `server.js:145-151`) — or just skip pushing when a hash of the capture matches the last one.

## 5. How the client polls today, and what the mirror shows

- `ChatPanel.pollScreen()` (`panel.js:1221-1255`): fetches `/api/agents/:id/screen`, with `?history=2000` only
  when the term tab is active *and* stuck to the bottom (`termStick`); otherwise screen-only (enough for menus).
  Re-arm intervals at `panel.js:1254`: **900ms** term tab, **2000ms** any other tab (still checks for menus that
  need an answer), **10000ms** when `document.hidden` (`panel.js:70`).
- Immediate polls (the existing "wake on interaction" bits): opening the term tab (`panel.js:692`), scrolling back
  to the bottom after reading up (`panel.js:598-602`), 250ms after sending input (`panel.js:919`).
- The response drives three things: the rendered mirror (`ansiToHtml` → `#screen`), the selection menu
  (`renderMenu(j.menu)`), and the fullscreen-app wheel mode (`j.alt && j.wheel`, `panel.js:1237`).
- What it shows (README.md:49, "Terminal tab"): a live coloured mirror of the agent's screen; scroll-up reads tmux
  scrollback and holds still while scrolled up; **fullscreen UIs like Claude Code's (alternate screen) keep no
  tmux scrollback**, so the wheel is passed through to the agent — SGR mouse-wheel events typed into the pane
  (`sendWheel`, `lib/tmux.js:234-241`; alt/wheel flags come from `list-panes`' `alternate_on`/mouse format flags,
  `lib/tmux.js:36-44`). The mirror is therefore always "what capture-pane says right now" — a push design that
  re-captures on wake keeps identical semantics; one that streamed raw bytes would have to reproduce all of this
  (scrollback, alt-screen, menu parsing from stripped text) in a server-side emulator.

## 6. What would it cost — verdict-relevant bottom line

**Option A — event-wake + snapshot push (the only design that beats the poll on latency without new rendering
tech).** Per watched pane, `pipe-pane` into a drain (or one control-mode client per agent session if lifecycle
events are wanted too); on output, debounce ~250–500ms, re-`capture-pane`, broadcast a `term` event on
`/api/stream` scoped to watchers; keep the poll route as fallback/bootstrap exactly as #133 does for the feed.
Costs: pipe lifecycle management (attach on first watcher, re-attach when the pane changes — the 1s `scan()`
loop, `server.js:1619`, is the natural place; detach on last watcher/pane death); a watch-subscription channel
(`?watch=` on connect, reconnect on change); client renders the event like a poll response. Gains: latency
900ms → debounce (~250–500ms, matching the feed's ~0.5s push expectation), and **zero traffic while idle** — the
poll's 900ms/2s/10s cadence is paid today even for agents doing nothing. Snapshot payloads are unchanged (the
331 KB worst case exists today too; dedupe-by-hash would cut repeats).

**Option B — stream raw output and reconstruct the screen server-side.** Removes `capture-pane` from the loop and
could push deltas, but requires a full server-side terminal emulator (screen state, scrollback, alt-screen, menu
parsing) — the client's `ansi.js` rendering and the `capture-pane` semantics would all be reimplemented. Not
worth it for a monitor-step mirror.

**Option C — the poll stands.** It is the only path Malkuth has today; its cost is bounded (one subprocess per
900ms per open tab) and it already wakes on tab-open, re-stick, and send. Intermediate cheap wins if A is too
much right now: server-side dedupe (skip pushing/serving identical captures) and a wake on window focus. #133
already rejected adaptive *polling* for the feed on the ~500ms target; the same reasoning applies to the terminal,
so "poll a bit faster" is not the answer — events are the only way to genuinely beat ~900ms.

**Recommendation shape for the map:** A, folded into the #133 feed-push work — same transport (global stream),
same backpressure (drop-and-reconnect), same fallback (poll stays), same outpost tunnel — with the terminal's own
twist: watch-scoped events and snapshot-on-reconnect (no seq ring). If A doesn't happen soon, the 900ms poll
stands and the feed/terminal latency inconsistency is accepted as bounded (~0.9s vs ~0.5s expected for the feed).
