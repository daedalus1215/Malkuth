// What you've said to an agent, for the message box's ↑ and ↓, as a shell's history: ↑ steps back a prompt, ↓
// forward again, and ↓ past the newest brings back what you'd been typing before you went looking.

export class PromptHistory {
  constructor(max = 200) {
    this.max = max;
    this.list = []; // oldest first
    this.done();
  }

  /** Not looking back any more (sent, or typed over what came back): the next ↑ starts from the newest again. */
  done() {
    this.at = -1; // index into list of the prompt in the box; -1: what's in the box is your own
    this.draft = '';
  }

  /** Is this, as it stands, a prompt ↑ or ↓ brought back (not one typed over since)? */
  showing(text) {
    return this.at !== -1 && this.list[this.at] === text;
  }

  clear() {
    this.list = [];
    this.done();
  }

  /**
   * PROTOTYPE (ticket #50): a prompt picked from the popover. It is in the box as if it were the newest one said,
   * and what it replaced is the draft ↓ past it brings back. (A said prompt, so ↑ steps back from it too.)
   */
  picked(text, replaced) {
    this.add(text);
    this.at = this.list.length - 1;
    this.draft = String(replaced ?? '');
  }

  /** A prompt said: the newest now. Said again, it moves up to newest rather than coming back twice. */
  add(text) {
    const s = String(text ?? '').trim();
    if (!s) return;
    const i = this.list.indexOf(s);
    if (i >= 0) {
      if (i === this.list.length - 1) return; // already the newest
      this.list.splice(i, 1);
      if (this.at > i) this.at--;
      else if (this.at === i) this.done(); // the one in the box moved: it's yours now
    }
    this.list.push(s);
    if (this.list.length > this.max) {
      this.list.shift();
      if (this.at > 0) this.at--;
      else if (this.at === 0) this.done();
    }
  }

  /** ↑: the prompt before the one in the box (the newest, from what you're typing, which is kept); null: none older. */
  back(current) {
    if (!this.list.length || this.at === 0) return null;
    if (this.at === -1) {
      this.draft = String(current ?? '');
      this.at = this.list.length;
    }
    return this.list[--this.at];
  }

  /** ↓: the prompt after the one in the box, or past the newest what you'd been typing; null: not looking back. */
  forward() {
    if (this.at === -1) return null;
    if (++this.at < this.list.length) return this.list[this.at];
    const draft = this.draft;
    this.done();
    return draft;
  }
}
