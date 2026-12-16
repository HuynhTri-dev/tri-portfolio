/**
 * @name BoardingPassHero.tsx
 * @description Interactive Graduation Boarding Pass with personalized ?to= passenger input,
 *              D1 draft persistence, tactile perforated stub tear animation, and paper airplane launch.
 */

import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ArrowDown, Check, Plane, Scissors } from "lucide-react";
import {
  GRADUATION_EVENT,
  HERO_FLOATING_PHOTOS,
  HOST_AVATAR,
  type GraduationPhoto,
} from "../../data/graduation";
import { PaperPlaneHeroSvg } from "./illustrations/PaperPlaneHeroSvg";
import { PolaroidFrame } from "./PolaroidFrame";

const LazyPaperPlane3DCanvas = lazy(() => import("./three/PaperPlane3DCanvas"));

interface Props {
  fullName: string;
  onFullNameChange: (name: string) => void;
  invitedName?: string | null;
  guestId: string | null;
  isTorn: boolean;
  onDraftSaved: (guest: { id: string; full_name: string }) => void;
  onLaunchFlight: () => void;
  onSelectPhoto: (photo: GraduationPhoto) => void;
}

export const BoardingPassHero: React.FC<Props> = ({
  fullName,
  onFullNameChange,
  invitedName,
  guestId,
  isTorn,
  onDraftSaved,
  onLaunchFlight,
  onSelectPhoto,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [heroInView, setHeroInView] = useState(true);
  const heroSectionRef = useRef<HTMLElement>(null);
  const inFlightRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  // Release Hero WebGL context when scrolled well past the hero (saves GPU contexts on iOS Safari / Zalo)
  useEffect(() => {
    const el = heroSectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setHeroInView(entries[0]?.isIntersecting ?? true),
      { rootMargin: "220px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError("Nhập họ tên đầy đủ của bạn để xé vé nhé!");
      return;
    }

    setError(null);
    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const res = await fetch("/api/graduation/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: guestId || undefined,
          fullName: trimmed,
          invitedName: invitedName || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể lưu thông tin vé.");
      }
      onDraftSaved(data.guest);
      onLaunchFlight();
    } catch (err: any) {
      setError(err?.message || "Có lỗi nhỏ khi lưu vé, bạn thử bấm lại nhé!");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section
      ref={heroSectionRef}
      className="relative min-h-screen min-h-[100dvh] flex flex-col justify-center px-3.5 sm:px-6 py-5 sm:py-12 overflow-x-clip"
    >
      {/* Floating Memory Polaroid Frames around the Boarding Pass (xl+ screens) */}
      <div className="hidden xl:block absolute top-10 left-6 2xl:left-14 z-10">
        <PolaroidFrame
          photo={HERO_FLOATING_PHOTOS[0]}
          onSelect={onSelectPhoto}
          size="sm"
          floatDelay="0s"
        />
      </div>
      <div className="hidden xl:block absolute bottom-12 left-8 2xl:left-16 z-10">
        <PolaroidFrame
          photo={HERO_FLOATING_PHOTOS[1]}
          onSelect={onSelectPhoto}
          size="sm"
          floatDelay="1.1s"
        />
      </div>
      <div className="hidden xl:block absolute top-14 right-6 2xl:right-14 z-10">
        <PolaroidFrame
          photo={HERO_FLOATING_PHOTOS[2]}
          onSelect={onSelectPhoto}
          size="sm"
          floatDelay="0.6s"
        />
      </div>

      <div className="max-w-5xl w-full mx-auto space-y-6 relative z-20">
        {/* Top subtle editorial header */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono-ticket uppercase tracking-widest text-[#14274E]/70">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#D93226]" />
            <span>THƯ MỜI LỄ TỐT NGHIỆP · {GRADUATION_EVENT.hostName}</span>
          </div>
          <span>FLIGHT {GRADUATION_EVENT.flightNo} · HUTECH</span>
        </div>

        {/* Boarding Pass Container (Split into Main Ticket + Tearable Stub) */}
        <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* LEFT: Main Boarding Pass Body (overflow-visible + z-20 on launch so the 3D paper airplane soars right out above the ticket border) */}
          <motion.div
            animate={isTorn ? (isDesktop ? { x: -4, rotate: -0.4 } : { y: -3 }) : { x: 0, y: 0, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 20 }}
            className={`lg:col-span-8 ${
              isTorn ? "z-20" : "z-10"
            } bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl lg:rounded-r-none p-4 sm:p-8 flex flex-col justify-between gap-5 sm:gap-6 shadow-[4px_4px_0px_#14274E] sm:shadow-[6px_6px_0px_#14274E] relative overflow-visible`}
          >
            {/* Top Route Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#14274E]/15">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded bg-[#14274E] text-[#FAF4E8] text-xs font-mono-ticket font-bold tracking-wider">
                  BOARDING PASS
                </span>
                <span className="text-xs font-semibold text-[#D93226] uppercase tracking-wider">
                  Chuyến bay rời giảng đường
                </span>
              </div>
              <span className="font-mono-ticket text-xs font-semibold text-[#14274E]/70">
                CLASS OF 2022–2026
              </span>
            </div>

            {/* Center: UNI -> WORLD + Captain Portrait + Paper Plane Flat Illustration */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-7 space-y-3">
                {/* Captain Portrait Badge + Route */}
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectPhoto(HOST_AVATAR)}
                    title="Bấm xem ảnh cơ trưởng Huỳnh Minh Trí"
                    className="group relative shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#EFE6D5] border-2 border-[#14274E] p-1 shadow-[3px_3px_0px_#D93226] hover:scale-105 transition-transform cursor-pointer"
                  >
                    <img
                      src={HOST_AVATAR.src}
                      alt={HOST_AVATAR.caption}
                      className="w-full h-full object-cover rounded-xl"
                    />
                    <span className="absolute -bottom-2 -right-2 px-1.5 py-0.5 rounded bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-[9px] font-bold tracking-wider">
                      CAPTAIN
                    </span>
                  </button>
                  <div>
                    <div className="font-mono-ticket text-xs uppercase tracking-widest text-[#14274E]/60">
                      Hành trình cất cánh
                    </div>
                    <div className="flex items-center gap-2.5 text-3xl sm:text-5xl font-black tracking-tight leading-none text-[#14274E] mt-1">
                      <span>{GRADUATION_EVENT.routeFrom}</span>
                      <span className="text-[#D93226] text-2xl sm:text-4xl">→</span>
                      <span>{GRADUATION_EVENT.routeTo}</span>
                    </div>
                  </div>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-[#14274E]/85">
                  {invitedName ? (
                    <>
                      Chào <strong className="text-[#D93226]">{invitedName}</strong>! Nhập họ tên đầy đủ bên phải để <strong>xé vé và mở khóa chuyến bay</strong> nhìn lại 4 năm đại học cùng mình nhé.
                    </>
                  ) : (
                    <>
                      Mình sắp chính thức khép lại 4 năm giảng đường — nhập tên bạn bên phải để <strong>xé vé và cất cánh</strong> vào hành trình 2022–2026 cùng mình nhé!
                    </>
                  )}
                </p>
              </div>

              <div className="sm:col-span-5 max-w-[210px] sm:max-w-none mx-auto w-full relative aspect-[280/200]">
                <PaperPlaneHeroSvg launched={isTorn} hidePlane={heroInView} />
                {heroInView && (
                  <div className="absolute -inset-10 sm:-inset-14 lg:-inset-20 z-30 pointer-events-none">
                    <Suspense
                      fallback={
                        <div className="w-full h-full p-10 sm:p-14 lg:p-20">
                          <PaperPlaneHeroSvg launched={isTorn} />
                        </div>
                      }
                    >
                      <LazyPaperPlane3DCanvas
                        mode="interactive"
                        launched={isTorn}
                        compactLaunch={!isDesktop}
                        windVariant="hero"
                        heroScaleFactor={0.68}
                        hitAreaClassName="absolute inset-10 sm:inset-14 lg:inset-20"
                        className="w-full h-full"
                        fallback={
                          <div className="w-full h-full p-10 sm:p-14 lg:p-20">
                            <PaperPlaneHeroSvg launched={isTorn} />
                          </div>
                        }
                      />
                    </Suspense>
                  </div>
                )}
              </div>
            </div>

            {/* Event Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#14274E]/15">
              <div className="bg-[#EFE6D5] rounded-xl px-3.5 py-2.5">
                <span className="block font-mono-ticket text-[11px] uppercase tracking-wider text-[#14274E]/60">
                  Thời gian
                </span>
                <strong className="block text-sm font-bold text-[#14274E] mt-0.5">
                  {GRADUATION_EVENT.timeDisplay} · {GRADUATION_EVENT.shortDate}
                </strong>
                <span className="block text-xs text-[#14274E]/75">Thứ Sáu</span>
              </div>
              <div className="bg-[#EFE6D5] rounded-xl px-3.5 py-2.5 sm:col-span-2">
                <span className="block font-mono-ticket text-[11px] uppercase tracking-wider text-[#14274E]/60">
                  Cổng khởi hành (Địa điểm)
                </span>
                <strong className="block text-sm font-bold text-[#D93226] mt-0.5">
                  {GRADUATION_EVENT.venueRoom}
                </strong>
                <span className="block text-xs text-[#14274E]/80">
                  {GRADUATION_EVENT.campusName}
                </span>
              </div>
            </div>

            {/* Stamped "BOARDED" overlay once torn */}
            {isTorn && (
              <motion.div
                initial={{ scale: 2.2, opacity: 0, rotate: -20 }}
                animate={{ scale: 1, opacity: 0.94, rotate: -10 }}
                transition={{ type: "spring", stiffness: 280, damping: 18 }}
                className="pointer-events-none absolute top-3 right-3 sm:top-5 sm:right-5 border-2 border-[#D93226] text-[#D93226] px-2 sm:px-3 py-0.5 sm:py-1 rounded-md font-mono-ticket text-[10px] sm:text-xs font-extrabold tracking-widest uppercase bg-[#FAF4E8]/95 inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>TORN · FLIGHT UNLOCKED</span>
              </motion.div>
            )}
          </motion.div>

          {/* Mobile horizontal perforation + scissors cue (< lg) */}
          <div className="flex lg:hidden items-center justify-center gap-2 my-1 px-4" aria-hidden="true">
            <span className="flex-1 border-t-2 border-dashed border-[#14274E]/35" />
            <span className="w-6 h-6 rounded-full bg-[#D93226] text-[#FAF4E8] flex items-center justify-center shadow-xs">
              <Scissors className="w-3.5 h-3.5" />
            </span>
            <span className="flex-1 border-t-2 border-dashed border-[#14274E]/35" />
          </div>

          {/* RIGHT / BOTTOM: Tearable Navy Ticket Stub */}
          <motion.div
            animate={
              isTorn
                ? isDesktop
                  ? { x: 20, y: 12, rotate: 4.5 }
                  : { x: 0, y: 10, rotate: 1.2 }
                : { x: 0, y: 0, rotate: 0 }
            }
            transition={{ type: "spring", stiffness: 170, damping: 16 }}
            className="lg:col-span-4 z-10 mt-1 lg:mt-0 bg-[#14274E] text-[#FAF4E8] border-2 border-[#14274E] rounded-2xl lg:rounded-l-none lg:border-l-2 lg:border-l-dashed lg:border-l-[#FAF4E8]/55 p-4 sm:p-7 flex flex-col justify-between gap-5 shadow-[4px_4px_0px_#D93226] sm:shadow-[6px_6px_0px_#D93226] relative"
          >
            {/* Ticket punch-hole notches & scissor tear cue on desktop */}
            <span
              aria-hidden="true"
              className="hidden lg:block absolute -top-3.5 -left-3.5 w-6 h-6 rounded-full bg-[#FAF4E8] border-b-2 border-[#14274E]"
            />
            <span
              aria-hidden="true"
              className="hidden lg:flex absolute top-1/2 -left-3.5 -translate-y-1/2 w-6 h-6 rounded-full bg-[#D93226] text-[#FAF4E8] items-center justify-center shadow-sm"
            >
              <Scissors className="w-3.5 h-3.5" />
            </span>
            <span
              aria-hidden="true"
              className="hidden lg:block absolute -bottom-3.5 -left-3.5 w-6 h-6 rounded-full bg-[#FAF4E8] border-t-2 border-[#14274E]"
            />

            <div className="space-y-4">
              <div className="flex items-center justify-between font-mono-ticket text-xs text-[#FAF4E8]/70">
                <span>PASSENGER STUB</span>
                <span className="px-2 py-0.5 rounded bg-[#D93226] text-[#FAF4E8] font-bold">
                  VIP · 01A
                </span>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="passenger-name"
                    className="block font-mono-ticket text-[11px] uppercase tracking-wider text-[#FAF4E8]/75 mb-1.5"
                  >
                    Họ và tên đầy đủ hành khách
                  </label>
                  <input
                    id="passenger-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      onFullNameChange(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Ví dụ: Nguyễn Văn Minh"
                    maxLength={100}
                    required
                    className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#FAF4E8] text-[#14274E] placeholder:text-[#14274E]/40 font-semibold text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#D93226]"
                  />
                  {error && (
                    <p className="mt-1.5 text-xs text-[#FFB4AE] font-medium">{error}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#D93226] hover:bg-[#c2291e] active:scale-[0.98] disabled:opacity-65 text-[#FAF4E8] font-bold text-sm tracking-wide transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
                >
                  {submitting ? (
                    <span>Đang xé vé & cất cánh...</span>
                  ) : isTorn ? (
                    <>
                      <span>Bay xuống hành trình</span>
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      <span>Xé vé &amp; Cất cánh cùng mình</span>
                      <Plane className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              <p className="text-[11px] leading-relaxed text-[#FAF4E8]/70">
                * Xé vé để mở khóa hành trình 2022–2026 và lưu tên ở trạng thái <strong className="text-[#FAF4E8]">Draft</strong>. Cuối trang sẽ có bảng xác nhận chính thức xem bạn có tham dự được không nhé!
              </p>
            </div>

            {/* Minimal Flat Barcode */}
            <div className="pt-2 space-y-1.5">
              <div className="h-8 w-full flex items-stretch gap-[3px] opacity-85" aria-hidden="true">
                {[3, 1, 4, 2, 1, 5, 2, 1, 3, 2, 4, 1, 2, 5, 1, 3, 2, 1, 4, 2, 3, 1, 2].map(
                  (w, idx) => (
                    <span
                      key={idx}
                      className="bg-[#FAF4E8] rounded-[1px]"
                      style={{ flexGrow: w }}
                    />
                  )
                )}
              </div>
              <div className="flex justify-between font-mono-ticket text-[10px] tracking-widest text-[#FAF4E8]/60">
                <span>HUTECH-E30501</span>
                <span>15JAN2027</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Locked cue when untorn */}
        {!isTorn && (
          <div className="flex items-center justify-center gap-1.5 text-xs font-mono-ticket uppercase tracking-widest text-[#14274E]/50">
            <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Nhập tên và bấm xé vé để bắt đầu chuyến bay 2022 → 2026</span>
          </div>
        )}
      </div>
    </section>
  );
};
