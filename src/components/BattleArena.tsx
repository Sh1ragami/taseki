import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crosshair,
  ExternalLink,
  FileCode2,
  FileJson,
  FileText,
  Files,
  Folder,
  FolderOpen,
  GitBranch,
  Lightbulb,
  MessageSquare,
  Minimize2,
  Radar,
  Search,
  Settings,
  Sparkles,
  Star,
  Timer,
  Zap,
} from "lucide-react";
import { getModelPathForLanguage, type Monster } from "../utils/monster";
import {
  RIVAL_ROSTER,
  buildRivalMonster,
  getTotalStats,
} from "../utils/battle";
import type { BattleRecord, CupId, RivalEntry } from "../utils/battle";
import {
  CATEGORY_META,
  buildExploreMapForRival,
  fetchRandomOssRival,
} from "../utils/repoExplorer";
import type { ExploreTarget, RepoExploreMap } from "../utils/repoExplorer";
import {
  EDITOR_THEMES,
  loadEditorPrefs,
  saveEditorPrefs,
} from "../utils/editorPrefs";
import type { EditorPrefs, EditorThemeId, EditorThemePalette } from "../utils/editorPrefs";
import { MarkdownViewer } from "./MarkdownViewer";
import { MonsterRenderer, renderMonsterModelThumbnail } from "./MonsterRenderer";
import { LiveCodeDuel } from "./LiveCodeDuel";
import { getBattleArtById, type BattleArtId } from "../utils/battleArts";
import { audio } from "../utils/audio";

interface BattleArenaProps {
  monster: Monster;
  battleRecord: BattleRecord;
  isMuted: boolean;
  equippedBattleArt?: BattleArtId;
  onBattleComplete: (result: {
    won: boolean;
    rival: RivalEntry;
    rewardGold: number;
    rewardRp: number;
    popularityGain: number;
    dropItem?: "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA";
  }) => void;
  onGoPromote: () => void;
  onClose: () => void;
}

type ArenaPhase = "LOBBY" | "MATCHING" | "BRIEFING" | "FIGHTING" | "FINISHER" | "RESULT" | "LIVE_CODE";

const CUP_RANK_LABELS: Record<CupId, string> = {
  BRONZE: "D ブロンズ",
  SILVER: "C シルバー",
  GOLD: "B ゴールド",
  LEGEND: "S レジェンド",
};

const MATCH_DURATION_SEC = 60;

