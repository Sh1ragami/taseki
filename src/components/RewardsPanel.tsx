import React, { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { Check, Lock, Search } from "lucide-react";
import { ACHIEVEMENTS, ITEM_LABELS, getUnlockedTitles } from "../utils/rewards";
import type { AchievementContext, AchievementDef } from "../utils/rewards";
import { audio } from "../utils/audio";
import { MonsterRenderer } from "./MonsterRenderer";

interface RewardsPanelProps {
  context: AchievementContext;
  claimedIds: string[];
  equippedTitle: string;
  githubLogin?: string;
  transparentBg?: boolean;
  isMuted: boolean;
  onClaimAchievement: (ach: AchievementDef) => void;
  onEquipTitle: (title: string) => void;
  onClose: () => void;
}

interface GitHubProfileData {
  login: string;
  name: string;
  avatarUrl: string;
  bio: string;
  publicRepos: number;
  followers: number;
  following: number;
  totalStars: number;
  topRepos: Array<{ name: string; language: string; stars: number }>;
  langCounts: Record<string, number>;
  isFallback?: boolean;
}

const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#eab308",
  Python: "#22c55e",
  Rust: "#ea580c",
  Go: "#06b6d4",
  "C++": "#ec4899",
  C: "#64748b",
  Java: "#f97316",
  HTML: "#ef4444",
  CSS: "#8b5cf6",
  Commit: "#10b981",
  PR: "#3b82f6",
  Issue: "#f59e0b",
};

function buildFallbackProfile(username: string, context: AchievementContext): GitHubProfileData {
  const mainLang = context.monster?.language || "TypeScript";
  const repoName = context.monster?.repoName || "taseki";
  return {
    login: username,
    name: username,
    avatarUrl: "",
    bio: context.monster?.description || "GitHub開発で相棒モンスターを育成中！",
    publicRepos: 12,
    followers: 18,
    following: 15,
    totalStars: 42 + context.battleRecord.wins * 5,
    topRepos: [
      { name: repoName, language: mainLang, stars: 24 },
      { name: "portfolio-3d", language: "TypeScript", stars: 11 },
      { name: "algo-sandbox", language: "Python", stars: 7 },
    ],
    langCounts: {
      [mainLang]: 6,
      TypeScript: mainLang === "TypeScript" ? 6 : 4,
      Python: mainLang === "Python" ? 5 : 3,
      JavaScript: 2,
      HTML: 2,
      CSS: 1,
    },
    isFallback: true,
  };
}

