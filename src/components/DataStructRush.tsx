import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { HelpCircle, Layers, Play, RotateCcw, Zap } from "lucide-react";
import { audio } from "../utils/audio";

type RushDifficulty = "EASY" | "NORMAL" | "HARD";

const DIFF_CONFIG: Record<RushDifficulty, { label: string; spawnMs: number; rewardMult: number }> = {
  EASY: { label: "初級", spawnMs: 2100, rewardMult: 1.0 },
  NORMAL: { label: "中級", spawnMs: 1550, rewardMult: 1.5 },
  HARD: { label: "上級", spawnMs: 1150, rewardMult: 2.2 },
};

const NUM_COLORS: Record<number, string> = {
  1: "from-sky-400 to-blue-600 border-sky-200",
  2: "from-emerald-400 to-teal-600 border-emerald-200",
  3: "from-amber-300 to-orange-500 border-amber-100",
  4: "from-rose-400 to-red-600 border-rose-200",
  5: "from-fuchsia-400 to-purple-600 border-fuchsia-200",
  6: "from-cyan-300 to-sky-500 border-cyan-100",
  7: "from-lime-300 to-emerald-500 border-lime-100",
  8: "from-orange-400 to-red-500 border-orange-200",
  9: "from-violet-400 to-indigo-600 border-violet-200",
};

interface DataStructRushProps {
  isMuted: boolean;
  onGoldReward: (amount: number, logMessage: string) => void;
}

function randNum(): number {
  return 1 + Math.floor(Math.random() * 9);
}

/** Check if a lane has 3 identical numbers OR 3 consecutive straight numbers (e.g. 2-3-4) at the active end */
function checkLaneClear(lane: number[]): { nextLane: number[]; clearedPts: number; reason: string } | null {
  if (lane.length < 3) return null;
  const top3 = lane.slice(-3);
  if (top3[0] === top3[1] && top3[1] === top3[2]) {
    return { nextLane: lane.slice(0, -3), clearedPts: 150, reason: `3連一致 (${top3[0]}×3)！` };
  }
  const sorted = [...top3].sort((a, b) => a - b);
  if (sorted[0] + 1 === sorted[1] && sorted[1] + 1 === sorted[2]) {
    return { nextLane: lane.slice(0, -3), clearedPts: 220, reason: `連番ストレート (${sorted.join("-")})！` };
  }
  return null;
}

