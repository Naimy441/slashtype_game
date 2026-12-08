// Ashwing, the final boss: a procedurally painted, multi-part pixel dragon.
// Each part is rasterized once with shaded ellipses, Bayer dithering and a dark outline,
// then rigged in Pixi: a swaying segmented neck, a hinged jaw, flapping wings and a whipping tail.
import { Container, Sprite, Texture } from "pixi.js";

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const OUT = 0x14080f;
const RED = [0x3d0f22, 0x6b1a30, 0x9c2a3c, 0xc9473f, 0xe8754a, 0xffa07a];
const BELLY = [0x6b3a1c, 0xa8692a, 0xd99a3e, 0xf7c66a, 0xffe3a3];
const MEMB = [0x260a1a, 0x3f1128, 0x5c1a34, 0x7c2540];
const BONE = [0x5a524f, 0xa89c8c, 0xe8dcc4, 0xfffaf0];

class Raster {
  data: Int32Array; // -1 = empty
  constructor(public w: number, public h: number) {
    this.data = new Int32Array(w * h).fill(-1);
  }
  set(x: number, y: number, c: number) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = c;
  }
  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.data[y * this.w + x];
  }
  /** pick from a dark→light ramp with ordered dithering */
  static pick(ramp: number[], v: number, x: number, y: number) {
    const d = (BAYER[y & 3][x & 3] / 16 - 0.5) * 0.9;
    const i = Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length + d)));
    return ramp[i];
  }
  /** a lit, dithered ellipse. Light comes from the upper left; `belly` swaps the ramp on the underside. */
  ellipse(cx: number, cy: number, rx: number, ry: number, ramp: number[], belly?: { ramp: number[]; from: number; stripes?: boolean }) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const nz = Math.sqrt(1 - r2);
        let v = 0.25 + (-nx * 0.45 - ny * 0.6 + nz * 0.7) * 0.6;
        let rp = ramp;
        if (belly && ny > belly.from) {
          rp = belly.ramp;
          v += 0.15;
          if (belly.stripes && y % 3 === 0) v -= 0.3;
        }
        this.set(x, y, Raster.pick(rp, v, x, y));
      }
    }
  }
  /** filled polygon with a vertical gradient ramp */
  poly(pts: [number, number][], ramp: number[], v0 = 0.3, v1 = 0.6) {
    const ys = pts.map((p) => p[1]);
    const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
    for (let y = y0; y <= y1; y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
          const t = (y - y0) / Math.max(1, y1 - y0);
          this.set(x, y, Raster.pick(ramp, v0 + (v1 - v0) * t, x, y));
        }
      }
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: number, thick = 1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) + 1;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      for (let a = 0; a < thick; a++) for (let b = 0; b < thick; b++) this.set(x + a - (thick >> 1), y + b - (thick >> 1), c);
    }
  }
  /** curved horn / claw: thick at the base, tapering to a point */
  horn(pts: [number, number][], ramp: number[]) {
    for (let i = 0; i < pts.length - 1; i++) {
      const t = i / (pts.length - 1);
      const th = Math.max(1, Math.round(3 * (1 - t)));
      this.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], ramp[Math.min(ramp.length - 1, 1 + Math.floor(t * ramp.length))], th);
    }
  }
  outline(c = OUT) {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y) !== -1) continue;
        if (this.get(x + 1, y) > -1 || this.get(x - 1, y) > -1 || this.get(x, y + 1) > -1 || this.get(x, y - 1) > -1) add.push(y * this.w + x);
      }
    for (const i of add) this.data[i] = c;
  }
  canvas(white = false) {
    const c = document.createElement("canvas");
    c.width = this.w; c.height = this.h;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(this.w, this.h);
    for (let i = 0; i < this.data.length; i++) {
      const v = this.data[i];
      if (v < 0) continue;
      img.data[i * 4] = white ? 255 : (v >> 16) & 255;
      img.data[i * 4 + 1] = white ? 255 : (v >> 8) & 255;
      img.data[i * 4 + 2] = white ? 255 : v & 255;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }
  pixels() {
    const out: { x: number; y: number; color: number }[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const v = this.get(x, y); if (v > -1) out.push({ x, y, color: v }); }
    return out;
  }
}

// ------------------------------------------------------------------ parts

