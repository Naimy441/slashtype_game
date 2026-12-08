// Procedurally painted pixel backgrounds, one set of parallax layers per biome.
import type { BiomeId } from "./story";

/** Logical width follows the screen's aspect ratio (live binding, set by the engine on resize). */
export let W = 384;
export function setW(w: number) {
  W = w;
}
export const H = 180; // scene height (sky + mid layers)
export const VH = 240; // full canvas height: the extra ground at the bottom sits under the story scroll
export const GROUND = 150; // y of the hero's feet
const TW = 768; // tile width for parallax layers (seamless)
const SW = 1200; // sky canvas width, wider than any screen

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mk(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

/** Banded sky with checkerboard dithering between bands — classic 8-bit look. */
function sky(ctx: CanvasRenderingContext2D, colors: string[], h = H) {
  const W = SW;
  const band = h / colors.length;
  for (let i = 0; i < colors.length; i++) {
    ctx.fillStyle = colors[i];
    ctx.fillRect(0, Math.floor(i * band), W, Math.ceil(band) + 1);
    if (i < colors.length - 1) {
      ctx.fillStyle = colors[i + 1];
      const y0 = Math.floor((i + 1) * band) - 4;
      for (let y = y0; y < y0 + 4; y++)
        for (let x = (y % 2); x < W; x += 2) if ((y - y0) >= 2 || (x + y) % 4 === 0) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Draw fn at x and x±TW so layers wrap seamlessly. */
function wrap(fn: (x: number) => void, x: number) {
  fn(x);
  fn(x - TW);
  fn(x + TW);
}

function ridge(ctx: CanvasRenderingContext2D, r: () => number, base: number, amp: number, color: string, step = 6, jag = 1) {
  ctx.fillStyle = color;
  // build a periodic height map
  const n = Math.floor(TW / step);
  const pts: number[] = [];
  for (let i = 0; i < n; i++) pts.push(r());
  for (let x = 0; x < TW; x++) {
    const i = Math.floor(x / step);
    const t = (x % step) / step;
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    const s = Math.sin((x / TW) * Math.PI * 2 * 3) * 0.5 + 0.5;
    const hgt = base - (a + (b - a) * t) * amp * jag - s * amp * 0.6;
    ctx.fillRect(x, Math.floor(hgt), 1, H - Math.floor(hgt));
  }
}

function pine(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, c1: string, c2: string) {
  const w = Math.floor(h * 0.45);
  for (let i = 0; i < h; i++) {
    const tier = (i % Math.max(4, Math.floor(h / 4))) / Math.max(4, Math.floor(h / 4));
    const half = Math.floor((w * (i / h)) * 0.6 + w * 0.4 * tier * (i / h));
    ctx.fillStyle = i % 3 === 0 ? c2 : c1;
    ctx.fillRect(x - half, y - h + i, half * 2 + 1, 1);
  }
  ctx.fillStyle = "#3a2414";
  ctx.fillRect(x - 1, y, 3, 4);
}

function groundStrip(ctx: CanvasRenderingContext2D, r: () => number, top: string, mid: string, dark: string, speck: string) {
  ctx.fillStyle = mid;
  ctx.fillRect(0, GROUND, TW, VH - GROUND);
  ctx.fillStyle = top;
  ctx.fillRect(0, GROUND, TW, 3);
  ctx.fillStyle = dark;
  ctx.fillRect(0, GROUND + 3, TW, 1);
  for (let i = 0; i < 380; i++) {
    const x = Math.floor(r() * TW);
    const y = GROUND + 4 + Math.floor(r() * (VH - GROUND - 4));
    ctx.fillStyle = r() < 0.5 ? dark : speck;
    ctx.fillRect(x, y, r() < 0.3 ? 2 : 1, 1);
  }
  // tufts on top edge
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(r() * TW);
    ctx.fillStyle = top;
    ctx.fillRect(x, GROUND - 1, 1, 1);
    if (r() < 0.5) ctx.fillRect(x + 1, GROUND - 2, 1, 2);
  }
}

export interface BiomeLayers {
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  ground: HTMLCanvasElement;
  tint: number; // light glow color for vignette
  ambient: "leaves" | "embers" | "spray" | "snow" | "dust";
}

export function buildBiome(id: BiomeId): BiomeLayers {
  const r = rng(id.length * 9973 + id.charCodeAt(0) * 31);
  const S = mk(SW, H), F = mk(TW, H), M = mk(TW, H), G = mk(TW, VH);
  const done = (l: Omit<BiomeLayers, "ground"> & { ground: HTMLCanvasElement }) => {
    // the deep ground fades to darkness under the story scroll
    const g = G.ctx.createLinearGradient(0, 168, 0, VH);
    g.addColorStop(0, "rgba(8,6,14,0)");
    g.addColorStop(1, "rgba(8,6,14,0.92)");
    G.ctx.fillStyle = g;
    G.ctx.fillRect(0, 168, TW, VH - 168);
    return l;
  };

  if (id === "forest") {
    sky(S.ctx, ["#1a1c2c", "#29366f", "#257179", "#38b764", "#a7f070"]);
    // moon
    S.ctx.fillStyle = "#f4f4f4";
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (x * x + y * y < 81) S.ctx.fillRect(300 + x, 34 + y, 1, 1);
    S.ctx.fillStyle = "#94b0c2";
    S.ctx.fillRect(296, 30, 3, 2); S.ctx.fillRect(303, 37, 2, 2);
    ridge(F.ctx, r, 120, 26, "#1f4d4f", 10);
    for (let i = 0; i < 60; i++) wrap((x) => pine(F.ctx, x, 128 + Math.floor(r() * 6), 30 + Math.floor(r() * 20), "#1b3f42", "#24575a"), Math.floor(r() * TW));
    for (let i = 0; i < 28; i++) wrap((x) => pine(M.ctx, x, GROUND, 50 + Math.floor(r() * 30), "#16342a", "#257149"), Math.floor(r() * TW));
    groundStrip(G.ctx, r, "#38b764", "#5a3a1e", "#3a2414", "#257149");
    // mushrooms & stones
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(r() * TW);
      G.ctx.fillStyle = "#b13e53"; G.ctx.fillRect(x, GROUND - 4, 4, 2);
      G.ctx.fillStyle = "#f4f4f4"; G.ctx.fillRect(x + 1, GROUND - 4, 1, 1); G.ctx.fillRect(x + 1, GROUND - 2, 2, 2);
    }
    return done({ sky: S.c, far: F.c, mid: M.c, ground: G.c, tint: 0xa7f070, ambient: "leaves" });
  }

  if (id === "volcano" || id === "lair") {
    sky(S.ctx, id === "lair" ? ["#0d0710", "#1a0c14", "#3d1220", "#5d275d", "#b13e53"] : ["#1a0c14", "#3d1220", "#5d275d", "#b13e53", "#ef7d57"]);
    if (id === "volcano") {
      // big volcano with lava stream
      const cx = 250;
      for (let y = 40; y < H; y++) {
        const half = Math.floor((y - 40) * 1.3) + 12;
        S.ctx.fillStyle = "#2a1420";
        S.ctx.fillRect(cx - half, y, half * 2, 1);
      }
      S.ctx.fillStyle = "#ef7d57";
      for (let y = 40; y < 130; y++) S.ctx.fillRect(cx - 2 + Math.floor(Math.sin(y / 6) * 4), y, 3, 1);
      S.ctx.fillStyle = "#ffcd75";
      S.ctx.fillRect(cx - 12, 38, 24, 3);
    } else {
      // gold hoard glints in the dark
      for (let i = 0; i < 80; i++) {
        S.ctx.fillStyle = r() < 0.5 ? "#ffcd75" : "#ef7d57";
        S.ctx.fillRect(Math.floor(r() * SW), 60 + Math.floor(r() * 80), 1, 1);
      }
    }
    ridge(F.ctx, r, 140, 30, id === "lair" ? "#2a1218" : "#331a22", 5, 1.4);
    ridge(M.ctx, r, 148, 24, "#1e0f14", 4, 1.8);
    // lava cracks in mid rocks
    for (let i = 0; i < 40; i++) {
      M.ctx.fillStyle = "#b13e53";
      const x = Math.floor(r() * TW), y = 140 + Math.floor(r() * 10);
      M.ctx.fillRect(x, y, 1, 3);
    }
    if (id === "lair") {
      for (let i = 0; i < 30; i++) {
        const x = Math.floor(r() * TW), hh = 6 + Math.floor(r() * 10);
        for (let k = 0; k < hh; k++) {
          M.ctx.fillStyle = k % 3 === 0 ? "#ffe96b" : "#ffcd75";
          M.ctx.fillRect(x - (hh - k), GROUND - hh + k, (hh - k) * 2, 1);
        }
      }
    }
    groundStrip(G.ctx, r, "#566c86", "#1e1218", "#0d0710", "#333c57");
    for (let i = 0; i < 50; i++) {
      G.ctx.fillStyle = r() < 0.5 ? "#ef7d57" : "#b13e53";
      const x = Math.floor(r() * TW), y = GROUND + 6 + Math.floor(r() * 20);
      G.ctx.fillRect(x, y, 3 + Math.floor(r() * 6), 1);
    }
    return done({ sky: S.c, far: F.c, mid: M.c, ground: G.c, tint: 0xef7d57, ambient: "embers" });
  }

  if (id === "sea") {
    sky(S.ctx, ["#29366f", "#3b5dc9", "#41a6f6", "#73eff7"]);
    // sun
    S.ctx.fillStyle = "#ffcd75";
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (x * x + y * y < 144) S.ctx.fillRect(80 + x, 40 + y, 1, 1);
    // clouds on far layer
    for (let i = 0; i < 14; i++) {
      const cx = Math.floor(r() * TW), cy = 20 + Math.floor(r() * 50);
      wrap((x) => {
        F.ctx.fillStyle = "#f4f4f4";
        F.ctx.fillRect(x, cy, 28, 5); F.ctx.fillRect(x + 5, cy - 4, 14, 4); F.ctx.fillRect(x + 12, cy - 7, 8, 3);
        F.ctx.fillStyle = "#94b0c2"; F.ctx.fillRect(x, cy + 4, 28, 1);
      }, cx);
    }
    // horizon ocean bands
    F.ctx.fillStyle = "#3b5dc9"; F.ctx.fillRect(0, 110, TW, 70);
    F.ctx.fillStyle = "#29366f"; F.ctx.fillRect(0, 128, TW, 52);
    for (let i = 0; i < 300; i++) {
      F.ctx.fillStyle = r() < 0.5 ? "#41a6f6" : "#73eff7";
      F.ctx.fillRect(Math.floor(r() * TW), 110 + Math.floor(r() * 30), 3 + Math.floor(r() * 5), 1);
    }
    // mid: rolling waves
    for (let x = 0; x < TW; x++) {
      const y = 132 + Math.floor(Math.sin((x / TW) * Math.PI * 2 * 12) * 3);
      M.ctx.fillStyle = "#3b5dc9"; M.ctx.fillRect(x, y, 1, H - y);
      M.ctx.fillStyle = "#73eff7"; M.ctx.fillRect(x, y, 1, 1);
    }
    // ground = ship deck planks
    G.ctx.fillStyle = "#8b5a2b"; G.ctx.fillRect(0, GROUND, TW, VH - GROUND);
    G.ctx.fillStyle = "#5a3a1e";
    for (let y = GROUND + 4; y < VH; y += 5) G.ctx.fillRect(0, y, TW, 1);
    for (let x = 0; x < TW; x += 23) for (let y = GROUND; y < VH; y += 5) G.ctx.fillRect((x + y * 7) % TW, y, 1, 4);
    G.ctx.fillStyle = "#ffcd75"; G.ctx.fillRect(0, GROUND, TW, 1);
    // railing
    G.ctx.fillStyle = "#5a3a1e"; G.ctx.fillRect(0, GROUND - 12, TW, 2);
    for (let x = 0; x < TW; x += 12) G.ctx.fillRect(x, GROUND - 12, 2, 12);
    return done({ sky: S.c, far: F.c, mid: M.c, ground: G.c, tint: 0x73eff7, ambient: "spray" });
  }

  if (id === "ice") {
    sky(S.ctx, ["#1a1c2c", "#29366f", "#3b5dc9", "#41a6f6", "#73eff7"]);
    // stars
    for (let i = 0; i < 160; i++) { S.ctx.fillStyle = "#f4f4f4"; S.ctx.fillRect(Math.floor(r() * SW), Math.floor(r() * 60), 1, 1); }
    // jagged white peaks
    for (let i = 0; i < 10; i++) {
      const cx = Math.floor(r() * TW), hh = 50 + Math.floor(r() * 40);
      wrap((x) => {
        for (let k = 0; k < hh; k++) {
          const half = Math.floor(k * 0.9);
          F.ctx.fillStyle = k < hh * 0.3 ? "#f4f4f4" : "#94b0c2";
          F.ctx.fillRect(x - half, 130 - hh + k, half * 2 + 1, 1);
          F.ctx.fillStyle = "#566c86";
          F.ctx.fillRect(x, 130 - hh + k, half + 1, 1);
        }
      }, cx);
    }
    F.ctx.fillStyle = "#94b0c2"; F.ctx.fillRect(0, 130, TW, 50);
    for (let i = 0; i < 30; i++) {
      const cx = Math.floor(r() * TW), hh = 12 + Math.floor(r() * 26);
      wrap((x) => {
        for (let k = 0; k < hh; k++) {
          const half = Math.floor(k * 0.25);
          M.ctx.fillStyle = k < 4 ? "#f4f4f4" : "#41a6f6";
          M.ctx.fillRect(x - half, GROUND - hh + k, half * 2 + 1, 1);
          M.ctx.fillStyle = "#73eff7"; M.ctx.fillRect(x - half, GROUND - hh + k, 1, 1);
        }
      }, cx);
    }
    groundStrip(G.ctx, r, "#f4f4f4", "#c7dcea", "#94b0c2", "#73eff7");
    return done({ sky: S.c, far: F.c, mid: M.c, ground: G.c, tint: 0x73eff7, ambient: "snow" });
  }

  // crypt
  sky(S.ctx, ["#0d0a14", "#1a1c2c", "#2a1838", "#3d2050"]);
  // gothic arches
  for (let i = 0; i < 8; i++) {
    const x0 = i * (TW / 8);
    F.ctx.fillStyle = "#241830";
    F.ctx.fillRect(x0, 20, 18, H);
    F.ctx.fillStyle = "#1a1224";
    for (let y = 30; y < 130; y++) {
      const w = y < 60 ? Math.floor(Math.sqrt(Math.max(0, 900 - (60 - y) * (60 - y)))) : 30;
      F.ctx.fillRect(x0 + 18 + 30 - w, y, w * 2, 1);
    }
    F.ctx.fillStyle = "#333c57";
    for (let y = 24; y < H; y += 8) F.ctx.fillRect(x0, y, 18, 1);
    // torch sconce
    F.ctx.fillStyle = "#5a3a1e"; F.ctx.fillRect(x0 + 8, 68, 3, 6);
    F.ctx.fillStyle = "#ef7d57"; F.ctx.fillRect(x0 + 8, 64, 3, 4);
    F.ctx.fillStyle = "#ffcd75"; F.ctx.fillRect(x0 + 9, 63, 1, 3);
  }
  ridge(M.ctx, r, 150, 4, "#1a1224", 8);
  // coffins / tombstones
  for (let i = 0; i < 16; i++) {
    const cx = Math.floor(r() * TW);
    wrap((x) => {
      M.ctx.fillStyle = "#566c86"; M.ctx.fillRect(x, GROUND - 12, 8, 12); M.ctx.fillRect(x + 1, GROUND - 14, 6, 2);
      M.ctx.fillStyle = "#333c57"; M.ctx.fillRect(x + 3, GROUND - 10, 2, 6); M.ctx.fillRect(x + 1, GROUND - 8, 6, 2);
    }, cx);
  }
  // stone brick floor
  G.ctx.fillStyle = "#333c57"; G.ctx.fillRect(0, GROUND, TW, VH - GROUND);
  G.ctx.fillStyle = "#1a1c2c";
  for (let y = GROUND; y < VH; y += 6) {
    G.ctx.fillRect(0, y, TW, 1);
    for (let x = ((y / 6) % 2) * 8; x < TW; x += 16) G.ctx.fillRect(x, y, 1, 6);
  }
  G.ctx.fillStyle = "#566c86"; G.ctx.fillRect(0, GROUND, TW, 1);
  return done({ sky: S.c, far: F.c, mid: M.c, ground: G.c, tint: 0xb07ae0, ambient: "dust" });
}

/** Soft radial vignette, rendered once. */
export function vignette(): HTMLCanvasElement {
  const W = 512, H = VH;
  const { c, ctx } = mk(W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.5, 60, W / 2, H * 0.5, W * 0.6);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(10,6,20,0.7)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  return c;
}

/** Glow blob used for additive light (torches, lava, slashes). */
export function glow(): HTMLCanvasElement {
  const { c, ctx } = mk(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.4, "rgba(255,255,255,0.3)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}
