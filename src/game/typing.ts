// Monkeytype-style typing session: you must fix mistakes (backspace) before a word counts.

export type KeyResult =
  | { type: "correct" }
  | { type: "incorrect" }
  | { type: "extra" }
  | { type: "backspace" }
  | { type: "spaceError" }
  | { type: "word"; perfect: boolean; len: number; index: number; finished: boolean }
  | { type: "none" };

export interface SecondStat { t: number; wpm: number; raw: number; errors: number }

export interface TypingResult {
  wpm: number;
  raw: number;
  acc: number;
  consistency: number;
  time: number;
  chars: { correct: number; incorrect: number; extra: number; missed: number };
  seconds: SecondStat[];
}

export class TypingSession {
  words: string[];
  wi = 0;
  typed = "";
  hadError: boolean[];
  wordErr = false;
  start = 0;
  end = 0;
  keys: { t: number; ok: boolean }[] = [];
  correct = 0;
  incorrect = 0;
  extra = 0;

  constructor(words: string[]) {
    this.words = words;
    this.hadError = words.map(() => false);
  }

  /** append more words (boss fights keep going until the boss falls) */
  extend(words: string[]) {
    this.words.push(...words);
    this.hadError.push(...words.map(() => false));
  }

  /** end the session early (the boss died mid-sentence) */
  stop() {
    if (!this.end) this.end = performance.now();
  }

  get remaining() {
    return this.words.length - this.wi;
  }

  get started() {
    return this.start > 0;
  }
  get done() {
    return this.end > 0;
  }

  private log(ok: boolean) {
    const now = performance.now();
    if (!this.start) this.start = now;
    this.keys.push({ t: now, ok });
  }

  key(k: string, ctrl = false): KeyResult {
    if (this.done) return { type: "none" };
    const word = this.words[this.wi];
    if (k === "Backspace") {
      if (!this.typed) return { type: "none" };
      this.typed = ctrl ? "" : this.typed.slice(0, -1);
      return { type: "backspace" };
    }
    if (k === " ") {
      if (!this.typed) return { type: "none" }; // ignore leading spaces
      if (this.typed === word) {
        this.log(true);
        this.correct++;
        return this.completeWord();
      }
      this.log(false);
      this.incorrect++;
      this.markErr();
      return { type: "spaceError" };
    }
    if (k.length !== 1) return { type: "none" };
    const pos = this.typed.length;
    this.typed += k;
    if (pos >= word.length) {
      this.log(false);
      this.extra++;
      this.markErr();
      return { type: "extra" };
    }
    // a char is only "correct" if everything before it is correct too
    const ok = k === word[pos] && this.typed.slice(0, pos) === word.slice(0, pos);
    this.log(ok);
    if (!ok) {
      this.incorrect++;
      this.markErr();
      return { type: "incorrect" };
    }
    this.correct++;
    if (this.wi === this.words.length - 1 && this.typed === word) return this.completeWord();
    return { type: "correct" };
  }

  private markErr() {
    this.wordErr = true;
    this.hadError[this.wi] = true;
  }

  private completeWord(): KeyResult {
    const len = this.words[this.wi].length;
    const perfect = !this.wordErr;
    const index = this.wi;
    this.wi++;
    this.typed = "";
    this.wordErr = false;
    const finished = this.wi >= this.words.length;
    if (finished) this.end = performance.now();
    return { type: "word", perfect, len, index, finished };
  }

  result(): TypingResult {
    const end = this.end || performance.now();
    const ms = Math.max(1, end - this.start);
    const mins = ms / 60000;
    const textChars = this.words.join(" ").length;
    const typedChars = this.wi >= this.words.length ? textChars : this.words.slice(0, this.wi).join(" ").length + (this.wi ? 1 : 0) + this.typed.length;
    const wpm = typedChars / 5 / mins;
    const raw = this.keys.length / 5 / mins;
    const acc = this.keys.length ? (this.correct / this.keys.length) * 100 : 100;

    const secs = Math.max(1, Math.ceil(ms / 1000));
    const seconds: SecondStat[] = [];
    let cumOk = 0;
    for (let s = 1; s <= secs; s++) {
      const lo = this.start + (s - 1) * 1000, hi = Math.min(end, this.start + s * 1000);
      const inSec = this.keys.filter((k) => k.t >= lo && k.t < hi + (s === secs ? 1 : 0));
      cumOk += inSec.filter((k) => k.ok).length;
      const span = Math.max(0.25, (hi - lo) / 1000);
      seconds.push({
        t: s,
        wpm: cumOk / 5 / (Math.min(s * 1000, ms) / 60000),
        raw: inSec.length / 5 / (span / 60),
        errors: inSec.filter((k) => !k.ok).length,
      });
    }
    // consistency: monkeytype's kogasa(coefficient of variation of raw)
    const raws = seconds.map((s) => s.raw);
    const mean = raws.reduce((a, b) => a + b, 0) / raws.length;
    const sd = Math.sqrt(raws.reduce((a, b) => a + (b - mean) ** 2, 0) / raws.length);
    const cov = mean ? sd / mean : 0;
    const consistency = 100 * (1 - Math.tanh(cov + cov ** 3 / 3 + cov ** 5 / 5));

    return {
      wpm, raw, acc, consistency, time: ms / 1000,
      chars: { correct: this.correct, incorrect: this.incorrect, extra: this.extra, missed: 0 },
      seconds,
    };
  }

  /** live wpm while typing */
  liveWpm() {
    if (!this.start) return 0;
    const mins = (performance.now() - this.start) / 60000;
    return mins > 0.02 ? this.words.slice(0, this.wi).join(" ").length / 5 / mins : 0;
  }
}
