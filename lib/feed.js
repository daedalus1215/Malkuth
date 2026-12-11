// Append-only ring of normalized events for one agent. Clients poll with ?after=<seq>.
import crypto from 'node:crypto';

export class Feed {
  constructor(max = 600) {
    this.max = max;
    this.events = [];
    this.seq = 0;
    // A fresh epoch tells clients to drop what they have (new session, rewritten file, server restart).
    this.epoch = crypto.randomBytes(4).toString('hex');
  }

  push(ev) {
    ev.seq = ++this.seq;
    this.events.push(ev);
    if (this.events.length > this.max * 1.25) this.events = this.events.slice(-this.max);
    return ev;
  }

  since(after = 0, limit = 400) {
    let i = this.events.length;
    while (i > 0 && this.events[i - 1].seq > after) i--;
    const out = this.events.slice(i);
    return out.length > limit ? out.slice(-limit) : out;
  }
}
