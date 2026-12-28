// The alerts log (§10): the last 8 agents pinged, kind + timestamp, persisted across
// reload so Space's cycle survives. Pure; music.js records, keyboard.js cycles, app.js loads.

export const ALERTS_MAX = 8;

/** An entry's agent id (entries were plain ids before §10; tolerate both). */
export const alertId = (x) => (typeof x === 'string' ? x : x?.id);

/** The ids in cycle order (newest last), as Space steps through them. */
export function alertIds(alerts) {
  return (alerts || []).map(alertId).filter(Boolean);
}

/** Records an alert: the agent moves to the newest end, the log capped at the last 8. */
export function recordAlert(alerts, entry, max = ALERTS_MAX) {
  return [...(alerts || []).filter((x) => alertId(x) !== entry.id), entry].slice(-max);
}

/** A persisted alerts value, normalized to { id, kind, at } entries (legacy plain ids included). */
export function readAlerts(v) {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => typeof x === 'string' || typeof x?.id === 'string')
    .map((x) => (typeof x === 'string' ? { id: x, kind: 'blocked', at: 0 } : { id: x.id, kind: x.kind || 'blocked', at: x.at || 0 }))
    .slice(-ALERTS_MAX);
}
