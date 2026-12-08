// The PixiJS battle scene. Full screen, pixel-perfect, and driven by your keystrokes:
// every correct key is a sword flick, every word a strike, and every attack that lands
// while you're typing in rhythm gets parried or deflected.
import { Application, Container, Graphics, Sprite, Texture, TilingSprite } from "pixi.js";
import { buildBiome, glow, GROUND, H, setW, vignette, VH, W, type BiomeLayers } from "./backgrounds";
import { drawText, textWidth } from "./pixelfont";
import {
  BOSSES, ENEMIES, ENEMY_COLOR, ENEMY_STATS, HERO_IDLE, HERO_RUN1, HERO_RUN2, ROSTER,
  spriteCanvas, spritePixels, type BossDef, type BossMove, type EnemyStats, type ProjKind, type SpriteDef,
} from "./sprites";
import { DragonRig, DRAGON_SIZE, dragonPixels } from "./dragon";
import { BIOMES, type BiomeId } from "./story";
import type { Chip } from "./audio";

export interface RunState {
  hp: number;
  maxHp: number;
  gold: number;
  boons: Set<string>;
  revived: boolean;
  stageIndex: number;
}

export interface StageStats {
  kills: number;
  parries: number;
  perfects: number;
  deflects: number;
  hits: number;
  trips: number;
  maxCombo: number;
  gold: number;
  dmgTaken: number;
  ultras: number;
}

interface Tex { n: Texture; w: Texture; px: { x: number; y: number; color: number }[]; def: SpriteDef }

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: number; size: number;
  grav: number; drag: number; bounce: number; glow: number; fade: boolean;
  home?: boolean;
}

interface Float { text: string; x: number; y: number; vy: number; life: number; max: number; color: number; scale: number }

interface Enemy {
  id: number; kind: string; st: EnemyStats; x: number; y: number; side: -1 | 1;
  hp: number; maxHp: number; dmg: number; elite: boolean; isBoss: boolean; scale: number;
  state: "enter" | "idle" | "attack" | "recoil" | "dead";
  atk: string; stateT: number; windup: number; windupT: number; resolved: boolean; parried: boolean;
  flashT: number; vx: number; bob: number; slot: number; shield: boolean; atkCount: number;
  ox: number; oy: number;
  staggerT: number; breakNeed: number; breakLeft: number; breakDur: number;
  boss?: BossState; rig?: DragonRig; stepN?: number;
  sprite: Sprite; flash: Sprite; tex: Tex;
}

interface BossState {
  def: BossDef; move: BossMove; idx: number; step: number; phase: number; parried: number;
  lift: number; mouth: number; aim: number;
}

interface Proj {
  kind: ProjKind; x0: number; y0: number; x1: number; y1: number; x: number; y: number;
  t: number; dur: number; arc: number; owner: Enemy | null; target: Enemy | null;
  dmg: number; deflected: boolean; done: boolean; big: boolean;
}

interface Wave { x: number; y: number; tx: number; target: Enemy; dmg: number; crit: boolean; dir: number; t: number }
interface Chest { x: number; y: number; vy: number; t: number; sprite: Sprite; opened: boolean }
interface Volley { kind: ProjKind; left: number; next: number }

const CHEST: SpriteDef = [
  "..kkkkkkkk..",
  ".khhhhhhhhk.",
  "kHhhhYYhhhHk",
  "kkkkkYYkkkkk",
  "khhhhkkhhhhk",
  "kHhhhhhhhhHk",
  "kHhhhhhhhhHk",
  ".kkkkkkkkkk.",
];

const PX = 2; // characters are drawn at 2x over the 1x world
const PARRY_WORDS = ["PARRY!", "CLANG!", "DENIED!", "BLOCKED!", "NOPE!", "TING!"];
const PROJ_DMG: Record<ProjKind, number> = { arrow: 2, bomb: 4, fireball: 3, cannon: 4, icicle: 2, bolt: 3, rock: 3, meteor: 4, lightning: 4, flame: 6 };
// silent stand-in for the title demo; every method (including at()) returns itself so calls chain
const NOOP: Chip = new Proxy({} as Chip, { get: () => () => NOOP });
const BIG = new Set(["golem", "yeti", "orc", "boar", "tentacle", "knight"]);

let nextId = 1;
/** boss aura color by phase */
const b2c = (phase: number) => [0xb13e53, 0xef7d57, 0xff3b3b][phase] ?? 0xb13e53;

export class Engine {
  app!: Application;
  host!: HTMLElement;
  world = new Container();
  entities = new Container();
  fx = new Graphics();
  lightLayer = new Container();
  overlay = new Graphics();
  hud = new Graphics();
  sky!: Sprite;
  far!: TilingSprite;
  mid!: TilingSprite;
  ground!: TilingSprite;
  vig!: Sprite;
  glowTex!: Texture;
  lights: Sprite[] = [];
  lightIdx = 0;
  tex: Record<string, Tex> = {};
  biomeCache: Partial<Record<BiomeId, { layers: BiomeLayers; t: { sky: Texture; far: Texture; mid: Texture; ground: Texture } }>> = {};
  biome: BiomeId = "forest";
  ambient: BiomeLayers["ambient"] = "leaves";
  ro: ResizeObserver | null = null;

  hero = {
    x: W / 2, y: GROUND, state: "idle" as "idle" | "trip" | "hurt" | "dead" | "victory",
    stateT: 0, facing: 1 as 1 | -1, swordA: -1.1, swingFrom: 0, swingTo: 0, swingT: 0, swingDur: 0,
    spin: false, flashT: 0, lunge: 0, runT: 0, jumpT: 0, blockT: 0, jab: 1,
    sprite: null as unknown as Sprite, flash: null as unknown as Sprite,
  };
  enemies: Enemy[] = [];
  parts: Particle[] = [];
  floats: Float[] = [];
  waves: Wave[] = [];
  projs: Proj[] = [];
  volleys: Volley[] = [];
  chests: Chest[] = [];

  time = 0;
  camX = 0;
  walkUntil = 0;
  shake = 0;
  hitstop = 0;
  slowmo = 1;
  flashA = 0;
  flashColor = 0xffffff;
  mode: "attract" | "play" | "finale" | "dead" = "attract";
  combo = 0;
  fury = 0;
  lastCorrectKey = -10;
  lastKeyReal = 0;
  keyInterval = 0.3; // EMA of seconds between correct keys -> drives pacing
  wordTime = 1.1; // EMA of seconds per word -> sizes guard-break windows
  lastWordReal = 0;
  bossDown = false;
  /** an uncorrected typo leaves the hero off balance: no parries until it's fixed */
  exposed = false;
  typoCooldown = 0;
  lastSpawnT = 0;
  started = false;
  demoT = 0;
  demoKeys = 0;
  stats: StageStats = this.freshStats();
  run: RunState = { hp: 50, maxHp: 50, gold: 0, boons: new Set(), revived: false, stageIndex: 0 };

  onHud: () => void = () => {};
  onDeath: () => void = () => {};
  onBossDown: () => void = () => {};
  chip: Chip;

  constructor(chip: Chip) {
    this.chip = chip;
  }

  private freshStats(): StageStats {
    return { kills: 0, parries: 0, perfects: 0, deflects: 0, hits: 0, trips: 0, maxCombo: 0, gold: 0, dmgTaken: 0, ultras: 0 };
  }

  /** sound effects are silent during the title-screen demo */
  private get s(): Chip {
    return this.mode === "attract" ? NOOP : this.chip;
  }

  /** sound effects positioned where they happen on screen */
  private sx(x: number): Chip {
    return this.s.at((x - W / 2) / (W / 2));
  }

  /** typing speed in chars/sec */
  get pace() {
    return 1 / this.keyInterval;
  }

  static async create(host: HTMLElement, chip: Chip) {
    const e = new Engine(chip);
    e.host = host;
    const app = new Application();
    await app.init({ width: W, height: VH, background: "#0b0a12", antialias: false, resolution: 1, preference: "webgl" });
    e.app = app;
    app.canvas.classList.add("game-canvas");
    host.appendChild(app.canvas);
    e.setup();
    e.resize();
    e.ro = new ResizeObserver(() => e.resize());
    e.ro.observe(host);
    app.ticker.add((t) => e.update(Math.min(t.deltaMS / 1000, 0.05)));
    return e;
  }

  destroy() {
    this.ro?.disconnect();
    this.app.destroy(true, { children: true, texture: true });
  }

  /** Keep the logical height fixed and widen the world to fill any screen shape. */
  resize() {
    const r = this.host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const scale = r.height / VH;
    const w = Math.max(300, Math.min(1100, Math.round(r.width / scale)));
    const dx = (w - W) / 2;
    setW(w);
    this.app.renderer.resize(w, VH);
    for (const t of [this.far, this.mid, this.ground]) t.width = w;
    this.vig.width = w;
    this.vig.height = VH;
    this.hero.x = Math.round(w / 2);
    for (const e of this.enemies) e.x += dx;
    for (const c of this.chests) c.x += dx;
  }

  private mkTex(def: SpriteDef): Tex {
    const n = Texture.from(spriteCanvas(def));
    const w = Texture.from(spriteCanvas(def, true));
    n.source.scaleMode = "nearest";
    w.source.scaleMode = "nearest";
    return { n, w, px: spritePixels(def), def };
  }

  private setup() {
    for (const [k, def] of Object.entries(ENEMIES)) this.tex[k] = this.mkTex(def);
    this.tex.heroIdle = this.mkTex(HERO_IDLE);
    this.tex.heroRun1 = this.mkTex(HERO_RUN1);
    this.tex.heroRun2 = this.mkTex(HERO_RUN2);
    this.tex.chest = this.mkTex(CHEST);
    this.tex.dragon = { n: Texture.EMPTY, w: Texture.EMPTY, px: dragonPixels(), def: Array(DRAGON_SIZE.h).fill(".".repeat(DRAGON_SIZE.w)) };
    this.glowTex = Texture.from(glow());

    const blank = Texture.EMPTY;
    this.sky = new Sprite(blank);
    this.far = new TilingSprite({ texture: blank, width: W, height: H });
    this.mid = new TilingSprite({ texture: blank, width: W, height: H });
    this.ground = new TilingSprite({ texture: blank, width: W, height: VH });
    this.vig = new Sprite(Texture.from(vignette()));

    const h = this.hero;
    h.sprite = new Sprite(this.tex.heroIdle.n);
    h.sprite.anchor.set(0.5, 1);
    h.flash = new Sprite(this.tex.heroIdle.w);
    h.flash.anchor.set(0.5, 1);
    h.flash.visible = false;

    this.lightLayer.blendMode = "add";
    this.world.addChild(this.sky, this.far, this.mid, this.ground, this.entities, this.fx, this.lightLayer, this.vig);
    this.entities.addChild(h.sprite, h.flash);
    this.app.stage.addChild(this.world, this.overlay, this.hud);
    this.setBiome("forest");
  }

  setBiome(id: BiomeId) {
    this.biome = id;
    let c = this.biomeCache[id];
    if (!c) {
      const layers = buildBiome(id);
      const t = {
        sky: Texture.from(layers.sky), far: Texture.from(layers.far),
        mid: Texture.from(layers.mid), ground: Texture.from(layers.ground),
      };
      c = { layers, t };
      this.biomeCache[id] = c;
    }
    this.sky.texture = c.t.sky;
    this.far.texture = c.t.far;
    this.mid.texture = c.t.mid;
    this.ground.texture = c.t.ground;
    this.ambient = c.layers.ambient;
    for (let i = 0; i < 50; i++) this.spawnAmbient(true);
  }

  // ---------------------------------------------------------------- lifecycle

  attract() {
    this.clearEntities();
    this.mode = "attract";
    this.started = true;
    this.run = { hp: 999, maxHp: 999, gold: 0, boons: new Set(), revived: false, stageIndex: 0 };
    this.setBiome("forest");
    this.resetHero();
    this.chip.calm();
  }

