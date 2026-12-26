// The chat menu's items (docs/specs/chat-list.md §5): what the one menu offers a chat, a group's header, or several
// picked out, and which items are hidden (never apply) or greyed (can't right now, with why). It follows the chat,
// never the list: a running session's History row gets the live items, a sleeper the past ones wherever it's opened.
// No page here, so the tests can read it; app/chatmenu.js draws the menu and does what's picked.

/** The parts the items come in, in order, and their headings (the building and the end have none). */
export const PARTS = [['now', 'Now'], ['keep', 'Keep'], ['group', 'Group'], ['copy', 'Copy'], ['folder', 'Folder'], ['building', ''], ['end', '']];

/**
 * The chat under a row or a building: { kind, a, id, key }, kind 'live' (running), 'asleep' (a sleeper: running when
 * malkuth last stopped, its building standing), 'rested' (done with, its building still standing) or 'log' (a History
 * row and nothing else). src: { byId, sleepers, rested, history }.
 */
export function subjectOf(id, src) {
  const live = src.byId.get(id);
  if (live) return { kind: 'live', a: live, id, key: live.key };
  const row = (src.history || []).find((r) => r.id === id || r.liveId === id);
  if (row?.liveId && src.byId.get(row.liveId)) return subjectOf(row.liveId, src);
  const key = row?.key ?? (String(id).startsWith('sleep:') ? String(id).slice(6) : null);
  const sleeper = src.sleepers.find((s) => s.id === id || (key && s.key === key));
  if (sleeper) return { kind: 'asleep', a: sleeper, id: sleeper.id, key: sleeper.key };
  const rested = (src.rested || []).find((s) => s.id === id || (key && s.key === key));
  if (rested) return { kind: 'rested', a: rested, id: rested.id, key: rested.key };
  return row ? { kind: 'log', a: row, id: row.id, key: row.key } : null;
}

export const nameOf = (a) => a?.title || a?.name || a?.key || '?';

/** A group's submenu: the groups (but the one it's in) with their hue dots, and A new group… last. */
const groupSub = (groups, but) => [
  ...groups.filter((x) => x !== but).map((x) => ({ id: `group:${x.id}`, label: x.name, hue: x.hue })),
  { id: 'group:new', label: 'A new group…' },
];

/** Why a chat can't fork (its tooltip), or null when it can: no fork for Hermes, none without its transcript. */
export function forkWhy(a, s) {
  const key = a.key || s.key || '';
  const i = key.indexOf(':');
  const harness = a.harness || (i > 0 ? key.slice(0, i) : null);
  const sessionId = a.sessionId || (i > 0 ? key.slice(i + 1) : null);
  if (harness === 'hermes') return 'Hermes can\'t fork';
  if (!['opencode', 'claude', 'omp', 'pi'].includes(harness)) return 'This harness can\'t fork';
  if (!sessionId) return 'It has no session to fork';
  if (harness !== 'opencode' && (a.forkGone || !a.transcript)) {
    // a running chat's transcript is still being written: it isn't gone, it isn't there yet
    return s.kind === 'live' ? 'It has no transcript yet' : 'Its transcript is gone';
  }
  return null;
}

/** Why this chat can't roll back in place, or null when opencode, grok, omp or claude can be asked. `kind`: the
 *  feed's 'live' or 'asleep' — a live chat's transcript may not exist yet, which isn't the same as gone. */
export function rollbackWhy(a, msg, kind) {
  if (!msg) return 'That message has no place to cut at';
  const key = a.key || '';
  const i = key.indexOf(':');
  const harness = a.harness || (i > 0 ? key.slice(0, i) : null);
  const sessionId = a.sessionId || (i > 0 ? key.slice(i + 1) : null);
  if (harness === 'grok') {
    if (!sessionId) return 'It has no session to roll back';
    if (a.kind === 'ide') return 'Cursor keeps that chat in memory: a rollback here could be overwritten';
    return null;
  }
  if (harness === 'omp' || harness === 'claude') {
    if (!sessionId) return 'It has no session to roll back';
    if (a.forkGone || !a.transcript) return kind === 'live' ? 'It has no transcript yet' : 'Its transcript is gone';
    return null;
  }
  if (harness !== 'opencode') return 'Only opencode, grok, omp and claude chats can roll back in place';
  if (!sessionId) return 'It has no session to roll back';
  if (a.busy) return 'It is busy: wait for opencode to finish';
  return null;
}

/** Why the chat + files rollback can't run even when the conversation one can: opencode's service and claude's
 *  --rewind-files restore files; grok and omp can't. */
