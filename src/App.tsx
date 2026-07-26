import { useState, useEffect, useMemo, useRef } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { audio } from "./utils/audio";
import { generateMonster, getMockRepositories } from "./utils/monster";
import type { Monster, MonsterStats } from "./utils/monster";
import { MonsterRenderer } from "./components/MonsterRenderer";
import { invoke } from "@tauri-apps/api/core";

const TitleLogo: React.FC = () => {
  const [gifSrc, setGifSrc] = useState(() => `/title.gif?t=${Date.now()}`);
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    // Switch to completed final state image after GIF animation finishes (~3.5s)
    const timer = setTimeout(() => {
      setIsCompleted(true);
    }, 3500);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="w-full flex justify-center items-center my-2 pointer-events-none relative mix-blend-multiply">
      <img
        src={isCompleted ? "/title.png" : gifSrc}
        onError={() => setGifSrc("/title.png")}
        alt="タイトル"
        className="w-full max-w-4xl max-h-[65vh] md:max-h-[75vh] object-contain"
      />
    </div>
  );
};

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

type Screen = "TITLE" | "AUTH" | "SUMMON" | "RANCH" | "RETIRED" | "DEAD" | "HOF" | "HELP" | "DEV";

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

  const changeRanchSubScreen = (nextSub: "TRAIN" | "SHRINE" | "COLLECTION" | "ITEM" | "STATUS" | "TOWN" | "SHOP" | null) => {
    setIsTransitioning(true);
    setTimeout(() => {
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
      }
      if (nextSub === "SHRINE") {
        setShrineTab("MENU");
      }
      setTimeout(() => {
        setIsTransitioning(false);
      }, 100);
    }, 400);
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
  const [ranchSubScreen, setRanchSubScreen] = useState<"TRAIN" | "SHRINE" | "COLLECTION" | "ITEM" | "STATUS" | "TOWN" | "SHOP" | null>(null);
  const [trainMenu, setTrainMenu] = useState<"MAIN" | "WORK" | "TRAIN_SELECT">("MAIN");
  const [ranchMenuTab, setRanchMenuTab] = useState<"MAIN" | "SCHEDULE">("MAIN");

  // Repository-integrated Work and Training state
  const [usedIssueNumbers, setUsedIssueNumbers] = useState<number[]>([]);
  const [usedCommitShas, setUsedCommitShas] = useState<string[]>([]);
  const [usedPullNumbers, setUsedPullNumbers] = useState<number[]>([]);

  const [repoIssues, setRepoIssues] = useState<any[]>([]);
  const [repoCommits, setRepoCommits] = useState<any[]>([]);
  const [repoPulls, setRepoPulls] = useState<any[]>([]);
  const [isLoadingRepoData, setIsLoadingRepoData] = useState(false);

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

  // Selected Monster for Release Management grid
  const [selectedManageItem, setSelectedManageItem] = useState<{
    isActive: boolean;
    id: string;
    name: string;
    species: string;
    language: string;
    stats: MonsterStats;
    pixelGrid?: string[][];
    primaryColor?: string;
    secondaryColor?: string;
  } | null>(null);

  // System Menu Modal State
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  // Animation states for training
  const [trainingState, setTrainingState] = useState<"idle" | "work" | "sleep" | "dead">("idle");
  const [currentActionType, setCurrentActionType] = useState<"TRAIN" | "FEED" | "REST" | null>(null);
  const [isActionActive, setIsActionActive] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    const loadAllSlots = async () => {
      const slots: Record<number, SaveSlotData | null> = { 1: null, 2: null, 3: null };
      for (const id of [1, 2, 3]) {
        try {
          const data = await invoke<string>("load_game", { slot: id });
          if (data && data.trim()) {
            slots[id] = JSON.parse(data);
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
      await invoke("save_game", { slot: slotId, data: "" });
      setSaveSlots((prev) => ({ ...prev, [slotId]: null }));
      if (currentSlotId === slotId && monster) {
        setMonster(null);
      }
    } catch (err) {
      console.error("Failed to delete slot", err);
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

    setMonster(finalMonster);
    saveGame(finalMonster, 1, 1, 1, [`円盤石から ${finalMonster.species} ${finalMonster.name} が誕生！`]);

    if (!isMuted) {
      audio.stopSummonBgm();
    }
    setTempSummonedMonster(null);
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


  const getTrainingStyle = (w: number | undefined) => {
    const weight = w ?? 0;
    if (weight >= 35) return { text: "超溺愛", color: "text-pink-400" };
    if (weight >= 15) return { text: "溺愛", color: "text-rose-400" };
    if (weight >= 5) return { text: "やさしい", color: "text-amber-300" };
    if (weight > -5) return { text: "ふつう", color: "text-[#00e676]" };
    if (weight > -15) return { text: "きびしい", color: "text-blue-300" };
    if (weight > -35) return { text: "スパルタ", color: "text-indigo-400" };
    return { text: "超スパルタ", color: "text-purple-500" };
  };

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
      setTrainingState("dead");
      setMonster(updatedMonster);
      const deathLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} は役目を終え、リポジトリの海へ還りました。`;
      const updatedLogs = [deathLog, ...logs];
      setLogs(updatedLogs);

      const title = "生涯現役 of システム管理者";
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
        changeScreen("DEAD");
      }, 2500);
      return;
    }

    if (updatedMonster.fatigue >= 100) {
      updatedMonster.fatigue = 50;
      updatedMonster.stress = Math.max(0, updatedMonster.stress - 15);
      updatedMonster.loyalty = Math.max(0, updatedMonster.loyalty - 10);
      
      const collapseLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} が過労で倒れました！ 1週間休業し、寿命が削られました。`;
      const updatedLogs = [collapseLog, ...logs];
      setLogs(updatedLogs);
      
      updatedMonster.lifespan -= 2;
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
    targetSlot = currentSlotId
  ) => {
    try {
      if (currentMonster === null) {
        await invoke("save_game", { slot: targetSlot, data: "" });
        setSaveSlots((prev) => ({ ...prev, [targetSlot]: null }));
      } else {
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
          usedPullNumbers: currentUsedPulls
        };
        await invoke("save_game", { slot: targetSlot, data: JSON.stringify(slotData) });
        setSaveSlots((prev) => ({ ...prev, [targetSlot]: slotData }));
      }
    } catch (e) {
      console.error("Failed to save game through Tauri", e);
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

  const handleFeed = (foodType: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "CODE_REVIEW") => {
    if (!monster || isActionActive) return;

    const costs = { COFFEE: 80, ENERGY_DRINK: 150, PIZZA: 250, CODE_REVIEW: 0 };
    const cost = costs[foodType];
    
    if (gold < cost) {
      if (!isMuted) audio.playError();
      setActionMessage("資金(G)が不足しています。");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setCurrentActionType("TRAIN");
    const newGold = gold - cost;
    setGold(newGold);
    saveGame(monster, currentWeek, currentMonth, currentYear, logs, newGold);
    
    if (!isMuted) audio.playConfirm();

    const updated = { ...monster };
    let msg = "";

    if (foodType === "COFFEE") {
      updated.fatigue = Math.max(0, updated.fatigue - 8);
      updated.stress = Math.max(0, updated.stress - 8);
      updated.weight = Math.max(-50, updated.weight - 1);
      msg = `コーヒーを差し入れました。 (疲労 -8 / ストレス -8 / 状態 -1)`;
    } else if (foodType === "ENERGY_DRINK") {
      updated.fatigue = Math.max(0, updated.fatigue - 35);
      updated.stress = Math.min(100, updated.stress + 18);
      msg = `エナジードリンクを差し入れました。 (疲労 -35 / ストレス +18)`;
    } else if (foodType === "PIZZA") {
      updated.stress = Math.max(0, updated.stress - 25);
      updated.fatigue = Math.max(0, updated.fatigue - 10);
      updated.weight = Math.min(50, updated.weight + 12);
      updated.stats.int = Math.max(0, updated.stats.int - 2);
      msg = `ピザを差し入れました。 (ストレス -25 / 疲労 -10 / 状態 +12)`;
    } else if (foodType === "CODE_REVIEW") {
      updated.loyalty = Math.min(100, updated.loyalty + 15);
      updated.stress = Math.min(100, updated.stress + 8);
      msg = `コードレビューを行いました。 (忠誠心 +15 / ストレス +8)`;
    }

    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ケア: ${msg}`;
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

  const handleRest = () => {
    if (!monster || isActionActive) return;

    setIsActionActive(true);
    setCurrentActionType("REST");
    setTrainingState("sleep");
    if (!isMuted) audio.playSleep();

    const updated = { ...monster };
    updated.fatigue = Math.max(0, updated.fatigue - 45);
    updated.stress = Math.max(0, updated.stress - 15);
    updated.loyalty = Math.max(0, updated.loyalty - 1);

    const msg = `システムを休養(スリープ)させました。 (疲労 -45 / ストレス -15)`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog);
      setIsActionActive(false);
    }, 1800);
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
    if (next) {
      audio.startBgm();
    } else {
      audio.stopBgm();
    }
  };

  return (
    <div className="flex flex-col h-screen max-h-screen overflow-hidden text-[#fbf7f0] select-none relative bg-black">
      
      {/* Background Image Layer */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-500 z-0"
        style={{ 
          backgroundImage: (screen === "TITLE" || screen === "AUTH")
            ? "url('/title-background.jpg')"
            : `url(${
                ranchSubScreen === "TRAIN"
                  ? (trainMenu === "WORK" ? "/work.jpg" : "/grow.jpeg")
                  : (ranchSubScreen === "TOWN" ? "/map.jpg" : 
                    (ranchSubScreen === "SHRINE" ? "/spawn.jpg" : 
                    (ranchSubScreen === "SHOP" ? "/shop.jpg" : "/background.jpg")))
              })`
        }}
      />
      {/* Main Game Screen */}
      <main className="flex-1 flex flex-col items-center justify-center overflow-hidden relative">
        
        {/* --- 1. TITLE SCREEN --- */}
        {screen === "TITLE" && (
          <div 
            onClick={() => {
              playConfirm();
              changeScreen("AUTH");
            }}
            className="flex-1 flex flex-col items-center justify-center w-full max-w-5xl px-4 select-none cursor-pointer animate-[fadeIn_0.4s_ease-out] z-20"
          >
            
            {/* Massive Title Logo Image */}
            <TitleLogo />

            {/* Floating Text Prompt for Start (Puka Puka Animation) */}
            <div className="mt-6 text-[#fcf8f2] font-mono font-black text-lg md:text-2xl tracking-widest drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)] animate-bounce text-yellow-300 pointer-events-none">
              - クリックしてゲームを開始 -
            </div>
          </div>
        )}

        {/* --- 2. AUTHENTICATION & SAVE SLOT SELECTION SCREEN (Pure Ultra-Large 3D Models) --- */}
        {screen === "AUTH" && (
          <div className="w-full h-full flex flex-col justify-between items-center p-2 md:p-6 z-20 font-mono select-none animate-[fadeIn_0.4s_ease-out] relative">
            
            {/* Top Bar (Return & Logout) */}
            <div className="w-full max-w-7xl flex justify-end items-center space-x-3 z-30">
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
                  className="px-4 py-2 bg-red-950/70 hover:bg-red-900/90 text-red-200 hover:text-white border-2 border-red-500/60 rounded-2xl font-bold text-xs md:text-sm cursor-pointer shadow-lg transition-all active:scale-95 backdrop-blur-md"
                >
                  🚪 ログアウト
                </button>
              )}
              <button
                onClick={() => { playCancel(); changeScreen("TITLE"); }}
                className="px-5 py-2 bg-black/60 hover:bg-black/90 text-gray-200 hover:text-white border-2 border-gray-500/80 rounded-2xl font-bold text-xs md:text-sm cursor-pointer shadow-lg transition-all active:scale-95 backdrop-blur-md"
              >
                ◀ タイトルに戻る
              </button>
            </div>

            {/* Main 3D Models Row Array (Aligned horizontally, neat card containers) */}
            <div className="w-full max-w-6xl flex-1 flex flex-col md:flex-row items-center justify-center gap-6 md:gap-8 my-auto py-4 px-4">
              {[1, 2, 3].map((slotId) => {
                const slot = saveSlots[slotId];
                if (slot && slot.monster) {
                  const monster = slot.monster;
                  return (
                    <div
                      key={slotId}
                      onClick={() => {
                        playSelect();
                        setSelectedSlotDetail(slotId);
                      }}
                      className="group relative w-full md:w-[280px] bg-[#10141f]/90 border border-gray-700/60 hover:border-amber-400/80 rounded-2xl p-4 flex flex-col items-center justify-between cursor-pointer transition-all duration-300 shadow-xl hover:shadow-[0_0_20px_rgba(251,191,36,0.15)] hover:scale-[1.02]"
                    >
                      {/* Slot Header */}
                      <div className="w-full flex justify-between items-center pb-2 border-b border-gray-800">
                        <span className="text-[10px] font-bold text-amber-400 tracking-wider">
                          SLOT 0{slotId}
                        </span>
                        <span className="text-[9px] text-gray-500 font-bold">
                          {slot.updatedAt}
                        </span>
                      </div>

                      {/* 3D Model Renderer Container */}
                      <div className="relative w-full h-[180px] md:h-[220px] flex items-center justify-center pointer-events-none mt-2 overflow-hidden rounded-xl bg-black/35 border border-gray-800/40">
                        {/* Glow effect */}
                        <div className="absolute w-24 h-24 bg-amber-400/10 group-hover:bg-amber-300/20 rounded-full blur-xl transition-all duration-300" />
                        <MonsterRenderer
                          monster={monster}
                          animationState="still"
                          size={240}
                        />
                      </div>

                      {/* Info Section */}
                      <div className="w-full mt-4 text-center">
                        <h4 className="text-base font-black text-white group-hover:text-amber-300 transition-colors truncate">
                          {monster.name}
                        </h4>
                        <p className="text-xs text-amber-400/80 font-semibold mt-0.5 truncate">
                          {monster.species} (Grade {monster.grade})
                        </p>
                      </div>

                      {/* Quick Stats/Progress */}
                      <div className="w-full mt-3 pt-2.5 border-t border-gray-800 flex justify-between items-center text-[11px] text-gray-400 font-bold">
                        <span>{slot.year}年{slot.month}月{slot.week}週</span>
                        <span className="text-yellow-300">{slot.gold.toLocaleString()} G</span>
                      </div>

                      {/* Hover action prompt */}
                      <div className="mt-3 w-full py-1.5 bg-amber-500/10 border border-amber-500/20 text-amber-300 text-center text-[10px] font-black tracking-widest rounded-lg opacity-80 group-hover:opacity-100 group-hover:bg-amber-500 group-hover:text-black group-hover:border-transparent transition-all">
                        詳細 / プレイ開始
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div
                      key={slotId}
                      onClick={() => {
                        playConfirm();
                        startNewGameInSlot(slotId);
                      }}
                      className="group relative w-full md:w-[280px] h-[360px] md:h-[390px] bg-[#10141f]/40 border-2 border-dashed border-gray-800 hover:border-emerald-500/70 hover:bg-[#10141f]/75 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 shadow-lg hover:scale-[1.02]"
                    >
                      {/* Slot Header */}
                      <div className="absolute top-4 left-4">
                        <span className="text-[10px] font-bold text-gray-600 group-hover:text-emerald-500/80 tracking-wider">
                          SLOT 0{slotId}
                        </span>
                      </div>

                      {/* Pulsing light behind */}
                      <div className="absolute w-24 h-24 bg-emerald-500/5 group-hover:bg-emerald-500/15 rounded-full blur-xl transition-all duration-300" />

                      {/* Plus icon circle */}
                      <div className="w-16 h-16 md:w-20 md:h-20 rounded-full border-2 border-dashed border-gray-700 group-hover:border-emerald-400 group-hover:bg-emerald-950/30 flex items-center justify-center transition-all duration-300 shadow-inner">
                        <span className="text-3xl md:text-4xl font-extrabold text-gray-600 group-hover:text-emerald-400 transition-colors">
                          ＋
                        </span>
                      </div>

                      <div className="mt-4 text-center">
                        <h4 className="text-sm font-bold text-gray-500 group-hover:text-emerald-400 transition-colors">
                          新規作成
                        </h4>
                        <p className="text-[11px] text-gray-600 mt-1 max-w-[180px] mx-auto">
                          新しい円盤石からモンスターを誕生させます
                        </p>
                      </div>
                    </div>
                  );
                }
              })}

            </div>

            {/* Detailed Save Data Modal (Shown when clicking a 3D Monster Model) */}
            {selectedSlotDetail !== null && saveSlots[selectedSlotDetail] && saveSlots[selectedSlotDetail]?.monster && (
              <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
                <div className="w-full max-w-lg bg-gradient-to-b from-[#181d28] to-[#0c0e14] border-2 border-amber-400/80 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(0,0,0,0.9)] relative text-white font-mono">
                  
                  {/* Header */}
                  <div className="flex justify-between items-center border-b border-gray-600/60 pb-4 mb-5">
                    <div>
                      <span className="text-xs font-black text-amber-300 tracking-widest bg-amber-950/60 border border-amber-400/40 px-3 py-1 rounded-full">
                        セーブデータ詳細
                      </span>
                      <h3 className="text-2xl font-black text-white mt-2 drop-shadow">
                        {saveSlots[selectedSlotDetail]!.monster!.name}
                      </h3>
                    </div>
                    <button
                      onClick={() => setSelectedSlotDetail(null)}
                      className="text-gray-400 hover:text-white font-bold text-xl px-2 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  {/* Details Body */}
                  <div className="space-y-4 mb-6">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="bg-black/50 border border-gray-700/60 p-3 rounded-xl">
                        <div className="text-xs text-gray-400 font-bold">種族</div>
                        <div className="text-base font-black text-amber-300 mt-0.5">
                          {saveSlots[selectedSlotDetail]!.monster!.species}
                        </div>
                      </div>
                      <div className="bg-black/50 border border-gray-700/60 p-3 rounded-xl">
                        <div className="text-xs text-gray-400 font-bold">ランク (GRADE)</div>
                        <div className="text-base font-black text-yellow-400 mt-0.5">
                          {saveSlots[selectedSlotDetail]!.monster!.grade}
                        </div>
                      </div>
                      <div className="bg-black/50 border border-gray-700/60 p-3 rounded-xl">
                        <div className="text-xs text-gray-400 font-bold">育成年数</div>
                        <div className="text-base font-black text-white mt-0.5">
                          Year {saveSlots[selectedSlotDetail]!.year} / {saveSlots[selectedSlotDetail]!.month}月 {saveSlots[selectedSlotDetail]!.week}週
                        </div>
                      </div>
                      <div className="bg-black/50 border border-gray-700/60 p-3 rounded-xl">
                        <div className="text-xs text-gray-400 font-bold">所持金</div>
                        <div className="text-base font-black text-yellow-300 mt-0.5">
                          {saveSlots[selectedSlotDetail]!.gold.toLocaleString()} G
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-gray-400 bg-black/40 border border-gray-700/40 p-3 rounded-xl flex justify-between items-center">
                      <span>最終セーブ日時:</span>
                      <span className="text-gray-200 font-bold">{saveSlots[selectedSlotDetail]!.updatedAt}</span>
                    </div>
                  </div>

                  {/* Modal Actions */}
                  <div className="flex space-x-3 pt-2">
                    <button
                      onClick={() => {
                        const targetId = selectedSlotDetail;
                        setSelectedSlotDetail(null);
                        loadSlotAndPlay(targetId);
                      }}
                      className="flex-1 py-3 bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-black font-black text-base rounded-2xl cursor-pointer shadow-lg active:scale-95 transition-all flex items-center justify-center space-x-2"
                    >
                      <span>▶ このセーブデータでプレイ開始</span>
                    </button>
                    <button
                      onClick={(e) => {
                        const targetId = selectedSlotDetail;
                        handleDeleteSlot(targetId, e);
                        setSelectedSlotDetail(null);
                      }}
                      className="px-4 py-3 bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-700/60 font-black text-sm rounded-2xl cursor-pointer transition-all active:scale-95"
                    >
                      削除
                    </button>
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
              backgroundImage: `url(${(summonStep === "SPAWNING" || summonStep === "ANNOUNCE_MONSTER" || summonStep === "NAMING_PROMPT") ? "/spawn.jpg" : "/spawn-out.jpeg"})` 
            }}
          >
            {summonStep !== "SPAWNING" && summonStep !== "ANNOUNCE_MONSTER" && summonStep !== "NAMING_PROMPT" && (
              <div className="absolute inset-0 bg-black/40 z-0"></div>
            )}

            <div className="h-10 shrink-0"></div>

            {(summonStep === "BEFORE_TALK" || summonStep === "AFTER_TALK") && (
              <div className="z-10 relative flex flex-col items-center mt-2 animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="absolute -top-3.5 left-8 z-20 bg-[#1a2d42]/95 border border-[#3b5e8c]/80 px-4 py-1 rounded shadow-md text-xs font-extrabold text-white tracking-widest">
                  モンスター神殿
                </div>
                <div className="w-[450px] h-[250px] rounded-xl border-4 border-[#3a3028] bg-black/85 overflow-hidden shadow-2xl relative">
                  <div 
                    className="w-full h-full bg-cover bg-center opacity-40 absolute inset-0"
                    style={{ backgroundImage: "url('/spawn.jpg')" }}
                  />
                  <div className="absolute inset-0 bg-[#dfb73c]/5 animate-pulse z-0"></div>
                  
                  {/* AFTER_TALKのときだけ、この神殿の四角いウィンドウの中にモンスターを小さく静止表示 */}
                  {summonStep === "AFTER_TALK" && (
                    <div className="absolute inset-0 w-full h-full z-10">
                      <MonsterRenderer 
                        monster={tempSummonedMonster} 
                        animationState="idle" 
                        isSummonMode={false}
                        size={180}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {(summonStep === "SPAWNING" || summonStep === "ANNOUNCE_MONSTER") && (
              <div 
                key="summon-stage-wrapper-spawning"
                className="absolute inset-0 z-10 w-full h-full flex flex-col items-center justify-center animate-[fadeIn_1s_ease-out_forwards]"
              >
                {/* Skip button for summoning animation */}
                <button
                  onClick={handleSkipSummon}
                  className="absolute top-6 right-6 z-30 px-6 py-2.5 bg-black/60 hover:bg-black/85 text-white/90 hover:text-white border border-white/20 hover:border-white/40 rounded-full font-bold text-xs tracking-widest backdrop-blur-md transition-all shadow-[0_0_15px_rgba(0,0,0,0.5)] cursor-pointer hover:scale-105 active:scale-95 pointer-events-auto"
                >
                  SKIP
                </button>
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
                <div className="w-full h-full absolute inset-0">
                  <MonsterRenderer 
                    key="summon-stage-renderer-naming"
                    monster={tempSummonedMonster} 
                    animationState="idle" 
                    isSummonMode={false}
                  />
                </div>
              </div>
            )}

            {(summonStep === "BEFORE_TALK" || summonStep === "AFTER_TALK") && (
              <div className="w-full h-32 bg-[#1d1611]/95 border-t-2 border-b-2 border-[#52453a] z-20 flex items-center px-24 relative shrink-0 mb-4 shadow-2xl">
                <div className="absolute bottom-[-32px] left-24 w-44 h-64 flex flex-col justify-end items-center z-30 pointer-events-none">
                  <img src="/father.png" alt="Priest" className="w-full h-full object-contain filter drop-shadow-[0_4px_8px_rgba(0,0,0,0.9)]" />
                </div>
                
                <div className="pl-52 flex-1 flex flex-col justify-center text-left font-bold text-white text-base md:text-lg tracking-widest leading-relaxed">
                  {summonStep === "BEFORE_TALK" && (
                    <TypewriterText text="それでは誕生させますぞ" speed={45} />
                  )}
                  {summonStep === "AFTER_TALK" && (
                    <TypewriterText text="無事に成功しましたぞ！" speed={45} />
                  )}
                </div>

                {summonStep === "BEFORE_TALK" && (
                  <div className="absolute right-12 top-1/2 -translate-y-1/2 pointer-events-auto">
                    <button
                      onClick={startReconstructSequence}
                      className="text-white hover:text-[#dfb73c] text-3xl font-black bg-transparent border-0 cursor-pointer transition-colors p-4 focus:outline-none"
                      title="決定"
                    >
                      ＞
                    </button>
                  </div>
                )}

                {summonStep === "AFTER_TALK" && (
                  <div className="absolute right-12 top-1/2 -translate-y-1/2 pointer-events-auto">
                    <button
                      onClick={transitionToNamingPrompt}
                      className="text-white hover:text-[#dfb73c] text-3xl font-black bg-transparent border-0 cursor-pointer transition-colors p-4 focus:outline-none"
                      title="次へ進む"
                    >
                      ＞
                    </button>
                  </div>
                )}
              </div>
            )}

            {summonStep === "ANNOUNCE_MONSTER" && (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-[#2b241e]/95 border border-[#dfb73c]/50 py-3.5 px-10 rounded-2xl shadow-2xl flex items-center justify-center min-w-[200px] z-20 font-bold text-white text-base md:text-lg select-none border-t border-t-[#dfb73c]/80 animate-[fadeIn_0.5s_ease-out_forwards]">
                {tempSummonedMonster.name}
              </div>
            )}

            {summonStep === "NAMING_PROMPT" && (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-[#2b241e]/95 border border-[#dfb73c]/50 py-4 px-10 rounded-2xl shadow-2xl z-20 flex flex-col items-center space-y-3 min-w-[340px] pointer-events-auto border-t border-t-[#dfb73c]/80 animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="text-xs font-bold text-[#dfb73c] tracking-widest select-none">新しい名前を授けてくだされ</div>
                <div className="flex items-center space-x-3 w-full">
                  <input
                    type="text"
                    value={summonName}
                    onChange={(e) => setSummonName(e.target.value.slice(0, 15))}
                    placeholder="名前を入力してください"
                    maxLength={15}
                    className="px-3 py-1.5 bg-[#130d0a]/90 border-2 border-[#52453a] rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#dfb73c] flex-1"
                  />
                  <button
                    onClick={handleCompleteNaming}
                    className="px-5 py-1.5 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-bold text-xs tracking-wider rounded-lg shadow-md cursor-pointer hover:scale-[1.03] active:scale-95 transition-all"
                  >
                    決定
                  </button>
                </div>
              </div>
            )}

            <div className="h-6 shrink-0"></div>
          </div>
        )}

        {/* --- 5. RANCH SCREEN (MAIN WORKSPACE) --- */}
        {screen === "RANCH" && (
          <div className="w-full h-full flex justify-between items-stretch select-none relative overflow-hidden min-h-screen">
            
            {/* 5A. FULLSCREEN 3D WEBGL STAGE (Z-0) */}
            {monster && ranchSubScreen !== "SHRINE" && ranchSubScreen !== "TOWN" && (
              <div className={`absolute inset-0 z-0 select-none pointer-events-auto transition-all duration-500 ${
                isActionActive && !thrownItem ? "blur-md opacity-40 scale-95" : ""
              } ${ranchSubScreen === "STATUS" ? "saturate-[0.4] brightness-[0.85]" : ""}`}>
                <MonsterRenderer 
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

            {/* --- TOP FLOATING YEAR/WEEK DISPLAY (Retro Style) --- */}
            {/* --- TOP LEFT FLOATING YEAR/MONTH/WEEK DISPLAY (Semi-transparent background, clear text) --- */}
            {monster && ranchSubScreen !== "STATUS" && ranchSubScreen !== "TOWN" && (
              <div className="absolute top-6 left-8 z-20 pointer-events-auto animate-[fadeIn_0.5s_ease-out_forwards]">
                <div className="bg-black/50 backdrop-blur-md border-2 border-gray-300/80 p-3 select-none shadow-2xl font-mono text-white min-w-[190px] rounded-lg border-t-2 border-l-2 border-gray-200/90 border-b-2 border-r-2 border-gray-700/90">
                  <div className="text-xl md:text-2xl font-black tracking-widest text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                    {currentYear}年
                  </div>
                  <div className="text-xl md:text-2xl font-black tracking-widest text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] mt-0.5">
                    {currentMonth}月 {currentWeek}週
                  </div>
                </div>
              </div>
            )}

            {/* --- RIGHT RETRO MENU PANEL (Semi-transparent background, clear text, individual button hover) --- */}
            {monster && ranchSubScreen === null && !isActionActive && !thrownItem && !selectedItemToThrow && (
              <div className="absolute top-6 right-8 z-30 pointer-events-auto flex flex-col w-48 md:w-56 font-mono select-none shadow-2xl border-2 border-gray-300/80 bg-black/40 backdrop-blur-md rounded-lg overflow-hidden border-t-2 border-l-2 border-gray-200/90 border-b-2 border-r-2 border-gray-700/90">
                
                {/* Vertically Connected Menu Items */}
                <div className="flex flex-col divide-y divide-gray-600/60 bg-black/20">
                  
                  {/* MAIN MENU TAB (オートセーブのため「セーブ」項目なし) */}
                  {ranchMenuTab === "MAIN" && (
                    <>
                      {[
                        { text: "日程", action: () => { playSelect(); setRanchMenuTab("SCHEDULE"); } },
                        { text: "データ", action: () => { playSelect(); changeRanchSubScreen("STATUS"); } },
                        { text: "街へ行く", action: () => { playSelect(); changeRanchSubScreen("TOWN"); } },
                        { text: "設定", action: () => { playConfirm(); setIsMenuOpen(true); } },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={item.action}
                          className="w-full text-center py-3 font-black text-base md:text-lg tracking-widest text-white bg-[#37474f]/50 hover:bg-[#1a237e]/90 hover:text-yellow-300 cursor-pointer transition-all duration-200 border-t border-white/10 border-b border-black/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
                        >
                          {item.text}
                        </button>
                      ))}
                    </>
                  )}

                  {/* SCHEDULE SUB-MENU TAB */}
                  {ranchMenuTab === "SCHEDULE" && (
                    <>
                      {[
                        { text: "お仕事", action: () => { playSelect(); changeRanchSubScreen("TRAIN"); setTrainMenu("WORK"); } },
                        { text: "修行する", action: () => { playSelect(); changeRanchSubScreen("TRAIN"); setTrainMenu("TRAIN_SELECT"); } },
                        { text: "休養する", action: () => { handleRest(); } },
                        { text: "戻る", action: () => { playCancel(); setRanchMenuTab("MAIN"); } },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={item.action}
                          className={`w-full text-center py-3 font-black text-base md:text-lg tracking-widest transition-all duration-200 border-t border-white/10 border-b border-black/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                            item.text === "戻る"
                              ? "bg-[#7f1d1d]/60 hover:bg-[#991b1b]/95 text-red-200 hover:text-white cursor-pointer"
                              : "bg-[#37474f]/50 hover:bg-[#1a237e]/90 text-white hover:text-yellow-300 cursor-pointer"
                          }`}
                        >
                          {item.text}
                        </button>
                      ))}
                    </>
                  )}

                </div>
              </div>
            )}

            {/* --- FLOATING RETURN BUTTON (Black Uniform Style) --- */}
            {ranchSubScreen !== null && (
              <div className="absolute right-8 bottom-6 z-30 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                <button
                  onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                  disabled={isActionActive}
                  className={`w-16 h-16 flex flex-col items-center justify-center rounded-2xl border-2 border-gray-500/80 bg-black/70 hover:bg-black/90 text-gray-200 hover:text-white cursor-pointer shadow-2xl font-black text-xs transition-all active:scale-90 backdrop-blur-md ${
                    isActionActive ? "opacity-35 cursor-not-allowed border-gray-800" : ""
                  }`}
                  title="戻る"
                >
                  <span className="text-lg leading-none font-black text-gray-300 drop-shadow">◀</span>
                  <span className="text-[10px] mt-0.5 text-white font-black tracking-wider drop-shadow">戻る</span>
                </button>
              </div>
            )}

            {/* --- CENTER VIEWPORT --- */}
            <div className="flex-1 flex flex-col items-center justify-between p-4 relative pointer-events-none z-10 w-full h-full">
              {actionMessage && !isActionActive && (
                <div className="bg-[#1d1611]/95 border border-[#dfb73c]/50 rounded-xl px-6 py-2.5 text-xs md:text-sm font-mono text-center text-[#dfb73c] font-bold shadow-2xl pointer-events-auto mt-28">
                  {actionMessage}
                </div>
              )}
              
              <div></div>
              
              {/* Call-to-summon layout when monster is missing (Clean top flow) */}
              {!monster && !isActionActive && ranchSubScreen === null && (
                <div className="bg-[#2b241e]/95 border border-[#dfb73c]/50 p-6 rounded-2xl max-w-sm text-center shadow-2xl pointer-events-auto mt-36 animate-[fadeIn_0.3s_ease-out]">
                  <span className="text-3xl leading-none block mb-3">🏛️</span>
                  <h3 className="text-sm font-extrabold text-[#dfb73c] font-mono tracking-wider mb-2">
                    モンスターが未登録です
                  </h3>
                  <p className="text-xs text-gray-300 font-mono leading-relaxed mb-4">
                    データベースが空です。左スリムメニューの【神殿】ボタンをクリックし、GitHubリポジトリ（円盤石）からモンスターを召喚してください。
                  </p>
                  <button
                    onClick={() => { playSelect(); changeRanchSubScreen("SHRINE"); }}
                    className="py-2 px-4 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-mono font-bold text-xs tracking-wider rounded-lg shadow-md cursor-pointer hover:scale-[1.03] active:scale-95 transition-all"
                  >
                    神殿へ移動する
                  </button>
                </div>
              )}

              {/* Bottom Vitals Overlay Box (MF2 Style - 添付画像②再現) */}
              {monster && (ranchSubScreen === null || ranchSubScreen === "TRAIN" || ranchSubScreen === "ITEM") && !isActionActive && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl bg-gradient-to-b from-[#1c244b] via-[#121838] to-[#0c102b] border-2 border-gray-300/90 p-1.5 text-white font-mono flex items-center justify-between shadow-2xl pointer-events-auto select-none rounded-xl border-t-2 border-l-2 border-white/40 border-b-2 border-r-2 border-black/80">
                  {/* Inner Border Box */}
                  <div className="border border-gray-500/60 w-full flex items-center justify-between py-2 px-3 bg-black/50 rounded-lg">
                    
                    {/* STYLE (育成状態) */}
                    <div className="relative flex-[1.2] py-2 px-4 border-r border-gray-600/70 text-center">
                      <div className="absolute -top-4.5 left-3 bg-black border border-gray-400/80 px-2 py-0.5 text-[9px] font-black text-white tracking-widest leading-none rounded scale-90">
                        STYLE
                      </div>
                      <span className="text-white font-black text-lg md:text-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {getTrainingStyle(monster.weight).text}
                      </span>
                    </div>

                    {/* LOYALTY (忠誠度) */}
                    <div className="relative flex-[1] py-2 px-4 border-r border-gray-600/70 text-center">
                      <div className="absolute -top-4.5 left-3 bg-black border border-gray-400/80 px-2 py-0.5 text-[9px] font-black text-white tracking-widest leading-none rounded scale-90">
                        LOYALTY
                      </div>
                      <span className="text-white font-black text-lg md:text-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {monster.loyalty}
                      </span>
                    </div>

                    {/* MONEY (所持金) */}
                    <div className="relative flex-[1.8] py-2 px-4 text-right pr-4">
                      <div className="absolute -top-4.5 left-3 bg-black border border-gray-400/80 px-2 py-0.5 text-[9px] font-black text-white tracking-widest leading-none rounded scale-90">
                        MONEY
                      </div>
                      <span className="text-white font-black text-lg md:text-2xl tracking-wider drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {gold.toLocaleString()} <span className="text-xs text-gray-300 font-bold">G</span>
                      </span>
                    </div>

                  </div>
                </div>
              )}
            </div>

            {/* --- 5C. SUB-SCREEN FLOATING HUD PANELS --- */}

            {/* Training Action Movie Pop-up Window (Integrated Trainer icons overlay) */}
            {isActionActive && currentActionType !== null && monster && (
              <div className="absolute inset-0 bg-black/55 z-[99] flex flex-col items-center justify-between pb-0 select-none pointer-events-auto">
                {/* 1. TV Box in the Center */}
                <div className="mt-24 bg-[#2b241e] border-4 border-[#dfb73c] rounded-2xl p-4 shadow-2xl flex flex-col items-center w-80 h-[280px] relative animate-[fadeIn_0.2s_ease-out]">
                  <div className="absolute inset-0 rounded-xl border border-white/10 pointer-events-none"></div>
                  
                  {/* Inner TV box */}
                  <div className="w-full flex-1 bg-[#130d0a] border-2 border-[#52453a] rounded-xl overflow-hidden relative shadow-inner">
                    <MonsterRenderer 
                      monster={monster} 
                      animationState={trainingState} 
                      size={240}
                    />
                    
                    {/* Animated Trainer Overlay */}
                    <div className="absolute inset-0 pointer-events-none z-10 flex items-end justify-between px-4 pb-2">
                      {/* Trainer (User standing image) */}
                      <div className="w-14 h-14 select-none animate-[bounce_0.6s_infinite] origin-bottom shrink-0">
                        <img src="/user.png" alt="Trainer" className="w-full h-full object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                      </div>

                      {/* Megaphone or Action Item Bubble */}
                      <div className="text-3xl filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] select-none animate-[pulse_0.4s_infinite] -mt-10">
                        {currentActionType === "TRAIN" && "📣"}
                        {currentActionType === "REST" && "💤"}
                        {currentActionType === "FEED" && (
                          actionMessage.includes("コーヒー") ? "☕" :
                          actionMessage.includes("エナジー") ? "⚡" :
                          actionMessage.includes("ピザ") ? "🍕" : "📝"
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Mode subtext */}
                  <div className="w-full text-center font-mono font-bold tracking-widest text-[#dfb73c] text-xs pt-1.5 border-t border-[#52453a]/30 mt-1">
                    {currentActionType === "TRAIN" && "🏋️ 修行中 (TRAIN)"}
                    {currentActionType === "REST" && "💤 休養中 (REST)"}
                    {currentActionType === "FEED" && "🍵 ケア中 (FEED)"}
                  </div>
                </div>

                {/* 2. Sister-style Wide Dialogue Box at the Bottom */}
                {actionMessage && (
                  <div className="w-full h-32 bg-[#1d1611]/95 border-t-2 border-b-2 border-[#52453a] z-20 flex items-center justify-center px-16 relative shadow-2xl shrink-0 mt-8">
                    <div className="max-w-4xl w-full text-center font-mono font-black text-[#dfb73c] text-sm md:text-base tracking-widest leading-relaxed">
                      <TypewriterText text={actionMessage} speed={30} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Slack off overlay */}
            {slackOffEvent && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-md z-[150] flex items-center justify-center p-4">
                <div className="w-full max-w-md bg-slate-900/95 border border-red-500/20 rounded-3xl p-8 text-center shadow-2xl pointer-events-auto">
                  <div className="text-red-400 text-lg font-black mb-4 uppercase tracking-wider">
                    🚨 警告: 育成サボり発生
                  </div>
                  <p className="text-base text-slate-200 font-bold mb-8 leading-relaxed">
                    <TypewriterText text={`${monster?.name} はサボって遊んでいます！どうしますか？`} speed={35} />
                  </p>
                  <div className="space-y-4">
                    <button
                      onClick={() => handleScoldChoice(true)}
                      className="w-full py-3 bg-red-600 hover:bg-red-500 border border-red-500/30 text-white rounded-xl text-sm font-extrabold cursor-pointer shadow-lg active:scale-98 transition-all"
                    >
                      ⚡ 厳しく叱る (忠誠度 +12, ストレス +10)
                    </button>
                    <button
                      onClick={() => handleScoldChoice(false)}
                      className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-white/5 text-white rounded-xl text-sm font-extrabold cursor-pointer active:scale-98 transition-all"
                    >
                      🍃 優しく見逃す (忠誠度 -8, ストレス -5)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 1. REPOSITORY-INTEGRATED "日程" (TRAIN/WORK) PANEL */}
            {/* 1. REPOSITORY-INTEGRATED "日程" (TRAIN/WORK) PANEL */}
            {ranchSubScreen === "TRAIN" && monster && !isActionActive && (
              <div className="absolute right-6 top-24 bottom-20 w-80 md:w-96 z-30 pointer-events-auto flex flex-col justify-between bg-slate-950/90 border border-slate-700 rounded-lg p-4 shadow-2xl animate-[fadeIn_0.2s_ease-out_forwards] backdrop-blur-sm">
                  
                  {/* A. WORK MENU (Issue Integration) */}
                  {trainMenu === "WORK" && (
                    <div className="flex-1 flex flex-col overflow-hidden space-y-3">
                      {/* Header */}
                      <div className="flex justify-between items-center border-b border-slate-800 pb-2 shrink-0">
                        <div>
                          <h4 className="text-xs font-bold text-slate-300">
                            💰 リポジトリ課題
                          </h4>
                        </div>
                        <button
                          onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-750 text-white text-[10px] font-bold cursor-pointer rounded border border-slate-700 transition-colors"
                        >
                          戻る
                        </button>
                      </div>

                      {/* Mode Tabs */}
                      <div className="flex space-x-1 p-0.5 bg-slate-900 rounded border border-slate-800 shrink-0">
                        <button
                          onClick={() => { playSelect(); setWorkTab("SELECT_ISSUE"); }}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
                            workTab === "SELECT_ISSUE"
                              ? "bg-slate-800 text-white shadow-sm"
                              : "text-slate-500 hover:text-slate-300"
                          }`}
                        >
                          課題一覧
                        </button>
                        <button
                          onClick={() => { playSelect(); setWorkTab("CREATE_ISSUE"); }}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
                            workTab === "CREATE_ISSUE"
                              ? "bg-slate-800 text-white shadow-sm"
                              : "text-slate-500 hover:text-slate-300"
                          }`}
                        >
                          課題追加
                        </button>
                      </div>

                      {/* Tab 1: SELECT EXISTING ISSUE */}
                      {workTab === "SELECT_ISSUE" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                          {isLoadingRepoData ? (
                            <div className="text-center py-6 text-xs text-slate-400 animate-pulse font-bold">
                              読込中...
                            </div>
                          ) : repoIssues.filter(issue => !usedIssueNumbers.includes(issue.number)).length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                              未解決の課題はありません
                            </div>
                          ) : (
                            repoIssues
                              .filter(issue => !usedIssueNumbers.includes(issue.number))
                              .map((issue) => (
                                <div
                                  key={issue.number}
                                  className="p-3 bg-slate-900 border border-slate-800 rounded-md text-left flex flex-col justify-between"
                                >
                                  <div className="flex justify-between items-start mb-1 text-[10px] text-slate-400 font-mono">
                                    <span>#{issue.number}</span>
                                    <span className="text-yellow-500 font-bold">+200G~</span>
                                  </div>
                                  <div className="text-xs font-bold text-white mb-2 truncate">
                                    {issue.title}
                                  </div>
                                  {issue.body && (
                                    <div className="text-[10px] text-slate-500 leading-normal mb-2 truncate font-mono bg-slate-950/60 p-1.5 rounded border border-slate-800">
                                      {issue.body}
                                    </div>
                                  )}
                                  <button
                                    onClick={() => handleSelectIssueWork(issue)}
                                    className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold cursor-pointer transition-colors"
                                  >
                                    消化する
                                  </button>
                                </div>
                              ))
                          )}
                        </div>
                      )}

                      {/* Tab 2: CREATE NEW ISSUE */}
                      {workTab === "CREATE_ISSUE" && (
                        <div className="flex-1 overflow-y-auto pr-1 flex flex-col justify-between space-y-3 text-xs">
                          <div className="space-y-3">
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-400">課題名 (必須)</label>
                              <input
                                type="text"
                                value={newIssueTitle}
                                onChange={(e) => setNewIssueTitle(e.target.value)}
                                placeholder="バグ修正など"
                                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-600 outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-400">詳細</label>
                              <textarea
                                value={newIssueBody}
                                onChange={(e) => setNewIssueBody(e.target.value)}
                                placeholder="メモ..."
                                rows={3}
                                className="w-full bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white placeholder-slate-600 outline-none resize-none"
                              />
                            </div>
                          </div>
                          <button
                            disabled={isSubmittingIssue || !newIssueTitle.trim()}
                            onClick={handleCreateIssueWork}
                            className="w-full py-2 bg-emerald-700 hover:bg-emerald-600 disabled:bg-slate-800 text-white font-bold text-xs rounded transition-colors"
                          >
                            登録 (+300G)
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* B. TRAINING SELECT MENU (Commit / PR Integration) */}
                  {trainMenu === "TRAIN_SELECT" && (
                    <div className="flex-1 flex flex-col overflow-hidden space-y-3">
                      {/* Header */}
                      <div className="flex justify-between items-center border-b border-slate-800 pb-2 shrink-0">
                        <div>
                          <h4 className="text-xs font-bold text-slate-300">
                            🏋️ リポジトリ修行
                          </h4>
                        </div>
                        <button
                          onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-750 text-white text-[10px] font-bold cursor-pointer rounded border border-slate-700 transition-colors"
                        >
                          戻る
                        </button>
                      </div>

                      {/* Mode Tabs */}
                      <div className="flex space-x-1 p-0.5 bg-slate-900 rounded border border-slate-800 shrink-0">
                        <button
                          onClick={() => { playSelect(); setTrainTab("COMMIT"); }}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
                            trainTab === "COMMIT"
                              ? "bg-slate-800 text-white shadow-sm"
                              : "text-slate-500 hover:text-slate-300"
                          }`}
                        >
                          コミット修練
                        </button>
                        <button
                          onClick={() => { playSelect(); setTrainTab("PR"); }}
                          className={`flex-1 py-1.5 text-[10px] font-bold rounded cursor-pointer ${
                            trainTab === "PR"
                              ? "bg-slate-800 text-white shadow-sm"
                              : "text-slate-500 hover:text-slate-300"
                          }`}
                        >
                          PR特訓
                        </button>
                      </div>

                      {/* Tab 1: COMMIT TRAINING */}
                      {trainTab === "COMMIT" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                          {isLoadingRepoData ? (
                            <div className="text-center py-6 text-xs text-slate-400 animate-pulse font-bold">
                              読込中...
                            </div>
                          ) : repoCommits.filter(cmt => !usedCommitShas.includes(cmt.sha)).length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                              利用可能なコミットがありません
                            </div>
                          ) : (
                            repoCommits
                              .filter(cmt => !usedCommitShas.includes(cmt.sha))
                              .map((cmtItem) => {
                                const shortSha = cmtItem.sha ? cmtItem.sha.slice(0, 7) : "sha";
                                const cmtMsg = cmtItem.commit?.message || "Commit";
                                const ins = cmtItem.insertions || 0;
                                const del = cmtItem.deletions || 0;
                                return (
                                  <div
                                    key={cmtItem.sha}
                                    className="p-3 bg-slate-900 border border-slate-800 rounded-md text-left flex flex-col justify-between"
                                  >
                                    <div className="flex justify-between items-center mb-1 text-[10px] font-mono text-slate-400">
                                      <span>[{shortSha}]</span>
                                      <span className="text-emerald-500">+{ins}/-{del}</span>
                                    </div>
                                    <div className="text-xs font-bold text-white mb-2 truncate">
                                      {cmtMsg.split("\n")[0]}
                                    </div>
                                    <button
                                      onClick={() => handleSelectCommitTrain(cmtItem)}
                                      className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      修練する
                                    </button>
                                  </div>
                                );
                              })
                          )}
                        </div>
                      )}

                      {/* Tab 2: PULL REQUEST TRAINING */}
                      {trainTab === "PR" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
                          {isLoadingRepoData ? (
                            <div className="text-center py-6 text-xs text-slate-400 animate-pulse font-bold">
                              読込中...
                            </div>
                          ) : repoPulls.filter(pull => !usedPullNumbers.includes(pull.number)).length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                              利用可能なPRがありません
                            </div>
                          ) : (
                            repoPulls
                              .filter(pull => !usedPullNumbers.includes(pull.number))
                              .map((pullItem) => {
                                const ins = pullItem.additions || 0;
                                const del = pullItem.deletions || 0;
                                return (
                                  <div
                                    key={pullItem.number}
                                    className="p-3 bg-slate-900 border border-slate-800 rounded-md text-left flex flex-col justify-between"
                                  >
                                    <div className="flex justify-between items-center mb-1 text-[10px] font-mono text-slate-400">
                                      <span>PR #{pullItem.number}</span>
                                      <span className="text-rose-500">+{ins}/-{del}</span>
                                    </div>
                                    <div className="text-xs font-bold text-white mb-2 truncate">
                                      {pullItem.title}
                                    </div>
                                    <button
                                      onClick={() => handleSelectPullTrain(pullItem)}
                                      className="w-full py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      特訓する
                                    </button>
                                  </div>
                                );
                              })
                          )}
                        </div>
                      )}
                    </div>
                  )}

              </div>
            )}

            {/* 2. SIMPLIFIED "アイテム" (ITEM) PANEL: Right Side Feeding Care */}
            {ranchSubScreen === "ITEM" && monster && !isActionActive && (
              <div className="absolute right-24 top-24 bottom-24 w-52 z-10 pointer-events-auto flex flex-col justify-start bg-[#2b241e]/90 border border-[#52453a] rounded-xl p-4 shadow-2xl animate-[fadeIn_0.3s_ease-out_forwards]">
                  <h4 className="text-xs font-black text-[#dfb73c] tracking-widest uppercase mb-3 border-b border-[#52453a]/40 pb-1.5">
                    🍵 差し入れケア
                  </h4>
                  
                  <div className="space-y-2.5">
                    {[
                      { id: "COFFEE", name: "☕ コーヒー (80G)", bg: "bg-[#130d0a]/80 border-[#52453a]/40 hover:border-[#dfb73c]" },
                      { id: "ENERGY_DRINK", name: "⚡ エナドリ (150G)", bg: "bg-[#20293a]/40 border-[#3b4e70]/50 hover:border-[#dfb73c]" },
                      { id: "PIZZA", name: "🍕 ピザ (250G)", bg: "bg-[#3f2a1b]/40 border-[#5e3f28]/50 hover:border-[#dfb73c]" },
                      { id: "CODE_REVIEW", name: "🔍 レビュー (無料)", bg: "bg-[#132c30]/40 border-[#1f4a50]/50 hover:border-[#dfb73c]" }
                    ].map((fd) => (
                      <button
                        key={fd.id}
                        onClick={() => handleFeed(fd.id as any)}
                        className={`w-full py-3 px-3 ${fd.bg} border rounded-lg flex justify-between items-center text-white transition-all text-xs font-extrabold cursor-pointer active:translate-y-0.5`}
                      >
                        <span>{fd.name}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Radial Item Bag Menu in Bottom Right corner */}
            {ranchSubScreen === null && monster && !isActionActive && !thrownItem && (
              <div className="absolute bottom-8 right-8 z-30 pointer-events-auto flex items-center justify-center select-none font-mono">
                <div className="relative w-14 h-14">
                  {/* Radial Items Popup */}
                  {[
                    { id: "COFFEE", name: "☕", key: "COFFEE", label: "コーヒー", dx: -15, dy: -84 },
                    { id: "ENERGY_DRINK", name: "⚡", key: "ENERGY_DRINK", label: "エナドリ", dx: -49, dy: -70 },
                    { id: "PIZZA", name: "🍕", key: "PIZZA", label: "ピザ", dx: -74, dy: -42 },
                    { id: "BANANA", name: "🍌", key: "BANANA", label: "バナナ", dx: -85, dy: -7 }
                  ].map((item) => {
                    const count = inventory[item.key] || 0;
                    const hasItem = count > 0;
                    const isSelected = selectedItemToThrow === item.key;
                    return (
                      <button
                        key={item.id}
                        disabled={!hasItem}
                        onClick={() => handleSelectItemToThrow(item.key as any)}
                        style={{
                          transform: isBagOpen
                            ? `translate(${item.dx}px, ${item.dy}px) scale(1)`
                            : "translate(0px, 0px) scale(0)",
                          opacity: isBagOpen ? 1 : 0,
                          pointerEvents: isBagOpen ? "auto" : "none"
                        }}
                        className={`absolute left-0 top-0 w-11 h-11 rounded-full border-2 font-bold transition-all duration-300 ease-out flex flex-col justify-center items-center cursor-pointer shadow-lg ${
                          isSelected
                            ? "bg-[#dfb73c] border-white text-black scale-110 shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                            : hasItem
                              ? "bg-[#2b241e] border-[#dfb73c]/60 text-white hover:border-[#dfb73c] hover:bg-[#dfb73c]/10 hover:scale-105 active:scale-95"
                              : "bg-[#2b241e]/20 border-gray-600/20 text-gray-500 cursor-not-allowed opacity-40"
                        }`}
                        title={`${item.label} を投げる選択 (所持: ${count})`}
                      >
                        <span className="text-lg leading-none">{item.name}</span>
                        <span className="text-[7.5px] mt-0.5 leading-none bg-black/40 px-1 rounded-sm text-[#dfb73c]">
                          x{count}
                        </span>
                      </button>
                    );
                  })}

                  {/* Main Floating Bag Toggle Button or Cancel Button if Aiming */}
                  {selectedItemToThrow ? (
                    <button
                      onClick={() => { playCancel(); setSelectedItemToThrow(null); setActionMessage(""); }}
                      className="w-14 h-14 rounded-full border-2 border-red-500 bg-red-950 text-white shadow-2xl flex items-center justify-center cursor-pointer hover:scale-105 active:scale-90 transition-all animate-[pulse_1.5s_infinite]"
                      title="投擲キャンセル"
                    >
                      <span className="text-xl select-none leading-none">✖</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => { if (!isMuted) audio.playBag(); setIsBagOpen(!isBagOpen); }}
                      className={`w-14 h-14 rounded-full border-2 shadow-2xl flex items-center justify-center cursor-pointer transition-all duration-300 active:scale-90 ${
                        isBagOpen
                          ? "bg-[#dfb73c] border-white text-[#1d1611] rotate-45"
                          : "bg-[#2b241e]/95 border-[#52453a] hover:border-[#dfb73c] text-white hover:scale-105"
                      }`}
                      title={isBagOpen ? "カバンを閉じる" : "カバンを開く"}
                    >
                      <span className="text-2xl select-none leading-none">
                        {isBagOpen ? "✖" : "🎒"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 2.2. SHOP SCREEN (ショップ画面) */}
            {ranchSubScreen === "SHOP" && (
              <div className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-center items-center p-4 md:p-8 animate-[fadeIn_0.3s_ease-out_forwards]">
                {/* Main Slate Shop Panel */}
                <div className="w-full max-w-2xl bg-slate-900/95 border border-white/10 p-2 shadow-2xl pointer-events-auto select-none text-white rounded-3xl backdrop-blur-md">
                  <div className="p-6 rounded-2xl bg-slate-950/40 flex flex-col space-y-5">
                    
                    {/* Header: Shop Keeper Info & Balance */}
                    <div className="flex justify-between items-center border-b border-white/5 pb-4">
                      <div className="flex items-center space-x-4 text-left">
                        <div className="w-14 h-14 animate-[bounce_2s_infinite] shrink-0">
                          <img src="/user.png" alt="Shopkeeper" className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" />
                        </div>
                        <div>
                          <h3 className="text-base md:text-lg font-black text-emerald-400 tracking-wider">ショップ・コルト</h3>
                          <p className="text-xs md:text-sm text-slate-300 mt-0.5">育成に役立つ差し入れをどうぞ！</p>
                        </div>
                      </div>
                      
                      <div className="text-right bg-slate-950/60 border border-white/5 px-4 py-2 rounded-xl">
                        <span className="text-[10px] text-slate-400 font-black block uppercase tracking-wider leading-none">所持金</span>
                        <span className="text-lg md:text-xl font-black text-yellow-400 leading-none block mt-1.5">{gold} G</span>
                      </div>
                    </div>
 
                    {/* Body: Left List / Right Description (2-Columns Layout) */}
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-5 min-h-[260px]">
                      
                      {/* Left Column: Items List (Col Span 2) */}
                      <div className="md:col-span-2 flex flex-col space-y-2.5 overflow-y-auto pr-1">
                        {[
                          { key: "COFFEE", name: "☕ コーヒー", price: 80 },
                          { key: "ENERGY_DRINK", name: "⚡ エナドリ", price: 150 },
                          { key: "PIZZA", name: "🍕 ピザ", price: 250 },
                          { key: "BANANA", name: "🍌 バナナ", price: 100 }
                        ].map((item) => {
                          const isSelected = selectedShopItem === item.key;
                          return (
                            <button
                              key={item.key}
                              onClick={() => { playSelect(); setSelectedShopItem(item.key as any); }}
                              className={`w-full p-4 rounded-xl border text-left transition-all cursor-pointer flex justify-between items-center ${
                                isSelected
                                  ? "bg-emerald-500/10 border-emerald-500 text-white shadow-md scale-[1.02]"
                                  : "bg-slate-950/60 border-white/5 text-slate-300 hover:border-emerald-500/50 hover:bg-slate-950/90"
                              }`}
                            >
                              <span className="text-sm md:text-base font-bold">{item.name}</span>
                              <span className="text-sm font-bold text-yellow-400">{item.price}G</span>
                            </button>
                          );
                        })}
                      </div>
 
                      {/* Right Column: Detailed Description (Col Span 3) */}
                      <div className="md:col-span-3 bg-slate-950/60 border border-white/5 rounded-xl p-4 flex flex-col justify-between">
                        {/* Item Details */}
                        {(() => {
                          const itemDetails = {
                            COFFEE: {
                              emoji: "☕",
                              name: "コーヒー",
                              price: 80,
                              desc: "厳選した挽きたてのホットコーヒー。飲むとリフレッシュして頭がスッキリします。",
                              effects: [
                                "🔋 疲労度: -8 回復",
                                "💢 ストレス: -8 低減",
                                "⚖️ 体重: -1 kg (微小軽量化)"
                              ]
                            },
                            ENERGY_DRINK: {
                              emoji: "⚡",
                              name: "エナジードリンク",
                              price: 150,
                              desc: "カフェインとタウリンがたっぷり詰まった特製ドリンク。疲労を吹き飛ばしますが、少しイライラしやすくなります。",
                              effects: [
                                "🔋 疲労度: -35 大幅回復",
                                "💢 ストレス: +18 増加"
                              ]
                            },
                            PIZZA: {
                              emoji: "🍕",
                              name: "ピザ",
                              price: 250,
                              desc: "チーズたっぷりの極厚ピザ。モンスターに大人気のごちそうですが、カロリーが高いため太りやすくなります。",
                              effects: [
                                "🔋 疲労度: -15 回復",
                                "💢 ストレス: -20 大幅低減",
                                "⚖️ 体重: +5 kg (増量)"
                              ]
                            },
                            BANANA: {
                              emoji: "🍌",
                              name: "バナナ",
                              price: 100,
                              desc: "栄養満点でおいしい完熟バナナ。皮を剥く楽しみも含めてモンスターに喜ばれ、プレイヤーとの信頼関係が深まります。",
                              effects: [
                                "❤️ 忠誠度: +10 上昇",
                                "🔋 疲労度: -5 回復"
                              ]
                            }
                          }[selectedShopItem];
 
                          const count = inventory[selectedShopItem] || 0;
 
                          return (
                            <>
                              <div className="text-left space-y-3">
                                <div className="flex items-center space-x-3 border-b border-white/5 pb-2">
                                  <span className="text-3xl">{itemDetails.emoji}</span>
                                  <div className="flex-1">
                                    <h4 className="text-base font-black text-white">{itemDetails.name}</h4>
                                    <p className="text-xs text-yellow-400 font-bold mt-0.5">価格: {itemDetails.price} G / 所持数: {count}個</p>
                                  </div>
                                </div>
                                <p className="text-sm text-slate-300 leading-relaxed font-medium">
                                  {itemDetails.desc}
                                </p>
                                <div className="space-y-1 bg-slate-950 p-3 rounded-lg border border-white/5">
                                  <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">効果一覧:</div>
                                  {itemDetails.effects.map((eff, i) => (
                                    <div key={i} className="text-xs text-yellow-400 font-bold">{eff}</div>
                                  ))}
                                </div>
                              </div>
 
                              <button
                                onClick={() => handleBuyItem(selectedShopItem)}
                                disabled={gold < itemDetails.price}
                                className={`w-full py-2.5 mt-4 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
                                  gold >= itemDetails.price
                                    ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-95 shadow-lg"
                                    : "bg-slate-800 text-slate-500 border border-white/5 cursor-not-allowed"
                                }`}
                              >
                                {gold >= itemDetails.price ? "このアイテムを購入する" : "資金が不足しています"}
                              </button>
                            </>
                          );
                        })()}
                      </div>
 
                    </div>
 
                    {/* Footer Return Button */}
                    <div className="flex justify-between items-center border-t border-white/5 pt-4">
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        カバン中身: ☕x{inventory.COFFEE} ⚡x{inventory.ENERGY_DRINK} 🍕x{inventory.PIZZA} 🍌x{inventory.BANANA}
                      </div>
                      <button
                        onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                        className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95"
                      >
                        ◀ 店を出る
                      </button>
                    </div>
 
                  </div>
                </div>
              </div>
            )}

            {/* 2.3. TOWN SCREEN (街マップ/施設選択) */}
            {ranchSubScreen === "TOWN" && (
              <div className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-between items-center p-8 animate-[fadeIn_0.3s_ease-out_forwards]">
                {/* Header title badge */}
                <div className="bg-[#1f1e1d]/90 border-2 border-gray-400 p-1 shadow-2xl pointer-events-auto mt-4 shrink-0">
                  <div className="border border-white/20 px-6 py-1 bg-black/40 text-[#dfb73c] font-mono font-extrabold text-sm tracking-widest text-center">
                    🏙️ 街マップ (TOWN MAP)
                  </div>
                </div>

                {/* Map Interactive Area */}
                <div className="w-full flex-1 relative max-w-4xl min-h-[350px]">
                  
                  {/* ロケーション 1: ショップ (左側) */}
                  <div className="absolute left-[12%] top-[35%] pointer-events-auto">
                    <button
                      onClick={() => { playConfirm(); changeRanchSubScreen("SHOP"); }}
                      className="flex flex-col items-center group cursor-pointer border-0 bg-transparent outline-none focus:outline-none"
                    >
                      {/* Building Icon Container */}
                      <div className="w-28 h-28 bg-[#1f1e1d]/95 border-2 border-[#f0c453] rounded-2xl flex items-center justify-center shadow-2xl relative bg-cover bg-center transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_0_25px_rgba(240,196,83,0.6)] group-hover:border-white">
                        {/* Inner thin border */}
                        <div className="absolute inset-1 border border-white/20 rounded-xl flex flex-col items-center justify-center bg-black/40">
                          <span className="text-3xl font-black text-[#f0c453] tracking-widest">SHOP</span>
                          <span className="text-xs text-gray-300 font-bold mt-1">アイテム売買</span>
                        </div>
                      </div>
                      {/* Name Plate */}
                      <div className="mt-3 bg-[#130d0a] border-2 border-[#f0c453] px-4 py-1 text-xs font-black text-[#f0c453] rounded whitespace-nowrap shadow-2xl group-hover:bg-[#f0c453] group-hover:text-black transition-colors">
                        ショップ (Shop)
                      </div>
                    </button>
                  </div>

                  {/* ロケーション 2: モンスター神殿 (中央下寄りのシンボル) */}
                  <div className="absolute left-1/2 top-[50%] -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
                    <button
                      onClick={() => { playConfirm(); setShrineTab("MENU"); changeRanchSubScreen("SHRINE"); }}
                      className="flex flex-col items-center group cursor-pointer border-0 bg-transparent outline-none focus:outline-none"
                    >
                      {/* Building Icon Container */}
                      <div className="w-28 h-28 bg-[#1f1e1d]/95 border-2 border-[#dfb73c] rounded-2xl flex items-center justify-center shadow-2xl relative bg-cover bg-center transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_0_25px_rgba(223,183,60,0.6)] group-hover:border-white">
                        {/* Inner thin border */}
                        <div className="absolute inset-1 border border-white/20 rounded-xl flex items-center justify-center bg-black/40">
                          <span className="text-6xl animate-[pulse_3s_infinite_ease-in-out]">🏛️</span>
                        </div>
                        {/* Magical glowing ring aura */}
                        <div className="absolute -inset-2 border border-[#dfb73c]/30 rounded-3xl animate-[spin_40s_linear_infinite] pointer-events-none"></div>
                      </div>
                      {/* Name Plate */}
                      <div className="mt-3 bg-[#130d0a] border-2 border-[#dfb73c] px-4 py-1 text-xs font-black text-[#dfb73c] rounded whitespace-nowrap shadow-2xl group-hover:bg-[#dfb73c] group-hover:text-black transition-colors">
                        モンスター神殿 (Summon)
                      </div>
                    </button>
                  </div>

                  {/* ロケーション 3: モンスター工房 (右側) */}
                  <div className="absolute right-[12%] top-[30%] pointer-events-auto">
                    <button
                      disabled
                      className="flex flex-col items-center group opacity-60 cursor-not-allowed border-0 bg-transparent outline-none"
                    >
                      {/* Building Icon Container */}
                      <div className="w-24 h-24 bg-[#1f1e1d]/90 border-2 border-gray-500 rounded-xl flex items-center justify-center shadow-lg relative bg-cover bg-center transition-all bg-black/30">
                        {/* Inner thin border */}
                        <div className="absolute inset-1 border border-white/10 rounded-lg flex items-center justify-center">
                          <span className="text-5xl group-hover:scale-105 transition-transform filter grayscale">⚙️</span>
                        </div>
                      </div>
                      {/* Name Plate */}
                      <div className="mt-2.5 bg-black border border-gray-600 px-3 py-1 text-[10px] font-extrabold text-gray-500 rounded whitespace-nowrap shadow-md">
                        モンスター工房 (準備中)
                      </div>
                    </button>
                  </div>

                </div>

                {/* Bottom spacer to make room for HUD/Back button */}
                <div className="h-16 shrink-0"></div>
              </div>
            )}

            {/* 2.4. STATUS SCREEN (育成中モンスター詳細ステータス - 中央配置・透過・立体感デザイン) */}
            {ranchSubScreen === "STATUS" && monster && !isActionActive && (
              <div className="absolute inset-0 z-10 pointer-events-auto flex flex-col justify-between items-center p-4 md:p-8 animate-[fadeIn_0.3s_ease-out_forwards] select-none font-mono backdrop-saturate-[0.4] backdrop-brightness-[0.85]">
                
                {/* Main Centered Container (No dark background panel, transparent with 3D elements) */}
                <div className="w-full max-w-4xl flex-1 flex flex-col justify-between items-center my-auto space-y-4">
                  
                  {/* Top Header Label */}
                  <div className="flex items-center space-x-3 bg-gradient-to-r from-emerald-800/80 via-green-700/80 to-emerald-800/80 border-2 border-emerald-400/80 px-6 py-1.5 rounded-full shadow-[0_4px_12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur-md">
                    <span className="text-emerald-200 text-lg md:text-xl font-black tracking-widest drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                      📊 モンスターデータ
                    </span>
                  </div>

                  {/* Middle Content Area: Stats + Popularity/Loyalty */}
                  <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-4 flex-1 items-center">
                    
                    {/* Left Column: 6 Main Stats (Connected Green Tiles) */}
                    <div className="md:col-span-8 flex flex-col space-y-0.5 w-full">
                      {[
                        { name: "ライフ", key: "lif", gradient: "from-amber-300 via-yellow-500 to-amber-600" },
                        { name: "ちから", key: "pow", gradient: "from-red-400 via-red-600 to-red-800" },
                        { name: "丈夫さ", key: "def", gradient: "from-blue-400 via-blue-600 to-blue-800" },
                        { name: "命中", key: "acc", gradient: "from-purple-400 via-purple-600 to-purple-800" },
                        { name: "回避", key: "spd", gradient: "from-cyan-300 via-cyan-500 to-teal-700" },
                        { name: "かしこさ", key: "int", gradient: "from-emerald-300 via-emerald-500 to-green-700" },
                      ].map((param) => {
                        const val = monster.stats[param.key as keyof typeof monster.stats];
                        const lv = Math.max(1, Math.floor(val / 50));
                        const percent = ((val % 50) / 50) * 100;
                        return (
                          <div key={param.key} className="flex items-center space-x-2 md:space-x-3 h-9 md:h-10">
                            {/* 立体的な緑色の四角 (縦にピタッとつながるデザイン) */}
                            <div className="w-28 md:w-36 bg-gradient-to-b from-[#388e3c] via-[#2e7d32] to-[#1b5e20] border-t-2 border-l-2 border-[#81c784]/80 border-b-2 border-r-2 border-[#052e16] text-white font-black text-sm md:text-base text-center py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.6)] shrink-0 flex items-center justify-center tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                              {param.name}
                            </div>
                            
                            {/* Lv Tag (文字大きめ & ドロップシャドウ) */}
                            <div className="text-xs md:text-sm font-black text-amber-300 w-14 md:w-16 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                              Lv.<span className="text-white text-sm md:text-lg font-black ml-1">{lv}</span>
                            </div>
                            
                            {/* 立体感のあるステータスバー */}
                            <div className="flex-1 h-5 md:h-6 bg-gray-950/90 border-2 border-gray-600/90 rounded-md overflow-hidden relative shadow-[inset_0_3px_5px_rgba(0,0,0,0.9)]">
                              <div className={`h-full bg-gradient-to-r ${param.gradient} relative shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_0_8px_rgba(255,255,255,0.3)] transition-all duration-500`} style={{ width: `${percent}%` }}>
                                <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-black/30 pointer-events-none" />
                              </div>
                            </div>
                            
                            {/* ステータス実数値 */}
                            <div className="w-14 md:w-20 text-right text-white font-black text-base md:text-xl drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] pr-1">
                              {val}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Column: Popularity, Loyalty, Style, Total (Connected Green Tiles) */}
                    <div className="md:col-span-4 flex flex-col space-y-0.5 w-full">
                      {/* Popularity */}
                      <div className="flex items-center space-x-2 md:space-x-3 h-9 md:h-10">
                        <div className="w-28 md:w-32 bg-gradient-to-b from-[#388e3c] via-[#2e7d32] to-[#1b5e20] border-t-2 border-l-2 border-[#81c784]/80 border-b-2 border-r-2 border-[#052e16] text-white font-black text-sm md:text-base text-center py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.6)] shrink-0 flex items-center justify-center tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          人気
                        </div>
                        <div className="flex-1 h-5 md:h-6 bg-gray-950/90 border-2 border-gray-600/90 rounded-md overflow-hidden relative shadow-[inset_0_3px_5px_rgba(0,0,0,0.9)]">
                          <div className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 relative shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" style={{ width: `${monster.popularity}%` }}>
                            <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-black/30 pointer-events-none" />
                          </div>
                        </div>
                        <span className="w-12 text-right text-white font-black text-base md:text-lg drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">{monster.popularity}</span>
                      </div>

                      {/* Loyalty */}
                      <div className="flex items-center space-x-2 md:space-x-3 h-9 md:h-10">
                        <div className="w-28 md:w-32 bg-gradient-to-b from-[#388e3c] via-[#2e7d32] to-[#1b5e20] border-t-2 border-l-2 border-[#81c784]/80 border-b-2 border-r-2 border-[#052e16] text-white font-black text-sm md:text-base text-center py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.6)] shrink-0 flex items-center justify-center tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          忠誠度
                        </div>
                        <div className="flex-1 h-5 md:h-6 bg-gray-950/90 border-2 border-gray-600/90 rounded-md overflow-hidden relative shadow-[inset_0_3px_5px_rgba(0,0,0,0.9)]">
                          <div className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 relative shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]" style={{ width: `${monster.loyalty}%` }}>
                            <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-transparent to-black/30 pointer-events-none" />
                          </div>
                        </div>
                        <span className="w-12 text-right text-white font-black text-base md:text-lg drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">{monster.loyalty}</span>
                      </div>

                      {/* Style (育成状態) */}
                      <div className="flex items-center space-x-2 md:space-x-3 h-9 md:h-10">
                        <div className="w-28 md:w-32 bg-gradient-to-b from-[#388e3c] via-[#2e7d32] to-[#1b5e20] border-t-2 border-l-2 border-[#81c784]/80 border-b-2 border-r-2 border-[#052e16] text-white font-black text-sm md:text-base text-center py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.6)] shrink-0 flex items-center justify-center tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          育成状態
                        </div>
                        <div className="flex-1 bg-black/60 border-2 border-gray-500/80 px-3 py-0.5 text-amber-300 font-black text-sm md:text-base rounded-md text-center shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          {getTrainingStyle(monster.weight).text}
                        </div>
                      </div>

                      {/* Total Value (合計値) */}
                      <div className="flex items-center space-x-2 md:space-x-3 h-9 md:h-10">
                        <div className="w-28 md:w-32 bg-gradient-to-b from-[#388e3c] via-[#2e7d32] to-[#1b5e20] border-t-2 border-l-2 border-[#81c784]/80 border-b-2 border-r-2 border-[#052e16] text-white font-black text-sm md:text-base text-center py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_4px_rgba(0,0,0,0.6)] shrink-0 flex items-center justify-center tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          合計値
                        </div>
                        <div className="flex-1 bg-black/60 border-2 border-amber-500/80 px-3 py-0.5 text-yellow-400 font-black text-base md:text-xl rounded-md text-center shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                          {monster.stats.lif + monster.stats.pow + monster.stats.def + monster.stats.acc + monster.stats.spd + monster.stats.int}
                        </div>
                      </div>

                    </div>

                  </div>

                  {/* Bottom Main HUD Bar: Centralized NAME, SPECIES, GRADE, AGE, TYPE (添付画像②風デザイン) */}
                  <div className="w-full bg-black/70 border-2 border-gray-400/90 rounded-2xl p-2 md:p-3 shadow-[inset_0_1px_2px_rgba(255,255,255,0.3),0_8px_24px_rgba(0,0,0,0.8)] backdrop-blur-md flex flex-wrap md:flex-nowrap items-center justify-between gap-2 md:gap-3 text-white">
                    
                    {/* TYPE */}
                    <div className="relative flex-[0.7] bg-gradient-to-b from-[#1c244b] to-[#0d122b] border-2 border-gray-400 py-1.5 px-2 flex justify-center items-center shadow-lg min-h-[52px] rounded-xl">
                      <div className="absolute -top-3 left-3 bg-gradient-to-r from-emerald-700 to-green-900 border border-emerald-300 px-2 py-0.5 text-[9px] font-black text-white leading-none rounded shadow-sm">
                        TYPE
                      </div>
                      <div className="grid grid-cols-12 gap-0 w-7 h-7 bg-black/70 border border-gray-500/80 p-0.5 shrink-0 rounded">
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

                    {/* NAME (名前) */}
                    <div className="relative flex-[2] bg-gradient-to-b from-[#1c244b] to-[#0d122b] border-2 border-gray-400 py-2 px-4 flex items-center justify-start shadow-lg min-h-[52px] rounded-xl">
                      <div className="absolute -top-3 left-3 bg-gradient-to-r from-emerald-700 to-green-900 border border-emerald-300 px-2 py-0.5 text-[9px] font-black text-white leading-none rounded shadow-sm">
                        NAME / 名前
                      </div>
                      <span className="text-white font-black text-lg md:text-xl truncate tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {monster.name}
                      </span>
                    </div>

                    {/* SPECIES (種族) */}
                    <div className="relative flex-[2.2] bg-gradient-to-b from-[#1c244b] to-[#0d122b] border-2 border-gray-400 py-2 px-4 flex items-center justify-start shadow-lg min-h-[52px] rounded-xl">
                      <div className="absolute -top-3 left-3 bg-gradient-to-r from-emerald-700 to-green-900 border border-emerald-300 px-2 py-0.5 text-[9px] font-black text-white leading-none rounded shadow-sm">
                        SPECIES / 種族
                      </div>
                      <span className="text-amber-300 font-black text-base md:text-lg truncate tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {monster.species}
                      </span>
                    </div>

                    {/* GRADE */}
                    <div className="relative flex-[0.8] bg-gradient-to-b from-[#1c244b] to-[#0d122b] border-2 border-gray-400 py-1.5 px-3 flex justify-center items-center shadow-lg min-h-[52px] rounded-xl">
                      <div className="absolute -top-3 left-3 bg-gradient-to-r from-emerald-700 to-green-900 border border-emerald-300 px-2 py-0.5 text-[9px] font-black text-white leading-none rounded shadow-sm">
                        GRADE
                      </div>
                      <span className="text-yellow-400 font-black text-lg md:text-xl border border-yellow-400/60 px-3 py-0.5 bg-yellow-950/40 rounded-lg shadow-[inset_0_1px_2px_rgba(255,255,255,0.4)]">
                        {monster.grade}
                      </span>
                    </div>

                    {/* AGE */}
                    <div className="relative flex-[1.8] bg-gradient-to-b from-[#1c244b] to-[#0d122b] border-2 border-gray-400 py-2 px-4 flex items-center justify-end shadow-lg min-h-[52px] rounded-xl">
                      <div className="absolute -top-3 left-3 bg-gradient-to-r from-emerald-700 to-green-900 border border-emerald-300 px-2 py-0.5 text-[9px] font-black text-white leading-none rounded shadow-sm">
                        AGE / 年齢
                      </div>
                      <span className="text-white font-black text-base md:text-lg whitespace-nowrap tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                        {Math.floor(monster.age / 48)}歳 {Math.floor((monster.age % 48) / 4)}ヶ月
                      </span>
                    </div>

                  </div>

                </div>

              </div>
            )}

            {/* 2.5. COLLECTION FLOATING HUD (歴代モンスター名簿) */}
            {ranchSubScreen === "COLLECTION" && (
              <div className="absolute inset-x-24 top-24 bottom-24 bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 shadow-xl flex flex-col space-y-4 z-20 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-2">
                  <h3 className="text-sm font-bold tracking-widest text-[#dfb73c]">👾 歴代モンスター名簿</h3>
                  <div className="text-xs text-gray-400 font-mono">合計: {hallOfFame.length} 体</div>
                </div>

                <div className="flex-1 overflow-y-auto scrollbar-thin space-y-3.5 pr-2">
                  {hallOfFame.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-gray-500 py-12">
                      <span className="text-4xl mb-3 block">📖</span>
                      <p className="text-xs font-bold">まだ引退・殿堂入りしたモンスターが登録されていません。</p>
                      <p className="text-[10px] text-gray-600 mt-1">状態画面からモンスターを引退させてください。</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {hallOfFame.map((hf) => (
                        <div key={hf.id} className="border border-[#52453a]/60 bg-[#130d0a]/60 p-4 rounded-xl flex space-x-4 shadow-sm hover:border-[#dfb73c]/50 transition-colors">
                          <div className="w-20 h-20 bg-[#1d1611] rounded-lg border border-[#52453a]/40 overflow-hidden flex items-center justify-center shrink-0">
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

                          <div className="flex-1 space-y-1.5 text-xs text-gray-300 font-mono">
                            <div className="flex justify-between items-center">
                              <span className="text-white font-extrabold text-sm">{hf.name}</span>
                              <span className="text-[9px] bg-[#3a3028] px-2 py-0.5 rounded text-gray-400 border border-[#52453a]/40">{hf.retiredDate} 登録</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1 text-[10.5px] border-t border-[#52453a]/25 pt-1.5">
                              <div>種族: <span className="text-[#dfb73c] font-bold">{hf.species}</span></div>
                              <div>開発: <span className="text-white">{hf.language}</span></div>
                              <div className="col-span-2 truncate">リポジトリ: <span className="text-gray-400 text-[9.5px]">{hf.repoOwner}/{hf.repoName}</span></div>
                            </div>
                            <div className="text-[10px] text-gray-400 italic">
                              称号: <span className="text-[#8fa87a] font-bold not-italic">{hf.title}</span>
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
                {/* A. SHRINE MENU: 2 buttons horizontally independent */}
                {shrineTab === "MENU" && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none select-none">
                    <div className="grid grid-cols-2 gap-8 max-w-xl w-full pointer-events-auto p-4 animate-[fadeIn_0.2s_ease-out]">
                      {/* Left button: Summon */}
                      <button
                        onClick={() => { playConfirm(); setShrineTab("SUMMON_SELECT"); scanLocalRepos(); }}
                        className="bg-slate-800/85 backdrop-blur-md border border-white/10 p-10 rounded-3xl hover:border-emerald-500/50 text-center cursor-pointer hover:scale-[1.03] active:scale-95 transition-all shadow-2xl flex flex-col items-center justify-center space-y-4 text-white"
                      >
                        <span className="text-6xl leading-none float-anim">💿</span>
                        <span className="font-black text-lg text-emerald-400 tracking-wider">ディスク召喚</span>
                        <span className="text-xs text-slate-300 font-medium">リポジトリから再生</span>
                      </button>

                      {/* Right button: Manage */}
                      <button
                        onClick={() => { playConfirm(); setShrineTab("MANAGE"); setSelectedManageItem(null); }}
                        className="bg-slate-800/85 backdrop-blur-md border border-white/10 p-10 rounded-3xl hover:border-blue-500/50 text-center cursor-pointer hover:scale-[1.03] active:scale-95 transition-all shadow-2xl flex flex-col items-center justify-center space-y-4 text-white"
                      >
                        <span className="text-6xl leading-none float-anim">📦</span>
                        <span className="font-black text-lg text-blue-400 tracking-wider">モンスター管理</span>
                        <span className="text-xs text-slate-300 font-medium">冬眠・逃がす・操作</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* B. SUMMON_SELECT: Modern Tab-based Summon view */}
                {shrineTab === "SUMMON_SELECT" && (
                  <div className="absolute inset-x-12 md:inset-x-24 top-16 bottom-16 bg-[#172033]/95 border border-white/10 rounded-3xl p-6 md:p-8 shadow-2xl flex flex-col space-y-4 z-20 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                    
                    {/* Header */}
                    <div className="flex justify-between items-center border-b border-white/5 pb-4 shrink-0">
                      <div>
                        <h3 className="text-lg md:text-xl font-black text-white drop-shadow">💿 ディスク召喚 (SUMMON MONSTER)</h3>
                        <p className="text-xs text-slate-400 mt-1">円盤石（リポジトリ）のソースコード情報からモンスターを再生します</p>
                      </div>
                      <button
                        onClick={() => { playCancel(); setShrineTab("MENU"); }}
                        className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 rounded-xl font-bold text-sm cursor-pointer shadow-lg active:scale-95 transition-all"
                      >
                        ◀ 戻る
                      </button>
                    </div>

                    {/* Source Selector Tabs */}
                    <div className="flex bg-slate-950/40 p-1 rounded-xl border border-white/5 shrink-0">
                      {[
                        { id: "LOCAL", label: "📁 ローカルプロジェクト", desc: "自動検出" },
                        { id: "GITHUB", label: "🔑 GitHubリポジトリ", desc: "PAT連携" },
                        { id: "DEMO", label: "💿 デモディスク", desc: "カートリッジ" }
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
                          className={`flex-1 py-2 px-3 rounded-lg text-center cursor-pointer transition-all ${
                            summonSourceTab === tab.id
                              ? "bg-emerald-500 text-slate-950 font-black shadow-md"
                              : "text-slate-400 hover:text-slate-200 font-medium"
                          }`}
                        >
                          <div className="text-sm">{tab.label}</div>
                        </button>
                      ))}
                    </div>

                    {/* Tab Contents */}
                    <div className="flex-1 min-h-0 flex flex-col space-y-3">
                      
                      {/* 1. LOCAL REPOS TAB */}
                      {summonSourceTab === "LOCAL" && (
                        <div className="flex-1 flex flex-col min-h-0 space-y-3">
                          {isScanningLocal ? (
                            <div className="flex-1 flex flex-col items-center justify-center space-y-4">
                              <RefreshCw className="w-10 h-10 text-emerald-400 animate-spin" />
                              <div className="text-sm font-bold text-slate-300">PC内の Git プロジェクトを自動検出中...</div>
                              <div className="text-xs text-slate-500">ホームディレクトリ直下などを探索しています</div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col min-h-0 space-y-3">
                              {/* Filter/Search */}
                              <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="プロジェクト名で絞り込む..."
                                className="w-full px-4 py-2.5 bg-slate-950/70 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500 transition-colors"
                              />

                              {/* Path scan list */}
                              <div className="flex-1 bg-slate-950/30 border border-white/5 rounded-2xl overflow-y-auto p-3 space-y-2">
                                {localRepos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                                  <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-2 p-6">
                                    <span className="text-2xl">📁</span>
                                    <span className="text-sm">Git プロジェクトが自動検出されませんでした。</span>
                                    <button 
                                      onClick={scanLocalRepos}
                                      className="mt-2 px-4 py-1.5 bg-slate-800 hover:bg-slate-700 border border-white/5 text-slate-200 text-xs rounded-lg font-bold"
                                    >
                                      再スキャン
                                    </button>
                                  </div>
                                ) : (
                                  localRepos
                                    .filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
                                    .map((rp, idx) => (
                                      <button
                                        key={idx}
                                        onClick={() => summonFromLocalRepoPath(rp.path)}
                                        className="w-full bg-slate-800/40 border border-white/5 hover:border-emerald-500/50 hover:bg-emerald-500/5 p-4 rounded-xl flex items-center justify-between transition-all cursor-pointer text-left active:scale-[0.99]"
                                      >
                                        <div className="truncate pr-3">
                                          <span className="text-base font-bold text-white block truncate">{rp.name}</span>
                                          <span className="text-xs text-slate-400 mt-1 font-mono block truncate">{rp.path}</span>
                                        </div>
                                        <span className="text-xs font-black text-emerald-400 shrink-0 bg-emerald-950/50 px-3 py-1 rounded-full border border-emerald-500/20">
                                          スキャン & 召喚
                                        </span>
                                      </button>
                                    ))
                                )}
                              </div>

                              {/* Manual folder scan fallback */}
                              <div className="bg-slate-900/50 border border-white/5 p-3 rounded-2xl shrink-0 flex items-center space-x-2">
                                <span className="text-xs text-slate-400 shrink-0">パスを手動指定:</span>
                                <input
                                  type="text"
                                  value={localRepoPath}
                                  onChange={(e) => setLocalRepoPath(e.target.value)}
                                  placeholder="/home/sh1ragami/my-project"
                                  className="flex-1 px-3 py-1.5 bg-slate-950 border border-white/10 rounded-xl text-xs text-white outline-none focus:border-emerald-500"
                                />
                                <button
                                  onClick={() => summonFromLocalRepoPath(localRepoPath)}
                                  disabled={!localRepoPath}
                                  className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer disabled:opacity-50"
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
                        <div className="flex-1 flex flex-col min-h-0 space-y-3">
                          {!accessToken ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-6 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4">
                              <div className="text-center space-y-2">
                                <div className="text-base font-bold text-white">GitHub パーソナルアクセストークン (PAT)</div>
                                <div className="text-xs text-slate-400">リモートリポジトリからモンスターを召喚するには PAT を入力してください</div>
                              </div>
                              <div className="w-full max-w-sm flex flex-col space-y-3">
                                <input
                                  type="password"
                                  value={githubPat}
                                  onChange={(e) => setGithubPat(e.target.value)}
                                  placeholder="ghp_..."
                                  className="w-full px-4 py-2 bg-slate-950 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-yellow-500"
                                />
                                <button
                                  onClick={() => fetchGithubReposInShrine(githubPat)}
                                  disabled={isLoadingRepos || !githubPat}
                                  className="w-full py-2.5 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-extrabold text-sm rounded-xl cursor-pointer disabled:opacity-50 transition-colors"
                                >
                                  連携してリポジトリ取得
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-1 flex flex-col min-h-0 space-y-3">
                              {/* Filter/Search */}
                              <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="リポジトリ名で絞り込む..."
                                className="w-full px-4 py-2.5 bg-slate-950/70 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-yellow-500 transition-colors"
                              />

                              <div className="flex-1 bg-slate-950/30 border border-white/5 rounded-2xl overflow-y-auto p-3 space-y-2">
                                {repos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                                  <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                                    該当するリポジトリがありません。
                                  </div>
                                ) : (
                                  repos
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
                                        className="w-full bg-slate-800/40 border border-white/5 hover:border-yellow-500/50 hover:bg-yellow-500/5 p-4 rounded-xl flex items-center justify-between transition-all cursor-pointer text-left active:scale-[0.99]"
                                      >
                                        <div className="truncate pr-3">
                                          <span className="text-base font-bold text-white block truncate">{rp.name}</span>
                                          <span className="text-xs text-slate-400 mt-1 block truncate">@{rp.owner?.login || "unknown"}</span>
                                        </div>
                                        <div className="flex items-center space-x-3 shrink-0">
                                          <span className="text-xs text-yellow-400 font-bold">★ {rp.stargazers_count}</span>
                                          <span className="text-[10px] bg-slate-950 border border-white/5 px-2.5 py-1 rounded-md text-slate-300 font-bold uppercase">
                                            {rp.language || "Plain"}
                                          </span>
                                        </div>
                                      </button>
                                    ))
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
                                  className="text-xs text-red-400 hover:text-red-300 font-bold py-1 px-3 bg-red-950/20 border border-red-900/30 rounded-lg"
                                >
                                  🚪 連携解除
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 3. DEMO TAB */}
                      {summonSourceTab === "DEMO" && (
                        <div className="flex-1 flex flex-col min-h-0 space-y-3">
                          {/* Filter/Search */}
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="デモディスクを検索..."
                            className="w-full px-4 py-2.5 bg-slate-950/70 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-yellow-500 transition-colors"
                          />

                          <div className="flex-1 bg-slate-950/30 border border-white/5 rounded-2xl overflow-y-auto p-3 space-y-2">
                            {repos.filter(r => r.name.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                              <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                                該当するディスクがありません。
                              </div>
                            ) : (
                              repos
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
                                    className="w-full bg-slate-800/40 border border-white/5 hover:border-emerald-500/50 hover:bg-emerald-500/5 p-4 rounded-xl flex items-center justify-between transition-all cursor-pointer text-left active:scale-[0.99]"
                                  >
                                    <div className="truncate pr-3">
                                      <span className="text-base font-bold text-white block truncate">{rp.name}</span>
                                      <span className="text-xs text-slate-400 mt-1 block truncate">@{rp.owner?.login || "unknown"}</span>
                                    </div>
                                    <div className="flex items-center space-x-3 shrink-0">
                                      <span className="text-xs text-emerald-400 font-bold bg-emerald-950/30 border border-emerald-500/20 px-2 py-0.5 rounded-md">DEMO</span>
                                      <span className="text-[10px] bg-slate-950 border border-white/5 px-2.5 py-1 rounded-md text-slate-300 font-bold uppercase">
                                        {rp.language || "Plain"}
                                      </span>
                                    </div>
                                  </button>
                                ))
                            )}
                          </div>
                        </div>
                      )}

                    </div>

                    {repoError && (
                      <div className="p-3 border border-red-900 bg-red-950/40 text-red-300 text-sm rounded-2xl flex items-center space-x-2 shrink-0">
                        <ShieldAlert className="w-5 h-5 shrink-0" />
                        <span>{repoError}</span>
                      </div>
                    )}

                  </div>
                )}

                {/* C. MANAGE: Voxel Slot Selection & Release Management */}
                {shrineTab === "MANAGE" && (
                  <div className="absolute inset-x-24 top-24 bottom-24 bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 shadow-xl flex flex-col space-y-4 z-20 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                    
                    <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-2 shrink-0">
                      <div className="flex items-center space-x-3">
                        <h3 className="text-sm font-bold tracking-widest text-[#dfb73c]">📦 モンスタースロット管理</h3>
                        <span className="text-[10px] text-gray-400 font-mono">召喚済み数: {(monster ? 1 : 0) + hallOfFame.length}</span>
                      </div>
                      <button
                        onClick={() => { playCancel(); setShrineTab("MENU"); setSelectedManageItem(null); }}
                        className="px-3.5 py-1.5 bg-black/60 hover:bg-black/90 text-gray-200 hover:text-white border border-gray-500/80 rounded-xl font-bold text-xs cursor-pointer shadow transition-all active:scale-95 backdrop-blur-md"
                      >
                        ◀ メニューに戻る
                      </button>
                    </div>

                    <div className="flex-1 grid grid-cols-12 gap-5 overflow-hidden">
                      {/* Left: Voxel grid item slots */}
                      <div className="col-span-7 bg-[#130d0a]/60 border border-[#52453a]/30 rounded-xl p-4 overflow-y-auto scrollbar-thin">
                        <div className="text-[9px] text-gray-500 font-bold mb-3 tracking-widest uppercase">召喚中/殿堂入りスロット一覧</div>
                        
                        {(!monster && hallOfFame.length === 0) ? (
                          <div className="h-full flex items-center justify-center text-xs text-gray-500 text-center font-mono py-12">
                            管理可能なモンスターがいません。
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-3">
                            {/* Active Monster Slot */}
                            {monster && (
                              <button
                                onClick={() => {
                                  playSelect();
                                  setSelectedManageItem({
                                    isActive: true,
                                    id: "active",
                                    name: monster.name,
                                    species: monster.species,
                                    language: monster.language,
                                    stats: monster.stats,
                                    pixelGrid: monster.pixelGrid,
                                    primaryColor: monster.primaryColor,
                                    secondaryColor: monster.secondaryColor
                                  });
                                }}
                                className={`aspect-square p-2 border-2 rounded-xl flex flex-col justify-between items-center relative transition-all cursor-pointer ${
                                  selectedManageItem?.isActive
                                    ? "border-[#00e676] bg-[#00e676]/5 shadow-md shadow-[#00e676]/20"
                                    : "border-[#52453a] bg-[#2b241e]/40 hover:border-[#dfb73c]"
                                }`}
                              >
                                <div className="absolute top-1.5 left-1.5 text-[7.5px] bg-[#00e676] text-black px-1 rounded font-bold uppercase tracking-wider shrink-0 leading-none">
                                  育成中
                                </div>
                                <div className="w-10 h-10 transform scale-95 flex items-center justify-center mt-2">
                                  <div className="grid grid-cols-12 gap-0 w-8 h-8">
                                    {monster.pixelGrid.map((row, rIdx) => 
                                      row.map((color, cIdx) => (
                                        <div 
                                          key={`${rIdx}-${cIdx}`} 
                                          className="w-[2.6px] h-[2.6px]" 
                                          style={{ backgroundColor: color === "transparent" ? "transparent" : color }} 
                                        />
                                      ))
                                    )}
                                  </div>
                                </div>
                                <span className="text-[9px] font-mono font-extrabold truncate w-full text-center text-white">{monster.name}</span>
                              </button>
                            )}

                            {/* Retired HOF Monster Slots */}
                            {hallOfFame.map((hf) => (
                              <button
                                key={hf.id}
                                onClick={() => {
                                  playSelect();
                                  setSelectedManageItem({
                                    isActive: false,
                                    id: hf.id,
                                    name: hf.name,
                                    species: hf.species,
                                    language: hf.language,
                                    stats: hf.stats,
                                    pixelGrid: hf.pixelGrid,
                                    primaryColor: hf.primaryColor,
                                    secondaryColor: hf.secondaryColor
                                  });
                                }}
                                className={`aspect-square p-2 border-2 rounded-xl flex flex-col justify-between items-center relative transition-all cursor-pointer ${
                                  selectedManageItem?.id === hf.id
                                    ? "border-[#dfb73c] bg-[#dfb73c]/5 shadow-md shadow-[#dfb73c]/20"
                                    : "border-[#52453a] bg-[#2b241e]/40 hover:border-[#dfb73c]"
                                }`}
                              >
                                <div className="absolute top-1.5 left-1.5 text-[7.5px] bg-[#3a3028] border border-[#52453a]/60 text-gray-400 px-1 rounded font-bold uppercase tracking-wider shrink-0 leading-none">
                                  殿堂入り
                                </div>
                                <div className="w-10 h-10 transform scale-95 flex items-center justify-center mt-2">
                                  <div className="grid grid-cols-12 gap-0 w-8 h-8">
                                    {(hf.pixelGrid || generateMonster({ name: hf.repoName, owner: { login: hf.repoOwner } } as any).pixelGrid).map((row, rIdx) => 
                                      row.map((color, cIdx) => (
                                        <div 
                                          key={`${rIdx}-${cIdx}`} 
                                          className="w-[2.6px] h-[2.6px]" 
                                          style={{ backgroundColor: color === "transparent" ? "transparent" : color }} 
                                        />
                                      ))
                                    )}
                                  </div>
                                </div>
                                <span className="text-[9px] font-mono font-extrabold truncate w-full text-center text-white">{hf.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right: Slot detail & release button */}
                      <div className="col-span-5 border border-[#52453a]/60 rounded-xl bg-[#1d1611]/80 p-4 flex flex-col justify-between h-full">
                        {selectedManageItem ? (
                          <div className="space-y-4 flex-1 flex flex-col justify-between">
                            <div className="space-y-3">
                              <div className="flex justify-between items-start">
                                <div>
                                  <h3 className="text-sm font-extrabold text-white truncate tracking-wider">{selectedManageItem.name}</h3>
                                  <p className="text-[9.5px] text-[#dfb73c] font-bold mt-0.5">{selectedManageItem.species} / {selectedManageItem.language}</p>
                                </div>
                                <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${selectedManageItem.isActive ? "bg-[#00e676] text-black" : "bg-gray-700 text-gray-300"}`}>
                                  {selectedManageItem.isActive ? "ACTIVE" : "RETIRED"}
                                </span>
                              </div>

                              <div className="bg-[#130d0a]/60 p-2.5 rounded-lg text-[9.5px] font-mono text-gray-400 space-y-1">
                                <div className="text-white border-b border-[#52453a]/30 pb-1 mb-1 font-bold">パラメータ記録</div>
                                <div>LIF: {selectedManageItem.stats.lif} / POW: {selectedManageItem.stats.pow}</div>
                                <div>INT: {selectedManageItem.stats.int} / ACC: {selectedManageItem.stats.acc}</div>
                                <div>DEF: {selectedManageItem.stats.def} / SPD: {selectedManageItem.stats.spd}</div>
                              </div>
                            </div>

                            <button
                              onClick={handleReleaseMonster}
                              className="w-full py-3 bg-red-950/40 hover:bg-[#722f2f] border border-red-800 hover:border-red-500 text-red-200 hover:text-white font-extrabold text-xs tracking-wider rounded-lg cursor-pointer transition-colors shadow-md flex items-center justify-center space-x-1"
                            >
                              <span>⛵ リポジトリの海へ逃がす</span>
                            </button>
                          </div>
                        ) : (
                          <div className="h-full flex items-center justify-center text-center text-xs text-gray-500">
                            スロットのモンスターを<br/>選択してください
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
          <div className="w-full max-w-lg bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 flex flex-col items-center justify-between text-center min-h-[400px] shadow-2xl select-none z-20">
            <div className="space-y-4 w-full animate-[fadeIn_0.5s_ease-out_forwards]">
              <h2 className="text-xl font-bold text-[#dfb73c] tracking-wider font-mono">RETIREMENT CEREMONY (引退セレモニー)</h2>
              <div className="w-20 h-20 text-6xl mx-auto my-4 animate-bounce">🏆</div>
              <p className="text-sm font-mono leading-relaxed text-gray-300">
                モンスターは立派に開発をサポートし終え、<br/>
                名誉あるエンジニアとして引退しました。
              </p>

              {hallOfFame.length > 0 && (
                <div className="bg-[#130d0a]/80 p-4 border border-[#52453a]/60 rounded-xl font-mono text-left max-w-sm mx-auto space-y-2 text-xs shadow-inner">
                  <div className="text-[#dfb73c] font-extrabold text-center border-b border-[#52453a]/30 pb-1.5 mb-1.5 uppercase tracking-widest text-[10px]">
                    【HALL OF FAME RECORD】
                  </div>
                  <div>【名前】: <span className="text-white font-bold">{hallOfFame[0].name}</span></div>
                  <div>【称号】: <span className="text-[#8fa87a] font-extrabold">{hallOfFame[0].title}</span></div>
                  <div>【開発期間】: <span className="text-white">{hallOfFame[0].age} 週間コミット</span></div>
                  <div className="text-[10px] text-gray-400 mt-2 text-center italic border-t border-[#52453a]/25 pt-2">
                    お疲れ様でした！君のコミットは歴史に刻まれた！
                  </div>
                </div>
              )}
            </div>

            <div className="w-full space-y-2 mt-6">
              <button
                onClick={() => { playConfirm(); resetGame(); setScreen("TITLE"); }}
                className="w-full py-2.5 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-extrabold font-mono text-xs tracking-wider rounded-lg shadow-md cursor-pointer hover:scale-[1.02] active:scale-95 transition-all"
              >
                タイトルに戻る (新しい育成)
              </button>
            </div>
          </div>
        )}

        {/* --- 7.5. DEAD / SHUTDOWN SCREEN --- */}
        {screen === "DEAD" && (
          <div className="w-full max-w-md bg-[#2b241e]/95 border border-red-900 rounded-2xl p-8 flex flex-col items-center shadow-2xl select-none text-center space-y-6 animate-[fadeIn_0.5s_ease-out_forwards] z-20">
            <h2 className="text-xl font-bold text-red-500 tracking-wider">⚠️ 稼働限界 (SHUTDOWN)</h2>
            <div className="text-6xl drop-shadow-md select-none">💀</div>
            <div className="space-y-2 text-xs text-gray-300 font-mono">
              <p className="text-sm font-bold text-white">システム限界により強制シャットダウンされました</p>
              <p>パートナーは寿命を迎え、リポジトリの海へと還っていきました。</p>
              <p className="text-gray-500 pt-2">彼らのコミットと魂は歴代名簿に永遠に記録されます。</p>
            </div>
            <button
              onClick={() => { playConfirm(); resetGame(); setScreen("TITLE"); }}
              className="w-full py-2.5 bg-red-950/40 hover:bg-red-950/80 border border-red-800 text-red-200 font-bold rounded-lg cursor-pointer transition-colors"
            >
              タイトル画面に戻る
            </button>
          </div>
        )}

        {/* --- 8. HALL OF FAME (HOF) SCREEN --- */}
        {screen === "HOF" && (
          <div className="w-full max-w-2xl bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col h-[520px] shadow-2xl select-none z-20">
            <h2 className="text-lg font-bold text-[#dfb73c] mb-4 text-center tracking-wider font-mono">🏆 HALL OF FAME (殿堂入りモンスター)</h2>

            <div className="flex-1 bg-[#130d0a]/80 border border-[#52453a]/60 rounded-xl p-3 overflow-y-auto space-y-3 scrollbar-thin shadow-inner">
              {hallOfFame.length === 0 ? (
                <div className="h-full flex items-center justify-center text-center text-xs text-gray-500 font-mono">
                  殿堂入りしたモンスターはまだいません。<br/>
                  モンスターを引退まで育てあげましょう！
                </div>
              ) : (
                hallOfFame.map((hf) => (
                  <div key={hf.id} className="p-3 border border-[#52453a]/30 bg-[#2b241e]/40 rounded-lg space-y-2.5 font-mono text-xs hover:border-[#dfb73c]/30 transition-all">
                    <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-1.5">
                      <span className="font-extrabold text-[#e5c158] text-sm">🎖️ {hf.name}</span>
                      <span className="text-[10px] text-gray-400">{hf.retiredDate} 引退</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-300">
                      <div>【称号】: <span className="text-[#8fa87a] font-bold">{hf.title}</span></div>
                      <div>【属性】: <span className="text-white">{hf.species} ({hf.language})</span></div>
                      <div>【源】: <span className="text-white truncate max-w-[150px]">{hf.repoOwner}/{hf.repoName}</span></div>
                      <div>【開発】: <span className="text-white">{hf.age} 週間稼働</span></div>
                    </div>

                    <div className="grid grid-cols-6 gap-1 pt-2 border-t border-[#52453a]/25 text-[10px] text-gray-400 font-bold">
                      <div>LIF: {hf.stats.lif}</div>
                      <div>POW: {hf.stats.pow}</div>
                      <div>INT: {hf.stats.int}</div>
                      <div>ACC: {hf.stats.acc}</div>
                      <div>DEF: {hf.stats.def}</div>
                      <div>SPD: {hf.stats.spd}</div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex justify-between font-mono text-xs items-center">
              <button
                onClick={() => { playCancel(); changeScreen("TITLE"); }}
                className="text-[#a69688] hover:text-white cursor-pointer bg-transparent border-0 font-bold"
              >
                ◀ BACK TO TITLE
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
                  className="text-[#a63d3d] hover:text-[#bd4f4f] cursor-pointer bg-transparent border-0 font-bold underline"
                >
                  記録を全消去
                </button>
              )}
            </div>
          </div>
        )}

        {/* --- 9. HELP / MANUAL SCREEN --- */}
        {screen === "HELP" && (
          <div className="w-full max-w-2xl bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col h-[520px] shadow-2xl select-none z-20">
            <h2 className="text-lg font-bold text-[#dfb73c] mb-4 text-center tracking-wider font-mono">📖 SYSTEM MANUAL (遊び方説明書)</h2>

            <div className="flex-1 overflow-y-auto space-y-4 font-sans text-xs md:text-sm text-gray-300 pr-2 scrollbar-thin leading-relaxed">
              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">1. 召喚の儀式 (SUMMON)</h3>
                <p>
                  ログインをすると、ご自身が所有しているプライベートを含むリポジトリ（円盤石）からモンスターを誕生させることができます。<br/>
                  リポジトリの各種情報（言語、スター数、サイズなど）に基づき、モンスターの基本ステータスや属性、カラー、成長タイプ（早熟・普通・晩成）が決定されます。
                </p>
              </div>

              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">2. 育成サイクル</h3>
                <p>
                  1週間単位で指示を出します。<br/>
                  ・<strong>修行コマンド</strong>: 特定能力を上昇させますが、対立能力が少し低下します。<br/>
                  ・<strong>休養 (Rest)</strong>: サーバーをスリープさせ、疲労を大きく軽減し、ストレスも下げます。<br/>
                  ・<strong>差し入れ / ケア</strong>: コーヒーやピザなどを与えて、疲労やストレス、忠誠度を調整します。
                </p>
              </div>

              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">3. 疲労とストレスの悪影響</h3>
                <p>
                  疲労やストレスが高すぎると、修行のサボりが発生しやすくなり、寿命が急速に削られます。<br/>
                  疲労が100に達するとモンスターが過労で倒れてしまうので、適度な休養とエナジー管理が鍵を握ります。
                </p>
              </div>

              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">4. 引退と殿堂入り</h3>
                <p>
                  モンスターにはそれぞれ限界寿命が存在します。<br/>
                  寿命を迎える前に「引退」を宣言することで、その実績と最終ステータスが「殿堂入りモンスター」として記録され、成果に応じたカッコいいエンジニア称号が授与されます。
                </p>
              </div>
            </div>

            <div className="mt-4">
              <button
                onClick={() => { playCancel(); changeScreen("TITLE"); }}
                className="text-xs text-[#a69688] hover:text-white cursor-pointer bg-transparent border-0 font-mono font-bold"
              >
                ◀ BACK TO TITLE
              </button>
            </div>
          </div>
        )}

      </main>

      {/* System Menu Overlay Modal */}
      {isMenuOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-slate-900/95 border border-white/10 rounded-3xl p-8 relative text-center shadow-2xl select-none text-white">
            <h2 className="text-lg font-black text-white mb-5 border-b border-white/5 pb-4 select-none tracking-wider">⚙️ システム設定メニュー</h2>
            
            <div className="space-y-4 text-sm">
              <button
                onClick={() => { playConfirm(); changeScreen("HELP"); setIsMenuOpen(false); }}
                className="w-full py-3.5 bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 hover:border-blue-500 transition-all cursor-pointer text-left px-5 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold shadow-md"
              >
                <span>📖 遊び方説明書</span>
                <span className="text-yellow-400 font-black">▶</span>
              </button>

              <button
                onClick={() => { playConfirm(); changeScreen("HOF"); setIsMenuOpen(false); }}
                className="w-full py-3.5 bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 hover:border-blue-500 transition-all cursor-pointer text-left px-5 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold shadow-md"
              >
                <span>🏆 殿堂入りモンスター一覧</span>
                <span className="text-yellow-400 font-black">▶</span>
              </button>

              {/* Sound Controls nested inside system menu */}
              <div className="border border-white/5 rounded-2xl p-4 bg-slate-950/60 space-y-4 text-left">
                <div className="text-xs font-black text-amber-300 tracking-wider select-none">🔊 サウンド設定</div>
                <div className="flex justify-between items-center text-slate-200 font-bold text-sm">
                  <span>効果音</span>
                  <button
                    onClick={handleMuteToggle}
                    className="px-4 py-1.5 border border-white/5 bg-slate-800 hover:bg-slate-750 text-xs cursor-pointer text-white font-extrabold rounded-lg transition-colors"
                  >
                    {isMuted ? "OFF" : "ON"}
                  </button>
                </div>
                <div className="flex justify-between items-center text-slate-200 font-bold text-sm">
                  <span>BGM 音楽</span>
                  <button
                    onClick={toggleBgm}
                    className={`px-4 py-1.5 border text-xs cursor-pointer font-bold rounded-lg transition-colors ${
                      isBgmOn ? "bg-amber-400 text-slate-950 border-amber-300 font-extrabold shadow-sm" : "bg-slate-800 text-white border-white/5 hover:bg-slate-750"
                    }`}
                  >
                    {isBgmOn ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            </div>

            {/* Return to Title (Safely saves game without deleting) */}
            {monster && (screen === "RANCH" || screen === "DEAD" || screen === "RETIRED") && (
              <button
                onClick={() => {
                  playConfirm();
                  saveGame(monster);
                  setIsMenuOpen(false);
                  changeScreen("TITLE");
                }}
                className="w-full py-3.5 bg-slate-800/60 hover:bg-slate-700/80 border border-white/5 hover:border-blue-500 transition-all cursor-pointer text-left px-5 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold shadow-md mt-4"
              >
                <span>🏠 タイトル画面に戻る</span>
                <span className="text-yellow-400 font-black">▶</span>
              </button>
            )}

            {/* Logout (GitHub Auth Reset) */}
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
              className="w-full py-3 bg-[#7f1d1d]/60 hover:bg-[#991b1b]/95 border border-red-500/40 transition-all cursor-pointer text-left px-4 flex justify-between items-center text-red-200 hover:text-white rounded-xl font-bold text-xs md:text-sm shadow-md mt-2"
            >
              <span>🚪 ログアウト (GitHub連携解除)</span>
              <span className="text-red-300 font-black">▶</span>
            </button>

            <button
              onClick={() => { playCancel(); setIsMenuOpen(false); }}
              className="mt-5 w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-black font-black text-xs md:text-sm rounded-xl cursor-pointer shadow-lg transition-colors tracking-wider"
            >
              閉じる
            </button>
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
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-md bg-gradient-to-b from-[#1a202c] to-[#0d1117] border-2 border-emerald-500/80 rounded-3xl p-6 md:p-8 shadow-[0_0_50px_rgba(0,0,0,0.9)] relative text-white font-mono text-center flex flex-col items-center">
            
            {/* Title */}
            <span className="text-[10px] font-black text-emerald-400 tracking-widest bg-emerald-950/60 border border-emerald-500/40 px-4 py-1.5 rounded-full uppercase">
              円盤石の解析完了
            </span>
            
            <h3 className="text-xl font-black text-white mt-4 tracking-wide max-w-full truncate px-2">
              {summonConfirmRepo.name.split("/").pop()}
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              言語: <span className="text-emerald-300 font-bold">{summonConfirmRepo.language || "Plain"}</span>
            </p>

            {/* Silhouette Viewport */}
            <div className="my-6 relative w-80 h-80 flex items-center justify-center bg-black/55 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
              {/* Glow effect */}
              <div className="absolute inset-0 bg-emerald-500/5 animate-pulse" />
              <div className="absolute inset-0 flex items-center justify-center text-[120px] opacity-10 pointer-events-none">❓</div>
              <div style={{ filter: "brightness(0)" }} className="w-full h-full relative z-10">
                <MonsterRenderer
                  monster={summonConfirmMonster}
                  animationState="still"
                  size={320}
                />
              </div>
            </div>

            <div className="text-sm font-bold text-slate-200 mb-6 px-4">
              この円盤石からモンスターを誕生させますか？
            </div>

            {/* Actions */}
            <div className="flex space-x-3 w-full">
              <button
                onClick={() => {
                  const repo = summonConfirmRepo;
                  setSummonConfirmRepo(null);
                  setSummonConfirmMonster(null);
                  handleSummon(repo);
                }}
                className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 font-black text-sm rounded-xl cursor-pointer shadow-lg active:scale-95 transition-all"
              >
                誕生させる
              </button>
              <button
                onClick={() => {
                  playCancel();
                  setSummonConfirmRepo(null);
                  setSummonConfirmMonster(null);
                }}
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-black text-xs rounded-xl cursor-pointer transition-all active:scale-95"
              >
                キャンセル
              </button>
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
  );
}
