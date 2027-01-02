/**
 * What Esc (and the console's Close) does to the chat the keys go to.
 * ap: that chat's panel, or none. main: the main panel. mainOpen: whether it's open.
 * 'unpin' lets a pinned chat go; 'close' shuts the panel and keeps the map pick-out;
 * 'deselect' lets the map pick-out go too.
 */
function escapeClose(ap, { main, mainOpen } = {}) {
  if (ap && ap !== main) return 'unpin';
  if (mainOpen) return 'close';
  return 'deselect';
}

export { escapeClose };
