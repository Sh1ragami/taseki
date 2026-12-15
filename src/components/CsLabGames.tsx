import React, { useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { CheckCircle2, Cpu, GitBranch, HelpCircle, RotateCcw, ShieldAlert, Zap } from "lucide-react";
import { audio } from "../utils/audio";

export type GateType = "AND" | "OR" | "XOR" | "NAND";
export type CsDifficulty = "EASY" | "NORMAL" | "HARD";

const DIFF_LABELS: Record<CsDifficulty, string> = {
  EASY: "初級",
  NORMAL: "中級",
  HARD: "上級",
};

interface RandomMazePuzzle {
  id: number;
  difficulty: CsDifficulty;
  numInputs: 2 | 3;
  rewardGold: number;
  allowedGates: GateType[];
  g1Inputs: [number, number];
  g2Inputs: [number, number];
  fixedG1?: GateType;
  solution: { G1: GateType; G2: GateType; OUT: GateType };
  targetTruth: (0 | 1)[];
}

function evalGate(type: GateType, x: number, y: number): 0 | 1 {
  if (type === "AND") return x === 1 && y === 1 ? 1 : 0;
  if (type === "OR") return x === 1 || y === 1 ? 1 : 0;
  if (type === "XOR") return x !== y ? 1 : 0;
  return x === 1 && y === 1 ? 0 : 1; // NAND
}

function computeTruthTable(
  numInputs: 2 | 3,
  g1Inputs: [number, number],
  g2Inputs: [number, number],
  g: { G1: GateType; G2: GateType; OUT: GateType }
): (0 | 1)[] {
  const total = 1 << numInputs;
  const out: (0 | 1)[] = [];
  for (let mask = 0; mask < total; mask++) {
    const bits =
      numInputs === 2
        ? [(mask >> 1) & 1, mask & 1]
        : [(mask >> 2) & 1, (mask >> 1) & 1, mask & 1];
    const g1 = evalGate(g.G1, bits[g1Inputs[0]], bits[g1Inputs[1]]);
    const g2 = evalGate(g.G2, bits[g2Inputs[0]], bits[g2Inputs[1]]);
    out.push(evalGate(g.OUT, g1, g2));
  }
  return out;
}

/** Procedurally generate a guaranteed-solvable, non-trivial random Logic Gate Maze puzzle */
function generateRandomMaze(difficulty: CsDifficulty, prevSig = ""): RandomMazePuzzle {
  const numInputs: 2 | 3 = difficulty === "EASY" ? 2 : 3;
  const allowedGates: GateType[] =
    difficulty === "EASY" ? ["AND", "OR", "XOR"] : ["AND", "OR", "XOR", "NAND"];
  const rewardGold = difficulty === "EASY" ? 200 : difficulty === "NORMAL" ? 380 : 620;

  for (let attempt = 0; attempt < 40; attempt++) {
    const g1Inputs: [number, number] =
      numInputs === 2
        ? [0, 1]
        : ([[0, 1], [0, 2], [1, 2]] as [number, number][])[Math.floor(Math.random() * 3)];
    const g2Inputs: [number, number] =
      numInputs === 2
        ? [0, 1]
        : ([[1, 2], [0, 2], [0, 1]] as [number, number][])[Math.floor(Math.random() * 3)];

    const pick = () => allowedGates[Math.floor(Math.random() * allowedGates.length)];
    const sol = { G1: pick(), G2: pick(), OUT: pick() };
    const truth = computeTruthTable(numInputs, g1Inputs, g2Inputs, sol);
    const ones = truth.filter((b) => b === 1).length;
    const sig = truth.join("");

    // Reject trivial all-0 / all-1 outputs and reject identical truth table to previous puzzle
    if (ones === 0 || ones === truth.length || sig === prevSig) continue;

    return {
      id: Date.now() + attempt,
      difficulty,
      numInputs,
      rewardGold,
      allowedGates,
      g1Inputs,
      g2Inputs,
      fixedG1: difficulty === "EASY" ? sol.G1 : undefined,
      solution: sol,
      targetTruth: truth,
    };
  }

  // Fallback
  const sol: { G1: GateType; G2: GateType; OUT: GateType } = { G1: "XOR", G2: "AND", OUT: "OR" };
  return {
    id: Date.now(),
    difficulty,
    numInputs,
    rewardGold,
    allowedGates,
    g1Inputs: [0, 1],
    g2Inputs: numInputs === 3 ? [1, 2] : [0, 1],
    solution: sol,
    targetTruth: computeTruthTable(numInputs, [0, 1], numInputs === 3 ? [1, 2] : [0, 1], sol),
  };
}

interface BitOpDef {
  id: string;
  label: string;
  fn: (v: number) => number;
}

const BIT_OPS: BitOpDef[] = [
  { id: "shl", label: "SHL (<< 1)", fn: (v) => (v << 1) & 0xff },
  { id: "shr", label: "SHR (>> 1)", fn: (v) => (v >> 1) & 0xff },
  { id: "rol", label: "ROL (左回転)", fn: (v) => ((v << 1) | (v >> 7)) & 0xff },
  { id: "ror", label: "ROR (右回転)", fn: (v) => ((v >> 1) | (v << 7)) & 0xff },
  { id: "not", label: "NOT (~)", fn: (v) => ~v & 0xff },
  { id: "inc", label: "INC (+1)", fn: (v) => (v + 1) & 0xff },
  { id: "dec", label: "DEC (-1)", fn: (v) => (v - 1) & 0xff },
  { id: "x0f", label: "XOR 0x0F", fn: (v) => (v ^ 0x0f) & 0xff },
  { id: "xaa", label: "XOR 0xAA", fn: (v) => (v ^ 0xaa) & 0xff },
  { id: "af0", label: "AND 0xF0", fn: (v) => (v & 0xf0) & 0xff },
];

interface RandomBitPuzzle {
  id: number;
  difficulty: CsDifficulty;
  start: number;
  target: number;
  par: number;
  rewardGold: number;
}

/** Procedurally generate a guaranteed-solvable random 8-bit register puzzle */
function generateRandomBitPuzzle(difficulty: CsDifficulty, prevTarget = -1): RandomBitPuzzle {
  const par = difficulty === "EASY" ? 2 : difficulty === "NORMAL" ? 3 : 4;
  const rewardGold = difficulty === "EASY" ? 180 : difficulty === "NORMAL" ? 360 : 600;

  for (let attempt = 0; attempt < 30; attempt++) {
    const start = 1 + Math.floor(Math.random() * 254);
    let cur = start;
    let lastOpId = "";
    for (let s = 0; s < par; s++) {
      const pool = BIT_OPS.filter((o) => o.id !== lastOpId);
      const op = pool[Math.floor(Math.random() * pool.length)];
      cur = op.fn(cur);
      lastOpId = op.id;
    }
    if (cur !== start && cur !== prevTarget && cur !== 0 && cur !== 255) {
      return { id: Date.now() + attempt, difficulty, start, target: cur, par, rewardGold };
    }
  }
  return { id: Date.now(), difficulty, start: 0b00101101, target: 0b10110100, par, rewardGold };
}

const toBin8 = (n: number) => (n & 0xff).toString(2).padStart(8, "0");
const toHex8 = (n: number) => "0x" + (n & 0xff).toString(16).toUpperCase().padStart(2, "0");

interface CsLabGamesProps {
  isMuted: boolean;
  onGoldReward: (amount: number, logMessage: string) => void;
}

export const CsLabGames: React.FC<CsLabGamesProps> = ({ isMuted, onGoldReward }) => {
  const [phase, setPhase] = useState<"SETUP" | "PLAYING">("SETUP");
  const [mode, setMode] = useState<"MAZE" | "BIT">("MAZE");
  const [difficulty, setDifficulty] = useState<CsDifficulty>("NORMAL");
  const [showRuleModal, setShowRuleModal] = useState(false);

  // ================= 1. RANDOM LOGIC GATE MAZE =================
  const [maze, setMaze] = useState<RandomMazePuzzle>(() => generateRandomMaze("NORMAL"));
  const [inputs, setInputs] = useState<[number, number, number]>([1, 0, 1]);
  const [gates, setGates] = useState<{ G1: GateType; G2: GateType; OUT: GateType }>(() => ({
    G1: maze.fixedG1 || "AND",
    G2: "OR",
    OUT: "AND",
  }));
  const [mazeSolved, setMazeSolved] = useState(false);

  const startNewMaze = (diff: CsDifficulty) => {
    const next = generateRandomMaze(diff, maze.targetTruth.join(""));
    setMaze(next);
    setGates({
      G1: next.fixedG1 || next.allowedGates[0],
      G2: next.allowedGates[1 % next.allowedGates.length],
      OUT: next.allowedGates[0],
    });
    setMazeSolved(false);
  };

  const cycleGate = (slot: "G1" | "G2" | "OUT") => {
    if (slot === "G1" && maze.fixedG1) return;
    if (!isMuted) audio.playSelect();
    setGates((prev) => {
      const idx = (maze.allowedGates.indexOf(prev[slot]) + 1) % maze.allowedGates.length;
      return { ...prev, [slot]: maze.allowedGates[idx] };
    });
  };

  const liveSignals = useMemo(() => {
    const g1Out = evalGate(gates.G1, inputs[maze.g1Inputs[0]], inputs[maze.g1Inputs[1]]);
    const g2Out = evalGate(gates.G2, inputs[maze.g2Inputs[0]], inputs[maze.g2Inputs[1]]);
    const outVal = evalGate(gates.OUT, g1Out, g2Out);
    return { g1Out, g2Out, outVal };
  }, [gates, inputs, maze]);

  const truthCheck = useMemo(() => {
    const actualList = computeTruthTable(maze.numInputs, maze.g1Inputs, maze.g2Inputs, gates);
    let passed = 0;
    const rows = actualList.map((actual, mask) => {
      const bits =
        maze.numInputs === 2
          ? [(mask >> 1) & 1, mask & 1]
          : [(mask >> 2) & 1, (mask >> 1) & 1, mask & 1];
      const expected = maze.targetTruth[mask];
      const ok = actual === expected;
      if (ok) passed++;
      return { bits, expected, actual, ok };
    });
    return { passed, total: rows.length, allOk: passed === rows.length, rows };
  }, [gates, maze]);

  const handleVerifyMaze = () => {
    if (mazeSolved) {
      if (!isMuted) audio.playSelect();
      startNewMaze(difficulty);
      return;
    }
    if (truthCheck.allOk) {
      setMazeSolved(true);
      if (!isMuted) audio.playCasinoJackpot();
      confetti({ particleCount: 75, spread: 75, origin: { y: 0.56 }, colors: ["#34d399", "#fde047", "#38bdf8"] });
      onGoldReward(maze.rewardGold, `論理ゲート迷路（${DIFF_LABELS[maze.difficulty]}）クリア！ +${maze.rewardGold}G`);
    } else {
      if (!isMuted) audio.playCasinoLose();
    }
  };

  // ================= 2. RANDOM 8-BIT REGISTER PUZZLE =================
  const [bitPuzzle, setBitPuzzle] = useState<RandomBitPuzzle>(() => generateRandomBitPuzzle("NORMAL"));
  const [regVal, setRegVal] = useState<number>(() => bitPuzzle.start);
  const [bitSteps, setBitSteps] = useState<number>(0);
  const [bitSolved, setBitSolved] = useState<boolean>(false);

  const startNewBit = (diff: CsDifficulty) => {
    const next = generateRandomBitPuzzle(diff, bitPuzzle.target);
    setBitPuzzle(next);
    setRegVal(next.start);
    setBitSteps(0);
    setBitSolved(false);
  };

  const applyBitOp = (op: BitOpDef) => {
    if (bitSolved) return;
    const next = op.fn(regVal);
    const nextSteps = bitSteps + 1;
    setRegVal(next);
    setBitSteps(nextSteps);
    if (next === bitPuzzle.target) {
      setBitSolved(true);
      if (!isMuted) audio.playCasinoJackpot();
      confetti({ particleCount: 75, spread: 75, origin: { y: 0.56 }, colors: ["#38bdf8", "#fde047", "#34d399"] });
      const bonus = nextSteps <= bitPuzzle.par ? Math.round(bitPuzzle.rewardGold * 1.5) : bitPuzzle.rewardGold;
      onGoldReward(bonus, `8-bitビット演算（${DIFF_LABELS[bitPuzzle.difficulty]}）を${nextSteps}手でクリア！ +${bonus}G`);
    } else {
      if (!isMuted) audio.playCasinoReelStop();
    }
  };

  const handleStartGame = () => {
    if (!isMuted) audio.playConfirm();
    if (mode === "MAZE") startNewMaze(difficulty);
    else startNewBit(difficulty);
    setPhase("PLAYING");
  };

  const wireColor = (bit: number) => (bit === 1 ? "#34d399" : "#334155");

  return (
    <div className="relative z-10 flex-1 flex flex-col px-6 pb-5 pt-4 gap-3 w-full max-w-[1240px] mx-auto min-h-0">
      {/* ==================== PHASE 1: SETUP SCREEN (Game & Difficulty Selection Before Starting!) ==================== */}
      {phase === "SETUP" && (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-full max-w-[680px] bg-[#0b1117]/94 border-2 border-amber-400/65 p-8 flex flex-col items-center gap-6 shadow-2xl animate-[fadeIn_0.18s_ease-out]">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider">
                論理回路・ビット演算
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setShowRuleModal(true);
                }}
                className="w-8 h-8 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 border-2 border-amber-300/80 text-amber-200 flex items-center justify-center cursor-pointer transition-colors"
                title="ルールを見る"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Choose Game Mode */}
            <div className="w-full grid grid-cols-2 gap-4">
              {([
                { id: "MAZE", label: "論理ゲート迷路", icon: <GitBranch className="w-6 h-6 text-emerald-300" /> },
                { id: "BIT", label: "8-bit ビット演算", icon: <Cpu className="w-6 h-6 text-sky-300" /> },
              ] as const).map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setMode(item.id);
                    }}
                    className={`p-5 border-2 flex flex-col items-center gap-2 cursor-pointer transition-all ${
                      active
                        ? "bg-amber-950/60 border-amber-300 text-white shadow-[0_0_16px_rgba(251,191,36,0.35)]"
                        : "bg-slate-900/80 border-slate-600 text-slate-300 hover:border-amber-300/70"
                    }`}
                  >
                    {item.icon}
                    <span className="text-base font-black">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Step 2: Choose Difficulty */}
            <div className="w-full grid grid-cols-3 gap-3">
              {([
                { id: "EASY", label: "初級", reward: mode === "MAZE" ? "+200G" : "+180G" },
                { id: "NORMAL", label: "中級", reward: mode === "MAZE" ? "+380G" : "+360G" },
                { id: "HARD", label: "上級", reward: mode === "MAZE" ? "+620G" : "+600G" },
              ] as const).map((d) => {
                const active = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setDifficulty(d.id);
                    }}
                    className={`py-3 px-4 border-2 flex flex-col items-center gap-0.5 cursor-pointer transition-all ${
                      active
                        ? "bg-amber-400 border-amber-100 text-slate-950"
                        : "bg-slate-900/85 border-slate-600 text-slate-200 hover:border-amber-300"
                    }`}
                  >
                    <span className="text-base font-black">{d.label}</span>
                    <span className={`text-xs font-mono font-bold ${active ? "text-slate-900" : "text-amber-300"}`}>
                      報酬 {d.reward}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleStartGame}
              className="mf-btn-gold px-12 pt-2.5 pb-3.5 text-lg font-black tracking-wider cursor-pointer mt-1"
            >
              チャレンジ開始！
            </button>
          </div>
        </div>
      )}

      {/* ==================== PHASE 2: FOCUSED FULL-AREA GAMEPLAY (Zero Top-Left Overlap!) ==================== */}
      {phase === "PLAYING" && (
        <>
          {/* Clean Right-Aligned Minimal Status Bar (Completely clear of Top-Left Back Button!) */}
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <span className="px-3 py-1 bg-black/75 border border-amber-300/45 text-xs font-black text-amber-200">
              {mode === "MAZE" ? "論理ゲート迷路" : "8-bit ビット演算"} ・ {DIFF_LABELS[difficulty]}
            </span>
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                setShowRuleModal(true);
              }}
              className="w-7 h-7 rounded-full bg-black/70 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/75 text-amber-200 flex items-center justify-center cursor-pointer"
              title="ルールを見る"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                setPhase("SETUP");
              }}
              className="px-3 py-1 bg-slate-900/90 hover:bg-slate-800 border border-slate-500 text-xs font-black text-slate-200 cursor-pointer"
            >
              設定へ戻る
            </button>
          </div>

      {/* ==================== WIDE FULL-AREA LOGIC GATE MAZE ==================== */}
      {mode === "MAZE" && (
        <div className="flex-1 min-h-0 grid grid-cols-12 gap-4 bg-[#0b1117]/94 border-2 border-emerald-400/55 p-4 shadow-2xl">
          {/* LEFT 8 COLS: Spacious Interactive Circuit Board (Aligned SVG Traces!) */}
          <div className="col-span-8 bg-[#070b10] border border-emerald-500/30 p-6 relative flex items-center justify-between">
            <svg viewBox="0 0 640 300" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
              {(() => {
                const inY = (idx: number) =>
                  maze.numInputs === 2 ? (idx === 0 ? 75 : 225) : idx === 0 ? 50 : idx === 1 ? 150 : 250;
                return (
                  <>
                    <path d={`M 110 ${inY(maze.g1Inputs[0])} L 200 ${inY(maze.g1Inputs[0])} L 200 66 L 260 66`} fill="none" stroke={wireColor(inputs[maze.g1Inputs[0]])} strokeWidth="4" />
                    <path d={`M 110 ${inY(maze.g1Inputs[1])} L 182 ${inY(maze.g1Inputs[1])} L 182 88 L 260 88`} fill="none" stroke={wireColor(inputs[maze.g1Inputs[1]])} strokeWidth="4" />
                    <path d={`M 110 ${inY(maze.g2Inputs[0])} L 164 ${inY(maze.g2Inputs[0])} L 164 212 L 260 212`} fill="none" stroke={wireColor(inputs[maze.g2Inputs[0]])} strokeWidth="4" />
                    <path d={`M 110 ${inY(maze.g2Inputs[1])} L 218 ${inY(maze.g2Inputs[1])} L 218 234 L 260 234`} fill="none" stroke={wireColor(inputs[maze.g2Inputs[1]])} strokeWidth="4" />
                    <path d="M 368 75 L 424 75 L 424 138 L 464 138" fill="none" stroke={wireColor(liveSignals.g1Out)} strokeWidth="4" />
                    <path d="M 368 225 L 424 225 L 424 162 L 464 162" fill="none" stroke={wireColor(liveSignals.g2Out)} strokeWidth="4" />
                    <path d="M 558 150 L 600 150" fill="none" stroke={wireColor(liveSignals.outVal)} strokeWidth="5" />
                  </>
                );
              })()}
            </svg>

            {/* Input Switches */}
            <div className="relative z-10 flex flex-col justify-around h-full">
              {Array.from({ length: maze.numInputs }).map((_, i) => {
                const lbl = ["A", "B", "C"][i];
                const val = inputs[i];
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setInputs((prev) => {
                        const next: [number, number, number] = [...prev] as [number, number, number];
                        next[i] = next[i] === 1 ? 0 : 1;
                        return next;
                      });
                    }}
                    className={`w-24 py-3 border-2 font-mono text-lg font-black cursor-pointer transition-all ${
                      val === 1
                        ? "bg-emerald-600 border-emerald-200 text-white shadow-[0_0_16px_rgba(52,211,153,0.7)]"
                        : "bg-slate-900 border-slate-500 text-slate-400"
                    }`}
                  >
                    {lbl} = {val}
                  </button>
                );
              })}
            </div>

            {/* G1 / G2 Sockets */}
            <div className="relative z-10 flex flex-col justify-around h-full ml-8">
              {(["G1", "G2"] as const).map((slot) => {
                const fixed = slot === "G1" && !!maze.fixedG1;
                const outBit = slot === "G1" ? liveSignals.g1Out : liveSignals.g2Out;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => cycleGate(slot)}
                    className={`w-28 py-4 border-2 flex flex-col items-center gap-1 transition-all ${
                      fixed
                        ? "bg-slate-800 border-slate-500 text-slate-300 cursor-default"
                        : "bg-sky-950/90 hover:bg-sky-900 border-amber-300 text-amber-100 cursor-pointer shadow-lg"
                    }`}
                  >
                    <span className="font-mono text-xl font-black">{gates[slot]}</span>
                    <span className={`text-xs font-mono ${outBit ? "text-emerald-300" : "text-slate-400"}`}>
                      {outBit}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Final OUT Gate + Exit Lamp */}
            <div className="relative z-10 flex items-center gap-5">
              <button
                type="button"
                onClick={() => cycleGate("OUT")}
                className="w-28 py-4 border-2 bg-sky-950/90 hover:bg-sky-900 border-amber-300 text-amber-100 cursor-pointer flex flex-col items-center gap-1 shadow-lg"
              >
                <span className="font-mono text-xl font-black">{gates.OUT}</span>
                <span className={`text-xs font-mono ${liveSignals.outVal ? "text-emerald-300" : "text-slate-400"}`}>
                  {liveSignals.outVal}
                </span>
              </button>
              <div
                className={`w-16 h-16 rounded-full border-2 flex items-center justify-center font-mono text-2xl font-black ${
                  liveSignals.outVal === 1
                    ? "bg-emerald-500 border-emerald-100 text-slate-950 shadow-[0_0_24px_rgba(52,211,153,0.9)]"
                    : "bg-slate-900 border-slate-600 text-slate-500"
                }`}
              >
                {liveSignals.outVal}
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS: Compact Truth Table + Verify Action */}
          <div className="col-span-4 bg-black/55 border border-white/15 p-4 flex flex-col justify-between gap-3">
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="grid grid-cols-4 text-xs font-mono text-slate-400 border-b border-white/15 pb-1.5 text-center">
                <span>入力</span>
                <span>目標</span>
                <span>出力</span>
                <span>判定</span>
              </div>
              <div className="flex-1 overflow-y-auto divide-y divide-white/10 text-sm font-mono">
                {truthCheck.rows.map((r, i) => (
                  <div key={i} className="grid grid-cols-4 py-1.5 text-center items-center">
                    <span className="text-slate-200">{r.bits.join("")}</span>
                    <span className="text-amber-300 font-black">{r.expected}</span>
                    <span className={r.actual ? "text-emerald-300 font-black" : "text-slate-400"}>{r.actual}</span>
                    <span>
                      {r.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-rose-400 mx-auto" />
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleVerifyMaze}
              className={`w-full pt-2.5 pb-3.5 text-base font-black flex items-center justify-center gap-2 cursor-pointer ${
                mazeSolved ? "mf-btn-green" : "mf-btn-gold"
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>{mazeSolved ? "次のランダム問題へ ▶" : `通電テスト (+${maze.rewardGold}G)`}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== WIDE FULL-AREA 8-BIT REGISTER PUZZLE ==================== */}
      {mode === "BIT" && (
        <div className="flex-1 min-h-0 flex flex-col justify-between bg-[#0b1117]/94 border-2 border-sky-400/55 p-6 shadow-2xl">
          {/* Top Minimal Telemetry: Steps / Par / Reward */}
          <div className="flex items-center justify-between text-sm font-mono font-black">
            <span className="text-sky-300">
              手数 {bitSteps} / 目標 {bitPuzzle.par}手
            </span>
            <span className="text-amber-300">
              報酬 +{bitPuzzle.rewardGold}G（目標以内 ×1.5）
            </span>
          </div>

          {/* Giant Crisp 8-Bit LED Registers */}
          <div className="space-y-4 bg-black/60 border border-white/15 p-6">
            {[
              { label: "目標", val: bitPuzzle.target, isTarget: true },
              { label: "現在", val: regVal, isTarget: false },
            ].map((row) => {
              const bits = toBin8(row.val).split("");
              const targetBits = toBin8(bitPuzzle.target).split("");
              return (
                <div key={row.label} className="flex items-center justify-between gap-4">
                  <span className="text-base font-black text-amber-200 w-16 shrink-0">{row.label}</span>
                  <div className="flex items-center gap-2.5">
                    {bits.map((b, i) => {
                      const matches = !row.isTarget && b === targetBits[i];
                      return (
                        <div
                          key={i}
                          className={`w-14 h-16 flex items-center justify-center font-mono text-3xl font-black border-2 ${
                            row.isTarget
                              ? b === "1"
                                ? "bg-amber-500/30 border-amber-300 text-amber-200"
                                : "bg-slate-900 border-slate-600 text-slate-400"
                              : matches
                              ? "bg-emerald-600/85 border-emerald-200 text-white"
                              : b === "1"
                              ? "bg-sky-600/65 border-sky-300 text-white"
                              : "bg-slate-900 border-rose-400/60 text-slate-300"
                          }`}
                        >
                          {b}
                        </div>
                      );
                    })}
                  </div>
                  <div className="w-32 text-right font-mono text-base font-black text-sky-200 shrink-0">
                    {toHex8(row.val)} ({row.val})
                  </div>
                </div>
              );
            })}
          </div>

          {/* Low-Level CPU Instruction Pad */}
          <div className="grid grid-cols-5 gap-3">
            {BIT_OPS.map((op) => (
              <button
                key={op.id}
                type="button"
                disabled={bitSolved}
                onClick={() => applyBitOp(op)}
                className={`py-3.5 px-3 border-2 font-mono text-sm font-black transition-all ${
                  bitSolved
                    ? "bg-slate-900/50 border-slate-700 text-slate-500 cursor-default"
                    : "bg-slate-900 hover:bg-sky-900/75 border-sky-400/55 hover:border-amber-300 text-sky-100 cursor-pointer"
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>

          {/* Bottom Clean Action Row */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                setRegVal(bitPuzzle.start);
                setBitSteps(0);
                setBitSolved(false);
              }}
              className="mf-btn-blue px-5 pt-1.5 pb-2.5 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> やり直す
            </button>

            {bitSolved && (
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playConfirm();
                  startNewBit(difficulty);
                }}
                className="mf-btn-gold px-8 pt-2 pb-3 text-sm font-black cursor-pointer"
              >
                クリア！ 次のランダム問題へ ▶
              </button>
            )}
          </div>
        </div>
      )}

      {/* Rule Help Modal (Only shown when clicking `?`!) */}
        </>
      )}

      {showRuleModal && (
        <div
          onClick={() => setShowRuleModal(false)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ps2-glass w-full max-w-lg px-10 pt-8 pb-10 space-y-4 text-white"
          >
            <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
              <span className="ps2-green-label px-4 pt-1 pb-2 text-base font-black">
                {mode === "MAZE" ? "論理ゲート迷路のルール" : "8-bit ビット演算のルール"}
              </span>
              <button
                type="button"
                onClick={() => setShowRuleModal(false)}
                className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer"
              >
                閉じる
              </button>
            </div>
            <div className="bg-black/50 border border-white/15 p-4 text-sm font-bold text-slate-100 space-y-2 leading-relaxed">
              {mode === "MAZE" ? (
                <>
                  <p>・中央のゲート（AND / OR / XOR / NAND）をクリックして切り替え、右の真理値表の「目標」と「出力」を全行一致させます。</p>
                  <p>・左の A / B / C スイッチを押すとリアルタイムに電流の流れを確認できます。</p>
                  <p>・問題は難易度（初級・中級・上級）ごとに毎回ランダム生成されます。</p>
                </>
              ) : (
                <>
                  <p>・10種類のビット演算命令（シフト・回転・NOT・加算・XOR・AND）を使って、「現在」レジスタを「目標」レジスタと一致させます。</p>
                  <p>・目標手数（パー）以内でクリアすると報酬が 1.5倍になります。</p>
                  <p>・問題は毎回ランダムに自動生成されます。</p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
