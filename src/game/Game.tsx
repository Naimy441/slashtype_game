"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getChip, type Chip } from "./audio";
import type { Engine, RunState } from "./engine";
import { Campfire, GameOver, BattleReport, type StageResult } from "./Screens";
import { HERO_IDLE, spriteCanvas } from "./sprites";
import { BIOMES, BOONS, BOSS_LINES, buildRun, parsePassage, shuffle, toWords, type BiomeId, type Boon, type ParsedPassage, type StageDef } from "./story";
import TypingArea from "./TypingArea";
import { TypingSession } from "./typing";

type Screen = "title" | "play" | "review" | "draft" | "over";

const START_HP = 50;
const POTION_COST = 25;
const POTION_HEAL = 12;
const newRun = (): RunState => ({ hp: START_HP, maxHp: START_HP, gold: 0, boons: new Set(), revived: false, stageIndex: 0 });

export const BIOME_ICON: Record<BiomeId, string> = { forest: "🌲", volcano: "🌋", sea: "⚓", ice: "❄️", crypt: "💀", lair: "🐉" };

const comboTier = (c: number) =>
  c >= 40 ? "LEGENDARY" : c >= 30 ? "GODLIKE" : c >= 20 ? "UNSTOPPABLE" : c >= 12 ? "RAMPAGE" : c >= 6 ? "ON FIRE" : "COMBO";

