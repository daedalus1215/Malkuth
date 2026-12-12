// Warcraft Town's signs over an agent's building (docs/specs/warcraft-town.md §5.2), shared by every race: needs you,
// a gold "!" bobbing; done, a gold glint; asleep, a "z". Thinking is the race's own mark, by its worker. The error's
// flames are flame-plan.js's, and a busy building's worker is its race's.
import { stroke } from '../../../fieldguide/ink.js';

/** A star (the gold glint). */
function star(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); stroke(ctx, '#d9a400', 0.7);
}

/**
 * The signs over a building, at x on the screen over its top (top), its own phase seed. Thinking: the race's mark,
 * thinking(ctx, spark, t, seed), by its worker (spark: where, on the screen). Idle: nothing.
 */
export function drawSigns(ctx, vs, x, top, t, seed = 0, spark = null, thinking = null) {
  if (vs === 'blocked') {
    const bb = Math.sin(t * 4 + seed) * 3;
    ctx.font = '900 26px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#7a5a00'; ctx.strokeText('!', x, top - 8 + bb);
    ctx.fillStyle = '#ffd13a'; ctx.fillText('!', x, top - 8 + bb); ctx.textAlign = 'left';
  } else if (vs === 'done') {
    const was = ctx.globalAlpha; ctx.globalAlpha = was * (0.5 + 0.5 * Math.sin(t * 3 + seed));
    star(ctx, x + 10, top + 2, 7, '#ffe680'); ctx.globalAlpha = was;
  } else if (vs === 'asleep') {
    ctx.font = 'italic 700 12px Georgia, serif'; ctx.fillStyle = '#c9c2b0'; const k = (t * 6) % 10;
    ctx.fillText('z', x + 8, top - 2 - k); ctx.fillText('z', x + 15, top - 10 - k);
  } else if (vs === 'thinking' && spark && thinking) thinking(ctx, spark, t, seed);
}
