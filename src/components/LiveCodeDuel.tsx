import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  Code2,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from "lucide-react";
import type { Monster } from "../utils/monster";
import type { RivalEntry } from "../utils/battle";
import { buildRivalMonster, RIVAL_ROSTER } from "../utils/battle";
import { getBattleArtById, type BattleArtId } from "../utils/battleArts";
import { MonsterRenderer } from "./MonsterRenderer";
import { audio } from "../utils/audio";

export type CombatMove = "ATTACK" | "HEAVY" | "GUARD" | "CHARGE" | "SPECIAL" | "HEAL";

interface FighterState {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  charging: boolean;
  lastMove: CombatMove | null;
}

interface LiveCodeDuelProps {
  monster: Monster;
  isMuted: boolean;
  equippedBattleArt?: BattleArtId;
  onFinish: (result: { won: boolean; rival: RivalEntry; rewardGold: number; rewardRp: number }) => void;
  onBackToLobby: () => void;
}

type DuelPhase = "PREP" | "FIGHT" | "RESULT";

const MOVE_LABELS: Record<CombatMove, string> = {
  ATTACK: "通常攻撃",
  HEAVY: "強撃 (MP20)",
  GUARD: "防御・反撃",
  CHARGE: "気合い溜め",
  SPECIAL: "必殺技 (MP45)",
  HEAL: "回復 (MP25)",
};

const PRESETS: Array<{ id: string; label: string; code: string }> = [
  {
    id: "balanced",
    label: "バランス型",
    code: `// 相手が溜めたら防御、MPが溜まったら必殺！
if (enemy.charging) return "GUARD";
if (me.hp < 55 && me.mp >= 25) return "HEAL";
if (me.mp >= 45) return "SPECIAL";
if (me.mp < 20) return "CHARGE";
return "ATTACK";`,
  },
  {
    id: "rush",
    label: "速攻ラッシュ",
    code: `// 攻撃最優先で押し切る！
if (me.mp >= 45) return "SPECIAL";
if (me.mp >= 20) return "HEAVY";
if (turn % 3 === 0) return "CHARGE";
return "ATTACK";`,
  },
  {
    id: "counter",
    label: "鉄壁カウンター",
    code: `// 相手の強撃・溜めを読んで確実に反撃！
if (enemy.charging || enemy.mp >= 45) return "GUARD";
if (me.hp < 70 && me.mp >= 25) return "HEAL";
if (me.mp >= 45) return "SPECIAL";
return turn % 2 === 0 ? "CHARGE" : "ATTACK";`,
  },
];

const VALID_MOVES = new Set<CombatMove>(["ATTACK", "HEAVY", "GUARD", "CHARGE", "SPECIAL", "HEAL"]);

function compileUserAI(
  source: string
): { fn: ((me: FighterState, enemy: FighterState, turn: number) => CombatMove) | null; error: string | null } {
  try {
    const rawFn = new Function(
      "me",
      "enemy",
      "turn",
      `"use strict";\n${source}`
    ) as (me: FighterState, enemy: FighterState, turn: number) => unknown;

    // Dry-run test with dummy frozen objects so runtime ReferenceErrors are caught immediately
    const dummy: FighterState = { hp: 100, maxHp: 140, mp: 30, maxMp: 100, charging: false, lastMove: null };
    const testOut = rawFn({ ...dummy }, { ...dummy }, 1);
    const normalized = typeof testOut === "string" ? (testOut.trim().toUpperCase() as CombatMove) : "ATTACK";
    if (!VALID_MOVES.has(normalized)) {
      return {
        fn: null,
        error: `戻り値 "${String(testOut)}" は無効です（ATTACK / HEAVY / GUARD / CHARGE / SPECIAL / HEAL を返してください）`,
      };
    }

    return {
      fn: (me, enemy, turn) => {
        try {
          const out = rawFn({ ...me }, { ...enemy }, turn);
          const m = typeof out === "string" ? (out.trim().toUpperCase() as CombatMove) : "ATTACK";
          return VALID_MOVES.has(m) ? m : "ATTACK";
        } catch {
          return "ATTACK";
        }
      },
      error: null,
    };
  } catch (err: any) {
    return { fn: null, error: err?.message || "構文エラーがあります" };
  }
}

