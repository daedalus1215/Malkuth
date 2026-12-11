// ANSI (SGR) → HTML, for mirroring a tmux pane. Handles 16/256/truecolor, bold, dim, italic, underline, inverse.

const BASE = [
  '#1b1e28', '#ff6b7a', '#7ee2a0', '#f4d36b', '#7aa2ff', '#c792ea', '#5ad1e6', '#c8ccd8',
  '#5b6275', '#ff8a96', '#a3f0c0', '#ffe08a', '#a3bfff', '#ddb3ff', '#8fe6f5', '#ffffff',
];
const DEFAULT_FG = '#d6dae5';
const DEFAULT_BG = '#0b0e16';

function c256(n) {
  if (n < 16) return BASE[n];
  if (n < 232) {
    const i = n - 16;
    const v = (x) => (x ? x * 40 + 55 : 0);
    return `rgb(${v(Math.floor(i / 36))},${v(Math.floor(i / 6) % 6)},${v(i % 6)})`;
  }
  const l = (n - 232) * 10 + 8;
  return `rgb(${l},${l},${l})`;
}

function apply(st, params) {
  const p = params === '' ? [0] : params.split(';').map((x) => Number(x) || 0);
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === 0) for (const k of Object.keys(st)) delete st[k];
    else if (c === 1) st.bold = true;
    else if (c === 2) st.dim = true;
    else if (c === 3) st.italic = true;
    else if (c === 4) st.ul = true;
    else if (c === 7) st.inv = true;
    else if (c === 9) st.strike = true;
    else if (c === 22) { delete st.bold; delete st.dim; }
    else if (c === 23) delete st.italic;
    else if (c === 24) delete st.ul;
    else if (c === 27) delete st.inv;
    else if (c === 29) delete st.strike;
    else if (c >= 30 && c <= 37) st.fg = BASE[c - 30];
    else if (c >= 90 && c <= 97) st.fg = BASE[c - 82];
    else if (c === 39) delete st.fg;
    else if (c >= 40 && c <= 47) st.bg = BASE[c - 40];
    else if (c >= 100 && c <= 107) st.bg = BASE[c - 92];
    else if (c === 49) delete st.bg;
    else if (c === 38 || c === 48) {
      const key = c === 38 ? 'fg' : 'bg';
      if (p[i + 1] === 5) { st[key] = c256(p[i + 2] || 0); i += 2; }
      else if (p[i + 1] === 2) { st[key] = `rgb(${p[i + 2] || 0},${p[i + 3] || 0},${p[i + 4] || 0})`; i += 4; }
    }
  }
}

function css(st) {
  let fg = st.fg;
  let bg = st.bg;
  if (st.inv) { [fg, bg] = [bg || DEFAULT_BG, fg || DEFAULT_FG]; }
  const out = [];
  if (fg) out.push(`color:${fg}`);
  if (bg) out.push(`background:${bg}`);
  if (st.bold) out.push('font-weight:700');
  if (st.dim) out.push('opacity:.6');
  if (st.italic) out.push('font-style:italic');
  if (st.ul || st.strike) out.push(`text-decoration:${[st.ul && 'underline', st.strike && 'line-through'].filter(Boolean).join(' ')}`);
  return out.join(';');
}

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const SEQ = /\x1b\[([0-9;]*)m|\x1b\[[0-9;:?<=>]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b[()][0-9A-Za-z]|\x1b[@-_]/g;

export function ansiToHtml(src) {
  const st = {};
  let out = '';
  let last = 0;
  const flush = (text) => {
    if (!text) return;
    const style = css(st);
    out += style ? `<span style="${style}">${esc(text)}</span>` : esc(text);
  };
  SEQ.lastIndex = 0;
  let m;
  while ((m = SEQ.exec(src))) {
    flush(src.slice(last, m.index));
    last = SEQ.lastIndex;
    if (m[1] !== undefined) apply(st, m[1]);
  }
  flush(src.slice(last));
  return out;
}
