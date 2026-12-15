import React, { useMemo, useRef, useState } from "react";
import {
  Dumbbell,
  GitCommit,
  GitPullRequest,
  Play,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { audio } from "../utils/audio";

interface CommitTreeTrainerProps {
  mode: "COMMIT" | "PR";
  commits: any[];
  pulls: any[];
  usedCommitShas: string[];
  usedPullNumbers: number[];
  isLoading: boolean;
  isMuted: boolean;
  onAutoApplyCommits: (newCommits: any[]) => void;
  onAutoApplyPulls: (newPulls: any[]) => void;
}

type SkillBranch = "feat" | "merge" | "fix" | "chore";

interface SkillTreeNode {
  id: string;
  shortId: string;
  title: string;
  branch: SkillBranch;
  statsText: string;
  statBoostLabel: string;
  diffTotal: number;
  isKeystone: boolean;
  isNew: boolean;
  x: number;
  y: number;
  parentX: number;
  parentY: number;
  parentId: string | null;
  orderIndex: number;
  raw: any;
}

const BRANCH_META: Record<
  SkillBranch,
  {
    label: string;
    statLabel: string;
    color: string;
    glow: string;
    symbol: string;
    baseAngleDeg: number;
  }
> = {
  feat: {
    label: "FEAT",
    statLabel: "ちから・ライフ強化",
    color: "#34d399",
    glow: "rgba(52, 211, 153, 0.55)",
    symbol: "⚔",
    baseAngleDeg: -42, // Top-Right
  },
  merge: {
    label: "MERGE",
    statLabel: "かしこさ・命中強化",
    color: "#fbbf24",
    glow: "rgba(251, 191, 36, 0.6)",
    symbol: "★",
    baseAngleDeg: 38, // Bottom-Right
  },
  fix: {
    label: "FIX",
    statLabel: "丈夫さ・回避強化",
    color: "#fb7185",
    glow: "rgba(251, 113, 133, 0.55)",
    symbol: "🛡",
    baseAngleDeg: 142, // Bottom-Left
  },
  chore: {
    label: "CHORE",
    statLabel: "かしこさ・安定強化",
    color: "#38bdf8",
    glow: "rgba(56, 189, 248, 0.55)",
    symbol: "✦",
    baseAngleDeg: -138, // Top-Left
  },
};

function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function classifyBranch(msg: string, mode: "COMMIT" | "PR"): SkillBranch {
  const lower = msg.toLowerCase();
  if (mode === "PR" || lower.includes("merge") || lower.includes("pull request")) return "merge";
  if (lower.includes("fix") || lower.includes("bug") || lower.includes("hotfix")) return "fix";
  if (lower.includes("feat") || lower.includes("add") || lower.includes("new") || lower.includes("implement")) return "feat";
  return "chore";
}

const CX = 500;
const CY = 265;

/**
 * RPG Radial Constellation Skill Tree Auto-Diff Trainer.
 * Visualizes Git commits / PRs as glowing hexagonal RPG skill nodes radiating
 * outward from the central repository core along 4 discipline branches.
 */
export const CommitTreeTrainer: React.FC<CommitTreeTrainerProps> = ({
  mode,
  commits,
  pulls,
  usedCommitShas,
  usedPullNumbers,
  isLoading,
  isMuted,
  onAutoApplyCommits,
  onAutoApplyPulls,
}) => {
  const [tracingIndex, setTracingIndex] = useState<number>(-1);
  const [isTracing, setIsTracing] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Build radial constellation skill nodes (oldest -> newest so tree grows outward from core)
  const nodes = useMemo<SkillTreeNode[]>(() => {
    const rawItems =
      mode === "COMMIT"
        ? commits.slice(0, 24).reverse().map((c) => {
            const msg = (c.commit?.message || "Commit").split("\n")[0];
            const adds = Number(c.insertions || 0);
            const dels = Number(c.deletions || 0);
            return {
              id: c.sha,
              shortId: c.sha ? c.sha.slice(0, 7) : "commit",
              title: msg,
              branch: classifyBranch(msg, "COMMIT"),
              adds,
              dels,
              isNew: !usedCommitShas.includes(c.sha),
              raw: c,
            };
          })
        : pulls.slice(0, 16).reverse().map((pr) => {
            const title = pr.title || `Pull Request #${pr.number}`;
            const adds = Number(pr.additions || 0);
            const dels = Number(pr.deletions || 0);
            return {
              id: String(pr.number),
              shortId: `#${pr.number}`,
              title,
              branch: classifyBranch(title, "PR"),
              adds,
              dels,
              isNew: !usedPullNumbers.includes(pr.number),
              raw: pr,
            };
          });

    // Group per branch to compute clean radiating forks (trunk -> sub-branches -> outer keystones)
    const branchCounters: Record<SkillBranch, number> = { feat: 0, merge: 0, fix: 0, chore: 0 };
    const branchLastNodes: Record<SkillBranch, Array<{ id: string; x: number; y: number }>> = {
      feat: [],
      merge: [],
      fix: [],
      chore: [],
    };

    return rawItems.map((item, globalIdx) => {
      const idxInBranch = branchCounters[item.branch]++;
      const meta = BRANCH_META[item.branch];

      // Determine tier (ring distance from center) and angular fork offset
      // Tier 0: 1 node (inner ring r=86)
      // Tier 1: 2 nodes (mid ring r=156, forked +-17 deg)
      // Tier 2: 3 nodes (outer ring r=226, forked -24, 0, +24 deg)
      // Tier 3+: extended ring r=286
      let radius = 86;
      let angleOffset = 0;
      let parentRef: { id: string; x: number; y: number } | null = null;
      const prevList = branchLastNodes[item.branch];

      if (idxInBranch === 0) {
        radius = 86;
        angleOffset = 0;
        parentRef = null;
      } else if (idxInBranch <= 2) {
        radius = 152;
        angleOffset = idxInBranch === 1 ? -17 : 17;
        parentRef = prevList[0] || null;
      } else if (idxInBranch <= 5) {
        radius = 216;
        const sub = idxInBranch - 3; // 0, 1, 2
        angleOffset = sub === 0 ? -26 : sub === 1 ? 0 : 26;
        parentRef = prevList[sub === 0 ? 1 : sub === 2 ? 2 : 1] || prevList[0] || null;
      } else {
        const extra = idxInBranch - 6;
        const ringStep = Math.floor(extra / 4);
        const slot = extra % 4;
        radius = 276 + ringStep * 56;
        angleOffset = [-30, -10, 10, 30][slot];
        const parentSlot = Math.min(prevList.length - 1, 3 + (slot % 3));
        parentRef = prevList[parentSlot] || prevList[prevList.length - 1] || null;
      }

      const angleRad = ((meta.baseAngleDeg + angleOffset) * Math.PI) / 180;
      // Slightly oval aspect (1.28x horizontally) so it fills the widescreen canvas beautifully!
      const x = CX + Math.cos(angleRad) * radius * 1.28;
      const y = CY + Math.sin(angleRad) * radius * 0.84;

      const diffTotal = item.adds + item.dels;
      const isKeystone = mode === "PR" || diffTotal >= 120 || idxInBranch === 0;

      const node: SkillTreeNode = {
        id: item.id,
        shortId: item.shortId,
        title: item.title,
        branch: item.branch,
        statsText: `+${item.adds} / -${item.dels}`,
        statBoostLabel: meta.statLabel,
        diffTotal,
        isKeystone,
        isNew: item.isNew,
        x,
        y,
        parentX: parentRef ? parentRef.x : CX,
        parentY: parentRef ? parentRef.y : CY,
        parentId: parentRef ? parentRef.id : null,
        orderIndex: globalIdx,
        raw: item.raw,
      };

      prevList.push({ id: node.id, x, y });
      return node;
    });
  }, [mode, commits, pulls, usedCommitShas, usedPullNumbers]);

  const newNodes = useMemo(() => nodes.filter((n) => n.isNew), [nodes]);

  const branchCounts = useMemo(() => {
    const counts: Record<SkillBranch, { total: number; unlocked: number }> = {
      feat: { total: 0, unlocked: 0 },
      merge: { total: 0, unlocked: 0 },
      fix: { total: 0, unlocked: 0 },
      chore: { total: 0, unlocked: 0 },
    };
    nodes.forEach((n) => {
      counts[n.branch].total++;
      if (!n.isNew) counts[n.branch].unlocked++;
    });
    return counts;
  }, [nodes]);

  // Decorative locked outer constellation sockets (like the "?" ring in RPG skill trees)
  const lockedSockets = useMemo(() => {
    const list: Array<{ x: number; y: number; angle: number }> = [];
    for (let i = 0; i < 12; i++) {
      const deg = i * 30 + 15;
      const rad = (deg * Math.PI) / 180;
      list.push({
        x: CX + Math.cos(rad) * 195 * 1.28,
        y: CY + Math.sin(rad) * 195 * 0.84,
        angle: deg,
      });
    }
    return list;
  }, []);

  const activeNode = useMemo(() => {
    if (isTracing && tracingIndex >= 0 && tracingIndex < newNodes.length) {
      return newNodes[tracingIndex];
    }
    if (selectedNodeId) {
      return nodes.find((n) => n.id === selectedNodeId) || null;
    }
    return newNodes[newNodes.length - 1] || nodes[nodes.length - 1] || null;
  }, [isTracing, tracingIndex, newNodes, selectedNodeId, nodes]);

  const handleStartAutoTrace = () => {
    if (isTracing || newNodes.length === 0) return;
    setIsTracing(true);
    setTracingIndex(0);

    let step = 0;
    const stepNext = () => {
      if (!isMuted) audio.playSelect();
      setTracingIndex(step);
      step++;
      if (step < newNodes.length) {
        setTimeout(stepNext, 220);
      } else {
        setTimeout(() => {
          if (!isMuted) audio.playStatsUp();
          setIsTracing(false);
          setTracingIndex(-1);
          if (mode === "COMMIT") {
            onAutoApplyCommits(newNodes.map((n) => n.raw));
          } else {
            onAutoApplyPulls(newNodes.map((n) => n.raw));
          }
        }, 420);
      }
    };
    stepNext();
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPan({
      x: Math.max(-280, Math.min(280, dragRef.current.origX + dx)),
      y: Math.max(-180, Math.min(180, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => Math.max(0.72, Math.min(1.85, Number((z + delta).toFixed(2)))));
  };

  return (
    <div
      className="absolute inset-x-4 md:inset-x-10 top-16 bottom-4 z-30 pointer-events-auto flex flex-col shadow-[0_24px_56px_rgba(0,0,0,0.85)] animate-[fadeIn_0.22s_ease-out] overflow-hidden select-none"
      style={{
        background: "url('/ui/skill-tree-board.jpg') center / 100% 100% no-repeat",
      }}
    >
      {/* Top-Center Title Embedded Directly into the Generated Carved Bronze Plaque */}
      <div className="absolute top-[2.1%] left-1/2 -translate-x-1/2 z-30 h-[6.8%] flex items-center justify-center gap-2 pointer-events-none">
        {mode === "COMMIT" ? (
          <GitCommit className="w-4 h-4 md:w-5 md:h-5 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
        ) : (
          <GitPullRequest className="w-4 h-4 md:w-5 md:h-5 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
        )}
        <span className="text-sm md:text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
          {mode === "COMMIT" ? "コミットスキルツリー" : "PRスキルツリー"}
        </span>
      </div>

      {/* Inner Slate Safe Area (Fits cleanly inside the 3D carved wooden/gold border) */}
      <div className="relative flex-1 min-h-0 mx-[5.2%] mt-[6.8%] mb-[5.6%] flex flex-col overflow-hidden">
        {/* Floating Top HUD Row (Zero heavy CSS boxes — blends directly onto the carved astrolabe slate) */}
        <div className="relative z-20 flex items-center justify-between gap-3 px-4 pt-2 pb-1 shrink-0 pointer-events-none">
          {/* 4 Discipline Gem Counters */}
          <div className="flex items-center gap-3.5 pointer-events-auto">
            {(["feat", "merge", "fix", "chore"] as SkillBranch[]).map((b) => {
              const m = BRANCH_META[b];
              const c = branchCounts[b];
              return (
                <div
                  key={b}
                  className="flex items-center gap-1.5 text-xs font-black drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                >
                  <span
                    className="inline-block w-2.5 h-2.5 rotate-45 shrink-0"
                    style={{ backgroundColor: m.color, boxShadow: `0 0 8px ${m.color}` }}
                  />
                  <span style={{ color: m.color }}>{m.label}</span>
                  <span className="text-amber-100/90 font-mono">
                    {c.unlocked}/{c.total}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Right Action Controls: Pending Count + Auto-Train 3D Button + Zoom */}
          <div className="flex items-center gap-2.5 pointer-events-auto">
            <span className="text-xs font-black text-amber-200/95 ps2-text-outline whitespace-nowrap">
              未反映 {newNodes.length}件
            </span>
            <button
              onClick={handleStartAutoTrace}
              disabled={isTracing || newNodes.length === 0 || isLoading}
              className="mf-btn-gold px-5 pt-1.5 pb-3 text-xs md:text-sm font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap"
            >
              {isTracing ? <Sparkles className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{isTracing ? "ノード解放中..." : "差分を自動修練する"}</span>
            </button>

            <div className="flex items-center gap-1 ml-1">
              <button
                onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.15).toFixed(2))))}
                className="w-7 h-7 rounded bg-[#161c22]/80 hover:bg-[#2a241a] border border-[#b7894a]/60 text-amber-200 flex items-center justify-center cursor-pointer"
                title="拡大"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(0.72, Number((z - 0.15).toFixed(2))))}
                className="w-7 h-7 rounded bg-[#161c22]/80 hover:bg-[#2a241a] border border-[#b7894a]/60 text-amber-200 flex items-center justify-center cursor-pointer"
                title="縮小"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="w-7 h-7 rounded bg-[#161c22]/80 hover:bg-[#2a241a] border border-[#b7894a]/60 text-amber-200 flex items-center justify-center cursor-pointer"
                title="視点リセット"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Interactive Radial Constellation Skill Tree Canvas (Transparent over generated astrolabe slate!) */}
        <div className="flex-1 min-h-0 relative overflow-hidden">
          {/* Subtle Quadrant Legend Labels */}
          <div className="absolute top-1 left-4 z-10 pointer-events-none text-[10px] font-black tracking-widest text-sky-300/75 uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            ✦ CHORE / DOCS
          </div>
          <div className="absolute top-1 right-4 z-10 pointer-events-none text-[10px] font-black tracking-widest text-emerald-300/75 uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            ⚔ FEAT / ADD
          </div>
          <div className="absolute bottom-[82px] left-4 z-10 pointer-events-none text-[10px] font-black tracking-widest text-rose-300/75 uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            🛡 FIX / BUG
          </div>
          <div className="absolute bottom-[82px] right-4 z-10 pointer-events-none text-[10px] font-black tracking-widest text-amber-300/75 uppercase drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            ★ MERGE / PR
          </div>

        {isLoading ? (
          <div className="relative z-10 h-full flex items-center justify-center text-base font-black text-amber-200 animate-pulse ps2-text-outline">
            リポジトリのスキルツリーを解析中...
          </div>
        ) : nodes.length === 0 ? (
          <div className="relative z-10 h-full flex flex-col items-center justify-center text-center space-y-2 py-10">
            <Dumbbell className="w-10 h-10 text-amber-300/70" />
            <div className="text-base font-black text-white ps2-text-outline">
              {mode === "COMMIT" ? "コミット履歴が見つかりません" : "Pull Request が見つかりません"}
            </div>
            <p className="text-xs text-slate-300">
              リポジトリへ新しい開発差分を積むと、スキルツリーにノードが追加されます。
            </p>
          </div>
        ) : (
          <svg
            className="relative z-10 w-full h-full cursor-grab active:cursor-grabbing select-none"
            viewBox="0 0 1000 530"
            preserveAspectRatio="xMidYMid meet"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onWheel={handleWheel}
          >
            <defs>
              <filter id="skill-gold-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <radialGradient id="core-gem-grad" cx="50%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="45%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#92400e" />
              </radialGradient>
            </defs>

            <g transform={`translate(${pan.x}, ${pan.y}) translate(${CX}, ${CY}) scale(${zoom}) translate(${-CX}, ${-CY})`}>
              {/* Subtle Concentric Arcane Rings (Lets generated astrolabe artwork shine through!) */}
              {[152, 216, 280].map((r, idx) => (
                <ellipse
                  key={r}
                  cx={CX}
                  cy={CY}
                  rx={r * 1.28}
                  ry={r * 0.84}
                  fill="none"
                  stroke={idx === 0 ? "rgba(251, 191, 36, 0.14)" : "rgba(148, 163, 184, 0.09)"}
                  strokeWidth={1.2}
                  strokeDasharray={idx === 1 ? "6 6" : undefined}
                />
              ))}

              {/* Diagonal Discipline Axis Guide Lines */}
              {[-42, 38, 142, -138].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={CX}
                    y1={CY}
                    x2={CX + Math.cos(rad) * 340 * 1.28}
                    y2={CY + Math.sin(rad) * 340 * 0.84}
                    stroke="rgba(148, 163, 184, 0.10)"
                    strokeWidth={1.5}
                  />
                );
              })}

              {/* Decorative Outer "?" Locked Milestone Sockets (Gives rich RPG skill-tree density!) */}
              {lockedSockets.map((s, idx) => (
                <g key={`lock-${idx}`} opacity={0.35}>
                  <circle cx={s.x} cy={s.y} r={13} fill="#0f1c24" stroke="#475569" strokeWidth={1.5} />
                  <text
                    x={s.x}
                    y={s.y + 4.5}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="13"
                    fontWeight="900"
                  >
                    ?
                  </text>
                </g>
              ))}

              {/* Connecting Energy Conduits (Parent -> Child) */}
              {nodes.map((node) => {
                const newOrderIdx = newNodes.findIndex((n) => n.id === node.id);
                const isLit =
                  !node.isNew || (isTracing && newOrderIdx !== -1 && newOrderIdx <= tracingIndex);
                const isActiveEdge = isTracing && newOrderIdx === tracingIndex;

                return (
                  <g key={`edge-${node.id}`}>
                    {/* Base Conduit */}
                    <line
                      x1={node.parentX}
                      y1={node.parentY}
                      x2={node.x}
                      y2={node.y}
                      stroke={isLit ? "#d97706" : "rgba(148, 163, 184, 0.25)"}
                      strokeWidth={isLit ? 5 : 2.5}
                      strokeLinecap="round"
                    />
                    {/* Glowing Golden Core Energy Line */}
                    {isLit && (
                      <line
                        x1={node.parentX}
                        y1={node.parentY}
                        x2={node.x}
                        y2={node.y}
                        stroke={isActiveEdge ? "#fef08a" : "#fbbf24"}
                        strokeWidth={isActiveEdge ? 3.2 : 2.2}
                        strokeLinecap="round"
                        filter="url(#skill-gold-glow)"
                      />
                    )}
                  </g>
                );
              })}

              {/* Central Repository Origin Core Hexagon */}
              <g
                className="cursor-pointer"
                onClick={() => setSelectedNodeId(null)}
              >
                <polygon
                  points={hexPoints(CX, CY, 34)}
                  fill="#0f1f29"
                  stroke="#fbbf24"
                  strokeWidth={3.5}
                  filter="url(#skill-gold-glow)"
                />
                <polygon
                  points={hexPoints(CX, CY, 24)}
                  fill="url(#core-gem-grad)"
                  stroke="#fef08a"
                  strokeWidth={1.8}
                />
                <text
                  x={CX}
                  y={CY + 4}
                  textAnchor="middle"
                  fill="#291504"
                  fontSize="11"
                  fontWeight="900"
                >
                  CORE
                </text>
              </g>

              {/* Hexagonal Skill Nodes for Every Commit / PR */}
              {nodes.map((node) => {
                const newOrderIdx = newNodes.findIndex((n) => n.id === node.id);
                const isLit =
                  !node.isNew || (isTracing && newOrderIdx !== -1 && newOrderIdx <= tracingIndex);
                const isActiveHead = isTracing && newOrderIdx === tracingIndex;
                const isSelected = activeNode?.id === node.id;
                const meta = BRANCH_META[node.branch];
                const hexR = node.isKeystone ? 22 : 16;

                return (
                  <g
                    key={node.id}
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      if (!isTracing) setSelectedNodeId(node.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isMuted) audio.playSelect();
                      setSelectedNodeId(node.id);
                    }}
                  >
                    {/* Pulsing Aura for Active Traced Node or Unclaimed NEW Diff */}
                    {(isActiveHead || (node.isNew && !isLit)) && (
                      <polygon
                        points={hexPoints(node.x, node.y, hexR + 6)}
                        fill="none"
                        stroke={isActiveHead ? "#fef08a" : meta.color}
                        strokeWidth={isActiveHead ? 3 : 1.6}
                        opacity={isActiveHead ? 0.95 : 0.6}
                      >
                        <animate
                          attributeName="opacity"
                          values="0.25;0.95;0.25"
                          dur={isActiveHead ? "0.45s" : "1.6s"}
                          repeatCount="indefinite"
                        />
                      </polygon>
                    )}

                    {/* Selected Selection Ring */}
                    {isSelected && (
                      <polygon
                        points={hexPoints(node.x, node.y, hexR + 4.5)}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={2}
                      />
                    )}

                    {/* Outer Metallic Hex Frame */}
                    <polygon
                      points={hexPoints(node.x, node.y, hexR)}
                      fill={isLit ? "#1c2833" : "#0f172a"}
                      stroke={isLit ? "#fbbf24" : node.isNew ? meta.color : "#475569"}
                      strokeWidth={node.isKeystone ? 3 : 2.2}
                      filter={isLit ? "url(#skill-gold-glow)" : undefined}
                    />

                    {/* Inner Colored Gem Fill */}
                    <polygon
                      points={hexPoints(node.x, node.y, hexR - 4.5)}
                      fill={isLit ? meta.color : "#1e293b"}
                      opacity={isLit ? 0.92 : 0.75}
                    />

                    {/* Discipline Symbol Inside Hex */}
                    <text
                      x={node.x}
                      y={node.y + (node.isKeystone ? 5 : 4)}
                      textAnchor="middle"
                      fill={isLit ? "#0b141a" : meta.color}
                      fontSize={node.isKeystone ? "14" : "11"}
                      fontWeight="900"
                    >
                      {meta.symbol}
                    </text>

                    {/* Tiny NEW Badge Dot */}
                    {node.isNew && !isLit && (
                      <circle
                        cx={node.x + hexR * 0.65}
                        cy={node.y - hexR * 0.65}
                        r={4.5}
                        fill="#fbbf24"
                        stroke="#0b141a"
                        strokeWidth={1.5}
                      />
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        )}

        {/* Bottom 3D Carved RPG Skill Inspector Plaque (Generated 3D asset, zero flat CSS box!) */}
        <div
          className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 w-[88%] max-w-[760px] h-[74px] px-11 flex items-center justify-between gap-4 pointer-events-auto drop-shadow-[0_10px_18px_rgba(0,0,0,0.8)]"
          style={{
            background: "url('/ui/skill-tree-inspector.png') center / 100% 100% no-repeat",
          }}
        >
          {activeNode ? (
            <>
              <div className="min-w-0 flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded flex items-center justify-center text-base font-black shrink-0 border"
                  style={{
                    backgroundColor: `${BRANCH_META[activeNode.branch].color}22`,
                    borderColor: BRANCH_META[activeNode.branch].color,
                    color: BRANCH_META[activeNode.branch].color,
                  }}
                >
                  {BRANCH_META[activeNode.branch].symbol}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-black uppercase"
                      style={{ color: BRANCH_META[activeNode.branch].color }}
                    >
                      {BRANCH_META[activeNode.branch].label}
                    </span>
                    <span className="font-mono text-xs text-slate-400">{activeNode.shortId}</span>
                    <span className="text-[11px] font-bold text-amber-200/90 truncate">
                      {activeNode.statBoostLabel}
                    </span>
                  </div>
                  <div className="text-sm font-black text-white truncate">
                    {activeNode.title}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <span className="font-mono text-xs font-bold text-emerald-300">
                  {activeNode.statsText}
                </span>
                <span
                  className={`px-2.5 py-0.5 text-[11px] font-black ${
                    activeNode.isNew
                      ? "bg-amber-400 text-slate-950"
                      : "bg-emerald-500/25 border border-emerald-400/50 text-emerald-200"
                  }`}
                >
                  {activeNode.isNew ? "未解放" : "解放済"}
                </span>
              </div>
            </>
          ) : (
            <div className="w-full text-center text-xs font-bold text-amber-100/80">
              ノードにカーソルを合わせるかクリックすると詳細が表示されます（ドラッグ移動・ホイール拡大縮小）
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};
