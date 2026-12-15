// PROTOTYPE, throwaway: the building drag (wayfinder map #42, ticket #51). On with ?variant=A|B|C.
// Plan: three variants of press-and-hold-to-drag on the real map, switchable via ?variant=, the bar at the foot.
//   A  Lift in place: hold 350 ms; the building rises where it stands with a shadow; its footprint follows the pointer.
//   B  Carry: hold 500 ms with a ring filling under the pointer; the building itself follows the pointer, a dashed
//      footprint left where it stood.
//   C  Grab at once: no hold; press on a building and move 6 px and it's carried (as B). Box select only from ground.
// Every drop that would group two chats is a stub (a toast); a drop on free ground really moves the building on
// the scratch server's town, as the panel's Move does. Esc drops it back.

const VARIANTS = {
  A: { name: 'Lift in place', hold: 350, carry: false, cue: false },
  B: { name: 'Carry', hold: 500, carry: true, cue: true },
  C: { name: 'Grab at once', hold: 0, carry: true, cue: false },
};
const key = () => (new URLSearchParams(location.search).get('variant') || 'A').toUpperCase();
/** Whether the prototype is on at all. */
const on = () => new URLSearchParams(location.search).has('variant');
/** The variant's settings. */
const variant = () => VARIANTS[key()] || VARIANTS.A;
const RAISE = 16; // px a lifted building rises (A), or floats while carried (B, C)

/** The bar at the foot: which variant, and the arrows to the others. */
function mountBar() {
  if (!on() || document.querySelector('#proto-bar')) return;
  const style = document.createElement('style');
  style.textContent = `
#proto-bar { position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 9; display: flex; align-items: center; gap: 10px;
  background: #ffd34d; color: #1a1a1a; border-radius: 999px; padding: 6px 12px; font: 600 12px/1 system-ui, sans-serif; box-shadow: 0 6px 18px rgba(0,0,0,.4); }
#proto-bar button { font: inherit; background: #1a1a1a; color: #ffd34d; border: 0; border-radius: 999px; width: 24px; height: 24px; cursor: pointer; }
#proto-bar small { font-weight: 400; opacity: .8; }`;
  document.head.appendChild(style);
  const bar = document.createElement('div');
  bar.id = 'proto-bar';
  const k = key();
  const v = variant();
  const how = v.hold ? `hold ${v.hold} ms on a building` : 'press a building and move';
  bar.innerHTML = `<button id="pb-prev" title="previous variant (Alt+←)">‹</button><span>${k} (${v.name})</span><small>${how} · drop on ground to move, on a building to group · Esc drops it back · Alt+← / Alt+→ switch</small><button id="pb-next" title="next variant (Alt+→)">›</button>`;
  document.body.appendChild(bar);
  const keys = Object.keys(VARIANTS);
  const go = (d) => { const i = (keys.indexOf(key()) + d + keys.length) % keys.length; const u = new URL(location.href); u.searchParams.set('variant', keys[i]); location.href = u; };
  bar.querySelector('#pb-prev').onclick = () => go(-1);
  bar.querySelector('#pb-next').onclick = () => go(1);
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(1); }
  });
}

export { on, variant, RAISE, mountBar };
