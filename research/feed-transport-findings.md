# Feed transport research: what would it cost to push the transcript over Malkuth's existing stream?

Ticket #132, map #131. Research date: 2026-12-26. All file:line refs are against `main` at `ca04023`.
The map's Notes already gist the known survey facts (poll cadence, SSE state stream, 600-event ring,
`after=seq`); this file only goes past them, on the cost side.

No live transcripts existed on the research machine (`~/.claude/projects` absent, no Malkuth registry),
so volume figures below are inferred from the code with stated assumptions, not measured.

## 1. Event volume for a busy agent

### How feed events are produced

- The scan loop runs every second: `SCAN_MS = 1000` (server.js:85), `setInterval(scan, SCAN_MS)` (server.js:1619).
- Each scan calls every harness's `scan()` (server.js:270-272), which calls `tr.poll(now)` per live agent
  (claude.js:552, pi.js:471, hermes.js:452, opencode.js:495, grok.js:671/693).
- `poll()` reads only what was appended since the last read and ingests each new record into the feed:
  - claude/pi/grok: `JsonlTail.read()` returns records appended since the last byte offset
    (lib/tail.js:17-19; early-out when the file size is unchanged, tail.js:31).
  - hermes: SQL `messages … where id > ?` (hermes.js:220-224).
  - opencode: SQL `session_message`/`session_part … where time_updated >= ?` (opencode.js:189-197).
- Each ingested record pushes normalized events into the ring: `feed.push(ev)` (claude.js:250-252;
  hermes.js:210; opencode.js:172; pi.js:197; grok.js:457). The ring is 600 events, trimmed at 750
  (lib/feed.js:5,13-17).

One transcript record can yield several feed events: an assistant record's content blocks each become
their own event — text → `assistant`, thinking → `thinking`, each `tool_use` → `tool` (claude.js:385-410;
pi.js:264-276; hermes.js:241-253; grok.js:504-516). A tool result record → one `result` event
(claude.js:320). Subagent chatter never enters the feed: sidechain records are skipped
(claude.js:288-289); subagents only surface as snapshot fields.

### Volume estimate (assumptions stated)

Assumption: a busy coding agent completes one model turn every 5-20s (model latency plus tool execution);
each turn yields 1-5 feed events (assistant text, optional thinking, 1-3 tool calls, then the tool result).

- **Events per busy agent: ~0.1-0.8/s, bursty** — several events can land in a single 1s scan tick, then
  nothing while a tool runs. Background tasks and task-notifications add occasional `system` events
  (claude.js:352-359).
- **Payload size per event** (all text is truncated at ingest, so sizes are bounded):
  | kind | cap | source |
  |---|---|---|
  | `assistant` | 6000 chars | claude.js:390 |
  | `user` | 4000 chars | claude.js:368 |
  | `thinking` | 3000 chars | claude.js:394 |
  | `result` | 2000 chars | claude.js:320 |
  | `system` | 300-600 chars | claude.js:336-360 |
  | `tool` | summary ≤220 + intent ≤120 + file list | util.js:127-133 |
  Plus ~100-200 B of JSON envelope (`seq`, `kind`, `t`, `msg`, `id`, `name`, `cat`, `files`).
  Typical event: **0.3-0.6 KB**; worst case ~6.2 KB (a full-length assistant text).
- **Sustained rate: ≲1 KB/s per busy agent** (tool/result events dominate by count and are small; the
  6 KB assistant events are the rare tail). Ten busy agents ≈ 10 KB/s at absolute worst.

### Scale check against what already flows

The agents SSE event is a full-list JSON broadcast **every scan while any agent is busy**: `memory.observe`
adds `workedMs` per scan for busy agents (state.js:265-278), the list JSON then differs (server.js:332-336)
and `publish('agents', …)` fires (server.js:336). Each agent snapshot carries ~30-40 fields
(claude.js:440-500 plus scan additions server.js:296-320) — estimated 1-2 KB per agent. So the existing
stream already pushes the entire agent list every second while agents work: **feed push would add roughly
an order of magnitude less traffic than today's baseline**. Transport bandwidth is not the constraint.

## 2. What the SSE stream carries today

- One global stream, `GET /api/stream` (server.js:843-849). On connect the server writes `retry: 2000`
  and the latest snapshot of every kind, then keeps the response in the `streams` set (server.js:846-847).
- Kinds: `agents`, `terminals`, `sleepers`, `rested`, `today`, `git`, `towns`, `groups`, `lots`,
  `outposts` (server.js:158-165; client listeners in public/app/live.js:41-90). **The feed is not on
  this stream** — it is poll-only (server.js:851-861).
