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
import { audio } from "../utils/audio";

interface CasinoHighLowProps {
  gold: number;
  isMuted: boolean;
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

function drawWeightedSlotSymbol(): number {
  const total = SLOT_SYMBOLS.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (let i = 0; i < SLOT_SYMBOLS.length; i++) {
    r -= SLOT_SYMBOLS[i].weight;
    if (r <= 0) return i;
  }
  return SLOT_SYMBOLS.length - 1;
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
  onGoldChange,
}) => {
  const [activeGame, setActiveGame] = useState<CasinoGame>("HALL");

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

  // ================= 2. LUCKY SLOT STATE =================
  const [slotBet, setSlotBet] = useState<number>(() => (gold >= 50 ? 50 : 20));
  const [reels, setReels] = useState<[number, number, number]>([0, 1, 2]);
  const [reelSpinning, setReelSpinning] = useState<[boolean, boolean, boolean]>([false, false, false]);
  const [slotMessage, setSlotMessage] = useState<string>("賭け金を選んでレバーを引こう！");
  const [slotWinFlash, setSlotWinFlash] = useState<boolean>(false);
  const slotTimersRef = useRef<number[]>([]);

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
    if (!isMuted) audio.playSelect();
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
          if (!isMuted) audio.playCoin();
          if (nextS >= 3) {
            confetti({ particleCount: 45, spread: 65, origin: { y: 0.62 }, colors: ["#fde047", "#34d399", "#38bdf8"] });
          }
          setStatusBanner(`${nextS}連勝！ 配当 ×${getMultiplierForStreak(nextS).toFixed(1)}`);
          setHlPhase("WIN_CHOICE");
        } else {
          if (!isMuted) audio.playError();
          setStatusBanner(betAmount > 0 ? `残念！ ${betAmount.toLocaleString()}G を失った…` : "残念！ ここで連勝ストップ");
          setHlPhase("BUST");
        }
      }
    };
    revealRafRef.current = requestAnimationFrame(step);
  };

  const handleDoubleUp = () => {
    if (!isMuted) audio.playSelect();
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
    if (!isMuted) audio.playFanfare();
    confetti({ particleCount: 75, spread: 75, origin: { y: 0.58 }, colors: ["#fde047", "#f59e0b", "#34d399"] });
    onGoldChange(payout, `ギルドカジノ「スター ハイ＆ロー」で${streak}連勝！ +${payout.toLocaleString()}G を獲得！`);
    setStatusBanner(`精算完了！ +${payout.toLocaleString()}G を獲得！`);
    setStreak(0);
    setHlPhase("BET");
  };

  // ================= LUCKY SLOT HANDLERS =================
  const isSlotBusy = reelSpinning[0] || reelSpinning[1] || reelSpinning[2];

  const handleSpinSlot = () => {
    if (isSlotBusy) return;
    if (slotBet > gold) {
      if (!isMuted) audio.playError();
      setSlotMessage("ゴールドが足りません！");
      return;
    }
    clearSlotTimers();
    if (!isMuted) audio.playConfirm();
    onGoldChange(-slotBet);
    setSlotWinFlash(false);
    setSlotMessage("回転中…！");
    setReelSpinning([true, true, true]);

    const finalReels: [number, number, number] = [
      drawWeightedSlotSymbol(),
      drawWeightedSlotSymbol(),
      drawWeightedSlotSymbol(),
    ];

    // Fast visual cycling while reels are spinning
    const spinInterval = window.setInterval(() => {
      setReels((prev) => [
        Math.floor(Math.random() * SLOT_SYMBOLS.length),
        Math.floor(Math.random() * SLOT_SYMBOLS.length),
        Math.floor(Math.random() * SLOT_SYMBOLS.length),
      ].map((v, idx) => (idx === 0 ? v : prev[idx])) as [number, number, number]);
    }, 75);

    // Properly cycle only still-spinning reels
    window.clearInterval(spinInterval);
    let stopped = [false, false, false];
    const ticker = window.setInterval(() => {
      setReels((prev) => [
        stopped[0] ? finalReels[0] : (prev[0] + 1) % SLOT_SYMBOLS.length,
        stopped[1] ? finalReels[1] : (prev[1] + 2) % SLOT_SYMBOLS.length,
        stopped[2] ? finalReels[2] : (prev[2] + 3) % SLOT_SYMBOLS.length,
      ]);
    }, 70);

    const t1 = window.setTimeout(() => {
      stopped[0] = true;
      setReelSpinning([false, true, true]);
      setReels((prev) => [finalReels[0], prev[1], prev[2]]);
      if (!isMuted) audio.playSelect();
    }, 550);

    const t2 = window.setTimeout(() => {
      stopped[1] = true;
      setReelSpinning([false, false, true]);
      setReels((prev) => [finalReels[0], finalReels[1], prev[2]]);
      if (!isMuted) audio.playSelect();
    }, 980);

    const t3 = window.setTimeout(() => {
      stopped[2] = true;
      window.clearInterval(ticker);
      setReelSpinning([false, false, false]);
      setReels(finalReels);

      const [r0, r1, r2] = finalReels;
      if (r0 === r1 && r1 === r2) {
        const sym = SLOT_SYMBOLS[r0];
        const win = slotBet * sym.mult3;
        setSlotWinFlash(true);
        if (!isMuted) audio.playFanfare();
        confetti({
          particleCount: sym.id === "star7" ? 110 : 70,
          spread: 80,
          origin: { y: 0.55 },
          colors: ["#fde047", sym.color, "#ffffff"],
        });
        onGoldChange(win, `ギルドカジノ「ラッキースロット」で${sym.label}3揃い！ +${win.toLocaleString()}G 獲得！`);
        setSlotMessage(`大当たり！ ${sym.label}3揃い（×${sym.mult3}） +${win.toLocaleString()}G！`);
      } else if (r0 === r1 || r1 === r2 || r0 === r2) {
        const win = Math.round(slotBet * 1.5);
        setSlotWinFlash(true);
        if (!isMuted) audio.playCoin();
        onGoldChange(win);
        setSlotMessage(`2揃いボーナス（×1.5） +${win.toLocaleString()}G！`);
      } else {
        if (!isMuted) audio.playError();
        setSlotMessage("ハズレ… もう一回挑戦しよう！");
      }
    }, 1450);

    slotTimersRef.current = [ticker as unknown as number, t1, t2, t3];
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
      if (!isMuted) audio.playCoin();
    } else {
      if (!isMuted) audio.playError();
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
          backgroundImage: activeGame === "HIGHLOW" ? "url('/casino-parlor.jpg')" : "url('/casino-hall.jpg')",
        }}
      />
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${
          activeGame === "HALL"
            ? "bg-gradient-to-b from-black/30 via-transparent to-black/35"
            : "bg-gradient-to-b from-black/62 via-black/35 to-black/75"
        }`}
      />

      {/* Top Header Strip */}
      <div className="relative z-10 pt-4 px-8 flex items-center justify-end gap-3">
        {activeGame !== "HALL" && (
          <button
            type="button"
            onClick={() => {
              if (isSlotBusy) return;
              if (!isMuted) audio.playSelect();
              setStatusBanner("");
              setActiveGame("HALL");
            }}
            className="mf-btn-blue px-4 pt-1.5 pb-2.5 text-xs font-black cursor-pointer"
          >
            ゲーム選択へ戻る
          </button>
        )}
        <div className="bg-black/75 border border-amber-300/45 px-4 py-1.5 flex items-center gap-2 text-sm font-black text-amber-200">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>最高連勝 {bestStreak}回</span>
        </div>
        <div className="bg-black/75 border border-amber-300/45 px-4 py-1.5 flex items-center gap-2 text-sm font-black text-yellow-300 font-mono">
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

      {/* ==================== 2. LUCKY SLOT ==================== */}
      {activeGame === "SLOT" && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 pb-6 gap-4 max-w-[920px] w-full mx-auto">
          <div className="text-center">
            <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider">
              ラッキースロット
            </h2>
            <p className="text-xs md:text-sm font-bold text-amber-100/85 ps2-text-outline mt-0.5">
              3つ揃いで最大 ×25倍！ 2つ揃いでも ×1.5倍ボーナス！
            </p>
          </div>

          {/* Payout Legend Strip */}
          <div className="flex items-center justify-center gap-3 flex-wrap bg-black/70 border border-amber-400/40 px-4 py-2 text-xs font-black text-amber-100">
            {SLOT_SYMBOLS.map((s) => (
              <span key={s.id} className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: s.color }} />
                <span>{s.label}</span>
                <span className="text-amber-300 font-mono">×{s.mult3}</span>
              </span>
            ))}
          </div>

          {/* 3-Reel Wooden & Brass Slot Machine Frame */}
          <div
            className={`w-full max-w-[640px] bg-gradient-to-b from-[#3d2614] via-[#27180c] to-[#1a0f08] border-4 p-6 shadow-[0_20px_44px_rgba(0,0,0,0.85)] transition-all ${
              slotWinFlash ? "border-yellow-300 shadow-[0_0_36px_rgba(253,224,71,0.55)]" : "border-[#b7894a]"
            }`}
          >
            <div className="grid grid-cols-3 gap-4">
              {reels.map((symIdx, rIdx) => {
                const sym = SLOT_SYMBOLS[symIdx] || SLOT_SYMBOLS[0];
                const spinning = reelSpinning[rIdx];
                return (
                  <div
                    key={rIdx}
                    className={`h-[176px] border-2 border-amber-300/60 bg-gradient-to-b ${sym.bg} flex flex-col items-center justify-center gap-2 relative overflow-hidden`}
                  >
                    <div className={spinning ? "animate-bounce scale-95 opacity-80" : "transition-transform duration-150 scale-105"}>
                      {renderSlotIcon(sym.id, sym.color)}
                    </div>
                    <span className="text-xs font-black text-white ps2-text-outline">
                      {spinning ? "・・・" : sym.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Result Message */}
            <div className="mt-4 text-center text-base md:text-lg font-black text-amber-300 ps2-text-outline min-h-[28px]">
              {slotMessage}
            </div>

            {/* Bet Selector + Spin Button */}
            <div className="mt-3 flex flex-col items-center gap-3">
              <div className="flex items-center justify-center gap-2">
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
                      className={`px-4 py-1.5 text-sm font-black border-2 transition-all ${
                        disabled
                          ? "bg-slate-900/60 border-slate-700 text-slate-500 cursor-not-allowed"
                          : active
                          ? "bg-amber-400 border-amber-100 text-slate-950 cursor-pointer"
                          : "bg-black/60 border-amber-400/45 text-amber-100 hover:border-amber-300 cursor-pointer"
                      }`}
                    >
                      {amt} G
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isSlotBusy || slotBet > gold}
                onClick={handleSpinSlot}
                className={`mf-btn-gold px-12 pt-2.5 pb-3.5 text-base font-black tracking-widest ${
                  isSlotBusy || slotBet > gold ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                {isSlotBusy ? "回転中…" : `スピン！（${slotBet}G）`}
              </button>
            </div>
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
