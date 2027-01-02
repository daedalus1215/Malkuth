// The shortcut sheet (? or the strip under the Agents list): every key and click, by where you use it.

const k = (...keys) => keys.map((x) => `<kbd>${x}</kbd>`).join(' ');
/** Keys that each do it, not a chord. */
const or = (...alts) => alts.join(' <span class="or">or</span> ');

/** The sheet's sections, for the way a left drag is set ('select' or 'pan'). */
export function keySections(drag = 'select') {
  const boxes = drag !== 'pan';
  return [
    {
      title: 'On the map',
      rows: [
        ['Click a building', 'select an agent'],
        ['Hold a building still', 'lift it: a ring fills under the pointer, then it rides with it; a selected one takes the selection on its lot too'],
        ['Shift + click', 'add an agent (or a hall\'s agents) to the selection, or take it out'],
        ['Drop it on the ground', 'move it there: its own lot\'s ground only, anywhere else it goes back'],
        ['Drop it on a building', 'group the two chats: join its group, or a new group of the two'],
        [`${or(k('Esc'), 'right-click')} while lifted`, 'drop it back where it was'],
        ['Click a hall', "select the lot's agents (again: the lot's menu)"],
        ['Click an empty lot', 'its menu: new agent, terminal, moving it'],
        ['Right-click a building', 'its chat menu'],
        ['Right-click a hall, a landmark or empty ground', "the lot's menu"],
        [boxes ? 'Left drag' : 'Shift + left drag', 'select everyone in the box'],
        [boxes ? 'Right / middle drag' : 'Left / right / middle drag', 'move the map'],
        [boxes ? 'Shift + left drag' : '', boxes ? 'move the map' : ''],
        ['Wheel', 'zoom'],
        [k('0'), 'fit the whole map'],
        [k('V'), 'map views (a town theme\'s): tokens, activity, trouble, then the normal map; ' + k('Shift', 'V') + ' back, ' + k('Esc') + ' the normal map'],
        [k('Shift', 'K'), 'the map key (a town theme\'s): what each signal on the map means, beacons to traffic'],
        ['Click a car, bus or lorry', 'the Traffic card: how many there are, and why (a van at a tower, or a responder: its agent)'],
        [k('Space'), 'the camera to the last alert; again for the ones before it'],
      ].filter(([a]) => a),
    },
    {
      title: 'Building',
      rows: [
        [or(k('B'), 'Build on the card'), "build: the selected worker's building where you click"],
        ['Shift + click', 'while building: stake out one more site'],
        [or(k('Esc'), 'right-click'), 'stop building'],
        ["A lot's menu: Rally point", 'where new agents there begin to build'],
      ],
    },
    {
      title: 'A group, in the console',
      rows: [
        ['Click', 'bring that one to the fore'],
        ['Double-click', 'select that one alone'],
        ['Shift + click', 'drop it from the group'],
      ],
    },
    {
      title: 'Selecting',
      rows: [
        [k('1') + '–' + k('9'), 'select a control group (or, with none kept there, the Nth agent in the list); twice quickly: the map round to them'],
        [k('Ctrl', '1') + '–' + k('9'), 'keep the selection as a control group'],
        [k('Shift', '1') + '–' + k('9'), 'add the selection to a control group'],
        [or(k('Tab'), k('J'), k('↓')), 'next agent'],
        [or(k('Shift', 'Tab'), k('K'), k('↑')), 'previous agent'],
        [k('N'), 'next one that needs you'],
        [k('Esc'), 'deselect (the chat closes first)'],
      ],
    },
    {
      title: 'The selected agent',
      rows: [
        [or(k('/'), k('I')), 'write to it'],
        [k('Enter'), 'send'],
        [k('Alt', 'Enter'), 'queue, for when it finishes'],
        [k('Shift', 'Enter'), 'new line'],
        [k('↑'), 'what you said before, one at a time (again for older; ↓ back to your draft)'],
        [or("⌃ at the box's left", k('Ctrl', '↑')), 'the prompt history: search what you said, this chat or all chats; ↑↓ to pick, Enter puts it back'],
        [or(k('Shift', 'F10'), 'the Menu key'), 'its chat menu (also a right-click on its row)'],
        [k('Esc'), 'leave the message box'],
        [k('F'), 'focus its terminal'],
        [k('T'), 'its terminal in the panel'],
        ['Arrows, Enter, Tab, ⇧Tab, Esc, Ctrl+C', 'while its Terminal tab is up: pressed into the agent, as the ⋯ menu\'s "Send a key" buttons do'],
        [k('G'), 'its changes'],
        [or(k('E'), k('Ctrl', 'E')), 'panel taller, then expanded (Ctrl+E while typing too)'],
        [or(k('-'), k('=')), 'feed text smaller / larger'],
        [k('F2'), 'rename'],
        [k('U'), 'mark unread'],
        [k('O'), 'open a terminal in its folder'],
        [k('L'), 'open its folder in your file manager'],
      ],
    },
    {
      title: 'Groups of chats',
      rows: [
        ['Ctrl+click rows in the list, then Group them', 'make a group of those chats, and name it (a chat is in one group at most)'],
        ['Drag a row onto a group', 'add it (its header, or one of its rows); onto Not in a group: take it out'],
        ['Click a group\'s header', 'the map round to its chats; its caret folds it (a folded group\'s chats that need you still show)'],
        ['Double-click a group\'s name', 'rename it'],
        ['⧉ on a group\'s header', 'open the whole group: its chats side by side, picked out together (Shift: stacked two high)'],
        ['× on a group\'s header', 'break it up (its chats stay)'],
      ],
    },
    {
      title: 'Pinned chats: 2+ on screen',
      rows: [
        [or('📌 (in a panel)', k('Shift', 'P')), 'keep this chat on screen while you look at the others (up to 8 pinned at once)'],
        [or('📌 again', k('Shift', 'P')), 'let it go (or its ×)'],
        ['Click a pinned chat (in the list or on the map)', 'bring it to the fore, where the panel is'],
        ['Shift+click a row in the list', 'pin it without opening it (or let a pinned one go); pinned rows wear a 📌'],
        ['Drag a chat by its header', 'dock it beside another (its left or right edge) or stacked above or below it (its top or bottom half)'],
        ['Drag the edge between two stacked chats', 'share the column\'s height between them (double-click: evenly)'],
        ['Drag a chat\'s left edge', 'set its width (double-click the edge: back to its own)'],
        ['A chat pulsing', 'it finished, asks something, or needs you while you were in another: click into it'],
        ['Click into a chat', 'the keys (E, T, G, F, /, - =, F2, Esc) go to that one: it has the ring'],
        [or(k(','), k('.')), 'the keys to the chat to the left / right'],
        [or(k('<'), k('>')), 'move the chat a column left / right (a stacked one, out to a column of its own)'],
        [k('E'), 'a pinned chat too: taller, then expanded (Menu: widened beside the others, or alone)'],
        [k('Esc'), 'close the chat the keys go to (the map pick-out stays; a pinned one is let go)'],
      ],
    },
    {
      title: 'Everywhere',
      rows: [
        [k('A'), 'new agent'],
        [k('H'), 'history'],
        [k('D'), 'day'],
        [k('R'), 'show / hide the list'],
        [or(k('['), k(']')), 'step through the boxes (outposts)'],
        [k('M'), 'sound on / off'],
        [k('Shift', 'M'), 'music on / off'],
        [k('Shift', 'L'), 'panels light / dark (the chats, the list, the menus; not the map)'],
        [k('F10'), 'options'],
        [k('?'), 'this sheet'],
      ],
    },
  ];
}

/** The sheet's body. */
export function renderKeys(drag) {
  return keySections(drag).map((s) => `<section><h3>${s.title}</h3><dl>${
    s.rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></section>`).join('');
}
