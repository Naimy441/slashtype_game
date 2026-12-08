// Pixel-art sprite definitions. Each sprite is a list of rows; each char maps to a palette color.
// '.' is transparent. Sprites face RIGHT by default.

export const PAL: Record<string, string> = {
  k: "#1a1c2c", // outline
  p: "#5d275d", // purple
  r: "#b13e53", // red
  o: "#ef7d57", // orange
  y: "#ffcd75", // yellow / skin
  l: "#a7f070", // lime
  g: "#38b764", // green
  t: "#257179", // teal
  n: "#29366f", // navy
  b: "#3b5dc9", // blue
  c: "#41a6f6", // sky
  a: "#73eff7", // aqua
  w: "#f4f4f4", // white
  s: "#94b0c2", // steel
  d: "#566c86", // dark steel
  e: "#333c57", // deep
  h: "#8b5a2b", // brown
  H: "#5a3a1e", // dark brown
  f: "#f2b38a", // skin
  Y: "#ffe96b", // gold
  R: "#ff3b3b", // bright red eye
};

export type SpriteDef = string[];

export const HERO_IDLE: SpriteDef = [
  "....rr......",
  "...rrkkkk...",
  "..r.kssssk..",
  "....kswwsk..",
  "....kskkkk..",
  "....ksfRfk..",
  ".....kkkk...",
  "...kkbbbbk..",
  "..kbbbYbbbk.",
  "..kfkbYbbkf.",
  "...kkbbbbk..",
  "...kHHHHHk..",
  "...knnknnk..",
  "...knk.knk..",
  "...kkk.kkk..",
];

export const HERO_RUN1: SpriteDef = [
  "....rr......",
  "...rrkkkk...",
  "..r.kssssk..",
  "....kswwsk..",
  "....kskkkk..",
  "....ksfRfk..",
  ".....kkkk...",
  "...kkbbbbk..",
  "..kbbbYbbbk.",
  "..kfkbYbbkf.",
  "...kkbbbbk..",
  "...kHHHHHk..",
  "..knnk.knnk.",
  ".kkk.....kk.",
  "............",
];

export const HERO_RUN2: SpriteDef = [
  "............",
  "....rr......",
  "...rrkkkk...",
  "..r.kssssk..",
  "....kswwsk..",
  "....kskkkk..",
  "....ksfRfk..",
  ".....kkkk...",
  "...kkbbbbk..",
  "..kbbbYbbbk.",
  "..kfkbYbbkf.",
  "...kHHHHHk..",
  "....knnnk...",
  "....kkkkk...",
  "............",
];

