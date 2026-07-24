import { useState, useEffect, useMemo } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { audio } from "./utils/audio";
import { generateMonster, getMockRepositories } from "./utils/monster";
import type { Monster, MonsterStats } from "./utils/monster";
import { MonsterRenderer } from "./components/MonsterRenderer";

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

type Screen = "TITLE" | "AUTH" | "SUMMON" | "RANCH" | "RETIRED" | "DEAD" | "HOF" | "HELP";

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
  const [isTransitioning, setIsTransitioning] = useState(false);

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

  useEffect(() => {
    if (token || accessToken) {
      setToken((prev) => prev);
    }
    const savedHof = localStorage.getItem("mf_hof");
    if (savedHof) {
      try {
        setHallOfFame(JSON.parse(savedHof));
      } catch (e) {
        console.error("Failed to load Hall of Fame", e);
      }
    }

    // Read 3 Save Slots
    const slots: Record<number, SaveSlotData | null> = { 1: null, 2: null, 3: null };
    
    // Migration for legacy single game
    const legacyGame = localStorage.getItem("mf_active_game");
    if (legacyGame) {
      try {
        const parsed = JSON.parse(legacyGame);
        slots[1] = { slotId: 1, updatedAt: new Date().toLocaleDateString("ja-JP"), ...parsed };
        localStorage.setItem("mf_save_slot_1", JSON.stringify(slots[1]));
        localStorage.removeItem("mf_active_game");
      } catch (e) {}
    }

    [1, 2, 3].forEach((id) => {
      const data = localStorage.getItem(`mf_save_slot_${id}`);
      if (data) {
        try {
          slots[id] = JSON.parse(data);
        } catch (e) {}
      }
    });

    setSaveSlots(slots);

    const activeSlotIdStr = localStorage.getItem("mf_active_slot_id");
    if (activeSlotIdStr) {
      const activeId = parseInt(activeSlotIdStr, 10);
      if (activeId >= 1 && activeId <= 3) {
        setCurrentSlotId(activeId);
      }
    }

    // Check url parameters for GitHub OAuth
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get("code");

    if (code) {
      const exchangeToken = async () => {
        setIsExchangingCode(true);
        changeScreen("AUTH");
        setRepoError("GitHubで認証処理中...");
        
        const storedClientId = import.meta.env.VITE_GITHUB_CLIENT_ID || localStorage.getItem("github_client_id") || "";
        const storedClientSecret = import.meta.env.VITE_GITHUB_CLIENT_SECRET || localStorage.getItem("github_client_secret") || "";

        if (!storedClientId || !storedClientSecret) {
          setRepoError("Client ID または Client Secret が .env ファイルに設定されていません。");
          setIsExchangingCode(false);
          if (!isMuted) audio.playError();
          return;
        }

        try {
          const res = await fetch("/github-oauth/login/oauth/access_token", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json"
            },
            body: JSON.stringify({
              client_id: storedClientId,
              client_secret: storedClientSecret,
              code: code,
              redirect_uri: window.location.origin
            })
          });

          const data = await res.json();
          if (data.access_token) {
            localStorage.setItem("github_access_token", data.access_token);
            setAccessToken(data.access_token);
            setRepoError("");
            window.history.replaceState({}, document.title, window.location.pathname);
            await fetchGithubUserData(data.access_token, true);
          } else {
            setRepoError("アクセストークンの取得に失敗しました。");
            if (!isMuted) audio.playError();
          }
        } catch (err) {
          console.error(err);
          setRepoError("認証サーバーとの接続エラーが発生しました。");
          if (!isMuted) audio.playError();
        } finally {
          setIsExchangingCode(false);
        }
      };

      exchangeToken();
    } else if (accessToken) {
      // Background load GitHub user data on startup WITHOUT forcing navigation to RANCH screen
      fetchGithubUserData(accessToken, false);
    }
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

  const handleDeleteSlot = (slotId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const slot = saveSlots[slotId];
    if (!slot || !slot.monster) return;
    const confirmDelete = window.confirm(`スロット ${slotId}（${slot.monster.name}）のセーブデータを削除しますか？ この操作は取り消せません。`);
    if (!confirmDelete) return;

    playCancel();
    localStorage.removeItem(`mf_save_slot_${slotId}`);
    setSaveSlots((prev) => ({ ...prev, [slotId]: null }));
    if (currentSlotId === slotId && monster) {
      setMonster(null);
    }
  };

  const changeSummonStep = (nextStep: typeof summonStep) => {
    setSummonStep(nextStep);
  };

  const startReconstructSequence = () => {
    playConfirm();
    changeSummonStep("SPAWNING");
    if (!isMuted) {
      audio.playSummon();
      audio.startSummonBgm();
    }

    setTimeout(() => {
      setSummonStep("ANNOUNCE_MONSTER");
      
      setTimeout(() => {
        if (!isMuted) {
          audio.stopSummonBgm();
        }
        changeSummonStep("AFTER_TALK");
      }, 2200);
    }, 5200);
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

  const handleGithubOAuthLogin = () => {
    const cid = import.meta.env.VITE_GITHUB_CLIENT_ID || localStorage.getItem("github_client_id") || "";
    const csec = import.meta.env.VITE_GITHUB_CLIENT_SECRET || localStorage.getItem("github_client_secret") || "";

    if (!cid || !csec) {
      setRepoError("Client ID または Client Secret が .env ファイルに設定されていません。");
      if (!isMuted) audio.playError();
      return;
    }

    playConfirm();

    const scope = "repo,read:user";
    const redirectUri = window.location.origin;
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${cid.trim()}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}`;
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

  const saveGame = (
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
    if (currentMonster === null) {
      localStorage.removeItem(`mf_save_slot_${targetSlot}`);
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
      localStorage.setItem(`mf_save_slot_${targetSlot}`, JSON.stringify(slotData));
      setSaveSlots((prev) => ({ ...prev, [targetSlot]: slotData }));
    }
  };

  const fetchRepoDataForMonster = async (owner: string, repo: string) => {
    if (!owner || !repo) return;
    setIsLoadingRepoData(true);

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
      if (issuesRes.ok) {
        const issuesData = await issuesRes.json();
        const pureIssues = issuesData.filter((item: any) => !item.pull_request);
        setRepoIssues(pureIssues.length > 0 ? pureIssues : generateMockIssues(owner, repo));
      } else {
        setRepoIssues(generateMockIssues(owner, repo));
      }

      // 2. Fetch Commits
      const commitsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits?per_page=30`, { headers });
      if (commitsRes.ok) {
        const commitsData = await commitsRes.json();
        setRepoCommits(commitsData.length > 0 ? commitsData : generateMockCommits(owner, repo));
      } else {
        setRepoCommits(generateMockCommits(owner, repo));
      }

      // 3. Fetch Pull Requests
      const pullsRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/pulls?state=all&per_page=30`, { headers });
      if (pullsRes.ok) {
        const pullsData = await pullsRes.json();
        setRepoPulls(pullsData.length > 0 ? pullsData : generateMockPulls(owner, repo));
      } else {
        setRepoPulls(generateMockPulls(owner, repo));
      }
    } catch (e) {
      console.warn("Failed to fetch repo data from GitHub, falling back to mock data:", e);
      setRepoIssues(generateMockIssues(owner, repo));
      setRepoCommits(generateMockCommits(owner, repo));
      setRepoPulls(generateMockPulls(owner, repo));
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

    if (lowerMsg.includes("fix") || lowerMsg.includes("bug")) {
      const upAcc = 10 + Math.floor(Math.random() * 5);
      const upDef = 6 + Math.floor(Math.random() * 4);
      const downLif = 2 + Math.floor(Math.random() * 2);
      updated.stats.acc = Math.min(updated.maxStats.acc, updated.stats.acc + upAcc);
      updated.stats.def = Math.min(updated.maxStats.def, updated.stats.def + upDef);
      updated.stats.lif = Math.max(0, updated.stats.lif - downLif);
      effText = `命中+${upAcc} / 丈夫さ+${upDef} / ライフ-${downLif}`;
    } else if (lowerMsg.includes("feat") || lowerMsg.includes("add")) {
      const upPow = 12 + Math.floor(Math.random() * 5);
      const upInt = 6 + Math.floor(Math.random() * 4);
      const downDef = 2 + Math.floor(Math.random() * 2);
      updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + upPow);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.def = Math.max(0, updated.stats.def - downDef);
      effText = `ちから+${upPow} / かしこさ+${upInt} / 丈夫さ-${downDef}`;
    } else if (lowerMsg.includes("refactor") || lowerMsg.includes("clean")) {
      const upSpd = 10 + Math.floor(Math.random() * 5);
      const upInt = 6 + Math.floor(Math.random() * 4);
      const downPow = 2 + Math.floor(Math.random() * 2);
      updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + upSpd);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.pow = Math.max(0, updated.stats.pow - downPow);
      effText = `回避+${upSpd} / かしこさ+${upInt} / ちから-${downPow}`;
    } else if (lowerMsg.includes("perf") || lowerMsg.includes("opt")) {
      const upSpd = 12 + Math.floor(Math.random() * 5);
      const upLif = 6 + Math.floor(Math.random() * 4);
      const downInt = 2 + Math.floor(Math.random() * 2);
      updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + upSpd);
      updated.stats.lif = Math.min(updated.maxStats.lif, updated.stats.lif + upLif);
      updated.stats.int = Math.max(0, updated.stats.int - downInt);
      effText = `回避+${upSpd} / ライフ+${upLif} / かしこさ-${downInt}`;
    } else {
      const upInt = 9 + Math.floor(Math.random() * 5);
      const upAcc = 6 + Math.floor(Math.random() * 4);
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
    const msg = `【コミット修練: ${shortSha}】 「${shortMsg}」修練！ (${effText})`;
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
    const upInt = 18 + Math.floor(Math.random() * 8);
    const upPow = 15 + Math.floor(Math.random() * 8);
    const upLif = 12 + Math.floor(Math.random() * 6);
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

            {/* Main 3D Models Row Array (Aligned horizontally, ultra-large models, NO text labels) */}
            <div className="w-full max-w-7xl flex-1 flex flex-wrap items-center justify-center gap-6 md:gap-12 my-auto py-2">
              
              {/* Existing Save Data 3D Models */}
              {[1, 2, 3]
                .filter((id) => saveSlots[id] && saveSlots[id]?.monster)
                .map((slotId) => {
                  const slot = saveSlots[slotId]!;
                  const monster = slot.monster!;
                  return (
                    <div
                      key={slotId}
                      onClick={() => {
                        playSelect();
                        setSelectedSlotDetail(slotId);
                      }}
                      className="group relative flex flex-col items-center justify-center cursor-pointer p-2"
                    >
                      {/* Hover Floating Prompt Banner (Positioned close above model head) */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute top-12 md:top-20 z-30 bg-gradient-to-r from-amber-400 to-yellow-500 text-black px-5 py-1.5 rounded-full font-black text-xs md:text-sm shadow-[0_4px_16px_rgba(0,0,0,0.9)] tracking-wider pointer-events-none whitespace-nowrap">
                        ▶ クリックして詳細表示
                      </div>

                      {/* Back Spotlight Glow Effect (Fitted tightly to model center) */}
                      <div className="absolute inset-16 md:inset-28 m-auto bg-amber-400/20 group-hover:bg-amber-300/40 rounded-full blur-3xl transition-all duration-300 pointer-events-none" />

                      {/* Ultra-Large Still 3D Monster Canvas Container */}
                      <div className="relative z-10 w-[340px] h-[340px] md:w-[540px] md:h-[540px] flex items-center justify-center drop-shadow-[0_16px_32px_rgba(0,0,0,0.9)]">
                        <MonsterRenderer
                          monster={monster}
                          animationState="still"
                          size={600}
                        />
                      </div>

                      {/* Monster Name Plate (Always visible before selection) */}
                      <div className="relative z-20 -mt-12 md:-mt-20 bg-black/80 border-2 border-amber-400/80 px-6 py-2 rounded-2xl shadow-2xl backdrop-blur-md group-hover:border-amber-300 group-hover:bg-black/95 transition-colors text-center">
                        <div className="text-base md:text-xl font-black text-white truncate max-w-[220px] tracking-wider drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                          {monster.name}
                        </div>
                      </div>
                    </div>
                  );
                })}

              {/* ALWAYS PRESENT "+" BUTTON AT THE END OF THE ROW */}
              <div
                onClick={() => {
                  playConfirm();
                  const nextSlot = [1, 2, 3].find((id) => !saveSlots[id] || !saveSlots[id]?.monster) || 3;
                  setSelectedSlotForNewGame(nextSlot);
                }}
                className="group relative flex flex-col items-center justify-center cursor-pointer p-2"
              >
                {/* Hover Floating Prompt Banner */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-300 absolute -top-8 z-30 bg-gradient-to-r from-emerald-400 to-green-500 text-black px-4 py-1 rounded-full font-black text-xs md:text-sm shadow-[0_4px_12px_rgba(0,0,0,0.9)] tracking-wider pointer-events-none whitespace-nowrap">
                  ＋ 新規作成
                </div>

                {/* Back Spotlight Glow Effect */}
                <div className="absolute w-44 h-44 md:w-64 md:h-64 bg-emerald-400/15 group-hover:bg-emerald-300/30 rounded-full blur-2xl transition-all duration-300" />

                {/* Compact & Clean 3D Plus Icon Circle */}
                <div className="relative z-10 w-44 h-44 md:w-60 md:h-60 rounded-full border-4 border-dashed border-emerald-400/70 bg-emerald-950/30 group-hover:border-emerald-300 group-hover:bg-emerald-900/50 transition-all duration-300 flex flex-col items-center justify-center shadow-2xl backdrop-blur-md">
                  <span className="text-5xl md:text-7xl font-black text-emerald-300 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]">
                    ＋
                  </span>
                </div>
              </div>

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

            {/* Modal for selecting login/auth method when creating a new slot */}
            {selectedSlotForNewGame !== null && (
              <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <div className="w-full max-w-lg bg-[#0d0f14] border border-[#333c4d] rounded-3xl p-7 shadow-2xl relative animate-[fadeIn_0.2s_ease-out]">
                  
                  <div className="flex justify-between items-center mb-5 border-b border-[#222834] pb-3">
                    <h3 className="text-xl font-bold text-white">
                      新規ゲームの開始 (SLOT 0{selectedSlotForNewGame})
                    </h3>
                    <button
                      onClick={() => setSelectedSlotForNewGame(null)}
                      className="text-sm text-gray-400 hover:text-white font-bold cursor-pointer"
                    >
                      閉じる
                    </button>
                  </div>

                  <p className="text-sm text-gray-300 mb-6">
                    プレイ方式を選択してください：
                  </p>

                  <div className="space-y-4">
                    {/* Method 1: GitHub OAuth Login */}
                    <div className="border border-[#28303d] rounded-2xl p-5 bg-[#141821] space-y-3">
                      <div>
                        <div className="text-base font-bold text-white">
                          GitHub アカウント連携
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          自身のリポジトリからモンスターを生成できます
                        </div>
                      </div>
                      {isExchangingCode ? (
                        <div className="py-3 text-center text-sm text-[#8fa87a] flex items-center justify-center space-x-2">
                          <RefreshCw className="w-5 h-5 animate-spin" />
                          <span>認証中...</span>
                        </div>
                      ) : (
                        <button
                          onClick={handleGithubOAuthLogin}
                          disabled={isLoadingRepos}
                          className="w-full py-3 mt-1 bg-white hover:bg-gray-100 text-black font-bold text-sm rounded-xl cursor-pointer flex items-center justify-center space-x-2 active:scale-95 transition-all shadow disabled:opacity-50"
                        >
                          <GithubIcon />
                          <span>GitHub でログイン</span>
                        </button>
                      )}
                    </div>

                    {/* Method 2: Play Without Login (Username Search or Offline) */}
                    <div className="border border-[#28303d] rounded-2xl p-5 bg-[#141821] space-y-4">
                      <div>
                        <div className="text-base font-bold text-white">
                          ゲストプレイ
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          ログインせずに公開リポジトリまたはデモデータでプレイします
                        </div>
                      </div>
                      
                      {/* Sub A: Username search */}
                      <div className="space-y-2 pt-2 border-t border-[#222834]">
                        <div className="text-xs text-gray-300">公開ユーザー名で検索:</div>
                        <div className="flex space-x-2">
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="ユーザー名"
                            className="flex-1 px-3 py-2 bg-[#0a0c10] border border-[#2d3647] rounded-xl text-sm text-white outline-none focus:border-[#f0c453]"
                          />
                          <button
                            onClick={() => {
                              setSelectedSlotForNewGame(null);
                              fetchGithubRepos(username, token);
                            }}
                            disabled={isLoadingRepos}
                            className="px-4 py-2 bg-[#f0c453] text-black font-bold text-sm rounded-xl cursor-pointer hover:bg-[#f7d067] active:scale-95 transition-all disabled:opacity-50"
                          >
                            検索
                          </button>
                        </div>
                      </div>

                      {/* Sub B: Offline cartridges */}
                      <div className="pt-2 border-t border-[#222834]">
                        <button
                          onClick={() => {
                            setSelectedSlotForNewGame(null);
                            useOfflineCartridges();
                          }}
                          className="w-full py-2.5 bg-[#222a38] hover:bg-[#2c3647] text-white border border-[#333d52] font-semibold text-sm rounded-xl cursor-pointer transition-all"
                        >
                          デモデータで開始
                        </button>
                      </div>
                    </div>
                  </div>

                  {repoError && (
                    <div className="mt-4 p-3 border border-red-900 bg-red-950/40 text-red-300 text-sm rounded-xl flex items-center space-x-2">
                      <ShieldAlert className="w-5 h-5 shrink-0" />
                      <span>{repoError}</span>
                    </div>
                  )}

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
              <div className="absolute inset-0 bg-black/75 z-[150] flex items-center justify-center p-4">
                <div className="w-full max-w-sm bg-[#2b241e]/95 border border-[#8e3c3c] rounded-2xl p-6 text-center shadow-2xl pointer-events-auto">
                  <div className="text-red-500 text-sm font-mono font-bold mb-3 uppercase tracking-widest">
                    🚨 警告: 育成サボり発生
                  </div>
                  <p className="text-xs md:text-sm text-gray-300 font-mono mb-6 leading-relaxed">
                    <TypewriterText text={`${monster?.name} はサボって遊んでいます！どうしますか？`} speed={35} />
                  </p>
                  <div className="space-y-3">
                    <button
                      onClick={() => handleScoldChoice(true)}
                      className="w-full py-2.5 bg-[#722f2f] hover:bg-[#8e3c3c] border border-[#8e3c3c] text-white rounded-lg text-xs font-bold cursor-pointer shadow-md active:translate-y-0.5 transition-all"
                    >
                      ⚡ 厳しく叱る (Loyalty +12, Stress +10)
                    </button>
                    <button
                      onClick={() => handleScoldChoice(false)}
                      className="w-full py-2.5 bg-[#3d332b] hover:bg-[#4d4036] border border-[#5c4d40] text-white rounded-lg text-xs font-bold cursor-pointer active:translate-y-0.5 transition-all"
                    >
                      🍃 優しく見逃す (Loyalty -8, Stress -5)
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 1. REPOSITORY-INTEGRATED "日程" (TRAIN/WORK) PANEL */}
            {ranchSubScreen === "TRAIN" && monster && !isActionActive && (
              <div className="absolute left-6 md:left-12 top-28 bottom-20 w-80 md:w-96 z-20 pointer-events-auto flex flex-col justify-between bg-black/60 backdrop-blur-md border-2 border-gray-300/80 rounded-2xl p-4 shadow-2xl font-mono text-white border-t-2 border-l-2 border-gray-200/90 border-b-2 border-r-2 border-gray-700/90 animate-[fadeIn_0.3s_ease-out_forwards]">
                  
                  {/* A. WORK MENU (Issue Integration) */}
                  {trainMenu === "WORK" && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {/* Header */}
                      <div className="flex justify-between items-center border-b border-[#52453a] pb-2 mb-3">
                        <div>
                          <h4 className="text-xs font-black text-[#dfb73c] tracking-widest uppercase flex items-center space-x-1">
                            <span>💰 リポジトリお仕事 (Issue)</span>
                          </h4>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {monster.repoOwner}/{monster.repoName}
                          </div>
                        </div>
                        <button
                          onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                          className="px-3.5 py-1 bg-black/60 hover:bg-black/90 text-gray-200 hover:text-white font-black text-xs cursor-pointer rounded-xl border border-gray-500/80 shadow transition-colors"
                        >
                          戻る
                        </button>
                      </div>

                      {/* Mode Tabs */}
                      <div className="flex space-x-1 mb-3 bg-[#120d09] p-1 rounded-lg border border-[#52453a]/40">
                        <button
                          onClick={() => { playSelect(); setWorkTab("SELECT_ISSUE"); }}
                          className={`flex-1 py-1.5 text-[11px] font-extrabold rounded-md transition-all ${
                            workTab === "SELECT_ISSUE"
                              ? "bg-[#dfb73c] text-black shadow-md"
                              : "text-gray-400 hover:text-white"
                          }`}
                        >
                          📋 既存Issue
                        </button>
                        <button
                          onClick={() => { playSelect(); setWorkTab("CREATE_ISSUE"); }}
                          className={`flex-1 py-1.5 text-[11px] font-extrabold rounded-md transition-all ${
                            workTab === "CREATE_ISSUE"
                              ? "bg-[#dfb73c] text-black shadow-md"
                              : "text-gray-400 hover:text-white"
                          }`}
                        >
                          ＋ 新規Issue投稿
                        </button>
                      </div>

                      {/* Tab 1: SELECT EXISTING ISSUE */}
                      {workTab === "SELECT_ISSUE" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 font-mono">
                          {isLoadingRepoData ? (
                            <div className="text-center py-8 text-xs text-[#dfb73c] animate-pulse">
                              リポジトリのIssueを読み込み中...
                            </div>
                          ) : repoIssues.length === 0 ? (
                            <div className="text-center py-8 text-xs text-gray-400">
                              利用可能なIssueがありません。「新規Issue投稿」でお仕事を作成しましょう！
                            </div>
                          ) : (
                            repoIssues.map((issue) => {
                              const isUsed = usedIssueNumbers.includes(issue.number);
                              return (
                                <div
                                  key={issue.number}
                                  className={`p-3 rounded-xl border transition-all text-left flex flex-col justify-between ${
                                    isUsed
                                      ? "bg-[#14100d]/60 border-gray-800/80 opacity-50 select-none"
                                      : "bg-[#251d16]/90 border-[#52453a] hover:border-[#dfb73c] hover:bg-[#33271e]"
                                  }`}
                                >
                                  <div className="flex justify-between items-start mb-1">
                                    <span className="text-[11px] font-bold text-[#dfb73c]">
                                      #{issue.number}
                                    </span>
                                    {isUsed ? (
                                      <span className="text-[9.5px] bg-red-950/80 text-red-400 border border-red-800/60 px-1.5 py-0.5 rounded font-black">
                                        消化済み
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-yellow-400 font-extrabold bg-yellow-950/50 px-1.5 py-0.5 rounded border border-yellow-800/40">
                                        +200~300G
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11.5px] font-extrabold text-white leading-tight mb-2 line-clamp-2">
                                    {issue.title}
                                  </div>
                                  <button
                                    disabled={isUsed}
                                    onClick={() => handleSelectIssueWork(issue)}
                                    className={`w-full py-1.5 rounded-lg text-xs font-black transition-all ${
                                      isUsed
                                        ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                                        : "bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-black hover:scale-[1.02] active:scale-95 cursor-pointer shadow-md"
                                    }`}
                                  >
                                    {isUsed ? "消化済み" : "このお仕事をする"}
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Tab 2: CREATE NEW ISSUE */}
                      {workTab === "CREATE_ISSUE" && (
                        <div className="flex-1 overflow-y-auto pr-1 font-mono flex flex-col justify-between space-y-3">
                          <div className="space-y-3">
                            <div className="text-[11px] text-gray-300">
                              GitHubリポジトリに新しいIssueを作成してお仕事として完了させます！
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-[#dfb73c] font-bold mb-1">
                                Issueタイトル *
                              </label>
                              <input
                                type="text"
                                value={newIssueTitle}
                                onChange={(e) => setNewIssueTitle(e.target.value)}
                                placeholder="例: バグ修正 / 機能の追加要望"
                                className="w-full bg-[#120d09] border border-[#52453a] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:border-[#dfb73c] outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] text-gray-400 font-bold mb-1">
                                詳細・備考 (任意)
                              </label>
                              <textarea
                                value={newIssueBody}
                                onChange={(e) => setNewIssueBody(e.target.value)}
                                placeholder="作業内容やメモを記述してください..."
                                rows={3}
                                className="w-full bg-[#120d09] border border-[#52453a] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-gray-600 focus:border-[#dfb73c] outline-none resize-none"
                              />
                            </div>
                          </div>

                          <button
                            disabled={isSubmittingIssue || !newIssueTitle.trim()}
                            onClick={handleCreateIssueWork}
                            className={`w-full py-2.5 rounded-xl text-xs font-extrabold tracking-wider transition-all shadow-lg ${
                              isSubmittingIssue || !newIssueTitle.trim()
                                ? "bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700"
                                : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white cursor-pointer active:scale-95 shadow-emerald-950/50"
                            }`}
                          >
                            {isSubmittingIssue ? "送信中..." : "🚀 Issueを提出してお仕事開始 (+300G)"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* B. TRAINING SELECT MENU (Commit / PR Integration) */}
                  {trainMenu === "TRAIN_SELECT" && (
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {/* Header */}
                      <div className="flex justify-between items-center border-b border-[#52453a] pb-2 mb-3">
                        <div>
                          <h4 className="text-xs font-black text-[#dfb73c] tracking-widest uppercase flex items-center space-x-1">
                            <span>🏋️ リポジトリ修行 (Commit / PR)</span>
                          </h4>
                          <div className="text-[10px] text-gray-400 font-mono">
                            {monster.repoOwner}/{monster.repoName}
                          </div>
                        </div>
                        <button
                          onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                          className="px-3.5 py-1 bg-black/60 hover:bg-black/90 text-gray-200 hover:text-white font-black text-xs cursor-pointer rounded-xl border border-gray-500/80 shadow transition-colors"
                        >
                          戻る
                        </button>
                      </div>

                      {/* Mode Tabs */}
                      <div className="flex space-x-1 mb-3 bg-[#120d09] p-1 rounded-lg border border-[#52453a]/40">
                        <button
                          onClick={() => { playSelect(); setTrainTab("COMMIT"); }}
                          className={`flex-1 py-1.5 text-[11px] font-extrabold rounded-md transition-all ${
                            trainTab === "COMMIT"
                              ? "bg-[#dfb73c] text-black shadow-md"
                              : "text-gray-400 hover:text-white"
                          }`}
                        >
                          ⚡ コミット修練 (軽・中)
                        </button>
                        <button
                          onClick={() => { playSelect(); setTrainTab("PR"); }}
                          className={`flex-1 py-1.5 text-[11px] font-extrabold rounded-md transition-all ${
                            trainTab === "PR"
                              ? "bg-red-600 text-white shadow-md"
                              : "text-gray-400 hover:text-white"
                          }`}
                        >
                          🔥 PR特訓 (重)
                        </button>
                      </div>

                      {/* Tab 1: COMMIT TRAINING */}
                      {trainTab === "COMMIT" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 font-mono">
                          {isLoadingRepoData ? (
                            <div className="text-center py-8 text-xs text-[#dfb73c] animate-pulse">
                              コミット情報を取得中...
                            </div>
                          ) : repoCommits.length === 0 ? (
                            <div className="text-center py-8 text-xs text-gray-400">
                              コミットデータが見つかりませんでした。
                            </div>
                          ) : (
                            repoCommits.map((cmtItem) => {
                              const isUsed = usedCommitShas.includes(cmtItem.sha);
                              const shortSha = cmtItem.sha ? cmtItem.sha.slice(0, 7) : "sha";
                              const cmtMsg = cmtItem.commit?.message || "Commit";
                              return (
                                <div
                                  key={cmtItem.sha}
                                  className={`p-2.5 rounded-xl border transition-all text-left flex flex-col justify-between ${
                                    isUsed
                                      ? "bg-[#14100d]/60 border-gray-800/80 opacity-50 select-none"
                                      : "bg-[#251d16]/90 border-[#52453a] hover:border-[#dfb73c] hover:bg-[#33271e]"
                                  }`}
                                >
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="text-[10px] font-bold font-mono text-cyan-400 bg-cyan-950/60 border border-cyan-800/40 px-1.5 py-0.5 rounded">
                                      commit: {shortSha}
                                    </span>
                                    {isUsed && (
                                      <span className="text-[9.5px] bg-red-950/80 text-red-400 border border-red-800/60 px-1.5 py-0.5 rounded font-black">
                                        修練済み
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-extrabold text-white leading-tight mb-2 line-clamp-2">
                                    {cmtMsg.split("\n")[0]}
                                  </div>
                                  <button
                                    disabled={isUsed}
                                    onClick={() => handleSelectCommitTrain(cmtItem)}
                                    className={`w-full py-1.5 rounded-lg text-xs font-black transition-all ${
                                      isUsed
                                        ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                                        : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white cursor-pointer active:scale-95 shadow-md"
                                    }`}
                                  >
                                    {isUsed ? "修練済み" : "このコミットで修練する"}
                                  </button>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Tab 2: PULL REQUEST TRAINING */}
                      {trainTab === "PR" && (
                        <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 font-mono">
                          {isLoadingRepoData ? (
                            <div className="text-center py-8 text-xs text-red-400 animate-pulse">
                              Pull Request を取得中...
                            </div>
                          ) : repoPulls.length === 0 ? (
                            <div className="text-center py-8 text-xs text-gray-400">
                              Pull Request データが見つかりませんでした。
                            </div>
                          ) : (
                            repoPulls.map((pullItem) => {
                              const isUsed = usedPullNumbers.includes(pullItem.number);
                              return (
                                <div
                                  key={pullItem.number}
                                  className={`p-3 rounded-xl border transition-all text-left flex flex-col justify-between ${
                                    isUsed
                                      ? "bg-[#14100d]/60 border-gray-800/80 opacity-50 select-none"
                                      : "bg-[#2b1717]/90 border-red-900/60 hover:border-red-500 hover:bg-[#381a1a]"
                                  }`}
                                >
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="text-[11px] font-bold text-red-400">
                                      PR #{pullItem.number}
                                    </span>
                                    {isUsed ? (
                                      <span className="text-[9.5px] bg-red-950/80 text-red-400 border border-red-800/60 px-1.5 py-0.5 rounded font-black">
                                        特訓済み
                                      </span>
                                    ) : (
                                      <span className="text-[9.5px] bg-red-900/40 text-red-200 border border-red-700/50 px-1.5 py-0.5 rounded font-bold">
                                        🔥 重修行
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11.5px] font-extrabold text-white leading-tight mb-2 line-clamp-2">
                                    {pullItem.title}
                                  </div>
                                  <button
                                    disabled={isUsed}
                                    onClick={() => handleSelectPullTrain(pullItem)}
                                    className={`w-full py-1.5 rounded-lg text-xs font-black transition-all ${
                                      isUsed
                                        ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                                        : "bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white cursor-pointer active:scale-95 shadow-md animate-pulse"
                                    }`}
                                  >
                                    {isUsed ? "特訓済み" : "このPRで重修練・特訓する"}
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
              <div className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-center items-center p-8 animate-[fadeIn_0.3s_ease-out_forwards]">
                {/* Main Wooden Shop Panel */}
                <div className="w-[540px] bg-[#2b241e]/95 border-2 border-gray-400 p-1.5 shadow-2xl pointer-events-auto select-none font-mono text-white rounded-2xl">
                  <div className="border border-white/20 p-5 rounded-xl bg-black/55 flex flex-col space-y-4">
                    
                    {/* Header: Shop Keeper Info & Balance */}
                    <div className="flex justify-between items-center border-b border-[#52453a]/60 pb-3">
                      <div className="flex items-center space-x-3 text-left">
                        <div className="w-12 h-12 animate-[bounce_2s_infinite] shrink-0">
                          <img src="/user.png" alt="Shopkeeper" className="w-full h-full object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]" />
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-[#dfb73c] tracking-widest uppercase">ショップ・コルト</h3>
                          <p className="text-xs text-gray-200 mt-0.5 font-bold">育成に役立つ差し入れをどうぞ！</p>
                        </div>
                      </div>
                      
                      <div className="text-right bg-black/40 border border-[#52453a]/40 px-3 py-1 rounded-lg">
                        <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider leading-none">所持金</span>
                        <span className="text-lg font-black text-yellow-400 leading-none block mt-1.5">{gold} G</span>
                      </div>
                    </div>

                    {/* Body: Left List / Right Description (2-Columns Layout) */}
                    <div className="grid grid-cols-5 gap-4.5 min-h-[220px]">
                      
                      {/* Left Column: Items List (Col Span 2) */}
                      <div className="col-span-2 flex flex-col space-y-2 overflow-y-auto pr-1">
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
                              className={`w-full p-3 rounded-lg border text-left transition-all cursor-pointer flex justify-between items-center ${
                                isSelected
                                  ? "bg-[#dfb73c]/15 border-[#dfb73c] text-white shadow-md scale-[1.02]"
                                  : "bg-[#130d0a]/60 border-[#52453a]/40 text-gray-300 hover:border-[#dfb73c]/50 hover:bg-[#130d0a]/80"
                              }`}
                            >
                              <span className="text-[13.5px] font-black">{item.name}</span>
                              <span className="text-xs font-mono font-bold text-yellow-500">{item.price}G</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Right Column: Detailed Description (Col Span 3) */}
                      <div className="col-span-3 bg-[#130d0a]/85 border border-[#52453a]/50 rounded-lg p-3.5 flex flex-col justify-between">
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
                              <div className="text-left space-y-2.5">
                                <div className="flex items-center space-x-2 border-b border-[#52453a]/40 pb-1.5">
                                  <span className="text-2xl">{itemDetails.emoji}</span>
                                  <div className="flex-1">
                                    <h4 className="text-sm font-black text-white">{itemDetails.name}</h4>
                                    <p className="text-[10.5px] text-[#dfb73c] font-mono leading-none mt-0.5 font-bold">価格: {itemDetails.price} G / 所持数: {count}個</p>
                                  </div>
                                </div>
                                <p className="text-[12px] text-gray-200 leading-relaxed font-bold">
                                  {itemDetails.desc}
                                </p>
                                <div className="space-y-1 bg-black/40 p-2.5 rounded border border-[#52453a]/30">
                                  <div className="text-[9.5px] text-gray-500 font-bold uppercase tracking-wider">効果一覧:</div>
                                  {itemDetails.effects.map((eff, i) => (
                                    <div key={i} className="text-[11px] text-[#dfb73c] font-mono font-black">{eff}</div>
                                  ))}
                                </div>
                              </div>

                              <button
                                onClick={() => handleBuyItem(selectedShopItem)}
                                disabled={gold < itemDetails.price}
                                className={`w-full py-2 mt-2.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                                  gold >= itemDetails.price
                                    ? "bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] hover:scale-[1.02] active:scale-95 shadow-md shadow-yellow-950/20"
                                    : "bg-gray-800/40 text-gray-500 border border-gray-700/20 cursor-not-allowed"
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
                    <div className="flex justify-between items-center border-t border-[#52453a]/60 pt-3">
                      <div className="text-[8px] text-gray-500 font-bold uppercase tracking-wider">
                        カバン中身: ☕x{inventory.COFFEE} ⚡x{inventory.ENERGY_DRINK} 🍕x{inventory.PIZZA} 🍌x{inventory.BANANA}
                      </div>
                      <button
                        onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                        className="px-4 py-1.5 bg-[#4c392c]/50 hover:bg-[#dfb73c]/10 border border-[#52453a] hover:border-[#dfb73c] text-white rounded-lg text-xs font-bold transition-all cursor-pointer active:translate-y-0.5"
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
                        onClick={() => { playConfirm(); setShrineTab("SUMMON_SELECT"); }}
                        className="bg-[#2b241e]/95 border border-[#dfb73c]/60 p-8 rounded-2xl hover:border-[#dfb73c] text-center cursor-pointer hover:scale-[1.03] active:scale-95 transition-all shadow-2xl flex flex-col items-center justify-center space-y-4 bg-cover bg-center text-white"
                        style={{ backgroundImage: "url('/button_texture.jpg')" }}
                      >
                        <span className="text-5xl leading-none">💿</span>
                        <span className="font-extrabold text-sm text-[#dfb73c] tracking-widest">ディスク召喚</span>
                        <span className="text-[9px] text-gray-400 font-mono">リポジトリから再生</span>
                      </button>

                      {/* Right button: Manage */}
                      <button
                        onClick={() => { playConfirm(); setShrineTab("MANAGE"); setSelectedManageItem(null); }}
                        className="bg-[#2b241e]/95 border border-[#dfb73c]/60 p-8 rounded-2xl hover:border-[#dfb73c] text-center cursor-pointer hover:scale-[1.03] active:scale-95 transition-all shadow-2xl flex flex-col items-center justify-center space-y-4 bg-cover bg-center text-white"
                        style={{ backgroundImage: "url('/button_texture.jpg')" }}
                      >
                        <span className="text-5xl leading-none">📦</span>
                        <span className="font-extrabold text-sm text-[#dfb73c] tracking-widest">モンスター管理</span>
                        <span className="text-[9px] text-gray-400 font-mono">逃がす・スロット操作</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* B. SUMMON_SELECT: Simplest search & click list view */}
                {shrineTab === "SUMMON_SELECT" && (
                  <div className="absolute inset-x-24 top-24 bottom-24 bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 shadow-xl flex flex-col space-y-3 z-20 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                    <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-2 shrink-0">
                      <h3 className="text-sm font-bold tracking-widest text-[#dfb73c]">💿 リポジトリを選択して再生 (Summon)</h3>
                      <button
                        onClick={() => { playCancel(); setShrineTab("MENU"); }}
                        className="px-3.5 py-1.5 bg-black/60 hover:bg-black/90 text-gray-200 hover:text-white border border-gray-500/80 rounded-xl font-bold text-xs cursor-pointer shadow transition-all active:scale-95 backdrop-blur-md"
                      >
                        ◀ メニューに戻る
                      </button>
                    </div>

                    <div className="flex space-x-2 shrink-0">
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="キーワードでディスクを絞り込む..."
                        className="w-full px-3 py-2 bg-[#130d0a]/90 border border-[#52453a] rounded-lg text-xs text-white focus:outline-none focus:border-[#dfb73c]/50 placeholder-gray-500 font-mono"
                      />
                    </div>

                    {/* Simple compact list. Clicking triggers handleSummon directly. */}
                    <div className="flex-1 bg-[#130d0a]/80 border border-[#52453a]/60 rounded-xl overflow-y-auto p-2.5 scrollbar-thin space-y-1.5">
                      {filteredRepos.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-gray-500 font-mono">
                          該当するディスクが見つかりません。
                        </div>
                      ) : (
                        filteredRepos.map((rp) => (
                          <button
                            key={rp.id}
                            onClick={() => handleSummon(rp)}
                            className="w-full bg-[#2b241e]/30 border border-[#52453a]/30 hover:border-[#dfb73c] hover:bg-[#dfb73c]/5 p-3 rounded-xl flex items-center justify-between transition-all cursor-pointer text-left font-mono active:scale-[0.99]"
                          >
                            <div className="truncate pr-3">
                              <span className="text-xs font-bold text-white truncate block">{rp.name}</span>
                              <span className="text-[9.5px] text-gray-500 mt-0.5">@{rp.owner?.login || "unknown"}</span>
                            </div>
                            <div className="flex items-center space-x-3 shrink-0">
                              <span className="text-[10px] text-[#dfb73c] font-bold">★ {rp.stargazers_count}</span>
                              <span className="text-[9.5px] bg-black/40 px-2 py-0.5 rounded text-gray-400 border border-[#52453a]/25 uppercase font-extrabold">
                                {rp.language || "Plain"}
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[100] flex items-center justify-center p-4 animate-[fadeIn_0.2s_ease-out]">
          <div className="w-full max-w-sm bg-black/60 backdrop-blur-md border-2 border-gray-300/80 rounded-2xl p-6 relative text-center shadow-2xl select-none font-mono text-white border-t-2 border-l-2 border-gray-200/90 border-b-2 border-r-2 border-gray-700/90">
            <h2 className="text-base font-black text-white mb-4 border-b border-gray-600/60 pb-3 select-none tracking-widest">⚙️ システム設定メニュー</h2>
            
            <div className="space-y-3 font-mono text-xs">
              <button
                onClick={() => { playConfirm(); changeScreen("HELP"); setIsMenuOpen(false); }}
                className="w-full py-3 bg-[#37474f]/50 hover:bg-[#1a237e]/90 border border-white/10 hover:border-blue-400 transition-all cursor-pointer text-left px-4 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold text-xs md:text-sm shadow-md"
              >
                <span>📖 遊び方説明書</span>
                <span className="text-yellow-400 font-black">▶</span>
              </button>

              <button
                onClick={() => { playConfirm(); changeScreen("HOF"); setIsMenuOpen(false); }}
                className="w-full py-3 bg-[#37474f]/50 hover:bg-[#1a237e]/90 border border-white/10 hover:border-blue-400 transition-all cursor-pointer text-left px-4 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold text-xs md:text-sm shadow-md"
              >
                <span>🏆 殿堂入りモンスター一覧</span>
                <span className="text-yellow-400 font-black">▶</span>
              </button>

              {/* Sound Controls nested inside system menu */}
              <div className="border border-gray-600/60 rounded-xl p-3.5 bg-black/40 space-y-3 text-left">
                <div className="text-[11px] font-black text-amber-300 tracking-widest select-none">🔊 サウンド設定</div>
                <div className="flex justify-between items-center text-gray-200 font-bold">
                  <span>効果音</span>
                  <button
                    onClick={handleMuteToggle}
                    className="px-3.5 py-1.5 border border-gray-500 bg-[#37474f]/60 hover:bg-[#1a237e] text-xs cursor-pointer text-white font-bold rounded-lg transition-colors"
                  >
                    {isMuted ? "OFF" : "ON"}
                  </button>
                </div>
                <div className="flex justify-between items-center text-gray-200 font-bold">
                  <span>BGM 音楽</span>
                  <button
                    onClick={toggleBgm}
                    className={`px-3.5 py-1.5 border text-xs cursor-pointer font-bold rounded-lg transition-colors ${
                      isBgmOn ? "bg-amber-400 text-black border-amber-300 font-black" : "bg-[#37474f]/60 text-white border-gray-500 hover:bg-[#1a237e]"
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
                className="w-full py-3 bg-[#37474f]/50 hover:bg-[#1a237e]/90 border border-white/10 hover:border-blue-400 transition-all cursor-pointer text-left px-4 flex justify-between items-center text-white hover:text-yellow-300 rounded-xl font-bold text-xs md:text-sm shadow-md mt-3"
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