function body() {
  const r = new Raster(66, 48);
  // far legs (darker, behind)
  r.ellipse(24, 37, 4, 7, RED.slice(0, 3));
  r.ellipse(52, 36, 4, 7, RED.slice(0, 3));
  // haunch, torso, chest
  r.ellipse(18, 27, 11, 10, RED);
  r.ellipse(33, 22, 20, 12, RED, { ramp: BELLY, from: 0.35, stripes: true });
  r.ellipse(47, 22, 11, 12, RED, { ramp: BELLY, from: 0.3, stripes: true });
  // near legs + feet + claws
  r.ellipse(17, 37, 5, 7, RED);
  r.ellipse(16, 44, 7, 2.6, RED);
  r.ellipse(47, 35, 5, 7, RED);
  r.ellipse(49, 44, 7, 2.6, RED);
  for (const fx of [10, 13, 16]) r.horn([[fx, 45], [fx - 2, 47]], BONE);
  for (const fx of [43, 46, 49]) r.horn([[fx, 45], [fx - 2, 47]], BONE);
  // dorsal spikes along the spine
  for (let x = 16; x <= 50; x += 5) {
    const cx = 33, rx = 20, ry = 12;
    const top = 22 - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
    r.poly([[x - 2, top + 1], [x + 2, top + 1], [x - 1, top - 4]], BONE, 0.4, 0.9);
  }
  r.outline();
  return r;
}

function neckSeg() {
  const r = new Raster(14, 14);
  r.ellipse(7, 7, 5.5, 5.5, RED, { ramp: BELLY, from: 0.35, stripes: true });
  r.poly([[5, 2], [8, 2], [5, -1]], BONE, 0.5, 0.9);
  r.outline();
  return r;
}

function tailTip() {
  const r = new Raster(12, 10);
  r.poly([[1, 5], [8, 0], [11, 5], [8, 9]], RED, 0.2, 0.7);
  r.outline();
  return r;
}

function head(glowEyes: boolean) {
  const r = new Raster(36, 24);
  // open-mouth interior sits under the snout and is hidden by the closed jaw
  r.ellipse(22, 16, 11, 3, [0x2a0b1c, 0x4a1020, 0x8f2a20]);
  r.line(14, 16, 31, 16, 0xef7d57);
  // horns (back one darker)
  r.horn([[9, 6], [5, 3], [2, 2], [0, 3]], BONE.slice(0, 3));
  r.ellipse(12, 11, 8.5, 7, RED);
  r.ellipse(23, 11, 10, 4.5, RED);
  r.ellipse(31, 11, 3.6, 3.6, RED);
  r.horn([[11, 5], [8, 1], [4, 0], [1, 1]], BONE);
  // brow ridge + eye
  r.line(14, 7, 19, 8, RED[1]);
  r.set(16, 9, glowEyes ? 0xfff2a0 : 0xffe96b); r.set(17, 9, glowEyes ? 0xfff2a0 : 0xffe96b);
  r.set(16, 10, 0xffe96b); r.set(17, 10, OUT);
  // nostril, cheek spikes
  r.set(33, 9, OUT);
  r.horn([[6, 15], [2, 17]], BONE);
  r.horn([[8, 17], [5, 20]], BONE);
  // upper teeth
  for (const tx of [20, 23, 26, 29, 32]) { r.set(tx, 15, BONE[3]); r.set(tx, 16, BONE[2]); }
  r.outline();
  return r;
}

function jaw() {
  const r = new Raster(36, 24);
  r.ellipse(21, 17, 12, 2.8, RED, { ramp: BELLY, from: 0.2 });
  for (const tx of [19, 22, 25, 28]) { r.set(tx, 14, BONE[3]); r.set(tx, 13, BONE[2]); }
  r.horn([[12, 18], [9, 21]], BONE);
  r.outline();
  return r;
}