export const ENEMIES: Record<string, SpriteDef> = {
  goblin: [
    "............",
    "....kkkk....",
    "k..kggggk..k",
    "kgkggggggkgk",
    ".kgggRgRggk.",
    "..kgggggggk.",
    "...kgkwkgk..",
    "..khhhhhhk..",
    ".kgkhhhhkgk.",
    "..k.kHHk.k..",
    "....kgkgk...",
    "...kkk.kkk..",
  ],
  wolf: [
    "............",
    "..........k.",
    ".........kdk",
    "k.......kdddk",
    "dk.kkkkkdRdk",
    ".kddddddddwk",
    ".kddsssddkk.",
    "..kddddddk..",
    "..kdk..kdk..",
    "..kdk..kdk..",
    "..kk....kk..",
    "............",
  ],
  bat: [
    "............",
    "............",
    "k..........k",
    "pk...kk...kp",
    "ppk.kppk.kpp",
    "pppkpRpRkppp",
    "kpppppppppk.",
    ".kk.kpppk.kk",
    ".....kwk....",
    "............",
    "............",
    "............",
  ],
  imp: [
    "............",
    "..k......k..",
    "..ok....ko..",
    "...kkkkkk...",
    "..krrrrrrk..",
    "..krYrrYrk..",
    "..krrwwrrk..",
    "kk.krrrrk.kk",
    "okkrrrrrrkko",
    ".o.krrrrk.o.",
    "....kokok...",
    "....kk.kk...",
  ],
  slime: [
    "............",
    "............",
    "............",
    ".....kk.....",
    "....koYk....",
    "...koooYk...",
    "..koRoooRk..",
    ".koooooooYk.",
    ".kooookkooko",
    "kroooooooork",
    "krrrrrrrrrrk",
    ".kkkkkkkkkk.",
  ],
  golem: [
    "..kkkkkkkk....",
    ".keeeeeeeek...",
    ".keRReeRRek...",
    ".keeeooeeek...",
    "kkkeeeeeekkk..",
    "keekeoeeekeek.",
    "keeekeooekeeek",
    "keeekeeoekeeek",
    "kookeeeeekook.",
    ".kk.keeeek.kk.",
    "...keek.keek..",
    "...kook.kook..",
    "..kkkkk.kkkkk.",
    "..............",
  ],
  pirate: [
    "...kkkkkk...",
    "..kkkkkkkk..",
    ".kkkkwkkkkk.",
    "...kwwwwk...",
    "...kwkwkk...",
    "...kwwwwk...",
    "....kwkk....",
    "..krrrrrk...",
    ".kwkrrrkwk..",
    "..k.kHHk....",
    "....kwkwk...",
    "...kkk.kkk..",
  ],
  crab: [
    "............",
    "............",
    ".kk......kk.",
    "krrk....krrk",
    "krkk.kk.kkrk",
    ".kk.kwkwk.k.",
    "..krrrrrrk..",
    ".krrorrorrk.",
    "krrrrrrrrrrk",
    ".kkrkrrkrkk.",
    ".kr.k..k.rk.",
    "............",
  ],
  gull: [
    "............",
    "............",
    "............",
    "kk........kk",
    "wwk......kww",
    ".wwk.kk.kww.",
    "..wwkwwkww..",
    "...kwwkwwYY.",
    "....kwwwk...",
    ".....kk.....",
    "............",
    "............",
  ],
  yeti: [
    "....kkkkkk....",
    "...kwwwwwwk...",
    "..kwwsssswwk..",
    "..kwsckcksk...",
    "..kwssssssk...",
    ".kwwskwwkswk..",
    "kwwwwssssswwk.",
    "kwskwwwwwwkswk",
    "kwskwwwwwwkswk",
    ".kk.kwwwwk.kk.",
    "....kwwwwk....",
    "...kwwkkwwk...",
    "...kkkk.kkkk..",
    "..............",
  ],
  wraith: [
    "............",
    "....kkkk....",
    "...kaaaak...",
    "..kaackcak..",
    "..kaaaaaak..",
    "..kaaaaaak..",
    ".kaaacaaaak.",
    "kaackaaacaak",
    ".kcakaaakack",
    "..ka.kak.ak.",
    "...k..k..k..",
    "............",
  ],
  skeleton: [
    "............",
    "....kkkk....",
    "...kwwwwk...",
    "...kwkwkk...",
    "...kwwwwk...",
    "....kwkk....",
    "..kkwwwwkk..",
    ".kw.kwwk.wk.",
    ".k.kwwwwk.k.",
    "....kwkwk...",
    "....kwkwk...",
    "...kkk.kkk..",
  ],
  ghost: [
    "............",
    "....kkkk....",
    "...kwwwwk...",
    "..kwwwwwwk..",
    "..kwkwwkwk..",
    "..kwkwwkwk..",
    "..kwwwwwwk..",
    "..kwwkkwwk..",
    "..kwwwwwwk..",
    "..kwwwwwwk..",
    "..kwkwwkwk..",
    "..k.k..k.k..",
  ],
  orc: [
    "....kkkkkk....",
    "...kggggggk...",
    "..kgggggggk...",
    "..kgRggRggk...",
    "..kggggggggk..",
    "..kgwkkkwgk...",
    ".kkkggggggkkk.",
    "khhkhhhhhhkhhk",
    "kggkhHHHHhkggk",
    "kggkhhhhhhkggk",
    ".kk.kHHHHk.kk.",
    "...kgggkggk...",
    "...kHHk.kHHk..",
    "..kkkk..kkkk..",
  ],
  archer: [
    "....kkkk....",
    "...keeeek...",
    "..keeeeeek..",
    "..kekRkRek.h",
    "..keeeeeekhk",
    "...kddddk.hk",
    "..kdddddkkhk",
    ".kfkddddk.hk",
    "..k.kdddk.h.",
    "....kdkdk...",
    "....kdkdk...",
    "...kkk.kkk..",
  ],
  shaman: [
    ".........kYk",
    "...kkkk..kok",
    "..kggggk..k.",
    ".kgRggRgk.h.",
    ".kggwwggk.h.",
    "..kgggggkkh.",
    "..kppppppkh.",
    ".kgkppppkgh.",
    "..k.kppk..h.",
    "...kpppppk..",
    "...kgk.kgk..",
    "..kkk...kkk.",
  ],
  bomber: [
    ".........Yo.",
    "....kkkk..k.",
    "...kggggk.k.",
    "..kgRggRgk..",
    "..kggggggk..",
    "..kgkwwkgkkk",
    ".khhhhhhkkkkk",
    ".kghhhhkkkkkk",
    "..k.hhhk.kkk.",
    "....kHHk.....",
    "....kgkgk....",
    "...kkk.kkk...",
  ],
  boar: [
    "............",
    "............",
    "..kk........",
    ".kHHkkkkkk..",
    "kHhhhhhhhhk.",
    "kRhhhhhhhhhk",
    "khhhhhhhhhhk",
    "wkhhhhhhhhk.",
    ".wkHHHHHHk..",
    "..khk..khk..",
    "..khk..khk..",
    "..kk....kk..",
  ],
  fireelem: [
    ".....o......",
    "....oyo.....",
    "...oyyyo..o.",
    "..oyyyyyo.o.",
    ".oyykyykyoo.",
    ".oyyyyyyyyo.",
    "..oyywwyyo..",
    ".ooyyyyyyoo.",
    "o.ooyyyyoo.o",
    "...ooyyoo...",
    "....oyyo....",
    ".....oo.....",
  ],
  cannoneer: [
    "..kkkkkk....",
    ".kkkkkkkk...",
    "...kwwwk....",
    "...kwkwk....",
    "...kwwwk....",
    "....kwk.....",
    "..kbbbbbk...",
    ".kwkbbbkkkkk",
    "..kkbbbkeeek",
    "....kHHkkkkk",
    "....kwkwk...",
    "...kkk.kkk..",
  ],
  tentacle: [
    "....kk......",
    "...kppk.....",
    "...kpppk....",
    "....kppk....",
    "....kppk....",
    "...kpppk....",
    "...kpwpk....",
    "..kpppk.....",
    "..kpwppk....",
    "..kppppk....",
    ".kpppwppk...",
    "kppppppppk..",
  ],
  frostmage: [
    ".....kk.....",
    "....kaak..k.",
    "...kbbbbk.ka",
    "..kbbbbbbkak",
    "..kbkwkwbk.k",
    "..kbbbbbbk.h",
    "...kbbbbk..h",
    "..kbbaabbk.h",
    ".kfkbbbbkfkh",
    "..kbbbbbbk.h",
    ".kbbbbbbbbk.",
    ".kkkkkkkkkk.",
  ],
  knight: [
    "...kkkkkk...",
    "..kssssssk..",
    "..kswkkksk..",
    "..kssRRssk..",
    "..kssssssk..",
    ".kkkkddkkkk.",
    "kdkddddddkbk",
    "kdkddddddkbbk",
    "kdkddddddkbbk",
    ".kkkddddkkbk.",
    "...kdkkdk.k..",
    "..kkk..kkk...",
  ],
  necro: [
    "....kkkk..kl",
    "...kppppk.kl",
    "..kpwwwwpk.k",
    "..kpwkwkpk.h",
    "..kppwwppk.h",
    "...kppppk..h",
    "..kppppppkkh",
    ".kfkppppkfkh",
    "..kppppppk.h",
    ".kppplpppk.h",
    "kppppppppppk",
    "kkkkkkkkkkkk",
  ],
  dragon: [
    "..........................kk....",
    ".....kk..................krk....",
    "....krrk..........kkkk..krrk....",
    "...krrrrk........krrrrkkrrrrk...",
    "..krrrrrrk......krrRrrrrrrrrk...",
    "..krrrrrrrk....krrrrrrrrrkkkk...",
    ".krrrkrrrrrk..krrrrrrrrrwkwkwk..",
    ".krrk.krrrrrkkrrrrrrkkkkkkkkkk..",
    ".krk...krrrrrrrrrrrrk...........",
    "..k.....krrrrrrrrrrrrk..........",
    "........kryyyyyrrrrrrrk.........",
    ".......kryyyyyyyrrrrrrk.........",
    "......krryyyyyyyrrrrrrk.........",
    ".....krrryyyyyyrrrrrrrk.........",
    "....krrrrryyyyrrrrrrrrk.........",
    "...krrkrrrrrrrrrrrrkrrk.........",
    "..krrk.krrrrrrrrrrk.krk.........",
    ".krrk..krk.....krk..kk..........",
    "krrk...krk.....krk..............",
    "kkk...kkkk....kkkk..............",
  ],
};

