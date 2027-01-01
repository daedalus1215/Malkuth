# Malkuth

An isometric world that shows the coding agents running on this machine and what each one is doing. A theme dresses that world; a flow decides how agents' work turns into what stands on it.

## Language

**Theme**:
The look and sound of the world: its art, palette, words and sounds. City, Asia, Ancient, Park and Matter are themes.
_Avoid_: skin, mode

**Art style**:
How a theme draws what stands on the map: its shapes, line, fill and light. City, Asia and Ancient wear Field guide; Park is to take it.
_Avoid_: look (that's a tower's chosen kind and crown), visual style

**Field guide**:
The art style City, Asia, Ancient and Park share: flat-faced, each thing outlined in a darker shade of its own colour (never black), going darker and bluer at night, like an inked field guide. It belongs to no one theme. City, Asia, Ancient and Park draw it in 2D, in code; Asia's modelled people add 3D solids lit in the same light bands and outlined in the same ink. Its shared 2D code, the line (`ink.js`) and the night tint (`dim.js`), lives in `public/fieldguide/`; its shared 3D code, three.js (vendored), the renderer (`solid.js`) and the bake cache (`bake.js`), lives in `public/solid/`, used by Asia's modelled people; each theme sets its zoom and darkness.
_Avoid_: City's art style, City style, inked style

**Chat**:
One agent's conversation with you: the unit the **roster** lists, the **panel** shows and the **Feed** belongs to. A chat outlives its sessions — a `/clear` doesn't end it, and its **Prompt history** follows it across.
_Avoid_: session (a harness-internal stretch of one; a chat spans them), window, tab