  startStage(run: RunState, biome: BiomeId) {
    this.run = run;
    this.clearEntities();
    this.setBiome(biome);
    this.mode = "play";
    this.combo = 0;
    this.fury = 0;
    this.started = false;
    this.lastCorrectKey = -10;
    this.keyInterval = Math.min(this.keyInterval, 0.4);
    this.lastSpawnT = this.time;
    this.stats = this.freshStats();
    this.bossDown = false;
    this.lastWordReal = 0;
    this.exposed = false;
    this.chip.calm();
    this.resetHero();
    this.onHud();
  }

  private resetHero() {
    Object.assign(this.hero, { state: "idle", stateT: 0, facing: 1, swordA: -1.1, swingDur: 0, lunge: 0, jumpT: 0, blockT: 0 });
    this.hero.sprite.rotation = 0;
    this.hero.sprite.tint = 0xffffff;
  }

  private clearEntities() {
    for (const e of this.enemies) { e.sprite.destroy(); e.flash.destroy(); e.rig?.destroy(); }
    for (const c of this.chests) c.sprite.destroy();
    this.enemies = [];
    this.chests = [];
    this.waves = [];
    this.projs = [];
    this.volleys = [];
    this.floats = [];
    this.parts = [];
  }

  pause(p: boolean) {
    if (p) this.app.ticker.stop();
    else this.app.ticker.start();
  }

  private alive() {
    return this.enemies.filter((e) => e.state !== "dead");
  }

  get bossAlive() {
    return this.enemies.some((e) => e.boss && e.state !== "dead");
  }

  // ---------------------------------------------------------------- typing hooks