export type AttackStyle = "melee" | "slam" | "charge" | "swoop" | "ranged" | "summon" | "boss";
export type ProjKind = "arrow" | "bomb" | "fireball" | "cannon" | "icicle" | "bolt" | "rock" | "meteor" | "lightning" | "flame";

export interface EnemyStats {
  hp: number;
  dmg: number;
  speed: number;
  flier: boolean;
  gold: number;
  windup: number;
  style: AttackStyle;
  proj?: ProjKind;
  shield?: boolean;
  heavy?: boolean; // sometimes winds up an unparryable guard break
  name: string;
}

const st = (name: string, hp: number, dmg: number, speed: number, style: AttackStyle, windup: number, gold: number, o: Partial<EnemyStats> = {}): EnemyStats =>
  ({ name, hp, dmg, speed, style, windup, gold, flier: style === "swoop", ...o });

export const ENEMY_STATS: Record<string, EnemyStats> = {
  goblin: st("GOBLIN", 3, 2, 45, "melee", 2.8, 2),
  wolf: st("WOLF", 3, 3, 75, "charge", 3.0, 2),
  bat: st("BAT", 1, 1, 60, "swoop", 2.4, 1),
  boar: st("BOAR", 4, 3, 55, "charge", 3.2, 3),
  archer: st("ARCHER", 2, 2, 40, "ranged", 3.0, 3, { proj: "arrow" }),
  bomber: st("BOMBER", 2, 4, 40, "ranged", 3.6, 3, { proj: "bomb" }),
  orc: st("ORC WARLORD", 8, 5, 28, "slam", 3.6, 6, { heavy: true }),
  imp: st("IMP", 2, 2, 55, "swoop", 2.6, 2),
  slime: st("SLIME", 4, 2, 25, "melee", 3.2, 3),
  fireelem: st("FLAME SPIRIT", 3, 3, 35, "ranged", 3.2, 3, { proj: "fireball", flier: true }),
  golem: st("MAGMA GOLEM", 10, 5, 18, "slam", 4.0, 8, { heavy: true }),
  shaman: st("SHAMAN", 3, 3, 35, "summon", 3.8, 4, { proj: "bolt" }),
  pirate: st("PIRATE", 4, 3, 45, "melee", 3.0, 4),
  crab: st("CRAB", 5, 2, 30, "melee", 3.2, 3, { heavy: true }),
  gull: st("GULL", 1, 1, 70, "swoop", 2.4, 1),
  cannoneer: st("GUNNER", 3, 4, 35, "ranged", 3.6, 4, { proj: "cannon" }),
  tentacle: st("TENTACLE", 6, 4, 40, "slam", 3.4, 5, { heavy: true }),
  yeti: st("YETI", 10, 5, 22, "slam", 4.0, 8, { heavy: true }),
  wraith: st("WRAITH", 3, 3, 45, "swoop", 3.0, 3),
  frostmage: st("FROST MAGE", 3, 3, 35, "ranged", 3.2, 4, { proj: "icicle" }),
  knight: st("KNIGHT", 6, 4, 30, "melee", 3.4, 5, { shield: true, heavy: true }),
  skeleton: st("SKELETON", 4, 3, 38, "melee", 3.2, 3),
  ghost: st("GHOST", 3, 2, 40, "swoop", 3.0, 3),
  necro: st("NECROMANCER", 6, 3, 30, "summon", 3.6, 6, { proj: "bolt" }),
  dragon: st("DRAGON", 60, 4, 20, "boss", 3.4, 50, { flier: true }),
};

