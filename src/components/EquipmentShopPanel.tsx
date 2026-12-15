import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Check, RotateCcw, Sparkles, X } from "lucide-react";
import type { Monster } from "../utils/monster";
import {
  EQUIPMENT_SLOT_LABELS,
  getWeeklyShopItems,
  type EquipmentItem,
  type EquipmentSlot,
} from "../utils/equipment";
import { renderEquipmentThumbnails } from "../utils/equipment3d";
import { MonsterRenderer } from "./MonsterRenderer";
import { audio } from "../utils/audio";

interface EquipmentShopPanelProps {
  monster: Monster;
  gold: number;
  currentYear: number;
  currentMonth: number;
  currentWeek: number;
  unlockedEquipmentIds: string[];
  isMuted: boolean;
  onBuyAndEquip: (item: EquipmentItem) => void;
  onEquipOwned: (slot: EquipmentSlot, itemId: string) => void;
}

// Exact screen coordinates (%) of the 6 dark-red velvet display trays in /shop-equip-v2.jpg
const COUNTER_TRAY_POSITIONS = [
  { x: 11.5, y: 61 },
  { x: 26.8, y: 61 },
  { x: 42.2, y: 61 },
  { x: 57.8, y: 61 },
  { x: 73.2, y: 61 },
  { x: 88.5, y: 61 },
];

