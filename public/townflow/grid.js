// Town flow's supply network, strung (spec §2.3): which of what's built on it are joined into lines, the shortest
// spans joining each run of them. On its own, with nothing to import, so a sheet's drawing can string its cables from
// it without loading the rest of the flow first. Moved from City's infra.js, unchanged.

/** How many squares apart two are (diagonals as near as straight): 0 if they touch... or overlap; 1 side by side. */
const gapOf = (a, b) => Math.max(0, a.box[0] - b.box[2] + 1, b.box[0] - a.box[2] + 1, a.box[1] - b.box[3] + 1, b.box[1] - a.box[3] + 1);
/**
 * Which are strung together: [[i, j]] into nodes, the shortest spans that join each run of them into one line
 * (Kruskal's spanning tree, over the pairs within reach squares of each other; a substation or a plant only to a
 * pylon, never straight to another). Each pylon's nearest within reach is always among them. And each turbine by
 * its short cable to the nearest pylon within reach (one: it feeds the line, it doesn't carry it on).
 */
function strung(nodes, reach) {
  const pairs = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const [a, b] = [nodes[i], nodes[j]];
      if ((a.g && b.g) || a.tap || b.tap || gapOf(a, b) > reach) continue;
      pairs.push({ i, j, len: Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]), key: a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}` });
    }
  }
  pairs.sort((p, q) => p.len - q.len || (p.key < q.key ? -1 : 1));
  const up = nodes.map((_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const links = [];
  for (const p of pairs) {
    const [a, b] = [root(p.i), root(p.j)];
    if (a === b) continue;
    up[a] = b;
    links.push([p.i, p.j]);
  }
  nodes.forEach((T, i) => {
    if (!T.tap) return;
    let best = -1;
    let bd = Infinity;
    nodes.forEach((P, j) => {
      if (P.kind !== 'pylon' || gapOf(T, P) > reach) return;
      const d = Math.hypot(P.c[0] - T.c[0], P.c[1] - T.c[1]);
      if (d < bd - 1e-9 || (d < bd + 1e-9 && P.id < nodes[best].id)) [best, bd] = [j, d];
    });
    if (best >= 0) links.push([i, best]);
  });
  return links;
}

export { gapOf, strung };