export type BossMove = "slam" | "barrage" | "volley" | "summon" | "rain" | "heavy" | "breath";

export interface BossDef {
  kind: string;
  name: string;
  moves: BossMove[];
  proj: ProjKind; // what "volley" throws
  hazard: ProjKind; // what "rain" drops
  minion: string;
  long?: number; // fight length multiplier
}

/** Each land ends in a duel. The boss arrives with words still to type and the chapter ends only when it falls. */
export const BOSSES: Record<string, BossDef> = {
  forest: { kind: "orc", name: "GRUK THE WARLORD", moves: ["barrage", "heavy", "slam", "summon", "barrage", "volley", "heavy"], proj: "bomb", hazard: "arrow", minion: "goblin" },
  volcano: { kind: "golem", name: "THE MAGMA COLOSSUS", moves: ["slam", "rain", "heavy", "volley", "barrage", "heavy"], proj: "fireball", hazard: "meteor", minion: "imp" },
  sea: { kind: "tentacle", name: "THE KRAKEN", moves: ["barrage", "rain", "heavy", "summon", "volley", "barrage"], proj: "cannon", hazard: "lightning", minion: "crab" },
  ice: { kind: "yeti", name: "THE ALPHA YETI", moves: ["slam", "heavy", "rain", "barrage", "summon", "heavy"], proj: "icicle", hazard: "icicle", minion: "wolf" },
  crypt: { kind: "necro", name: "THE LOST KING", moves: ["volley", "summon", "heavy", "rain", "barrage", "volley"], proj: "bolt", hazard: "bolt", minion: "skeleton" },
  lair: { kind: "dragon", name: "ASHWING THE DRAGON", moves: ["breath", "rain", "heavy", "summon", "breath", "barrage", "heavy"], proj: "flame", hazard: "meteor", minion: "imp", long: 2 },
};

