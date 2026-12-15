import React from "react";

export const AnimatedTitleLogo: React.FC = () => {
  return (
    <div
      className="relative flex flex-col items-center justify-center pointer-events-none select-none"
      style={{ animation: "floatSlow 4.5s ease-in-out infinite" }}
    >
      <svg
        viewBox="0 0 760 320"
        className="w-[340px] sm:w-[520px] md:w-[660px] h-auto drop-shadow-[0_14px_20px_rgba(20,14,6,0.55)] overflow-visible"
        role="img"
        aria-label="RepoFarm リポファーム"
      >
        <defs>
          {/* Warm Sunlit Golden-Amber Fill (Matches Low-Poly World) */}
          <linearGradient id="rfGoldFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fff3b0" />
            <stop offset="42%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>

          {/* Vivid Crimson-Red Japanese Katakana Fill */}
          <linearGradient id="rfRedFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff6b57" />
            <stop offset="48%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#991b1b" />
          </linearGradient>

          {/* Faceted Cobalt Disc-Stone Crest */}
          <linearGradient id="rfDiscBlue" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="52%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
        </defs>

        {/* 1. Iconic Faceted Low-Poly Disc-Stone Emblem Behind Upper-Left */}
        <g transform="translate(178, 124)">
          {/* Outer 12-gon Stone Disc Rim */}
          <polygon
            points="0,-96 48,-83 83,-48 96,0 83,48 48,83 0,96 -48,83 -83,48 -96,0 -83,-48 -48,-83"
            fill="#f8fafc"
            stroke="#2a1608"
            strokeWidth="7"
            strokeLinejoin="miter"
          />
          <polygon
            points="0,-84 42,-73 73,-42 84,0 73,42 42,73 0,84 -42,73 -73,42 -84,0 -73,-42 -42,-73"
            fill="url(#rfDiscBlue)"
            stroke="#1e3a8a"
            strokeWidth="3"
          />
          {/* Subtle Low-Poly Facet Planes on Disc */}
          <polygon points="0,-84 42,-73 0,0" fill="#ffffff" fillOpacity="0.14" />
          <polygon points="0,-84 -42,-73 0,0" fill="#ffffff" fillOpacity="0.22" />
          <polygon points="42,73 0,84 0,0" fill="#0f172a" fillOpacity="0.25" />
          <polygon points="-42,73 0,84 0,0" fill="#0f172a" fillOpacity="0.18" />

          {/* Slowly Rotating Git-Branch / Disc-Stone Glyph */}
          <g
            style={{
              transformOrigin: "0px 0px",
              animation: "slowSpin 36s linear infinite",
            }}
          >
            <circle cx="0" cy="0" r="54" fill="none" stroke="#dbeafe" strokeWidth="5" strokeDasharray="24 12" />
            <circle cx="0" cy="0" r="22" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="4" />
            <polygon points="0,-13 11,0 0,13 -11,0" fill="#fbbf24" />
          </g>
        </g>

        {/* 2. Stacked Heroic 3D Extruded "Repo" (Top Line, Tilted -4deg) */}
        <g transform="translate(155, 142) rotate(-4)">
          {/* Thick Chunky 3D Block Extrusion Layers */}
          {[10, 8, 6, 4, 2].map((d) => (
            <text
              key={`r-${d}`}
              x={d}
              y={d}
              fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="126"
              letterSpacing="-2"
              fill="#2e1605"
              stroke="#2e1605"
              strokeWidth="18"
              strokeLinejoin="round"
            >
              Repo
            </text>
          ))}
          {/* Outer White Pop Outline */}
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="126"
            letterSpacing="-2"
            fill="none"
            stroke="#fffbeb"
            strokeWidth="14"
            strokeLinejoin="round"
          >
            Repo
          </text>
          {/* Inner Dark Outline + Sunlit Gold Face */}
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="126"
            letterSpacing="-2"
            fill="url(#rfGoldFace)"
            stroke="#3a1c06"
            strokeWidth="6"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            Repo
          </text>
        </g>

        {/* 3. Stacked Heroic 3D Extruded "Farm" (Bottom Line, Offset Right) */}
        <g transform="translate(120, 258) rotate(-4)">
          {[10, 8, 6, 4, 2].map((d) => (
            <text
              key={`f-${d}`}
              x={d}
              y={d}
              fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
              fontWeight="900"
              fontStyle="italic"
              fontSize="128"
              letterSpacing="-2"
              fill="#2e1605"
              stroke="#2e1605"
              strokeWidth="18"
              strokeLinejoin="round"
            >
              Farm
            </text>
          ))}
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="128"
            letterSpacing="-2"
            fill="none"
            stroke="#fffbeb"
            strokeWidth="14"
            strokeLinejoin="round"
          >
            Farm
          </text>
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="128"
            letterSpacing="-2"
            fill="url(#rfGoldFace)"
            stroke="#3a1c06"
            strokeWidth="6"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            Farm
          </text>
        </g>

        {/* 4. Bold Crimson Japanese Katakana Stamp "リポファーム" (Classic MF Placement) */}
        <g transform="translate(446, 224) rotate(-3)">
          {[5, 3].map((d) => (
            <text
              key={`jp-${d}`}
              x={d}
              y={d}
              fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
              fontWeight="900"
              fontSize="40"
              letterSpacing="1"
              fill="#2e0c05"
              stroke="#2e0c05"
              strokeWidth="12"
              strokeLinejoin="round"
            >
              リポファーム
            </text>
          ))}
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontSize="40"
            letterSpacing="1"
            fill="none"
            stroke="#ffffff"
            strokeWidth="9"
            strokeLinejoin="round"
          >
            リポファーム
          </text>
          <text
            x="0"
            y="0"
            fontFamily="'Noto Sans JP', 'M PLUS 1p', sans-serif"
            fontWeight="900"
            fontSize="40"
            letterSpacing="1"
            fill="url(#rfRedFace)"
            stroke="#450a0a"
            strokeWidth="3.5"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            リポファーム
          </text>
        </g>
      </svg>
    </div>
  );
};
