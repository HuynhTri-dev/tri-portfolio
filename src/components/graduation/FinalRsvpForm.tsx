/**
 * @name FinalRsvpForm.tsx
 * @description Final confirmation form at the bottom of the invitation.
 *              Promotes the guest's D1 record from 'draft' -> 'go' | 'maybe' | 'declined'.
 */

import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Plane, RotateCcw, UserPlus } from "lucide-react";
import { SouvenirTicketCard } from "./SouvenirTicketCard";

const LazyPaperPlaneUnfoldCanvas = lazy(() => import("./three/PaperPlaneUnfoldCanvas"));

export type FinalRsvpStatus = "go" | "maybe" | "declined";

interface Props {
  guestId: string | null;
  fullName: string;
  invitedName?: string | null;
  initialConfirmedStatus?: FinalRsvpStatus | null;
  onFullNameChange: (name: string) => void;
  onConfirmed: (guest: {
    id: string;
    full_name: string;
    status: FinalRsvpStatus;
  }) => void;
  onRegisterAnother?: () => void;
}

const STATUS_OPTIONS: { value: FinalRsvpStatus; label: string; sub: string }[] = [
  { value: "go", label: "Chắc chắn đi!", sub: "Hẹn gặp Trí ở Hội trường E3.05-01" },
  { value: "maybe", label: "Chưa chắc lắm", sub: "Mình đang cố sắp xếp lịch" },
  { value: "declined", label: "Tiếc quá, bận mất rồi", sub: "Gửi lời chúc từ xa nhé!" },
];

