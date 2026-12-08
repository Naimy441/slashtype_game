// "Chip": an 8-bit sound engine on Web Audio.
// Plays the hand-written songs in music.ts with NES-style voices (pulse leads, square+triangle bass,
// noise drums), pumping sidechain on the kick, an echo on the lead and a bit-crusher for grit.
// Layers kick in as your combo grows, and sword slashes play notes from the current chord.
import { compile, SONGS, type Compiled } from "./music";
import type { BiomeId } from "./story";

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Chip {
  ctx: AudioContext | null = null;
  master!: GainNode;
  music!: GainNode;
  pump!: GainNode; // melodic instruments, ducked by the kick
  drumBus!: GainNode;
  leadBus!: GainNode;
  echo!: DelayNode;
  tone!: BiquadFilterNode; // opens up as you start typing
  filter!: BiquadFilterNode; // trip wobble
  sfxBus!: GainNode;
  sfxDuck!: GainNode;
  musicDuck!: GainNode;
  impactBus!: GainNode; // low thuds: never ducked, saturated for small speakers
  panIn: GainNode[] = []; // 9 HRTF positions, left to right
  curPan = 4;
  noiseBuf!: AudioBuffer;
  pulse12!: PeriodicWave;
  pulse25!: PeriodicWave;
  muted = false;

  song: Compiled = compile(SONGS.title);
  songs = new Map<string, Compiled>();
  step = 0;
  nextTime = 0;
  timer: ReturnType<typeof setInterval> | null = null;
  intensity = 0;
  lastCoin = 0;
  chord = { root: 0, tones: [0, 4, 7] };

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.6;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;
    this.master.connect(comp).connect(ctx.destination);

    // music chain: [pump + drums] -> crusher -> tone -> filter -> music gain -> master
    this.music = ctx.createGain();
    this.music.gain.value = 0.5;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 18000;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = 18000;
    this.tone.Q.value = 2;
    const crush = ctx.createWaveShaper();
    crush.curve = this.crushCurve(6);
    const pre = ctx.createGain();
    pre.gain.value = 0.9;
    this.musicDuck = ctx.createGain();
    pre.connect(crush).connect(this.tone).connect(this.filter).connect(this.music).connect(this.musicDuck).connect(this.master);

    this.pump = ctx.createGain();
    this.pump.connect(pre);
    this.drumBus = ctx.createGain();
    this.drumBus.gain.value = 0.9;
    this.drumBus.connect(pre);

    // lead with a dotted-eighth echo
    this.leadBus = ctx.createGain();
    this.leadBus.connect(this.pump);
    this.echo = ctx.createDelay(1);
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = "lowpass";
    echoTone.frequency.value = 3500;
    this.leadBus.connect(this.echo);
    this.echo.connect(echoTone).connect(fb).connect(this.echo);
    echoTone.connect(wet).connect(this.pump);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.5;
    this.sfxDuck = ctx.createGain();
    this.sfxBus.connect(this.sfxDuck).connect(this.master);

    // positional audio: sounds are placed where they happen on screen (HRTF = real 3D on headphones)
    for (let i = 0; i < 9; i++) {
      const x = -1 + i * 0.25;
      const th = (x * 80 * Math.PI) / 180;
      const pn = new PannerNode(ctx, {
        panningModel: "HRTF", distanceModel: "linear", refDistance: 1, maxDistance: 10000, rolloffFactor: 0,
        positionX: Math.sin(th), positionY: 0, positionZ: -Math.cos(th),
      });
      const g = ctx.createGain();
      g.connect(pn).connect(this.sfxBus);
      this.panIn.push(g);
    }

    // impact bus: harmonic saturation so laptop speakers "hear" the sub
    this.impactBus = ctx.createGain();
    this.impactBus.gain.value = 0.9;
    const sat = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); }
    sat.curve = curve;
    sat.oversample = "4x";
    this.impactBus.connect(sat).connect(this.master);


    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.pulse12 = this.pulseWave(0.125);
    this.pulse25 = this.pulseWave(0.25);
  }

  private crushCurve(bits: number) {
    const n = 8192, levels = Math.pow(2, bits - 1);
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.round(x * levels) / levels;
    }
    return c;
  }

  private pulseWave(duty: number) {
    const n = 64;
    const real = new Float32Array(n), imag = new Float32Array(n);
    for (let i = 1; i < n; i++) real[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty);
    return this.ctx!.createPeriodicWave(real, imag);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (!this.ctx) return;
    if (this.ctx.state !== "running") this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m ? 0 : 0.6, t, 0.02);
  }

  // ------------------------------------------------------------------ transport

  stopTimer: ReturnType<typeof setTimeout> | null = null;
  current = "";

  play(id: BiomeId | "title" | "boss") {
    this.ensure();
    const ctx = this.ctx!;
    // a pending stopMusic() must not kill the song we're starting now
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    this.current = id;
    let s = this.songs.get(id);
    if (!s) {
      s = compile(SONGS[id]);
      this.songs.set(id, s);
    }
    this.song = s;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.06;
    this.echo.delayTime.value = (60 / s.bpm) * 0.75;
    this.music.gain.cancelScheduledValues(ctx.currentTime);
    this.music.gain.setValueAtTime(0.5, ctx.currentTime);
    if (!this.timer) this.timer = setInterval(() => this.tick(), 25);
  }

  stopMusic(fade = 0.4) {
    if (!this.ctx) return;
    this.music.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3);
    if (this.stopTimer) clearTimeout(this.stopTimer);
    this.stopTimer = setTimeout(() => {
      this.stopTimer = null;
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
    }, fade * 1000 + 50);
  }

  /** 0 = waiting (muffled beat), 1 = typing (lead), 2 = combo 5+ (harmony + arps), 3 = combo 15+ (everything) */
  setIntensity(n: number) {
    if (n === this.intensity) return;
    const up = n > this.intensity;
    this.intensity = n;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone.frequency.cancelScheduledValues(t);
    this.tone.frequency.setTargetAtTime(n === 0 ? 700 : 18000, t, n === 0 ? 0.1 : 0.25);
    if (up && n >= 2) this.crash(t, n === 3 ? 0.5 : 0.3, this.drumBus);
  }

  private tick() {
    const ctx = this.ctx!;
    const s = this.song;
    const sixteenth = 60 / s.bpm / 4;
    if (ctx.state === "suspended") ctx.resume();
    // after the tab was throttled, skip ahead instead of firing a burst of stale notes
    if (this.nextTime < ctx.currentTime - 0.25) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.12) {
      let t = this.nextTime;
      if (s.swing && this.step % 2 === 1) t += sixteenth * s.swing;
      this.schedule(this.step % (s.bars * 16), t, sixteenth);
      this.nextTime += sixteenth;
      this.step++;
    }
  }

  private schedule(step: number, t: number, sx: number) {
    const s = this.song;
    const I = this.intensity;
    const bar = Math.floor(step / 16);
    const st = step % 16;
    const ch = s.chords[bar];
    this.chord = ch;
    const chorus = s.chorus[bar];

    // ---- drums
    const d = s.drums[step];
    const sparse = I === 0;
    if (d === "k" || d === "x" || d === "c") {
      if (!sparse || st % 4 === 0) this.kick(t, d === "k" ? 0.75 : 1, this.drumBus);
    }
    if ((d === "s" || d === "z") && !sparse) this.snare(t, d === "s" ? 0.45 : 0.6, this.drumBus);
    if (d === "h" || d === "x" || d === "z") this.hat(t, st % 4 === 2 ? 0.22 : 0.13, this.drumBus);
    if (d === "o") this.hat(t, 0.25, this.drumBus, 0.18);
    if (d === "c" && I >= 2) this.crash(t, 0.35, this.drumBus);
    if (I >= 3 && st % 2 === 1 && d === ".") this.hat(t, 0.08, this.drumBus);

    // ---- bass: square + triangle sub
    for (const n of s.bass) {
      if (n.step !== step) continue;
      const dur = Math.max(sx * 0.9, n.len * sx * 0.92);
      this.voice("square", mtof(n.midi), t, dur, 0.13, this.pump);
      this.voice("triangle", mtof(n.midi - 12), t, dur, 0.5, this.pump);
    }

    // ---- lead (+ harmony, + octave doubling)
    if (I >= 1) {
      for (const n of s.lead) {
        if (n.step !== step) continue;
        const f = mtof(n.midi);
        const dur = n.len * sx * 0.95;
        this.voice(this.pulse25, f, t, dur, 0.2, this.leadBus, { vib: true });
        this.voice("square", f * 1.004, t, dur, 0.06, this.leadBus);
        if (I >= 2) this.voice(this.pulse12, mtof(this.harmony(n.midi, ch)), t, dur, 0.09, this.pump, { vib: true });
        if (I >= 3) this.voice(this.pulse12, f * 2, t, dur * 0.9, 0.05, this.leadBus);
      }
    }

    // ---- arpeggio
    if (I >= 2 || (s.arpAlways && I >= 1)) {
      const seq = [0, 1, 2, 3, 2, 1];
      const k = seq[step % seq.length];
      const midi = 60 + ch.root + (k === 3 ? 12 : ch.tones[k]);
      this.voice(this.pulse12, mtof(midi + 12), t, sx * 0.7, 0.06, this.pump);
    }

    // ---- power-chord chugs in the chorus at high combo
    if (I >= 3 && chorus && [0, 3, 6, 8, 10, 12, 14].includes(st)) {
      const r = 48 + ch.root;
      for (const iv of [0, 7, 12]) this.voice("square", mtof(r + iv), t, sx * 0.8, 0.05, this.pump);
    }

    // ---- soft pad while waiting so it never feels empty
    if (I === 0 && st === 0) {
      for (const iv of ch.tones) this.voice(this.pulse12, mtof(60 + ch.root + iv), t, sx * 15, 0.05, this.pump, { attack: 0.2 });
    }
  }

  /** nearest chord tone below the melody note */
  private harmony(midi: number, ch: { root: number; tones: number[] }) {
    for (let m = midi - 3; m > midi - 10; m--) {
      if (ch.tones.includes((((m - ch.root) % 12) + 12) % 12)) return m;
    }
    return midi - 12;
  }

  // ------------------------------------------------------------------ voices

  private voice(wave: OscillatorType | PeriodicWave, freq: number, t: number, dur: number, vol: number, dest: AudioNode,
    o: { slide?: number; vib?: boolean; attack?: number } = {}) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    if (typeof wave === "string") osc.type = wave as OscillatorType;
    else osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
    if (o.vib && dur > 0.25) {
      // delayed vibrato on long notes, classic NES lead
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.setValueAtTime(0, t);
      lg.gain.setValueAtTime(0, t + 0.15);
      lg.gain.linearRampToValueAtTime(freq * 0.015, t + dur);
      lfo.connect(lg).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    const a = o.attack ?? 0.003;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setTargetAtTime(vol * 0.7, t + a, 0.08);
    g.gain.setValueAtTime(vol * 0.7, t + Math.max(a, dur - 0.03));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(t: number, dur: number, vol: number, dest: AudioNode, type: BiquadFilterType, f0: number, f1?: number, q = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  private kick(t: number, vol: number, dest: AudioNode) {
    this.voice("sine", 170, t, 0.22, vol, dest, { slide: 42 });
    this.voice("square", 120, t, 0.02, vol * 0.35, dest, { slide: 60 }); // click
    // sidechain pump
    if (dest === this.drumBus && this.pump) {
      const p = this.pump.gain;
      p.setValueAtTime(0.4, t);
      p.linearRampToValueAtTime(1, t + 0.16);
    }
  }
  private snare(t: number, vol: number, dest: AudioNode) {
    this.noise(t, 0.16, vol, dest, "bandpass", 2200, 1200, 0.8);
    this.noise(t, 0.06, vol * 0.6, dest, "highpass", 6000);
    this.voice("triangle", 210, t, 0.08, vol * 0.9, dest, { slide: 110 });
  }
  private hat(t: number, vol: number, dest: AudioNode, len = 0.035) {
    this.noise(t, len, vol, dest, "highpass", 8000);
  }
  private crash(t: number, vol: number, dest: AudioNode) {
    this.noise(t, 1.1, vol, dest, "highpass", 4500, 2500);
  }

  // ------------------------------------------------------------------ sfx

  private get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }
  private ok() {
    return !!this.ctx;
  }
  /** i-th tone of the current chord, stacked upward through octaves */
  private chordNote(i: number, base = 72) {
    const tones = this.chord.tones;
    return base + this.chord.root + tones[i % tones.length] + 12 * Math.floor(i / tones.length);
  }

  /** place the next sound effect on screen: -1 = far left, 1 = far right */
  at(p: number) {
    this.curPan = Math.round((Math.max(-1, Math.min(1, p)) + 1) * 4);
    return this;
  }
  private take(): AudioNode {
    const n = this.panIn[this.curPan] ?? this.sfxBus;
    this.curPan = 4;
    return n;
  }

  key() {
    if (!this.ok()) return;
    const o = this.take();
    this.noise(this.now, 0.012, 0.05, o, "highpass", 6000);
  }

  /** Slash notes climb the current chord as your combo grows — your typing plays along with the song. */
  slash(combo: number, perfect: boolean) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.noise(t, 0.11, 0.3, o, "bandpass", 3500, 600, 2);
    const f = mtof(this.chordNote((combo - 1) % 7, 72));
    this.voice(this.pulse25, f, t, 0.09, perfect ? 0.12 : 0.07, o);
    if (perfect) this.voice(this.pulse12, f * 2, t + 0.03, 0.07, 0.05, o);
  }

  hit(crit: boolean, kind?: string) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    if (kind) this.matHit(kind, o, t, crit);
    this.voice("square", crit ? 440 : 320, t, 0.09, 0.16, o, { slide: 55 });
    this.noise(t, 0.09, 0.32, o, "lowpass", 3000, 250);
  }

  kill(boss: boolean, kind?: string) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    if (kind) this.matDie(kind, o, t);
    this.noise(t, boss ? 1.8 : 0.32, boss ? 0.7 : 0.38, o, "lowpass", boss ? 3000 : 5000, 70);
    for (let i = 0; i < 4; i++) this.voice(this.pulse25, mtof(this.chordNote(i + 1, 72)), t + i * 0.03, 0.08, 0.09, o);
    if (boss) [12, 7, 4, 0, -5, -12].forEach((iv, i) => this.voice(this.pulse25, mtof(this.chordNote(0, 72) + iv), t + 0.25 + i * 0.12, 0.25, 0.14, o));
  }

  parry() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("square", 1568, t, 0.05, 0.09, o);
    this.voice("square", 2349, t, 0.04, 0.06, o);
    this.voice("triangle", 1250, t, 0.3, 0.25, o, { slide: 1180 });
    this.noise(t, 0.07, 0.3, o, "highpass", 5000);
  }

  hurt() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("square", 260, t, 0.22, 0.2, o, { slide: 50 });
    this.noise(t, 0.22, 0.38, o, "lowpass", 1400, 100);
  }

  trip(brokeCombo: boolean) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("triangle", 420, t, 0.22, 0.25, o, { slide: 110 });
    this.voice(this.pulse12, 200, t, 0.08, 0.05, o, { slide: 90 });
    // the song stumbles with you: a quick muffle
    const f = this.filter.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(brokeCombo ? 350 : 1500, t);
    f.exponentialRampToValueAtTime(18000, t + (brokeCombo ? 0.55 : 0.22));
  }

  coin() {
    if (!this.ok()) return;
    const o = this.take();
    if (this.now - this.lastCoin < 0.045) return;
    this.lastCoin = this.now;
    const t = this.now;
    this.voice(this.pulse25, 988, t, 0.05, 0.06, o);
    this.voice(this.pulse25, 1319, t + 0.05, 0.1, 0.06, o);
  }

  chest() {
    if (!this.ok()) return;
    const o = this.take();
    for (let i = 0; i < 5; i++) this.voice(this.pulse25, mtof(this.chordNote(i, 72)), this.now + i * 0.06, 0.14, 0.1, o);
  }

  thud() {
    if (!this.ok()) return;
    const o = this.take();
    this.kick(this.now, 0.5, o);
  }

  spawn() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("sawtooth", 110, t, 0.25, 0.07, o, { slide: 70 });
    this.voice("sawtooth", 117, t, 0.25, 0.05, o, { slide: 72 });
  }

  roar() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.noise(t, 1.4, 0.6, o, "lowpass", 900, 120, 4);
    this.voice("sawtooth", 160, t, 1.3, 0.18, o, { slide: 45 });
    this.voice("sawtooth", 168, t, 1.3, 0.14, o, { slide: 47 });
  }

  finisher() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.noise(t, 0.6, 0.5, o, "bandpass", 400, 6000, 1.5);
    for (let i = 0; i < 4; i++) this.voice(this.pulse25, mtof(this.chordNote(i, 60)), t + 0.1, 0.7, 0.07, o);
    this.kick(t, 1, o);
    this.crash(t, 0.4, o);
  }

  revive() {
    if (!this.ok()) return;
    const o = this.take();
    [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => this.voice(this.pulse12, mtof(m), this.now + i * 0.05, 0.2, 0.09, o));
  }

  death() {
    if (!this.ok()) return;
    const o = this.take();
    this.stopMusic(0.3);
    [67, 66, 65, 64, 52].forEach((m, i) => this.voice(this.pulse25, mtof(m), this.now + 0.2 + i * 0.28, i === 4 ? 1.2 : 0.26, 0.15, o, { vib: i === 4 }));
  }

  fanfare() {
    if (!this.ok()) return;
    const o = this.take();
    const seq: [number, number][] = [[67, 0.11], [67, 0.11], [67, 0.11], [72, 0.45], [70, 0.22], [72, 0.11], [76, 0.7]];
    let t = this.now + 0.05;
    for (const [m, d] of seq) {
      this.voice(this.pulse25, mtof(m), t, d * 0.95, 0.13, o);
      this.voice(this.pulse12, mtof(m - 5), t, d * 0.95, 0.06, o);
      this.voice("triangle", mtof(m - 24), t, d * 0.95, 0.3, o);
      t += d;
    }
    this.crash(this.now + 0.4, 0.3, o);
  }

  /** enemy projectile launch */
  shoot(kind: string) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    switch (kind) {
      case "arrow":
        this.noise(t, 0.12, 0.18, o, "bandpass", 5000, 1500, 3);
        break;
      case "bomb": case "cannon":
        this.kick(t, 0.6, o);
        this.noise(t, 0.25, 0.3, o, "lowpass", 1500, 200);
        break;
      case "lightning":
        this.noise(t, 0.5, 0.5, o, "highpass", 2000, 600);
        this.voice("square", 1800, t, 0.3, 0.06, o, { slide: 200 });
        break;
      case "rock": case "meteor":
        this.noise(t, 0.5, 0.25, o, "lowpass", 600, 2500);
        break;
      default: // fireball, bolt, icicle, flame
        this.voice(this.pulse12, 300, t, 0.25, 0.07, o, { slide: 900 });
        this.noise(t, 0.2, 0.15, o, "bandpass", 1200, 3000, 2);
    }
  }


  // ------------------------------------------------------------------ combat foley

  private snd(kind: string) {
    return SND[kind] ?? { m: "flesh" as Mat, p: 1 };
  }

  /** hero sword whoosh */
  swing(type: "jab" | "strike" | "spin" | "block") {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    if (type === "jab") this.noise(t, 0.05, 0.05, o, "bandpass", 2600, 5200, 2);
    else if (type === "strike") this.noise(t, 0.13, 0.22, o, "bandpass", 900, 4200, 1.6);
    else if (type === "block") this.noise(t, 0.08, 0.15, o, "bandpass", 3000, 1500, 2);
    else {
      this.noise(t, 0.16, 0.25, o, "bandpass", 700, 3600, 1.5);
      this.noise(t + 0.13, 0.18, 0.2, o, "bandpass", 3600, 800, 1.5);
    }
  }

  /** an enemy commits to an attack: whoosh + a voice that fits the creature */
  enemyAttack(kind: string) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    const { m, p } = this.snd(kind);
    this.noise(t + 0.04, 0.14, 0.12, o, "bandpass", 700 * p, 2600 * p, 1.4);
    switch (m) {
      case "flesh": this.voice("sawtooth", 190 * p, t, 0.13, 0.07, o, { slide: 120 * p }); break;
      case "beast":
        this.voice("sawtooth", 130 * p, t, 0.22, 0.08, o, { slide: 90 * p, vib: true });
        this.noise(t, 0.2, 0.12, o, "lowpass", 900 * p, 400 * p, 3);
        break;
      case "bone": for (let i = 0; i < 4; i++) this.noise(t + i * 0.03, 0.015, 0.14, o, "highpass", 3200); break;
      case "metal": this.voice("square", 1250 * p, t, 0.05, 0.05, o); this.noise(t, 0.08, 0.08, o, "highpass", 5000); break;
      case "slime": this.voice("sine", 320 * p, t, 0.16, 0.18, o, { slide: 90 * p }); break;
      case "spirit": this.noise(t, 0.25, 0.08, o, "highpass", 4500); this.voice("sine", 900 * p, t, 0.25, 0.06, o, { slide: 1400 * p }); break;
      case "fire": this.noise(t, 0.3, 0.2, o, "bandpass", 500, 1600, 1.2); break;
      case "rock": this.noise(t, 0.3, 0.25, o, "lowpass", 400, 150, 2); this.voice("sawtooth", 60 * p, t, 0.25, 0.08, o, { slide: 45 }); break;
    }
  }

  private matHit(kind: string, o: AudioNode, t: number, crit: boolean) {
    const { m, p } = this.snd(kind);
    const v = crit ? 1.3 : 1;
    switch (m) {
      case "flesh": this.voice("sine", 150 * p, t, 0.1, 0.35 * v, o, { slide: 55 }); this.noise(t, 0.07, 0.15, o, "lowpass", 1200, 300); break;
      case "beast": this.voice("square", 620 * p, t, 0.08, 0.06 * v, o, { slide: 380 * p }); this.voice("sine", 120 * p, t, 0.1, 0.3, o, { slide: 50 }); break;
      case "bone": this.noise(t, 0.05, 0.3 * v, o, "bandpass", 2500, 1800, 4); this.noise(t + 0.03, 0.02, 0.2, o, "highpass", 4000); break;
      case "metal": for (const f of [1780, 2690, 3910]) this.voice("square", f * p, t, 0.28, 0.022 * v, o); this.noise(t, 0.03, 0.25, o, "highpass", 6000); break;
      case "slime": this.noise(t, 0.14, 0.3 * v, o, "lowpass", 700, 180, 2); this.voice("sine", 230 * p, t, 0.14, 0.2, o, { slide: 80 }); break;
      case "spirit": this.voice(this.pulse12, 1400 * p, t, 0.14, 0.05 * v, o, { slide: 850 * p }); this.noise(t, 0.12, 0.12, o, "highpass", 3500); break;
      case "fire": this.noise(t, 0.2, 0.2 * v, o, "highpass", 2800, 5000); this.voice("sine", 120, t, 0.08, 0.2, o, { slide: 50 }); break;
      case "rock": this.noise(t, 0.2, 0.4 * v, o, "lowpass", 900, 140); this.voice("square", 85 * p, t, 0.12, 0.1, o, { slide: 45 }); break;
    }
  }

  private matDie(kind: string, o: AudioNode, t: number) {
    const { m, p } = this.snd(kind);
    switch (m) {
      case "flesh":
        this.voice("sawtooth", 230 * p, t, 0.38, 0.08, o, { slide: 70 * p, vib: true });
        this.voice("sine", 110, t, 0.2, 0.35, o, { slide: 40 });
        break;
      case "beast":
        this.voice("square", 950 * p, t, 0.28, 0.07, o, { slide: 210 * p });
        this.voice("sine", 100 * p, t, 0.25, 0.3, o, { slide: 35 });
        break;
      case "bone":
        for (let i = 0; i < 8; i++) this.noise(t + i * 0.035 + Math.random() * 0.03, 0.02, 0.2 - i * 0.015, o, "bandpass", 1800 + Math.random() * 2500, undefined, 3);
        break;
      case "metal":
        for (const f of [1500, 2240, 3300]) this.voice("square", f * p, t, 0.45, 0.025, o);
        for (let i = 1; i < 4; i++) this.noise(t + i * 0.09, 0.06, 0.15, o, "bandpass", 2000 - i * 300, undefined, 3);
        this.voice("sine", 90, t + 0.25, 0.2, 0.3, o, { slide: 40 });
        break;
      case "slime":
        this.voice("sine", 340 * p, t, 0.35, 0.3, o, { slide: 40 });
        this.noise(t, 0.3, 0.3, o, "lowpass", 900, 120, 3);
        break;
      case "spirit":
        this.voice("sine", 1150 * p, t, 0.7, 0.08, o, { slide: 260 * p, vib: true });
        this.noise(t, 0.6, 0.1, o, "highpass", 3000, 8000);
        break;
      case "fire":
        this.noise(t, 0.5, 0.22, o, "highpass", 1800, 7000);
        this.voice("sine", 400, t, 0.06, 0.15, o, { slide: 900 });
        break;
      case "rock":
        this.noise(t, 0.7, 0.5, o, "lowpass", 700, 70, 2);
        for (let i = 0; i < 3; i++) this.voice("sine", 90 - i * 15, t + i * 0.12, 0.18, 0.35, o, { slide: 35 });
        break;
    }
  }

  /** heavy footfall (bosses and big brutes) */
  stomp(size = 1) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("sine", 70, t, 0.2, 0.3 * size, o, { slide: 40 });
    this.noise(t, 0.18, 0.18 * size, o, "lowpass", 260, 80, 2);
  }

  /** slam landing / guard-break crush */
  impact(size = 1) {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.noise(t, 0.25, 0.3 * size, o, "lowpass", 900, 90, 1.5);
    this.kick(t, 0.6 * size, o);
  }

  explode() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.noise(t, 0.6, 0.55, o, "lowpass", 2400, 90, 1.2);
    this.voice("sine", 85, t, 0.3, 0.35, o, { slide: 40 });
  }

  /** a parried projectile flies back */
  deflect() {
    if (!this.ok()) return;
    const o = this.take();
    const t = this.now;
    this.voice("square", 900, t, 0.18, 0.05, o, { slide: 2600 });
    this.noise(t, 0.15, 0.12, o, "bandpass", 2000, 7000, 2);
  }

  // ------------------------------------------------------------------ boss bass design

  /** squash music & sfx so the bass owns the mix, then let them breathe back in */
  duck(level: number, hold: number, release: number, music = true) {
    if (!this.ok()) return;
    const t = this.now;
    const gains = music ? [this.sfxDuck.gain, this.musicDuck.gain] : [this.sfxDuck.gain];
    for (const g of gains) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(level, t + 0.02);
      g.setValueAtTime(level, t + hold);
      g.linearRampToValueAtTime(1, t + hold + release);
    }
  }

  /** briefly lower the music so a moment can land, then bring it back */
  private dipMusic(level: number, attack: number, hold: number, release: number) {
    const g = this.musicDuck.gain, t = this.now;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(level, t + attack);
    g.setValueAtTime(level, t + attack + hold);
    g.linearRampToValueAtTime(1, t + attack + hold + release);
  }

  /** boss entrance: the music dips so the roar lands. Returns seconds until the reveal. */
  bossIntro(): number {
    if (!this.ok()) return 0;
    this.dipMusic(0.4, 0.3, 0.5, 1.0);
    return 0.3;
  }

  /** the boss falls */
  bossDeath() {
    if (!this.ok()) return;
    this.dipMusic(0.3, 0.05, 1.2, 1.2);
  }

  /** make sure ducks are reset (new stage, title, death) */
  calm() {
    if (!this.ok()) return;
    const t = this.now;
    for (const g of [this.musicDuck.gain, this.sfxDuck.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(1, t + 0.3);
    }
  }

  select() {
    if (!this.ok()) return;
    const o = this.take();
    this.voice(this.pulse25, 660, this.now, 0.06, 0.09, o);
    this.voice(this.pulse25, 990, this.now + 0.06, 0.1, 0.09, o);
  }
}

