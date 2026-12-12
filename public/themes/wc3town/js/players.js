// Warcraft Town's eight player colours (docs/specs/warcraft-town.md §3.2, §11.2), its own and shared by every race:
// an agent's model's colour on its building, and the castle's colour under the Castle colour setting.
import { hash } from '../../../draw.js';

/** The game's eight player colours, Warcraft Town's own, by name. */
export const PLAYER = Object.freeze({ red: '#e01f1f', blue: '#2a5cff', teal: '#1ce6b9', purple: '#8a2bd6', yellow: '#fffc01', orange: '#feba0e', green: '#20c000', pink: '#e55bb0' });
const PLAYERS = Object.keys(PLAYER);
/** The eight in the game's order (the sheet's bands: §11.2). */
export const BANDS = Object.values(PLAYER);

// A model's team colour: each Claude family keeps its own player colour, so the models you run side by side never
// share a shirt; any other model takes one of the other four by the hash of its name.
const FAMILY = [[/opus/i, BANDS[0]], [/sonnet/i, BANDS[1]], [/haiku/i, BANDS[2]], [/fable/i, BANDS[3]]];
const OTHER_BANDS = BANDS.slice(4);
/** An agent's model's player colour (m: the model's name): Opus red, Sonnet blue, Haiku teal, Fable purple; others yellow, orange, green or pink. */
export function modelBand(m) {
  for (const [re, c] of FAMILY) if (re.test(m)) return c;
  return OTHER_BANDS[hash(m) % OTHER_BANDS.length];
}

/**
 * The castle's colour under the Castle colour setting (§11.2): 'project', the project's key hashed into the eight
 * player colours; one of the eight by name, for all your towns; 'hue', City's free hue (its block's roof colour).
 */
export function castleColour(setting, key, hue) {
  if (PLAYER[setting]) return PLAYER[setting];
  if (setting === 'hue') return hue || PLAYER.blue;
  return PLAYER[PLAYERS[hash(`castle|${key || ''}`) % PLAYERS.length]];
}
