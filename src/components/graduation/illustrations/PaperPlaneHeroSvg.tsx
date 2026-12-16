/**
 * @name PaperPlaneHeroSvg.tsx
 * @description Flat lineless vector hero illustration: red paper airplane soaring out of a navy sky disc,
 *              with flat cream clouds, soaring seagulls, and a graduation commemorative seal.
 */

import React from "react";

interface Props {
  launched?: boolean;
  hidePlane?: boolean;
  className?: string;
}

export const PaperPlaneHeroSvg: React.FC<Props> = ({
  launched = false,
  hidePlane = false,
  className = "",
}) => {
  return (
    <svg
      viewBox="0 0 280 200"
      className={`w-full h-auto block select-none ${className}`}
      role="img"
      aria-label="Máy bay giấy đỏ cất cánh khỏi bầu trời xanh đậm"
    >
      {/* Soft cream cloud behind navy sun */}
      <g className="anim-drift">
        <path
          d="M14 148 Q14 128 36 128 Q48 110 72 118 Q92 114 98 132 Q114 132 114 148 Z"
          fill="#EFE6D5"
        />
      </g>

      {/* Deep Navy Sky Disc */}
      <circle cx="164" cy="100" r="70" fill="#14274E" />

      {/* Minimalist curved dashed flight trail */}
      <path
        d="M28 158 Q96 140 132 108"
        fill="none"
        stroke="#D93226"
        strokeWidth="2.5"
        strokeDasharray="6 6"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Foreground Cream Cloud cutting across navy circle */}
      <g className="anim-drift" style={{ animationDelay: "1.2s" }}>
        <path
          d="M158 154 Q158 139 175 139 Q184 127 200 132 Q216 130 220 144 Q232 144 232 154 Z"
          fill="#FAF4E8"
        />
      </g>

      {/* Flat Seagulls */}
      <g className="anim-float" style={{ animationDelay: "0.4s" }}>
        <path
          d="M52 54 Q62 42 70 54 Q78 42 88 54 Q78 49 70 58 Q62 49 52 54 Z"
          fill="#14274E"
        />
        <path
          d="M204 106 Q211 98 217 106 Q223 98 230 106 Q223 103 217 109 Q211 103 204 106 Z"
          fill="#FAF4E8"
        />
        <path
          d="M116 58 Q121 52 126 58 Q131 52 136 58 Q131 55 126 60 Q121 55 116 58 Z"
          fill="#FAF4E8"
          opacity="0.85"
        />
      </g>

      {/* Giant Red Paper Airplane breaking out of the navy disc (hidden when Three.js 3D plane is layered on top) */}
      {!hidePlane && (
        <g
          style={{
            transformOrigin: "170px 90px",
            transition: "transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)",
            transform: launched
              ? "translate(38px, -24px) scale(1.18) rotate(-8deg)"
              : "translate(0px, 0px) scale(1)",
          }}
        >
          <g className={launched ? "" : "anim-float"}>
            {/* Top wing */}
            <polygon points="84,114 256,34 152,126" fill="#D93226" />
            {/* Inner fold shadow */}
            <polygon points="152,126 256,34 176,146" fill="#A82018" />
            {/* Under fold highlight */}
            <polygon points="152,126 176,146 144,149" fill="#FAF4E8" />
            {/* Lower wing */}
            <polygon points="176,146 256,34 214,132" fill="#D93226" />
          </g>
        </g>
      )}

      {/* Subtle Commemorative Stamp Seal (bottom-left) */}
      <g transform="translate(48, 168) rotate(-10)" opacity="0.9">
        <circle cx="0" cy="0" r="21" fill="none" stroke="#D93226" strokeWidth="1.8" strokeDasharray="3 2" />
        <circle cx="0" cy="0" r="16" fill="#FAF4E8" />
        <text
          x="0"
          y="-2"
          textAnchor="middle"
          fill="#D93226"
          fontSize="7"
          fontWeight="800"
          letterSpacing="0.8"
        >
          GRAD
        </text>
        <text
          x="0"
          y="7"
          textAnchor="middle"
          fill="#14274E"
          fontSize="7.5"
          fontWeight="800"
        >
          2027
        </text>
      </g>
    </svg>
  );
};

export const MiniPaperPlaneSvg: React.FC<{ className?: string; isShadow?: boolean }> = ({
  className = "w-12 h-12",
  isShadow = false,
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {isShadow ? (
      <polygon points="6,13 60,32 10,51 20,35" fill="#14274E" />
    ) : (
      <>
        {/* Upper wing */}
        <polygon points="6,13 60,32 22,33" fill="#D93226" />
        {/* Inner shaded fuselage fold */}
        <polygon points="22,33 60,32 18,43" fill="#A82018" />
        {/* Crisp cream highlight on keel */}
        <polygon points="18,43 22,33 10,51" fill="#FAF4E8" />
        {/* Lower wing */}
        <polygon points="10,51 60,32 22,36" fill="#D93226" />
      </>
    )}
  </svg>
);
