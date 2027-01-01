// The golden pages' fonts, pinned (#210): every font the page would ask the system for (the CSS's --sans and --mono,
// form controls and code's defaults, every canvas font, the text in SVG pictures) drawn from fonts of our own instead,
// so an OS update that changes the system's fonts or emoji doesn't move a pixel. They're Noto's (and JetBrains Mono),
// cut down to the characters the golden runs draw (fonts/chars.txt; fonts/build.sh makes them), and handed to the page
// as data, so nothing's fetched. A run that draws a character they don't cover fails, naming it (golden.mjs).
//
// The look differs from the app's on a Mac (Noto Sans, not San Francisco; Noto's emoji, not Apple's): the shots are
// for catching changes, and they catch them the same on any machine with the same Chromium.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fonts');

// family -> its file, and the weights it answers for (all of them: none is ever made bold by the browser)
const FACES = [
  ['Golden Sans', 'sans'],
  ['Golden Emoji', 'emoji'],
  ['Golden Symbols', 'symbols'],
  ['Golden Symbols 2', 'symbols2'],
  ['Golden Math', 'math'],
  ['Golden Mono', 'mono'],
];
const REST = '"Golden Emoji", "Golden Symbols", "Golden Symbols 2", "Golden Math"'; // (what neither text face has)
export const SANS = `"Golden Sans", ${REST}`;
export const MONO = `"Golden Mono", ${REST}`;
export const EMOJI = `"Golden Emoji", "Golden Sans", "Golden Symbols", "Golden Symbols 2", "Golden Math"`;

/** The characters the pinned fonts cover (fonts/chars.txt's). */
export function covered() {
  return new Set(fs.readFileSync(path.join(DIR, 'chars.txt'), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')[1]));
}

/** The page script: the fonts added, the CSS's and every canvas's fonts pointed at them. */
export function pinFonts() {
  const data = Object.fromEntries(FACES.map(([, file]) => [file, fs.readFileSync(path.join(DIR, `${file}.woff2`)).toString('base64')]));
  return `(() => {
  const DATA = ${JSON.stringify(data)};
  const FACES = ${JSON.stringify(FACES)};
  const SANS = ${JSON.stringify(SANS)}, MONO = ${JSON.stringify(MONO)}, EMOJI = ${JSON.stringify(EMOJI)};
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
  for (const [family, file] of FACES) {
    const face = new FontFace(family, bytes(DATA[file]), { weight: '100 900' });
    document.fonts.add(face);
    face.load().catch((e) => console.error('golden font', family, e));
  }
  // ---------- the CSS: its two stacks, and the browser's own defaults (form controls, code) ----------
  const css = ':root { --sans: ' + SANS + ' !important; --mono: ' + MONO + ' !important; }'
    + ' :where(html, button, input, select, textarea, optgroup, option) { font-family: var(--sans); }'
    + ' :where(pre, code, kbd, samp, tt) { font-family: var(--mono); }'
    + ' :where(svg text, svg tspan) { font-family: var(--sans); }'; // (an inline SVG's font-family attribute: Western's coin's serif $)
  const put = () => { const s = document.createElement('style'); s.dataset.golden = 'fonts'; s.textContent = css; (document.head || document.documentElement).appendChild(s); };
  if (document.head) put(); else document.addEventListener('DOMContentLoaded', put, { once: true });
  // ---------- every canvas's font: its families, whatever they were, swapped for the pinned stack ----------
  const stackFor = (families) => (/mono/i.test(families) ? MONO : /^\\s*["']?[^,]*emoji/i.test(families) ? EMOJI : SANS);
  const pin = (font) => {
    const m = /^(.*?\\d*\\.?\\d+(?:px|pt|em|rem)(?:\\s*\\/\\s*[^\\s]+)?)\\s+(.+)$/.exec(String(font));
    return m ? m[1] + ' ' + stackFor(m[2]) : font;
  };
  for (const C of [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) {
    const d = Object.getOwnPropertyDescriptor(C.prototype, 'font');
    Object.defineProperty(C.prototype, 'font', { get() { return d.get.call(this); }, set(v) { d.set.call(this, pin(v)); }, configurable: true });
  }
  // ---------- the text in an SVG picture given as data: it can't see the page's fonts, so they go in with it ----------
  const faceCss = FACES.filter(([, f]) => f !== 'mono').map(([family, file]) => '@font-face{font-family:"' + family + '";font-weight:100 900;src:url(data:font/woff2;base64,' + DATA[file] + ')}').join('');
  const svgPinned = (uri) => {
    const i = uri.indexOf(',');
    const head = uri.slice(0, i), b64 = head.includes(';base64');
    let xml;
    try { xml = b64 ? decodeURIComponent(escape(atob(uri.slice(i + 1)))) : decodeURIComponent(uri.slice(i + 1)); } catch { return uri; }
    if (!/<text[\\s>]/.test(xml)) return uri;
    xml = xml.replace(/font-family\\s*=\\s*("[^"]*"|'[^']*')/g, (_, q) => 'font-family="' + (/emoji/i.test(q) ? EMOJI : SANS).replace(/"/g, "'") + '"')
      .replace(/(<svg\\b[^>]*>)/, '$1<style>' + faceCss + ' text{font-family:' + SANS.replace(/"/g, "'") + '}</style>');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
  };
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    get() { return srcDesc.get.call(this); },
    set(v) { srcDesc.set.call(this, typeof v === 'string' && v.startsWith('data:image/svg+xml') ? svgPinned(v) : v); },
    configurable: true,
  });
})();`;
}
