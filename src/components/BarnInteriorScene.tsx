import React from "react";
import type { Monster } from "../utils/monster";
import { MonsterRenderer } from "./MonsterRenderer";

interface BarnInteriorSceneProps {
  monster: Monster;
  claimableCount: number;
  hideHotspots?: boolean;
  onOpenWardrobe: () => void;
  onOpenStatus: () => void;
  onOpenNotebook: () => void;
}

/**
 * High-Craft Low-Poly 3D Wooden Barn Interior Scene (/barn-interior-v2.jpg).
 * Hotspots aligned directly over:
 *  - Left: Full-length wooden mirror, crown/scarf rack & accessory chest -> 3D Dress-Up Wardrobe
 *  - Center Desk: Open leather notebook & brass lamp -> Breeder Notebook
 *  - Right Wall: Framed cork data board with charts -> Monster Data
 */
export const BarnInteriorScene: React.FC<BarnInteriorSceneProps> = ({
  monster,
  claimableCount,
  hideHotspots = false,
  onOpenWardrobe,
  onOpenStatus,
  onOpenNotebook,
}) => {
  const spots = [
    {
      id: "barn-wardrobe",
      label: "きせかえ",
      x: 24,
      y: 35,
      pin: "/ui/lp-spot-pin-green.png",
      btnClass: "mf-btn-green",
      onClick: onOpenWardrobe,
    },
    {
      id: "barn-notebook",
      label: "ブリーダー手帳",
      x: 56,
      y: 53,
      pin: "/ui/lp-spot-pin.png",
      btnClass: "mf-btn-gold",
      badge: claimableCount,
      onClick: onOpenNotebook,
    },
    {
      id: "barn-board",
      label: "データボード",
      x: 82,
      y: 23,
      pin: "/ui/lp-spot-pin-blue.png",
      btnClass: "mf-btn-blue",
      onClick: onOpenStatus,
    },
  ];

  return (
    <div className="absolute inset-0 z-10 pointer-events-auto select-none overflow-hidden animate-[fadeIn_0.25s_ease-out]">
      {/* Warm Low-Poly 3D Barn Interior Background with Wardrobe Corner */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: "url('/barn-interior-v2.jpg')",
        }}
      />
      {/* Top-Center Room Title Plaque */}
      {!hideHotspots && (
        <div className="absolute top-5 left-1/2 -translate-x-1/2 z-30 mf-date-box px-7 pt-2.5 pb-4 pointer-events-none">
          <div className="text-lg md:text-xl font-black mf-gold-title tracking-wider whitespace-nowrap">
            牧場小屋の中
          </div>
        </div>
      )}

      {/* 3D Monster Relaxing in Place on the Sunlit Wooden Floor Patch (Stationary idle animation, no walking!) */}
      {!hideHotspots && (
        <div
          style={{ left: "34%", top: "68%" }}
          className="absolute -translate-x-1/2 -translate-y-1/2 z-20 w-[380px] h-[380px] pointer-events-none"
        >
          <MonsterRenderer
            key={`barn-idle-${monster.name}-${monster.modelPath}`}
            monster={monster}
            animationState="idle"
            size={380}
            customRotationY={0.38}
          />
        </div>
      )}

      {/* Diegetic Tappable Object Hotspots */}
      {!hideHotspots && (
        <div className="absolute inset-0 z-30 pointer-events-none">
          {spots.map((s) => (
            <button
              key={s.id}
              onClick={s.onClick}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-auto cursor-pointer flex flex-col items-center gap-0.5 group"
            >
              <div
                className={`relative ${s.btnClass} px-5 pt-2 pb-3.5 text-sm md:text-base font-black whitespace-nowrap flex items-center gap-1.5 transition-all duration-150 group-hover:brightness-115`}
              >
                <span>{s.label}</span>
                {s.badge && s.badge > 0 ? (
                  <span className="absolute -top-2.5 -right-2.5 min-w-[24px] h-[24px] px-1.5 rounded-full bg-gradient-to-b from-rose-500 to-red-700 border-2 border-amber-200 text-white text-[11px] font-black flex items-center justify-center shadow-[0_3px_8px_rgba(0,0,0,0.65)] z-10">
                    {s.badge > 99 ? "99+" : s.badge}
                  </span>
                ) : null}
              </div>
              <img
                src={s.pin}
                alt=""
                className="w-6 h-6 object-contain scene-spot-pin drop-shadow-[0_3px_5px_rgba(0,0,0,0.75)] transition-transform duration-150 group-hover:translate-y-0.5"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