export function filesRollbackWhy(a) {
  const key = a.key || '';
  const i = key.indexOf(':');
  const harness = a.harness || (i > 0 ? key.slice(0, i) : null);
  if (harness === 'grok') return 'Grok\'s CLI can\'t restore files';
  if (harness === 'omp') return 'omp can\'t restore files';
  return null;
}

/**
 * A feed message's menu items (§5.9): fork the whole chat or the chat up to that message, or roll this same chat
 * back. `msg` is the message's locator, or null when it has none. `rollbackError` greys a rollback just refused by
 * the service when its menu is shown again; closing and reopening it afresh allows a retry.
 */
export function feedItems(a, kind, msg, rollbackError = null) {
  const why = forkWhy(a, { kind });
  const rollback = rollbackError || rollbackWhy(a, msg, kind);
  const rollbackFiles = rollbackError || rollback || filesRollbackWhy(a);
  return [
    { id: 'fork', label: 'Fork it', about: 'the whole chat', grey: why },
    { id: 'before', label: 'Before that message', about: 'the chat up to here', grey: msg ? why : 'That message has no place to cut at' },
    { id: 'rollback', label: 'Roll back to before that message', about: 'this chat · conversation only', grey: rollback, danger: true },
    { id: 'rollbackFiles', label: 'Roll back chat + files to before that message', about: 'this chat · restores file changes', grey: rollbackFiles, danger: true },
  ];
}

/**
 * A chat's items (§5.3 live, §5.4 past). Each: { id, label, part, key?, hidden?, grey? (why), sub?, danger?, primary?,
 * about? }. ctx: { groups, pinned, word (the showing sheet's building: tower, machiya, ride), park, canUnread, canLook,
 * canMove, terminal (a past session's terminal kept open) }.
 */
export function chatItems(s, ctx) {
  const a = s.a;
  const g = ctx.groups.find((x) => s.key && x.members.includes(s.key)) || null;
  const noFolder = !a.cwd || a.cwd === '?' ? 'It has no folder' : null;
  const group = [
    { id: 'group', label: g ? 'Move it to a group' : 'Put it in a group', part: 'group', sub: groupSub(ctx.groups, g), hidden: !s.key },
    { id: 'ungroup', label: `Take it out of ${g?.name}`, part: 'group', hidden: !g },
  ];
  const copy = [
    { id: 'copyPrompt', label: 'Copy its last prompt', part: 'copy', grey: a.lastPrompt ? null : 'It hasn\'t been asked anything yet' },
    { id: 'savePrompt', label: 'Save its last prompt', part: 'copy', grey: a.lastPrompt ? null : 'It hasn\'t been asked anything yet' },
    { id: 'copyId', label: 'Copy its session id', part: 'copy', grey: a.sessionId || s.key ? null : 'It has no session yet' },
  ];
  const folder = [
    { id: 'termHere', label: 'A terminal in its folder', key: 'O', part: 'folder', grey: noFolder },
    { id: 'files', label: 'Open its folder', key: 'L', part: 'folder', grey: noFolder },
    { id: 'newHere', label: 'New agent in its folder', part: 'folder', grey: noFolder },
  ];
  const pin = { id: 'pin', label: ctx.pinned ? 'Unpin it' : 'Pin it', key: 'Shift+P', part: 'keep' };
  const rename = { id: 'rename', label: 'Rename it', key: 'F2', part: 'keep' };
  const look = { id: 'look', label: 'Its look…', part: 'building', hidden: ctx.park || !ctx.canLook };
  if (s.kind === 'live') {
    return [
      { id: 'write', label: 'Write to it', key: '/', part: 'now', grey: a.control ? null : 'Not in tmux: it can\'t be written to from here' },
      { id: 'terminal', label: 'Its terminal', key: 'T', part: 'now', grey: a.control ? null : 'Not in tmux: there\'s no terminal to show' },
      { id: 'focus', label: 'Focus its terminal', key: 'F', part: 'now' },
      { id: 'fork', label: 'Fork it', part: 'now', grey: forkWhy(a, s) },
      pin,
      { id: 'unread', label: 'Mark it unread', key: 'U', part: 'keep', hidden: !ctx.canUnread },
      rename,
      ...group, ...copy, ...folder,
      { id: 'move', label: `Move its ${ctx.word}`, part: 'building', hidden: !ctx.canMove },
      look,
      { id: 'stop', label: 'Stop it', part: 'end', danger: true },
    ];
  }
  // a past session: a sleeper or one done with has a building standing; a log-only row has nothing but its log
  const closed = ctx.terminal ? null : 'Its terminal has been closed';
  const standing = s.kind === 'asleep' || s.kind === 'rested';
  return [
    { id: 'resume', label: 'Resume it', part: 'now', primary: true },
    { id: 'resumeHere', label: 'Resume it here, in its terminal', part: 'now', grey: closed },
    { id: 'fork', label: 'Fork it', part: 'now', grey: forkWhy(a, s) },
    pin, rename,
    ...group, ...copy,
    { id: 'focus', label: 'Focus its terminal', key: 'F', part: 'folder', grey: closed },
    ...folder,
    { id: 'move', label: `Move its ${ctx.word}`, part: 'building', hidden: s.kind !== 'asleep' || !ctx.canMove },
    { ...look, hidden: look.hidden || !standing },
    { id: 'rest', label: 'Put it to rest', about: `its ${ctx.word} stays standing`, part: 'end', hidden: s.kind !== 'asleep' },
    { id: 'demolish', label: ctx.park ? 'Take the ride down' : `Demolish its ${ctx.word}`, part: 'end', danger: true, hidden: s.kind !== 'rested' },
  ];
}

