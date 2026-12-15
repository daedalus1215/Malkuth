# Malkuth

An isometric world that shows the coding agents running on this machine and what each one is doing. A theme dresses that world; a flow decides how agents' work turns into what stands on it.

## Language

**Theme**:
The look and sound of the world: its art, palette, words and sounds. City, Japan, Park and Warcraft Town are themes.
_Avoid_: skin, mode

**Art style**:
How a theme draws what stands on the map: its shapes, line, fill and light. City wears Field guide; Park is to take it.
_Avoid_: look (that's a tower's chosen kind and crown), visual style

**Field guide**:
The art style City, Japan and Park share: flat-faced, each thing outlined in a darker shade of its own colour (never black), going darker and bluer at night, like an inked field guide. It belongs to no one theme. City, Japan and Park draw it in 2D, in code; Warcraft Town models it in 3D with three.js, solids lit in the same light bands and outlined in the same ink. Its shared 2D code, the line (`ink.js`) and the night tint (`dim.js`), lives in `public/fieldguide/`; its shared 3D code, three.js (vendored), the renderer (`solid.js`) and the bake cache (`bake.js`), lives in `public/solid/`, used by Warcraft Town and by Japan's modelled people; each theme sets its zoom and darkness.
_Avoid_: City's art style, City style, inked style

**Chat**:
An agent session as the lists and the map know it: named, in a **Group** if you've put it in one, with a **Prompt history** and, once you've moved it or it's done, a **Site**. It stays one chat when its session changes under it — on `/clear` or `/resume`, and, in a **Group**, when a new session starts in its folder; otherwise a new session is a new chat. Its past sessions are resumed from History.
_Avoid_: session (one run of a chat, which a chat can have several of), agent (the process), conversation

**Group**:
Chats you've put together and named, from the list or by dropping one building onto another on the map, kept on the server so they outlast a reload, sleep and `/clear`. A chat is in one group at most. Shown in the roster as a folding header.
_Avoid_: picked out (several agents selected at once, for now), control group (a numbered pick-out of agents), set

**Group flag**:
What a **Group**'s members' buildings wear on the map, in the group's colour, so a group reads at a glance and across lots. Each sheet draws its own: City a pennant, Japan a *nobori* banner, a race a pennant on the tower, Park's on the ride. It carries no name; the name is in the building's tag.
_Avoid_: outline, highlight, badge