  /** Every correct keystroke: the blade flicks, chips nearby foes, and keeps your guard up. */
  correctKey() {
    const now = performance.now() / 1000;
    const gap = now - this.lastKeyReal;
    if (gap < 1.5 && gap > 0.01) this.keyInterval = this.keyInterval * 0.88 + gap * 0.12;
    this.lastKeyReal = now;
    this.started = true;
    this.lastCorrectKey = this.time;
    this.fury = Math.min(100, this.fury + 0.55);
    const h = this.hero;
    if (h.state === "dead" || h.state === "victory") return;
    if (h.state === "trip" && h.stateT > 0.2) h.state = "idle";

    const near = this.alive().filter((e) => Math.abs(e.x - h.x) < 70 && !e.isBoss && e.x > 0 && e.x < W);
    if (!near.length && !this.alive().some((e) => e.x > -4 && e.x < W + 4)) this.walkUntil = this.time + 0.45;

    // quick alternating flick (doesn't interrupt big swings)
    if (h.swingDur === 0 || h.swingT > h.swingDur * 0.8) {
      h.jab = -h.jab as 1 | -1;
      this.sx(h.x + h.facing * 14).swing("jab");
      if (h.jab > 0) this.swing(-1.5, -0.2, 0.07);
      else this.swing(-0.2, -1.4, 0.07);
    }
    if (near.length) {
      near.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x));
      const t = near[0];
      h.facing = t.x < h.x ? -1 : 1;
      const cx = t.x, cy = t.y - (t.tex.def.length * t.scale) / 2;
      if (t.shield) {
        this.burst(cx - h.facing * 6, cy, 2, 0xf4f4f4, 60, 0.15);
      } else {
        t.hp -= 0.34;
        t.flashT = 0.04;
        this.burst(cx - h.facing * 4, cy + (Math.random() - 0.5) * 8, 3, 0xffe96b, 80, 0.18, 0.4);
        if (t.hp <= 0) this.kill(t, false);
      }
    } else {
      const tip = this.swordTip();
      this.part(tip.x, tip.y, (Math.random() - 0.5) * 30, -20 - Math.random() * 20, 0.3, 0xffe96b, 1, { glow: 0.4 });
      // your rhythm wears the boss down: every key nicks it from afar
      const b = this.enemies.find((e) => e.boss && e.state !== "dead" && e.state !== "enter");
      if (b) {
        b.hp -= 0.3 * (b.staggerT > 0 ? 2 : 1);
        b.flashT = Math.max(b.flashT, 0.03);
        const cy = b.y - (b.tex.def.length * b.scale) / 2;
        this.burst(b.x - (b.x - h.x) * 0.25 + (Math.random() - 0.5) * 16, cy + (Math.random() - 0.5) * 20, 2, 0xffe96b, 60, 0.2, 0.4);
        this.checkPhase(b);
        if (b.hp <= 0) this.kill(b, false);
      }
    }
  }

  wordComplete(len: number, perfect: boolean) {
    if ((this.mode !== "play" && this.mode !== "attract") || this.hero.state === "dead") return;
    const b = this.run.boons;
    this.combo++;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    if (perfect) this.fury = Math.min(100, this.fury + 4);
    const now = performance.now() / 1000;
    const gap = now - this.lastWordReal;
    if (this.lastWordReal && gap > 0.15 && gap < 4) this.wordTime = this.wordTime * 0.8 + gap * 0.2;
    this.lastWordReal = now;

    // words chip away at guard breaks
    const breaking = this.alive().filter((e) => e.state === "attack" && e.atk === "heavy" && !e.resolved);
    for (const e of breaking) {
      e.breakLeft--;
      const top = e.y - this.height(e) - 10;
      this.burst(e.x, top + 8, 10, 0x73eff7, 90, 0.3, 0.6);
      this.sx(e.x).parry();
    }
    if (this.fury >= 100) return this.ultra();

    const comboStep = b.has("momentum") ? 5 : 10;
    let dmg = 1 + (perfect ? 1 : 0) + (perfect && b.has("whetstone") ? 1 : 0) + Math.floor(this.combo / comboStep);
    const crit = perfect && this.combo >= 5;
    const long = len >= (b.has("whirlwind") ? 6 : 8);
    if (crit) dmg += 1;

    const alive = this.alive().filter((e) => e.x > -8 && e.x < W + 8);
    alive.sort((a, c) => Math.abs(a.x - this.hero.x) - Math.abs(c.x - this.hero.x));
    const target = breaking.find((e) => e.state !== "dead") ?? alive[0];
    const h = this.hero;
    if (target) h.facing = target.x < h.x ? -1 : 1;
    if (h.state === "trip" || h.state === "hurt") h.state = "idle";

    if (long) {
      h.spin = true;
      this.swing(-Math.PI, Math.PI * 1.2, 0.26);
    } else {
      h.spin = false;
      if (this.combo % 2) this.swing(-2.3, 0.9, 0.14);
      else this.swing(1.0, -2.0, 0.14);
    }
    h.lunge = 5;
    this.sx(target ? target.x : h.x).slash(this.combo, perfect);
    this.sx(h.x + h.facing * 20).swing(long ? "spin" : "strike");

    if (!target) {
      this.burst(h.x + h.facing * 26, h.y - 18, 8, 0xf4f4f4, 60, 0.25);
      this.walkUntil = this.time + 0.5;
      return;
    }

    if (long) {
      const near = alive.filter((e) => Math.abs(e.x - h.x) < 96);
      if (!near.includes(target)) near.push(target);
      this.ring(h.x, h.y - 16, 0xffe96b, 40);
      near.forEach((e, i) => {
        if (Math.abs(e.x - h.x) < 72 && !e.rig) this.hitEnemy(e, dmg, crit, i === 0);
        else this.waves.push({ x: h.x, y: h.y - 18, tx: e.x, target: e, dmg, crit, dir: e.x < h.x ? -1 : 1, t: 0 });
      });
    } else if (Math.abs(target.x - h.x) < 70 && !target.rig) {
      this.hitEnemy(target, dmg, crit, true);
    } else {
      this.waves.push({ x: h.x + h.facing * 16, y: h.y - 18, tx: target.x, target, dmg, crit, dir: target.x < h.x ? -1 : 1, t: 0 });
    }
    this.onHud();
  }

  /** Fury full: the next word unleashes a screen-wide blade storm. */
  private ultra() {
    const h = this.hero;
    this.fury = 0;
    this.stats.ultras++;
    h.jumpT = 0.0001;
    h.spin = true;
    this.swing(-Math.PI, Math.PI * 5, 0.7);
    this.banner("BLADE STORM!", 0xffe96b);
    this.flash(0xffffff, 0.9);
    this.shake = 8;
    this.s.finisher();
    this.ring(h.x, h.y - 20, 0xffe96b, 90);
    this.ring(h.x, h.y - 20, 0x73eff7, 60);
    for (const p of this.projs) if (!p.deflected) { p.done = true; this.burst(p.x, p.y, 10, 0xffe96b, 90, 0.4, 0.8); }
    const targets = this.alive();
    targets.forEach((e, i) =>
      setTimeout(() => {
        if (e.state === "dead") return;
        e.shield = false;
        const cy = e.y - (e.tex.def.length * e.scale) / 2;
        for (let k = 0; k < 14; k++) this.part(e.x + (k - 7) * 3, cy + (k - 7) * 2, 0, 0, 0.25, k % 2 ? 0xffffff : 0x73eff7, 2, { glow: 0.4 });
        this.hitEnemy(e, e.boss ? Math.max(8, Math.round(e.maxHp * 0.07)) : 5, true, false);
      }, 120 + i * 70),
    );
    this.onHud();
  }

  typo() {
    if (this.mode !== "play" || this.hero.state === "dead") return;
    this.started = true;
    this.stats.trips++;
    const brokeCombo = this.combo >= 3;
    this.combo = 0;
    this.fury = Math.max(0, this.fury - 12);
    const h = this.hero;
    h.state = "trip";
    h.stateT = 0;
    this.s.trip(brokeCombo);
    this.shake = Math.max(this.shake, 2);
    for (let i = 0; i < 10; i++)
      this.part(h.x + (Math.random() - 0.5) * 20, GROUND - 1, (Math.random() - 0.5) * 50, -Math.random() * 40, 0.5, this.dustColor(), 1 + (Math.random() < 0.3 ? 1 : 0), { grav: 60 });
    if (this.typoCooldown <= 0) {
      const msgs = BIOMES[this.biome].trip;
      this.float(msgs[Math.floor(Math.random() * msgs.length)], h.x, h.y - 52, 0xff5a6e, 1);
      // a nearby enemy exploits the stumble
      const adj = this.alive().filter((e) => e.state === "idle" && e.slot <= 1 && Math.abs(e.x - h.x) < 72 && !e.isBoss && e.st.style !== "ranged" && e.st.style !== "summon");
      const saved = this.run.boons.has("surefoot") && Math.random() < 0.5;
      if (adj.length && !saved) {
        const e = adj[Math.floor(Math.random() * adj.length)];
        this.beginAttack(e, "cheap");
      }
      this.typoCooldown = 0.9;
    }
    this.onHud();
  }

  // ---------------------------------------------------------------- spawning

  spawn(kind: string, count: number, mod?: string) {
    if (kind === "chest") return this.dropChest();
    if (kind === "boss") return this.spawnBoss();
    const hazard: Record<string, ProjKind> = {
      arrows: "arrow", bombs: "bomb", cannon: "cannon", rocks: "rock", meteors: "meteor",
      icicles: "icicle", lightning: "lightning", bolts: "bolt",
    };
    if (hazard[kind]) {
      this.volleys.push({ kind: hazard[kind], left: count, next: this.time + 0.4 });
      if (kind === "meteors" || kind === "rocks") this.shake = Math.max(this.shake, 4);
      return;
    }
    const st = ENEMY_STATS[kind];
    if (!st) return;
    const si = this.run.stageIndex;
    this.lastSpawnT = this.time;
    let spawnSide = 0;
    for (let i = 0; i < count; i++) {
      const isBoss = false;
      const elite = mod === "elite";
      const scale = elite && !isBoss ? 3 : PX;
      const side: -1 | 1 = isBoss ? 1 : Math.random() < 0.5 ? -1 : 1;
      spawnSide = side;
      const t = this.tex[kind];
      const sp = new Sprite(t.n);
      sp.anchor.set(0.5, 1);
      const fl = new Sprite(t.w);
      fl.anchor.set(0.5, 1);
      fl.visible = false;
      this.entities.addChildAt(fl, 0);
      this.entities.addChildAt(sp, 0);
      const x = side < 0 ? -30 - i * 34 : W + 30 + i * 34;
      let hp = st.hp + Math.floor(si / 2);
      if (elite) hp = st.hp * 4 + si * 3;
      const flyY = st.style === "ranged" ? GROUND - 70 : GROUND - 60;
      const e: Enemy = {
        id: nextId++, kind, st, x, y: st.flier ? flyY - Math.random() * 30 : GROUND, side,
        hp, maxHp: hp, dmg: Math.round(st.dmg * (1 + si * 0.25) * (elite ? 1.4 : 1)), elite, isBoss, scale,
        state: "enter", atk: st.style, stateT: 0,
        windup: st.windup * (elite ? 1.1 : 1) * Math.max(0.75, 1 - si * 0.05) * (this.run.boons.has("hawkeye") ? 1.3 : 1),
        windupT: -Math.random() * 1.2, resolved: false, parried: false,
        flashT: 0, vx: 0, bob: Math.random() * 6, slot: 0, shield: !!st.shield, atkCount: 0, ox: 0, oy: 0,
        staggerT: 0, breakNeed: 0, breakLeft: 0, breakDur: 0,
        sprite: sp, flash: fl, tex: t,
      };
      this.enemies.push(e);
      if (elite) {
        this.banner(st.name, 0xff5a6e);
        this.s.at(side).roar();
        this.shake = 7;
      }
    }
    if (!mod) this.s.at(spawnSide * 0.9).spawn();
    // keep the array from growing forever
    if (this.enemies.length > 60) {
      const dead = this.enemies.filter((e) => e.state === "dead").slice(0, 30);
      for (const d of dead) { d.sprite.destroy(); d.flash.destroy(); }
      this.enemies = this.enemies.filter((e) => !dead.includes(e));
    }
  }

  /** The land's champion arrives. Its health is sized to your typing speed so the duel always lasts. */
  private spawnBoss() {
    if (this.enemies.some((e) => e.boss)) return;
    const def = BOSSES[this.biome];
    const st = ENEMY_STATS[def.kind];
    const si = this.run.stageIndex;
    const t = this.tex[def.kind];
    const dragon = def.kind === "dragon";
    const sp = new Sprite(t.n);
    sp.anchor.set(0.5, 1);
    const fl = new Sprite(t.w);
    fl.anchor.set(0.5, 1);
    fl.visible = false;
    this.entities.addChildAt(fl, 0);
    this.entities.addChildAt(sp, 0);
    const cps = Math.max(2.5, Math.min(12, this.pace));
    const dps = (cps / 6) * 2.6 + cps * 0.3;
    const hp = Math.round(dps * (30 + si * 5) * (def.long ?? 1));
    const e: Enemy = {
      id: nextId++, kind: def.kind, st: { ...st, name: def.name }, x: W + 80, y: GROUND, side: 1,
      hp, maxHp: hp, dmg: Math.round(st.dmg * (1 + si * 0.25) * 1.2), elite: true, isBoss: true, scale: dragon ? 2 : 4,
      state: "enter", atk: "boss", stateT: 0,
      windup: (dragon ? 2.3 : 2.5) * (this.run.boons.has("hawkeye") ? 1.3 : 1),
      windupT: -1.2, resolved: false, parried: false,
      flashT: 0, vx: 0, bob: 0, slot: 0, shield: false, atkCount: 0, ox: 0, oy: 0,
      staggerT: 0, breakNeed: 0, breakLeft: 0, breakDur: 0,
      boss: { def, move: def.moves[0], idx: -1, step: 0, phase: 0, parried: 0, lift: 0, mouth: 0, aim: 0 },
      sprite: sp, flash: fl, tex: t,
    };
    if (dragon) {
      sp.visible = false;
      e.rig = new DragonRig(2);
      this.entities.addChildAt(e.rig.root, 0);
      e.boss!.lift = 60;
    }
    this.enemies.push(e);
    this.shake = 3;
    // music dips, then the reveal
    const d = this.chip.bossIntro();
    setTimeout(() => {
      if (e.state === "dead" || this.mode !== "play") return;
      this.banner(def.name, 0xff5a6e);
      this.float("BOSS", W / 2, 84, 0xffcd75, 2);
      this.shake = 16;
      this.hitstop = 0.14;
      this.flash(0xffffff, 0.8);
      setTimeout(() => this.flash(0xb13e53, 0.6), 90);
      this.ring(this.hero.x, GROUND - 4, 0xb13e53, 90);
      for (let i = 0; i < 40; i++) this.part(Math.random() * W, GROUND - 1, (Math.random() - 0.5) * 60, -40 - Math.random() * 90, 0.9, this.dustColor(), 2, { grav: 200 });
      this.sx(e.x).roar();
      this.chip.play("boss");
      this.chip.setIntensity(2);
    }, d * 1000);
  }

  private height(e: Enemy) {
    return e.tex.def.length * e.scale + (e.rig ? 24 + (e.boss?.lift ?? 0) : 0);
  }

  private checkPhase(e: Enemy) {
    const b = e.boss;
    if (!b || e.hp <= 0) return;
    const ph = e.hp < e.maxHp * 0.33 ? 2 : e.hp < e.maxHp * 0.66 ? 1 : 0;
    if (ph <= b.phase) return;
    b.phase = ph;
    this.banner(ph === 1 ? "ENRAGED!" : "BERSERK!", 0xff3b3b);
    this.sx(e.x).roar();
    this.shake = 10;
    this.flash(0xb13e53, 0.7);
    this.ring(e.x, e.y - this.height(e) / 2, 0xff3b3b, 70);
    e.staggerT = 0;
    e.windupT = e.windup * 0.5;
    if (this.alive().length < 7) this.spawn(b.def.minion, ph);
    if (ph === 2) this.volleys.push({ kind: b.def.hazard, left: 4, next: this.time + 0.6 });
    this.chip.setIntensity(3);
  }

  private dropChest() {
    const sp = new Sprite(this.tex.chest.n);
    sp.anchor.set(0.5, 1);
    sp.scale.set(PX);
    this.entities.addChild(sp);
    const x = this.hero.x + (Math.random() < 0.5 ? -1 : 1) * (70 + Math.random() * 50);
    this.chests.push({ x, y: -10, vy: 0, t: 0, sprite: sp, opened: false });
  }

  /** Stage complete: an epic finisher wipes every remaining foe. */
  finish(done: () => void) {
    this.mode = "finale";
    const h = this.hero;
    h.state = "victory";
    h.spin = true;
    h.jumpT = 0.0001;
    this.swing(-Math.PI, Math.PI * 3, 0.6);
    this.chip.finisher();
    this.ring(h.x, h.y - 16, 0xffe96b, 70);
    this.ring(h.x, h.y - 16, 0xf4f4f4, 45);
    this.flash(0xffffff, 0.6);
    this.banner("STAGE CLEAR", 0xffe96b);
    for (const p of this.projs) p.done = true;
    this.volleys = [];
    const alive = this.alive();
    alive.forEach((e, i) => setTimeout(() => this.kill(e, true), 120 + i * 90));
    for (const c of this.chests) if (!c.opened) this.openChest(c);
    setTimeout(done, 1700 + alive.length * 90);
  }

  // ---------------------------------------------------------------- combat

  private swing(from: number, to: number, dur: number) {
    const h = this.hero;
    h.swingFrom = from; h.swingTo = to; h.swingT = 0; h.swingDur = dur;
  }

  private parryWindow() {
    return Math.max(0.3, Math.min(0.8, this.keyInterval * 2.3)) * (this.run.boons.has("steady") ? 1.4 : 1);
  }
  /** how hard enemies push: faster typists get faster enemies (and more parries) */
  private aggro() {
    return Math.max(0.6, Math.min(1.5, 4.2 / this.pace));
  }

  private canParry() {
    const h = this.hero;
    return this.started && !this.exposed && h.state !== "trip" && h.state !== "dead" && this.time - this.lastCorrectKey < this.parryWindow();
  }
  private isPerfect() {
    return this.time - this.lastCorrectKey < 0.12;
  }

  private hitEnemy(e: Enemy, dmg: number, crit: boolean, main: boolean) {
    if (e.state === "dead") return;
    const cx = e.x, cy = e.y - (e.tex.def.length * e.scale) / 2;
    if (e.shield) {
      e.shield = false;
      e.flashT = 0.12;
      e.vx = (e.x < this.hero.x ? -1 : 1) * 70;
      this.burst(cx, cy, 18, 0x94b0c2, 120, 0.4, 0.5);
      this.float("SHIELD BROKEN", cx, cy - 16, 0x94b0c2, 1);
      this.sx(e.x).hit(false, "knight");
      if (main) this.hitstop = 0.05;
      return;
    }
    if (e.staggerT > 0) dmg *= 2;
    e.hp -= dmg;
    e.flashT = 0.09;
    const dir = e.x < this.hero.x ? -1 : 1;
    if (!e.isBoss && !e.elite) e.vx = dir * (crit ? 140 : 90);
    if (e.state === "attack" && !e.resolved && !e.boss && e.atk !== "slam" && e.atk !== "heavy") { e.state = "recoil"; e.stateT = 0; }
    if (!e.boss) e.windupT = Math.min(e.windupT, e.windup * 0.4);
    this.burst(cx, cy, crit ? 14 : 8, 0xffe96b, 110, 0.35, 0.8);
    this.burst(cx, cy, crit ? 12 : 6, ENEMY_COLOR[e.kind] ?? 0xffffff, 80, 0.5);
    this.float((crit ? "CRIT " : "") + dmg, cx, cy - 10 - e.scale * 4, crit ? 0xffe96b : 0xf4f4f4, crit ? 2 : 1);
    this.light(cx, cy, 28, 0xffe96b, 0.8);
    if (main) {
      this.hitstop = Math.max(this.hitstop, crit ? 0.07 : 0.035);
      this.shake = Math.max(this.shake, crit ? 4 : 2);
    }
    this.sx(e.x).hit(crit, e.kind);
    this.checkPhase(e);
    if (e.hp <= 0) this.kill(e, false);
  }

  private kill(e: Enemy, finisher: boolean) {
    if (e.state === "dead") return;
    e.state = "dead";
    e.sprite.visible = false;
    e.flash.visible = false;
    if (e.rig) e.rig.visible = false;
    const sc = e.scale;
    const w = e.tex.def[0].length, hgt = e.tex.def.length;
    const ox = e.x - (w * sc) / 2, oy = e.y - hgt * sc - (e.boss?.lift ?? 0);
    const flip = e.x < this.hero.x ? 1 : -1;
    const big = e.isBoss || e.elite;
    // shatter the sprite into its own pixels
    for (const p of e.tex.px) {
      const px = flip > 0 ? p.x : w - 1 - p.x;
      const x = ox + px * sc, y = oy + p.y * sc;
      const ang = Math.atan2(y - (oy + (hgt * sc) / 2), x - e.x) + (Math.random() - 0.5) * 0.8;
      const sp = (big ? 130 : 60) + Math.random() * 90;
      this.part(x, y, Math.cos(ang) * sp + (e.x < this.hero.x ? -30 : 30), Math.sin(ang) * sp - 60, 0.8 + Math.random() * 0.9, p.color, sc, { grav: 220, bounce: 0.45, drag: 0.5, fade: true });
    }
    this.light(e.x, e.y - (hgt * sc) / 2, big ? 140 : 50, ENEMY_COLOR[e.kind] ?? 0xffffff, 1);
    this.ring(e.x, e.y - (hgt * sc) / 2, 0xffffff, big ? 80 : 24);
    const g = Math.round(e.st.gold * 0.5 * (e.elite && !e.isBoss ? 6 : 1) * (this.run.boons.has("greed") ? 1.6 : 1));
    this.run.gold += g;
    this.stats.gold += g;
    for (let i = 0; i < Math.min(g, 16); i++)
      this.part(e.x, e.y - 12, (Math.random() - 0.5) * 80, -80 - Math.random() * 60, 1.6, 0xffcd75, 2, { grav: 260, bounce: 0.5, home: true, glow: 0.3 });
    this.stats.kills++;
    this.fury = Math.min(100, this.fury + (big ? 20 : 1.5));
    if (this.run.boons.has("vampire") && this.run.hp > 0 && (e.boss || this.stats.kills % 6 === 0)) this.heal(e.boss ? 6 : 1);
    if (!finisher) {
      this.hitstop = Math.max(this.hitstop, big ? 0.35 : 0.06);
      this.shake = Math.max(this.shake, big ? 10 : 3);
    }
    if (big) {
      this.flash(0xffffff, 1);
      this.slowmo = 0.25;
      if (!finisher) this.banner(e.boss ? "VICTORY!" : e.st.name + " DOWN", 0xffe96b);
    }
    if (e.boss && !this.bossDown) {
      this.bossDown = true;
      this.slowmo = 0.15;
      this.hitstop = 0.5;
      this.shake = 14;
      for (let i = 0; i < 5; i++) setTimeout(() => this.ring(e.x + (Math.random() - 0.5) * 40, e.y - hgt * sc / 2 + (Math.random() - 0.5) * 30, i % 2 ? 0xffe96b : 0xffffff, 50 + i * 15), i * 140);
      this.volleys = [];
      for (const p of this.projs) if (!p.deflected) p.done = true;
      this.chip.bossDeath();
      setTimeout(() => this.onBossDown(), 1500);
    }
    this.sx(e.x).kill(big, e.kind);
    this.onHud();
  }

  private heal(n: number) {
    this.run.hp = Math.min(this.run.maxHp, this.run.hp + n);
    this.float("+" + n, this.hero.x + 12, this.hero.y - 46, 0xa7f070, 1);
  }

  /** a direct (non-projectile) attack reaches the hero. Returns true if parried. */
  private strike(e: Enemy, cheap: boolean, dmgOverride?: number) {
    const h = this.hero;
    if (h.state === "dead" || (this.mode !== "play" && this.mode !== "attract")) return false;
    const mx = e.rig ? h.x + 18 : (e.x + h.x) / 2, my = e.rig ? h.y - 24 : (e.y + h.y) / 2 - 16;
    if (!cheap && this.canParry()) {
      const perfect = this.isPerfect();
      this.parryFx(mx, my, perfect, e.x < h.x ? -1 : 1);
      e.parried = true;
      if (!e.boss) e.vx = (e.x < h.x ? -1 : 1) * (e.elite ? 60 : 140);
      if (perfect) setTimeout(() => this.hitEnemy(e, 2, true, false), 80);
      if (this.run.boons.has("riposte")) setTimeout(() => this.hitEnemy(e, 1, false, false), 140);
      return true;
    }
    this.hurtHero(dmgOverride ?? (cheap ? Math.ceil(e.dmg / 2) : e.dmg));
    if (this.run.boons.has("thorns")) setTimeout(() => this.hitEnemy(e, 2, false, false), 60);
    return false;
  }

  private parryFx(x: number, y: number, perfect: boolean, from: -1 | 1) {
    const h = this.hero;
    this.stats.parries++;
    if (perfect) this.stats.perfects++;
    this.fury = Math.min(100, this.fury + (perfect ? 8 : 5));
    h.facing = from;
    h.blockT = 0.18;
    this.swing(-1.9, -0.6, 0.1);
    this.burst(x, y, perfect ? 34 : 22, 0xffe96b, perfect ? 220 : 170, 0.4, 1);
    this.burst(x, y, 8, 0xffffff, 100, 0.2, 1);
    this.light(x, y, perfect ? 70 : 44, perfect ? 0x73eff7 : 0xffe96b, 1);
    if (perfect) {
      this.float("PERFECT!", x, y - 22, 0x73eff7, 2);
      this.slowmo = 0.35;
      this.flash(0x73eff7, 0.35);
      this.ring(x, y, 0x73eff7, 30);
    } else this.float(PARRY_WORDS[Math.floor(Math.random() * PARRY_WORDS.length)], x, y - 18, 0xffe96b, 1);
    this.shake = Math.max(this.shake, perfect ? 4 : 2);
    this.hitstop = Math.max(this.hitstop, perfect ? 0.08 : 0.04);
    this.sx(x).parry();
    this.sx(x).swing("block");
    this.onHud();
  }

  private hurtHero(dmg: number) {
    const h = this.hero;
    if (this.mode === "attract") {
      h.state = "hurt"; h.stateT = 0; h.flashT = 0.1;
      return;
    }
    this.stats.hits++;
    this.stats.dmgTaken += dmg;
    this.run.hp -= dmg;
    h.state = "hurt";
    h.stateT = 0;
    h.flashT = 0.12;
    this.combo = Math.max(0, Math.floor(this.combo / 2));
    this.burst(h.x, h.y - 16, 18, 0xb13e53, 110, 0.5);
    this.float("-" + dmg, h.x, h.y - 44, 0xff3b3b, 2);
    this.shake = Math.max(this.shake, 5);
    this.flash(0xb13e53, 0.35);
    this.sx(h.x).hurt();
    if (this.run.hp <= 0) this.die();
    this.onHud();
  }

  private beginAttack(e: Enemy, override?: string) {
    e.state = "attack";
    e.atk = override ?? e.st.style;
    e.stateT = 0;
    e.resolved = false;
    e.parried = false;
    e.ox = e.x;
    e.oy = e.y;
    e.atkCount++;
    const b = e.boss;
    if (b) {
      b.idx++;
      let m = b.def.moves[b.idx % b.def.moves.length];
      if (m === "summon" && this.alive().length > 6) m = "barrage";
      b.move = m;
      b.step = 0;
      b.parried = 0;
      e.atk = m === "heavy" ? "heavy" : m === "slam" ? "slam" : "boss";
    } else if (!override && e.st.heavy && e.atkCount % 3 === 0) e.atk = "heavy";
    if (e.atk === "heavy") this.setupBreak(e);
    else if (["melee", "cheap", "slam", "charge", "swoop"].includes(e.atk)) this.sx(e.x).enemyAttack(e.kind);
  }

  /** Guard break: an unparryable blow. Finish enough words before it lands to interrupt it. */
  private setupBreak(e: Enemy) {
    const steady = this.run.boons.has("steady") ? 1 : 0;
    const need = Math.max(1, (e.boss ? 2 + (e.boss.phase >= 2 ? 1 : 0) : 1) - steady);
    e.breakNeed = e.breakLeft = need;
    e.breakDur = Math.max(1.0, need * this.wordTime * (e.boss ? 1.12 : 1.3) + 0.3);
    this.float(e.boss ? "GUARD BREAK!" : "HEAVY!", e.x, e.y - this.height(e) - 42, 0xff5a6e, e.boss ? 2 : 1);
    if (e.boss) this.sx(e.x).roar();
    else this.sx(e.x).enemyAttack(e.kind);
  }

  private interrupt(e: Enemy) {
    const cy = e.y - this.height(e) / 2;
    this.float("INTERRUPTED!", e.x, cy - 20, 0x73eff7, 2);
    this.stats.parries++;
    this.stats.perfects++;
    this.fury = Math.min(100, this.fury + 10);
    e.staggerT = e.boss ? 2.8 : 1.6;
    this.flash(0x73eff7, 0.5);
    this.slowmo = 0.35;
    this.shake = Math.max(this.shake, 6);
    this.ring(e.x, cy, 0x73eff7, 50);
    this.burst(e.x, cy, 30, 0x73eff7, 180, 0.5, 1);
    this.sx(e.x).parry();
    this.sx(e.x).finisher();
    if (e.boss) this.banner("STAGGERED!", 0x73eff7);
    this.hitEnemy(e, 2, true, true);
    if (e.state !== "dead") this.recoil(e, e.boss ? 1.2 : 0.9);
  }

  private crush(e: Enemy) {
    const h = this.hero;
    const dmg = Math.round(e.dmg * 1.6);
    this.float("CRUSHED!", h.x, h.y - 60, 0xff3b3b, 2);
    for (let i = 0; i < 30; i++) this.part(h.x + (Math.random() - 0.5) * 40, GROUND - 1, (Math.random() - 0.5) * 260, -Math.random() * 120, 0.7, this.dustColor(), 2, { grav: 220 });
    this.ring(h.x, GROUND - 4, 0xff3b3b, 40);
    this.shake = 12;
    this.hitstop = 0.12;
    this.sx(e.x).impact(e.boss ? 1.3 : 0.8);
    h.state = "trip";
    h.stateT = 0;
    this.hurtHero(dmg);
  }

  /** run one frame of an enemy's attack */
  private attackStep(e: Enemy, dt: number) {
    const h = this.hero;
    const toHero = h.x > e.x ? 1 : -1;
    const k = e.stateT;
    switch (e.atk) {
      case "cheap":
      case "melee": {
        const dur = 0.22;
        e.x += toHero * 70 * dt * (k < dur / 2 ? 1 : -1);
        if (!e.resolved && k >= dur / 2) { e.resolved = true; this.strike(e, e.atk === "cheap"); }
        if (k >= dur) this.recoil(e, 0.3);
        break;
      }
      case "slam": {
        const dur = 0.62;
        const p = Math.min(1, k / dur);
        const land = h.x - toHero * (14 + e.scale * 5);
        e.x = e.ox + (land - e.ox) * p;
        e.y = GROUND - Math.sin(Math.PI * p) * (e.elite ? 60 : 44);
        if (p >= 1 && !e.resolved) {
          e.resolved = true;
          e.y = GROUND;
          for (let i = 0; i < 26; i++) this.part(e.x + (Math.random() - 0.5) * 30, GROUND - 1, (Math.random() - 0.5) * 220, -Math.random() * 90, 0.6, this.dustColor(), 2, { grav: 200 });
          this.ring(e.x, GROUND - 2, 0xf4f4f4, 30);
          this.shake = Math.max(this.shake, e.elite ? 8 : 5);
          this.sx(e.x).impact(e.boss ? 1 : e.elite || BIG.has(e.kind) ? 0.7 : 0.4);
          const parried = this.strike(e, false);
          if (parried) e.vx = -toHero * 160;
          this.recoil(e, parried ? 0.8 : 0.45);
        }
        break;
      }
      case "charge": {
        if (k < 0.35) {
          e.x -= toHero * 50 * dt; // wind back
        } else {
          e.x += (e.side < 0 ? 1 : -1) * 320 * dt;
          for (let i = 0; i < 2; i++) this.part(e.x, GROUND - 1, -(e.side < 0 ? 1 : -1) * 40, -Math.random() * 30, 0.35, this.dustColor(), 1, { grav: 60 });
          const passed = (e.x - h.x) * -e.side;
          if (!e.resolved && passed >= -6) {
            e.resolved = true;
            if (this.strike(e, false)) { e.vx = e.side * 200; this.recoil(e, 0.7); break; }
          }
          if (passed > 60 || e.x < -40 || e.x > W + 40) { e.side = -e.side as -1 | 1; this.recoil(e, 0.3); }
        }
        break;
      }
      case "swoop": {
        const dur = 0.42;
        const p = Math.min(1, k / dur);
        const ep = p * p;
        e.x = e.ox + (h.x - toHero * 10 - e.ox) * ep;
        e.y = e.oy + (h.y - 20 - e.oy) * ep;
        if (p >= 1 && !e.resolved) { e.resolved = true; this.strike(e, false); this.recoil(e, 0.4); }
        break;
      }
      case "ranged": {
        if (k >= 0.35 && !e.resolved) {
          e.resolved = true;
          this.fire(e.st.proj ?? "arrow", e.x + toHero * 8, e.y - e.tex.def.length * e.scale * 0.6, e);
          this.recoil(e, 0.3);
        }
        break;
      }
      case "summon": {
        if (k >= 0.5 && !e.resolved) {
          e.resolved = true;
          if (e.atkCount % 2 === 1 && this.alive().length < 12) {
            const minion = e.kind === "necro" ? "skeleton" : this.biome === "volcano" || this.biome === "lair" ? "imp" : "goblin";
            this.puff(e.x, e.y - 10, 0xa7f070);
            this.spawn(minion, e.elite ? 2 : 1);
            this.float("SUMMON!", e.x, e.y - 40, 0xa7f070, 1);
          } else this.fire(e.st.proj ?? "bolt", e.x, e.y - 20, e);
          this.recoil(e, 0.4);
        }
        break;
      }
      case "heavy": {
        if (e.resolved) break;
        e.x -= toHero * 10 * dt; // rear back
        if (e.breakLeft <= 0) { e.resolved = true; this.interrupt(e); break; }
        if (k >= e.breakDur) {
          e.resolved = true;
          e.x = e.ox + toHero * 10;
          this.crush(e);
          this.recoil(e, 0.7);
        }
        break;
      }
      case "boss":
        this.bossStep(e, dt);
        break;
      default:
        this.recoil(e, 0.3);
    }
  }

  private bossStep(e: Enemy, dt: number) {
    const b = e.boss!;
    const h = this.hero;
    const toHero = h.x > e.x ? 1 : -1;
    const k = e.stateT;
    const fast = Math.max(0.24, Math.min(0.42, this.keyInterval * 1.7)) * (1 - b.phase * 0.08);
    const mouthPos = () => (e.rig ? { x: e.rig.mouth.x, y: e.rig.mouth.y } : { x: e.x + toHero * e.scale * 4, y: e.y - this.height(e) * 0.6 });
    switch (b.move) {
      case "barrage": {
        const n = 3 + b.phase + (e.rig ? 1 : 0);
        const start = 0.4;
        b.aim = e.rig ? Math.min(1, k * 3) : 0;
        if (k < start) { e.x -= toHero * 25 * dt; break; }
        if (b.step < n && k >= start + b.step * fast) {
          b.step++;
          if (!e.rig) e.x = e.ox + toHero * 12;
          this.sx(e.x).enemyAttack(e.kind);
          if (this.strike(e, false, Math.max(2, Math.round(e.dmg * 0.45)))) b.parried++;
        } else if (!e.rig) e.x += (e.ox - e.x) * Math.min(1, dt * 12);
        if (b.step >= n && k >= start + n * fast + 0.15) {
          b.aim = 0;
          if (b.parried === n && e.state !== "dead") {
            this.float("FLAWLESS!", h.x, h.y - 64, 0x73eff7, 2);
            e.staggerT = 1.8;
            this.fury = Math.min(100, this.fury + 8);
            this.hitEnemy(e, 3, true, true);
          }
          if (e.state !== "dead") this.recoil(e, 0.6);
        }
        break;
      }
      case "volley":
      case "breath": {
        const breath = b.move === "breath";
        const n = (breath ? 5 : 3) + b.phase;
        const gap = breath ? 0.2 : fast * 1.2;
        const charge = breath ? 0.7 : 0.45;
        b.mouth = breath ? Math.min(1, k / charge) : 0;
        b.aim = breath ? Math.min(1, k / charge) * 0.8 : 0;
        if (breath && k < charge && Math.random() < dt * 40) {
          const m = mouthPos();
          this.part(m.x + (Math.random() - 0.5) * 6, m.y, (Math.random() - 0.5) * 20, -20, 0.4, 0xffcd75, 1, { glow: 0.8 });
        }
        if (k >= charge && b.step < n && k >= charge + b.step * gap) {
          b.step++;
          const m = mouthPos();
          this.fire(breath ? "flame" : b.def.proj, m.x, m.y, e, Math.max(2, Math.round(e.dmg * 0.45)));
          if (breath) { this.shake = Math.max(this.shake, 3); this.light(m.x, m.y, 50, 0xef7d57, 1); }
        }
        if (b.step >= n && k >= charge + n * gap + 0.2) { b.mouth = 0; b.aim = 0; this.recoil(e, 0.5); }
        break;
      }
      case "rain": {
        if (e.resolved) break;
        e.resolved = true;
        const n = 4 + b.phase * 2;
        this.volleys.push({ kind: b.def.hazard, left: n, next: this.time + 0.5 });
        const label: Partial<Record<ProjKind, string>> = { meteor: "METEOR STORM!", lightning: "STORM CALL!", icicle: "AVALANCHE!", arrow: "ARROW RAIN!", bolt: "CURSE STORM!" };
        this.float(label[b.def.hazard] ?? "INCOMING!", W / 2, 70, 0xef7d57, 2);
        this.sx(e.x).roar();
        this.shake = Math.max(this.shake, 6);
        if (e.rig) b.lift = 34;
        this.recoil(e, 1.0);
        break;
      }
      case "summon": {
        if (k < 0.5 || e.resolved) break;
        e.resolved = true;
        const n = 1 + b.phase + (e.rig ? 1 : 0);
        for (let i = 0; i < n; i++) this.spawn(b.def.minion, 1);
        this.puff(e.x - toHero * 10, e.y - this.height(e) / 2, 0xa7f070);
        this.float("TO ME, MINIONS!", e.x, e.y - this.height(e) - 20, 0xa7f070, 1);
        this.recoil(e, 0.6);
        break;
      }
      default:
        this.recoil(e, 0.4);
    }
  }

  private recoil(e: Enemy, t: number) {
    e.state = "recoil";
    e.stateT = -t + 0.35; // recoil ends when stateT > 0.35
  }

  private puff(x: number, y: number, color: number) {
    for (let i = 0; i < 20; i++) this.part(x, y, (Math.random() - 0.5) * 90, (Math.random() - 0.5) * 90, 0.5, color, 2, { drag: 3, glow: 0.3 });
  }

  // ---------------------------------------------------------------- projectiles

  private fire(kind: ProjKind, x: number, y: number, owner: Enemy | null, dmgOverride?: number) {
    const h = this.hero;
    const pm = Math.max(0.7, Math.min(1.3, 3.5 / this.pace));
    const base: Record<ProjKind, [number, number]> = {
      arrow: [0.7, 18], bomb: [1.0, 55], fireball: [0.8, 10], cannon: [0.9, 30], icicle: [0.75, 0],
      bolt: [0.85, -14], rock: [0.85, 0], meteor: [0.95, 0], lightning: [0.32, 0], flame: [0.75, 0],
    };
    const [dur, arc] = base[kind];
    const si = this.run.stageIndex;
    const dmg = dmgOverride ?? (owner ? owner.dmg + (kind === "flame" ? 2 : 0) : Math.round(PROJ_DMG[kind] * (1 + si * 0.2)));
    this.projs.push({
      kind, x0: x, y0: y, x1: h.x, y1: h.y - 18, x, y, t: 0, dur: dur * pm, arc, owner, target: null,
      dmg, deflected: false, done: false, big: kind === "flame" || kind === "meteor",
    });
    this.sx(x).shoot(kind);
  }

  private launchHazard(kind: ProjKind) {
    const h = this.hero;
    const side = Math.random() < 0.5 ? -1 : 1;
    switch (kind) {
      case "arrow": case "bomb": case "cannon":
        return this.fire(kind, kind === "cannon" ? W + 10 : side < 0 ? -10 : W + 10, GROUND - (kind === "bomb" ? 30 : 60), null);
      case "bolt":
        return this.fire(kind, h.x + side * (W * 0.4), 16, null);
      default:
        return this.fire(kind, h.x + (Math.random() - 0.5) * (kind === "lightning" ? 30 : 200), -12, null);
    }
  }

  private projStep(p: Proj, dt: number) {
    p.t += dt;
    const k = Math.min(1, p.t / p.dur);
    if (p.deflected && p.target && p.target.state !== "dead") {
      p.x1 = p.target.x;
      p.y1 = p.target.y - (p.target.tex.def.length * p.target.scale) / 2;
    }
    p.x = p.x0 + (p.x1 - p.x0) * k;
    p.y = p.y0 + (p.y1 - p.y0) * k - p.arc * 4 * k * (1 - k);
    const c: Record<ProjKind, number> = {
      arrow: 0xc8a878, bomb: 0xffe96b, fireball: 0xef7d57, cannon: 0x94b0c2, icicle: 0x73eff7,
      bolt: 0xb07ae0, rock: 0x94b0c2, meteor: 0xef7d57, lightning: 0xffffff, flame: 0xef7d57,
    };
    const col = p.deflected ? 0xffffff : c[p.kind];
    const dull = p.kind === "arrow" || p.kind === "cannon" || p.kind === "rock";
    const n = p.big ? 4 : dull ? 1 : 2;
    for (let i = 0; i < n; i++)
      this.part(p.x + (Math.random() - 0.5) * (p.big ? 8 : 3), p.y + (Math.random() - 0.5) * (p.big ? 8 : 3), (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, p.big ? 0.45 : 0.25, col, p.big ? 2 : 1, { glow: dull ? 0 : 0.5 });
    if (!dull && p.kind !== "bomb") this.light(p.x, p.y, p.big ? 34 : 18, col, 0.7);
    if (k < 1) return;

    if (p.deflected) {
      p.done = true;
      this.burst(p.x, p.y, 16, col, 120, 0.4, 0.6);
      if (p.target && p.target.state !== "dead") {
        this.stats.deflects++;
        this.hitEnemy(p.target, p.dmg >= 4 ? 3 : 2, true, true);
      }
      return;
    }
    // impact on the hero: parry = deflect it back
    if (this.canParry()) {
      const perfect = this.isPerfect();
      const owner = p.owner && p.owner.state !== "dead" ? p.owner : null;
      const tgt = owner ?? this.alive().filter((e) => e.x > 0 && e.x < W).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0] ?? null;
      this.parryFx(p.x, p.y, perfect, p.x0 < this.hero.x ? -1 : 1);
      this.float(p.kind === "lightning" ? "GROUNDED!" : "DEFLECT!", p.x, p.y - 30, 0x73eff7, 1);
      this.sx(p.x).deflect();
      if (tgt) {
        p.deflected = true;
        p.target = tgt;
        p.x0 = p.x; p.y0 = p.y; p.t = 0; p.dur = 0.32; p.arc = 14;
        p.dmg = perfect ? p.dmg + 1 : p.dmg;
      } else {
        p.done = true;
        this.burst(p.x, p.y, 14, col, 140, 0.5, 0.6);
      }
      return;
    }
    p.done = true;
    if (p.kind === "bomb" || p.kind === "meteor" || p.kind === "cannon") {
      this.burst(p.x, p.y, 30, 0xef7d57, 160, 0.6, 0.8);
      this.burst(p.x, p.y, 16, 0x333c57, 90, 0.9);
      this.light(p.x, p.y, 70, 0xef7d57, 1);
      this.sx(p.x).explode();
    }
    if (p.kind === "lightning") this.flash(0xffffff, 0.6);
    this.hurtHero(p.dmg);
  }

  private drawProj(g: Graphics, p: Proj) {
    const x = Math.round(p.x), y = Math.round(p.y);
    switch (p.kind) {
      case "arrow": {
        const k = Math.min(1, p.t / p.dur);
        const ang = Math.atan2(p.y1 - p.y0 - p.arc * 4 * (1 - 2 * k), p.x1 - p.x0);
        for (let i = 0; i < 9; i++) g.rect(Math.round(x - Math.cos(ang) * i), Math.round(y - Math.sin(ang) * i), 1, 1).fill(i < 2 ? 0xf4f4f4 : i > 6 ? 0xb13e53 : 0x8b5a2b);
        break;
      }
      case "bomb":
        g.circle(x, y, 3.5).fill(0x1a1c2c);
        g.rect(x + 1, y - 5, 1, 2).fill(0x8b5a2b);
        g.rect(x + 1, y - 6, 1, 1).fill(Math.floor(this.time * 20) % 2 ? 0xffe96b : 0xef7d57);
        break;
      case "cannon":
        g.circle(x, y, 3.5).fill(0x1a1c2c);
        g.rect(x - 1, y - 2, 1, 1).fill(0x566c86);
        break;
      case "rock":
        g.rect(x - 3, y - 3, 6, 6).fill(0x566c86);
        g.rect(x - 3, y - 3, 3, 2).fill(0x94b0c2);
        break;
      case "icicle":
        for (let i = 0; i < 8; i++) g.rect(x - Math.max(0, 2 - Math.floor(i / 3)), y - 8 + i, Math.max(1, 5 - Math.floor(i / 2)), 1).fill(i < 4 ? 0xf4f4f4 : 0x73eff7);
        break;
      case "lightning": {
        let lx = p.x0, ly = -4;
        for (let i = 1; i <= 8; i++) {
          const ty = (y / 8) * i, tx = p.x0 + (x - p.x0) * (i / 8) + (Math.random() - 0.5) * 10;
          const steps = Math.ceil(Math.abs(ty - ly));
          for (let s = 0; s < steps; s++) g.rect(Math.round(lx + ((tx - lx) * s) / steps), Math.round(ly + ((ty - ly) * s) / steps), 2, 1).fill(0xffffff);
          lx = tx; ly = ty;
        }
        this.light(x, y, 40, 0xb07ae0, 1);
        break;
      }
      default: {
        const r = p.big ? 6 : 3;
        const col = p.deflected ? 0xffffff : p.kind === "bolt" ? 0xb07ae0 : p.kind === "meteor" ? 0xb13e53 : 0xef7d57;
        g.circle(x, y, r).fill(col);
        g.circle(x - 1, y - 1, r * 0.55).fill(p.kind === "bolt" ? 0xf4f4f4 : 0xffe96b);
      }
    }
  }

  private die() {
    if (this.run.boons.has("angel") && !this.run.revived) {
      this.run.revived = true;
      this.run.hp = Math.ceil(this.run.maxHp / 2);
      this.banner("REVIVED!", 0xffe96b);
      this.ring(this.hero.x, this.hero.y - 16, 0xffe96b, 50);
      this.burst(this.hero.x, this.hero.y - 18, 40, 0xffe96b, 140, 0.9, 1);
      this.flash(0xffe96b, 0.7);
      this.chip.revive();
      return;
    }
    this.run.hp = 0;
    this.hero.state = "dead";
    this.mode = "dead";
    this.slowmo = 0.3;
    this.volleys = [];
    this.chip.calm();
    this.chip.death();
    this.flash(0xb13e53, 0.8);
    setTimeout(() => this.onDeath(), 1800);
  }

  private openChest(c: Chest) {
    c.opened = true;
    const g = Math.round(12 * (this.run.boons.has("greed") ? 1.6 : 1));
    this.run.gold += g;
    this.stats.gold += g;
    this.float("+" + g + " GOLD", c.x, c.y - 30, 0xffcd75, 1);
    this.light(c.x, c.y - 8, 50, 0xffcd75, 1);
    for (let i = 0; i < 16; i++)
      this.part(c.x, c.y - 12, (Math.random() - 0.5) * 70, -120 - Math.random() * 80, 1.8, 0xffcd75, 2, { grav: 260, bounce: 0.5, home: true, glow: 0.4 });
    this.sx(c.x).chest();
    setTimeout(() => { c.sprite.visible = false; }, 900);
    this.onHud();
  }

  // ---------------------------------------------------------------- particles & text

  private part(x: number, y: number, vx: number, vy: number, life: number, color: number, size: number,
    o: Partial<Pick<Particle, "grav" | "drag" | "bounce" | "glow" | "fade" | "home">> = {}) {
    if (this.parts.length > 3000) return;
    this.parts.push({ x, y, vx, vy, life, max: life, color, size, grav: o.grav ?? 0, drag: o.drag ?? 0, bounce: o.bounce ?? 0, glow: o.glow ?? 0, fade: o.fade ?? true, home: o.home });
  }

  private burst(x: number, y: number, n: number, color: number, speed: number, life: number, glow = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      this.part(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + Math.random() * 0.6), color, Math.random() < 0.3 ? 2 : 1, { grav: 120, drag: 2, glow });
    }
  }

  private ring(x: number, y: number, color: number, r: number) {
    const n = Math.max(16, Math.floor(r * 1.4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.part(x, y, Math.cos(a) * r * 4, Math.sin(a) * r * 2.2, 0.28, color, 1, { drag: 6, glow: 0.3 });
    }
  }

  private float(text: string, x: number, y: number, color: number, scale: number) {
    this.floats.push({ text, x, y, vy: -26, life: 1.1, max: 1.1, color, scale });
  }

  private banner(text: string, color: number) {
    this.floats = this.floats.filter((f) => f.scale < 3);
    this.floats.push({ text, x: W / 2, y: 60, vy: -4, life: 2, max: 2, color, scale: 3 });
  }

  private flash(color: number, a: number) {
    this.flashColor = color;
    this.flashA = Math.max(this.flashA, a * 0.5);
  }

  private light(x: number, y: number, r: number, color: number, a: number) {
    if (this.lightIdx > 140) return;
    let s = this.lights[this.lightIdx];
    if (!s) {
      s = new Sprite(this.glowTex);
      s.anchor.set(0.5);
      this.lightLayer.addChild(s);
      this.lights.push(s);
    }
    this.lightIdx++;
    s.visible = true;
    s.x = x; s.y = y;
    s.scale.set(r / 32);
    s.tint = color;
    s.alpha = a;
  }

  private dustColor() {
    return ({ forest: 0x8b5a2b, volcano: 0x566c86, sea: 0x73eff7, ice: 0xf4f4f4, crypt: 0x94b0c2, lair: 0xffcd75 } as const)[this.biome];
  }

  private spawnAmbient(anywhere = false) {
    const x = Math.random() * W;
    switch (this.ambient) {
      case "leaves":
        if (Math.random() < 0.5)
          this.part(x, anywhere ? Math.random() * H : -2, 8 + Math.random() * 12, 12 + Math.random() * 10, 9, [0xa7f070, 0x38b764, 0xef7d57][Math.floor(Math.random() * 3)], 1, { fade: false });
        else
          this.part(x, 60 + Math.random() * 80, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 4, 0xffe96b, 1, { glow: 0.5 });
        break;
      case "embers":
        this.part(x, anywhere ? Math.random() * VH : VH + 2, (Math.random() - 0.5) * 10, -15 - Math.random() * 30, 8, Math.random() < 0.5 ? 0xef7d57 : 0xffcd75, 1, { glow: 0.5 });
        break;
      case "snow":
        this.part(x + 40, anywhere ? Math.random() * VH : -2, -12 - Math.random() * 10, 18 + Math.random() * 16, 14, 0xf4f4f4, Math.random() < 0.2 ? 2 : 1, { fade: false });
        break;
      case "spray":
        if (Math.random() < 0.4)
          this.part(x, GROUND - 10, (Math.random() - 0.5) * 30, -40 - Math.random() * 40, 1.5, 0xf4f4f4, 1, { grav: 90 });
        else
          this.part(x, anywhere ? Math.random() * H : -2, -30, 10, 8, 0x73eff7, 1, { fade: false });
        break;
      case "dust":
        this.part(x, 40 + Math.random() * 110, (Math.random() - 0.5) * 6, -2 - Math.random() * 3, 6, Math.random() < 0.15 ? 0xb07ae0 : 0x566c86, 1, { glow: Math.random() < 0.15 ? 0.4 : 0 });
        break;
    }
  }

  private swordTip() {
    const h = this.hero;
    const hand = { x: h.x + h.facing * 8 + h.facing * h.lunge, y: h.y - 12 };
    return { x: hand.x + Math.cos(h.swordA) * 26 * h.facing, y: hand.y + Math.sin(h.swordA) * 26 };
  }

  // ---------------------------------------------------------------- update loop

  private update(rawDt: number) {
    this.lightIdx = 0;
    let dt = rawDt * this.slowmo;
    this.slowmo = Math.min(1, this.slowmo + rawDt * 0.8);
    if (this.hitstop > 0) { this.hitstop -= rawDt; dt = 0; }
    this.time += dt;
    this.typoCooldown -= dt;
    const h = this.hero;
    const playing = this.mode === "play" || this.mode === "attract";

    if (this.mode === "attract") this.demo(dt);

    // ---- reinforcements keep the battle flowing at your pace
    if (this.mode === "play" && this.started) {
      const alive = this.alive().length;
      const boss = this.bossAlive;
      const gapNeeded = Math.max(1.5, Math.min(5, 5 / this.pace)) * (boss ? 2 : 1);
      if (alive < (boss ? 2 : this.pace > 5 ? 3 : 2) && this.time - this.lastSpawnT > gapNeeded && !this.bossDown) {
        const roster = ROSTER[this.biome];
        const n = boss ? 1 : 1 + (this.pace > 5 ? 1 : 0) + (Math.random() < 0.35 ? 1 : 0);
        for (let i = 0; i < n; i++) this.spawn(roster[Math.floor(Math.random() * roster.length)], 1);
      }
    }
    // ---- hazard volleys
    for (const v of this.volleys) {
      if (this.time >= v.next && v.left > 0 && playing) {
        this.launchHazard(v.kind);
        v.left--;
        v.next = this.time + Math.max(0.35, Math.min(1.0, 2.2 / this.pace));
      }
    }
    this.volleys = this.volleys.filter((v) => v.left > 0);

    // ---- camera / walking
    const walking = this.mode === "play" && this.time < this.walkUntil && h.state !== "dead";
    if (walking) this.camX += dt * 45;
    this.far.tilePosition.x = -Math.round(this.camX * 0.2);
    this.mid.tilePosition.x = -Math.round(this.camX * 0.5);
    this.ground.tilePosition.x = -Math.round(this.camX);

    // ---- ambient
    const rate = { leaves: 10, embers: 22, snow: 34, spray: 14, dust: 8 }[this.ambient] * (W / 384);
    if (Math.random() < rate * dt) this.spawnAmbient();
    if (this.biome === "crypt") {
      for (let i = 0; i < 12; i++) {
        const x = (((i * 96 + 9 - this.camX * 0.2) % 768) + 768) % 768;
        if (x > W + 10) continue;
        const fl = Math.sin(this.time * 17 + i * 3) * 0.5 + Math.sin(this.time * 7 + i) * 0.5;
        this.light(x, 66, 30 + fl * 5, 0xef7d57, 0.7 + fl * 0.15);
        if (Math.random() < dt * 6) this.part(x + (Math.random() - 0.5) * 2, 64, (Math.random() - 0.5) * 6, -18, 0.5, Math.random() < 0.5 ? 0xffcd75 : 0xef7d57, 1, { glow: 0.2 });
      }
    }
    if (this.biome === "volcano" || this.biome === "lair") {
      if (Math.random() < dt * 0.8) {
        const lx = Math.random() * W;
        for (let i = 0; i < 12; i++) this.part(lx, GROUND + 8, (Math.random() - 0.5) * 40, -60 - Math.random() * 80, 1.2, i % 2 ? 0xef7d57 : 0xffe96b, 1, { grav: 160, glow: 0.6 });
      }
    }

    // ---- hero
    h.stateT += dt;
    h.flashT -= dt;
    h.blockT -= dt;
    h.lunge *= Math.pow(0.0001, dt);
    let jumpY = 0;
    if (h.jumpT > 0) {
      h.jumpT += dt;
      const p = h.jumpT / 0.7;
      jumpY = -Math.sin(Math.PI * Math.min(1, p)) * 34;
      if (p >= 1) { h.jumpT = 0; this.burst(h.x, GROUND - 1, 16, this.dustColor(), 100, 0.4); this.shake = Math.max(this.shake, 4); }
    }
    if ((h.state === "trip" && h.stateT > 0.5) || (h.state === "hurt" && h.stateT > 0.3)) h.state = "idle";
    if (h.swingDur > 0) {
      h.swingT += dt;
      const k = Math.min(1, h.swingT / h.swingDur);
      const e = 1 - Math.pow(1 - k, 3);
      const prev = h.swordA;
      h.swordA = h.swingFrom + (h.swingTo - h.swingFrom) * e;
      const steps = Math.ceil(Math.abs(h.swordA - prev) / 0.07);
      const small = h.swingDur < 0.1;
      for (let i = 0; i < steps; i++) {
        const a = prev + ((h.swordA - prev) * i) / steps;
        for (let r = small ? 18 : 12; r <= 30; r += small ? 4 : 2) {
          const hx = h.x + h.facing * 8, hy = h.y - 12 + jumpY;
          this.part(hx + Math.cos(a) * r * h.facing, hy + Math.sin(a) * r, 0, 0, small ? 0.07 : 0.1 + r * 0.005,
            r > 25 ? 0xffffff : h.spin ? 0xffe96b : this.combo >= 20 ? 0xef7d57 : 0x73eff7, r > 25 && !small ? 2 : 1, { glow: r > 26 && !small ? 0.25 : 0 });
        }
      }
      if (k >= 1) h.swingDur = 0;
    } else {
      const rest = h.state === "trip" ? 0.6 : h.blockT > 0 ? -1.75 : this.time - this.lastCorrectKey < 0.5 ? -0.5 : -1.1;
      h.swordA += (rest - h.swordA) * Math.min(1, dt * 12);
    }

    const sp = h.sprite;
    const moving = walking;
    if (moving) h.runT += dt * 10;
    const frame = h.state === "idle" && moving ? (Math.floor(h.runT) % 2 ? this.tex.heroRun1 : this.tex.heroRun2) : this.tex.heroIdle;
    sp.texture = frame.n;
    h.flash.texture = frame.w;
    sp.scale.set(h.facing * PX, PX);
    h.flash.scale.set(h.facing * PX, PX);
    let rot = 0;
    if (h.state === "trip") rot = h.facing * Math.min(1.3, h.stateT * 8) * (h.stateT > 0.35 ? Math.max(0, 1 - (h.stateT - 0.35) * 7) : 1);
    if (h.state === "dead") rot = h.facing * -Math.PI / 2;
    if (h.state === "hurt") rot = -h.facing * 0.25;
    sp.rotation = rot;
    h.flash.rotation = rot;
    const breathe = h.state === "idle" && !moving ? Math.round(Math.sin(this.time * 3) * 0.5) : 0;
    sp.x = Math.round(h.x + h.facing * h.lunge);
    sp.y = Math.round(h.y + breathe * PX + jumpY);
    h.flash.x = sp.x; h.flash.y = sp.y;
    h.flash.visible = h.flashT > 0;
    sp.tint = h.state === "dead" ? 0x666677 : this.exposed && this.mode === "play" ? (Math.floor(this.time * 10) % 2 ? 0xff8888 : 0xffffff) : 0xffffff;
    if (moving && Math.random() < dt * 8) this.part(h.x - h.facing * 6, GROUND - 1, -h.facing * 10, -10, 0.3, this.dustColor(), 1, { grav: 30 });
    if (this.fury >= 100 && Math.random() < dt * 30) this.part(h.x + (Math.random() - 0.5) * 20, h.y - Math.random() * 30, 0, -40, 0.5, 0xffe96b, 1, { glow: 0.6 });

    // ---- enemies: slot assignment so they surround the hero
    const groups: Record<string, Enemy[]> = {};
    for (const e of this.enemies) {
      if (e.state === "dead" || e.isBoss) continue;
      const lane = e.st.style === "ranged" || e.st.style === "summon" ? "r" : e.st.flier ? "f" : "g";
      (groups[lane + e.side] ??= []).push(e);
    }
    for (const list of Object.values(groups)) {
      list.sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x));
      list.forEach((e, i) => (e.slot = i));
    }
    const engagedMax: Record<string, number> = { melee: 2, slam: 0, charge: 1, swoop: 1, ranged: 2, summon: 1, boss: 0 };
    for (const e of this.enemies) {
      if (e.state === "dead") continue;
      e.stateT += dt;
      e.flashT -= dt;
      e.bob += dt;
      e.staggerT -= dt;
      if (e.staggerT > 0 && Math.random() < dt * 14) {
        const a = this.time * 6 + Math.random() * 6;
        this.part(e.x + Math.cos(a) * 10, e.y - this.height(e) - 4 + Math.sin(a) * 3, 0, -6, 0.3, 0xffe96b, 1, { glow: 0.5 });
      }
      const style = e.st.style;
      const reach = 16 + e.scale * 7;
      let tx: number, ty: number;
      if (e.boss) {
        const b = e.boss;
        tx = h.x + (e.rig ? 122 : e.kind === "necro" ? 92 : 16 + e.scale * 7 + 12);
        ty = GROUND;
        if (e.rig) {
          // the dragon lands, rises for storms, and settles again
          const wantLift = e.state === "enter" ? 40 : b.move === "rain" && e.state !== "idle" ? 34 : 0;
          b.lift += (wantLift - b.lift) * Math.min(1, dt * 2);
          if (e.state !== "attack") { b.mouth *= Math.pow(0.01, dt); b.aim *= Math.pow(0.01, dt); }
        }
      }
      else if (style === "ranged" || style === "summon") {
        tx = Math.max(16, Math.min(W - 16, h.x + e.side * (100 + e.slot * 24)));
        ty = e.st.flier ? GROUND - 66 - (e.slot % 2) * 14 + Math.sin(e.bob * 3) * 3 : GROUND;
      } else if (e.st.flier) { tx = h.x + e.side * (34 + e.slot * 28); ty = GROUND - 50 - (e.slot % 2) * 16 + Math.sin(e.bob * 4) * 3; }
      else { tx = h.x + e.side * (reach + 6 + e.slot * 27); ty = GROUND; }

      e.x += e.vx * dt;
      e.vx *= Math.pow(0.002, dt);

      if (e.state === "enter" || e.state === "idle") {
        const dx = tx - e.x;
        const step = e.st.speed * dt * (this.mode === "play" && !this.started ? 0.5 : 1) * (e.state === "enter" ? 1.4 : 1);
        if (Math.abs(dx) > 1) e.x += Math.sign(dx) * Math.min(Math.abs(dx), Math.max(step, 4 * dt));
        e.y += (ty - e.y) * Math.min(1, dt * 4);
        if (Math.abs(dx) < 3) e.state = "idle";
        const engaged = e.state === "idle" && e.staggerT <= 0 && (e.isBoss || e.elite || e.slot <= (engagedMax[style] ?? 1)) && playing && this.started && h.state !== "dead" && !this.bossDown;
        if (engaged) {
          e.windupT += dt / this.aggro();
          const wu = e.windup * (e.boss ? 1 - e.boss.phase * 0.18 : 1);
          if (e.windupT >= wu) { e.windupT = -Math.random() * 0.5; this.beginAttack(e); }
        }
      } else if (e.state === "attack") {
        this.attackStep(e, dt);
      } else if (e.state === "recoil") {
        e.y += ((e.st.flier ? ty : GROUND) - e.y) * Math.min(1, dt * 3);
        if (e.stateT > 0.35) e.state = "idle";
      }

      // render
      const s = e.sprite;
      const lunge = e.state === "attack" && (e.atk === "melee" || e.atk === "cheap");
      const squash = lunge ? 1.15 : 1;
      const walkingE = !e.st.flier && e.state !== "attack" && Math.abs(tx - e.x) > 3;
      const hop = walkingE ? -Math.abs(Math.sin(e.bob * 10)) * 3 : 0;
      if (walkingE && (e.boss || e.elite || BIG.has(e.kind)) && this.mode === "play") {
        const n = Math.floor(e.bob * (e.boss ? 2.2 : 3));
        if (n !== e.stepN) {
          e.stepN = n;
          this.sx(e.x).stomp(e.boss ? 1 : 0.45);
          if (e.boss) { this.shake = Math.max(this.shake, 2.5); for (let i = 0; i < 6; i++) this.part(e.x + (Math.random() - 0.5) * 30, GROUND - 1, (Math.random() - 0.5) * 60, -Math.random() * 30, 0.4, this.dustColor(), 1, { grav: 120 }); }
        }
      }
      const casting = e.state === "attack" && !e.resolved && (e.atk === "ranged" || e.atk === "summon" || e.atk === "boss");
      const shakeX = casting ? (Math.random() - 0.5) * 2 : 0;
      const face = e.state === "attack" && e.atk === "charge" ? (e.side < 0 ? 1 : -1) : e.x < h.x ? 1 : -1;
      s.x = Math.round(e.x + shakeX);
      s.y = Math.round(e.y + hop);
      s.scale.set(face * squash * e.scale, e.scale / squash);
      e.flash.x = s.x; e.flash.y = s.y;
      e.flash.scale.copyFrom(s.scale);
      e.flash.visible = e.flashT > 0;
      s.tint = casting ? (Math.floor(this.time * 20) % 2 ? 0xffb0ff : 0xffffff) : 0xffffff;
      const tele = e.state === "idle" && e.windupT > e.windup - 0.7 && this.started && playing;
      if (tele) s.tint = Math.floor(this.time * 16) % 2 ? 0xff9999 : 0xffffff;
      if (e.kind === "ghost" || e.kind === "wraith") s.alpha = 0.75 + Math.sin(e.bob * 3) * 0.2;
      const hh = e.tex.def.length * e.scale;
      if (e.rig && e.boss) {
        const b = e.boss;
        e.rig.update(this.time, s.x, e.y, face as 1 | -1, {
          mouth: b.mouth, aim: b.aim, lift: b.lift, flap: b.lift > 4 ? 9 : 2.2, flash: e.flashT > 0, rage: b.phase,
        });
        this.light(e.rig.eye.x, e.rig.eye.y, 10 + b.phase * 4, 0xffe96b, 0.9);
        this.light(e.x, e.y - hh / 2 - b.lift, 120, 0xb13e53, 0.25 + b.phase * 0.08);
        if (b.mouth > 0.2) this.light(e.rig.mouth.x, e.rig.mouth.y, 20 + b.mouth * 30, 0xef7d57, b.mouth);
        if (b.mouth > 0.2 && Math.random() < dt * 30) this.part(e.rig.mouth.x, e.rig.mouth.y, (Math.random() - 0.5) * 20, 10 + Math.random() * 20, 0.5, Math.random() < 0.5 ? 0xef7d57 : 0xffcd75, 1, { glow: 0.5, grav: 40 });
      } else if (e.boss) this.light(e.x, e.y - hh / 2, 90, b2c(e.boss.phase), 0.35 + Math.sin(this.time * 3) * 0.1);
      else if (e.elite) this.light(e.x, e.y - hh / 2, 60, 0xb13e53, 0.35 + Math.sin(this.time * 4) * 0.1);
      if (["imp", "slime", "golem", "fireelem"].includes(e.kind)) this.light(e.x, e.y - hh / 2, 28, 0xef7d57, 0.4);
      if (["wraith", "frostmage"].includes(e.kind)) this.light(e.x, e.y - hh / 2, 28, 0x73eff7, 0.35);
      if (["necro", "shaman"].includes(e.kind)) this.light(e.x, e.y - hh, 22, 0xa7f070, 0.5);
      if (e.shield) this.light(e.x - (e.x < h.x ? -1 : 1) * 8, e.y - hh / 2, 14, 0x94b0c2, 0.3);
    }

    // ---- sword waves (ranged slashes)
    for (const w of this.waves) {
      w.t += dt;
      w.tx = w.target.state === "dead" ? w.tx : w.target.x;
      w.x += w.dir * 360 * dt;
      const ty = w.target.y - (w.target.tex.def.length * w.target.scale) / 2;
      w.y += (ty - w.y) * Math.min(1, dt * 10);
      for (let i = -7; i <= 7; i++) {
        const c = Math.abs(i) < 3 ? 0xffffff : 0x73eff7;
        this.part(w.x - w.dir * i * i * 0.12, w.y + i * 1.5, -w.dir * 30, 0, 0.15, c, 1, { glow: 0.2 });
      }
      this.light(w.x, w.y, 22, 0x73eff7, 0.7);
    }
    this.waves = this.waves.filter((w) => {
      const hit = w.dir > 0 ? w.x >= w.tx - 4 : w.x <= w.tx + 4;
      if (hit || w.t > 1.5) {
        if (w.target.state !== "dead") this.hitEnemy(w.target, w.dmg, w.crit, true);
        return false;
      }
      return true;
    });

    // ---- projectiles
    for (const p of this.projs) if (!p.done) this.projStep(p, dt);
    this.projs = this.projs.filter((p) => !p.done);

    // ---- chests
    for (const c of this.chests) {
      c.t += dt;
      if (c.y < GROUND) { c.vy += 400 * dt; c.y = Math.min(GROUND, c.y + c.vy * dt); if (c.y >= GROUND) { c.vy = 0; this.burst(c.x, GROUND - 1, 12, this.dustColor(), 60, 0.4); this.sx(c.x).thud(); } }
      if (!c.opened && c.t > 1.4) this.openChest(c);
      c.sprite.x = Math.round(c.x);
      c.sprite.y = Math.round(c.y);
      if (!c.opened) this.light(c.x, c.y - 8, 20 + Math.sin(this.time * 6) * 4, 0xffcd75, 0.5);
    }

    // ---- draw fx
    const g = this.fx;
    g.clear();
    for (const p of this.parts) {
      p.life -= dt;
      if (p.home && p.life < p.max - 0.7) {
        const dx = W - 30 - p.x, dy = 10 - p.y;
        p.vx += dx * dt * 12; p.vy += dy * dt * 12;
        p.vx *= 0.9; p.vy *= 0.9;
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) { p.life = 0; this.s.at(0.85).coin(); }
      } else {
        p.vy += p.grav * dt;
      }
      if (p.drag) { const d = Math.pow(1 / (1 + p.drag), dt * 4); p.vx *= d; p.vy *= d; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.bounce && p.y > GROUND && p.vy > 0 && !(p.home && p.life < p.max - 0.7)) { p.y = GROUND; p.vy *= -p.bounce; p.vx *= 0.7; }
      if (this.ambient === "leaves" && p.color !== 0xffe96b && !p.grav && !p.glow) p.vx += Math.sin(this.time * 2 + p.y * 0.1) * dt * 20;
      const a = p.fade ? Math.max(0, Math.min(1, (p.life / p.max) * 1.5)) : 1;
      if (p.life > 0) {
        g.rect(Math.round(p.x), Math.round(p.y), p.size, p.size).fill({ color: p.color, alpha: a });
        if (p.glow > 0.3 && this.lightIdx < 110) this.light(p.x, p.y, 6, p.color, p.glow * a);
      }
    }
    this.parts = this.parts.filter((p) => p.life > 0 && p.y < VH + 20 && p.y > -60 && p.x > -60 && p.x < W + 60);

    for (const p of this.projs) this.drawProj(g, p);

    // sword
    if (h.state !== "dead") {
      const hx = h.x + h.facing * 8 + h.facing * h.lunge, hy = h.y - 12 + breathe * PX + jumpY;
      const ca = Math.cos(h.swordA) * h.facing, sa = Math.sin(h.swordA);
      const hot = this.fury >= 100 ? 0xffe96b : this.combo >= 20 ? 0xffb38a : 0xf4f4f4;
      for (let i = 3; i <= 26; i++) {
        const x = Math.round(hx + ca * i) - 1, y = Math.round(hy + sa * i) - 1;
        g.rect(x, y, 2, 2).fill(i < 7 ? 0x5a3a1e : i >= 25 ? 0xffffff : 0xc8d8e8);
        if (i >= 8 && i < 25) g.rect(x, y, 1, 1).fill(hot);
      }
      const px = -sa * h.facing, py = Math.cos(h.swordA);
      for (let j = -4; j <= 4; j++) g.rect(Math.round(hx + ca * 7 + px * j) - 1, Math.round(hy + sa * 7 + py * j) - 1, 2, 2).fill(0xffcd75);
      if (this.combo >= 10 || this.fury >= 100) this.light(hx + ca * 16, hy + sa * 16, 26, this.fury >= 100 ? 0xffe96b : this.combo >= 20 ? 0xef7d57 : 0x73eff7, 0.6);
    }

    // windup "!" telegraphs
    for (const e of this.enemies) {
      if (e.state === "dead") continue;
      const wu = e.windup * (e.boss ? 1 - e.boss.phase * 0.18 : 1);
      if (e.state !== "idle" || !this.started || !playing || e.windupT < wu - 0.7 || e.staggerT > 0) continue;
      if (Math.floor(this.time * 10) % 2) continue;
      const top = e.y - this.height(e) - 14;
      drawText("!", e.x - 2, top, 3, (x, y, s) => g.rect(Math.round(x), Math.round(y), s, s).fill(0xff3b3b));
    }
    // guard breaks: word pips + a fuse that burns down
    for (const e of this.enemies) {
      if (e.state !== "attack" || e.atk !== "heavy" || e.resolved) continue;
      const top = Math.round(e.y - this.height(e) - 16);
      const pw = 7, gap = 3, tw = e.breakNeed * pw + (e.breakNeed - 1) * gap;
      const x0 = Math.round(e.x - tw / 2);
      const blink = Math.floor(this.time * 12) % 2 === 0;
      for (let i = 0; i < e.breakNeed; i++) {
        const done = i < e.breakNeed - e.breakLeft;
        g.rect(x0 + i * (pw + gap) - 1, top - 1, pw + 2, pw + 2).fill(0x0b0a12);
        g.rect(x0 + i * (pw + gap), top, pw, pw).fill(done ? 0x73eff7 : blink ? 0xff3b3b : 0x7a1f2b);
      }
      const f = Math.max(0, 1 - e.stateT / e.breakDur);
      const bw = Math.max(tw, 30);
      g.rect(Math.round(e.x - bw / 2) - 1, top + pw + 3, bw + 2, 4).fill(0x0b0a12);
      g.rect(Math.round(e.x - bw / 2), top + pw + 4, Math.round(bw * f), 2).fill(f < 0.35 ? 0xff3b3b : 0xffcd75);
      const label = "TYPE " + e.breakLeft + (e.breakLeft === 1 ? " WORD" : " WORDS");
      drawText(label, Math.round(e.x - textWidth(label) / 2), top - 8, 1, (x, y, s) => g.rect(x, y, s, s).fill(0xffcd75));
      this.light(e.x, top + 3, 24, 0xff3b3b, 0.5);
    }

    // ---- HUD: boss/elite bar, floating text
    const hd = this.hud;
    hd.clear();
    const boss = this.enemies.find((e) => e.boss && e.state !== "dead") ?? this.enemies.find((e) => e.elite && e.state !== "dead");
    if (boss && this.mode === "play") {
      const bw = Math.min(240, W * 0.5), bx = Math.round((W - bw) / 2), by = W < 520 ? 40 : 18;
      const name = boss.st.name + (boss.staggerT > 0 ? "  - STAGGERED" : "");
      drawText(name, Math.round(W / 2 - textWidth(name) / 2) + 1, by - 9, 1, (x, y, s) => hd.rect(x, y, s, s).fill(0x0b0a12));
      drawText(name, Math.round(W / 2 - textWidth(name) / 2), by - 10, 1, (x, y, s) => hd.rect(x, y, s, s).fill(boss.staggerT > 0 ? 0x73eff7 : 0xffcd75));
      hd.rect(bx - 2, by - 2, bw + 4, 10).fill(0x0b0a12);
      hd.rect(bx - 1, by - 1, bw + 2, 8).fill(0x5a3a1e);
      hd.rect(bx, by, bw, 6).fill(0x2a1218);
      const f = Math.max(0, boss.hp / boss.maxHp) * bw;
      const col = boss.staggerT > 0 ? 0x73eff7 : b2c(boss.boss?.phase ?? 0);
      hd.rect(bx, by, f, 6).fill(col);
      hd.rect(bx, by, f, 1).fill(0xffb0a0);
      if (boss.boss) for (const m of [0.33, 0.66]) hd.rect(bx + Math.round(bw * m), by - 1, 1, 8).fill(0x0b0a12);
    }
    for (const f of this.floats) {
      f.life -= rawDt;
      f.y += f.vy * rawDt;
      f.vy *= 0.94;
      const a = Math.min(1, (f.life / f.max) * 2);
      const tw = textWidth(f.text, f.scale);
      const x = Math.round(Math.max(2, Math.min(W - tw - 2, f.x - tw / 2))), y = Math.round(f.y);
      drawText(f.text, x + 1, y + 1, f.scale, (px, py, s) => hd.rect(px, py, s, s).fill({ color: 0x0b0a12, alpha: a }));
      drawText(f.text, x, y, f.scale, (px, py, s) => hd.rect(px, py, s, s).fill({ color: f.color, alpha: a }));
    }
    this.floats = this.floats.filter((f) => f.life > 0);

    // ---- screen flash, shake, sea bob
    this.overlay.clear();
    if (this.flashA > 0.01) {
      this.overlay.rect(0, 0, W, VH).fill({ color: this.flashColor, alpha: this.flashA });
      this.flashA *= Math.pow(0.02, rawDt);
    }
    this.shake *= Math.pow(0.004, rawDt);
    const bob = this.biome === "sea" ? Math.round(Math.sin(this.time * 1.4) * 2) : 0;
    this.world.x = Math.round((Math.random() - 0.5) * this.shake * 2);
    this.world.y = Math.round((Math.random() - 0.5) * this.shake * 2) + bob;
    this.sky.y = -bob;

    for (let i = this.lightIdx; i < this.lights.length; i++) this.lights[i].visible = false;
  }

  /** title-screen demo: the hero fights on his own */
  private demo(dt: number) {
    this.demoT += dt;
    if (this.alive().length < 4 && Math.random() < dt * 0.9) {
      const r = ROSTER.forest;
      this.spawn(r[Math.floor(Math.random() * r.length)], 1);
    }
    if (Math.random() < dt * 0.08 && !this.volleys.length) this.volleys.push({ kind: "arrow", left: 3, next: this.time });
    if (this.demoT > 0.13) {
      this.demoT = 0;
      this.demoKeys++;
      this.correctKey();
      if (this.demoKeys % 6 === 0) this.wordComplete(5 + (this.demoKeys % 4), true);
      if (this.combo > 40) this.combo = 0;
    }
  }
}
