// A drag that started on a grip (or a header): follows the pointer, and ends exactly once, however it ends.
//
// Listening for pointerup on the grip alone isn't enough: if the grip loses its pointer capture first (it's hidden or
// re-laid-out mid-drag, the window loses focus, the pointer is lifted outside the window), the pointerup goes elsewhere
// and the drag never ends, leaving whatever it set (a body class forcing the resize cursor everywhere) stuck on.

/**
 * Track a drag of `el` by the pointer that went down in `e`: `move(ev)` on each pointermove, `end()` once, when the
 * button comes up anywhere, the pointer is cancelled, `el` loses its capture, or the window loses focus.
 * Returns a function that ends it early.
 */
export function trackDrag(el, e, { move, end }) {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    el.removeEventListener('pointermove', onMove);
    for (const [t, type] of ends) t.removeEventListener(type, finish);
    end?.();
  };
  const onMove = (ev) => {
    if (ev.pointerId !== e.pointerId) return;
    if (!(ev.buttons & 1)) return finish(); // the button came up somewhere we didn't hear about
    move?.(ev);
  };
  const ends = [[el, 'pointerup'], [el, 'pointercancel'], [el, 'lostpointercapture'], [window, 'pointerup'], [window, 'pointercancel'], [window, 'blur']];
  el.addEventListener('pointermove', onMove);
  for (const [t, type] of ends) t.addEventListener(type, finish);
  return finish;
}
