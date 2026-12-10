/**
 * @name MilestoneIllustrations.tsx
 * @description Clean lineless flat vector illustrations for each year (2022-2026) and the Thank-You section.
 *              Strictly uses Cream (#FAF4E8 / #EFE6D5), Bold Red (#D93226), and Deep Navy (#14274E).
 */

import React from "react";

export const Milestone2022Svg: React.FC = () => (
  <svg viewBox="0 0 240 170" className="w-full h-auto block" role="img" aria-label="2022 Cổng trường và la bàn định hướng">
    {/* Soft cream arch backdrop */}
    <path d="M26 152 L26 78 A94 94 0 0 1 214 78 L214 152 Z" fill="#EFE6D5" />
    {/* Minimalist University Gate left behind */}
    <rect x="44" y="88" width="76" height="64" fill="#14274E" rx="4" />
    <polygon points="36,88 82,58 128,88" fill="#14274E" />
    <rect x="70" y="114" width="24" height="38" fill="#FAF4E8" rx="12" />
    <rect x="54" y="96" width="12" height="12" fill="#FAF4E8" opacity="0.85" rx="2" />
    <rect x="98" y="96" width="12" height="12" fill="#FAF4E8" opacity="0.85" rx="2" />

    {/* Bold Red Compass symbolizing self-definition */}
    <g transform="translate(166, 94)">
      <circle cx="0" cy="0" r="38" fill="#14274E" />
      <circle cx="0" cy="0" r="30" fill="#FAF4E8" />
      {/* Cardinal dots */}
      <circle cx="0" cy="-23" r="2.2" fill="#14274E" />
      <circle cx="0" cy="23" r="2.2" fill="#14274E" />
      <circle cx="-23" cy="0" r="2.2" fill="#14274E" />
      <circle cx="23" cy="0" r="2.2" fill="#14274E" />
      {/* Animated compass needle */}
      <g className="anim-compass">
        <polygon points="0,-20 7,0 0,5 -7,0" fill="#D93226" />
        <polygon points="0,20 7,0 0,-5 -7,0" fill="#14274E" />
        <circle cx="0" cy="0" r="3.5" fill="#FAF4E8" />
      </g>
    </g>
    {/* Ground bar */}
    <rect x="20" y="150" width="200" height="4" rx="2" fill="#14274E" />
  </svg>
);

export const Milestone2023Svg: React.FC = () => (
  <svg viewBox="0 0 240 170" className="w-full h-auto block" role="img" aria-label="2023 Làm thêm McDonald's và chứng khoán">
    <rect x="16" y="18" width="208" height="134" rx="14" fill="#EFE6D5" />
    {/* Flat Fries Box (McDonald's part-time nod) */}
    <g transform="translate(36, 62)">
      {/* Fries sticks */}
      <rect x="10" y="2" width="7" height="36" rx="2" fill="#14274E" transform="rotate(-10 10 30)" />
      <rect x="20" y="-4" width="7" height="42" rx="2" fill="#FAF4E8" />
      <rect x="30" y="0" width="7" height="38" rx="2" fill="#14274E" transform="rotate(6 30 30)" />
      <rect x="39" y="4" width="7" height="34" rx="2" fill="#FAF4E8" transform="rotate(12 39 30)" />
      {/* Red flat box */}
      <path d="M4 28 Q28 42 52 28 L46 78 L10 78 Z" fill="#D93226" />
      {/* Minimal M-like arch */}
      <path d="M18 62 Q23 45 28 62 Q33 45 38 62" fill="none" stroke="#FAF4E8" strokeWidth="3.5" strokeLinecap="round" />
    </g>

    {/* Stock Market Candlesticks & Trend Line */}
    <g transform="translate(112, 38)">
      <rect x="0" y="0" width="98" height="102" rx="10" fill="#14274E" />
      {/* Candles */}
      <rect x="16" y="54" width="8" height="28" rx="2" fill="#D93226" className="anim-pulse-bar" />
      <rect x="34" y="42" width="8" height="34" rx="2" fill="#FAF4E8" className="anim-pulse-bar" style={{ animationDelay: "0.4s" }} />
      <rect x="52" y="58" width="8" height="24" rx="2" fill="#D93226" className="anim-pulse-bar" style={{ animationDelay: "0.8s" }} />
      <rect x="70" y="24" width="8" height="52" rx="2" fill="#FAF4E8" className="anim-pulse-bar" style={{ animationDelay: "1.2s" }} />
      {/* Bold Red Trend Arrow */}
      <polyline
        points="14,76 38,52 56,66 84,22"
        fill="none"
        stroke="#D93226"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polygon points="86,18 76,22 83,29" fill="#D93226" />
    </g>
  </svg>
);