- Dedupe: `publish()` skips a kind whose JSON is unchanged (server.js:210-217); the `own=1` hub variant
  dedupes separately (server.js:145-150).
- Keepalive: `: ping` to every stream every 15s (server.js:1616).
- **State-based, not log-based**: no sequence numbers, no `Last-Event-ID` handling. Reconnect is
  EventSource's automatic retry (2s), and the server re-sends the full current snapshot of each kind, so
  reconnect = replace state; there is no gap problem for state kinds. `es.onerror` only flips the
  connection light (live.js:91-95).
- Feed endpoint semantics: `{ epoch, reset, seq, events: feed.since(after) }` with `events` capped at 400
  (server.js:858-860; feed.js:19-23). `reset` when the client's `epoch` differs or is absent
  (server.js:858).
- Client poll loop (panel.js:1577-1612): one fetch at a time (in-flight guard, panel.js:1580-1582);
  cadence 1500ms visible / 10000ms hidden / 6000ms asleep (panel.js:1611); a 600ms catch-up poll after
  sending (panel.js:920); `wake()` on tab visibility (panel.js:1571-1575, panel.js:72). Up to 9 panels
  can poll concurrently (1 open + 8 pins, panels.js:23).
- Resume/replay: first open of an agent starts at `seq=0, epoch=''` (panel.js:381-382, 624-625), so the
  first response is `reset=true` and the page shows only the ring tail (≤400 events). Deeper history is
  not in the feed at all — it comes from the prompt-history chain (panel.js:649) and the never-pruned day
  transcripts via dormant sessions (server.js:855-856; sessions.js:99-110).
- **Existing silent-gap edge**: the client tracks its own `seq` but never checks for gaps (panel.js:1591-1602).
  If a client falls behind more than the ring (600 events; e.g. laptop asleep through a long busy stretch),
  `feed.since(after)` returns the newest ≤400 events and the client cannot tell it missed any — only an
  epoch change (server restart, `/clear`, file rewrite: feed.js:9-10, tail.js:21-26) triggers a reset.
  Any push design should fix this with an explicit gap/reset marker.

## 3. What a push design needs server-side

The good news: **the feed is already an event log with resume tokens.** Every event carries a monotonic
`seq` and the ring carries an `epoch`; `feed.since(after)` is exactly the replay primitive a reconnect
needs (feed.js:19-23). The deltas are complete normalized units (whole assistant blocks, whole tool
results), deduped at ingest (opencode.js:266-286 `settled` sets; tool events once via `d.seen`,
opencode.js:314-320). What is missing is delivery, not data:

1. **Fan-out hook.** `Feed.push` needs to notify subscribers (a callback or emitter on feed.js:13-17),
   and server.js needs a subscription registry. The SSE write path already exists (`broadcast`,
   server.js:139-141).
2. **Stream topology — one global vs per-agent.**
   - *Global* (`/api/stream` gains a `feed` event kind carrying `{id, events[]}`): reuses all existing
     plumbing (broadcast, dedupe, ping, hub `own=1` relay), one connection per page, but every client
     receives every agent's events (harmless at these volumes) and hub relay of outpost feeds works
     through the existing tunnel (outposts.js:250 subscribes to `/api/stream?own=1`).
   - *Per-agent* (`/api/agents/:id/stream`): matches the panel granularity (each panel renders one agent)
     and keeps payloads small, but up to 9 concurrent SSE connections per page, and outpost agents would
     need 9 tunneled connections per page instead of 1. `outpostRoute` already forwards any
     `/api/agents/:id/<word>` GET to the outpost (server.js:1549-1566) and `forward()` pipes responses
     (outposts.js:313-330), so SSE relays fine — the 15s pings keep it alive past forward's 30s idle
     timeout (outposts.js:313, server.js:1616) — but connection count multiplies.
   - The global option is the cheaper one and consistent with how state already arrives.
3. **Reconnect mid-stream.** Client sends its last `seq` (SSE `Last-Event-ID`, or a query param on
   reconnect); server replays `feed.since(seq)` — the same code path as today's poll (server.js:858-860) —
   after checking `epoch`. The epoch must also be **pushed** as a reset event on change, not just observed
   on the next poll, or a restarted server leaves stale clients rendering a dead feed until they reconnect.
4. **Backpressure / falling-behind policy.** Current SSE ignores `res.write`'s return value
   (server.js:140,149) — fine for small state snapshots, not for a firehose. With a log-based feed the
   cheap policy is: if a client's buffer backs up, drop the connection and let it reconnect with its
   `seq` (resume is already defined). The ring bounds the damage: worst case ~600 events × ~6 KB ≈ 3-4 MB
   buffered per slow client; a drop policy avoids that entirely.
