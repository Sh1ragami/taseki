import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Code2,
  Eye,
  HelpCircle,
  Map as MapIcon,
  Play,
  Radar,
  RotateCcw,
  Shield,
  Skull,
  Zap,
} from "lucide-react";
import type { Monster } from "../utils/monster";
import type { RivalEntry } from "../utils/battle";
import { buildRivalMonster, RIVAL_ROSTER } from "../utils/battle";
import { getBattleArtById, type BattleArtId } from "../utils/battleArts";
import { MonsterRenderer, renderMonsterModelThumbnail } from "./MonsterRenderer";
import { LiveDuelStage3D } from "./LiveDuelStage3D";
import { getModelPathForLanguage } from "../utils/monster";
import { audio } from "../utils/audio";

export type BotDir = "UP" | "DOWN" | "LEFT" | "RIGHT";
export type ItemType = "ENERGY" | "HEAL" | "OVERDRIVE";

interface FieldItem {
  x: number;
  y: number;
  type: ItemType;
}

interface HazardDrone {
  id: number;
  x: number;
  y: number;
}

interface BotState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  shield: boolean;
  overdrive: boolean;
  facing: BotDir;
  lastResult: string;
}

interface LaserFx {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  hit: boolean;
  id: number;
}

interface LiveCodeDuelProps {
  monster: Monster;
  isMuted: boolean;
  equippedBattleArt?: BattleArtId;
  onFinish: (result: { won: boolean; rival: RivalEntry; rewardGold: number; rewardRp: number }) => void;
  onBackToLobby: () => void;
}

type DuelPhase = "MATCHING" | "VS_CUTIN" | "PREP" | "FIGHT" | "RESULT";

const GRID_W = 9;
const GRID_H = 7;
const MAX_LINES = 8;
const MAX_MEM = 14;
const MATCH_MAX_TICKS = 240; // 120 seconds at 500ms/tick!

const DIR_DELTA: Record<BotDir, [number, number]> = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0],
};

// ==================== OZ-ASM ORIGINAL INSTRUCTION SET COMPILER ====================
interface ParsedAsmLine {
  raw: string;
  lineNo: number;
  cond: string | null;
  op: "FIRE" | "SEEK" | "DODGE" | "SHIELD" | "STEP" | "WAIT" | "NOP";
  arg?: string;
  cost: number;
}

const OP_COSTS: Record<ParsedAsmLine["op"], number> = {
  FIRE: 3,
  SEEK: 2,
  DODGE: 2,
  SHIELD: 2,
  STEP: 1,
  WAIT: 1,
  NOP: 0,
};

function parseOzAsm(source: string): {
  lines: ParsedAsmLine[];
  totalCost: number;
  error: string | null;
} {
  const rawLines = source.split("\n");
  const parsed: ParsedAsmLine[] = [];
  let totalCost = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const clean = rawLines[i].split(";")[0].trim();
    if (!clean) continue;

    const tokens = clean.toUpperCase().split(/\s+/);
    let idx = 0;
    let cond: string | null = null;

    if (tokens[0] === "IF") {
      if (tokens.length < 3) {
        return { lines: [], totalCost: 0, error: `L${i + 1}: IF の後ろに条件と命令が必要です` };
      }
      cond = tokens[1];
      idx = 2;
    }

    const op = tokens[idx] as ParsedAsmLine["op"];
    const arg = tokens[idx + 1];

    if (!["FIRE", "SEEK", "DODGE", "SHIELD", "STEP", "WAIT", "NOP"].includes(op)) {
      return { lines: [], totalCost: 0, error: `L${i + 1}: 未知の命令 "${tokens[idx]}"` };
    }
    if (op === "SEEK" && !["ENEMY", "HEAL", "CORE", "OVER", "HAZARD"].includes(arg || "")) {
      return { lines: [], totalCost: 0, error: `L${i + 1}: SEEK の対象は ENEMY / HEAL / CORE / OVER / HAZARD です` };
    }
    if (op === "STEP" && !["UP", "DOWN", "LEFT", "RIGHT"].includes(arg || "")) {
      return { lines: [], totalCost: 0, error: `L${i + 1}: STEP の方向は UP / DOWN / LEFT / RIGHT です` };
    }

    const cost = OP_COSTS[op];
    totalCost += cost;
    parsed.push({ raw: clean, lineNo: i + 1, cond, op, arg, cost });
  }

  if (parsed.length > MAX_LINES) {
    return { lines: [], totalCost, error: `命令数オーバー（最大 ${MAX_LINES} 行 / 現在 ${parsed.length} 行）` };
  }
  if (totalCost > MAX_MEM) {
    return { lines: [], totalCost, error: `メモリ上限オーバー（最大 ${MAX_MEM} MEM / 現在 ${totalCost} MEM）` };
  }
  return { lines: parsed, totalCost, error: null };
}

function isWallAt(walls: Set<string>, x: number, y: number): boolean {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return true;
  return walls.has(`${x},${y}`);
}

function traceLaser(
  walls: Set<string>,
  fromX: number,
  fromY: number,
  dir: BotDir,
  targetX: number,
  targetY: number
): { hit: boolean; hitWall: boolean; endX: number; endY: number } {
  const [dx, dy] = DIR_DELTA[dir];
  let cx = fromX;
  let cy = fromY;
  for (let step = 0; step < Math.max(GRID_W, GRID_H); step++) {
    const nx = cx + dx;
    const ny = cy + dy;
    if (isWallAt(walls, nx, ny)) return { hit: false, hitWall: true, endX: cx, endY: cy };
    cx = nx;
    cy = ny;
    if (cx === targetX && cy === targetY) return { hit: true, hitWall: false, endX: cx, endY: cy };
  }
  return { hit: false, hitWall: false, endX: cx, endY: cy };
}

function hasLineOfSight(walls: Set<string>, x1: number, y1: number, x2: number, y2: number): BotDir | null {
  if (x1 === x2 && y1 !== y2) {
    const dir: BotDir = y2 < y1 ? "UP" : "DOWN";
    return traceLaser(walls, x1, y1, dir, x2, y2).hit ? dir : null;
  }
  if (y1 === y2 && x1 !== x2) {
    const dir: BotDir = x2 < x1 ? "LEFT" : "RIGHT";
    return traceLaser(walls, x1, y1, dir, x2, y2).hit ? dir : null;
  }
  return null;
}

function bfsNextStep(
  walls: Set<string>,
  hazards: Set<string>,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  avoidHazards = true
): BotDir | null {
  if (sx === tx && sy === ty) return null;
  const visited = new Set<string>([`${sx},${sy}`]);
  const queue: Array<{ x: number; y: number; firstDir: BotDir }> = [];
  for (const dir of ["UP", "DOWN", "LEFT", "RIGHT"] as BotDir[]) {
    const [dx, dy] = DIR_DELTA[dir];
    const nx = sx + dx;
    const ny = sy + dy;
    const key = `${nx},${ny}`;
    if (!isWallAt(walls, nx, ny) && (!avoidHazards || !hazards.has(key) || (nx === tx && ny === ty))) {
      if (nx === tx && ny === ty) return dir;
      visited.add(key);
      queue.push({ x: nx, y: ny, firstDir: dir });
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const dir of ["UP", "DOWN", "LEFT", "RIGHT"] as BotDir[]) {
      const [dx, dy] = DIR_DELTA[dir];
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (!visited.has(key) && !isWallAt(walls, nx, ny) && (!avoidHazards || !hazards.has(key) || (nx === tx && ny === ty))) {
        if (nx === tx && ny === ty) return cur.firstDir;
        visited.add(key);
        queue.push({ x: nx, y: ny, firstDir: cur.firstDir });
      }
    }
  }
  return avoidHazards ? bfsNextStep(walls, hazards, sx, sy, tx, ty, false) : null;
}

