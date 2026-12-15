import React, { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  ArrowDown,
  ArrowUp,
  Coins,
  ExternalLink,
  RotateCcw,
  Star,
  Trophy,
} from "lucide-react";
import {
  getMultiplierForStreak,
  pickInitialCasinoPair,
  pickNextCasinoRepo,
  type CasinoRepoEntry,
} from "../utils/casinoRepos";
import { renderMonsterModelThumbnail } from "./MonsterRenderer";
import { audio } from "../utils/audio";

interface CasinoHighLowProps {
  gold: number;
  isMuted: boolean;
  onGoldChange: (delta: number, logMessage?: string) => void;
  onClose: () => void;
}

type CasinoPhase = "HALL" | "BET" | "PLAYING" | "REVEALING" | "WIN_CHOICE" | "BUST";

const BET_OPTIONS = [0, 50, 100, 300, 500];
const BEST_STREAK_KEY = "repofarm_casino_best_streak_v1";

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
  const [phase, setPhase] = useState<CasinoPhase>("HALL");
  const [hallToast, setHallToast] = useState<string>("");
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

  // Ensure initial pair is always distinct
  useEffect(() => {
    const [a, b] = pickInitialCasinoPair();
    setLeftRepo(a);
    setRightRepo(b);
    setRecentNames([a.fullName, b.fullName]);
  }, []);

  // Load lightweight offscreen 3D monster thumbnails for the two visible cards (0 extra live WebGL loops!)
  useEffect(() => {
    const paths = Array.from(new Set([leftRepo.modelPath, rightRepo.modelPath]));
    paths.forEach((p) => {
      if (!thumbs[p]) {
        renderMonsterModelThumbnail(p).then((url) => {
          if (url) {
            setThumbs((prev) => ({ ...prev, [p]: url }));
          }
        });
      }
    });
  }, [leftRepo.modelPath, rightRepo.modelPath]);

  useEffect(() => {
    return () => {
      if (revealRafRef.current !== null) cancelAnimationFrame(revealRafRef.current);
    };
  }, []);

  const currentMultiplier = getMultiplierForStreak(streak);
  const nextMultiplier = getMultiplierForStreak(streak + 1);
  const currentPayout = betAmount > 0 ? Math.round(betAmount * currentMultiplier) : streak * 30;
  const nextPayout = betAmount > 0 ? Math.round(betAmount * nextMultiplier) : (streak + 1) * 30;

  const handleStartRound = (overrideBet?: number) => {
    const stake = overrideBet !== undefined ? overrideBet : betAmount;
    if (stake > gold) {
      if (!isMuted) audio.playError();
      setStatusBanner("ゴールドが足りません！");
      return;
    }
    if (!isMuted) audio.playConfirm();
    if (stake > 0) {
      onGoldChange(-stake);
    }
    const [a, b] = pickInitialCasinoPair();
    setBetAmount(stake);
    setLeftRepo(a);
    setRightRepo(b);
    setRecentNames([a.fullName, b.fullName]);
    setStreak(0);
    setRevealedStars(null);
    setLastGuess(null);
    setStatusBanner("");
    setPhase("PLAYING");
  };

  const handleGuess = (guess: "HIGH" | "LOW") => {
    if (phase !== "PLAYING") return;
    if (!isMuted) audio.playSelect();
    setLastGuess(guess);
    setPhase("REVEALING");

    const target = rightRepo.stars;
    const duration = 520;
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
            confetti({
              particleCount: 45,
              spread: 65,
              origin: { y: 0.62 },
              colors: ["#fde047", "#34d399", "#38bdf8"],
            });
          }
          setStatusBanner(`${nextS}連勝！ 配当 ×${getMultiplierForStreak(nextS).toFixed(1)}`);
          setPhase("WIN_CHOICE");
        } else {
          if (!isMuted) audio.playError();
          setStatusBanner(
            betAmount > 0
              ? `残念！ ${betAmount.toLocaleString()}G を失った…`
              : "残念！ ここで連勝ストップ"
          );
          setPhase("BUST");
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
    setPhase("PLAYING");
  };

  const handleCashOut = () => {
    if (streak <= 0) return;
    const payout = currentPayout;
    if (!isMuted) audio.playFanfare();
    confetti({
      particleCount: 75,
      spread: 75,
      origin: { y: 0.58 },
      colors: ["#fde047", "#f59e0b", "#34d399"],
    });
    onGoldChange(
      payout,
      `ギルドカジノ「スター・ハイ＆ロー」で${streak}連勝！ +${payout.toLocaleString()}G を獲得！`
    );
    setStatusBanner(`精算完了！ +${payout.toLocaleString()}G を獲得！`);
    setStreak(0);
    setPhase("BET");
  };

  const openGitHub = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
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
        {/* Top Row: Side Label + Language + GitHub Link */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`px-2.5 py-0.5 text-xs font-black shrink-0 ${
                side === "LEFT"
                  ? "bg-amber-400 text-slate-950"
                  : "bg-emerald-400 text-slate-950"
              }`}
            >
              {side === "LEFT" ? "基準" : "挑戦"}
            </span>
            <span className="text-xs font-bold text-amber-200/90 bg-black/50 px-2 py-0.5 border border-white/15 shrink-0">
              {repo.language}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openGitHub(repo.url)}
            className="text-xs font-bold text-slate-300 hover:text-amber-200 flex items-center gap-1 cursor-pointer shrink-0"
            title="GitHubで開く"
          >
            <span>GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Center: 3D Monster Portrait + Repo Name & Summary */}
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 rounded-lg bg-black/45 border border-amber-300/25 flex items-center justify-center shrink-0 overflow-hidden">
            {thumb ? (
              <img
                src={thumb}
                alt={repo.name}
                className="w-22 h-22 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]"
              />
            ) : (
              <Star className="w-8 h-8 text-amber-300/60" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-mono text-slate-400 truncate">{repo.owner} /</div>
            <div className="text-xl md:text-2xl font-black text-white ps2-text-outline truncate">
              {repo.name}
            </div>
            <p className="text-xs text-slate-200/85 mt-1 leading-relaxed line-clamp-2">
              {repo.summary}
            </p>
          </div>
        </div>

        {/* Bottom: Star Count Box */}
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
      {/* Bespoke 3D Guild Casino Background (3-Station Hall Lobby -> Close-up Felt Table!) */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-300"
        style={{
          backgroundImage: phase === "HALL" ? "url('/casino-hall.jpg')" : "url('/casino-parlor.jpg')",
        }}
      />
      <div
        className={`absolute inset-0 pointer-events-none transition-opacity duration-300 ${
          phase === "HALL"
            ? "bg-gradient-to-b from-black/30 via-transparent to-black/35"
            : "bg-gradient-to-b from-black/55 via-black/25 to-black/70"
        }`}
      />

      {/* Top Header Strip (Clear of Top-Left Global Back Button!) */}
      <div className="relative z-10 pt-4 px-8 flex items-center justify-end gap-3">
        {phase !== "HALL" && (
          <button
            type="button"
            onClick={() => {
              if (!isMuted) audio.playSelect();
              setStatusBanner("");
              setPhase("HALL");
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

      {/* PHASE 0: IN-WORLD CASINO HALL LOBBY (Select Game Directly Inside the 3D Room!) */}
      {phase === "HALL" ? (
        <div className="relative z-10 flex-1 w-full">
          {/* Spatial In-World Game Table Hotspots */}
          {[
            {
              id: "casino-highlow",
              label: "スター ハイ＆ロー",
              x: 50,
              y: 54,
              pin: "/ui/lp-spot-pin.png",
              btnClass: "mf-btn-gold",
              onClick: () => {
                if (!isMuted) audio.playConfirm();
                setHallToast("");
                setPhase("BET");
              },
            },
            {
              id: "casino-slot",
              label: "ラッキースロット（準備中）",
              x: 16,
              y: 33,
              pin: "/ui/lp-spot-pin-blue.png",
              btnClass: "mf-btn-blue opacity-90",
              onClick: () => {
                if (!isMuted) audio.playSelect();
                setHallToast("「ラッキースロット」は近日オープン予定です！");
              },
            },
            {
              id: "casino-langquiz",
              label: "このコード何語？（準備中）",
              x: 84,
              y: 45,
              pin: "/ui/lp-spot-pin-green.png",
              btnClass: "mf-btn-green opacity-90",
              onClick: () => {
                if (!isMuted) audio.playSelect();
                setHallToast("「このコード何語？」は近日オープン予定です！");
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
              <div
                className={`${spot.btnClass} px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115`}
              >
                {spot.label}
              </div>
              <img
                src={spot.pin}
                alt=""
                className="w-6 h-6 object-contain scene-spot-pin drop-shadow-[0_3px_5px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
              />
            </button>
          ))}

          {hallToast && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/80 border border-amber-300/60 px-6 py-2.5 text-sm font-black text-amber-200 ps2-text-outline animate-[fadeIn_0.15s_ease-out]">
              {hallToast}
            </div>
          )}
        </div>
      ) : (
      /* Main Felt Table Play Area */
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-8 pb-6 gap-5 max-w-[1140px] w-full mx-auto">
        {/* Title & Current Pot Strip */}
        <div className="flex flex-col items-center gap-1.5 text-center">
          <h2 className="text-2xl md:text-3xl font-black text-amber-100 ps2-text-outline tracking-wider">
            ギルドカジノ・スター ハイ＆ロー
          </h2>
          <p className="text-xs md:text-sm font-bold text-amber-100/85 ps2-text-outline">
            右のリポジトリは左よりスター数が多い？少ない？ 連勝で配当アップ！
          </p>
        </div>

        {/* Two Repository Cards Side-by-Side */}
        {phase !== "BET" && (
          <div className="w-full flex items-stretch gap-5 relative">
            {renderRepoCard(leftRepo, "LEFT", true, leftRepo.stars)}

            {/* Center VS Badge */}
            <div className="flex items-center justify-center shrink-0">
              <div className="w-14 h-14 rounded-full bg-gradient-to-b from-amber-400 to-amber-700 border-2 border-amber-100 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.8)]">
                <span className="text-lg font-black italic text-slate-950">VS</span>
              </div>
            </div>

            {renderRepoCard(
              rightRepo,
              "RIGHT",
              phase === "REVEALING" || phase === "WIN_CHOICE" || phase === "BUST",
              revealedStars
            )}
          </div>
        )}

        {/* Action Control Panel (Clean Phase-Specific Controls) */}
        <div className="w-full max-w-[780px] bg-black/72 border-2 border-amber-400/55 px-6 py-4 flex flex-col items-center gap-3 shadow-[0_14px_32px_rgba(0,0,0,0.8)]">
          {statusBanner && (
            <div className="text-base md:text-lg font-black text-amber-300 ps2-text-outline">
              {statusBanner}
            </div>
          )}

          {phase === "BET" && (
            <>
              <div className="text-sm font-black text-white">
                賭け金（ベット額）を選んで勝負開始！
              </div>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                {BET_OPTIONS.map((amt) => {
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
                onClick={() => handleStartRound(betAmount)}
                className="mf-btn-gold px-10 pt-2.5 pb-3.5 text-base font-black tracking-wider cursor-pointer mt-1"
              >
                ゲーム開始（{betAmount === 0 ? "無料" : `${betAmount}G ベット`}）
              </button>
            </>
          )}

          {phase === "PLAYING" && (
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

          {phase === "REVEALING" && (
            <div className="py-3 text-base font-black text-amber-200 animate-pulse">
              {lastGuess === "HIGH" ? "「多い（ハイ）」" : "「少ない（ロー）」"} で判定中…
            </div>
          )}

          {phase === "WIN_CHOICE" && (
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

          {phase === "BUST" && (
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => {
                  const nextBet = betAmount <= gold ? betAmount : gold >= 50 ? 50 : 0;
                  handleStartRound(nextBet);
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
                  setPhase("BET");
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
    </div>
  );
};
