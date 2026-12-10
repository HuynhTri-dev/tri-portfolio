/**
 * @name EventLogisticsSection.tsx
 * @description Left: Flat editorial January 2027 calendar circling Friday 15th + Google Calendar/.ics actions.
 *              Right: Embedded Google Maps & directions for HUTECH Thu Duc Campus (Khu E, E3.05-01).
 */

import React, { useEffect, useState } from "react";
import { CalendarPlus, Download, ExternalLink, MapPin, Plane } from "lucide-react";
import { GRADUATION_EVENT, buildGraduationIcsContent } from "../../data/graduation";

function getCountdownParts(targetIso: string) {
  const diffMs = new Date(targetIso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { finished: true, days: 0, hours: 0, minutes: 0 };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  return { finished: false, days, hours, minutes };
}

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

// January 2027 starts on Friday (index 4 in Monday-first grid)
const JAN_2027_CELLS: (number | null)[] = [
  null, null, null, null, 1, 2, 3,
  4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17,
  18, 19, 20, 21, 22, 23, 24,
  25, 26, 27, 28, 29, 30, 31,
];

export const EventLogisticsSection: React.FC = () => {
  const [countdown, setCountdown] = useState(() =>
    getCountdownParts(GRADUATION_EVENT.eventIso)
  );

  useEffect(() => {
    const update = () => setCountdown(getCountdownParts(GRADUATION_EVENT.eventIso));
    update();
    const timer = window.setInterval(update, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const handleDownloadIcs = () => {
    const ics = buildGraduationIcsContent();
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "le-tot-nghiep-huynh-minh-tri-2027.ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section id="event-details" className="py-12 sm:py-16 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Heading */}
        <div className="text-center max-w-xl mx-auto space-y-2">
          <div className="inline-block px-3 py-1 rounded-full bg-[#EFE6D5] text-[#D93226] font-mono-ticket text-xs font-bold uppercase tracking-widest">
            ● ĐIỂM HẠ CÁNH · LANDING GATE
          </div>
          <h2 className="text-3xl sm:text-4xl font-black text-[#14274E] tracking-tight">
            Thời gian & Địa điểm buổi lễ
          </h2>
        </div>

        {/* 2-Column Split: Left Calendar, Right HUTECH Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT: January 2027 Calendar Card */}
          <div className="lg:col-span-5 bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#14274E] flex flex-col justify-between gap-5">
            <div className="space-y-4">
              {/* Calendar Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#14274E]/15">
                <div>
                  <span className="font-mono-ticket text-[11px] uppercase tracking-widest text-[#D93226] font-bold">
                    SAVE THE DATE
                  </span>
                  <h3 className="text-xl font-black text-[#14274E]">
                    Tháng 01 · 2027
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-xs font-bold">
                  07:30 AM
                </span>
              </div>

              {/* Airport Countdown Ticker */}
              <div className="rounded-xl bg-[#14274E] text-[#FAF4E8] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono-ticket text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#FAF4E8]/75 uppercase tracking-wider text-[10px]">
                  <Plane className="w-3 h-3" aria-hidden="true" />
                  <span>COUNTDOWN</span>
                </span>
                {countdown.finished ? (
                  <span className="font-bold text-[#D93226]">CHUYẾN BAY ĐÃ KHỞI HÀNH!</span>
                ) : (
                  <span className="font-bold tracking-wide">
                    CÒN{" "}
                    <span className="text-[#D93226] bg-[#FAF4E8] px-1.5 py-0.5 rounded mx-0.5">
                      {String(countdown.days).padStart(2, "0")}
                    </span>{" "}
                    NGÀY ·{" "}
                    <span className="text-[#FAF4E8]">
                      {String(countdown.hours).padStart(2, "0")}G{" "}
                      {String(countdown.minutes).padStart(2, "0")}P
                    </span>
                  </span>
                )}
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 text-center font-mono-ticket text-[11px] font-bold text-[#14274E]/60">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-1">
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Days Grid */}
              <div className="grid grid-cols-7 gap-1 text-center text-sm">
                {JAN_2027_CELLS.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="h-9" />;
                  }
                  const isGraduationDay = day === 15;
                  return (
                    <div
                      key={day}
                      className="h-9 flex items-center justify-center relative"
                    >
                      {isGraduationDay ? (
                        <span
                          title="Ngày Lễ Tốt Nghiệp — 15/01/2027"
                          className="relative z-10 w-9 h-9 rounded-full bg-[#D93226] text-[#FAF4E8] font-black flex items-center justify-center ring-2 ring-[#D93226]/35 ring-offset-2 ring-offset-[#FAF4E8]"
                        >
                          {day}
                        </span>
                      ) : (
                        <span className="font-semibold text-[#14274E]/80">
                          {day}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Date & Room Highlight */}
              <div className="bg-[#EFE6D5] rounded-xl p-3.5 space-y-1">
                <div className="text-xs font-mono-ticket uppercase tracking-wider text-[#D93226] font-bold">
                  {GRADUATION_EVENT.timeDisplay} · {GRADUATION_EVENT.dateDisplay}
                </div>
                <div className="text-sm font-extrabold text-[#14274E]">
                  {GRADUATION_EVENT.venueRoom} (Thu Duc Campus)
                </div>
              </div>
            </div>

            {/* Calendar Export Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={GRADUATION_EVENT.googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#14274E] hover:bg-[#1E3A6E] text-[#FAF4E8] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Google Calendar</span>
              </a>
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="min-h-[44px] py-2.5 px-3 rounded-xl bg-[#EFE6D5] hover:bg-[#e5d8c0] text-[#14274E] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tải file lịch (.ics)</span>
              </button>
            </div>
          </div>

          {/* RIGHT: HUTECH Thu Duc Campus Map Card */}
          <div className="lg:col-span-7 bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-5 sm:p-6 shadow-[5px_5px_0px_#14274E] flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="font-mono-ticket text-[11px] uppercase tracking-widest text-[#D93226] font-bold">
                  VỊ TRÍ HỘI TRƯỜNG
                </span>
                <h3 className="text-xl font-black text-[#14274E]">
                  {GRADUATION_EVENT.campusName}
                </h3>
                <p className="text-xs sm:text-sm text-[#14274E]/80 mt-0.5">
                  {GRADUATION_EVENT.venueRoom} · {GRADUATION_EVENT.fullAddress}
                </p>
              </div>
              <a
                href={GRADUATION_EVENT.mapsDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#D93226] hover:bg-[#c2291e] text-[#FAF4E8] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Mở Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            {/* Map Embed */}
            <div className="w-full flex-1 min-h-[240px] sm:min-h-[300px] rounded-xl overflow-hidden border-2 border-[#14274E]/20 bg-[#EFE6D5]">
              <iframe
                title="Bản đồ HUTECH Thu Duc Campus (Khu E)"
                src={GRADUATION_EVENT.mapsEmbedUrl}
                className="w-full h-full min-h-[240px] sm:min-h-[300px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#14274E]/70">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#D93226] shrink-0" aria-hidden="true" />
                <span>Khu E — Khu Công Nghệ Cao TP. Thủ Đức (đi cổng Xa lộ Hà Nội)</span>
              </span>
              <span className="font-mono-ticket font-semibold text-[#14274E]">
                PHÒNG E3.05-01
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
