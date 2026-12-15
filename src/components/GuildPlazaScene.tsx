import React from "react";

interface GuildPlazaSceneProps {
  claimableCount: number;
  onEnterArena: () => void;
  onOpenPromo: () => void;
  onOpenNotebook: () => void;
}

/**
 * High-Craft Low-Poly 3D Colosseum & Guild Plaza Scene (/guild-plaza.jpg).
 * Hotspots aligned directly over the wooden bulletin board, stone archway, and golden trophy pedestal.
 */
export const GuildPlazaScene: React.FC<GuildPlazaSceneProps> = ({
  claimableCount,
  onEnterArena,
  onOpenPromo,
  onOpenNotebook,
}) => {
  const spots = [
    {
      id: "plaza-board",
      label: "宣伝掲示板",
      x: 24,
      y: 39,
      pin: "/ui/lp-spot-pin-blue.png",
      btnClass: "mf-btn-blue",
      onClick: onOpenPromo,
    },
    {
      id: "plaza-arena",
      label: "闘技場に入る",
      x: 50,
      y: 40,
      pin: "/ui/lp-spot-pin-red.png",
      btnClass: "mf-btn-gold",
      onClick: onEnterArena,
    },
    {
      id: "plaza-trophy",
      label: "ブリーダー証",
      x: 82.5,
      y: 28,
      pin: "/ui/lp-spot-pin.png",
      btnClass: "mf-btn-gold",
      badge: claimableCount,
      onClick: onOpenNotebook,
    },
  ];

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none animate-[fadeIn_0.2s_ease-out]">
      <div className="absolute inset-0 z-20 pointer-events-none">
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
    </div>
  );
};
