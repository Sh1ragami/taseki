import { generateMonster } from "./monster";
import type { Monster } from "./monster";

export type CupId = "BRONZE" | "SILVER" | "GOLD" | "LEGEND";

export interface BattleSkill {
  id: string;
  name: string;
  description: string;
  power: number;
  accuracy: number;
  gutsCost: number;
  statType: "pow" | "int";
  isUltimate?: boolean;
  accentColor: string;
}

export interface BattleRecord {
  wins: number;
  losses: number;
  streak: number;
  maxStreak: number;
  rankPoints: number;
  beatenRepos: string[];
  tournamentsCleared: string[];
}

export interface RivalEntry {
  id: string;
  cup: CupId;
  cupLabel: string;
  title: string;
  tagline: string;
  repoUrl: string;
  rankPoints: number;
  wins: number;
  losses: number;
  rewardGold: number;
  rewardRp: number;
  dropItem: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA";
  repoData: {
    name: string;
    owner: { login: string };
    stargazers_count: number;
    forks_count: number;
    size: number;
    language: string;
    open_issues_count: number;
    commits_count: number;
    created_at: string;
    updated_at: string;
    description: string;
  };
}

export const DEFAULT_BATTLE_RECORD: BattleRecord = {
  wins: 0,
  losses: 0,
  streak: 0,
  maxStreak: 0,
  rankPoints: 1000,
  beatenRepos: [],
  tournamentsCleared: [],
};

export const CUP_INFO: Record<
  CupId,
  { label: string; badge: string; color: string; desc: string; recommendedTotal: number }
> = {
  BRONZE: {
    label: "ブロンズ杯",
    badge: "🥉 BRONZE",
    color: "from-amber-700 to-amber-900 border-amber-500/60 text-amber-200",
    desc: "初心者向け公式戦。まずはここから腕試し！",
    recommendedTotal: 600,
  },
  SILVER: {
    label: "シルバー杯",
    badge: "🥈 SILVER",
    color: "from-slate-500 to-slate-700 border-slate-300/60 text-slate-100",
    desc: "人気OSSリポジトリが集う中級トーナメント。",
    recommendedTotal: 850,
  },
  GOLD: {
    label: "ゴールド杯",
    badge: "🥇 GOLD",
    color: "from-yellow-500 to-amber-600 border-yellow-300/70 text-slate-950",
    desc: "スター数万級の強豪が待ち受ける上位リーグ。",
    recommendedTotal: 1050,
  },
  LEGEND: {
    label: "レジェンド杯",
    badge: "👑 LEGEND",
    color: "from-purple-600 to-indigo-800 border-purple-400/70 text-purple-100",
    desc: "伝説級リポジトリに挑む最高峰タイトル戦！",
    recommendedTotal: 1200,
  },
};

