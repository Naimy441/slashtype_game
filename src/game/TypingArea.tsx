"use client";
import { useLayoutEffect, useRef, useState } from "react";
import type { TypingSession } from "./typing";

export default function TypingArea({ session, version, shake }: { session: TypingSession; version: number; shake: number }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [idle, setIdle] = useState(true);

  useLayoutEffect(() => {
    const inner = innerRef.current, caret = caretRef.current;
    if (!inner || !caret) return;
    const word = inner.querySelector<HTMLElement>(".word.active");
    if (!word) return;
    const lh = word.offsetHeight;
    const line = Math.round(word.offsetTop / lh);
    const newOffset = Math.max(0, line - 1) * lh;
    setOffset(newOffset);
    const letters = word.querySelectorAll<HTMLElement>(".l");
    const idx = session.typed.length;
    let left: number;
    if (idx < letters.length) left = word.offsetLeft + letters[idx].offsetLeft;
    else {
      const last = letters[letters.length - 1];
      left = word.offsetLeft + last.offsetLeft + last.offsetWidth;
    }
    caret.style.transform = `translate(${left}px, ${word.offsetTop - newOffset + lh * 0.14}px)`;
    caret.style.height = `${lh * 0.72}px`;
    setIdle(false);
    const t = setTimeout(() => setIdle(true), 900);
    return () => clearTimeout(t);
  }, [version, session]);

  return (
    <div className={`words-box ${shake ? "shake" : ""}`} key={shake} ref={boxRef}>
      <div className={`caret ${idle ? "blink" : ""}`} ref={caretRef} />
      <div className="words" ref={innerRef} style={{ transform: `translateY(${-offset}px)` }}>
        {session.words.map((w, i) => {
          if (i < session.wi) {
            return (
              <div key={i} className={`word typed ${session.hadError[i] ? "error" : ""}`}>
                {w.split("").map((c, j) => <span key={j} className="l correct">{c}</span>)}
              </div>
            );
          }
          if (i === session.wi) {
            const t = session.typed;
            let broken = false;
            return (
              <div key={i} className={`word active ${session.hadError[i] ? "error" : ""}`}>
                {w.split("").map((c, j) => {
                  let cls = "";
                  if (j < t.length) {
                    const ok = !broken && t[j] === c;
                    if (!ok) broken = true;
                    cls = ok ? "correct" : "incorrect";
                  }
                  return <span key={j} className={"l " + cls}>{c}</span>;
                })}
                {t.length > w.length && t.slice(w.length).split("").map((c, j) => <span key={"x" + j} className="l extra">{c}</span>)}
              </div>
            );
          }
          return (
            <div key={i} className="word">
              {w.split("").map((c, j) => <span key={j} className="l">{c}</span>)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

