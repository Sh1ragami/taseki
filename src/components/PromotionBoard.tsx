import React, { useMemo, useState } from "react";
import type { Monster } from "../utils/monster";
import { RIVAL_ROSTER, getTotalStats } from "../utils/battle";
import type { BattleRecord } from "../utils/battle";
import { audio } from "../utils/audio";

interface PromotionBoardProps {
  monster: Monster;
  battleRecord: BattleRecord;
  promoTagline: string;
  equippedTitle: string;
  totalShares: number;
  isMuted: boolean;
  onSaveTagline: (tagline: string) => void;
  onSharePromo: () => void;
  onClose: () => void;
}

export const PromotionBoard: React.FC<PromotionBoardProps> = ({
  monster,
  battleRecord,
  promoTagline,
  equippedTitle,
  totalShares,
  isMuted,
  onSaveTagline,
  onSharePromo,
  onClose,
}) => {
  const [draftTagline, setDraftTagline] = useState(
    promoTagline || monster.description || "GitHub開発で育てる相棒リポジトリ！"
  );
  const [copiedMsg, setCopiedMsg] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);

  const playerTotal = getTotalStats(monster);
  const playerRepoId =
    monster.repoOwner === "local"
      ? monster.repoName.split("/").pop() || monster.repoName
      : `${monster.repoOwner}/${monster.repoName}`;

  const leaderboard = useMemo(() => {
    const entries = RIVAL_ROSTER.map((r) => ({
      id: r.id,
      name: r.repoData.name.toUpperCase().slice(0, 10),
      language: r.repoData.language,
      rankPoints: r.rankPoints,
      wins: r.wins,
      losses: r.losses,
      popularity: Math.min(100, Math.round(50 + Math.log10(r.repoData.stargazers_count + 1) * 9)),
      tagline: r.tagline,
      repoUrl: r.repoUrl,
      isPlayer: false,
      title: r.cupLabel,
    }));

    entries.push({
      id: playerRepoId,
      name: monster.name,
      language: monster.language,
      rankPoints: battleRecord.rankPoints,
      wins: battleRecord.wins,
      losses: battleRecord.losses,
      popularity: monster.popularity,
      tagline: draftTagline,
      repoUrl:
        monster.repoOwner !== "local" && monster.repoOwner !== "anonymous"
          ? `https://github.com/${monster.repoOwner}/${monster.repoName}`
          : "https://github.com/Sh1ragami/taseki",
      isPlayer: true,
      title: equippedTitle,
    });

    return entries.sort((a, b) => b.rankPoints - a.rankPoints);
  }, [monster, battleRecord, draftTagline, playerRepoId, equippedTitle]);

  const playerRank = leaderboard.findIndex((e) => e.isPlayer) + 1;

  const handleSaveTaglineClick = () => {
    if (!isMuted) audio.playConfirm();
    onSaveTagline(draftTagline.trim() || "GitHub開発で育てる相棒リポジトリ！");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleCopyMarkdown = async () => {
    if (!isMuted) audio.playConfirm();
    const repoUrl =
      monster.repoOwner !== "local" && monster.repoOwner !== "anonymous"
        ? `https://github.com/${monster.repoOwner}/${monster.repoName}`
        : "https://github.com/Sh1ragami/taseki";
    const text = `**RepoFarm 番付 #${playerRank}位** | ${monster.name} (${monster.language} / ${monster.grade}級)\n「${draftTagline}」\n戦績: ${battleRecord.wins}勝${battleRecord.losses}敗 / ${battleRecord.rankPoints} RP / 総合力 ${playerTotal}\n${repoUrl}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be restricted in headless mode
    }
    onSharePromo();
    setCopiedMsg("SNS / README用テキストをコピーしました！");
    setTimeout(() => setCopiedMsg(""), 2000);
  };

  const handleDownloadCardPng = () => {
    if (!isMuted) audio.playFanfare();
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // PS2 Monster Rancher 2 Status-style deep slate/indigo backdrop + silver bevel border
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 630);
    bgGrad.addColorStop(0, "#242c5c");
    bgGrad.addColorStop(0.55, "#151a38");
    bgGrad.addColorStop(1, "#0b0e1e");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 630);

    // Sleek PS2 metallic silver double bevel frame
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 1152, 582);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 1132, 562);

    // Classic Monster Rancher emerald green beveled ribbon
    const greenGrad = ctx.createLinearGradient(56, 52, 56, 98);
    greenGrad.addColorStop(0, "#43a047");
    greenGrad.addColorStop(1, "#1b5e20");
    ctx.fillStyle = greenGrad;
    ctx.fillRect(56, 52, 540, 46);
    ctx.strokeStyle = "#a5d6a7";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 52, 540, 46);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px 'Zen Maru Gothic', sans-serif";
    ctx.fillText(`REPOFARM BREEDER LICENSE  •  #${playerRank}位`, 76, 83);

    // GRADE Seal (Image 2 bottom bar style)
    ctx.fillStyle = "#111630";
    ctx.fillRect(970, 52, 174, 52);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.strokeRect(970, 52, 174, 52);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 30px 'Zen Maru Gothic', sans-serif";
    ctx.fillText(`GRADE ${monster.grade}`, 992, 89);

    // Pixel sprite crest (matches TYPE box on Status Screen)
    ctx.fillStyle = "#090d16";
    ctx.fillRect(56, 126, 124, 124);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 126, 124, 124);
    const cell = 9;
    monster.pixelGrid.forEach((row, r) => {
      row.forEach((color, c) => {
        if (color !== "transparent") {
          ctx.fillStyle = color;
          ctx.fillRect(64 + c * cell, 134 + r * cell, cell, cell);
        }
      });
    });

    // Monster Name & Repo Metadata
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 58px 'Zen Maru Gothic', sans-serif";
    ctx.fillText(monster.name, 206, 184);

    ctx.fillStyle = "#fde047";
    ctx.font = "bold 26px 'Zen Maru Gothic', sans-serif";
    ctx.fillText(`${playerRepoId}  [${monster.language}]  ・  称号: ${equippedTitle}`, 206, 232);

    // Translucent dark tagline window (Image 1 dialogue box feel)
    ctx.fillStyle = "rgba(8, 12, 24, 0.78)";
    ctx.fillRect(56, 278, 1088, 96);
    ctx.strokeStyle = "rgba(226, 232, 240, 0.7)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 278, 1088, 96);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px 'Zen Maru Gothic', sans-serif";
    ctx.fillText(`「${draftTagline.slice(0, 40)}」`, 84, 336);

    // 4 Emerald-labeled Stat Cards (Image 2 style)
    const cards = [
      { label: "RANK POINTS", val: `${battleRecord.rankPoints} RP` },
      { label: "RECORD", val: `${battleRecord.wins}勝 ${battleRecord.losses}敗` },
      { label: "TOTAL POWER", val: `${playerTotal} (${monster.grade}級)` },
      { label: "POPULARITY", val: `${monster.popularity} / 100` },
    ];
    cards.forEach((c, idx) => {
      const x = 56 + idx * 278;
      ctx.fillStyle = "rgba(12, 16, 36, 0.85)";
      ctx.fillRect(x, 406, 254, 142);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, 406, 254, 142);
      ctx.fillStyle = "#2e7d32";
      ctx.fillRect(x + 12, 418, 165, 30);
      ctx.strokeStyle = "#81c784";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, 418, 165, 30);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 15px sans-serif";
      ctx.fillText(c.label, x + 22, 439);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px 'Zen Maru Gothic', sans-serif";
      ctx.fillText(c.val, x + 18, 510);
    });

    const link = document.createElement("a");
    link.download = `repofarm-promo-${monster.name.toLowerCase()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();

    onSharePromo();
    setCopiedMsg("宣伝カードPNGを出力しました！");
    setTimeout(() => setCopiedMsg(""), 2000);
  };

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center p-5 md:p-8 text-white pointer-events-auto animate-[fadeIn_0.25s_ease-out] overflow-hidden bg-cover bg-center select-none"
      style={{ backgroundImage: "url('/guild-board.jpg')" }}
    >
      <div className="absolute inset-0 bg-black/45 pointer-events-none" />

      {/* 3D Carved Guild Oak & Hammered Brass Ranking Board */}
      <div
        className="relative z-10 w-full max-w-4xl h-[620px] flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.92)]"
        style={{
          background: "url('/ui/ranking-board-frame.jpg') center / 100% 100% no-repeat",
        }}
      >
        {/* Top Carved Guild Brass Plaque Title */}
        <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[10.8%] flex items-center justify-center pointer-events-none z-20">
          <span className="text-lg md:text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
            今週ランキング
          </span>
        </div>

        {/* Inner Safe Area */}
        <div className="flex-1 min-h-0 mx-[6.8%] mt-[15.2%] mb-[8.8%] flex flex-col gap-3 px-3 overflow-hidden">
          {/* Player Standing Strip */}
          <div className="flex items-center justify-between gap-3 border-b border-amber-500/35 pb-2.5 shrink-0">
            <span className="text-sm font-black text-amber-100/85 ps2-text-outline">
              全国ブリーダー番付 ・ リポジトリ宣伝掲示板
            </span>
            <div className="text-base md:text-lg font-black text-amber-300 ps2-text-outline shrink-0">
              あなた：{playerRank}位 <span className="text-sm text-amber-100/80 ml-1">({battleRecord.rankPoints} pt)</span>
            </div>
          </div>

        {/* Classic Tabular Ranking Ledger (No SaaS Card Boxes / No Tag Soup) */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="divide-y divide-amber-500/20">
            {leaderboard.map((entry, idx) => {
              const rank = idx + 1;
              const rankColor =
                rank === 1
                  ? "text-amber-300"
                  : rank === 2
                  ? "text-slate-200"
                  : rank === 3
                  ? "text-amber-500"
                  : "text-amber-100/80";

              return (
                <a
                  key={`${entry.id}-${rank}`}
                  href={entry.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`grid grid-cols-12 items-center py-3 px-3 transition-colors ${
                    entry.isPlayer
                      ? "bg-amber-400/15 border-y border-amber-400/60"
                      : "hover:bg-amber-200/10"
                  }`}
                  title={`${entry.id} をGitHubで開く`}
                >
                  <div className={`col-span-2 sm:col-span-1 text-base md:text-lg font-black ps2-text-outline ${rankColor}`}>
                    {entry.isPlayer ? "▶" : ""}{rank}位
                  </div>

                  <div className="col-span-6 sm:col-span-7 min-w-0 pr-3">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-base md:text-lg font-black text-amber-50 ps2-text-outline truncate">
                        {entry.id}
                      </span>
                      {entry.isPlayer && (
                        <span className="text-xs font-black text-amber-300 shrink-0">
                          [あなた]
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-amber-100/65 truncate mt-0.5">
                      「{entry.tagline}」
                    </div>
                  </div>

                  <div className="col-span-2 text-right text-sm md:text-base font-black text-amber-300 ps2-text-outline">
                    {entry.rankPoints} pt
                  </div>

                  <div className="col-span-2 text-right text-xs md:text-sm font-bold text-amber-100/85">
                    {entry.wins}勝 {entry.losses}敗
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* Notice Toast */}
        {copiedMsg && (
          <div className="text-center text-sm font-black text-amber-300 ps2-text-outline shrink-0">
            {copiedMsg}
          </div>
        )}

        {/* Bottom Classic Action Strip (Back button unified at Top-Left) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-amber-500/35 shrink-0">
          <button
            onClick={() => {
              if (!isMuted) audio.playSelect();
              setShowLicenseModal(true);
            }}
            className="mf-btn-gold pt-2.5 pb-4 px-4 text-sm md:text-base font-black tracking-wider cursor-pointer"
          >
            ブリーダー証・PR編集
          </button>
          <button
            onClick={handleDownloadCardPng}
            className="mf-btn-green pt-2.5 pb-4 px-4 text-sm md:text-base font-black tracking-wider cursor-pointer"
          >
            宣伝カードPNG保存
          </button>
        </div>
        </div>
      </div>

      {/* Focused Antique Parchment Breeder License & PR Edit Modal */}
      {showLicenseModal && (
        <div className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center p-5 animate-[fadeIn_0.2s_ease-out]">
          <div className="mf-parchment-card w-full max-w-xl pl-11 pr-16 pt-9 pb-12 md:pl-12 md:pr-18 flex flex-col gap-4">
            <div className="flex items-baseline justify-between border-b-2 border-[#7b582c]/60 pb-2">
              <div>
                <span className="text-xs font-black tracking-widest text-[#7a5628]">ブリーダー証</span>
                <h3 className="text-2xl font-black text-[#2b1a0a]">ブリーダー証 ・ PR編集</h3>
              </div>
              <span className="text-sm font-black text-[#7c3d0c]">{equippedTitle}</span>
            </div>

            <div className="divide-y divide-[#8b693c]/45 border-y border-[#8b693c]/45 text-sm font-extrabold">
              <div className="py-2 flex justify-between">
                <span className="text-[#5c3d18]">相棒モンスター</span>
                <span className="text-[#231407]">{monster.name}（{monster.grade}級 / 総合力 {playerTotal}）</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5c3d18]">リポジトリ</span>
                <span className="text-[#231407]">{playerRepoId} [{monster.language}]</span>
              </div>
              <div className="py-2 flex justify-between">
                <span className="text-[#5c3d18]">公式戦績</span>
                <span className="text-[#231407]">{battleRecord.rankPoints} pt（{battleRecord.wins}勝 {battleRecord.losses}敗）</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-black text-[#5c3d18] block">
                掲示板に掲載するPR一言
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={draftTagline}
                  onChange={(e) => setDraftTagline(e.target.value)}
                  maxLength={70}
                  className="flex-1 bg-[#fbf5e6] border-2 border-[#7b582c] rounded-sm px-3 py-2 text-sm font-bold text-[#2b1a0a] focus:outline-none focus:border-[#b06a14]"
                />
                <button
                  onClick={handleSaveTaglineClick}
                  className="mf-btn-gold px-4 py-2 text-sm font-black cursor-pointer shrink-0"
                >
                  {savedNotice ? "保存済" : "反映"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleCopyMarkdown}
                className="mf-btn-green py-2.5 text-sm font-black cursor-pointer"
              >
                SNS/READMEコピー
              </button>
              <button
                onClick={() => {
                  if (!isMuted) audio.playCancel();
                  setShowLicenseModal(false);
                }}
                className="mf-btn-blue py-2.5 text-sm font-black cursor-pointer"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
