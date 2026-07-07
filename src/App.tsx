import { useState, useEffect, useMemo } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { audio } from "./utils/audio";
import { generateMonster, getMockRepositories } from "./utils/monster";
import type { Monster, MonsterStats } from "./utils/monster";
import { MonsterRenderer } from "./components/MonsterRenderer";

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

    const savedGame = localStorage.getItem("mf_active_game");
    if (savedGame) {
      try {
        const game = JSON.parse(savedGame);
        const loadedMonster = game.monster;
        if (loadedMonster) {
          if (loadedMonster.popularity === undefined) {
            loadedMonster.popularity = 30;
          }
        }
        setMonster(loadedMonster);
        setCurrentWeek(game.week);
        setCurrentMonth(game.month);
        let loadedYear = game.year !== undefined ? game.year : 1001;
        if (loadedYear < 1000) {
          loadedYear += 1000;
        }
        setCurrentYear(loadedYear);
        setLogs(game.logs || []);
        setGold(game.gold !== undefined ? game.gold : 2000);
        setInventory(game.inventory || { COFFEE: 1, ENERGY_DRINK: 0, PIZZA: 0, BANANA: 0 });
        changeScreen("RANCH");
        changeRanchSubScreen(null); // stay clean at start
      } catch (e) {
        console.error("Failed to load active game", e);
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
            await fetchGithubUserData(data.access_token);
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
      fetchGithubUserData(accessToken);
    }
  }, []);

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

  const fetchGithubUserData = async (tokenString: string) => {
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
          changeScreen("RANCH");
          changeRanchSubScreen(null);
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
    setLogs((prev) => [`[SYSTEM] モックカートリッジを読み込みました。`, ...prev]);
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


  const getTrainingStyle = (weight: number) => {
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
    currentInventory = inventory
  ) => {
    if (currentMonster === null) {
      localStorage.removeItem("mf_active_game");
    } else {
      localStorage.setItem("mf_active_game", JSON.stringify({
        monster: currentMonster,
        week: w,
        month: m,
        year: y,
        logs: currentLogs,
        gold: currentGold,
        inventory: currentInventory
      }));
    }
  };

  const handleTrain = (type: "STUDY" | "BUILD" | "DEBUG" | "REFACTOR" | "HACKATHON" | "DEPLOY") => {
    if (!monster || isActionActive) return;
    
    const cost = type === "HACKATHON" || type === "DEPLOY" ? 300 : 100;
    if (gold < cost) {
      if (!isMuted) audio.playError();
      setActionMessage("資金(G)が不足していますぞ。");
      setTimeout(() => setActionMessage(""), 1200);
      return;
    }

    setIsActionActive(true);
    setCurrentActionType("TRAIN");
    const newGold = gold - cost;
    setGold(newGold);
    saveGame(monster, currentWeek, currentMonth, currentYear, logs, newGold);

    if (!isMuted) audio.playSelect();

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
        setSlackOffEvent({
          type,
          penalty: type === "HACKATHON" || type === "DEPLOY" ? 15 : 8
        });
      }, 1000);
      return;
    }

    setTrainingState("work");
    if (!isMuted) {
      if (type === "HACKATHON" || type === "DEPLOY") audio.playHardWork();
      else audio.playWork();
    }

    let msg = "";
    const updated = { ...monster };

    if (type === "STUDY") {
      const up = 8 + Math.floor(Math.random() * 6);
      const down = 3 + Math.floor(Math.random() * 3);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + up);
      updated.stats.pow = Math.max(0, updated.stats.pow - down);
      updated.fatigue = Math.min(100, updated.fatigue + 10);
      updated.stress = Math.min(100, updated.stress + 5);
      msg = `【軽修行: 読書】 かしこさ +${up} / ちから -${down}`;
    } else if (type === "BUILD") {
      const up = 8 + Math.floor(Math.random() * 6);
      const down = 3 + Math.floor(Math.random() * 3);
      updated.stats.def = Math.min(updated.maxStats.def, updated.stats.def + up);
      updated.stats.spd = Math.max(0, updated.stats.spd - down);
      updated.fatigue = Math.min(100, updated.fatigue + 12);
      updated.stress = Math.min(100, updated.stress + 6);
      msg = `【軽修行: 岩崩し】 丈夫さ +${up} / 回避 -${down}`;
    } else if (type === "DEBUG") {
      const up = 8 + Math.floor(Math.random() * 6);
      const down = 3 + Math.floor(Math.random() * 3);
      updated.stats.acc = Math.min(updated.maxStats.acc, updated.stats.acc + up);
      updated.stats.lif = Math.max(0, updated.stats.lif - down);
      updated.fatigue = Math.min(100, updated.fatigue + 11);
      updated.stress = Math.min(100, updated.stress + 5);
      msg = `【軽修行: 的当て】 命中 +${up} / ライフ -${down}`;
    } else if (type === "REFACTOR") {
      const up = 8 + Math.floor(Math.random() * 6);
      const down = 3 + Math.floor(Math.random() * 3);
      updated.stats.spd = Math.min(updated.maxStats.spd, updated.stats.spd + up);
      updated.stats.def = Math.max(0, updated.stats.def - down);
      updated.fatigue = Math.min(100, updated.fatigue + 9);
      updated.stress = Math.min(100, updated.stress + 5);
      msg = `【軽修行: 反復横跳び】 回避 +${up} / 丈夫さ -${down}`;
    } else if (type === "HACKATHON") {
      const upInt = 18 + Math.floor(Math.random() * 10);
      const upPow = 10 + Math.floor(Math.random() * 8);
      const down = 8 + Math.floor(Math.random() * 5);
      updated.stats.int = Math.min(updated.maxStats.int, updated.stats.int + upInt);
      updated.stats.pow = Math.min(updated.maxStats.pow, updated.stats.pow + upPow);
      updated.stats.def = Math.max(0, updated.stats.def - down);
      updated.fatigue = Math.min(100, updated.fatigue + 38);
      updated.stress = Math.min(100, updated.stress + 22);
      msg = `🔥【重修行: 遺跡探検】 賢さ+${upInt} / ちから+${upPow} / 丈夫さ-${down}`;
    } else if (type === "DEPLOY") {
      const upLif = 16 + Math.floor(Math.random() * 10);
      const upDef = 12 + Math.floor(Math.random() * 8);
      const down = 7 + Math.floor(Math.random() * 5);
      updated.stats.lif = Math.min(updated.maxStats.lif, updated.stats.lif + upLif);
      updated.stats.def = Math.min(updated.maxStats.def, updated.stats.def + upDef);
      updated.stats.spd = Math.max(0, updated.stats.spd - down);
      updated.fatigue = Math.min(100, updated.fatigue + 35);
      updated.stress = Math.min(100, updated.stress + 20);
      msg = `🌊【重修行: 滝行】 ライフ+${upLif} / 丈夫さ+${upDef} / 回避-${down}`;
    }

    updated.loyalty = Math.min(100, updated.loyalty + 1);
    setActionMessage(msg);
    if (!isMuted) audio.playMonsterJoy();

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog);
      setIsActionActive(false);
      setRanchSubScreen(null); // Return directly to Ranch Top!
    }, 1800);
  };

  const handleWork = (type: "MONITOR" | "DEBUG_HELP" | "OUTSOURCE") => {
    if (!monster || isActionActive) return;
    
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
        setSlackOffEvent({
          type: "STUDY",
          penalty: 6
        });
      }, 1000);
      return;
    }

    setTrainingState("work");
    
    let fatigueUp = 0;
    let stressUp = 0;
    let goldGained = 0;
    let workName = "";
    
    if (type === "MONITOR") {
      fatigueUp = 10;
      stressUp = 5;
      goldGained = 80;
      workName = "畑見張り";
    } else if (type === "DEBUG_HELP") {
      fatigueUp = 18;
      stressUp = 10;
      goldGained = 150;
      workName = "荷物運び";
    } else if (type === "OUTSOURCE") {
      fatigueUp = 32;
      stressUp = 20;
      goldGained = 320;
      workName = "鉱石採掘";
    }

    const updated = { ...monster };
    updated.fatigue = Math.min(100, updated.fatigue + fatigueUp);
    updated.stress = Math.min(100, updated.stress + stressUp);
    updated.loyalty = Math.min(100, updated.loyalty + 1);
    
    const nextGold = gold + goldGained;
    setGold(nextGold);
    
    const msg = `【仕事: ${workName}】 獲得ゴールド+${goldGained}G / 疲労+${fatigueUp} / ストレス+${stressUp}`;
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      setTrainingState("idle");
      setCurrentActionType(null);
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${msg}`;
      progressWeek(updated, calendarLog);
      setIsActionActive(false);
      setRanchSubScreen(null); // Return directly to Ranch Top!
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
      
      {/* Background Image Layer with custom filters for contrast reduction */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-500 z-0"
        style={{ 
          backgroundImage: `url(${
            ranchSubScreen === "TRAIN"
              ? (trainMenu === "WORK" ? "/work.jpg" : "/grow.jpeg")
              : (ranchSubScreen === "TOWN" ? "/map.jpg" : 
                (ranchSubScreen === "SHRINE" ? "/spawn.jpg" : 
                (ranchSubScreen === "SHOP" ? "/shop.jpg" : "/background.jpg")))
          })`,
          filter: (ranchSubScreen === "TOWN" || ranchSubScreen === "SHRINE" || (ranchSubScreen === "TRAIN" && trainMenu === "TRAIN_SELECT") || ranchSubScreen === "SHOP")
            ? "none"
            : "saturate(0.55) brightness(0.68) sepia(0.25) contrast(0.95)"
        }}
      />
      {/* Main Game Screen */}
      <main className="flex-1 flex flex-col items-center justify-center overflow-hidden relative">
        
        {/* --- 1. TITLE SCREEN --- */}
        {screen === "TITLE" && (
          <div className="text-center py-12 px-8 flex flex-col items-center max-w-lg w-full bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 relative shadow-2xl select-none">
            
            <h1 className="text-3xl md:text-4xl font-extrabold text-[#fcf8f2] tracking-wider leading-relaxed mb-6 font-sans mt-4">
              モンスター<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#dfb73c] to-[#f4d068]">リポジトリ</span>
            </h1>

            {/* Glowing 3D Stone Disk */}
            <div className="w-40 h-40 flex items-center justify-center bg-[#1d1611]/80 rounded-full border-2 border-[#52453a] mb-8 overflow-hidden relative shadow-[inset_0_0_20px_rgba(0,0,0,0.8)]">
              <div className="absolute w-28 h-28 bg-[#dfb73c]/5 rounded-full blur-xl animate-pulse"></div>
              <div className="w-24 h-24 rounded-full border-4 border-[#767066]/70 bg-gradient-to-tr from-[#7c7365] via-[#5a544a] to-[#8c8272] flex items-center justify-center select-none shadow-lg animate-[spin_10s_linear_infinite] transform rotate-12">
                <div className="w-16 h-16 rounded-full border border-[#52453a] flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full border-2 border-[#52453a]/60 bg-[#3a3028] flex items-center justify-center">
                    <div className="w-3 h-3 bg-[#dfb73c]/40 rounded-full"></div>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                playConfirm();
                changeScreen("AUTH");
              }}
              className="w-full py-3.5 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-mono font-extrabold text-sm tracking-widest rounded-lg cursor-pointer transform hover:scale-[1.02] active:scale-95 transition-all shadow-md"
            >
              ゲームを開始する
            </button>

            <div className="mt-8 text-[9px] text-gray-500 tracking-wider font-mono">
              ©2026 深層意思 / 白紙
            </div>
          </div>
        )}

        {/* --- 2. AUTHENTICATION / LOGIN SCREEN --- */}
        {screen === "AUTH" && (
          <div className="w-full max-w-md bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 flex flex-col shadow-2xl select-none animate-[fadeIn_0.3s_ease-out_forwards]">
            <h2 className="text-xl font-bold text-[#dfb73c] mb-6 text-center tracking-wider">データベースの接続</h2>

            <div className="space-y-6">
              <div className="border border-[#52453a]/40 rounded-xl p-4 bg-[#1d1611]/30 flex flex-col items-center">
                {isExchangingCode ? (
                  <div className="py-4 text-center text-xs space-y-2 text-[#8fa87a]">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#8fa87a]" />
                    <div>認証処理中...</div>
                  </div>
                ) : (
                  <button
                    onClick={handleGithubOAuthLogin}
                    disabled={isLoadingRepos}
                    className="w-full py-3 text-white font-extrabold text-sm tracking-wider rounded-lg cursor-pointer transform hover:scale-[1.02] active:scale-95 transition-all shadow-md flex items-center justify-center space-x-2.5 bg-cover bg-center border-2 border-[#52453a] hover:border-[#dfb73c]"
                    style={{ backgroundImage: "url('/button_texture.jpg')", backgroundSize: "100% 100%" }}
                  >
                    <GithubIcon />
                    <span>GitHubアカウントでログイン</span>
                  </button>
                )}
              </div>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#52453a]/30"></div>
                <span className="flex-shrink mx-4 text-xs text-gray-500 font-bold tracking-widest">または</span>
                <div className="flex-grow border-t border-[#52453a]/30"></div>
              </div>

              <div className="border border-[#52453a]/40 rounded-xl p-4 bg-[#1d1611]/30 space-y-3">
                <div className="text-xs font-bold text-gray-400">GitHubユーザー名で公開リポジトリを検索</div>
                <div className="space-y-2.5">
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 text-xs">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ユーザー名を入力してください"
                      className="w-full pl-7 pr-3 py-2 bg-[#130d0a]/80 border border-[#52453a] rounded-md text-xs text-white focus:outline-none focus:border-[#dfb73c]/60"
                    />
                  </div>
                  <button
                    onClick={() => fetchGithubRepos(username, token)}
                    disabled={isLoadingRepos}
                    className="w-full py-2 bg-[#3d332b] hover:bg-[#4d4036] border border-[#5c4d40] hover:border-[#dfb73c] rounded-md text-xs font-bold text-[#f7eade] disabled:opacity-50 cursor-pointer active:translate-y-0.5 transition-all"
                  >
                    リポジトリを検索
                  </button>
                </div>
              </div>

              {repoError && (
                <div className="p-3 border border-red-950 bg-red-950/20 text-red-400 text-xs rounded-lg flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{repoError}</span>
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  onClick={useOfflineCartridges}
                  className="w-full py-2.5 bg-[#312922] hover:bg-[#3f352c] border border-[#52453a]/50 rounded-lg text-xs text-[#dfb73c]/85 hover:text-white cursor-pointer active:translate-y-0.5 transition-all"
                >
                  オフラインで開始する (モックデータ)
                </button>

                <button
                  onClick={() => { playCancel(); changeScreen("TITLE"); }}
                  className="w-full py-2 text-center text-xs text-[#a69688] hover:text-white cursor-pointer bg-transparent border-0"
                >
                  ◀ タイトル画面に戻る
                </button>
              </div>

            </div>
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
              <div className={`absolute inset-0 z-0 select-none pointer-events-auto transition-all duration-300 ${
                isActionActive && !thrownItem ? "blur-md opacity-40 scale-95" : ""
              }`}>
                <MonsterRenderer 
                  monster={monster} 
                  animationState={ranchSubScreen === "TRAIN" ? trainingState : ((actionMessage && !selectedItemToThrow && !thrownItem) ? "work" : "idle")} 
                  offsetX={ranchSubScreen === "STATUS" ? 32 : 0}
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
            {monster && ranchSubScreen !== "STATUS" && ranchSubScreen !== "TOWN" && (
              <div className="absolute top-6 left-8 z-20 pointer-events-auto animate-[fadeIn_0.5s_ease-out_forwards]">
                <div className="bg-[#1f1e1d]/90 border-2 border-gray-400 p-3 select-none shadow-2xl font-mono text-white min-w-[200px]">
                  <div className="border border-white/20 p-2 text-center bg-black/40 text-sm md:text-base font-extrabold tracking-widest">
                    {currentYear}年 {currentMonth}月 {currentWeek}週
                  </div>
                </div>
              </div>
            )}

            {/* --- RIGHT RETRO MENU PANEL (MF1 style) --- */}
            {monster && ranchSubScreen === null && !isActionActive && !thrownItem && !selectedItemToThrow && (
              <div className="absolute top-6 right-8 z-30 pointer-events-auto flex flex-col w-44 font-mono select-none shadow-2xl border-2 border-gray-400 bg-[#1f1e1d]/90">
                <div className="border border-white/20 p-1 flex flex-col space-y-1 bg-black/40">
                  
                  {/* MAIN MENU TAB */}
                  {ranchMenuTab === "MAIN" && (
                    <>
                      {[
                        { text: "日程", action: () => { playSelect(); setRanchMenuTab("SCHEDULE"); }, disabled: false },
                        { text: "ショップ", action: () => { playSelect(); changeRanchSubScreen("SHOP"); }, disabled: false },
                        { text: "データ", action: () => { playSelect(); changeRanchSubScreen("STATUS"); }, disabled: false },
                        { text: "セーブ", action: () => { playConfirm(); saveGame(monster); setActionMessage("データをセーブしました。"); setTimeout(() => setActionMessage(""), 1500); }, disabled: false },
                        { text: "設定", action: () => { playConfirm(); setIsMenuOpen(true); }, disabled: false },
                        { text: "街へ行く", action: () => { playSelect(); changeRanchSubScreen("TOWN"); }, disabled: false },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={item.action}
                          disabled={item.disabled}
                          className={`w-full text-center py-2 font-extrabold text-sm tracking-widest transition-colors ${
                            item.disabled 
                              ? "text-gray-500 bg-black/40 cursor-not-allowed" 
                              : "text-white hover:bg-[#1a237e] bg-black/30 hover:text-white cursor-pointer"
                          }`}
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
                        { text: "公式大会", action: () => {}, disabled: true },
                        { text: "休養する", action: () => { handleRest(); } },
                        { text: "戻る", action: () => { playCancel(); setRanchMenuTab("MAIN"); } },
                      ].map((item, idx) => (
                        <button
                          key={idx}
                          onClick={item.action}
                          disabled={item.disabled}
                          className={`w-full text-center py-2 font-extrabold text-sm tracking-widest transition-colors ${
                            item.disabled 
                              ? "text-gray-500 bg-black/40 cursor-not-allowed" 
                              : item.text === "戻る"
                                ? "text-red-400 hover:bg-red-950/20 bg-black/30 cursor-pointer animate-[pulse_3s_infinite]"
                                : "text-white hover:bg-[#1a237e] bg-black/30 hover:text-white cursor-pointer"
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

            {/* --- FLOATING RETURN BUTTON (Visible during active sub-screens, no sidebar pillar) --- */}
            {ranchSubScreen !== null && (
              <div className="absolute right-8 bottom-6 z-30 pointer-events-auto animate-[fadeIn_0.3s_ease-out_forwards]">
                <button
                  onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                  disabled={isActionActive}
                  className={`w-16 h-16 flex flex-col items-center justify-center rounded-2xl border border-[#52453a] hover:border-[#dfb73c] shadow-2xl text-white hover:text-red-100 cursor-pointer bg-cover bg-center font-extrabold text-[11px] transition-all active:scale-90 ${
                    isActionActive ? "opacity-35 cursor-not-allowed border-gray-800" : "hover:shadow-[0_0_15px_rgba(223,183,60,0.4)]"
                  }`}
                  style={!isActionActive ? { backgroundImage: "url('/button_texture.jpg')", backgroundSize: "100% 100%" } : {}}
                  title="戻る"
                >
                  <span className="text-xl leading-none font-black text-red-400 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">◀</span>
                  <span className="text-[10px] mt-0.5 text-white font-extrabold tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">戻る</span>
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

              {/* Bottom Vitals Overlay Box (Visible on Ranch top and unified simplified Train screen) */}
              {/* Bottom Vitals Overlay Box (Retro style) */}
              {monster && (ranchSubScreen === null || ranchSubScreen === "TRAIN" || ranchSubScreen === "ITEM") && !isActionActive && (
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-lg bg-[#182042]/90 border-2 border-gray-400 p-1 text-white font-mono flex items-center justify-between shadow-2xl pointer-events-auto select-none">
                  {/* Inner Border */}
                  <div className="border border-white/20 w-full flex items-center justify-between py-1 bg-black/20">
                    
                    {/* STYLE */}
                    <div className="relative flex-[1.2] py-2 px-3 border-r border-gray-500/50 text-center">
                      <div className="absolute -top-3.5 left-4 bg-black border border-gray-400 px-2 py-0.5 text-[8px] font-bold text-white tracking-wider leading-none">
                        STYLE
                      </div>
                      <span className={`${getTrainingStyle(monster.weight).color} font-extrabold text-sm md:text-base`}>
                        {getTrainingStyle(monster.weight).text}
                      </span>
                    </div>

                    {/* LOYALTY */}
                    <div className="relative flex-[1] py-2 px-3 border-r border-gray-500/50 text-center">
                      <div className="absolute -top-3.5 left-4 bg-black border border-gray-400 px-2 py-0.5 text-[8px] font-bold text-white tracking-wider leading-none">
                        LOYALTY
                      </div>
                      <span className="text-white font-extrabold text-sm md:text-base">
                        {monster.loyalty}
                      </span>
                    </div>

                    {/* MONEY */}
                    <div className="relative flex-[1.8] py-2 px-3 text-right pr-6">
                      <div className="absolute -top-3.5 left-4 bg-black border border-gray-400 px-2 py-0.5 text-[8px] font-bold text-white tracking-wider leading-none">
                        MONEY
                      </div>
                      <span className="text-white font-extrabold text-sm md:text-base tracking-wide">
                        {gold} <span className="text-[10px] text-gray-300">G</span>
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

            {/* 1. SIMPLIFIED "日程" (TRAIN) PANEL: Left Side Training Commands */}
            {ranchSubScreen === "TRAIN" && monster && !isActionActive && (
              <div className="absolute left-8 top-32 bottom-24 w-52 z-10 pointer-events-auto flex flex-col justify-between bg-[#2b241e]/90 border border-[#52453a] rounded-xl p-4 shadow-2xl animate-[fadeIn_0.3s_ease-out_forwards]">
                  
                  {/* B. WORK MENU */}
                  {trainMenu === "WORK" && (
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-1.5 mb-3.5">
                          <h4 className="text-xs font-black text-[#dfb73c] tracking-widest uppercase flex items-center space-x-1">
                            <span>💰 お仕事選択</span>
                          </h4>
                          <button
                            onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                            className="text-xs text-[#dfb73c] hover:underline cursor-pointer bg-transparent border-0 font-bold"
                          >
                            戻る
                          </button>
                        </div>
                        
                        <div className="space-y-3">
                          {[
                            { id: "MONITOR", name: "🖥️ 畑見張り", desc: "疲労+10 / ストレス+5", reward: "+80G", type: "MONITOR" },
                            { id: "DEBUG_HELP", name: "📦 荷物運び", desc: "疲労+18 / ストレス+10", reward: "+150G", type: "DEBUG_HELP" },
                            { id: "OUTSOURCE", name: "⛏️ 鉱石採掘", desc: "疲労+32 / ストレス+20", reward: "+320G", type: "OUTSOURCE" },
                          ].map((work) => (
                            <button
                              key={work.id}
                              onClick={() => handleWork(work.type as any)}
                              className="w-full p-2.5 bg-[#130d0a]/50 border border-[#52453a]/60 hover:border-[#dfb73c] hover:bg-[#dfb73c]/5 rounded-lg text-white font-mono text-left transition-all cursor-pointer active:translate-y-0.5 flex flex-col"
                            >
                              <div className="flex justify-between items-center w-full">
                                <span className="font-extrabold text-[12.5px]">{work.name}</span>
                                <span className="text-[12.5px] text-yellow-400 font-black">{work.reward}</span>
                              </div>
                              <span className="text-[10px] text-gray-400 mt-1 font-bold">{work.desc}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* C. TRAINING SELECT MENU */}
                  {trainMenu === "TRAIN_SELECT" && (
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex justify-between items-center border-b border-[#52453a]/40 pb-1.5 mb-3.5">
                          <h4 className="text-xs font-black text-[#dfb73c] tracking-widest uppercase flex items-center space-x-1">
                            <span>🏋️ 修行選択</span>
                          </h4>
                          <button
                            onClick={() => { playCancel(); changeRanchSubScreen(null); }}
                            className="text-xs text-[#dfb73c] hover:underline cursor-pointer bg-transparent border-0 font-bold"
                          >
                            戻る
                          </button>
                        </div>

                        <div className="space-y-3">
                          <div className="text-[10px] text-gray-400 font-black uppercase font-mono tracking-widest">軽修行</div>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              { id: "STUDY", name: "読書", effects: "賢さ+ / ちから-", type: "STUDY" },
                              { id: "BUILD", name: "岩崩し", effects: "丈夫さ+ / 回避-", type: "BUILD" },
                              { id: "DEBUG", name: "的当て", effects: "命中+ / ライフ-", type: "DEBUG" },
                              { id: "REFACTOR", name: "反復横跳び", effects: "回避+ / 丈夫さ-", type: "REFACTOR" }
                            ].map((cmd) => (
                              <button
                                key={cmd.id}
                                onClick={() => handleTrain(cmd.type as any)}
                                className="py-3 bg-[#130d0a]/50 border border-[#52453a]/60 hover:border-[#dfb73c] hover:bg-[#dfb73c]/5 rounded-lg text-white font-mono text-center flex flex-col justify-center items-center transition-all cursor-pointer active:translate-y-0.5"
                              >
                                <span className="font-extrabold text-[12.5px]">{cmd.name}</span>
                              </button>
                            ))}
                          </div>

                          <div className="text-[10px] text-gray-400 font-black uppercase font-mono tracking-widest pt-2">重修行</div>
                          <div className="space-y-2">
                            {[
                              { id: "HACKATHON", name: "🔥 遺跡探検 (300G)", type: "HACKATHON" },
                              { id: "DEPLOY", name: "🌊 滝行 (300G)", type: "DEPLOY" }
                            ].map((cmd) => (
                              <button
                                key={cmd.id}
                                onClick={() => handleTrain(cmd.type as any)}
                                className="w-full py-2.5 bg-red-950/30 hover:bg-red-900/40 border border-red-800/60 hover:border-red-500 rounded-lg text-[#f6ece2] font-mono text-[12px] font-black text-center transition-all cursor-pointer active:translate-y-0.5 animate-pulse"
                              >
                                {cmd.name}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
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
                  
                  {/* ロケーション 1: モンスター市場 (左側) */}
                  <div className="absolute left-[12%] top-[35%] pointer-events-auto">
                    <button
                      disabled
                      className="flex flex-col items-center group opacity-60 cursor-not-allowed border-0 bg-transparent outline-none"
                    >
                      {/* Building Icon Container */}
                      <div className="w-24 h-24 bg-[#1f1e1d]/90 border-2 border-gray-500 rounded-xl flex items-center justify-center shadow-lg relative bg-cover bg-center transition-all bg-black/30">
                        {/* Inner thin border */}
                        <div className="absolute inset-1 border border-white/10 rounded-lg flex items-center justify-center">
                          <span className="text-5xl group-hover:scale-105 transition-transform filter grayscale">🏬</span>
                        </div>
                      </div>
                      {/* Name Plate */}
                      <div className="mt-2.5 bg-black border border-gray-600 px-3 py-1 text-[10px] font-extrabold text-gray-500 rounded whitespace-nowrap shadow-md">
                        モンスター市場 (準備中)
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

            {/* 2.4. STATUS SCREEN (育成中モンスター詳細ステータス - モンスターファーム1風) */}
            {ranchSubScreen === "STATUS" && monster && !isActionActive && (
              <div className="absolute left-8 top-20 bottom-24 w-[60%] z-10 pointer-events-auto flex flex-col justify-between animate-[fadeIn_0.3s_ease-out_forwards] select-none font-mono">
                {/* Outer border & Dark body */}
                <div className="bg-[#1f1e1d]/95 border-2 border-gray-400 p-1 shadow-2xl flex-1 flex flex-col justify-between">
                  {/* Inner Border */}
                  <div className="border border-white/20 p-4 bg-black/40 flex-1 flex flex-col justify-between">
                    
                    {/* Top Section: Stats & Total */}
                    <div className="flex justify-between items-start">
                      
                      {/* Left: Main Stats List */}
                      <div className="space-y-2 flex-1 max-w-sm">
                        {[
                          { name: "ライフ", key: "lif", color: "bg-[#e9c43b]" },
                          { name: "ちから", key: "pow", color: "bg-[#d63b2a]" },
                          { name: "丈夫さ", key: "def", color: "bg-[#3b6fe9]" },
                          { name: "命中", key: "acc", color: "bg-[#b13be9]" },
                          { name: "回避", key: "spd", color: "bg-[#3be9e9]" },
                          { name: "かしこさ", key: "int", color: "bg-[#3be96f]" },
                        ].map((param) => {
                          const val = monster.stats[param.key as keyof typeof monster.stats];
                          const lv = Math.max(1, Math.floor(val / 50));
                          const percent = ((val % 50) / 50) * 100;
                          return (
                            <div key={param.key} className="flex items-center space-x-3 h-7">
                              {/* Green Button style label */}
                              <div className="w-20 bg-[#2e693b] border border-white/30 text-white font-extrabold text-[11px] text-center py-0.5 rounded shadow-sm shrink-0">
                                {param.name}
                              </div>
                              {/* Lv tag */}
                              <div className="text-[11px] font-bold text-gray-300 w-12 shrink-0">
                                Lv. <span className="text-white text-xs font-extrabold">{lv}</span>
                              </div>
                              {/* Progress bar wrapper */}
                              <div className="w-28 h-2.5 bg-gray-900 border border-gray-700 rounded-sm overflow-hidden relative shrink-0">
                                <div className={`h-full ${param.color}`} style={{ width: `${percent}%` }}></div>
                              </div>
                              {/* Value */}
                              <div className="flex-1 text-right text-white font-extrabold text-sm md:text-base pr-4">
                                {val}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Right: Total Value Box */}
                      <div className="ml-4 shrink-0">
                        <div className="flex items-center space-x-2 bg-black/30 border border-gray-500/40 p-2 rounded">
                          <div className="bg-[#2e693b] border border-white/30 text-white font-extrabold text-[11px] px-2 py-0.5 rounded shadow-sm">
                            合計値
                          </div>
                          <span className="text-white font-black text-sm md:text-base tracking-wider pr-1">
                            {monster.stats.lif + monster.stats.pow + monster.stats.def + monster.stats.acc + monster.stats.spd + monster.stats.int}
                          </span>
                        </div>
                      </div>

                    </div>

                    {/* Middle Section: Popularity, Loyalty, Style */}
                    <div className="mt-4 pt-4 border-t border-white/10 space-y-2.5">
                      {/* Popularity */}
                      <div className="flex items-center space-x-3">
                        <div className="w-20 bg-[#2e693b] border border-white/30 text-white font-extrabold text-[11px] text-center py-0.5 rounded shadow-sm shrink-0">
                          人気
                        </div>
                        <div className="w-48 h-3 bg-gray-900 border border-gray-700 rounded-sm overflow-hidden relative shrink-0">
                          <div className="h-full bg-gradient-to-r from-orange-600 to-amber-500" style={{ width: `${monster.popularity}%` }}></div>
                        </div>
                        <span className="text-white font-extrabold text-xs pl-2">{monster.popularity}</span>
                      </div>

                      {/* Loyalty */}
                      <div className="flex items-center space-x-3">
                        <div className="w-20 bg-[#2e693b] border border-white/30 text-white font-extrabold text-[11px] text-center py-0.5 rounded shadow-sm shrink-0">
                          忠誠度
                        </div>
                        <div className="w-48 h-3 bg-gray-900 border border-gray-700 rounded-sm overflow-hidden relative shrink-0">
                          <div className="h-full bg-gradient-to-r from-orange-600 to-amber-500" style={{ width: `${monster.loyalty}%` }}></div>
                        </div>
                        <span className="text-white font-extrabold text-xs pl-2">{monster.loyalty}</span>
                      </div>

                      {/* Style (育成状態) */}
                      <div className="flex items-center space-x-3">
                        <div className="w-20 bg-[#2e693b] border border-white/30 text-white font-extrabold text-[11px] text-center py-0.5 rounded shadow-sm shrink-0">
                          育成状態
                        </div>
                        <div className="bg-black/50 border border-gray-600 px-4 py-0.5 text-white font-extrabold text-xs rounded min-w-[100px] text-center">
                          {getTrainingStyle(monster.weight).text}
                        </div>
                      </div>
                    </div>

                    {/* Bottom HUD Bar: TYPE, GRADE, NAME, AGE */}
                    <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between space-x-2 w-full text-white">
                      
                      {/* TYPE */}
                      <div className="relative flex-[0.8] bg-[#141b3a] border border-gray-500 py-1.5 px-2 flex justify-center items-center shadow-md min-h-[44px]">
                        <div className="absolute -top-2.5 left-2 bg-black border border-gray-500 px-1 py-0.5 text-[7px] font-bold text-white leading-none scale-90">
                          TYPE
                        </div>
                        <div className="grid grid-cols-12 gap-0 w-6 h-6 bg-black/40 border border-gray-500/50 p-0.5 shrink-0">
                          {monster.pixelGrid.map((row, rIdx) => 
                            row.map((color, cIdx) => (
                              <div 
                                key={`${rIdx}-${cIdx}`} 
                                className="w-[1.5px] h-[1.5px]" 
                                style={{ backgroundColor: color === "transparent" ? "transparent" : color }} 
                              />
                            ))
                          )}
                        </div>
                      </div>

                      {/* GRADE */}
                      <div className="relative flex-[0.8] bg-[#141b3a] border border-gray-500 py-1.5 px-2 flex justify-center items-center shadow-md min-h-[44px]">
                        <div className="absolute -top-2.5 left-2 bg-black border border-gray-500 px-1 py-0.5 text-[7px] font-bold text-white leading-none scale-90">
                          GRADE
                        </div>
                        <span className="text-yellow-400 font-black text-sm border border-yellow-500/50 px-2 py-0.5 bg-yellow-950/20 rounded">
                          {monster.grade}
                        </span>
                      </div>

                      {/* NAME */}
                      <div className="relative flex-[2.2] bg-[#141b3a] border border-gray-500 py-2.5 px-4 flex items-center justify-start shadow-md min-h-[44px]">
                        <div className="absolute -top-2.5 left-4 bg-black border border-gray-500 px-1 py-0.5 text-[7px] font-bold text-white leading-none scale-90">
                          NAME
                        </div>
                        <span className="text-white font-extrabold text-sm truncate">
                          {monster.name}
                        </span>
                      </div>

                      {/* AGE */}
                      <div className="relative flex-[2.2] bg-[#141b3a] border border-gray-500 py-2.5 px-4 flex items-center justify-end shadow-md min-h-[44px]">
                        <div className="absolute -top-2.5 left-4 bg-black border border-gray-500 px-1 py-0.5 text-[7px] font-bold text-white leading-none scale-90">
                          AGE
                        </div>
                        <span className="text-white font-extrabold text-sm whitespace-nowrap">
                          {Math.floor(monster.age / 48)}歳 {Math.floor((monster.age % 48) / 4)}ヶ月
                        </span>
                      </div>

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
                        className="text-[11px] text-gray-400 hover:text-white underline cursor-pointer bg-transparent border-0 font-bold"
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
                        className="text-[11px] text-gray-400 hover:text-white underline cursor-pointer bg-transparent border-0 font-bold"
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
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 relative text-center shadow-2xl select-none">
            <h2 className="text-sm font-bold text-[#dfb73c] mb-4 border-b border-[#52453a]/40 pb-3 select-none uppercase">システム設定メニュー</h2>
            
            <div className="space-y-3 font-mono text-xs">
              <button
                onClick={() => { playConfirm(); changeScreen("HELP"); setIsMenuOpen(false); }}
                className="w-full py-2.5 bg-[#130d0a]/60 hover:bg-[#3d332b]/60 border border-[#52453a]/60 hover:border-[#dfb73c] transition-all cursor-pointer text-left px-3 flex justify-between items-center text-gray-200 hover:text-white rounded-lg font-bold whitespace-nowrap text-xs md:text-sm"
              >
                <span>📖 遊び方説明書</span>
                <span className="text-[#dfb73c]">▶</span>
              </button>

              <button
                onClick={() => { playConfirm(); changeScreen("HOF"); setIsMenuOpen(false); }}
                className="w-full py-2.5 bg-[#130d0a]/60 hover:bg-[#3d332b]/60 border border-[#52453a]/60 hover:border-[#dfb73c] transition-all cursor-pointer text-left px-3 flex justify-between items-center text-gray-200 hover:text-white rounded-lg font-bold whitespace-nowrap text-xs md:text-sm"
              >
                <span>🏆 殿堂入りモンスター一覧</span>
                <span className="text-[#dfb73c]">▶</span>
              </button>

              {/* Sound Controls nested inside system menu */}
              <div className="border border-[#52453a]/50 rounded-xl p-3 bg-black/30 space-y-3 text-left">
                <div className="text-[11px] font-bold text-[#dfb73c] tracking-widest select-none uppercase">サウンド設定</div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>効果音</span>
                  <button
                    onClick={handleMuteToggle}
                    className="px-3 py-1.5 border border-[#52453a]/40 bg-[#1d1611] hover:bg-[#3d332b] text-[10px] cursor-pointer text-white font-bold rounded"
                  >
                    {isMuted ? "OFF" : "ON"}
                  </button>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>BGM 音楽</span>
                  <button
                    onClick={toggleBgm}
                    className={`px-3 py-1.5 border text-[10px] cursor-pointer font-bold rounded ${
                      isBgmOn ? "bg-[#dfb73c] text-[#1d1611] border-transparent" : "bg-[#1d1611] text-white border-[#52453a]/40 hover:bg-[#3d332b]"
                    }`}
                  >
                    {isBgmOn ? "ON" : "OFF"}
                  </button>
                </div>
              </div>
            </div>

            {monster && (screen === "RANCH" || screen === "DEAD" || screen === "RETIRED") && (
              <button
                onClick={() => {
                  if (window.confirm("進行中のゲームを破棄してタイトルに戻りますか？")) {
                    playCancel();
                    resetGame();
                    setIsMenuOpen(false);
                  }
                }}
                className="w-full py-2.5 bg-[#722f2f]/30 border border-[#8e3c3c]/50 hover:bg-[#722f2f]/50 hover:border-[#8e3c3c] transition-all cursor-pointer text-left px-4 flex justify-between items-center text-red-200 font-bold rounded-lg mt-3"
              >
                <span>⚠️ セーブデータを削除して最初に戻る</span>
                <span className="text-red-400">▶</span>
              </button>
            )}

            <button
              onClick={() => { playCancel(); setIsMenuOpen(false); }}
              className="mt-6 w-full py-2.5 bg-[#dfb73c] text-[#1d1611] font-bold text-xs rounded-lg cursor-pointer hover:bg-[#e5c158] transition-colors"
            >
              メニューを閉じる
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
