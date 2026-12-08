// Hand-written 8-bit songs, tracker style. Every bar is 16 sixteenth-note steps.
//
// lead:   note names ("A4", "C#5", "Bb5"), "-" holds the previous note, "." is silence
// bass:   R = chord root, O = root an octave up, F = fifth, "-" hold, "." rest
// drums:  k kick, s snare, h hat, o open hat, x kick+hat, z snare+hat, c crash+kick, . nothing
// Each song is a 16-bar loop: verse (4 bars) twice, then an 8-bar chorus.

import type { BiomeId } from "./story";

export interface Song {
  bpm: number;
  swing?: number;
  verse: { chords: string[]; lead: string[]; bass: string; drums: string; fill: string };
  chorus: { chords: string[]; lead: string[]; bass: string; drums: string; fill: string };
  arpAlways?: boolean;
}

export const SONGS: Record<BiomeId | "title" | "boss", Song> = {
  // boss duel: D minor, 16th-note bass, four on the floor
  boss: {
    bpm: 168,
    arpAlways: true,
    verse: {
      chords: ["Dm", "Dm", "Bb", "C"],
      lead: [
        "D5 - D5 - F5 - D5 - A5 - G5 - F5 - E5 -",
        "D5 - D5 - F5 - A5 - D6 - C6 - A5 - - -",
        "Bb5 - A5 - F5 - D5 - F5 - Bb5 - A5 - F5 -",
        "C6 - - - A5 - G5 - E5 - G5 - A5 - C6 -",
      ],
      bass: "R R O R R R O R R R O R R O R O",
      drums: "x.hhz.hhx.xhz.hh",
      fill: "x.hhz.hhzzzzzzzz",
    },
    chorus: {
      chords: ["Bb", "C", "Dm", "Dm", "Bb", "C", "A", "A"],
      lead: [
        "F5 - - - G5 - A5 - Bb5 - - - A5 - G5 -",
        "G5 - - - A5 - C6 - E6 - - - D6 - C6 -",
        "D6 - - - - - A5 - F5 - A5 - D6 - E6 -",
        "F6 - - - E6 - D6 - C6 - A5 - D6 - - -",
        "F5 - - - G5 - A5 - Bb5 - - - D6 - F6 -",
        "E6 - - - D6 - C6 - G6 - - - F6 - E6 -",
        "C#6 - - - E6 - A6 - G6 - F6 - E6 - C#6 -",
        "A5 - - - - - - - A5 . A5 . C#6 . E6 .",
      ],
      bass: "R R O R R R O R R R O R R O R O",
      drums: "c.hhz.hhx.xhz.hz",
      fill: "x.zhz.zhzzzzzzzz",
    },
  },

  title: {
    bpm: 128,
    verse: {
      chords: ["C", "G", "Am", "F"],
      lead: [
        "C5 - - - G4 - C5 - E5 - - - G5 - - -",
        "D5 - - - B4 - D5 - G5 - - - F5 - E5 D5",
        "E5 - - - C5 - E5 - A5 - - - G5 - F5 E5",
        "F5 - - - E5 - D5 - C5 - - - D5 - - -",
      ],
      bass: "R - O - R - O - R - O - R - O -",
      drums: "x.h.z.h.x.xhz.h.",
      fill: "x.h.z.h.x.hhzzzz",
    },
    chorus: {
      chords: ["F", "G", "Em", "Am", "F", "G", "C", "C"],
      lead: [
        "A5 - - - G5 - F5 - C6 - - - A5 - - -",
        "B5 - - - A5 - G5 - D6 - - - B5 - - -",
        "G5 - - - E5 - G5 - B5 - - - C6 - B5 -",
        "A5 - - - - - E5 - A5 - - - C6 - - -",
        "A5 - - - G5 - F5 - C6 - - - A5 - - -",
        "B5 - - - C6 - D6 - G6 - - - F6 - - -",
        "E6 - - - D6 - C6 - G5 - - - E6 - - -",
        "C6 - - - - - - - - - - - . . . .",
      ],
      bass: "R R O R R R O R R R O R F F O F",
      drums: "c.hhz.hhx.xhz.hh",
      fill: "x.hhz.hhx.zzzzzz",
    },
  },

  forest: {
    bpm: 150,
    verse: {
      chords: ["Am", "F", "C", "G"],
      lead: [
        "A4 - - C5 E5 - A5 - G5 - E5 - C5 - D5 E5",
        "F5 - - E5 C5 - A4 - C5 - F5 - E5 - C5 -",
        "E5 - - D5 C5 - G4 - C5 - E5 - G5 - E5 -",
        "D5 - - - B4 - G4 - B4 - D5 - G5 - F5 E5",
      ],
      bass: "R - O - R - O - R - O - R R O -",
      drums: "x.h.z.h.x.x.z.h.",
      fill: "x.h.z.h.x.x.zzzz",
    },
    chorus: {
      chords: ["F", "G", "Em", "Am", "F", "G", "C", "E"],
      lead: [
        "A5 - - - G5 - F5 - G5 - - - A5 - C6 -",
        "B5 - - - A5 - G5 - D5 - - - G5 - B5 -",
        "G5 - - - E5 - B4 - E5 - G5 - B5 - G5 -",
        "A5 - - - - - E5 - A5 - - - . . E5 G5",
        "A5 - - - G5 - F5 - G5 - - - A5 - C6 -",
        "D6 - - - C6 - B5 - C6 - - - D6 - E6 -",
        "E6 - - - D6 C6 G5 - E5 - G5 - C6 - - -",
        "B5 - - - G#5 - - - E5 - G#5 - B5 - D6 -",
      ],
      bass: "R R O R R R O R R R O R F F O F",
      drums: "c.hhz.hhx.xhz.hh",
      fill: "x.hhz.hhx.zzszzz",
    },
  },

  volcano: {
    bpm: 168,
    verse: {
      chords: ["Em", "Em", "C", "D"],
      lead: [
        "E5 - - E5 - - G5 - - E5 - - B5 - A5 -",
        "G5 - F#5 - E5 - D5 - E5 - - - . . B4 -",
        "C5 - - E5 - - G5 - - C6 - - B5 - G5 -",
        "A5 - - - F#5 - D5 - F#5 - A5 - D6 - C6 B5",
      ],
      bass: "R . R R R . R R R . R R O . F .",
      drums: "x.hkz.hkx.hkz.hh",
      fill: "x.hkz.hkzzzzssss",
    },
    chorus: {
      chords: ["Em", "C", "G", "D", "Em", "C", "B", "B"],
      lead: [
        "B5 - - - - - E6 - - - D6 - B5 - - -",
        "C6 - - - B5 - G5 - - - E5 - G5 - - -",
        "D6 - - - B5 - G5 - - - B5 - D6 - G6 -",
        "F#6 - - - E6 - D6 - A5 - - - D6 - - -",
        "B5 - - - - - E6 - - - D6 - B5 - - -",
        "C6 - - - B5 - G5 - - - C6 - E6 - - -",
        "D#6 - - - B5 - F#5 - - - B5 - D#6 - - -",
        "F#6 - - - - - - - D#6 - B5 - F#5 - D#5 -",
      ],
      bass: "R R R R R R R R R R R R O O F F",
      drums: "ckxkzkxkxkxkzkxk",
      fill: "xkxkzkxkzzzzssss",
    },
  },

  sea: {
    bpm: 150,
    swing: 0.16,
    verse: {
      chords: ["Dm", "C", "Dm", "A"],
      lead: [
        "D5 - - F5 A5 - - F5 D5 - - - A4 - D5 -",
        "E5 - - G5 C6 - - G5 E5 - - - C5 - E5 -",
        "F5 - - E5 D5 - - C5 D5 - - F5 A5 - - -",
        "C#5 - - E5 A5 - - G5 E5 - C#5 - A4 - - -",
      ],
      bass: "R - . . F - . . R - . . F - O -",
      drums: "x.h.z.h.x.hxz.h.",
      fill: "x.h.z.h.x.hxzzzz",
    },
    chorus: {
      chords: ["F", "C", "Dm", "A", "F", "C", "Bb", "A"],
      lead: [
        "A5 - - - C6 - A5 - F5 - - - A5 - C6 -",
        "G5 - - - E5 - G5 - C6 - - - G5 - E5 -",
        "F5 - - - A5 - F5 - D5 - - - F5 - A5 -",
        "E5 - - - C#5 - E5 - A5 - - - - - . .",
        "A5 - - - C6 - A5 - F5 - - - A5 - C6 -",
        "E6 - - - D6 - C6 - G5 - - - C6 - E6 -",
        "D6 - - - Bb5 - F5 - D5 - F5 - Bb5 - D6 -",
        "C#6 - - - - - - - A5 - E5 - C#5 - E5 -",
      ],
      bass: "R - O - F - O - R - O - F - O -",
      drums: "c.hhz.hhx.hxz.hh",
      fill: "x.hhz.hhx.zzzzzz",
    },
  },

  ice: {
    bpm: 136,
    arpAlways: true,
    verse: {
      chords: ["Bm", "G", "D", "A"],
      lead: [
        "F#5 - - - - - D5 - - - B4 - - - C#5 D5",
        "E5 - - - D5 - B4 - - - G4 - - - A4 B4",
        "A4 - - - F#4 - A4 - D5 - - - F#5 - E5 D5",
        "C#5 - - - - - E5 - - - A5 - - - - -",
      ],
      bass: "R - - O R - O - R - - O R - O -",
      drums: "x.h.h.h.z.h.h.h.",
      fill: "x.h.h.h.z.h.zzzz",
    },
    chorus: {
      chords: ["G", "A", "Bm", "Bm", "G", "A", "F#", "F#"],
      lead: [
        "B5 - - - A5 - G5 - - - D5 - G5 - A5 -",
        "C#6 - - - B5 - A5 - - - E5 - A5 - B5 -",
        "D6 - - - C#6 - B5 - - - F#5 - B5 - C#6 -",
        "D6 - - - - - - - F#6 - - - E6 - D6 -",
        "B5 - - - A5 - G5 - - - D5 - G5 - A5 -",
        "C#6 - - - B5 - A5 - - - E5 - A5 - C#6 -",
        "A#5 - - - - - C#6 - - - F#6 - - - E6 -",
        "F#6 - - - - - - - - - - - . . . .",
      ],
      bass: "R R O R R R O R R R O R R R O R",
      drums: "c.hhz.hxx.hhz.hh",
      fill: "x.hhz.hxx.zzzzzz",
    },
  },

  crypt: {
    bpm: 126,
    verse: {
      chords: ["Dm", "Bb", "Gm", "A"],
      lead: [
        "D5 - A4 - D5 - F5 - E5 - D5 - C#5 - D5 -",
        "F5 - D5 - F5 - Bb5 - A5 - G5 - F5 - G5 -",
        "Bb5 - G5 - D5 - G5 - A5 - Bb5 - A5 - G5 -",
        "A5 - - - E5 - C#5 - E5 - A4 - C#5 - E5 -",
      ],
      bass: "R - - R O - R - R - - R O - R -",
      drums: "x.h.z.h.x.hxz.h.",
      fill: "x.h.z.h.x.hxzzzz",
    },
    chorus: {
      chords: ["Dm", "Gm", "A", "Dm", "Bb", "Gm", "A", "A"],
      lead: [
        "A5 - - - F5 - D5 - A5 - - - D6 - - -",
        "Bb5 - - - G5 - D5 - Bb5 - - - D6 - - -",
        "C#6 - - - A5 - E5 - C#6 - - - E6 - - -",
        "D6 - - - - - - - D6 C#6 D6 E6 F6 - E6 -",
        "D6 - - - Bb5 - F5 - D6 - - - F6 - - -",
        "D6 - - - Bb5 - G5 - Bb5 - - - D6 - - -",
        "C#6 - - - E6 - A5 - C#6 - E6 - G6 - - -",
        "A6 - - - - - - - G6 - E6 - C#6 - A5 -",
      ],
      bass: "R R O R R R O R R R O R F F O F",
      drums: "c.hhz.hhx.xhz.hh",
      fill: "x.hhz.hhzzzzssss",
    },
  },

  lair: {
    bpm: 176,
    verse: {
      chords: ["Dm", "Dm", "Bb", "C"],
      lead: [
        "D5 D5 - D5 - - F5 - - E5 - - D5 - C5 -",
        "D5 D5 - D5 - - A5 - - G5 - - F5 - E5 -",
        "F5 - - D5 - - Bb5 - - A5 - - F5 - D5 -",
        "E5 - - C5 - - G5 - - E5 C6 - Bb5 - G5 -",
      ],
      bass: "R . R R R . R R R . R R O . O .",
      drums: "xkxkzkxkxkxkzkxk",
      fill: "xkxkzkxkzzzzssss",
    },
    chorus: {
      chords: ["Dm", "Bb", "F", "C", "Dm", "Bb", "C", "A"],
      lead: [
        "A5 - - - - - D6 - - - F6 - E6 - D6 -",
        "F6 - - - - - D6 - - - Bb5 - A5 - Bb5 -",
        "C6 - - - - - A5 - - - F5 - A5 - C6 -",
        "E6 - - - - - G6 - - - E6 - C6 - G5 -",
        "A5 - - - - - D6 - - - F6 - E6 - D6 -",
        "F6 - - - - - G6 - - - F6 - D6 - Bb5 -",
        "C6 - - - E6 - G6 - - - E6 - C6 - E6 -",
        "C#6 - - - - - E6 - - - A6 - - - - -",
      ],
      bass: "R R R R R R R R R R R R O O F F",
      drums: "ckxkzkxkxkxkzkxk",
      fill: "xkxkzkxkzzzzzzzz",
    },
  },
};