export const RewardsPanel: React.FC<RewardsPanelProps> = ({
  context,
  claimedIds,
  equippedTitle,
  githubLogin,
  transparentBg = false,
  isMuted,
  onClaimAchievement,
  onEquipTitle,
  onClose: _onClose,
}) => {
  // 1: Guild Card Profile & Equipment, 2: Language Usage Graph, 3: Medals & Titles
  const [page, setPage] = useState<1 | 2 | 3>(1);

  const defaultLogin = useMemo(() => {
    if (githubLogin) return githubLogin;
    const owner = context.monster?.repoOwner;
    if (owner && owner !== "local" && owner !== "anonymous") return owner;
    return "Sh1ragami";
  }, [githubLogin, context.monster?.repoOwner]);

  const [githubInput, setGithubInput] = useState(defaultLogin);
  const [activeLogin, setActiveLogin] = useState(defaultLogin);
  const [ghProfile, setGhProfile] = useState<GitHubProfileData>(() =>
    buildFallbackProfile(defaultLogin, context)
  );
  const [loadingGh, setLoadingGh] = useState(false);

  const initialSelected = useMemo(() => {
    const firstClaimable = ACHIEVEMENTS.find(
      (a) => a.isUnlocked(context) && !claimedIds.includes(a.id)
    );
    return (firstClaimable || ACHIEVEMENTS[0]).id;
  }, []);
  const [selectedId, setSelectedId] = useState<string>(initialSelected);

  // Fetch GitHub User & Repos for Guild Card
  useEffect(() => {
    let cancelled = false;
    const fetchGitHub = async () => {
      setLoadingGh(true);
      try {
        const [uRes, rRes] = await Promise.all([
          fetch(`https://api.github.com/users/${encodeURIComponent(activeLogin)}`),
          fetch(
            `https://api.github.com/users/${encodeURIComponent(
              activeLogin
            )}/repos?per_page=30&sort=updated`
          ),
        ]);
        if (!uRes.ok) throw new Error("GitHub user fetch failed");
        const u = await uRes.json();
        const repos: any[] = rRes.ok ? await rRes.json() : [];

        const langCounts: Record<string, number> = {};
        let totalStars = 0;
        repos.forEach((r) => {
          totalStars += Number(r.stargazers_count || 0);
          if (r.language) {
            langCounts[r.language] = (langCounts[r.language] || 0) + 1;
          }
        });

        const topRepos = [...repos]
          .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
          .slice(0, 3)
          .map((r) => ({
            name: String(r.name || "repo"),
            language: String(r.language || "Code"),
            stars: Number(r.stargazers_count || 0),
          }));

        if (!cancelled) {
          setGhProfile({
            login: u.login || activeLogin,
            name: u.name || u.login || activeLogin,
            avatarUrl: u.avatar_url || "",
            bio: u.bio || "よろしくお願いします。GitHub開発で相棒を育成中！",
            publicRepos: Number(u.public_repos || repos.length || 0),
            followers: Number(u.followers || 0),
            following: Number(u.following || 0),
            totalStars,
            topRepos,
            langCounts:
              Object.keys(langCounts).length > 0
                ? langCounts
                : { [context.monster?.language || "TypeScript"]: 1 },
            isFallback: false,
          });
        }
      } catch {
        if (!cancelled) {
          setGhProfile(buildFallbackProfile(activeLogin, context));
        }
      } finally {
        if (!cancelled) setLoadingGh(false);
      }
    };
    fetchGitHub();
    return () => {
      cancelled = true;
    };
  }, [activeLogin]);

  // Keyboard L / R or ArrowLeft / ArrowRight page flip
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "r") {
        if (!isMuted) audio.playSelect();
        setPage((p) => (p === 3 ? 1 : ((p + 1) as 1 | 2 | 3)));
      } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "l") {
        if (!isMuted) audio.playSelect();
        setPage((p) => (p === 1 ? 3 : ((p - 1) as 1 | 2 | 3)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMuted]);

  const unlockedTitles = getUnlockedTitles(context, claimedIds);
  const completedCount = ACHIEVEMENTS.filter(
    (a) => claimedIds.includes(a.id) || a.isUnlocked(context)
  ).length;
  const claimableCount = ACHIEVEMENTS.filter(
    (a) => a.isUnlocked(context) && !claimedIds.includes(a.id)
  ).length;

  const selectedAch =
    ACHIEVEMENTS.find((a) => a.id === selectedId) || ACHIEVEMENTS[0];
  const selectedUnlocked = selectedAch.isUnlocked(context);
  const selectedClaimed = claimedIds.includes(selectedAch.id);
  const selectedPct = Math.round(selectedAch.progressRatio(context) * 100);

  const totalDevActions =
    context.usedCommitCount + context.usedPullCount + context.usedIssueCount;
  const hunterRank = Math.max(
    1,
    Math.min(
      999,
      1 +
        Math.floor(ghProfile.publicRepos / 2) +
        Math.floor(ghProfile.totalStars / 8) +
        context.battleRecord.wins * 2 +
        totalDevActions
    )
  );
  const unityPoints =
    ghProfile.totalStars * 2 +
    ghProfile.followers * 3 +
    totalDevActions * 5 +
    context.battleRecord.wins * 10;

  const topLang =
    Object.entries(ghProfile.langCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    context.monster?.language ||
    "TypeScript";

  const graphEntries = useMemo(() => {
    const langs = Object.entries(ghProfile.langCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([label, count]) => ({
        label,
        count,
        color: LANG_COLORS[label] || "#b45309",
      }));
    const actions = [
      { label: "Commit", count: Math.max(1, context.usedCommitCount), color: LANG_COLORS.Commit },
      { label: "PR", count: Math.max(0, context.usedPullCount), color: LANG_COLORS.PR },
      { label: "Issue", count: Math.max(0, context.usedIssueCount), color: LANG_COLORS.Issue },
    ];
    return [...langs, ...actions];
  }, [ghProfile.langCounts, context.usedCommitCount, context.usedPullCount, context.usedIssueCount]);

  const maxGraphVal = Math.max(5, ...graphEntries.map((g) => g.count));

  const handleClaim = (ach: AchievementDef) => {
    if (!isMuted) audio.playFanfare();
    confetti({ particleCount: 65, spread: 70, origin: { y: 0.72 } });
    onClaimAchievement(ach);
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = githubInput.trim().replace(/^@/, "");
    if (!cleaned) return;
    if (!isMuted) audio.playConfirm();
    setActiveLogin(cleaned);
  };

  const cleanPartnerRepo = context.monster
    ? (context.monster.repoName.split("/").filter(Boolean).pop() || context.monster.repoName)
    : "";
  const cleanPartnerName = context.monster
    ? (context.monster.name.split("/").filter(Boolean).pop() || context.monster.name)
    : "";

  const equipSlots = [
    { slot: "相棒", value: context.monster ? `${cleanPartnerRepo} (${cleanPartnerName})` : "未召喚" },
    { slot: "主力1", value: ghProfile.topRepos[0] ? `${ghProfile.topRepos[0].name} (${ghProfile.topRepos[0].stars} Stars)` : "---" },
    { slot: "主力2", value: ghProfile.topRepos[1] ? `${ghProfile.topRepos[1].name} (${ghProfile.topRepos[1].stars} Stars)` : "---" },
    { slot: "主力3", value: ghProfile.topRepos[2] ? `${ghProfile.topRepos[2].name} (${ghProfile.topRepos[2].stars} Stars)` : "---" },
    { slot: "言語", value: `得意言語：${topLang}` },
    { slot: "称号", value: equippedTitle },
  ];

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center p-4 md:p-6 pointer-events-auto animate-[fadeIn_0.2s_ease-out] overflow-hidden bg-cover bg-center select-none"
      style={transparentBg ? undefined : { backgroundImage: "url('/trophy-hall.jpg')" }}
    >
      <div className={`absolute inset-0 pointer-events-none ${transparentBg ? "bg-black/45" : "bg-black/62"}`} />

      {/* Rich Illuminated Leather-Bound Guild Card Spread (100% Scroll-Free) */}
      <div
        className="relative z-10 w-[1080px] h-[630px] shadow-[0_28px_64px_rgba(0,0,0,0.92)] px-[5.8%] py-[5.0%] flex flex-col gap-2.5 overflow-hidden"
        style={{
          background: "url('/ui/breeder-notebook-spread.jpg') center / 100% 100% no-repeat",
        }}
      >
        {/* Subtle Gold-Leaf Inner Filigree Border & Crimson Wax Seal Ornament */}
        <div className="pointer-events-none absolute inset-[3.8%] border border-[#c99b49]/45" />
        <div className="pointer-events-none absolute inset-[4.3%] border border-[#9e7432]/25" />

        {/* TOP HEADER STRIP (Rich Carved Gold-Bronze Title Crest | BR Rank | Completion | [L] 1/3 [R]) */}
        <div className="relative z-10 flex items-center justify-between gap-2 pb-2 border-b-2 border-[#8c622c]/75 shrink-0">
          {/* Left: Sculpted Guild Title Crest & Rank */}
          <div className="flex items-center gap-2">
            <div className="bg-gradient-to-b from-[#543419] to-[#2e1a0b] border-2 border-[#d4a44c] px-3.5 py-1 text-sm font-black text-[#fde68a] tracking-wider shadow-md">
              {equippedTitle}
            </div>
            <div className="bg-gradient-to-b from-[#4a2e16] to-[#281709] border-2 border-[#b7894a] px-3 py-1 text-sm font-black text-white tracking-wider shadow-md">
              <span className="text-[#facc15] mr-1.5">BR</span>
              {hunterRank}
            </div>
            <div className="bg-[#f4e6c6]/90 border border-[#9a7038]/70 px-2.5 py-1 text-xs font-black text-[#4f3314] tracking-wider">
              ギルドカード — {page === 1 ? "プロフィール" : page === 2 ? "言語・開発記録" : "勲章・称号"}
            </div>
            <div className="bg-[#2c1a0c]/85 border border-[#c99b49]/60 px-2.5 py-1 text-[11px] font-black text-amber-200">
              勲章 {completedCount}/{ACHIEVEMENTS.length}
            </div>
          </div>

          {/* Right: Classic [L] 1/3 [R] Switcher + Close */}
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#3b2513] border border-[#8e6734] px-1.5 py-0.5 gap-1.5 text-white text-xs font-black">
              <button
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setPage((p) => (p === 1 ? 3 : ((p - 1) as 1 | 2 | 3)));
                }}
                className="px-1.5 py-0.5 bg-[#5a3b1f] hover:bg-[#8a5d2e] border border-[#a8824c] cursor-pointer"
                title="前のページ (L)"
              >
                ◀ L
              </button>
              <span className="px-1.5 text-sm tracking-widest text-[#f7e2b3]">
                {page}/3
              </span>
              <button
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setPage((p) => (p === 3 ? 1 : ((p + 1) as 1 | 2 | 3)));
                }}
                className="px-1.5 py-0.5 bg-[#5a3b1f] hover:bg-[#8a5d2e] border border-[#a8824c] cursor-pointer relative"
                title="次のページ (R)"
              >
                R ▶
                {claimableCount > 0 && page !== 3 && (
                  <span className="absolute -top-2 -right-2 bg-amber-400 text-[#2b1a0a] text-[10px] px-1 leading-tight font-black border border-[#3b2513]">
                    {claimableCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================
            プロフィール・装備
           ============================================================ */}
        {page === 1 && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 overflow-y-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
              {/* LEFT COL: GitHub Name + Quest/Dev Record Table + Unity */}
              <div className="md:col-span-4 flex flex-col gap-2.5">
                <div className="bg-[#3b2513] border border-[#8e6734] px-3 py-1.5 flex items-center justify-between">
                  <span className="text-base font-black text-[#f8df9c] truncate">
                    @{ghProfile.login}
                  </span>
                  {loadingGh && (
                    <span className="text-[10px] text-amber-200/80 font-bold">読込中...</span>
                  )}
                </div>

                {/* MH-style Aligned Record Ledger */}
                <div className="bg-[#362313]/92 border border-[#7c582b] p-3 text-xs md:text-sm font-bold text-[#f7ecd2] space-y-1.5 flex-1">
                  {[
                    { k: "公開リポジトリ", v: `${ghProfile.publicRepos} 件` },
                    { k: "獲得スター計", v: `${ghProfile.totalStars} 個` },
                    { k: "フォロワー", v: `${ghProfile.followers} 人` },
                    { k: "コミット特訓", v: `${context.usedCommitCount} 回` },
                    { k: "PR特訓", v: `${context.usedPullCount} 回` },
                    { k: "Issue特訓", v: `${context.usedIssueCount} 回` },
                    { k: "公式戦勝利", v: `${context.battleRecord.wins} 勝` },
                  ].map((row) => (
                    <div
                      key={row.k}
                      className="flex justify-between items-center border-b border-[#8e6734]/35 pb-0.5 last:border-b-0"
                    >
                      <span className="text-[#d9be88]">{row.k}</span>
                      <span className="font-black text-white tabular-nums">{row.v}</span>
                    </div>
                  ))}
                </div>

                {/* Unity / Contribution Bar */}
                <div className="bg-[#362313]/92 border border-[#7c582b] px-3 py-2 flex items-center justify-between text-sm font-black text-[#f7ecd2]">
                  <span className="text-[#d9be88]">友好度</span>
                  <span className="text-amber-300 text-base">× {unityPoints}</span>
                </div>
              </div>

              {/* MIDDLE COL: MH Equipment Slots (Repos & Languages) */}
              <div className="md:col-span-5 flex flex-col gap-1.5 justify-between min-w-0">
                {equipSlots.map((eq) => (
                  <div key={eq.slot} className="flex items-stretch gap-1.5 min-w-0">
                    <div className="w-14 shrink-0 bg-[#56381c] border border-[#8e6734] flex items-center justify-center text-xs font-black text-[#f6dfa6]">
                      {eq.slot}
                    </div>
                    <div className="flex-1 min-w-0 bg-[#362313]/92 border border-[#7c582b] px-3 py-2 text-xs md:text-sm font-bold text-white flex items-center overflow-hidden">
                      <span className="truncate">{eq.value}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* RIGHT COL: Hunter Avatar + 3D Partner Monster Portrait */}
              <div className="md:col-span-3 p-2 flex flex-col items-center justify-between bg-[#2b1c0e] border-2 border-[#8e6734] relative overflow-hidden min-h-[240px]">
                <div className="w-full flex items-center gap-2 bg-black/45 px-2 py-1.5 border border-[#8e6734]/60 z-10">
                  {ghProfile.avatarUrl ? (
                    <img
                      src={ghProfile.avatarUrl}
                      alt={ghProfile.login}
                      className="w-8 h-8 rounded-sm border border-amber-300/70 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-sm bg-[#56381c] border border-amber-300/60 flex items-center justify-center text-xs font-black text-amber-200 shrink-0">
                      {ghProfile.login.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 text-left">
                    <div className="text-xs font-black text-amber-200 truncate">
                      {ghProfile.name}
                    </div>
                    <div className="text-[10px] text-amber-100/75 truncate">
                      {context.monster ? `${cleanPartnerName} (${context.monster.grade}級)` : "相棒未召喚"}
                    </div>
                  </div>
                </div>

                {context.monster ? (
                  <div className="w-[170px] h-[170px] shrink-0 flex items-center justify-center my-auto">
                    <MonsterRenderer
                      monster={context.monster}
                      animationState="idle"
                      size={170}
                      customRotationY={0.35}
                    />
                  </div>
                ) : (
                  <div className="my-auto text-xs font-bold text-amber-200/70">
                    モンスター未召喚
                  </div>
                )}

                <div className="w-full text-center text-[11px] font-black text-amber-300 bg-black/45 py-1 border-t border-[#8e6734]/60">
                  RP {context.battleRecord.rankPoints} ・ 勲章 {completedCount}/{ACHIEVEMENTS.length}
                </div>
              </div>
            </div>

            {/* BOTTOM COMMENT & GITHUB ID LOOKUP BAR */}
            <div className="flex flex-col sm:flex-row gap-2 items-stretch">
              <div className="flex-1 bg-[#362313]/92 border border-[#7c582b] px-3.5 py-2 text-xs md:text-sm font-bold text-[#f7ecd2] flex items-center">
                「{ghProfile.bio}」
              </div>

              <form onSubmit={handleLookupSubmit} className="flex gap-1.5 shrink-0">
                <input
                  type="text"
                  value={githubInput}
                  onChange={(e) => setGithubInput(e.target.value)}
                  placeholder="GitHubユーザー名"
                  className="w-40 bg-[#fbf5e6] border-2 border-[#7b582c] px-2.5 py-1.5 text-xs font-bold text-[#2b1a0a] focus:outline-none focus:border-[#b06a14]"
                />
                <button
                  type="submit"
                  className="mf-btn-gold px-3 py-1.5 text-xs font-black cursor-pointer flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>読込</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================
            PAGE 2/3: LANGUAGE / DEV ACTION USAGE BAR GRAPH
           ============================================================ */}
        {page === 2 && (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch py-1 overflow-y-auto">
            {/* Left: Colorful Vertical Bar Chart */}
            <div className="md:col-span-8 bg-[#f4ead4]/85 border-2 border-[#7c582b] p-4 flex flex-col justify-between min-h-[260px]">
              <div className="flex items-center justify-between border-b border-[#8b693c]/50 pb-2 mb-3">
                <span className="text-sm md:text-base font-black text-[#2b1a0a]">
                  言語・開発アクション使用回数
                </span>
                <span className="text-xs font-bold text-[#6c4b23]">
                  @{ghProfile.login} のリポジトリ解析
                </span>
              </div>

              <div className="flex-1 flex items-end justify-between gap-2 pt-4 pb-1 px-2 border-b-2 border-[#4a3217]">
                {graphEntries.map((bar) => {
                  const hPct = Math.max(8, Math.round((bar.count / maxGraphVal) * 100));
                  return (
                    <div
                      key={bar.label}
                      className="flex-1 flex flex-col items-center justify-end h-44 gap-1"
                    >
                      <span className="text-[11px] font-black text-[#2b1a0a] tabular-nums">
                        {bar.count}
                      </span>
                      <div
                        className="w-full max-w-[34px] border border-[#3b2513]/70 transition-all duration-300"
                        style={{
                          height: `${hPct}%`,
                          backgroundColor: bar.color,
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between gap-2 px-2 pt-1.5">
                {graphEntries.map((bar) => (
                  <div
                    key={bar.label}
                    className="flex-1 text-center text-[10px] font-black text-[#3b2513] truncate"
                    title={bar.label}
                  >
                    {bar.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Rank & Battle Summary */}
            <div className="md:col-span-4 flex flex-col justify-between gap-2.5">
              <div className="bg-[#362313]/92 border border-[#7c582b] p-3.5 text-sm font-bold text-[#f7ecd2] space-y-2 flex-1">
                <div className="text-xs font-black text-amber-300 border-b border-[#8e6734]/50 pb-1">
                  ブリーダー実績サマリー
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">ブリーダーランク</span>
                  <span className="font-black text-white">BR {hunterRank}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">ブリーダーRP</span>
                  <span className="font-black text-amber-300">{context.battleRecord.rankPoints} pt</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">公式戦績</span>
                  <span className="font-black text-white">
                    {context.battleRecord.wins}勝 {context.battleRecord.losses}敗
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">連勝記録</span>
                  <span className="font-black text-white">{context.battleRecord.maxStreak} 連勝</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">開発特訓累計</span>
                  <span className="font-black text-white">{totalDevActions} 回</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#d9be88]">宣伝カード共有</span>
                  <span className="font-black text-white">{context.totalShares} 回</span>
                </div>
              </div>

              <div className="bg-[#362313]/92 border border-[#7c582b] p-3 space-y-1.5">
                <div className="text-xs font-black text-amber-300">装備中の称号</div>
                <div className="text-sm font-black text-white">{equippedTitle}</div>
                <div className="text-[11px] text-[#d9be88]">
                  解放済み称号：{unlockedTitles.length} 種（3ページ目で変更可）
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            PAGE 3/3: RICH VELVET MEDAL CASE (勲章) + TITLE EQUIP (ZERO SCROLL!)
           ============================================================ */}
        {page === 3 && (
          <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between gap-2.5 overflow-hidden">
            {/* Rich Burgundy-Velvet Inlaid 5x2 Medal Trophy Case */}
            <div
              className="border-2 border-[#c99b49] p-3 shadow-[inset_0_4px_20px_rgba(0,0,0,0.75)] shrink-0"
              style={{
                background:
                  "radial-gradient(circle at 50% 45%, #3a1a1a 0%, #241010 65%, #160a0a 100%)",
              }}
            >
              <div className="grid grid-cols-5 gap-2.5">
                {ACHIEVEMENTS.map((ach) => {
                  const unlocked = ach.isUnlocked(context);
                  const claimed = claimedIds.includes(ach.id);
                  const selected = selectedId === ach.id;
                  return (
                    <button
                      key={ach.id}
                      onClick={() => {
                        if (!isMuted) audio.playSelect();
                        setSelectedId(ach.id);
                      }}
                      className={`relative h-[106px] border-2 overflow-hidden flex flex-col items-center justify-center p-1.5 cursor-pointer transition-all ${
                        selected
                          ? "border-amber-300 ring-2 ring-amber-400/80 bg-[#3a2512] scale-[1.03] z-10 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
                          : unlocked
                          ? "border-[#b7894a] bg-[#1e130b] hover:border-amber-300 hover:bg-[#2c1c10]"
                          : "border-[#543c24]/70 bg-[#140b08]/85 opacity-65 hover:opacity-85"
                      }`}
                      title={ach.name}
                    >
                      <div className="w-[64px] h-[64px] border border-[#b7894a]/70 bg-[#0f0a06] overflow-hidden flex items-center justify-center shrink-0">
                        {unlocked ? (
                          <img
                            src={ach.badgeImage}
                            alt={ach.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Lock className="w-5 h-5 text-[#8c7355]" />
                        )}
                      </div>
                      <span className="mt-1 text-[10px] font-black text-amber-100/90 truncate max-w-full leading-tight">
                        {ach.name}
                      </span>

                      {unlocked && !claimed && (
                        <span className="absolute top-1 right-1 bg-amber-400 text-[#2b1a0a] text-[9px] font-black px-1 leading-tight shadow">
                          NEW
                        </span>
                      )}
                      {claimed && (
                        <span className="absolute top-1 right-1 bg-emerald-600 text-white w-4 h-4 flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Embossed Gold-Bordered Selected Medal Certificate Plaque */}
            <div className="bg-gradient-to-r from-[#f8efd9] via-[#f4e5c3] to-[#efe0b8] border-2 border-[#9a6f33] px-4 py-2.5 flex items-center justify-between gap-3 shadow-md shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 border-2 border-[#b7894a] bg-[#1c130a] shrink-0 overflow-hidden flex items-center justify-center shadow-inner">
                  {selectedUnlocked ? (
                    <img
                      src={selectedAch.badgeImage}
                      alt={selectedAch.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Lock className="w-5 h-5 text-[#8c7355]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-black text-[#2b1a0a] truncate">
                      {selectedAch.name}
                    </span>
                    <span className="text-xs font-black text-[#9a4208] bg-[#e9d3a3] px-2 py-0.5 border border-[#b7894a]/60 shrink-0">
                      {selectedAch.progressText(context)} ({selectedPct}%)
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#4a3217] mt-0.5 truncate">
                    {selectedAch.description}
                  </p>
                  <div className="text-[11px] font-black text-[#6c4b23] mt-0.5 truncate">
                    報酬：+{selectedAch.rewardGold}G
                    {selectedAch.rewardItem ? ` / ${ITEM_LABELS[selectedAch.rewardItem].replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu, "").trim()}` : ""}
                    {selectedAch.unlockTitle ? ` / 称号「${selectedAch.unlockTitle}」` : ""}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {selectedUnlocked && !selectedClaimed && (
                  <button
                    onClick={() => handleClaim(selectedAch)}
                    className="mf-btn-gold px-5 pt-1.5 pb-3 text-xs font-black cursor-pointer"
                  >
                    報酬受取
                  </button>
                )}
                {selectedClaimed &&
                  selectedAch.unlockTitle &&
                  equippedTitle !== selectedAch.unlockTitle && (
                    <button
                      onClick={() => {
                        if (!isMuted) audio.playConfirm();
                        onEquipTitle(selectedAch.unlockTitle!);
                      }}
                      className="mf-btn-blue px-4 pt-1.5 pb-3 text-xs font-black cursor-pointer"
                    >
                      称号を装備
                    </button>
                  )}
              </div>
            </div>

            {/* Compact Gilded Title Switcher Strip */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[#8b693c]/50 shrink-0">
              <span className="text-xs font-black text-[#4f3314] mr-1">称号切替：</span>
              {unlockedTitles.map((title) => {
                const isEquipped = equippedTitle === title;
                return (
                  <button
                    key={title}
                    onClick={() => {
                      if (!isMuted) audio.playConfirm();
                      onEquipTitle(title);
                    }}
                    className={`px-2.5 py-1 text-xs font-black cursor-pointer border transition-colors ${
                      isEquipped
                        ? "bg-gradient-to-b from-[#543419] to-[#2e1a0b] text-amber-300 border-[#d4a44c] shadow"
                        : "bg-[#ead8b2] text-[#3b2513] border-[#9a7038] hover:bg-[#dfc693]"
                    }`}
                  >
                    {isEquipped ? "★ " : ""}{title}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