/** wing frame: t=0 raised high, t=1 swept down. Shoulder pivot at (58, 56). */
function wing(t: number) {
  const r = new Raster(70, 64);
  const sx = 58, sy = 56;
  const rad = (d: number) => (d * Math.PI) / 180;
  const a1 = rad(-105 - 60 * t); // upper arm
  const ex = sx + Math.cos(a1) * 19, ey = sy + Math.sin(a1) * 19;
  const a2 = a1 - rad(25 + 15 * t);
  const wx = ex + Math.cos(a2) * 16, wy = ey + Math.sin(a2) * 16;
  const spread = 1 - 0.35 * t;
  const fingers = [26, 24, 21, 17].map((len, i) => {
    const a = a2 - rad(15) + rad(38 * i * spread);
    return [wx + Math.cos(a) * len, wy + Math.sin(a) * len] as [number, number];
  });
  const back: [number, number] = [sx - 22, sy + 4];
  // membrane with scalloped trailing edge
  const memb = (pts: [number, number][]) => r.poly(pts, MEMB, 0.15, 0.75);
  memb([[sx, sy], [ex, ey], [wx, wy]]);
  for (let i = 0; i < fingers.length - 1; i++) {
    const a = fingers[i], b = fingers[i + 1];
    const mid: [number, number] = [(a[0] + b[0]) / 2 + (wx - (a[0] + b[0]) / 2) * 0.18, (a[1] + b[1]) / 2 + (wy - (a[1] + b[1]) / 2) * 0.18];
    memb([[wx, wy], a, mid]);
    memb([[wx, wy], mid, b]);
  }
  const last = fingers[fingers.length - 1];
  memb([[wx, wy], last, [(last[0] + back[0]) / 2 + 3, (last[1] + back[1]) / 2 - 3], back, [sx, sy]]);
  // bones
  r.line(sx, sy, ex, ey, RED[3], 3);
  r.line(ex, ey, wx, wy, RED[3], 2);
  for (const f of fingers) r.line(wx, wy, f[0], f[1], RED[2], 1);
  r.horn([[wx, wy], [wx - 2, wy - 4]], BONE);
  r.outline();
  return r;
}

// ------------------------------------------------------------------ rig

const tex = (r: Raster, white = false) => {
  const t = Texture.from(r.canvas(white));
  t.source.scaleMode = "nearest";
  return t;
};

export interface DragonArt {
  body: Raster;
  textures: Record<string, Texture>;
  wings: Texture[];
  wingsW: Texture[];
}

let art: DragonArt | null = null;
function getArt(): DragonArt {
  if (art) return art;
  const parts = { body: body(), neck: neckSeg(), tip: tailTip(), head: head(false), headHot: head(true), jaw: jaw() };
  const textures: Record<string, Texture> = {};
  for (const [k, r] of Object.entries(parts)) {
    textures[k] = tex(r);
    textures[k + "W"] = tex(r, true);
  }
  const frames = [0, 0.33, 0.66, 1].map(wing);
  art = { body: parts.body, textures, wings: frames.map((f) => tex(f)), wingsW: frames.map((f) => tex(f, true)) };
  return art;
}

/** pixels of the body, for the death shatter */
export function dragonPixels() {
  return getArt().body.pixels();
}
export const DRAGON_SIZE = { w: 66, h: 48 };

const NECK = 6;
const TAIL = 9;

export class DragonRig {
  root = new Container();
  private wingFar: Sprite;
  private wingNear: Sprite;
  private body: Sprite;
  private neck: Sprite[] = [];
  private tail: Sprite[] = [];
  private tip: Sprite;
  private headC = new Container();
  private head: Sprite;
  private jaw: Sprite;
  private all: Sprite[] = [];
  private flashing = false;
  mouth = { x: 0, y: 0 };
  eye = { x: 0, y: 0 };

  constructor(public scale = 2) {
    const a = getArt();
    const T = a.textures;
    const mk = (t: Texture, ax: number, ay: number) => {
      const s = new Sprite(t);
      s.anchor.set(ax, ay);
      this.all.push(s);
      return s;
    };
    this.wingFar = mk(a.wings[0], 58 / 70, 56 / 64);
    this.wingFar.tint = 0x8a6a7a;
    this.wingNear = mk(a.wings[0], 58 / 70, 56 / 64);
    for (let i = 0; i < TAIL; i++) this.tail.push(mk(T.neck, 0.5, 0.5));
    this.tip = mk(T.tip, 0.9, 0.5);
    this.body = mk(T.body, 33 / 66, 47 / 48);
    for (let i = 0; i < NECK; i++) this.neck.push(mk(T.neck, 0.5, 0.5));
    this.head = mk(T.head, 4 / 36, 12 / 24);
    this.jaw = mk(T.jaw, 12 / 36, 16 / 24);
    this.jaw.x = 8;
    this.jaw.y = 4;
    this.headC.addChild(this.head, this.jaw);
    this.root.addChild(this.wingFar, this.tip, ...[...this.tail].reverse(), this.body, ...this.neck, this.headC, this.wingNear);
  }

