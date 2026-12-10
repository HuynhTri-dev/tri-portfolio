/**
 * @name PhotoLightbox.tsx
 * @description Minimalist cream/navy modal to view any memory Polaroid photo in full resolution.
 */

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import type { GraduationPhoto } from "../../data/graduation";

interface Props {
  photo: GraduationPhoto | null;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<Props> = ({ photo, onClose }) => {
  useEffect(() => {
    if (!photo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photo, onClose]);

  return (
    <AnimatePresence>
      {photo && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#14274E]/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={photo.caption}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 8 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-xl w-full bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-3 sm:p-4 shadow-[8px_8px_0px_#D93226]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng ảnh"
              className="absolute -top-3.5 -right-3.5 w-9 h-9 rounded-full bg-[#D93226] hover:bg-[#c2291e] text-[#FAF4E8] border-2 border-[#14274E] flex items-center justify-center cursor-pointer shadow-sm"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-full max-h-[70vh] overflow-hidden rounded-xl bg-[#EFE6D5]">
              <img
                src={photo.src}
                alt={photo.caption}
                className="w-full h-full max-h-[70vh] object-contain mx-auto"
              />
            </div>

            <div className="pt-3 px-1 flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#14274E] leading-snug">
                {photo.caption}
              </p>
              <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-xs font-bold">
                {photo.year}
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