export const RIVAL_ROSTER: RivalEntry[] = [
  {
    id: "tailwindlabs/tailwindcss",
    cup: "BRONZE",
    cupLabel: "ブロンズ杯",
    title: "CSS妖精の電撃スタイル",
    tagline: "ユーティリティファーストで爆速スタイリング！",
    repoUrl: "https://github.com/tailwindlabs/tailwindcss",
    rankPoints: 1080,
    wins: 6,
    losses: 3,
    rewardGold: 350,
    rewardRp: 35,
    dropItem: "COFFEE",
    repoData: {
      name: "tailwindcss",
      owner: { login: "tailwindlabs" },
      stargazers_count: 84000,
      forks_count: 4200,
      size: 25000,
      language: "CSS",
      open_issues_count: 18,
      commits_count: 3400,
      created_at: "2017-10-15T09:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "A utility-first CSS framework for rapid UI development.",
    },
  },
  {
    id: "tiangolo/fastapi",
    cup: "BRONZE",
    cupLabel: "ブロンズ杯",
    title: "高速APIの蛇使い",
    tagline: "型安全＆自動ドキュメントで開発を加速するPython製API。",
    repoUrl: "https://github.com/tiangolo/fastapi",
    rankPoints: 1140,
    wins: 9,
    losses: 4,
    rewardGold: 420,
    rewardRp: 45,
    dropItem: "BANANA",
    repoData: {
      name: "fastapi",
      owner: { login: "tiangolo" },
      stargazers_count: 78000,
      forks_count: 6600,
      size: 18000,
      language: "Python",
      open_issues_count: 320,
      commits_count: 4800,
      created_at: "2018-12-08T08:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "FastAPI framework, high performance, easy to learn, fast to code.",
    },
  },
  {
    id: "vercel/next.js",
    cup: "SILVER",
    cupLabel: "シルバー杯",
    title: "フルスタックの星",
    tagline: "Reactを基盤にしたモダンWebアプリケーションフレームワーク。",
    repoUrl: "https://github.com/vercel/next.js",
    rankPoints: 1260,
    wins: 14,
    losses: 5,
    rewardGold: 600,
    rewardRp: 65,
    dropItem: "ENERGY_DRINK",
    repoData: {
      name: "next.js",
      owner: { login: "vercel" },
      stargazers_count: 128000,
      forks_count: 27000,
      size: 420000,
      language: "TypeScript",
      open_issues_count: 2400,
      commits_count: 29000,
      created_at: "2016-10-05T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "The React Framework for the Web.",
    },
  },
  {
    id: "facebook/react",
    cup: "SILVER",
    cupLabel: "シルバー杯",
    title: "UI界の不動の王者",
    tagline: "宣言的UIとコンポーネント設計で世界を席巻するライブラリ。",
    repoUrl: "https://github.com/facebook/react",
    rankPoints: 1320,
    wins: 18,
    losses: 4,
    rewardGold: 720,
    rewardRp: 80,
    dropItem: "PIZZA",
    repoData: {
      name: "react",
      owner: { login: "facebook" },
      stargazers_count: 230000,
      forks_count: 47000,
      size: 380000,
      language: "JavaScript",
      open_issues_count: 900,
      commits_count: 16800,
      created_at: "2013-05-24T16:15:54Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "The library for web and native user interfaces.",
    },
  },
  {
    id: "rust-lang/rust",
    cup: "GOLD",
    cupLabel: "ゴールド杯",
    title: "ゼロコスト抽象化の狼",
    tagline: "メモリ安全と圧倒的パフォーマンスを両立するシステム言語。",
    repoUrl: "https://github.com/rust-lang/rust",
    rankPoints: 1480,
    wins: 24,
    losses: 3,
    rewardGold: 950,
    rewardRp: 110,
    dropItem: "ENERGY_DRINK",
    repoData: {
      name: "rust",
      owner: { login: "rust-lang" },
      stargazers_count: 99000,
      forks_count: 12800,
      size: 980000,
      language: "Rust",
      open_issues_count: 8500,
      commits_count: 110000,
      created_at: "2010-06-16T12:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "Empowering everyone to build reliable and efficient software.",
    },
  },
  {
    id: "golang/go",
    cup: "GOLD",
    cupLabel: "ゴールド杯",
    title: "並行処理の蒼き疾風",
    tagline: "シンプルさとGoroutineの高速並行処理が武器のサーバー言語。",
    repoUrl: "https://github.com/golang/go",
    rankPoints: 1520,
    wins: 27,
    losses: 4,
    rewardGold: 1050,
    rewardRp: 125,
    dropItem: "PIZZA",
    repoData: {
      name: "go",
      owner: { login: "golang" },
      stargazers_count: 125000,
      forks_count: 17700,
      size: 390000,
      language: "Go",
      open_issues_count: 8900,
      commits_count: 61000,
      created_at: "2014-08-19T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "The Go programming language.",
    },
  },
  {
    id: "torvalds/linux",
    cup: "LEGEND",
    cupLabel: "レジェンド杯",
    title: "不落のカーネル巨神",
    tagline: "100万コミットを超えるオープンソース界の絶対的王座。",
    repoUrl: "https://github.com/torvalds/linux",
    rankPoints: 1750,
    wins: 41,
    losses: 2,
    rewardGold: 1600,
    rewardRp: 180,
    dropItem: "PIZZA",
    repoData: {
      name: "linux",
      owner: { login: "torvalds" },
      stargazers_count: 182000,
      forks_count: 54000,
      size: 4500000,
      language: "C",
      open_issues_count: 320,
      commits_count: 1250000,
      created_at: "2011-09-04T23:30:19Z",
      updated_at: "2026-11-01T00:00:00Z",
      description: "Linux kernel source tree. The legendary iron golem.",
    },
  },
];