  /**
   * x,y: ground point under the body. facing -1 looks left.
   * mouth 0..1 opens the jaw; aim tilts the head down toward the hero; lift raises it off the ground.
   */
  update(time: number, x: number, y: number, facing: 1 | -1, o: { mouth: number; aim: number; lift: number; flap: number; flash: boolean; rage: number }) {
    const a = getArt();
    const s = this.scale;
    this.root.x = Math.round(x);
    this.root.y = Math.round(y - o.lift);
    this.root.scale.set(s * facing, s);
    const breathe = Math.sin(time * 2.2) * 1.2;

    this.body.x = 0;
    this.body.y = Math.round(breathe * 0.4);

    // wings: flap speed rises with lift and rage
    const ph = time * (o.flap + o.rage * 2);
    const fi = Math.max(0, Math.min(3, Math.round((Math.sin(ph) * 0.5 + 0.5) * 3)));
    this.wingNear.texture = o.flash ? a.wingsW[fi] : a.wings[fi];
    this.wingFar.texture = o.flash ? a.wingsW[(fi + 1) % 4] : a.wings[(fi + 1) % 4];
    this.wingNear.position.set(2, -34 + breathe * 0.5);
    this.wingFar.position.set(8, -37 + breathe * 0.5);

    // neck: quadratic curve from the shoulders to the head
    const bx = 18, by = -30 + breathe * 0.4;
    const hx = 30 + Math.sin(time * 1.3) * 2 + o.aim * 4, hy = -50 + Math.sin(time * 1.7) * 2.5 + o.aim * 16 + breathe;
    const cx = bx + 2, cy = hy - 2;
    for (let i = 0; i < NECK; i++) {
      const t = (i + 0.5) / NECK;
      const px = (1 - t) * (1 - t) * bx + 2 * (1 - t) * t * cx + t * t * hx;
      const py = (1 - t) * (1 - t) * by + 2 * (1 - t) * t * cy + t * t * hy;
      const sp = this.neck[i];
      sp.position.set(Math.round(px), Math.round(py));
      sp.scale.set(1.05 - t * 0.3);
    }
    this.headC.position.set(Math.round(hx + 2), Math.round(hy));
    this.headC.rotation = o.aim * 0.45 + Math.sin(time * 1.5) * 0.04;
    this.jaw.rotation = o.mouth * 0.55;
    this.head.texture = o.flash ? a.textures.headW : o.rage > 0 || o.mouth > 0.3 ? a.textures.headHot : a.textures.head;
    this.jaw.texture = o.flash ? a.textures.jawW : a.textures.jaw;

    // tail: sweeps back and curls
    for (let i = 0; i < TAIL; i++) {
      const t = i / (TAIL - 1);
      const sp = this.tail[i];
      sp.position.set(Math.round(-20 - i * 5.2), Math.round(-14 + t * 10 - Math.sin(time * 2 + i * 0.55) * 3 * t - t * t * 14));
      sp.scale.set(1 - t * 0.62);
    }
    const last = this.tail[TAIL - 1];
    this.tip.position.set(last.x - 3, last.y - 1);
    this.tip.rotation = -0.4 + Math.sin(time * 2 + TAIL * 0.55) * 0.3;

    if (o.flash !== this.flashing) {
      this.flashing = o.flash;
      this.body.texture = o.flash ? a.textures.bodyW : a.textures.body;
      for (const n of this.neck) n.texture = o.flash ? a.textures.neckW : a.textures.neck;
      for (const n of this.tail) n.texture = o.flash ? a.textures.neckW : a.textures.neck;
      this.tip.texture = o.flash ? a.textures.tipW : a.textures.tip;
    }

    // world-space mouth & eye (for fire breath and glow)
    const rot = this.headC.rotation;
    const mx = 30, my = 6;
    const lx = hx + 2 + Math.cos(rot) * mx - Math.sin(rot) * my;
    const ly = hy + Math.sin(rot) * mx + Math.cos(rot) * my;
    this.mouth.x = x + lx * s * facing;
    this.mouth.y = y - o.lift + ly * s;
    const ex = hx + 2 + Math.cos(rot) * 13 - Math.sin(rot) * -2, ey = hy + Math.sin(rot) * 13 + Math.cos(rot) * -2;
    this.eye.x = x + ex * s * facing;
    this.eye.y = y - o.lift + ey * s;
  }

  set visible(v: boolean) {
    this.root.visible = v;
  }

  destroy() {
    this.root.destroy({ children: true });
  }
}
