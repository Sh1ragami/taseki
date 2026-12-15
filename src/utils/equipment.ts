// 3D Low-Poly Equipment & Dress-Up Catalog for RepoFarm Monsters
// Purely cosmetic & collectible 3D gear sold at Shop Colt & worn in the Barn Wardrobe.

export type EquipmentSlot = "head" | "face" | "aura";

export interface MonsterEquipment {
  head?: string; // Equipment ID or undefined
  face?: string;
  aura?: string;
}

export interface EquipmentItem {
  id: string;
  slot: EquipmentSlot;
  name: string;
  description: string;
  price: number; // 0 = Starter free unlocked
  accentColor: string;
  rarity: "BASIC" | "RARE" | "EPIC" | "LEGEND";
}

export const EQUIPMENT_SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: "頭・帽子",
  face: "顔・首",
  aura: "背中・オーラ",
};

export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  // ==================== HEAD (9 items) ====================
  {
    id: "head_crown",
    slot: "head",
    name: "黄金の王冠",
    description: "ルビーとエメラルドが輝く3Dローポリ王冠。",
    price: 0,
    accentColor: "#fbbf24",
    rarity: "RARE",
  },
  {
    id: "head_sprout",
    slot: "head",
    name: "しあわせの双葉",
    description: "頭頂部からぴょこんと生える元気な緑の双葉。",
    price: 250,
    accentColor: "#4ade80",
    rarity: "BASIC",
  },
  {
    id: "head_wizard",
    slot: "head",
    name: "星詠みの魔導帽",
    description: "金の帯を巻いた深い群青のとんがり魔導師ハット。",
    price: 450,
    accentColor: "#6366f1",
    rarity: "RARE",
  },
  {
    id: "head_cat_ears",
    slot: "head",
    name: "ネコミミバンド",
    description: "ピンクの内耳が可愛いローポリ猫耳カチューシャ。",
    price: 500,
    accentColor: "#f472b6",
    rarity: "RARE",
  },
  {
    id: "head_tophat",
    slot: "head",
    name: "紳士のシルクハット",
    description: "真紅のリボンが映えるクラシックなシルクハット。",
    price: 600,
    accentColor: "#e11d48",
    rarity: "RARE",
  },
  {
    id: "head_headphones",
    slot: "head",
    name: "ゲーミングヘッドホン",
    description: "シアンLEDが光る開発者＆ゲーマー御用達ヘッドホン。",
    price: 650,
    accentColor: "#22d3ee",
    rarity: "EPIC",
  },
  {
    id: "head_viking",
    slot: "head",
    name: "バイキング兜",
    description: "巨大な角が左右に伸びる鋼鉄の戦士ヘルメット。",
    price: 700,
    accentColor: "#cbd5e1",
    rarity: "EPIC",
  },
  {
    id: "head_halo",
    slot: "head",
    name: "天使の光輪",
    description: "頭上で神々しく浮かび輝く黄金のヘイロー。",
    price: 800,
    accentColor: "#fde047",
    rarity: "EPIC",
  },
  {
    id: "head_samurai",
    slot: "head",
    name: "黄金の鍬形（兜飾り）",
    description: "歴戦のコード武士を象徴する三日月型の黄金の兜飾り。",
    price: 950,
    accentColor: "#f59e0b",
    rarity: "LEGEND",
  },

  // ==================== FACE / NECK (8 items) ====================
  {
    id: "face_visor",
    slot: "face",
    name: "OZサイバーバイザー",
    description: "OZアリーナ仕様のシアン発光3Dタクティカルバイザー。",
    price: 0,
    accentColor: "#22d3ee",
    rarity: "RARE",
  },
  {
    id: "face_bowtie",
    slot: "face",
    name: "真紅の蝶ネクタイ",
    description: "正装にもぴったりな立体の真っ赤な蝶ネクタイ。",
    price: 300,
    accentColor: "#f43f5e",
    rarity: "BASIC",
  },
  {
    id: "face_shades",
    slot: "face",
    name: "クールサングラス",
    description: "ゴールドブリッジの入ったスタイリッシュな黒サングラス。",
    price: 350,
    accentColor: "#94a3b8",
    rarity: "BASIC",
  },
  {
    id: "face_mask",
    slot: "face",
    name: "忍者の黒マスク",
    description: "銀プレートが光る精悍なシノビ・フェイスマスク。",
    price: 400,
    accentColor: "#64748b",
    rarity: "RARE",
  },
  {
    id: "face_monocle",
    slot: "face",
    name: "貴族のモノクル",
    description: "黄金のフレームと鎖が気品を放つ片眼鏡。",
    price: 450,
    accentColor: "#fbbf24",
    rarity: "RARE",
  },
  {
    id: "face_star_glasses",
    slot: "face",
    name: "スターグラス",
    description: "パーティー気分全開の黄金スター型サングラス。",
    price: 500,
    accentColor: "#facc15",
    rarity: "RARE",
  },
  {
    id: "face_scarf",
    slot: "face",
    name: "勇者のマフラー",
    description: "風になびく真っ赤な3Dローポリマフラー。",
    price: 550,
    accentColor: "#ef4444",
    rarity: "RARE",
  },
  {
    id: "face_gold_chain",
    slot: "face",
    name: "キングゴールドチェーン",
    description: "ダイヤのペンダントが輝くゴージャスな黄金ネックレス。",
    price: 850,
    accentColor: "#fde047",
    rarity: "EPIC",
  },

  // ==================== AURA / BACK (7 items) ====================
  {
    id: "aura_crystals",
    slot: "aura",
    name: "守護クリスタル",
    description: "モンスターの周囲をゆっくり周回する3つの魔導結晶。",
    price: 0,
    accentColor: "#38bdf8",
    rarity: "RARE",
  },
  {
    id: "aura_orbit_stars",
    slot: "aura",
    name: "銀河スターリング",
    description: "5つの黄金の星がモンスターの周りを華やかに周回。",
    price: 900,
    accentColor: "#fde047",
    rarity: "EPIC",
  },
  {
    id: "aura_katana",
    slot: "aura",
    name: "双剣・コードブレイド",
    description: "背中に交差させて背負う蒼き光刃のツインカタナ。",
    price: 1100,
    accentColor: "#38bdf8",
    rarity: "EPIC",
  },
  {
    id: "aura_angel_wings",
    slot: "aura",
    name: "純白の天使の翼",
    description: "背中から広がる荘厳な3Dローポリの白い翼。",
    price: 1200,
    accentColor: "#f8fafc",
    rarity: "LEGEND",
  },
  {
    id: "aura_demon_wings",
    slot: "aura",
    name: "漆黒の悪魔の翼",
    description: "深紫と真紅のアクセントを持つ鋭利な3Dダークウィング。",
    price: 1200,
    accentColor: "#c084fc",
    rarity: "LEGEND",
  },
  {
    id: "aura_jetpack",
    slot: "aura",
    name: "サイバージェットパック",
    description: "青いプラズマ炎を噴射する2基搭載の3Dジェットパック。",
    price: 1350,
    accentColor: "#60a5fa",
    rarity: "LEGEND",
  },
  {
    id: "aura_blaze_ring",
    slot: "aura",
    name: "灼熱のブレイズリング",
    description: "背後に浮かび回転する黄金と炎のエネルギーリング。",
    price: 1500,
    accentColor: "#fb923c",
    rarity: "LEGEND",
  },
  // ==================== NEW HEAD ACCESSORIES ====================
  {
    id: "head_pirate",
    slot: "head",
    name: "海賊の三角帽",
    description: "金縁とドクロ紋章が輝く大航海時代の三角ハット。",
    price: 750,
    accentColor: "#f59e0b",
    rarity: "EPIC",
  },
  {
    id: "head_flower_crown",
    slot: "head",
    name: "森の花冠",
    description: "色とりどりのローポリ花と若葉を編んだ可憐な花冠。",
    price: 420,
    accentColor: "#f472b6",
    rarity: "RARE",
  },
  {
    id: "head_beret",
    slot: "head",
    name: "芸術家のベレー帽",
    description: "深紅のベルベットに金ピンが光るおしゃれなベレー帽。",
    price: 380,
    accentColor: "#ef4444",
    rarity: "BASIC",
  },
  {
    id: "head_horns",
    slot: "head",
    name: "紅蓮の鬼角",
    description: "力強く反り上がった深紅と黄金の3Dオニホーン。",
    price: 920,
    accentColor: "#fb7185",
    rarity: "EPIC",
  },
  // ==================== NEW FACE ACCESSORIES ====================
  {
    id: "face_mustache",
    slot: "face",
    name: "ダンディ口ひげ",
    description: "くるんと跳ねた貫禄たっぷりの紳士口ひげ。",
    price: 340,
    accentColor: "#a16207",
    rarity: "BASIC",
  },
  {
    id: "face_bandaid",
    slot: "face",
    name: "わんぱく絆創膏",
    description: "元気いっぱいの冒険者らしい頬のクロス絆創膏。",
    price: 260,
    accentColor: "#fed7aa",
    rarity: "BASIC",
  },
  {
    id: "face_goggles",
    slot: "face",
    name: "冒険者のゴーグル",
    description: "真鍮フレームと青いレンズのスチームパンクゴーグル。",
    price: 680,
    accentColor: "#38bdf8",
    rarity: "RARE",
  },
  {
    id: "face_blush",
    slot: "face",
    name: "照れチーク",
    description: "ほんのりピンクに色づくキュートなほっぺ装飾。",
    price: 300,
    accentColor: "#f9a8d4",
    rarity: "BASIC",
  },
  // ==================== NEW AURA / BACK ACCESSORIES ====================
  {
    id: "aura_cape",
    slot: "aura",
    name: "勇者の真紅マント",
    description: "金の留め具と共になびく王道ファンタジーの真紅マント。",
    price: 980,
    accentColor: "#ef4444",
    rarity: "EPIC",
  },
  {
    id: "aura_lightning",
    slot: "aura",
    name: "雷神の太鼓輪",
    description: "背後に浮かび回転する黄金と蒼雷の和風太鼓リング。",
    price: 1450,
    accentColor: "#facc15",
    rarity: "LEGEND",
  },
  {
    id: "aura_butterfly",
    slot: "aura",
    name: "妖精の羽",
    description: "水色と桃色に淡くきらめく4枚羽のフェアリーウィング。",
    price: 1150,
    accentColor: "#67e8f9",
    rarity: "EPIC",
  },
  {
    id: "aura_shield",
    slot: "aura",
    name: "聖騎士の紋章盾",
    description: "王国の金紋章が刻まれた背負い用の聖騎士シールド。",
    price: 880,
    accentColor: "#60a5fa",
    rarity: "RARE",
  },
];