function evalCondition(
  cond: string | null,
  me: BotState,
  enemy: BotState,
  walls: Set<string>,
  items: FieldItem[],
  drones: HazardDrone[]
): boolean {
  if (!cond || cond === "ALWAYS") return true;
  if (cond === "LOS") return hasLineOfSight(walls, me.x, me.y, enemy.x, enemy.y) !== null;
  if (cond === "ENEMY_LOS") return hasLineOfSight(walls, enemy.x, enemy.y, me.x, me.y) !== null && enemy.energy >= 15;
  if (cond === "HAS_HEAL") return items.some((i) => i.type === "HEAL");
  if (cond === "HAS_CORE") return items.some((i) => i.type === "ENERGY");
  if (cond === "HAS_OVER") return items.some((i) => i.type === "OVERDRIVE");

  const dist = Math.abs(me.x - enemy.x) + Math.abs(me.y - enemy.y);
  const nearestDrone = drones.reduce((min, d) => Math.min(min, Math.abs(me.x - d.x) + Math.abs(me.y - d.y)), 99);

  const m = cond.match(/^(HP|EN|DIST|DRONE)(<|>|==)(\d+)$/);
  if (!m) return false;
  const [, lhs, cmp, numStr] = m;
  const val = Number(numStr);
  const actual = lhs === "HP" ? me.hp : lhs === "EN" ? me.energy : lhs === "DIST" ? dist : nearestDrone;
  if (cmp === "<") return actual < val;
  if (cmp === ">") return actual > val;
  return actual === val;
}

function generateRandomArena(): {
  walls: Set<string>;
  hazards: Set<string>;
  items: FieldItem[];
  drones: HazardDrone[];
} {
  for (let attempt = 0; attempt < 25; attempt++) {
    const walls = new Set<string>();
    const hazards = new Set<string>();
    const pillarPairs = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < pillarPairs; i++) {
      const x = 1 + Math.floor(Math.random() * 4);
      const y = Math.floor(Math.random() * GRID_H);
      if ((x === 0 && y === 3) || (x === 1 && y === 3)) continue;
      walls.add(`${x},${y}`);
      walls.add(`${GRID_W - 1 - x},${y}`);
    }
    if (!bfsNextStep(walls, hazards, 0, 3, GRID_W - 1, 3, false)) continue;

    const hazPairs = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < hazPairs; i++) {
      const x = 2 + Math.floor(Math.random() * 3);
      const y = Math.floor(Math.random() * GRID_H);
      const k1 = `${x},${y}`;
      const k2 = `${GRID_W - 1 - x},${y}`;
      if (!walls.has(k1) && !walls.has(k2) && !(x === 0 && y === 3)) {
        hazards.add(k1);
        hazards.add(k2);
      }
    }

    const pickOpen = (occupied: Set<string>): [number, number] => {
      for (let t = 0; t < 40; t++) {
        const x = 1 + Math.floor(Math.random() * (GRID_W - 2));
        const y = Math.floor(Math.random() * GRID_H);
        const k = `${x},${y}`;
        if (!walls.has(k) && !hazards.has(k) && !occupied.has(k)) {
          occupied.add(k);
          return [x, y];
        }
      }
      return [4, 3];
    };

    const occ = new Set<string>(["0,3", `${GRID_W - 1},3`]);
    const items: FieldItem[] = (["ENERGY", "HEAL", "OVERDRIVE"] as ItemType[]).map((type) => {
      const [x, y] = pickOpen(occ);
      return { x, y, type };
    });
    const drones: HazardDrone[] = Array.from({ length: 2 }).map((_, idx) => {
      const [x, y] = pickOpen(occ);
      return { id: idx + 1, x, y };
    });

    return { walls, hazards, items, drones };
  }
  return {
    walls: new Set(["3,2", "5,2", "3,4", "5,4"]),
    hazards: new Set(["4,3"]),
    items: [{ x: 4, y: 1, type: "ENERGY" }, { x: 4, y: 5, type: "HEAL" }],
    drones: [{ id: 1, x: 4, y: 2 }],
  };
}

const DEFAULT_PLAYER_ASM = `; --- OZ-ASM (最大8行 / 上限14 MEM) ---
IF LOS       FIRE        ; [3] 射線一致でレーザー
IF DRONE<2   DODGE       ; [2] お邪魔ドローン回避
IF HP<90     SEEK HEAL   ; [2] ピンチ時リペア回収
IF EN<25     SEEK CORE   ; [2] EN不足でコア回収
IF ENEMY_LOS SHIELD      ; [2] 敵の射線でシールド
SEEK ENEMY               ; [2] 敵へ自動迂回追跡`;

const RIVAL_BASE_ASM_LINES = [
  "IF LOS       FIRE",
  "IF DRONE<2   DODGE",
  "IF HP<80     SEEK HEAL",
  "IF EN<25     SEEK CORE",
  "IF HAS_OVER  SEEK OVER",
  "SEEK ENEMY",
];

const HACK_INJECTIONS = [
  { label: "NOP（命令無効化）", code: "NOP" },
  { label: "SEEK HAZARD（危険床へ誘導）", code: "SEEK HAZARD" },
  { label: "WAIT（足止め）", code: "WAIT" },
  { label: "STEP UP（壁ハメ）", code: "STEP UP" },
];

