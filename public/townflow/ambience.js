// Town flow's Ambience (spec §3.5): a sheet's occasional sounds of the map, on the cues channel under the sound toggle,
// each placed and panned where it happens, never a loop. About 6 dB under the bus cue; at most one every 20 to 40
// seconds, but a scheduled bell rings on its hour all the same; and none while a status chime or a responder's cue is
// playing (one due then waits). City's list is empty. Nothing here draws on Math.random: its own seeded numbers.

const UNDER_BUS = 10 ** (-6 / 20); // (how loud, of the bus cue's)
const GAP = [20e3, 40e3];
const H = 3600e3;

/** A seeded random number from 0 to 1, a new one each call. */
function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Ambience for a sheet's list. Each entry: { kind (its voice's cue name), hours (a scheduled bell: the local hours
 * it rings at, [6, 18]), when(ctx) (an occasional one: whether it can be heard now; ctx { hour, dark, zoom }), where(w)
 * (the map point it's heard from, { gx, gy }, or null for far off) }. tick(now, w, { hour, dark, zoom, local }) each
 * time the cues are taken: the ones due, as [{ kind, at: { gx, gy } | null, level, seed }].
 */
function ambience(list, { seed = 1, hushed = () => false, gap = GAP } = {}) {
  const bells = list.filter((a) => a.hours?.length);
  const others = list.filter((a) => !a.hours?.length);
  const r = rng(seed);
  let next = null; // (when the next occasional one may come)
  let last = null; // (the clock at the last tick)
  const due = []; // (bells that rang while hushed: they wait)
  let n = 0;
  const out = (a, w) => ({ kind: a.kind, at: a.where?.(w) || null, level: UNDER_BUS, seed: ++n });
  function tick(now, w, ctx) {
    if (!list.length) return [];
    const res = [];
    const local = ctx?.local ?? ((t) => new Date(t).getHours() + new Date(t).getMinutes() / 60);
    if (last != null) {
      for (const b of bells) { // (each of its hours crossed since the last tick: it rings)
        for (let t = Math.ceil(last / H) * H; t <= now; t += H) {
          if (t > last && b.hours.includes(Math.round(local(t)) % 24)) due.push(b);
        }
      }
    }
    last = now;
    if (hushed(now)) return res;
    while (due.length) res.push(out(due.shift(), w));
    if (next == null) next = now + gap[0] + r() * (gap[1] - gap[0]);
    if (now >= next) {
      const can = others.filter((a) => a.when?.(ctx) ?? true);
      if (can.length) res.push(out(can[Math.floor(r() * can.length)], w));
      next = now + gap[0] + r() * (gap[1] - gap[0]);
    }
    return res;
  }
  return { tick };
}

export { UNDER_BUS, GAP, ambience };