**Chat menu**:
The one menu of what you can do to a chat (pin it, put it in or take it out of a **Group**, rename it, mark it unread, copy its last prompt, open its terminal or its folder; a past session's resumes it), reached by right-clicking its row in either list or its building on the map, or on the selected chat with Shift+F10 or the Menu key. Which menu you get follows the chat, running or past, never the list you were in. Empty ground keeps the lot's own menu; a group's header has the menu for the group.
_Avoid_: context menu, row menu, right-click menu

**Shortcut sheet**:
What `?` opens: the one list of every key and click, grouped by where you use it (on the map, a building, the selected agent, groups of chats, pinned chats, everywhere). The chat menu's keys, the **Lift** and the **Prompt history** are named there.
_Avoid_: keys sheet, help dialog, cheat sheet

**Drop target**:
A building you can drop a dragged building on to put its chat in a **Group**: another chat's building, on any lot or box, a sleeping one's too, and a subagent's small copy, which counts as its chat's. A hall, a landmark, an ended session's building and empty ground are not: empty ground within the lot is where a building is moved to.
_Avoid_: drop zone, target building

**Lift**:
A chat's building taken up off its **Site** by a hold on it and carried under the pointer until it's let go: on its own lot's ground it moves there, on a **Drop target** its chat joins a **Group**, and anywhere else, or on Esc, it goes back. A lifted building that is selected takes the selected buildings on its lot up with it, and they land together or not at all.
_Avoid_: grab, pick up, carry (what a lifted building does under the pointer, not the act), move (one of the two outcomes)

**Sectioning**:
How the Agents list is cut into folding sections, by one axis at a time: your **Groups** (with Not in a group at the tail), project (a **Lot**), box, harness or state, or none. Chosen on the list and in Options; the groups are the default. The rail of boxes is not an axis: it only picks which box's chats are in the list.
_Avoid_: group by (a **Group** is something you made), sort, view (that's the map's)

**Prompt**:
One thing you said to a chat: a message sent from its box or typed in its terminal, or an order it was sent. A shell line (`!`) and a slash command are not prompts. Kept with its time; saying the same thing twice keeps two.
_Avoid_: message (the box's text before it's sent), input, query

**Prompt history**:
What you've said to a chat, kept by the server so it outlasts a reload, stepped through in the message box with ↑ and ↓ or browsed and searched from it, for one chat or across all of them. It runs across a chat's sessions: a **Prompt** said before a `/clear` is still in it.
_Avoid_: command history, history (that's the panel of past sessions)

**Site**:
Where a chat's building stands on its lot once you've put it there, or its session is done with: kept by the server so every page and sheet has it there, going with the lot when the lot moves, and following the chat across `/clear` and a restart as its **Group** does. It outlasts the chat; only taking the building down removes it.
_Avoid_: position, placement, station (where the layout puts a building nobody has moved), slot (that's a lot's spot on the map)

**Figure**:
A person drawn on the map: a Park guest, staff or rider, a City café regular, a race's worker. Every theme's figures share one body and pose; what tells them apart is their kit.
_Avoid_: sprite, person, unit, minion

**Kit**:
What a figure wears and holds: its clothes and their colours, a hard hat or hi-vis, a hammer. A guest's shirt is in its own colour; a subagent's is its chat's.
_Avoid_: outfit, skin, costume

**Warcraft Town**:
A theme that runs Town flow with Warcraft's races, modelled in 3D in the Field guide style. Its colours are its own and its sounds are all synthesized, with no recordings and no music, and its titles are set in a plain serif. Its races are its sheets: `wc3town.human` first, then Orc, Undead and Night Elf.
_Avoid_: Warcraft on Town flow, a Flow setting

**Race**:
Which side Warcraft Town is drawn as, chosen as a setting and worn page-wide: every town on the map is the same race. Each race is a sheet: its own agent building and tiers, headquarters, workers, palette, words and sounds. A race is to Warcraft Town what an era is to Japan; a race is not a theme.
_Avoid_: army, faction, era (outside Japan)

**Japan**:
A theme that runs Town flow in the Field guide style, its towns drawn as Japan in one era at a time. Loosely inspired, never strict: nothing out of its era, but scale and placement bend so the agents read clearly.
_Avoid_: Japanese City, Tokyo, Nihon

**Era**:
Which period Japan is drawn in, chosen as a setting: Sengoku and Edo first, Shōwa and Modern later. Each era is a sheet: it makes the full set of choices for itself. An era changes the look, words and sounds and which of Town flow's features have a counterpart; it never changes the flow.
_Avoid_: period, age, style (that's the art style)

**Sheet**:
One complete set of a theme's choices: what an agent is and how it grows, its headquarters, palette, words, sounds, and which of its flow's optional features it keeps. A theme without eras or races is one sheet; Japan has a sheet for each era, Warcraft Town one for each race.
_Avoid_: skin, preset, profile

**Flow**:
The rules by which agents' work becomes what's on the map: what stands for a project, what stands for an agent, what grows and why, and what you can build. One flow can be worn by many themes.
_Avoid_: mechanics, model, gameplay

**Town flow**:
The flow the City theme runs, shared with Japan and Warcraft Town: each project a town, each agent its own building that grows with its tokens, a Build menu paid in tickets, landmarks earned over time, and responders sent to agents in trouble.
_Avoid_: City flow, city mechanics

**Ticket**:
What the Build menu is paid in, earned by agents' prompts and tool calls and by what's been built. One balance under every sheet; each sheet names it in its own words: City and Park say tickets, Japan's eras say *mon* (coins), Warcraft Town's races *gold*.
_Avoid_: credits, money, currency, mon (outside Japan), gold (outside Warcraft Town)

**Core feature**:
A part of Town flow every sheet must supply its own version of, never dropped: an agent's building, its headquarters, responders, the Build menu, landmarks, ways, traffic, the river, the suburbs and so on.

**Optional feature**:
A part of a flow a sheet keeps when it has a natural version and drops when it hasn't, without breaking anything else: Town flow's railway, a supply network; the seasons, in any flow.

**Seasons**:
The year turning on the map by the calendar: spring, summer, autumn and winter, each recolouring the greenery and ground, with snow lying in winter. An optional feature: Park keeps it, and in Town flow a sheet keeps it with `keeps.seasons` (Warcraft Town's Human lands do; City, Edo and Sengoku don't). Which season it is is the flow's, never the sheet's.
_Avoid_: weather (that's rain and falling snow)

**Ambience**:
The sounds of a town going about its own day, heard now and then from where they happen: a temple bell on the hour, footsteps, the night watch on its rounds. It is never about an agent; the chimes and responders' cues are. Each sheet chooses its own, and City's is silent. It can be switched off as a setting.
_Avoid_: ambient bed, background noise, music (that's the score)

**Score**:
A theme's music, made in the browser as it plays rather than recorded: the park's band organ, and each of Japan's eras' tunes, one by day and one after dark. It plays under the music setting and its volume, never under the sound effects'.
_Avoid_: soundtrack, tracks (those are recordings, which a score never uses)

**Town**:
What stands on one project's lot, kept by the server so every page sees the same: in City a block, in a race the hall and what's around it. A town is kept once and dressed by whichever Town-flow sheet is showing: every sheet dresses the same towns, and switching sheets changes how they're drawn, never what stands in them.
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
Something a town earns with all the agent time ever spent on its project, one at each of four set hours, and keeps for good. It is never bought. Each sheet draws its own four in the same places: City's statue, clock arch, garden court and spire; in Japan's eras a bell, a gate, a garden piece and a new crown on the keep.
_Avoid_: ladder (that's an agent's building), achievement, reward

**Look**:
An agent's building's chosen kind and crown. A sheet picks one for each agent so neighbours never match; you can change it.

**Kind**:
What an agent's building is made as: in City glass, brick or stone; in Edo the shop's trade, shown by its wares; the pagoda, in every era of Japan; in Warcraft Town's Human, the top tier's cannon or arcane tower, and on an industrial lot one of its five works. A kind is built from materials, and a palette recolours the materials, never the kind itself.

**Works**:
What an agent's building is on an industrial lot, in every sheet: City's factory, Human's foundry or windmill. Never the name of a Build row (Human's is *Trades*).
_Avoid_: trades (for the building)

**Zone**:
What a block is zoned for, chosen in its card and shared by every sheet: downtown, industrial, residential, commercial, harbor or civic. Each sheet names them in its own words (Human's *Market quarter*, *Cottage quarter*, *Harbour*…). On City and Human a zone picks the set an agent's building comes from: towers, works or the zone's own five. On Japan it picks a yard piece instead. The four after industrial are a block's only; a cell of suburb or country is residential (or country) or industrial.

**Zone set**:
The five kinds of building a zone gives its agents on City and Human, handed out by place so neighbours differ, and rising with tokens as towers and works do: City's homes, shops, docks and civic buildings; Human's quarters (homes, trade, harbour, civic). A sheet with no set for a zone shows its towers there.
_Avoid_: district, theme (for the set)

**Yard piece**:
What a zone shows on Japan, whose agents' buildings and keep never change: one of the era's five pieces for that zone, by the ward's seed, standing in the yard where an industrial ward's works stand (a nagaya row, a kabuki theatre, a war junk, a fire lookout).

**Crown**:
What tops an agent's building: City's spire or dome, an Edo shop's fire buckets or rooftop shrine, a Sengoku turret's shachi or bell. Some kinds always wear the same crown, as the pagoda wears its sōrin.

**Responder**:
Something sent out to an agent in trouble and kept there while the trouble lasts: in City a fire engine for an error and a police car for an agent waiting on you; in Park a staff buggy at the ride. Responders belong to no one flow: each flow decides where its responders stop and how they get there, and a sheet may say where they set out from.

**Park flow**:
The flow the Park theme runs: each chat a ride, raised by its first prompt, with a stall for each prompt after; guests board when a prompt is sent and unload when its turn ends; a ride stalls while its chat needs you.
