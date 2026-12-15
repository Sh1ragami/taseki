export type BattleArtId =
  | "cyber_slash"
  | "crimson_inferno"
  | "thunder_judgement"
  | "sakura_storm"
  | "void_nova";

export interface BattleArtStyle {
  id: BattleArtId;
  name: string;
  finisherCallout: string;
  description: string;
  requiredDevActions: number;
  primaryColor: string;
  secondaryColor: string;
  glowRgba: string;
  gradientClass: string;
}

export const BATTLE_ART_STYLES: BattleArtStyle[] = [
  {
    id: "cyber_slash",
    name: "サイバーブレイド",
    finisherCallout: "奥義・サイバーブレイド！！",
    description: "青白く鋭いデジタル斬撃とプラズマ衝撃波を放つ基本スタイル。",
    requiredDevActions: 0,
    primaryColor: "#38bdf8",
    secondaryColor: "#fde047",
    glowRgba: "rgba(56,189,248,0.95)",
    gradientClass: "from-sky-900/95 via-blue-700/95 to-cyan-500/95",
  },
  {
    id: "crimson_inferno",
    name: "紅蓮インフェルノ",
    finisherCallout: "奥義・紅蓮インフェルノ！！",
    description: "灼熱の炎斬りと爆炎バーストで相手を焼き払う豪快スタイル。",
    requiredDevActions: 2,
    primaryColor: "#f97316",
    secondaryColor: "#fef08a",
    glowRgba: "rgba(249,115,22,0.95)",
    gradientClass: "from-red-950/95 via-orange-700/95 to-amber-500/95",
  },
  {
    id: "thunder_judgement",
    name: "蒼雷ジャッジメント",
    finisherCallout: "奥義・蒼雷ジャッジメント！！",
    description: "天空から黄金と蒼の雷撃を落とすハイスピード電撃スタイル。",
    requiredDevActions: 5,
    primaryColor: "#facc15",
    secondaryColor: "#67e8f9",
    glowRgba: "rgba(250,204,21,0.95)",
    gradientClass: "from-amber-900/95 via-yellow-600/95 to-cyan-400/95",
  },
  {
    id: "sakura_storm",
    name: "桜吹雪・一閃",
    finisherCallout: "奥義・桜吹雪一閃！！",
    description: "淡い桃色の連撃斬と花びらの嵐が舞い散る雅な剣技スタイル。",
    requiredDevActions: 8,
    primaryColor: "#f472b6",
    secondaryColor: "#fdf2f8",
    glowRgba: "rgba(244,114,182,0.95)",
    gradientClass: "from-pink-950/95 via-rose-600/95 to-pink-300/95",
  },
  {
    id: "void_nova",
    name: "星屑ノヴァ",
    finisherCallout: "究極奥義・星屑ノヴァ！！",
    description: "紫と黄金の銀河衝撃波が闘技場ごと揺るがす最上位スタイル。",
    requiredDevActions: 12,
    primaryColor: "#a855f7",
    secondaryColor: "#fde047",
    glowRgba: "rgba(168,85,247,0.95)",
    gradientClass: "from-purple-950/95 via-violet-700/95 to-amber-400/95",
  },
];

const STORAGE_KEY = "repofarm_battle_art_v1";

export function loadEquippedBattleArt(): BattleArtId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as BattleArtId | null;
    if (saved && BATTLE_ART_STYLES.some((s) => s.id === saved)) {
      return saved;
    }
  } catch {}
  return "cyber_slash";
}

export function saveEquippedBattleArt(id: BattleArtId): void {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {}
}

export function getBattleArtById(id?: BattleArtId): BattleArtStyle {
  return BATTLE_ART_STYLES.find((s) => s.id === id) || BATTLE_ART_STYLES[0];
}

// Exclusive 3D Equipment milestones automatically unlocked by Commit / PR Training!
export const TRAINING_EQUIP_MILESTONES: Array<{
  devActions: number;
  equipId: string;
  label: string;
}> = [
  { devActions: 1, equipId: "head_sprout", label: "しあわせの双葉" },
  { devActions: 3, equipId: "face_goggles", label: "冒険者のゴーグル" },
  { devActions: 5, equipId: "aura_cape", label: "勇者の真紅マント" },
  { devActions: 10, equipId: "aura_lightning", label: "雷神の太鼓輪" },
];
