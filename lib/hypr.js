// Hyprland dispatches. Hyprland configured in Lua (0.57+) only accepts Lua here, e.g.
// `hl.dsp.focus({ window = "address:0x…" })`, and refuses the classic `focuswindow address:0x…` (exit 7). Older or
// hyprlang-configured ones only know the classic form. Try Lua first, then the classic form, as Omarchy does.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const OPTS = { timeout: 2500 };

async function dispatch(lua, classic) {
  try {
    const { stdout } = await run('hyprctl', ['dispatch', lua], OPTS);
    if (!/^\s*(error|invalid)/i.test(stdout)) return;
  } catch { /* not a Lua Hyprland */ }
  await run('hyprctl', ['dispatch', ...classic], OPTS);
}

const window = (address) => {
  if (!/^0x[0-9a-f]+$/i.test(String(address))) throw new Error('Bad window address');
  return `address:${address}`;
};

export const focusWindow = (address) => dispatch(`hl.dsp.focus({ window = "${window(address)}" })`, ['focuswindow', window(address)]);
export const closeWindow = (address) => dispatch(`hl.dsp.window.close({ window = "${window(address)}" })`, ['closewindow', window(address)]);
