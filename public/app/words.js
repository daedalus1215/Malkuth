// What the app says of the town in the theme's own words (a Town-flow sheet's: townflow/words.js), or as it always
// has for a theme that doesn't say: the tickets' name and icon (as text, or as the page shows it), and the short
// labels on the counts at the top, and what a lot's hall is called.
import { getTheme } from '../world.js';
import { esc } from '../panel.js';

const SHORT = { working: 'working', needs: 'need you', idle: 'idle', error: 'error' };
/** The tickets' icon, as text (a toast's). */
const ticketIcon = () => getTheme()?.copy?.ticketIcon || '🎟';
/** The tickets' icon as the page shows it (HTML): the theme's own drawing of it, else its icon. */
const ticketMark = () => getTheme()?.copy?.ticketMark || esc(ticketIcon());
/** What the tickets are called. */
const ticketWord = () => getTheme()?.copy?.ticketName || 'tickets';
/** A count's short label (working, needs, idle, error). */
const shortLabel = (k) => getTheme()?.copy?.short?.[k] || SHORT[k];
/** What a lot's hall is called on its card ("Move hall"): the theme's word for it (lot: its info), else hall. */
const hallWord = (lot) => getTheme()?.hallWord?.(lot) || 'hall';

export { ticketIcon, ticketMark, ticketWord, shortLabel, hallWord };