// ------------------------------------------------------------------ compiling

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(n: string): number {
  const m = n.match(/^([A-G])(#|b)?(\d)$/);
  if (!m) throw new Error("bad note " + n);
  return (parseInt(m[3], 10) + 1) * 12 + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

export function chordTones(name: string): { root: number; tones: number[] } {
  const m = name.match(/^([A-G])(#|b)?(m)?$/);
  if (!m) throw new Error("bad chord " + name);
  const root = PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return { root: (root + 12) % 12, tones: m[3] ? [0, 3, 7] : [0, 4, 7] };
}

export interface NoteEv { step: number; midi: number; len: number }

export interface Compiled {
  bpm: number;
  swing: number;
  arpAlways: boolean;
  bars: number;
  chords: { root: number; tones: number[] }[]; // per bar
  chorus: boolean[]; // per bar
  lead: NoteEv[];
  bass: NoteEv[];
  drums: string; // one char per step
}

function laneEvents(tokens: string[], toMidi: (t: string, step: number) => number | null): NoteEv[] {
  const out: NoteEv[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "-" || t === ".") continue;
    const midi = toMidi(t, i);
    if (midi === null) continue;
    let len = 1;
    while (i + len < tokens.length && tokens[i + len] === "-") len++;
    out.push({ step: i, midi, len });
  }
  return out;
}

export function compile(song: Song): Compiled {
  const sections = [song.verse, song.verse, song.chorus];
  const chords: Compiled["chords"] = [];
  const chorus: boolean[] = [];
  const leadTok: string[] = [];
  const bassTok: string[] = [];
  let drums = "";
  for (const sec of sections) {
    const isChorus = sec === song.chorus;
    sec.chords.forEach((c, b) => {
      chords.push(chordTones(c));
      chorus.push(isChorus);
      const lt = sec.lead[b].split(/\s+/);
      if (lt.length !== 16) throw new Error(`lead bar has ${lt.length} steps: ${sec.lead[b]}`);
      leadTok.push(...lt);
      const bt = sec.bass.split(/\s+/);
      if (bt.length !== 16) throw new Error("bass bar must be 16 steps");
      bassTok.push(...bt);
      const d = b === sec.chords.length - 1 ? sec.fill : sec.drums;
      if (d.length !== 16) throw new Error("drum bar must be 16 steps: " + d);
      drums += d;
    });
  }
  const lead = laneEvents(leadTok, (t) => noteToMidi(t));
  const bass = laneEvents(bassTok, (t, step) => {
    const ch = chords[Math.floor(step / 16)];
    const r = 36 + ch.root; // C2..B2
    return t === "R" ? r : t === "O" ? r + 12 : t === "F" ? r + 7 : null;
  });
  return { bpm: song.bpm, swing: song.swing ?? 0, arpAlways: !!song.arpAlways, bars: chords.length, chords, chorus, lead, bass, drums };
}