const LANGUAGE_SKILLS: Record<string, BattleSkill[]> = {
  TypeScript: [
    {
      id: "ts_strict",
      name: "型チェックアタック",
      description: "strictモードの精密な一撃",
      power: 24,
      accuracy: 96,
      gutsCost: 15,
      statType: "int",
      accentColor: "from-blue-600 to-sky-700 border-sky-400/50",
    },
    {
      id: "ts_generic",
      name: "ジェネリクス連撃",
      description: "柔軟な型推論で連続攻撃",
      power: 36,
      accuracy: 88,
      gutsCost: 28,
      statType: "pow",
      accentColor: "from-indigo-600 to-blue-800 border-indigo-400/50",
    },
    {
      id: "ts_refactor",
      name: "ASTリファクタ",
      description: "構文木を解析し弱点を突く",
      power: 46,
      accuracy: 82,
      gutsCost: 40,
      statType: "int",
      accentColor: "from-cyan-600 to-teal-700 border-cyan-400/50",
    },
    {
      id: "ts_ult",
      name: "ゼロエラー・ビルド",
      description: "【奥義】完全な型安全で相手を圧倒！",
      power: 72,
      accuracy: 92,
      gutsCost: 65,
      statType: "int",
      isUltimate: true,
      accentColor: "from-amber-500 to-orange-600 border-yellow-300/80",
    },
  ],
  JavaScript: [
    {
      id: "js_event",
      name: "イベントループ弾",
      description: "非同期キューから素早く攻撃",
      power: 25,
      accuracy: 95,
      gutsCost: 15,
      statType: "pow",
      accentColor: "from-yellow-500 to-amber-600 border-yellow-300/60",
    },
    {
      id: "js_promise",
      name: "Promise連鎖",
      description: "解決されたコールバックを畳み掛ける",
      power: 38,
      accuracy: 86,
      gutsCost: 30,
      statType: "int",
      accentColor: "from-amber-600 to-orange-700 border-amber-400/60",
    },
    {
      id: "js_closure",
      name: "クロージャトラップ",
      description: "スコープ内に相手を閉じ込める",
      power: 48,
      accuracy: 80,
      gutsCost: 42,
      statType: "int",
      accentColor: "from-lime-600 to-emerald-700 border-lime-400/50",
    },
    {
      id: "js_ult",
      name: "V8 JITオーバードライブ",
      description: "【奥義】最適化コンパイルで超高速連打！",
      power: 74,
      accuracy: 88,
      gutsCost: 65,
      statType: "pow",
      isUltimate: true,
      accentColor: "from-amber-500 to-red-600 border-yellow-300/80",
    },
  ],
  Python: [
    {
      id: "py_indent",
      name: "インデントスラッシュ",
      description: "美しい構文で鋭く切り裂く",
      power: 24,
      accuracy: 96,
      gutsCost: 15,
      statType: "int",
      accentColor: "from-sky-600 to-blue-800 border-sky-400/50",
    },
    {
      id: "py_numpy",
      name: "行列ブロードキャスト",
      description: "数値計算の波状攻撃",
      power: 37,
      accuracy: 88,
      gutsCost: 28,
      statType: "int",
      accentColor: "from-emerald-600 to-teal-800 border-emerald-400/50",
    },
    {
      id: "py_coil",
      name: "サーペント・バインド",
      description: "巨大な体躯で締め上げる物理技",
      power: 46,
      accuracy: 84,
      gutsCost: 38,
      statType: "pow",
      accentColor: "from-yellow-600 to-amber-700 border-yellow-400/50",
    },
    {
      id: "py_ult",
      name: "ディープ・インフェレンス",
      description: "【奥義】AI推論による必殺の収束砲！",
      power: 75,
      accuracy: 90,
      gutsCost: 65,
      statType: "int",
      isUltimate: true,
      accentColor: "from-amber-500 to-orange-600 border-yellow-300/80",
    },
  ],
  Rust: [
    {
      id: "rs_borrow",
      name: "ボローチェッカー",
      description: "不正なアクセスを完全に弾き返す",
      power: 26,
      accuracy: 95,
      gutsCost: 15,
      statType: "pow",
      accentColor: "from-orange-600 to-amber-800 border-orange-400/50",
    },
    {
      id: "rs_lifetime",
      name: "ライフタイム・クロウ",
      description: "生存期間を見極めた重い一撃",
      power: 40,
      accuracy: 87,
      gutsCost: 30,
      statType: "pow",
      accentColor: "from-red-600 to-rose-800 border-red-400/50",
    },
    {
      id: "rs_unsafe",
      name: "アンセーフ・バースト",
      description: "リミッターを解除して高火力突進",
      power: 52,
      accuracy: 78,
      gutsCost: 42,
      statType: "pow",
      accentColor: "from-rose-700 to-purple-900 border-rose-400/60",
    },
    {
      id: "rs_ult",
      name: "ゼロコスト・ラグナロク",
      description: "【奥義】安全かつ最速の究極破壊！",
      power: 76,
      accuracy: 89,
      gutsCost: 65,
      statType: "pow",
      isUltimate: true,
      accentColor: "from-amber-500 to-red-600 border-yellow-300/80",
    },
  ],
  C: [
    {
      id: "c_ptr",
      name: "ポインタ直撃",
      description: "メモリアドレスを直接貫く一撃",
      power: 27,
      accuracy: 93,
      gutsCost: 15,
      statType: "pow",
      accentColor: "from-slate-600 to-slate-800 border-slate-400/50",
    },
    {
      id: "c_malloc",
      name: "ヒープクラッシュ",
      description: "重量級の鉄拳を叩き込む",
      power: 42,
      accuracy: 83,
      gutsCost: 32,
      statType: "pow",
      accentColor: "from-zinc-600 to-stone-800 border-zinc-400/50",
    },
    {
      id: "c_syscall",
      name: "カーネルパニック",
      description: "システム深層から衝撃波を放つ",
      power: 50,
      accuracy: 80,
      gutsCost: 42,
      statType: "int",
      accentColor: "from-blue-700 to-slate-900 border-blue-400/50",
    },
    {
      id: "c_ult",
      name: "ベアメタル・スマッシュ",
      description: "【奥義】ハードウェア直結の最大出力！",
      power: 78,
      accuracy: 85,
      gutsCost: 65,
      statType: "pow",
      isUltimate: true,
      accentColor: "from-amber-500 to-orange-700 border-yellow-300/80",
    },
  ],
  Go: [
    {
      id: "go_goroutine",
      name: "ゴルーチン連撃",
      description: "軽量スレッドで高速ヒット",
      power: 25,
      accuracy: 96,
      gutsCost: 15,
      statType: "pow",
      accentColor: "from-cyan-500 to-sky-700 border-cyan-300/50",
    },
    {
      id: "go_channel",
      name: "チャネルビーム",
      description: "同期された高圧エネルギー波",
      power: 38,
      accuracy: 88,
      gutsCost: 28,
      statType: "int",
      accentColor: "from-teal-600 to-cyan-800 border-teal-400/50",
    },
    {
      id: "go_gc",
      name: "ガベージスウィープ",
      description: "高速回転して周囲を一掃",
      power: 46,
      accuracy: 85,
      gutsCost: 38,
      statType: "pow",
      accentColor: "from-blue-600 to-indigo-800 border-blue-400/50",
    },
    {
      id: "go_ult",
      name: "コンカレント・ストーム",
      description: "【奥義】無数の並行処理が敵を呑み込む！",
      power: 73,
      accuracy: 91,
      gutsCost: 65,
      statType: "int",
      isUltimate: true,
      accentColor: "from-amber-500 to-orange-600 border-yellow-300/80",
    },
  ],
};