export const DataStructRush: React.FC<DataStructRushProps> = ({ isMuted, onGoldReward }) => {
  const [phase, setPhase] = useState<"SETUP" | "PLAYING" | "GAMEOVER">("SETUP");
  const [difficulty, setDifficulty] = useState<RushDifficulty>("NORMAL");
  const [showRuleModal, setShowRuleModal] = useState<boolean>(false);

  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [targetSum, setTargetSum] = useState<number>(10);
  const [incoming, setIncoming] = useState<number[]>([]);
  // 3 Data-Structure Lanes: STACK (LIFO), QUEUE (FIFO), HEAP (Auto-Sorted Min-On-Top)
  const [stackLane, setStackLane] = useState<number[]>([]);
  const [queueLane, setQueueLane] = useState<number[]>([]);
  const [heapLane, setHeapLane] = useState<number[]>([]);
  const [callout, setCallout] = useState<string>("");

  const incomingRef = useRef(incoming);
  const scoreRef = useRef(score);
  const comboRef = useRef(combo);
  useEffect(() => { incomingRef.current = incoming; }, [incoming]);
  useEffect(() => { scoreRef.current = score; }, [score]);
  useEffect(() => { comboRef.current = combo; }, [combo]);

  const finishGame = (finalScore: number, reason: string) => {
    setPhase("GAMEOVER");
    const goldEarned = Math.max(20, Math.round((finalScore / 8) * DIFF_CONFIG[difficulty].rewardMult));
    setCallout(`${reason}  獲得報酬 +${goldEarned}G`);
    if (finalScore >= 400) {
      if (!isMuted) audio.playCasinoJackpot();
      confetti({ particleCount: 80, spread: 75, origin: { y: 0.56 }, colors: ["#fde047", "#38bdf8", "#34d399"] });
    } else if (!isMuted) {
      audio.playCasinoCoins();
    }
    onGoldReward(goldEarned, `データ構造ラッシュ（${DIFF_CONFIG[difficulty].label}）スコア${finalScore}pt！ +${goldEarned}G`);
  };

  const handleStart = () => {
    if (!isMuted) audio.playConfirm();
    setTimeLeft(60);
    setScore(0);
    setCombo(0);
    setTargetSum(7 + Math.floor(Math.random() * 7)); // 7..13
    setIncoming([randNum(), randNum(), randNum()]);
    setStackLane([]);
    setQueueLane([]);
    setHeapLane([]);
    setCallout("");
    setPhase("PLAYING");
  };

  // 60s countdown
  useEffect(() => {
    if (phase !== "PLAYING") return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id);
          finishGame(scoreRef.current, "タイムアップ！");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Real-time incoming data packet belt (overflow at 8 blocks = Game Over!)
  useEffect(() => {
    if (phase !== "PLAYING") return;
    const id = window.setInterval(() => {
      setIncoming((prev) => {
        if (prev.length >= 7) {
          window.clearInterval(id);
          finishGame(scoreRef.current, "バッファ溢れ（Overflow）！");
          return prev;
        }
        return [...prev, randNum()];
      });
    }, DIFF_CONFIG[difficulty].spawnMs);
    return () => window.clearInterval(id);
  }, [phase, difficulty]);

  const routeToLane = (laneId: "STACK" | "QUEUE" | "HEAP") => {
    if (phase !== "PLAYING" || incomingRef.current.length === 0) return;
    const [head, ...rest] = incomingRef.current;
    setIncoming(rest.length === 0 ? [randNum()] : rest);
    if (!isMuted) audio.playCasinoReelStop();

    const processLane = (prev: number[], isHeap: boolean) => {
      let next = [...prev, head];
      if (isHeap) next = next.sort((a, b) => b - a); // Smallest sits at the top (end of array)
      const hit = checkLaneClear(next);
      if (hit) {
        const nextCombo = comboRef.current + 1;
        setCombo(nextCombo);
        const pts = Math.round(hit.clearedPts * (1 + (nextCombo - 1) * 0.35));
        setScore((s) => s + pts);
        setCallout(`${nextCombo} CHAIN! ${hit.reason} +${pts}pt`);
        if (!isMuted) audio.playCasinoCoins();
        return hit.nextLane;
      }
      if (next.length > 6) {
        // Drop oldest if lane overflows, reset combo
        setCombo(0);
        return next.slice(-6);
      }
      return next;
    };

    if (laneId === "STACK") setStackLane((p) => processLane(p, false));
    else if (laneId === "QUEUE") setQueueLane((p) => processLane(p, false));
    else setHeapLane((p) => processLane(p, true));
  };

  // Match-Sum Fire! Checks top of STACK (last), front of QUEUE (first), top of HEAP (last) for any pair summing to targetSum!
  const handleMatchSum = () => {
    if (phase !== "PLAYING") return;
    const sTop = stackLane.length > 0 ? stackLane[stackLane.length - 1] : null;
    const qFront = queueLane.length > 0 ? queueLane[0] : null;
    const hTop = heapLane.length > 0 ? heapLane[heapLane.length - 1] : null;

    let matched = false;
    if (sTop !== null && qFront !== null && sTop + qFront === targetSum) {
      setStackLane((p) => p.slice(0, -1));
      setQueueLane((p) => p.slice(1));
      matched = true;
    } else if (sTop !== null && hTop !== null && sTop + hTop === targetSum) {
      setStackLane((p) => p.slice(0, -1));
      setHeapLane((p) => p.slice(0, -1));
      matched = true;
    } else if (qFront !== null && hTop !== null && qFront + hTop === targetSum) {
      setQueueLane((p) => p.slice(1));
      setHeapLane((p) => p.slice(0, -1));
      matched = true;
    }

    if (matched) {
      const nextCombo = comboRef.current + 1;
      setCombo(nextCombo);
      const pts = Math.round(260 * (1 + (nextCombo - 1) * 0.4));
      setScore((s) => s + pts);
      setCallout(`${nextCombo} CHAIN! SUM=${targetSum} ペア消去！ +${pts}pt`);
      setTargetSum(6 + Math.floor(Math.random() * 9)); // 6..14
      if (!isMuted) audio.playCasinoJackpot();
    } else {
      setCombo(0);
      setCallout(`先頭ペアで合計 ${targetSum} が作れません！`);
      if (!isMuted) audio.playCasinoLose();
    }
  };

  // Keyboard shortcuts: 1 (STACK), 2 (QUEUE), 3 (HEAP), Space (MATCH SUM!)
  useEffect(() => {
    if (phase !== "PLAYING") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1") routeToLane("STACK");
      else if (e.key === "2") routeToLane("QUEUE");
      else if (e.key === "3") routeToLane("HEAP");
      else if (e.code === "Space") {
        e.preventDefault();
        handleMatchSum();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, stackLane, queueLane, heapLane, targetSum]);

  return (
    <div className="relative z-10 flex-1 flex flex-col px-6 pb-5 pt-4 gap-3 w-full max-w-[1200px] mx-auto min-h-0">
      {/* ==================== SETUP SCREEN ==================== */}
      {phase === "SETUP" && (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-[620px] bg-[#0b1117]/94 border-2 border-amber-400/65 p-8 flex flex-col items-center gap-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <Layers className="w-7 h-7 text-sky-300" />
              <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider">
                データ構造ラッシュ
              </h2>
              <button
                type="button"
                onClick={() => setShowRuleModal(true)}
                className="w-8 h-8 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 border-2 border-amber-300/80 text-amber-200 flex items-center justify-center cursor-pointer"
                title="ルールを見る"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full grid grid-cols-3 gap-3">
              {(["EASY", "NORMAL", "HARD"] as RushDifficulty[]).map((d) => {
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setDifficulty(d);
                    }}
                    className={`py-3.5 px-4 border-2 flex flex-col items-center gap-1 cursor-pointer transition-all ${
                      active
                        ? "bg-amber-400 border-amber-100 text-slate-950"
                        : "bg-slate-900/85 border-slate-600 text-slate-200 hover:border-amber-300"
                    }`}
                  >
                    <span className="text-base font-black">{DIFF_CONFIG[d].label}</span>
                    <span className={`text-xs font-mono font-bold ${active ? "text-slate-900" : "text-amber-300"}`}>
                      報酬 ×{DIFF_CONFIG[d].rewardMult}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="mf-btn-gold px-12 pt-2.5 pb-3.5 text-lg font-black flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5" />
              <span>ゲーム開始！</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== PLAYING / GAMEOVER ==================== */}
      {phase !== "SETUP" && (
        <>
          {/* Right-aligned minimal HUD (100% clear of top-left back button!) */}
          <div className="flex items-center justify-end gap-3 shrink-0">
            <span className="px-3 py-1 bg-black/75 border border-sky-400/50 font-mono text-sm font-black text-sky-300">
              SCORE {score.toLocaleString()}
            </span>
            <span className={`px-3 py-1 bg-black/75 border font-mono text-sm font-black ${timeLeft <= 10 ? "border-rose-400 text-rose-300 animate-pulse" : "border-amber-300/50 text-amber-200"}`}>
              残り {timeLeft}s
            </span>
            <button
              type="button"
              onClick={() => setShowRuleModal(true)}
              className="w-7 h-7 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/75 text-amber-200 flex items-center justify-center cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between bg-[#0b1117]/94 border-2 border-sky-400/55 p-5 gap-4 shadow-2xl relative">
            {/* Incoming Stream Conveyor + Target Sum Goal */}
            <div className="flex items-center justify-between gap-4 bg-black/60 border border-white/15 px-5 py-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-black text-slate-300 mr-1">NEXT ▶</span>
                {incoming.map((n, idx) => (
                  <div
                    key={idx}
                    className={`w-12 h-12 rounded-lg bg-gradient-to-b ${NUM_COLORS[n]} border-2 flex items-center justify-center font-mono text-2xl font-black text-slate-950 shadow-lg ${
                      idx === 0 ? "scale-110 ring-2 ring-white" : "opacity-75 scale-90"
                    }`}
                  >
                    {n}
                  </div>
                ))}
                {incoming.length >= 5 && (
                  <span className="text-xs font-black text-rose-400 animate-pulse ml-2">溢れ注意！</span>
                )}
              </div>

              <button
                type="button"
                onClick={handleMatchSum}
                className="mf-btn-gold px-6 pt-2 pb-3 text-sm md:text-base font-black flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Zap className="w-4 h-4" />
                <span>先頭ペア和 = {targetSum} で消去 (Space)</span>
              </button>
            </div>

            {/* 3 Data-Structure Columns (STACK / QUEUE / HEAP) */}
            <div className="flex-1 min-h-0 grid grid-cols-3 gap-5">
              {([
                { id: "STACK", title: "1. STACK (LIFO)", sub: "先頭＝一番上", items: stackLane, highlightIdx: stackLane.length - 1 },
                { id: "QUEUE", title: "2. QUEUE (FIFO)", sub: "先頭＝一番下", items: queueLane, highlightIdx: 0 },
                { id: "HEAP", title: "3. MIN-HEAP (自動整列)", sub: "最小値が一番上", items: heapLane, highlightIdx: heapLane.length - 1 },
              ] as const).map((lane) => (
                <button
                  key={lane.id}
                  type="button"
                  onClick={() => routeToLane(lane.id)}
                  className="bg-[#080d13] hover:bg-[#0f1924] border-2 border-sky-400/45 hover:border-amber-300 p-3 flex flex-col justify-between cursor-pointer transition-all"
                >
                  <div className="w-full flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-mono text-sm font-black text-amber-200">{lane.title}</span>
                    <span className="text-[11px] font-bold text-slate-400">{lane.sub}</span>
                  </div>

                  <div className="flex-1 flex flex-col-reverse items-center justify-start gap-1.5 py-2 overflow-hidden">
                    {lane.items.map((n, idx) => {
                      const isActiveEnd = idx === lane.highlightIdx;
                      return (
                        <div
                          key={idx}
                          className={`w-[78%] h-10 rounded bg-gradient-to-r ${NUM_COLORS[n]} border-2 flex items-center justify-center font-mono text-xl font-black text-slate-950 ${
                            isActiveEnd ? "ring-2 ring-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.7)]" : "opacity-85"
                          }`}
                        >
                          {n}
                        </div>
                      );
                    })}
                  </div>
                </button>
              ))}
            </div>

            {/* Bottom Live Combo Callout */}
            <div className="text-center text-sm md:text-base font-black text-amber-300 ps2-text-outline min-h-[24px]">
              {callout || "1 / 2 / 3 キー（またはクリック）で振り分け！ 同値3連・連番3連・先頭ペア和で連鎖消去！"}
            </div>

            {/* Game Over Overlay */}
            {phase === "GAMEOVER" && (
              <div className="absolute inset-0 z-30 bg-black/78 flex flex-col items-center justify-center gap-4 animate-[fadeIn_0.2s_ease-out]">
                <div className="text-4xl font-black text-amber-300 ps2-text-outline">FINISH!</div>
                <div className="text-2xl font-mono font-black text-white">スコア {score.toLocaleString()} pt</div>
                <div className="text-sm font-black text-emerald-300">{callout}</div>
                <div className="flex items-center gap-3 mt-1">
                  <button type="button" onClick={handleStart} className="mf-btn-gold px-7 pt-2 pb-3 text-sm font-black flex items-center gap-1.5 cursor-pointer">
                    <RotateCcw className="w-4 h-4" /> もう一度遊ぶ
                  </button>
                  <button type="button" onClick={() => setPhase("SETUP")} className="mf-btn-blue px-6 pt-2 pb-3 text-sm font-black cursor-pointer">
                    難易度を変える
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Rule Modal */}
      {showRuleModal && (
        <div onClick={() => setShowRuleModal(false)} className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="ps2-glass w-full max-w-lg px-10 pt-8 pb-10 space-y-3 text-white">
            <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
              <span className="ps2-green-label px-4 pt-1 pb-2 text-base font-black">データ構造ラッシュのルール</span>
              <button type="button" onClick={() => setShowRuleModal(false)} className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer">閉じる</button>
            </div>
            <div className="bg-black/55 border border-white/15 p-4 text-sm font-bold text-slate-100 space-y-2 leading-relaxed">
              <p>・流れてくる数字ブロックを <span className="text-sky-300">1:STACK / 2:QUEUE / 3:MIN-HEAP</span> へ振り分けます（ベルトが7個で溢れると終了）。</p>
              <p>・<span className="text-amber-300">同じ数字3連</span> または <span className="text-emerald-300">連番3つ（例: 2-3-4）</span> が並ぶと自動で連鎖消去！</p>
              <p>・各レーンの光っている先頭（STACK/HEAPは一番上、QUEUEは一番下）2つを足して <span className="text-amber-300">目標の和</span> になったら <span className="text-sky-300">Space</span> で一気に消去＆コンボ倍率UP！</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
