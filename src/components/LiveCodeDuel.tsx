import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  HelpCircle,
  Play,
  Radar,
  RotateCcw,
  Shield,
  Zap,
} from "lucide-react";
import type { Monster } from "../utils/monster";
import type { RivalEntry } from "../utils/battle";
import { buildRivalMonster, RIVAL_ROSTER } from "../utils/battle";
import { getBattleArtById, type BattleArtId } from "../utils/battleArts";
import { MonsterRenderer, renderMonsterModelThumbnail } from "./MonsterRenderer";
import { getModelPathForLanguage } from "../utils/monster";
import { audio } from "../utils/audio";

export type BotDir = "UP" | "DOWN" | "LEFT" | "RIGHT";
export type BotCommand =
  | { op: "MOVE"; dir: BotDir }
  | { op: "FIRE"; dir: BotDir }
  | { op: "SHIELD" }
  | { op: "WAIT" };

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
  hp: number;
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

/** Procedurally generate a guaranteed-connected symmetrical arena with random walls, hazard traps, items & roaming drones */
function generateRandomArena(): {
  walls: Set<string>;
  hazards: Set<string>;
  items: FieldItem[];
  drones: HazardDrone[];
} {
  for (let attempt = 0; attempt < 25; attempt++) {
    const walls = new Set<string>();
    const hazards = new Set<string>();
    const pillarPairs = 4 + Math.floor(Math.random() * 4); // 8..14 symmetrical pillars
    for (let i = 0; i < pillarPairs; i++) {
      const x = 1 + Math.floor(Math.random() * 4); // 1..4
      const y = Math.floor(Math.random() * GRID_H);
      if ((x === 0 && y === 3) || (x === 1 && y === 3)) continue;
      walls.add(`${x},${y}`);
      walls.add(`${GRID_W - 1 - x},${y}`);
    }
    // Verify player (0,3) can reach rival (8,3) via BFS
    if (!bfsNextStep(walls, 0, 3, GRID_W - 1, 3)) continue;

    // Place 2..4 symmetrical magma/electric hazard floor tiles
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
    const types: ItemType[] = ["ENERGY", "HEAL", "OVERDRIVE"];
    const items: FieldItem[] = types.map((type) => {
      const [x, y] = pickOpen(occ);
      return { x, y, type };
    });

    const droneCount = Math.random() < 0.55 ? 2 : 1;
    const drones: HazardDrone[] = Array.from({ length: droneCount }).map((_, idx) => {
      const [x, y] = pickOpen(occ);
      return { id: idx + 1, x, y, hp: 20 };
    });

    return { walls, hazards, items, drones };
  }
  return {
    walls: new Set(["3,2", "5,2", "3,4", "5,4"]),
    hazards: new Set(["4,3"]),
    items: [{ x: 4, y: 1, type: "ENERGY" }, { x: 4, y: 5, type: "HEAL" }],
    drones: [{ id: 1, x: 4, y: 2, hp: 20 }],
  };
}

const DIR_DELTA: Record<BotDir, [number, number]> = {
  UP: [0, -1],
  DOWN: [0, 1],
  LEFT: [-1, 0],
  RIGHT: [1, 0],
};

const VALID_DIRS = new Set<BotDir>(["UP", "DOWN", "LEFT", "RIGHT"]);

function isWallAt(walls: Set<string>, x: number, y: number): boolean {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return true;
  return walls.has(`${x},${y}`);
}

/** Raycast laser along a cardinal direction until hitting a wall, target, or arena edge */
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
    if (isWallAt(walls, nx, ny)) {
      return { hit: false, hitWall: true, endX: cx, endY: cy };
    }
    cx = nx;
    cy = ny;
    if (cx === targetX && cy === targetY) {
      return { hit: true, hitWall: false, endX: cx, endY: cy };
    }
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

/** BFS shortest-path first step (Micromouse pathfinder helper available via map.nextStepToward) */
function bfsNextStep(walls: Set<string>, sx: number, sy: number, tx: number, ty: number): BotDir | null {
  if (sx === tx && sy === ty) return null;
  const visited = new Set<string>([`${sx},${sy}`]);
  const queue: Array<{ x: number; y: number; firstDir: BotDir }> = [];
  for (const dir of ["UP", "DOWN", "LEFT", "RIGHT"] as BotDir[]) {
    const [dx, dy] = DIR_DELTA[dir];
    const nx = sx + dx;
    const ny = sy + dy;
    if (!isWallAt(walls, nx, ny)) {
      if (nx === tx && ny === ty) return dir;
      visited.add(`${nx},${ny}`);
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
      if (!visited.has(key) && !isWallAt(walls, nx, ny)) {
        if (nx === tx && ny === ty) return cur.firstDir;
        visited.add(key);
        queue.push({ x: nx, y: ny, firstDir: cur.firstDir });
      }
    }
  }
  return null;
}

// Intentionally naive starter code: walks straight without checking walls or LOS -> clearly shows WHY coding matters!
const STARTER_BOT_CODE = `// 初期コード（単純直進）：壁で詰まりやすく射線も確認しません
// 射線判定(map.lineOfSight)や経路探索(map.nextStepToward)を使って改造しよう！
if (me.x < enemy.x) return { op: "MOVE", dir: "RIGHT" };
if (me.x > enemy.x) return { op: "MOVE", dir: "LEFT" };
if (me.y < enemy.y) return { op: "MOVE", dir: "DOWN" };
if (me.y > enemy.y) return { op: "MOVE", dir: "UP" };
return { op: "WAIT" };`;