export const FinalRsvpForm: React.FC<Props> = ({
  guestId,
  fullName,
  invitedName,
  initialConfirmedStatus = null,
  onFullNameChange,
  onConfirmed,
  onRegisterAnother,
}) => {
  const [status, setStatus] = useState<FinalRsvpStatus>(initialConfirmedStatus || "go");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedStatus, setSubmittedStatus] = useState<FinalRsvpStatus | null>(
    initialConfirmedStatus
  );
  const inFlightRef = useRef(false);
  const sectionRef = useRef<HTMLElement>(null);

  // 3D Paper Airplane -> Flat "FINAL CHECK-IN" Paper Sheet unfold state
  const [unfoldPhase, setUnfoldPhase] = useState<"idle" | "unfolding" | "done">(
    initialConfirmedStatus ? "done" : "idle"
  );
  const [formRevealed, setFormRevealed] = useState<boolean>(
    Boolean(initialConfirmedStatus)
  );
  const [playKey, setPlayKey] = useState<number>(0);

  useEffect(() => {
    if (initialConfirmedStatus) {
      setSubmittedStatus(initialConfirmedStatus);
      setStatus(initialConfirmedStatus);
      setUnfoldPhase("done");
      setFormRevealed(true);
    }
  }, [initialConfirmedStatus]);

  // Trigger the 3D airplane landing & unfolding automatically when scrolling to the end (#rsvp-section)
  useEffect(() => {
    if (unfoldPhase !== "idle") return;
    const el = sectionRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setUnfoldPhase("unfolding");
          setPlayKey((k) => k + 1);
          io.disconnect();
        }
      },
      { threshold: 0.22 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [unfoldPhase]);

  const handleRevealForm = useCallback(() => {
    setFormRevealed(true);
  }, []);

  const handleUnfoldComplete = useCallback(() => {
    setUnfoldPhase("done");
    setFormRevealed(true);
  }, []);

  const handleReplayUnfold = () => {
    setFormRevealed(false);
    setUnfoldPhase("unfolding");
    setPlayKey((k) => k + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError("Vui lòng nhập họ tên đầy đủ của bạn.");
      return;
    }

    setError(null);
    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const res = await fetch("/api/graduation/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: guestId || undefined,
          fullName: trimmedName,
          invitedName: invitedName || undefined,
          status,
          message: message.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Không thể gửi xác nhận.");
      }
      setSubmittedStatus(data.guest.status);
      onConfirmed(data.guest);
    } catch (err: any) {
      setError(err?.message || "Có lỗi khi gửi xác nhận, bạn thử lại nhé!");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="rsvp-section"
      className="py-14 sm:py-20 px-4 sm:px-6 overflow-x-clip"
    >
      <div className="max-w-3xl mx-auto relative">
        {/* 3D Three.js Origami Unfold Stage: red paper airplane swoops in and unfolds into the check-in sheet */}
        {unfoldPhase === "unfolding" && (
          <div className="absolute -inset-x-6 -inset-y-8 sm:-inset-x-10 sm:-inset-y-10 z-20 pointer-events-none">
            <Suspense fallback={null}>
              <LazyPaperPlaneUnfoldCanvas
                playKey={playKey}
                onRevealForm={handleRevealForm}
                onComplete={handleUnfoldComplete}
                className="w-full h-full"
              />
            </Suspense>
          </div>
        )}

        <motion.div
          initial={false}
          animate={
            formRevealed
              ? { opacity: 1, scale: 1, rotateX: 0 }
              : { opacity: 0, scale: 0.94, rotateX: 6 }
          }
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformPerspective: 1100 }}
          className={`bg-[#FAF4E8] border-2 border-[#14274E] rounded-3xl p-6 sm:p-10 shadow-[6px_6px_0px_#D93226] ${
            formRevealed ? "pointer-events-auto" : "pointer-events-none"
          }`}
        >
          {submittedStatus ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-5 py-4"
            >
              <div className="inline-flex items-center gap-1.5 border-2 border-[#D93226] text-[#D93226] px-4 py-1.5 rounded-lg font-mono-ticket text-xs font-extrabold tracking-widest uppercase -rotate-2">
                <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />
                <span>
                  {submittedStatus === "go"
                    ? "CONFIRMED · STATUS: GO"
                    : submittedStatus === "maybe"
                    ? "RECORDED · STATUS: MAYBE"
                    : "WISHES RECEIVED"}
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-[#14274E]">
                {submittedStatus === "go"
                  ? `Hẹn gặp ${fullName} tại Hội trường E3.05-01 nhé!`
                  : submittedStatus === "maybe"
                  ? `Cảm ơn ${fullName}! Mong bạn sắp xếp qua chụp ảnh cùng mình nhé.`
                  : `Cảm ơn lời chúc của ${fullName}! Hẹn kèo cà phê sau lễ nhé.`}
              </h3>
              <p className="text-sm text-[#14274E]/75 max-w-md mx-auto">
                Thông tin xác nhận của bạn đã được lưu vào danh sách chuyến bay <strong>GRAD-27</strong>.
              </p>

              <SouvenirTicketCard
                fullName={fullName}
                showTicketDownload={submittedStatus === "go"}
              />

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setSubmittedStatus(null)}
                  className="px-4 py-2 rounded-xl bg-[#EFE6D5] hover:bg-[#e5d8c0] text-[#14274E] text-xs font-bold transition-colors cursor-pointer"
                >
                  Chỉnh sửa lại xác nhận của mình
                </button>
                {onRegisterAnother && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage("");
                      setStatus("go");
                      setSubmittedStatus(null);
                      onRegisterAnother();
                    }}
                    className="px-4 py-2 rounded-xl border border-[#14274E]/25 hover:border-[#14274E] text-[#14274E] text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Đăng ký thêm cho người khác</span>
                  </button>
                )}
              </div>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-1.5 border-b border-[#14274E]/15 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-ticket text-xs font-bold uppercase tracking-widest text-[#D93226]">
                    ● FINAL CHECK-IN · XÁC NHẬN THAM DỰ
                  </span>
                  <button
                    type="button"
                    onClick={handleReplayUnfold}
                    title="Xem lại hiệu ứng máy bay giấy mở ra tờ giấy xác nhận"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFE6D5] hover:bg-[#e5d8c0] text-[#14274E]/80 hover:text-[#14274E] font-mono-ticket text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Mở lại máy bay</span>
                  </button>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#14274E]">
                  Bạn sẽ đến chung vui cùng mình chứ?
                </h2>
                <p className="text-xs sm:text-sm text-[#14274E]/75">
                  Xác nhận ở đây để mình chuẩn bị đón bạn thật chu đáo (chuyển trạng thái vé từ <strong>Draft → Go</strong>).
                </p>
              </div>

              {/* Full Name */}
              <div>
                <label
                  htmlFor="rsvp-fullname"
                  className="block font-mono-ticket text-xs font-bold uppercase tracking-wider text-[#14274E]/75 mb-1.5"
                >
                  Họ và tên đầy đủ
                </label>
                <input
                  id="rsvp-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    onFullNameChange(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Nhập họ tên đầy đủ của bạn"
                  maxLength={100}
                  required
                  className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-[#EFE6D5] border-2 border-transparent focus:border-[#14274E] focus:bg-[#FAF4E8] text-[#14274E] font-semibold text-base sm:text-sm outline-none transition-colors"
                />
              </div>

              {/* Attendance Status */}
              <div className="space-y-2">
                <span className="block font-mono-ticket text-xs font-bold uppercase tracking-wider text-[#14274E]/75">
                  Trạng thái tham dự
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {STATUS_OPTIONS.map((opt) => {
                    const active = status === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStatus(opt.value)}
                        className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                          active
                            ? "bg-[#14274E] text-[#FAF4E8] border-[#14274E]"
                            : "bg-[#FAF4E8] text-[#14274E] border-[#14274E]/20 hover:border-[#14274E]"
                        }`}
                      >
                        <div className="font-bold text-sm">{opt.label}</div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            active ? "text-[#FAF4E8]/75" : "text-[#14274E]/65"
                          }`}
                        >
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message / Wish */}
              <div>
                <label
                  htmlFor="rsvp-message"
                  className="block font-mono-ticket text-xs font-bold uppercase tracking-wider text-[#14274E]/75 mb-1.5"
                >
                  Lời chúc / Nhắn nhủ ngắn (tùy chọn)
                </label>
                <textarea
                  id="rsvp-message"
                  rows={3}
                  maxLength={500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Gửi vài dòng chúc mừng hoặc dặn dò mình hôm đó nhé..."
                  className="w-full px-4 py-3 rounded-xl bg-[#EFE6D5] border-2 border-transparent focus:border-[#14274E] focus:bg-[#FAF4E8] text-[#14274E] text-base sm:text-sm outline-none transition-colors resize-none"
                />
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#D93226]">{error}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] py-3.5 px-6 rounded-xl bg-[#D93226] hover:bg-[#c2291e] active:scale-[0.99] disabled:opacity-65 text-[#FAF4E8] font-extrabold text-sm sm:text-base tracking-wide transition-all cursor-pointer shadow-[4px_4px_0px_#14274E] inline-flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <span>Đang đóng mộc xác nhận...</span>
                ) : (
                  <>
                    <span>Xác nhận tham dự (Check-in)</span>
                    <Plane className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </section>
  );
};
