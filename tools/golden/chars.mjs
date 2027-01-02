// Which characters a golden page draws: every string handed to a canvas (fillText, strokeText, measureText, on a page
// or an offscreen canvas), the DOM's text (text nodes, form values, placeholders, titles' no: only what's painted),
// the CSS content of ::before and ::after, and the text inside SVG pictures given to an <img> as data. The pinned
// fonts (fonts.mjs) cover these and no more; a run that draws one they don't cover fails, naming it.

/** The page script: starts recording at once (window.__chars.seen: a Set of code points, as strings). */
export const recordChars = `(() => {
  const seen = new Set();
  const add = (s) => { if (s == null) return; for (const ch of String(s)) seen.add(ch); };
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) {
    for (const k of ['fillText', 'strokeText', 'measureText']) {
      const real = C.prototype[k];
      C.prototype[k] = function (text, ...a) { add(text); return real.call(this, text, ...a); };
    }
  }
  const svgText = (uri) => {
    try {
      const i = uri.indexOf(',');
      const head = uri.slice(0, i), body = uri.slice(i + 1);
      const xml = head.includes(';base64') ? decodeURIComponent(escape(atob(body))) : decodeURIComponent(body);
      const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
      for (const t of doc.querySelectorAll('text, tspan')) add(t.textContent);
    } catch {}
  };
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    get() { return srcDesc.get.call(this); },
    set(v) { if (typeof v === 'string' && v.startsWith('data:image/svg+xml')) svgText(v); srcDesc.set.call(this, v); },
    configurable: true,
  });
  /** What the page shows now, taken in: text nodes, form values, pseudo-elements' content. */
  function sweep() {
    const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) add(n.nodeValue);
    for (const el of document.querySelectorAll('*')) {
      if ('value' in el && typeof el.value === 'string' && el.tagName !== 'OPTION') add(el.value);
      if (el.placeholder) add(el.placeholder);
      for (const p of ['::before', '::after']) {
        const c = getComputedStyle(el, p).content;
        if (c && c !== 'none' && c !== 'normal') for (const m of c.matchAll(/"((?:[^"\\\\]|\\\\.)*)"/g)) add(m[1].replace(/\\\\(.)/g, '$1'));
      }
    }
    for (const img of document.images) { const s = img.getAttribute('src') || ''; if (s.startsWith('data:image/svg+xml')) svgText(s); }
  }
  window.__chars = { seen, sweep, list: () => { sweep(); return [...seen].filter((c) => c.codePointAt(0) > 0x20).sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join(''); } };
})();`;
