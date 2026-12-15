import React, { useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { CheckCircle2, Cpu, GitBranch, RotateCcw, ShieldAlert, Zap } from "lucide-react";
import { audio } from "../utils/audio";

export type GateType = "AND" | "OR" | "XOR" | "NAND" | "NOT";

export interface LogicMazeStage {
  id: string;
  title: string;
  subtitle: string;
  rewardGold: number;
  allowedGates: GateType[];
  /** Number of inputs (2 or 3: A, B, [C]) */
  numInputs: 2 | 3;
  /** 2 intermediate gate sockets (G1, G2) + 1 final exit gate socket (OUT) */
  fixedGates?: Partial<Record<"G1" | "G2" | "OUT", GateType>>;
  /** Wiring specification: G1 takes inputs [a,b], G2 takes inputs [c,d], OUT takes [G1, G2] */
  g1Inputs: [number, number]; // 0=A, 1=B, 2=C
  g2Inputs: [number, number];
  /** Target truth function: given input bits [A,B,(C)], what MUST OUT equal? */
  targetFn: (bits: number[]) => 0 | 1;
  targetDescription: string;
}

export const LOGIC_MAZE_STAGES: LogicMazeStage[] = [
  {
    id: "maze-1",
    title: "STAGE 1：基本ゲート開門",
    subtitle: "A と B の両方が 1 のときだけ出口(OUT)を 1 にせよ",
    rewardGold: 180,
    allowedGates: ["AND", "OR", "XOR", "NAND"],
    numInputs: 2,
    fixedGates: { G1: "OR", G2: "AND" },
    g1Inputs: [0, 1],
    g2Inputs: [0, 1],
    targetFn: ([a, b]) => (a === 1 && b === 1 ? 1 : 0),
    targetDescription: "OUT = A AND B（両方1のときのみ開門）",
  },
  {
    id: "maze-2",
    title: "STAGE 2：排他的トラップ迷路",
    subtitle: "A と B が異なる値のときだけ 1 を出力する回路を組め",
    rewardGold: 260,
    allowedGates: ["AND", "OR", "XOR", "NAND"],
    numInputs: 2,
    g1Inputs: [0, 1],
    g2Inputs: [0, 1],
    targetFn: ([a, b]) => (a !== b ? 1 : 0),
    targetDescription: "OUT = A XOR B（片方だけ1のとき開門）",
  },
  {
    id: "maze-3",
    title: "STAGE 3：NAND万能ゲート迷路",
    subtitle: "NAND ゲートと基本ゲートを組み合わせて A XNOR B（一致検出）を作れ",
    rewardGold: 360,
    allowedGates: ["NAND", "AND", "OR", "XOR"],
    numInputs: 2,
    g1Inputs: [0, 1],
    g2Inputs: [0, 1],
    targetFn: ([a, b]) => (a === b ? 1 : 0),
    targetDescription: "OUT = (A === B)（一致したときのみ開門）",
  },
  {
    id: "maze-4",
    title: "STAGE 4：3入力セキュリティ迷路",
    subtitle: "A=1 かつ (B または C が 1) のときだけ開門せよ",
    rewardGold: 480,
    allowedGates: ["AND", "OR", "XOR", "NAND"],
    numInputs: 3,
    g1Inputs: [0, 0],
    g2Inputs: [1, 2],
    targetFn: ([a, b, c]) => (a === 1 && (b === 1 || c === 1) ? 1 : 0),
    targetDescription: "OUT = A AND (B OR C)",
  },
  {
    id: "maze-5",
    title: "STAGE 5：パリティ検査（3入力奇偶）",
    subtitle: "A, B, C のうち 1 の個数が奇数（1個または3個）のときだけ開門せよ",
    rewardGold: 650,
    allowedGates: ["AND", "OR", "XOR", "NAND"],
    numInputs: 3,
    g1Inputs: [0, 1],
    g2Inputs: [2, 2],
    targetFn: ([a, b, c]) => (((a + b + c) % 2) as 0 | 1),
    targetDescription: "OUT = A XOR B XOR C（1が奇数個のとき開門）",
  },
];

function evalGate(type: GateType, x: number, y: number): 0 | 1 {
  if (type === "AND") return x === 1 && y === 1 ? 1 : 0;
  if (type === "OR") return x === 1 || y === 1 ? 1 : 0;
  if (type === "XOR") return x !== y ? 1 : 0;
  if (type === "NAND") return x === 1 && y === 1 ? 0 : 1;
  return x === 1 ? 0 : 1;
}

interface BitStage {
  id: string;
  title: string;
  start: number;
  target: number;
  par: number;
  rewardGold: number;
  hint: string;
}

const BIT_STAGES: BitStage[] = [
  { id: "bit-1", title: "LV.1 ビット反転＆シフト", start: 0b00000101, target: 0b00010100, par: 2, rewardGold: 160, hint: "左シフト(<< 1)で2回ずらしてみよう" },
  { id: "bit-2", title: "LV.2 下位ニブル反転", start: 0b10100011, target: 0b10101100, par: 1, rewardGold: 220, hint: "XOR 0x0F で下位4ビットだけ反転できる" },
  { id: "bit-3", title: "LV.3 マスク＆加算", start: 0b11010110, target: 0b11010001, par: 2, rewardGold: 300, hint: "AND 0xF0 で下位を消してから +1！" },
  { id: "bit-4", title: "LV.4 回転レジスタ暗号", start: 0b10000011, target: 0b00000111, par: 1, rewardGold: 380, hint: "左回転(ROL)すると最上位ビットが最下位に回る！" },
  { id: "bit-5", title: "LV.5 補数パズル", start: 0b00110011, target: 0b11001101, par: 2, rewardGold: 500, hint: "2の補数：NOT(~) してから +1！" },
  { id: "bit-6", title: "LV.6 複合ビットマスク", start: 0b01010101, target: 0b11110000, par: 2, rewardGold: 680, hint: "XOR 0xAA で全ビット1にしてから AND 0xF0！" },
];

const toBin8 = (n: number) => (n & 0xff).toString(2).padStart(8, "0");
const toHex8 = (n: number) => "0x" + (n & 0xff).toString(16).toUpperCase().padStart(2, "0");

interface CsLabGamesProps {
  isMuted: boolean;
  onGoldReward: (amount: number, logMessage: string) => void;
}

export const CsLabGames: React.FC<CsLabGamesProps> = ({ isMuted, onGoldReward }) => {
  const [mode, setMode] = useState<"MAZE" | "BIT">("MAZE");

  // ================= 1. LOGIC GATE MAZE STATE =================
  const [mazeIdx, setMazeIdx] = useState(0);
  const [inputs, setInputs] = useState<[number, number, number]>([1, 0, 1]);
  const [gates, setGates] = useState<{ G1: GateType; G2: GateType; OUT: GateType }>({
    G1: "OR",
    G2: "AND",
    OUT: "OR",
  });
  const [clearedMazes, setClearedMazes] = useState<Record<string, boolean>>({});
  const [mazeStatus, setMazeStatus] = useState<string>("");

  const stage = LOGIC_MAZE_STAGES[mazeIdx];

  const loadMazeStage = (idx: number) => {
    const st = LOGIC_MAZE_STAGES[idx];
    setMazeIdx(idx);
    setGates({
      G1: st.fixedGates?.G1 || "AND",
      G2: st.fixedGates?.G2 || "OR",
      OUT: st.fixedGates?.OUT || "OR",
    });
    setMazeStatus("");
  };

  const cycleGate = (slot: "G1" | "G2" | "OUT") => {
    if (stage.fixedGates?.[slot]) return;
    if (!isMuted) audio.playSelect();
    setGates((prev) => {
      const cur = prev[slot];
      const nextIdx = (stage.allowedGates.indexOf(cur) + 1) % stage.allowedGates.length;
      return { ...prev, [slot]: stage.allowedGates[nextIdx] };
    });
    setMazeStatus("");
  };

  // Live signal propagation for current switch inputs
  const liveSignals = useMemo(() => {
    const g1Out = evalGate(gates.G1, inputs[stage.g1Inputs[0]], inputs[stage.g1Inputs[1]]);
    const g2Out = evalGate(gates.G2, inputs[stage.g2Inputs[0]], inputs[stage.g2Inputs[1]]);
    const outVal = evalGate(gates.OUT, g1Out, g2Out);
    return { g1Out, g2Out, outVal };
  }, [gates, inputs, stage]);

  // Full truth-table verification across ALL 2^n input combinations
  const truthCheck = useMemo(() => {
    const total = 1 << stage.numInputs;
    let passed = 0;
    const rows: Array<{ bits: number[]; expected: number; actual: number; ok: boolean }> = [];
    for (let mask = 0; mask < total; mask++) {
      const bits =
        stage.numInputs === 2
          ? [(mask >> 1) & 1, mask & 1]
          : [(mask >> 2) & 1, (mask >> 1) & 1, mask & 1];
      const g1 = evalGate(gates.G1, bits[stage.g1Inputs[0]], bits[stage.g1Inputs[1]]);
      const g2 = evalGate(gates.G2, bits[stage.g2Inputs[0]], bits[stage.g2Inputs[1]]);
      const actual = evalGate(gates.OUT, g1, g2);
      const expected = stage.targetFn(bits);
      const ok = actual === expected;
      if (ok) passed++;
      rows.push({ bits, expected, actual, ok });
    }
    return { passed, total, allOk: passed === total, rows };
  }, [gates, stage]);

  const handleVerifyMaze = () => {
    if (truthCheck.allOk) {
      if (!isMuted) audio.playCasinoJackpot();
      confetti({ particleCount: 75, spread: 75, origin: { y: 0.56 }, colors: ["#34d399", "#fde047", "#38bdf8"] });
      if (!clearedMazes[stage.id]) {
        setClearedMazes((p) => ({ ...p, [stage.id]: true }));
        onGoldReward(stage.rewardGold, `CSラボ「論理ゲート迷路」${stage.title}を突破！ +${stage.rewardGold}G 獲得！`);
        setMazeStatus(`全真理値表(${truthCheck.total}/${truthCheck.total})パス！ +${stage.rewardGold}G 獲得！`);
      } else {
        setMazeStatus(`全真理値表(${truthCheck.total}/${truthCheck.total})パス！（クリア済み）`);
      }
    } else {
      if (!isMuted) audio.playCasinoLose();
      setMazeStatus(`不一致あり（${truthCheck.passed}/${truthCheck.total} 一致）— ゲートをクリックして組み替えよう`);
    }
  };

  // ================= 2. 8-BIT REGISTER PUZZLE STATE =================
  const [bitIdx, setBitIdx] = useState(0);
  const bitStage = BIT_STAGES[bitIdx];
  const [regVal, setRegVal] = useState<number>(BIT_STAGES[0].start);
  const [bitSteps, setBitSteps] = useState<number>(0);
  const [clearedBits, setClearedBits] = useState<Record<string, boolean>>({});
  const [bitBanner, setBitBanner] = useState<string>("");

  const loadBitStage = (idx: number) => {
    setBitIdx(idx);
    setRegVal(BIT_STAGES[idx].start);
    setBitSteps(0);
    setBitBanner("");
  };

  const applyBitOp = (fn: (v: number) => number) => {
    if (regVal === bitStage.target) return;
    const next = fn(regVal) & 0xff;
    const nextSteps = bitSteps + 1;
    setRegVal(next);
    setBitSteps(nextSteps);
    if (next === bitStage.target) {
      if (!isMuted) audio.playCasinoJackpot();
      confetti({ particleCount: 70, spread: 75, origin: { y: 0.56 }, colors: ["#38bdf8", "#fde047", "#34d399"] });
      const bonus = nextSteps <= bitStage.par ? Math.round(bitStage.rewardGold * 1.5) : bitStage.rewardGold;
      if (!clearedBits[bitStage.id]) {
        setClearedBits((p) => ({ ...p, [bitStage.id]: true }));
        onGoldReward(bonus, `CSラボ「8-bitビット演算」${bitStage.title}を${nextSteps}手でクリア！ +${bonus}G 獲得！`);
        setBitBanner(
          nextSteps <= bitStage.par
            ? `パー達成(${nextSteps}手)！ 1.5倍ボーナス +${bonus}G 獲得！`
            : `クリア(${nextSteps}手)！ +${bonus}G 獲得！`
        );
      } else {
        setBitBanner(`クリア(${nextSteps}手)！（クリア済み）`);
      }
    } else {
      if (!isMuted) audio.playCasinoReelStop();
    }
  };

  const wireColor = (bit: number) => (bit === 1 ? "#34d399" : "#475569");

  return (
    <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 pb-4 gap-3 max-w-[1140px] w-full mx-auto">
      {/* Mode Switcher Tabs */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (!isMuted) audio.playSelect();
            setMode("MAZE");
          }}
          className={`px-6 pt-2 pb-3 text-sm font-black flex items-center gap-2 cursor-pointer ${
            mode === "MAZE" ? "mf-btn-gold" : "mf-btn-blue opacity-80"
          }`}
        >
          <GitBranch className="w-4 h-4" />
          <span>論理ゲート迷路</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!isMuted) audio.playSelect();
            setMode("BIT");
          }}
          className={`px-6 pt-2 pb-3 text-sm font-black flex items-center gap-2 cursor-pointer ${
            mode === "BIT" ? "mf-btn-gold" : "mf-btn-blue opacity-80"
          }`}
        >
          <Cpu className="w-4 h-4" />
          <span>8-bit ビット演算パズル</span>
        </button>
      </div>

      {/* ==================== MODE A: LOGIC GATE MAZE ==================== */}
      {mode === "MAZE" && (
        <div className="w-full bg-[#0d141b]/94 border-2 border-emerald-400/60 p-5 flex flex-col gap-3 shadow-2xl">
          {/* Stage Bar */}
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/15 pb-2.5">
            <div>
              <div className="text-lg font-black text-amber-200">{stage.title}</div>
              <div className="text-xs font-bold text-slate-300">{stage.subtitle}</div>
            </div>
            <div className="flex items-center gap-1.5">
              {LOGIC_MAZE_STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    loadMazeStage(idx);
                  }}
                  className={`px-2.5 py-1 text-xs font-black border cursor-pointer flex items-center gap-1 ${
                    idx === mazeIdx
                      ? "bg-amber-400 border-amber-100 text-slate-950"
                      : clearedMazes[st.id]
                      ? "bg-emerald-900/70 border-emerald-400 text-emerald-200"
                      : "bg-slate-900 border-slate-600 text-slate-300"
                  }`}
                >
                  {clearedMazes[st.id] && <CheckCircle2 className="w-3 h-3" />}
                  <span>S{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main Circuit Board (LEFT: Interactive SVG Maze | RIGHT: Truth Table Verification) */}
          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-8 bg-[#080d12] border border-emerald-500/35 p-4 relative flex items-center justify-between min-h-[280px]">
              {/* Live Glowing SVG Circuit Traces */}
              <svg viewBox="0 0 600 240" className="absolute inset-0 w-full h-full pointer-events-none">
                {/* Input -> G1 traces */}
                <path d="M 95 55 L 185 55 L 185 72 L 245 72" fill="none" stroke={wireColor(inputs[stage.g1Inputs[0]])} strokeWidth="4" />
                <path d={`M 95 ${stage.g1Inputs[1] === 0 ? 55 : stage.g1Inputs[1] === 1 ? 120 : 185} L 175 ${stage.g1Inputs[1] === 0 ? 55 : stage.g1Inputs[1] === 1 ? 120 : 185} L 175 90 L 245 90`} fill="none" stroke={wireColor(inputs[stage.g1Inputs[1]])} strokeWidth="4" />
                {/* Input -> G2 traces */}
                <path d={`M 95 ${stage.g2Inputs[0] === 0 ? 55 : stage.g2Inputs[0] === 1 ? 120 : 185} L 165 ${stage.g2Inputs[0] === 0 ? 55 : stage.g2Inputs[0] === 1 ? 120 : 185} L 165 152 L 245 152`} fill="none" stroke={wireColor(inputs[stage.g2Inputs[0]])} strokeWidth="4" />
                <path d={`M 95 ${stage.g2Inputs[1] === 0 ? 55 : stage.g2Inputs[1] === 1 ? 120 : 185} L 195 ${stage.g2Inputs[1] === 0 ? 55 : stage.g2Inputs[1] === 1 ? 120 : 185} L 195 170 L 245 170`} fill="none" stroke={wireColor(inputs[stage.g2Inputs[1]])} strokeWidth="4" />
                {/* G1 & G2 -> OUT traces */}
                <path d="M 340 80 L 395 80 L 395 110 L 435 110" fill="none" stroke={wireColor(liveSignals.g1Out)} strokeWidth="4" />
                <path d="M 340 160 L 395 160 L 395 130 L 435 130" fill="none" stroke={wireColor(liveSignals.g2Out)} strokeWidth="4" />
                {/* OUT -> EXIT */}
                <path d="M 520 120 L 565 120" fill="none" stroke={wireColor(liveSignals.outVal)} strokeWidth="5" />
              </svg>

              {/* Left Column: Toggleable 0/1 Input Switches */}
              <div className="relative z-10 flex flex-col justify-around h-full gap-4">
                {Array.from({ length: stage.numInputs }).map((_, i) => {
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
                      className={`w-20 py-2 border-2 font-mono text-sm font-black cursor-pointer transition-all ${
                        val === 1
                          ? "bg-emerald-600 border-emerald-200 text-white shadow-[0_0_12px_rgba(52,211,153,0.7)]"
                          : "bg-slate-900 border-slate-500 text-slate-400"
                      }`}
                    >
                      {lbl} = {val}
                    </button>
                  );
                })}
              </div>

              {/* Middle Column: G1 & G2 Gate Sockets */}
              <div className="relative z-10 flex flex-col justify-around h-full gap-8 ml-6">
                {(["G1", "G2"] as const).map((slot) => {
                  const fixed = !!stage.fixedGates?.[slot];
                  const outBit = slot === "G1" ? liveSignals.g1Out : liveSignals.g2Out;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => cycleGate(slot)}
                      className={`w-24 py-3 border-2 flex flex-col items-center gap-0.5 transition-all ${
                        fixed
                          ? "bg-slate-800 border-slate-500 text-slate-300 cursor-default"
                          : "bg-sky-950/90 hover:bg-sky-900 border-amber-300 text-amber-100 cursor-pointer shadow-lg"
                      }`}
                    >
                      <span className="text-[10px] font-bold opacity-75">{fixed ? `${slot} 固定` : `${slot} クリック変更`}</span>
                      <span className="font-mono text-base font-black">{gates[slot]}</span>
                      <span className={`text-[10px] font-mono ${outBit ? "text-emerald-300" : "text-slate-400"}`}>
                        出力: {outBit}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Final OUT Gate + Exit Lock Lamp */}
              <div className="relative z-10 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => cycleGate("OUT")}
                  className="w-24 py-3 border-2 bg-sky-950/90 hover:bg-sky-900 border-amber-300 text-amber-100 cursor-pointer flex flex-col items-center gap-0.5 shadow-lg"
                >
                  <span className="text-[10px] font-bold opacity-75">最終ゲート</span>
                  <span className="font-mono text-base font-black">{gates.OUT}</span>
                  <span className={`text-[10px] font-mono ${liveSignals.outVal ? "text-emerald-300" : "text-slate-400"}`}>
                    出力: {liveSignals.outVal}
                  </span>
                </button>
                <div
                  className={`w-14 h-14 rounded-full border-2 flex items-center justify-center font-mono text-lg font-black ${
                    liveSignals.outVal === 1
                      ? "bg-emerald-500 border-emerald-100 text-slate-950 shadow-[0_0_20px_rgba(52,211,153,0.9)]"
                      : "bg-slate-900 border-slate-600 text-slate-500"
                  }`}
                >
                  {liveSignals.outVal}
                </div>
              </div>
            </div>

            {/* Right: Live Truth Table Checker */}
            <div className="col-span-4 bg-black/55 border border-white/15 p-3 flex flex-col justify-between gap-2">
              <div>
                <div className="text-xs font-black text-sky-300 mb-1.5">
                  目標: {stage.targetDescription}
                </div>
                <div className="grid grid-cols-4 text-[11px] font-mono text-slate-400 border-b border-white/15 pb-1 text-center">
                  <span>入力</span>
                  <span>目標</span>
                  <span>現在</span>
                  <span>判定</span>
                </div>
                <div className="max-h-[168px] overflow-y-auto divide-y divide-white/10 text-xs font-mono">
                  {truthCheck.rows.map((r, i) => (
                    <div key={i} className="grid grid-cols-4 py-1 text-center items-center">
                      <span className="text-slate-200">{r.bits.join("")}</span>
                      <span className="text-amber-300 font-bold">{r.expected}</span>
                      <span className={r.actual ? "text-emerald-300 font-bold" : "text-slate-400"}>{r.actual}</span>
                      <span>
                        {r.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mx-auto" />
                        ) : (
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-400 mx-auto" />
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleVerifyMaze}
                className="mf-btn-gold w-full pt-2 pb-3 text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>通電テスト（報酬 +{stage.rewardGold}G）</span>
              </button>
            </div>
          </div>

          {mazeStatus && (
            <div className="text-center text-sm font-black text-amber-300 ps2-text-outline">{mazeStatus}</div>
          )}
        </div>
      )}

      {/* ==================== MODE B: 8-BIT BITWISE REGISTER PUZZLE ==================== */}
      {mode === "BIT" && (
        <div className="w-full max-w-[920px] bg-[#0d141b]/94 border-2 border-sky-400/65 p-5 flex flex-col gap-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-white/15 pb-2.5">
            <div>
              <div className="text-lg font-black text-amber-200">{bitStage.title}</div>
              <div className="text-xs font-bold text-slate-300">
                目標手数（パー）：{bitStage.par}手以内（現在 {bitSteps}手）— {bitStage.hint}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {BIT_STAGES.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    loadBitStage(idx);
                  }}
                  className={`px-2.5 py-1 text-xs font-black border cursor-pointer flex items-center gap-1 ${
                    idx === bitIdx
                      ? "bg-amber-400 border-amber-100 text-slate-950"
                      : clearedBits[st.id]
                      ? "bg-emerald-900/70 border-emerald-400 text-emerald-200"
                      : "bg-slate-900 border-slate-600 text-slate-300"
                  }`}
                >
                  {clearedBits[st.id] && <CheckCircle2 className="w-3 h-3" />}
                  <span>LV.{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 8-Bit LED Register Comparison */}
          <div className="space-y-3 bg-black/60 border border-white/15 p-4">
            {[
              { label: "目標レジスタ", val: bitStage.target, isTarget: true },
              { label: "現在レジスタ", val: regVal, isTarget: false },
            ].map((row) => {
              const bits = toBin8(row.val).split("");
              const targetBits = toBin8(bitStage.target).split("");
              return (
                <div key={row.label} className="flex items-center justify-between gap-3">
                  <span className="text-xs font-black text-amber-200 w-24 shrink-0">{row.label}</span>
                  <div className="flex items-center gap-1.5">
                    {bits.map((b, i) => {
                      const matches = !row.isTarget && b === targetBits[i];
                      return (
                        <div
                          key={i}
                          className={`w-10 h-11 flex items-center justify-center font-mono text-xl font-black border-2 ${
                            row.isTarget
                              ? b === "1"
                                ? "bg-amber-500/30 border-amber-300 text-amber-200"
                                : "bg-slate-900 border-slate-600 text-slate-400"
                              : matches
                              ? "bg-emerald-600/80 border-emerald-200 text-white"
                              : b === "1"
                              ? "bg-sky-600/60 border-sky-300 text-white"
                              : "bg-slate-900 border-rose-400/60 text-slate-300"
                          }`}
                        >
                          {b}
                        </div>
                      );
                    })}
                  </div>
                  <div className="w-28 text-right font-mono text-xs text-sky-200 shrink-0">
                    {toHex8(row.val)} ({row.val})
                  </div>
                </div>
              );
            })}
          </div>

          {/* Low-Level CPU Bitwise Instruction Buttons */}
          <div className="grid grid-cols-5 gap-2.5">
            {[
              { label: "SHL (<< 1)", fn: (v: number) => v << 1 },
              { label: "SHR (>> 1)", fn: (v: number) => v >> 1 },
              { label: "ROL (左回転)", fn: (v: number) => ((v << 1) | (v >> 7)) & 0xff },
              { label: "NOT (~)", fn: (v: number) => ~v },
              { label: "INC (+1)", fn: (v: number) => v + 1 },
              { label: "DEC (-1)", fn: (v: number) => v - 1 },
              { label: "XOR 0x0F", fn: (v: number) => v ^ 0x0f },
              { label: "XOR 0xAA", fn: (v: number) => v ^ 0xaa },
              { label: "AND 0xF0", fn: (v: number) => v & 0xf0 },
              { label: "OR 0x01", fn: (v: number) => v | 0x01 },
            ].map((op) => (
              <button
                key={op.label}
                type="button"
                onClick={() => applyBitOp(op.fn)}
                className="py-2.5 px-2 bg-slate-900 hover:bg-sky-900/70 border-2 border-sky-400/50 hover:border-amber-300 font-mono text-xs font-black text-sky-100 cursor-pointer transition-all"
              >
                {op.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="text-sm font-black text-amber-300 ps2-text-outline">
              {bitBanner || `クリア報酬：+${bitStage.rewardGold}G（パー達成で1.5倍！）`}
            </div>
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                loadBitStage(bitIdx);
              }}
              className="mf-btn-blue px-4 pt-1.5 pb-2.5 text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> リセット
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
