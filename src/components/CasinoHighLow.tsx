import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  Coins,
  Crown,
  ExternalLink,
  Gem,
  GitCommit,
  RotateCcw,
  Star,
  Swords,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  getMultiplierForStreak,
  pickInitialCasinoPair,
  pickNextCasinoRepo,
  type CasinoRepoEntry,
} from "../utils/casinoRepos";
import { pickQuizSet, type CodeQuizQuestion } from "../utils/codeQuizData";
import { renderMonsterModelThumbnail } from "./MonsterRenderer";
import { renderSlotSymbolIcons3D } from "../utils/equipment3d";
import { audio } from "../utils/audio";

interface CasinoHighLowProps {
  gold: number;
  isMuted: boolean;
  activeGame?: CasinoGame;
  onChangeGame?: (game: CasinoGame) => void;
  onGoldChange: (delta: number, logMessage?: string) => void;
  onClose: () => void;
}

type CasinoGame = "HALL" | "HIGHLOW" | "SLOT" | "QUIZ";
type HighLowPhase = "BET" | "PLAYING" | "REVEALING" | "WIN_CHOICE" | "BUST";
type QuizPhase = "BET" | "QUESTION" | "FEEDBACK" | "SUMMARY";

const HIGHLOW_BETS = [0, 50, 100, 300, 500];
const SLOT_BETS = [20, 50, 100, 300];
const QUIZ_BETS = [0, 50, 100, 200];
const BEST_STREAK_KEY = "repofarm_casino_best_streak_v1";

interface SlotSymbol {
  id: string;
  label: string;
  mult3: number;
  color: string;
  bg: string;
  weight: number;
}

const SLOT_SYMBOLS: SlotSymbol[] = [
  { id: "star7", label: "黄金スター", mult3: 25, color: "#fde047", bg: "from-amber-500/35 to-yellow-900/60", weight: 1 },
  { id: "crown", label: "王冠", mult3: 12, color: "#fbbf24", bg: "from-orange-500/30 to-amber-950/60", weight: 2 },
  { id: "gem", label: "宝石", mult3: 8, color: "#38bdf8", bg: "from-sky-500/30 to-blue-950/60", weight: 3 },
  { id: "sword", label: "コード剣", mult3: 6, color: "#f472b6", bg: "from-rose-500/30 to-rose-950/60", weight: 4 },
  { id: "commit", label: "コミット", mult3: 5, color: "#34d399", bg: "from-emerald-500/30 to-emerald-950/60", weight: 5 },
  { id: "coin", label: "コイン", mult3: 4, color: "#facc15", bg: "from-yellow-600/30 to-stone-900/60", weight: 6 },
];

const DEFAULT_SLOT_AI_CODE = `// 毎フレーム(50ms)呼ばれるブレーキ制御関数
// true を返すとそのリールにブレーキ発動！
// ※慣性とモーター熱(heat)で数コマ滑ってから止まります
// 引数: reelIdx(0..2), pos(0..6連続値), speed(コマ/秒),
//       locked(確定済み図柄配列), heat(0..1), elapsedMs
if (reelIdx === 0) {
  return elapsedMs > 800;
}
if (reelIdx === 1) {
  return elapsedMs > 1450;
}
return elapsedMs > 2100;`;

type SlotBrakeFn = (
  reelIdx: number,
  pos: number,
  speed: number,
  locked: number[],
  heat: number,
  elapsedMs: number
) => boolean;

function compileSlotAI(source: string): { fn: SlotBrakeFn | null; error: string | null } {
  try {
    const raw = new Function(
      "reelIdx",
      "pos",
      "speed",
      "locked",
      "heat",
      "elapsedMs",
      `"use strict";\n${source}`
    ) as SlotBrakeFn;
    // Dry-run check
    raw(0, 1.25, 11.5, [], 0.2, 500);
    return {
      fn: (reelIdx, pos, speed, locked, heat, elapsedMs) => {
        try {
          return Boolean(raw(reelIdx, pos, speed, [...locked], heat, elapsedMs));
        } catch {
          return false;
        }
      },
      error: null,
    };
  } catch (err: any) {
    return { fn: null, error: err?.message || "構文エラーがあります" };
  }
}

/** Box-Muller approximate Gaussian noise for irreducible mechanical brake jitter */
function gaussianNoise(stdDev: number): number {
  const u1 = Math.max(1e-6, Math.random());
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * stdDev;
}

function renderSlotIcon(id: string, color: string) {
  const cls = "w-14 h-14";
  if (id === "star7") return <Star className={cls} style={{ color, fill: color }} />;
  if (id === "crown") return <Crown className={cls} style={{ color }} />;
  if (id === "gem") return <Gem className={cls} style={{ color }} />;
  if (id === "sword") return <Swords className={cls} style={{ color }} />;
  if (id === "commit") return <GitCommit className={cls} style={{ color }} />;
  return <Coins className={cls} style={{ color }} />;
}

