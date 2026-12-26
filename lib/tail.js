// Incremental JSONL reader: each read() returns only the records appended since the last call.
import fs from 'node:fs';

const MAX_INITIAL_BYTES = 16 * 1024 * 1024; // huge transcripts: only parse the tail on first read

export class JsonlTail {
  constructor(file, { maxInitial = MAX_INITIAL_BYTES } = {}) {
    this.file = file;
    this.maxInitial = maxInitial;
    this.offset = 0;
    this.ino = null;
    this.rest = Buffer.alloc(0);
    this.mtime = 0;
  }

  read() {
    let st;
    try { st = fs.statSync(this.file); } catch { return { lines: [], offsets: [], reset: false, missing: true }; }
    this.mtime = st.mtimeMs;
    let reset = false;
    if (this.ino !== null && (st.ino !== this.ino || st.size < this.offset)) {
      this.offset = 0;
      this.rest = Buffer.alloc(0);
      reset = true;
    }
    this.ino = st.ino;
    if (st.size === this.offset) return { lines: [], offsets: [], reset };

    let start = this.offset;
    let skipFirst = false;
    if (start === 0 && st.size > this.maxInitial) {
      start = st.size - this.maxInitial;
      skipFirst = true;
    }
    const len = st.size - start;
    const buf = Buffer.allocUnsafe(len);
    let got = 0;
    const fd = fs.openSync(this.file, 'r');
    try {
      while (got < len) {
        const n = fs.readSync(fd, buf, got, len - got, start + got);
        if (!n) break;
        got += n;
      }
    } finally {
      fs.closeSync(fd);
    }
    this.offset = start + got;

    // Keep any trailing partial line as raw bytes so multi-byte UTF-8 never splits.
    const data = this.rest.length ? Buffer.concat([this.rest, buf.subarray(0, got)]) : buf.subarray(0, got);
    const nl = data.lastIndexOf(10);
    if (nl < 0) {
      this.rest = Buffer.from(data);
      return { lines: [], offsets: [], reset };
    }
    const restLen = this.rest.length; // the held partial line's length, before it is replaced below
    this.rest = Buffer.from(data.subarray(nl + 1));
    const text = data.subarray(0, nl).toString('utf8');
    const raw = text.split('\n');
    // (a huge transcript's start, not parsed: up to the end of the line the tail began in, for what needs it all)
    let skipped = 0;
    if (skipFirst) skipped = start + Buffer.byteLength(raw.shift(), 'utf8') + 1;
    // The absolute byte offset each parsed line starts at: where the data began (the held partial line's start, or
    // this read's start), so a caller can name a line without counting. (A line that isn't valid UTF-8 decodes with
    // replacement characters, so a byte offset past one can drift a little; that line never parses either.)
    let pos = skipped || start - restLen;
    const lines = [];
    const offsets = [];
    for (const l of raw) {
      const at = pos;
      pos += Buffer.byteLength(l, 'utf8') + 1;
      if (!l) continue;
      try { lines.push(JSON.parse(l)); offsets.push(at); } catch { /* torn or non-JSON line */ }
    }
    return { lines, offsets, reset, skipped };
  }
}