const DEFAULT_SKILLS: BattleSkill[] = [
  {
    id: "def_commit",
    name: "コミットアタック",
    description: "基本に忠実なコードの一撃",
    power: 24,
    accuracy: 95,
    gutsCost: 15,
    statType: "pow",
    accentColor: "from-emerald-600 to-green-800 border-emerald-400/50",
  },
  {
    id: "def_debug",
    name: "デバッグショット",
    description: "バグを見抜き的確に狙い撃つ",
    power: 36,
    accuracy: 88,
    gutsCost: 28,
    statType: "int",
    accentColor: "from-sky-600 to-blue-800 border-sky-400/50",
  },
  {
    id: "def_merge",
    name: "マージインパクト",
    description: "ブランチの力を統合した強打",
    power: 46,
    accuracy: 82,
    gutsCost: 38,
    statType: "pow",
    accentColor: "from-purple-600 to-indigo-800 border-purple-400/50",
  },
  {
    id: "def_ult",
    name: "リリース・ノヴァ",
    description: "【奥義】本番デプロイの閃光を解き放つ！",
    power: 72,
    accuracy: 90,
    gutsCost: 65,
    statType: "int",
    isUltimate: true,
    accentColor: "from-amber-500 to-orange-600 border-yellow-300/80",
  },
];

