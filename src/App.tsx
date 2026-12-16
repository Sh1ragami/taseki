import { Fragment, Suspense, lazy, useState, useEffect, useMemo, useRef } from "react";
import {
  RefreshCw,
  ShieldAlert,
  Briefcase,
  Dumbbell,
  ArrowLeft,
  ShoppingBag,
  Coins,
  Sparkles,
  BarChart3,
  Award,
  Swords,
  GitCommit,
  GitPullRequest,
  CircleCheck,
  Settings,
} from "lucide-react";
import { audio } from "./utils/audio";
import { generateMonster, getMockRepositories, getModelPathForLanguage } from "./utils/monster";
import type { Monster, MonsterStats } from "./utils/monster";
import { MonsterRenderer, preloadMonsterModel, renderMonsterModelThumbnail } from "./components/MonsterRenderer";
import { AnimatedTitleLogo } from "./components/AnimatedTitleLogo";
import { MonsterMotionShowcase } from "./components/MonsterMotionShowcase";
import { ShopItemVisual } from "./components/ShopItemVisual";
import { BarnInteriorScene } from "./components/BarnInteriorScene";
import { GuildPlazaScene } from "./components/GuildPlazaScene";

const BattleArena = lazy(() => import("./components/BattleArena").then((m) => ({ default: m.BattleArena })));
const PromotionBoard = lazy(() => import("./components/PromotionBoard").then((m) => ({ default: m.PromotionBoard })));
const RewardsPanel = lazy(() => import("./components/RewardsPanel").then((m) => ({ default: m.RewardsPanel })));
const WardrobePanel = lazy(() => import("./components/WardrobePanel").then((m) => ({ default: m.WardrobePanel })));
const EquipmentShopPanel = lazy(() => import("./components/EquipmentShopPanel").then((m) => ({ default: m.EquipmentShopPanel })));
const CasinoHighLow = lazy(() => import("./components/CasinoHighLow").then((m) => ({ default: m.CasinoHighLow })));
const CommitTreeTrainer = lazy(() => import("./components/CommitTreeTrainer").then((m) => ({ default: m.CommitTreeTrainer })));
import {
  DEFAULT_UNLOCKED_EQUIPMENT_IDS,
  EQUIPMENT_CATALOG,
  type EquipmentItem,
  type EquipmentSlot,
} from "./utils/equipment";
import {
  BATTLE_ART_STYLES,
  TRAINING_EQUIP_MILESTONES,
  loadEquippedBattleArt,
  saveEquippedBattleArt,
  type BattleArtId,
} from "./utils/battleArts";
import { renderSettingsGear3D } from "./utils/equipment3d";
import { DEFAULT_BATTLE_RECORD } from "./utils/battle";
import type { BattleRecord, RivalEntry } from "./utils/battle";
import { ACHIEVEMENTS } from "./utils/rewards";
import type { AchievementContext, AchievementDef } from "./utils/rewards";
import { invoke } from "@tauri-apps/api/core";