export const Milestone2024Svg: React.FC = () => (
  <svg viewBox="0 0 240 170" className="w-full h-auto block" role="img" aria-label="2024 Vượt ải môn học và nâng cấp kỹ năng FE BE Infra">
    {/* Navy sun disc */}
    <circle cx="120" cy="86" r="64" fill="#EFE6D5" />
    {/* Books morphing into flying birds */}
    <g className="anim-float">
      <path d="M56 44 Q66 32 76 44 Q86 32 96 44 Q86 39 76 49 Q66 39 56 44 Z" fill="#D93226" />
      <path d="M148 34 Q157 23 166 34 Q175 23 184 34 Q175 30 166 38 Q157 30 148 34 Z" fill="#14274E" />
    </g>

    {/* 3 Layered Flat Architecture Blocks: FE / BE / INFRA */}
    <g transform="translate(52, 66)">
      {/* Infra base */}
      <rect x="0" y="58" width="136" height="24" rx="6" fill="#14274E" />
      <circle cx="16" cy="70" r="3.5" fill="#D93226" />
      <circle cx="28" cy="70" r="3.5" fill="#FAF4E8" />
      <text x="122" y="74" textAnchor="end" fill="#FAF4E8" fontSize="9.5" fontWeight="700">INFRA</text>

      {/* Backend middle */}
      <rect x="12" y="30" width="112" height="24" rx="6" fill="#D93226" />
      <circle cx="26" cy="42" r="3.5" fill="#FAF4E8" />
      <text x="112" y="46" textAnchor="end" fill="#FAF4E8" fontSize="9.5" fontWeight="700">BACKEND</text>

      {/* Frontend top */}
      <rect x="24" y="2" width="88" height="24" rx="6" fill="#14274E" />
      <rect x="34" y="10" width="16" height="8" rx="2" fill="#D93226" />
      <text x="102" y="18" textAnchor="end" fill="#FAF4E8" fontSize="9.5" fontWeight="700">FRONTEND</text>
    </g>
  </svg>
);

/**
 * 2025: Bạn nam thức khuya đang ngồi bấm code + Giải Nhất CJ & Giải Khuyến Khích OLP
 */
export const Milestone2025Svg: React.FC = () => (
  <svg viewBox="0 0 260 180" className="w-full h-auto block" role="img" aria-label="2025 Bạn nam thức khuya ngồi bấm code và cúp CJ OLP">
    {/* Night Room Backdrop in Deep Navy */}
    <rect x="14" y="14" width="232" height="152" rx="14" fill="#14274E" />

    {/* Window with Crescent Moon & Stars */}
    <rect x="30" y="28" width="60" height="50" rx="6" fill="#1E3A6E" />
    <path d="M56 38 A12 12 0 1 0 68 54 A9 9 0 1 1 56 38 Z" fill="#FAF4E8" />
    <circle cx="76" cy="40" r="2" fill="#FAF4E8" />
    <circle cx="42" cy="64" r="1.6" fill="#FAF4E8" />

    {/* Two Flat Trophies on Wall Shelf (CJ 1st & OLP) */}
    <rect x="164" y="56" width="66" height="4" rx="2" fill="#FAF4E8" opacity="0.4" />
    {/* Trophy 1: CJ 1st (Red) */}
    <g transform="translate(174, 30)">
      <path d="M4 2 L18 2 L16 14 Q11 20 6 14 Z" fill="#D93226" />
      <rect x="9" y="16" width="4" height="6" fill="#D93226" />
      <rect x="5" y="22" width="12" height="4" rx="1" fill="#FAF4E8" />
    </g>
    {/* Trophy 2: OLP (Cream) */}
    <g transform="translate(202, 34)">
      <path d="M4 2 L16 2 L14 12 Q10 17 6 12 Z" fill="#FAF4E8" />
      <rect x="8.5" y="14" width="3" height="5" fill="#FAF4E8" />
      <rect x="5" y="19" width="10" height="3" rx="1" fill="#D93226" />
    </g>

    {/* Warm Laptop Screen Glow Cone */}
    <polygon points="146,126 112,80 156,88" fill="#FAF4E8" opacity="0.14" className="anim-glow" />

    {/* Desk */}
    <rect x="34" y="128" width="192" height="8" rx="3" fill="#EFE6D5" />
    <rect x="48" y="136" width="8" height="30" fill="#EFE6D5" opacity="0.7" />
    <rect x="204" y="136" width="8" height="30" fill="#EFE6D5" opacity="0.7" />

    {/* Flat Stylized Young Male Coder sitting at desk */}
    <g transform="translate(64, 62)">
      {/* Hoodie Torso (Bold Red) */}
      <path d="M12 66 Q16 34 42 36 Q56 38 64 56 L58 66 Z" fill="#D93226" />
      {/* Arm reaching keyboard */}
      <path d="M42 46 L72 60 L66 66 L36 54 Z" fill="#A82018" />
      {/* Head leaning slightly forward */}
      <circle cx="44" cy="24" r="14" fill="#FAF4E8" />
      {/* Stylized Navy Hair */}
      <path d="M30 22 Q32 8 48 10 Q59 12 58 22 Q50 16 38 18 Z" fill="#14274E" />
      {/* Glasses */}
      <rect x="46" y="21" width="9" height="6" rx="2" fill="none" stroke="#14274E" strokeWidth="1.8" />
    </g>

    {/* Laptop */}
    <g transform="translate(132, 96)">
      <polygon points="10,32 48,32 56,6 18,6" fill="#FAF4E8" />
      <rect x="0" y="30" width="52" height="4" rx="2" fill="#EFE6D5" />
      {/* Red code lines on screen */}
      <rect x="24" y="13" width="16" height="2.5" rx="1" fill="#D93226" className="anim-glow" />
      <rect x="22" y="19" width="22" height="2.5" rx="1" fill="#14274E" />
      <rect x="20" y="25" width="12" height="2.5" rx="1" fill="#D93226" />
    </g>

    {/* Steaming Late-Night Coffee Cup */}
    <g transform="translate(194, 108)">
      <rect x="0" y="6" width="16" height="14" rx="3" fill="#D93226" />
      <path d="M16 9 Q22 9 22 13 Q22 17 16 17" fill="none" stroke="#D93226" strokeWidth="2.5" />
      <path d="M5 3 Q7 -2 5 -6" fill="none" stroke="#FAF4E8" strokeWidth="2" strokeLinecap="round" className="anim-steam" />
      <path d="M11 3 Q13 -3 11 -8" fill="none" stroke="#FAF4E8" strokeWidth="2" strokeLinecap="round" className="anim-steam" style={{ animationDelay: "0.9s" }} />
    </g>
  </svg>
);