/** Adaptive rival AI that shifts tactics mid-battle so live code edits really matter! */
function decideRivalMove(rival: FighterState, player: FighterState, turn: number): CombatMove {
  // Every 4th turn, rival charges up for a massive Special strike (telegraphed to player!)
  if (rival.charging) {
    return rival.mp >= 45 ? "SPECIAL" : "HEAVY";
  }
  if (turn % 4 === 3 && rival.mp >= 20) {
    return "CHARGE";
  }
  if (rival.hp < 45 && rival.mp >= 25 && turn % 2 === 0) {
    return "HEAL";
  }
  if (player.charging) {
    return "GUARD";
  }
  if (rival.mp >= 45) {
    return "SPECIAL";
  }
  if (rival.mp >= 20 && turn % 2 === 1) {
    return "HEAVY";
  }
  return turn % 3 === 0 ? "CHARGE" : "ATTACK";
}

export const LiveCodeDuel: React.FC<LiveCodeDuelProps> = ({
  monster,
  isMuted,
  equippedBattleArt = "cyber_slash",
  onFinish,
  onBackToLobby,
}) => {
  const activeArt = useMemo(() => getBattleArtById(equippedBattleArt), [equippedBattleArt]);
  const [rival] = useState<RivalEntry>(
    () => RIVAL_ROSTER[Math.floor(Math.random() * Math.min(6, RIVAL_ROSTER.length))]
  );
  const rivalMonster = useMemo(() => buildRivalMonster(rival), [rival]);

  const [phase, setPhase] = useState<DuelPhase>("PREP");
  const [prepSec, setPrepSec] = useState<number>(25);
  const [code, setCode] = useState<string>(PRESETS[0].code);
  const [appliedCode, setAppliedCode] = useState<string>(PRESETS[0].code);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [hotReloadToast, setHotReloadToast] = useState<string>("");

  const [turn, setTurn] = useState<number>(0);
  const [playerState, setPlayerState] = useState<FighterState>({
    hp: 150,
    maxHp: 150,
    mp: 30,
    maxMp: 100,
    charging: false,
    lastMove: null,
  });
  const [rivalState, setRivalState] = useState<FighterState>({
    hp: 150,
    maxHp: 150,
    mp: 30,
    maxMp: 100,
    charging: false,
    lastMove: null,
  });
  const [combatLog, setCombatLog] = useState<string[]>(["事前プログラミング時間！コードを組んで戦闘開始しよう。"]);
  const [turnFx, setTurnFx] = useState<{
    actor: "PLAYER" | "RIVAL" | "BOTH";
    text: string;
    isSpecial: boolean;
    id: number;
  } | null>(null);
  const [wonMatch, setWonMatch] = useState<boolean>(false);

  const aiFnRef = useRef<(me: FighterState, enemy: FighterState, turn: number) => CombatMove>(
    compileUserAI(PRESETS[0].code).fn!
  );
  const playerRef = useRef(playerState);
  const rivalRef = useRef(rivalState);
  const turnRef = useRef(0);

  useEffect(() => {
    playerRef.current = playerState;
  }, [playerState]);
  useEffect(() => {
    rivalRef.current = rivalState;
  }, [rivalState]);

  // Prep countdown (25s -> auto-start fight!)
  useEffect(() => {
    if (phase !== "PREP") return;
    if (prepSec <= 0) {
      handleStartFight();
      return;
    }
    const id = window.setTimeout(() => setPrepSec((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, prepSec]);

  const handleApplyCode = (overrideCode?: string) => {
    const src = overrideCode !== undefined ? overrideCode : code;
    const compiled = compileUserAI(src);
    if (compiled.error || !compiled.fn) {
      setCodeError(compiled.error);
      if (!isMuted) audio.playError();
      return false;
    }
    setCodeError(null);
    aiFnRef.current = compiled.fn;
    setAppliedCode(src);
    if (!isMuted) audio.playConfirm();
    setHotReloadToast("思考プログラムを更新しました！");
    window.setTimeout(() => setHotReloadToast(""), 1600);
    return true;
  };

  const handleStartFight = () => {
    handleApplyCode();
    if (!isMuted) audio.playCutInFlash();
    setTurn(0);
    turnRef.current = 0;
    setCombatLog(["戦闘開始！相手の動きを見ながらリアルタイムでコードを修正しよう！"]);
    setPhase("FIGHT");
  };

  // Real-time live-coding battle tick (every 1.45s)
  useEffect(() => {
    if (phase !== "FIGHT") return;
    const interval = window.setInterval(() => {
      const nextTurn = turnRef.current + 1;
      turnRef.current = nextTurn;
      setTurn(nextTurn);

      const p = { ...playerRef.current };
      const r = { ...rivalRef.current };

      let pMove = aiFnRef.current(p, r, nextTurn);
      let rMove = decideRivalMove(r, p, nextTurn);

      // MP fallback checks
      const enforceMp = (st: FighterState, mv: CombatMove): CombatMove => {
        if (mv === "SPECIAL" && st.mp < 45) return "ATTACK";
        if (mv === "HEAL" && st.mp < 25) return "GUARD";
        if (mv === "HEAVY" && st.mp < 20) return "ATTACK";
        return mv;
      };
      pMove = enforceMp(p, pMove);
      rMove = enforceMp(r, rMove);

      const roundLines: string[] = [];
      let pDmgDealt = 0;
      let rDmgDealt = 0;
      let isPlayerSpecial = false;

      // Passive MP regen per turn
      p.mp = Math.min(p.maxMp, p.mp + 10);
      r.mp = Math.min(r.maxMp, r.mp + 10);

      const resolveMove = (
        atk: FighterState,
        def: FighterState,
        atkMove: CombatMove,
        defMove: CombatMove,
        atkName: string,
        isPlayer: boolean
      ) => {
        const boost = atk.charging ? 1.5 : 1.0;
        let dmg = 0;
        if (atkMove === "CHARGE") {
          atk.charging = true;
          atk.mp = Math.min(atk.maxMp, atk.mp + 30);
          roundLines.push(`${atkName}は気合いを溜めた！（MP+30・次撃1.5倍）`);
          return 0;
        }
        if (atkMove === "GUARD") {
          atk.mp = Math.min(atk.maxMp, atk.mp + 15);
          roundLines.push(`${atkName}は防御体勢をとった！`);
          return 0;
        }
        if (atkMove === "HEAL") {
          atk.mp = Math.max(0, atk.mp - 25);
          const healed = 28;
          atk.hp = Math.min(atk.maxHp, atk.hp + healed);
          roundLines.push(`${atkName}はHPを${healed}回復！`);
          return 0;
        }

        if (atkMove === "ATTACK") dmg = Math.round((17 + Math.random() * 5) * boost);
        else if (atkMove === "HEAVY") {
          atk.mp = Math.max(0, atk.mp - 20);
          dmg = Math.round((31 + Math.random() * 6) * boost);
        } else if (atkMove === "SPECIAL") {
          atk.mp = Math.max(0, atk.mp - 45);
          dmg = Math.round((46 + Math.random() * 8) * boost);
          if (isPlayer) isPlayerSpecial = true;
        }
        atk.charging = false;

        if (defMove === "GUARD") {
          dmg = Math.round(dmg * 0.3);
          roundLines.push(`${atkName}の${MOVE_LABELS[atkMove]}！ガードで${dmg}ダメージに軽減！`);
          if (atkMove === "HEAVY" || atkMove === "SPECIAL") {
            const counter = 16;
            atk.hp = Math.max(0, atk.hp - counter);
            roundLines.push(`カウンター炸裂！${atkName}に${counter}の反撃ダメージ！`);
          }
        } else {
          roundLines.push(`${atkName}の${MOVE_LABELS[atkMove]}！ ${dmg}ダメージ！`);
        }
        def.hp = Math.max(0, def.hp - dmg);
        return dmg;
      };

      const cleanPName = monster.name.split("/").pop() || monster.name;
      const cleanRName = rival.repoData.name;

      pDmgDealt = resolveMove(p, r, pMove, rMove, cleanPName, true);
      if (r.hp > 0) {
        rDmgDealt = resolveMove(r, p, rMove, pMove, cleanRName, false);
      }

      p.lastMove = pMove;
      r.lastMove = rMove;

      setPlayerState(p);
      setRivalState(r);
      setCombatLog((prev) => [`[T${nextTurn}] ${roundLines.join(" / ")}`, ...prev.slice(0, 14)]);

      if (isPlayerSpecial) {
        if (!isMuted) audio.playSpecialAttack(activeArt.id);
        setTurnFx({ actor: "PLAYER", text: `${activeArt.name}！ -${pDmgDealt}`, isSpecial: true, id: Date.now() });
      } else if (pDmgDealt > 0 || rDmgDealt > 0) {
        if (!isMuted) audio.playSkirmishClash(nextTurn % 3 === 0 ? 2 : 1);
        setTurnFx({
          actor: pDmgDealt >= rDmgDealt ? "PLAYER" : "RIVAL",
          text: pDmgDealt >= rDmgDealt ? `${MOVE_LABELS[pMove]} -${pDmgDealt}` : `被弾 -${rDmgDealt}`,
          isSpecial: false,
          id: Date.now(),
        });
      } else {
        if (!isMuted) audio.playSelect();
        setTurnFx(null);
      }

      // Check match end
      if (r.hp <= 0 || p.hp <= 0 || nextTurn >= 30) {
        window.clearInterval(interval);
        const won = r.hp <= 0 || (p.hp >= r.hp && p.hp > 0);
        setWonMatch(won);
        setPhase("RESULT");
        if (!isMuted) {
          if (won) audio.playFanfare();
          else audio.playDefeat();
        }
        if (won) {
          confetti({ particleCount: 90, spread: 80, origin: { y: 0.55 }, colors: ["#fde047", "#38bdf8", "#34d399"] });
        }
        onFinish({
          won,
          rival,
          rewardGold: won ? 450 : 120,
          rewardRp: won ? 22 : -5,
        });
      }
    }, 1450);

    return () => window.clearInterval(interval);
  }, [phase, isMuted, activeArt.id, activeArt.name, monster.name, rival]);

  const cleanPlayerName = monster.name.split("/").pop() || monster.name;
  const isDirty = code !== appliedCode;

  return (
    <div className="fixed inset-0 z-50 bg-[#14171f] text-slate-100 flex flex-col overflow-hidden select-none animate-[fadeIn_0.2s_ease-out]">
      {/* Top Bar */}
      <div className="h-12 px-4 bg-[#1c212b] border-b border-slate-700/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToLobby}
            className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer"
          >
            ◀ ロビーへ戻る
          </button>
          <div className="flex items-center gap-2 font-black text-sm text-amber-200">
            <Code2 className="w-4 h-4 text-sky-400" />
            <span>AIプログラム対戦</span>
          </div>
          <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-800 border border-slate-600 text-sky-300">
            {phase === "PREP" ? `事前準備：残り ${prepSec}秒` : phase === "FIGHT" ? `リアルタイム対戦中（第 ${turn} ターン）` : "決着！"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setCode(p.code);
                handleApplyCode(p.code);
              }}
              className="px-2.5 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Workspace: LEFT (Live AI Code Editor) | RIGHT (Live 3D Colosseum) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT: Live AI Script Editor */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#1e1e1e] border-r border-slate-700">
          {/* API Quick Cheat Sheet */}
          <div className="px-4 py-2 bg-[#252526] border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap font-mono text-slate-300">
              <span className="text-amber-300 font-sans font-black">変数:</span>
              <span>me.hp / me.mp / enemy.hp / enemy.charging / turn</span>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-sky-300">
              <span>戻り値: "ATTACK" | "HEAVY" | "GUARD" | "CHARGE" | "SPECIAL" | "HEAL"</span>
            </div>
          </div>

          {/* Function Header */}
          <div className="px-4 pt-3 pb-1 font-mono text-sm text-sky-300 bg-[#1e1e1e]">
            {"function decideAction(me, enemy, turn) {"}
          </div>

          {/* Live Editable Textarea */}
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleApplyCode();
              }
            }}
            spellCheck={false}
            className="flex-1 w-full px-6 py-2 bg-[#1e1e1e] text-[#d4d4d4] font-mono text-sm md:text-base leading-relaxed outline-none resize-none select-text"
          />

          <div className="px-4 pt-1 pb-2 font-mono text-sm text-sky-300 bg-[#1e1e1e]">
            {"}"}
          </div>

          {/* Error / Hot-Reload Feedback + Apply / Start Action Bar */}
          <div className="px-4 py-3 bg-[#252526] border-t border-slate-700 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 flex-1 text-xs font-bold">
              {codeError ? (
                <span className="text-rose-400">エラー: {codeError}</span>
              ) : hotReloadToast ? (
                <span className="text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 shrink-0" /> {hotReloadToast}
                </span>
              ) : isDirty ? (
                <span className="text-amber-300">未反映の編集あり（「思考を更新」または Ctrl+Enter で即反映）</span>
              ) : (
                <span className="text-slate-400">実行中のコードが毎ターン自動でモンスターを動かします</span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {phase === "PREP" ? (
                <button
                  type="button"
                  onClick={handleStartFight}
                  className="mf-btn-gold px-7 pt-2 pb-3 text-sm font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>戦闘スタート！</span>
                </button>
              ) : phase === "FIGHT" ? (
                <button
                  type="button"
                  onClick={() => handleApplyCode()}
                  className={`px-6 pt-2 pb-3 text-sm font-black flex items-center gap-1.5 cursor-pointer ${
                    isDirty ? "mf-btn-gold" : "mf-btn-green"
                  }`}
                >
                  <Zap className="w-4 h-4" />
                  <span>思考を即反映 (Ctrl+Enter)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setPlayerState({ hp: 150, maxHp: 150, mp: 30, maxMp: 100, charging: false, lastMove: null });
                    setRivalState({ hp: 150, maxHp: 150, mp: 30, maxMp: 100, charging: false, lastMove: null });
                    setPrepSec(25);
                    setTurn(0);
                    setTurnFx(null);
                    setPhase("PREP");
                  }}
                  className="mf-btn-gold px-6 pt-2 pb-3 text-sm font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一度対戦</span>
                </button>
              )}
            </div>
          </div>

          {/* Live Combat Log */}
          <div className="h-28 bg-[#14171f] border-t border-slate-700/80 px-4 py-2 overflow-y-auto font-mono text-xs space-y-1 shrink-0">
            {combatLog.map((line, i) => (
              <div key={i} className={i === 0 ? "text-amber-200 font-bold" : "text-slate-400"}>
                {line}
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: Live 3D Colosseum Arena */}
        <div className="w-[410px] xl:w-[440px] relative flex flex-col justify-between shrink-0 overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: "url('/arena-vertical-stage.jpg')" }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75 pointer-events-none" />

          {/* Top: Rival HP / MP / Charging Alert */}
          <div className="relative z-10 p-3.5 bg-black/70 border-b border-white/15 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-white ps2-text-outline truncate">{rival.repoData.name}</span>
              {rivalState.charging && (
                <span className="px-2 py-0.5 text-[11px] font-black bg-rose-600 text-white animate-pulse flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> 溜め中！次ターン強撃
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-rose-300 w-7">HP</span>
              <div className="flex-1 h-2.5 bg-slate-900 overflow-hidden border border-white/20">
                <div
                  className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-300"
                  style={{ width: `${(rivalState.hp / rivalState.maxHp) * 100}%` }}
                />
              </div>
              <span className="w-14 text-right font-black text-white">{rivalState.hp}/{rivalState.maxHp}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-sky-300 w-7">MP</span>
              <div className="flex-1 h-2 bg-slate-900 overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                  style={{ width: `${(rivalState.mp / rivalState.maxMp) * 100}%` }}
                />
              </div>
              <span className="w-14 text-right text-sky-200">{rivalState.mp}</span>
            </div>
          </div>

          {/* Center: 3D Monsters */}
          <div className="relative z-10 flex-1 overflow-hidden">
            <div
              className={`absolute top-[8%] right-2 w-[210px] h-[210px] transition-transform duration-200 will-change-transform ${
                turnFx?.actor === "RIVAL" ? "-translate-x-10 translate-y-8 scale-110" : ""
              }`}
            >
              <MonsterRenderer
                monster={rivalMonster}
                animationState={rivalState.hp <= 0 ? "dead" : turnFx?.actor === "RIVAL" ? "work" : "idle"}
                size={210}
                isBattleStage={true}
                customRotationY={-0.65}
              />
            </div>

            <div
              className={`absolute bottom-1 left-2 w-[220px] h-[220px] transition-transform duration-200 will-change-transform ${
                turnFx?.actor === "PLAYER" ? "translate-x-10 -translate-y-8 scale-110" : ""
              }`}
            >
              <MonsterRenderer
                monster={monster}
                animationState={playerState.hp <= 0 ? "dead" : turnFx?.actor === "PLAYER" ? "work" : "idle"}
                size={220}
                isBattleStage={true}
                customRotationY={0.72}
              />
            </div>

            {turnFx && (
              <div
                key={turnFx.id}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none battle-dmg-pop"
              >
                <div
                  className={`px-4 py-1.5 font-black text-sm text-white border-2 whitespace-nowrap shadow-xl ${
                    turnFx.isSpecial
                      ? `bg-gradient-to-r ${activeArt.gradientClass} border-amber-200`
                      : turnFx.actor === "PLAYER"
                      ? "bg-sky-900/95 border-sky-300"
                      : "bg-rose-950/95 border-rose-400"
                  }`}
                >
                  {turnFx.text}
                </div>
              </div>
            )}

            {phase === "RESULT" && (
              <div className="absolute inset-0 z-30 bg-black/65 flex flex-col items-center justify-center gap-2 animate-[fadeIn_0.2s_ease-out]">
                <div className={`text-5xl font-black ps2-text-outline ${wonMatch ? "text-amber-300" : "text-rose-400"}`}>
                  {wonMatch ? "勝利！" : "敗北…"}
                </div>
                <div className="text-sm font-black text-white">
                  {wonMatch ? "+450G / +22 RP 獲得！" : "+120G 獲得"}
                </div>
              </div>
            )}
          </div>

          {/* Bottom: Player HP / MP / Last Move */}
          <div className="relative z-10 p-3.5 bg-black/75 border-t border-white/15 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-white ps2-text-outline truncate">{cleanPlayerName}</span>
              <span className="text-xs font-bold text-amber-200 flex items-center gap-1">
                {playerState.lastMove === "GUARD" ? <Shield className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
                {playerState.lastMove ? MOVE_LABELS[playerState.lastMove] : "待機中"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-emerald-300 w-7">HP</span>
              <div className="flex-1 h-2.5 bg-slate-900 overflow-hidden border border-white/20">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-300"
                  style={{ width: `${(playerState.hp / playerState.maxHp) * 100}%` }}
                />
              </div>
              <span className="w-14 text-right font-black text-white">{playerState.hp}/{playerState.maxHp}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-sky-300 w-7">MP</span>
              <div className="flex-1 h-2 bg-slate-900 overflow-hidden border border-white/15">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
                  style={{ width: `${(playerState.mp / playerState.maxMp) * 100}%` }}
                />
              </div>
              <span className="w-14 text-right text-sky-200">{playerState.mp}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