export function getSkillsForLanguage(language: string): BattleSkill[] {
  if (language === "C++") return LANGUAGE_SKILLS.C;
  return LANGUAGE_SKILLS[language] || DEFAULT_SKILLS;
}

export function calculateMaxHp(monster: Monster): number {
  return Math.round(120 + monster.stats.lif * 1.15);
}

export function calculateHitChance(
  attacker: Monster,
  defender: Monster,
  skill: BattleSkill
): number {
  const accFactor = (attacker.stats.acc - defender.stats.spd) * 0.08;
  return Math.max(45, Math.min(98, Math.round(skill.accuracy + accFactor)));
}

export function calculateDamage(
  attacker: Monster,
  defender: Monster,
  skill: BattleSkill,
  isGuarding = false
): { damage: number; isCrit: boolean } {
  const atkStat = skill.statType === "pow" ? attacker.stats.pow : attacker.stats.int;
  const defStat = defender.stats.def;
  const ratio = Math.max(0.55, Math.min(2.3, (atkStat + 40) / (defStat + 55)));
  const critChance = Math.min(0.32, 0.08 + attacker.stats.acc / 2500);
  const isCrit = Math.random() < critChance;
  const variance = 0.9 + Math.random() * 0.2;
  let raw = skill.power * ratio * variance * (isCrit ? 1.45 : 1.0);
  if (isGuarding) {
    raw *= 0.55;
  }
  return {
    damage: Math.max(8, Math.round(raw)),
    isCrit,
  };
}

export function buildRivalMonster(entry: RivalEntry): Monster {
  const m = generateMonster(entry.repoData);
  // Balance rival stats smoothly by cup tier so progression feels rewarding
  const scaleMap: Record<CupId, number> = {
    BRONZE: 0.72,
    SILVER: 0.88,
    GOLD: 1.0,
    LEGEND: 1.12,
  };
  const mult = scaleMap[entry.cup];
  return {
    ...m,
    stats: {
      lif: Math.round(m.stats.lif * mult),
      pow: Math.round(m.stats.pow * mult),
      int: Math.round(m.stats.int * mult),
      acc: Math.round(m.stats.acc * mult),
      def: Math.round(m.stats.def * mult),
      spd: Math.round(m.stats.spd * mult),
    },
  };
}

export function getTotalStats(monster: Monster): number {
  const s = monster.stats;
  return s.lif + s.pow + s.int + s.acc + s.def + s.spd;
}