/** Lightweight zero-dependency theme-aware syntax highlighter for any code line */
function renderHighlightedLine(line: string, palette: EditorThemePalette): React.ReactNode {
  if (!line) return " ";
  const trimmed = line.trimStart();
  if (trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
    return <span style={{ color: palette.comment }} className="italic">{line}</span>;
  }
  if (/^\[[^\]]+\]\s*$/.test(trimmed)) {
    return <span style={{ color: palette.type }} className="font-bold">{line}</span>;
  }

  const tokenRe =
    /(\/\/.*$|#.*$|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:import|export|from|const|let|var|function|async|await|return|if|else|for|of|in|while|match|pub|fn|struct|impl|mod|use|def|class|try|catch|throw|new|type|interface|as|mut|self|true|false|null|undefined|None|and|or|not)\b|\b(?:string|number|boolean|void|any|unknown|usize|u64|f64|str|list|int|bool|Vec|Self|String|Map|Set|Promise|FastAPI|BaseModel)\b|\b\d+(?:\.\d+)?\b|[A-Za-z_]\w*(?=\s*\())/g;

  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let k = 0;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > lastIdx) {
      nodes.push(<span key={k++}>{line.slice(lastIdx, m.index)}</span>);
    }
    const tok = m[0];
    let color = palette.text;
    let isItalic = false;
    if (tok.startsWith("//") || tok.startsWith("#")) {
      color = palette.comment;
      isItalic = true;
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) {
      color = palette.string;
    } else if (/^\d/.test(tok)) {
      color = palette.number;
    } else if (
      /^(import|export|from|return|if|else|for|of|in|while|match|try|catch|throw|await|async)$/.test(tok)
    ) {
      color = palette.keywordCtrl;
    } else if (
      /^(const|let|var|function|pub|fn|struct|impl|mod|use|def|class|new|type|interface|as|mut|self|true|false|null|undefined|None|and|or|not)$/.test(
        tok
      )
    ) {
      color = palette.keywordDecl;
    } else if (
      /^(string|number|boolean|void|any|unknown|usize|u64|f64|str|list|int|bool|Vec|Self|String|Map|Set|Promise|FastAPI|BaseModel)$/.test(
        tok
      )
    ) {
      color = palette.type;
    } else {
      color = palette.func;
    }
    nodes.push(
      <span key={k++} style={{ color }} className={isItalic ? "italic" : undefined}>
        {tok}
      </span>
    );
    lastIdx = m.index + tok.length;
  }

  if (lastIdx < line.length) {
    nodes.push(<span key={k++}>{line.slice(lastIdx)}</span>);
  }
  return nodes;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  monster,
  battleRecord,
  isMuted,
  equippedBattleArt = "cyber_slash",
  onBattleComplete,
  onGoPromote,
  onClose,
}) => {
  const activeArt = useMemo(() => getBattleArtById(equippedBattleArt), [equippedBattleArt]);
  const [phase, setPhase] = useState<ArenaPhase>("LOBBY");
  const [arenaMode, setArenaMode] = useState<"RANDOM_OSS" | "RANKED">("RANDOM_OSS");
  const [ossLangFilter, setOssLangFilter] = useState<string>("ALL");
  const [ossMinStars, setOssMinStars] = useState<number>(500);
  const [matchingStage, setMatchingStage] = useState<"SEARCHING" | "FOUND">("SEARCHING");
  const [matchSearchSec, setMatchSearchSec] = useState<number>(0);
  const [readmeSecondsLeft, setReadmeSecondsLeft] = useState<number>(15);
  const [readmeTimerPaused, setReadmeTimerPaused] = useState<boolean>(false);
  const [isReceptionOpen, setIsReceptionOpen] = useState(false);
  const [isEditorPrefsOpen, setIsEditorPrefsOpen] = useState(false);
  const [editorPrefs, setEditorPrefs] = useState<EditorPrefs>(() => loadEditorPrefs());
  const [isFindOpen, setIsFindOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [findQuery, setFindQuery] = useState("");
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const [hoveredLobbyTile, setHoveredLobbyTile] = useState<"RANDOM" | "RANKED" | "CUSTOM" | "EDITOR" | "LIVE_CODE">("RANDOM");
  const [ruleHelpMode, setRuleHelpMode] = useState<"RANDOM" | "RANKED" | "CUSTOM" | "LIVE_CODE" | null>(null);
  const [countdownNum, setCountdownNum] = useState<number | "GO" | null>(null);
  const [briefingAutoSec, setBriefingAutoSec] = useState<number>(10);
  const [exitConfirmMode, setExitConfirmMode] = useState<"CANCEL_MATCH" | "FORFEIT" | null>(null);
  const [resultTab, setResultTab] = useState<"README" | "REPORT">("README");

  const editorPalette = EDITOR_THEMES[editorPrefs.theme] || EDITOR_THEMES.dark_plus;

  const updateEditorPrefs = (patch: Partial<EditorPrefs>) => {
    setEditorPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveEditorPrefs(next);
      return next;
    });
  };
  const [selectedCup, setSelectedCup] = useState<CupId>("BRONZE");
  const [selectedRival, setSelectedRival] = useState<RivalEntry>(RIVAL_ROSTER[0]);
  const [customRepoInput, setCustomRepoInput] = useState("");
  const [isLoadingCustom, setIsLoadingCustom] = useState(false);
  const [customError, setCustomError] = useState("");

  // 60s Exploration Duel State
  const [isLoadingMap, setIsLoadingMap] = useState(false);
  const [exploreMap, setExploreMap] = useState<RepoExploreMap | null>(null);
  const [activeFilePath, setActiveFilePath] = useState<string>("");
  const [timeLeft, setTimeLeft] = useState<number>(MATCH_DURATION_SEC);
  const [playerScore, setPlayerScore] = useState<number>(0);
  const [rivalScore, setRivalScore] = useState<number>(0);
  const [foundTargetIds, setFoundTargetIds] = useState<string[]>([]);
  const [aiRadarUsed, setAiRadarUsed] = useState<boolean>(false);
  const [aiRadarFilePath, setAiRadarFilePath] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "hit" | "miss" | "info";
    text: string;
  } | null>(null);
  const [playerAnim, setPlayerAnim] = useState<"idle" | "work" | "dead">("idle");
  const [rivalAnim, setRivalAnim] = useState<"idle" | "work" | "dead">("idle");
  const [rivalHitFlash, setRivalHitFlash] = useState(false);
  const [skirmishStep, setSkirmishStep] = useState<0 | 1 | 2 | 3>(0);
  const [duelAction, setDuelAction] = useState<{
    type: "PLAYER_SPECIAL" | "RIVAL_COUNTER";
    title: string;
    damageText: string;
    id: number;
  } | null>(null);
  const duelActionTimerRef = useRef<number | null>(null);
  const [finisherStep, setFinisherStep] = useState<"CUTIN" | "STRIKE" | "KO" | "BANNER">("CUTIN");
  const finisherTimersRef = useRef<number[]>([]);

  // Result & Post-Match Exchange State
  const [battleOutcome, setBattleOutcome] = useState<{
    won: boolean;
    playerScore: number;
    rivalScore: number;
    foundIds: string[];
    rewardGold: number;
    rewardRp: number;
    popularityGain: number;
  } | null>(null);
  const [starredState, setStarredState] = useState<"idle" | "loading" | "done">("idle");
  const [sentStamp, setSentStamp] = useState<string | null>(null);

  const matchEndedRef = useRef<boolean>(false);
  const matchTimersRef = useRef<number[]>([]);
  const playerScoreRef = useRef<number>(0);
  const rivalScoreRef = useRef<number>(0);
  const foundIdsRef = useRef<string[]>([]);

  const clearMatchTimers = () => {
    matchTimersRef.current.forEach((id) => window.clearTimeout(id));
    matchTimersRef.current = [];
  };
  useEffect(() => () => clearMatchTimers(), []);

  const cleanPlayerName = useMemo(() => {
    const raw = monster.name || monster.repoName || "PLAYER";
    if (raw.includes("/")) {
      const segs = raw.split("/").filter(Boolean);
      return segs[segs.length - 1] || raw;
    }
    return raw;
  }, [monster.name, monster.repoName]);

  useEffect(() => {
    playerScoreRef.current = playerScore;
  }, [playerScore]);

  useEffect(() => {
    rivalScoreRef.current = rivalScore;
  }, [rivalScore]);

  useEffect(() => {
    foundIdsRef.current = foundTargetIds;
  }, [foundTargetIds]);

  // Switch between upbeat Arena Lobby BGM and dramatic Battle BGM
  useEffect(() => {
    if (isMuted) return;
    if (phase === "FIGHTING") {
      audio.setZoneBgm("battle");
    } else if (phase === "LOBBY") {
      audio.setZoneBgm("arena");
    } else if (phase === "RESULT") {
      audio.setZoneBgm(null);
    }
  }, [phase, isMuted]);

  const cupRivals = useMemo(
    () => RIVAL_ROSTER.filter((r) => r.cup === selectedCup),
    [selectedCup]
  );

  const rivalMonster = useMemo(
    () => buildRivalMonster(selectedRival),
    [selectedRival]
  );

  // Pre-rendered 3D portrait data URLs (0 extra live WebGL contexts during VS cut-in & Finisher!)
  const [playerThumb, setPlayerThumb] = useState<string>("");
  const [rivalThumb, setRivalThumb] = useState<string>("");

  useEffect(() => {
    let active = true;
    const modelPath = monster.modelPath || getModelPathForLanguage(monster.language);
    renderMonsterModelThumbnail(modelPath).then((url) => {
      if (active && url) setPlayerThumb(url);
    });
    return () => {
      active = false;
    };
  }, [monster.modelPath, monster.language]);

  useEffect(() => {
    let active = true;
    const modelPath = rivalMonster.modelPath || getModelPathForLanguage(rivalMonster.language);
    renderMonsterModelThumbnail(modelPath).then((url) => {
      if (active && url) setRivalThumb(url);
    });
    return () => {
      active = false;
    };
  }, [rivalMonster.modelPath, rivalMonster.language]);

  const playerTotal = getTotalStats(monster);
  const rivalTotal = getTotalStats(rivalMonster);

  const activeFile = useMemo(
    () => exploreMap?.files.find((f) => f.path === activeFilePath) || exploreMap?.files[0] || null,
    [exploreMap, activeFilePath]
  );

  // Memoize syntax-highlighted lines so 1s timer & skirmish ticks NEVER re-run regex tokenization!
  const highlightedActiveLines = useMemo(
    () => (activeFile ? activeFile.lines.map((line) => renderHighlightedLine(line, editorPalette)) : []),
    [activeFile, editorPalette]
  );

  // Build a real nested VS Code folder tree from exploreMap.files
  type ExplorerFolderNode = {
    name: string;
    path: string;
    folders: ExplorerFolderNode[];
    files: NonNullable<typeof exploreMap>["files"];
  };

  const explorerTree = useMemo<ExplorerFolderNode | null>(() => {
    if (!exploreMap) return null;
    const root: ExplorerFolderNode = {
      name: exploreMap.repoName.toUpperCase(),
      path: "",
      folders: [],
      files: [],
    };
    const folderMap = new Map<string, ExplorerFolderNode>([["", root]]);

    const ensureFolder = (dirPath: string): ExplorerFolderNode => {
      if (folderMap.has(dirPath)) return folderMap.get(dirPath)!;
      const parts = dirPath.split("/").filter(Boolean);
      let currentPath = "";
      let parent = root;
      for (const part of parts) {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        let node = folderMap.get(currentPath);
        if (!node) {
          node = { name: part, path: currentPath, folders: [], files: [] };
          folderMap.set(currentPath, node);
          parent.folders.push(node);
        }
        parent = node;
      }
      return parent;
    };

    exploreMap.files.forEach((f) => {
      const cleanDir = f.folder && f.folder !== "/" ? f.folder.replace(/^\/+|\/+$/g, "") : "";
      const dirNode = cleanDir ? ensureFolder(cleanDir) : root;
      dirNode.files.push(f);
    });

    const sortTree = (node: ExplorerFolderNode) => {
      node.folders.sort((a, b) => a.name.localeCompare(b.name));
      node.files.sort((a, b) => a.name.localeCompare(b.name));
      node.folders.forEach(sortTree);
    };
    sortTree(root);
    return root;
  }, [exploreMap]);

  const toggleFolder = (folderPath: string) => {
    setCollapsedFolders((prev) => ({ ...prev, [folderPath]: !prev[folderPath] }));
  };

  const collapseAllFolders = () => {
    if (!explorerTree) return;
    const next: Record<string, boolean> = {};
    const walk = (node: ExplorerFolderNode) => {
      if (node.path) next[node.path] = true;
      node.folders.forEach(walk);
    };
    walk(explorerTree);
    setCollapsedFolders(next);
  };

  const renderFileIcon = (fileName: string) => {
    if (fileName.endsWith(".json")) return <FileJson className="w-3.5 h-3.5 shrink-0 text-[#cbcb41]" />;
    if (fileName.endsWith(".md") || fileName.endsWith(".txt")) return <FileText className="w-3.5 h-3.5 shrink-0 text-[#8dc149]" />;
    return <FileCode2 className="w-3.5 h-3.5 shrink-0 text-[#519aba]" />;
  };

  // PC-Native IDE Keyboard Shortcuts during FIGHTING: Ctrl+F (Find), Ctrl+B (Toggle Sidebar), 1-9 (Switch Tabs), Esc (Close Find/Modals)
  useEffect(() => {
    if (phase !== "FIGHTING" || !exploreMap) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setIsFindOpen(true);
        window.setTimeout(() => findInputRef.current?.focus(), 20);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setIsSidebarOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        if (isFindOpen) {
          setIsFindOpen(false);
          setFindQuery("");
        } else if (isEditorPrefsOpen) {
          setIsEditorPrefsOpen(false);
        }
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (exploreMap.files[idx]) {
          if (!isMuted) audio.playSelect();
          setActiveFilePath(exploreMap.files[idx].path);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, exploreMap, isFindOpen, isEditorPrefsOpen, isMuted]);

  // Auto-start countdown in BRIEFING (10s -> automatically kicks off 3-2-1 START so online matches never stall!)
  useEffect(() => {
    if (phase !== "BRIEFING" || countdownNum !== null || exitConfirmMode !== null) return;
    if (briefingAutoSec <= 0) {
      handleStartBriefingCountdown();
      return;
    }
    const id = window.setTimeout(() => {
      setBriefingAutoSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, briefingAutoSec, countdownNum, exitConfirmMode]);

  // Post-match 15s README reading timer (pausable so players can read calmly or jump right into next match)
  useEffect(() => {
    if (phase !== "RESULT" || readmeTimerPaused) return;
    if (readmeSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setReadmeSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, readmeTimerPaused, readmeSecondsLeft]);

  const clearFinisherTimers = () => {
    finisherTimersRef.current.forEach((id) => window.clearTimeout(id));
    finisherTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearFinisherTimers();
    };
  }, []);

  const skipFinisherToResult = () => {
    clearFinisherTimers();
    setPhase("RESULT");
  };

  const finishMatch = (finalPlayerScore: number, finalRivalScore: number, finalFoundIds: string[]) => {
    if (matchEndedRef.current) return;
    matchEndedRef.current = true;

    const won = finalPlayerScore >= finalRivalScore && finalFoundIds.length > 0;
    const rewardGold = won
      ? selectedRival.rewardGold
      : Math.max(80, Math.round(selectedRival.rewardGold * 0.35));
    const rewardRp = won ? selectedRival.rewardRp : -Math.max(4, Math.round(selectedRival.rewardRp * 0.25));
    const popularityGain = won ? 6 : 2;

    setBattleOutcome({
      won,
      playerScore: finalPlayerScore,
      rivalScore: finalRivalScore,
      foundIds: finalFoundIds,
      rewardGold,
      rewardRp,
      popularityGain,
    });
    setReadmeSecondsLeft(15);
    setReadmeTimerPaused(false);
    setFinisherStep("CUTIN");
    setPhase("FINISHER");
    if (!isMuted) {
      audio.playCutInFlash();
    }

    clearFinisherTimers();
    const tStrike = window.setTimeout(() => {
      setFinisherStep("STRIKE");
      if (!isMuted) {
        if (won) audio.playKoFinish(activeArt.id);
        else audio.playCounterHit();
      }
    }, 950);
    const tKo = window.setTimeout(() => {
      setFinisherStep("KO");
    }, 1650);
    const tBanner = window.setTimeout(() => {
      setFinisherStep("BANNER");
      if (!isMuted) {
        if (won) audio.playFanfare();
        else audio.playDefeat();
      }
      if (won) {
        confetti({
          particleCount: 95,
          spread: 82,
          origin: { y: 0.56 },
          colors: [activeArt.primaryColor, activeArt.secondaryColor, "#fde047"],
        });
      }
    }, 2350);
    const tResult = window.setTimeout(() => {
      setPhase("RESULT");
    }, 4350);
    finisherTimersRef.current = [tStrike, tKo, tBanner, tResult];

    onBattleComplete({
      won,
      rival: selectedRival,
      rewardGold,
      rewardRp,
      popularityGain,
    });
  };

  // Live 60s countdown + Rival exploration score simulation during FIGHTING
  useEffect(() => {
    if (phase !== "FIGHTING" || !exploreMap) return;

    const cupDifficulty =
      selectedRival.cup === "LEGEND"
        ? 1.15
        : selectedRival.cup === "GOLD"
        ? 0.98
        : selectedRival.cup === "SILVER"
        ? 0.82
        : 0.68;

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          finishMatch(playerScoreRef.current, rivalScoreRef.current, foundIdsRef.current);
          return 0;
        }

        // Rival discovers clues around 44s, 26s, and 10s left (pure GeoGuessr Duels pacing!)
        if (prev === 44 || prev === 26 || prev === 10) {
          const gain = Math.round((680 + Math.random() * 240) * cupDifficulty);
          setRivalScore((rs) => rs + gain);
          setRivalAnim("work");
          window.setTimeout(() => setRivalAnim("idle"), 700);
        }

        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [phase, exploreMap, selectedRival]);

  const handleSelectCup = (cup: CupId) => {
    if (!isMuted) audio.playSelect();
    setSelectedCup(cup);
    const first = RIVAL_ROSTER.find((r) => r.cup === cup);
    if (first) setSelectedRival(first);
  };

  const handleChallengeCustomRepo = async () => {
    const trimmed = customRepoInput.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
    const parts = trimmed.split("/");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      setCustomError("「owner/repo」形式で入力してください（例: vitejs/vite）");
      return;
    }
    setIsLoadingCustom(true);
    setCustomError("");
    try {
      const res = await fetch(`https://api.github.com/repos/${parts[0]}/${parts[1]}`);
      if (!res.ok) throw new Error("not found");
      const data = await res.json();
      const customRival: RivalEntry = {
        id: `custom-${data.full_name}`,
        cup: selectedCup,
        cupLabel: "カスタム潜入",
        title: "カスタム挑戦者",
        dropItem: "COFFEE",
        tagline: data.description || "GitHubから直接呼び出した公開リポジトリ！",
        repoUrl: data.html_url || `https://github.com/${parts[0]}/${parts[1]}`,
        rankPoints: Math.min(2500, Math.round(100 + Math.log10((data.stargazers_count || 1) + 1) * 420)),
        wins: Math.max(1, Math.floor((data.forks_count || 1) / 5)),
        losses: 1,
        rewardGold: 420,
        rewardRp: 24,
        repoData: {
          name: data.name || parts[1],
          owner: { login: data.owner?.login || parts[0] },
          language: data.language || "TypeScript",
          stargazers_count: data.stargazers_count || 0,
          forks_count: data.forks_count || 0,
          open_issues_count: data.open_issues_count || 0,
          commits_count: Math.max(20, Math.round((data.size || 200) / 15)),
          size: data.size || 500,
          created_at: data.created_at || "2023-01-01T00:00:00Z",
          updated_at: data.updated_at || new Date().toISOString(),
          description: data.description || "",
        },
      };
      if (!isMuted) audio.playConfirm();
      setCustomRepoInput("");
      setIsReceptionOpen(false);
      handleFindMatch(customRival);
    } catch {
      if (!isMuted) audio.playError();
      setCustomError("リポジトリを取得できませんでした。公開リポジトリ名を確認してください。");
    } finally {
      setIsLoadingCustom(false);
    }
  };

  const handleStartDuel = async (overrideRival?: RivalEntry) => {
    const targetRival = overrideRival || selectedRival;
    if (isLoadingMap) return;
    if (!isMuted) audio.playConfirm();
    setIsLoadingMap(true);
    setBattleOutcome(null);
    setStarredState("idle");
    setSentStamp(null);
    matchEndedRef.current = false;

    const map = await buildExploreMapForRival(targetRival);
    setExploreMap(map);
    setActiveFilePath(map.files[0]?.path || "");
    setTimeLeft(MATCH_DURATION_SEC);
    setPlayerScore(0);
    setRivalScore(0);
    setFoundTargetIds([]);
    setAiRadarUsed(false);
    setAiRadarFilePath(null);
    setFeedbackBanner({
      type: "info",
      text: `${map.repoFullName} に潜入完了！左のExplorerからファイルを開いてターゲット行をロックオン`,
    });
    setPlayerAnim("idle");
    setRivalAnim("idle");
    setIsLoadingMap(false);
    setPhase("FIGHTING");
  };

  /** Online Matchmaking Flow: Random OSS / Ranked Searching -> MATCH FOUND! VS Cut-in -> Launch 60s Exploration Duel */
  const handleFindMatch = async (forcedRival?: RivalEntry) => {
    clearMatchTimers();
    if (!isMuted) audio.playConfirm();

    setMatchingStage(forcedRival ? "FOUND" : "SEARCHING");
    setMatchSearchSec(0);
    setPhase("MATCHING");

    const launchWithMap = (map: RepoExploreMap) => {
      setExploreMap(map);
      setActiveFilePath(map.files[0]?.path || "");
      setTimeLeft(MATCH_DURATION_SEC);
      setPlayerScore(0);
      setRivalScore(0);
      setFoundTargetIds([]);
      setAiRadarUsed(false);
      setAiRadarFilePath(null);
      setBattleOutcome(null);
      setStarredState("idle");
      setSentStamp(null);
      matchEndedRef.current = false;
      setFeedbackBanner({
        type: "info",
        text: `${map.repoFullName} に潜入完了！左のExplorerからファイルを開いてターゲット行をロックオン`,
      });
      setCountdownNum(null);
      setBriefingAutoSec(10);
      setExitConfirmMode(null);
      setPhase("BRIEFING");
    };

    if (forcedRival) {
      setSelectedRival(forcedRival);
      const mapPromise = buildExploreMapForRival(forcedRival);
      const t = window.setTimeout(async () => {
        const map = await mapPromise;
        launchWithMap(map);
      }, 1500);
      matchTimersRef.current.push(t);
      return;
    }

    const tTick = window.setTimeout(() => setMatchSearchSec(1), 800);
    matchTimersRef.current.push(tTick);

    let chosen: RivalEntry;
    if (arenaMode === "RANDOM_OSS") {
      chosen = await fetchRandomOssRival({
        language: ossLangFilter,
        minStars: ossMinStars,
        cup: selectedCup,
      });
    } else {
      const pool = RIVAL_ROSTER.filter((r) => r.cup === selectedCup);
      chosen = pool[Math.floor(Math.random() * pool.length)] || RIVAL_ROSTER[0];
    }

    setSelectedRival(chosen);
    const mapPromise = buildExploreMapForRival(chosen);

    const tFound = window.setTimeout(() => {
      if (!isMuted) audio.playStatsUp();
      setMatchingStage("FOUND");
    }, 950);
    const tLaunch = window.setTimeout(async () => {
      const map = await mapPromise;
      launchWithMap(map);
    }, 2650);
    matchTimersRef.current.push(tFound, tLaunch);
  };

  const handleCancelMatchmaking = () => {
    clearMatchTimers();
    setCountdownNum(null);
    if (!isMuted) audio.playCancel();
    setPhase("LOBBY");
  };

  const handleStartBriefingCountdown = () => {
    if (countdownNum !== null) return;
    clearMatchTimers();
    if (!isMuted) audio.playSelect();
    setCountdownNum(3);

    matchTimersRef.current.push(
      window.setTimeout(() => {
        if (!isMuted) audio.playSelect();
        setCountdownNum(2);
      }, 650),
      window.setTimeout(() => {
        if (!isMuted) audio.playSelect();
        setCountdownNum(1);
      }, 1300),
      window.setTimeout(() => {
        if (!isMuted) audio.playConfirm();
        setCountdownNum("GO");
      }, 1950),
      window.setTimeout(() => {
        setCountdownNum(null);
        setPhase("FIGHTING");
      }, 2450)
    );
  };

  const handleTriggerAiRadar = () => {
    if (!exploreMap || aiRadarUsed || phase !== "FIGHTING") return;
    const nextUnfound = exploreMap.targets.find((t) => !foundTargetIds.includes(t.id));
    if (!nextUnfound) return;
    if (!isMuted) audio.playConfirm();
    setAiRadarUsed(true);
    setAiRadarFilePath(nextUnfound.filePath);
    setFeedbackBanner({
      type: "info",
      text: `🤖 AIレーダー反応: 「${nextUnfound.filePath}」周辺に ${nextUnfound.badge} の気配を検知！（スコア倍率 ×0.8）`,
    });
  };

  const handleInspectLine = (lineNumber: number) => {
    if (!exploreMap || !activeFile || phase !== "FIGHTING" || matchEndedRef.current) return;

    // Check if clicked line matches any unfound target in the active file (tolerance ±2 lines!)
    const hitTarget: ExploreTarget | undefined = exploreMap.targets.find(
      (t) =>
        !foundTargetIds.includes(t.id) &&
        t.filePath === activeFile.path &&
        Math.abs(lineNumber - t.targetLine) <= 2
    );

    if (hitTarget) {
      const speedBonus = Math.round(timeLeft * 8);
      const aiFactor = aiRadarFilePath === hitTarget.filePath ? 0.8 : 1.0;
      const gained = Math.round((hitTarget.baseScore + speedBonus) * aiFactor);
      const nextFound = [...foundTargetIds, hitTarget.id];
      const isFullBreach = nextFound.length === exploreMap.targets.length;
      const fullBonus = isFullBreach ? 450 : 0;
      const nextScore = playerScore + gained + fullBonus;

      if (!isMuted) audio.playSpecialAttack(activeArt.id);
      setFoundTargetIds(nextFound);
      setPlayerScore(nextScore);
      setPlayerAnim("work");
      setRivalHitFlash(true);
      if (aiRadarFilePath === hitTarget.filePath) {
        setAiRadarFilePath(null);
      }

      const specialTitle = isFullBreach
        ? `${activeArt.name}・完全突破！`
        : `${activeArt.name}！`;
      triggerDuelAction("PLAYER_SPECIAL", specialTitle, `+${gained + fullBonus} pt`, 1150);

      setFeedbackBanner({
        type: "hit",
        text: `${hitTarget.badge}「${hitTarget.label}」ロックオン！ +${gained + fullBonus}pt — ${hitTarget.explanation}`,
      });

      window.setTimeout(() => {
        setPlayerAnim("idle");
        setRivalHitFlash(false);
      }, 950);

      if (isFullBreach) {
        window.setTimeout(() => {
          finishMatch(nextScore, rivalScoreRef.current, nextFound);
        }, 1250);
      }
    } else {
      if (!isMuted) audio.playCounterHit();
      setTimeLeft((t) => Math.max(1, t - 3));
      setRivalAnim("work");
      triggerDuelAction("RIVAL_COUNTER", "相手のカウンター反撃！", "-3秒", 950);
      window.setTimeout(() => {
        setRivalAnim("idle");
      }, 850);
      setFeedbackBanner({
        type: "miss",
        text: `✕ ${activeFile.name}:${lineNumber} に反応なし！カウンター被弾（-3秒）…別の行やファイルを探そう`,
      });
    }
  };

  const triggerDuelAction = (
    type: "PLAYER_SPECIAL" | "RIVAL_COUNTER",
    title: string,
    damageText: string,
    durationMs: number
  ) => {
    if (duelActionTimerRef.current !== null) {
      window.clearTimeout(duelActionTimerRef.current);
    }
    setDuelAction({ type, title, damageText, id: Date.now() });
    duelActionTimerRef.current = window.setTimeout(() => {
      setDuelAction(null);
      duelActionTimerRef.current = null;
    }, durationMs);
  };

  // Continuous lively skirmish choreography on the right colosseum stage while coding!
  useEffect(() => {
    if (phase !== "FIGHTING") {
      setSkirmishStep(0);
      setDuelAction(null);
      return;
    }
    const id = window.setInterval(() => {
      setSkirmishStep((prev) => {
        const next = ((prev + 1) % 4) as 0 | 1 | 2 | 3;
        if ((next === 1 || next === 2 || next === 3) && !isMuted) {
          audio.playSkirmishClash(next);
        }
        return next;
      });
    }, 1250);
    return () => {
      window.clearInterval(id);
      if (duelActionTimerRef.current !== null) {
        window.clearTimeout(duelActionTimerRef.current);
        duelActionTimerRef.current = null;
      }
    };
  }, [phase]);

  const handleStarOpponentRepo = async () => {
    if (!exploreMap || starredState !== "idle") return;
    setStarredState("loading");
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("github_access_token") || localStorage.getItem("mf_github_token") || ""
        : "";

    if (token && exploreMap.repoOwner !== "local") {
      try {
        const res = await fetch(
          `https://api.github.com/user/starred/${exploreMap.repoOwner}/${exploreMap.repoName}`,
          {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
            },
          }
        );
        if (res.ok || res.status === 204) {
          if (!isMuted) audio.playFanfare();
          setStarredState("done");
          return;
        }
      } catch {
        // Fallback to opening GitHub page below
      }
    }

    if (!isMuted) audio.playConfirm();
    window.open(exploreMap.repoUrl, "_blank", "noopener,noreferrer");
    setStarredState("done");
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between overflow-hidden select-none text-white">
      {/* Arena Background */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-all duration-500"
        style={{
          backgroundImage: `url(${phase === "FIGHTING" ? "/arena-battle.jpg" : "/arena-lobby.jpg"})`,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            phase === "FIGHTING"
              ? "linear-gradient(180deg, rgba(6,12,24,0.82) 0%, rgba(8,18,32,0.86) 100%)"
              : "linear-gradient(180deg, rgba(10,16,28,0.42) 0%, rgba(8,14,26,0.18) 45%, rgba(8,14,26,0.62) 100%)",
        }}
      />

      {/* ALWAYS-ACCESSIBLE TOP-LEFT BACK / CANCEL / FORFEIT BUTTON */}
      {phase !== "RESULT" && (
        <button
          onClick={() => {
            if (!isMuted) audio.playCancel();
            if (phase === "FIGHTING") {
              setExitConfirmMode("FORFEIT");
            } else if (phase === "BRIEFING") {
              setExitConfirmMode("CANCEL_MATCH");
            } else if (phase === "MATCHING") {
              handleCancelMatchmaking();
            } else {
              onClose();
            }
          }}
          className={
            phase === "FIGHTING"
              ? "absolute top-1.5 left-2 z-50 mf-btn-blue px-3.5 pt-1 pb-2 text-xs font-black tracking-wider cursor-pointer flex items-center gap-1 text-rose-200"
              : "absolute top-3 left-4 z-50 mf-btn-blue px-5 pt-2 pb-3.5 text-sm font-black tracking-wider cursor-pointer flex items-center gap-1.5"
          }
        >
          <span>◀</span>
          <span>
            {phase === "LOBBY"
              ? "広場へ戻る"
              : phase === "MATCHING"
              ? "キャンセル"
              : phase === "BRIEFING"
              ? "対戦キャンセル"
              : "降参する"}
          </span>
        </button>
      )}

      {/* ==================== PHASE 1: CLEAN 3D LOW-POLY CARVED ARENA LOBBY ==================== */}
      {phase === "LOBBY" && (
        <div className="relative z-10 flex-1 flex flex-col justify-between w-full h-full overflow-hidden">
          {/* Gentle Warm Colosseum Vignette (No forced Smash red wash — stays 100% faithful to our 3D world!) */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(90deg, rgba(16, 12, 10, 0.62) 0%, rgba(16, 12, 10, 0.28) 52%, rgba(12, 16, 24, 0.12) 100%)",
            }}
          />

          {/* Top Minimal Header Strip (Clears Top-Left Back button cleanly) */}
          <div className="relative z-10 h-16 pl-44 pr-8 flex items-center justify-between shrink-0">
            <span className="text-2xl md:text-3xl font-black tracking-wider mf-gold-title drop-shadow-[0_4px_8px_rgba(0,0,0,0.9)]">
              闘技場
            </span>
            <div className="mf-date-box px-6 pt-1.5 pb-3 flex items-center gap-3 text-sm font-black">
              <span className="text-amber-300 font-mono">{battleRecord.rankPoints} RP</span>
              <span className="text-white/35">|</span>
              <span className="text-white">{battleRecord.wins}勝 {battleRecord.losses}敗</span>
            </div>
          </div>

          {/* MAIN BALANCED 2-COLUMN LAYOUT: [LEFT: 3D CARVED PLAQUE STACK] | [RIGHT: HERO 3D MONSTER] */}
          <div className="relative z-10 flex-1 min-h-0 grid grid-cols-12 gap-8 items-center px-10 md:px-16 py-2">
            {/* LEFT (7 cols): Crisp Aligned 3D Low-Poly Carved Plaques (Zero overflow, zero clutter!) */}
            <div className="col-span-7 flex flex-col gap-3.5 max-w-[560px] w-full">
              {/* 1. GIANT HERO 3D CRIMSON-GOLD PLAQUE: ランダムOSS戦 */}
              <div
                onMouseEnter={() => {
                  setHoveredLobbyTile("RANDOM");
                  setArenaMode("RANDOM_OSS");
                }}
                onClick={() => {
                  setArenaMode("RANDOM_OSS");
                  handleFindMatch();
                }}
                role="button"
                tabIndex={0}
                className={`w-full h-[124px] px-11 flex items-center justify-between gap-3 cursor-pointer select-none transition-all duration-150 ${
                  hoveredLobbyTile === "RANDOM"
                    ? "brightness-115 drop-shadow-[0_0_16px_rgba(253,224,71,0.5)]"
                    : "hover:brightness-110 drop-shadow-[0_10px_16px_rgba(0,0,0,0.65)]"
                }`}
                style={{
                  background: "url('/ui/arena-tile-hero.png') center / 100% 100% no-repeat",
                }}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <Crosshair className="w-10 h-10 text-amber-200 drop-shadow-[0_3px_4px_rgba(0,0,0,0.85)] shrink-0" />
                  <span
                    className="text-3xl md:text-4xl font-black tracking-wide text-white whitespace-nowrap"
                    style={{
                      textShadow:
                        "-2px -2px 0 #1a0606, 2px -2px 0 #1a0606, -2px 2px 0 #1a0606, 2px 2px 0 #1a0606, 0 4px 8px rgba(0,0,0,0.85)",
                    }}
                  >
                    ランダムOSS戦
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isMuted) audio.playSelect();
                    setRuleHelpMode("RANDOM");
                  }}
                  className="w-9 h-9 rounded-full bg-black/60 hover:bg-amber-400 hover:text-black border-2 border-amber-300 text-amber-200 font-black text-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  title="ランダムOSS戦のルールを見る"
                >
                  ?
                </button>
              </div>

              {/* 2. 3D BRONZE-STONE PLAQUE: リーグ戦 */}
              <div
                onMouseEnter={() => {
                  setHoveredLobbyTile("RANKED");
                  setArenaMode("RANKED");
                }}
                onClick={() => {
                  setArenaMode("RANKED");
                  handleFindMatch();
                }}
                role="button"
                tabIndex={0}
                className={`w-full h-[84px] px-11 flex items-center justify-between gap-3 cursor-pointer select-none transition-all duration-150 ${
                  hoveredLobbyTile === "RANKED"
                    ? "brightness-120 drop-shadow-[0_0_12px_rgba(253,224,71,0.4)]"
                    : "hover:brightness-115 drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
                }`}
                style={{
                  background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl md:text-[26px] font-black text-white ps2-text-outline whitespace-nowrap">
                    リーグ戦
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const order: CupId[] = ["BRONZE", "SILVER", "GOLD", "LEGEND"];
                      const next = order[(order.indexOf(selectedCup) + 1) % order.length];
                      handleSelectCup(next);
                    }}
                    className="px-3 py-1 bg-black/65 hover:bg-amber-400 hover:text-black border border-amber-300/65 text-xs font-black text-amber-200 cursor-pointer shrink-0"
                    title="クリックでリーグ帯を切替"
                  >
                    {CUP_RANK_LABELS[selectedCup]} ↻
                  </button>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isMuted) audio.playSelect();
                    setRuleHelpMode("RANKED");
                  }}
                  className="w-8 h-8 rounded-full bg-black/60 hover:bg-amber-400 hover:text-black border-2 border-amber-300/80 text-amber-200 font-black text-base flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  title="リーグ戦のルールを見る"
                >
                  ?
                </button>
              </div>

              {/* 3. 3D BRONZE-STONE PLAQUE: AIプログラム対戦 (NEW Real-Time Live Coding Battle!) */}
              <div
                onMouseEnter={() => setHoveredLobbyTile("LIVE_CODE")}
                onClick={() => {
                  if (!isMuted) audio.playConfirm();
                  setPhase("LIVE_CODE");
                }}
                role="button"
                tabIndex={0}
                className={`w-full h-[84px] px-11 flex items-center justify-between gap-3 cursor-pointer select-none transition-all duration-150 ${
                  hoveredLobbyTile === "LIVE_CODE"
                    ? "brightness-120 drop-shadow-[0_0_12px_rgba(56,189,248,0.5)]"
                    : "hover:brightness-115 drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
                }`}
                style={{
                  background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileCode2 className="w-6 h-6 text-sky-300 shrink-0" />
                  <span className="text-2xl md:text-[26px] font-black text-white ps2-text-outline whitespace-nowrap">
                    プログラム対戦
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isMuted) audio.playSelect();
                    setRuleHelpMode("LIVE_CODE");
                  }}
                  className="w-8 h-8 rounded-full bg-black/60 hover:bg-amber-400 hover:text-black border-2 border-amber-300/80 text-amber-200 font-black text-base flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  title="プログラム対戦のルールを見る"
                >
                  ?
                </button>
              </div>

              {/* 4. 3D BRONZE-STONE PLAQUE: カスタム指名 */}
              <div
                onMouseEnter={() => setHoveredLobbyTile("CUSTOM")}
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setIsReceptionOpen(true);
                }}
                role="button"
                tabIndex={0}
                className={`w-full h-[84px] px-11 flex items-center justify-between gap-3 cursor-pointer select-none transition-all duration-150 ${
                  hoveredLobbyTile === "CUSTOM"
                    ? "brightness-120 drop-shadow-[0_0_12px_rgba(253,224,71,0.4)]"
                    : "hover:brightness-115 drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
                }`}
                style={{
                  background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Search className="w-6 h-6 text-amber-300 shrink-0" />
                  <span className="text-2xl md:text-[26px] font-black text-white ps2-text-outline whitespace-nowrap">
                    カスタム指名
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isMuted) audio.playSelect();
                    setRuleHelpMode("CUSTOM");
                  }}
                  className="w-8 h-8 rounded-full bg-black/60 hover:bg-amber-400 hover:text-black border-2 border-amber-300/80 text-amber-200 font-black text-base flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  title="カスタム指名のルールを見る"
                >
                  ?
                </button>
              </div>

              {/* 4. 3D BRONZE-STONE PLAQUE: エディタ設定 */}
              <div
                onMouseEnter={() => setHoveredLobbyTile("EDITOR")}
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setIsEditorPrefsOpen(true);
                }}
                role="button"
                tabIndex={0}
                className={`w-full h-[84px] px-11 flex items-center justify-between gap-3 cursor-pointer select-none transition-all duration-150 ${
                  hoveredLobbyTile === "EDITOR"
                    ? "brightness-120 drop-shadow-[0_0_12px_rgba(253,224,71,0.4)]"
                    : "hover:brightness-115 drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
                }`}
                style={{
                  background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Settings className="w-6 h-6 text-sky-300 shrink-0" />
                  <span className="text-2xl md:text-[26px] font-black text-white ps2-text-outline whitespace-nowrap">
                    エディタ設定
                  </span>
                </div>
              </div>
            </div>

            {/* RIGHT (5 cols): Hero 3D Monster Standing Proudly in the Sunlit Archway */}
            <div className="col-span-5 flex flex-col items-center justify-center relative">
              <div className="w-[360px] h-[360px] xl:w-[420px] xl:h-[420px] flex items-center justify-center drop-shadow-[0_24px_30px_rgba(0,0,0,0.8)]">
                <MonsterRenderer
                  key={`lobby-hero-${monster.repoOwner}-${monster.repoName}`}
                  monster={monster}
                  animationState="idle"
                  size={420}
                  customRotationY={-0.32}
                />
              </div>
              <div className="lp-header-bar px-10 pt-2.5 pb-4 -mt-6 flex items-center gap-4">
                <span className="text-2xl font-black text-white ps2-text-outline">{cleanPlayerName}</span>
                <span className="text-sm font-black text-amber-200">{monster.language}</span>
              </div>
            </div>
          </div>

          {/* CLEAN BOTTOM DESCRIPTION BAR */}
          <div className="relative z-10 h-11 bg-black/82 border-t border-amber-200/20 px-10 flex items-center shrink-0">
            <span className="text-sm font-bold tracking-wide text-amber-50">
              {hoveredLobbyTile === "RANDOM" &&
                "世界中の公開OSSからランダム選出！2人同時に60秒探索で実力勝負！"}
              {hoveredLobbyTile === "RANKED" &&
                `厳選OSSリポジトリと戦う公式リーグ戦（${CUP_RANK_LABELS[selectedCup]}）`}
              {hoveredLobbyTile === "CUSTOM" &&
                "友達や気になるGitHubリポジトリ（owner/repo）を直接指名して対戦！"}
              {hoveredLobbyTile === "EDITOR" &&
                "対戦用エディタのテーマ・文字サイズ・行番号をカスタマイズ！"}
            </span>
          </div>

          {/* RULE EXPLANATION MODAL (Opens when tapping "?" next to any mode title!) */}
          {ruleHelpMode && (
            <div
              onClick={() => setRuleHelpMode(null)}
              className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4 animate-[fadeIn_0.18s_ease-out]"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="ps2-glass w-full max-w-lg px-11 pt-9 pb-12 space-y-4 text-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-amber-200/20 pb-3">
                  <div className="ps2-green-label px-4 pt-1 pb-2.5 text-base font-black">
                    {ruleHelpMode === "RANDOM"
                      ? "ランダムOSS戦のルール"
                      : ruleHelpMode === "RANKED"
                      ? "リーグ戦のルール"
                      : ruleHelpMode === "LIVE_CODE"
                      ? "プログラム対戦のルール"
                      : "カスタム指名のルール"}
                  </div>
                  <button
                    onClick={() => {
                      if (!isMuted) audio.playCancel();
                      setRuleHelpMode(null);
                    }}
                    className="mf-btn-blue px-4 pt-1 pb-2.5 text-xs font-black cursor-pointer"
                  >
                    閉じる
                  </button>
                </div>

                <div className="bg-black/45 border border-amber-200/25 rounded-xl p-4 space-y-2.5 text-sm font-bold text-slate-100 leading-relaxed">
                  {ruleHelpMode === "RANDOM" && (
                    <>
                      <p>・指定した言語＆最低スター数フィルタから、GitHub上の公開OSSをランダム選出します。</p>
                      <p>・制限時間 <span className="text-amber-300">60秒</span> の間にファイルを探索し、3つのターゲット行（コア中枢／改善スポット／技術スタック）をクリックしてロックオン！</p>
                      <p>・<span className="text-sky-300">Ctrl+F</span> でファイル内検索、<span className="text-sky-300">1〜6キー</span> でタブ切替、<span className="text-cyan-300">AIレーダー（1回）</span> で探索支援が使えます。</p>
                      <p>・試合終了後には <span className="text-emerald-300">README リーディングタイム</span> があり、気に入ったOSSにStarを送って応援できます。</p>
                    </>
                  )}
                  {ruleHelpMode === "RANKED" && (
                    <>
                      <p>・Dブロンズ〜Sレジェンドの4つの帯ごとに厳選された有名OSSリポジトリと戦う公式戦です。</p>
                      <p>・帯が高いほどライバルの探索スピードが上がり、勝利時の賞金（G）とランクPTも大きくなります。</p>
                      <p>・カード右上の帯バッジをクリックすると難易度帯を切り替えられます。</p>
                    </>
                  )}
                  {ruleHelpMode === "LIVE_CODE" && (
                    <>
                      <p>・最大8行・上限14メモリの行動プログラムを組んで戦う <span className="text-amber-300">180秒リアルタイム対戦</span> です。</p>
                      <p>・試合中もリアルタイムでコードを書き換えて <span className="text-emerald-300">Ctrl+Enter</span> で即座に反映できます。</p>
                      <p>・HACKゲージが100%になると、相手のプログラムを1行だけ改ざんして妨害できます（逆に狙われたらすぐ修復！）。</p>
                      <p>・<span className="text-sky-300">ランダム対戦（CPU）</span> に加え、サーバー不要の <span className="text-emerald-300">近くの人とオンライン対戦（P2P）</span> にも対応しています。</p>
                    </>
                  )}
                  {ruleHelpMode === "CUSTOM" && (
                    <>
                      <p>・<span className="text-amber-300">owner/repo</span> 形式で任意の公開GitHubリポジトリを指定して60秒探索バトルができます。</p>
                      <p>・友達や他の班のリポジトリ、気になるOSSを呼び出して遊ぶのに最適です。</p>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CUSTOM MATCH / REPOSITORY SELECTOR MODAL */}
          {isReceptionOpen && (
            <div
              onClick={() => setIsReceptionOpen(false)}
              className="fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-4 animate-[fadeIn_0.18s_ease-out]"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="ps2-glass w-full max-w-4xl max-h-[600px] px-12 pt-10 pb-14 flex flex-col gap-4 shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between border-b border-amber-200/20 pb-3 shrink-0">
                  <div>
                    <div className="text-xs font-black tracking-widest text-amber-300">CUSTOM MATCH</div>
                    <h3 className="text-xl font-black text-white ps2-text-outline">潜入先リポジトリを指名して対戦</h3>
                  </div>
                  <button
                    onClick={() => {
                      if (!isMuted) audio.playCancel();
                      setIsReceptionOpen(false);
                    }}
                    className="mf-btn-blue px-5 pt-1.5 pb-3 text-xs font-black cursor-pointer"
                  >
                    閉じる
                  </button>
                </div>

                {/* Direct Custom GitHub Repo Search */}
                <div className="flex flex-col gap-2 shrink-0 bg-black/40 border border-amber-200/25 rounded-xl p-3.5">
                  <div className="text-xs font-bold text-amber-200">
                    任意の公開GitHubリポジトリ（友達・他班・OSS）を直接入力:
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customRepoInput}
                      onChange={(e) => setCustomRepoInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleChallengeCustomRepo();
                      }}
                      placeholder="owner/repo（例: facebook/react, vitejs/vite）"
                      className="flex-1 px-4 py-2 bg-black/60 border border-amber-200/35 rounded-lg text-sm text-white placeholder-slate-400 outline-none focus:border-amber-300"
                    />
                    <button
                      onClick={handleChallengeCustomRepo}
                      disabled={isLoadingCustom || !customRepoInput.trim()}
                      className="mf-btn-green px-6 pt-2 pb-3 text-sm font-black cursor-pointer disabled:opacity-40"
                    >
                      {isLoadingCustom ? "読込中..." : "この相手と対戦"}
                    </button>
                  </div>
                  {customError && <div className="text-xs font-bold text-rose-300">{customError}</div>}
                </div>

                {/* Roster Quick Pick */}
                <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 pr-1">
                  {cupRivals.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setIsReceptionOpen(false);
                        handleFindMatch(r);
                      }}
                      className="p-4 text-left border-2 border-white/15 bg-black/45 hover:border-amber-300/70 transition-colors cursor-pointer flex flex-col gap-1.5 rounded-xl"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-base text-white truncate">
                          {r.repoData.owner?.login}/{r.repoData.name}
                        </span>
                        <span className="px-2 py-0.5 text-[11px] font-black bg-amber-400/20 text-amber-200 border border-amber-300/40 shrink-0 rounded">
                          {r.repoData.language}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 line-clamp-2">{r.tagline}</p>
                      <div className="flex items-center justify-between text-xs font-bold text-amber-300/90 pt-1">
                        <span>★ {r.repoData.stargazers_count.toLocaleString()}</span>
                        <span>賞金 {r.rewardGold}G / +{r.rewardRp}RP</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== PHASE: REAL-TIME LIVE-CODING AI DUEL ==================== */}
      {phase === "LIVE_CODE" && (
        <LiveCodeDuel
          monster={monster}
          isMuted={isMuted}
          equippedBattleArt={equippedBattleArt}
          onFinish={(res) => {
            onBattleComplete({
              won: res.won,
              rival: res.rival,
              rewardGold: res.rewardGold,
              rewardRp: res.rewardRp,
              popularityGain: res.won ? 5 : 2,
            });
          }}
          onBackToLobby={() => {
            if (!isMuted) audio.playSelect();
            setPhase("LOBBY");
          }}
        />
      )}

      {/* ==================== PHASE 1.5: ONLINE MATCHMAKING & MATCH FOUND VS CUT-IN ==================== */}
      {phase === "MATCHING" && (
        <div className="relative z-20 flex-1 flex flex-col items-center justify-center p-6 animate-[fadeIn_0.2s_ease-out]">
          {matchingStage === "SEARCHING" ? (
            <div className="flex flex-col items-center gap-6 text-center">
              <div className="relative w-36 h-36 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full border-2 border-sky-400/40 animate-ping" />
                <div className="absolute inset-3 rounded-full border-2 border-amber-300/70 animate-spin" />
                <Radar className="w-12 h-12 text-sky-300" />
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-black tracking-[0.22em] text-sky-300">
                  マッチング中 ・ {CUP_RANK_LABELS[selectedCup]}
                </div>
                <h2 className="text-2xl md:text-3xl font-black text-white ps2-text-outline">
                  対戦相手のリポジトリを検索中...
                </h2>
                <div className="font-mono text-sm text-amber-200">
                  経過時間 00:0{matchSearchSec}
                </div>
              </div>
            </div>
          ) : (
            /* MATCH FOUND! Dramatic Full-Scale Fighter VS Cut-In */
            <div className="absolute inset-0 flex flex-col justify-between overflow-hidden animate-[fadeIn_0.22s_ease-out]">
              {/* Split Blue (Player) vs Crimson (Rival) Battle Aura Backdrop */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(108deg, rgba(14, 48, 92, 0.72) 0%, rgba(14, 48, 92, 0.25) 47%, rgba(251, 191, 36, 0.22) 50%, rgba(120, 24, 34, 0.25) 53%, rgba(120, 24, 34, 0.72) 100%)",
                }}
              />

              {/* Top Dramatic Match Banner */}
              <div className="relative z-20 pt-7 flex justify-center shrink-0">
                <div className="mf-date-box px-10 pt-2 pb-3.5 text-center">
                  <span className="text-xl font-black tracking-[0.22em] mf-gold-title">
                    対戦カード決定
                  </span>
                </div>
              </div>

              {/* Center: GIANT Face-to-Face 3D Monsters + Giant Golden VS */}
              <div className="relative z-20 flex-1 grid grid-cols-12 items-center px-8">
                {/* Player Side (Left 5 cols) — Cached 3D Portrait (0 WebGL context churn!) */}
                <div className="col-span-5 flex flex-col items-center">
                  <div className="w-[360px] h-[360px] -my-4 flex items-center justify-center">
                    {playerThumb ? (
                      <img
                        src={playerThumb}
                        alt={cleanPlayerName}
                        className="w-full h-full object-contain pointer-events-none select-none"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-full bg-sky-500/20 border-2 border-sky-300/50 animate-pulse" />
                    )}
                  </div>
                  {/* Carved 3D Nameplate (Player) */}
                  <div
                    className="w-full max-w-[440px] px-11 py-3.5 flex flex-col items-center text-center drop-shadow-[0_12px_20px_rgba(0,0,0,0.85)]"
                    style={{
                      background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                    }}
                  >
                    <div className="text-xs font-black tracking-[0.18em] text-sky-300">
                      自分 ・ {monster.language}
                    </div>
                    <div className="text-2xl font-black text-white ps2-text-outline truncate w-full mt-0.5">
                      {cleanPlayerName}
                    </div>
                    <div className="text-sm font-black text-amber-200 mt-0.5">
                      {battleRecord.rankPoints} RP ・ 総合力 {playerTotal}
                    </div>
                  </div>
                </div>

                {/* Center GIANT Metallic VS (2 cols) */}
                <div className="col-span-2 flex flex-col items-center justify-center pointer-events-none">
                  <div
                    className="text-8xl font-black italic tracking-tighter text-amber-300 select-none"
                    style={{
                      textShadow:
                        "-4px -4px 0 #1c0b04, 4px -4px 0 #1c0b04, -4px 4px 0 #1c0b04, 4px 4px 0 #1c0b04, 0 0 36px rgba(251,191,36,0.9)",
                    }}
                  >
                    VS
                  </div>
                </div>

                {/* Rival Side (Right 5 cols) — Cached 3D Portrait (mirrored to face player!) */}
                <div className="col-span-5 flex flex-col items-center">
                  <div className="w-[360px] h-[360px] -my-4 flex items-center justify-center">
                    {rivalThumb ? (
                      <img
                        src={rivalThumb}
                        alt={selectedRival.repoData.name}
                        className="w-full h-full object-contain -scale-x-100 pointer-events-none select-none"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-full bg-rose-500/20 border-2 border-rose-300/50 animate-pulse" />
                    )}
                  </div>
                  {/* Carved 3D Nameplate (Rival) */}
                  <div
                    className="w-full max-w-[440px] px-11 py-3.5 flex flex-col items-center text-center drop-shadow-[0_12px_20px_rgba(0,0,0,0.85)]"
                    style={{
                      background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                    }}
                  >
                    <div className="text-xs font-black tracking-[0.18em] text-rose-300">
                      相手 ・ {selectedRival.repoData.language}
                    </div>
                    <div className="text-2xl font-black text-white ps2-text-outline truncate w-full mt-0.5">
                      {selectedRival.repoData.owner?.login}/{selectedRival.repoData.name}
                    </div>
                    <div className="text-sm font-black text-amber-200 mt-0.5">
                      Star {selectedRival.repoData.stargazers_count.toLocaleString()} ・ 総合力 {rivalTotal}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Subtle Spacer */}
              <div className="h-6 shrink-0" />
            </div>
          )}
        </div>
      )}

      {/* ==================== PHASE 1.8: 3D CARVED MISSION BRIEFING + 3-2-1 COUNTDOWN ==================== */}
      {phase === "BRIEFING" && exploreMap && (
        <div className="relative z-20 flex-1 flex items-center justify-center p-6 animate-[fadeIn_0.22s_ease-out]">
          <div
            className="w-full max-w-4xl h-[600px] relative flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.9)]"
            style={{
              background: "url('/ui/arena-result-board.jpg') center / 100% 100% no-repeat",
            }}
          >
            {/* Carved Colosseum Top Bronze Plaque Title */}
            <div className="absolute top-[2.8%] left-1/2 -translate-x-1/2 h-[10.5%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-lg md:text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                探索ミッション
              </span>
            </div>

            {/* Inner Safe Area */}
            <div className="flex-1 min-h-0 mx-[7.2%] mt-[14.2%] mb-[8.8%] flex flex-col justify-between gap-3 px-3 overflow-hidden">
              {/* Target Repository Headline (Single clean row — never collides with first plaque!) */}
              <div className="flex items-center justify-between gap-4 shrink-0 pb-1">
                <h2 className="text-2xl md:text-3xl font-black mf-gold-title tracking-wide truncate min-w-0">
                  {exploreMap.repoFullName}
                </h2>
                <div className="flex items-center gap-2.5 text-sm md:text-base font-black text-amber-100 ps2-text-outline shrink-0 whitespace-nowrap">
                  <span>{exploreMap.language}</span>
                  <span className="text-amber-300/50">/</span>
                  <span className="flex items-center gap-1 text-amber-300">
                    <Star className="w-4 h-4 fill-amber-300" />
                    {exploreMap.stars.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* 3 Carved 3D Sub-Plaques for the 3 Targets (Generous px-14 safe inset inside carved bevels!) */}
              <div className="flex-1 min-h-0 flex flex-col justify-center gap-3">
                {exploreMap.targets.map((t) => {
                  const meta = CATEGORY_META[t.category];
                  const cleanHint = t.missionHint.replace(/`/g, "");
                  return (
                    <div
                      key={t.id}
                      className="w-full min-h-[82px] px-14 py-3 flex items-center gap-5 drop-shadow-[0_8px_14px_rgba(0,0,0,0.7)]"
                      style={{
                        background: "url('/ui/arena-tile-sub-v2.png') center / 100% 100% no-repeat",
                      }}
                    >
                      <span
                        className="text-base md:text-lg font-black shrink-0 w-28 ps2-text-outline whitespace-nowrap"
                        style={{ color: meta.color }}
                      >
                        {meta.name}
                      </span>
                      <p className="text-sm md:text-base font-bold text-white leading-snug ps2-text-outline">
                        {cleanHint}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Big Tactile Start Button + Auto-Start Countdown */}
              <div className="flex flex-col items-center gap-1.5 shrink-0 pt-1">
                <button
                  type="button"
                  disabled={countdownNum !== null}
                  onClick={handleStartBriefingCountdown}
                  className="mf-btn-gold px-14 pt-3 pb-4.5 text-xl font-black tracking-widest cursor-pointer disabled:opacity-40"
                >
                  今すぐ開始！（自動開始まで {briefingAutoSec} 秒）
                </button>
              </div>
            </div>

            {/* 3 -> 2 -> 1 -> START! Dramatic Overlay */}
            {countdownNum !== null && (
              <div className="absolute inset-0 z-40 bg-black/82 flex flex-col items-center justify-center animate-[fadeIn_0.15s_ease-out]">
                <div
                  key={String(countdownNum)}
                  className="text-8xl md:text-9xl font-black italic text-amber-300 drop-shadow-[0_0_32px_rgba(251,191,36,0.9)] animate-[fadeIn_0.15s_ease-out]"
                >
                  {countdownNum === "GO" ? "START!" : countdownNum}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PHASE 2: CLEAN FULL-SCREEN THEMEABLE VS CODE + RESPONSIVE MOBILE TABS ==================== */}
      {phase === "FIGHTING" && exploreMap && (
        <div
          className="relative z-10 flex-1 flex flex-col w-full h-full overflow-hidden"
          style={{ backgroundColor: editorPalette.editorBg, color: editorPalette.text }}
        >
          {/* MINIMAL VS CODE TOP TITLE BAR */}
          <div
            className="h-12 border-b pl-32 pr-3 flex items-center justify-between gap-2 shrink-0"
            style={{ backgroundColor: editorPalette.titleBarBg, borderColor: editorPalette.border }}
          >
            {/* Left: Clean Repo Path */}
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-xs md:text-sm font-bold truncate" style={{ color: editorPalette.text }}>
                {exploreMap.repoFullName}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" title={exploreMap.isLiveGitHub ? "Live GitHub" : "Sandbox"} />
            </div>

            {/* Center: Minimal Target Status Strip (PC) */}
            <div className="hidden lg:flex items-center gap-4 text-xs font-bold">
              {exploreMap.targets.map((t) => {
                const found = foundTargetIds.includes(t.id);
                const meta = CATEGORY_META[t.category];
                return (
                  <button
                    key={t.id}
                    onClick={() =>
                      setFeedbackBanner({
                        type: "info",
                        text: `${meta.name}: ${t.missionHint}`,
                      })
                    }
                    className={`flex items-center gap-1.5 transition-opacity cursor-pointer ${
                      found ? "text-emerald-400 line-through opacity-75" : "hover:opacity-100 opacity-85"
                    }`}
                    style={{ color: found ? "#34d399" : editorPalette.text }}
                    title={t.missionHint}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: found ? "#34d399" : meta.color }}
                    />
                    <span>{meta.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Right: Find (Ctrl+F) + Editor Settings + AI Radar + Timer */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setIsFindOpen((v) => !v);
                  window.setTimeout(() => findInputRef.current?.focus(), 20);
                }}
                className="px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1.5 hover:opacity-100 opacity-85 cursor-pointer"
                style={{ backgroundColor: editorPalette.sidebarBg, color: editorPalette.text }}
                title="コード内検索 (Ctrl+F)"
              >
                <Search className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px]">Ctrl+F</span>
              </button>

              <button
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setIsEditorPrefsOpen(true);
                }}
                className="p-1.5 rounded hover:opacity-100 opacity-80 cursor-pointer"
                style={{ backgroundColor: editorPalette.sidebarBg, color: editorPalette.text }}
                title="エディタ設定（文字サイズ・テーマ）"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={handleTriggerAiRadar}
                disabled={aiRadarUsed}
                className={`px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 transition-colors ${
                  aiRadarUsed ? "opacity-35 cursor-not-allowed" : "cursor-pointer"
                }`}
                style={{ backgroundColor: editorPalette.sidebarBg, color: editorPalette.type }}
                title="AIスキャンで未発見ターゲットのファイルを特定（スコア倍率 ×0.8）"
              >
                <Radar className="w-3.5 h-3.5" />
                <span>{aiRadarUsed ? "AI済" : "AIレーダー"}</span>
              </button>
            </div>
          </div>

          {/* PC-NATIVE VS CODE WORKSPACE: [ACTIVITY BAR] | [COLLAPSIBLE EXPLORER] | [CODE EDITOR] | [LIVE 3D ARENA] */}
          <div className="flex-1 min-h-0 flex w-full overflow-hidden">
            {/* 0. VS CODE ACTIVITY BAR */}
            <div
              className="w-11 border-r flex flex-col items-center justify-between py-2 shrink-0 select-none"
              style={{ backgroundColor: editorPalette.titleBarBg, borderColor: editorPalette.border }}
            >
              <div className="flex flex-col items-center gap-1 w-full">
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen((v) => !v)}
                  className={`w-full h-10 flex items-center justify-center cursor-pointer transition-colors relative ${
                    isSidebarOpen ? "opacity-100" : "opacity-55 hover:opacity-90"
                  }`}
                  style={{ color: editorPalette.text }}
                  title="エクスプローラー切替 (Ctrl+B)"
                >
                  {isSidebarOpen && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#007acc]" />
                  )}
                  <Files className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsFindOpen((v) => !v);
                    window.setTimeout(() => findInputRef.current?.focus(), 20);
                  }}
                  className={`w-full h-10 flex items-center justify-center cursor-pointer transition-colors ${
                    isFindOpen ? "opacity-100" : "opacity-55 hover:opacity-90"
                  }`}
                  style={{ color: editorPalette.text }}
                  title="コード内検索 (Ctrl+F)"
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={handleTriggerAiRadar}
                  disabled={aiRadarUsed}
                  className={`w-full h-10 flex items-center justify-center transition-colors ${
                    aiRadarUsed ? "opacity-25 cursor-not-allowed" : "opacity-65 hover:opacity-100 cursor-pointer"
                  }`}
                  style={{ color: editorPalette.type }}
                  title="AIレーダー（1回限り）"
                >
                  <Radar className="w-5 h-5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setIsEditorPrefsOpen(true);
                }}
                className="w-full h-10 flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer transition-colors"
                style={{ color: editorPalette.text }}
                title="エディタ設定"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>

            {/* 1. PRIMARY SIDEBAR: COLLAPSIBLE VS CODE TREE EXPLORER */}
            {isSidebarOpen && explorerTree && (
              <div
                className="flex w-[240px] border-r flex-col shrink-0 overflow-hidden select-none"
                style={{ backgroundColor: editorPalette.sidebarBg, borderColor: editorPalette.border }}
              >
                <div
                  className="px-3 py-2 text-[11px] font-bold tracking-[0.12em] uppercase flex items-center justify-between shrink-0"
                  style={{ color: editorPalette.mutedText }}
                >
                  <span>EXPLORER</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px]">
                      {foundTargetIds.length}/{exploreMap.targets.length}
                    </span>
                    <button
                      type="button"
                      onClick={collapseAllFolders}
                      className="p-0.5 rounded hover:bg-white/10 cursor-pointer"
                      title="すべてのフォルダを折りたたむ"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Root Workspace Header */}
                <button
                  type="button"
                  onClick={() => toggleFolder("__ROOT__")}
                  className="w-full px-2 py-1 text-[11px] font-black tracking-wider uppercase flex items-center gap-1 border-y cursor-pointer shrink-0"
                  style={{
                    color: editorPalette.text,
                    borderColor: editorPalette.border,
                    backgroundColor: editorPalette.titleBarBg,
                  }}
                >
                  {collapsedFolders["__ROOT__"] ? (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{explorerTree.name}</span>
                </button>

                {/* Recursive Collapsible Folder & File Tree */}
                {!collapsedFolders["__ROOT__"] && (
                  <div className="flex-1 overflow-y-auto py-1 font-sans">
                    {(() => {
                      const renderNode = (node: ExplorerFolderNode, depth: number): React.ReactNode => {
                        return (
                          <React.Fragment key={node.path || "__root__"}>
                            {node.folders.map((sub) => {
                              const isCollapsed = !!collapsedFolders[sub.path];
                              return (
                                <div key={`dir-${sub.path}`}>
                                  <button
                                    type="button"
                                    onClick={() => toggleFolder(sub.path)}
                                    style={{
                                      paddingLeft: `${8 + depth * 14}px`,
                                      color: editorPalette.text,
                                    }}
                                    className="w-full pr-2 py-1 text-left text-[12px] flex items-center gap-1.5 hover:bg-white/5 cursor-pointer"
                                  >
                                    {isCollapsed ? (
                                      <ChevronRight className="w-3.5 h-3.5 opacity-70 shrink-0" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
                                    )}
                                    {isCollapsed ? (
                                      <Folder className="w-3.5 h-3.5 text-[#dcb67a] shrink-0" />
                                    ) : (
                                      <FolderOpen className="w-3.5 h-3.5 text-[#dcb67a] shrink-0" />
                                    )}
                                    <span className="truncate">{sub.name}</span>
                                  </button>
                                  {!isCollapsed && renderNode(sub, depth + 1)}
                                </div>
                              );
                            })}
                            {node.files.map((file) => {
                              const isOpen = activeFile?.path === file.path;
                              const isRadarHit = aiRadarFilePath === file.path;
                              const hasFoundInside = exploreMap.targets.some(
                                (t) => t.filePath === file.path && foundTargetIds.includes(t.id)
                              );
                              return (
                                <button
                                  key={file.path}
                                  type="button"
                                  onClick={() => {
                                    if (!isMuted) audio.playSelect();
                                    setActiveFilePath(file.path);
                                  }}
                                  style={{
                                    paddingLeft: `${22 + depth * 14}px`,
                                    backgroundColor: isOpen ? editorPalette.hoverBg : "transparent",
                                    color: isOpen ? editorPalette.text : editorPalette.mutedText,
                                  }}
                                  className={`w-full pr-2 py-1 text-left text-[12px] flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-white/5 ${
                                    isRadarHit ? "animate-pulse ring-1 ring-cyan-400" : ""
                                  }`}
                                >
                                  <span className="flex items-center gap-1.5 truncate">
                                    {renderFileIcon(file.name)}
                                    <span className="truncate font-mono text-[12px]">{file.name}</span>
                                  </span>
                                  {hasFoundInside && (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  )}
                                  {isRadarHit && !hasFoundInside && (
                                    <Radar className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </React.Fragment>
                        );
                      };
                      return renderNode(explorerTree, 0);
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* 2. CENTER: FULL-HEIGHT THEMEABLE SYNTAX-HIGHLIGHTED EDITOR */}
            <div
              className="flex flex-1 min-w-0 flex-col overflow-hidden relative"
              style={{ backgroundColor: editorPalette.editorBg }}
            >
              {/* Open File Tab Strip (Hidden scrollbar so tabs are 100% legible!) */}
              <div
                className="h-9 border-b flex items-center overflow-x-auto shrink-0 [&::-webkit-scrollbar]:hidden"
                style={{
                  backgroundColor: editorPalette.sidebarBg,
                  borderColor: editorPalette.border,
                  scrollbarWidth: "none",
                }}
              >
                {exploreMap.files.map((file, fIdx) => {
                  const isOpen = activeFile?.path === file.path;
                  return (
                    <button
                      key={`tab-${file.path}`}
                      onClick={() => {
                        if (!isMuted) audio.playSelect();
                        setActiveFilePath(file.path);
                      }}
                      className={`px-3 h-9 text-xs font-mono flex items-center gap-1.5 border-r cursor-pointer shrink-0 transition-colors ${
                        isOpen ? "border-t-2 border-t-[#007acc] font-bold" : ""
                      }`}
                      style={{
                        backgroundColor: isOpen ? editorPalette.activeTabBg : editorPalette.tabInactiveBg,
                        borderRightColor: editorPalette.border,
                        color: isOpen ? editorPalette.text : editorPalette.mutedText,
                      }}
                    >
                      <span className="text-[10px] opacity-45">{fIdx + 1}</span>
                      {renderFileIcon(file.name)}
                      <span>{file.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* VS Code Floating Ctrl+F Find Box */}
              {isFindOpen && (
                <div
                  className="absolute top-11 right-4 z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg border shadow-2xl"
                  style={{ backgroundColor: editorPalette.sidebarBg, borderColor: editorPalette.border }}
                >
                  <Search className="w-3.5 h-3.5 opacity-70" />
                  <input
                    ref={findInputRef}
                    type="text"
                    value={findQuery}
                    onChange={(e) => setFindQuery(e.target.value)}
                    placeholder="ファイル内検索 (例: for, TODO, main)..."
                    className="w-56 bg-transparent text-xs font-mono outline-none"
                    style={{ color: editorPalette.text }}
                  />
                  {findQuery && (
                    <span className="text-[10px] font-mono opacity-75">
                      {activeFile?.lines.filter((l) => l.toLowerCase().includes(findQuery.toLowerCase())).length || 0}件
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setIsFindOpen(false);
                      setFindQuery("");
                    }}
                    className="text-xs opacity-70 hover:opacity-100 cursor-pointer px-1"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* VS Code Breadcrumb Path Bar */}
              {activeFile && (
                <div
                  className="px-4 py-1 border-b flex items-center gap-1 text-[11px] font-mono shrink-0 overflow-hidden"
                  style={{
                    backgroundColor: editorPalette.editorBg,
                    borderColor: editorPalette.border,
                    color: editorPalette.mutedText,
                  }}
                >
                  {activeFile.path.split("/").map((seg, idx, arr) => (
                    <React.Fragment key={`${seg}-${idx}`}>
                      <span className={idx === arr.length - 1 ? "font-bold" : ""} style={idx === arr.length - 1 ? { color: editorPalette.text } : undefined}>
                        {seg}
                      </span>
                      {idx < arr.length - 1 && <ChevronRight className="w-3 h-3 opacity-50 shrink-0" />}
                    </React.Fragment>
                  ))}
                </div>
              )}

              {/* Ultra-Clean Single-Line Mission Hint (Zero Clutter!) */}
              {(() => {
                const nextMission = exploreMap.targets.find((t) => !foundTargetIds.includes(t.id));
                if (!nextMission) return null;
                const nextMeta = CATEGORY_META[nextMission.category];
                return (
                  <div
                    className="px-4 py-1.5 border-b flex items-center gap-2 text-xs shrink-0"
                    style={{ backgroundColor: editorPalette.titleBarBg, borderColor: editorPalette.border }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: nextMeta.color }}
                    />
                    <span className="font-bold truncate" style={{ color: editorPalette.text }}>
                      {nextMission.missionHint}
                    </span>
                  </div>
                );
              })()}

              {/* Scrollable Syntax-Highlighted Code Lines */}
              <div
                className="flex-1 overflow-auto py-2 font-mono leading-[1.65]"
                style={{ fontSize: `${editorPrefs.fontSize}px` }}
              >
                {activeFile?.lines.map((line, idx) => {
                  const lineNo = idx + 1;
                  const matchedFound = exploreMap.targets.find(
                    (t) =>
                      foundTargetIds.includes(t.id) &&
                      t.filePath === activeFile.path &&
                      Math.abs(lineNo - t.targetLine) <= 1
                  );
                  const isFindHit =
                    findQuery.trim().length > 0 &&
                    line.toLowerCase().includes(findQuery.trim().toLowerCase());

                  return (
                    <button
                      key={`${activeFile.path}-${lineNo}`}
                      onClick={() => handleInspectLine(lineNo)}
                      className={`w-full text-left flex items-start gap-3 px-3 py-0.5 transition-colors cursor-crosshair group ${
                        matchedFound
                          ? "bg-emerald-500/20 border-l-2 border-emerald-400"
                          : isFindHit
                          ? "bg-amber-400/25 border-l-2 border-amber-300"
                          : "hover:bg-sky-400/15 hover:border-l-2 hover:border-sky-400"
                      }`}
                    >
                      {editorPrefs.showLineNumbers && (
                        <span
                          className="w-8 text-right select-none shrink-0 text-xs leading-[1.65]"
                          style={{ color: editorPalette.lineNum }}
                        >
                          {lineNo}
                        </span>
                      )}
                      <span
                        className={`flex-1 ${
                          editorPrefs.wordWrap ? "whitespace-pre-wrap break-all" : "whitespace-pre"
                        }`}
                        style={{ color: editorPalette.text }}
                      >
                        {highlightedActiveLines[idx]}
                      </span>
                      <span
                        className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded text-[10px] font-sans font-black shrink-0 self-center bg-sky-500 text-slate-950 flex items-center gap-1 shadow"
                      >
                        <Zap className="w-3 h-3" />
                        攻撃
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. RIGHT PANEL: BESPOKE GENERATED VERTICAL COLOSSEUM BATTLE STAGE (Never remount WebGL canvases on code click!) */}
            <div
              className={`flex w-[356px] xl:w-[388px] border-l relative flex-col justify-between shrink-0 overflow-hidden ${
                duelAction ? "battle-shake" : ""
              } ${
                duelAction?.type === "PLAYER_SPECIAL"
                  ? "ring-2 ring-inset ring-cyan-300/90"
                  : duelAction?.type === "RIVAL_COUNTER"
                  ? "ring-2 ring-inset ring-rose-500/90"
                  : ""
              }`}
              style={{ borderLeftColor: editorPalette.border }}
            >
              <div
                className="absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: "url('/arena-vertical-stage.jpg')",
                }}
              />
              <div
                className="absolute inset-0 pointer-events-none transition-colors duration-200"
                style={{
                  background:
                    duelAction?.type === "PLAYER_SPECIAL"
                      ? "radial-gradient(circle at 64% 40%, rgba(56,189,248,0.45) 0%, rgba(250,204,21,0.18) 38%, rgba(12,16,24,0.58) 100%)"
                      : duelAction?.type === "RIVAL_COUNTER"
                      ? "radial-gradient(circle at 36% 68%, rgba(244,63,94,0.5) 0%, rgba(159,18,57,0.22) 42%, rgba(12,16,24,0.68) 100%)"
                      : "linear-gradient(180deg, rgba(12,16,24,0.62) 0%, rgba(12,16,24,0.04) 45%, rgba(12,16,24,0.68) 100%)",
                }}
              />

              {/* Top: Prominent Remaining Time Bar + Rival Score & 3 Shield Diamonds */}
              <div className="relative z-10 bg-black/70 border-b border-white/15 shrink-0">
                {/* Big Unmistakable 60s Countdown HUD */}
                <div className="px-4 pt-2.5 pb-1.5 flex items-center justify-between">
                  <span className="text-xs font-black tracking-wider text-amber-200/90">
                    残り時間
                  </span>
                  <div
                    className={`font-mono text-2xl font-black tracking-wider leading-none ${
                      timeLeft <= 15 ? "text-rose-400 animate-pulse" : "text-amber-300"
                    }`}
                  >
                    {timeLeft}s
                  </div>
                </div>
                <div className="w-full h-2 bg-black/75 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      timeLeft <= 15
                        ? "bg-gradient-to-r from-rose-600 to-rose-400"
                        : "bg-gradient-to-r from-amber-500 to-yellow-300"
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, (timeLeft / 60) * 100))}%` }}
                  />
                </div>

                {/* Rival Name + 3 Shields + Rival Score */}
                <div className="px-4 py-2 flex items-center justify-between border-t border-white/10">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white ps2-text-outline truncate">
                      {exploreMap.repoName}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      {exploreMap.targets.map((t) => {
                        const broken = foundTargetIds.includes(t.id);
                        return (
                          <span
                            key={`sh-${t.id}`}
                            className={`inline-block w-2.5 h-2.5 rotate-45 border ${
                              broken
                                ? "bg-transparent border-white/25"
                                : "bg-amber-400 border-amber-200 shadow-[0_0_6px_rgba(251,191,36,0.8)]"
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div className="font-mono text-xl font-black text-rose-300 ps2-text-outline shrink-0">
                    {rivalScore.toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Center: Live 3D Colosseum Battle (Full-Body Unclipped Monsters + Real Projectile/Slash VFX!) */}
              <div className="relative z-10 flex-1 w-full overflow-hidden">
                {/* Rival Monster (Upper-Right, pure GPU-composited transforms — zero expensive CSS filter readbacks!) */}
                <div
                  className={`absolute top-[12%] right-1 w-[215px] h-[215px] transition-transform duration-200 ease-out will-change-transform ${
                    duelAction?.type === "PLAYER_SPECIAL"
                      ? "translate-x-8 -translate-y-4 rotate-12 scale-85"
                      : duelAction?.type === "RIVAL_COUNTER"
                      ? "-translate-x-16 translate-y-14 scale-115"
                      : skirmishStep === 1
                      ? "translate-x-5 -translate-y-2 rotate-6 scale-95"
                      : skirmishStep === 2
                      ? "-translate-x-8 translate-y-7 scale-110"
                      : skirmishStep === 3
                      ? "-translate-x-14 translate-y-12 scale-112"
                      : "translate-x-0 translate-y-0"
                  }`}
                >
                  <MonsterRenderer
                    key={`duel-r-${selectedRival.id}`}
                    monster={rivalMonster}
                    animationState={duelAction?.type === "RIVAL_COUNTER" || skirmishStep === 2 || skirmishStep === 3 ? "work" : rivalAnim}
                    size={215}
                    isBattleStage={true}
                    customRotationY={-0.65}
                  />
                </div>

                {/* Player Monster (Lower-Left, pure GPU-composited transforms — zero expensive CSS filter readbacks!) */}
                <div
                  className={`absolute bottom-1 left-1 w-[220px] h-[220px] transition-transform duration-200 ease-out will-change-transform ${
                    duelAction?.type === "PLAYER_SPECIAL"
                      ? "translate-x-16 -translate-y-14 scale-115"
                      : duelAction?.type === "RIVAL_COUNTER"
                      ? "-translate-x-8 translate-y-4 -rotate-12 scale-85"
                      : skirmishStep === 1
                      ? "translate-x-14 -translate-y-12 scale-112"
                      : skirmishStep === 2
                      ? "translate-x-8 -translate-y-7 scale-110"
                      : skirmishStep === 3
                      ? "-translate-x-5 translate-y-2 -rotate-6 scale-95"
                      : "translate-x-0 translate-y-0"
                  }`}
                >
                  <MonsterRenderer
                    key={`duel-p-${monster.name}`}
                    monster={monster}
                    animationState={duelAction?.type === "PLAYER_SPECIAL" || skirmishStep === 1 || skirmishStep === 2 ? "work" : playerAnim}
                    size={220}
                    isBattleStage={true}
                    customRotationY={0.72}
                  />
                </div>

                {/* Intense Live Skirmish Energy Slashes & Impact Bursts between Monsters! */}
                {!duelAction && skirmishStep === 1 && (
                  <>
                    <div className="absolute top-0 left-0 pointer-events-none z-20 battle-orb-player">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-white via-sky-300 to-cyan-500 shadow-[0_0_24px_rgba(56,189,248,1)]" />
                    </div>
                    <svg viewBox="0 0 360 460" className="absolute inset-0 w-full h-full pointer-events-none z-20 battle-slash-sweep">
                      <path d="M 70 330 Q 180 220 285 135 Q 205 240 105 350 Z" fill="#38bdf8" opacity="0.72" />
                    </svg>
                  </>
                )}
                {!duelAction && skirmishStep === 3 && (
                  <>
                    <div className="absolute top-0 left-0 pointer-events-none z-20 battle-orb-rival">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-white via-rose-300 to-red-500 shadow-[0_0_24px_rgba(244,63,94,1)]" />
                    </div>
                    <svg viewBox="0 0 360 460" className="absolute inset-0 w-full h-full pointer-events-none z-20 battle-slash-sweep">
                      <path d="M 290 135 Q 180 245 75 335 Q 160 225 260 115 Z" fill="#f43f5e" opacity="0.72" />
                    </svg>
                  </>
                )}

                {/* Crisp Multi-Ring Shockwave + SVG Starburst Clash Spark during mid-match clashes */}
                {!duelAction && skirmishStep === 2 && (
                  <div className="absolute left-1/2 top-[50%] pointer-events-none z-20 battle-shockwave">
                    <svg width="132" height="132" viewBox="0 0 120 120" className="drop-shadow-[0_0_20px_rgba(251,191,36,1)]">
                      <circle cx="60" cy="60" r="46" fill="none" stroke="#fef08a" strokeWidth="3.5" opacity="0.85" />
                      <polygon
                        points="60,4 70,42 110,32 78,60 110,88 70,78 60,116 50,78 10,88 42,60 10,32 50,42"
                        fill="#ffffff"
                        stroke="#f59e0b"
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                )}

                {/* High-Craft SVG Crescent Slash + Starburst for Player Special Attack (Battle-Art Themed!) */}
                {duelAction?.type === "PLAYER_SPECIAL" && (
                  <div
                    key={`fx-p-${duelAction.id}`}
                    className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center"
                  >
                    <svg
                      viewBox="0 0 360 460"
                      className="w-full h-full battle-slash-sweep"
                      style={{ filter: `drop-shadow(0 0 22px ${activeArt.glowRgba})` }}
                    >
                      <defs>
                        <linearGradient id="pSlashGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor={activeArt.primaryColor} stopOpacity="0" />
                          <stop offset="45%" stopColor={activeArt.primaryColor} stopOpacity="0.95" />
                          <stop offset="80%" stopColor="#ffffff" stopOpacity="1" />
                          <stop offset="100%" stopColor={activeArt.secondaryColor} stopOpacity="0.95" />
                        </linearGradient>
                      </defs>
                      {/* Sweeping Dual Crescent Arc */}
                      <path
                        d="M 45 355 Q 165 215 305 110 Q 195 245 78 375 Z"
                        fill="url(#pSlashGrad)"
                      />
                      <path
                        d="M 75 385 Q 200 250 325 140 Q 218 275 102 398 Z"
                        fill={activeArt.secondaryColor}
                        opacity="0.78"
                      />
                      {/* Starburst Impact on Rival */}
                      <polygon
                        points="262,112 272,144 306,134 282,158 310,180 274,174 266,208 254,174 220,182 246,158 220,136 254,144"
                        fill="#ffffff"
                        stroke={activeArt.primaryColor}
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                )}

                {/* High-Craft SVG Crimson Counter Slash for Enemy Counter-Attack */}
                {duelAction?.type === "RIVAL_COUNTER" && (
                  <div
                    key={`fx-r-${duelAction.id}`}
                    className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center"
                  >
                    <svg
                      viewBox="0 0 360 460"
                      className="w-full h-full battle-slash-sweep drop-shadow-[0_0_20px_rgba(244,63,94,0.95)]"
                    >
                      <defs>
                        <linearGradient id="rSlashGrad" x1="100%" y1="0%" x2="0%" y2="100%">
                          <stop offset="0%" stopColor="#9f1239" stopOpacity="0" />
                          <stop offset="45%" stopColor="#f43f5e" stopOpacity="0.95" />
                          <stop offset="82%" stopColor="#ffe4e6" stopOpacity="1" />
                          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.95" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 315 115 Q 190 245 55 360 Q 170 218 288 98 Z"
                        fill="url(#rSlashGrad)"
                      />
                      <polygon
                        points="98,295 108,325 140,318 116,340 142,362 108,354 98,386 88,354 54,362 80,340 56,318 88,325"
                        fill="#ffe4e6"
                        stroke="#f43f5e"
                        strokeWidth="3"
                      />
                    </svg>
                  </div>
                )}

                {/* Center Action Callout Banner (Special Move / Counter-Attack) */}
                {duelAction ? (
                  <div
                    key={`callout-${duelAction.id}`}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none w-[92%] flex flex-col items-center gap-1 battle-dmg-pop"
                  >
                    <div
                      className={`px-4 py-1.5 text-center font-black text-sm tracking-wider shadow-2xl border-2 whitespace-nowrap ${
                        duelAction.type === "PLAYER_SPECIAL"
                          ? `bg-gradient-to-r ${activeArt.gradientClass} border-amber-200 text-white`
                          : "bg-gradient-to-r from-rose-950/95 via-red-900/95 to-rose-950/95 border-rose-400 text-rose-100"
                      }`}
                    >
                      {duelAction.title}
                    </div>
                    <div
                      className={`font-mono text-2xl font-black italic tracking-tight ps2-text-outline ${
                        duelAction.type === "PLAYER_SPECIAL" ? "text-amber-300" : "text-rose-400"
                      }`}
                    >
                      {duelAction.damageText}
                    </div>
                  </div>
                ) : (
                  <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 pointer-events-none z-10">
                    <span className="text-xl font-black italic tracking-tighter text-white/30 drop-shadow-[0_4px_10px_rgba(0,0,0,0.95)]">
                      VS
                    </span>
                  </div>
                )}
              </div>

              {/* Bottom: Clean Player Score */}
              <div className="relative z-10 px-4 py-2.5 flex items-center justify-between bg-black/55 border-t border-white/10">
                <div className="text-xs font-black text-white ps2-text-outline truncate pr-2">
                  {cleanPlayerName}
                </div>
                <div className="font-mono text-xl font-black text-sky-300 ps2-text-outline shrink-0">
                  {playerScore.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* VS CODE BOTTOM STATUS BAR */}
          <div
            className="h-7 px-3 flex items-center justify-between text-xs font-medium shrink-0 transition-colors text-white"
            style={{
              backgroundColor:
                feedbackBanner?.type === "hit"
                  ? "#16825d"
                  : feedbackBanner?.type === "miss"
                  ? "#a1260d"
                  : editorPalette.statusBarBg,
            }}
          >
            <div className="flex items-center gap-3 min-w-0 pr-4">
              <span className="flex items-center gap-1 font-mono text-[11px] shrink-0 opacity-95">
                <GitBranch className="w-3 h-3" />
                <span>main</span>
              </span>
              <span className="truncate">
                {feedbackBanner?.text || "左のExplorerからファイルを開き、ターゲット行をクリックしてロックオン"}
              </span>
            </div>
            <span className="text-[11px] font-mono opacity-90 shrink-0">
              {activeFile?.language || "CODE"} · UTF-8 · {editorPrefs.fontSize}px · Ctrl+B サイドバー / Ctrl+F 検索
            </span>
          </div>
        </div>
      )}

      {/* ==================== PHASE 2.5: DRAMATIC ANIME CUT-IN + FINISHING-BLOW CUTSCENE ==================== */}
      {phase === "FINISHER" && battleOutcome && exploreMap && (
        <div
          className={`fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden select-none animate-[fadeIn_0.18s_ease-out] ${
            finisherStep === "STRIKE" ? "battle-shake" : ""
          }`}
        >
          {/* Centered Colosseum Arena Backdrop */}
          <div
            className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
            style={{
              backgroundImage: "url('/arena-battle.jpg')",
              transform: finisherStep === "STRIKE" || finisherStep === "KO" ? "scale(1.1)" : "scale(1.02)",
            }}
          />
          {/* Dramatic Dynamic Lighting Overlay */}
          <div
            className="absolute inset-0 pointer-events-none transition-all duration-300"
            style={{
              background:
                finisherStep === "CUTIN"
                  ? "radial-gradient(circle at 50% 50%, rgba(10,14,24,0.65) 0%, rgba(2,4,10,0.92) 100%)"
                  : finisherStep === "STRIKE"
                  ? battleOutcome.won
                    ? `radial-gradient(circle at 60% 48%, ${activeArt.glowRgba} 0%, rgba(250,204,21,0.22) 42%, rgba(5,10,20,0.78) 100%)`
                    : "radial-gradient(circle at 40% 52%, rgba(244,63,94,0.58) 0%, rgba(159,18,57,0.28) 42%, rgba(10,5,10,0.82) 100%)"
                  : finisherStep === "KO"
                  ? "radial-gradient(circle at 50% 50%, rgba(255,255,255,0.52) 0%, rgba(10,14,24,0.72) 65%)"
                  : "radial-gradient(circle at 50% 52%, rgba(10,14,24,0.22) 0%, rgba(5,8,15,0.78) 100%)",
            }}
          />

          {/* Top-Right Skip Button */}
          <button
            type="button"
            onClick={skipFinisherToResult}
            className="absolute top-5 right-6 z-40 mf-btn-blue px-5 pt-1.5 pb-2.5 text-xs font-black tracking-widest cursor-pointer"
          >
            スキップ ▶▶
          </button>

          {/* STAGE 1: ANIME-STYLE SPECIAL ATTACK CUT-IN BAR (0 - 950ms) */}
          {finisherStep === "CUTIN" && (
            <div className="relative z-30 w-full flex items-center justify-center animate-[fadeIn_0.12s_ease-out]">
              <div
                className="w-full h-[250px] -rotate-2 border-y-4 border-white/90 relative overflow-hidden flex items-center justify-center shadow-[0_0_64px_rgba(0,0,0,0.95)]"
                style={{
                  background: battleOutcome.won
                    ? `linear-gradient(105deg, #020617 0%, ${activeArt.primaryColor} 42%, ${activeArt.secondaryColor} 78%, #020617 100%)`
                    : "linear-gradient(105deg, #090308 0%, #e11d48 45%, #fb7185 78%, #090308 100%)",
                }}
              >
                {/* Speed Lines Overlay */}
                <div
                  className="absolute inset-0 opacity-35 pointer-events-none"
                  style={{
                    backgroundImage:
                      "repeating-linear-gradient(90deg, rgba(255,255,255,0.55) 0px, rgba(255,255,255,0.55) 2px, transparent 2px, transparent 28px)",
                  }}
                />
                {/* Close-Up Winner 3D Portrait (Instant cached PNG — zero WebGL stutter!) */}
                <div className="relative z-10 w-[250px] h-[250px] -mr-4 shrink-0 flex items-center justify-center">
                  {(battleOutcome.won ? playerThumb : rivalThumb) && (
                    <img
                      src={battleOutcome.won ? playerThumb : rivalThumb}
                      alt={battleOutcome.won ? cleanPlayerName : exploreMap.repoName}
                      className={`w-full h-full object-contain pointer-events-none select-none ${
                        battleOutcome.won ? "" : "-scale-x-100"
                      }`}
                    />
                  )}
                </div>
                {/* Cut-In Technique Callout (Clean Japanese Only — Zero Cheap English Tags!) */}
                <div className="relative z-10 flex flex-col items-start pl-4 pr-10">
                  <div className="text-5xl md:text-6xl font-black italic tracking-tight text-white ps2-text-outline drop-shadow-[0_8px_20px_rgba(0,0,0,0.95)] whitespace-nowrap">
                    {battleOutcome.won ? activeArt.finisherCallout : "相手の必殺反撃！！"}
                  </div>
                  <div className="mt-2 text-sm font-black tracking-widest text-amber-100 ps2-text-outline">
                    {battleOutcome.won ? `${cleanPlayerName} — ${activeArt.name}` : exploreMap.repoName}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2-4: Center Colosseum Face-Off Stage (Winner finishes Loser!) */}
          {finisherStep !== "CUTIN" && (
          <div className="relative z-10 w-full max-w-[1060px] h-[520px] flex items-center justify-between px-12">
            {/* LEFT: Player Monster (Instant cached 3D portrait — buttery-smooth GPU transform!) */}
            <div className="relative flex flex-col items-center">
              <div
                className={`w-[340px] h-[340px] transition-transform duration-500 ease-out will-change-transform flex items-center justify-center ${
                  battleOutcome.won
                    ? finisherStep === "STRIKE"
                      ? "translate-x-52 -translate-y-4 scale-115"
                      : "translate-x-16 scale-110"
                    : finisherStep === "KO" || finisherStep === "BANNER"
                    ? "-translate-x-28 translate-y-10 -rotate-12 scale-85 opacity-55"
                    : finisherStep === "STRIKE"
                    ? "-translate-x-10 scale-95 opacity-90"
                    : ""
                }`}
              >
                {playerThumb && (
                  <img
                    src={playerThumb}
                    alt={cleanPlayerName}
                    className="w-full h-full object-contain pointer-events-none select-none"
                  />
                )}
              </div>
              <div className="mt-1 px-5 py-1 bg-black/70 border border-sky-400/50 text-sky-200 font-black text-sm tracking-wider">
                {cleanPlayerName}
              </div>
            </div>

            {/* RIGHT: Rival Monster (Instant cached 3D portrait — buttery-smooth GPU transform!) */}
            <div className="relative flex flex-col items-center">
              <div
                className={`w-[340px] h-[340px] transition-transform duration-500 ease-out will-change-transform flex items-center justify-center ${
                  !battleOutcome.won
                    ? finisherStep === "STRIKE"
                      ? "-translate-x-52 -translate-y-4 scale-115"
                      : "-translate-x-16 scale-110"
                    : finisherStep === "KO" || finisherStep === "BANNER"
                    ? "translate-x-28 translate-y-10 rotate-12 scale-85 opacity-55"
                    : finisherStep === "STRIKE"
                    ? "translate-x-10 scale-95 opacity-90"
                    : ""
                }`}
              >
                {rivalThumb && (
                  <img
                    src={rivalThumb}
                    alt={exploreMap.repoName}
                    className="w-full h-full object-contain -scale-x-100 pointer-events-none select-none"
                  />
                )}
              </div>
              <div className="mt-1 px-5 py-1 bg-black/70 border border-rose-400/50 text-rose-200 font-black text-sm tracking-wider">
                {exploreMap.repoName}
              </div>
            </div>

            {/* Massive Battle-Art-Themed Finishing Mega-Slash SVG Across the Colosseum */}
            {finisherStep === "STRIKE" && (
              <div className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center">
                <svg
                  viewBox="0 0 1000 500"
                  className="w-full h-full battle-slash-sweep"
                  style={{
                    filter: `drop-shadow(0 0 32px ${battleOutcome.won ? activeArt.glowRgba : "rgba(244,63,94,0.95)"})`,
                  }}
                >
                  <defs>
                    <linearGradient id="finMegaGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                      <stop
                        offset="0%"
                        stopColor={battleOutcome.won ? activeArt.primaryColor : "#e11d48"}
                        stopOpacity="0"
                      />
                      <stop
                        offset="35%"
                        stopColor={battleOutcome.won ? activeArt.primaryColor : "#f43f5e"}
                        stopOpacity="0.95"
                      />
                      <stop offset="68%" stopColor="#ffffff" stopOpacity="1" />
                      <stop
                        offset="100%"
                        stopColor={battleOutcome.won ? activeArt.secondaryColor : "#fb7185"}
                        stopOpacity="0.95"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d={
                      battleOutcome.won
                        ? "M 140 360 Q 500 180 880 120 Q 560 270 190 410 Z"
                        : "M 860 360 Q 500 180 120 120 Q 440 270 810 410 Z"
                    }
                    fill="url(#finMegaGrad)"
                  />
                  <polygon
                    points={
                      battleOutcome.won
                        ? "770,130 790,195 855,175 810,225 865,270 795,255 775,320 750,255 685,270 735,225 690,175 755,195"
                        : "230,130 250,195 315,175 270,225 325,270 255,255 235,320 210,255 145,270 195,225 150,175 215,195"
                    }
                    fill="#ffffff"
                    stroke={battleOutcome.won ? activeArt.primaryColor : "#f43f5e"}
                    strokeWidth="6"
                  />
                </svg>
              </div>
            )}

            {/* Giant K.O.!! Impact Callout */}
            {finisherStep === "KO" && (
              <div className="absolute inset-0 pointer-events-none z-30 flex flex-col items-center justify-center gap-2 battle-dmg-pop">
                <div className="text-8xl font-black italic tracking-tighter text-amber-300 ps2-text-outline drop-shadow-[0_12px_32px_rgba(0,0,0,0.95)] scale-110">
                  K.O.!!
                </div>
                <div className="px-6 py-1 bg-black/75 border border-amber-300/70 text-amber-100 font-black text-base tracking-widest">
                  {battleOutcome.won ? `${activeArt.name} 炸裂！` : "反撃によりノックアウト…"}
                </div>
              </div>
            )}
          </div>
          )}

          {/* Unmistakable VICTORY / DEFEAT Overlay Banner */}
          {finisherStep === "BANNER" && (
            <div className="absolute inset-0 z-30 bg-black/55 flex flex-col items-center justify-center gap-4 animate-[fadeIn_0.25s_ease-out]">
              <div
                className={`text-7xl font-black tracking-wider ps2-text-outline ${
                  battleOutcome.won
                    ? "text-transparent bg-clip-text bg-gradient-to-b from-yellow-200 via-amber-300 to-orange-500 drop-shadow-[0_10px_28px_rgba(251,191,36,0.85)]"
                    : "text-transparent bg-clip-text bg-gradient-to-b from-rose-300 via-rose-500 to-red-800 drop-shadow-[0_10px_28px_rgba(244,63,94,0.85)]"
                }`}
              >
                {battleOutcome.won ? "勝利！" : "敗北…"}
              </div>
              <div
                className={`px-8 py-2 text-xl font-black tracking-[0.18em] border-y-2 ${
                  battleOutcome.won
                    ? "bg-amber-500/25 border-amber-300 text-amber-100"
                    : "bg-rose-950/75 border-rose-400 text-rose-100"
                }`}
              >
                {battleOutcome.won ? "トドメを刺した！" : "相手の反撃に屈した"}
              </div>
              <div className="flex items-center gap-6 text-lg font-mono font-black text-white ps2-text-outline mt-1">
                <span className="text-sky-300">自分 {battleOutcome.playerScore.toLocaleString()}</span>
                <span className="text-white/50">／</span>
                <span className="text-rose-300">相手 {battleOutcome.rivalScore.toLocaleString()}</span>
                <span className="text-amber-300">+{battleOutcome.rewardGold} G</span>
                <span className={battleOutcome.rewardRp >= 0 ? "text-emerald-300" : "text-rose-300"}>
                  {battleOutcome.rewardRp >= 0 ? `+${battleOutcome.rewardRp}` : battleOutcome.rewardRp} RP
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== PHASE 3: SPACIOUS FULL-STAGE 3D CARVED RESULT BOARD ==================== */}
      {phase === "RESULT" && battleOutcome && exploreMap && (
        <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-2 animate-[fadeIn_0.25s_ease-out]">
          <div
            className="w-[1240px] h-[698px] relative flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.92)]"
            style={{
              background: "url('/ui/arena-result-board.jpg') center / 100% 100% no-repeat",
            }}
          >
            {/* Top Carved Colosseum Bronze Plaque Title */}
            <div className="absolute top-[2.6%] left-1/2 -translate-x-1/2 h-[10.5%] flex items-center justify-center pointer-events-none z-20">
              <span className="text-xl font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                {battleOutcome.won ? "探索デュエル 勝利！" : "探索デュエル 敗北..."}
              </span>
            </div>

            {/* Maximized Inner Safe Area (~480px tall for comfortable README reading!) */}
            <div className="flex-1 min-h-0 mx-[6.6%] mt-[11.8%] mb-[7.4%] flex flex-col gap-2.5 px-2 overflow-hidden">
              {/* Single Compact Top Strip: WIN/LOSE Badge + Repo + Score + 2 Tabs + GitHub/Star */}
              <div className="flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`px-3 py-1 text-xs font-black tracking-wider rounded shrink-0 ${
                      battleOutcome.won
                        ? "bg-amber-400 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.7)]"
                        : "bg-rose-600 text-white shadow-[0_0_12px_rgba(244,63,94,0.7)]"
                    }`}
                  >
                    {battleOutcome.won ? "WIN" : "LOSE"}
                  </span>
                  <h3 className="text-xl font-black mf-gold-title truncate max-w-[270px]">
                    {exploreMap.repoFullName}
                  </h3>
                  <div className="text-xs font-black font-mono text-amber-100/90 ps2-text-outline flex items-center gap-1.5 shrink-0">
                    <span className="text-sky-300">YOU {battleOutcome.playerScore.toLocaleString()}</span>
                    <span className="text-amber-300/60">vs</span>
                    <span className="text-rose-300">{battleOutcome.rivalScore.toLocaleString()}</span>
                    <span className="text-amber-300 ml-1">+{battleOutcome.rewardGold}G</span>
                  </div>
                </div>

                {/* Center-Right: 2 Clean Tabs */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setResultTab("README");
                    }}
                    className={`px-4 pt-1 pb-2 text-xs font-black cursor-pointer transition-all ${
                      resultTab === "README" ? "mf-btn-gold brightness-110" : "mf-btn-blue opacity-75 hover:opacity-100"
                    }`}
                  >
                    README{readmeSecondsLeft > 0 ? ` (${readmeSecondsLeft}s)` : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setResultTab("REPORT");
                    }}
                    className={`px-4 pt-1 pb-2 text-xs font-black cursor-pointer transition-all ${
                      resultTab === "REPORT" ? "mf-btn-gold brightness-110" : "mf-btn-blue opacity-75 hover:opacity-100"
                    }`}
                  >
                    答え合わせ（{battleOutcome.foundIds.length}/{exploreMap.targets.length}）
                  </button>
                </div>

                {/* Right: GitHub & Star */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={exploreMap.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-black/55 hover:bg-black/75 border border-amber-200/35 text-xs font-black text-amber-100 whitespace-nowrap"
                  >
                    GitHub
                  </a>
                  <button
                    onClick={handleStarOpponentRepo}
                    disabled={starredState === "done"}
                    className={`px-3 py-1.5 border text-xs font-black whitespace-nowrap cursor-pointer ${
                      starredState === "done"
                        ? "bg-amber-500/20 border-amber-300/60 text-amber-200 cursor-default"
                        : "bg-amber-400 hover:bg-amber-300 border-amber-200 text-slate-950"
                    }`}
                  >
                    {starredState === "done" ? "Star済" : "Star応援"}
                  </button>
                </div>
              </div>

              {/* Giant Spacious Full-Width README / Report Area (~470px tall!) */}
              {resultTab === "README" ? (
                <div className="flex-1 min-h-0 bg-[#0d1117]/95 border border-amber-200/20 overflow-y-auto px-7 py-5">
                  <MarkdownViewer
                    markdown={exploreMap.readmeText}
                    repoOwner={exploreMap.repoOwner}
                    repoName={exploreMap.repoName}
                  />
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 pr-1">
                  {exploreMap.targets.map((t) => {
                    const found = battleOutcome.foundIds.includes(t.id);
                    const meta = CATEGORY_META[t.category];
                    return (
                      <div
                        key={t.id}
                        className="bg-black/45 border border-amber-200/25 px-5 py-4 text-left space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-sm font-black shrink-0" style={{ color: meta.color }}>
                              {t.badge}
                            </span>
                            <span className="text-base font-black text-white truncate">
                              {t.label.replace(/`/g, "")}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-mono font-bold px-2.5 py-0.5 shrink-0 ${
                              found
                                ? "bg-emerald-500/25 border border-emerald-400/50 text-emerald-200"
                                : "bg-slate-800 border border-white/15 text-slate-300"
                            }`}
                          >
                            {found ? "発見済" : "未発見"} · {t.filePath}:{t.targetLine}
                          </span>
                        </div>
                        <p className="text-sm text-slate-100/90 leading-relaxed">
                          {t.explanation.replace(/`/g, "")}
                        </p>
                        <p className="text-xs font-bold text-emerald-300 leading-relaxed">
                          改善ヒント：{t.improvementTip.replace(/`/g, "")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Compact Bottom Navigation */}
              <div className="flex gap-3 shrink-0">
                <button
                  onClick={() => handleFindMatch()}
                  className="flex-1 mf-btn-gold pt-2 pb-3 text-sm font-black cursor-pointer"
                >
                  次のマッチへ
                </button>
                <button
                  onClick={() => {
                    if (!isMuted) audio.playConfirm();
                    onGoPromote();
                  }}
                  className="flex-1 mf-btn-green pt-2 pb-3 text-sm font-black cursor-pointer"
                >
                  自分のリポジトリを宣伝
                </button>
                <button
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    setPhase("LOBBY");
                  }}
                  className="flex-1 mf-btn-blue pt-2 pb-3 text-sm font-black cursor-pointer"
                >
                  ロビーへ戻る
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ==================== CANCEL / FORFEIT CONFIRMATION MODAL ==================== */}
      {exitConfirmMode && (
        <div className="fixed inset-0 z-[70] bg-black/78 flex items-center justify-center p-6 animate-[fadeIn_0.15s_ease-out]">
          <div className="w-full max-w-md bg-[#131922] border-[3px] border-[#b7894a] shadow-[0_24px_56px_rgba(0,0,0,0.92)] p-6 text-center space-y-4">
            <h3 className="text-xl font-black mf-gold-title">
              {exitConfirmMode === "FORFEIT" ? "対戦を降参しますか？" : "対戦をキャンセルしますか？"}
            </h3>
            <p className="text-sm font-bold text-slate-200 leading-relaxed">
              {exitConfirmMode === "FORFEIT"
                ? "ここで降参すると敗北扱いとなり、リザルト画面へ移行します。"
                : "マッチングを中止してアリーナロビーへ戻ります。"}
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setExitConfirmMode(null);
                }}
                className="flex-1 mf-btn-blue pt-2.5 pb-4 text-sm font-black cursor-pointer"
              >
                続ける
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playCancel();
                  const mode = exitConfirmMode;
                  setExitConfirmMode(null);
                  setCountdownNum(null);
                  clearMatchTimers();
                  if (mode === "FORFEIT") {
                    finishMatch(
                      playerScoreRef.current,
                      Math.max(rivalScoreRef.current, playerScoreRef.current + 1),
                      foundIdsRef.current
                    );
                  } else {
                    setPhase("LOBBY");
                  }
                }}
                className="flex-1 mf-btn-gold pt-2.5 pb-4 text-sm font-black cursor-pointer"
              >
                {exitConfirmMode === "FORFEIT" ? "降参する" : "キャンセルする"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EDITOR PREFERENCES MODAL (Theme, Font Size, Line Numbers, Word Wrap) ==================== */}
      {isEditorPrefsOpen && (
        <div
          onClick={() => setIsEditorPrefsOpen(false)}
          className="fixed inset-0 z-[70] bg-black/75 flex items-center justify-center p-4 animate-[fadeIn_0.18s_ease-out]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#161b22] border border-amber-300/45 rounded-2xl p-6 shadow-2xl space-y-5 text-white"
          >
            <div className="flex items-center justify-between border-b border-white/12 pb-3">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-black">エディタ環境設定</h3>
              </div>
              <button
                onClick={() => setIsEditorPrefsOpen(false)}
                className="px-3 py-1 rounded bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer"
              >
                閉じる
              </button>
            </div>

            {/* Theme Selector */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-300">カラーテーマ</div>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(EDITOR_THEMES) as EditorThemeId[]).map((tid) => {
                  const pal = EDITOR_THEMES[tid];
                  const active = editorPrefs.theme === tid;
                  return (
                    <button
                      key={tid}
                      onClick={() => {
                        if (!isMuted) audio.playSelect();
                        updateEditorPrefs({ theme: tid });
                      }}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-colors ${
                        active ? "border-amber-300 bg-amber-400/15" : "border-white/15 bg-black/35 hover:border-white/35"
                      }`}
                    >
                      <span className="text-xs font-black">{pal.name}</span>
                      <span
                        className="w-5 h-5 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: pal.editorBg }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>文字サイズ</span>
                <span className="font-mono text-amber-300">{editorPrefs.fontSize}px</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[12, 13, 14, 16, 18].map((sz) => (
                  <button
                    key={sz}
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      updateEditorPrefs({ fontSize: sz });
                    }}
                    className={`py-1.5 rounded-lg text-xs font-mono font-black border cursor-pointer ${
                      editorPrefs.fontSize === sz
                        ? "bg-amber-400/20 border-amber-300 text-amber-200"
                        : "bg-black/35 border-white/15 text-slate-300 hover:text-white"
                    }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles: Line Numbers & Word Wrap */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  updateEditorPrefs({ showLineNumbers: !editorPrefs.showLineNumbers });
                }}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer ${
                  editorPrefs.showLineNumbers
                    ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                    : "bg-black/35 border-white/15 text-slate-400"
                }`}
              >
                <span>行番号</span>
                <span>{editorPrefs.showLineNumbers ? "ON" : "OFF"}</span>
              </button>

              <button
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  updateEditorPrefs({ wordWrap: !editorPrefs.wordWrap });
                }}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-black flex items-center justify-between cursor-pointer ${
                  editorPrefs.wordWrap
                    ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                    : "bg-black/35 border-white/15 text-slate-400"
                }`}
              >
                <span>行の折り返し</span>
                <span>{editorPrefs.wordWrap ? "ON" : "OFF"}</span>
              </button>
            </div>

            {/* Live Code Preview */}
            <div
              className="rounded-xl border p-3 font-mono leading-relaxed overflow-hidden"
              style={{
                backgroundColor: editorPalette.editorBg,
                borderColor: editorPalette.border,
                fontSize: `${editorPrefs.fontSize}px`,
              }}
            >
              <div className="flex gap-3">
                {editorPrefs.showLineNumbers && (
                  <span style={{ color: editorPalette.lineNum }}>1</span>
                )}
                <span>{renderHighlightedLine("export async function scanRepo(files: string[]) {", editorPalette)}</span>
              </div>
              <div className="flex gap-3">
                {editorPrefs.showLineNumbers && (
                  <span style={{ color: editorPalette.lineNum }}>2</span>
                )}
                <span>{renderHighlightedLine('  const set = new Set(files); // O(1) lookup', editorPalette)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