function loadBestStreak(): number {
  try {
    const raw = localStorage.getItem(BEST_STREAK_KEY);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export const CasinoHighLow: React.FC<CasinoHighLowProps> = ({
  gold,
  isMuted,
  activeGame: controlledGame,
  onChangeGame,
  onGoldChange,
}) => {
  const [localGame, setLocalGame] = useState<CasinoGame>("HALL");
  const activeGame = controlledGame ?? localGame;
  const setActiveGame = (g: CasinoGame) => {
    if (onChangeGame) onChangeGame(g);
    else setLocalGame(g);
  };

  // ================= 1. HIGH & LOW STATE =================
  const [hlPhase, setHlPhase] = useState<HighLowPhase>("BET");
  const [betAmount, setBetAmount] = useState<number>(() => (gold >= 100 ? 100 : gold >= 50 ? 50 : 0));
  const [leftRepo, setLeftRepo] = useState<CasinoRepoEntry>(() => pickInitialCasinoPair()[0]);
  const [rightRepo, setRightRepo] = useState<CasinoRepoEntry>(() => pickInitialCasinoPair()[1]);
  const [recentNames, setRecentNames] = useState<string[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(() => loadBestStreak());
  const [revealedStars, setRevealedStars] = useState<number | null>(null);
  const [lastGuess, setLastGuess] = useState<"HIGH" | "LOW" | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>("");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const revealRafRef = useRef<number | null>(null);

  // ================= 2. LUCKY SLOT STATE (Physical Brake-Control + Hackable AI!) =================
  const [slotBet, setSlotBet] = useState<number>(() => (gold >= 50 ? 50 : 20));
  const [reels, setReels] = useState<[number, number, number]>([0, 1, 2]);
  const [reelSpinning, setReelSpinning] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [leverPulled, setLeverPulled] = useState<boolean>(false);
  const [slotMessage, setSlotMessage] = useState<string>("右のレバーを引いてスタート！");
  const [slotWinFlash, setSlotWinFlash] = useState<boolean>(false);
  const [isSlotHackOpen, setIsSlotHackOpen] = useState<boolean>(false);
  const [slotAiEnabled, setSlotAiEnabled] = useState<boolean>(false);
  const [slotCode, setSlotCode] = useState<string>(DEFAULT_SLOT_AI_CODE);
  const [slotCodeError, setSlotCodeError] = useState<string | null>(null);
  const [slotCodeToast, setSlotCodeToast] = useState<string>("");
  const [slotHeat, setSlotHeat] = useState<number>(0.12);
  const [lastBrakeSlip, setLastBrakeSlip] = useState<number | null>(null);
  const [slotIcons3D, setSlotIcons3D] = useState<Record<string, string>>({});

  useEffect(() => {
    if (activeGame === "SLOT" && Object.keys(slotIcons3D).length === 0) {
      setSlotIcons3D(renderSlotSymbolIcons3D());
    }
  }, [activeGame]);

  const slotTimersRef = useRef<number[]>([]);
  const slotPosRef = useRef<[number, number, number]>([0, 1, 2]);
  const slotSpeedRef = useRef<[number, number, number]>([12, 13, 14]);
  const slotTargetRef = useRef<[number, number, number]>([0, 1, 2]);
  const slotStoppedRef = useRef<[boolean, boolean, boolean]>([true, true, true]);
  const slotLockedRef = useRef<number[]>([]);
  const slotTickerRef = useRef<number | null>(null);
  const slotStakeRef = useRef<number>(50);
  const slotStartTsRef = useRef<number>(0);
  const slotAiFnRef = useRef<SlotBrakeFn>(compileSlotAI(DEFAULT_SLOT_AI_CODE).fn!);
  const slotAiEnabledRef = useRef<boolean>(false);
  const slotHeatRef = useRef<number>(0.12);

  useEffect(() => {
    slotAiEnabledRef.current = slotAiEnabled;
  }, [slotAiEnabled]);
  useEffect(() => {
    slotHeatRef.current = slotHeat;
  }, [slotHeat]);

  // ================= 3. CODE LANGUAGE QUIZ STATE =================
  const [quizPhase, setQuizPhase] = useState<QuizPhase>("BET");
  const [quizBet, setQuizBet] = useState<number>(() => (gold >= 50 ? 50 : 0));
  const [quizQuestions, setQuizQuestions] = useState<CodeQuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState<number>(0);
  const [quizScore, setQuizScore] = useState<number>(0);
  const [quizSelected, setQuizSelected] = useState<string | null>(null);
  const [quizPayout, setQuizPayout] = useState<number>(0);

  // Init High & Low pair
  useEffect(() => {
    const [a, b] = pickInitialCasinoPair();
    setLeftRepo(a);
    setRightRepo(b);
    setRecentNames([a.fullName, b.fullName]);
  }, []);

  // Load lightweight offscreen 3D thumbnails for High & Low cards
  useEffect(() => {
    if (activeGame !== "HIGHLOW") return;
    const paths = Array.from(new Set([leftRepo.modelPath, rightRepo.modelPath]));
    paths.forEach((p) => {
      if (!thumbs[p]) {
        renderMonsterModelThumbnail(p).then((url) => {
          if (url) setThumbs((prev) => ({ ...prev, [p]: url }));
        });
      }
    });
  }, [activeGame, leftRepo.modelPath, rightRepo.modelPath]);

  const clearSlotTimers = () => {
    slotTimersRef.current.forEach((id) => window.clearTimeout(id));
    slotTimersRef.current = [];
    if (slotTickerRef.current !== null) {
      window.clearInterval(slotTickerRef.current);
      slotTickerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (revealRafRef.current !== null) cancelAnimationFrame(revealRafRef.current);
      clearSlotTimers();
    };
  }, []);

  // ================= HIGH & LOW HANDLERS =================
  const currentMultiplier = getMultiplierForStreak(streak);
  const nextMultiplier = getMultiplierForStreak(streak + 1);
  const currentPayout = betAmount > 0 ? Math.round(betAmount * currentMultiplier) : streak * 30;
  const nextPayout = betAmount > 0 ? Math.round(betAmount * nextMultiplier) : (streak + 1) * 30;

  const handleStartHighLow = (overrideBet?: number) => {
    const stake = overrideBet !== undefined ? overrideBet : betAmount;
    if (stake > gold) {
      if (!isMuted) audio.playError();
      setStatusBanner("ゴールドが足りません！");
      return;
    }
    if (!isMuted) audio.playConfirm();
    if (stake > 0) onGoldChange(-stake);
    const [a, b] = pickInitialCasinoPair();
    setBetAmount(stake);
    setLeftRepo(a);
    setRightRepo(b);
    setRecentNames([a.fullName, b.fullName]);
    setStreak(0);
    setRevealedStars(null);
    setLastGuess(null);
    setStatusBanner("");
    setHlPhase("PLAYING");
  };

  const handleGuess = (guess: "HIGH" | "LOW") => {
    if (hlPhase !== "PLAYING") return;
    if (!isMuted) audio.playCasinoCardFlip();
    setLastGuess(guess);
    setHlPhase("REVEALING");

    const target = rightRepo.stars;
    const duration = 500;
    const startTs = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setRevealedStars(Math.round(target * eased));

      if (progress < 1) {
        revealRafRef.current = requestAnimationFrame(step);
      } else {
        setRevealedStars(target);
        const isCorrect =
          guess === "HIGH" ? rightRepo.stars >= leftRepo.stars : rightRepo.stars <= leftRepo.stars;
        if (isCorrect) {
          const nextS = streak + 1;
          setStreak(nextS);
          if (nextS > bestStreak) {
            setBestStreak(nextS);
            try {
              localStorage.setItem(BEST_STREAK_KEY, String(nextS));
            } catch {}
          }
          if (!isMuted) audio.playCasinoCoins();
          if (nextS >= 3) {
            confetti({ particleCount: 45, spread: 65, origin: { y: 0.62 }, colors: ["#fde047", "#34d399", "#38bdf8"] });
          }
          setStatusBanner(`${nextS}連勝！ 配当 ×${getMultiplierForStreak(nextS).toFixed(1)}`);
          setHlPhase("WIN_CHOICE");
        } else {
          if (!isMuted) audio.playCasinoLose();
          setStatusBanner(betAmount > 0 ? `残念！ ${betAmount.toLocaleString()}G を失った…` : "残念！ ここで連勝ストップ");
          setHlPhase("BUST");
        }
      }
    };
    revealRafRef.current = requestAnimationFrame(step);
  };

  const handleDoubleUp = () => {
    if (!isMuted) audio.playCasinoCardFlip();
    const nextRight = pickNextCasinoRepo(rightRepo, recentNames.slice(-10));
    setLeftRepo(rightRepo);
    setRightRepo(nextRight);
    setRecentNames((prev) => [...prev.slice(-12), nextRight.fullName]);
    setRevealedStars(null);
    setLastGuess(null);
    setStatusBanner("");
    setHlPhase("PLAYING");
  };

  const handleCashOut = () => {
    if (streak <= 0) return;
    const payout = currentPayout;
    if (!isMuted) audio.playCasinoJackpot();
    confetti({ particleCount: 75, spread: 75, origin: { y: 0.58 }, colors: ["#fde047", "#f59e0b", "#34d399"] });
    onGoldChange(payout, `ギルドカジノ「スター ハイ＆ロー」で${streak}連勝！ +${payout.toLocaleString()}G を獲得！`);
    setStatusBanner(`精算完了！ +${payout.toLocaleString()}G を獲得！`);
    setStreak(0);
    setHlPhase("BET");
  };

  // ================= LUCKY SLOT HANDLERS (Mechanical Lever + Manual STOP + Auto-Stop + Reach!) =================
  const isSlotBusy = reelSpinning[0] || reelSpinning[1] || reelSpinning[2];
  const isSlotReach = !reelSpinning[0] && !reelSpinning[1] && reelSpinning[2] && reels[0] === reels[1];

  const finalizeSlotResult = (finalReels: [number, number, number], stake: number) => {
    if (slotTickerRef.current !== null) {
      window.clearInterval(slotTickerRef.current);
      slotTickerRef.current = null;
    }
    const [r0, r1, r2] = finalReels;
    if (r0 === r1 && r1 === r2) {
      const sym = SLOT_SYMBOLS[r0];
      const win = stake * sym.mult3;
      setSlotWinFlash(true);
      if (!isMuted) audio.playCasinoJackpot();
      confetti({
        particleCount: sym.id === "star7" ? 120 : 75,
        spread: 85,
        origin: { y: 0.52 },
        colors: ["#fde047", sym.color, "#ffffff"],
      });
      onGoldChange(win, `ギルドカジノ「ラッキースロット」で${sym.label}3揃い！ +${win.toLocaleString()}G 獲得！`);
      setSlotMessage(`大当たり！ ${sym.label}3揃い（×${sym.mult3}） +${win.toLocaleString()}G！`);
    } else if (r0 === r1 || r1 === r2 || r0 === r2) {
      const win = Math.round(stake * 1.5);
      setSlotWinFlash(true);
      if (!isMuted) audio.playCasinoCoins();
      onGoldChange(win);
      setSlotMessage(`2揃いボーナス（×1.5） +${win.toLocaleString()}G！`);
    } else {
      if (!isMuted) audio.playCasinoLose();
      setSlotMessage("ハズレ… もう一度レバーを引こう！");
    }
  };

  const handleApplySlotCode = () => {
    const compiled = compileSlotAI(slotCode);
    if (compiled.error || !compiled.fn) {
      setSlotCodeError(compiled.error);
      if (!isMuted) audio.playError();
      return;
    }
    setSlotCodeError(null);
    slotAiFnRef.current = compiled.fn;
    setSlotAiEnabled(true);
    if (!isMuted) audio.playConfirm();
    setSlotCodeToast("制御プログラムを適用（AIブレーキ ON）");
    window.setTimeout(() => setSlotCodeToast(""), 1800);
  };

  const handleStopReel = (reelIdx: 0 | 1 | 2, _useManualSymbol = false) => {
    if (slotStoppedRef.current[reelIdx]) return;
    slotStoppedRef.current[reelIdx] = true;
    if (!isMuted) audio.playCasinoReelStop();

    // Real physical inertia + thermal brake-pad jitter -> impossible to cheese to 100%, yet predictive math boosts EV!
    const curPos = slotPosRef.current[reelIdx];
    const curSpeed = slotSpeedRef.current[reelIdx];
    const heat = slotHeatRef.current;
    const deterministicSlip = curSpeed * (0.21 + 0.05 * heat);
    const jitter = gaussianNoise(0.36 + 0.16 * heat);
    const totalSlip = Math.max(0.15, deterministicSlip + jitter);
    const landedSymbol = Math.floor((((curPos + totalSlip) % SLOT_SYMBOLS.length) + SLOT_SYMBOLS.length) % SLOT_SYMBOLS.length);

    setLastBrakeSlip(Number(totalSlip.toFixed(2)));
    slotTargetRef.current[reelIdx] = landedSymbol;
    slotPosRef.current[reelIdx] = landedSymbol;
    slotLockedRef.current = [...slotLockedRef.current, landedSymbol];

    setReels((prev) => {
      const next: [number, number, number] = [...prev] as [number, number, number];
      next[reelIdx] = landedSymbol;
      return next;
    });

    setReelSpinning((prev) => {
      const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
      next[reelIdx] = false;
      return next;
    });

    if (slotStoppedRef.current[0] && slotStoppedRef.current[1] && slotStoppedRef.current[2]) {
      clearSlotTimers();
      window.setTimeout(() => {
        finalizeSlotResult(slotTargetRef.current, slotStakeRef.current);
      }, 140);
    }
  };

  const handleSpinSlot = () => {
    if (isSlotBusy) return;
    if (slotBet > gold) {
      if (!isMuted) audio.playError();
      setSlotMessage("ゴールドが足りません！");
      return;
    }
    clearSlotTimers();
    setLeverPulled(true);
    window.setTimeout(() => setLeverPulled(false), 380);
    if (!isMuted) audio.playCasinoLever();

    onGoldChange(-slotBet);
    slotStakeRef.current = slotBet;
    setSlotWinFlash(false);

    // Thermal drift: rapid spins warm up the motor (slightly higher jitter), slowly cools down
    const nextHeat = Math.min(0.95, Math.max(0.08, slotHeatRef.current * 0.72 + 0.24));
    slotHeatRef.current = nextHeat;
    setSlotHeat(nextHeat);

    setSlotMessage(
      slotAiEnabledRef.current
        ? "AIブレーキ制御で稼働中…（手動STOPも可）"
        : "回転中！ STOPボタンで目押し or 自動停止"
    );

    // Continuous initial drum positions & slightly varied angular speeds per spin
    slotPosRef.current = [
      Math.random() * SLOT_SYMBOLS.length,
      Math.random() * SLOT_SYMBOLS.length,
      Math.random() * SLOT_SYMBOLS.length,
    ];
    slotSpeedRef.current = [
      10.8 + Math.random() * 2.6,
      11.6 + Math.random() * 2.8,
      12.4 + Math.random() * 3.0,
    ];
    slotStoppedRef.current = [false, false, false];
    slotLockedRef.current = [];
    slotStartTsRef.current = performance.now();
    setReelSpinning([true, true, true]);

    const dtSec = 0.05; // 50ms physics & AI control tick
    slotTickerRef.current = window.setInterval(() => {
      const elapsedMs = performance.now() - slotStartTsRef.current;

      // Advance continuous angular position & apply subtle nonlinear friction
      for (let i = 0; i < 3; i++) {
        if (!slotStoppedRef.current[i]) {
          slotSpeedRef.current[i] = Math.max(6.2, slotSpeedRef.current[i] * 0.996);
          slotPosRef.current[i] =
            (slotPosRef.current[i] + slotSpeedRef.current[i] * dtSec) % SLOT_SYMBOLS.length;
        }
      }

      // Update visible discrete symbols
      setReels([
        slotStoppedRef.current[0] ? slotTargetRef.current[0] : Math.floor(slotPosRef.current[0]),
        slotStoppedRef.current[1] ? slotTargetRef.current[1] : Math.floor(slotPosRef.current[1]),
        slotStoppedRef.current[2] ? slotTargetRef.current[2] : Math.floor(slotPosRef.current[2]),
      ]);

      // If user AI Brake Control is enabled, query user's shouldStop() for the next active reel in order (0 -> 1 -> 2)
      if (slotAiEnabledRef.current) {
        const nextReelIdx = !slotStoppedRef.current[0] ? 0 : !slotStoppedRef.current[1] ? 1 : !slotStoppedRef.current[2] ? 2 : -1;
        if (nextReelIdx !== -1 && elapsedMs >= 260) {
          const shouldBrake = slotAiFnRef.current(
            nextReelIdx,
            slotPosRef.current[nextReelIdx],
            slotSpeedRef.current[nextReelIdx],
            slotLockedRef.current,
            slotHeatRef.current,
            elapsedMs
          );
          if (shouldBrake) {
            handleStopReel(nextReelIdx as 0 | 1 | 2, true);
          }
        }
      }
    }, 50);

    // Failsafe auto-stops (longer when AI mode is active so AI has room to wait for optimal timing)
    const t1 = window.setTimeout(() => handleStopReel(0, false), slotAiEnabledRef.current ? 3200 : 1050);
    const t2 = window.setTimeout(() => handleStopReel(1, false), slotAiEnabledRef.current ? 4800 : 1700);
    const t3 = window.setTimeout(() => handleStopReel(2, false), slotAiEnabledRef.current ? 6400 : 2400);
    slotTimersRef.current = [t1, t2, t3];
  };

  // ================= CODE LANGUAGE QUIZ HANDLERS =================
  const handleStartQuiz = (overrideBet?: number) => {
    const stake = overrideBet !== undefined ? overrideBet : quizBet;
    if (stake > gold) {
      if (!isMuted) audio.playError();
      return;
    }
    if (!isMuted) audio.playConfirm();
    if (stake > 0) onGoldChange(-stake);
    setQuizBet(stake);
    setQuizQuestions(pickQuizSet(5));
    setQuizIndex(0);
    setQuizScore(0);
    setQuizSelected(null);
    setQuizPayout(0);
    setQuizPhase("QUESTION");
  };

  const handleAnswerQuiz = (choice: string) => {
    if (quizPhase !== "QUESTION") return;
    const q = quizQuestions[quizIndex];
    if (!q) return;
    setQuizSelected(choice);
    const correct = choice === q.language;
    if (correct) {
      setQuizScore((s) => s + 1);
      if (!isMuted) audio.playCasinoCoins();
    } else {
      if (!isMuted) audio.playCasinoLose();
    }
    setQuizPhase("FEEDBACK");
  };

  const handleNextQuiz = () => {
    if (quizIndex + 1 < quizQuestions.length) {
      if (!isMuted) audio.playSelect();
      setQuizIndex((i) => i + 1);
      setQuizSelected(null);
      setQuizPhase("QUESTION");
    } else {
      // Final payout calculation
      const mult = quizScore === 5 ? 3.0 : quizScore === 4 ? 1.8 : quizScore === 3 ? 1.2 : 0;
      const win = quizBet > 0 ? Math.round(quizBet * mult) : quizScore * 20;
      setQuizPayout(win);
      if (win > 0) {
        if (!isMuted) audio.playFanfare();
        if (quizScore >= 4) {
          confetti({ particleCount: 75, spread: 75, origin: { y: 0.58 }, colors: ["#38bdf8", "#fde047", "#34d399"] });
        }
        onGoldChange(win, `ギルドカジノ「このコード何語？」で${quizScore}/5問正解！ +${win.toLocaleString()}G 獲得！`);
      }
      setQuizPhase("SUMMARY");
    }
  };

  const renderRepoCard = (
    repo: CasinoRepoEntry,
    side: "LEFT" | "RIGHT",
    showStars: boolean,
    starDisplay: number | null
  ) => {
    const thumb = thumbs[repo.modelPath];
    return (
      <div
        className={`flex-1 bg-[#121c18]/92 border-2 p-5 flex flex-col justify-between gap-3 shadow-[0_14px_30px_rgba(0,0,0,0.7)] relative overflow-hidden ${
          side === "LEFT" ? "border-amber-400/75" : "border-emerald-300/75"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-2.5 py-0.5 text-xs font-black shrink-0 ${side === "LEFT" ? "bg-amber-400 text-slate-950" : "bg-emerald-400 text-slate-950"}`}>
              {side === "LEFT" ? "基準" : "挑戦"}
            </span>
            <span className="text-xs font-bold text-amber-200/90 bg-black/50 px-2 py-0.5 border border-white/15 shrink-0">
              {repo.language}
            </span>
          </div>
          <button
            type="button"
            onClick={() => window.open(repo.url, "_blank", "noopener,noreferrer")}
            className="text-xs font-bold text-slate-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer shrink-0"
            title="GitHubで開く"
          >
            <span>GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-lg bg-black/45 border border-amber-300/25 flex items-center justify-center shrink-0 overflow-hidden">
            {thumb ? (
              <img src={thumb} alt={repo.name} className="w-22 h-22 object-contain" />
            ) : (
              <Star className="w-8 h-8 text-amber-300/60" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-mono text-slate-400 truncate">{repo.owner} /</div>
            <div className="text-xl md:text-2xl font-black text-white ps2-text-outline truncate">{repo.name}</div>
            <p className="text-xs text-slate-200/85 mt-1 leading-relaxed line-clamp-2">{repo.summary}</p>
          </div>
        </div>

        <div className="bg-black/60 border border-amber-300/35 px-4 py-3 flex items-center justify-between">
          <span className="text-xs font-black text-amber-200/90 flex items-center gap-1.5">
            <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
            GitHub スター数
          </span>
          {showStars ? (
            <span className="font-mono text-2xl md:text-3xl font-black text-amber-300 ps2-text-outline">
              {(starDisplay ?? repo.stars).toLocaleString()}
            </span>
          ) : (
            <span className="font-mono text-2xl md:text-3xl font-black text-emerald-300 tracking-widest animate-pulse">
              ？？？
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between overflow-hidden select-none animate-[fadeIn_0.2s_ease-out]">
      {/* Bespoke 3D Guild Casino Background */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-300"
        style={{
          backgroundImage:
            activeGame === "HIGHLOW"
              ? "url('/casino-parlor.jpg')"
              : activeGame === "SLOT"
              ? "url('/casino-slot-cabinet.jpg')"
              : "url('/casino-hall.jpg')",
        }}
      />
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${
          activeGame === "HALL" || activeGame === "SLOT"
            ? "bg-gradient-to-b from-black/20 via-transparent to-black/25"
            : "bg-gradient-to-b from-black/62 via-black/35 to-black/75"
        }`}
      />

      {/* Top Header Strip (Top-left global button handles stepping back one level cleanly!) */}
      <div className="relative z-20 pt-4 px-8 flex items-center justify-end gap-3 pointer-events-none">
        <div className="bg-black/75 border border-amber-300/45 px-4 py-1.5 flex items-center gap-2 text-sm font-black text-amber-200 pointer-events-auto">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>最高連勝 {bestStreak}回</span>
        </div>
        <div className="bg-black/75 border border-amber-300/45 px-4 py-1.5 flex items-center gap-2 text-sm font-black text-yellow-300 font-mono pointer-events-auto">
          <Coins className="w-4 h-4 text-yellow-400" />
          <span>{gold.toLocaleString()} G</span>
        </div>
      </div>

      {/* ==================== 0. CASINO HALL LOBBY ==================== */}
      {activeGame === "HALL" && (
        <div className="relative z-10 flex-1 w-full">
          {[
            {
              id: "casino-slot",
              label: "ラッキースロット",
              x: 16,
              y: 33,
              pin: "/ui/lp-spot-pin-blue.png",
              btnClass: "mf-btn-blue",
              onClick: () => {
                if (!isMuted) audio.playConfirm();
                setSlotMessage("賭け金を選んでレバーを引こう！");
                setSlotWinFlash(false);
                setActiveGame("SLOT");
              },
            },
            {
              id: "casino-highlow",
              label: "スター ハイ＆ロー",
              x: 50,
              y: 54,
              pin: "/ui/lp-spot-pin.png",
              btnClass: "mf-btn-gold",
              onClick: () => {
                if (!isMuted) audio.playConfirm();
                setStatusBanner("");
                setHlPhase("BET");
                setActiveGame("HIGHLOW");
              },
            },
            {
              id: "casino-langquiz",
              label: "このコード何語？",
              x: 84,
              y: 45,
              pin: "/ui/lp-spot-pin-green.png",
              btnClass: "mf-btn-green",
              onClick: () => {
                if (!isMuted) audio.playConfirm();
                setQuizPhase("BET");
                setActiveGame("QUIZ");
              },
            },
          ].map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={spot.onClick}
              style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer flex flex-col items-center gap-0.5 group"
            >
              <div className={`${spot.btnClass} px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115`}>
                {spot.label}
              </div>
              <img
                src={spot.pin}
                alt=""
                className="w-6 h-6 object-contain scene-spot-pin transition-transform duration-150 group-hover:translate-y-0.5"
              />
            </button>
          ))}
        </div>
      )}

      {/* ==================== 1. STAR HIGH & LOW ==================== */}
      {activeGame === "HIGHLOW" && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 pb-6 gap-5 max-w-[1140px] w-full mx-auto">
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider">
              スター ハイ＆ロー
            </h2>
            <p className="text-xs md:text-sm font-bold text-amber-100/85 ps2-text-outline">
              右のリポジトリは左よりスター数が多い？少ない？ 連勝で配当アップ！
            </p>
          </div>

          {hlPhase !== "BET" && (
            <div className="w-full flex items-stretch gap-5 relative">
              {renderRepoCard(leftRepo, "LEFT", true, leftRepo.stars)}
              <div className="flex items-center justify-center shrink-0">
                <div className="w-14 h-14 rounded-full bg-gradient-to-b from-amber-400 to-amber-700 border-2 border-amber-100 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
                  <span className="text-lg font-black italic text-slate-950">VS</span>
                </div>
              </div>
              {renderRepoCard(rightRepo, "RIGHT", hlPhase === "REVEALING" || hlPhase === "WIN_CHOICE" || hlPhase === "BUST", revealedStars)}
            </div>
          )}

          <div className="w-full max-w-[780px] bg-black/75 border-2 border-amber-400/55 px-6 py-4 flex flex-col items-center gap-3 shadow-[0_14px_32px_rgba(0,0,0,0.8)]">
            {statusBanner && (
              <div className="text-base md:text-lg font-black text-amber-300 ps2-text-outline">{statusBanner}</div>
            )}

            {hlPhase === "BET" && (
              <>
                <div className="text-sm font-black text-white">賭け金（ベット額）を選んで勝負開始！</div>
                <div className="flex items-center justify-center gap-2.5 flex-wrap">
                  {HIGHLOW_BETS.map((amt) => {
                    const disabled = amt > gold;
                    const active = betAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          if (!isMuted) audio.playSelect();
                          setBetAmount(amt);
                        }}
                        className={`px-4 py-2 text-sm font-black border-2 transition-all ${
                          disabled
                            ? "bg-slate-900/60 border-slate-700 text-slate-500 cursor-not-allowed"
                            : active
                            ? "bg-amber-400 border-amber-100 text-slate-950 cursor-pointer"
                            : "bg-slate-900/85 border-amber-400/45 text-amber-100 hover:border-amber-300 cursor-pointer"
                        }`}
                      >
                        {amt === 0 ? "無料練習 (0G)" : `${amt} G`}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => handleStartHighLow(betAmount)}
                  className="mf-btn-gold px-10 pt-2.5 pb-3.5 text-base font-black tracking-wider cursor-pointer mt-1"
                >
                  ゲーム開始（{betAmount === 0 ? "無料" : `${betAmount}G ベット`}）
                </button>
              </>
            )}

            {hlPhase === "PLAYING" && (
              <>
                <div className="flex items-center gap-6 text-xs md:text-sm font-black text-amber-200">
                  <span>現在 {streak}連勝</span>
                  <span>正解で {nextPayout.toLocaleString()}G（×{nextMultiplier.toFixed(1)}）</span>
                </div>
                <div className="flex items-center justify-center gap-5 w-full">
                  <button
                    type="button"
                    onClick={() => handleGuess("HIGH")}
                    className="flex-1 max-w-[260px] bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 border-2 border-rose-200 py-3 px-6 text-lg font-black text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <ArrowUp className="w-5 h-5" />
                    <span>多い（ハイ）</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGuess("LOW")}
                    className="flex-1 max-w-[260px] bg-gradient-to-b from-sky-500 to-blue-700 hover:from-sky-400 hover:to-blue-600 border-2 border-sky-200 py-3 px-6 text-lg font-black text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <ArrowDown className="w-5 h-5" />
                    <span>少ない（ロー）</span>
                  </button>
                </div>
              </>
            )}

            {hlPhase === "REVEALING" && (
              <div className="py-3 text-base font-black text-amber-200 animate-pulse">
                {lastGuess === "HIGH" ? "「多い（ハイ）」" : "「少ない（ロー）」"} で判定中…
              </div>
            )}

            {hlPhase === "WIN_CHOICE" && (
              <div className="flex items-center justify-center gap-4 w-full flex-wrap">
                <button
                  type="button"
                  onClick={handleDoubleUp}
                  className="mf-btn-gold px-7 pt-2.5 pb-3.5 text-sm md:text-base font-black cursor-pointer"
                >
                  次の勝負へ（正解で {nextPayout.toLocaleString()}G）
                </button>
                <button
                  type="button"
                  onClick={handleCashOut}
                  className="mf-btn-green px-7 pt-2.5 pb-3.5 text-sm md:text-base font-black cursor-pointer"
                >
                  ここで精算（+{currentPayout.toLocaleString()}G 獲得）
                </button>
              </div>
            )}

            {hlPhase === "BUST" && (
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => {
                    const nextBet = betAmount <= gold ? betAmount : gold >= 50 ? 50 : 0;
                    handleStartHighLow(nextBet);
                  }}
                  className="mf-btn-gold px-7 pt-2.5 pb-3.5 text-sm md:text-base font-black flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一度勝負する</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    setStatusBanner("");
                    setHlPhase("BET");
                  }}
                  className="mf-btn-blue px-6 pt-2.5 pb-3.5 text-sm font-black cursor-pointer"
                >
                  賭け金を変える
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== 2. BESPOKE 3D CABINET LUCKY SLOT ==================== */}
      {activeGame === "SLOT" && (
        <div className="absolute inset-0 z-10 pointer-events-none select-none">
          {/* LEFT WALL: Compact Gold-Trimmed Payout Table */}
          <div className="absolute left-[3.5%] top-[24%] w-[21%] bg-black/78 border-2 border-[#b7894a]/80 p-3.5 shadow-2xl pointer-events-auto">
            <div className="text-xs font-black text-amber-300 tracking-wider border-b border-amber-300/30 pb-1.5 mb-2 text-center">
              配当表（3つ揃い）
            </div>
            <div className="space-y-1.5 text-xs font-black">
              {SLOT_SYMBOLS.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-amber-50">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                    <span>{s.label}</span>
                  </span>
                  <span className="font-mono text-amber-300">×{s.mult3}</span>
                </div>
              ))}
              <div className="pt-1.5 border-t border-white/15 flex items-center justify-between text-emerald-300">
                <span>2つ揃い</span>
                <span className="font-mono">×1.5</span>
              </div>
            </div>

            {/* Hackable Brake-Control Toggle Button */}
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                setIsSlotHackOpen((v) => !v);
              }}
              className={`mt-3 w-full py-1.5 px-2 text-xs font-black border-2 flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                slotAiEnabled
                  ? "bg-emerald-700/90 border-emerald-300 text-white"
                  : "bg-slate-900/90 border-sky-400/70 text-sky-200 hover:border-amber-300"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{isSlotHackOpen ? "制御パネルを閉じる" : slotAiEnabled ? "制御AI稼働中 (編集)" : "制御コードを改造"}</span>
            </button>
          </div>

          {/* RIGHT DRAWER: HACKABLE PHYSICAL BRAKE-CONTROL CONSOLE (When Open!) */}
          {isSlotHackOpen && (
            <div className="absolute right-[2%] top-[14%] bottom-[10%] w-[28%] bg-[#12161f]/95 border-2 border-sky-400/75 p-3.5 flex flex-col gap-2 shadow-2xl pointer-events-auto z-30">
              <div className="flex items-center justify-between border-b border-white/15 pb-1.5">
                <span className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                  <Code2 className="w-4 h-4" /> リールブレーキ制御AI
                </span>
                <button
                  type="button"
                  onClick={() => setSlotAiEnabled((v) => !v)}
                  className={`px-2 py-0.5 text-[11px] font-black border cursor-pointer ${
                    slotAiEnabled
                      ? "bg-emerald-600 border-emerald-300 text-white"
                      : "bg-slate-800 border-slate-500 text-slate-300"
                  }`}
                >
                  {slotAiEnabled ? "AI ON" : "AI OFF"}
                </button>
              </div>

              {/* Real-Time Telemetry Strip */}
              <div className="grid grid-cols-2 gap-1.5 bg-black/55 border border-white/10 p-2 text-[11px] font-mono">
                <div className="text-amber-200">
                  熱量 heat: <span className="font-black">{slotHeat.toFixed(2)}</span>
                </div>
                <div className="text-sky-200">
                  前回滑り: <span className="font-black">{lastBrakeSlip !== null ? `${lastBrakeSlip}コマ` : "--"}</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-300 leading-snug">
                慣性滑り＋熱揺らぎがあるため100%必勝はできませんが、<code className="text-sky-300">pos</code>・<code className="text-sky-300">speed</code>・<code className="text-sky-300">locked[0]</code>・<code className="text-sky-300">heat</code> から停止位置を予測すると期待値が大きく上がります。
              </div>

              <textarea
                value={slotCode}
                onChange={(e) => setSlotCode(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                    e.preventDefault();
                    handleApplySlotCode();
                  }
                }}
                spellCheck={false}
                className="flex-1 w-full bg-[#1a1d24] border border-slate-600/80 p-2 font-mono text-xs text-sky-100 leading-relaxed outline-none resize-none select-text"
              />

              {slotCodeError && (
                <div className="text-[11px] font-bold text-rose-400 leading-tight">{slotCodeError}</div>
              )}
              {slotCodeToast && (
                <div className="text-[11px] font-bold text-emerald-300">{slotCodeToast}</div>
              )}

              <button
                type="button"
                onClick={handleApplySlotCode}
                className="mf-btn-gold w-full pt-1.5 pb-2.5 text-xs font-black cursor-pointer"
              >
                制御コードを適用 (Ctrl+Enter)
              </button>
            </div>
          )}

          {/* CABINET TOP MARQUEE TITLE (Carved Gilded Lettering Centered Cleanly Inside Crimson Crest!) */}
          <div className="absolute left-1/2 -translate-x-1/2 top-[15.4%] w-[26%] text-center pointer-events-none">
            <div
              className={`text-lg md:text-xl font-black tracking-[0.16em] text-transparent bg-clip-text bg-gradient-to-b from-[#fff8d6] via-[#f7c959] to-[#b57214] transition-transform duration-150 ${
                slotWinFlash ? "scale-110 brightness-125" : ""
              }`}
              style={{
                filter: "drop-shadow(0 2px 2px rgba(24,8,4,0.95))",
              }}
            >
              {isSlotReach ? "リーチ！！" : "ラッキースロット"}
            </div>
          </div>

          {/* CABINET RECESSED 3-REEL CURVED DRUM BAY (Exact match to dark obsidian bay: x=36.3%..63.7%, y=33.3%..55.5%) */}
          <div
            className={`absolute left-[36.3%] top-[33.3%] w-[27.4%] h-[22.2%] overflow-hidden bg-[#0c0a08] border-2 transition-all ${
              slotWinFlash
                ? "border-yellow-300 shadow-[0_0_28px_rgba(253,224,71,0.85)]"
                : isSlotReach
                ? "border-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.75)]"
                : "border-[#8c642d]"
            }`}
          >
            {/* 3 Vertical Curved Drums (Top Peek / Center Payline / Bottom Peek) */}
            <div className="w-full h-full grid grid-cols-3 divide-x-2 divide-[#6b4d22]">
              {reels.map((symIdx, rIdx) => {
                const topSym = SLOT_SYMBOLS[(symIdx + SLOT_SYMBOLS.length - 1) % SLOT_SYMBOLS.length];
                const midSym = SLOT_SYMBOLS[symIdx] || SLOT_SYMBOLS[0];
                const botSym = SLOT_SYMBOLS[(symIdx + 1) % SLOT_SYMBOLS.length];
                const spinning = reelSpinning[rIdx];
                const isReachReel = isSlotReach && rIdx === 2;
                return (
                  <div
                    key={rIdx}
                    className={`relative h-full flex flex-col items-center justify-between py-1 bg-gradient-to-b from-[#17120d] via-[#2b2016] to-[#17120d] overflow-hidden ${
                      isReachReel ? "ring-2 ring-inset ring-yellow-300 animate-pulse" : ""
                    }`}
                  >
                    {/* Top Peek Symbol */}
                    <div className="opacity-35 scale-[0.46] -my-4 pointer-events-none">
                      {slotIcons3D[topSym.id] ? (
                        <img src={slotIcons3D[topSym.id]} alt="" className="w-16 h-16 object-contain" />
                      ) : (
                        renderSlotIcon(topSym.id, topSym.color)
                      )}
                    </div>
                    {/* Center Payline Active Symbol */}
                    <div
                      className={`flex flex-col items-center justify-center transition-transform duration-100 ${
                        spinning ? "translate-y-1 scale-90 opacity-85" : "scale-100"
                      }`}
                    >
                      {slotIcons3D[midSym.id] ? (
                        <img
                          src={slotIcons3D[midSym.id]}
                          alt={midSym.label}
                          className="w-[62px] h-[62px] object-contain"
                        />
                      ) : (
                        <div className="scale-90">{renderSlotIcon(midSym.id, midSym.color)}</div>
                      )}
                      <span className="text-[10px] font-black text-amber-100 ps2-text-outline -mt-1">
                        {spinning ? "・・・" : midSym.label}
                      </span>
                    </div>
                    {/* Bottom Peek Symbol */}
                    <div className="opacity-35 scale-[0.46] -my-4 pointer-events-none">
                      {slotIcons3D[botSym.id] ? (
                        <img src={slotIcons3D[botSym.id]} alt="" className="w-16 h-16 object-contain" />
                      ) : (
                        renderSlotIcon(botSym.id, botSym.color)
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Curved Drum Top & Bottom Shadow Vignette */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "linear-gradient(180deg, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.0) 28%, rgba(0,0,0,0.0) 72%, rgba(0,0,0,0.75) 100%)",
              }}
            />
            {/* Golden Center Payline Laser */}
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] bg-amber-300/65 pointer-events-none" />
          </div>

          {/* INTERACTIVE SHADED BRASS & RUBY-ORB MECHANICAL LEVER BOLTED FLUSH TO CABINET RIGHT SIDE */}
          <button
            type="button"
            disabled={isSlotBusy || slotBet > gold}
            onClick={handleSpinSlot}
            className={`absolute left-[68.4%] top-[24%] w-[108px] h-[220px] pointer-events-auto group ${
              isSlotBusy || slotBet > gold ? "cursor-not-allowed opacity-85" : "cursor-pointer"
            }`}
            title="レバーを引いてスピン！"
          >
            <svg viewBox="0 0 110 220" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="brassFlange" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#4a2c0c" />
                  <stop offset="35%" stopColor="#d9a13b" />
                  <stop offset="70%" stopColor="#f8df8c" />
                  <stop offset="100%" stopColor="#7a4c14" />
                </linearGradient>
                <linearGradient id="brassRod" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#7c4e12" />
                  <stop offset="35%" stopColor="#fff0b3" />
                  <stop offset="68%" stopColor="#d4962a" />
                  <stop offset="100%" stopColor="#5c360a" />
                </linearGradient>
                <radialGradient id="rubyOrb" cx="34%" cy="30%" r="68%">
                  <stop offset="0%" stopColor="#ffd1dc" />
                  <stop offset="28%" stopColor="#ef233c" />
                  <stop offset="72%" stopColor="#9b0c22" />
                  <stop offset="100%" stopColor="#3d040e" />
                </radialGradient>
              </defs>

              {/* Bolted Brass Socket Flange Flush Against Cabinet Wall */}
              <path
                d="M 2 142 L 26 142 Q 36 142 36 154 L 36 184 Q 36 196 26 196 L 2 196 Z"
                fill="url(#brassFlange)"
                stroke="#3a2008"
                strokeWidth="2.5"
              />
              <circle cx="11" cy="153" r="3" fill="#4a2b09" />
              <circle cx="11" cy="185" r="3" fill="#4a2b09" />
              <ellipse cx="35" cy="169" rx="8" ry="15" fill="#2b1706" stroke="#c89232" strokeWidth="2" />

              {/* Pivoting Curved Elbow Brass Arm + Faceted Ruby Handle */}
              <g
                style={{
                  transformOrigin: "35px 169px",
                  transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                  transform: leverPulled ? "scaleY(0.58) translateY(58px) rotate(14deg)" : "rotate(0deg)",
                }}
              >
                {/* Horizontal Elbow Out from Socket + Vertical Brass Shaft */}
                <path
                  d="M 32 169 L 62 169 Q 72 169 72 157 L 72 56"
                  fill="none"
                  stroke="#3b2108"
                  strokeWidth="15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 32 169 L 62 169 Q 72 169 72 157 L 72 56"
                  fill="none"
                  stroke="url(#brassRod)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Brass Collar Ring Below Orb */}
                <rect x="61" y="54" width="22" height="9" rx="3" fill="url(#brassFlange)" stroke="#3b2108" strokeWidth="1.5" />
                {/* Glossy Ruby Handle Sphere */}
                <circle
                  cx="72"
                  cy="36"
                  r="23"
                  fill="url(#rubyOrb)"
                  stroke="#f6cf6b"
                  strokeWidth="2.2"
                  className="group-hover:brightness-115 transition-all"
                />
                <ellipse cx="64" cy="27" rx="7" ry="4.5" transform="rotate(-28 64 27)" fill="#ffffff" opacity="0.55" />
              </g>
            </svg>
          </button>

          {/* CABINET CONTROL DECK (x=31%..69%, y=60.5%..72%): 3 Brass-Framed Arcade STOP Buttons + Bet Chips */}
          <div className="absolute left-[32%] top-[60.2%] w-[36%] flex flex-col items-center gap-2 pointer-events-auto">
            <div className="grid grid-cols-3 gap-4 w-[82%]">
              {([0, 1, 2] as const).map((rIdx) => {
                const canStop = reelSpinning[rIdx];
                return (
                  <button
                    key={rIdx}
                    type="button"
                    disabled={!canStop}
                    onClick={() => handleStopReel(rIdx, true)}
                    className={`py-1.5 text-xs font-black tracking-widest border-2 rounded-sm transition-all shadow-[0_3px_0_rgba(20,10,4,0.9)] ${
                      canStop
                        ? "bg-gradient-to-b from-rose-500 via-red-600 to-rose-900 hover:brightness-115 border-[#f3c969] text-amber-50 cursor-pointer active:translate-y-0.5"
                        : "bg-gradient-to-b from-[#3b2a1c] to-[#21160e] border-[#785930]/70 text-[#8a7052] cursor-default"
                    }`}
                  >
                    STOP
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-center gap-1.5 mt-1">
              {SLOT_BETS.map((amt) => {
                const disabled = isSlotBusy || amt > gold;
                const active = slotBet === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setSlotBet(amt);
                    }}
                    className={`px-3 py-1 text-xs font-black border-2 transition-all ${
                      disabled
                        ? "bg-stone-900/70 border-stone-700 text-stone-500 cursor-not-allowed"
                        : active
                        ? "bg-gradient-to-b from-amber-300 to-amber-500 border-amber-100 text-slate-950 cursor-pointer shadow"
                        : "bg-[#1a1109]/90 border-[#9c7233] text-amber-100 hover:border-amber-300 cursor-pointer"
                    }`}
                  >
                    {amt}G
                  </button>
                );
              })}
            </div>
          </div>

          {/* BOTTOM STATUS TEXT (Clean Warm Engraved Banner) */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[2.2%] bg-gradient-to-r from-transparent via-black/80 to-transparent px-10 py-1.5 text-sm font-black text-amber-200 ps2-text-outline whitespace-nowrap pointer-events-none">
            {slotMessage}
          </div>
        </div>
      )}

      {/* ==================== 3. WHAT LANGUAGE IS THIS? QUIZ ==================== */}
      {activeGame === "QUIZ" && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 pb-6 gap-4 max-w-[920px] w-full mx-auto">
          <div className="text-center">
            <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider flex items-center justify-center gap-2">
              <Code2 className="w-7 h-7 text-sky-300" />
              <span>このコード何語？（全5問）</span>
            </h2>
            <p className="text-xs md:text-sm font-bold text-amber-100/85 ps2-text-outline mt-0.5">
              3問正解で ×1.2倍、4問で ×1.8倍、全問正解で ×3.0倍！
            </p>
          </div>

          {quizPhase === "BET" && (
            <div className="w-full max-w-[640px] bg-black/78 border-2 border-sky-400/60 p-6 flex flex-col items-center gap-4 shadow-[0_18px_38px_rgba(0,0,0,0.85)]">
              <div className="text-sm font-black text-white">賭け金を選んでチャレンジ！</div>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                {QUIZ_BETS.map((amt) => {
                  const disabled = amt > gold;
                  const active = quizBet === amt;
                  return (
                    <button
                      key={amt}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (!isMuted) audio.playSelect();
                        setQuizBet(amt);
                      }}
                      className={`px-4 py-2 text-sm font-black border-2 transition-all ${
                        disabled
                          ? "bg-slate-900/60 border-slate-700 text-slate-500 cursor-not-allowed"
                          : active
                          ? "bg-amber-400 border-amber-100 text-slate-950 cursor-pointer"
                          : "bg-slate-900/85 border-sky-400/45 text-sky-100 hover:border-sky-300 cursor-pointer"
                      }`}
                    >
                      {amt === 0 ? "無料練習 (0G)" : `${amt} G`}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => handleStartQuiz(quizBet)}
                className="mf-btn-gold px-10 pt-2.5 pb-3.5 text-base font-black tracking-wider cursor-pointer"
              >
                クイズ開始（{quizBet === 0 ? "無料" : `${quizBet}G ベット`}）
              </button>
            </div>
          )}

          {(quizPhase === "QUESTION" || quizPhase === "FEEDBACK") && quizQuestions[quizIndex] && (() => {
            const q = quizQuestions[quizIndex];
            const isCorrect = quizSelected === q.language;
            return (
              <div className="w-full max-w-[780px] bg-[#0f1722]/94 border-2 border-sky-400/65 p-6 flex flex-col gap-4 shadow-[0_18px_38px_rgba(0,0,0,0.85)]">
                <div className="flex items-center justify-between text-xs font-black">
                  <span className="text-sky-300">第 {quizIndex + 1} 問 / 全 {quizQuestions.length} 問</span>
                  <span className="text-amber-300">現在の正解数：{quizScore}問</span>
                </div>

                {/* Code Snippet Box */}
                <pre className="bg-[#1e1e1e] border border-slate-600/70 p-4 text-sm md:text-base font-mono text-sky-100 overflow-x-auto leading-relaxed">
                  <code>{q.snippet}</code>
                </pre>

                {/* 4 Language Choices */}
                <div className="grid grid-cols-2 gap-3">
                  {q.choices.map((choice) => {
                    const isPicked = quizSelected === choice;
                    const isAnswer = choice === q.language;
                    let btnStyle = "bg-slate-900/90 border-sky-400/45 text-white hover:border-amber-300 hover:bg-slate-800";
                    if (quizPhase === "FEEDBACK") {
                      if (isAnswer) {
                        btnStyle = "bg-emerald-700/90 border-emerald-300 text-white";
                      } else if (isPicked) {
                        btnStyle = "bg-rose-800/90 border-rose-300 text-white";
                      } else {
                        btnStyle = "bg-slate-900/50 border-slate-700 text-slate-400";
                      }
                    }
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={quizPhase === "FEEDBACK"}
                        onClick={() => handleAnswerQuiz(choice)}
                        className={`py-3 px-4 border-2 text-base font-black transition-all flex items-center justify-center gap-2 ${btnStyle} ${
                          quizPhase === "QUESTION" ? "cursor-pointer" : "cursor-default"
                        }`}
                      >
                        {quizPhase === "FEEDBACK" && isAnswer && <CheckCircle2 className="w-5 h-5 text-emerald-200" />}
                        {quizPhase === "FEEDBACK" && isPicked && !isAnswer && <XCircle className="w-5 h-5 text-rose-200" />}
                        <span>{choice}</span>
                      </button>
                    );
                  })}
                </div>

                {quizPhase === "FEEDBACK" && (
                  <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/15">
                    <div className="text-xs md:text-sm font-bold text-amber-100">
                      <span className={isCorrect ? "text-emerald-300 font-black mr-2" : "text-rose-300 font-black mr-2"}>
                        {isCorrect ? "正解！" : `不正解… 正解は ${q.language}`}
                      </span>
                      {q.hint}
                    </div>
                    <button
                      type="button"
                      onClick={handleNextQuiz}
                      className="mf-btn-gold px-6 pt-2 pb-3 text-sm font-black shrink-0 cursor-pointer"
                    >
                      {quizIndex + 1 < quizQuestions.length ? "次の問題へ" : "結果を見る"}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

          {quizPhase === "SUMMARY" && (
            <div className="w-full max-w-[640px] bg-black/82 border-2 border-amber-400/70 p-6 flex flex-col items-center gap-4 text-center shadow-[0_18px_38px_rgba(0,0,0,0.85)]">
              <div className="text-3xl font-black text-amber-300 ps2-text-outline">
                {quizScore} / {quizQuestions.length} 問正解！
              </div>
              <div className="text-base font-black text-white">
                {quizPayout > 0
                  ? `報酬 +${quizPayout.toLocaleString()}G を獲得しました！`
                  : "惜しい！3問以上正解で配当ゲット！"}
              </div>
              <div className="flex items-center gap-4 mt-1">
                <button
                  type="button"
                  onClick={() => handleStartQuiz(quizBet <= gold ? quizBet : 0)}
                  className="mf-btn-gold px-7 pt-2.5 pb-3.5 text-sm md:text-base font-black flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一度挑戦</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    setQuizPhase("BET");
                  }}
                  className="mf-btn-blue px-6 pt-2.5 pb-3.5 text-sm font-black cursor-pointer"
                >
                  賭け金を変える
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