type Mat = "flesh" | "beast" | "bone" | "metal" | "slime" | "spirit" | "fire" | "rock";
/** what each creature is made of, and how big it sounds (higher p = smaller, squeakier) */
const SND: Record<string, { m: Mat; p: number }> = {
  goblin: { m: "flesh", p: 1.6 }, wolf: { m: "beast", p: 1.1 }, bat: { m: "beast", p: 2.3 }, boar: { m: "beast", p: 0.75 },
  archer: { m: "flesh", p: 1.3 }, bomber: { m: "flesh", p: 1.4 }, orc: { m: "flesh", p: 0.6 }, imp: { m: "fire", p: 1.8 },
  slime: { m: "slime", p: 1 }, fireelem: { m: "fire", p: 1 }, golem: { m: "rock", p: 0.5 }, shaman: { m: "spirit", p: 1.1 },
  pirate: { m: "bone", p: 1 }, crab: { m: "rock", p: 1.4 }, gull: { m: "beast", p: 2.5 }, cannoneer: { m: "metal", p: 1.1 },
  tentacle: { m: "slime", p: 0.5 }, yeti: { m: "beast", p: 0.5 }, wraith: { m: "spirit", p: 1.3 }, frostmage: { m: "spirit", p: 1.2 },
  knight: { m: "metal", p: 0.9 }, skeleton: { m: "bone", p: 1.1 }, ghost: { m: "spirit", p: 1.5 }, necro: { m: "spirit", p: 0.8 },
  dragon: { m: "beast", p: 0.35 },
};

/** one sound engine per page, even if the game component remounts */
export function getChip(): Chip {
  const g = globalThis as unknown as { __slashtypeChip?: Chip };
  return (g.__slashtypeChip ??= new Chip());
}