export default function Game() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const chipRef = useRef<Chip | null>(null);
  const runRef = useRef<RunState>(newRun());
  const stagesRef = useRef<StageDef[]>([]);
  const parsedRef = useRef<ParsedPassage | null>(null);
  const historyRef = useRef<StageResult[]>([]);
  const boonListRef = useRef<Boon[]>([]);
  const bossLinesRef = useRef<string[]>([]);
  const finishingRef = useRef(false);

  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>("title");
  const [session, setSession] = useState<TypingSession | null>(null);
  const [version, setVersion] = useState(0);
  const [shake, setShake] = useState(0);
  const [, setHudTick] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [lastResult, setLastResult] = useState<StageResult | null>(null);
  const [choices, setChoices] = useState<Boon[]>([]);
  const [victory, setVictory] = useState(false);
  const [casual, setCasual] = useState(false);
  const [muted, setMuted] = useState(false);
  const [best, setBest] = useState<{ stages: number; wpm: number } | null>(null);
  const [hpFlash, setHpFlash] = useState(0);
  const [portrait, setPortrait] = useState("");

  const chip = () => (chipRef.current ??= getChip());

  // ---------------------------------------------------------------- engine boot
  useEffect(() => {
    let dead = false;
    try {
      setCasual(localStorage.getItem("slashtype.casual") === "1");
      setMuted(localStorage.getItem("slashtype.muted") === "1");
      const b = localStorage.getItem("slashtype.best");
      if (b) setBest(JSON.parse(b));
    } catch {}
    // hero portrait for the HUD, cropped from the sprite
    setPortrait(spriteCanvas(HERO_IDLE.slice(0, 8)).toDataURL());
    (async () => {
      const { Engine } = await import("./engine");
      if (dead || !hostRef.current) return;
      const e = await Engine.create(hostRef.current, chip());
      if (dead) return e.destroy();
      engineRef.current = e;
      (window as unknown as { __engine: Engine }).__engine = e;
      e.attract();
      setReady(true);
    })();
    return () => {
      dead = true;
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  const onDeathRef = useRef<() => void>(() => {});
  useEffect(() => {
    const e = engineRef.current;
    if (!e) return;
    let lastHp = e.run.hp;
    e.onHud = () => {
      if (e.run.hp < lastHp) setHpFlash((n) => n + 1);
      lastHp = e.run.hp;
      setHudTick((n) => n + 1);
      if (e.started && e.mode === "play") chip().setIntensity(e.combo >= 15 ? 3 : e.combo >= 5 ? 2 : 1);
    };
    e.onDeath = () => onDeathRef.current();
    e.onBossDown = () => onBossDownRef.current();
  }, [ready]);
  const onBossDownRef = useRef<() => void>(() => {});

  // ---------------------------------------------------------------- run flow
  const startStage = useCallback((i: number) => {
    const e = engineRef.current!;
    const run = runRef.current;
    run.stageIndex = i;
    const st = stagesRef.current[i];
    const parsed = parsePassage(st.passage, casual);
    parsedRef.current = parsed;
    const s = new TypingSession(parsed.words);
    bossLinesRef.current = shuffle(BOSS_LINES[st.biome]);
    finishingRef.current = false;
    setSession(s);
    setVersion((v) => v + 1);
    setLiveWpm(0);
    e.startStage(run, st.biome);
    chip().play(st.biome);
    chip().setIntensity(0);
    for (const t of parsed.tags[0] ?? []) e.spawn(t.kind, t.count, t.mod);
    setScreen("play");
    window.getSelection()?.removeAllRanges();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, [casual]);

  const startRun = useCallback(() => {
    chip().ensure();
    chip().select();
    runRef.current = newRun();
    stagesRef.current = buildRun();
    historyRef.current = [];
    boonListRef.current = [];
    startStage(0);
  }, [startStage]);

  const saveBest = useCallback(() => {
    const h = historyRef.current;
    const stages = h.filter((x) => !x.died).length;
    const wpm = h.length ? h.reduce((a, x) => a + x.result.wpm, 0) / h.length : 0;
    if (!best || stages > best.stages || (stages === best.stages && wpm > best.wpm)) {
      const b = { stages, wpm };
      setBest(b);
      try { localStorage.setItem("slashtype.best", JSON.stringify(b)); } catch {}
    }
  }, [best]);

  const recordStage = useCallback((died: boolean) => {
    const e = engineRef.current!;
    const s = session!;
    const res: StageResult = {
      biome: stagesRef.current[runRef.current.stageIndex].biome,
      stage: runRef.current.stageIndex,
      result: s.result(),
      stats: { ...e.stats },
      died,
      casual,
    };
    historyRef.current.push(res);
    setLastResult(res);
    return res;
  }, [session, casual]);

  onDeathRef.current = () => {
    if (!session) return;
    recordStage(true);
    setVictory(false);
    saveBest();
    setScreen("over");
  };

  const finishStage = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const e = engineRef.current!;
    session?.stop();
    recordStage(false);
    e.finish(() => {
      const last = runRef.current.stageIndex >= stagesRef.current.length - 1;
      chip().play("title");
      chip().setIntensity(2);
      chip().fanfare();
      if (last) {
        setVictory(true);
        saveBest();
        setScreen("over");
      } else setScreen("review");
    });
  }, [recordStage, saveBest, session]);
  onBossDownRef.current = finishStage;

  /** while the boss stands, the tale keeps going */
  const feedBossLines = useCallback(() => {
    const e = engineRef.current;
    if (!e || !session || !e.bossAlive) return;
    let added = false;
    while (session.remaining < 18) {
      if (!bossLinesRef.current.length) bossLinesRef.current = shuffle(BOSS_LINES[stagesRef.current[runRef.current.stageIndex].biome]);
      session.extend(toWords(bossLinesRef.current.shift()!, casual));
      added = true;
    }
    if (added) setVersion((v) => v + 1);
  }, [session, casual]);

  const toDraft = useCallback(() => {
    const owned = runRef.current.boons;
    const pool = BOONS.filter((b) => b.id === "ironskin" || !owned.has(b.id));
    setChoices(shuffle(pool).slice(0, 3));
    chip().select();
    setScreen("draft");
  }, []);

  const pickBoon = useCallback((b: Boon) => {
    const run = runRef.current;
    if (b.id === "ironskin") { run.maxHp += 12; run.hp += 12; }
    else run.boons.add(b.id);
    boonListRef.current.push(b);
    run.hp = Math.min(run.maxHp, run.hp + 5); // campfire rest
    chip().select();
    startStage(run.stageIndex + 1);
  }, [startStage]);

  const buyPotion = useCallback(() => {
    const run = runRef.current;
    if (run.gold < POTION_COST || run.hp >= run.maxHp) return;
    run.gold -= POTION_COST;
    run.hp = Math.min(run.maxHp, run.hp + POTION_HEAL);
    chip().chest();
    setHudTick((n) => n + 1);
  }, []);

  const toTitle = useCallback(() => {
    engineRef.current?.attract();
    chip().play("title");
    chip().setIntensity(2);
    setScreen("title");
  }, []);

  // ---------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.metaKey) return;
      const k = ev.key;
      if (screen === "title") {
        if (k === "Enter" && ready) { ev.preventDefault(); startRun(); }
        return;
      }
      if (screen === "review") {
        if (k === "Enter") { ev.preventDefault(); toDraft(); }
        return;
      }
      if (screen === "draft") {
        const n = parseInt(k, 10);
        if (n >= 1 && n <= choices.length) pickBoon(choices[n - 1]);
        if (k === "p") buyPotion();
        return;
      }
      if (screen === "over") {
        if (k === "Enter") { ev.preventDefault(); startRun(); }
        if (k === "Escape") toTitle();
        return;
      }
      const e = engineRef.current;
      if (!session || !e || session.done || e.mode !== "play") return;
      if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
      if (k === "Escape") { toTitle(); return; }
      if (k === " " || k === "Backspace" || k === "'" || k === "/") ev.preventDefault();
      if (ev.ctrlKey && k !== "Backspace") return;
      const res = session.key(k, ev.ctrlKey || ev.altKey);
      switch (res.type) {
        case "none":
          return;
        case "correct":
          e.correctKey();
          chip().key();
          break;
        case "incorrect":
        case "extra":
          e.typo();
          break;
        case "spaceError":
          e.typo();
          setShake((s) => s + 1);
          break;
        case "word":
          e.correctKey();
          e.wordComplete(res.len, res.perfect);
          for (const t of parsedRef.current?.tags[res.index + 1] ?? []) e.spawn(t.kind, t.count, t.mod);
          feedBossLines();
          if (res.finished && !e.bossAlive) finishStage();
          break;
      }
      e.exposed = !(session.words[session.wi] ?? "").startsWith(session.typed);
      chip().setIntensity(e.combo >= 15 ? 3 : e.combo >= 5 ? 2 : 1);
      setVersion((v) => v + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, session, ready, choices, startRun, toDraft, pickBoon, buyPotion, finishStage, toTitle, feedBossLines]);

  // title theme starts on the first click/keypress (browsers block audio before that)
  useEffect(() => {
    if (screen !== "title") return;
    const start = () => {
      const c = chip();
      if (c.ctx) return;
      c.ensure();
      c.play("title");
      c.setIntensity(2);
    };
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
  }, [screen]);

  useEffect(() => {
    if (screen !== "play" || !session) return;
    const id = setInterval(() => setLiveWpm(session.liveWpm()), 300);
    return () => clearInterval(id);
  }, [screen, session]);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    chip().setMuted(m);
    try { localStorage.setItem("slashtype.muted", m ? "1" : "0"); } catch {}
  };
  useEffect(() => { chip().setMuted(muted); }, [muted]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleCasual = () => {
    const c = !casual;
    setCasual(c);
    try { localStorage.setItem("slashtype.casual", c ? "1" : "0"); } catch {}
  };

  const e = engineRef.current;
  const run = runRef.current;
  const stages = stagesRef.current;
  const stage = stages[run.stageIndex];
  const hpPct = Math.max(0, run.hp / run.maxHp) * 100;
  const fury = e?.fury ?? 0;
  const combo = e?.combo ?? 0;

  return (
    <main className="root">
      <div className="canvas-host" ref={hostRef} />
      <div className={`dim ${screen === "review" || screen === "draft" || screen === "over" ? "on" : ""}`} />

      <button className="mute" tabIndex={-1} onMouseDown={(ev) => ev.preventDefault()} onClick={toggleMute} title="toggle sound">{muted ? "🔇" : "🔊"}</button>

      {screen === "play" && stage && (
        <>
          <div className="hud-left">
            <div className={`portrait ${hpPct < 30 ? "danger" : ""}`} key={"hp" + hpFlash}>
              {portrait && <img src={portrait} alt="" />}
            </div>
            <div className="bars">
              <div className="bar-label"><span>HERO</span><span>{Math.max(0, Math.ceil(run.hp))}/{run.maxHp}</span></div>
              <div className="bar hp"><div style={{ width: `${hpPct}%` }} /></div>
              <div className="bar-label fury-label"><span>{fury >= 100 ? "FURY READY — FINISH A WORD!" : "FURY"}</span></div>
              <div className={`bar fury ${fury >= 100 ? "full" : ""}`}><div style={{ width: `${fury}%` }} /></div>
            </div>
          </div>

          <div className="hud-right">
            <div className="journey">
              {stages.map((s, i) => (
                <span key={i} className={`node ${i < run.stageIndex ? "done" : i === run.stageIndex ? "now" : ""}`} title={BIOMES[s.biome].name}>
                  {BIOME_ICON[s.biome]}
                </span>
              ))}
            </div>
            <div className="chips">
              <span className="chip gold">◆ {run.gold}</span>
              <span className="chip spd">⚡ {session?.started ? Math.round(liveWpm) : "–"} wpm</span>
            </div>
          </div>

          {combo >= 3 && (
            <div className={`combo-meter t${Math.min(4, Math.floor(combo / 10))}`} key={"c" + combo}>
              <div className="combo-num">{combo}</div>
              <div className="combo-tier">{comboTier(combo)}</div>
            </div>
          )}
        </>
      )}

      {screen === "play" && session && stage && (
        <section className="scroll">
          <div className="scroll-head">
            <span className="chapter">{BIOME_ICON[stage.biome]} Chapter {run.stageIndex + 1} · {BIOMES[stage.biome].name}</span>
            <div className="quill-track">
              <div className="quill-fill" style={{ width: `${(session.wi / session.words.length) * 100}%` }} />
              <span className="quill" style={{ left: `${(session.wi / session.words.length) * 100}%` }}>⚔</span>
            </div>
            <span className="hint">esc · retreat</span>
          </div>
          <TypingArea session={session} version={version} shake={shake} />
          {!session.started && <div className="start-hint">— start typing to begin the tale —</div>}
        </section>
      )}

      {screen === "title" && (
        <div className="title fade-in">
          <div className="logo">
            <span className="logo-a">SLASH</span><span className="logo-b">TYPE</span>
          </div>
          <div className="subtitle">a typing roguelite — your words are your sword</div>
          <button className="cta" onClick={startRun} disabled={!ready}>
            {ready ? <>⚔ Begin the Quest <kbd>Enter</kbd></> : "summoning…"}
          </button>
          <div className="tiles">
            <div className="tile"><b>⌨ Type the tale</b><span>every key flicks your blade, every word is a strike</span></div>
            <div className="tile"><b>🛡 Keep the rhythm</b><span>typing in flow parries blows &amp; deflects arrows back</span></div>
            <div className="tile"><b>💥 Build fury</b><span>fill the meter, finish a word, unleash a blade storm</span></div>
            <div className="tile"><b>🩸 Don&apos;t stumble</b><span>typos trip you up. backspace to fix them</span></div>
          </div>
          <div className="title-foot">
            <div className="seg">
              <button className={!casual ? "on" : ""} onClick={() => casual && toggleCasual()}>Story <small>caps + punctuation</small></button>
              <button className={casual ? "on" : ""} onClick={() => !casual && toggleCasual()}>Casual <small>lowercase</small></button>
            </div>
            {best && <div className="best">🏆 best: {best.stages}/5 lands · {Math.round(best.wpm)} wpm</div>}
          </div>
        </div>
      )}

      {screen === "review" && lastResult && (
        <BattleReport res={lastResult} total={stages.length} onNext={toDraft} />
      )}

      {screen === "draft" && (
        <Campfire
          choices={choices}
          hp={run.hp}
          maxHp={run.maxHp}
          gold={run.gold}
          onPick={pickBoon}
          onPotion={buyPotion}
          potion={{ cost: POTION_COST, heal: POTION_HEAL }}
          next={stages[run.stageIndex + 1]?.biome ?? "lair"}
          owned={boonListRef.current}
        />
      )}

      {screen === "over" && (
        <GameOver
          history={historyRef.current}
          victory={victory}
          boons={boonListRef.current}
          gold={run.gold}
          best={best}
          onRestart={startRun}
          onTitle={toTitle}
        />
      )}
    </main>
  );
}
