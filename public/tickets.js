// The tickets you build with: one balance for the park and the city alike, as the same work earns both. A start,
// and then each prompt sent and each tool call an agent makes, counted by the server from the day you first built
// (lib/towns.js: park.opened, the park's first build or the city's); and what you've built takes tickets in as it
// stands, the longer the more; less the price of what stands now. Taking something down gives its price back and
// keeps what it took in, so the balance is only ever earned less what stands.
//
// Each theme that builds keeps a ledger of its own (what stands, and what's been taken down took in), and the
// balance is them all together: the park's rides spent from the same tickets as the city's shops.

const START_TICKETS = 100;
const PER_PROMPT = 5; // (tickets a prompt earns)
const PER_TOOL = 1; // (and each tool call an agent makes in answer: the work, not only the asking)
// What you've built takes tickets in as it stands: 1% of its price an hour when new, slowing as it ages (price ×
// ln(1 + age / TAKINGS_HOURS)), so it's taken its price back in about a week and twice that in four, and never stops.
// The slowing keeps a place that's paid for itself from running away with the tickets.
const TAKINGS_HOURS = 100;
const HOUR = 3600e3;

let EARNED = 0;
let WORK = { prompts: 0, tools: 0 }; // (what EARNED is from)
const count = (n) => (Number.isFinite(n) && n > 0 ? n : 0);
/**
 * The tickets earned so far, from the server's count of the work since you first built ({ prompts, tools }); a bare
 * number is prompts alone (a server from before tool calls counted).
 */
function setTickets(work) {
  WORK = typeof work === 'number' ? { prompts: count(work), tools: 0 } : { prompts: count(work?.prompts), tools: count(work?.tools) };
  EARNED = WORK.prompts * PER_PROMPT + WORK.tools * PER_TOOL;
}

/** How long something has stood, in hours, since it was put down (since: its time; none known, none). */
const ageOf = (since, now) => (Number.isFinite(since) ? Math.max(0, now - since) / HOUR : 0);
/** What something of price, put down at since, has taken in by now, in tickets (not yet whole). */
const takingsOf = (price, since, now) => price * Math.log1p(ageOf(since, now) / TAKINGS_HOURS);
/** What it takes in an hour, as it is now. */
const rateOf = (price, since, now) => price / (TAKINGS_HOURS + ageOf(since, now));

// each theme's that builds, by its name: () => { standing: [{ price, since }], kept (whole tickets taken in by what's
// been taken down) }
const LEDGERS = new Map();
/** Counts what a theme has built (fn: its ledger, as above) in the balance from now on. */
function ledger(name, fn) { LEDGERS.set(name, fn); }

/**
 * The tickets to spend at time now: { have, owed, earned (work and takings), work, takings, rate (takings an hour,
 * now), spent, start, prompts, tools, perPrompt, perTool }.
 */
function tickets(now = Date.now()) {
  let out = 0;
  let taken = 0;
  let rate = 0;
  for (const fn of LEDGERS.values()) {
    const { standing = [], kept = 0 } = fn() || {};
    for (const { price } of standing) out += price;
    for (const { price, since } of standing) { taken += takingsOf(price, since, now); rate += rateOf(price, since, now); }
    taken += kept;
  }
  const takings = Math.floor(taken);
  // (what stands can cost more than you've had: prices gone up, or the days the tickets count from lost; then you have
  // none, and owe the rest, which new work pays off before you can build again)
  const left = START_TICKETS + EARNED + takings - out;
  return { have: Math.max(0, left), owed: Math.max(0, -left), earned: EARNED + takings, work: EARNED, takings, rate, spent: out,
    start: START_TICKETS, ...WORK, perPrompt: PER_PROMPT, perTool: PER_TOOL };
}

export { START_TICKETS, PER_PROMPT, PER_TOOL, setTickets, takingsOf, rateOf, ledger, tickets };
