import React, { useEffect } from "react";
import type { Monster } from "../utils/monster";
import { MonsterRenderer } from "./MonsterRenderer";

interface ShowcaseSpec {
  modelPath: string;
  language: string;
  species: string;
  motionTitle: string;
  motionDetail: string;
  accent: string;
}

const SHOWCASE_SPECIES: ShowcaseSpec[] = [
  {
    modelPath: "/models/model_01.glb",
    language: "TypeScript",
    species: "サイバーモッチー (トゲ球体)",
    motionTitle: "弾力バウンス＆伸縮呼吸",
    motionDetail: "着地で潰れて跳ねる有機的バウンス",
    accent: "from-purple-400 to-fuchsia-500",
  },
  {
    modelPath: "/models/model_02.glb",
    language: "Python",
    species: "ウィザードスネイル (魔法帽)",
    motionTitle: "地面密着の蠕動移動",
    motionDetail: "跳ねずに体を伸ばし縮めて滑走",
    accent: "from-violet-400 to-indigo-500",
  },
  {
    modelPath: "/models/model_03.glb",
    language: "JavaScript",
    species: "サンフラワー (太陽花プラント)",
    motionTitle: "風スウェイ＆根っこ歩き",
    motionDetail: "左右交互のステップ傾き＋花の揺らぎ",
    accent: "from-emerald-400 to-lime-500",
  },
  {
    modelPath: "/models/model_04.glb",
    language: "Rust",
    species: "ブレイズスピリット (炎の精霊)",
    motionTitle: "常時浮遊＆火の粉ダッシュ",
    motionDetail: "前傾姿勢での浮遊滑走＆炎パーティクル",
    accent: "from-orange-400 to-rose-500",
  },
  {
    modelPath: "/models/model_05.glb",
    language: "Go",
    species: "メロンゴーレム (ローリング球体)",
    motionTitle: "中心軸の実物理ローリング",
    motionDetail: "移動速度に連動し球体中心を軸に回転",
    accent: "from-lime-400 to-emerald-500",
  },
  {
    modelPath: "/models/model_06.glb",
    language: "Java",
    species: "スカイジェリー (浮遊クラゲ)",
    motionTitle: "傘伸縮ジェット推進",
    motionDetail: "ゆっくり膨らみ鋭く縮んで推進する泳ぎ",
    accent: "from-cyan-300 to-sky-500",
  },
  {
    modelPath: "/models/model_07.glb",
    language: "C / C++",
    species: "チャーピーバード (丸鳥)",
    motionTitle: "機敏ホップ＆首かしげ",
    motionDetail: "リズミカルな連跳＋小鳥らしい首かしげ",
    accent: "from-slate-300 to-amber-400",
  },
];

const SHOWCASE_EQUIP_PRESETS = [
  { head: "head_crown", face: "face_visor", aura: "aura_crystals" },
  { head: "head_wizard", face: "face_star_glasses", aura: "aura_orbit_stars" },
  { head: "head_flower_crown", face: "face_blush", aura: "aura_butterfly" },
  { head: "head_samurai", face: "face_scarf", aura: "aura_blaze_ring" },
  { head: "head_viking", face: "face_goggles", aura: "aura_shield" },
  { head: "head_halo", face: "face_monocle", aura: "aura_angel_wings" },
  { head: "head_tophat", face: "face_bowtie", aura: "aura_cape" },
];

function buildDummyMonster(spec: ShowcaseSpec, index: number, withEquip = false): Monster {
  return {
    name: `SPEC_0${index + 1}`,
    repoOwner: "RepoFarm",
    repoName: `model-0${index + 1}`,
    language: spec.language,
    species: spec.species,
    description: spec.motionDetail,
    stats: { lif: 300, pow: 300, int: 300, acc: 300, def: 300, spd: 300 },
    maxStats: { lif: 999, pow: 999, int: 999, acc: 999, def: 999, spd: 999 },
    age: 24,
    lifespan: 220,
    growthType: "NORMAL",
    fatigue: 0,
    stress: 0,
    loyalty: 100,
    weight: 0,
    pixelGrid: Array.from({ length: 12 }, () => Array(12).fill("transparent")),
    primaryColor: "#10b981",
    secondaryColor: "#fbbf24",
    eyeType: 1,
    bodyType: "Slime",
    modelPath: spec.modelPath,
    stars: 100,
    forks: 10,
    size: 5000,
    grade: "A",
    popularity: 80,
    equipment: withEquip ? SHOWCASE_EQUIP_PRESETS[index % SHOWCASE_EQUIP_PRESETS.length] : undefined,
  };
}

