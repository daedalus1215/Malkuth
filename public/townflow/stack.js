// Floating bubbles over buildings, stacked so every agent's own bubble stays visible (fast-loop spec §6.3, #153).
// Pure geometry: given where each bubble would naturally sit and its box around that point, give each one an offset
// from its own natural spot such that no two placed boxes overlap, each stays as near its natural spot as the boxes
// allow, and the answer depends only on the items (their pri and key), never on the order they were handed in.

/** Deterministic small hash of a string (for a per-bubble left/right preference on ties). */
function hashKey(s) {
  let h = 2166136261;
  const str = String(s);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const CAND_CACHE = new Map(); // stepX,stepY -> { left: [[dx,dy]…], right: [[dx,dy]…] }

/** Candidate offsets (dx, dy), all at or above the natural anchor (dy <= 0), nearest first; left/right variants break ties. */
function candidates(stepX, stepY, maxRing) {
  const ck = `${stepX}|${stepY}|${maxRing}`;
  const got = CAND_CACHE.get(ck);
  if (got) return got;
  const pts = [];
  for (let iy = 0; iy >= -maxRing; iy--) {
    for (let ix = -maxRing; ix <= maxRing; ix++) {
      const dx = ix * stepX, dy = iy * stepY;
      pts.push({ dx, dy, d2: dx * dx + dy * dy, aix: Math.abs(ix), ix, iy });
    }
  }
  const base = (a, b) => (a.d2 - b.d2) || (a.aix - b.aix) || (a.iy - b.iy);
  const left = pts.slice().sort((a, b) => base(a, b) || (a.ix - b.ix)).map((p) => [p.dx, p.dy]);
  const right = pts.slice().sort((a, b) => base(a, b) || (b.ix - a.ix)).map((p) => [p.dx, p.dy]);
  const out = { left, right };
  CAND_CACHE.set(ck, out);
  return out;
}

/**
 * Offsets for items [{ key, pri?, x, y, l, t, r, b }] whose bubble box sits at [x+l+dx, y+t+dy, x+r+dx, y+b+dy].
 * Returns Map(key → [dx, dy]). Higher-priority items (lower pri) take the spots nearest their own anchor first;
 * ties between items go by key (code-unit order) so placement never flips when draw order or depth order changes.
 */
export function stackOffsets(items, { stepX = 32, stepY = 32, maxRing = 24 } = {}) {
  const out = new Map();
  if (!items || !items.length) return out;
  const sorted = items.slice().sort((a, b) => {
    const pa = a.pri ?? 0, pb = b.pri ?? 0;
    if (pa !== pb) return pa - pb;
    const ka = String(a.key), kb = String(b.key);
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const { left, right } = candidates(stepX, stepY, maxRing);
  const px = [], py0 = [], px1 = [], py1 = []; // (placed boxes in parallel arrays: no allocation while trying candidates)
  let n = 0;
  for (const it of sorted) {
    const { x, y, l, t, r, b } = it;
    const cands = (hashKey(it.key) & 1) ? right : left;
    let fx = 0, fy = 0, found = false;
    for (let c = 0; c < cands.length; c++) {
      const dx = cands[c][0], dy = cands[c][1];
      const x0 = x + dx + l, y0 = y + dy + t, x2 = x + dx + r, y2 = y + dy + b;
      let ok = true;
      for (let i = 0; i < n; i++) {
        if (x0 < px1[i] && px[i] < x2 && y0 < py1[i] && py0[i] < y2) { ok = false; break; }
      }
      if (ok) { fx = dx; fy = dy; found = true; break; }
    }
    if (!found) {
      // (beyond every lattice candidate — pack straight up in a column: finite boxes can never cover the whole column)
      for (let k = 1; !found; k++) {
        const dy = -k * stepY;
        const x0 = x + l, y0 = y + dy + t, x2 = x + r, y2 = y + dy + b;
        let ok = true;
        for (let i = 0; i < n; i++) {
          if (x0 < px1[i] && px[i] < x2 && y0 < py1[i] && py0[i] < y2) { ok = false; break; }
        }
        if (ok) { fx = 0; fy = dy; found = true; }
      }
    }
    px[n] = x + fx + l; py0[n] = y + fy + t; px1[n] = x + fx + r; py1[n] = y + fy + b;
    n++;
    out.set(it.key, [fx, fy]);
  }
  return out;
}