export const DEFAULT_UNLOCKED_EQUIPMENT_IDS: string[] = EQUIPMENT_CATALOG.filter(
  (item) => item.price === 0
).map((item) => item.id);

export function getEquipmentById(id?: string): EquipmentItem | undefined {
  if (!id) return undefined;
  return EQUIPMENT_CATALOG.find((item) => item.id === id);
}

/**
 * Deterministically picks 6 featured 3D equipment items (2 Head, 2 Face, 2 Aura)
 * for Shop Colt based on the current in-game calendar week.
 * Every time 1 in-game week passes, the shop rotates to a fresh lineup!
 */
export function getWeeklyShopItems(year: number, month: number, week: number): EquipmentItem[] {
  const seedBase = year * 48 + month * 4 + week;
  const pickTwo = (slot: EquipmentSlot, salt: number): EquipmentItem[] => {
    const pool = EQUIPMENT_CATALOG.filter((i) => i.slot === slot && i.price > 0);
    if (pool.length <= 2) return pool;
    // Deterministic Fisher-Yates shuffle using LCG seeded by week + slot salt
    const arr = [...pool];
    let s = (seedBase * 1664525 + salt * 1013904223) >>> 0;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.slice(0, 2);
  };

  return [
    ...pickTwo("head", 11),
    ...pickTwo("face", 29),
    ...pickTwo("aura", 47),
  ];
}