5. **Gap signal.** Emit `reset` (or a `gap` marker) when a client's `after` is older than the ring's
   oldest seq — fixes the silent-gap edge from §2 and makes the 400-event `since()` cap (feed.js:19) safe.
6. **Client.** Replace the poll timer in panel.js:1577-1612 with an SSE listener that appends events and
   keeps the in-flight guard logic; keep polling as a fallback. The 600ms post-send catch-up (panel.js:920)
   disappears for delivery (the optimistic echo for the user's own message is client-side rendering work
   either way — today even the user's own message arrives via transcript record + poll).

## 4. Can the harness adapters cheaply emit deltas?

**Yes — they already do.** The adapters are incremental readers that push change events into the ring as
records land (tail.js offset reads; hermes `id >` cursor; opencode `time_updated >=` cursor). The ring
*is* the delta log; the only thing that pulls it is the client. Turning push on needs no adapter change
beyond an optional push hook on `Feed` (feed.js) that server.js subscribes to — the adapters keep calling
the same `push(ev)` (claude.js:250-252 etc.).

Two granularity facts that matter for the spec:

- **Events are per-message/per-block, not per-token.** Claude Code writes one JSONL record per completed
  assistant message; Malkuth iterates its blocks (claude.js:385-410). opencode deliberately withholds
  streaming blocks until done (opencode.js:281-285) and tool args until arguments land (opencode.js:309-311).
  Token-level streaming of in-progress text would require harness-side support Malkuth does not read
  today — that is a harness-internals change, out of this transport question's scope (and out of the map's
  scope per its Out of scope list).
- **The 1s scan cadence caps push latency regardless of transport.** Events are only discovered when
  `scan()` runs. Push removes the poll half of the latency (today: worst ≈ scan ≤1s + poll ≤1.5s ≈ 2.5s,
  expected ≈ 1.25s) but leaves scan latency: expected ≈ 0.5s, **worst ≈ 1s**. The map's ~500ms target is
  met on average but not in the worst case unless the scan is also triggered on file change —
  `fs.watch`/inotify on transcript files would do it (the tail already handles rotation/rewrite via the
  inode check, tail.js:21-26). That is the one genuinely new server-side piece if ≤500ms worst case is a
  hard requirement.

## 5. What a push design would cost — summary

Server-side pieces (all small; the data layer needs none):

| Piece | Where | Size |
|---|---|---|
| Push hook on the feed ring | lib/feed.js:13-17 | ~5 lines |
| Subscription registry + fan-out in the scan/publish path | server.js (~139-141, 332-336) | ~20 lines |
| `feed` event kind on `/api/stream` (global topology) | server.js:843-849, live.js | ~20 lines |
| Reconnect replay + epoch check (reuse `since`/epoch logic) | server.js:851-861 | ~15 lines |
| Gap/reset marker for clients behind the ring | server.js + feed.js:19-23 | ~15 lines |
| Backpressure: drop-and-let-reconnect on slow writers | server.js:139-141 | ~10 lines |
| Outpost relay | works today via `forward()` pipe (outposts.js:313-330) | ~0 |
| Optional: `fs.watch` trigger to break the 1s scan floor | per transcript file | new, medium |
| Client: SSE listener replacing the poll timer | public/panel.js:1577-1612 | ~40-60 lines |

Risky bits:

1. **The scan floor**: without a file-watch trigger, push caps at ~1s worst-case latency — the map's
   ~500ms target is average-only. Decide whether the spec requires the watch trigger.
2. **Reset propagation**: epoch changes must be pushed, not just polled, or stale clients render a dead
   feed after a server restart.
3. **Slow-client buffering**: unbounded `res.write` buffering is the one way this hurts the server;
   the drop-and-reconnect policy (cheap because resume is already defined) must be deliberate, not an
   oversight.
4. **Outpost topology**: global-stream relay works through the existing tunnel; per-agent streams would
   multiply tunneled connections (9 per page) — prefer global if multi-box matters.
5. **Two latency regimes during rollout**: polling and push must agree on `seq`/`epoch` semantics; keep
   the poll endpoint as fallback rather than replacing it, since hidden tabs (10s poll) and offline
   clients still need a catch-up path.

**Verdict-relevant bottom line**: the feed is already a push-ready event log (seq + epoch + replay), the
adapters already emit deltas, and the SSE infrastructure to deliver them exists and is already carrying
more bytes per second (the agents list) than a feed push would add. The cost is delivery plumbing
(~100 server lines + ~50 client lines), not data collection. The two real decisions are the 1s scan
floor (add a file-watch trigger or accept ~1s worst case) and the drop/reconnect backpressure policy.