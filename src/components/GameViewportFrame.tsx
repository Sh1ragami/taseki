import React, { useEffect, useState } from "react";

// Standard PC 16:9 reference stage (1280x720) — fills standard 16:9 monitors edge-to-edge with ZERO bezel walls,
// and cleanly pillarboxes / letterboxes with a Monster-Rancher-style carved frame when resized to other ratios!
const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;

interface GameViewportFrameProps {
  children: React.ReactNode;
}

export const GameViewportFrame: React.FC<GameViewportFrameProps> = ({ children }) => {
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : STAGE_WIDTH,
    h: typeof window !== "undefined" ? window.innerHeight : STAGE_HEIGHT,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const scale = Math.min(viewport.w / STAGE_WIDTH, viewport.h / STAGE_HEIGHT);
  const scaledW = STAGE_WIDTH * scale;
  const scaledH = STAGE_HEIGHT * scale;
  const hasBezel =
    Math.abs(viewport.w - scaledW) > 2 || Math.abs(viewport.h - scaledH) > 2;

  return (
    <div
      className="w-screen h-screen overflow-hidden relative flex items-center justify-center bg-[#120d0a] select-none"
      style={
        hasBezel
          ? {
              backgroundImage: "url('/ui/game-bezel-wall.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : undefined
      }
    >
      {/* Subtle dark vignette over the carved bezel wall so the 16:9 game stage pops */}
      {hasBezel && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at center, rgba(0,0,0,0.22) 35%, rgba(0,0,0,0.72) 100%)",
          }}
        />
      )}

      {/* Exact Scaled 16:9 Stage Wrapper */}
      <div
        className="relative shrink-0"
        style={{
          width: `${scaledW}px`,
          height: `${scaledH}px`,
          boxShadow: hasBezel
            ? "0 0 0 2px rgba(196, 146, 76, 0.72), 0 0 0 5px rgba(24, 15, 9, 0.95), 0 24px 64px rgba(0, 0, 0, 0.92)"
            : "none",
        }}
      >
        <div
          className="origin-top-left overflow-hidden relative bg-black"
          style={{
            width: `${STAGE_WIDTH}px`,
            height: `${STAGE_HEIGHT}px`,
            transform: `scale(${scale})`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
};
