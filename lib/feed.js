// Append-only event log for one agent. Clients follow it forward with ?after=<seq>
// and back with ?before=<seq> (the one depth path — §3). The live push/transport window
// is the tail; older retained events remain pageable until they fall off the cap.
import crypto from 'node:crypto';

export class Feed {
  constructor(max = 4000) {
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

  // Events older than `beforeSeq`, newest-first window of `limit`, returned in seq order.
  // `beforeSeq` <= 0 means "before the very start" (nothing).
  before(beforeSeq = 0, limit = 200) {
    const b = Number(beforeSeq) || 0;
    if (b <= 0) return [];
    let end = 0;
    while (end < this.events.length && this.events[end].seq < b) end++;
    const start = Math.max(0, end - Math.max(1, limit));
    return this.events.slice(start, end);
  }

  // Oldest seq still retained in the ring (or seq+1 when empty).
  oldestSeq() {
    return this.events.length ? this.events[0].seq : this.seq + 1;
  }

  // True when `after` is older than the retained ring window (events were missed).
  gap(after = 0) {
    const a = Number(after) || 0;
    if (a <= 0) return false;
    return a < this.oldestSeq() - 1;
  }

  // True when there are retained events older than `seq`.
  hasBefore(seq = 0) {
    const s = Number(seq) || 0;
    if (!this.events.length) return false;
    return this.events[0].seq < s;
  }
}
