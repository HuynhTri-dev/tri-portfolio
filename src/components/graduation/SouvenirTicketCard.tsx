/**
 * @name SouvenirTicketCard.tsx
 * @description Downloadable PNG mini Boarding Pass souvenir card (Canvas 2D, Cream/Red/Navy flat design)
 *              plus quick "Tới cổng alo Trí" (Phone + Zalo) buttons after RSVP confirmation.
 */

import React, { useState } from "react";
import { Download, ExternalLink, MapPin, MessageCircle, Phone } from "lucide-react";
import { GRADUATION_EVENT } from "../../data/graduation";
import { MiniPaperPlaneSvg } from "./illustrations/PaperPlaneHeroSvg";

interface Props {
  fullName: string;
  showTicketDownload?: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "khach-moi";
}

export const SouvenirTicketCard: React.FC<Props> = ({
  fullName,
  showTicketDownload = true,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [savedPreviewUrl, setSavedPreviewUrl] = useState<string | null>(null);

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }

      const width = 900;
      const height = 1120;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Cream Poster Background
      ctx.fillStyle = "#EFE6D5";
      ctx.fillRect(0, 0, width, height);

      // Decorative Navy Header Banner
      ctx.fillStyle = "#14274E";
      ctx.fillRect(0, 0, width, 165);
      ctx.fillStyle = "#FAF4E8";
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillText("FLIGHT GRAD-27 · HUTECH", 70, 72);
      ctx.font = '900 44px "Be Vietnam Pro", sans-serif';
      ctx.fillText("VÉ KHỞI HÀNH TỐT NGHIỆP", 70, 126);

      // 2. Main Cream Ticket Card with Navy Shadow
      ctx.fillStyle = "#14274E";
      drawRoundedRect(ctx, 72, 222, 770, 760, 28);
      ctx.fill();

      ctx.fillStyle = "#FAF4E8";
      drawRoundedRect(ctx, 60, 210, 770, 760, 28);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#14274E";
      ctx.stroke();

      // Top Route Row
      ctx.fillStyle = "#D93226";
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillText("BOARDING PASS · CLASS OF 2022–2026", 105, 275);

      ctx.fillStyle = "#14274E";
      ctx.font = '900 68px "Be Vietnam Pro", sans-serif';
      ctx.fillText("UNI", 105, 365);
      ctx.fillStyle = "#D93226";
      ctx.fillText("→", 252, 365);
      ctx.fillStyle = "#14274E";
      ctx.fillText("WORLD", 332, 365);

      // Flat Navy Disc + Red Paper Plane Illustration on top-right
      ctx.save();
      ctx.beginPath();
      ctx.arc(705, 325, 62, 0, Math.PI * 2);
      ctx.fillStyle = "#14274E";
      ctx.fill();

      // Paper plane polygons
      ctx.beginPath();
      ctx.moveTo(628, 338);
      ctx.lineTo(772, 274);
      ctx.lineTo(682, 344);
      ctx.closePath();
      ctx.fillStyle = "#D93226";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(682, 344);
      ctx.lineTo(772, 274);
      ctx.lineTo(702, 362);
      ctx.closePath();
      ctx.fillStyle = "#A82018";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(682, 344);
      ctx.lineTo(702, 362);
      ctx.lineTo(676, 364);
      ctx.closePath();
      ctx.fillStyle = "#FAF4E8";
      ctx.fill();
      ctx.restore();

      // Divider
      ctx.strokeStyle = "rgba(20, 39, 78, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(105, 412);
      ctx.lineTo(785, 412);
      ctx.stroke();

      // Passenger Name + Seat
      ctx.fillStyle = "rgba(20, 39, 78, 0.6)";
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText("HÀNH KHÁCH (PASSENGER)", 105, 462);
      ctx.fillText("GHẾ (SEAT)", 620, 462);

      ctx.fillStyle = "#14274E";
      ctx.font = '800 38px "Be Vietnam Pro", sans-serif';
      const displayName = fullName.trim().slice(0, 26);
      ctx.fillText(displayName, 105, 514);

      ctx.fillStyle = "#D93226";
      ctx.font = '800 36px "IBM Plex Mono", monospace';
      ctx.fillText("VIP · 01A", 615, 514);

      // Date & Gate Boxes
      ctx.fillStyle = "#EFE6D5";
      drawRoundedRect(ctx, 105, 558, 320, 128, 18);
      ctx.fill();
      drawRoundedRect(ctx, 445, 558, 340, 128, 18);
      ctx.fill();

      ctx.fillStyle = "rgba(20, 39, 78, 0.6)";
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText("THỜI GIAN", 130, 598);
      ctx.fillText("ĐỊA ĐIỂM", 470, 598);

      ctx.fillStyle = "#14274E";
      ctx.font = '800 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText("07:30 · 15/01/2027", 130, 638);
      ctx.font = '500 20px "Be Vietnam Pro", sans-serif';
      ctx.fillText("Thứ Sáu", 130, 668);

      ctx.fillStyle = "#D93226";
      ctx.font = '800 26px "Be Vietnam Pro", sans-serif';
      ctx.fillText("Hội trường E3.05-01", 470, 638);
      ctx.fillStyle = "#14274E";
      ctx.font = '500 19px "Be Vietnam Pro", sans-serif';
      ctx.fillText("HUTECH Thu Duc Campus", 470, 668);

      // Perforated tear line
      ctx.save();
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = "rgba(20, 39, 78, 0.28)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(90, 742);
      ctx.lineTo(800, 742);
      ctx.stroke();
      ctx.restore();

      // CONFIRMED Stamp
      ctx.save();
      ctx.translate(255, 835);
      ctx.rotate(-0.11);
      ctx.strokeStyle = "#D93226";
      ctx.lineWidth = 5;
      drawRoundedRect(ctx, -145, -42, 290, 84, 12);
      ctx.stroke();
      ctx.fillStyle = "#D93226";
      ctx.font = '800 24px "IBM Plex Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillText("CONFIRMED · GO", 0, -4);
      ctx.font = '700 19px "IBM Plex Mono", monospace';
      ctx.fillText("15 / 01 / 2027", 0, 26);
      ctx.restore();

      // Flat Barcode on bottom-right
      const bars = [4, 2, 6, 3, 2, 7, 3, 2, 5, 3, 6, 2, 3, 7, 2, 4, 3, 2, 6, 3, 4];
      let bx = 460;
      ctx.fillStyle = "#14274E";
      for (const b of bars) {
        const bw = b * 2.5;
        ctx.fillRect(bx, 795, bw, 66);
        bx += bw + 5;
      }
      ctx.font = '600 16px "IBM Plex Mono", monospace';
      ctx.fillStyle = "rgba(20, 39, 78, 0.65)";
      ctx.fillText("HOST: HUỲNH MINH TRÍ · HUTECH", 460, 888);

      // Footer note
      ctx.fillStyle = "#14274E";
      ctx.textAlign = "center";
      ctx.font = '600 22px "Be Vietnam Pro", sans-serif';
      ctx.fillText(
        "Hẹn gặp bạn tại Hội trường E3.05-01 · Lưu thẻ vé để check-in kỷ niệm!",
        width / 2,
        1055
      );

      const filename = `ve-tot-nghiep-${slugifyName(fullName)}.png`;
      const dataUrl = canvas.toDataURL("image/png");
      setSavedPreviewUrl(dataUrl);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );

      // On iOS/Android mobile browsers that support Web Share with files, allow 1-tap Share / Save to Photos
      if (
        blob &&
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function"
      ) {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: "Vé Khởi Hành Tốt Nghiệp — Huỳnh Minh Trí",
            });
            return;
          } catch {
            // User cancelled share sheet -> fallback to direct download below
          }
        }
      }

      const url = blob ? URL.createObjectURL(blob) : dataUrl;
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (blob) {
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5 pt-2">
      {showTicketDownload && (
        <div className="max-w-md mx-auto space-y-3">
          {/* Mini Souvenir Ticket Preview */}
          <div className="bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-4 sm:p-5 text-left shadow-[4px_4px_0px_#14274E] relative overflow-hidden">
            <div className="flex items-center justify-between text-[11px] font-mono-ticket text-[#D93226] font-bold uppercase">
              <span>FLIGHT {GRADUATION_EVENT.flightNo}</span>
              <span>SEAT VIP · 01A</span>
            </div>

            <div className="flex items-center justify-between gap-3 my-3">
              <div>
                <div className="text-[10px] font-mono-ticket uppercase text-[#14274E]/60">
                  Hành khách
                </div>
                <div className="text-lg font-black text-[#14274E] leading-tight">
                  {fullName}
                </div>
              </div>
              <MiniPaperPlaneSvg className="w-10 h-10 shrink-0" />
            </div>

            <div className="border-t border-dashed border-[#14274E]/25 pt-3 flex items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-[#14274E]">
                  {GRADUATION_EVENT.timeDisplay} · {GRADUATION_EVENT.shortDate}
                </div>
                <div className="text-[11px] text-[#14274E]/75">
                  {GRADUATION_EVENT.venueRoom} (Thu Duc Campus)
                </div>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded border-2 border-[#D93226] text-[#D93226] font-mono-ticket text-[10px] font-extrabold -rotate-3">
                CONFIRMED
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={downloading}
            className="w-full min-h-[46px] py-3 px-4 rounded-xl bg-[#14274E] hover:bg-[#1E3A6E] active:scale-[0.99] text-[#FAF4E8] font-bold text-sm transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <span className="inline-flex items-center gap-2">
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>{downloading ? "Đang xuất ảnh vé..." : "Tải / Lưu thẻ vé kỷ niệm (PNG)"}</span>
            </span>
          </button>

          {savedPreviewUrl && (
            <div className="bg-[#EFE6D5] rounded-xl p-2.5 space-y-1.5 text-center">
              <p className="text-[11px] font-semibold text-[#14274E]/75">
                Nếu đang mở trong Zalo/Messenger: nhấn giữ vào ảnh bên dưới để chọn <strong>Lưu ảnh</strong> nhé!
              </p>
              <img
                src={savedPreviewUrl}
                alt="Thẻ vé kỷ niệm tốt nghiệp"
                className="w-full max-w-[260px] mx-auto rounded-lg border border-[#14274E]/20"
              />
            </div>
          )}
        </div>
      )}

      {/* Quick Contact: "Tới cổng alo Trí" */}
      <div className="max-w-md mx-auto bg-[#EFE6D5] rounded-2xl p-4 space-y-2.5">
        <div className="font-mono-ticket text-[11px] font-bold uppercase tracking-wider text-[#14274E]/75 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#D93226] shrink-0" aria-hidden="true" />
          <span>Tới cổng HUTECH Khu E bị lạc? Alo Trí ngay:</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <a
            href={GRADUATION_EVENT.telHref}
            className="py-2.5 px-3 rounded-xl bg-[#FAF4E8] border border-[#14274E]/20 hover:border-[#D93226] text-[#14274E] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#D93226]" aria-hidden="true" />
            <span>Gọi {GRADUATION_EVENT.phoneDisplay}</span>
          </a>
          <a
            href={GRADUATION_EVENT.zaloHref}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl bg-[#D93226] hover:bg-[#c2291e] text-[#FAF4E8] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nhắn Zalo cho Trí</span>
            <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
};
