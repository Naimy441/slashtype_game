"use client";
import Chart from "./Chart";
import type { StageStats } from "./engine";
import { BIOMES, type BiomeId, type Boon } from "./story";
import type { SecondStat, TypingResult } from "./typing";

export interface StageResult {
  biome: BiomeId;
  stage: number;
  result: TypingResult;
  stats: StageStats;
  died: boolean;
  casual: boolean;
}

const r = Math.round;

/** Letter grade from speed, accuracy and how much damage you soaked. */
export function grade(res: StageResult) {
  const t = res.result;
  const score = t.wpm * Math.pow(t.acc / 100, 2) + res.stats.parries * 0.6 - res.stats.hits * 1.2;
  if (res.died) return { g: "F", c: "g-f" };
  if (score >= 85) return { g: "S", c: "g-s" };
  if (score >= 65) return { g: "A", c: "g-a" };
  if (score >= 45) return { g: "B", c: "g-b" };
  if (score >= 30) return { g: "C", c: "g-c" };
  return { g: "D", c: "g-d" };
}

function Gem({ icon, label, value, sub, tone = "" }: { icon: string; label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className={`gem ${tone}`}>
      <div className="gem-icon">{icon}</div>
      <div className="gem-body">
        <div className="gem-label">{label}</div>
        <div className="gem-value">{value}</div>
        {sub && <div className="gem-sub">{sub}</div>}
      </div>
    </div>
  );
}

export function BattleReport({ res, total, onNext }: { res: StageResult; total: number; onNext: () => void }) {
  const t = res.result;
  const c = t.chars;
  const s = res.stats;
  const gr = grade(res);
  return (
    <div className="panel-wrap fade-in">
      <div className="panel report">
        <div className="panel-head">
          <div>
            <div className="kicker">Chapter {res.stage + 1} of {total} · {res.casual ? "casual" : "story"}</div>
            <div className="headline">{BIOMES[res.biome].name} conquered</div>
          </div>
          <div className={`grade ${gr.c}`}>{gr.g}</div>
        </div>

        <div className="report-grid">
          <div className="hero-stats">
            <div className="hs"><span className="hs-label">speed</span><span className="hs-val">{r(t.wpm)}<small>wpm</small></span></div>
            <div className="hs"><span className="hs-label">precision</span><span className="hs-val">{r(t.acc)}<small>%</small></span></div>
          </div>
          <Chart data={t.seconds} />
        </div>

        <div className="gems">
          <Gem icon="🔥" label="burst" value={r(t.raw)} sub="raw wpm" />
          <Gem icon="🧭" label="steadiness" value={`${r(t.consistency)}%`} />
          <Gem icon="⏳" label="time" value={`${r(t.time)}s`} />
          <Gem icon="🔤" label="keystrokes" value={<>{c.correct}<span className="bad">/{c.incorrect + c.extra}</span></>} sub="clean / mistakes" />
          <Gem icon="⚔️" label="slain" value={s.kills} tone="warm" />
          <Gem icon="🛡️" label="parries" value={s.parries} sub={`${s.perfects} perfect · ${s.deflects} deflected`} tone="cool" />
          <Gem icon="💥" label="best combo" value={`×${s.maxCombo}`} sub={s.ultras ? `${s.ultras} blade storm${s.ultras > 1 ? "s" : ""}` : undefined} tone="warm" />
          <Gem icon="🩸" label="wounds" value={s.hits} sub={`-${s.dmgTaken} hp · ${s.trips} trips`} tone="bad" />
          <Gem icon="◆" label="loot" value={`+${s.gold}`} tone="gold" />
        </div>

        <button className="cta" onClick={onNext}>Rest at the campfire <kbd>Enter</kbd></button>
      </div>
    </div>
  );
}