/** A group's header's items (§5.5); those that need running chats grey out when it has none. opts.areaWord: the
 * showing sheet's word for an area (City and Japan: area; Park: garden). */
export function groupItems(g, running, opts = {}) {
  const none = running ? null : 'None of its chats are running';
  const word = opts.areaWord || 'area';
  const area = g?.area
    ? [
        { id: 'gMoveArea', label: `Move the ${word}`, part: 'keep' },
        { id: 'gGiveUpArea', label: `Give up its ${word}`, part: 'keep' },
      ]
    : [{ id: 'gGiveArea', label: `Give it ${word === 'garden' ? 'a' : 'an'} ${word}`, part: 'keep' }];
  return [
    { id: 'gOpen', label: 'Open the group: its chats side by side', key: '⧉', part: 'now', grey: none },
    { id: 'gStacked', label: 'Open it stacked, two high', key: 'Shift+⧉', part: 'now', grey: none },
    { id: 'gFrame', label: 'The map round to them', part: 'now', grey: none },
    { id: 'gPin', label: `Pin its chats (${running})`, part: 'keep', grey: none },
    { id: 'gRename', label: 'Rename it', part: 'keep' },
    ...area,
    { id: 'gStop', label: 'Stop its chats', part: 'end', danger: true, grey: none },
    { id: 'gBreak', label: 'Break it up (its chats stay)', key: '×', part: 'end', danger: true },
  ];
}

/** Several picked out (§5.6): subjects as subjectOf gives them; groups the server's. */
export function pickItems(subs, groups) {
  const n = subs.length;
  const keys = subs.map((s) => s.key).filter(Boolean);
  const all = keys.length === n ? groups.find((g) => keys.every((k) => g.members.includes(k))) : null;
  const live = subs.filter((s) => s.kind === 'live').length;
  const past = n - live;
  return [
    { id: 'mWrite', label: `Write to all ${n}`, key: '/', part: 'now',
      grey: past ? `${past} of them ${past === 1 ? 'isn\'t' : 'aren\'t'} running` : subs.some((s) => s.a.control) ? null : 'None of them is in tmux: they can\'t be written to from here' },
    { id: 'mResume', label: `Resume the ${past} that ${past === 1 ? 'isn\'t' : 'aren\'t'} running`, part: 'now', hidden: !past },
    { id: 'mOpen', label: 'Open them side by side', part: 'now', grey: live ? null : 'None of them are running' },
    all
      ? { id: 'mUngroup', label: `Take them out of ${all.name}`, part: 'group' }
      : keys.some((k) => groups.some((g) => g.members.includes(k)))
        ? { id: 'mGroup', label: 'Move them to a group', part: 'group', sub: groupSub(groups, null) }
        : { id: 'mGroupNew', label: 'Group them', part: 'group', hidden: !keys.length },
    { id: 'mPin', label: `Pin all ${n}`, part: 'keep' },
    { id: 'mCopy', label: 'Copy their last prompts', part: 'copy', grey: subs.some((s) => s.a.lastPrompt) ? null : 'None of them has been asked anything' },
    { id: 'mStop', label: `Stop the ${live} running`, part: 'end', danger: true, hidden: !live },
  ];
}

/** The items as they show: hidden ones dropped, leaving no gap. */
export const shown = (items) => items.filter((it) => it && !it.hidden);

/** The next item at or after `from` whose label starts with a letter, round to the start (a typed letter jumps). */
export function jumpTo(labels, letter, from) {
  const l = letter.toLowerCase();
  for (let i = 0; i < labels.length; i++) {
    const j = (from + i) % labels.length;
    if (labels[j].trim().toLowerCase().startsWith(l)) return j;
  }
  return -1;
}