export const EquipmentShopPanel: React.FC<EquipmentShopPanelProps> = ({
  monster,
  gold,
  currentYear,
  currentMonth,
  currentWeek,
  unlockedEquipmentIds,
  isMuted,
  onBuyAndEquip,
  onEquipOwned,
}) => {
  // 6 weekly rotating 3D equipment items (2 Head, 2 Face, 2 Aura) placed physically on the 6 velvet trays!
  const weeklyItems = useMemo(
    () => getWeeklyShopItems(currentYear, currentMonth, currentWeek),
    [currentYear, currentMonth, currentWeek]
  );

  const [activeItem, setActiveItem] = useState<EquipmentItem | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [previewRotY, setPreviewRotY] = useState<number>(0.32);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [shopMsg, setShopMsg] = useState<string>(
    "「いらっしゃい！カウンターに並んでいる今週入荷の3D装備をタップして試着してみてね！」"
  );

  useEffect(() => {
    setThumbnails(renderEquipmentThumbnails(weeklyItems));
    setActiveItem(null);
  }, [weeklyItems]);

  // Live 3D monster trying on the tapped counter item
  const previewMonster = useMemo<Monster>(() => {
    if (!activeItem) return monster;
    return {
      ...monster,
      equipment: {
        ...(monster.equipment || {}),
        [activeItem.slot]: activeItem.id,
      },
    };
  }, [monster, activeItem]);

  return (
    <div className="absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-5 md:p-7 animate-[fadeIn_0.25s_ease-out]">
      {/* Top-Right: Shop Title, Weekly Rotation Badge & Gold Plaque */}
      <div className="w-full max-w-6xl mx-auto flex justify-end items-start pointer-events-auto">
        <div className="lp-header-bar px-7 pt-3 pb-4 flex items-center gap-4">
          <span className="text-base md:text-lg font-black tracking-wider mf-gold-title">
            ショップ・コルト
          </span>
          <span className="h-5 w-px bg-amber-500/40" />
          <div className="flex items-center gap-1.5 text-xs md:text-sm font-black text-amber-100">
            <Calendar className="w-4 h-4 text-amber-300" />
            <span>
              {currentYear}年{currentMonth}月{currentWeek}週 入荷
            </span>
          </div>
          <span className="h-5 w-px bg-amber-500/40" />
          <div className="flex items-center gap-1.5 text-amber-200 font-black">
            <span className="text-xs text-amber-100/75">所持金</span>
            <span className="text-base md:text-lg text-amber-300 ps2-text-outline font-mono">
              {gold.toLocaleString()} G
            </span>
          </div>
        </div>
      </div>

      {/* SPATIAL 3D COUNTER DISPLAY: Only unpurchased items are shown on the 6 velvet trays! */}
      {!activeItem && (
        <div className="absolute inset-0 z-20 pointer-events-none">
          {weeklyItems.every((it) => unlockedEquipmentIds.includes(it.id)) && (
            <div className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 bg-black/75 border-2 border-amber-300/60 px-8 py-4 text-center shadow-2xl">
              <div className="text-xl font-black text-amber-200 tracking-widest ps2-text-outline">
                SOLD OUT
              </div>
              <div className="text-xs font-bold text-amber-100/85 mt-1">
                今週の入荷品はすべて売り切れました（来週また入荷します）
              </div>
            </div>
          )}

          {weeklyItems.map((item, idx) => {
            const isOwned = unlockedEquipmentIds.includes(item.id);
            // Already purchased items leave their velvet tray cleanly empty!
            if (isOwned) return null;

            const pos = COUNTER_TRAY_POSITIONS[idx] || { x: 50, y: 61 };
            const thumbUrl = thumbnails[item.id];
            const isHovered = hoveredId === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => {
                  setHoveredId(item.id);
                  setShopMsg(`「${item.name}（${item.price.toLocaleString()}G）」だよ！${item.description}`);
                }}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => {
                  if (!isMuted) audio.playSelect();
                  setPreviewRotY(item.slot === "aura" ? Math.PI - 0.35 : 0.32);
                  setActiveItem(item);
                  setShopMsg(`「${item.name}」を試着してみよう！気に入ったら購入できるよ！`);
                }}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center group"
              >
                {/* Floating Name & Price Wooden Tag Above the 3D Item (Subtle brightness hover only, zero vertical lift!) */}
                <div
                  className={`mb-1 px-3 pt-1 pb-2 text-xs font-black whitespace-nowrap transition-[filter,opacity] duration-150 mf-btn-gold ${
                    isHovered ? "brightness-115 opacity-100" : "opacity-92"
                  }`}
                >
                  <div>{item.name}</div>
                  <div className="text-[11px] font-mono text-center opacity-95">
                    {item.price.toLocaleString()}G
                  </div>
                </div>

                {/* 3D Equipment Prop Resting Directly on the Red Velvet Tray (Grounded, subtle glow hover only!) */}
                <div className="relative w-[112px] h-[112px] md:w-[132px] md:h-[132px] flex items-center justify-center">
                  {/* Grounded dark contact shadow on velvet cushion */}
                  <div
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[72%] h-5 rounded-full pointer-events-none"
                    style={{
                      background: "radial-gradient(ellipse at center, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0) 72%)",
                    }}
                  />
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={item.name}
                      className={`relative z-10 w-[104px] h-[104px] md:w-[122px] md:h-[122px] object-contain transition-[filter] duration-150 ${
                        isHovered
                          ? "brightness-115 drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]"
                          : "drop-shadow-[0_10px_12px_rgba(0,0,0,0.75)]"
                      }`}
                    />
                  ) : (
                    <Sparkles className="w-10 h-10 text-amber-300" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* FOCUSED 3D TRY-ON & PURCHASE MODAL (Opens when tapping any 3D item on the counter!) */}
      {activeItem && (() => {
        const isOwned = unlockedEquipmentIds.includes(activeItem.id);
        const isEquipped = monster.equipment?.[activeItem.slot] === activeItem.id;
        const canAfford = gold >= activeItem.price;

        return (
          <div className="absolute inset-0 z-30 bg-black/62 flex items-center justify-center p-5 pointer-events-auto animate-[fadeIn_0.2s_ease-out]">
            <div
              className="w-full max-w-4xl h-[560px] relative flex flex-col overflow-hidden shadow-[0_28px_64px_rgba(0,0,0,0.92)]"
              style={{
                background: "url('/ui/wardrobe-board-frame.jpg') center / 100% 100% no-repeat",
              }}
            >
              {/* Top Carved Plaque Title */}
              <div className="absolute top-[6.2%] left-1/2 -translate-x-1/2 h-[10.2%] flex items-center justify-center pointer-events-none z-20">
                <span className="text-base md:text-lg font-black tracking-wider text-amber-100 ps2-text-outline whitespace-nowrap">
                  試着＆購入 — {activeItem.name}
                </span>
              </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => {
                  if (!isMuted) audio.playCancel();
                  setActiveItem(null);
                  setShopMsg("「他にも今週入荷の3D装備があるよ！いろいろ試着してみてね！」");
                }}
                className="absolute top-[15%] right-[7.5%] z-30 w-9 h-9 bg-black/60 hover:bg-black/80 border border-amber-300/50 text-amber-200 flex items-center justify-center cursor-pointer"
                title="カウンターへ戻る"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Inner Safe Area: [LEFT: LIVE 3D TRY-ON MONSTER] | [RIGHT: ITEM INFO & BUY] */}
              <div className="flex-1 min-h-0 mx-[7.2%] mt-[16.8%] mb-[9.6%] grid grid-cols-12 gap-5 items-center px-3 overflow-hidden">
                <div className="col-span-6 h-full min-h-0 flex flex-col items-center justify-center gap-2">
                  <div
                    className="w-[300px] h-[300px] shrink-0 drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)] cursor-grab active:cursor-grabbing flex items-center justify-center overflow-hidden"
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
                    <MonsterRenderer
                      monster={previewMonster}
                      animationState="idle"
                      customRotationY={previewRotY}
                      size={360}
                    />
                  </div>
                  <div className="flex items-center gap-2 bg-black/65 border border-amber-300/40 px-3 py-1 rounded-full shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewRotY((r) => r - 0.6)}
                      className="px-2 py-0.5 text-xs font-black text-amber-200 hover:text-white cursor-pointer"
                    >
                      ◀ 左回転
                    </button>
                    <span className="text-[11px] font-bold text-white/65">ドラッグで360°回転</span>
                    <button
                      type="button"
                      onClick={() => setPreviewRotY((r) => r + 0.6)}
                      className="px-2 py-0.5 text-xs font-black text-amber-200 hover:text-white cursor-pointer"
                    >
                      右回転 ▶
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewRotY(0.32)}
                      className="p-1 text-amber-300/80 hover:text-amber-200 cursor-pointer"
                      title="正面に戻す"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="col-span-6 flex flex-col gap-4 pr-2">
                  <div className="space-y-1.5">
                    <div className="text-xs font-black text-amber-300 tracking-wider">
                      {EQUIPMENT_SLOT_LABELS[activeItem.slot]} ・ {activeItem.rarity}
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black mf-gold-title">
                      {activeItem.name}
                    </h3>
                    <p className="text-sm md:text-base font-bold text-amber-50/90 leading-relaxed pt-1">
                      {activeItem.description}
                    </p>
                  </div>

                  <div className="border-y border-amber-300/30 py-3 flex items-baseline justify-between">
                    <span className="text-sm font-black text-amber-100/80">価格</span>
                    <span className="text-2xl font-mono font-black text-amber-300 ps2-text-outline">
                      {activeItem.price.toLocaleString()} G
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    {isEquipped ? (
                      <div className="py-3 text-center bg-emerald-600/30 border border-emerald-400/60 text-emerald-200 font-black text-base flex items-center justify-center gap-2">
                        <Check className="w-5 h-5" /> 装備中
                      </div>
                    ) : isOwned ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isMuted) audio.playConfirm();
                          onEquipOwned(activeItem.slot, activeItem.id);
                          setShopMsg(`「${activeItem.name}」を装備したよ！すごく似合ってる！`);
                          setActiveItem(null);
                        }}
                        className="w-full mf-btn-green pt-2.5 pb-4 text-base font-black cursor-pointer"
                      >
                        装備する
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          if (!canAfford) return;
                          if (!isMuted) audio.playCoin();
                          onBuyAndEquip(activeItem);
                          setShopMsg(`「お買い上げありがとう！${activeItem.name}を装備したよ！」`);
                          setActiveItem(null);
                        }}
                        className="w-full mf-btn-gold pt-2.5 pb-4 text-base font-black cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {canAfford
                          ? `購入して装備する（${activeItem.price.toLocaleString()} G）`
                          : `ゴールドが足りません（所持 ${gold.toLocaleString()} G）`}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        if (!isMuted) audio.playCancel();
                        setActiveItem(null);
                      }}
                      className="w-full mf-btn-blue pt-2 pb-3.5 text-sm font-black cursor-pointer"
                    >
                      カウンターへ戻る
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bottom: Cozy Shopkeeper Colt Dialogue Bar */}
      <div className="w-full max-w-4xl mx-auto pointer-events-auto flex items-end gap-3 z-20">
        <div className="w-20 h-20 md:w-24 md:h-24 shrink-0 border-4 border-[#c4924c] bg-[#161c28] shadow-2xl overflow-hidden">
          <img src="/npc-colt.jpg" alt="店主コルト" className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 lp-dialogue-bar min-h-[84px] px-7 pt-3 pb-4 flex flex-col justify-center">
          <span className="text-xs font-black tracking-widest text-amber-300 ps2-text-outline mb-0.5">
            店主コルト
          </span>
          <p className="text-sm md:text-base font-bold text-amber-50 leading-relaxed ps2-text-outline">
            {shopMsg}
          </p>
        </div>
      </div>
    </div>
  );
};
