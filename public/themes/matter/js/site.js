// Where a piece may settle in Matter (#179's follow-up): anywhere in the open medium. City's streets, river, lawns and
// zones aren't drawn at these scales, so their rules are dropped here: a piece keeps only off the lots (where the
// motes live), off what's built (drawn here or kept from another sheet), and a few squares in from the map's edge.
import { ITEMS, BLOCK, boxOf, sizeOf, ruleOf, titleOf, priceOf, tickets, cantBuild, hiddenGround } from '../../city/js/build.js';

const EDGE = 3; // (squares in from the map's edge: past them the medium fades into the dark, and a piece there floats in nothing)
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Where item ({ kind } new, or { id } moved) would settle with its middle at map point at: { spot, ok, why }, as City's
 * siteAt answers. ctx: the world's siteCtx ({ plots, ground }) with the item.
 */
export function siteAt(e, at, ctx) {
  if (!ctx?.item) return { why: 'Motes don\'t build: pick a piece from Build' };
  const { plots, ground, item } = ctx;
  const moving = item.id ? ITEMS.get(item.id) : null;
  const kind = moving?.kind || ruleOf(item.kind);
  if (!kind) return { why: "Can't build that here" };
  const n = sizeOf(kind);
  const spot = [Math.round(at[0] - n / 2), Math.round(at[1] - n / 2)];
  const no = (why) => ({ spot, ok: false, why });
  const mine = [spot[0], spot[1], spot[0] + n, spot[1] + n];
  for (let x = mine[0]; x < mine[2]; x++) for (let y = mine[1]; y < mine[3]; y++) if (!ground(x, y)) return no('Past the edge of the medium');
  for (const [x, y] of [[mine[0] - EDGE, mine[1] - EDGE], [mine[2] - 1 + EDGE, mine[1] - EDGE], [mine[0] - EDGE, mine[3] - 1 + EDGE], [mine[2] - 1 + EDGE, mine[3] - 1 + EDGE]]) {
    if (!ground(x, y)) return no('Too near the edge: the medium fades out there');
  }
  for (const p of plots?.values?.() || []) if (overlaps(mine, [p.ox, p.oy, p.ox + BLOCK, p.oy + BLOCK])) return no(`That's ${p.name}'s lot: its motes live there`);
  for (const [id, it] of ITEMS) if (id !== item.id && overlaps(mine, boxOf(it))) return no(`Your ${titleOf(it.art || it.kind).toLowerCase()} is there`);
  if (hiddenGround().some((b) => overlaps(mine, b))) return no('Something you built is kept there (not drawn at this scale)');
  if (!moving && priceOf(kind) > tickets().have) return no(cantBuild(item));
  return { spot, ok: true };
}