**Feed**:
A **Chat**'s transcript: everything it has said and done, newest last. The **panel** shows it; scrolling back deepens it across the day.
_Avoid_: log, history (History is the **roster**'s list of sessions; what you said is your **Prompt history**)

**roster**:
The page's left column: every **Chat**, in foldable sections, with your **Prompt history** browsable from it. Chats are picked into the **panel** from here.
_Avoid_: sidebar, nav, list

**History**:
The **roster**'s tab of recent sessions: what ran, how each session ended, and the last prompt each carried. A row reads that session back in the **panel**, and from there it can be resumed, forked or rolled back.
_Avoid_: archive (it is recent and resumable), Prompt history (that is what you said)

**Day**:
The **roster**'s tab of one day of agent work — per project or per group (its Group by), the agent time and the sessions that worked there, each with how it ended — and the week around it, cut the same way. Reading the day back: where the time went. Its Draft notes button starts the agent that writes your end-of-day notes from the day's **Digest**.
_Avoid_: timeline, calendar (it records work, not dates)

**Digest**:
A day's record of what the agents did: each project's sessions, the prompts they were given and how each ended, and what they touched. Kept as a file and read by the agent that drafts your end-of-day notes — the notes' raw material, never the notes themselves.
_Avoid_: summary, report (those are what the notes agent drafts from it)

**panel**:
The page's main window: one **Chat** at a time — its **Feed**, its message box and its controls — shown over the **Map**. **Pins** keep other chats beside it.
_Avoid_: window, tab, viewer

**pin**:
A **Chat** kept open beside the **panel**, in its own column, so several chats stay in view at once.
_Avoid_: tab, tile (a tile belongs to the tiled grid — a different thing)

**console**:
The strip along the page's bottom: the selected **Chat**'s portrait, talking while it writes, and a command card of what you can do with it — every command a **panel** button, pressed for you, so the two never disagree. Themes dress it as they like, and some wear none.
_Avoid_: toolbar, HUD

**Drawer**:
A transient overlay listing everything that needs you, opened from the count chip in the top bar and closed once handled — a fast view of the roster's needs-you sections, the same set one click away.
_Avoid_: inbox, rail (it's transient, not a persistent column)

**Menu**:
A selection list an agent shows on its own screen while it waits for a pick — numbered options, or a ❯ cursor over them. The panel reads it off the screen and offers its options as buttons; the agent's terminal still takes the keys.
_Avoid_: the page's own menus (the slash menu, the chat menu, Options) — those are the page's, never an agent's

**Form**:
opencode's structured question: a card of fields — choices, free text, multiple picks — answered all at once through opencode's service, never off the screen. Only opencode agents have them.
_Avoid_: menu (a form comes from the service, never a screen scrape)

**Group**:
Chats you've put together and named, kept on the server so they outlast a reload, sleep and `/clear`. A chat is in one group at most. Shown in the roster as a folding header.
_Avoid_: picked out (several agents selected at once, for now), control group (a numbered pick-out of agents), set

**Area**:
The place on the map a Group is given; its members' buildings stand there whatever their folder, unless one is moved elsewhere on purpose — it stands where it was put, in its group still. Park calls an area a *garden* (Park already uses "area" for a lot).
_Avoid_: district, quarter, ward, zone, spot

**Prompt history**:
What you've said to a chat, newest first, followed across its sessions: a `/clear` or its group joins them. Browsed and searched from the chat's message box, for this chat or all chats, and picked back into the box. Typed in its terminal, in the panel or sent as an order, it all counts; a `!` shell line doesn't.
_Avoid_: input history, transcript (that's the feed)

**Orders**:
Prompts queued for a chat, each sent once it has finished the last; they follow the chat across `/clear`.
_Avoid_: queue items, scheduled prompts

**Saved prompt**:
A prompt you keep to send again: its name, its text, optionally the project it shows first in, and where it came from (typed, your Prompt history, a file, a source). Picked from the message box as a prompt from your Prompt history is.
_Avoid_: stored prompt, template (until it has blanks to fill), snippet, macro

**Library**:
Your saved prompts: one for the whole of Malkuth, every harness and every box's chats, kept by the hub, never in a project's repo and never synced between installs.
_Avoid_: prompt store, collection

**Source**:
Somewhere outside Malkuth a saved prompt's text is pulled from when you ask, never watched: an issue of the chat's GitHub repo, a Granola meeting. What it gives arrives raw, as written there, for you to trim before it's saved.
_Avoid_: integration, connector, import, feed (the Feed is a chat's transcript)

**Figure**:
A person drawn on the map: a Park guest, staff or rider, a City café regular, an Asian townsperson. Every theme's figures share one body and pose; what tells them apart is their kit.
_Avoid_: sprite, person, unit, minion

**Kit**:
What a figure wears and holds: its clothes and their colours, a hard hat or hi-vis, a hammer. A guest's shirt is in its own colour; a subagent's is its chat's.
_Avoid_: outfit, skin, costume

**Asia**:
A theme that runs Town flow in the Field guide style, its towns drawn as a place and period of Asia at a time. Loosely inspired, never strict: nothing out of its place and period, but scale and placement bend so the agents read clearly.
_Avoid_: Japan (the old name), Asian City, Orient

**Ancient**:
A theme that runs Town flow in the Field guide style, its towns drawn as an ancient culture at a time: Egypt and Babylon first, with Greece and Persia to come. Loosely inspired, never strict, like every era theme.
_Avoid_: antiquity, classical world

**Era**:
One choice in a theme worn one era at a time — a period, culture or place — chosen as a setting. Each era is a sheet: it makes the full set of choices for itself. An era changes the look, words and sounds and which of Town flow's features have a counterpart; it never changes the flow. City's arc runs from Roman to Futuristic; Asia's from Heian to Futuristic.
_Avoid_: period, age, style (that's the art style), family

**Sheet**:
One complete set of a theme's choices: what an agent is and how it grows, its headquarters, palette, words, sounds, and which of its flow's optional features it keeps. A theme without eras is one sheet; City and Asia have a sheet for each era, and Ancient one for each culture.
_Avoid_: skin, preset, profile

**Flow**:
The rules by which agents' work becomes what's on the map: what stands for a project, what stands for an agent, what grows and why, and what you can build. One flow can be worn by many themes.
_Avoid_: mechanics, model, gameplay

**Town flow**:
The flow the City theme runs, shared with Asia and Ancient: each project a town, each agent its own building that grows with its tokens, a Build menu paid in tickets, landmarks earned over time, and responders sent to agents in trouble.
_Avoid_: City flow, city mechanics

**Ticket**:
What the Build menu is paid in, earned by agents' prompts and tool calls and by what's been built. One balance under every sheet; each sheet names it in its own words: City and Park say tickets, Asia's Sengoku and Edo say *mon* (coins), Meiji says *sen* (coins), Roman says *sesterces* (coins).
_Avoid_: credits, money, currency, mon (outside Asia)

**Core feature**:
A part of Town flow every sheet must supply its own version of, never dropped: an agent's building, its headquarters, responders, the Build menu, landmarks, ways, traffic, the river, the suburbs and so on.

**Optional feature**:
A part of a flow a sheet keeps when it has a natural version and drops when it hasn't, without breaking anything else: Town flow's railway, a supply network; the seasons, in any flow.

**Seasons**:
The year turning on the map by the calendar: spring, summer, autumn and winter, each recolouring the greenery and ground, with snow lying in winter. An optional feature: Park keeps it, and in Town flow a sheet keeps it with `keeps.seasons` (City, Edo and Sengoku don't). Which season it is is the flow's, never the sheet's.
_Avoid_: weather (that's rain and falling snow)

**Ambience**:
The sounds of a town going about its own day, heard now and then from where they happen: a temple bell on the hour, footsteps, the night watch on its rounds. It is never about an agent; the chimes and responders' cues are. Each sheet chooses its own, and City's is silent. It can be switched off as a setting.
_Avoid_: ambient bed, background noise, music (that's the score)

**Score**:
A theme's music, made in the browser as it plays rather than recorded: the park's band organ, and each of Asia's eras' tunes, one by day and one after dark. It plays under the music setting and its volume, never under the sound effects'.
_Avoid_: soundtrack, tracks (those are recordings, which a score never uses)

**Town**:
What stands on one project's lot, kept by the server so every page sees the same: in City a block, and in Asia a ward round its keep. A town is kept once and dressed by whichever Town-flow sheet is showing: every sheet dresses the same towns, and switching sheets changes how they're drawn, never what stands in them.
_Avoid_: block (outside City), base

**Map**:
The whole world the agents stand on, whatever the theme. A sheet may call it by its own name: City's is the city, Park's is the park.
_Avoid_: village (that was a theme)

**Map view**:
The whole map shown by one measure, a key away (V): every town tinted by its value, everything else faded toward grey. Town flow's three are tokens, activity and trouble; which is on and each town's value are the flow's, and each sheet draws them as it draws the night and names them in its own words. Nothing moves differently in one, and none is kept across a reload.
_Avoid_: overlay, layer, mode, heat map

**Map key**:
The panel (Shift+K) listing each signal on the map and what it means: an agent's state sign and its colours, the crane, the vans, the traffic, the responders, lit windows, the celebration and the cheer. Which signals there are is the flow's; what each is called and says is the showing sheet's, so City's beacon is Edo's lantern.
_Avoid_: legend (that's a map view's scale), help

**Counterpart**:
What a sheet draws in place of something built under another sheet: City's café is a teahouse in Edo. It stands on the same squares and faces the same way. Something with no counterpart in a sheet is *kept, not drawn* there: it still stands and takes up its ground, unseen.
_Avoid_: equivalent, translation, mapping

**Ladder**:
The steps an agent's building climbs as its tokens grow, each step reached at a set number of tokens: City's storeys, Sengoku's tiers, an Edo shop's bays and kura. Past the last step nothing grows.
_Avoid_: levels, stages

**Landmark**:
Something a town earns with all the agent time ever spent on its project, one at each of four set hours, and keeps for good. It is never bought. Each sheet draws its own four in the same places: City's statue, clock arch, garden court and spire; in Asia's eras a bell, a gate, a garden piece and a new crown on the keep.
_Avoid_: ladder (that's an agent's building), achievement, reward

**Look**:
An agent's building's chosen kind and crown. A sheet picks one for each agent so neighbours never match; you can change it.

**Kind**:
What an agent's building is made as: in City glass, brick or stone; in Asia the shop's trade, shown by its wares; the pagoda, in its Japanese eras; on an industrial lot one of its five works. A kind is built from materials, and a palette recolours the materials, never the kind itself.

**Works**:
What an agent's building is on an industrial lot, in every sheet: City's factory. Never the name of a Build row (City's is *Industry*).
_Avoid_: trades (for the building)

**Zone**:
What a block is zoned for, chosen in its card and shared by every sheet: downtown, industrial, residential, commercial, harbor or civic. Each sheet names them in its own words. On City a zone picks the set an agent's building comes from: towers, works or the zone's own five. On Asia it picks a yard piece instead. The four after industrial are a block's only; a cell of suburb or country is residential (or country) or industrial.

**Zone set**:
The five kinds of building a zone gives its agents on City, handed out by place so neighbours differ, and rising with tokens as towers and works do: City's homes, shops, docks and civic buildings. A sheet with no set for a zone shows its towers there.
_Avoid_: district, theme (for the set)

**Yard piece**:
What a zone shows on Asia, whose agents' buildings and keep never change: one of the era's five pieces for that zone, by the ward's seed, standing in the yard where an industrial ward's works stand (a nagaya row, a kabuki theatre, a war junk, a fire lookout).

**Crown**:
What tops an agent's building: City's spire or dome, an Edo shop's fire buckets or rooftop shrine, a Sengoku turret's shachi or bell. Some kinds always wear the same crown, as the pagoda wears its sōrin.

**Responder**:
Something sent out to an agent in trouble and kept there while the trouble lasts: in City a fire engine for an error and a police car for an agent waiting on you; in Park a staff buggy at the ride. Responders belong to no one flow: each flow decides where its responders stop and how they get there, and a sheet may say where they set out from.

**Park flow**:
The flow the Park theme runs: each chat a ride, raised by its first prompt, with a stall for each prompt after; guests board when a prompt is sent and unload when its turn ends; a ride stalls while its chat needs you.
