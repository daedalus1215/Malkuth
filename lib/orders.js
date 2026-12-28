// Queued orders: prompts waiting to be sent to an agent, one at a time, each when it has finished the last.
// Kept by session key (so a queue follows the conversation, not the process) in orders.json beside memory.json.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { STATE_FILE } from './state.js';

const FILE = path.join(path.dirname(STATE_FILE), 'orders.json');
export const ORDER_MAX = 20000;
const QUEUE_MAX = 50;
export const SETTLE_MS = 3000; // idle this long before the next order goes, so a turn that's just ending can end
const RETRY_MS = 10000; // after sending, wait this long for the agent to pick it up before trying again

export class Orders {
  constructor(file = FILE) {
    this.file = file;
    this.queues = new Map(); // key -> [{ id, text, at }]
    this.sentAt = new Map(); // key -> when the last order went
    this.sending = new Set(); // ids of orders on their way into a terminal right now
    try {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [k, q] of Object.entries(j.queues || {})) if (Array.isArray(q) && q.length) this.queues.set(k, q);
    } catch { /* none yet */ }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ queues: Object.fromEntries(this.queues) }, null, 1));
      fs.renameSync(tmp, this.file);
    } catch { /* read-only state dir: keep them in memory */ }
  }

  list(key) {
    return key ? this.queues.get(key) || [] : [];
  }

  add(key, text) {
    const s = String(text ?? '');
    if (!s.trim()) throw new Error('Nothing to queue');
    if (s.length > ORDER_MAX) throw new Error('That order is too long (20k characters max)');
    const q = this.queues.get(key) || [];
    if (q.length >= QUEUE_MAX) throw new Error(`The queue is full (${QUEUE_MAX} orders)`);
    const order = { id: crypto.randomBytes(4).toString('hex'), text: s, at: Date.now() };
    q.push(order);
    this.queues.set(key, q);
    this.save();
    return order;
  }

  remove(key, id) {
    const q = this.queues.get(key);
    if (!q) return false;
    const i = q.findIndex((o) => o.id === id);
    if (i < 0) return false;
    q.splice(i, 1);
    if (!q.length) this.queues.delete(key);
    this.save();
    return true;
  }

  /** Moves an order up (-1) or down (+1). */
  move(key, id, by) {
    const q = this.queues.get(key);
    const i = q ? q.findIndex((o) => o.id === id) : -1;
    const j = i + Math.sign(by);
    if (i < 0 || j < 0 || j >= q.length) return false;
    [q[i], q[j]] = [q[j], q[i]];
    this.save();
    return true;
  }

  clear(key) {
    if (!this.queues.delete(key)) return false;
    this.save();
    return true;
  }

  /**
   * Whether the agent can take its next order now, and if not, why not (shown under the queue). An agent that ended
   * by asking you something, or on an error, waits for you: its next order might not make sense any more.
   * `nowBlocked` is the reason when even a manual "now" would be refused (§7.3), else null.
   */
  readiness(a, now = Date.now()) {
    if (!this.list(a.key).length) return null;
    // nowBlocked (§7.3): a Form, permission or screen Menu is up, so a "send now"
    // would be refused — say so honestly instead of promising it. Null otherwise:
    // "now" stays the override it always was (busy, settling, errored).
    const blocked = (why) => ({ ready: false, why, nowBlocked: why });
    if (!a.control) return { ready: false, nowBlocked: null, why: 'Not in tmux, so orders can only be sent to agents started in tmux' };
    if (a.form) return blocked('Paused: answer its question first');
    if (a.permission) return blocked('Paused: allow or reject its permission first');
    if (a.menu) return blocked('Paused: answer its menu first');
    if (a.state === 'blocked') return blocked('Waiting: it needs your answer first');
    if (a.state === 'error') return { ready: false, nowBlocked: null, why: 'Paused: it stopped on an error' };
    if (a.question) return { ready: false, nowBlocked: null, why: 'Paused: it asked you something. Answer it, or send the next order now' };
    if (a.state !== 'idle' || a.pending) return { ready: false, nowBlocked: null, why: 'Next order goes when it finishes this one' };
    if (now - (a.stateSince || 0) < SETTLE_MS) return { ready: false, nowBlocked: null, why: 'Sending shortly…' };
    if (now - (this.sentAt.get(a.key) || 0) < RETRY_MS) return { ready: false, nowBlocked: null, why: 'Sent; waiting for it to start' };
    if (this.sending.has(this.list(a.key)[0].id)) return { ready: false, nowBlocked: null, why: 'Sending…' };
    return { ready: true, nowBlocked: null, why: 'Sending…' };
  }

  /** The same agent in a new session (Claude's /clear): its queue goes with it. */
  follow(fromKey, toKey) {
    const q = this.queues.get(fromKey);
    if (!q?.length || !toKey || fromKey === toKey) return false;
    this.queues.set(toKey, [...(this.queues.get(toKey) || []), ...q]);
    this.queues.delete(fromKey);
    this.save();
    return true;
  }

  /**
   * Marks an order as on its way, so the queue and a "now" click can't both send it (or one click send it twice).
   * False if it's already going. Let it go with release() once it has been sent, or failed to.
   */
  claim(id) {
    if (this.sending.has(id)) return false;
    this.sending.add(id);
    return true;
  }

  release(id) {
    this.sending.delete(id);
  }

  /** Takes a sent order off the queue (call once it's in the terminal), wherever it has been moved to meanwhile. */
  shift(key, id) {
    if (this.remove(key, id)) this.sentAt.set(key, Date.now());
  }
}