const SAMPLE_SNIPER_CODE = `// サンプル：射線が通ったら狙撃、危険床＆ドローンを避けつつアイテム回収！
const losDir = map.lineOfSight(me.x, me.y, enemy.x, enemy.y);
if (losDir && me.energy >= 15) {
  return { op: "FIRE", dir: losDir };
}
// HPが減っていたら回復アイテムを優先回収
const healItem = map.items.find((it) => it.type === "HEAL");
if (me.hp < 65 && healItem) {
  const d = map.nextStepToward(me.x, me.y, healItem.x, healItem.y);
  if (d) return { op: "MOVE", dir: d };
}
// EN不足ならエネルギーコアか強化アイテムを回収
if (me.energy < 25 && map.items.length > 0) {
  const it = map.items[0];
  const d = map.nextStepToward(me.x, me.y, it.x, it.y);
  if (d) return { op: "MOVE", dir: d };
}
// 相手に向かってBFSで迂回移動
const d = map.nextStepToward(me.x, me.y, enemy.x, enemy.y);
if (d) return { op: "MOVE", dir: d };
return { op: "WAIT" };`;

type UserBotFn = (me: BotState, enemy: BotState, map: any, tick: number) => BotCommand;

function compileBotCode(source: string): { fn: UserBotFn | null; error: string | null } {
  try {
    const raw = new Function("me", "enemy", "map", "tick", `"use strict";\n${source}`) as (
      me: any,
      enemy: any,
      map: any,
      tick: number
    ) => any;
    const dummyBot: BotState = { x: 1, y: 3, hp: 100, maxHp: 100, energy: 40, maxEnergy: 100, shield: false, overdrive: false, facing: "RIGHT", lastResult: "" };
    const dummyMap = {
      width: GRID_W,
      height: GRID_H,
      cores: [],
      items: [],
      drones: [],
      isWall: () => false,
      isHazard: () => false,
      lineOfSight: () => null,
      nextStepToward: () => "RIGHT",
    };
    const testOut = raw({ ...dummyBot }, { ...dummyBot, x: 7 }, dummyMap, 1);
    if (!testOut || typeof testOut !== "object" || !["MOVE", "FIRE", "SHIELD", "WAIT"].includes(testOut.op)) {
      return { fn: null, error: '戻り値は { op: "MOVE"|"FIRE", dir: "UP"|"DOWN"|"LEFT"|"RIGHT" } または { op: "SHIELD"|"WAIT" } です' };
    }
    return {
      fn: (me, enemy, map, tick) => {
        try {
          const out = raw({ ...me }, { ...enemy }, map, tick);
          if (!out || typeof out !== "object") return { op: "WAIT" };
          if ((out.op === "MOVE" || out.op === "FIRE") && VALID_DIRS.has(out.dir)) {
            return { op: out.op, dir: out.dir };
          }
          if (out.op === "SHIELD" || out.op === "WAIT") return { op: out.op };
          return { op: "WAIT" };
        } catch {
          return { op: "WAIT" };
        }
      },
      error: null,
    };
  } catch (err: any) {
    return { fn: null, error: err?.message || "構文エラーがあります" };
  }
}

