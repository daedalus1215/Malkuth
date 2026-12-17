// The Library: your saved prompts, kept in prompts.json beside memory.json and orders.json, on the hub only (an
// outpost's chats read and save through the hub, as the prompt history does). Never in a project's repo, never synced.
// A saved prompt: { id, name, text, project (a lot's folder, or null), origin, at, usedAt }.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { STATE_FILE } from './state.js';

const FILE = path.join(path.dirname(STATE_FILE), 'prompts.json');
export const TEXT_MAX = 20000; // as an order's
export const NAME_MAX = 80;
export const ORIGINS = ['typed', 'history', 'file', 'granola', 'issue'];

const firstWords = (text, n = 6) => text.split(/\s+/).filter(Boolean).slice(0, n).join(' ');
const cleanName = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
const same = (a, b) => a.trim() === b.trim();

export class Prompts {
  constructor(file = FILE) {
    this.file = file;
    this.prompts = [];
    try {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      this.prompts = (j.prompts || []).filter((p) => p && typeof p.id === 'string' && typeof p.text === 'string')
        .map((p) => ({
          id: p.id, name: cleanName(p.name) || firstWords(p.text), text: p.text, project: p.project || null,
          origin: ORIGINS.includes(p.origin) ? p.origin : 'typed', at: p.at || 0, usedAt: p.usedAt || 0,
        }));
    } catch { /* none yet, or unreadable: an empty Library */ }
  }

  save() {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ prompts: this.prompts }, null, 1));
      fs.renameSync(tmp, this.file);
    } catch { /* read-only state dir: keep them in memory */ }
  }

  list() {
    return this.prompts;
  }

  byId(id) {
    return this.prompts.find((p) => p.id === id) || null;
  }

  checkText(text, but = null) {
    const s = String(text ?? '');
    if (!s.trim()) throw new Error('Nothing to save');
    if (s.length > TEXT_MAX) throw new Error('That prompt is too long (20k characters max)');
    const twin = this.prompts.find((p) => p.id !== but && same(p.text, s));
    if (twin) throw new Error(`Already saved as ${twin.name}`);
    return s;
  }

  add({ name, text, project = null, origin = 'typed' } = {}, now = Date.now()) {
    const s = this.checkText(text);
    const p = {
      id: crypto.randomBytes(4).toString('hex'), name: cleanName(name) || firstWords(s), text: s,
      project: project ? String(project) : null, origin: ORIGINS.includes(origin) ? origin : 'typed', at: now, usedAt: 0,
    };
    this.prompts.push(p);
    this.save();
    return p;
  }

  /** Changes its name, text or project (only what's given). */
  edit(id, { name, text, project } = {}) {
    const p = this.byId(id);
    if (!p) throw new Error('That saved prompt is gone');
    if (name !== undefined) {
      const n = cleanName(name);
      if (!n) throw new Error('A saved prompt needs a name');
      p.name = n;
    }
    if (text !== undefined) p.text = this.checkText(text, id);
    if (project !== undefined) p.project = project ? String(project) : null;
    this.save();
    return p;
  }

  /** Takes it out; what went, for an Undo, or null. */
  remove(id) {
    const i = this.prompts.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const [gone] = this.prompts.splice(i, 1);
    this.save();
    return gone;
  }

  /** Puts a deleted one back as it was (Undo). */
  restore(p) {
    if (!p || typeof p.id !== 'string' || this.byId(p.id)) throw new Error('Already saved');
    this.checkText(p.text);
    this.prompts.push({ ...p, name: cleanName(p.name) || firstWords(p.text), project: p.project || null, origin: ORIGINS.includes(p.origin) ? p.origin : 'typed' });
    this.save();
    return this.byId(p.id);
  }

  /** Picked, queued or started a chat with: when it was last used, for the Saved tab's order. */
  use(id, now = Date.now()) {
    const p = this.byId(id);
    if (!p) return null;
    p.usedAt = now;
    this.save();
    return p;
  }
}