export const MonsterMotionShowcase: React.FC = () => {
  const speciesParam =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("species")
      : null;
  const parsedSpecies =
    speciesParam !== null ? Number.parseInt(speciesParam, 10) : Number.NaN;
  const isSoloTransparent =
    Number.isInteger(parsedSpecies) &&
    parsedSpecies >= 0 &&
    parsedSpecies < SHOWCASE_SPECIES.length;

  useEffect(() => {
    if (!isSoloTransparent) return;
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
    };
  }, [isSoloTransparent]);

  const isEquippedMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("equipped") === "1";

  if (isSoloTransparent) {
    const spec = SHOWCASE_SPECIES[parsedSpecies];
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-transparent overflow-hidden select-none">
        <MonsterRenderer
          monster={buildDummyMonster(spec, parsedSpecies, isEquippedMode)}
          animationState="idle"
          showcaseMotion="walk"
          size={420}
          customRotationY={0.42}
        />
      </div>
    );
  }

  return (
    <div
      className="w-screen h-screen overflow-hidden flex flex-col justify-between p-4 md:p-6 select-none text-white"
      style={{
        background:
          "radial-gradient(circle at 50% 25%, #16383e 0%, #0d1b31 60%, #070c18 100%)",
      }}
    >
      {/* Top Banner */}
      <div className="flex items-center justify-between px-2 shrink-0">
        <div className="flex items-center space-x-3">
          <span className="ps2-green-label px-3.5 py-1 text-xs md:text-sm font-black tracking-wider">
            MOTION UPDATE
          </span>
          <h1 className="text-lg md:text-2xl font-black tracking-wide ps2-text-outline">
            全7種 3Dモンスター 形状別固有モーション実装
          </h1>
        </div>
        <div className="ps2-indigo-bar px-3.5 py-1 text-xs font-extrabold text-amber-300">
          全種 骨格＆生態に最適化
        </div>
      </div>

      {/* 4 Top + 3 Bottom Centered Layout */}
      <div className="flex-1 flex flex-col justify-center gap-3 min-h-0 my-2">
        {/* Top Row: 4 Cards */}
        <div className="grid grid-cols-4 gap-3 max-w-6xl mx-auto w-full">
          {SHOWCASE_SPECIES.slice(0, 4).map((spec, idx) => (
            <div
              key={spec.modelPath}
              className="ps2-glass p-2.5 flex flex-col items-center text-center"
            >
              <div className="w-full h-[185px] bg-gradient-to-b from-slate-900/50 to-slate-950/90 rounded-xl border border-white/15 flex items-center justify-center overflow-hidden relative">
                <div
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-black text-slate-950 bg-gradient-to-r ${spec.accent}`}
                >
                  {spec.language}
                </div>
                <MonsterRenderer
                  monster={buildDummyMonster(spec, idx)}
                  animationState="idle"
                  showcaseMotion="walk"
                  size={185}
                  customRotationY={0.42}
                />
              </div>
              <div className="mt-2 w-full">
                <div className="text-[11px] font-bold text-white/70 truncate">
                  {spec.species}
                </div>
                <div className="text-xs md:text-sm font-black text-amber-300 ps2-text-outline truncate mt-0.5">
                  {spec.motionTitle}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Row: 3 Cards Centered */}
        <div className="grid grid-cols-3 gap-3 max-w-4xl mx-auto w-full">
          {SHOWCASE_SPECIES.slice(4).map((spec, idx) => (
            <div
              key={spec.modelPath}
              className="ps2-glass p-2.5 flex flex-col items-center text-center"
            >
              <div className="w-full h-[185px] bg-gradient-to-b from-slate-900/50 to-slate-950/90 rounded-xl border border-white/15 flex items-center justify-center overflow-hidden relative">
                <div
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[10px] font-black text-slate-950 bg-gradient-to-r ${spec.accent}`}
                >
                  {spec.language}
                </div>
                <MonsterRenderer
                  monster={buildDummyMonster(spec, idx + 4)}
                  animationState="idle"
                  showcaseMotion="walk"
                  size={185}
                  customRotationY={0.42}
                />
              </div>
              <div className="mt-2 w-full">
                <div className="text-[11px] font-bold text-white/70 truncate">
                  {spec.species}
                </div>
                <div className="text-xs md:text-sm font-black text-amber-300 ps2-text-outline truncate mt-0.5">
                  {spec.motionTitle}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer note */}
      <div className="text-center text-xs text-white/75 font-bold shrink-0">
        従来の「全キャラ一律ジャンプ」から、球体ローリング・匍匐・ジェット推進・首かしげ等へ全面進化
      </div>
    </div>
  );
};