/** Smart competitive rival bot: hunts items, dodges walls/hazards, and snipes! */
function runRivalBot(me: BotState, enemy: BotState, walls: Set<string>, items: FieldItem[], tick: number): BotCommand {
  const losDir = hasLineOfSight(walls, me.x, me.y, enemy.x, enemy.y);
  if (losDir && me.energy >= 15) {
    if (me.hp < 40 && enemy.energy >= 15 && tick % 3 === 0) return { op: "SHIELD" };
    return { op: "FIRE", dir: losDir };
  }
  const heal = items.find((i) => i.type === "HEAL");
  if (me.hp < 60 && heal) {
    const step = bfsNextStep(walls, me.x, me.y, heal.x, heal.y);
    if (step) return { op: "MOVE", dir: step };
  }
  if (me.energy < 25 && items.length > 0) {
    const step = bfsNextStep(walls, me.x, me.y, items[0].x, items[0].y);
    if (step) return { op: "MOVE", dir: step };
  }
  const step = bfsNextStep(walls, me.x, me.y, enemy.x, enemy.y);
  if (step) return { op: "MOVE", dir: step };
  return { op: "WAIT" };
}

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

  const [code, setCode] = useState<string>(STARTER_BOT_CODE);
  const [appliedCode, setAppliedCode] = useState<string>(STARTER_BOT_CODE);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [hotReloadToast, setHotReloadToast] = useState<string>("");

  const [tick, setTick] = useState<number>(0);
  const [playerBot, setPlayerBot] = useState<BotState>({
    x: 0,
    y: 3,
    hp: 100,
    maxHp: 100,
    energy: 40,
    maxEnergy: 100,
    shield: false,
    overdrive: false,
    facing: "RIGHT",
    lastResult: "待機中",
  });
  const [rivalBot, setRivalBot] = useState<BotState>({
    x: GRID_W - 1,
    y: 3,
    hp: 100,
    maxHp: 100,
    energy: 40,
    maxEnergy: 100,
    shield: false,
    overdrive: false,
    facing: "LEFT",
    lastResult: "待機中",
  });
  const [items, setItems] = useState<FieldItem[]>(() => arenaInit.items);
  const [drones, setDrones] = useState<HazardDrone[]>(() => arenaInit.drones);
  const [lasers, setLasers] = useState<LaserFx[]>([]);
  const [traceLogs, setTraceLogs] = useState<string[]>(["事前プログラミング時間：壁・危険床・お邪魔ドローンを確認してAIを組もう！"]);
  const [wonMatch, setWonMatch] = useState<boolean>(false);

  const botFnRef = useRef<UserBotFn>(compileBotCode(STARTER_BOT_CODE).fn!);
  const pRef = useRef(playerBot);
  const rRef = useRef(rivalBot);
  const itemsRef = useRef(items);
  const dronesRef = useRef(drones);
  const tickRef = useRef(0);

  useEffect(() => { pRef.current = playerBot; }, [playerBot]);
  useEffect(() => { rRef.current = rivalBot; }, [rivalBot]);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => { dronesRef.current = drones; }, [drones]);

  // Load 3D monster portrait icons for the 2D Tactical Grid tiles!
  useEffect(() => {
    const pPath = monster.modelPath || getModelPathForLanguage(monster.language);
    const rPath = rivalMonster.modelPath || getModelPathForLanguage(rivalMonster.language);
    renderMonsterModelThumbnail(pPath).then((u) => u && setPlayerThumb(u));
    renderMonsterModelThumbnail(rPath).then((u) => u && setRivalThumb(u));
  }, [monster, rivalMonster]);

  // Matchmaking -> VS Cut-In -> Prep sequence (proper online duel presentation!)
  useEffect(() => {
    if (phase === "MATCHING") {
      const secInt = window.setInterval(() => setMatchSec((s) => s + 1), 1000);
      const tFound = window.setTimeout(() => {
        if (!isMuted) audio.playCutInFlash();
        setPhase("VS_CUTIN");
      }, 1500);
      return () => {
        window.clearInterval(secInt);
        window.clearTimeout(tFound);
      };
    }
    if (phase === "VS_CUTIN") {
      const tPrep = window.setTimeout(() => {
        setPhase("PREP");
      }, 2100);
      return () => window.clearTimeout(tPrep);
    }
  }, [phase, isMuted]);

  // Pre-match programming countdown
  useEffect(() => {
    if (phase !== "PREP") return;
    if (prepSec <= 0) {
      handleStartBattle();
      return;
    }
    const id = window.setTimeout(() => setPrepSec((s) => s - 1), 1000);
    return () => window.clearTimeout(id);
  }, [phase, prepSec]);

  const handleApplyCode = (override?: string) => {
    const src = override !== undefined ? override : code;
    const compiled = compileBotCode(src);
    if (compiled.error || !compiled.fn) {
      setCodeError(compiled.error);
      if (!isMuted) audio.playError();
      return false;
    }
    setCodeError(null);
    botFnRef.current = compiled.fn;
    setAppliedCode(src);
    if (!isMuted) audio.playConfirm();
    setHotReloadToast("ロボット制御コードを書き換えました！");
    window.setTimeout(() => setHotReloadToast(""), 1500);
    return true;
  };

  const handleStartBattle = () => {
    handleApplyCode();
    if (!isMuted) audio.playCutInFlash();
    tickRef.current = 0;
    setTick(0);
    setTraceLogs(["競技スタート！ロボットの挙動を見ながらリアルタイムでコードを修正せよ！"]);
    setPhase("FIGHT");
  };

  // Real-Time 480ms Spatial Robotics Simulation Loop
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

      // Passive energy regen (+4 per tick)
      p.energy = Math.min(p.maxEnergy, p.energy + 4);
      r.energy = Math.min(r.maxEnergy, r.energy + 4);

      const mapApi = {
        width: GRID_W,
        height: GRID_H,
        cores: curItems.filter((it) => it.type === "ENERGY").map((c) => ({ x: c.x, y: c.y })),
        items: curItems.map((it) => ({ ...it })),
        drones: curDrones.map((d) => ({ ...d })),
        isWall: (x: number, y: number) => isWallAt(wallSet, x, y),
        isHazard: (x: number, y: number) => hazardSet.has(`${x},${y}`),
        lineOfSight: (x1: number, y1: number, x2: number, y2: number) => hasLineOfSight(wallSet, x1, y1, x2, y2),
        nextStepToward: (sx: number, sy: number, tx: number, ty: number) => bfsNextStep(wallSet, sx, sy, tx, ty),
      };

      const pCmd = botFnRef.current(p, r, mapApi, nextTick);
      const rCmd = runRivalBot(r, p, wallSet, curItems, nextTick);

      const tickLasers: LaserFx[] = [];
      let pTrace = "";
      let pHitSound = false;
      let rHitSound = false;

      // 1. Resolve Shields first
      if (pCmd.op === "SHIELD" && p.energy >= 10) {
        p.energy -= 10;
        p.shield = true;
        p.lastResult = "シールド展開";
        pTrace = `T${nextTick} SHIELD (EN-10)`;
      }
      if (rCmd.op === "SHIELD" && r.energy >= 10) {
        r.energy -= 10;
        r.shield = true;
        r.lastResult = "シールド展開";
      }

      // 2. Resolve Movement, Wall Collisions, Hazard Floor Damage & Multi-Type Item Pickups
      const applyMove = (bot: BotState, other: BotState, dir: BotDir, isPlayer: boolean) => {
        bot.facing = dir;
        const [dx, dy] = DIR_DELTA[dir];
        const nx = bot.x + dx;
        const ny = bot.y + dy;
        if (isWallAt(wallSet, nx, ny) || (nx === other.x && ny === other.y)) {
          bot.lastResult = "壁に衝突！";
          if (isPlayer) pTrace = `T${nextTick} MOVE ${dir} → [壁衝突！迂回が必要]`;
          return;
        }
        bot.x = nx;
        bot.y = ny;
        bot.lastResult = `${dir}へ移動`;
        if (isPlayer) pTrace = `T${nextTick} MOVE ${dir} → (${nx},${ny})`;

        // Hazard trap tile damage!
        if (hazardSet.has(`${nx},${ny}`)) {
          bot.hp = Math.max(0, bot.hp - 10);
          bot.lastResult = "危険床 -10HP!";
          if (isPlayer) pTrace += " ⚠危険床(-10HP)";
        }

        // Pickup items (ENERGY / HEAL / OVERDRIVE)
        const iIdx = curItems.findIndex((it) => it.x === nx && it.y === ny);
        if (iIdx !== -1) {
          const picked = curItems.splice(iIdx, 1)[0];
          if (picked.type === "ENERGY") {
            bot.energy = Math.min(bot.maxEnergy, bot.energy + 30);
            bot.lastResult = "コア +30EN!";
            if (isPlayer) pTrace += " ★コア+30EN";
          } else if (picked.type === "HEAL") {
            bot.hp = Math.min(bot.maxHp, bot.hp + 24);
            bot.lastResult = "回復 +24HP!";
            if (isPlayer) pTrace += " ★回復+24HP";
          } else {
            bot.overdrive = true;
            bot.lastResult = "出力強化 1.8倍!";
            if (isPlayer) pTrace += " ★次弾1.8倍!";
          }
        }
      };

      if (pCmd.op === "MOVE") applyMove(p, r, pCmd.dir, true);
      if (rCmd.op === "MOVE") applyMove(r, p, rCmd.dir, false);

      // 3. Resolve WAIT
      if (pCmd.op === "WAIT") {
        p.energy = Math.min(p.maxEnergy, p.energy + 12);
        p.lastResult = "待機 (+12EN)";
        pTrace = `T${nextTick} WAIT (+12EN)`;
      }
      if (rCmd.op === "WAIT") {
        r.energy = Math.min(r.maxEnergy, r.energy + 12);
        r.lastResult = "待機 (+12EN)";
      }

      // 4. Resolve Laser FIRE (Can also destroy roaming Hazard Drones for +20EN bonus!)
      const applyFire = (shooter: BotState, target: BotState, dir: BotDir, isPlayer: boolean) => {
        shooter.facing = dir;
        if (shooter.energy < 15) {
          shooter.lastResult = "EN不足で不発！";
          if (isPlayer) pTrace = `T${nextTick} FIRE ${dir} → [EN不足(必要15)]`;
          return;
        }
        shooter.energy -= 15;
        const baseDmg = shooter.overdrive ? 40 : 22;
        shooter.overdrive = false;
        const ray = traceLaser(wallSet, shooter.x, shooter.y, dir, target.x, target.y);
        tickLasers.push({
          fromX: shooter.x,
          fromY: shooter.y,
          toX: ray.endX,
          toY: ray.endY,
          color: isPlayer ? activeArt.primaryColor : "#f43f5e",
          hit: ray.hit,
          id: Date.now() + (isPlayer ? 1 : 2),
        });
        if (ray.hit) {
          const dmg = target.shield ? Math.round(baseDmg * 0.25) : baseDmg;
          target.hp = Math.max(0, target.hp - dmg);
          shooter.lastResult = `命中 -${dmg}HP!`;
          if (isPlayer) {
            pHitSound = true;
            pTrace = `T${nextTick} FIRE ${dir} → 命中！(-${dmg}HP)`;
          } else {
            rHitSound = true;
          }
        } else {
          // Check if laser destroyed a roaming hazard drone along the ray!
          const hitDroneIdx = curDrones.findIndex(
            (d) =>
              (d.x === shooter.x && ((dir === "UP" && d.y < shooter.y && d.y >= ray.endY) || (dir === "DOWN" && d.y > shooter.y && d.y <= ray.endY))) ||
              (d.y === shooter.y && ((dir === "LEFT" && d.x < shooter.x && d.x >= ray.endX) || (dir === "RIGHT" && d.x > shooter.x && d.x <= ray.endX)))
          );
          if (hitDroneIdx !== -1) {
            curDrones.splice(hitDroneIdx, 1);
            shooter.energy = Math.min(shooter.maxEnergy, shooter.energy + 20);
            shooter.lastResult = "ドローン撃破 +20EN!";
            if (isPlayer) {
              pHitSound = true;
              pTrace = `T${nextTick} FIRE ${dir} → お邪魔ドローン撃破！(+20EN)`;
            }
          } else {
            shooter.lastResult = ray.hitWall ? "壁に遮られた！" : "空振り！";
            if (isPlayer) {
              pTrace = `T${nextTick} FIRE ${dir} → [外れ: ${ray.hitWall ? "射線上に壁あり" : "敵が軸上にいない"}]`;
            }
          }
        }
      };

      if (pCmd.op === "FIRE") applyFire(p, r, pCmd.dir, true);
      if (rCmd.op === "FIRE" && r.hp > 0) applyFire(r, p, rCmd.dir, false);

      // 5. Roaming Neutral Hazard Drones step randomly every 2 ticks & shock any adjacent/colliding bot!
      if (nextTick % 2 === 0) {
        curDrones.forEach((d) => {
          const dirs: BotDir[] = ["UP", "DOWN", "LEFT", "RIGHT"];
          for (let t = 0; t < 4; t++) {
            const dir = dirs[Math.floor(Math.random() * 4)];
            const [dx, dy] = DIR_DELTA[dir];
            const nx = d.x + dx;
            const ny = d.y + dy;
            if (!isWallAt(wallSet, nx, ny)) {
              d.x = nx;
              d.y = ny;
              break;
            }
          }
          if (d.x === p.x && d.y === p.y) {
            p.hp = Math.max(0, p.hp - 12);
            p.lastResult = "ドローン接触 -12HP!";
            pTrace += " ⚠ドローン妨害(-12HP)";
          }
          if (d.x === r.x && d.y === r.y) {
            r.hp = Math.max(0, r.hp - 12);
            r.lastResult = "ドローン接触 -12HP!";
          }
        });
      }

      // 6. Periodically spawn random items & replacement drones on open tiles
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
      if (nextTick % 16 === 0 && curDrones.length < 2) {
        for (let tries = 0; tries < 20; tries++) {
          const dx = 2 + Math.floor(Math.random() * (GRID_W - 4));
          const dy = Math.floor(Math.random() * GRID_H);
          if (!isWallAt(wallSet, dx, dy) && !(dx === p.x && dy === p.y) && !(dx === r.x && dy === r.y)) {
            curDrones.push({ id: Date.now(), x: dx, y: dy, hp: 20 });
            break;
          }
        }
      }

      setPlayerBot(p);
      setRivalBot(r);
      setItems(curItems);
      setDrones(curDrones);
      setLasers(tickLasers);
      if (pTrace) {
        setTraceLogs((prev) => [pTrace, ...prev.slice(0, 14)]);
      }

      if (pHitSound && !isMuted) audio.playSpecialAttack(activeArt.id);
      else if (rHitSound && !isMuted) audio.playCounterHit();
      else if (tickLasers.length > 0 && !isMuted) audio.playSelect();

      if (r.hp <= 0 || p.hp <= 0 || nextTick >= 110) {
        window.clearInterval(interval);
        const won = r.hp <= 0 || (p.hp >= r.hp && p.hp > 0);
        setWonMatch(won);
        setPhase("RESULT");
        if (!isMuted) {
          if (won) audio.playFanfare();
          else audio.playDefeat();
        }
        if (won) {
          confetti({ particleCount: 95, spread: 80, origin: { y: 0.55 }, colors: ["#fde047", "#38bdf8", "#34d399"] });
        }
        onFinish({ won, rival, rewardGold: won ? 500 : 120, rewardRp: won ? 26 : -6 });
      }
    }, 480);

    return () => window.clearInterval(interval);
  }, [phase, wallSet, isMuted, activeArt.id, activeArt.primaryColor, rival]);

  const cleanPlayerName = monster.name.split("/").pop() || monster.name;
  const isDirty = code !== appliedCode;

  // ==================== PHASE 0: MATCHING & VS CUT-IN ====================
  if (phase === "MATCHING" || phase === "VS_CUTIN") {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center overflow-hidden select-none animate-[fadeIn_0.2s_ease-out]">
        <div className="absolute inset-0 bg-cover bg-center opacity-55" style={{ backgroundImage: "url('/arena-battle.jpg')" }} />
        <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/40 to-black/80" />

        {phase === "MATCHING" ? (
          <div className="relative z-10 flex flex-col items-center gap-6 text-center">
            <div className="relative w-32 h-32 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-sky-400/45 animate-ping" />
              <div className="absolute inset-3 rounded-full border-2 border-amber-300/80 animate-spin" />
              <Radar className="w-11 h-11 text-sky-300" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-black tracking-[0.2em] text-sky-300">AIプログラム競技・マッチング中</div>
              <div className="text-2xl md:text-3xl font-black text-white ps2-text-outline">
                対戦ロボットを検索中...
              </div>
              <div className="font-mono text-sm text-amber-200">経過時間 00:0{matchSec}</div>
            </div>
          </div>
        ) : (
          <div className="relative z-10 w-full h-full flex flex-col justify-between py-8 px-10 animate-[fadeIn_0.2s_ease-out]">
            <div className="flex justify-center">
              <div className="mf-date-box px-10 pt-2 pb-3.5 text-center">
                <span className="text-xl font-black tracking-[0.2em] mf-gold-title">AIプログラム対戦・カード決定</span>
              </div>
            </div>
            <div className="flex-1 grid grid-cols-12 items-center">
              <div className="col-span-5 flex flex-col items-center">
                <div className="w-[340px] h-[340px]">
                  <MonsterRenderer monster={monster} animationState="work" size={340} isBattleStage={true} customRotationY={0.55} />
                </div>
                <div className="px-6 py-2 bg-black/75 border-2 border-sky-400/70 text-xl font-black text-white">
                  {cleanPlayerName}
                </div>
              </div>
              <div className="col-span-2 text-center">
                <span className="text-8xl font-black italic text-amber-300 ps2-text-outline">VS</span>
              </div>
              <div className="col-span-5 flex flex-col items-center">
                <div className="w-[340px] h-[340px]">
                  <MonsterRenderer monster={rivalMonster} animationState="work" size={340} isBattleStage={true} customRotationY={-0.55} />
                </div>
                <div className="px-6 py-2 bg-black/75 border-2 border-rose-400/70 text-xl font-black text-white">
                  {rival.repoData.name}
                </div>
              </div>
            </div>
            <div className="text-center text-sm font-black text-amber-200 ps2-text-outline">
              事前プログラミング準備画面へ移行します…
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== PHASE 1-3: PREP / LIVE TACTICAL ROBOTICS ARENA / RESULT ====================
  return (
    <div className="fixed inset-0 z-50 bg-[#11151d] text-slate-100 flex flex-col overflow-hidden select-none animate-[fadeIn_0.18s_ease-out]">
      {/* Top Bar */}
      <div className="h-12 px-4 bg-[#191f2a] border-b border-slate-700/80 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBackToLobby} className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer">
            ◀ ロビーへ戻る
          </button>
          <span className="font-black text-sm text-amber-200 flex items-center gap-1.5">
            <Code2 className="w-4 h-4 text-sky-400" />
            AIロボット競技
          </span>
          <span className="px-2.5 py-0.5 text-xs font-mono font-black bg-slate-800 border border-sky-400/50 text-sky-300">
            {phase === "PREP" ? `事前コーディング：残り ${prepSec}秒` : phase === "FIGHT" ? `TICK ${tick} / 110` : "決着"}
          </span>
          <button
            type="button"
            onClick={() => setShowRuleModal(true)}
            className="w-7 h-7 rounded-full bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border border-amber-300/70 text-amber-200 flex items-center justify-center cursor-pointer"
            title="API仕様・ルールを見る"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCode(STARTER_BOT_CODE);
              handleApplyCode(STARTER_BOT_CODE);
            }}
            className="px-2.5 py-1 text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 cursor-pointer"
          >
            初期コード
          </button>
          <button
            type="button"
            onClick={() => {
              setCode(SAMPLE_SNIPER_CODE);
              handleApplyCode(SAMPLE_SNIPER_CODE);
            }}
            className="px-2.5 py-1 text-xs font-bold bg-sky-950 hover:bg-sky-900 border border-sky-400/60 text-sky-200 cursor-pointer"
          >
            サンプルAI（経路探索＋狙撃）
          </button>
        </div>
      </div>

      {/* Main Split: LEFT (Bot Control Code + Live Trace) | RIGHT (9x7 Spatial Robotics Arena) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT: Code Editor */}
        <div className="w-[46%] flex flex-col bg-[#1b1e24] border-r border-slate-700">
          <div className="px-4 py-1.5 bg-[#232730] border-b border-slate-700 font-mono text-[11px] text-sky-300">
            {"function step(me, enemy, map, tick) {  // MOVE / FIRE / SHIELD / WAIT"}
          </div>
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
            className="flex-1 w-full px-5 py-3 bg-[#1b1e24] text-emerald-100 font-mono text-xs md:text-sm leading-relaxed outline-none resize-none select-text"
          />
          <div className="px-4 py-1 bg-[#1b1e24] font-mono text-[11px] text-sky-300">{"}"}</div>

          {/* Apply / Start Control Bar */}
          <div className="px-4 py-2.5 bg-[#232730] border-t border-slate-700 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0 flex-1 text-xs font-bold truncate">
              {codeError ? (
                <span className="text-rose-400 flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {codeError}</span>
              ) : hotReloadToast ? (
                <span className="text-emerald-300 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> {hotReloadToast}</span>
              ) : isDirty ? (
                <span className="text-amber-300">未反映の編集あり（Ctrl+Enterで即反映）</span>
              ) : (
                <span className="text-slate-400">実行結果ログを見てコードを最適化しよう</span>
              )}
            </div>
            {phase === "PREP" ? (
              <button type="button" onClick={handleStartBattle} className="mf-btn-gold px-6 pt-1.5 pb-2.5 text-sm font-black flex items-center gap-1.5 cursor-pointer shrink-0">
                <Play className="w-4 h-4" /> 競技スタート
              </button>
            ) : phase === "FIGHT" ? (
              <button
                type="button"
                onClick={() => handleApplyCode()}
                className={`${isDirty ? "mf-btn-gold" : "mf-btn-green"} px-5 pt-1.5 pb-2.5 text-xs font-black flex items-center gap-1 cursor-pointer shrink-0`}
              >
                <Zap className="w-3.5 h-3.5" /> コード即反映
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const nextArena = generateRandomArena();
                  setArenaInit(nextArena);
                  setPlayerBot({ x: 0, y: 3, hp: 100, maxHp: 100, energy: 40, maxEnergy: 100, shield: false, overdrive: false, facing: "RIGHT", lastResult: "待機中" });
                  setRivalBot({ x: GRID_W - 1, y: 3, hp: 100, maxHp: 100, energy: 40, maxEnergy: 100, shield: false, overdrive: false, facing: "LEFT", lastResult: "待機中" });
                  setItems(nextArena.items);
                  setDrones(nextArena.drones);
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

          {/* Live Execution Debugger Trace */}
          <div className="h-32 bg-[#0d1016] border-t border-slate-700/80 px-4 py-2 overflow-y-auto font-mono text-[11px] space-y-1 shrink-0">
            {traceLogs.map((l, i) => (
              <div
                key={i}
                className={
                  l.includes("命中") || l.includes("コア")
                    ? "text-emerald-300 font-bold"
                    : l.includes("衝突") || l.includes("外れ") || l.includes("不足")
                    ? "text-rose-300 font-bold"
                    : i === 0
                    ? "text-amber-200"
                    : "text-slate-400"
                }
              >
                {l}
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT: 9x7 TACTICAL SPATIAL ROBOTICS ARENA */}
        <div className="flex-1 flex flex-col justify-between p-4 bg-[#0b1018] relative overflow-hidden">
          {/* HUD Bar: Player vs Rival HP / EN / Live Last Action */}
          <div className="grid grid-cols-2 gap-4 shrink-0">
            <div className="bg-black/65 border-2 border-sky-400/60 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-sky-200 truncate">{cleanPlayerName} ({playerBot.x},{playerBot.y})</span>
                <span className="text-amber-300 font-mono">{playerBot.lastResult}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-emerald-300 w-6">HP</span>
                <div className="flex-1 h-2 bg-slate-900"><div className="h-full bg-emerald-400 transition-all duration-200" style={{ width: `${playerBot.hp}%` }} /></div>
                <span className="w-8 text-right">{playerBot.hp}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-amber-300 w-6">EN</span>
                <div className="flex-1 h-1.5 bg-slate-900"><div className="h-full bg-amber-400 transition-all duration-200" style={{ width: `${playerBot.energy}%` }} /></div>
                <span className="w-8 text-right">{playerBot.energy}</span>
              </div>
            </div>

            <div className="bg-black/65 border-2 border-rose-400/60 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-xs font-black">
                <span className="text-rose-200 truncate">{rival.repoData.name} ({rivalBot.x},{rivalBot.y})</span>
                <span className="text-rose-300 font-mono">{rivalBot.lastResult}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-rose-300 w-6">HP</span>
                <div className="flex-1 h-2 bg-slate-900"><div className="h-full bg-rose-500 transition-all duration-200" style={{ width: `${rivalBot.hp}%` }} /></div>
                <span className="w-8 text-right">{rivalBot.hp}</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="text-amber-300 w-6">EN</span>
                <div className="flex-1 h-1.5 bg-slate-900"><div className="h-full bg-amber-400 transition-all duration-200" style={{ width: `${rivalBot.energy}%` }} /></div>
                <span className="w-8 text-right">{rivalBot.energy}</span>
              </div>
            </div>
          </div>

          {/* 9x7 Interactive Spatial Grid with Stone Walls, Energy Cores, Bots & Live Laser Raycasts */}
          <div className="flex-1 min-h-0 flex items-center justify-center py-3 relative">
            <div
              className="relative w-full max-w-[640px] aspect-[9/7] bg-[#131d28] border-2 border-[#b7894a]/80 shadow-2xl grid"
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
                        ? "bg-gradient-to-br from-[#5e4d3a] to-[#342a1f] border-[#8c7355]/70 shadow-inner"
                        : isHazard
                        ? "bg-gradient-to-br from-orange-950/90 to-rose-950/90 border-orange-500/55"
                        : "bg-[#111b24]"
                    }`}
                  >
                    {!wall && !isHazard && !isP && !isR && !item && !drone && (
                      <span className="text-[9px] font-mono text-slate-600/70 select-none">
                        {x},{y}
                      </span>
                    )}

                    {/* Hazard Floor Warning Icon */}
                    {isHazard && !isP && !isR && !drone && (
                      <span className="text-[10px] font-mono font-black text-orange-400/90">▲-10</span>
                    )}

                    {/* Field Item Pickups (ENERGY / HEAL / OVERDRIVE) */}
                    {item && !isP && !isR && (
                      <div
                        className={`w-6 h-6 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-black text-slate-950 animate-pulse ${
                          item.type === "ENERGY"
                            ? "bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]"
                            : item.type === "HEAL"
                            ? "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
                            : "bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.9)]"
                        }`}
                        title={item.type}
                      >
                        {item.type === "ENERGY" ? "E" : item.type === "HEAL" ? "+" : "×2"}
                      </div>
                    )}

                    {/* Roaming Neutral Hazard Drone */}
                    {drone && !isP && !isR && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-500 to-purple-900 border-2 border-rose-200 flex items-center justify-center text-[9px] font-mono font-black text-white shadow-[0_0_12px_rgba(244,63,94,0.9)]">
                        BOT
                      </div>
                    )}

                    {/* Player Monster Robot */}
                    {isP && (
                      <div className={`relative w-full h-full flex items-center justify-center ${playerBot.overdrive ? "ring-2 ring-inset ring-fuchsia-300 bg-fuchsia-500/20" : playerBot.shield ? "ring-2 ring-inset ring-cyan-300 bg-cyan-500/20" : "bg-sky-500/20"}`}>
                        {playerThumb ? (
                          <img src={playerThumb} alt="" className="w-[88%] h-[88%] object-contain" />
                        ) : (
                          <span className="text-xs font-black text-sky-300">YOU</span>
                        )}
                        {playerBot.shield && <Shield className="w-4 h-4 text-cyan-200 absolute top-0.5 right-0.5" />}
                      </div>
                    )}

                    {/* Rival Monster Robot */}
                    {isR && (
                      <div className={`relative w-full h-full flex items-center justify-center ${rivalBot.overdrive ? "ring-2 ring-inset ring-fuchsia-300 bg-fuchsia-500/20" : rivalBot.shield ? "ring-2 ring-inset ring-rose-300 bg-rose-500/25" : "bg-rose-500/20"}`}>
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

              {/* SVG Laser Beams Overlay */}
              <svg viewBox={`0 0 ${GRID_W * 100} ${GRID_H * 100}`} className="absolute inset-0 w-full h-full pointer-events-none z-20">
                {lasers.map((l) => (
                  <g key={l.id}>
                    <line
                      x1={l.fromX * 100 + 50}
                      y1={l.fromY * 100 + 50}
                      x2={l.toX * 100 + 50}
                      y2={l.toY * 100 + 50}
                      stroke={l.color}
                      strokeWidth={l.hit ? 14 : 8}
                      strokeLinecap="round"
                      opacity="0.9"
                    />
                    <line
                      x1={l.fromX * 100 + 50}
                      y1={l.fromY * 100 + 50}
                      x2={l.toX * 100 + 50}
                      y2={l.toY * 100 + 50}
                      stroke="#ffffff"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    {l.hit && (
                      <circle cx={l.toX * 100 + 50} cy={l.toY * 100 + 50} r="28" fill="#fde047" opacity="0.85" />
                    )}
                  </g>
                ))}
              </svg>

              {/* Result Overlay */}
              {phase === "RESULT" && (
                <div className="absolute inset-0 z-30 bg-black/72 flex flex-col items-center justify-center gap-2 animate-[fadeIn_0.2s_ease-out]">
                  <div className={`text-6xl font-black ps2-text-outline ${wonMatch ? "text-amber-300" : "text-rose-400"}`}>
                    {wonMatch ? "勝利！" : "敗北…"}
                  </div>
                  <div className="text-base font-black text-white">
                    {wonMatch ? "+500G / +26 RP 獲得！" : "+120G 獲得"}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="text-center text-[11px] font-mono text-slate-400 shrink-0">
            ■石柱(遮断) / ▲危険床(-10HP) / ●E(+30EN)・+(+24HP)・×2(次弾1.8倍) / BOT(巡回お邪魔敵・撃破で+20EN)
          </div>
        </div>
      </div>

      {/* API & Rules Help Modal */}
      {showRuleModal && (
        <div onClick={() => setShowRuleModal(false)} className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div onClick={(e) => e.stopPropagation()} className="ps2-glass w-full max-w-xl px-10 pt-8 pb-10 space-y-3 text-white">
            <div className="flex items-center justify-between border-b border-amber-200/20 pb-2.5">
              <span className="ps2-green-label px-4 pt-1 pb-2 text-base font-black">AIロボット競技・API仕様</span>
              <button type="button" onClick={() => setShowRuleModal(false)} className="mf-btn-blue px-4 pt-1 pb-2 text-xs font-black cursor-pointer">
                閉じる
              </button>
            </div>
            <div className="bg-black/55 border border-white/15 p-4 text-xs font-mono text-slate-100 space-y-2 leading-relaxed">
              <p className="text-amber-300 font-sans font-black">戻り値コマンド（毎480msに1回実行）</p>
              <p>・{'{ op: "MOVE", dir: "UP"|"DOWN"|"LEFT"|"RIGHT" }'} … 1マス移動（壁に当たると衝突）</p>
              <p>・{'{ op: "FIRE", dir }'} … 直線レーザー発射（15EN消費・22DMG・壁で遮断）</p>
              <p>・{'{ op: "SHIELD" }'} … 1ターン防御（10EN・ダメージ約80%軽減）</p>
              <p>・{'{ op: "WAIT" }'} … 待機して +12EN 回復</p>
              <p className="text-sky-300 font-sans font-black pt-1">センサー関数 (map)</p>
              <p>・map.isWall(x, y) … 壁・場外なら true / map.isHazard(x, y) … 危険床(-10HP)</p>
              <p>・map.lineOfSight(x1, y1, x2, y2) … 射線が通る方向文字列 or null</p>
              <p>・map.nextStepToward(sx, sy, tx, ty) … 壁を迂回するBFS最短1手方向</p>
              <p>・map.items … アイテム配列 [{'{ x, y, type: "ENERGY"|"HEAL"|"OVERDRIVE" }'}]</p>
              <p>・map.drones … 巡回お邪魔ドローン配列 [{'{ x, y, hp }'}]（接触-12HP・撃破+20EN）</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
