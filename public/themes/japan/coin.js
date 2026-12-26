// Japan's tickets as the page shows them (docs/specs/japan-theme.md §3; docs/grills/asia-meiji.md M56):
//   Edo & Sengoku: mon, a round bronze coin with a square hole through it (as the kan'ei tsūhō was).
//   Meiji: sen (decimal from 1871), a round copper coin with a beaded inner ring and a coiled dragon.
const COIN = '<svg class="coin" viewBox="0 0 16 16" width="1em" height="1em" role="img" aria-label="mon" style="vertical-align:-0.14em">'
  + '<path fill-rule="evenodd" fill="#b5873a" stroke="#6b4a1c" stroke-width="0.8" d="M8 1.2a6.8 6.8 0 1 0 0 13.6a6.8 6.8 0 1 0 0-13.6ZM6.3 6.3h3.4v3.4H6.3Z"/>'
  + '<circle cx="8" cy="8" r="5" fill="none" stroke="#e2bb6a" stroke-width="0.6"/>'
  + '<rect x="5.6" y="5.6" width="4.8" height="4.8" fill="none" stroke="#e2bb6a" stroke-width="0.6"/></svg>';

const SEN_COIN = '<svg class="coin" viewBox="0 0 16 16" width="1em" height="1em" role="img" aria-label="sen" style="vertical-align:-0.14em">'
  + '<circle cx="8" cy="8" r="6.8" fill="#b8633a" stroke="#6e3318" stroke-width="0.8"/>'
  + '<circle cx="8" cy="8" r="5.1" fill="none" stroke="#e69b6c" stroke-width="0.6" stroke-dasharray="1.1 0.8"/>'
  + '<path d="M5.6 10.2c-.8-1.5.1-3.4 1.9-3.7 1.3-.2 2.2.5 2.1 1.5-.1.9-1.1 1.3-1.9 1-.7-.2-.9-.9-.4-1.4M9.6 5.3l1.1-.5-.3 1.2M6.1 10.8l1.4.4" fill="none" stroke="#f2b88c" stroke-width="0.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export { COIN, SEN_COIN };
