/**
 * @name PolaroidFrame.tsx
 * @description Flat editorial Polaroid photo frame (Cream #FAF4E8, Deep Navy border, Red/Navy washi tape)
 *              supporting both 'cover' (photos) and 'contain' (uncropped logos/crests).
 */

import React from "react";
import type { GraduationPhoto } from "../../data/graduation";

interface Props {
  photo: GraduationPhoto;
  onSelect: (photo: GraduationPhoto) => void;
  size?: "sm" | "md" | "lg";
  floatDelay?: string;
  className?: string;
}

const SIZE_CLASSES: Record<"sm" | "md" | "lg", string> = {
  sm: "w-36 sm:w-40 p-2 pb-3",
  md: "p-2 sm:p-2.5 pb-3.5 sm:pb-4",
  lg: "w-52 sm:w-60 p-3 pb-5",
};

const IMG_ASPECT: Record<"sm" | "md" | "lg", string> = {
  sm: "aspect-[4/3]",
  md: "aspect-[4/3]",
  lg: "aspect-[4/3]",
};

export const PolaroidFrame: React.FC<Props> = ({
  photo,
  onSelect,
  size = "md",
  floatDelay = "0s",
  className = "",
}) => {
  const tilt = photo.tiltDeg ?? -3;
  const tapeBg = photo.tapeColor === "navy" ? "bg-[#14274E]" : "bg-[#D93226]";
  const isContain = photo.fit === "contain";

  return (
    <button
      type="button"
      onClick={() => onSelect(photo)}
      title={`Xem ảnh: ${photo.caption}`}
      style={{
        transform: `rotate(${tilt}deg)`,
        animationDelay: floatDelay,
      }}
      className={`group relative text-left bg-[#FAF4E8] border-2 border-[#14274E] rounded-lg shadow-[3px_3px_0px_#14274E] hover:shadow-[5px_5px_0px_#D93226] hover:rotate-0 hover:scale-105 transition-all duration-300 cursor-pointer anim-float ${SIZE_CLASSES[size]} ${className}`}
    >
      {/* Flat washi tape strip */}
      <span
        aria-hidden="true"
        className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-10 h-3.5 ${tapeBg} opacity-90 -rotate-2 rounded-[2px]`}
      />

      <div
        className={`w-full overflow-hidden rounded-sm ${
          isContain ? "bg-[#FAF4E8] p-2 border border-[#14274E]/10" : "bg-[#EFE6D5]"
        } ${IMG_ASPECT[size]}`}
      >
        <img
          src={photo.src}
          alt={photo.caption}
          loading="lazy"
          className={`w-full h-full transition-transform duration-300 ${
            isContain
              ? "object-contain group-hover:scale-105"
              : "object-cover object-center group-hover:scale-105"
          }`}
        />
      </div>

      <div className="mt-2 px-0.5 space-y-0.5">
        <span className="block font-mono-ticket text-[10px] font-bold text-[#D93226] leading-none">
          {photo.year}
        </span>
        <span className="block text-[11px] font-semibold text-[#14274E]/85 leading-snug line-clamp-2">
          {photo.caption}
        </span>
      </div>
    </button>
  );
};
