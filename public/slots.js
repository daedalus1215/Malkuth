// The shared slot list: every lot's block and every Area's block takes a cell in this one grid, in this order. Kept
// on its own (no DOM, no theme) so the server can allocate an Area a free slot and the world can lay both out.

// Ring 1 in a hand-picked order that keeps the first few plots balanced on screen.
export const SLOTS = (() => {
  const out = [[1, 0], [0, 1], [1, 1], [-1, 0], [0, -1], [1, -1], [-1, 1], [-1, -1]];
  for (let r = 2; r <= 8; r++) {
    const ring = [];
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (Math.max(Math.abs(i), Math.abs(j)) === r) ring.push([i, j]);
    ring.sort((a, b) => Math.hypot(a[0] - 0.7, a[1] - 0.7) - Math.hypot(b[0] - 0.7, b[1] - 0.7));
    out.push(...ring);
  }
  return out;
})();