const TypewriterText: React.FC<{
  text: string;
  speed?: number;
  onComplete?: () => void;
}> = ({ text, speed = 40, onComplete }) => {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    setDisplayedText("");
    let index = 0;
    const interval = setInterval(() => {
      if (index < text.length) {
        const char = text[index];
        setDisplayedText((prev) => prev + char);
        
        // Play typing audio sound if not spaces
        if (char !== " " && char !== "　" && char !== "\n" && char !== "," && char !== "." && char !== "!" && char !== "?") {
          audio.playTextChar();
        }
        
        index++;
      } else {
        clearInterval(interval);
        if (onComplete) onComplete();
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, onComplete]);

  return <span>{displayedText}</span>;
};

const GithubIcon = () => (
  <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

type Screen = "TITLE" | "AUTH" | "SUMMON" | "RANCH" | "RETIRED" | "HOF" | "HELP" | "DEV";

interface SaveSlotData {
  slotId: number;
  updatedAt: string;
  monster: Monster | null;
  week: number;
  month: number;
  year: number;
  logs: string[];
  gold: number;
  inventory: Record<string, number>;
  usedIssueNumbers?: number[];
  usedCommitShas?: string[];
  usedPullNumbers?: number[];
  battleRecord?: BattleRecord;
  promoTagline?: string;
  claimedAchievements?: string[];
  equippedTitle?: string;
  totalShares?: number;
}

interface RetiredMonster {
  id: string;
  name: string;
  repoOwner: string;
  repoName: string;
  species: string;
  language: string;
  stats: MonsterStats;
  age: number;
  retiredDate: string;
  title: string;
  pixelGrid?: string[][];
  primaryColor?: string;
  secondaryColor?: string;
}

// Generate mock issues for repository integration
function generateMockIssues(owner: string, repo: string) {
  return [
    {
      number: 101,
      title: `[Enhancement] ${repo} のパフォーマンス最適化とメモリー軽量化`,
      body: "定期的なガーベジコレクションとキャッシングの改善を行うお仕事です。",
      created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      user: { login: owner || "contributor" },
      html_url: `https://github.com/${owner}/${repo}/issues/101`
    },
    {
      number: 102,
      title: `[Bug] ${repo} で特定の入力時に予期せぬエラーが発生する問題を修正`,
      body: "境界値のチェックと例外ハンドリングの強化を行うお仕事です。",
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      user: { login: owner || "tester" },
      html_url: `https://github.com/${owner}/${repo}/issues/102`
    },
    {
      number: 103,
      title: `[Docs] ${repo} のドキュメントおよびAPIサンプルの拡充`,
      body: "初心者向けチュートリアルとREADMEの整備を行うお仕事です。",
      created_at: new Date(Date.now() - 86400000 * 5).toISOString(),
      user: { login: owner || "writer" },
      html_url: `https://github.com/${owner}/${repo}/issues/103`
    },
    {
      number: 104,
      title: `[Feature] ${repo} にダークモード/テーマ切替機能を実装`,
      body: "UIの視認性向上のためのテーマ対応を行うお仕事です。",
      created_at: new Date(Date.now() - 86400000 * 1).toISOString(),
      user: { login: owner || "designer" },
      html_url: `https://github.com/${owner}/${repo}/issues/104`
    },
    {
      number: 105,
      title: `[Refactor] ${repo} のレガシーモジュールのリファクタリング`,
      body: "コードの可読性と保守性を高めるためコード構造を改善するお仕事です。",
      created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      user: { login: owner || "architect" },
      html_url: `https://github.com/${owner}/${repo}/issues/105`
    }
  ];
}

// Generate mock commits for repository integration
function generateMockCommits(owner: string, _repo: string) {
  return [
    {
      sha: "a1b2c3d4e5f67890123456789abcdef012345678",
      commit: {
        message: "fix: バグ修正とエッジケースのハンドリングを追加",
        author: { name: owner || "Developer", date: new Date(Date.now() - 3600000 * 5).toISOString() }
      },
      stats: { additions: 42, deletions: 12 }
    },
    {
      sha: "b2c3d4e5f67890123456789abcdef0123456789a",
      commit: {
        message: "feat: コアエンジンの新モジュール実装と機能拡張",
        author: { name: owner || "Developer", date: new Date(Date.now() - 3600000 * 12).toISOString() }
      },
      stats: { additions: 180, deletions: 5 }
    },
    {
      sha: "c3d4e5f67890123456789abcdef0123456789ab2",
      commit: {
        message: "refactor: ディレクトリ構造の整理とロジックの最適化",
        author: { name: owner || "Maintainer", date: new Date(Date.now() - 3600000 * 24).toISOString() }
      },
      stats: { additions: 60, deletions: 95 }
    },
    {
      sha: "d4e5f67890123456789abcdef0123456789ab2c3",
      commit: {
        message: "perf: レンダリングループの高速化とキャッシュ効率向上",
        author: { name: owner || "Optimizer", date: new Date(Date.now() - 3600000 * 36).toISOString() }
      },
      stats: { additions: 35, deletions: 20 }
    },
    {
      sha: "e5f67890123456789abcdef0123456789ab2c3d4",
      commit: {
        message: "test: 単体テストとCI統合ワークフローの拡充",
        author: { name: owner || "Tester", date: new Date(Date.now() - 3600000 * 48).toISOString() }
      },
      stats: { additions: 90, deletions: 10 }
    }
  ];
}

// Generate mock pull requests for repository integration
function generateMockPulls(owner: string, repo: string) {
  return [
    {
      number: 201,
      title: "feat: 次世代アーキテクチャへの全面リニューアル",
      body: "大幅な機能拡張と拡張性の向上を実現する大型Pull Requestです。",
      state: "open",
      user: { login: owner || "lead-dev" },
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
      html_url: `https://github.com/${owner}/${repo}/pull/201`
    },
    {
      number: 202,
      title: "refactor: 非同期処理の刷新と安定性向上のPR",
      body: "並行処理とエラーリカバリを強化するPRです。",
      state: "open",
      user: { login: owner || "core-member" },
      created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
      html_url: `https://github.com/${owner}/${repo}/pull/202`
    },
    {
      number: 203,
      title: "security: セキュリティ脆弱性の修正とライブラリ更新",
      body: "安全性を大幅に高める重要なセキュリティ強化PRです。",
      state: "closed",
      user: { login: owner || "sec-team" },
      created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
      html_url: `https://github.com/${owner}/${repo}/pull/203`
    }
  ];
}

export default function App() {
  // Game screens
  const [screen, setScreen] = useState<Screen>("TITLE");

  const summonTimeoutsRef = useRef<any[]>([]);
  const clearSummonTimeouts = () => {
    summonTimeoutsRef.current.forEach((t) => clearTimeout(t));
    summonTimeoutsRef.current = [];
  };
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [summonConfirmRepo, setSummonConfirmRepo] = useState<any | null>(null);
  const [summonConfirmMonster, setSummonConfirmMonster] = useState<Monster | null>(null);

  const changeScreen = (nextScreen: Screen) => {
    const isPreGame = (screen === "TITLE" && nextScreen === "AUTH") || (screen === "AUTH" && nextScreen === "TITLE");
    if (isPreGame) {
      setScreen(nextScreen);
    } else {
      setIsTransitioning(true);
      setTimeout(() => {
        setScreen(nextScreen);
        setTimeout(() => {
          setIsTransitioning(false);
        }, 100);
      }, 400);
    }
  };

  const changeRanchSubScreen = (
    nextSub: "TRAIN" | "SHRINE" | "COLLECTION" | "STATUS" | "SHOP" | "BATTLE" | "PROMOTE" | "REWARDS" | "WARDROBE" | "CASINO" | null,
    instant?: boolean
  ) => {
    const applySwitch = () => {
      if (nextSub === null) {
        if (ranchSubScreen === "TRAIN") {
          setRanchMenuTab("SCHEDULE");
        } else {
          setRanchMenuTab("MAIN");
        }
      }
      setRanchSubScreen(nextSub);
      if (nextSub !== "TRAIN") {
        setTrainMenu("MAIN");
        setIsTrainPanelOpen(false);
      } else {
        setIsTrainPanelOpen(false);
      }
      if (nextSub === "SHRINE") {
        setShrineTab("MENU");
      }
    };

    if (instant) {
      applySwitch();
      return;
    }

    setIsTransitioning(true);
    setTimeout(() => {
      applySwitch();
      setTimeout(() => {
        setIsTransitioning(false);
      }, 100);
    }, 320);
  };

  // Audio state
  const [isMuted, setIsMuted] = useState(false);
  const [isBgmOn, setIsBgmOn] = useState(false);

  // GitHub / Repo selection state
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [repos, setRepos] = useState<any[]>([]);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [repoError, setRepoError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [githubPat, setGithubPat] = useState("");
  const [localRepoPath, setLocalRepoPath] = useState("");
  const [localRepos, setLocalRepos] = useState<any[]>([]);
  const [isScanningLocal, setIsScanningLocal] = useState(false);
  const [summonSourceTab, setSummonSourceTab] = useState<"LOCAL" | "GITHUB" | "DEMO">("LOCAL");

  // Multi Save Slot State
  const [currentSlotId, setCurrentSlotId] = useState<number>(1);
  const [saveSlots, setSaveSlots] = useState<Record<number, SaveSlotData | null>>({
    1: null,
    2: null,
    3: null
  });
  const [selectedSlotForNewGame, setSelectedSlotForNewGame] = useState<number | null>(null);
  const [selectedSlotDetail, setSelectedSlotDetail] = useState<number | null>(null);

  // GitHub OAuth States
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem("github_access_token") || "");
  const [githubUser, setGithubUser] = useState<any | null>(null);
  const [isExchangingCode, setIsExchangingCode] = useState(false);

  // Monster / Ranch state
  const [monster, setMonster] = useState<Monster | null>(null);
  const [currentWeek, setCurrentWeek] = useState(1);
  const [currentMonth, setCurrentMonth] = useState(1);
  const [currentYear, setCurrentYear] = useState(1001);
  const [logs, setLogs] = useState<string[]>([]);
  const [gold, setGold] = useState(2000);
  
  // Ranch sub-screen transitions (Defaulting to null to stay clean at start)
  const [ranchSubScreen, setRanchSubScreen] = useState<"TRAIN" | "SHRINE" | "COLLECTION" | "STATUS" | "SHOP" | "BATTLE" | "PROMOTE" | "REWARDS" | "WARDROBE" | "CASINO" | null>(null);
  const [trainMenu, setTrainMenu] = useState<"MAIN" | "WORK" | "TRAIN_SELECT">("MAIN");
  const [isTrainPanelOpen, setIsTrainPanelOpen] = useState(false);
  const [_ranchMenuTab, setRanchMenuTab] = useState<"MAIN" | "SCHEDULE">("MAIN");
  const [exploreZone, setExploreZone] = useState<"TOWN_VIEW" | "RANCH_VIEW" | "ARENA_VIEW">("RANCH_VIEW");
  const [isPanningZone, setIsPanningZone] = useState(false);
  const panZoneTimerRef = useRef<number | null>(null);
  const switchExploreZone = (nextZone: "TOWN_VIEW" | "RANCH_VIEW" | "ARENA_VIEW") => {
    setExploreZone((current) => {
      if (current === nextZone) return current;
      setIsPanningZone(true);
      if (panZoneTimerRef.current) window.clearTimeout(panZoneTimerRef.current);
      panZoneTimerRef.current = window.setTimeout(() => {
        setIsPanningZone(false);
        panZoneTimerRef.current = null;
      }, 480);
      return nextZone;
    });
  };
  const [isBarnMenuOpen, setIsBarnMenuOpen] = useState(false);
  const [unlockedEquipmentIds, setUnlockedEquipmentIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("repofarm_unlocked_equipment_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return Array.from(new Set([...DEFAULT_UNLOCKED_EQUIPMENT_IDS, ...parsed]));
        }
      }
    } catch {
      // ignore
    }
    return DEFAULT_UNLOCKED_EQUIPMENT_IDS;
  });
  const [equippedBattleArt, setEquippedBattleArt] = useState<BattleArtId>(() => loadEquippedBattleArt());
  const handleSelectBattleArt = (artId: BattleArtId) => {
    setEquippedBattleArt(artId);
    saveEquippedBattleArt(artId);
  };
  const [isShopCardOpen, setIsShopCardOpen] = useState(false);
  const [casinoGame, setCasinoGame] = useState<"HALL" | "HIGHLOW" | "SLOT" | "QUIZ">("HALL");
  const settingsGearUrl = useMemo(() => renderSettingsGear3D(), []);
  const prevScreenRef = useRef<"TITLE" | "AUTH" | "SUMMON" | "RANCH" | "RETIRED" | "DEV">("TITLE");

  // Preload ONLY the currently active monster GLB into LRU RAM cache (avoids OOM from loading all 7 huge GLBs!)
  useEffect(() => {
    if (!monster) return;
    preloadMonsterModel(monster.modelPath || getModelPathForLanguage(monster.language));
  }, [monster?.modelPath, monster?.language]);
  const [enteredFromBarn, setEnteredFromBarn] = useState(false);
  const [zoomTransition, setZoomTransition] = useState<{
    originX: number;
    originY: number;
    phase: "DIVING" | "SETTLING";
  } | null>(null);
  const [titleDivePhase, setTitleDivePhase] = useState<"IDLE" | "FADING_OUT">("IDLE");

  const startTitleDiveToGrove = () => {
    if (titleDivePhase !== "IDLE") return;
    playConfirm();
    setTitleDivePhase("FADING_OUT");
    setTimeout(() => {
      changeScreen("AUTH");
      setTitleDivePhase("IDLE");
    }, 240);
  };

  const enterSpot = (
    originX: number,
    originY: number,
    onArrive: () => void,
    surface: "dirt" | "gravel" | "door" = "dirt"
  ) => {
    if (zoomTransition) return;
    if (!isMuted) {
      audio.playConfirm();
      audio.playFootsteps(surface);
    }
    setIsBagOpen(false);
    setSelectedItemToThrow(null);
    // Phase 1: Deep smooth zoom into the chosen landmark while fading smoothly into dark veil
    setZoomTransition({ originX, originY, phase: "DIVING" });
    setTimeout(() => {
      // Swap destination screen cleanly while fully veiled (zero snap-back!)
      onArrive();
      // Phase 2: Gently settle destination from subtle zoom-in to 1.0 as veil lifts
      setZoomTransition({ originX: 50, originY: 50, phase: "SETTLING" });
      setTimeout(() => {
        setZoomTransition(null);
      }, 420);
    }, 440);
  };

  // Automatic Per-Zone Musical BGM & Subtle Ambience Switcher (No fireplace in Barn!)
  useEffect(() => {
    if (isMuted) {
      audio.setAmbience(null);
      audio.setZoneBgm(null);
      return;
    }

    // 1. Dedicated Musical BGM per Zone (gentle volume so SFX stand out crisply)
    if (screen !== "SUMMON") {
      audio.stopSummonBgm();
    }
    if (screen === "SUMMON" || ranchSubScreen === "SHRINE") {
      audio.setZoneBgm(null);
    } else if (ranchSubScreen === "CASINO") {
      audio.setZoneBgm("casino");
    } else if (ranchSubScreen === "SHOP") {
      audio.setZoneBgm("shop");
    } else if (
      ranchSubScreen === "BATTLE" ||
      (screen === "RANCH" && ranchSubScreen === null && exploreZone === "ARENA_VIEW")
    ) {
      audio.setZoneBgm("arena");
    } else if (
      ranchSubScreen === "PROMOTE" ||
      (screen === "RANCH" && ranchSubScreen === null && exploreZone === "TOWN_VIEW")
    ) {
      audio.setZoneBgm("town");
    } else {
      // My Ranch, Barn Interior, Training, Title & Forest Grove
      audio.setZoneBgm("ranch");
    }

    // 2. Subtle Environmental Ambience (Fireplace in Barn removed!)
    if (screen === "SUMMON" || ranchSubScreen === "SHRINE") {
      audio.setAmbience("shrine");
    } else if (
      isBarnMenuOpen ||
      (enteredFromBarn && (ranchSubScreen === "STATUS" || ranchSubScreen === "REWARDS" || ranchSubScreen === "WARDROBE")) ||
      ranchSubScreen === "BATTLE" ||
      ranchSubScreen === "SHOP" ||
      ranchSubScreen === "CASINO"
    ) {
      audio.setAmbience(null);
    } else if (
      ranchSubScreen === "PROMOTE" ||
      (screen === "RANCH" && ranchSubScreen === null && exploreZone !== "RANCH_VIEW")
    ) {
      audio.setAmbience("town");
    } else {
      audio.setAmbience("ranch");
    }
  }, [screen, ranchSubScreen, exploreZone, isBarnMenuOpen, enteredFromBarn, isMuted]);

  // Second-semester features: Battle, Promotion, Rewards state
  const [battleRecord, setBattleRecord] = useState<BattleRecord>(DEFAULT_BATTLE_RECORD);
  const [promoTagline, setPromoTagline] = useState("");
  const [claimedAchievements, setClaimedAchievements] = useState<string[]>([]);
  const [equippedTitle, setEquippedTitle] = useState("見習いブリーダー");
  const [totalShares, setTotalShares] = useState(0);

  // Repository-integrated Work and Training state
  const [usedIssueNumbers, setUsedIssueNumbers] = useState<number[]>([]);
  const [usedCommitShas, setUsedCommitShas] = useState<string[]>([]);
  const [usedPullNumbers, setUsedPullNumbers] = useState<number[]>([]);

  const [repoIssues, setRepoIssues] = useState<any[]>([]);
  const [repoCommits, setRepoCommits] = useState<any[]>([]);
  const [repoPulls, setRepoPulls] = useState<any[]>([]);
  const [isLoadingRepoData, setIsLoadingRepoData] = useState(false);

  // Startup-only transient Git sync notification toast on My Ranch
  const [gitSyncToast, setGitSyncToast] = useState<{
    text: string;
    hasTrainDiff: boolean;
    fading: boolean;
  } | null>(null);
  const hasShownStartupGitToastRef = useRef(false);
  const gitToastTimersRef = useRef<number[]>([]);

  const [workTab, setWorkTab] = useState<"SELECT_ISSUE" | "CREATE_ISSUE">("SELECT_ISSUE");
  const [trainTab, setTrainTab] = useState<"COMMIT" | "PR">("COMMIT");

  const [newIssueTitle, setNewIssueTitle] = useState("");
  const [newIssueBody, setNewIssueBody] = useState("");
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);

  // Inventory and Thrown Items
  const [inventory, setInventory] = useState<Record<string, number>>({
    COFFEE: 1,
    ENERGY_DRINK: 0,
    PIZZA: 0,
    BANANA: 0
  });
  const [thrownItem, setThrownItem] = useState<"COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA" | null>(null);
  const [thrownItemTarget, setThrownItemTarget] = useState<{ x: number; z: number } | null>(null);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [selectedItemToThrow, setSelectedItemToThrow] = useState<"COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA" | null>(null);
  const [thrownItemId, setThrownItemId] = useState<number>(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [selectedShopItem, setSelectedShopItem] = useState<"COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA">("COFFEE");

  useEffect(() => {
    if (!selectedItemToThrow) return;

    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, [selectedItemToThrow]);
  
  // Shrine tabs within the shrine subscreen
  const [shrineTab, setShrineTab] = useState<"MENU" | "RECONSTRUCT" | "MANAGE" | "SUMMON_SELECT">("MENU");

  // Selected Monster for Release / Swap Management grid
  const [selectedManageItem, setSelectedManageItem] = useState<{
    isActive: boolean;
    isHibernating?: boolean;
    id: string;
    name: string;
    species: string;
    language: string;
    modelPath?: string;
    stats: MonsterStats;
    pixelGrid?: string[][];
    primaryColor?: string;
    secondaryColor?: string;
    fullMonster?: Monster & { hibId?: string };
  } | null>(null);
  const [hibernatingMonsters, setHibernatingMonsters] = useState<Array<Monster & { hibId: string }>>([]);
  const [manageThumbs, setManageThumbs] = useState<Record<string, string>>({});

  // System Menu Modal State
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  // Animation states for training
  const [trainingState, setTrainingState] = useState<"idle" | "work" | "sleep" | "dead">("idle");
  const [currentActionType, setCurrentActionType] = useState<"TRAIN" | "FEED" | "REST" | null>(null);
  const [isActionActive, setIsActionActive] = useState(false);

  // Smooth Keyboard (ArrowLeft / ArrowRight) spatial zone navigation when on the 3-zone overworld
  useEffect(() => {
    if (screen !== "RANCH" || ranchSubScreen !== null || isBarnMenuOpen || isActionActive || isMenuOpen) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      if (e.key === "ArrowLeft") {
        if (exploreZone === "ARENA_VIEW") { playSelect(); switchExploreZone("RANCH_VIEW"); }
        else if (exploreZone === "RANCH_VIEW") { playSelect(); switchExploreZone("TOWN_VIEW"); }
      } else if (e.key === "ArrowRight") {
        if (exploreZone === "TOWN_VIEW") { playSelect(); switchExploreZone("RANCH_VIEW"); }
        else if (exploreZone === "RANCH_VIEW") { playSelect(); switchExploreZone("ARENA_VIEW"); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, ranchSubScreen, exploreZone, isBarnMenuOpen, isActionActive, isMenuOpen]);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    const loadAllSlots = async () => {
      const slots: Record<number, SaveSlotData | null> = { 1: null, 2: null, 3: null };
      for (const id of [1, 2, 3]) {
        try {
          const data = await invoke<string>("load_game", { slot: id });
          if (data && data.trim()) {
            slots[id] = JSON.parse(data);
            continue;
          }
        } catch {
          // Web mode fallback below
        }
        try {
          const localData = localStorage.getItem(`taseki_save_slot_${id}`);
          if (localData && localData.trim()) {
            slots[id] = JSON.parse(localData);
          }
        } catch (e) {
          console.log(`Slot ${id} is empty or failed to load`, e);
        }
      }
      setSaveSlots(slots);
    };

    loadAllSlots();

    const savedHof = localStorage.getItem("mf_hof");
    if (savedHof) {
      try {
        setHallOfFame(JSON.parse(savedHof));
      } catch (e) {
        console.error("Failed to load Hall of Fame", e);
      }
    }

    const savedHibernating = localStorage.getItem("mf_hibernating");
    if (savedHibernating) {
      try {
        setHibernatingMonsters(JSON.parse(savedHibernating));
      } catch (e) {
        console.error("Failed to load Hibernating Monsters", e);
      }
    }

    const activeSlotIdStr = localStorage.getItem("mf_active_slot_id");
    if (activeSlotIdStr) {
      const activeId = parseInt(activeSlotIdStr, 10);
      if (activeId >= 1 && activeId <= 3) {
        setCurrentSlotId(activeId);
      }
    }

    return () => {
      clearSummonTimeouts();
    };
  }, []);

  const startNewGameInSlot = (slotId: number | null) => {
    const targetSlot = slotId || selectedSlotForNewGame || 1;
    setCurrentSlotId(targetSlot);
    localStorage.setItem("mf_active_slot_id", String(targetSlot));
    setMonster(null);
    setCurrentWeek(1);
    setCurrentMonth(1);
    setCurrentYear(1001);
    setLogs(["[SYSTEM] 新しいゲームを開始しました。神殿でモンスターを召喚してください。"]);
    setGold(2000);
    setInventory({ COFFEE: 1, ENERGY_DRINK: 0, PIZZA: 0, BANANA: 0 });
    setUsedIssueNumbers([]);
    setUsedCommitShas([]);
    setUsedPullNumbers([]);
    setBattleRecord(DEFAULT_BATTLE_RECORD);
    setPromoTagline("");
    setClaimedAchievements([]);
    setEquippedTitle("見習いブリーダー");
    setTotalShares(0);
    setSelectedSlotForNewGame(null);
    changeScreen("RANCH");
    changeRanchSubScreen("SHRINE");
  };

  // Slack-off / Scold prompt overlay
  const [slackOffEvent, setSlackOffEvent] = useState<{
    type: string;
    penalty: number;
  } | null>(null);

  // Hall of Fame
  const [hallOfFame, setHallOfFame] = useState<RetiredMonster[]>([]);

  // Render real 3D GLB portrait thumbnails & auto-select first monster when opening Shrine MANAGE
  useEffect(() => {
    if (ranchSubScreen !== "SHRINE" || shrineTab !== "MANAGE") return;

    if (!selectedManageItem) {
      if (monster) {
        setSelectedManageItem({
          isActive: true,
          isHibernating: false,
          id: "active",
          name: monster.name,
          species: monster.species,
          language: monster.language,
          modelPath: monster.modelPath || getModelPathForLanguage(monster.language),
          stats: monster.stats,
          pixelGrid: monster.pixelGrid,
          primaryColor: monster.primaryColor,
          secondaryColor: monster.secondaryColor,
          fullMonster: monster,
        });
      } else if (hibernatingMonsters.length > 0) {
        const hm = hibernatingMonsters[0];
        setSelectedManageItem({
          isActive: false,
          isHibernating: true,
          id: hm.hibId,
          name: hm.name,
          species: hm.species,
          language: hm.language,
          modelPath: hm.modelPath || getModelPathForLanguage(hm.language),
          stats: hm.stats,
          pixelGrid: hm.pixelGrid,
          primaryColor: hm.primaryColor,
          secondaryColor: hm.secondaryColor,
          fullMonster: hm,
        });
      } else if (hallOfFame.length > 0) {
        const hf = hallOfFame[0];
        setSelectedManageItem({
          isActive: false,
          isHibernating: false,
          id: hf.id,
          name: hf.name,
          species: hf.species,
          language: hf.language,
          modelPath: getModelPathForLanguage(hf.language),
          stats: hf.stats,
          pixelGrid: hf.pixelGrid,
          primaryColor: hf.primaryColor,
          secondaryColor: hf.secondaryColor,
        });
      }
    }

    const paths = new Set<string>();
    if (monster) paths.add(monster.modelPath || getModelPathForLanguage(monster.language));
    hibernatingMonsters.forEach((hm) => paths.add(hm.modelPath || getModelPathForLanguage(hm.language)));
    hallOfFame.forEach((hf) => paths.add(getModelPathForLanguage(hf.language)));

    let cancelled = false;
    (async () => {
      for (const p of paths) {
        if (cancelled) break;
        const url = await renderMonsterModelThumbnail(p);
        if (!cancelled && url) {
          setManageThumbs((prev) => (prev[p] === url ? prev : { ...prev, [p]: url }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ranchSubScreen, shrineTab, monster, hibernatingMonsters, hallOfFame]);

  // Summon flow step states
  const [summonStep, setSummonStep] = useState<"BEFORE_TALK" | "SPAWNING" | "ANNOUNCE_MONSTER" | "AFTER_TALK" | "NAMING_PROMPT">("BEFORE_TALK");
  const [tempSummonedMonster, setTempSummonedMonster] = useState<Monster | null>(null);
  const [summonName, setSummonName] = useState("");

  // Dummy read to satisfy TS6133
  if (githubUser) {
    console.log("Logged in user:", githubUser.login);
  }

  // Sound triggers
  const playSelect = () => { if (!isMuted) audio.playSelect(); };
  const playConfirm = () => { if (!isMuted) audio.playConfirm(); };
  const playCancel = () => { if (!isMuted) audio.playCancel(); };


  const loadSlotAndPlay = (slotId: number) => {
    playConfirm();
    setCurrentSlotId(slotId);
    localStorage.setItem("mf_active_slot_id", String(slotId));
    const slot = saveSlots[slotId];

    if (slot && slot.monster && slot.monster.name && slot.monster.species) {
      // Sanitize loaded monster data with safe fallbacks
      const safeMonster: Monster = {
        ...slot.monster,
        weight: slot.monster.weight ?? 0,
        loyalty: slot.monster.loyalty ?? 100,
        stats: slot.monster.stats || {
          life: 100, pow: 100, int: 100, ski: 100, spd: 100, def: 100, pop: 50, loyalty: 100
        }
      };

      setMonster(safeMonster);
      setCurrentWeek(slot.week || 1);
      setCurrentMonth(slot.month || 1);
      setCurrentYear(slot.year || 1001);
      setLogs(slot.logs || []);
      setGold(slot.gold !== undefined ? slot.gold : 2000);
      setInventory(slot.inventory || { COFFEE: 1, ENERGY_DRINK: 0, PIZZA: 0, BANANA: 0 });
      setUsedIssueNumbers(slot.usedIssueNumbers || []);
      setUsedCommitShas(slot.usedCommitShas || []);
      setUsedPullNumbers(slot.usedPullNumbers || []);
      setBattleRecord(slot.battleRecord || DEFAULT_BATTLE_RECORD);
      setPromoTagline(slot.promoTagline || "");
      setClaimedAchievements(slot.claimedAchievements || []);
      setEquippedTitle(slot.equippedTitle || "見習いブリーダー");
      setTotalShares(slot.totalShares || 0);
      
      changeScreen("RANCH");
      changeRanchSubScreen(null);
    } else {
      // If monster is missing or data is empty/corrupted, initialize slot and transition to Shrine to summon
      startNewGameInSlot(slotId);
      changeScreen("RANCH");
      changeRanchSubScreen("SHRINE");
    }
  };

  const handleDeleteSlot = async (slotId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const slot = saveSlots[slotId];
    if (!slot || !slot.monster) return;
    const confirmDelete = window.confirm(`スロット ${slotId}（${slot.monster.name}）のセーブデータを削除しますか？ この操作は取り消せません。`);
    if (!confirmDelete) return;

    playCancel();
    try {
      localStorage.removeItem(`taseki_save_slot_${slotId}`);
      setSaveSlots((prev) => ({ ...prev, [slotId]: null }));
      if (currentSlotId === slotId && monster) {
        setMonster(null);
      }
      await invoke("save_game", { slot: slotId, data: "" });
    } catch (err) {
      console.log("Web/fallback slot delete:", err);
    }
  };

  const changeSummonStep = (nextStep: typeof summonStep) => {
    setSummonStep(nextStep);
  };

  const startReconstructSequence = () => {
    playConfirm();
    clearSummonTimeouts();
    changeSummonStep("SPAWNING");
    if (!isMuted) {
      audio.playSummon();
      audio.startSummonBgm();
    }

    const t1 = setTimeout(() => {
      setSummonStep("ANNOUNCE_MONSTER");
      
      const t2 = setTimeout(() => {
        if (!isMuted) {
          audio.stopSummonBgm();
        }
        changeSummonStep("AFTER_TALK");
      }, 2200);
      summonTimeoutsRef.current.push(t2);
    }, 5200);
    summonTimeoutsRef.current.push(t1);
  };

  const handleSkipSummon = () => {
    playConfirm();
    clearSummonTimeouts();
    if (!isMuted) {
      audio.stopSummonBgm();
    }
    changeSummonStep("AFTER_TALK");
  };

  const transitionToNamingPrompt = () => {
    playConfirm();
    changeSummonStep("NAMING_PROMPT");
  };

  const handleCompleteNaming = () => {
    if (!tempSummonedMonster) return;
    playConfirm();

    const finalMonster = {
      ...tempSummonedMonster,
      name: summonName.trim() || tempSummonedMonster.name
    };

    // Preserve previous active monster in Shrine hibernation slot instead of deleting it!
    if (monster) {
      const archivedPrev: Monster & { hibId: string } = {
        ...monster,
        hibId: `hib_${Date.now()}_${monster.name}`,
      };
      setHibernatingMonsters((prev) => {
        const next = [archivedPrev, ...prev.filter((m) => m.hibId !== archivedPrev.hibId)];
        localStorage.setItem("mf_hibernating", JSON.stringify(next));
        return next;
      });
    }

    setMonster(finalMonster);
    const birthLogs = monster
      ? [
          `円盤石から ${finalMonster.species} ${finalMonster.name} が誕生！`,
          `前の相棒 ${monster.name} は神殿の控え（冬眠）スロットに保管されました。`,
        ]
      : [`円盤石から ${finalMonster.species} ${finalMonster.name} が誕生！`];
    saveGame(finalMonster, 1, 1, 1, birthLogs);

    if (!isMuted) {
      audio.stopSummonBgm();
    }
    setTempSummonedMonster(null);
    setExploreZone("RANCH_VIEW");
    changeScreen("RANCH");
    changeRanchSubScreen(null); // Go to main ranch screen, navigation unselected
  };

  const fetchGithubUserData = async (tokenString: string, shouldTransition = false) => {
    setIsLoadingRepos(true);
    try {
      const userRes = await fetch("https://api.github.com/user", {
        headers: { Authorization: `Bearer ${tokenString}` }
      });
      if (userRes.ok) {
        const userData = await userRes.json();
        setGithubUser(userData);
        
        const reposRes = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
          headers: { Authorization: `Bearer ${tokenString}` }
        });
        if (reposRes.ok) {
          const reposData = await reposRes.json();
          setRepos(reposData);
          if (shouldTransition) {
            startNewGameInSlot(selectedSlotForNewGame);
            changeScreen("RANCH");
            changeRanchSubScreen(null);
          }
        } else {
          setRepoError("リポジトリ一覧の取得に失敗しました。");
        }
      } else {
        localStorage.removeItem("github_access_token");
        setAccessToken("");
        setRepoError("GitHubセッションが満了しました。再ログインしてください。");
      }
    } catch (err) {
      console.error(err);
      setRepoError("API通信エラーが発生しました。");
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const fetchGithubRepos = async (searchUser: string, tokenVal: string) => {
    if (!searchUser.trim()) return;
    setIsLoadingRepos(true);
    setRepoError("");
    try {
      const headers: any = {};
      if (tokenVal) headers.Authorization = `Bearer ${tokenVal}`;
      
      const res = await fetch(`https://api.github.com/users/${searchUser}/repos?per_page=100&sort=updated`, { headers });
      if (res.ok) {
        const data = await res.json();
        setRepos(data);
        startNewGameInSlot(selectedSlotForNewGame);
        changeScreen("RANCH");
        changeRanchSubScreen(null);
      } else {
        setRepoError(`ユーザー @${searchUser} が見つからないか、公開リポジトリを取得できません。`);
        if (!isMuted) audio.playError();
      }
    } catch (err) {
      console.error(err);
      setRepoError("API通信に失敗しました。オフラインカートリッジを使用します。");
      setRepos(getMockRepositories());
      startNewGameInSlot(selectedSlotForNewGame);
      changeScreen("RANCH");
      changeRanchSubScreen(null);
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const fetchReposWithPat = async () => {
    if (!githubPat) return;
    setIsLoadingRepos(true);
    setRepoError("");
    playConfirm();
    try {
      const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
        headers: {
          Authorization: `Bearer ${githubPat}`,
          Accept: "application/vnd.github.v3+json"
        }
      });
      if (!res.ok) {
        throw new Error("GitHubトークンが無効であるか、接続に失敗しました。");
      }
      const data = await res.json();
      setRepos(data);
      setAccessToken(githubPat);
      localStorage.setItem("github_access_token", githubPat);
      
      startNewGameInSlot(selectedSlotForNewGame);
      changeScreen("RANCH");
      changeRanchSubScreen("SHRINE");
    } catch (e) {
      setRepoError(String(e));
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const summonFromLocalRepo = async () => {
    if (!localRepoPath) return;
    setIsLoadingRepos(true);
    setRepoError("");
    playConfirm();
    try {
      const info = await invoke<any>("get_local_repo_info", { path: localRepoPath });
      setRepos([info]);
      startNewGameInSlot(selectedSlotForNewGame);
      changeScreen("RANCH");
      changeRanchSubScreen("SHRINE");
    } catch (e) {
      setRepoError(String(e));
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const scanLocalRepos = async () => {
    setIsScanningLocal(true);
    setRepoError("");
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) {
      setLocalRepos([]);
      setRepoError("ブラウザ版ではローカル自動検索が使えません（デスクトップ版 `npm run tauri dev` で利用可能／上の「GitHub」タブから召喚できます）");
      setIsScanningLocal(false);
      return;
    }
    try {
      const list = await invoke<any[]>("find_local_repos");
      setLocalRepos(list);
    } catch (e) {
      console.error("Failed to scan local repos", e);
      setRepoError("ローカルリポジトリの自動検索に失敗しました。");
    } finally {
      setIsScanningLocal(false);
    }
  };

  const summonFromLocalRepoPath = async (repoPath: string) => {
    setIsLoadingRepos(true);
    setRepoError("");
    playConfirm();
    try {
      const info = await invoke<any>("get_local_repo_info", { path: repoPath });
      info.owner = { login: "local" };
      info.name = repoPath;
      const previewMonster = generateMonster(info);
      setSummonConfirmRepo(info);
      setSummonConfirmMonster(previewMonster);
    } catch (e) {
      setRepoError(String(e));
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const fetchGithubReposInShrine = async (patString: string) => {
    setIsLoadingRepos(true);
    setRepoError("");
    playConfirm();
    try {
      const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
        headers: {
          Authorization: `Bearer ${patString}`,
          Accept: "application/vnd.github.v3+json"
        }
      });
      if (!res.ok) {
        throw new Error("GitHubトークンが無効であるか、接続に失敗しました。");
      }
      const data = await res.json();
      setRepos(data);
      setAccessToken(patString);
      localStorage.setItem("github_access_token", patString);
    } catch (e) {
      setRepoError(String(e));
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  const useOfflineCartridges = () => {
    playConfirm();
    setRepos(getMockRepositories());
    startNewGameInSlot(selectedSlotForNewGame);
    changeScreen("RANCH");
    changeRanchSubScreen(null);
  };

  const handleSummon = (repo: any) => {
    playConfirm();
    const summoned = generateMonster(repo);
    setTempSummonedMonster(summoned);
    setSummonName("");
    setSummonStep("BEFORE_TALK");
    changeScreen("SUMMON");
    // Immediately start the summon animation sequence
    startReconstructSequence();
    
    setInventory({ COFFEE: 1, ENERGY_DRINK: 0, PIZZA: 0, BANANA: 0 });
    setThrownItem(null);
    
    setCurrentWeek(1);
    setCurrentMonth(1);
    setCurrentYear(1001);
    const startLog = `[YEAR 1001, MONTH 1, WEEK 1] 円盤石「${repo.name}」から ${summoned.species} ${summoned.name} が誕生！`;
    setLogs([startLog]);
  };

  // Swap a hibernating monster back into active ranch duty (preserving current active monster)
  const handleSwapHibernatingMonster = () => {
    if (!selectedManageItem || !selectedManageItem.isHibernating || !selectedManageItem.fullMonster) return;
    playConfirm();

    const returningHibId = selectedManageItem.id;
    const { hibId: _removedHibId, ...returningMonster } = selectedManageItem.fullMonster;
    setHibernatingMonsters((prev) => {
      const withoutReturning = prev.filter((m) => m.hibId !== returningHibId);
      const next = monster
        ? [{ ...monster, hibId: `hib_${Date.now()}_${monster.name}` }, ...withoutReturning]
        : withoutReturning;
      localStorage.setItem("mf_hibernating", JSON.stringify(next));
      return next;
    });

    setMonster(returningMonster);
    const swapLog = `[SYSTEM] 神殿の控えから ${returningMonster.name} を牧場へ呼び戻しました！`;
    const nextLogs = [swapLog, ...logs];
    setLogs(nextLogs);
    saveGame(returningMonster, currentWeek, currentMonth, currentYear, nextLogs);

    setActionMessage(`${returningMonster.name} を牧場へ呼び戻しました！`);
    setSelectedManageItem(null);
    setTimeout(() => setActionMessage(""), 2200);
  };

  // Release Selected Monster (Escape to the Wild Ocean)
  const handleReleaseMonster = () => {
    if (!selectedManageItem) return;
    
    const confirmRelease = window.confirm(`本当に ${selectedManageItem.name} をリポジトリの海へ逃がしますか？ この操作は取り消せません。`);
    if (!confirmRelease) return;

    playCancel();
    
    if (selectedManageItem.isActive) {
      setMonster(null);
      saveGame(null);
      const logMsg = `[SYSTEM] 育成中だった ${selectedManageItem.name} をリポジトリの海へ逃がしました。`;
      setLogs((prev) => [logMsg, ...prev]);
    } else if (selectedManageItem.isHibernating) {
      const updatedHib = hibernatingMonsters.filter((m) => m.hibId !== selectedManageItem.id);
      setHibernatingMonsters(updatedHib);
      localStorage.setItem("mf_hibernating", JSON.stringify(updatedHib));
      const logMsg = `[SYSTEM] 控え（冬眠中）だった ${selectedManageItem.name} をリポジトリの海へ逃がしました。`;
      setLogs((prev) => [logMsg, ...prev]);
    } else {
      const updatedHof = hallOfFame.filter((hf) => hf.id !== selectedManageItem.id);
      setHallOfFame(updatedHof);
      localStorage.setItem("mf_hof", JSON.stringify(updatedHof));
      const logMsg = `[SYSTEM] 殿堂入りしていた ${selectedManageItem.name} をリポジトリの海へ逃がしました。`;
      setLogs((prev) => [logMsg, ...prev]);
    }

    setActionMessage(`${selectedManageItem.name} は元気にリポジトリの海へ還っていきました！`);
    setSelectedManageItem(null);
    setTimeout(() => {
      setActionMessage("");
    }, 2000);
  };

  const filteredRepos = useMemo(() => {
    if (!searchQuery) return repos;
    return repos.filter((r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.language && r.language.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [repos, searchQuery]);


  const progressWeek = (updatedMonster: Monster, newLog: string, nextInventory = inventory) => {
    let nextWeek = currentWeek + 1;
    let nextMonth = currentMonth;
    let nextYear = currentYear;

    if (nextWeek > 4) {
      nextWeek = 1;
      nextMonth += 1;
    }
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    setCurrentWeek(nextWeek);
    setCurrentMonth(nextMonth);
    setCurrentYear(nextYear);
    setRanchMenuTab("MAIN");

    updatedMonster.age += 1;

    let lifespanLoss = 1;
    const stressVal = updatedMonster.stress;
    const fatigueVal = updatedMonster.fatigue;

    if (stressVal > 75 || fatigueVal > 75) {
      lifespanLoss = 3;
    } else if (stressVal > 50 || fatigueVal > 50) {
      lifespanLoss = 2;
    }

    updatedMonster.lifespan -= (lifespanLoss - 1);

    // 育成状態による寿命への影響 (優しいほど長生き、厳しいほど早死に)
    let lifeChangeMsg = "";
    const w = updatedMonster.weight;
    if (w >= 35) {
      if (Math.random() < 0.3) {
        updatedMonster.lifespan += 1;
        lifeChangeMsg = " (【超溺愛】により寿命延びる)";
      }
    } else if (w >= 15) {
      if (Math.random() < 0.2) {
        updatedMonster.lifespan += 1;
        lifeChangeMsg = " (【溺愛】により寿命延びる)";
      }
    } else if (w >= 5) {
      if (Math.random() < 0.1) {
        updatedMonster.lifespan += 1;
        lifeChangeMsg = " (【やさしい】により寿命延びる)";
      }
    } else if (w <= -35) {
      if (Math.random() < 0.5) {
        updatedMonster.lifespan -= 1;
        lifeChangeMsg = " (【超スパルタ】により寿命縮む)";
      }
    } else if (w <= -15) {
      if (Math.random() < 0.3) {
        updatedMonster.lifespan -= 1;
        lifeChangeMsg = " (【スパルタ】により寿命縮む)";
      }
    } else if (w <= -5) {
      if (Math.random() < 0.15) {
        updatedMonster.lifespan -= 1;
        lifeChangeMsg = " (【きびしい】により寿命縮む)";
      }
    }

    const remaining = updatedMonster.lifespan - updatedMonster.age;
    let finalLog = newLog + lifeChangeMsg;
    if (remaining <= 10 && remaining > 0) {
      finalLog += `\n[WARNING] ${updatedMonster.name} のシステム稼働限界(残り ${remaining} 週)が近づいています！`;
    }

    if (updatedMonster.age >= updatedMonster.lifespan) {
      setMonster(updatedMonster);
      const gradLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} は立派に開発期間を全うし、殿堂入りを果たしました！`;
      const updatedLogs = [gradLog, ...logs];
      setLogs(updatedLogs);

      const title = "プロジェクト完遂マスター";
      const retired: RetiredMonster = {
        id: `${Date.now()}`,
        name: updatedMonster.name,
        repoOwner: updatedMonster.repoOwner,
        repoName: updatedMonster.repoName,
        species: updatedMonster.species,
        language: updatedMonster.language,
        stats: { ...updatedMonster.stats },
        age: updatedMonster.age,
        retiredDate: new Date().toLocaleDateString("ja-JP"),
        title: title,
        pixelGrid: updatedMonster.pixelGrid,
        primaryColor: updatedMonster.primaryColor,
        secondaryColor: updatedMonster.secondaryColor
      };
      const newHof = [retired, ...hallOfFame];
      setHallOfFame(newHof);
      localStorage.setItem("mf_hof", JSON.stringify(newHof));

      saveGame(null);
      setTimeout(() => {
        changeScreen("RETIRED");
      }, 1500);
      return;
    }

    if (updatedMonster.fatigue >= 100) {
      updatedMonster.fatigue = 100;
      const tiredLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} はお疲れ気味です！牧場小屋で休養させてあげましょう。`;
      const updatedLogs = [tiredLog, ...logs];
      setLogs(updatedLogs);
      setMonster(updatedMonster);
      saveGame(updatedMonster, nextWeek, nextMonth, nextYear, updatedLogs, gold, nextInventory);
      return;
    }

    setMonster(updatedMonster);
    const updatedLogs = [finalLog, ...logs];
    setLogs(updatedLogs);
    saveGame(updatedMonster, nextWeek, nextMonth, nextYear, updatedLogs, gold, nextInventory);
  };

  const saveGame = async (
    currentMonster: Monster | null,
    w = currentWeek,
    m = currentMonth,
    y = currentYear,
    currentLogs = logs,
    currentGold = gold,
    currentInventory = inventory,
    currentUsedIssues = usedIssueNumbers,
    currentUsedCommits = usedCommitShas,
    currentUsedPulls = usedPullNumbers,
    targetSlot = currentSlotId,
    overrides?: Partial<
      Pick<
        SaveSlotData,
        "battleRecord" | "promoTagline" | "claimedAchievements" | "equippedTitle" | "totalShares"
      >
    >
  ) => {
    if (currentMonster === null) {
      localStorage.removeItem(`taseki_save_slot_${targetSlot}`);
      setSaveSlots((prev) => ({ ...prev, [targetSlot]: null }));
      try {
        await invoke("save_game", { slot: targetSlot, data: "" });
      } catch {
        // Web mode fallback already cleared localStorage
      }
      return;
    }

    const slotData: SaveSlotData = {
      slotId: targetSlot,
      updatedAt: new Date().toLocaleDateString("ja-JP"),
      monster: currentMonster,
      week: w,
      month: m,
      year: y,
      logs: currentLogs,
      gold: currentGold,
      inventory: currentInventory,
      usedIssueNumbers: currentUsedIssues,
      usedCommitShas: currentUsedCommits,
      usedPullNumbers: currentUsedPulls,
      battleRecord: overrides?.battleRecord ?? battleRecord,
      promoTagline: overrides?.promoTagline ?? promoTagline,
      claimedAchievements: overrides?.claimedAchievements ?? claimedAchievements,
      equippedTitle: overrides?.equippedTitle ?? equippedTitle,
      totalShares: overrides?.totalShares ?? totalShares,
    };
    const serialized = JSON.stringify(slotData);
    localStorage.setItem(`taseki_save_slot_${targetSlot}`, serialized);
    setSaveSlots((prev) => ({ ...prev, [targetSlot]: slotData }));

    try {
      await invoke("save_game", { slot: targetSlot, data: serialized });
    } catch {
      // Running in Web browser mode without Tauri backend
    }
  };

  const achievementContext: AchievementContext = useMemo(
    () => ({
      monster,
      battleRecord,
      usedCommitCount: usedCommitShas.length,
      usedPullCount: usedPullNumbers.length,
      usedIssueCount: usedIssueNumbers.length,
      totalShares,
      hasCustomTagline: promoTagline.trim().length > 0,
    }),
    [
      monster,
      battleRecord,
      usedCommitShas.length,
      usedPullNumbers.length,
      usedIssueNumbers.length,
      totalShares,
      promoTagline,
    ]
  );

  const claimableCount = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (a) => !claimedAchievements.includes(a.id) && a.isUnlocked(achievementContext)
      ).length,
    [claimedAchievements, achievementContext]
  );

  const handleBattleComplete = (result: {
    won: boolean;
    rival: RivalEntry;
    rewardGold: number;
    rewardRp: number;
    popularityGain: number;
    dropItem?: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA";
  }) => {
    if (!monster) return;
    const nextRecord: BattleRecord = {
      wins: battleRecord.wins + (result.won ? 1 : 0),
      losses: battleRecord.losses + (result.won ? 0 : 1),
      streak: result.won ? battleRecord.streak + 1 : 0,
      maxStreak: result.won
        ? Math.max(battleRecord.maxStreak, battleRecord.streak + 1)
        : battleRecord.maxStreak,
      rankPoints: Math.max(800, battleRecord.rankPoints + result.rewardRp),
      beatenRepos:
        result.won && !battleRecord.beatenRepos.includes(result.rival.id)
          ? [...battleRecord.beatenRepos, result.rival.id]
          : battleRecord.beatenRepos,
      tournamentsCleared:
        result.won && !battleRecord.tournamentsCleared.includes(result.rival.cup)
          ? [...battleRecord.tournamentsCleared, result.rival.cup]
          : battleRecord.tournamentsCleared,
    };
    const nextGold = gold + result.rewardGold;
    const nextInv = { ...inventory };
    if (result.dropItem) {
      nextInv[result.dropItem] = (nextInv[result.dropItem] || 0) + 1;
    }
    const updatedMonster: Monster = {
      ...monster,
      popularity: Math.min(100, monster.popularity + result.popularityGain),
      fatigue: Math.min(100, monster.fatigue + 10),
    };
    const logLine = result.won
      ? `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ⚔️ 対戦勝利: ${result.rival.id} (+${result.rewardGold}G / +${result.rewardRp}RP)`
      : `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ⚔️ 対戦敗北: ${result.rival.id} (+${result.rewardGold}G)`;
    const nextLogs = [logLine, ...logs];

    setBattleRecord(nextRecord);
    setGold(nextGold);
    setInventory(nextInv);
    setMonster(updatedMonster);
    setLogs(nextLogs);

    saveGame(
      updatedMonster,
      currentWeek,
      currentMonth,
      currentYear,
      nextLogs,
      nextGold,
      nextInv,
      usedIssueNumbers,
      usedCommitShas,
      usedPullNumbers,
      currentSlotId,
      { battleRecord: nextRecord }
    );
  };

  const handleSaveTagline = (tagline: string) => {
    if (!monster) return;
    const isFirst = promoTagline.trim().length === 0;
    const updatedMonster: Monster = isFirst
      ? { ...monster, popularity: Math.min(100, monster.popularity + 5) }
      : monster;
    setPromoTagline(tagline);
    setMonster(updatedMonster);
    saveGame(
      updatedMonster,
      currentWeek,
      currentMonth,
      currentYear,
      logs,
      gold,
      inventory,
      usedIssueNumbers,
      usedCommitShas,
      usedPullNumbers,
      currentSlotId,
      { promoTagline: tagline }
    );
  };

  const handleSharePromo = () => {
    if (!monster) return;
    const nextShares = totalShares + 1;
    const updatedMonster: Monster = {
      ...monster,
      popularity: Math.min(100, monster.popularity + 3),
    };
    setTotalShares(nextShares);
    setMonster(updatedMonster);
    saveGame(
      updatedMonster,
      currentWeek,
      currentMonth,
      currentYear,
      logs,
      gold,
      inventory,
      usedIssueNumbers,
      usedCommitShas,
      usedPullNumbers,
      currentSlotId,
      { totalShares: nextShares }
    );
  };

  const handleClaimAchievement = (ach: AchievementDef) => {
    if (!monster || claimedAchievements.includes(ach.id)) return;
    const nextClaimed = [...claimedAchievements, ach.id];
    const nextGold = gold + ach.rewardGold;
    const nextInv = { ...inventory };
    if (ach.rewardItem) {
      nextInv[ach.rewardItem] = (nextInv[ach.rewardItem] || 0) + 1;
    }
    const nextTitle = ach.unlockTitle || equippedTitle;
    const logLine = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] 🏆 実績達成「${ach.name}」報酬受取 (+${ach.rewardGold}G)`;
    const nextLogs = [logLine, ...logs];

    setClaimedAchievements(nextClaimed);
    setGold(nextGold);
    setInventory(nextInv);
    setEquippedTitle(nextTitle);
    setLogs(nextLogs);

    saveGame(
      monster,
      currentWeek,
      currentMonth,
      currentYear,
      nextLogs,
      nextGold,
      nextInv,
      usedIssueNumbers,
      usedCommitShas,
      usedPullNumbers,
      currentSlotId,
      { claimedAchievements: nextClaimed, equippedTitle: nextTitle }
    );
  };

  const handleEquipTitle = (title: string) => {
    setEquippedTitle(title);
    if (monster) {
      saveGame(
        monster,
        currentWeek,
        currentMonth,
        currentYear,
        logs,
        gold,
        inventory,
        usedIssueNumbers,
        usedCommitShas,
        usedPullNumbers,
        currentSlotId,
        { equippedTitle: title }
      );
    }
  };

  const fetchRepoDataForMonster = async (owner: string, repo: string) => {
    if (!owner || !repo) return;
    setIsLoadingRepoData(true);
    setRepoError("");

    if (owner === "local" || (owner === "anonymous" && (repo.startsWith("/") || repo.includes("/")))) {
      // Local Repository Mode: Invoke Rust backend
      try {
        const path = repo; // For local summons, repo stores the full path
        const commits = await invoke<any[]>("get_local_commits", { path });
        const todos = await invoke<any[]>("get_local_todos", { path });
        const prs = await invoke<any[]>("get_local_prs", { path });

        // Map todos to fit the Issue format
        const mappedIssues = todos.map(t => ({
          number: t.number,
          title: t.title,
          body: t.body,
          html_url: "#"
        }));

        // Map prs to fit the Pull Request format
        const mappedPulls = prs.map(p => ({
          number: p.number,
          title: p.title,
          user: { login: p.author },
          additions: p.additions,
          deletions: p.deletions,
          changed_files: p.changed_files
        }));

        // Map commits to fit the Commit format
        const mappedCommits = commits.map(c => ({
          sha: c.hash,
          commit: {
            message: c.message,
            author: { name: c.author, date: c.date }
          },
          insertions: c.insertions,
          deletions: c.deletions,
          files_changed: c.files_changed
        }));

        setRepoIssues(mappedIssues);
        setRepoCommits(mappedCommits);
        setRepoPulls(mappedPulls);
      } catch (e) {
        console.error("Failed to load local repo data", e);
        setRepoError("ローカルリポジトリの開発履歴を取得できませんでした。");
        setRepoIssues([]);
        setRepoCommits([]);
        setRepoPulls([]);
      } finally {
        setIsLoadingRepoData(false);
      }
      return;
    }

    // GitHub Remote Mode
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json"
    };
    const activeToken = accessToken || token;
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }

    try {
      // 1. Fetch Issues
      const issuesRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=30`, { headers });
      let pureIssues = [];
      if (issuesRes.ok) {
        const issuesData = await issuesRes.json();
        pureIssues = issuesData.filter((item: any) => !item.pull_request);
      }

      // 2. Fetch Commits
      const commitsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=30`, { headers });
      let commitsData = [];
      if (commitsRes.ok) {
        commitsData = await commitsRes.json();
      }

      // 3. Fetch Pull Requests
      const pullsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?state=all&per_page=30`, { headers });
      let pullsData = [];
      if (pullsRes.ok) {
        pullsData = await pullsRes.json();
      }

      const isDemo = owner === "demo" || owner === "mock" || owner === "anonymous";
      if (isDemo && pureIssues.length === 0 && commitsData.length === 0) {
        setRepoIssues(generateMockIssues(owner, repo));
        setRepoCommits(generateMockCommits(owner, repo));
        setRepoPulls(generateMockPulls(owner, repo));
      } else {
        setRepoIssues(pureIssues);
        setRepoCommits(commitsData);
        setRepoPulls(pullsData);
      }
    } catch (e) {
      console.warn("Failed to fetch repo data from GitHub", e);
      setRepoError("GitHubからのデータ取得に失敗しました。");
      setRepoIssues([]);
      setRepoCommits([]);
      setRepoPulls([]);
    } finally {
      setIsLoadingRepoData(false);
    }
  };

  useEffect(() => {
    if (monster && monster.repoOwner && monster.repoName) {
      fetchRepoDataForMonster(monster.repoOwner, monster.repoName);
    }
  }, [monster?.repoOwner, monster?.repoName, ranchSubScreen]);

  // Show Git diff prompt once on first My Ranch display after app launch, then auto-dismiss
  useEffect(() => {
    if (hasShownStartupGitToastRef.current) return;
    if (
      screen !== "RANCH" ||
      exploreZone !== "RANCH_VIEW" ||
      ranchSubScreen !== null ||
      isBarnMenuOpen ||
      isLoadingRepoData ||
      !monster
    ) {
      return;
    }

    const newCommits = repoCommits.filter((c) => !usedCommitShas.includes(c.sha)).length;
    const newPulls = repoPulls.filter((p) => !usedPullNumbers.includes(p.number)).length;
    const newIssues = repoIssues.filter((i) => !usedIssueNumbers.includes(i.number)).length;
    if (newCommits === 0 && newPulls === 0 && newIssues === 0) return;

    hasShownStartupGitToastRef.current = true;
    const hasTrainDiff = newCommits > 0 || newPulls > 0;
    const text =
      newCommits > 0
        ? `新しいコミット ${newCommits}件を検出！修行場へ行ってみよう`
        : newPulls > 0
        ? `新しいPR ${newPulls}件を検出！修行場で特訓しよう`
        : `未消化の課題 ${newIssues}件を検出！お仕事場へ行ってみよう`;

    setGitSyncToast({ text, hasTrainDiff, fading: false });

    gitToastTimersRef.current.forEach((id) => window.clearTimeout(id));
    const fadeTimer = window.setTimeout(() => {
      setGitSyncToast((prev) => (prev ? { ...prev, fading: true } : null));
    }, 4000);
    const hideTimer = window.setTimeout(() => {
      setGitSyncToast(null);
    }, 4500);
    gitToastTimersRef.current = [fadeTimer, hideTimer];
  }, [
    screen,
    exploreZone,
    ranchSubScreen,
    isBarnMenuOpen,
    isLoadingRepoData,
    monster,
    repoCommits,
    repoPulls,
    repoIssues,
    usedCommitShas,
    usedPullNumbers,
    usedIssueNumbers,
  ]);

  useEffect(() => {
    return () => {
      gitToastTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleSelectIssueWork = async (issueItem: any) => {
    if (!monster || isActionActive) return;
    if (usedIssueNumbers.includes(issueItem.number)) {
      if (!isMuted) audio.playError();
      setActionMessage("このIssueはお仕事で既に消化済みです！");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setCurrentActionType("TRAIN");
    if (!isMuted) audio.playWork();

    let styleSlackModifier = 0;
    const w = monster.weight;
    if (w >= 35) styleSlackModifier = 30;
    else if (w >= 15) styleSlackModifier = 20;
    else if (w >= 5) styleSlackModifier = 10;
    else if (w <= -35) styleSlackModifier = -30;
    else if (w <= -15) styleSlackModifier = -20;
    else if (w <= -5) styleSlackModifier = -10;

    const baseSlackProb = Math.max(0, 100 - monster.loyalty) * 0.4;
    const slackOffProb = Math.max(0, Math.min(95, baseSlackProb + styleSlackModifier));
    const isSlacking = Math.random() * 100 < slackOffProb;

    if (isSlacking) {
      if (!isMuted) audio.playError();
      setTrainingState("idle");
      setActionMessage(`${monster.name} は仕事をサボって遊んでいます！`);
      setTimeout(() => {
        setSlackOffEvent({ type: "STUDY", penalty: 6 });
      }, 1000);
      return;
    }

    setTrainingState("work");

    const baseReward = 220 + Math.floor(Math.random() * 80);
    const goldGained = baseReward;
    const fatigueUp = 14;
    const stressUp = 7;

    const updated = { ...monster };
    updated.fatigue = Math.min(100, updated.fatigue + fatigueUp);
    updated.stress = Math.min(100, updated.stress + stressUp);
    updated.loyalty = Math.min(100, updated.loyalty + 2);

    const nextGold = gold + goldGained;
    setGold(nextGold);

    const nextUsedIssues = [...usedIssueNumbers, issueItem.number];
    setUsedIssueNumbers(nextUsedIssues);

    const activeToken = accessToken || token;
    if (activeToken && monster.repoOwner && monster.repoName) {
      fetch(`https://api.github.com/repos/${monster.repoOwner}/${monster.repoName}/issues/${issueItem.number}/comments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${activeToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          body: `🤖 **[タセキ モンスターリポジトリ]** モンスター \`${monster.name}\` (${monster.species}) がこのIssueをお仕事として消化完了しました！ (+${goldGained}G)`
        })
      }).catch((e) => console.log("Comment post note:", e));
    }

    const msg = `【お仕事: Issue消化】 #${issueItem.number} 「${issueItem.title}」でお金を稼ぎました！ (+${goldGained}G)`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], nextGold, inventory, nextUsedIssues, usedCommitShas, usedPullNumbers);
      setIsActionActive(false);
      setRanchSubScreen(null);
    }, 1800);
  };

  const handleCreateIssueWork = async () => {
    if (!monster || isActionActive) return;
    if (!newIssueTitle.trim()) {
      if (!isMuted) audio.playError();
      setActionMessage("Issueのタイトルを入力してください。");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setIsSubmittingIssue(true);
    setCurrentActionType("TRAIN");
    if (!isMuted) audio.playWork();
    setTrainingState("work");

    let createdIssueNumber = Math.floor(100 + Math.random() * 900);
    const activeToken = accessToken || token;

    if (activeToken && monster.repoOwner && monster.repoName) {
      try {
        const res = await fetch(`https://api.github.com/repos/${monster.repoOwner}/${monster.repoName}/issues`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${activeToken}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: newIssueTitle.trim(),
            body: (newIssueBody.trim() || "ゲーム「モンスターリポジトリ」から提出されたお仕事Issueです。") + "\n\n---\n*Submitted via Monster Repository Game 👾*"
          })
        });
        if (res.ok) {
          const data = await res.json();
          createdIssueNumber = data.number;
          setRepoIssues((prev) => [data, ...prev]);
        }
      } catch (e) {
        console.warn("Failed to create GitHub issue online, handling locally:", e);
      }
    }

    const goldGained = 300;
    const fatigueUp = 16;
    const stressUp = 8;

    const updated = { ...monster };
    updated.fatigue = Math.min(100, updated.fatigue + fatigueUp);
    updated.stress = Math.min(100, updated.stress + stressUp);
    updated.loyalty = Math.min(100, updated.loyalty + 3);

    const nextGold = gold + goldGained;
    setGold(nextGold);

    const nextUsedIssues = [...usedIssueNumbers, createdIssueNumber];
    setUsedIssueNumbers(nextUsedIssues);

    const msg = `【お仕事: 新規Issue提出】 #${createdIssueNumber} 「${newIssueTitle}」を提出しました！ (+${goldGained}G)`;
    setActionMessage(msg);
    setNewIssueTitle("");
    setNewIssueBody("");

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      setIsSubmittingIssue(false);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], nextGold, inventory, nextUsedIssues, usedCommitShas, usedPullNumbers);
      setIsActionActive(false);
      setRanchSubScreen(null);
    }, 1800);
  };

  const handleSelectCommitTrain = (commitItem: any) => {
    if (!monster || isActionActive) return;
    if (usedCommitShas.includes(commitItem.sha)) {
      if (!isMuted) audio.playError();
      setActionMessage("このコミットは既に修練で消化済みです！");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setCurrentActionType("TRAIN");

    let styleSlackModifier = 0;
    const w = monster.weight;
    if (w >= 35) styleSlackModifier = 30;
    else if (w >= 15) styleSlackModifier = 20;
    else if (w >= 5) styleSlackModifier = 10;
    else if (w <= -35) styleSlackModifier = -30;
    else if (w <= -15) styleSlackModifier = -20;
    else if (w <= -5) styleSlackModifier = -10;

    const baseSlackProb = Math.max(0, 100 - monster.loyalty) * 0.4;
    const slackOffProb = Math.max(0, Math.min(95, baseSlackProb + styleSlackModifier));
    const isSlacking = Math.random() * 100 < slackOffProb;

    if (isSlacking) {
      if (!isMuted) audio.playError();
      setTrainingState("idle");
      setActionMessage(`${monster.name} はサボって遊んでいます！`);
      setTimeout(() => {
        setSlackOffEvent({ type: "STUDY", penalty: 8 });
      }, 1000);
      return;
    }

    setTrainingState("work");
    if (!isMuted) audio.playWork();

    const commitMsg = commitItem.commit?.message || "commit update";
    const lowerMsg = commitMsg.toLowerCase();
    const updated = { ...monster };
    let effText = "";

    // Logarithmic scale multiplier based on actual code modifications (+/-)
    const insertions = commitItem.insertions || 0;
    const deletions = commitItem.deletions || 0;
    const totalChanges = insertions + deletions;
    const sizeMultiplier = 1.0 + Math.min(1.5, Math.log10(totalChanges + 1) * 0.3);

    if (lowerMsg.includes("fix") || lowerMsg.includes("bug")) {
      const upAcc = Math.round((10 + Math.floor(Math.random() * 5)) * sizeMultiplier);
      const upDef = Math.round((6 + Math.floor(Math.random() * 4)) * sizeMultiplier);
      const downLif = 2 + Math.floor(Math.random() * 2);
      updated.stats.acc = Math.min(updated.maxStats.acc, updated.stats.acc + upAcc);
      updated.stats.def = Math.min(updated.maxStats.def, updated.stats.def + upDef);
      updated.stats.lif = Math.max(0, updated.stats.lif - downLif);
      effText = `命中+${upAcc} / 丈夫さ+${upDef} / ライフ-${downLif}`;
    } else if (lowerMsg.includes("feat") || lowerMsg.includes("add")) {
      const upPow = Math.round((12 + Math.floor(Math.random() * 5)) * sizeMultiplier);
      const upInt = Math.round((6 + Math.floor(Math.random() * 4)) * sizeMultiplier);
      const downDef = 2 + Math.floor(Math.random() * 2);
      updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + upPow);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.def = Math.max(0, updated.stats.def - downDef);
      effText = `ちから+${upPow} / かしこさ+${upInt} / 丈夫さ-${downDef}`;
    } else if (lowerMsg.includes("refactor") || lowerMsg.includes("clean")) {
      const upSpd = Math.round((10 + Math.floor(Math.random() * 5)) * sizeMultiplier);
      const upInt = Math.round((6 + Math.floor(Math.random() * 4)) * sizeMultiplier);
      const downPow = 2 + Math.floor(Math.random() * 2);
      updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + upSpd);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.pow = Math.max(0, updated.stats.pow - downPow);
      effText = `回避+${upSpd} / かしこさ+${upInt} / ちから-${downPow}`;
    } else if (lowerMsg.includes("perf") || lowerMsg.includes("opt")) {
      const upSpd = Math.round((12 + Math.floor(Math.random() * 5)) * sizeMultiplier);
      const upLif = Math.round((6 + Math.floor(Math.random() * 4)) * sizeMultiplier);
      const downInt = 2 + Math.floor(Math.random() * 2);
      updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + upSpd);
      updated.stats.lif = Math.min(updated.maxStats.lif, updated.stats.lif + upLif);
      updated.stats.int = Math.max(0, updated.stats.int - downInt);
      effText = `回避+${upSpd} / ライフ+${upLif} / かしこさ-${downInt}`;
    } else {
      const upInt = Math.round((9 + Math.floor(Math.random() * 5)) * sizeMultiplier);
      const upAcc = Math.round((6 + Math.floor(Math.random() * 4)) * sizeMultiplier);
      const downSpd = 2 + Math.floor(Math.random() * 2);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.acc = Math.min(updated.maxStats.acc, updated.stats.acc + upAcc);
      updated.stats.spd = Math.max(0, updated.stats.spd - downSpd);
      effText = `かしこさ+${upInt} / 命中+${upAcc} / 回避-${downSpd}`;
    }

    updated.fatigue = Math.min(100, updated.fatigue + 12);
    updated.stress = Math.min(100, updated.stress + 6);
    updated.loyalty = Math.min(100, updated.loyalty + 2);

    const nextUsedCommits = [...usedCommitShas, commitItem.sha];
    setUsedCommitShas(nextUsedCommits);

    const shortSha = commitItem.sha ? commitItem.sha.slice(0, 7) : "commit";
    const shortMsg = commitMsg.split("\n")[0].slice(0, 24);
    const bonusBadge = totalChanges > 0 ? ` (規模ボーナス: x${sizeMultiplier.toFixed(2)})` : "";
    const msg = `⚡【修練】 commit: ${shortSha} 「${shortMsg}」で成長！${bonusBadge} (${effText})`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], gold, inventory, usedIssueNumbers, nextUsedCommits, usedPullNumbers);
      setIsActionActive(false);
      setRanchSubScreen(null);
    }, 1800);
  };

  const handleAutoCommitTreeTrain = (newCommits: any[]) => {
    if (!monster || isActionActive || newCommits.length === 0) return;
    setIsActionActive(true);
    setCurrentActionType("TRAIN");
    setTrainingState("work");
    if (!isMuted) audio.playWork();

    const updated = { ...monster, stats: { ...monster.stats } };
    let totPow = 0, totInt = 0, totDef = 0, totSpd = 0, totAcc = 0;

    newCommits.forEach((c) => {
      const lower = (c.commit?.message || "").toLowerCase();
      if (lower.includes("fix")) {
        totDef += 6;
        totAcc += 5;
      } else if (lower.includes("feat") || lower.includes("add")) {
        totPow += 8;
        totInt += 4;
      } else if (lower.includes("refactor") || lower.includes("perf")) {
        totSpd += 7;
        totInt += 5;
      } else {
        totInt += 6;
        totAcc += 4;
      }
    });

    updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + totPow);
    updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + totInt);
    updated.stats.def = Math.min(updated.maxStats.def, updated.stats.def + totDef);
    updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + totSpd);
    updated.stats.acc = Math.min(updated.maxStats.acc, updated.stats.acc + totAcc);
    updated.fatigue = Math.min(100, updated.fatigue + Math.min(28, 8 + newCommits.length * 4));
    updated.loyalty = Math.min(100, updated.loyalty + 3);

    const prevDevTotal = usedCommitShas.length + usedPullNumbers.length + usedIssueNumbers.length;
    const nextUsed = Array.from(new Set([...usedCommitShas, ...newCommits.map((c) => c.sha)]));
    setUsedCommitShas(nextUsed);
    const nextDevTotal = nextUsed.length + usedPullNumbers.length + usedIssueNumbers.length;

    const earnedGold = newCommits.length * 80;
    const fameGain = newCommits.length * 2;
    const nextGold = gold + earnedGold;
    setGold(nextGold);
    updated.popularity = Math.min(100, (updated.popularity || 0) + fameGain);

    // Check skill-tree equipment milestones & Battle Art unlocks
    const newlyUnlockedEquipNames: string[] = [];
    const nextUnlockedEquip = [...unlockedEquipmentIds];
    TRAINING_EQUIP_MILESTONES.forEach((m) => {
      if (nextDevTotal >= m.devActions && !nextUnlockedEquip.includes(m.equipId)) {
        nextUnlockedEquip.push(m.equipId);
        const eq = EQUIPMENT_CATALOG.find((e) => e.id === m.equipId);
        if (eq) newlyUnlockedEquipNames.push(eq.name);
      }
    });
    if (nextUnlockedEquip.length !== unlockedEquipmentIds.length) {
      setUnlockedEquipmentIds(nextUnlockedEquip);
      try {
        localStorage.setItem("repofarm_unlocked_equipment_v1", JSON.stringify(nextUnlockedEquip));
      } catch {
        // ignore
      }
    }
    const newlyUnlockedArts = BATTLE_ART_STYLES.filter(
      (a) => a.requiredDevActions > prevDevTotal && a.requiredDevActions <= nextDevTotal
    ).map((a) => a.name);

    const parts: string[] = [`+${earnedGold}G`, `宣伝力+${fameGain}`];
    if (totPow) parts.push(`ちから+${totPow}`);
    if (totInt) parts.push(`かしこさ+${totInt}`);
    if (totDef) parts.push(`丈夫さ+${totDef}`);
    if (totSpd) parts.push(`回避+${totSpd}`);
    if (totAcc) parts.push(`命中+${totAcc}`);
    const unlockBonusText = [
      newlyUnlockedEquipNames.length > 0 ? `装備解放「${newlyUnlockedEquipNames.join("・")}」` : "",
      newlyUnlockedArts.length > 0 ? `必殺技解放「${newlyUnlockedArts.join("・")}」` : "",
    ]
      .filter(Boolean)
      .join(" / ");
    const msg = `コミット ${newCommits.length}件で修練！（${parts.join(" / ")}）${unlockBonusText ? ` ★${unlockBonusText}` : ""}`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], nextGold, inventory, usedIssueNumbers, nextUsed, usedPullNumbers);
      setIsActionActive(false);
      setIsTrainPanelOpen(false);
    }, 2000);
  };

  const handleAutoPullTreeTrain = (newPulls: any[]) => {
    if (!monster || isActionActive || newPulls.length === 0) return;
    setIsActionActive(true);
    setCurrentActionType("TRAIN");
    setTrainingState("work");
    if (!isMuted) audio.playHardWork();

    const updated = { ...monster, stats: { ...monster.stats } };
    const upInt = newPulls.length * 14;
    const upPow = newPulls.length * 12;
    const upLif = newPulls.length * 10;
    updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
    updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + upPow);
    updated.stats.lif = Math.min(updated.maxStats.lif, updated.stats.lif + upLif);
    updated.fatigue = Math.min(100, updated.fatigue + Math.min(40, 14 + newPulls.length * 8));
    updated.loyalty = Math.min(100, updated.loyalty + 4);

    const prevDevTotal = usedCommitShas.length + usedPullNumbers.length + usedIssueNumbers.length;
    const nextUsedPulls = Array.from(new Set([...usedPullNumbers, ...newPulls.map((p) => p.number)]));
    setUsedPullNumbers(nextUsedPulls);
    const nextDevTotal = usedCommitShas.length + nextUsedPulls.length + usedIssueNumbers.length;

    const earnedGold = newPulls.length * 250;
    const fameGain = newPulls.length * 5;
    const nextGold = gold + earnedGold;
    setGold(nextGold);
    updated.popularity = Math.min(100, (updated.popularity || 0) + fameGain);

    const newlyUnlockedEquipNames: string[] = [];
    const nextUnlockedEquip = [...unlockedEquipmentIds];
    TRAINING_EQUIP_MILESTONES.forEach((m) => {
      if (nextDevTotal >= m.devActions && !nextUnlockedEquip.includes(m.equipId)) {
        nextUnlockedEquip.push(m.equipId);
        const eq = EQUIPMENT_CATALOG.find((e) => e.id === m.equipId);
        if (eq) newlyUnlockedEquipNames.push(eq.name);
      }
    });
    if (nextUnlockedEquip.length !== unlockedEquipmentIds.length) {
      setUnlockedEquipmentIds(nextUnlockedEquip);
      try {
        localStorage.setItem("repofarm_unlocked_equipment_v1", JSON.stringify(nextUnlockedEquip));
      } catch {
        // ignore
      }
    }
    const newlyUnlockedArts = BATTLE_ART_STYLES.filter(
      (a) => a.requiredDevActions > prevDevTotal && a.requiredDevActions <= nextDevTotal
    ).map((a) => a.name);

    const unlockBonusText = [
      newlyUnlockedEquipNames.length > 0 ? `装備解放「${newlyUnlockedEquipNames.join("・")}」` : "",
      newlyUnlockedArts.length > 0 ? `必殺技解放「${newlyUnlockedArts.join("・")}」` : "",
    ]
      .filter(Boolean)
      .join(" / ");
    const msg = `PR ${newPulls.length}件で特訓！（+${earnedGold}G / 宣伝力+${fameGain} / かしこさ+${upInt} / ちから+${upPow}）${unlockBonusText ? ` ★${unlockBonusText}` : ""}`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], nextGold, inventory, usedIssueNumbers, usedCommitShas, nextUsedPulls);
      setIsActionActive(false);
      setIsTrainPanelOpen(false);
    }, 2000);
  };

  const handleSelectPullTrain = (pullItem: any) => {
    if (!monster || isActionActive) return;
    if (usedPullNumbers.includes(pullItem.number)) {
      if (!isMuted) audio.playError();
      setActionMessage("このPull Requestは既に特訓で消化済みです！");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setCurrentActionType("TRAIN");

    let styleSlackModifier = 0;
    const w = monster.weight;
    if (w >= 35) styleSlackModifier = 30;
    else if (w >= 15) styleSlackModifier = 20;
    else if (w >= 5) styleSlackModifier = 10;
    else if (w <= -35) styleSlackModifier = -30;
    else if (w <= -15) styleSlackModifier = -20;
    else if (w <= -5) styleSlackModifier = -10;

    const baseSlackProb = Math.max(0, 100 - monster.loyalty) * 0.4;
    const slackOffProb = Math.max(0, Math.min(95, baseSlackProb + styleSlackModifier));
    const isSlacking = Math.random() * 100 < slackOffProb;

    if (isSlacking) {
      if (!isMuted) audio.playError();
      setTrainingState("idle");
      setActionMessage(`${monster.name} はサボって遊んでいます！`);
      setTimeout(() => {
        setSlackOffEvent({ type: "HACKATHON", penalty: 15 });
      }, 1000);
      return;
    }

    setTrainingState("work");
    if (!isMuted) audio.playHardWork();

    const updated = { ...monster };

    // Logarithmic scale multiplier based on actual PR additions/deletions
    const additions = pullItem.additions || 0;
    const prDeletions = pullItem.deletions || 0;
    const totalPrChanges = additions + prDeletions;
    const sizeMultiplier = 1.0 + Math.min(2.0, Math.log10(totalPrChanges + 1) * 0.4);

    const upInt = Math.round((18 + Math.floor(Math.random() * 8)) * sizeMultiplier);
    const upPow = Math.round((15 + Math.floor(Math.random() * 8)) * sizeMultiplier);
    const upLif = Math.round((12 + Math.floor(Math.random() * 6)) * sizeMultiplier);
    const downSpd = 5 + Math.floor(Math.random() * 3);

    updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
    updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + upPow);
    updated.stats.lif = Math.min(updated.maxStats.lif, updated.stats.lif + upLif);
    updated.stats.spd = Math.max(0, updated.stats.spd - downSpd);

    updated.fatigue = Math.min(100, updated.fatigue + 36);
    updated.stress = Math.min(100, updated.stress + 20);
    updated.loyalty = Math.min(100, updated.loyalty + 4);

    const nextUsedPulls = [...usedPullNumbers, pullItem.number];
    setUsedPullNumbers(nextUsedPulls);

    const prTitleShort = (pullItem.title || "PR").slice(0, 22);
    const msg = `🔥【PR特訓】 #${pullItem.number} 「${prTitleShort}」を読破・特訓！ (賢さ+${upInt} / ちから+${upPow} / ライフ+${upLif})`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog, inventory);
      saveGame(updated, currentWeek + 1 > 4 ? 1 : currentWeek + 1, currentWeek + 1 > 4 ? (currentMonth + 1 > 12 ? 1 : currentMonth + 1) : currentMonth, currentWeek + 1 > 4 && currentMonth + 1 > 12 ? currentYear + 1 : currentYear, [calendarLog, ...logs], gold, inventory, usedIssueNumbers, usedCommitShas, nextUsedPulls);
      setIsActionActive(false);
      setRanchSubScreen(null);
    }, 1800);
  };

  const handleScoldChoice = (scold: boolean) => {
    if (!monster || !slackOffEvent) return;
    if (!isMuted) {
      if (scold) {
        audio.playScold();
        audio.playMonsterSad();
      } else {
        audio.playPraise();
        audio.playMonsterJoy();
      }
    }

    const updated = { ...monster };
    let logText = "";
    let msg = "";

    if (scold) {
      updated.loyalty = Math.min(100, updated.loyalty + 12);
      updated.stress = Math.min(100, updated.stress + 10);
      updated.weight = Math.max(-50, updated.weight - 5);
      
      if (slackOffEvent.type === "HACKATHON" || slackOffEvent.type === "DEPLOY") {
        updated.stats.lif = Math.max(0, updated.stats.lif - 4);
      } else {
        updated.stats.int = Math.max(0, updated.stats.int - 2);
      }
      
      msg = `${monster.name} は反省して仕事に戻りました。(忠誠心 +12 / ストレス +10 / 状態 -5)`;
      logText = `サボり対応(叱る): 忠誠度 +12, ストレス +10, 状態 -5, ペナルティ軽減`;
    } else {
      updated.loyalty = Math.max(0, updated.loyalty - 8);
      updated.stress = Math.max(0, updated.stress - 5);
      updated.weight = Math.min(50, updated.weight + 5);
      
      const pen = slackOffEvent.penalty;
      updated.stats.lif = Math.max(0, updated.stats.lif - pen);
      
      msg = `${monster.name} はのんびりとサボり続けました。(忠誠心 -8 / ストレス -5 / 状態 +5)`;
      logText = `サボり対応(見逃す): 忠誠度 -8, ストレス -5, 状態 +5`;
    }

    setSlackOffEvent(null);
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${logText}`;
      progressWeek(updated, calendarLog);
      setIsActionActive(false);
    }, 1500);
  };

  // Select an item from bag to prepare for physical throw
  const handleSelectItemToThrow = (itemType: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA") => {
    if (!monster || isActionActive) return;
    if ((inventory[itemType] || 0) <= 0) {
      if (!isMuted) audio.playError();
      return;
    }
    playSelect();
    setSelectedItemToThrow(itemType);
    setIsBagOpen(false);
    setActionMessage("3D農場をタップしてアイテムを投げてください！");
  };

  // Trigger physical throw animation on clicked ground coords
  const handleThrowExecute = (coords: { x: number; z: number }) => {
    if (!selectedItemToThrow || isActionActive) return;

    // Do NOT lock entire screen (isActionActive) while food is mid-air or on ground
    // to prevent background blurring and menu vanishing.
    // Instead, just set thrownItem, which locks other actions implicitly.
    setThrownItemId(Date.now());
    setThrownItem(selectedItemToThrow);
    setThrownItemTarget(coords);
    setSelectedItemToThrow(null);
    setActionMessage("そーれ、ポイッ！ (モンスターが寄ってきます)");
    if (!isMuted) audio.playThrow();
  };

  // Reclaim item if not eaten by monster
  const handleItemTimeout = () => {
    setThrownItem(null);
    setThrownItemTarget(null);
    setSelectedItemToThrow(null);
    setIsActionActive(false);

    setActionMessage("誰も食べなかった。アイテムを回収しましたぞ。");
    if (!isMuted) audio.playCancel();
    setTimeout(() => setActionMessage(""), 1600);
  };

  // Called when item sprite hits the monster in 3D scene
  const handleItemCatch = () => {
    if (!monster || !thrownItem) return;

    if (!isMuted) {
      audio.playEat();
      audio.playMonsterJoy();
      setTimeout(() => {
        audio.playFanfare();
      }, 350);
    }

    const updated = { ...monster };
    let msg = "";
    const spentType = thrownItem;

    // Deduct inventory item *only* on successful eat!
    const nextInv = { ...inventory };
    nextInv[spentType] = Math.max(0, (nextInv[spentType] || 0) - 1);
    setInventory(nextInv);

    if (thrownItem === "COFFEE") {
      updated.fatigue = Math.max(0, updated.fatigue - 8);
      updated.stress = Math.max(0, updated.stress - 8);
      updated.weight = Math.max(-50, updated.weight - 1);
      msg = `${monster.name} は投げられたコーヒーを飲んだ！ (疲労 -8 / ストレス -8 / 状態 -1)`;
    } else if (thrownItem === "ENERGY_DRINK") {
      updated.fatigue = Math.max(0, updated.fatigue - 35);
      updated.stress = Math.min(100, updated.stress + 18);
      msg = `${monster.name} はエナジードリンクを飲んで目が冴えた！ (疲労 -35 / ストレス +18)`;
    } else if (thrownItem === "PIZZA") {
      updated.fatigue = Math.max(0, updated.fatigue - 15);
      updated.stress = Math.max(0, updated.stress - 20);
      updated.weight = Math.min(50, updated.weight + 5);
      msg = `${monster.name} はピザをハグハグと食べた！ (疲労 -15 / ストレス -20 / 状態 +5)`;
    } else if (thrownItem === "BANANA") {
      updated.loyalty = Math.min(100, updated.loyalty + 10);
      updated.fatigue = Math.max(0, updated.fatigue - 5);
      msg = `${monster.name} はバナナをモグモグと平らげた！ (忠誠度 +10 / 疲労 -5)`;
    }

    setMonster(updated);
    setActionMessage(msg);

    // Save and progress week!
    setTimeout(() => {
      setActionMessage("");
      setThrownItem(null);
      setThrownItemTarget(null);
      setSelectedItemToThrow(null);
      
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] アイテム使用: ${msg}`;
      progressWeek(updated, calendarLog, nextInv);
      setIsActionActive(false);
    }, 1800);
  };

  const handleBuyItem = (itemType: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA") => {
    const prices = {
      COFFEE: 80,
      ENERGY_DRINK: 150,
      PIZZA: 250,
      BANANA: 100
    };
    const cost = prices[itemType];
    if (gold < cost) {
      if (!isMuted) audio.playError();
      setActionMessage("資金(G)が不足しています。");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    const nextGold = gold - cost;
    setGold(nextGold);
    
    const nextInv = {
      ...inventory,
      [itemType]: (inventory[itemType] || 0) + 1
    };
    setInventory(nextInv);
    if (!isMuted) audio.playCoin();

    saveGame(monster, currentWeek, currentMonth, currentYear, logs, nextGold, nextInv);
  };

  const handleEquipMonster = (slot: EquipmentSlot, itemId?: string) => {
    if (!monster) return;
    const nextEquipment = { ...(monster.equipment || {}) };
    if (itemId) {
      nextEquipment[slot] = itemId;
    } else {
      delete nextEquipment[slot];
    }
    const updatedMonster: Monster = {
      ...monster,
      equipment: nextEquipment,
    };
    setMonster(updatedMonster);
    saveGame(updatedMonster, currentWeek, currentMonth, currentYear, logs, gold, inventory);
  };

  const handleUnlockAndEquip = (item: EquipmentItem) => {
    if (!monster || gold < item.price) return;
    const nextGold = gold - item.price;
    setGold(nextGold);

    const nextUnlocked = Array.from(new Set([...unlockedEquipmentIds, item.id]));
    setUnlockedEquipmentIds(nextUnlocked);
    try {
      localStorage.setItem("repofarm_unlocked_equipment_v1", JSON.stringify(nextUnlocked));
    } catch {
      // ignore
    }

    const nextEquipment = { ...(monster.equipment || {}), [item.slot]: item.id };
    const updatedMonster: Monster = {
      ...monster,
      equipment: nextEquipment,
    };
    setMonster(updatedMonster);
    saveGame(updatedMonster, currentWeek, currentMonth, currentYear, logs, nextGold, inventory);
  };

  const resetGame = () => {
    playCancel();
    setMonster(null);
    setInventory({ COFFEE: 1, ENERGY_DRINK: 0, PIZZA: 0, BANANA: 0 });
    setThrownItem(null);
    setThrownItemTarget(null);
    setSelectedItemToThrow(null);
    setIsBagOpen(false);
    saveGame(null);
    changeScreen("TITLE");
  };

  const handleMuteToggle = () => {
    playConfirm();
    const next = !isMuted;
    setIsMuted(next);
    audio.enabled = !next;
  };

  const toggleBgm = () => {
    playConfirm();
    const next = !isBgmOn;
    setIsBgmOn(next);
    if (!next) {
      audio.setZoneBgm(null);
      audio.stopBgm();
    } else if (!isMuted) {
      audio.setZoneBgm(exploreZone === "TOWN_VIEW" ? "town" : exploreZone === "ARENA_VIEW" ? "arena" : "ranch");
    }
  };

  if (
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("showcase") === "monsters"
  ) {
    return <MonsterMotionShowcase />;
  }

  return (
    <Suspense fallback={null}>
    <div className="flex flex-col w-full h-full overflow-hidden text-[#fbf7f0] select-none relative bg-black">
      
      {/* Background Image Layer (Smooth 3-Zone Panoramic Slide when exploring Ranch, Dedicated Area Backgrounds when entering!) */}
      {screen === "RANCH" && ranchSubScreen === null && !isBarnMenuOpen ? (
        <div
          className="absolute inset-0 z-0 overflow-hidden transition-transform ease-[cubic-bezier(0.25,0.8,0.25,1)]"
          style={{
            transitionDuration: zoomTransition?.phase === "DIVING" ? "460ms" : "350ms",
            transformOrigin: zoomTransition ? `${zoomTransition.originX}% ${zoomTransition.originY}%` : "50% 50%",
            transform: zoomTransition?.phase === "DIVING" ? "scale(1.52)" : "scale(1)",
          }}
        >
          <div
            className="flex h-full w-[300%] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform:
                exploreZone === "TOWN_VIEW"
                  ? "translateX(0%)"
                  : exploreZone === "RANCH_VIEW"
                  ? "translateX(-33.3333%)"
                  : "translateX(-66.6666%)",
            }}
          >
            <div className="w-1/3 h-full bg-cover bg-center shrink-0" style={{ backgroundImage: "url('/town-square-v2.jpg')" }} />
            <div className="w-1/3 h-full bg-cover bg-center shrink-0" style={{ backgroundImage: "url('/background.jpg')" }} />
            <div className="w-1/3 h-full bg-cover bg-center shrink-0" style={{ backgroundImage: "url('/guild-plaza.jpg')" }} />
          </div>
        </div>
      ) : screen === "TITLE" || screen === "AUTH" ? (
        <div className="absolute inset-0 z-0 overflow-hidden bg-black">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage:
                screen === "AUTH"
                  ? "url('/grove-slots.jpg')"
                  : "url('/title-background.jpg')",
            }}
          />
        </div>
      ) : (
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-400 ease-out z-0"
          style={{
            transform: zoomTransition?.phase === "SETTLING" ? "scale(1.04)" : "scale(1)",
            backgroundImage: `url(${
              isBarnMenuOpen ||
              (enteredFromBarn && (ranchSubScreen === "STATUS" || ranchSubScreen === "REWARDS" || ranchSubScreen === "WARDROBE"))
                ? "/barn-interior-v2.jpg"
                : ranchSubScreen === "TRAIN"
                  ? (trainMenu === "WORK" ? "/forest-work-v2.jpg" : "/windmill-train.jpg")
                  : (ranchSubScreen === "SHRINE" ? "/shrine-interior.jpg" :
                    (ranchSubScreen === "SHOP" ? "/shop-equip-v2.jpg" :
                    (ranchSubScreen === "BATTLE" ? "/arena-lobby.jpg" :
                    (ranchSubScreen === "PROMOTE" ? "/guild-board.jpg" :
                    (ranchSubScreen === "REWARDS" ? "/trophy-hall.jpg" : "/background.jpg")))))
            })`,
          }}
        />
      )}

      {/* Smooth Cinematic Fade Veil during Building Dive-In (fully veils the swap so there is zero snap-back!) */}
      <div
        className={`absolute inset-0 z-50 bg-black pointer-events-none transition-opacity ${
          zoomTransition?.phase === "DIVING"
            ? "duration-[420ms] ease-in opacity-100"
            : titleDivePhase === "FADING_OUT"
            ? "duration-[220ms] ease-in opacity-100"
            : "duration-[280ms] ease-out opacity-0"
        }`}
      />
      {/* Main Game Screen */}
      <main className="flex-1 flex flex-col items-center justify-center overflow-hidden relative">
        
        {/* --- 1. TITLE SCREEN --- */}
        {screen === "TITLE" && (
          <div
            onClick={startTitleDiveToGrove}
            className={`flex-1 flex flex-col items-center justify-center w-full max-w-5xl px-4 select-none cursor-pointer z-20 transition-all duration-300 ease-out ${
              titleDivePhase !== "IDLE"
                ? "opacity-0 scale-95 pointer-events-none"
                : "opacity-100 scale-100 animate-[fadeIn_0.4s_ease-out]"
            }`}
          >
            {/* Stylish Animated Multi-Layer Title Emblem */}
            <AnimatedTitleLogo />

            {/* Clean Low-Poly 3D Sculpted Start Button (No Sparkles / No Bounce) */}
            <div className="mt-6 flex flex-col items-center gap-2 pointer-events-none">
              <div className="mf-btn-gold px-12 py-3 text-lg md:text-2xl font-black tracking-[0.2em]">
                ゲームをはじめる
              </div>
              <span className="text-xs font-black tracking-[0.3em] text-white ps2-text-outline opacity-90">
                CLICK TO START
              </span>
            </div>
          </div>
        )}

        {/* --- 2. CENTRAL GROVE TREE-SLOT SELECTION SCREEN (Zoomed into the 3 Central Trees!) --- */}
        {screen === "AUTH" && (
          <div className="w-full h-full relative z-20 select-none animate-[fadeIn_0.45s_ease-out]">
            {/* Top-Left Unified Back Button (Zooms camera smoothly back out to Title) */}
            <button
              onClick={() => { playCancel(); changeScreen("TITLE"); }}
              className="absolute top-5 left-6 z-30 mf-btn-blue px-6 pt-2.5 pb-4 text-base md:text-lg font-black tracking-wider cursor-pointer flex items-center gap-2"
            >
              <span>◀</span>
              <span>タイトルに戻る</span>
            </button>

            {/* Top-Right GitHub Logout (when logged in) */}
            {accessToken && (
              <button
                onClick={() => {
                  if (window.confirm("GitHub連携を解除してログアウトしますか？")) {
                    playCancel();
                    localStorage.removeItem("github_access_token");
                    localStorage.removeItem("mf_github_token");
                    setAccessToken("");
                    setGithubUser(null);
                    changeScreen("TITLE");
                  }
                }}
                className="absolute top-5 right-6 z-30 mf-btn-blue px-5 pt-2.5 pb-4 text-sm md:text-base font-black text-rose-200 cursor-pointer"
              >
                ログアウト
              </button>
            )}

            {/* 3 Sunlit Stone-Ring Forest Clearings = 3 Large Interactive Save Slots */}
            {(
              [
                { slotId: 1, x: 20, y: 60 },
                { slotId: 2, x: 50, y: 50 },
                { slotId: 3, x: 80, y: 60 },
              ] as const
            ).map(({ slotId, x, y }) => {
              const slot = saveSlots[slotId];
              const hasMonster = Boolean(slot && slot.monster);
              const m = slot?.monster;

              return (
                <button
                  key={slotId}
                  onClick={() => {
                    if (hasMonster) {
                      playSelect();
                      setSelectedSlotDetail(slotId);
                    } else {
                      playConfirm();
                      startNewGameInSlot(slotId);
                    }
                  }}
                  style={{ left: `${x}%`, top: `${y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer flex flex-col items-center group"
                >
                  {/* Large Crisp 3D Signpost Tag */}
                  <div
                    className={`${
                      hasMonster ? "mf-btn-gold" : "mf-btn-green"
                    } px-6 pt-2.5 pb-4 text-base md:text-lg font-black whitespace-nowrap flex items-center gap-2 transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-amber-200`}
                  >
                    <span>SLOT 0{slotId}</span>
                    <span>・</span>
                    <span>{hasMonster && m ? m.name : "新規作成"}</span>
                  </div>

                  {/* Compact 3D Inverted-Triangle Spot Pin */}
                  <img
                    src={hasMonster ? "/ui/lp-spot-pin.png" : "/ui/lp-spot-pin-green.png"}
                    alt=""
                    className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] mt-0.5 transition-transform duration-150 group-hover:translate-y-0.5"
                  />

                  {/* Large Heroic 3D Monster Standing Centered on Its Sunlit Stone-Ring Clearing (No Wandering / No Clipping!) */}
                  {hasMonster && m && slot ? (
                    <div className="flex flex-col items-center -mt-6 pointer-events-none">
                      <div className="w-[330px] h-[330px] md:w-[360px] md:h-[360px] flex items-center justify-center">
                        <MonsterRenderer
                          monster={m}
                          animationState="idle"
                          customRotationY={slotId === 1 ? 0.28 : slotId === 3 ? -0.28 : 0.1}
                          size={360}
                        />
                      </div>
                      <div className="bg-black/75 border border-amber-300/75 px-4 py-1.5 text-sm font-black text-amber-200 whitespace-nowrap -mt-8 shadow-lg">
                        {m.grade}級 ・ {slot.year}年{slot.month}月{slot.week}週 ・ {slot.gold.toLocaleString()}G
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 bg-black/60 border border-emerald-300/75 px-5 py-2.5 text-sm md:text-base font-black text-emerald-200 whitespace-nowrap shadow-lg">
                      ＋ 新しい相棒を召喚する
                    </div>
                  )}
                </button>
              );
            })}

            {/* Detailed Save Data Modal (Crisp 16:9 3D Carved Wooden Board — zero clipping!) */}
            {selectedSlotDetail !== null && saveSlots[selectedSlotDetail] && saveSlots[selectedSlotDetail]?.monster && (
              <div className="fixed inset-0 bg-black/72 z-50 flex items-center justify-center p-6 animate-[fadeIn_0.2s_ease-out]">
                <div
                  className="w-[760px] h-[515px] relative flex flex-col overflow-hidden text-white shadow-[0_28px_64px_rgba(0,0,0,0.92)]"
                  style={{
                    background: "url('/ui/quest-board-frame.jpg') center / 100% 100% no-repeat",
                  }}
                >
                  {/* Centered Title Inside Top Carved Plaque */}
                  <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[11.2%] flex items-center justify-center pointer-events-none z-20">
                    <span className="text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                      セーブデータ詳細
                    </span>
                  </div>

                  {/* Close X */}
                  <button
                    onClick={() => setSelectedSlotDetail(null)}
                    className="absolute top-[15%] right-[7.5%] z-30 w-9 h-9 bg-black/55 hover:bg-black/80 border border-amber-300/45 text-amber-200 font-black text-base flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>

                  {/* Safe Inner Area */}
                  <div className="flex-1 min-h-0 mx-[7.2%] mt-[15.6%] mb-[8.6%] flex flex-col justify-between gap-3 px-3">
                    <h3 className="text-2xl font-black mf-gold-title truncate pr-12 shrink-0 leading-normal py-0.5">
                      {saveSlots[selectedSlotDetail]!.monster!.name.split("/").filter(Boolean).pop() ||
                        saveSlots[selectedSlotDetail]!.monster!.name}
                    </h3>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="bg-black/45 border border-amber-200/25 px-4 py-3">
                        <div className="text-xs text-amber-200/80 font-bold">種族</div>
                        <div className="text-base font-black text-amber-300 mt-0.5 truncate">
                          {saveSlots[selectedSlotDetail]!.monster!.species}
                        </div>
                      </div>
                      <div className="bg-black/45 border border-amber-200/25 px-4 py-3">
                        <div className="text-xs text-amber-200/80 font-bold">グレード</div>
                        <div className="text-base font-black text-white mt-0.5">
                          {saveSlots[selectedSlotDetail]!.monster!.grade}級
                        </div>
                      </div>
                      <div className="bg-black/45 border border-amber-200/25 px-4 py-3">
                        <div className="text-xs text-amber-200/80 font-bold">育成年月</div>
                        <div className="text-base font-black text-white mt-0.5">
                          {saveSlots[selectedSlotDetail]!.year}年 {saveSlots[selectedSlotDetail]!.month}月{saveSlots[selectedSlotDetail]!.week}週
                        </div>
                      </div>
                      <div className="bg-black/45 border border-amber-200/25 px-4 py-3">
                        <div className="text-xs text-amber-200/80 font-bold">所持金</div>
                        <div className="text-base font-black text-amber-300 font-mono mt-0.5">
                          {saveSlots[selectedSlotDetail]!.gold.toLocaleString()} G
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-200 bg-black/45 border border-white/15 px-4 py-2 flex justify-between items-center">
                      <span>最終セーブ日時</span>
                      <span className="text-white font-mono font-bold">{saveSlots[selectedSlotDetail]!.updatedAt}</span>
                    </div>

                    <div className="flex gap-3 pt-1">
                      <button
                        onClick={() => {
                          const targetId = selectedSlotDetail;
                          setSelectedSlotDetail(null);
                          loadSlotAndPlay(targetId);
                        }}
                        className="flex-1 mf-btn-gold pt-2.5 pb-4 font-black text-base cursor-pointer"
                      >
                        このセーブデータでプレイ開始
                      </button>
                      <button
                        onClick={(e) => {
                          const targetId = selectedSlotDetail;
                          handleDeleteSlot(targetId, e);
                          setSelectedSlotDetail(null);
                        }}
                        className="mf-btn-blue px-6 pt-2.5 pb-4 text-rose-200 font-black text-sm cursor-pointer shrink-0"
                      >
                        削除
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* --- 4. SUMMONING SCENE --- */}
        {screen === "SUMMON" && tempSummonedMonster && (
          <div 
            className="absolute inset-0 w-full h-full flex flex-col items-center justify-between select-none overflow-hidden bg-cover bg-center bg-no-repeat z-10 animate-[fadeIn_0.5s_ease-out_forwards]"
            style={{ 
              backgroundImage: `url(${(summonStep === "SPAWNING" || summonStep === "ANNOUNCE_MONSTER" || summonStep === "NAMING_PROMPT") ? "/shrine-altar-summon.jpg" : "/shrine-interior.jpg"})` 
            }}
          >
            {summonStep !== "SPAWNING" && summonStep !== "ANNOUNCE_MONSTER" && summonStep !== "NAMING_PROMPT" && (
              <div className="absolute inset-0 bg-black/35 z-0"></div>
            )}

            <div className="h-10 shrink-0"></div>

            {(summonStep === "BEFORE_TALK" || summonStep === "AFTER_TALK") && (
              <div className="z-10 relative flex flex-col items-center mt-2 animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="mf-btn-gold px-6 pt-1.5 pb-3 text-sm font-black tracking-widest mb-2">
                  円盤石の祭壇
                </div>
                <div className="w-[460px] h-[270px] ps2-glass p-5 overflow-hidden relative">
                  <div className="w-full h-full relative overflow-hidden border-2 border-[#b7894a]/70 bg-black/70">
                    <div 
                      className="w-full h-full bg-cover bg-center opacity-85 absolute inset-0"
                      style={{ backgroundImage: "url('/shrine-altar-summon.jpg')" }}
                    />
                    {summonStep === "AFTER_TALK" && (
                      <div className="absolute inset-0 w-full h-full z-10 flex items-center justify-center">
                        <MonsterRenderer 
                          monster={tempSummonedMonster} 
                          animationState="idle" 
                          customRotationY={0.18}
                          isSummonMode={false}
                          size={240}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {(summonStep === "SPAWNING" || summonStep === "ANNOUNCE_MONSTER") && (
              <div 
                key="summon-stage-wrapper-spawning"
                className="absolute inset-0 z-10 w-full h-full flex flex-col justify-between animate-[fadeIn_0.5s_ease-out_forwards]"
              >
                {/* Subtle Radiant Summoning Glow Centered Over the Altar */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 56%, rgba(255,235,165,0.26) 0%, rgba(103,232,249,0.10) 28%, rgba(8,12,24,0.45) 75%)",
                  }}
                />
                {/* Clean Top-Right Skip Button Only (Zero English HUD / Zero Cinema Bars) */}
                <button
                  onClick={handleSkipSummon}
                  className="absolute top-5 right-6 z-30 mf-btn-blue px-5 pt-1.5 pb-2.5 text-xs font-black tracking-widest cursor-pointer pointer-events-auto"
                >
                  スキップ ▶▶
                </button>

                {/* Fullscreen 3D Summoning Ritual Stage */}
                <div className="w-full h-full absolute inset-0">
                  <MonsterRenderer 
                    key="summon-stage-renderer-spawning"
                    monster={tempSummonedMonster} 
                    animationState="idle" 
                    isSummonMode={true}
                  />
                </div>
              </div>
            )}

            {summonStep === "NAMING_PROMPT" && (
              <div 
                key="summon-stage-wrapper-naming"
                className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center animate-[fadeIn_0.5s_ease-out_forwards]"
              >
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 45%, rgba(255,235,165,0.22) 0%, rgba(10,14,24,0.52) 75%)",
                  }}
                />
                <div className="w-[380px] h-[380px] -mt-20 flex items-center justify-center">
                  <MonsterRenderer 
                    key="summon-stage-renderer-naming"
                    monster={tempSummonedMonster} 
                    animationState="idle" 
                    customRotationY={0.12}
                    isSummonMode={false}
                    size={380}
                  />
                </div>
              </div>
            )}

            {(summonStep === "BEFORE_TALK" || summonStep === "AFTER_TALK") && (
              <div className="w-full max-w-4xl z-20 flex items-end gap-3 px-4 relative shrink-0 mb-6">
                {/* New Low-Poly 3D Shrine Priest Portrait */}
                <div className="w-24 h-24 md:w-28 md:h-28 shrink-0 border-4 border-[#c4924c] bg-[#161c28] shadow-2xl overflow-hidden">
                  <img src="/npc-priest.jpg" alt="神殿の神父" className="w-full h-full object-cover" />
                </div>

                {/* Native Wide Dialogue Bar (Zero Stretching!) */}
                <div className="flex-1 lp-dialogue-bar min-h-[104px] px-7 pt-4 pb-6 flex items-center justify-between gap-4">
                  <div className="flex flex-col justify-center text-left">
                    <span className="text-xs font-black tracking-widest text-amber-300 ps2-text-outline mb-1">
                      神殿の神父
                    </span>
                    <div className="font-black text-white text-base md:text-xl tracking-wide leading-relaxed ps2-text-outline">
                      {summonStep === "BEFORE_TALK" && (
                        <TypewriterText text="それでは円盤石から相棒を誕生させますぞ！" speed={45} />
                      )}
                      {summonStep === "AFTER_TALK" && (
                        <TypewriterText text="見事、再生に成功しましたぞ！" speed={45} />
                      )}
                    </div>
                  </div>

                  {summonStep === "BEFORE_TALK" && (
                    <button
                      onClick={startReconstructSequence}
                      className="mf-btn-gold px-6 pt-2 pb-3.5 text-base font-black cursor-pointer shrink-0 pointer-events-auto"
                      title="決定"
                    >
                      ▶ 召喚する
                    </button>
                  )}

                  {summonStep === "AFTER_TALK" && (
                    <button
                      onClick={transitionToNamingPrompt}
                      className="mf-btn-gold px-6 pt-2 pb-3.5 text-base font-black cursor-pointer shrink-0 pointer-events-auto"
                      title="次へ進む"
                    >
                      ▶ 次へ
                    </button>
                  )}
                </div>
              </div>
            )}

            {summonStep === "ANNOUNCE_MONSTER" && (
              <div className="absolute bottom-20 left-1/2 -translate-x-1/2 lp-header-bar py-3.5 px-12 flex items-center justify-center min-w-[280px] z-30 font-black text-amber-200 text-xl md:text-2xl tracking-widest ps2-text-outline select-none animate-[fadeIn_0.4s_ease-out_forwards]">
                {tempSummonedMonster.name} 誕生！
              </div>
            )}

            {summonStep === "NAMING_PROMPT" && (
              <div className="absolute bottom-10 left-1/2 -translate-x-1/2 w-[92%] max-w-2xl lp-dialogue-bar px-8 pt-5 pb-7 z-30 flex flex-col items-center space-y-3 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="text-base font-black text-amber-300 tracking-wider ps2-text-outline select-none">
                  新しい名前を授けてくだされ
                </div>
                <div className="flex items-center space-x-3 w-full">
                  <input
                    type="text"
                    value={summonName}
                    onChange={(e) => setSummonName(e.target.value.slice(0, 15))}
                    placeholder="名前を入力してください"
                    maxLength={15}
                    className="px-4 py-2.5 bg-black/75 border-2 border-[#b7894a]/80 text-sm md:text-base text-white placeholder-slate-400 focus:outline-none focus:border-amber-300 flex-1"
                  />
                  <button
                    onClick={handleCompleteNaming}
                    className="mf-btn-gold px-7 pt-2 pb-3.5 font-black text-base cursor-pointer shrink-0"
                  >
                    決定
                  </button>
                </div>
              </div>
            )}

            <div className="h-6 shrink-0"></div>
          </div>
        )}

        {/* --- 5. RANCH SCREEN (Original 3-Zone Spatial Exploration + Sync Digest + Real GLB Health Check + Web3 Market!) --- */}
        {screen === "RANCH" && (
          <div className="w-full h-full flex justify-between items-stretch select-none relative overflow-hidden">
            
            {/* 5A. FULLSCREEN 3D WEBGL STAGE (Synchronized with the 3-zone panoramic camera slide so monster stays locked to the pasture!) */}
            {monster &&
              !isBarnMenuOpen &&
              ranchSubScreen !== "STATUS" &&
              ranchSubScreen !== "WARDROBE" &&
              ranchSubScreen !== "SHRINE" &&
              ranchSubScreen !== "SHOP" &&
              ranchSubScreen !== "BATTLE" &&
              ranchSubScreen !== "PROMOTE" &&
              ranchSubScreen !== "REWARDS" &&
              ranchSubScreen !== "CASINO" && (
              <div
                style={
                  ranchSubScreen === null
                    ? {
                        transform:
                          exploreZone === "TOWN_VIEW"
                            ? "translateX(100%)"
                            : exploreZone === "ARENA_VIEW"
                            ? "translateX(-100%)"
                            : "translateX(0%)",
                      }
                    : undefined
                }
                className={`absolute inset-0 z-0 select-none ${
                  ranchSubScreen === null
                    ? "transition-transform duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                    : ""
                } ${
                  zoomTransition?.phase === "DIVING"
                    ? "opacity-0 pointer-events-none transition-opacity duration-200"
                    : ranchSubScreen === null && exploreZone !== "RANCH_VIEW"
                    ? "pointer-events-none"
                    : "opacity-100 pointer-events-auto"
                } ${
                  isActionActive && !thrownItem ? "blur-md opacity-40 scale-95" : ""
                } ${
                  ranchSubScreen === "TRAIN" && isTrainPanelOpen
                    ? "md:-translate-x-[13%]"
                    : ""
                }`}
              >
                <MonsterRenderer 
                  key={`${monster.name}-${monster.repoName}-${monster.modelPath || getModelPathForLanguage(monster.language)}`}
                  monster={monster} 
                  animationState={ranchSubScreen === "TRAIN" ? trainingState : ((actionMessage && !selectedItemToThrow && !thrownItem) ? "work" : "idle")} 
                  offsetX={0}
                  isRanchTop={ranchSubScreen === null}
                  thrownItem={thrownItem}
                  thrownItemTarget={thrownItemTarget}
                  thrownItemId={thrownItemId}
                  onItemCatch={handleItemCatch}
                  onItemTimeout={handleItemTimeout}
                  onThrowExecute={selectedItemToThrow ? handleThrowExecute : undefined}
                />
              </div>
            )}

            {/* --- UNIFIED GLOBAL TOP-LEFT BACK BUTTON (Always steps back ONE level cleanly!) --- */}
            {monster && (ranchSubScreen !== null || isBarnMenuOpen) && !isActionActive && (() => {
              let backLabel = "牧場へ戻る";
              let onBack = () => changeRanchSubScreen(null);

              if (ranchSubScreen === "SHRINE" && shrineTab !== "MENU") {
                backLabel = "神殿へ戻る";
                onBack = () => {
                  setShrineTab("MENU");
                  setSelectedManageItem(null);
                };
              } else if (ranchSubScreen === "TRAIN" && isTrainPanelOpen) {
                backLabel = trainMenu === "WORK" ? "お仕事へ戻る" : "修行場へ戻る";
                onBack = () => setIsTrainPanelOpen(false);
              } else if (ranchSubScreen === "SHOP" && isShopCardOpen) {
                backLabel = "カウンターへ";
                onBack = () => setIsShopCardOpen(false);
              } else if (enteredFromBarn && ranchSubScreen !== null) {
                backLabel = "小屋へ戻る";
                onBack = () => {
                  setIsBarnMenuOpen(true);
                  changeRanchSubScreen(null, true);
                  setEnteredFromBarn(false);
                };
              } else if (isBarnMenuOpen) {
                backLabel = "牧場へ戻る";
                onBack = () => {
                  setIsBarnMenuOpen(false);
                  setEnteredFromBarn(false);
                };
              } else if (ranchSubScreen === "CASINO" && casinoGame !== "HALL") {
                backLabel = "カジノへ戻る";
                onBack = () => setCasinoGame("HALL");
              } else if (ranchSubScreen === "SHOP" || ranchSubScreen === "SHRINE" || ranchSubScreen === "CASINO") {
                backLabel = "街へ戻る";
                onBack = () => {
                  setCasinoGame("HALL");
                  changeRanchSubScreen(null);
                };
              } else if (
                ranchSubScreen === "BATTLE" ||
                ranchSubScreen === "PROMOTE" ||
                ranchSubScreen === "REWARDS"
              ) {
                backLabel = "広場へ戻る";
                onBack = () => changeRanchSubScreen(null);
              }

              return (
                <button
                  onClick={() => {
                    playCancel();
                    onBack();
                  }}
                  className="absolute top-5 left-6 z-40 pointer-events-auto mf-btn-blue px-6 pt-2.5 pb-4 text-base md:text-lg font-black tracking-wider cursor-pointer flex items-center gap-2"
                >
                  <span>◀</span>
                  <span>{backLabel}</span>
                </button>
              );
            })()}

            {/* --- TOP LEFT HANGING DATE SIGNBOARD (Suspended by twin dark-bronze rods from top edge!) --- */}
            {monster &&
              ranchSubScreen === null &&
              !isBarnMenuOpen && (
              <div className="absolute top-0 left-6 z-20 pointer-events-auto animate-[fadeIn_0.35s_ease-out_forwards]">
                {/* Twin Wrought-Iron Hanging Rods from Screen Top */}
                <div className="flex justify-between px-8 h-5 pointer-events-none">
                  <div className="w-1.5 h-full bg-gradient-to-r from-[#2c2118] via-[#7c6142] to-[#241910] shadow-md relative">
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#b8894a] border border-[#2a1c10]" />
                  </div>
                  <div className="w-1.5 h-full bg-gradient-to-r from-[#2c2118] via-[#7c6142] to-[#241910] shadow-md relative">
                    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#b8894a] border border-[#2a1c10]" />
                  </div>
                </div>
                <div className="mf-date-box px-6 pt-3 pb-4.5 select-none text-white min-w-[186px] -mt-0.5">
                  <div className="text-2xl font-bold tracking-[0.14em] text-slate-100 leading-snug">
                    {currentYear}年
                  </div>
                  <div className="text-2xl font-bold tracking-[0.12em] text-slate-100 leading-snug">
                    {currentMonth}月 {currentWeek}週
                  </div>
                </div>
              </div>
            )}

            {/* --- INTERACTIVE SCENE EXPLORATION (NO STATIC MENU LIST — PAN WITH ◀ ▶ ARROWS & TAP BUILDINGS!) --- */}
            {monster && ranchSubScreen === null && !isActionActive && !thrownItem && !selectedItemToThrow && (
              <>
                {/* Top-Center Bespoke Hanging 3D Map-Compass Navigation Bar */}
                {!isBarnMenuOpen && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center">
                    {/* Twin Slim Hanging Rods */}
                    <div className="w-[300px] flex justify-between h-3.5 pointer-events-none">
                      <div className="w-1 h-full bg-gradient-to-r from-[#2a1f16] via-[#8c6e49] to-[#22170e]" />
                      <div className="w-1 h-full bg-gradient-to-r from-[#2a1f16] via-[#8c6e49] to-[#22170e]" />
                    </div>
                    <div
                      className="w-[432px] h-[72px] -mt-1 px-14 flex items-center justify-between drop-shadow-[0_10px_18px_rgba(0,0,0,0.7)]"
                      style={{
                        background: "url('/ui/zone-nav-bar.png') center / 100% 100% no-repeat",
                      }}
                    >
                      {(
                        [
                          { id: "TOWN_VIEW", label: "街の広場" },
                          { id: "RANCH_VIEW", label: "マイ牧場" },
                          { id: "ARENA_VIEW", label: "闘技場前" },
                        ] as const
                      ).map((z, idx) => {
                        const active = exploreZone === z.id;
                        return (
                          <Fragment key={z.id}>
                            <button
                              type="button"
                              onClick={() => {
                                playSelect();
                                setIsBarnMenuOpen(false);
                                switchExploreZone(z.id);
                              }}
                              className={`relative px-2 py-1 text-sm md:text-base font-black tracking-wider cursor-pointer whitespace-nowrap transition-colors ${
                                active
                                  ? "text-amber-300 ps2-text-outline"
                                  : "text-amber-100/60 hover:text-amber-100"
                              }`}
                            >
                              {z.label}
                              {active && (
                                <span className="absolute left-1 right-1 -bottom-0.5 h-[2.5px] bg-gradient-to-r from-transparent via-amber-300 to-transparent shadow-[0_0_8px_#fcd34d]" />
                              )}
                            </button>
                            {idx < 2 && (
                              <span className="text-amber-300/30 text-xs select-none pointer-events-none">◆</span>
                            )}
                          </Fragment>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tactile 3D Low-Poly Brass Cogwheel Medallion (Settings) */}
                <button
                  onClick={() => { playConfirm(); setIsMenuOpen(true); }}
                  className="absolute top-3.5 right-4 z-30 pointer-events-auto w-12 h-12 flex items-center justify-center cursor-pointer transition-all duration-200 hover:brightness-115 active:translate-y-0.5 drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
                  title="システム設定"
                >
                  {settingsGearUrl ? (
                    <img
                      src={settingsGearUrl}
                      alt="設定"
                      className="w-12 h-12 object-contain select-none pointer-events-none transition-transform duration-300 hover:rotate-45"
                    />
                  ) : (
                    <Settings className="w-5 h-5 text-amber-200" />
                  )}
                </button>

                {/* CARVED 3D WOODEN LEFT SIGNPOST ARROW */}
                {exploreZone !== "TOWN_VIEW" && !isBarnMenuOpen && !zoomTransition && (
                  <button
                    onClick={() => {
                      playSelect();
                      switchExploreZone(exploreZone === "ARENA_VIEW" ? "RANCH_VIEW" : "TOWN_VIEW");
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-30 pointer-events-auto w-28 h-20 md:w-32 md:h-24 flex items-center justify-center pl-5 pr-2 cursor-pointer border-0 outline-none focus:outline-none focus-visible:outline-none transition-all duration-150 hover:brightness-115 active:translate-y-[calc(-50%+2px)] drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]"
                    style={{ background: "url('/ui/lp-nav-arrow-left.png') center / 100% 100% no-repeat" }}
                    title="左のエリアへ移動"
                  >
                    <span className="text-sm md:text-base font-black tracking-wider text-amber-50 ps2-text-outline -mt-1.5">
                      {exploreZone === "ARENA_VIEW" ? "牧場へ" : "街へ"}
                    </span>
                  </button>
                )}

                {/* CARVED 3D WOODEN RIGHT SIGNPOST ARROW */}
                {exploreZone !== "ARENA_VIEW" && !isBarnMenuOpen && !zoomTransition && (
                  <button
                    onClick={() => {
                      playSelect();
                      switchExploreZone(exploreZone === "TOWN_VIEW" ? "RANCH_VIEW" : "ARENA_VIEW");
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-30 pointer-events-auto w-28 h-20 md:w-32 md:h-24 flex items-center justify-center pr-5 pl-2 cursor-pointer border-0 outline-none focus:outline-none focus-visible:outline-none transition-all duration-150 hover:brightness-115 active:translate-y-[calc(-50%+2px)] drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]"
                    style={{ background: "url('/ui/lp-nav-arrow-right.png') center / 100% 100% no-repeat" }}
                    title="右のエリアへ移動"
                  >
                    <span className="text-sm md:text-base font-black tracking-wider text-amber-50 ps2-text-outline -mt-1.5">
                      {exploreZone === "TOWN_VIEW" ? "牧場へ" : "闘技場へ"}
                    </span>
                  </button>
                )}

                {/* DEDICATED 3D GUILD & ARENA PLAZA SCENE (Hidden while sliding camera, fades in cleanly on arrival!) */}
                {!isBarnMenuOpen && !zoomTransition && !isPanningZone && exploreZone === "ARENA_VIEW" && (
                  <GuildPlazaScene
                    claimableCount={claimableCount}
                    onEnterArena={() => enterSpot(50, 36, () => changeRanchSubScreen("BATTLE", true), "gravel")}
                    onOpenPromo={() => enterSpot(23, 44, () => changeRanchSubScreen("PROMOTE", true), "gravel")}
                    onOpenNotebook={() => enterSpot(77, 44, () => changeRanchSubScreen("REWARDS", true), "gravel")}
                  />
                )}

                {/* TAPPABLE BUILDING HOTSPOTS FOR RANCH & TOWN ZONES (Hidden while sliding camera, fades in cleanly on arrival!) */}
                {!isBarnMenuOpen && !zoomTransition && !isPanningZone && exploreZone !== "ARENA_VIEW" && (() => {
                  const hotspots: Array<{
                    id: string;
                    label: string;
                    x: number;
                    y: number;
                    pin: string;
                    btnClass: string;
                    badge?: number;
                    onTap: () => void;
                  }> =
                    exploreZone === "RANCH_VIEW"
                      ? [
                          {
                            id: "barn",
                            label: "牧場小屋",
                            x: 20.5,
                            y: 34,
                            pin: "/ui/lp-spot-pin.png",
                            btnClass: "mf-btn-gold",
                            onTap: () => enterSpot(20, 42, () => setIsBarnMenuOpen(true), "door"),
                          },
                          {
                            id: "windmill",
                            label: "修行場",
                            x: 52,
                            y: 28,
                            pin: "/ui/lp-spot-pin-blue.png",
                            btnClass: "mf-btn-blue",
                            badge:
                              repoCommits.filter((c) => !usedCommitShas.includes(c.sha)).length +
                              repoPulls.filter((p) => !usedPullNumbers.includes(p.number)).length,
                            onTap: () =>
                              enterSpot(52, 34, () => {
                                changeRanchSubScreen("TRAIN", true);
                                setTrainMenu("TRAIN_SELECT");
                              }, "dirt"),
                          },
                          {
                            id: "work-fence",
                            label: "お仕事",
                            x: 82,
                            y: 44,
                            pin: "/ui/lp-spot-pin-green.png",
                            btnClass: "mf-btn-green",
                            badge: repoIssues.filter((i) => !usedIssueNumbers.includes(i.number)).length,
                            onTap: () =>
                              enterSpot(82, 46, () => {
                                changeRanchSubScreen("TRAIN", true);
                                setTrainMenu("WORK");
                              }, "dirt"),
                          },
                        ]
                      : [
                          {
                            id: "shop-hut",
                            label: "ショップ・コルト",
                            x: 21,
                            y: 28,
                            pin: "/ui/lp-spot-pin-green.png",
                            btnClass: "mf-btn-green",
                            onTap: () => enterSpot(21, 52, () => changeRanchSubScreen("SHOP", true), "door"),
                          },
                          {
                            id: "guild-casino",
                            label: "ギルドカジノ",
                            x: 50,
                            y: 31,
                            pin: "/ui/lp-spot-pin.png",
                            btnClass: "mf-btn-gold",
                            onTap: () =>
                              enterSpot(50, 52, () => {
                                setCasinoGame("HALL");
                                changeRanchSubScreen("CASINO", true);
                              }, "door"),
                          },
                          {
                            id: "shrine-temple",
                            label: "円盤石の神殿",
                            x: 80,
                            y: 19,
                            pin: "/ui/lp-spot-pin-blue.png",
                            btnClass: "mf-btn-blue",
                            onTap: () => enterSpot(80, 42, () => changeRanchSubScreen("SHRINE", true), "gravel"),
                          },
                        ];

                  return (
                    <div className="absolute inset-0 z-20 pointer-events-none">
                      {hotspots.map((spot) => (
                        <button
                          key={spot.id}
                          onClick={spot.onTap}
                          style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                        >
                          {/* Single Crisp 3D Signpost Tag (Color-coded by facility type!) */}
                          <div className={`relative ${spot.btnClass} px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap flex items-center gap-1.5 transition-all duration-150 group-hover:brightness-115`}>
                            <span>{spot.label}</span>
                            {spot.badge && spot.badge > 0 ? (
                              <span className="absolute -top-2.5 -right-2.5 min-w-[24px] h-[24px] px-1.5 rounded-full bg-gradient-to-b from-rose-500 to-red-700 border-2 border-amber-200 text-white text-[11px] font-black flex items-center justify-center shadow-[0_3px_8px_rgba(0,0,0,0.65)] z-10">
                                {spot.badge > 99 ? "99+" : spot.badge}
                              </span>
                            ) : null}
                          </div>
                          {/* Compact Color-Coded 3D Inverted-Triangle Spot Marker (▼) */}
                          <img
                            src={spot.pin}
                            alt=""
                            className="w-6 h-6 object-contain scene-spot-pin drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)] transition-transform duration-150 group-hover:translate-y-0.5"
                          />
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {/* Startup-only Transient Git Activity Toast on My Ranch (Auto-dismisses after ~4.5s) */}
                {!isBarnMenuOpen && !zoomTransition && !isPanningZone && exploreZone === "RANCH_VIEW" && gitSyncToast && (
                  <button
                    type="button"
                    onClick={() => {
                      playConfirm();
                      gitToastTimersRef.current.forEach((id) => window.clearTimeout(id));
                      const goTrain = gitSyncToast.hasTrainDiff;
                      setGitSyncToast(null);
                      if (goTrain) {
                        enterSpot(52, 34, () => {
                          changeRanchSubScreen("TRAIN", true);
                          setTrainMenu("TRAIN_SELECT");
                        }, "dirt");
                      } else {
                        enterSpot(82, 46, () => {
                          changeRanchSubScreen("TRAIN", true);
                          setTrainMenu("WORK");
                        }, "dirt");
                      }
                    }}
                    className={`absolute top-[92px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto cursor-pointer lp-dialogue-bar px-4 py-1.5 flex items-center gap-2 shadow-xl hover:brightness-115 transition-all duration-500 ease-out ${
                      gitSyncToast.fading
                        ? "opacity-0 -translate-y-2 pointer-events-none"
                        : "opacity-100 translate-y-0 animate-[fadeIn_0.25s_ease-out]"
                    }`}
                  >
                    <GitCommit className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="text-xs font-black text-amber-50 ps2-text-outline whitespace-nowrap">
                      {gitSyncToast.text}
                    </span>
                    <span className="text-amber-300 text-[10px] font-black shrink-0">▶</span>
                  </button>
                )}

              </>
            )}

            {/* REAL-TIME 3D LOW-POLY BARN INTERIOR SCENE (Stays mounted behind Wardrobe / Data / Notebook when opened from inside Barn!) */}
            {monster && (isBarnMenuOpen || (enteredFromBarn && (ranchSubScreen === "STATUS" || ranchSubScreen === "REWARDS" || ranchSubScreen === "WARDROBE"))) && (
              <BarnInteriorScene
                monster={monster}
                claimableCount={claimableCount}
                hideHotspots={ranchSubScreen !== null || isActionActive}
                onOpenWardrobe={() => {
                  setEnteredFromBarn(true);
                  playSelect();
                  changeRanchSubScreen("WARDROBE", true);
                  setIsBarnMenuOpen(false);
                }}
                onOpenStatus={() => {
                  setEnteredFromBarn(true);
                  playSelect();
                  changeRanchSubScreen("STATUS", true);
                  setIsBarnMenuOpen(false);
                }}
                onOpenNotebook={() => {
                  setEnteredFromBarn(true);
                  playConfirm();
                  changeRanchSubScreen("REWARDS", true);
                  setIsBarnMenuOpen(false);
                }}
              />
            )}

            {/* 3D Equipment & Dress-Up Wardrobe Panel (Owned Gear Only!) */}
            {ranchSubScreen === "WARDROBE" && monster && !isActionActive && (
              <WardrobePanel
                monster={monster}
                unlockedEquipmentIds={unlockedEquipmentIds}
                isMuted={isMuted}
                onEquip={handleEquipMonster}
                equippedBattleArt={equippedBattleArt}
                totalDevActions={usedCommitShas.length + usedPullNumbers.length + usedIssueNumbers.length}
                onSelectBattleArt={handleSelectBattleArt}
              />
            )}

            {/* --- CENTER VIEWPORT --- */}
            <div className="flex-1 flex flex-col items-center justify-between p-4 relative pointer-events-none z-10 w-full h-full">
              {actionMessage && !isActionActive && (
                <div className="ps2-glass px-6 py-3 text-sm md:text-base text-center text-yellow-300 font-black ps2-text-outline pointer-events-auto mt-24">
                  {actionMessage}
                </div>
              )}
              
              <div></div>
              
              {/* Call-to-summon layout when monster is missing */}
              {!monster && !isActionActive && ranchSubScreen === null && (
                <div className="ps2-glass p-6 max-w-md text-center pointer-events-auto mt-36 animate-[fadeIn_0.3s_ease-out]">
                  <span className="ps2-green-label inline-block px-3 py-0.5 text-xs font-black mb-2">案内</span>
                  <h3 className="text-lg font-black text-white ps2-text-outline mb-2">
                    モンスターが未登録です
                  </h3>
                  <p className="text-sm text-slate-200 leading-relaxed mb-4">
                    街マップの【モンスター神殿】から、GitHubリポジトリ（円盤石）を使って相棒を召喚してください。
                  </p>
                  <button
                    onClick={() => { playSelect(); changeRanchSubScreen("SHRINE"); }}
                    className="ps2-green-label py-2.5 px-6 font-black text-base cursor-pointer"
                  >
                    神殿へ移動する
                  </button>
                </div>
              )}

              {/* Bottom Vitals Bar (Warm 3D Low-Poly Floating Rock & Timber Ledge — Restored!) */}
              {monster && (ranchSubScreen === null || ranchSubScreen === "TRAIN") && !isBarnMenuOpen && !isActionActive && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[92%] max-w-[560px] lp-ledge-bar px-10 pt-3.5 pb-7 grid grid-cols-3 items-center divide-x divide-slate-300/25 pointer-events-auto select-none">
                  {/* POPULARITY */}
                  <div className="px-2 text-center">
                    <div className="text-[10px] font-black tracking-[0.14em] text-amber-200/90 ps2-text-outline">
                      POPULARITY
                    </div>
                    <div className="text-base md:text-lg font-bold text-white tracking-[0.14em] ps2-text-outline">
                      {monster.popularity}
                    </div>
                  </div>

                  {/* LOYALTY */}
                  <div className="px-2 text-center">
                    <div className="text-[10px] font-black tracking-[0.14em] text-amber-200/90 ps2-text-outline">
                      LOYALTY
                    </div>
                    <div className="text-base md:text-lg font-bold text-white tracking-[0.14em] ps2-text-outline">
                      {monster.loyalty}
                    </div>
                  </div>

                  {/* MONEY */}
                  <div className="px-2 text-right pr-3">
                    <div className="text-[10px] font-black tracking-[0.14em] text-amber-200/90 ps2-text-outline">
                      MONEY
                    </div>
                    <div className="text-base md:text-lg font-bold text-amber-300 tracking-[0.12em] ps2-text-outline">
                      {gold.toLocaleString()}G
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Training / Feed Action Pop-up Window */}
            {isActionActive && currentActionType !== null && monster && (
              <div className="absolute inset-0 bg-black/55 z-[99] flex flex-col items-center justify-between pb-0 select-none pointer-events-auto">
                <div className="mt-24 ps2-glass p-6 flex flex-col items-center w-80 h-[290px] relative animate-[fadeIn_0.2s_ease-out]">
                  <div className="w-full flex-1 bg-black/60 border border-slate-400/50 rounded overflow-hidden relative">
                    <MonsterRenderer 
                      monster={monster} 
                      animationState={trainingState} 
                      size={240}
                    />
                  </div>
                  <div className="w-full text-center font-black tracking-widest text-yellow-300 text-sm ps2-text-outline pt-2 mt-1">
                    {currentActionType === "TRAIN" && "修行中"}
                    {currentActionType === "FEED" && "ケア中"}
                  </div>
                </div>

                {actionMessage && (
                  <div className="w-full max-w-4xl px-4 relative shrink-0 mb-6">
                    <div className="lp-dialogue-bar min-h-[88px] px-8 pt-4 pb-5 flex items-center justify-center">
                      <div className="w-full text-center font-black text-white text-base md:text-xl tracking-wide leading-relaxed ps2-text-outline">
                        <TypewriterText text={actionMessage} speed={30} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Slack off overlay */}
            {slackOffEvent && (
              <div className="absolute inset-0 bg-black/65 z-[150] flex items-center justify-center p-4">
                <div className="w-full max-w-md ps2-glass p-7 text-center pointer-events-auto space-y-5">
                  <span className="ps2-green-label inline-block px-4 py-1 text-sm font-black">
                    育成イベント
                  </span>
                  <p className="text-lg text-white font-black leading-relaxed ps2-text-outline">
                    <TypewriterText text={`${monster?.name} はサボって遊んでいます！どうしますか？`} speed={35} />
                  </p>
                  <div className="space-y-3">
                    <button
                      onClick={() => handleScoldChoice(true)}
                      className="ps2-green-label w-full py-3 text-base font-black cursor-pointer"
                    >
                      厳しく叱る（忠誠度 +12 / ストレス +10）
                    </button>
                    <button
                      onClick={() => handleScoldChoice(false)}
                      className="ps2-menu-btn w-full py-3 text-base font-black cursor-pointer"
                    >
                      優しく見逃す（忠誠度 -8 / ストレス -5）
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 1A. SPATIAL LANDMARK SELECTION FOR TRAINING GROUND & WORK CLEARING (Tap physical stations in the scene!) */}
            {ranchSubScreen === "TRAIN" && monster && !isActionActive && !isTrainPanelOpen && (
              <div className="absolute inset-0 z-20 pointer-events-none select-none animate-[fadeIn_0.25s_ease-out]">
                {trainMenu === "TRAIN_SELECT" ? (
                  <>
                    {/* Left Physical Station: Wooden Striking Dummy & Hurdles -> Commit Training */}
                    <button
                      onClick={() => {
                        playSelect();
                        setTrainTab("COMMIT");
                        setIsTrainPanelOpen(true);
                      }}
                      style={{ left: "15%", top: "38%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-gold px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-amber-200">
                        コミット修練（木人）
                      </div>
                      <img
                        src="/ui/lp-spot-pin.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>

                    {/* Right Physical Station: Training Dojo Pavilion -> PR Special Training */}
                    <button
                      onClick={() => {
                        playSelect();
                        setTrainTab("PR");
                        setIsTrainPanelOpen(true);
                      }}
                      style={{ left: "72%", top: "24%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-blue px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-sky-200">
                        PR特訓（道場）
                      </div>
                      <img
                        src="/ui/lp-spot-pin-blue.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>
                  </>
                ) : (
                  <>
                    {/* Left Work Station: Issue Board -> Select Existing Issues */}
                    <button
                      onClick={() => {
                        playSelect();
                        setWorkTab("SELECT_ISSUE");
                        setIsTrainPanelOpen(true);
                      }}
                      style={{ left: "19%", top: "29%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-green px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-emerald-200">
                        課題一覧（お仕事）
                      </div>
                      <img
                        src="/ui/lp-spot-pin-green.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>

                    {/* Right Work Station: Register New Task */}
                    <button
                      onClick={() => {
                        playSelect();
                        setWorkTab("CREATE_ISSUE");
                        setIsTrainPanelOpen(true);
                      }}
                      style={{ left: "77%", top: "25%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-gold px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-amber-200">
                        新しい課題を登録
                      </div>
                      <img
                        src="/ui/lp-spot-pin.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* 1B. WIDE REPOSITORY WORK PANEL OR ANIMATED COMMIT-TREE AUTO-TRAINER (No redundant 2-tab switcher!) */}
            {ranchSubScreen === "TRAIN" && monster && !isActionActive && isTrainPanelOpen && (
              trainMenu === "TRAIN_SELECT" ? (
                <CommitTreeTrainer
                  mode={trainTab}
                  commits={repoCommits}
                  pulls={repoPulls}
                  usedCommitShas={usedCommitShas}
                  usedPullNumbers={usedPullNumbers}
                  isLoading={isLoadingRepoData}
                  isMuted={isMuted}
                  onAutoApplyCommits={handleAutoCommitTreeTrain}
                  onAutoApplyPulls={handleAutoPullTreeTrain}
                />
              ) : (
                <div
                  className="absolute inset-x-4 md:inset-x-10 top-16 bottom-6 z-30 pointer-events-auto flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.9)] animate-[fadeIn_0.2s_ease-out_forwards]"
                  style={{
                    background: "url('/ui/quest-board-frame.jpg') center / 100% 100% no-repeat",
                  }}
                >
                  {/* Dead-Center Title Inside Top Forest Guild Carved Wooden Plaque */}
                  <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[11.2%] flex items-center justify-center gap-2 pointer-events-none z-20">
                    <Briefcase className="w-4 h-4 md:w-5 md:h-5 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                    <span className="text-base md:text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                      {workTab === "SELECT_ISSUE" ? "リポジトリ課題一覧（お仕事）" : "新しい課題を登録 (+300G)"}
                    </span>
                  </div>

                  {/* Inner Safe Area (Zero stretching, zero overflow!) */}
                  <div className="flex-1 min-h-0 mx-[6.6%] mt-[15.6%] mb-[8.4%] flex flex-col overflow-hidden px-3">
                    {workTab === "SELECT_ISSUE" ? (
                      <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-3 content-start">
                        {isLoadingRepoData ? (
                          <div className="col-span-2 text-center py-12 text-base text-white/85 animate-pulse font-black ps2-text-outline">
                            読込中...
                          </div>
                        ) : repoIssues.filter(issue => !usedIssueNumbers.includes(issue.number)).length === 0 ? (
                          <div className="col-span-2 bg-black/45 border border-amber-200/25 p-8 text-center space-y-2.5 my-4">
                            <CircleCheck className="w-10 h-10 text-emerald-300 mx-auto opacity-90" />
                            <div className="text-lg font-black text-white ps2-text-outline">
                              未解決の課題はありません
                            </div>
                            <p className="text-sm text-white/80 leading-relaxed">
                              お仕事場の「新しい課題を登録」スポットからタスクを追加すると報酬 +300G を獲得できます。
                            </p>
                          </div>
                        ) : (
                          repoIssues
                            .filter(issue => !usedIssueNumbers.includes(issue.number))
                            .map((issue) => (
                              <div
                                key={issue.number}
                                className="bg-black/45 border border-amber-200/25 p-4 text-left flex flex-col justify-between gap-2.5"
                              >
                                <div className="flex justify-between items-center text-xs font-bold text-amber-100/75">
                                  <span className="font-mono">#{issue.number}</span>
                                  <span className="text-amber-300 font-black text-sm ps2-text-outline">+200G~</span>
                                </div>
                                <div className="text-base font-black text-white ps2-text-outline truncate">
                                  {issue.title}
                                </div>
                                {issue.body && (
                                  <div className="text-xs text-slate-200/85 leading-normal truncate bg-black/35 px-3 py-1.5 border border-white/10">
                                    {issue.body}
                                  </div>
                                )}
                                <div className="flex justify-end pt-1">
                                  <button
                                    onClick={() => handleSelectIssueWork(issue)}
                                    className="mf-btn-gold px-7 pt-1.5 pb-3 text-sm font-black cursor-pointer shrink-0"
                                  >
                                    消化する
                                  </button>
                                </div>
                              </div>
                            ))
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 overflow-y-auto max-w-2xl mx-auto w-full flex flex-col justify-between space-y-4 py-2">
                        <div className="space-y-4">
                          <div className="space-y-1.5">
                            <label className="block text-sm font-black text-amber-100 ps2-text-outline">課題名 (必須)</label>
                            <input
                              type="text"
                              value={newIssueTitle}
                              onChange={(e) => setNewIssueTitle(e.target.value)}
                              placeholder="バグ修正・新機能追加など"
                              className="w-full bg-black/55 border border-amber-200/35 px-4 py-3 text-base text-white placeholder-white/40 outline-none focus:border-amber-300"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="block text-sm font-black text-amber-100 ps2-text-outline">詳細メモ</label>
                            <textarea
                              value={newIssueBody}
                              onChange={(e) => setNewIssueBody(e.target.value)}
                              placeholder="作業内容のメモ..."
                              rows={4}
                              className="w-full bg-black/55 border border-amber-200/35 px-4 py-3 text-base text-white placeholder-white/40 outline-none focus:border-amber-300 resize-none"
                            />
                          </div>
                        </div>
                        <div className="flex justify-center pt-2">
                          <button
                            disabled={isSubmittingIssue || !newIssueTitle.trim()}
                            onClick={handleCreateIssueWork}
                            className="mf-btn-gold px-12 pt-2.5 pb-4 font-black text-base cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            登録してお仕事完了 (+300G)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {/* 2.2. 3D EQUIPMENT SHOP (Shop Colt — Weekly Rotating 6-Item 3D Equipment Shop!) */}
            {ranchSubScreen === "SHOP" && monster && (
              <EquipmentShopPanel
                monster={monster}
                gold={gold}
                currentYear={currentYear}
                currentMonth={currentMonth}
                currentWeek={currentWeek}
                unlockedEquipmentIds={unlockedEquipmentIds}
                isMuted={isMuted}
                onBuyAndEquip={handleUnlockAndEquip}
                onEquipOwned={(slot, itemId) => handleEquipMonster(slot, itemId)}
              />
            )}

            {/* Legacy TOWN map removed — replaced by seamless 3-zone pan exploration */}

            {/* 2.3E. GUILD CASINO (HALL + HIGH & LOW / SLOT / QUIZ) */}
            {ranchSubScreen === "CASINO" && monster && (
              <CasinoHighLow
                gold={gold}
                isMuted={isMuted}
                activeGame={casinoGame}
                onChangeGame={setCasinoGame}
                onGoldChange={(delta, logMessage) => {
                  const nextGold = Math.max(0, gold + delta);
                  setGold(nextGold);
                  const nextLogs = logMessage
                    ? [`[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${logMessage}`, ...logs]
                    : logs;
                  if (logMessage) setLogs(nextLogs);
                  saveGame(
                    monster,
                    currentWeek,
                    currentMonth,
                    currentYear,
                    nextLogs,
                    nextGold,
                    inventory,
                    usedIssueNumbers,
                    usedCommitShas,
                    usedPullNumbers
                  );
                }}
                onClose={() => changeRanchSubScreen(null)}
              />
            )}

            {/* 2.3B. BATTLE ARENA SCREEN */}
            {ranchSubScreen === "BATTLE" && monster && (
              <BattleArena
                monster={monster}
                battleRecord={battleRecord}
                isMuted={isMuted}
                equippedBattleArt={equippedBattleArt}
                onBattleComplete={handleBattleComplete}
                onGoPromote={() => changeRanchSubScreen("PROMOTE")}
                onClose={() => changeRanchSubScreen(null)}
              />
            )}

            {/* 2.3C. PROMOTION & RANKING BOARD */}
            {ranchSubScreen === "PROMOTE" && monster && (
              <PromotionBoard
                monster={monster}
                battleRecord={battleRecord}
                promoTagline={promoTagline}
                equippedTitle={equippedTitle}
                totalShares={totalShares}
                isMuted={isMuted}
                onSaveTagline={handleSaveTagline}
                onSharePromo={handleSharePromo}
                onClose={() => changeRanchSubScreen(null)}
              />
            )}

            {/* 2.3D. REWARDS & ACHIEVEMENTS */}
            {ranchSubScreen === "REWARDS" && (
              <RewardsPanel
                context={achievementContext}
                claimedIds={claimedAchievements}
                equippedTitle={equippedTitle}
                githubLogin={githubUser?.login}
                transparentBg={enteredFromBarn}
                isMuted={isMuted}
                onClaimAchievement={handleClaimAchievement}
                onEquipTitle={handleEquipTitle}
                onClose={() => changeRanchSubScreen(null)}
              />
            )}

            {/* 2.4. STATUS SCREEN (Clean 3D Carved Board + Stationary Animated Idle Monster!) */}
            {ranchSubScreen === "STATUS" && monster && !isActionActive && (
              <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between px-6 pt-5 pb-4 animate-[fadeIn_0.25s_ease-out_forwards] select-none">

                {/* Top-Right Compact Rank & Title Strip */}
                <div className="w-full max-w-6xl mx-auto flex items-center justify-end pointer-events-auto">
                  <div className="mf-date-box px-5 pt-1.5 pb-3 text-xs md:text-sm font-black text-amber-300 flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-4 h-4 text-amber-300" />
                      <span>{equippedTitle}</span>
                    </span>
                    <span className="text-white/35">|</span>
                    <span className="inline-flex items-center gap-1 text-white">
                      <Swords className="w-3.5 h-3.5 text-sky-300" />
                      <span>{battleRecord.wins}勝{battleRecord.losses}敗 ({battleRecord.rankPoints.toLocaleString()} RP)</span>
                    </span>
                  </div>
                </div>

                {/* Middle Row: Left 3D Carved Data Board (Zero nested plates!) + Right Animated Idle Monster */}
                <div className="w-full max-w-6xl mx-auto flex-1 min-h-0 flex items-center justify-between gap-6 pointer-events-none my-1">
                  <div
                    className="w-[690px] h-[495px] relative flex flex-col overflow-hidden pointer-events-auto shadow-[0_24px_56px_rgba(0,0,0,0.9)]"
                    style={{
                      background: "url('/ui/ranking-board-frame.jpg') center / 100% 100% no-repeat",
                    }}
                  >
                    {/* Centered Title Inside Top Carved Brass Plaque */}
                    <div className="absolute top-[3.2%] left-1/2 -translate-x-1/2 h-[10.8%] flex items-center justify-center pointer-events-none z-20">
                      <span className="text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                        モンスターデータ
                      </span>
                    </div>

                    {/* Clean Inner Safe Area (Zero nested metal plates, zero overflow!) */}
                    <div className="flex-1 min-h-0 mx-[7.2%] mt-[15.2%] mb-[8.6%] flex flex-col justify-between gap-3 px-2">
                      {/* 6 Core Stat Bars */}
                      <div className="flex flex-col gap-2">
                        {[
                          { name: "ライフ", key: "lif", color: "text-amber-300", gradient: "from-amber-300 via-yellow-400 to-amber-500" },
                          { name: "ちから", key: "pow", color: "text-rose-300", gradient: "from-rose-400 via-red-500 to-red-600" },
                          { name: "丈夫さ", key: "def", color: "text-sky-300", gradient: "from-sky-400 via-blue-500 to-indigo-600" },
                          { name: "命中", key: "acc", color: "text-fuchsia-300", gradient: "from-fuchsia-400 via-purple-500 to-purple-600" },
                          { name: "回避", key: "spd", color: "text-teal-300", gradient: "from-cyan-300 via-teal-400 to-emerald-500" },
                          { name: "かしこさ", key: "int", color: "text-emerald-300", gradient: "from-lime-300 via-emerald-400 to-green-600" },
                        ].map((param) => {
                          const val = monster.stats[param.key as keyof typeof monster.stats];
                          const lv = Math.max(1, Math.floor(val / 50));
                          const percent = Math.max(4, ((val % 50) / 50) * 100);
                          return (
                            <div key={param.key} className="flex items-center gap-3 h-7">
                              <span className={`w-20 text-sm font-black shrink-0 ps2-text-outline ${param.color}`}>
                                {param.name}
                              </span>
                              <span className="text-xs font-black text-amber-200/90 w-11 shrink-0 font-mono">
                                Lv.{lv}
                              </span>
                              <div className="mf-gauge-track flex-1 h-4 overflow-hidden relative">
                                <div className={`h-full rounded-full bg-gradient-to-r ${param.gradient} relative transition-all duration-500`} style={{ width: `${percent}%` }}>
                                  <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-black/25 pointer-events-none" />
                                </div>
                              </div>
                              <span className="w-12 text-right text-white font-mono font-black text-base ps2-text-outline">
                                {val}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      {/* Clean Flat-Accent Summary Grid (Zero nested metal plates!) */}
                      <div className="border-t border-amber-200/25 pt-3 grid grid-cols-2 gap-x-6 gap-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-black text-amber-200/85 w-14 shrink-0">人気度</span>
                          <div className="mf-gauge-track flex-1 h-3 overflow-hidden">
                            <div className="h-full rounded-full bg-gradient-to-r from-orange-400 to-yellow-300" style={{ width: `${monster.popularity}%` }} />
                          </div>
                          <span className="w-9 text-right text-sm font-mono font-black text-amber-300">{monster.popularity}</span>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-black text-amber-200/85 w-14 shrink-0">忠誠度</span>
                          <div className="mf-gauge-track flex-1 h-3 overflow-hidden">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-300" style={{ width: `${monster.loyalty}%` }} />
                          </div>
                          <span className="w-9 text-right text-sm font-mono font-black text-emerald-300">{monster.loyalty}</span>
                        </div>

                        <div className="flex items-center justify-between bg-black/40 border border-white/10 px-3.5 py-1.5 text-xs">
                          <span className="font-bold text-slate-300">総合ステータス</span>
                          <span className="text-base font-mono font-black text-amber-300">
                            {(monster.stats.lif + monster.stats.pow + monster.stats.def + monster.stats.acc + monster.stats.spd + monster.stats.int).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex items-center justify-between bg-black/40 border border-white/10 px-3.5 py-1.5 text-xs gap-2">
                          <span className="font-bold text-slate-300 shrink-0">出自</span>
                          <span className="font-mono font-bold text-sky-200 truncate">
                            {(monster.repoName.split("/").filter(Boolean).pop() || monster.repoName)} · {monster.language}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Stationary Animated Idle 3D Monster (No walking, alive & breathing!) */}
                  <div className="flex flex-1 items-center justify-center pointer-events-none">
                    <div className="w-[390px] h-[390px] flex items-center justify-center">
                      <MonsterRenderer
                        monster={monster}
                        animationState="idle"
                        customRotationY={-0.32}
                        size={390}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom Native Ultra-Wide Winged Bronze & Emerald Status Banner */}
                <div className="w-full max-w-6xl mx-auto lp-status-footer px-16 pt-4 pb-5 pointer-events-auto">
                  <div className="flex flex-wrap md:flex-nowrap items-stretch divide-x divide-amber-200/20 text-white">
                    <div className="flex-[0.8] py-1.5 px-3 flex items-center justify-center space-x-2.5">
                      <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider">TYPE</span>
                      <div className="grid grid-cols-12 gap-0 w-7 h-7 bg-black/50 border border-white/25 p-0.5 shrink-0">
                        {monster.pixelGrid.map((row, rIdx) =>
                          row.map((color, cIdx) => (
                            <div
                              key={`${rIdx}-${cIdx}`}
                              className="w-[1.8px] h-[1.8px]"
                              style={{ backgroundColor: color === "transparent" ? "transparent" : color }}
                            />
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex-[1.8] py-1.5 px-4 flex flex-col justify-center">
                      <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider leading-none">NAME</span>
                      <span className="text-white font-black text-base md:text-lg truncate tracking-wide ps2-text-outline mt-1">
                        {monster.name}
                      </span>
                    </div>

                    <div className="flex-[2.4] py-1.5 px-4 flex flex-col justify-center">
                      <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider leading-none">SPECIES</span>
                      <span className="text-amber-300 font-extrabold text-sm md:text-base truncate tracking-wide ps2-text-outline mt-1">
                        {monster.species}
                      </span>
                    </div>

                    <div className="flex-[0.7] py-1.5 px-3 flex flex-col items-center justify-center">
                      <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider leading-none">GRADE</span>
                      <span className="text-amber-300 font-black text-lg md:text-xl ps2-text-outline mt-0.5 leading-none">
                        {monster.grade}
                      </span>
                    </div>

                    <div className="flex-[1.4] py-1.5 px-4 flex flex-col items-end justify-center">
                      <span className="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider leading-none">AGE</span>
                      <span className="text-white font-black text-base md:text-lg whitespace-nowrap tracking-wide ps2-text-outline mt-1">
                        {Math.floor(monster.age / 48)}歳 {Math.floor((monster.age % 48) / 4)}ヶ月
                      </span>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* 2.5. COLLECTION FLOATING HUD (歴代モンスター名簿) */}
            {ranchSubScreen === "COLLECTION" && (
              <div className="ps2-glass absolute inset-x-12 md:inset-x-24 top-20 bottom-20 p-6 md:p-7 shadow-2xl flex flex-col space-y-4 z-20 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="flex justify-between items-center border-b border-white/15 pb-3">
                  <div className="ps2-green-label px-4 py-1 text-base font-black tracking-wider">👾 歴代モンスター名簿</div>
                  <div className="flex items-center space-x-3">
                    <div className="ps2-indigo-bar px-3.5 py-1 rounded-lg text-sm font-black text-white ps2-text-outline">合計: {hallOfFame.length} 体</div>
                    <button
                      onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                      className="ps2-menu-btn px-4 py-1.5 text-xs font-black cursor-pointer"
                    >
                      ◀ 戻る
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto scrollbar-thin space-y-3.5 pr-2">
                  {hallOfFame.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-white/75 py-12">
                      <span className="text-4xl mb-3 block">📖</span>
                      <p className="text-sm font-black ps2-text-outline">まだ引退・殿堂入りしたモンスターが登録されていません。</p>
                      <p className="text-xs text-white/60 mt-1.5">状態画面からモンスターを引退させてください。</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {hallOfFame.map((hf) => (
                        <div key={hf.id} className="ps2-indigo-bar p-4 rounded-xl flex space-x-4 shadow-md hover:brightness-110 transition-all">
                          <div className="w-20 h-20 bg-black/45 rounded-xl border border-white/20 overflow-hidden flex items-center justify-center shrink-0">
                            <div className="grid grid-cols-12 gap-0 w-16 h-16 transform scale-95">
                              {(hf.pixelGrid || generateMonster({ name: hf.repoName, owner: { login: hf.repoOwner } } as any).pixelGrid).map((row, rIdx) =>
                                row.map((color, cIdx) => (
                                  <div
                                    key={`${rIdx}-${cIdx}`}
                                    className="w-[5.3px] h-[5.3px]"
                                    style={{ backgroundColor: color === "transparent" ? "transparent" : color }}
                                  />
                                ))
                              )}
                            </div>
                          </div>

                          <div className="flex-1 space-y-1.5 text-xs text-white/90">
                            <div className="flex justify-between items-center">
                              <span className="text-white font-black text-base ps2-text-outline">{hf.name}</span>
                              <span className="text-[11px] bg-black/45 px-2.5 py-0.5 rounded-full text-amber-300 font-bold border border-white/15">{hf.retiredDate} 登録</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5 text-xs border-t border-white/15 pt-1.5">
                              <div>種族: <span className="text-amber-300 font-black">{hf.species}</span></div>
                              <div>開発: <span className="text-white font-bold">{hf.language}</span></div>
                              <div className="col-span-2 truncate">リポジトリ: <span className="text-white/75">{hf.repoOwner}/{hf.repoName}</span></div>
                            </div>
                            <div className="text-xs text-white/80">
                              称号: <span className="text-emerald-300 font-black">{hf.title}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. SUMMON SHRINE FLOATING HUD */}
            {ranchSubScreen === "SHRINE" && (
              <>
                {/* A. SHRINE SPATIAL SANCTUARY: Tap physical Altar (Summon) or Crystal Vault (Manage) */}
                {shrineTab === "MENU" && (
                  <div className="absolute inset-0 z-20 pointer-events-none select-none animate-[fadeIn_0.25s_ease-out]">
                    {/* Left Landmark: Circular Summoning Altar */}
                    <button
                      onClick={() => { playConfirm(); setShrineTab("SUMMON_SELECT"); scanLocalRepos(); }}
                      style={{ left: "36%", top: "38%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-gold px-6 pt-2.5 pb-4 text-base md:text-lg font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-amber-200">
                        円盤石の祭壇（召喚）
                      </div>
                      <img
                        src="/ui/lp-spot-pin.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>

                    {/* Right Landmark: Crystal Stasis Archive Vault */}
                    <button
                      onClick={() => { playConfirm(); setShrineTab("MANAGE"); setSelectedManageItem(null); }}
                      style={{ left: "70%", top: "36%" }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
                    >
                      <div className="mf-btn-blue px-6 pt-2.5 pb-4 text-base md:text-lg font-black whitespace-nowrap transition-all duration-150 group-hover:brightness-115 group-hover:ring-2 group-hover:ring-sky-200">
                        冬眠・管理庫
                      </div>
                      <img
                        src="/ui/lp-spot-pin-blue.png"
                        alt=""
                        className="w-7 h-7 object-contain scene-spot-pin drop-shadow-[0_4px_6px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
                      />
                    </button>
                  </div>
                )}

                {/* B. SUMMON_SELECT: Bespoke 16:9 High-Res Ancient Shrine Summoning Tablet */}
                {shrineTab === "SUMMON_SELECT" && (
                  <div
                    className="absolute inset-x-8 top-14 bottom-4 shadow-[0_28px_64px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden z-20 pointer-events-auto animate-[fadeIn_0.25s_ease-out_forwards]"
                    style={{
                      background: "url('/ui/shrine-summon-board.jpg') center / 100% 100% no-repeat",
                    }}
                  >
                    {/* Centered Title Inside Carved Top Stone-Gold Plaque */}
                    <div className="absolute top-[2.6%] left-1/2 -translate-x-1/2 h-[11.2%] flex items-center justify-center pointer-events-none z-20">
                      <span className="text-lg md:text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                        円盤石・ディスク召喚
                      </span>
                    </div>

                    {/* Immediate Scanning Progress Overlay */}
                    {isLoadingRepos && (
                      <div className="absolute inset-0 z-40 bg-black/75 flex flex-col items-center justify-center gap-3 animate-[fadeIn_0.15s_ease-out]">
                        <RefreshCw className="w-11 h-11 text-amber-300 animate-spin" />
                        <div className="text-lg font-black text-amber-100 ps2-text-outline">
                          円盤石をスキャン・解析中...
                        </div>
                        <div className="text-xs font-bold text-white/75">
                          リポジトリの構成と言語を読み取っています
                        </div>
                      </div>
                    )}

                    {/* Inner Safe Area */}
                    <div className="flex-1 min-h-0 mx-[7.0%] mt-[13.6%] mb-[7.6%] flex flex-col space-y-2.5 px-2 overflow-hidden">
                      {/* Source Selector Tabs + Search on Compact Top Row */}
                      <div className="flex items-center gap-2 shrink-0">
                        {[
                          { id: "LOCAL", label: "ローカル" },
                          { id: "GITHUB", label: "GitHub" },
                          { id: "DEMO", label: "デモディスク" }
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            onClick={() => {
                              playSelect();
                              setSummonSourceTab(tab.id as any);
                              if (tab.id === "LOCAL") {
                                scanLocalRepos();
                              } else if (tab.id === "DEMO") {
                                setRepos(getMockRepositories());
                              }
                            }}
                            className={`pt-1.5 pb-3 px-5 text-center text-xs md:text-sm font-black cursor-pointer transition-all shrink-0 ${
                              summonSourceTab === tab.id
                                ? "mf-btn-gold brightness-110"
                                : "mf-btn-blue opacity-80 hover:opacity-100"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="リポジトリ名で検索..."
                          className="flex-1 min-w-0 px-3.5 py-2 bg-black/50 border border-amber-200/30 rounded-lg text-sm text-white placeholder-white/45 focus:outline-none focus:border-amber-300 transition-colors"
                        />
                      </div>

                      {/* Tab Contents */}
                      <div className="flex-1 min-h-0 flex flex-col space-y-2">

                      {/* 1. LOCAL REPOS TAB */}
                      {summonSourceTab === "LOCAL" && (
                        <div className="flex-1 flex flex-col min-h-0 space-y-2">
                          {isScanningLocal ? (
                            <div className="flex-1 flex flex-col items-center justify-center space-y-3">
                              <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin" />
                              <div className="text-base font-black text-white ps2-text-outline">PC内の Git プロジェクトを自動検出中...</div>
                              <div className="text-xs text-white/70">ホームディレクトリ直下などを探索しています</div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col min-h-0 space-y-2">
                              {/* Spacious 2-Column Path Scan Grid */}
                              <div className="flex-1 min-h-0 bg-black/35 border border-white/15 rounded-xl overflow-y-auto p-2.5">
                                {localRepos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                                  <div className="h-full flex flex-col items-center justify-center text-white/70 space-y-2 p-6">
                                    <span className="text-sm font-bold">Git プロジェクトが自動検出されませんでした。</span>
                                    <button
                                      onClick={scanLocalRepos}
                                      className="mf-btn-blue mt-2 px-5 pt-1.5 pb-2.5 text-xs font-black cursor-pointer"
                                    >
                                      再スキャン
                                    </button>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-2 gap-2.5">
                                    {localRepos
                                      .filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                      .map((rp, idx) => (
                                        <button
                                          key={idx}
                                          disabled={isLoadingRepos}
                                          onClick={() => summonFromLocalRepoPath(rp.path)}
                                          className="w-full px-3.5 py-2.5 bg-slate-900/80 hover:bg-slate-800/90 border border-amber-200/25 hover:border-amber-300/70 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer text-left disabled:opacity-50"
                                        >
                                          <div className="min-w-0 flex-1">
                                            <span className="text-sm font-black text-white ps2-text-outline block truncate">{rp.name}</span>
                                            <span className="text-[11px] text-white/65 mt-0.5 block truncate">{rp.path}</span>
                                          </div>
                                          <span className="mf-btn-green text-[11px] font-black shrink-0 px-3 pt-1 pb-2">
                                            スキャン
                                          </span>
                                        </button>
                                      ))}
                                  </div>
                                )}
                              </div>

                              {/* Compact Manual folder scan fallback */}
                              <div className="bg-black/45 border border-amber-200/25 px-3 py-1.5 rounded-lg shrink-0 flex items-center gap-2">
                                <span className="text-xs text-white/85 font-bold shrink-0">手動パス:</span>
                                <input
                                  type="text"
                                  value={localRepoPath}
                                  onChange={(e) => setLocalRepoPath(e.target.value)}
                                  placeholder="/home/sh1ragami/my-project"
                                  className="flex-1 min-w-0 px-3 py-1 bg-black/50 border border-white/25 rounded text-xs text-white placeholder-white/45 outline-none focus:border-emerald-400"
                                />
                                <button
                                  onClick={() => summonFromLocalRepoPath(localRepoPath)}
                                  disabled={!localRepoPath || isLoadingRepos}
                                  className="mf-btn-green px-4 pt-1 pb-2 font-black text-xs cursor-pointer shrink-0 disabled:opacity-40"
                                >
                                  読込
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 2. GITHUB TAB */}
                      {summonSourceTab === "GITHUB" && (
                        <div className="flex-1 flex flex-col min-h-0 space-y-2">
                          {!accessToken ? (
                            <div className="bg-black/40 border border-amber-200/25 flex-1 flex flex-col items-center justify-center p-6 rounded-xl space-y-4">
                              <div className="text-center space-y-2">
                                <div className="text-base font-black text-white ps2-text-outline">GitHub パーソナルアクセストークン (PAT)</div>
                                <div className="text-xs text-white/80">リモートリポジトリからモンスターを召喚するには PAT を入力してください</div>
                              </div>
                              <div className="w-full max-w-sm flex flex-col space-y-3">
                                <input
                                  type="password"
                                  value={githubPat}
                                  onChange={(e) => setGithubPat(e.target.value)}
                                  placeholder="ghp_..."
                                  className="w-full px-4 py-2.5 bg-black/50 border border-white/25 rounded-lg text-sm text-white placeholder-white/45 focus:outline-none focus:border-emerald-400"
                                />
                                <button
                                  onClick={() => fetchGithubReposInShrine(githubPat)}
                                  disabled={isLoadingRepos || !githubPat}
                                  className="mf-btn-green w-full pt-2 pb-3 font-black text-sm cursor-pointer disabled:opacity-40 transition-all"
                                >
                                  連携してリポジトリ取得
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col min-h-0 space-y-2">
                              <div className="flex-1 min-h-0 bg-black/35 border border-white/15 rounded-xl overflow-y-auto p-2.5">
                                {repos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                                  <div className="h-full flex items-center justify-center text-white/60 text-sm font-bold">
                                    該当するリポジトリがありません。
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-2 gap-2.5">
                                    {repos
                                      .filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                      .map((rp) => (
                                        <button
                                          key={rp.id}
                                          onClick={() => {
                                            playConfirm();
                                            const previewMonster = generateMonster(rp);
                                            setSummonConfirmRepo(rp);
                                            setSummonConfirmMonster(previewMonster);
                                          }}
                                          className="w-full px-3.5 py-2.5 bg-slate-900/80 hover:bg-slate-800/90 border border-amber-200/25 hover:border-amber-300/70 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                                        >
                                          <div className="min-w-0 flex-1">
                                            <span className="text-sm font-black text-white ps2-text-outline block truncate">{rp.name}</span>
                                            <span className="text-[11px] text-white/70 mt-0.5 block truncate">@{rp.owner?.login || "unknown"}</span>
                                          </div>
                                          <div className="flex items-center space-x-2 shrink-0">
                                            <span className="text-xs text-amber-300 font-black">★ {rp.stargazers_count}</span>
                                            <span className="bg-amber-400/20 border border-amber-300/45 text-amber-200 rounded px-2 py-0.5 text-[11px] font-black uppercase">
                                              {rp.language || "Plain"}
                                            </span>
                                          </div>
                                        </button>
                                      ))}
                                  </div>
                                )}
                              </div>

                              {/* Logout/Disconnect Option */}
                              <div className="flex justify-end shrink-0">
                                <button
                                  onClick={() => {
                                    if (window.confirm("GitHub連携を解除しますか？")) {
                                      playCancel();
                                      localStorage.removeItem("github_access_token");
                                      setAccessToken("");
                                      setRepos([]);
                                    }
                                  }}
                                  className="px-3.5 py-1 bg-rose-950/75 hover:bg-rose-900 border border-rose-400/45 text-xs text-rose-200 font-bold rounded cursor-pointer"
                                >
                                  連携解除
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 3. DEMO TAB */}
                      {summonSourceTab === "DEMO" && (
                        <div className="flex-1 flex flex-col min-h-0 space-y-2">
                          <div className="flex-1 min-h-0 bg-black/35 border border-white/15 rounded-xl overflow-y-auto p-2.5">
                            {repos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                              <div className="h-full flex items-center justify-center text-white/60 text-sm font-bold">
                                該当するディスクがありません。
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 gap-2.5">
                                {repos
                                  .filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                  .map((rp, idx) => (
                                    <button
                                      key={idx}
                                      onClick={() => {
                                        playConfirm();
                                        const previewMonster = generateMonster(rp);
                                        setSummonConfirmRepo(rp);
                                        setSummonConfirmMonster(previewMonster);
                                      }}
                                      className="w-full px-3.5 py-2.5 bg-slate-900/80 hover:bg-slate-800/90 border border-amber-200/25 hover:border-amber-300/70 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer text-left"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <span className="text-sm font-black text-white ps2-text-outline block truncate">{rp.name}</span>
                                        <span className="text-[11px] text-white/70 mt-0.5 block truncate">@{rp.owner?.login || "unknown"}</span>
                                      </div>
                                      <div className="flex items-center space-x-2 shrink-0">
                                        <span className="bg-amber-400 text-slate-950 rounded px-2 py-0.5 text-[10px] font-black">DEMO</span>
                                        <span className="bg-black/45 border border-white/20 px-2 py-0.5 rounded text-[11px] text-white font-bold uppercase">
                                          {rp.language || "Plain"}
                                        </span>
                                      </div>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                    </div>

                    {repoError && (
                      <div className="px-3.5 py-2 border border-rose-400/50 bg-rose-950/75 text-rose-200 text-xs font-bold rounded-lg flex items-center space-x-2 shrink-0">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span className="truncate">{repoError}</span>
                      </div>
                    )}
                    </div>
                  </div>
                )}

                {/* C. MANAGE: Spacious 3D Monster Preview Grid & Live Showcase */}
                {shrineTab === "MANAGE" && (
                  <div
                    className="absolute inset-x-6 top-14 bottom-4 shadow-[0_28px_64px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden z-20 pointer-events-auto animate-[fadeIn_0.25s_ease-out_forwards]"
                    style={{
                      background: "url('/ui/shrine-summon-board.jpg') center / 100% 100% no-repeat",
                    }}
                  >
                    {/* Centered Title Inside Carved Top Stone-Gold Plaque */}
                    <div className="absolute top-[2.6%] left-1/2 -translate-x-1/2 h-[11.2%] flex items-center justify-center pointer-events-none z-20">
                      <span className="text-lg md:text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                        モンスタースロット管理
                      </span>
                    </div>

                    {/* Wide, Box-Free Inner Safe Area */}
                    <div className="flex-1 min-h-0 mx-[6.6%] mt-[13.2%] mb-[7.2%] grid grid-cols-12 gap-6 overflow-hidden">
                      {/* Left: Spacious Floating 3D Monster Previews (Zero nested dark boxes, zero letter squares!) */}
                      <div className="col-span-7 flex flex-col min-h-0 pr-3 border-r border-amber-300/20">
                        <div className="flex items-center justify-between mb-2 shrink-0">
                          <span className="text-xs font-black text-amber-200/90 tracking-wider ps2-text-outline">
                            育成中 ・ 控え（冬眠） ・ 殿堂入り
                          </span>
                          <span className="text-xs font-black text-amber-300">
                            全 {(monster ? 1 : 0) + hibernatingMonsters.length + hallOfFame.length} 体
                          </span>
                        </div>

                        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin pr-1">
                          {(!monster && hibernatingMonsters.length === 0 && hallOfFame.length === 0) ? (
                            <div className="h-full flex items-center justify-center text-sm text-white/60 text-center font-bold">
                              管理可能なモンスターがいません。
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-3.5 pb-2">
                              {/* Active Monster 3D Preview */}
                              {monster && (() => {
                                const mPath = monster.modelPath || getModelPathForLanguage(monster.language);
                                const thumb = manageThumbs[mPath];
                                const isSel = Boolean(selectedManageItem?.isActive);
                                return (
                                  <button
                                    onClick={() => {
                                      playSelect();
                                      setSelectedManageItem({
                                        isActive: true,
                                        isHibernating: false,
                                        id: "active",
                                        name: monster.name,
                                        species: monster.species,
                                        language: monster.language,
                                        modelPath: mPath,
                                        stats: monster.stats,
                                        pixelGrid: monster.pixelGrid,
                                        primaryColor: monster.primaryColor,
                                        secondaryColor: monster.secondaryColor,
                                        fullMonster: monster,
                                      });
                                    }}
                                    className={`group flex flex-col items-center p-2.5 rounded-xl transition-all cursor-pointer ${
                                      isSel
                                        ? "bg-amber-400/18 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.35)]"
                                        : "hover:bg-white/8"
                                    }`}
                                  >
                                    <div className="w-full flex items-center justify-between gap-1 mb-1">
                                      <span className="text-[10px] bg-emerald-400 text-slate-950 px-2 py-0.5 rounded font-black leading-none">
                                        育成中
                                      </span>
                                      <span className="text-[10px] font-black text-amber-200/85 uppercase truncate">
                                        {monster.language}
                                      </span>
                                    </div>
                                    <div className="w-28 h-28 flex items-center justify-center relative">
                                      {thumb ? (
                                        <img
                                          src={thumb}
                                          alt={monster.name}
                                          className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)] group-hover:scale-105 transition-transform"
                                        />
                                      ) : (
                                        <RefreshCw className="w-6 h-6 text-amber-300/60 animate-spin" />
                                      )}
                                    </div>
                                    <div className="text-sm font-black text-white truncate max-w-full ps2-text-outline mt-0.5">
                                      {monster.name}
                                    </div>
                                    <div className="text-[11px] font-bold text-amber-200/75 truncate max-w-full">
                                      {monster.species}
                                    </div>
                                  </button>
                                );
                              })()}

                              {/* Hibernating (Stored Backup) Monster 3D Previews */}
                              {hibernatingMonsters.map((hm) => {
                                const mPath = hm.modelPath || getModelPathForLanguage(hm.language);
                                const thumb = manageThumbs[mPath];
                                const isSel = selectedManageItem?.id === hm.hibId && selectedManageItem?.isHibernating;
                                return (
                                  <button
                                    key={hm.hibId}
                                    onClick={() => {
                                      playSelect();
                                      setSelectedManageItem({
                                        isActive: false,
                                        isHibernating: true,
                                        id: hm.hibId,
                                        name: hm.name,
                                        species: hm.species,
                                        language: hm.language,
                                        modelPath: mPath,
                                        stats: hm.stats,
                                        pixelGrid: hm.pixelGrid,
                                        primaryColor: hm.primaryColor,
                                        secondaryColor: hm.secondaryColor,
                                        fullMonster: hm,
                                      });
                                    }}
                                    className={`group flex flex-col items-center p-2.5 rounded-xl transition-all cursor-pointer ${
                                      isSel
                                        ? "bg-cyan-400/18 ring-2 ring-cyan-300 shadow-[0_0_18px_rgba(103,232,249,0.35)]"
                                        : "hover:bg-white/8"
                                    }`}
                                  >
                                    <div className="w-full flex items-center justify-between gap-1 mb-1">
                                      <span className="text-[10px] bg-cyan-400 text-slate-950 px-2 py-0.5 rounded font-black leading-none">
                                        控え・冬眠
                                      </span>
                                      <span className="text-[10px] font-black text-amber-200/85 uppercase truncate">
                                        {hm.language}
                                      </span>
                                    </div>
                                    <div className="w-28 h-28 flex items-center justify-center relative">
                                      {thumb ? (
                                        <img
                                          src={thumb}
                                          alt={hm.name}
                                          className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)] group-hover:scale-105 transition-transform"
                                        />
                                      ) : (
                                        <RefreshCw className="w-6 h-6 text-cyan-300/60 animate-spin" />
                                      )}
                                    </div>
                                    <div className="text-sm font-black text-white truncate max-w-full ps2-text-outline mt-0.5">
                                      {hm.name}
                                    </div>
                                    <div className="text-[11px] font-bold text-cyan-200/75 truncate max-w-full">
                                      {hm.species}
                                    </div>
                                  </button>
                                );
                              })}

                              {/* Retired HOF Monster 3D Previews */}
                              {hallOfFame.map((hf) => {
                                const mPath = getModelPathForLanguage(hf.language);
                                const thumb = manageThumbs[mPath];
                                const isSel = selectedManageItem?.id === hf.id && !selectedManageItem?.isHibernating && !selectedManageItem?.isActive;
                                return (
                                  <button
                                    key={hf.id}
                                    onClick={() => {
                                      playSelect();
                                      setSelectedManageItem({
                                        isActive: false,
                                        isHibernating: false,
                                        id: hf.id,
                                        name: hf.name,
                                        species: hf.species,
                                        language: hf.language,
                                        modelPath: mPath,
                                        stats: hf.stats,
                                        pixelGrid: hf.pixelGrid,
                                        primaryColor: hf.primaryColor,
                                        secondaryColor: hf.secondaryColor,
                                      });
                                    }}
                                    className={`group flex flex-col items-center p-2.5 rounded-xl transition-all cursor-pointer ${
                                      isSel
                                        ? "bg-amber-400/18 ring-2 ring-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.35)]"
                                        : "hover:bg-white/8"
                                    }`}
                                  >
                                    <div className="w-full flex items-center justify-between gap-1 mb-1">
                                      <span className="text-[10px] bg-amber-300/20 border border-amber-300/50 text-amber-200 px-2 py-0.5 rounded font-black leading-none">
                                        殿堂入り
                                      </span>
                                      <span className="text-[10px] font-black text-amber-200/85 uppercase truncate">
                                        {hf.language}
                                      </span>
                                    </div>
                                    <div className="w-28 h-28 flex items-center justify-center relative">
                                      {thumb ? (
                                        <img
                                          src={thumb}
                                          alt={hf.name}
                                          className="w-full h-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)] group-hover:scale-105 transition-transform"
                                        />
                                      ) : (
                                        <RefreshCw className="w-6 h-6 text-amber-300/60 animate-spin" />
                                      )}
                                    </div>
                                    <div className="text-sm font-black text-white truncate max-w-full ps2-text-outline mt-0.5">
                                      {hf.name}
                                    </div>
                                    <div className="text-[11px] font-bold text-amber-200/75 truncate max-w-full">
                                      {hf.species}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Spacious Live 3D Showcase & Actions (Zero nested box clutter!) */}
                      <div className="col-span-5 flex flex-col justify-between h-full min-h-0 overflow-hidden">
                        {selectedManageItem ? (
                          <>
                            <div className="flex justify-between items-start shrink-0">
                              <div className="min-w-0 pr-2">
                                <h3 className="text-2xl font-black text-white truncate ps2-text-outline">{selectedManageItem.name}</h3>
                                <p className="text-xs text-amber-300 font-bold mt-0.5 truncate">{selectedManageItem.species} / {selectedManageItem.language}</p>
                              </div>
                              <span className={`text-xs font-black px-2.5 py-0.5 rounded shrink-0 ${
                                selectedManageItem.isActive
                                  ? "bg-emerald-400 text-slate-950"
                                  : selectedManageItem.isHibernating
                                  ? "bg-cyan-400 text-slate-950"
                                  : "bg-amber-300/20 border border-amber-300/50 text-amber-200"
                              }`}>
                                {selectedManageItem.isActive ? "育成中" : selectedManageItem.isHibernating ? "控え・冬眠" : "殿堂入り"}
                              </span>
                            </div>

                            {/* Live Close-Up 3D Model Showcase (Matched canvas size + stationary centered framing!) */}
                            <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
                              <div className="w-[220px] h-[220px] flex items-center justify-center">
                                <MonsterRenderer
                                  monster={
                                    selectedManageItem.fullMonster
                                      ? selectedManageItem.fullMonster
                                      : selectedManageItem.isActive && monster
                                      ? monster
                                      : {
                                          ...generateMonster({ name: selectedManageItem.name, owner: { login: "archive" }, language: selectedManageItem.language } as any),
                                          name: selectedManageItem.name,
                                          species: selectedManageItem.species,
                                          language: selectedManageItem.language,
                                          modelPath: selectedManageItem.modelPath || getModelPathForLanguage(selectedManageItem.language),
                                          stats: selectedManageItem.stats,
                                        }
                                  }
                                  animationState="idle"
                                  customRotationY={0.22}
                                  isBattleStage={true}
                                  size={220}
                                />
                              </div>
                            </div>

                            {/* Compact Clean Stat Readout */}
                            <div className="border-y border-amber-300/25 py-2.5 grid grid-cols-3 gap-x-3 gap-y-1 text-xs font-bold text-white/95 shrink-0">
                              <div className="flex justify-between"><span className="text-amber-200/80">ライフ</span><span className="font-mono font-black">{selectedManageItem.stats.lif}</span></div>
                              <div className="flex justify-between"><span className="text-amber-200/80">ちから</span><span className="font-mono font-black">{selectedManageItem.stats.pow}</span></div>
                              <div className="flex justify-between"><span className="text-amber-200/80">かしこさ</span><span className="font-mono font-black">{selectedManageItem.stats.int}</span></div>
                              <div className="flex justify-between"><span className="text-amber-200/80">命中</span><span className="font-mono font-black">{selectedManageItem.stats.acc}</span></div>
                              <div className="flex justify-between"><span className="text-amber-200/80">丈夫さ</span><span className="font-mono font-black">{selectedManageItem.stats.def}</span></div>
                              <div className="flex justify-between"><span className="text-amber-200/80">回避</span><span className="font-mono font-black">{selectedManageItem.stats.spd}</span></div>
                            </div>

                            <div className="flex flex-col gap-2 pt-2.5 shrink-0">
                              {selectedManageItem.isHibernating && (
                                <button
                                  onClick={handleSwapHibernatingMonster}
                                  className="w-full mf-btn-gold pt-2 pb-3 text-sm font-black tracking-wider cursor-pointer"
                                >
                                  牧場へ呼び戻す（現在の相棒と交代）
                                </button>
                              )}
                              <button
                                onClick={handleReleaseMonster}
                                className="w-full py-2 bg-rose-950/75 hover:bg-rose-800 border border-rose-400/60 text-white font-black text-xs tracking-wider rounded-lg cursor-pointer transition-all flex items-center justify-center"
                              >
                                リポジトリの海へ逃がす
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="h-full flex items-center justify-center text-center text-sm font-bold text-white/65">
                            左のモンスターを選択してください
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

          </div>
        )}

        {/* --- 6. RETIREMENT SUCCESS SCREEN --- */}
        {screen === "RETIRED" && (
          <div className="ps2-glass w-full max-w-lg p-8 flex flex-col items-center justify-between text-center min-h-[420px] shadow-2xl select-none z-20">
            <div className="space-y-4 w-full animate-[fadeIn_0.5s_ease-out_forwards]">
              <div className="ps2-green-label inline-block px-5 py-1.5 text-lg font-black tracking-wider">🏆 引退セレモニー</div>
              <div className="w-20 h-20 text-6xl mx-auto my-3 animate-bounce">🏆</div>
              <p className="text-sm font-bold leading-relaxed text-white/90 ps2-text-outline">
                モンスターは立派に開発をサポートし終え、<br/>
                名誉あるエンジニアとして引退しました。
              </p>

              {hallOfFame.length > 0 && (
                <div className="bg-black/45 border border-amber-200/30 p-4 rounded-xl text-left max-w-sm mx-auto space-y-2 text-sm shadow-inner">
                  <div className="text-amber-300 font-black text-center border-b border-white/15 pb-1.5 mb-1.5 tracking-widest text-xs ps2-text-outline">
                    殿堂入りレコード
                  </div>
                  <div>【名前】: <span className="text-white font-black">{hallOfFame[0].name}</span></div>
                  <div>【称号】: <span className="text-emerald-300 font-black">{hallOfFame[0].title}</span></div>
                  <div>【開発期間】: <span className="text-white font-bold">{hallOfFame[0].age} 週間コミット</span></div>
                  <div className="text-xs text-white/75 mt-2 text-center border-t border-white/15 pt-2">
                    お疲れ様でした！君のコミットは歴史に刻まれた！
                  </div>
                </div>
              )}
            </div>

            <div className="w-full space-y-2 mt-6">
              <button
                onClick={() => { playConfirm(); resetGame(); setScreen("TITLE"); }}
                className="ps2-green-label w-full py-3 font-black text-sm tracking-wider cursor-pointer hover:brightness-110 active:scale-95 transition-all"
              >
                タイトルに戻る (新しい育成)
              </button>
            </div>
          </div>
        )}

        {/* --- 8. HALL OF FAME (HOF) SCREEN --- */}
        {screen === "HOF" && (
          <div
            className="w-[960px] h-[600px] relative flex flex-col shadow-[0_28px_64px_rgba(0,0,0,0.92)] select-none z-20 overflow-hidden"
            style={{
              background: "url('/ui/ranking-board-frame.jpg') center / 100% 100% no-repeat",
            }}
          >
            <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[10.8%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                殿堂入りモンスター一覧
              </span>
            </div>

            <div className="flex-1 min-h-0 mx-[6.8%] mt-[15.2%] mb-[8.8%] flex flex-col gap-3 px-2 overflow-hidden">
              <div className="flex-1 bg-black/35 border border-amber-200/20 p-4 overflow-y-auto space-y-3 scrollbar-thin">
                {hallOfFame.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-center text-base text-white/80 font-bold ps2-text-outline">
                    殿堂入りしたモンスターはまだいません。<br/>
                    モンスターを引退まで育てあげましょう！
                  </div>
                ) : (
                  hallOfFame.map((hf) => (
                    <div key={hf.id} className="bg-black/45 border border-amber-200/25 p-4 space-y-2 text-xs">
                      <div className="flex justify-between items-center border-b border-white/15 pb-2">
                        <span className="font-black text-amber-300 text-base ps2-text-outline">{hf.name}</span>
                        <span className="text-xs text-white/80 font-bold">{hf.retiredDate} 引退</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-white/90">
                        <div>称号：<span className="text-emerald-300 font-black">{hf.title}</span></div>
                        <div>属性：<span className="text-white font-bold">{hf.species} ({hf.language})</span></div>
                        <div>リポジトリ：<span className="text-white/85 truncate">{hf.repoOwner}/{hf.repoName}</span></div>
                        <div>開発期間：<span className="text-white font-bold">{hf.age} 週間稼働</span></div>
                      </div>

                      <div className="grid grid-cols-6 gap-1.5 pt-2 border-t border-white/15 text-xs text-amber-200 font-black font-mono">
                        <div>LIF {hf.stats.lif}</div>
                        <div>POW {hf.stats.pow}</div>
                        <div>INT {hf.stats.int}</div>
                        <div>ACC {hf.stats.acc}</div>
                        <div>DEF {hf.stats.def}</div>
                        <div>SPD {hf.stats.spd}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="flex justify-between items-center shrink-0">
                <button
                  onClick={() => {
                    playCancel();
                    changeScreen(prevScreenRef.current || (monster ? "RANCH" : "TITLE"));
                  }}
                  className="mf-btn-blue px-7 pt-2 pb-3.5 font-black text-sm cursor-pointer"
                >
                  ◀ 元の画面へ戻る
                </button>

                {hallOfFame.length > 0 && (
                  <button
                    onClick={() => {
                      if (window.confirm("殿堂入り記録をすべて消去しますか？")) {
                        playCancel();
                        setHallOfFame([]);
                        localStorage.removeItem("mf_hof");
                      }
                    }}
                    className="px-4 py-2 bg-rose-950/75 hover:bg-rose-800 border border-rose-400/60 text-rose-200 hover:text-white cursor-pointer text-xs font-bold"
                  >
                    記録を全消去
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- 9. HELP / MANUAL SCREEN --- */}
        {screen === "HELP" && (
          <div
            className="w-[960px] h-[600px] relative flex flex-col shadow-[0_28px_64px_rgba(0,0,0,0.92)] select-none z-20 overflow-hidden"
            style={{
              background: "url('/ui/ranking-board-frame.jpg') center / 100% 100% no-repeat",
            }}
          >
            <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[10.8%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                遊び方ガイド
              </span>
            </div>

            <div className="flex-1 min-h-0 mx-[6.8%] mt-[15.2%] mb-[8.8%] flex flex-col gap-3 px-2 overflow-hidden">
              <div className="flex-1 overflow-y-auto space-y-3 text-sm text-white/90 pr-1 scrollbar-thin leading-relaxed">
                <div className="bg-black/45 border border-amber-200/25 p-4">
                  <h3 className="text-amber-300 font-black border-b border-white/15 pb-1.5 mb-2 ps2-text-outline">1. 円盤石から相棒を召喚</h3>
                  <p>
                    ローカルのGitリポジトリやGitHubリポジトリを円盤石として読み込み、3Dモンスターを召喚できます。言語やスター数・開発履歴に応じて種族や基礎ステータスが決まります。
                  </p>
                </div>

                <div className="bg-black/45 border border-amber-200/25 p-4">
                  <h3 className="text-amber-300 font-black border-b border-white/15 pb-1.5 mb-2 ps2-text-outline">2. コミット・PRスキルツリー＆お仕事</h3>
                  <p>
                    普段のGit開発（コミット・PR・TODO課題）を牧場の「修行場」「お仕事」に反映すると、スキルツリーが解放されて相棒が成長し、ゴールドや人気度が上がります。
                  </p>
                </div>

                <div className="bg-black/45 border border-amber-200/25 p-4">
                  <h3 className="text-amber-300 font-black border-b border-white/15 pb-1.5 mb-2 ps2-text-outline">3. 3D装備の購入＆きせかえ</h3>
                  <p>
                    街の「ショップ・コルト」ではゲーム内1週間ごとに品揃えが変わる3D装備が並びます。購入した装備は牧場小屋の「きせかえ」でいつでも着脱でき、牧場や対戦中にも反映されます。
                  </p>
                </div>

                <div className="bg-black/45 border border-amber-200/25 p-4">
                  <h3 className="text-amber-300 font-black border-b border-white/15 pb-1.5 mb-2 ps2-text-outline">4. 闘技場（コード探索バトル＆プログラム対戦）</h3>
                  <p>
                    公開OSSリポジトリへ潜入し、60秒以内に3つのターゲット箇所を見つけ出す実力勝負の探索対戦です。試合後はREADMEリーディングタイムで気になったOSSにStarを送って交流できます。
                  </p>
                </div>
              </div>

              <div className="flex justify-start shrink-0">
                <button
                  onClick={() => {
                    playCancel();
                    changeScreen(prevScreenRef.current || (monster ? "RANCH" : "TITLE"));
                  }}
                  className="mf-btn-blue px-7 pt-2 pb-3.5 text-sm font-black cursor-pointer"
                >
                  ◀ 元の画面へ戻る
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* System Menu Overlay Modal (Spacious 16:9 3D Carved Board — zero overflow, zero emojis!) */}
      {isMenuOpen && (
        <div className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-6 animate-[fadeIn_0.2s_ease-out]">
          <div
            className="w-[740px] h-[540px] relative flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.92)] select-none text-white"
            style={{
              background: "url('/ui/ranking-board-frame.jpg') center / 100% 100% no-repeat",
            }}
          >
            {/* Centered Title Inside Top Carved Brass Plaque */}
            <div className="absolute top-[3.4%] left-1/2 -translate-x-1/2 h-[10.8%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                システム設定
              </span>
            </div>

            {/* Inner Safe Area */}
            <div className="flex-1 min-h-0 mx-[7.2%] mt-[15.6%] mb-[8.8%] flex flex-col justify-between gap-3 px-3 overflow-hidden">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    playConfirm();
                    if (screen !== "HELP" && screen !== "HOF") {
                      prevScreenRef.current = screen;
                    }
                    changeScreen("HELP");
                    setIsMenuOpen(false);
                  }}
                  className="mf-btn-blue pt-2.5 pb-4 px-5 cursor-pointer flex justify-between items-center text-sm font-black"
                >
                  <span>遊び方ガイド</span>
                  <span className="text-amber-300">▶</span>
                </button>

                <button
                  onClick={() => {
                    playConfirm();
                    if (screen !== "HELP" && screen !== "HOF") {
                      prevScreenRef.current = screen;
                    }
                    changeScreen("HOF");
                    setIsMenuOpen(false);
                  }}
                  className="mf-btn-blue pt-2.5 pb-4 px-5 cursor-pointer flex justify-between items-center text-sm font-black"
                >
                  <span>殿堂入りモンスター</span>
                  <span className="text-amber-300">▶</span>
                </button>
              </div>

              {/* Sound Controls */}
              <div className="bg-black/45 border border-amber-200/25 px-5 py-3.5 space-y-2.5">
                <div className="text-xs font-black text-amber-300 tracking-wider">サウンド設定</div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex justify-between items-center text-white font-bold text-sm">
                    <span>効果音</span>
                    <button
                      onClick={handleMuteToggle}
                      className={`px-5 pt-1 pb-2 text-xs cursor-pointer font-black ${
                        !isMuted ? "mf-btn-gold" : "mf-btn-blue opacity-70"
                      }`}
                    >
                      {isMuted ? "OFF" : "ON"}
                    </button>
                  </div>
                  <div className="flex justify-between items-center text-white font-bold text-sm">
                    <span>BGM 音楽</span>
                    <button
                      onClick={toggleBgm}
                      className={`px-5 pt-1 pb-2 text-xs cursor-pointer font-black ${
                        isBgmOn ? "mf-btn-gold" : "mf-btn-blue opacity-70"
                      }`}
                    >
                      {isBgmOn ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>
              </div>

              {/* Navigation & Account Actions */}
              <div className="grid grid-cols-2 gap-3">
                {monster && (screen === "RANCH" || screen === "RETIRED") && (
                  <button
                    onClick={() => {
                      playConfirm();
                      saveGame(monster);
                      setIsMenuOpen(false);
                      changeScreen("TITLE");
                    }}
                    className="mf-btn-blue pt-2.5 pb-4 px-5 cursor-pointer flex justify-between items-center text-sm font-black"
                  >
                    <span>タイトル画面へ</span>
                    <span className="text-amber-300">▶</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    if (window.confirm("GitHubアカウントの連携を解除してログアウトしますか？")) {
                      playCancel();
                      localStorage.removeItem("github_access_token");
                      localStorage.removeItem("mf_github_token");
                      setAccessToken("");
                      setGithubUser(null);
                      setIsMenuOpen(false);
                      changeScreen("TITLE");
                    }
                  }}
                  className={`py-2.5 px-5 bg-rose-950/75 hover:bg-rose-800 border-2 border-rose-400/60 transition-all cursor-pointer flex justify-between items-center text-rose-100 hover:text-white font-black text-sm ${
                    !(monster && (screen === "RANCH" || screen === "RETIRED")) ? "col-span-2" : ""
                  }`}
                >
                  <span>ログアウト（GitHub解除）</span>
                  <span className="text-rose-200">▶</span>
                </button>
              </div>

              <div className="flex justify-center pt-1">
                <button
                  onClick={() => { playCancel(); setIsMenuOpen(false); }}
                  className="mf-btn-gold px-14 pt-2.5 pb-4 font-black text-base cursor-pointer tracking-wider"
                >
                  閉じる
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedItemToThrow && (
        <div
          className="fixed pointer-events-none z-50 text-4xl select-none animate-[bounce_0.6s_infinite_alternate]"
          style={{
            left: mousePos.x,
            top: mousePos.y,
            transform: "translate(-20%, -80%) rotate(15deg)",
            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.6))"
          }}
        >
          {selectedItemToThrow === "COFFEE" && "☕"}
          {selectedItemToThrow === "ENERGY_DRINK" && "⚡"}
          {selectedItemToThrow === "PIZZA" && "🍕"}
          {selectedItemToThrow === "BANANA" && "🍌"}
        </div>
      )}

      {summonConfirmRepo && summonConfirmMonster && (
        <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-6 animate-[fadeIn_0.2s_ease-out]">
          <div
            className="relative w-[860px] h-[510px] shadow-[0_28px_64px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden text-white"
            style={{
              background: "url('/ui/shrine-summon-board.jpg') center / 100% 100% no-repeat",
            }}
          >
            {/* Top Carved Plaque Title */}
            <div className="absolute top-[2.6%] left-1/2 -translate-x-1/2 h-[11.2%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-lg md:text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                円盤石の解析完了
              </span>
            </div>

            {/* Inner Safe Area: 2-Column Dedicated Shrine Stone Tablet */}
            <div className="flex-1 min-h-0 mx-[7.4%] mt-[14.8%] mb-[8.8%] grid grid-cols-12 gap-6 items-center px-3">
              {/* Left: Mystery Silhouette Chamber (Zero raw emojis!) */}
              <div className="col-span-5 h-full flex items-center justify-center">
                <div className="bg-black/50 border-2 border-cyan-300/35 relative w-[280px] h-[280px] flex items-center justify-center rounded-xl overflow-hidden shadow-2xl">
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        "radial-gradient(circle at 50% 55%, rgba(103,232,249,0.22) 0%, rgba(15,23,42,0.85) 75%)",
                    }}
                  />
                  <div style={{ filter: "brightness(0)" }} className="w-full h-full relative z-10">
                    <MonsterRenderer
                      monster={summonConfirmMonster}
                      animationState="still"
                      size={280}
                    />
                  </div>
                </div>
              </div>

              {/* Right: Repo Details, Previous Monster Preservation Notice & Actions */}
              <div className="col-span-7 flex flex-col justify-between h-full py-2 min-w-0">
                <div className="space-y-3 min-w-0">
                  <div>
                    <div className="text-xs font-black text-cyan-300 tracking-wider">解析対象リポジトリ</div>
                    <h3 className="text-2xl font-black text-white ps2-text-outline mt-0.5 truncate">
                      {summonConfirmRepo.name.split("/").pop()}
                    </h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="bg-amber-400/20 border border-amber-300/50 text-amber-200 px-3 py-1 rounded text-xs font-black">
                      言語: {summonConfirmRepo.language || "Plain"}
                    </span>
                    <span className="bg-black/45 border border-white/20 text-white/85 px-3 py-1 rounded text-xs font-bold">
                      種族反応: 未確認シルエット
                    </span>
                  </div>

                  {monster && (
                    <div className="bg-amber-950/65 border border-amber-300/55 rounded-lg px-3.5 py-2.5 text-xs text-amber-100 leading-relaxed font-bold">
                      現在育成中の <span className="text-amber-300 font-black">「{monster.name}」</span> は消えずに神殿の
                      <span className="text-cyan-300 font-black"> 控え（冬眠）スロット </span>
                      へ自動保管されます。神殿の「モンスター管理」からいつでも確認・交代できます。
                    </div>
                  )}

                  <div className="text-sm font-black text-white ps2-text-outline pt-1">
                    この円盤石から新しいモンスターを誕生させますか？
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      const repo = summonConfirmRepo;
                      setSummonConfirmRepo(null);
                      setSummonConfirmMonster(null);
                      handleSummon(repo);
                    }}
                    className="mf-btn-gold flex-1 pt-2.5 pb-4 font-black text-base cursor-pointer"
                  >
                    誕生させる
                  </button>
                  <button
                    onClick={() => {
                      playCancel();
                      setSummonConfirmRepo(null);
                      setSummonConfirmMonster(null);
                    }}
                    className="mf-btn-blue px-7 pt-2.5 pb-4 font-black text-sm cursor-pointer"
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screen Transition Dark Overlay */}
      <div 
        className={`absolute inset-0 bg-black z-[9999] pointer-events-none transition-opacity ease-in-out`}
        style={{ 
          opacity: isTransitioning ? 1 : 0,
          transitionDuration: "400ms"
        }}
      />
    </div>
    </Suspense>
  );
}