export const Milestone2026Svg: React.FC = () => (
  <svg viewBox="0 0 240 170" className="w-full h-auto block" role="img" aria-label="2026 OmniMer Health và cất cánh tốt nghiệp">
    {/* Rising Red Sun */}
    <circle cx="120" cy="116" r="56" fill="#D93226" />
    {/* Open Horizon Navy Hills */}
    <path d="M10 132 Q76 106 132 126 Q184 142 230 118 L230 160 L10 160 Z" fill="#14274E" />

    {/* OmniMer Health Pulse Line across the sun */}
    <polyline
      points="66,112 96,112 106,92 118,128 130,102 140,112 174,112"
      fill="none"
      stroke="#FAF4E8"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Floating Graduation Cap soaring above */}
    <g transform="translate(86, 20)" className="anim-float">
      <polygon points="0,18 34,2 68,18 34,34" fill="#14274E" />
      <path d="M15,25 L15,38 Q34,46 53,38 L53,25 Z" fill="#14274E" />
      <line x1="56" y1="21" x2="62" y2="42" stroke="#D93226" strokeWidth="3" strokeLinecap="round" />
      <circle cx="62" cy="44" r="4" fill="#D93226" />
    </g>
  </svg>
);

export const ThankYouIllustration: React.FC = () => (
  <svg viewBox="0 0 280 120" className="w-full max-w-[260px] h-auto block mx-auto" role="img" aria-label="Cảm ơn bạn bè và sếp/lead">
    {/* Cream pill base */}
    <rect x="10" y="18" width="260" height="84" rx="42" fill="#EFE6D5" />
    {/* Three flat stylized companions cheering */}
    {/* Friend 1 (Navy) */}
    <circle cx="82" cy="46" r="11" fill="#14274E" />
    <path d="M64 102 L68 62 Q82 56 96 62 L100 102 Z" fill="#14274E" />
    {/* You in center (Red) */}
    <circle cx="140" cy="40" r="12" fill="#D93226" />
    <path d="M120 102 L125 58 Q140 52 155 58 L160 102 Z" fill="#D93226" />
    {/* Friend / Lead 3 (Navy) */}
    <circle cx="198" cy="46" r="11" fill="#14274E" />
    <path d="M180 102 L184 62 Q198 56 212 62 L216 102 Z" fill="#14274E" />

    {/* Playful "PROD OK" badge floating */}
    <g transform="translate(186, 12)" className="anim-float">
      <rect x="0" y="0" width="70" height="22" rx="11" fill="#14274E" />
      <circle cx="12" cy="11" r="4" fill="#D93226" />
      <text x="22" y="14.5" fill="#FAF4E8" fontSize="9" fontWeight="800" letterSpacing="0.5">
        PROD OK
      </text>
    </g>
  </svg>
);

export const MilestoneIllustration: React.FC<{ year: "2022" | "2023" | "2024" | "2025" | "2026" }> = ({
  year,
}) => {
  switch (year) {
    case "2022":
      return <Milestone2022Svg />;
    case "2023":
      return <Milestone2023Svg />;
    case "2024":
      return <Milestone2024Svg />;
    case "2025":
      return <Milestone2025Svg />;
    case "2026":
      return <Milestone2026Svg />;
  }
};
