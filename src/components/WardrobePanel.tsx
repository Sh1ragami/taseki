import React, { useEffect, useMemo, useRef, useState } from "react";
import { Ban, Check, Crown, Glasses, Lock, RotateCcw, Sparkles, Zap } from "lucide-react";
import type { Monster } from "../utils/monster";
import {
  EQUIPMENT_CATALOG,
  EQUIPMENT_SLOT_LABELS,
  type EquipmentItem,
  type EquipmentSlot,
} from "../utils/equipment";
import { BATTLE_ART_STYLES, type BattleArtId, type BattleArtStyle } from "../utils/battleArts";
import { renderEquipmentThumbnails } from "../utils/equipment3d";
import { MonsterRenderer } from "./MonsterRenderer";
import { audio } from "../utils/audio";

interface WardrobePanelProps {
  monster: Monster;
  unlockedEquipmentIds: string[];
  isMuted: boolean;
  onEquip: (slot: EquipmentSlot, itemId?: string) => void;
  equippedBattleArt?: BattleArtId;
  totalDevActions?: number;
  onSelectBattleArt?: (artId: BattleArtId) => void;
}

const RARITY_BADGE: Record<EquipmentItem["rarity"], string> = {
  BASIC: "bg-slate-700/90 text-slate-200 border-slate-400/50",
  RARE: "bg-sky-700/90 text-sky-100 border-sky-300/60",
  EPIC: "bg-purple-700/90 text-purple-100 border-purple-300/60",
  LEGEND: "bg-amber-600/95 text-amber-50 border-amber-200/80",
};