/** Minions that keep the fight going between story set pieces. */
export const ROSTER: Record<string, string[]> = {
  forest: ["goblin", "goblin", "wolf", "bat", "boar", "archer", "bomber"],
  volcano: ["imp", "imp", "slime", "slime", "fireelem", "bomber"],
  sea: ["pirate", "pirate", "crab", "gull", "gull", "cannoneer"],
  ice: ["wolf", "wolf", "wraith", "frostmage", "knight"],
  crypt: ["skeleton", "skeleton", "ghost", "bat", "archer", "knight"],
  lair: ["imp", "imp", "knight", "fireelem", "skeleton"],
};

export function spriteSize(def: SpriteDef) {
  return { w: Math.max(...def.map((r) => r.length)), h: def.length };
}

/** Render a sprite to a canvas. If `white`, every pixel is drawn white (for hit flashes). */
export function spriteCanvas(def: SpriteDef, white = false): HTMLCanvasElement {
  const { w, h } = spriteSize(def);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  for (let y = 0; y < h; y++) {
    const row = def[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || !PAL[ch]) continue;
      ctx.fillStyle = white ? "#ffffff" : PAL[ch];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** All opaque pixels of a sprite, for shatter effects. */
export function spritePixels(def: SpriteDef): { x: number; y: number; color: number }[] {
  const out: { x: number; y: number; color: number }[] = [];
  def.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || !PAL[ch]) continue;
      out.push({ x, y, color: parseInt(PAL[ch].slice(1), 16) });
    }
  });
  return out;
}

export const ENEMY_COLOR: Record<string, number> = {
  goblin: 0x38b764, wolf: 0x94b0c2, bat: 0x5d275d, imp: 0xef7d57, slime: 0xef7d57,
  golem: 0xef7d57, pirate: 0xf4f4f4, crab: 0xb13e53, gull: 0xf4f4f4, yeti: 0x73eff7,
  wraith: 0x73eff7, skeleton: 0xf4f4f4, ghost: 0xf4f4f4, dragon: 0xffcd75,
  orc: 0x38b764, archer: 0x566c86, shaman: 0x5d275d, bomber: 0x38b764, boar: 0x8b5a2b,
  fireelem: 0xffcd75, cannoneer: 0x3b5dc9, tentacle: 0x5d275d, frostmage: 0x41a6f6,
  knight: 0x94b0c2, necro: 0xa7f070,
};