export function Campfire({ choices, hp, maxHp, gold, onPick, onPotion, next, owned, potion }: {
  choices: Boon[]; hp: number; maxHp: number; gold: number; potion: { cost: number; heal: number };
  onPick: (b: Boon) => void; onPotion: () => void; next: BiomeId; owned: Boon[];
}) {
  return (
    <div className="panel-wrap fade-in">
      <div className="campfire">
        <div className="fire">🔥</div>
        <div className="headline center">Choose a relic</div>
        <div className="kicker center">the road leads on to <b>{BIOMES[next].name}</b></div>
        <div className="relics">
          {choices.map((b, i) => (
            <button key={b.id} className="relic" onClick={() => onPick(b)} style={{ animationDelay: `${i * 90}ms` }}>
              <span className="relic-key">{i + 1}</span>
              <span className="relic-icon">{b.icon}</span>
              <span className="relic-name">{b.name}</span>
              <span className="relic-desc">{b.desc}</span>
            </button>
          ))}
        </div>
        <div className="camp-row">
          <span className="pill">❤ {Math.ceil(hp)}/{maxHp}</span>
          <span className="pill gold">◆ {gold}</span>
          <button className="pill btn" disabled={gold < potion.cost || hp >= maxHp} onClick={onPotion}>
            🧪 Potion +{potion.heal}hp · {potion.cost}◆ <kbd>P</kbd>
          </button>
        </div>
        {owned.length > 0 && (
          <div className="owned">{owned.map((b, i) => <span key={i} title={b.desc}>{b.icon}</span>)}</div>
        )}
      </div>
    </div>
  );
}

export function GameOver({ history, victory, boons, gold, best, onRestart, onTitle }: {
  history: StageResult[]; victory: boolean; boons: Boon[]; gold: number;
  best: { stages: number; wpm: number } | null; onRestart: () => void; onTitle: () => void;
}) {
  const last = history[history.length - 1];
  const done = history.filter((h) => !h.died);
  const avg = (f: (h: StageResult) => number) => (history.length ? history.reduce((a, h) => a + f(h), 0) / history.length : 0);
  const perStage: SecondStat[] = history.map((h, i) => ({ t: i + 1, wpm: h.result.wpm, raw: h.result.raw, errors: h.result.chars.incorrect + h.result.chars.extra }));
  const sum = (k: keyof StageStats) => history.reduce((a, h) => a + (h.stats[k] as number), 0);
  const maxCombo = Math.max(0, ...history.map((h) => h.stats.maxCombo));
  return (
    <div className="panel-wrap fade-in">
      <div className={`panel report ${victory ? "won" : "lost"}`}>
        <div className="panel-head">
          <div>
            <div className="kicker">{victory ? "the dragon is slain — songs will be sung" : last ? `fell in ${BIOMES[last.biome].name}, chapter ${last.stage + 1}` : ""}</div>
            <div className={`headline big ${victory ? "gold" : "red"}`}>{victory ? "Legend Complete" : "The Hero Has Fallen"}</div>
          </div>
          <div className="lands">{done.length}<small>/5 lands</small></div>
        </div>

        <div className="report-grid">
          <div className="hero-stats">
            <div className="hs"><span className="hs-label">avg speed</span><span className="hs-val">{r(avg((h) => h.result.wpm))}<small>wpm</small></span></div>
            <div className="hs"><span className="hs-label">avg precision</span><span className="hs-val">{r(avg((h) => h.result.acc))}<small>%</small></span></div>
          </div>
          {perStage.length > 1 ? <Chart data={perStage} xLabel="ch" /> : last ? <Chart data={last.result.seconds} /> : null}
        </div>

        <div className="gems">
          <Gem icon="⚔️" label="slain" value={sum("kills")} tone="warm" />
          <Gem icon="🛡️" label="parries" value={sum("parries")} sub={`${sum("perfects")} perfect`} tone="cool" />
          <Gem icon="💥" label="best combo" value={`×${maxCombo}`} tone="warm" />
          <Gem icon="🌪️" label="blade storms" value={sum("ultras")} />
          <Gem icon="◆" label="gold" value={gold} tone="gold" />
          <Gem icon="🏆" label="best run" value={best ? `${best.stages}/5` : "–"} sub={best ? `${r(best.wpm)} wpm` : undefined} />
        </div>

        {boons.length > 0 && <div className="owned">{boons.map((b, i) => <span key={i} title={b.desc}>{b.icon} {b.name}</span>)}</div>}

        <div className="row-btns">
          <button className="cta" onClick={onRestart}>⚔ New quest <kbd>Enter</kbd></button>
          <button className="ghost" onClick={onTitle}>Title <kbd>Esc</kbd></button>
        </div>
      </div>
    </div>
  );
}