export const WardrobePanel: React.FC<WardrobePanelProps> = ({
  monster,
  unlockedEquipmentIds,
  isMuted,
  onEquip,
  equippedBattleArt = "cyber_slash",
  totalDevActions = 0,
  onSelectBattleArt,
}) => {
  const [activeSlot, setActiveSlot] = useState<EquipmentSlot | "art">("head");
  const [previewRotY, setPreviewRotY] = useState<number>(0.28);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [previewArt, setPreviewArt] = useState<{ art: BattleArtStyle; key: number } | null>(null);
  const previewArtTimerRef = useRef<number | null>(null);

  const triggerArtPreview = (art: BattleArtStyle) => {
    if (!isMuted) audio.playSpecialAttack(art.id);
    if (previewArtTimerRef.current !== null) {
      window.clearTimeout(previewArtTimerRef.current);
    }
    setPreviewArt({ art, key: Date.now() });
    previewArtTimerRef.current = window.setTimeout(() => {
      setPreviewArt(null);
      previewArtTimerRef.current = null;
    }, 1050);
  };

  useEffect(() => {
    return () => {
      if (previewArtTimerRef.current !== null) {
        window.clearTimeout(previewArtTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setThumbnails(renderEquipmentThumbnails(EQUIPMENT_CATALOG));
  }, []);

  // Owned-only wardrobe items (purchasing happens exclusively at Shop Colt!)
  const ownedSlotItems = useMemo(
    () =>
      activeSlot === "art"
        ? []
        : EQUIPMENT_CATALOG.filter(
            (item) =>
              item.slot === activeSlot &&
              (item.price === 0 || unlockedEquipmentIds.includes(item.id))
          ),
    [activeSlot, unlockedEquipmentIds]
  );

  const equippedId = activeSlot === "art" ? undefined : monster.equipment?.[activeSlot];

  const slotIcon = (slot: EquipmentSlot) => {
    if (slot === "head") return <Crown className="w-4 h-4" />;
    if (slot === "face") return <Glasses className="w-4 h-4" />;
    return <Sparkles className="w-4 h-4" />;
  };

  const cleanName = monster.name.split("/").filter(Boolean).pop() || monster.name;

  return (
    <div className="absolute inset-x-4 md:inset-x-10 top-16 bottom-6 z-30 pointer-events-auto grid grid-cols-12 gap-6 items-stretch animate-[fadeIn_0.2s_ease-out] select-none">
      {/* LEFT (5 cols): Interactive 360° 3D Dressing Mirror Stage (Clear of Top-Left Back Button!) */}
      <div className="col-span-5 flex flex-col items-center justify-between pt-8 relative">
        <div
          className="flex-1 w-full flex items-center justify-center cursor-grab active:cursor-grabbing relative"
          onPointerDown={(e) => setDragStartX(e.clientX)}
          onPointerMove={(e) => {
            if (dragStartX !== null) {
              const dx = e.clientX - dragStartX;
              setDragStartX(e.clientX);
              setPreviewRotY((r) => r + dx * 0.015);
            }
          }}
          onPointerUp={() => setDragStartX(null)}
          onPointerLeave={() => setDragStartX(null)}
        >
          <div
            className={`w-[380px] h-[380px] md:w-[440px] md:h-[440px] transition-all duration-200 ${
              previewArt ? "scale-110 translate-x-4 -translate-y-2 battle-shake" : ""
            }`}
            style={{
              filter: previewArt
                ? `drop-shadow(0 0 28px ${previewArt.art.glowRgba})`
                : "drop-shadow(0 18px 32px rgba(0,0,0,0.75))",
            }}
          >
            <MonsterRenderer
              monster={monster}
              animationState={previewArt ? "work" : "idle"}
              customRotationY={previewRotY}
              size={420}
            />
          </div>

          {/* Live Battle Art Preview VFX Overlay on Left Monster Stage */}
          {previewArt && (
            <div
              key={`wardrobe-fx-${previewArt.key}`}
              className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden"
            >
              <svg
                viewBox="0 0 420 420"
                className="w-[420px] h-[420px] battle-slash-sweep"
                style={{ filter: `drop-shadow(0 0 22px ${previewArt.art.glowRgba})` }}
              >
                <defs>
                  <linearGradient id="wardrobeSlashGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={previewArt.art.primaryColor} stopOpacity="0" />
                    <stop offset="45%" stopColor={previewArt.art.primaryColor} stopOpacity="0.95" />
                    <stop offset="80%" stopColor="#ffffff" stopOpacity="1" />
                    <stop offset="100%" stopColor={previewArt.art.secondaryColor} stopOpacity="0.95" />
                  </linearGradient>
                </defs>
                <path
                  d="M 45 340 Q 195 190 365 75 Q 230 230 85 365 Z"
                  fill="url(#wardrobeSlashGrad)"
                />
                <path
                  d="M 85 370 Q 230 230 385 115 Q 255 265 115 385 Z"
                  fill={previewArt.art.secondaryColor}
                  opacity="0.78"
                />
                <polygon
                  points="300,95 312,132 350,120 322,148 355,174 314,166 305,205 290,166 250,175 280,148 250,122 290,132"
                  fill="#ffffff"
                  stroke={previewArt.art.primaryColor}
                  strokeWidth="3.5"
                />
              </svg>
              <div className="absolute bottom-6 left-1/2 -translate-x-1/2 battle-dmg-pop">
                <div
                  className={`px-4 py-1 text-sm font-black tracking-wider text-white border-2 border-white/80 shadow-2xl whitespace-nowrap bg-gradient-to-r ${previewArt.art.gradientClass}`}
                >
                  {previewArt.art.name}！
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 bg-black/65 border border-amber-300/35 px-4 py-2 rounded-full">
          <button
            type="button"
            onClick={() => setPreviewRotY((r) => r - 0.55)}
            className="px-2.5 py-0.5 text-sm font-black text-amber-200 hover:text-white cursor-pointer"
          >
            ◀ 左回転
          </button>
          <span className="text-xs font-bold text-white/65">ドラッグで回転</span>
          <button
            type="button"
            onClick={() => setPreviewRotY((r) => r + 0.55)}
            className="px-2.5 py-0.5 text-sm font-black text-amber-200 hover:text-white cursor-pointer"
          >
            右回転 ▶
          </button>
          <button
            type="button"
            onClick={() => setPreviewRotY(0.28)}
            className="ml-1 p-1 text-amber-300/80 hover:text-amber-200 cursor-pointer"
            title="正面に戻す"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* RIGHT (7 cols): Owned 3D Equipment Wardrobe (Bespoke Cherry-Wood & Velvet Display Board!) */}
      <div
        className="col-span-7 relative flex flex-col overflow-hidden shadow-[0_24px_48px_rgba(0,0,0,0.85)]"
        style={{
          background: "url('/ui/wardrobe-board-frame.jpg') center / 100% 100% no-repeat",
        }}
      >
        <div className="absolute top-[6.2%] left-1/2 -translate-x-1/2 h-[10.2%] flex items-center justify-center pointer-events-none z-20">
          <span className="text-base md:text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
            きせかえ
          </span>
        </div>

        <div className="flex-1 min-h-0 mx-[7.2%] mt-[17.4%] mb-[9.2%] flex flex-col gap-3 overflow-hidden px-2">
          {/* Slot Tabs + Owned Count */}
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["head", "face", "aura"] as EquipmentSlot[]).map((slot) => {
                const isActive = activeSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      if (!isMuted) audio.playSelect();
                      setActiveSlot(slot);
                    }}
                    className={`px-3.5 pt-2 pb-3 text-xs md:text-sm font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                      isActive ? "mf-btn-gold brightness-110" : "mf-btn-blue opacity-80 hover:opacity-100"
                    }`}
                  >
                    {slotIcon(slot)}
                    <span>{EQUIPMENT_SLOT_LABELS[slot]}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setActiveSlot("art");
                }}
                className={`px-3.5 pt-2 pb-3 text-xs md:text-sm font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeSlot === "art" ? "mf-btn-gold brightness-110" : "mf-btn-blue opacity-80 hover:opacity-100"
                }`}
              >
                <Zap className="w-4 h-4" />
                <span>必殺技</span>
              </button>
            </div>

            <div className="text-sm font-black text-amber-200 ps2-text-outline whitespace-nowrap">
              {activeSlot === "art"
                ? `修練累計 ${totalDevActions}回`
                : `所持 ${ownedSlotItems.length} 種`}
            </div>
          </div>

          {/* Owned 3D Equipment Grid OR Battle Art Style Loadout */}
          {activeSlot === "art" ? (
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-3 gap-3 content-start">
              {BATTLE_ART_STYLES.map((art) => {
                const isUnlocked = totalDevActions >= art.requiredDevActions;
                const isEquipped = equippedBattleArt === art.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => {
                      triggerArtPreview(art);
                      if (isUnlocked) {
                        onSelectBattleArt?.(art.id);
                      }
                    }}
                    className={`p-3 border-2 transition-all cursor-pointer flex flex-col items-center justify-between gap-2 min-h-[154px] relative ${
                      isEquipped
                        ? "bg-amber-950/60 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
                        : isUnlocked
                        ? "bg-[#0d1920]/85 border-[#6d5333]/70 hover:border-amber-300/80"
                        : "bg-[#091016]/75 border-slate-700/60 opacity-65"
                    }`}
                  >
                    <div className="w-20 h-20 flex items-center justify-center">
                      <div
                        className="w-14 h-14 rounded-full flex items-center justify-center border-2 border-white/70"
                        style={{
                          background: `linear-gradient(135deg, ${art.primaryColor}, ${art.secondaryColor})`,
                          boxShadow: `0 0 18px ${art.glowRgba}`,
                        }}
                      >
                        <Zap className="w-7 h-7 text-white drop-shadow" />
                      </div>
                    </div>

                    <div className="text-sm font-black text-white text-center truncate w-full">
                      {art.name}
                    </div>

                    {isEquipped ? (
                      <span className="px-2.5 py-0.5 text-xs font-black bg-amber-400 text-slate-950 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> 装備中
                      </span>
                    ) : isUnlocked ? (
                      <span className="text-xs font-bold text-emerald-300">クリックで装備</span>
                    ) : (
                      <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
                        <Lock className="w-3 h-3" /> 修練 {art.requiredDevActions}回
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-3 gap-3 content-start">
            {/* Unequip Tile */}
            <button
              type="button"
              onClick={() => {
                if (!isMuted) audio.playSelect();
                onEquip(activeSlot, undefined);
              }}
              className={`p-3 border-2 transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 min-h-[154px] ${
                !equippedId
                  ? "bg-amber-950/55 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]"
                  : "bg-[#0d1920]/85 border-[#6d5333]/60 hover:border-amber-300/70"
              }`}
            >
              <div className="w-24 h-24 flex items-center justify-center">
                <Ban className="w-10 h-10 text-slate-400/80" />
              </div>
              <div className="text-sm font-black text-white">装備なし</div>
              <div className="text-xs font-bold text-slate-300/85">
                {!equippedId ? "選択中" : "外す"}
              </div>
            </button>

            {ownedSlotItems.map((item) => {
              const isEquipped = equippedId === item.id;
              const thumbUrl = thumbnails[item.id];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!isMuted) audio.playConfirm();
                    onEquip(activeSlot, item.id);
                  }}
                  className={`p-3 border-2 transition-all cursor-pointer flex flex-col items-center justify-between gap-1.5 min-h-[154px] relative ${
                    isEquipped
                      ? "bg-amber-950/60 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.35)]"
                      : "bg-[#0d1920]/85 border-[#6d5333]/70 hover:border-amber-300/80"
                  }`}
                >
                  <span
                    className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 text-[10px] font-black border ${RARITY_BADGE[item.rarity]}`}
                  >
                    {item.rarity}
                  </span>

                  <div className="w-24 h-24 flex items-center justify-center overflow-hidden">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={item.name}
                        className="w-[88px] h-[88px] object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.85)]"
                      />
                    ) : (
                      <Sparkles className="w-8 h-8" style={{ color: item.accentColor }} />
                    )}
                  </div>

                  <div className="text-sm font-black text-white text-center truncate w-full">
                    {item.name}
                  </div>

                  {isEquipped ? (
                    <span className="px-2.5 py-0.5 text-xs font-black bg-amber-400 text-slate-950 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> 装備中
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-emerald-300">クリックで装備</span>
                  )}
                </button>
              );
            })}
          </div>
          )}
        </div>
      </div>
    </div>
  );
};
