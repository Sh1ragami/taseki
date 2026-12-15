import type { Monster } from "./monster";
import { getTotalStats } from "./battle";
import type { BattleRecord } from "./battle";

export interface AchievementContext {
  monster: Monster | null;
  battleRecord: BattleRecord;
  usedCommitCount: number;
  usedPullCount: number;
  usedIssueCount: number;
  totalShares: number;
  hasCustomTagline: boolean;
}

export type AchievementTier = "emerald" | "bronze" | "silver" | "gold" | "diamond";

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  badgeTag: string;
  badgeImage: string;
  tier: AchievementTier;
  rewardGold: number;
  rewardItem?: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA";
  unlockTitle?: string;
  progressText: (ctx: AchievementContext) => string;
  progressRatio: (ctx: AchievementContext) => number;
  isUnlocked: (ctx: AchievementContext) => boolean;
}

export const ITEM_LABELS: Record<"COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA", string> = {
  COFFEE: "☕ コーヒー",
  ENERGY_DRINK: "⚡ エナジードリンク",
  PIZZA: "🍕 ピザ",
  BANANA: "🍌 バナナ",
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_summon",
    name: "円盤石の目覚め",
    description: "リポジトリから相棒モンスターを召喚する",
    icon: "💿",
    badgeTag: "SUMMON",
    badgeImage: "/spawn.jpg",
    tier: "emerald",
    rewardGold: 300,
    rewardItem: "COFFEE",
    unlockTitle: "リポジトリ召喚士",
    progressText: (ctx) => (ctx.monster ? "1/1" : "0/1"),
    progressRatio: (ctx) => (ctx.monster ? 1 : 0),
    isUnlocked: (ctx) => Boolean(ctx.monster),
  },
  {
    id: "first_train",
    name: "開発こそ育成",
    description: "Commit・PR・Issueのいずれかでモンスターを育成する",
    icon: "⚒️",
    badgeTag: "TRAIN",
    badgeImage: "/background.jpg",
    tier: "emerald",
    rewardGold: 400,
    rewardItem: "BANANA",
    unlockTitle: "駆け出しコミッター",
    progressText: (ctx) => {
      const n = ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount;
      return `${Math.min(n, 1)}/1 回`;
    },
    progressRatio: (ctx) =>
      Math.min(1, ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount),
    isUnlocked: (ctx) =>
      ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount >= 1,
  },
  {
    id: "commit_warrior",
    name: "継続開発の証明",
    description: "合計3回以上の開発アクション（Commit/PR/Issue）で育成する",
    icon: "🔥",
    badgeTag: "3×DEV",
    badgeImage: "/icons/skill-combo.jpg",
    tier: "emerald",
    rewardGold: 600,
    rewardItem: "ENERGY_DRINK",
    unlockTitle: "デイリーコントリビューター",
    progressText: (ctx) => {
      const n = ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount;
      return `${Math.min(n, 3)}/3 回`;
    },
    progressRatio: (ctx) =>
      Math.min(1, (ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount) / 3),
    isUnlocked: (ctx) =>
      ctx.usedCommitCount + ctx.usedPullCount + ctx.usedIssueCount >= 3,
  },
  {
    id: "first_win",
    name: "初陣の勝利",
    description: "モンスター対戦フィールドで1勝する",
    icon: "⚔️",
    badgeTag: "1st WIN",
    badgeImage: "/icons/skill-strike.jpg",
    tier: "bronze",
    rewardGold: 500,
    rewardItem: "COFFEE",
    unlockTitle: "アリーナ挑戦者",
    progressText: (ctx) => `${Math.min(ctx.battleRecord.wins, 1)}/1 勝`,
    progressRatio: (ctx) => Math.min(1, ctx.battleRecord.wins),
    isUnlocked: (ctx) => ctx.battleRecord.wins >= 1,
  },
  {
    id: "win_streak_3",
    name: "無敗の快進撃",
    description: "バトルで3連勝を達成する",
    icon: "⚡",
    badgeTag: "3 STREAK",
    badgeImage: "/icons/skill-ult.jpg",
    tier: "silver",
    rewardGold: 900,
    rewardItem: "PIZZA",
    unlockTitle: "無敗のストライカー",
    progressText: (ctx) => `${Math.min(ctx.battleRecord.maxStreak, 3)}/3 連勝`,
    progressRatio: (ctx) => Math.min(1, ctx.battleRecord.maxStreak / 3),
    isUnlocked: (ctx) => ctx.battleRecord.maxStreak >= 3,
  },
  {
    id: "bronze_champ",
    name: "ブロンズ杯制覇",
    description: "ブロンズ杯のライバルに勝利する",
    icon: "🥉",
    badgeTag: "BRONZE",
    badgeImage: "/icons/skill-guard.jpg",
    tier: "bronze",
    rewardGold: 600,
    unlockTitle: "ブロンズ王者",
    progressText: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("BRONZE") ? "1/1 制覇" : "0/1 制覇",
    progressRatio: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("BRONZE") ? 1 : 0,
    isUnlocked: (ctx) => ctx.battleRecord.tournamentsCleared.includes("BRONZE"),
  },
  {
    id: "silver_champ",
    name: "シルバー杯制覇",
    description: "シルバー杯のライバルに勝利する",
    icon: "🥈",
    badgeTag: "SILVER",
    badgeImage: "/icons/skill-tech.jpg",
    tier: "silver",
    rewardGold: 1000,
    rewardItem: "ENERGY_DRINK",
    unlockTitle: "シルバー覇者",
    progressText: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("SILVER") ? "1/1 制覇" : "0/1 制覇",
    progressRatio: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("SILVER") ? 1 : 0,
    isUnlocked: (ctx) => ctx.battleRecord.tournamentsCleared.includes("SILVER"),
  },
  {
    id: "gold_champ",
    name: "ゴールド杯制覇",
    description: "ゴールド杯のライバルに勝利する",
    icon: "🥇",
    badgeTag: "GOLD",
    badgeImage: "/arena-battle.jpg",
    tier: "gold",
    rewardGold: 1500,
    rewardItem: "PIZZA",
    unlockTitle: "ゴールドマスター",
    progressText: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("GOLD") ? "1/1 制覇" : "0/1 制覇",
    progressRatio: (ctx) =>
      ctx.battleRecord.tournamentsCleared.includes("GOLD") ? 1 : 0,
    isUnlocked: (ctx) => ctx.battleRecord.tournamentsCleared.includes("GOLD"),
  },
  {
    id: "promo_ambassador",
    name: "OSS宣伝大使",
    description: "PRキャッチコピーを設定するか、宣伝カードを出力・共有する",
    icon: "📣",
    badgeTag: "PR STAR",
    badgeImage: "/town-map-3d.jpg",
    tier: "emerald",
    rewardGold: 550,
    rewardItem: "BANANA",
    unlockTitle: "リポジトリ宣伝大使",
    progressText: (ctx) =>
      ctx.totalShares > 0 || ctx.hasCustomTagline ? "1/1 達成" : "0/1 達成",
    progressRatio: (ctx) =>
      ctx.totalShares > 0 || ctx.hasCustomTagline ? 1 : 0,
    isUnlocked: (ctx) => ctx.totalShares > 0 || ctx.hasCustomTagline,
  },
  {
    id: "grade_a_master",
    name: "エリートリポジトリ",
    description: "相棒モンスターの合計ステータスを950以上にする",
    icon: "👑",
    badgeTag: "950+",
    badgeImage: "/trophy-hall.jpg",
    tier: "diamond",
    rewardGold: 1200,
    unlockTitle: "伝説のメンテナー",
    progressText: (ctx) => {
      const total = ctx.monster ? getTotalStats(ctx.monster) : 0;
      return `${Math.min(total, 950)}/950`;
    },
    progressRatio: (ctx) => {
      const total = ctx.monster ? getTotalStats(ctx.monster) : 0;
      return Math.min(1, total / 950);
    },
    isUnlocked: (ctx) => Boolean(ctx.monster && getTotalStats(ctx.monster) >= 950),
  },
];

export function getUnlockedTitles(
  ctx: AchievementContext,
  claimedIds: string[]
): string[] {
  const titles = new Set<string>(["見習いブリーダー"]);
  for (const ach of ACHIEVEMENTS) {
    if (ach.unlockTitle && (claimedIds.includes(ach.id) || ach.isUnlocked(ctx))) {
      titles.add(ach.unlockTitle);
    }
  }
  return Array.from(titles);
}