export const LiveCodeDuel: React.FC<LiveCodeDuelProps> = ({
  monster,
  isMuted,
  equippedBattleArt = "cyber_slash",
  onFinish,
  onBackToLobby,
}) => {
  const activeArt = useMemo(() => getBattleArtById(equippedBattleArt), [equippedBattleArt]);
  const [rival] = useState<RivalEntry>(
    () => RIVAL_ROSTER[Math.floor(Math.random() * Math.min(8, RIVAL_ROSTER.length))]
  );
  const rivalMonster = useMemo(() => buildRivalMonster(rival), [rival]);
  const [playerThumb, setPlayerThumb] = useState<string>("");
  const [rivalThumb, setRivalThumb] = useState<string>("");

  const [phase, setPhase] = useState<DuelPhase>("MATCHING");
  const [matchSec, setMatchSec] = useState<number>(0);
  const [prepSec, setPrepSec] = useState<number>(30);
  const [showRuleModal, setShowRuleModal] = useState<boolean>(false);

  const [arenaInit, setArenaInit] = useState(() => generateRandomArena());
  const wallSet = arenaInit.walls;
  const hazardSet = arenaInit.hazards;

  // Player OZ-ASM & Live Budget
  const [code, setCode] = useState<string>(DEFAULT_PLAYER_ASM);
  const [appliedLines, setAppliedLines] = useState<ParsedAsmLine[]>(() => parseOzAsm(DEFAULT_PLAYER_ASM).lines);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [hotReloadToast, setHotReloadToast] = useState<string>("");
  const [playerActiveLineNo, setPlayerActiveLineNo] = useState<number | null>(null);
  const [playerHackedAlert, setPlayerHackedAlert] = useState<string>("");
  const [hackAlertOverlay, setHackAlertOverlay] = useState<{ id: number; lineNo: number; payload: string } | null>(null);

  // Rival Live OZ-ASM (Can be hacked 1 line at a time!)
  const [rivalAsmLines, setRivalAsmLines] = useState<string[]>([...RIVAL_BASE_ASM_LINES]);
  const [rivalCorruptedIdx, setRivalCorruptedIdx] = useState<number | null>(null);

  // HACK Gauge (0..100%) + Injection Modal
  const [playerHackGauge, setPlayerHackGauge] = useState<number>(0);
  const [rivalHackGauge, setRivalHackGauge] = useState<number>(0);
  const [isHackModalOpen, setIsHackModalOpen] = useState<boolean>(false);
  const [selectedHackTargetLine, setSelectedHackTargetLine] = useState<number>(0);

  const liveParse = useMemo(() => parseOzAsm(code), [code]);

  const [tick, setTick] = useState<number>(0);
  const [playerBot, setPlayerBot] = useState<BotState>({
    x: 0, y: 3, hp: 180, maxHp: 180, energy: 45, maxEnergy: 100, shield: false, overdrive: false, facing: "RIGHT", lastResult: "待機中",
  });
  const [rivalBot, setRivalBot] = useState<BotState>({
    x: GRID_W - 1, y: 3, hp: 180, maxHp: 180, energy: 45, maxEnergy: 100, shield: false, overdrive: false, facing: "LEFT", lastResult: "待機中",
  });
  const [items, setItems] = useState<FieldItem[]>(() => arenaInit.items);
  const [drones, setDrones] = useState<HazardDrone[]>(() => arenaInit.drones);
  const [lasers, setLasers] = useState<LaserFx[]>([]);
  const [traceLogs, setTraceLogs] = useState<string[]>(["事前設計：OZ-ASM（上限14 MEM / 8行）を編集して競技開始しよう！"]);
  const [wonMatch, setWonMatch] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"3D" | "2D">("3D");
  const [showMinimap, setShowMinimap] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<"TACTICAL" | "DYNAMIC">("TACTICAL");

  const wallsArray = useMemo(() => Array.from(wallSet), [wallSet]);
  const hazardsArray = useMemo(() => Array.from(hazardSet), [hazardSet]);
  const items3D = useMemo(
    () =>
      items.map((it) => ({
        id: it.x * 100 + it.y * 10 + (it.type === "ENERGY" ? 1 : it.type === "HEAL" ? 2 : 3),
        ...it,
      })),
    [items]
  );
  const playerModelPath = monster.modelPath || getModelPathForLanguage(monster.language);
  const rivalModelPath = rivalMonster.modelPath || getModelPathForLanguage(rivalMonster.language);

  const appliedRef = useRef<ParsedAsmLine[]>(appliedLines);
  const rivalAsmRef = useRef<string[]>(rivalAsmLines);
  const pRef = useRef(playerBot);
  const rRef = useRef(rivalBot);
  const itemsRef = useRef(items);
  const dronesRef = useRef(drones);
  const tickRef = useRef(0);
  const pHackRef = useRef(0);
  const rHackRef = useRef(0);

  useEffect(() => { appliedRef.current = appliedLines; }, [appliedLines]);
  useEffect(() => { rivalAsmRef.current = rivalAsmLines; }, [rivalAsmLines]);
  useEffect(() => { pRef.current = playerBot; }, [playerBot]);
  useEffect(() => { rRef.current = rivalBot; }, [rivalBot]);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { dronesRef.current = drones; }, [drones]);

  useEffect(() => {
    const pPath = monster.modelPath || getModelPathForLanguage(monster.language);
    const rPath = rivalMonster.modelPath || getModelPathForLanguage(rivalMonster.language);
    renderMonsterModelThumbnail(pPath).then((u) => u && setPlayerThumb(u));
    renderMonsterModelThumbnail(rPath).then((u) => u && setRivalThumb(u));
  }, [monster, rivalMonster]);

  // Matchmaking -> VS Cut-In -> Prep
  useEffect(() => {
    if (phase === "MATCHING") {
      const secInt = window.setInterval(() => setMatchSec((s) => s + 1), 1000);
      const tFound = window.setTimeout(() => {
        if (!isMuted) audio.playCutInFlash();
        setPhase("VS_CUTIN");
      }, 1400);
      return () => {
        window.clearInterval(secInt);
        window.clearTimeout(tFound);
      };
    }
    if (phase === "VS_CUTIN") {
      const tPrep = window.setTimeout(() => setPhase("PREP"), 2000);
      return () => window.clearTimeout(tPrep);
    }
  }, [phase, isMuted]);

  useEffect(() => {
    if (phase !== "PREP") return;
    if (prepSec <= 0) {
      handleStartBattle();
      return;
    }
    const id = window.setTimeout(() => setPrepSec((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, prepSec]);

  const handleApplyCode = () => {
    const res = parseOzAsm(code);
    if (res.error) {
      setCodeError(res.error);
      if (!isMuted) audio.playError();
      return false;
    }
    setCodeError(null);
    setAppliedLines(res.lines);
    setPlayerHackedAlert("");
    if (!isMuted) audio.playConfirm();
    setHotReloadToast(`ROM更新完了（${res.totalCost}/${MAX_MEM} MEM）`);
    window.setTimeout(() => setHotReloadToast(""), 1500);
    return true;
  };

  const handleStartBattle = () => {
    handleApplyCode();
    if (!isMuted) audio.playCutInFlash();
    tickRef.current = 0;
    setTick(0);
    setTraceLogs(["競技開始（120秒）！HACKゲージ100%で敵コード1行を改ざんせよ！"]);
    setPhase("FIGHT");
  };

  const handleInjectEnemyLine = (injectedCode: string) => {
    if (playerHackGauge < 100) return;
    if (!isMuted) audio.playSpecialAttack(activeArt.id);
    pHackRef.current = 0;
    setPlayerHackGauge(0);
    setIsHackModalOpen(false);

    const targetIdx = selectedHackTargetLine;
    setRivalAsmLines((prev) => {
      const next = [...prev];
      next[targetIdx] = `${injectedCode} ; [HACKED!]`;
      return next;
    });
    setRivalCorruptedIdx(targetIdx);
    setTraceLogs((prev) => [
      `★ ハッキング成功！敵コード L${targetIdx + 1} を「${injectedCode}」に改ざん（14秒間）！`,
      ...prev.slice(0, 14),
    ]);

    // Rival repairs its corrupted line after 14 seconds
    window.setTimeout(() => {
      setRivalAsmLines([...RIVAL_BASE_ASM_LINES]);
      setRivalCorruptedIdx(null);
    }, 14000);
  };

  // Real-Time 500ms OZ-ASM Execution Loop
  useEffect(() => {
    if (phase !== "FIGHT") return;
    const interval = window.setInterval(() => {
      const nextTick = tickRef.current + 1;
      tickRef.current = nextTick;
      setTick(nextTick);

      const p = { ...pRef.current, shield: false };
      const r = { ...rRef.current, shield: false };
      let curItems = [...itemsRef.current];
      let curDrones = dronesRef.current.map((d) => ({ ...d }));

      p.energy = Math.min(p.maxEnergy, p.energy + 4);
      r.energy = Math.min(r.maxEnergy, r.energy + 4);

      const pickInstruction = (
        prog: ParsedAsmLine[],
        me: BotState,
        enemy: BotState
      ): ParsedAsmLine | null => {
        for (const ln of prog) {
          if (evalCondition(ln.cond, me, enemy, wallSet, curItems, curDrones)) {
            return ln;
          }
        }
        return null;
      };

      const pInst = pickInstruction(appliedRef.current, p, r);
      const rParsed = parseOzAsm(rivalAsmRef.current.join("\n")).lines;
      const rInst = pickInstruction(rParsed, r, p);

      setPlayerActiveLineNo(pInst?.lineNo ?? null);

      const tickLasers: LaserFx[] = [];
      let pTrace = pInst ? `T${nextTick} [L${pInst.lineNo}] ${pInst.raw}` : `T${nextTick} NOP`;
      let pHitSound = false;
      let rHitSound = false;

      // 1. Shields
      if (pInst?.op === "SHIELD" && p.energy >= 10) {
        p.energy -= 10;
        p.shield = true;
        p.lastResult = "シールド展開";
      }
      if (rInst?.op === "SHIELD" && r.energy >= 10) {
        r.energy -= 10;
        r.shield = true;
        r.lastResult = "シールド展開";
      }

      // 2. Movement helpers (SEEK / DODGE / STEP)
      const moveBot = (bot: BotState, other: BotState, dir: BotDir | null, isPlayer: boolean) => {
        if (!dir) {
          bot.lastResult = "移動先なし";
          return;
        }
        bot.facing = dir;
        const [dx, dy] = DIR_DELTA[dir];
        const nx = bot.x + dx;
        const ny = bot.y + dy;
        if (isWallAt(wallSet, nx, ny) || (nx === other.x && ny === other.y)) {
          bot.lastResult = "壁衝突！";
          if (isPlayer) pTrace += " → [壁衝突]";
          return;
        }
        bot.x = nx;
        bot.y = ny;
        bot.lastResult = `${dir}移動`;

        if (hazardSet.has(`${nx},${ny}`)) {
          bot.hp = Math.max(0, bot.hp - 12);
          bot.lastResult = "危険床 -12HP!";
          if (isPlayer) pTrace += " ⚠危険床(-12HP)";
        }

        const iIdx = curItems.findIndex((it) => it.x === nx && it.y === ny);
        if (iIdx !== -1) {
          const picked = curItems.splice(iIdx, 1)[0];
          if (isPlayer) pHackRef.current = Math.min(100, pHackRef.current + 28);
          else rHackRef.current = Math.min(100, rHackRef.current + 25);

          if (picked.type === "ENERGY") {
            bot.energy = Math.min(bot.maxEnergy, bot.energy + 30);
            bot.lastResult = "コア +30EN!";
          } else if (picked.type === "HEAL") {
            bot.hp = Math.min(bot.maxHp, bot.hp + 26);
            bot.lastResult = "回復 +26HP!";
          } else {
            bot.overdrive = true;
            bot.lastResult = "出力1.8倍!";
          }
        }
      };

      const resolveMoveInst = (inst: ParsedAsmLine | null, bot: BotState, other: BotState, isPlayer: boolean) => {
        if (!inst) return;
        if (inst.op === "STEP" && inst.arg) {
          moveBot(bot, other, inst.arg as BotDir, isPlayer);
        } else if (inst.op === "SEEK") {
          let tx = other.x;
          let ty = other.y;
          let avoidHaz = true;
          if (inst.arg === "HEAL") {
            const it = curItems.find((i) => i.type === "HEAL");
            if (it) { tx = it.x; ty = it.y; }
          } else if (inst.arg === "CORE") {
            const it = curItems.find((i) => i.type === "ENERGY");
            if (it) { tx = it.x; ty = it.y; }
          } else if (inst.arg === "OVER") {
            const it = curItems.find((i) => i.type === "OVERDRIVE");
            if (it) { tx = it.x; ty = it.y; }
          } else if (inst.arg === "HAZARD") {
            // Hacked self-destruct walk straight into nearest hazard tile!
            const firstHaz = Array.from(hazardSet)[0];
            if (firstHaz) {
              const [hx, hy] = firstHaz.split(",").map(Number);
              tx = hx; ty = hy; avoidHaz = false;
            }
          }
          const dir = bfsNextStep(wallSet, hazardSet, bot.x, bot.y, tx, ty, avoidHaz);
          moveBot(bot, other, dir, isPlayer);
        } else if (inst.op === "DODGE") {
          // Pick adjacent safe tile maximizing distance from nearest drone & enemy LOS
          let bestDir: BotDir | null = null;
          let bestScore = -999;
          for (const d of ["UP", "DOWN", "LEFT", "RIGHT"] as BotDir[]) {
            const [dx, dy] = DIR_DELTA[d];
            const nx = bot.x + dx;
            const ny = bot.y + dy;
            if (isWallAt(wallSet, nx, ny) || (nx === other.x && ny === other.y)) continue;
            let sc = hazardSet.has(`${nx},${ny}`) ? -50 : 0;
            curDrones.forEach((dr) => { sc += (Math.abs(nx - dr.x) + Math.abs(ny - dr.y)) * 4; });
            if (hasLineOfSight(wallSet, other.x, other.y, nx, ny)) sc -= 15;
            if (sc > bestScore) { bestScore = sc; bestDir = d; }
          }
          moveBot(bot, other, bestDir, isPlayer);
        } else if (inst.op === "WAIT") {
          bot.energy = Math.min(bot.maxEnergy, bot.energy + 14);
          bot.lastResult = "待機 +14EN";
        } else if (inst.op === "NOP") {
          bot.lastResult = "NOP (停止)";
        }
      };

      resolveMoveInst(pInst, p, r, true);
      resolveMoveInst(rInst, r, p, false);

      // 3. Laser FIRE
      const resolveFire = (inst: ParsedAsmLine | null, shooter: BotState, target: BotState, isPlayer: boolean) => {
        if (inst?.op !== "FIRE") return;
        if (shooter.energy < 15) {
          shooter.lastResult = "EN不足!";
          return;
        }
        const dir = hasLineOfSight(wallSet, shooter.x, shooter.y, target.x, target.y) || shooter.facing;
        shooter.facing = dir;
        shooter.energy -= 15;
        const baseDmg = shooter.overdrive ? 40 : 22;
        shooter.overdrive = false;
        const ray = traceLaser(wallSet, shooter.x, shooter.y, dir, target.x, target.y);
        tickLasers.push({
          fromX: shooter.x, fromY: shooter.y, toX: ray.endX, toY: ray.endY,
          color: isPlayer ? activeArt.primaryColor : "#f43f5e",
          hit: ray.hit, id: Date.now() + (isPlayer ? 1 : 2),
        });
        if (ray.hit) {
          const dmg = target.shield ? Math.round(baseDmg * 0.25) : baseDmg;
          target.hp = Math.max(0, target.hp - dmg);
          shooter.lastResult = `命中 -${dmg}HP!`;
          if (isPlayer) {
            pHitSound = true;
            pHackRef.current = Math.min(100, pHackRef.current + 34);
            pTrace += ` → 命中(-${dmg}HP)`;
          } else {
            rHitSound = true;
            rHackRef.current = Math.min(100, rHackRef.current + 30);
          }
        } else {
          shooter.lastResult = "射線外れ";
        }
      };

      resolveFire(pInst, p, r, true);
      if (r.hp > 0) resolveFire(rInst, r, p, false);

      // 4. Rival Enemy Hack Event! (When Rival HACK hits 100%, corrupts 1 line of Player's OZ-ASM -> Player must repair!)
      if (rHackRef.current >= 100) {
        rHackRef.current = 0;
        const curSrcLines = code.split("\n");
        const activeIndices = curSrcLines
          .map((l, idx) => ({ l: l.split(";")[0].trim(), idx }))
          .filter((x) => x.l.length > 0 && !x.l.startsWith("NOP"));
        if (activeIndices.length > 0) {
          const victim = activeIndices[Math.floor(Math.random() * activeIndices.length)];
          const sabotage = Math.random() < 0.55 ? "NOP ; [敵に改ざんされた！修復せよ]" : "SEEK HAZARD ; [敵に改ざんされた！修復せよ]";
          curSrcLines[victim.idx] = sabotage;
          const sabotagedSrc = curSrcLines.join("\n");
          setCode(sabotagedSrc);
          const reparsed = parseOzAsm(sabotagedSrc);
          if (!reparsed.error) setAppliedLines(reparsed.lines);
          setPlayerHackedAlert(`警告！敵があなたのコード L${victim.idx + 1} を改ざんしました！書き直して適用せよ！`);
          const alertId = Date.now();
          setHackAlertOverlay({
            id: alertId,
            lineNo: victim.idx + 1,
            payload: sabotage.split(";")[0].trim(),
          });
          window.setTimeout(() => {
            setHackAlertOverlay((cur) => (cur && cur.id === alertId ? null : cur));
          }, 2400);
          if (!isMuted) {
            audio.playCounterHit();
            window.setTimeout(() => audio.playError(), 160);
          }
          pTrace = `⚠ 緊急警告：敵のコード・インジェクション被弾（L${victim.idx + 1}汚染）！`;
        }
      }

      // 5. Roaming Hazard Drones
      if (nextTick % 2 === 0) {
        curDrones.forEach((d) => {
          const dirs: BotDir[] = ["UP", "DOWN", "LEFT", "RIGHT"];
          for (let t = 0; t < 4; t++) {
            const dir = dirs[Math.floor(Math.random() * 4)];
            const [dx, dy] = DIR_DELTA[dir];
            if (!isWallAt(wallSet, d.x + dx, d.y + dy)) {
              d.x += dx; d.y += dy; break;
            }
          }
          if (d.x === p.x && d.y === p.y) { p.hp = Math.max(0, p.hp - 12); p.lastResult = "ドローン接触 -12HP"; }
          if (d.x === r.x && d.y === r.y) { r.hp = Math.max(0, r.hp - 12); r.lastResult = "ドローン接触 -12HP"; }
        });
      }

      // 6. Item respawn
      if (nextTick % 8 === 0 && curItems.length < 3) {
        const pool: ItemType[] = ["ENERGY", "HEAL", "OVERDRIVE"];
        for (let tries = 0; tries < 20; tries++) {
          const cx = 1 + Math.floor(Math.random() * (GRID_W - 2));
          const cy = Math.floor(Math.random() * GRID_H);
          if (!isWallAt(wallSet, cx, cy) && !hazardSet.has(`${cx},${cy}`) && !(cx === p.x && cy === p.y) && !(cx === r.x && cy === r.y)) {
            curItems.push({ x: cx, y: cy, type: pool[Math.floor(Math.random() * pool.length)] });
            break;
          }
        }
      }

      setPlayerHackGauge(pHackRef.current);
      setRivalHackGauge(rHackRef.current);
      setPlayerBot(p);
      setRivalBot(r);
      setItems(curItems);
      setDrones(curDrones);
      setLasers(tickLasers);
      setTraceLogs((prev) => [pTrace, ...prev.slice(0, 12)]);

      if (pHitSound && !isMuted) audio.playSpecialAttack(activeArt.id);
      else if (rHitSound && !isMuted) audio.playCounterHit();

      if (r.hp <= 0 || p.hp <= 0 || nextTick >= MATCH_MAX_TICKS) {
        window.clearInterval(interval);
        const won = r.hp <= 0 || (p.hp >= r.hp && p.hp > 0);
        setWonMatch(won);
        setPhase("RESULT");
        if (!isMuted) {
          if (won) audio.playFanfare();
          else audio.playDefeat();
        }
        if (won) confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 }, colors: ["#fde047", "#38bdf8", "#34d399"] });
        onFinish({ won, rival, rewardGold: won ? 550 : 140, rewardRp: won ? 28 : -6 });
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [phase, wallSet, hazardSet, isMuted, activeArt.id, activeArt.primaryColor, rival, code]);

  const cleanPlayerName = monster.name.split("/").pop() || monster.name;
  const remainingSec = Math.max(0, Math.ceil((MATCH_MAX_TICKS - tick) * 0.5));

  if (phase === "MATCHING" || phase === "VS_CUTIN") {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden select-none animate-[fadeIn_0.2s_ease-out]">
        <div className="absolute inset-0 bg-cover bg-center opacity-70" style={{ backgroundImage: "url('/arena-livehack.jpg')" }} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/40 to-black/80" />
        {phase === "MATCHING" ? (
          <div className="relative z-10 flex flex-col items-center gap-6 text-center">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-sky-400/45 animate-ping" />
              <div className="absolute inset-3 rounded-full border-2 border-amber-300/80 animate-spin" />
              <Radar className="w-11 h-11 text-sky-300" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-black tracking-[0.2em] text-sky-300">OZ-ASM ライブ・ハック競技</div>
              <div className="text-2xl md:text-3xl font-black text-white ps2-text-outline">対戦相手を検索中...</div>
              <div className="font-mono text-sm text-amber-200">経過時間 00:0{matchSec}</div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 w-full h-full flex flex-col justify-between py-8 px-10 animate-[fadeIn_0.2s_ease-out]">
            <div className="flex justify-center">
              <div className="mf-date-box px-10 pt-2 pb-3.5 text-center">
                <span className="text-xl font-black tracking-[0.2em] mf-gold-title">OZ-ASM ライブ対戦・カード決定</span>
              </div>
            </div>
            <div className="flex-1 grid grid-cols-12 items-center">
              <div className="col-span-5 flex flex-col items-center">
                <div className="w-[340px] h-[340px]">
                  <MonsterRenderer monster={monster} animationState="work" size={340} isBattleStage={true} customRotationY={0.55} />
                </div>
                <div className="px-6 py-2 bg-black/75 border-2 border-sky-400/70 text-xl font-black text-white">{cleanPlayerName}</div>
              </div>
              <div className="col-span-2 text-center">
                <span className="text-8xl font-black italic text-amber-300 ps2-text-outline">VS</span>
              </div>
              <div className="col-span-5 flex flex-col items-center">
                <div className="w-[340px] h-[340px]">
                  <MonsterRenderer monster={rivalMonster} animationState="work" size={340} isBattleStage={true} customRotationY={-0.55} />
                </div>
                <div className="px-6 py-2 bg-black/75 border-2 border-rose-400/70 text-xl font-black text-white">{rival.repoData.name}</div>
              </div>
            </div>
            <div className="text-center text-sm font-black text-amber-200 ps2-text-outline">事前プログラミング画面へ移行します…</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#080c12] text-slate-100 flex flex-col overflow-hidden select-none animate-[fadeIn_0.18s_ease-out] ${
        hackAlertOverlay ? "battle-shake" : ""
      }`}
    >
      {/* Bespoke Generated Mecha-Fantasy Cockpit HUD Outer Frame */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-95 pointer-events-none"
        style={{ backgroundImage: "url('/ui/cockpit-hud-frame.jpg')" }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(7,12,20,0.48) 0%, rgba(7,12,20,0.68) 72%, rgba(4,8,14,0.88) 100%)",
        }}
      />

      {/* Persistent Red Emergency Cockpit Vignette while Player Code is Hacked/Corrupted */}
      {playerHackedAlert && (
        <div
          className="absolute inset-0 pointer-events-none z-30 animate-pulse"
          style={{
            boxShadow: "inset 0 0 95px rgba(225, 29, 72, 0.72), inset 0 0 24px rgba(251, 113, 133, 0.85)",
          }}
        />
      )}

      {/* Cockpit Top Canopy Bar */}
      <div className="relative z-20 h-12 px-4 bg-gradient-to-b from-[#161e2b]/95 to-[#0c121b]/92 border-b-2 border-[#b7894a]/75 flex items-center justify-between shrink-0 shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBackToLobby} className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer">
            ◀ ロビーへ戻る
          </button>
          <span className="font-black text-sm text-amber-200 flex items-center gap-1.5">
            <Code2 className="w-4 h-4 text-sky-400" />
            OZ-ASM ライブ対戦
          </span>
          <span className="px-2.5 py-0.5 text-xs font-mono font-black bg-slate-800 border border-sky-400/50 text-sky-300">
            {phase === "PREP" ? `事前準備 ${prepSec}s` : phase === "FIGHT" ? `残り ${remainingSec}s` : "決着"}
          </span>
          <button
            type="button"
            onClick={() => setShowRuleModal(true)}
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/70 text-amber-200 flex items-center justify-center cursor-pointer"
            title="OZ-ASM 命令リファレンス"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>

        {/* HACK Gauge + Inject Enemy Code Trigger */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-black/55 border border-fuchsia-400/50 px-3 py-1">
            <span className="text-[11px] font-mono font-black text-fuchsia-300">HACK</span>
            <div className="w-24 h-2 bg-slate-900 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-fuchsia-600 to-amber-300 transition-all duration-300" style={{ width: `${playerHackGauge}%` }} />
            </div>
            <span className="text-xs font-mono font-black text-white w-9 text-right">{playerHackGauge}%</span>
          </div>

          <button
            type="button"
            disabled={phase !== "FIGHT" || playerHackGauge < 100}
            onClick={() => {
              if (!isMuted) audio.playCutInFlash();
              setSelectedHackTargetLine(0);
              setIsHackModalOpen(true);
            }}
            className={`px-4 py-1.5 text-xs font-black flex items-center gap-1.5 border-2 transition-all ${
              phase === "FIGHT" && playerHackGauge >= 100
                ? "bg-gradient-to-r from-fuchsia-600 to-rose-600 border-amber-200 text-white animate-pulse cursor-pointer shadow-[0_0_16px_rgba(232,121,249,0.85)]"
                : "bg-slate-800/70 border-slate-600 text-slate-500 cursor-not-allowed"
            }`}
          >
            <Skull className="w-3.5 h-3.5" />
            <span>敵コード改ざん</span>
          </button>
        </div>
      </div>

      {/* Main Split: LEFT (OZ-ASM Editor + Budget + Trace) | RIGHT (9x7 Arena) */}
      {/* Cockpit Dual-Console Interior */}
      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden p-2.5 gap-2.5">
        {/* LEFT COCKPIT CONSOLE: OZ-ASM Thought ROM Terminal */}
        <div
          className={`w-[45%] flex flex-col bg-[#0e141e]/92 border-2 shadow-[0_0_28px_rgba(0,0,0,0.8)] overflow-hidden transition-colors ${
            playerHackedAlert ? "border-rose-500 shadow-[0_0_30px_rgba(244,63,94,0.55)]" : "border-[#8a6a3b]/85"
          }`}
        >
          {/* Memory & Line Budget Strip */}
          <div className="px-4 py-2 bg-[#232730] border-b border-slate-700 flex items-center justify-between text-xs font-mono">
            <span className="text-sky-300 font-black">OZ-ASM 思考ROM</span>
            <div className="flex items-center gap-3 font-black">
              <span className={liveParse.lines.length > MAX_LINES ? "text-rose-400" : "text-slate-200"}>
                行数 {liveParse.lines.length}/{MAX_LINES}
              </span>
              <span className={liveParse.totalCost > MAX_MEM ? "text-rose-400" : "text-amber-300"}>
                メモリ {liveParse.totalCost}/{MAX_MEM} MEM
              </span>
              {playerActiveLineNo && phase === "FIGHT" && (
                <span className="text-emerald-300">実行中: L{playerActiveLineNo}</span>
              )}
            </div>
          </div>

          {/* Sabotage Alert Banner */}
          {playerHackedAlert && (
            <div className="px-4 py-2 bg-rose-950/90 border-b border-rose-400 text-xs font-black text-rose-200 flex items-center gap-2 animate-pulse">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
              <span>{playerHackedAlert}</span>
            </div>
          )}

          {/* OZ-ASM Editor */}
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                handleApplyCode();
              }
            }}
            spellCheck={false}
            className="flex-1 w-full px-5 py-3 bg-[#171a21] text-emerald-200 font-mono text-sm leading-relaxed outline-none resize-none select-text"
          />

          {/* Compact Cost Cheat Bar */}
          <div className="px-4 py-1.5 bg-[#12151b] border-t border-slate-700/70 font-mono text-[10.5px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
            <span>FIRE[3]</span>
            <span>SEEK ENEMY/HEAL/CORE/OVER[2]</span>
            <span>DODGE[2]</span>
            <span>SHIELD[2]</span>
            <span>STEP UP/DOWN/LEFT/RIGHT[1]</span>
            <span>WAIT[1]</span>
          </div>

          {/* Apply / Start Footer */}
          <div className="px-4 py-2.5 bg-[#232730] border-t border-slate-700 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0 flex-1 text-xs font-bold truncate">
              {codeError || liveParse.error ? (
                <span className="text-rose-400">{codeError || liveParse.error}</span>
              ) : hotReloadToast ? (
                <span className="text-emerald-300 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> {hotReloadToast}</span>
              ) : (
                <span className="text-slate-400">Ctrl+Enter で試合中も即座にROM書き換え</span>
              )}
            </div>
            {phase === "PREP" ? (
              <button type="button" onClick={handleStartBattle} className="mf-btn-gold px-6 pt-1.5 pb-2.5 text-sm font-black flex items-center gap-1.5 cursor-pointer shrink-0">
                <Play className="w-4 h-4" /> 競技開始
              </button>
            ) : phase === "FIGHT" ? (
              <button
                type="button"
                disabled={!!liveParse.error}
                onClick={handleApplyCode}
                className={`mf-btn-gold px-5 pt-1.5 pb-2.5 text-xs font-black flex items-center gap-1 shrink-0 ${liveParse.error ? "opacity-45 cursor-not-allowed" : "cursor-pointer"}`}
              >
                <Zap className="w-3.5 h-3.5" /> ROM適用
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const nextArena = generateRandomArena();
                  setArenaInit(nextArena);
                  setPlayerBot({ x: 0, y: 3, hp: 180, maxHp: 180, energy: 45, maxEnergy: 100, shield: false, overdrive: false, facing: "RIGHT", lastResult: "待機中" });
                  setRivalBot({ x: GRID_W - 1, y: 3, hp: 180, maxHp: 180, energy: 45, maxEnergy: 100, shield: false, overdrive: false, facing: "LEFT", lastResult: "待機中" });
                  setItems(nextArena.items);
                  setDrones(nextArena.drones);
                  setRivalAsmLines([...RIVAL_BASE_ASM_LINES]);
                  setRivalCorruptedIdx(null);
                  pHackRef.current = 0; rHackRef.current = 0;
                  setPlayerHackGauge(0); setRivalHackGauge(0);
                  setPlayerHackedAlert("");
                  setLasers([]);
                  setPrepSec(30);
                  setPhase("PREP");
                }}
                className="mf-btn-gold px-5 pt-1.5 pb-2.5 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" /> 再戦する
              </button>
            )}
          </div>

          {/* Trace Log */}
          <div className="h-28 bg-[#0d1016] border-t border-slate-700/80 px-4 py-2 overflow-y-auto font-mono text-[11px] space-y-1 shrink-0">
            {traceLogs.map((l, i) => (
              <div key={i} className={l.includes("ハッキング") || l.includes("命中") ? "text-emerald-300 font-bold" : l.includes("警告") || l.includes("衝突") ? "text-rose-300 font-bold" : i === 0 ? "text-amber-200" : "text-slate-400"}>
                {l}
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COCKPIT VIEWPORT: 3D Monster Battle Monitor + Tactical 2D Map */}
        <div className="flex-1 flex flex-col justify-between p-3 bg-[#0a1019]/88 border-2 border-[#8a6a3b]/85 shadow-[0_0_28px_rgba(0,0,0,0.8)] relative overflow-hidden">
          <div className="grid grid-cols-2 gap-4 shrink-0">
            <div className="bg-black/65 border-2 border-sky-400/60 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-sky-200 truncate">{cleanPlayerName}</span>
                <span className="text-amber-300 font-mono">{playerBot.lastResult}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-emerald-300 w-6">HP</span>
                <div className="flex-1 h-2 bg-slate-900"><div className="h-full bg-emerald-400 transition-all duration-200" style={{ width: `${(playerBot.hp / playerBot.maxHp) * 100}%` }} /></div>
                <span className="w-10 text-right">{playerBot.hp}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-amber-300 w-6">EN</span>
                <div className="flex-1 h-1.5 bg-slate-900"><div className="h-full bg-amber-400 transition-all duration-200" style={{ width: `${playerBot.energy}%` }} /></div>
                <span className="w-10 text-right">{playerBot.energy}</span>
              </div>
            </div>

            <div className="bg-black/65 border-2 border-rose-400/60 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-rose-200 truncate">{rival.repoData.name} {rivalCorruptedIdx !== null ? "【汚染中】" : ""}</span>
                <span className="text-rose-300 font-mono">HACK {rivalHackGauge}%</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-rose-300 w-6">HP</span>
                <div className="flex-1 h-2 bg-slate-900"><div className="h-full bg-rose-500 transition-all duration-200" style={{ width: `${(rivalBot.hp / rivalBot.maxHp) * 100}%` }} /></div>
                <span className="w-10 text-right">{rivalBot.hp}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-amber-300 w-6">EN</span>
                <div className="flex-1 h-1.5 bg-slate-900"><div className="h-full bg-amber-400 transition-all duration-200" style={{ width: `${rivalBot.energy}%` }} /></div>
                <span className="w-10 text-right">{rivalBot.energy}</span>
              </div>
            </div>
          </div>

          {/* 3D Monster Battle Space (Default) + Toggleable 2D Tactical Map & Minimap */}
          <div className="flex-1 min-h-0 flex flex-col py-2 relative">
            {/* Compact View & Map Toolbar */}
            <div className="flex items-center justify-between mb-2 shrink-0 relative z-20">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    setViewMode("3D");
                  }}
                  className={`px-3 py-1 text-xs font-black border flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === "3D"
                      ? "bg-sky-600/90 border-sky-300 text-white"
                      : "bg-black/60 border-slate-600 text-slate-300 hover:border-sky-400"
                  }`}
                >
                  <Box className="w-3.5 h-3.5" /> 3Dバトル視点
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playSelect();
                    setViewMode("2D");
                  }}
                  className={`px-3 py-1 text-xs font-black border flex items-center gap-1.5 cursor-pointer transition-all ${
                    viewMode === "2D"
                      ? "bg-amber-600/90 border-amber-300 text-white"
                      : "bg-black/60 border-slate-600 text-slate-300 hover:border-amber-300"
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" /> 2D戦術マップ
                </button>
              </div>

              {viewMode === "3D" && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setCameraPreset((c) => (c === "TACTICAL" ? "DYNAMIC" : "TACTICAL"));
                    }}
                    className="px-2.5 py-1 text-[11px] font-black bg-black/60 hover:bg-slate-800 border border-slate-600 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-sky-300" />
                    {cameraPreset === "TACTICAL" ? "俯瞰カメラ" : "迫力カメラ"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setShowMinimap((v) => !v);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-black border flex items-center gap-1 cursor-pointer ${
                      showMinimap
                        ? "bg-emerald-900/75 border-emerald-400/75 text-emerald-200"
                        : "bg-black/60 border-slate-600 text-slate-400"
                    }`}
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    ミニマップ {showMinimap ? "ON" : "OFF"}
                  </button>
                </div>
              )}
            </div>

            {/* MAIN STAGE AREA (Colosseum Backdrop + 3D Monster Battle Space) */}
            <div className="flex-1 min-h-0 relative flex items-center justify-center border-2 border-[#b7894a]/85 bg-[#060b14] overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.85)]">
              <div
                className="absolute inset-0 bg-cover bg-center opacity-42 pointer-events-none"
                style={{ backgroundImage: "url('/arena-livehack.jpg')" }}
              />
              {/* Cockpit HUD Reticle Corner Brackets */}
              <div className="absolute top-2 left-2 w-5 h-5 border-t-2 border-l-2 border-sky-400/75 pointer-events-none z-20" />
              <div className="absolute top-2 right-2 w-5 h-5 border-t-2 border-r-2 border-sky-400/75 pointer-events-none z-20" />
              <div className="absolute bottom-2 left-2 w-5 h-5 border-b-2 border-l-2 border-sky-400/75 pointer-events-none z-20" />
              <div className="absolute bottom-2 right-2 w-5 h-5 border-b-2 border-r-2 border-sky-400/75 pointer-events-none z-20" />
              {viewMode === "3D" ? (
                <>
                  <LiveDuelStage3D
                    gridW={GRID_W}
                    gridH={GRID_H}
                    walls={wallsArray}
                    hazards={hazardsArray}
                    items={items3D}
                    drones={drones}
                    playerBot={playerBot}
                    rivalBot={rivalBot}
                    lasers={lasers}
                    playerModelPath={playerModelPath}
                    rivalModelPath={rivalModelPath}
                    cameraPreset={cameraPreset}
                    isPlayerHacked={Boolean(playerHackedAlert)}
                  />

                  {/* Subtle Drag Hint */}
                  <div className="absolute top-2.5 left-3 pointer-events-none px-2.5 py-0.5 bg-black/55 border border-white/15 text-[10px] font-bold text-slate-300">
                    ドラッグで3D視点回転
                  </div>

                  {/* COMPACT 2D TACTICAL MINIMAP OVERLAY (Click to expand to full 2D map!) */}
                  {showMinimap && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isMuted) audio.playSelect();
                        setViewMode("2D");
                      }}
                      title="クリックで2D戦術マップを拡大表示"
                      className="absolute bottom-2.5 right-2.5 z-20 w-[166px] bg-black/82 hover:bg-black/92 border-2 border-amber-400/75 hover:border-amber-300 p-1.5 shadow-2xl cursor-pointer transition-all group"
                    >
                      <div className="flex items-center justify-between text-[9px] font-black text-amber-200 mb-1 px-0.5">
                        <span>2Dマップ</span>
                        <span className="text-slate-400 group-hover:text-amber-300">拡大 ↗</span>
                      </div>
                      <div
                        className="w-full aspect-[9/7] bg-[#0f1722] border border-slate-700 grid"
                        style={{
                          gridTemplateColumns: `repeat(${GRID_W}, minmax(0, 1fr))`,
                          gridTemplateRows: `repeat(${GRID_H}, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: GRID_W * GRID_H }).map((_, idx) => {
                          const x = idx % GRID_W;
                          const y = Math.floor(idx / GRID_W);
                          const wall = wallSet.has(`${x},${y}`);
                          const isHazard = hazardSet.has(`${x},${y}`);
                          const item = items.find((it) => it.x === x && it.y === y);
                          const drone = drones.find((d) => d.x === x && d.y === y);
                          const isP = playerBot.x === x && playerBot.y === y;
                          const isR = rivalBot.x === x && rivalBot.y === y;
                          return (
                            <div
                              key={`mm-${x}-${y}`}
                              className={`border-[0.5px] border-slate-800/70 flex items-center justify-center ${
                                wall ? "bg-[#6d5943]" : isHazard ? "bg-rose-950" : "bg-[#111b24]"
                              }`}
                            >
                              {isP ? (
                                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 ring-1 ring-white" />
                              ) : isR ? (
                                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-1 ring-white" />
                              ) : drone ? (
                                <span className="w-2 h-2 rounded-full bg-fuchsia-400" />
                              ) : item ? (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    item.type === "ENERGY"
                                      ? "bg-amber-300"
                                      : item.type === "HEAL"
                                      ? "bg-emerald-400"
                                      : "bg-fuchsia-300"
                                  }`}
                                />
                              ) : isHazard ? (
                                <span className="w-1 h-1 bg-orange-400" />
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </button>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-3">
                  <div
                    className="relative w-full max-w-[600px] aspect-[9/7] bg-[#131d28] border border-slate-600/80 shadow-2xl grid"
                    style={{
                      gridTemplateColumns: `repeat(${GRID_W}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${GRID_H}, minmax(0, 1fr))`,
                    }}
                  >
                    {Array.from({ length: GRID_W * GRID_H }).map((_, idx) => {
                      const x = idx % GRID_W;
                      const y = Math.floor(idx / GRID_W);
                      const wall = wallSet.has(`${x},${y}`);
                      const isHazard = hazardSet.has(`${x},${y}`);
                      const item = items.find((it) => it.x === x && it.y === y);
                      const drone = drones.find((d) => d.x === x && d.y === y);
                      const isP = playerBot.x === x && playerBot.y === y;
                      const isR = rivalBot.x === x && rivalBot.y === y;

                      return (
                        <div
                          key={`${x}-${y}`}
                          className={`border border-slate-700/45 relative flex items-center justify-center ${
                            wall
                              ? "bg-gradient-to-br from-[#5e4d3a] to-[#342a1f] border-[#8c7355]/70"
                              : isHazard
                              ? "bg-gradient-to-br from-orange-950/90 to-rose-950/90 border-orange-500/55"
                              : "bg-[#111b24]"
                          }`}
                        >
                          {isHazard && !isP && !isR && !drone && (
                            <span className="text-[10px] font-mono font-black text-orange-400/90">▲-12</span>
                          )}
                          {item && !isP && !isR && (
                            <div
                              className={`w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-black text-slate-950 animate-pulse ${
                                item.type === "ENERGY"
                                  ? "bg-amber-400"
                                  : item.type === "HEAL"
                                  ? "bg-emerald-400"
                                  : "bg-fuchsia-400"
                              }`}
                            >
                              {item.type === "ENERGY" ? "E" : item.type === "HEAL" ? "+" : "×2"}
                            </div>
                          )}
                          {drone && !isP && !isR && (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-purple-900 border-2 border-rose-200 flex items-center justify-center text-[9px] font-mono font-black text-white">
                              BOT
                            </div>
                          )}
                          {isP && (
                            <div
                              className={`relative w-full h-full flex items-center justify-center ${
                                playerBot.overdrive
                                  ? "ring-2 ring-inset ring-fuchsia-300 bg-fuchsia-500/20"
                                  : playerBot.shield
                                  ? "ring-2 ring-inset ring-cyan-300 bg-cyan-500/20"
                                  : "bg-sky-500/20"
                              }`}
                            >
                              {playerThumb ? (
                                <img src={playerThumb} alt="" className="w-[88%] h-[88%] object-contain" />
                              ) : (
                                <span className="text-xs font-black text-sky-300">YOU</span>
                              )}
                              {playerBot.shield && <Shield className="w-4 h-4 text-cyan-200 absolute top-0.5 right-0.5" />}
                            </div>
                          )}
                          {isR && (
                            <div
                              className={`relative w-full h-full flex items-center justify-center ${
                                rivalBot.overdrive
                                  ? "ring-2 ring-inset ring-fuchsia-300 bg-fuchsia-500/20"
                                  : rivalBot.shield
                                  ? "ring-2 ring-inset ring-rose-300 bg-rose-500/25"
                                  : "bg-rose-500/20"
                              }`}
                            >
                              {rivalThumb ? (
                                <img src={rivalThumb} alt="" className="w-[88%] h-[88%] object-contain" />
                              ) : (
                                <span className="text-xs font-black text-rose-300">CPU</span>
                              )}
                              {rivalBot.shield && <Shield className="w-4 h-4 text-rose-200 absolute top-0.5 right-0.5" />}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <svg viewBox={`0 0 ${GRID_W * 100} ${GRID_H * 100}`} className="absolute inset-0 w-full h-full pointer-events-none z-20">
                      {lasers.map((l) => (
                        <g key={l.id}>
                          <line x1={l.fromX * 100 + 50} y1={l.fromY * 100 + 50} x2={l.toX * 100 + 50} y2={l.toY * 100 + 50} stroke={l.color} strokeWidth={l.hit ? 14 : 8} strokeLinecap="round" opacity="0.9" />
                          <line x1={l.fromX * 100 + 50} y1={l.fromY * 100 + 50} x2={l.toX * 100 + 50} y2={l.toY * 100 + 50} stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
                          {l.hit && <circle cx={l.toX * 100 + 50} cy={l.toY * 100 + 50} r="28" fill="#fde047" opacity="0.85" />}
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>
              )}

              {phase === "RESULT" && (
                <div className="absolute inset-0 z-30 bg-black/75 flex flex-col items-center justify-center gap-2 animate-[fadeIn_0.2s_ease-out]">
                  <div className={`text-6xl font-black ps2-text-outline ${wonMatch ? "text-amber-300" : "text-rose-400"}`}>
                    {wonMatch ? "勝利！" : "敗北…"}
                  </div>
                  <div className="text-base font-black text-white">{wonMatch ? "+550G / +28 RP 獲得！" : "+140G 獲得"}</div>
                </div>
              )}
            </div>
          </div>

          <div className="text-center text-[11px] font-mono text-slate-400 shrink-0">
            ■石柱 / ▲危険床(-12HP) / ●E(+30EN)・+(+26HP)・×2(1.8倍) / BOT(巡回お邪魔敵)
          </div>
        </div>
      </div>

      {/* CENTER COCKPIT EMERGENCY INTRUSION WARNING OVERLAY (When Enemy Hacks Player Code!) */}
      {hackAlertOverlay && (
        <div className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center animate-[fadeIn_0.12s_ease-out]">
          {/* Red Strobe Wash + Scanlines */}
          <div
            className="absolute inset-0 animate-pulse"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgba(225,29,72,0.18) 0%, rgba(159,18,57,0.58) 70%, rgba(69,10,24,0.82) 100%)",
            }}
          />
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 4px)",
            }}
          />

          {/* Dramatic Full-Width Cockpit Warning Banner */}
          <div className="relative w-full max-w-3xl mx-6 bg-[#18050a]/96 border-y-4 border-rose-500 shadow-[0_0_80px_rgba(244,63,94,0.9)] overflow-hidden">
            {/* Top Hazard Stripe */}
            <div
              className="h-3.5 w-full"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, #f43f5e 0px, #f43f5e 16px, #140409 16px, #140409 32px)",
              }}
            />
            <div className="px-8 py-6 flex items-center justify-center gap-6">
              <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
                <div className="absolute inset-0 rounded-full bg-rose-600/35 border-2 border-rose-400 animate-ping" />
                <div className="relative w-16 h-16 rounded-full bg-rose-950 border-2 border-rose-300 flex items-center justify-center shadow-[0_0_24px_rgba(244,63,94,0.9)]">
                  <AlertTriangle className="w-9 h-9 text-rose-300" />
                </div>
              </div>
              <div className="space-y-1.5 text-left">
                <div className="text-xs font-mono font-black tracking-[0.28em] text-rose-300">
                  EMERGENCY ALERT // CODE INTRUSION DETECTED
                </div>
                <div className="text-3xl md:text-4xl font-black tracking-wider text-white ps2-text-outline">
                  敵のハッキングを検知！！
                </div>
                <div className="text-sm md:text-base font-black text-amber-200">
                  思考ROM <span className="font-mono text-rose-300 px-1.5 py-0.5 bg-rose-950 border border-rose-400/70">L{hackAlertOverlay.lineNo}</span> が
                  <span className="font-mono text-white mx-1">「{hackAlertOverlay.payload}」</span>に改ざんされた！今すぐ修復してROM適用せよ！
                </div>
              </div>
            </div>
            {/* Bottom Hazard Stripe */}
            <div
              className="h-3.5 w-full"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(-45deg, #f43f5e 0px, #f43f5e 16px, #140409 16px, #140409 32px)",
              }}
            />
          </div>
        </div>
      )}

      {/* ENEMY 1-LINE CODE INJECTION MODAL (When HACK = 100%!) */}
      {isHackModalOpen && (
        <div onClick={() => setIsHackModalOpen(false)} className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-[fadeIn_0.15s_ease-out]">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl bg-[#110c18] border-2 border-fuchsia-400 p-6 space-y-4 shadow-[0_0_40px_rgba(232,121,249,0.5)]">
            <div className="flex items-center justify-between border-b border-fuchsia-400/30 pb-2.5">
              <span className="text-base font-black text-fuchsia-300 flex items-center gap-2">
                <Skull className="w-5 h-5" /> 敵コードへ侵入（1行だけ改ざん可能）
              </span>
              <button type="button" onClick={() => setIsHackModalOpen(false)} className="text-xs font-black text-slate-400 hover:text-white cursor-pointer">閉じる</button>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">① 改ざんする敵の行を選択：</div>
              {rivalAsmLines.map((ln, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedHackTargetLine(idx)}
                  className={`w-full text-left px-3 py-2 font-mono text-xs border transition-all cursor-pointer flex items-center gap-2 ${
                    selectedHackTargetLine === idx
                      ? "bg-fuchsia-950/90 border-fuchsia-300 text-white"
                      : "bg-black/55 border-slate-700 text-slate-300 hover:border-fuchsia-400/60"
                  }`}
                >
                  <span className="text-fuchsia-400 font-black">L{idx + 1}</span>
                  <span>{ln}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-300">② 注入する妨害命令を選択（即発動・14秒間汚染）：</div>
              <div className="grid grid-cols-2 gap-2">
                {HACK_INJECTIONS.map((inj) => (
                  <button
                    key={inj.code}
                    type="button"
                    onClick={() => handleInjectEnemyLine(inj.code)}
                    className="py-2.5 px-3 bg-rose-950/90 hover:bg-rose-800 border-2 border-rose-400 text-xs font-black text-white cursor-pointer"
                  >
                    {inj.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OZ-ASM Command Reference Modal */}
      {showRuleModal && (
        <div onClick={() => setShowRuleModal(false)} className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="ps2-glass w-full max-w-xl px-10 pt-8 pb-10 space-y-3 text-white">
            <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
              <span className="ps2-green-label px-4 pt-1 pb-2 text-base font-black">OZ-ASM 命令リファレンス</span>
              <button type="button" onClick={() => setShowRuleModal(false)} className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer">閉じる</button>
            </div>
            <div className="bg-black/55 border border-white/15 p-4 text-xs font-mono text-slate-100 space-y-1.5 leading-relaxed">
              <p className="text-amber-300 font-sans font-black">書式：IF &lt;条件&gt; &lt;命令&gt; または &lt;命令&gt;（最大8行 / 14 MEM）</p>
              <p>・条件：LOS / ENEMY_LOS / HP&lt;数値 / EN&lt;数値 / DIST&lt;数値 / DRONE&lt;数値 / HAS_HEAL / HAS_CORE / HAS_OVER</p>
              <p>・FIRE [3 MEM]：直線レーザー（15EN消費・22DMG）</p>
              <p>・SEEK ENEMY|HEAL|CORE|OVER [2 MEM]：対象へBFS自動迂回移動</p>
              <p>・DODGE [2 MEM]：ドローン・危険床・射線から自動回避</p>
              <p>・SHIELD [2 MEM]：防御障壁（10EN・ダメージ75%軽減）</p>
              <p>・STEP UP|DOWN|LEFT|RIGHT [1 MEM] / WAIT [1 MEM] (+14EN)</p>
              <p className="text-fuchsia-300 font-sans font-black pt-1">★ HACKゲージ100%で敵のコード1行を改ざん可能！逆に自分が改ざんされたら即座に書き直して適用せよ！</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
