import { useState, useEffect, useMemo } from "react";
import confetti from "canvas-confetti";
import { Play, RefreshCw, Volume2, VolumeX, Award, Search, HelpCircle, Coffee, ShieldAlert } from "lucide-react";
import { audio } from "./utils/audio";
import { generateMonster, getMockRepositories } from "./utils/monster";
import type { Monster, MonsterStats } from "./utils/monster";
import { MonsterRenderer } from "./components/MonsterRenderer";

const GithubIcon = () => (
  <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
    <path d="M9 18c-4.51 2-5-2-7-2" />
  </svg>
);

type Screen = "TITLE" | "AUTH" | "REPOS" | "SUMMON" | "RANCH" | "RETIRED" | "DEAD" | "HOF" | "HELP";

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
}

export default function App() {
  // Game screens
  const [screen, setScreen] = useState<Screen>("TITLE");
  
  // Audio state
  const [isMuted, setIsMuted] = useState(false);
  const [isBgmOn, setIsBgmOn] = useState(false);

  // GitHub / Repo selection state
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [repos, setRepos] = useState<any[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<any | null>(null);
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  const [repoError, setRepoError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // GitHub OAuth States
  const [clientId, setClientId] = useState(() => localStorage.getItem("github_client_id") || "");
  const [clientSecret, setClientSecret] = useState(() => localStorage.getItem("github_client_secret") || "");
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem("github_access_token") || "");
  const [githubUser, setGithubUser] = useState<any | null>(null);
  const [isConfiguringOAuth, setIsConfiguringOAuth] = useState(false);
  const [isExchangingCode, setIsExchangingCode] = useState(false);

  // Monster / Ranch state
  const [monster, setMonster] = useState<Monster | null>(null);
  const [currentWeek, setCurrentWeek] = useState(1);
  const [currentMonth, setCurrentMonth] = useState(1);
  const [currentYear, setCurrentYear] = useState(1);
  const [logs, setLogs] = useState<string[]>([]);
  
  // Ranch sub-screen transitions ("TRAIN" | "STATUS" | "CARE" | "VIEW" | "LOG")
  const [ranchSubScreen, setRanchSubScreen] = useState<"TRAIN" | "STATUS" | "CARE" | "VIEW" | "LOG">("TRAIN");
  
  // System Menu Modal State
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  
  // Animation states for training
  const [trainingState, setTrainingState] = useState<"idle" | "work" | "sleep" | "dead">("idle");
  const [isActionActive, setIsActionActive] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  // Slack-off / Scold prompt overlay
  const [slackOffEvent, setSlackOffEvent] = useState<{
    type: string;
    penalty: number;
  } | null>(null);

  // Hall of Fame
  const [hallOfFame, setHallOfFame] = useState<RetiredMonster[]>([]);

  // Sound triggers
  const playSelect = () => { if (!isMuted) audio.playSelect(); };
  const playConfirm = () => { if (!isMuted) audio.playConfirm(); };
  const playCancel = () => { if (!isMuted) audio.playCancel(); };

  // Init local storage and check GitHub OAuth code on mount
  useEffect(() => {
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
        setMonster(game.monster);
        setCurrentWeek(game.week);
        setCurrentMonth(game.month);
        setCurrentYear(game.year);
        setLogs(game.logs || []);
        if (game.monster) {
          setScreen("RANCH");
        }
      } catch (e) {
        console.error("Failed to restore saved game", e);
      }
    }

    // GitHub OAuth Authorization code verification
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const savedToken = localStorage.getItem("github_access_token");

    if (code) {
      const exchangeToken = async () => {
        setIsExchangingCode(true);
        setScreen("AUTH");
        setRepoError("GitHubで認証処理中...");
        
        const storedClientId = localStorage.getItem("github_client_id") || clientId;
        const storedClientSecret = localStorage.getItem("github_client_secret") || clientSecret;

        if (!storedClientId || !storedClientSecret) {
          setRepoError("Client ID または Client Secret が設定されていません。OAuth設定を入力してください。");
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
            
            // Clean up the URL
            window.history.replaceState({}, document.title, window.location.pathname);
            
            await fetchUserAndRepos(data.access_token);
          } else if (data.error) {
            setRepoError(`GitHub認証エラー: ${data.error_description || data.error}`);
            window.history.replaceState({}, document.title, window.location.pathname);
            if (!isMuted) audio.playError();
          } else {
            setRepoError("ログインに失敗しました。入力した認証情報が正しいか確認してください。");
            window.history.replaceState({}, document.title, window.location.pathname);
            if (!isMuted) audio.playError();
          }
        } catch (err) {
          console.error(err);
          setRepoError("認証通信エラーが発生しました。");
          if (!isMuted) audio.playError();
        } finally {
          setIsExchangingCode(false);
        }
      };
      
      exchangeToken();
    } else if (savedToken) {
      fetchUserAndRepos(savedToken).catch((err) => {
        console.error("Auto-login failed", err);
        localStorage.removeItem("github_access_token");
        setAccessToken("");
      });
    }
  }, []);

  // Save game automatically when state changes
  const saveGame = (currentMonster: Monster | null, y = currentYear, m = currentMonth, w = currentWeek, currentLogs = logs) => {
    if (currentMonster) {
      localStorage.setItem("mf_active_game", JSON.stringify({
        monster: currentMonster,
        year: y,
        month: m,
        week: w,
        logs: currentLogs
      }));
    } else {
      localStorage.removeItem("mf_active_game");
    }
  };

  // Toggle BGM helper
  const toggleBgm = () => {
    playConfirm();
    const playing = audio.toggleBgm();
    setIsBgmOn(playing);
  };

  const handleMuteToggle = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    audio.enabled = !nextMute;
    if (nextMute) {
      audio.stopBgm();
      setIsBgmOn(false);
    }
  };

  // Fetch User Info & Repos using Access Token (for actual OAuth login)
  const fetchUserAndRepos = async (tokenVal: string) => {
    setIsLoadingRepos(true);
    setRepoError("");
    try {
      const userRes = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `token ${tokenVal}`,
          Accept: "application/vnd.github.v3+json",
        }
      });
      if (!userRes.ok) throw new Error("Failed to fetch user info");
      const userData = await userRes.json();
      setGithubUser(userData);
      setUsername(userData.login);

      const reposRes = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator", {
        headers: {
          Authorization: `token ${tokenVal}`,
          Accept: "application/vnd.github.v3+json",
        }
      });
      if (!reposRes.ok) throw new Error("Failed to fetch user repos");
      const reposData = await reposRes.json();
      
      setRepos(reposData);
      setLogs((prev) => [`[SYSTEM] GitHub認証成功: ${userData.login} としてログイン。リポジトリを取得。`, ...prev]);
      setScreen("REPOS");
    } catch (err: any) {
      console.error(err);
      setRepoError("GitHubデータの取得に失敗しました。トークンが無効である可能性があります。");
      localStorage.removeItem("github_access_token");
      setAccessToken("");
      setGithubUser(null);
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  // Traditional username/PAT fetch fallback
  const fetchGithubRepos = async (user: string, tokenVal: string) => {
    if (!user.trim()) {
      setRepoError("ユーザー名を入力してください");
      if (!isMuted) audio.playError();
      return;
    }

    setIsLoadingRepos(true);
    setRepoError("");
    playConfirm();

    try {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github.v3+json",
      };
      if (tokenVal.trim()) {
        headers["Authorization"] = `token ${tokenVal.trim()}`;
      }

      const res = await fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=updated`, { headers });
      
      if (!res.ok) {
        throw new Error(`GitHub API returned ${res.status}`);
      }

      const data = await res.json();
      if (!data || data.length === 0) {
        setRepoError("公開リポジトリが見つかりませんでした。");
        setRepos(getMockRepositories());
        setLogs((prev) => [`[SYSTEM] 接続エラー: モックカートリッジを読み込みました。`, ...prev]);
      } else {
        setRepos(data);
        setLogs((prev) => [`[SYSTEM] GitHub接続成功: ${user} のリポジトリを取得。`, ...prev]);
        setScreen("REPOS");
      }
    } catch (err: any) {
      console.error(err);
      setRepoError("API通信に失敗しました。オフラインカートリッジを使用します。");
      setRepos(getMockRepositories());
      setScreen("REPOS");
      if (!isMuted) audio.playError();
    } finally {
      setIsLoadingRepos(false);
    }
  };

  // OAuth helper trigger
  const handleGithubOAuthLogin = () => {
    const cid = clientId.trim();
    const csec = clientSecret.trim();

    if (!cid || !csec) {
      setIsConfiguringOAuth(true);
      setRepoError("Client ID と Client Secret を入力してください。");
      if (!isMuted) audio.playError();
      return;
    }

    localStorage.setItem("github_client_id", cid);
    localStorage.setItem("github_client_secret", csec);
    playConfirm();

    const scope = "repo,read:user";
    const redirectUri = window.location.origin;
    window.location.href = `https://github.com/login/oauth/authorize?client_id=${cid}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}`;
  };

  const handleLogout = () => {
    playCancel();
    localStorage.removeItem("github_access_token");
    setAccessToken("");
    setGithubUser(null);
    setRepos([]);
    setSelectedRepo(null);
    setScreen("TITLE");
  };


  const useOfflineCartridges = () => {
    playConfirm();
    setRepos(getMockRepositories());
    setLogs((prev) => [`[SYSTEM] モックカートリッジを読み込みました。`, ...prev]);
    setScreen("REPOS");
  };

  // Summon Monster
  const handleSummon = (repo: any) => {
    playConfirm();
    setSelectedRepo(repo);
    setScreen("SUMMON");
    if (!isMuted) audio.playSummon();

    // Trigger Summon Animation sequence
    setTimeout(() => {
      const summoned = generateMonster(repo);
      setMonster(summoned);
      
      // Initialize game dates
      setCurrentWeek(1);
      setCurrentMonth(1);
      setCurrentYear(1);
      const startLog = `[YEAR 1, MONTH 1, WEEK 1] 円盤石「${repo.name}」から ${summoned.species} ${summoned.name} が誕生！`;
      setLogs([startLog]);
      
      saveGame(summoned, 1, 1, 1, [startLog]);

      setTimeout(() => {
        setScreen("RANCH");
        if (isBgmOn) {
          audio.stopBgm();
          audio.startBgm();
        }
      }, 2000);
    }, 1800);
  };

  // Filter repos based on search query
  const filteredRepos = useMemo(() => {
    if (!searchQuery) return repos;
    return repos.filter((r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.language && r.language.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [repos, searchQuery]);

  // General Status string based on fatigue & stress
  const getFatigueStatus = (fatigue: number) => {
    if (fatigue < 20) return { text: "元気いっぱい (Excellent)", color: "text-[#00e676]" };
    if (fatigue < 50) return { text: "すこし疲れている (Tired)", color: "text-[#ffea00]" };
    if (fatigue < 80) return { text: "かなり疲れている (Exhausted)", color: "text-[#ff9100]" };
    return { text: "倒れそうだ (Collapsing!)", color: "text-[#ff1744] blink" };
  };

  const getStressStatus = (stress: number) => {
    if (stress < 20) return { text: "快適 (Happy)", color: "text-[#00e676]" };
    if (stress < 50) return { text: "イライラしている (Irritated)", color: "text-[#ffea00]" };
    if (stress < 80) return { text: "ストレスが溜まっている (Stressed)", color: "text-[#ff9100]" };
    return { text: "ノイローゼ寸前 (Neurotic!)", color: "text-[#ff1744] blink" };
  };

  const getLifespanStatus = (age: number, lifespan: number) => {
    const remaining = lifespan - age;
    if (remaining <= 10) return { text: "システム限界間近 (System Critical!)", color: "text-[#ff1744] blink" };
    const ratio = age / lifespan;
    if (ratio < 0.2) return { text: "ぴちぴちしている (Youthful)", color: "text-[#00e676]" };
    if (ratio < 0.5) return { text: "働き盛りだ (Prime)", color: "text-[#2979ff]" };
    if (ratio < 0.8) return { text: "すこし落ち着いてきた (Matured)", color: "text-[#ffea00]" };
    return { text: "引退が近づいている (Near retirement)", color: "text-[#ff9100]" };
  };

  // Weekly Calendar Progression
  const progressWeek = (updatedMonster: Monster, newLog: string) => {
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

    // Apply aging
    updatedMonster.age += 1;

    // Fatigue & Stress checks on Lifespan
    let lifespanLoss = 1; // 1 week loss normally
    const stressVal = updatedMonster.stress;
    const fatigueVal = updatedMonster.fatigue;

    if (stressVal > 70 && fatigueVal > 70) {
      lifespanLoss = 4; // Massive penalty
      newLog += `\n[ALERT] 疲労とストレスで寿命が激減している！`;
    } else if (stressVal > 50 || fatigueVal > 50) {
      lifespanLoss = 2; // Moderate penalty
    }

    updatedMonster.lifespan -= (lifespanLoss - 1); // since we age 1 week by default

    // Lifespan warning check
    const remaining = updatedMonster.lifespan - updatedMonster.age;
    if (remaining <= 10 && remaining > 0) {
      newLog += `\n[WARNING] ${updatedMonster.name} のシステム稼働限界(残り ${remaining} 週)が近づいています！`;
    }


    // Check if dead
    if (updatedMonster.age >= updatedMonster.lifespan) {
      setTrainingState("dead");
      setMonster(updatedMonster);
      const deathLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} は役目を終え、リポジトリの海へ還りました。`;
      const updatedLogs = [deathLog, ...logs];
      setLogs(updatedLogs);
      saveGame(null); // Clear active game
      setTimeout(() => {
        setScreen("DEAD");
      }, 2500);
      return;
    }

    // Check if collapsed due to high fatigue
    if (updatedMonster.fatigue >= 100) {
      updatedMonster.fatigue = 50;
      updatedMonster.stress = Math.max(0, updatedMonster.stress - 15);
      updatedMonster.loyalty = Math.max(0, updatedMonster.loyalty - 10);
      
      const collapseLog = `[YEAR ${nextYear}, MONTH ${nextMonth}, WEEK ${nextWeek}] ${updatedMonster.name} が過労で倒れました！ 1週間休業し、寿命が削られました。`;
      const updatedLogs = [collapseLog, ...logs];
      setLogs(updatedLogs);
      
      // Auto advance 1 week due to recovery
      nextWeek += 1;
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
      
      updatedMonster.age += 1;
      updatedMonster.lifespan -= 5; // Penalty for collapsing

      setMonster(updatedMonster);
      saveGame(updatedMonster, nextYear, nextMonth, nextWeek, updatedLogs);
      if (!isMuted) audio.playError();
      return;
    }

    const finalLogs = [newLog, ...logs];
    setLogs(finalLogs);
    setMonster(updatedMonster);
    saveGame(updatedMonster, nextYear, nextMonth, nextWeek, finalLogs);
  };

  // Perform Training (Study, Build, Debug, etc.)
  const handleTrain = (type: "STUDY" | "BUILD" | "DEBUG" | "REFACTOR" | "HACKATHON" | "DEPLOY") => {
    if (!monster || isActionActive) return;
    setIsActionActive(true);

    // 1. Check for slacking off (サボり)
    // Slack-off probability based on loyalty (at 30 loyalty, 28% slack off. at 100, 0%)
    const slackOffProb = Math.max(0, 100 - monster.loyalty) * 0.4;
    const isSlacking = Math.random() * 100 < slackOffProb;

    if (isSlacking) {
      if (!isMuted) audio.playError();
      setTrainingState("idle");
      setActionMessage(`${monster.name} はサボってコードを読まずに遊んでいます！`);
      
      setTimeout(() => {
        // Trigger Scold prompt
        setSlackOffEvent({
          type,
          penalty: type === "HACKATHON" || type === "DEPLOY" ? 15 : 8
        });
      }, 1000);
      return;
    }

    // 2. Normal execution
    setTrainingState(type === "HACKATHON" || type === "DEPLOY" ? "work" : "work");
    if (!isMuted) {
      if (type === "HACKATHON" || type === "DEPLOY") audio.playHardWork();
      else audio.playWork();
    }

    // Calculate changes
    const updated = { ...monster };
    let statChanges: Partial<MonsterStats> = {};
    let fatigueInc = 0;
    let stressInc = 0;
    let logText = "";

    // Growth rates are affected by growthType and current age ratio
    const ageRatio = monster.age / monster.lifespan;
    let growthMultiplier = 1.0;
    if (monster.growthType === "EARLY") {
      growthMultiplier = ageRatio < 0.3 ? 1.5 : ageRatio > 0.7 ? 0.5 : 1.0;
    } else if (monster.growthType === "LATE") {
      growthMultiplier = ageRatio > 0.7 ? 1.7 : ageRatio < 0.3 ? 0.4 : 1.0;
    } else {
      growthMultiplier = ageRatio > 0.3 && ageRatio < 0.7 ? 1.3 : 0.8;
    }

    // Deterministic base stats gain
    const randMultiplier = Math.random() * 0.4 + 0.8; // 0.8 to 1.2 randomness
    const baseStatGain = Math.round(5 * growthMultiplier * randMultiplier);
    const hardStatGain1 = Math.round(12 * growthMultiplier * randMultiplier);
    const hardStatGain2 = Math.round(8 * growthMultiplier * randMultiplier);

    switch (type) {
      case "STUDY":
        statChanges = { int: baseStatGain, pow: -Math.round(baseStatGain/3) };
        fatigueInc = 12;
        stressInc = 6;
        logText = `座学勉強: INT +${statChanges.int}, POW ${statChanges.pow}`;
        break;
      case "BUILD":
        statChanges = { def: baseStatGain, spd: -Math.round(baseStatGain/3) };
        fatigueInc = 10;
        stressInc = 5;
        logText = `ビルド構築: DEF +${statChanges.def}, SPD ${statChanges.spd}`;
        break;
      case "DEBUG":
        statChanges = { acc: baseStatGain, lif: -Math.round(baseStatGain/3) };
        fatigueInc = 11;
        stressInc = 6;
        logText = `バグ修正: ACC +${statChanges.acc}, LIF ${statChanges.lif}`;
        break;
      case "REFACTOR":
        statChanges = { spd: baseStatGain, def: -Math.round(baseStatGain/3) };
        fatigueInc = 9;
        stressInc = 5;
        logText = `リファクタ: SPD +${statChanges.spd}, DEF ${statChanges.def}`;
        break;
      case "HACKATHON":
        statChanges = { pow: hardStatGain1, int: hardStatGain2, lif: -Math.round(hardStatGain1/4) };
        fatigueInc = 32;
        stressInc = 16;
        logText = `ハッカソン: POW +${statChanges.pow}, INT +${statChanges.int}, LIF ${statChanges.lif}`;
        break;
      case "DEPLOY":
        statChanges = { lif: hardStatGain1, def: hardStatGain2, spd: -Math.round(hardStatGain1/4) };
        fatigueInc = 30;
        stressInc = 15;
        logText = `デプロイ作業: LIF +${statChanges.lif}, DEF +${statChanges.def}, SPD ${statChanges.spd}`;
        break;
    }

    // Apply stat changes with 999 bounds
    Object.keys(statChanges).forEach((key) => {
      const k = key as keyof MonsterStats;
      const change = statChanges[k] || 0;
      updated.stats[k] = Math.min(updated.maxStats[k], Math.max(1, updated.stats[k] + change));
    });

    // Apply Fatigue, Stress
    updated.fatigue = Math.min(100, updated.fatigue + fatigueInc);
    updated.stress = Math.min(100, updated.stress + stressInc);

    // Small loyalty bump for working hard
    updated.loyalty = Math.min(100, updated.loyalty + 1);

    // Check for Critical Success
    const isCrit = Math.random() < 0.08;
    if (isCrit) {
      Object.keys(statChanges).forEach((key) => {
        const k = key as keyof MonsterStats;
        const change = statChanges[k] || 0;
        if (change > 0) {
          updated.stats[k] = Math.min(updated.maxStats[k], updated.stats[k] + Math.round(change * 0.5));
        }
      });
      logText = "⭐大成功！ " + logText + " (ボーナス追加！)";
      if (!isMuted) audio.playStatsUp();
      confetti({ particleCount: 30, spread: 60, origin: { y: 0.8 } });
    }

    setActionMessage(`${monster.name} は ${logText}`);

    setTimeout(() => {
      setTrainingState("idle");
      setIsActionActive(false);
      setActionMessage("");
      
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${logText}`;
      progressWeek(updated, calendarLog);
    }, 1500);
  };

  // REST Action
  const handleRest = () => {
    if (!monster || isActionActive) return;
    setIsActionActive(true);
    setTrainingState("sleep");
    if (!isMuted) audio.playRest();
    setActionMessage(`${monster.name} はサーバーをスリープして休んでいる...`);

    setTimeout(() => {
      const updated = { ...monster };
      updated.fatigue = Math.max(0, updated.fatigue - 45);
      updated.stress = Math.max(0, updated.stress - 15);
      
      // Slight loyalty drop if they rest too much, or comfort
      updated.loyalty = Math.min(100, updated.loyalty + 1);

      setTrainingState("idle");
      setIsActionActive(false);
      setActionMessage("");

      const restLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] 休養: 疲労 -45, ストレス -15`;
      progressWeek(updated, restLog);
    }, 1500);
  };

  // FEED Action
  const handleFeed = (foodType: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "CODE_REVIEW") => {
    if (!monster || isActionActive) return;
    setIsActionActive(true);
    playConfirm();
    
    const updated = { ...monster };
    let msg = "";
    let logText = "";

    switch (foodType) {
      case "COFFEE":
        updated.fatigue = Math.max(0, updated.fatigue - 8);
        updated.stress = Math.max(0, updated.stress - 8);
        updated.loyalty = Math.min(100, updated.loyalty + 2);
        msg = `${monster.name} にホットコーヒーを差し入れした。ほっとしている。`;
        logText = `差し入れ(コーヒー): 疲労 -8, ストレス -8, 忠誠度 +2`;
        break;
      case "ENERGY_DRINK":
        updated.fatigue = Math.max(0, updated.fatigue - 35);
        updated.stress = Math.min(100, updated.stress + 18);
        updated.loyalty = Math.min(100, updated.loyalty + 5);
        msg = `${monster.name} にエナジードリンクを飲ませた！ モーターが唸る！`;
        logText = `差し入れ(エナドリ): 疲労 -35, ストレス +18, 忠誠度 +5`;
        break;
      case "PIZZA":
        updated.fatigue = Math.max(0, updated.fatigue - 10);
        updated.stress = Math.max(0, updated.stress - 25);
        updated.stats.int = Math.max(1, updated.stats.int - 2); // Sugar crash!
        msg = `${monster.name} にピザを食べさせた！ ジャンクフードでストレス解消！`;
        logText = `差し入れ(ピザ): 疲労 -10, ストレス -25, INT -2`;
        break;
      case "CODE_REVIEW":
        updated.loyalty = Math.min(100, updated.loyalty + 15);
        updated.stress = Math.min(100, updated.stress + 8);
        msg = `${monster.name} に丁寧なコードレビューを行った。信頼が高まった！`;
        logText = `コードレビュー: 忠誠度 +15, ストレス +8`;
        break;
    }

    setActionMessage(msg);

    setTimeout(() => {
      setIsActionActive(false);
      setActionMessage("");
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${logText}`;
      progressWeek(updated, calendarLog);
    }, 1500);
  };

  // Handling Scold / Forgive when slacking
  const handleScoldChoice = (scold: boolean) => {
    if (!monster || !slackOffEvent) return;
    playConfirm();

    const updated = { ...monster };
    let msg = "";
    let logText = "";

    if (scold) {
      // Scold: increases loyalty, but increases stress
      updated.loyalty = Math.min(100, updated.loyalty + 12);
      updated.stress = Math.min(100, updated.stress + 10);
      msg = `${monster.name} を厳しく叱った！ 忠誠度が上がったがストレスも増えた。`;
      logText = `サボり対応(叱る): 忠誠度 +12, ストレス +10`;
    } else {
      // Forgive: decreases loyalty, but decreases stress
      updated.loyalty = Math.max(0, updated.loyalty - 8);
      updated.stress = Math.max(0, updated.stress - 5);
      msg = `${monster.name} のサボりを見逃した。甘やかしにより忠誠度が下がった。`;
      logText = `サボり対応(見逃す): 忠誠度 -8, ストレス -5`;
    }

    setSlackOffEvent(null);
    setActionMessage(msg);

    setTimeout(() => {
      setActionMessage("");
      const calendarLog = `[YEAR ${currentYear}, MONTH ${currentMonth}, WEEK ${currentWeek}] ${logText}`;
      progressWeek(updated, calendarLog);
      setIsActionActive(false);
    }, 1500);
}

    // Retired Ceremonies (殿堂入り)
    const handleRetire = () => {
    if (!monster) return;
    playConfirm();
    
    // Calculate Title
    const stats = monster.stats;
    const highestVal = Math.max(stats.lif, stats.pow, stats.int, stats.acc, stats.def, stats.spd);
    let title = "熟練のプログラマ (Expert Dev)";
    
    if (highestVal === stats.int) title = `知性の${monster.language}使い (Master of Intellect)`;
    else if (highestVal === stats.pow) title = "爆速デバッガー (Instant Debugger)";
    else if (highestVal === stats.def) title = "絶対防御セキュリティ (Unbreakable Firewall)";
    else if (highestVal === stats.spd) title = "光速コンパイラ (Super Compiler)";
    else if (highestVal === stats.lif) title = "不滅の基盤サーバー (Infinite Cloud)";
    else if (highestVal === stats.acc) title = "リントの達人 (Linter Overlord)";

    const newRetired: RetiredMonster = {
      id: `${Date.now()}`,
      name: monster.name,
      repoOwner: monster.repoOwner,
      repoName: monster.repoName,
      species: monster.species,
      language: monster.language,
      stats: { ...monster.stats },
      age: monster.age,
      retiredDate: new Date().toLocaleDateString(),
      title
    };

    const updatedHof = [newRetired, ...hallOfFame];
    setHallOfFame(updatedHof);
    localStorage.setItem("mf_hof", JSON.stringify(updatedHof));

    // Clear active game
    setMonster(null);
    saveGame(null);
    
    if (!isMuted) audio.playFanfare();
    confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    setScreen("RETIRED");
  };

  // Reset current active game
  const resetGame = () => {
    playCancel();
    setMonster(null);
    saveGame(null);
    setScreen("TITLE");
  };

  return (
    <div 
      className="flex flex-col h-screen max-h-screen overflow-hidden text-[#fbf7f0] select-none relative bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url('/background.jpg')" }}
    >
      
      {/* Top Modern Header Bar */}
      <header className="flex justify-between items-center px-6 py-4 bg-[#1d1611]/90 border-b border-[#52453a]/40 shadow-md select-none z-50 shrink-0">
        <div className="flex items-center space-x-2">
          {monster && (screen === "RANCH" || screen === "SUMMON" || screen === "DEAD" || screen === "RETIRED") ? (
            <div className="bg-[#3a3028]/60 border border-[#52453a] text-[#dfb73c] px-3.5 py-1 rounded-lg font-mono text-xs md:text-sm font-bold shadow-md">
              {currentYear}年 {currentMonth}月 {currentWeek}週
            </div>
          ) : (
            <div className="flex items-center space-x-2.5 font-mono">
              <span className="bg-[#dfb73c] text-[#1d1611] px-2 py-0.5 rounded text-xs font-bold shadow-sm">PORTABLE</span>
              <span className="tracking-widest text-sm md:text-base font-bold text-gray-300">MONSTER_REPO v2.0</span>
            </div>
          )}
        </div>

        {/* Unified System Menu Dropdown Trigger */}
        <div className="flex items-center space-x-2">
          <button 
            onClick={() => { playConfirm(); setIsMenuOpen(!isMenuOpen); }}
            className="flex items-center text-xs bg-[#3d332b]/60 hover:bg-[#4d4036]/80 px-4 py-2 border border-[#5c4d40] hover:border-[#dfb73c] rounded-lg transition-all font-mono cursor-pointer font-bold text-gray-200 hover:text-white shadow-md"
          >
            ⚙️ SYSTEM OPTIONS
          </button>
        </div>
      </header>

      {/* Main Game Screen */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 max-w-7xl w-full mx-auto overflow-hidden">
        
        {/* --- 1. TITLE SCREEN --- */}
        {screen === "TITLE" && (
          <div className="text-center py-12 px-8 flex flex-col items-center max-w-lg w-full bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 relative shadow-2xl select-none">
            <div className="absolute top-3 left-3 text-[10px] text-[#dfb73c] font-mono tracking-widest uppercase">STATION SIMULATION</div>
            
            <h1 className="text-3xl md:text-4xl font-extrabold text-[#fcf8f2] tracking-wider leading-relaxed mb-1 font-sans">
              MONSTER<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#dfb73c] to-[#f4d068]">REPOSITORY</span>
            </h1>
            <p className="text-[10px] text-gray-400 font-mono tracking-widest mb-8">
              DATABASE SUMMON & SIMULATOR SYSTEM
            </p>

            {/* Glowing 3D Stone Slab Graphic (MF circular slate disk) */}
            <div className="w-40 h-40 flex items-center justify-center bg-[#1d1611]/80 rounded-full border-2 border-[#52453a] mb-8 overflow-hidden relative shadow-[inset_0_0_20px_rgba(0,0,0,0.8)]">
              {/* Warm light behind disk */}
              <div className="absolute w-28 h-28 bg-[#dfb73c]/5 rounded-full blur-xl animate-pulse"></div>
              {/* Rotated Stone Disk */}
              <div className="w-24 h-24 rounded-full border-4 border-[#767066]/70 bg-gradient-to-tr from-[#7c7365] via-[#5a544a] to-[#8c8272] flex items-center justify-center select-none shadow-lg animate-[spin_10s_linear_infinite] transform rotate-12">
                {/* Ancient engravings lines */}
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
                setScreen("AUTH");
              }}
              className="w-full py-3.5 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-mono font-extrabold text-sm tracking-widest rounded-lg cursor-pointer transform hover:scale-[1.02] active:scale-95 transition-all shadow-md"
            >
              ACCESS SYSTEM (PRESS START)
            </button>

            <div className="mt-8 text-[9px] text-gray-500 tracking-wider font-mono">
              ©2026 DEEPMIND / SH1RAGAMI | SYSTEM VERSION 2.0
            </div>
          </div>
        )}

        {/* --- 2. AUTHENTICATION / LOGIN SCREEN --- */}
        {screen === "AUTH" && (
          <div className="w-full max-w-md bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col shadow-2xl select-none">
            <h2 className="text-xl font-bold text-[#dfb73c] mb-2 text-center tracking-wider font-mono">DATABASE CONNECTION</h2>
            <p className="text-xs text-gray-400 mb-6 leading-relaxed text-center font-mono">
              GitHubアカウントを連携し、リポジトリ(円盤石)からデータベースをロードします。
            </p>

            <div className="space-y-4">
              
              {/* GitHub OAuth Login Box */}
              <div className="border border-[#52453a]/60 rounded-xl p-4 bg-[#1d1611]/60 shadow-inner">
                <div className="text-xs font-bold text-[#e5c158] mb-3 font-mono">1. GITHUB OAUTH LOGIN (RECOMMENDED)</div>
                
                {isExchangingCode ? (
                  <div className="py-4 text-center text-xs font-mono space-y-2 text-[#8fa87a]">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#8fa87a]" />
                    <div>AUTHENTICATING SYSTEM...</div>
                  </div>
                ) : (
                  <button
                    onClick={handleGithubOAuthLogin}
                    disabled={isLoadingRepos}
                    className="w-full py-3 bg-[#3d332b] hover:bg-[#4d4036] border border-[#5c4d40] hover:border-[#dfb73c] font-mono text-xs text-[#f7eade] rounded-lg flex items-center justify-center space-x-2 active:scale-[0.98] transition-all cursor-pointer shadow-md"
                  >
                    <GithubIcon />
                    <span className="font-extrabold">GitHubアカウントでログイン</span>
                  </button>
                )}

                {/* OAuth Setup Toggle */}
                <div className="mt-3">
                  <button
                    onClick={() => { playSelect(); setIsConfiguringOAuth(!isConfiguringOAuth); }}
                    className="text-[10px] text-[#dfb73c] hover:text-[#e5c158] font-mono underline block text-center w-full bg-transparent border-0 cursor-pointer"
                  >
                    {isConfiguringOAuth ? "▲ CLIENT SETTINGS CLOSE" : "▼ CLIENT SETTINGS OPEN (FOR FIRST PLAY)"}
                  </button>

                  {isConfiguringOAuth && (
                    <div className="mt-3 pt-3 border-t border-[#52453a]/40 space-y-3">
                      <div className="text-[10px] bg-[#130d0a]/60 p-3 border border-[#52453a]/30 rounded-lg leading-normal text-gray-400 font-mono">
                        <span className="text-[#e5c158] font-bold">【OAuth連携手順】</span><br/>
                        1. GitHub &gt; Developer settings &gt; OAuth Apps から新しいアプリを作成。<br/>
                        2. Homepage / Callback URL に <code className="text-[#dfb73c] bg-black/40 px-1.5 py-0.5 rounded font-bold border border-[#52453a]/30">{window.location.origin}</code> を設定。<br/>
                        3. Client ID / Client Secret を以下に入力し、保存後にログインしてください。
                      </div>
                      
                      <div className="space-y-1">
                        <label className="block text-[9px] font-bold text-gray-400 font-mono">CLIENT ID:</label>
                        <input
                          type="text"
                          value={clientId}
                          onChange={(e) => setClientId(e.target.value)}
                          placeholder="Client ID (40 chars)"
                          className="w-full px-2.5 py-1.5 bg-[#130d0a]/80 border border-[#52453a] rounded-md font-mono text-xs text-white focus:outline-none focus:border-[#dfb73c]/60"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[9px] font-bold text-gray-400 font-mono">CLIENT SECRET:</label>
                        <input
                          type="password"
                          value={clientSecret}
                          onChange={(e) => setClientSecret(e.target.value)}
                          placeholder="Client Secret"
                          className="w-full px-2.5 py-1.5 bg-[#130d0a]/80 border border-[#52453a] rounded-md font-mono text-xs text-white focus:outline-none focus:border-[#dfb73c]/60"
                        />
                      </div>
                      
                      <button
                        onClick={() => {
                          playConfirm();
                          localStorage.setItem("github_client_id", clientId.trim());
                          localStorage.setItem("github_client_secret", clientSecret.trim());
                          setIsConfiguringOAuth(false);
                          setRepoError("");
                        }}
                        className="w-full py-2 bg-[#dfb73c] hover:bg-[#e5c158] text-[#1d1611] border-0 rounded-md font-mono text-[10px] font-extrabold cursor-pointer transition-colors shadow-md active:translate-y-0.5"
                      >
                        SAVE CONFIGURATION
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Separator */}
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-[#52453a]/40"></div>
                <span className="flex-shrink mx-4 text-[9px] text-gray-500 font-mono tracking-widest">OR</span>
                <div className="flex-grow border-t border-[#52453a]/40"></div>
              </div>

              {/* Public Search Fallback Box */}
              <div className="border border-[#52453a]/40 rounded-xl p-4 bg-[#1d1611]/30">
                <div className="text-xs font-bold text-gray-400 mb-3 font-mono">2. PUBLIC USERNAME SEARCH</div>
                <div className="space-y-2.5">
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500 text-xs font-mono">
                      @
                    </span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Username (Public repositories only)"
                      className="w-full pl-7 pr-3 py-2 bg-[#130d0a]/80 border border-[#52453a] rounded-md font-mono text-xs text-white focus:outline-none focus:border-[#dfb73c]/60"
                    />
                  </div>
                  <button
                    onClick={() => fetchGithubRepos(username, token)}
                    disabled={isLoadingRepos}
                    className="w-full py-2 bg-[#3d332b] hover:bg-[#4d4036] border border-[#5c4d40] hover:border-[#dfb73c] rounded-md text-xs font-mono font-bold text-[#f7eade] disabled:opacity-50 cursor-pointer active:translate-y-0.5 transition-all"
                  >
                    SEARCH REPOSITORIES
                  </button>
                </div>
              </div>

              {repoError && (
                <div className="p-3 border border-red-950 bg-red-950/20 text-red-400 text-xs rounded-lg flex items-center space-x-2 font-mono">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{repoError}</span>
                </div>
              )}

              <div className="pt-2 space-y-2">
                <button
                  onClick={useOfflineCartridges}
                  className="w-full py-2.5 bg-[#312922] hover:bg-[#3f352c] border border-[#52453a] hover:border-[#dfb73c]/50 rounded-lg font-mono text-xs text-[#dfb73c]/85 hover:text-white cursor-pointer active:translate-y-0.5 transition-all"
                >
                  USE MOCK REPOSITORIES (OFFLINE)
                </button>

                <button
                  onClick={() => { playCancel(); setScreen("TITLE"); }}
                  className="w-full py-2 text-center text-xs text-[#a69688] font-mono hover:text-white cursor-pointer bg-transparent border-0"
                >
                  CANCEL & BACK TO TITLE
                </button>
              </div>

            </div>
          </div>
        )}

        {/* --- 3. REPOSITORY SELECTION SCREEN --- */}
        {screen === "REPOS" && (
          <div className="w-full max-w-5xl bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col h-[520px] shadow-2xl select-none">
            <h2 className="text-lg font-bold text-[#dfb73c] mb-4 text-center tracking-wider font-mono">DATABASE DISCS (リポジトリの選択)</h2>
            
            {/* Search Input */}
            <div className="relative mb-4">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">
                <Search className="w-4 h-4 text-[#dfb73c]/60" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="リポジトリ検索..."
                className="w-full pl-9 pr-3 py-2 bg-[#130d0a]/80 border border-[#52453a] rounded-lg text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#dfb73c]/60 font-mono"
              />
            </div>

            {/* List and Panel grid */}
            <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 overflow-hidden min-h-0">
              
              {/* Left Column: Repository Rack */}
              <div className="col-span-12 md:col-span-7 border border-[#52453a]/60 rounded-xl bg-[#1d1611]/60 p-2 overflow-y-auto flex flex-col space-y-1.5 h-full scrollbar-thin">
                {filteredRepos.length === 0 ? (
                  <div className="text-center text-xs text-gray-500 py-12 font-mono">リポジトリが見つかりません</div>
                ) : (
                  filteredRepos.map((repo) => (
                    <button
                      key={repo.id}
                      onClick={() => { playSelect(); setSelectedRepo(repo); }}
                      className={`w-full text-left p-2.5 border rounded-lg text-xs flex justify-between items-center transition-all cursor-pointer ${
                        selectedRepo?.id === repo.id
                          ? "bg-gradient-to-r from-[#dfb73c]/15 to-[#caa031]/15 border-[#dfb73c] text-[#dfb73c] font-extrabold shadow-sm"
                          : "bg-[#2b241e]/40 border-[#52453a]/30 text-gray-300 hover:bg-[#3d332b]/40 hover:border-[#dfb73c]/50"
                      }`}
                    >
                      <span className="truncate pr-2 font-mono font-bold">💿 {repo.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#1d1611]/60 text-[#dfb73c]/90 border border-[#dfb73c]/20 font-mono shrink-0">
                        {repo.language || "Unknown"}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {/* Right Column: Cartridge Detail Preview */}
              <div className="col-span-12 md:col-span-5 border border-[#52453a]/60 rounded-xl bg-[#1d1611]/80 p-4 flex flex-col justify-between h-full">
                {selectedRepo ? (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#e5c158] truncate font-mono tracking-wider">
                        {selectedRepo.name.toUpperCase()}
                      </h3>
                      <p className="text-[10px] text-[#dfb73c]/70 font-mono italic">
                        by @{selectedRepo.owner?.login || "anonymous"}
                      </p>
                    </div>

                    <div className="space-y-1.5 bg-[#130d0a]/60 p-3 border border-[#52453a]/30 rounded-lg text-[10px] font-mono leading-relaxed text-gray-300">
                      <div>【属性(言語)】: <span className="text-white font-bold">{selectedRepo.language || "Unknown"}</span></div>
                      <div>【容量(サイズ)】: <span className="text-white font-bold">{selectedRepo.size} KB</span></div>
                      <div>【人気(スター)】: <span className="text-white font-bold">⭐ {selectedRepo.stargazers_count}</span></div>
                      <div>【派生(フォーク)】: <span className="text-white font-bold">🍴 {selectedRepo.forks_count}</span></div>
                      <div>【不具合(Issues)】: <span className="text-red-400 font-bold">🐛 {selectedRepo.open_issues_count} issues</span></div>
                    </div>

                    <div>
                      <div className="text-[10px] text-gray-400 font-bold mb-1 font-mono">DESCRIPTION:</div>
                      <p className="text-[11px] text-gray-300 line-clamp-3 leading-normal font-mono italic bg-[#2b241e]/30 p-2 rounded border border-[#52453a]/30">
                        {selectedRepo.description || "説明はありません。"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center text-center text-xs text-gray-500 font-mono">
                    左側のラックから<br/>
                    データベースディスク(リポジトリ)<br/>を選択してください
                  </div>
                )}

                {selectedRepo && (
                  <button
                    onClick={() => handleSummon(selectedRepo)}
                    className="w-full py-3 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-extrabold font-mono text-xs tracking-widest rounded-lg flex items-center justify-center space-x-2 cursor-pointer shadow-md active:translate-y-0.5 transition-all mt-4"
                  >
                    <Play className="w-3.5 h-3.5 fill-[#1d1611]" />
                    <span>SYSTEM RECONSTRUCT (再生)</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 flex justify-between text-[10px] font-mono items-center shrink-0">
              <button
                onClick={() => { playCancel(); setScreen("AUTH"); }}
                className="text-[#a69688] hover:text-white cursor-pointer bg-transparent border-0 font-bold"
              >
                ◀ BACK TO CONNECTION
              </button>
              {githubUser && (
                <div className="flex items-center space-x-2 text-gray-300">
                  {githubUser.avatar_url && (
                    <img src={githubUser.avatar_url} alt="" className="w-4 h-4 border border-[#52453a]/40 rounded-full shrink-0" />
                  )}
                  <span className="font-bold">@{githubUser.login}</span>
                  <button onClick={handleLogout} className="text-red-400 hover:text-red-300 underline font-bold cursor-pointer bg-transparent border-0 p-0 ml-1">Logout</button>
                </div>
              )}
              <span className="text-[#dfb73c] font-bold">TOTAL: {repos.length} DISCS</span>
            </div>
          </div>
        )}

        {/* --- 4. SUMMONING SCENE --- */}
        {screen === "SUMMON" && selectedRepo && (
          <div className="w-full max-w-lg bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 flex flex-col items-center justify-center h-[400px] relative overflow-hidden shadow-2xl select-none">
            {/* Warm light pulse during reconstruction */}
            <div className="absolute inset-0 bg-[#dfb73c]/5 animate-pulse z-10 pointer-events-none"></div>
            
            <div className="text-center space-y-6 z-20">
              <div className="text-sm font-bold font-mono text-[#dfb73c] tracking-widest animate-pulse uppercase">
                - SYSTEM RECONSTRUCTING DATABASE -
              </div>
              
              <div className="bg-[#130d0a]/80 p-4 border border-[#52453a]/40 rounded-xl inline-block font-mono text-xs text-left space-y-1.5 shadow-inner text-gray-300">
                <div>DISC: github.com/{selectedRepo.owner?.login}/{selectedRepo.name}</div>
                <div>SCANNING REPO CORE SOURCE FILES...</div>
                <div className="text-[#8fa87a] font-extrabold mt-1">ATTRIBUTE IDENTIFIED: {selectedRepo.language || "UNKNOWN"}</div>
              </div>

              <div className="text-[10px] text-gray-400 font-mono tracking-widest">
                物質データへの再構成を行っています。画面から離れてお待ちください。
              </div>
            </div>
            <div className="absolute bottom-4 right-4 text-[9px] text-[#e5c158] font-mono tracking-widest font-bold">
              SUMMON SYSTEM ONLINE...
            </div>
          </div>
        )}

        {/* --- 5. RANCH SCREEN (MAIN WORKSPACE) --- */}
        {screen === "RANCH" && monster && (
          <div className="w-full flex-1 relative overflow-hidden select-none h-full min-h-[calc(100vh-100px)]">
            
            {/* 5A. FULLSCREEN 3D WEBGL STAGE (Z-0) */}
            <div className="absolute inset-0 z-0 select-none pointer-events-none">
              <MonsterRenderer 
                monster={monster} 
                animationState={ranchSubScreen === "TRAIN" ? trainingState : (actionMessage ? "work" : "idle")} 
              />
            </div>

            {/* 5B. HUD: TOP BAR (FLOAT LEFT / FLOAT RIGHT) */}
            <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-start pointer-events-none">
              {/* Left HUD: Year/Month/Week, Name, Loyalty */}
              <div className="bg-[#2b241e]/90 border border-[#52453a] rounded-2xl p-3 flex items-center space-x-4 shadow-xl pointer-events-auto">
                <div className="bg-[#722f2f]/60 border border-[#8e3c3c] text-red-100 px-3 py-1 rounded-lg font-mono text-xs font-bold shadow-sm">
                  Y{currentYear} / M{currentMonth} / W{currentWeek}
                </div>
                <div>
                  <h2 className="text-sm font-extrabold font-sans tracking-wider text-[#dfb73c] leading-tight">
                    {monster.name}
                  </h2>
                  <p className="text-[9px] text-gray-400 font-mono leading-none mt-0.5">{monster.species} / {monster.language}</p>
                </div>
                <div className="h-6 w-px bg-[#52453a]/40"></div>
                <div className="text-[10px] font-mono font-bold text-gray-300">
                  忠誠度: <span className="text-[#dfb73c] font-extrabold">{monster.loyalty}</span>
                </div>
                <div className="text-[10px] font-mono font-bold text-gray-300 hidden sm:block">
                  健康: <span className={`${getLifespanStatus(monster.age, monster.lifespan).color} font-extrabold`}>
                    {getLifespanStatus(monster.age, monster.lifespan).text}
                  </span>
                </div>
              </div>

              {/* Right HUD: Scold / Action State or extra info */}
              <div className="flex items-center space-x-3 pointer-events-auto">
                {/* We can float some small mini-options here if needed */}
              </div>
            </div>

            {/* Action State HUD messages (Floating Centered) */}
            {actionMessage && (
              <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-[#1d1611]/95 border border-[#dfb73c]/50 rounded-xl z-20 px-6 py-2.5 text-xs md:text-sm font-mono text-center text-[#dfb73c] font-bold shadow-md">
                {actionMessage}
              </div>
            )}

            {/* Slack off overlay dialog (PS2 Error Warning Style) */}
            {slackOffEvent && (
              <div className="absolute inset-0 bg-black/75 z-40 flex items-center justify-center p-4">
                <div className="w-full max-w-sm bg-[#2b241e]/95 border border-[#8e3c3c] rounded-2xl p-6 text-center shadow-2xl">
                  <div className="text-red-500 text-sm font-mono font-bold mb-3 uppercase tracking-widest">
                    🚨 WARNING: UNRESPONSIVE STATUS
                  </div>
                  <p className="text-xs md:text-sm text-gray-300 font-mono mb-6 leading-relaxed">
                    {monster.name} はトレーニングをサボり、ネットサーフィンをしています！どうしますか？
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

            {/* 5C. SUB-SCREEN FLOATING HUD PANELS */}
            
            {/* 1. TRAINING FLOATING HUD */}
            {ranchSubScreen === "TRAIN" && (
              <>
                {/* Left Side: Vitals HUD Card */}
                <div className="absolute left-4 top-24 w-64 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-4">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">🔋 VITAL STATUS</h3>
                  
                  <div className="space-y-3.5 font-mono text-xs font-bold">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-gray-400">疲労度 (Fatigue)</span>
                        <span className={`${getFatigueStatus(monster.fatigue).color} font-extrabold`}>
                          {monster.fatigue}%
                        </span>
                      </div>
                      <div className="h-2 bg-[#130d0a]/80 border border-[#52453a]/40 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#c5a059] to-[#dfb73c] rounded-full" style={{ width: `${monster.fatigue}%` }}></div>
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-gray-400">ストレス (Stress)</span>
                        <span className={`${getStressStatus(monster.stress).color} font-extrabold`}>
                          {monster.stress}%
                        </span>
                      </div>
                      <div className="h-2 bg-[#130d0a]/80 border border-[#52453a]/40 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-[#a63d3d] to-[#bd4f4f] rounded-full" style={{ width: `${monster.stress}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Side: Training Action HUD Card */}
                <div className="absolute right-4 top-24 w-72 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-4">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">🏋️ ACTION COMMANDS</h3>
                  
                  <div className="space-y-2">
                    <div className="text-[9px] text-gray-500 font-bold tracking-wider font-mono">LIGHT WORK (軽修行)</div>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        { id: "STUDY", name: "学問 (Study)", effects: "INT+ / POW-", type: "STUDY" },
                        { id: "BUILD", name: "ビルド (Build)", effects: "DEF+ / SPD-", type: "BUILD" },
                        { id: "DEBUG", name: "デバッグ (Debug)", effects: "ACC+ / LIF-", type: "DEBUG" },
                        { id: "REFACTOR", name: "リファクタ (Ref)", effects: "SPD+ / DEF-", type: "REFACTOR" }
                      ].map((cmd) => (
                        <button
                          key={cmd.id}
                          onClick={() => handleTrain(cmd.type as any)}
                          disabled={isActionActive}
                          className="py-2.5 bg-[#130d0a]/60 border border-[#52453a]/60 hover:border-[#dfb73c] text-[#f6ece2] rounded-xl font-mono text-xs text-left px-3.5 flex justify-between items-center transition-all disabled:opacity-50 cursor-pointer active:translate-y-0.5"
                        >
                          <span className="font-bold">{cmd.name}</span>
                          <span className="text-[9px] text-[#dfb73c]/90 font-bold shrink-0">{cmd.effects}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[#52453a]/30">
                    <div className="text-[9px] text-gray-500 font-bold tracking-wider font-mono">HEAVY WORK & REST (重修行 & 休養)</div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => handleTrain("HACKATHON")}
                        disabled={isActionActive}
                        className="py-2.5 bg-[#130d0a]/60 border border-[#52453a]/60 hover:border-[#bd4f4f] text-[#f6ece2] rounded-xl font-mono text-[10px] flex flex-col justify-center items-center transition-all disabled:opacity-50 cursor-pointer active:translate-y-0.5"
                      >
                        <span className="font-bold text-[#bd4f4f]">ハッカソン</span>
                        <span className="text-[8px] text-gray-500 mt-0.5 font-bold">POW/INT</span>
                      </button>
                      <button
                        onClick={() => handleTrain("DEPLOY")}
                        disabled={isActionActive}
                        className="py-2.5 bg-[#130d0a]/60 border border-[#52453a]/60 hover:border-[#4e7ec0] text-[#f6ece2] rounded-xl font-mono text-[10px] flex flex-col justify-center items-center transition-all disabled:opacity-50 cursor-pointer active:translate-y-0.5"
                      >
                        <span className="font-bold text-[#4e7ec0]">デプロイ</span>
                        <span className="text-[8px] text-gray-500 mt-0.5 font-bold">LIF/DEF</span>
                      </button>
                      <button
                        onClick={handleRest}
                        disabled={isActionActive}
                        className="py-2.5 bg-[#4a6b40]/60 border border-[#5b844f] hover:border-[#dfb73c] text-[#d6f0cd] rounded-xl font-mono text-[10px] font-bold flex flex-col justify-center items-center transition-all disabled:opacity-50 cursor-pointer active:translate-y-0.5"
                      >
                        <span>休養 (Rest)</span>
                        <span className="text-[8px] text-[#a1d691] mt-0.5">RECOVER</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* 2. STATUS FLOATING HUD */}
            {ranchSubScreen === "STATUS" && (
              <>
                {/* Left Side: Repo info HUD */}
                <div className="absolute left-4 top-24 w-64 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-4">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">💾 DATABASE RECORD</h3>
                  
                  <div className="space-y-2.5 text-xs font-mono">
                    <div className="bg-[#130d0a]/60 border border-[#52453a]/30 rounded-lg p-2.5 space-y-2">
                      <div className="flex justify-between border-b border-[#52453a]/20 pb-1">
                        <span className="text-gray-400">成長タイプ:</span>
                        <span className="text-white font-bold">
                          {monster.growthType === "EARLY" ? "早熟 (Early)" : monster.growthType === "LATE" ? "晩成 (Late)" : "普通 (Normal)"}
                        </span>
                      </div>
                      <div className="flex justify-between border-b border-[#52453a]/20 pb-1">
                        <span className="text-gray-400">稼働寿命:</span>
                        <span className="text-white font-bold">{monster.age} 週 / {monster.lifespan} 週</span>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-gray-400 mb-0.5">登録元リポジトリ:</span>
                        <span className="text-[#dfb73c] font-bold truncate text-[11px]" title={monster.repoName}>
                          {monster.repoName}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Side: Parameters HUD Card */}
                <div className="absolute right-4 top-24 w-80 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-3">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">📊 PARAMETERS</h3>
                  
                  <div className="bg-[#130d0a]/60 border border-[#52453a]/30 rounded-xl p-3 space-y-3 text-xs font-mono">
                    {[
                      { name: "LIF (ライフ)", val: monster.stats.lif, max: monster.maxStats.lif, color: "from-[#418c5e] to-[#59ab76]" },
                      { name: "POW (ちから)", val: monster.stats.pow, max: monster.maxStats.pow, color: "from-[#b53c3c] to-[#cc4e4e]" },
                      { name: "INT (かしこさ)", val: monster.stats.int, max: monster.maxStats.int, color: "from-[#3b6ba6] to-[#4e7ec0]" },
                      { name: "ACC (命中)", val: monster.stats.acc, max: monster.maxStats.acc, color: "from-[#c99434] to-[#dfa73c]" },
                      { name: "DEF (丈夫さ)", val: monster.stats.def, max: monster.maxStats.def, color: "from-[#a66538] to-[#bd7848]" },
                      { name: "SPD (回避)", val: monster.stats.spd, max: monster.maxStats.spd, color: "from-[#7c4ea6] to-[#925ec0]" },
                    ].map((st) => (
                      <div key={st.name} className="grid grid-cols-12 items-center gap-2">
                        <div className="col-span-4 text-[10px] font-bold text-gray-400">{st.name}</div>
                        <div className="col-span-2 text-right font-extrabold text-white pr-1">
                          {st.val}
                        </div>
                        <div className="col-span-4 h-1.5 bg-[#130d0a] rounded-full overflow-hidden">
                          <div className={`h-full bg-gradient-to-r ${st.color}`} style={{ width: `${(st.val / 999) * 100}%` }}></div>
                        </div>
                        <div className="col-span-2 text-[9px] text-gray-500 text-right">
                          /{st.max}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 3. CARE FLOATING HUD */}
            {ranchSubScreen === "CARE" && (
              <>
                {/* Left Side: Vitals HUD */}
                <div className="absolute left-4 top-24 w-64 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-4">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">🍵 REFRESH VITAL</h3>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex justify-between border-b border-[#52453a]/20 pb-1"><span className="text-gray-400">疲労度:</span><span className="text-white font-bold">{monster.fatigue} / 100</span></div>
                    <div className="flex justify-between border-b border-[#52453a]/20 pb-1"><span className="text-gray-400">ストレス:</span><span className="text-white font-bold">{monster.stress} / 100</span></div>
                  </div>
                </div>

                {/* Right Side: Care Options HUD Card */}
                <div className="absolute right-4 top-24 w-80 bg-[#2b241e]/85 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-3">
                  <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] uppercase">🍵 WEEKLY CARE</h3>
                  <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: "COFFEE", name: "☕ コーヒー (Hot Coffee)", desc: "疲労を抑え、ストレスも少し緩和。", effect: "-8疲 / -8ス", bg: "bg-[#130d0a]/60 border border-[#52453a]/60 hover:border-[#dfb73c]" },
                      { id: "ENERGY_DRINK", name: "⚡ エナジードリンク (Energy)", desc: "疲労を大幅回復するがストレス増加。", effect: "-35疲 / +18ス", bg: "bg-[#20293a]/45 border border-[#3b4e70]/60 hover:border-[#dfb73c]" },
                      { id: "PIZZA", name: "🍕 ピザ (Pizza Party)", desc: "ストレスを大きく消去するがINT微減。", effect: "-10疲 / -25ス", bg: "bg-[#3f2a1b]/45 border border-[#5e3f28]/60 hover:border-[#dfb73c]" },
                      { id: "CODE_REVIEW", name: "🔍 コードレビュー (Review)", desc: "ストレス微増するが、忠誠心が急増。", effect: "+15忠 / +8ス", bg: "bg-[#132c30]/45 border border-[#1f4a50]/60 hover:border-[#dfb73c]" }
                    ].map((fd) => (
                      <button
                        key={fd.id}
                        onClick={() => handleFeed(fd.id as any)}
                        disabled={isActionActive}
                        className={`p-2.5 ${fd.bg} text-left font-mono rounded-xl flex justify-between items-center transition-all disabled:opacity-50 cursor-pointer text-white`}
                      >
                        <div>
                          <div className="font-extrabold text-[11px]">{fd.name}</div>
                          <div className="text-[9px] text-gray-400 leading-none mt-0.5">{fd.desc}</div>
                        </div>
                        <span className="text-[9px] bg-[#1d1611]/80 text-[#dfb73c] px-2 py-0.5 rounded border border-[#dfb73c]/30 font-bold shrink-0">
                          {fd.effect}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* 4. VIEW FLOATING HUD (MINIMALIST) */}
            {ranchSubScreen === "VIEW" && (
              <>
                {/* Bottom Right: Floating repo metadata card */}
                <div className="absolute right-4 bottom-24 w-80 bg-[#2b241e]/90 border border-[#52453a] rounded-2xl p-4 shadow-xl space-y-2">
                  <div className="text-[9px] text-[#dfb73c] font-extrabold tracking-widest uppercase">💾 METADATA DISPLAY</div>
                  <h3 className="text-xs font-bold text-white truncate font-mono">@{monster.repoOwner}/{monster.repoName}</h3>
                  <div className="grid grid-cols-3 gap-1 bg-[#130d0a]/60 p-2 rounded-lg text-[9px] font-mono text-gray-300">
                    <div>Lang: <span className="text-[#dfb73c]">{monster.language}</span></div>
                    <div>⭐: {monster.stars}</div>
                    <div>🍴: {monster.forks}</div>
                  </div>
                  {monster.description && (
                    <p className="text-[9px] text-gray-400 italic font-mono line-clamp-2 leading-relaxed mt-1">
                      {monster.description}
                    </p>
                  )}
                </div>
              </>
            )}

            {/* 5. LOG HISTORY FLOATING HUD */}
            {ranchSubScreen === "LOG" && (
              <div className="absolute left-4 top-24 bottom-24 w-[420px] bg-[#2b241e]/90 border border-[#52453a] rounded-2xl p-4 shadow-xl flex flex-col">
                <h3 className="text-[10px] font-bold font-mono tracking-widest text-[#dfb73c] mb-2 uppercase shrink-0">
                  📜 ACTIVITY HISTORY (システムログ履歴)
                </h3>
                <div className="flex-1 bg-[#130d0a]/80 p-3 border border-[#52453a]/30 rounded-xl overflow-y-auto text-xs font-mono text-gray-300 space-y-2 scrollbar-thin select-text">
                  {logs.length === 0 ? (
                    <div className="text-center text-gray-500 py-12">ログはまだありません</div>
                  ) : (
                    logs.map((log, idx) => (
                      <div key={idx} className="leading-relaxed border-b border-white/5 pb-1.5 whitespace-pre-line text-gray-200">
                        <span className="text-[#dfb73c] mr-1.5">&gt;&gt;</span>
                        {log}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* 5D. SUB-SCREEN INTERACTION LOG STREAM (SUBTITLE SYSTEM) */}
            {/* Direct overlay stream at the bottom center, right above the tab menu */}
            {logs.length > 0 && (
              <div className="absolute bottom-20 left-4 right-4 z-10 pointer-events-none">
                <div className="max-w-xl mx-auto bg-[#130d0a]/85 border-y border-[#52453a]/40 py-1.5 px-4 text-center rounded font-mono text-[10px] text-[#dfb73c] shadow-lg">
                  <span className="text-[#dfb73c] mr-1.5 font-bold">[LOG]</span>
                  {logs[0]}
                </div>
              </div>
            )}

            {/* 5E. BOTTOM FLOATING NAVIGATION BAR */}
            <div className="absolute bottom-4 left-4 right-4 z-20">
              <div className="max-w-2xl mx-auto bg-[#1d1611]/90 border border-[#52453a] p-1.5 rounded-2xl shadow-xl">
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { id: "TRAIN", label: "🏋️ 育成", color: "hover:bg-[#dfb73c]/10 hover:text-[#dfb73c]" },
                    { id: "STATUS", label: "📊 状態", color: "hover:bg-[#dfb73c]/10 hover:text-[#dfb73c]" },
                    { id: "CARE", label: "🍵 ケア", color: "hover:bg-[#dfb73c]/10 hover:text-[#dfb73c]" },
                    { id: "VIEW", label: "🔎 鑑賞", color: "hover:bg-[#dfb73c]/10 hover:text-[#dfb73c]" },
                    { id: "LOG", label: "📜 履歴", color: "hover:bg-[#dfb73c]/10 hover:text-[#dfb73c]" }
                  ].map((tb) => (
                    <button
                      key={tb.id}
                      onClick={() => { playSelect(); setRanchSubScreen(tb.id as any); }}
                      className={`py-2.5 font-extrabold font-mono text-xs md:text-sm border cursor-pointer transition-all rounded-xl ${
                        ranchSubScreen === tb.id
                          ? "bg-[#dfb73c] text-[#1d1611] border-transparent shadow-sm"
                          : `bg-[#130d0a]/60 text-gray-400 border-[#52453a]/30 ${tb.color}`
                      }`}
                    >
                      {tb.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

          </div>
        )}

        {/* --- 6. RETIREMENT SUCCESS SCREEN --- */}
        {screen === "RETIRED" && (
          <div className="w-full max-w-lg bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 flex flex-col items-center justify-between text-center min-h-[400px] shadow-2xl select-none">
            <div className="space-y-4 w-full">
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
                  <div>【称号】: <span className="text-[#dfb73c] font-bold">{hallOfFame[0].title}</span></div>
                  <div>【種族】: <span className="text-gray-300">{hallOfFame[0].species} ({hallOfFame[0].language})</span></div>
                  <div>【稼働】: <span className="text-gray-300">{hallOfFame[0].age} 週間</span></div>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-[10px] text-[#e5c158] border-t border-[#52453a]/25 mt-2">
                    <div>LIF: {hallOfFame[0].stats.lif}</div>
                    <div>POW: {hallOfFame[0].stats.pow}</div>
                    <div>INT: {hallOfFame[0].stats.int}</div>
                    <div>ACC: {hallOfFame[0].stats.acc}</div>
                    <div>DEF: {hallOfFame[0].stats.def}</div>
                    <div>SPD: {hallOfFame[0].stats.spd}</div>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => { playConfirm(); setScreen("TITLE"); }}
              className="mt-6 w-full py-3 bg-gradient-to-r from-[#dfb73c] to-[#caa031] text-[#1d1611] font-mono text-xs font-extrabold rounded-lg cursor-pointer transition-all shadow-md active:translate-y-0.5"
            >
              BACK TO SYSTEM TITLE
            </button>
          </div>
        )}

        {/* --- 7. MONSTER DEATH / REPO RETRIEVAL SCREEN --- */}
        {screen === "DEAD" && (
          <div className="w-full max-w-lg bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-8 flex flex-col items-center justify-between text-center min-h-[400px] shadow-2xl select-none">
            <div className="space-y-4 w-full">
              <h2 className="text-xl font-bold text-[#a63d3d] tracking-wider font-mono">FATAL ERROR: DEALLOCATED</h2>
              <div className="w-20 h-20 text-6xl mx-auto my-4 grayscale opacity-60">💀</div>
              <p className="text-sm font-mono leading-relaxed text-gray-300">
                モンスターは寿命を迎え、プログラムがコンパイルエラーとなりました。<br/>
                そのコードはメモリから解放され、リポジトリの海へと還っていきました。
              </p>
              <div className="text-[11px] text-red-300 font-mono leading-normal bg-[#130d0a]/90 p-3 rounded-lg border border-[#8e3c3c]/40 max-w-sm mx-auto text-left space-y-0.5 shadow-inner">
                <div>$ git push origin master --force</div>
                <div>Everything up-to-date.</div>
                <div className="text-gray-500 mt-1">Deconstructing old binaries... Memory freed.</div>
              </div>
            </div>

            <button
              onClick={() => { playConfirm(); setScreen("TITLE"); }}
              className="mt-6 w-full py-3 bg-[#722f2f] hover:bg-[#8e3c3c] border border-[#8e3c3c] text-white font-mono text-xs font-extrabold rounded-lg cursor-pointer transition-all shadow-md active:translate-y-0.5"
            >
              BACK TO SYSTEM TITLE
            </button>
          </div>
        )}

        {/* --- 8. HALL OF FAME (HOF) SCREEN --- */}
        {screen === "HOF" && (
          <div className="w-full max-w-2xl bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col h-[520px] shadow-2xl select-none">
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
                onClick={() => { playCancel(); setScreen("TITLE"); }}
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
                  記録を全消去 (CLEAR ALL RECORDS)
                </button>
              )}
            </div>
          </div>
        )}

        {/* --- 9. HELP / MANUAL SCREEN --- */}
        {screen === "HELP" && (
          <div className="w-full max-w-2xl bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 flex flex-col h-[520px] shadow-2xl select-none">
            <h2 className="text-lg font-bold text-[#dfb73c] mb-4 text-center tracking-wider font-mono">📖 SYSTEM MANUAL (遊び方説明書)</h2>

            <div className="flex-1 bg-[#130d0a]/80 border border-[#52453a]/60 rounded-xl p-4 overflow-y-auto space-y-4 font-mono text-xs leading-relaxed text-gray-300 scrollbar-thin shadow-inner">
              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">1. モンスター誕生 (再生)</h3>
                <p>
                  GitHubアカウントでOAuthログインするか、ユーザー名でのパブリック検索、または「モックCD」を選択します。<br/>
                  ログインをすると、ご自身が所有しているプライベートを含むリポジトリ（円盤石）からモンスターを誕生させることができます。<br/>
                  リポジトリの各種情報（言語、スター数、サイズなど）に基づき、モンスターの基本ステータスや属性、カラー、成長タイプ（早熟・普通・晩成）が完全決定論的に算出されます。
                </p>
              </div>

              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">2. 育成サイクル</h3>
                <p>
                  1週間単位で指示を出します。<br/>
                  ・<strong>軽修行 (Light Work)</strong>: 特定能力を上昇させますが、対立能力が少し低下します。疲労/ストレスは軽度。<br/>
                  ・<strong>重修行 (Hard Work)</strong>: 2つの能力を大きく上昇させますが、対立能力が低下します。疲労/ストレスは重度。<br/>
                  ・<strong>休養 (Rest)</strong>: サーバーをスリープさせ、疲労を大きく軽減し、ストレスも下げます。<br/>
                  ・<strong>差し入れ / ケア</strong>: コーヒーやエナジードリンクなどを与えて、疲労やストレス、忠誠度を調整します。
                </p>
              </div>

              <div>
                <h3 className="text-[#e5c158] font-extrabold border-b border-[#52453a]/30 pb-1.5 mb-2">3. 疲労とストレスの悪影響</h3>
                <p>
                  疲労やストレスが高すぎると、修行のサボりが発生しやすくなり、寿命が急速に削られます。<br/>
                  疲労が100に達するとモンスターが過労死（システム崩壊）する恐れがあるので、適度な休養とエナジー管理が鍵を握ります。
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
                onClick={() => { playCancel(); setScreen("TITLE"); }}
                className="text-xs text-[#a69688] hover:text-white cursor-pointer bg-transparent border-0 font-mono font-bold"
              >
                ◀ BACK TO TITLE
              </button>
            </div>
          </div>
        )}

      </main>

      {/* Floating sound status bar */}
      <footer className="py-2.5 text-center text-[9px] text-[#a69688] bg-[#130d0a] select-none font-mono shrink-0 border-t border-[#52453a]/20 uppercase tracking-widest">
        SYSTEM SIMULATION POWERED BY REACT + VITE + TAILWIND CSS | AUDIO SYNTHESIZED ENGINE
      </footer>

      {/* System Menu Overlay Modal */}
      {isMenuOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#2b241e]/95 border border-[#52453a] rounded-2xl p-6 relative text-center shadow-2xl select-none">
            <h2 className="text-sm font-bold font-mono tracking-widest text-[#dfb73c] mb-4 border-b border-[#52453a]/40 pb-3 select-none uppercase">SYSTEM OPTION PANEL</h2>
            
            <div className="space-y-3 font-mono text-xs">
              <button
                onClick={() => { playConfirm(); setScreen("HELP"); setIsMenuOpen(false); }}
                className="w-full py-2.5 bg-[#130d0a]/60 hover:bg-[#3d332b]/60 border border-[#52453a]/60 hover:border-[#dfb73c] transition-all cursor-pointer text-left px-4 flex justify-between items-center text-gray-200 hover:text-white rounded-lg font-bold"
              >
                <span>📖 遊び方説明書 (HOW TO PLAY)</span>
                <span className="text-[#dfb73c]">▶</span>
              </button>

              <button
                onClick={() => { playConfirm(); setScreen("HOF"); setIsMenuOpen(false); }}
                className="w-full py-2.5 bg-[#130d0a]/60 hover:bg-[#3d332b]/60 border border-[#52453a]/60 hover:border-[#dfb73c] transition-all cursor-pointer text-left px-4 flex justify-between items-center text-gray-200 hover:text-white rounded-lg font-bold"
              >
                <span>🏆 殿堂入り一覧 (HALL OF FAME)</span>
                <span className="text-[#dfb73c]">▶</span>
              </button>

              {/* Sound Controls nested inside system menu */}
              <div className="border border-[#52453a]/50 rounded-xl p-3 bg-black/30 space-y-3 text-left">
                <div className="text-[9px] font-bold text-[#dfb73c] tracking-widest select-none font-mono uppercase">SOUND SETTINGS</div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>効果音 (SFX)</span>
                  <button
                    onClick={handleMuteToggle}
                    className="px-3 py-1.5 border border-[#52453a]/40 bg-[#1d1611] hover:bg-[#3d332b] text-[10px] cursor-pointer text-white font-bold rounded"
                  >
                    {isMuted ? "OFF (Muted)" : "ON (Active)"}
                  </button>
                </div>
                <div className="flex justify-between items-center text-gray-300">
                  <span>BGM 音楽 (BGM)</span>
                  <button
                    onClick={toggleBgm}
                    className={`px-3 py-1.5 border text-[10px] cursor-pointer font-bold rounded ${
                      isBgmOn ? "bg-[#dfb73c] text-[#1d1611] border-transparent" : "bg-[#1d1611] text-white border-[#52453a]/40 hover:bg-[#3d332b]"
                    }`}
                  >
                    {isBgmOn ? "ON (Play)" : "OFF (Stop)"}
                  </button>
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
                  className="w-full py-2.5 bg-[#722f2f]/30 border border-[#8e3c3c]/50 hover:bg-[#722f2f]/50 hover:border-[#8e3c3c] transition-all cursor-pointer text-left px-4 flex justify-between items-center text-red-200 font-bold rounded-lg"
                >
                  <span>⚠️ 最初に戻る (ABANDON GAME)</span>
                  <span className="text-red-400">▶</span>
                </button>
              )}
            </div>

            <button
              onClick={() => { playCancel(); setIsMenuOpen(false); }}
              className="mt-6 w-full py-2.5 bg-[#dfb73c] text-[#1d1611] font-bold font-mono text-xs rounded-lg cursor-pointer hover:bg-[#e5c158] transition-colors"
            >
              CLOSE MENU
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
