# Town flow is the module, a sheet is the adapter

Town flow's rules (where an agent's building stands and how it grows, the Build menu, landmarks, the town pulse, traffic, ways, river, time of day, cues) live in one shared module, and every theme on it hands that module a **sheet**: data (kinds, crowns, growth ladder, palette, words, voices, catalog, landmarks ladder, counterpart table, optional features kept) plus one drawing hook per core feature. Hooks only draw; no rule lives in a sheet. City is refactored onto this seam first, with no visible or audible change, and Japan's eras (`japan.edo`, `japan.sengoku`) are the next adapters. We chose this over a library each theme wires itself, or City's code as a default the others override, because both leave the rules restated per theme, which is how Park and City already drifted into two copies of the same item store.

Two pieces sit below the flows rather than inside Town flow, because Park flow uses them too: **responders** (agent states in, calls out: send, keep, recall) and **built items** (item store, tickets ledger, place/turn/remove/lay, takings). The **Field guide** art style is likewise its own module below the themes, not part of any flow, since Park wears it without wearing Town flow.

## Consequences

- The app talks only to Town flow, which talks to the showing sheet; switching sheet is one `wear(sheet)` call that drops every cache. Module-level singletons in City's code go.
- The lot grid (`CELL`, the 10×10 block) is stated once in Town flow, the same for every sheet.
- City's move onto the seam is checked by golden images (fixed clocks, seeds, zooms, on a scratch server, zero pixel tolerance) and a cue log; a change on purpose is its own commit with new golden images.
