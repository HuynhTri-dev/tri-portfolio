/**
 * @name FlightJourneyTimeline.tsx
 * @description Scroll-linked sinuous S-curve paper airplane flight journey from 2022 to 2026.
 *              Features natural 3D depth scaling (swooping in from afar, zooming close, and banking
 *              back into the distance) with altitude-reactive ground shadow and tangent banking.
 */

import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { AlertTriangle, Camera, Plane, Siren } from "lucide-react";
import {
  JOURNEY_MILESTONES,
  MEMORY_GALLERY,
  MILESTONE_PHOTOS,
  THANK_YOU_NOTE,
  type GraduationPhoto,
} from "../../data/graduation";
import { PolaroidFrame } from "./PolaroidFrame";
import { MiniPaperPlaneSvg } from "./illustrations/PaperPlaneHeroSvg";
import type { FlightControlState } from "./three/PaperPlane3DCanvas";
import {
  MilestoneIllustration,
  ThankYouIllustration,
} from "./illustrations/MilestoneIllustrations";

const LazyPaperPlane3DCanvas = lazy(() => import("./three/PaperPlane3DCanvas"));

type Point = { x: number; y: number };
type CubicSegment = { p0: Point; p1: Point; p2: Point; p3: Point };

// Sinuous S-curve flight path in normalized viewBox (0..1000 x 0..2000),
// woven cleanly within the center breathing corridor (x ~ 435..565) so the 3D plane never covers card text
const FLIGHT_SEGMENTS: CubicSegment[] = [
  // Entry from afar -> swoop right (2022)
  { p0: { x: 500, y: 0 }, p1: { x: 585, y: 110 }, p2: { x: 565, y: 260 }, p3: { x: 525, y: 390 } },
  // Sweep left across center (2023)
  { p0: { x: 525, y: 390 }, p1: { x: 480, y: 520 }, p2: { x: 430, y: 610 }, p3: { x: 465, y: 770 } },
  // Sweep right across center (2024)
  { p0: { x: 465, y: 770 }, p1: { x: 505, y: 930 }, p2: { x: 565, y: 990 }, p3: { x: 530, y: 1170 } },
  // Sweep left across center (2025)
  { p0: { x: 530, y: 1170 }, p1: { x: 495, y: 1340 }, p2: { x: 435, y: 1420 }, p3: { x: 470, y: 1600 } },
  // Final loop banking away into the horizon (2026 -> Thank You)
  { p0: { x: 470, y: 1600 }, p1: { x: 515, y: 1765 }, p2: { x: 555, y: 1860 }, p3: { x: 500, y: 1990 } },
];

const FLIGHT_PATH_D = [
  `M ${FLIGHT_SEGMENTS[0].p0.x} ${FLIGHT_SEGMENTS[0].p0.y}`,
  ...FLIGHT_SEGMENTS.map(
    (s) => `C ${s.p1.x} ${s.p1.y}, ${s.p2.x} ${s.p2.y}, ${s.p3.x} ${s.p3.y}`
  ),
].join(" ");

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evaluateFlightPath(progress: number, widthPx: number, heightPx: number) {
  const p = Math.max(0, Math.min(1, progress));
  const total = FLIGHT_SEGMENTS.length;
  const scaled = p * total;
  const segIndex = Math.min(total - 1, Math.floor(scaled));
  const t = p === 1 ? 1 : scaled - segIndex;
  const { p0, p1, p2, p3 } = FLIGHT_SEGMENTS[segIndex];

  const mt = 1 - t;
  const x =
    mt * mt * mt * p0.x +
    3 * mt * mt * t * p1.x +
    3 * mt * t * t * p2.x +
    t * t * t * p3.x;
  const y =
    mt * mt * mt * p0.y +
    3 * mt * mt * t * p1.y +
    3 * mt * t * t * p2.y +
    t * t * t * p3.y;

  // Tangent derivative for nose heading
  const dx =
    3 * mt * mt * (p1.x - p0.x) +
    6 * mt * t * (p2.x - p1.x) +
    3 * t * t * (p3.x - p2.x);
  const dy =
    3 * mt * mt * (p1.y - p0.y) +
    6 * mt * t * (p2.y - p1.y) +
    3 * t * t * (p3.y - p2.y);

  // Second derivative for signed curvature (drives natural left/right wing banking into turns)
  const ddx =
    6 * mt * (p2.x - 2 * p1.x + p0.x) +
    6 * t * (p3.x - 2 * p2.x + p1.x);
  const ddy =
    6 * mt * (p2.y - 2 * p1.y + p0.y) +
    6 * t * (p3.y - 2 * p2.y + p1.y);

  const scaleX = widthPx / 1000;
  const scaleY = heightPx / 2000;
  const vx = dx * scaleX;
  const vy = dy * scaleY;
  const ax = ddx * scaleX;
  const ay = ddy * scaleY;

  const angleRad = Math.atan2(vy, vx);
  const angleDeg = (angleRad * 180) / Math.PI;

  // Signed turning curvature + lateral drift -> natural aerodynamic banking roll (-0.72..+0.72 rad)
  const speedSq = vx * vx + vy * vy + 1e-4;
  const cross = vx * ay - vy * ax;
  const curvature = cross / Math.pow(speedSq, 1.5);
  const lateralTurn = Math.max(-1, Math.min(1, vx / (Math.abs(vy) + 140)));
  const bankRad = Math.max(
    -0.75,
    Math.min(0.75, curvature * 190 + lateralTurn * 0.48)
  );

  // Depth perspective:
  // 1) Enters from afar (small 0.52) -> swoops close (up to 1.48) -> loops back into distance (0.48)
  const entryGrow = smoothstep(0.0, 0.16, p); // 0 -> 1
  const exitShrink = 1 - smoothstep(0.8, 1.0, p); // 1 -> 0
  const envelope = 0.5 + 0.72 * entryGrow * exitShrink;
  // Gentle sinusoidal swoop in & out across turns
  const swoopWave = 0.22 * Math.sin(p * Math.PI * 5.0 - 0.5) * entryGrow * exitShrink;
  const depthScale = Math.max(0.45, Math.min(1.52, envelope + swoopWave));

  // Subtle wing banking/foreshortening for ground shadow
  const lateralRatio = Math.min(1, Math.abs(vx) / (Math.abs(vy) + 120));
  const wingScaleY = 1 - lateralRatio * 0.22;

  // Altitude shadow offset & plane opacity
  const shadowOffsetY = 10 + (depthScale - 0.45) * 24;
  const opacity = 0.68 + 0.32 * Math.min(1, entryGrow * 1.2) * (0.45 + 0.55 * exitShrink);

  return {
    leftPct: (x / 1000) * 100,
    topPct: (y / 2000) * 100,
    angleRad,
    angleDeg,
    bankRad,
    depthScale,
    wingScaleY,
    shadowOffsetY,
    opacity,
  };
}

export const FlightJourneyTimeline: React.FC<{
  onSelectPhoto: (photo: GraduationPhoto) => void;
}> = ({ onSelectPhoto }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planeBoxRef = useRef<HTMLDivElement>(null);
  const shadowBoxRef = useRef<HTMLDivElement>(null);
  const boxSizeRef = useRef({ width: 960, height: 1800 });

  const initialPose = evaluateFlightPath(0, 960, 1800);
  const [prodTriggered, setProdTriggered] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const lastProgressRef = useRef({ value: 0, time: 0 });
  const flightStateRef = useRef<FlightControlState>({
    angleRad: initialPose.angleRad,
    bankRad: initialPose.bankRad,
    pitchRad: 0,
    depthScale: initialPose.depthScale,
    windBoost: 0,
  });

  const handleDeployProdEasterEgg = () => {
    setProdTriggered(true);
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 360);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        boxSizeRef.current = { width: rect.width, height: rect.height };
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start center", "end center"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 80,
    damping: 20,
    restDelta: 0.0008,
  });

  // Direct DOM + ref update on scroll: zero React re-renders at 60fps
  useMotionValueEvent(smoothProgress, "change", (latest) => {
    const { width, height } = boxSizeRef.current;
    const pose = evaluateFlightPath(latest, width, height);
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastProgressRef.current.time) / 1000);
    const rawVel = (latest - lastProgressRef.current.value) / dt;
    lastProgressRef.current = { value: latest, time: now };

    // Scrolling down pitches nose into a glide; scrolling back up flares nose upward
    const clampedVel = Math.max(-1.2, Math.min(1.2, rawVel));
    const pitchRad = Math.max(-0.42, Math.min(0.42, -clampedVel * 0.45));
    const extraBank = Math.max(-0.25, Math.min(0.25, clampedVel * 0.18));

    flightStateRef.current = {
      angleRad: pose.angleRad,
      bankRad: pose.bankRad + extraBank,
      pitchRad,
      depthScale: pose.depthScale,
      windBoost: Math.min(1.4, Math.abs(clampedVel) * 1.65),
    };

    if (planeBoxRef.current) {
      planeBoxRef.current.style.left = `${pose.leftPct}%`;
      planeBoxRef.current.style.top = `${pose.topPct}%`;
      planeBoxRef.current.style.opacity = String(pose.opacity);
    }

    if (shadowBoxRef.current) {
      shadowBoxRef.current.style.left = `${pose.leftPct}%`;
      shadowBoxRef.current.style.top = `${pose.topPct}%`;
      shadowBoxRef.current.style.opacity = String(pose.opacity * 0.16);
      shadowBoxRef.current.style.transform = `translate(-50%, calc(-50% + ${pose.shadowOffsetY}px)) rotate(${pose.angleDeg}deg) scale(${pose.depthScale * 0.85}, ${pose.depthScale * 0.85 * pose.wingScaleY})`;
    }
  });

  return (
    <section
      id="journey-start"
      className="relative py-16 sm:py-24 px-4 sm:px-6 overflow-hidden"
    >
      <div className="max-w-5xl mx-auto">
        {/* Section Intro */}
        <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-20 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFE6D5] text-[#D93226] font-mono-ticket text-xs font-bold uppercase tracking-widest">
            <Plane className="w-3.5 h-3.5" aria-hidden="true" />
            <span>FLIGHT LOG · 2022 — 2026</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#14274E]">
            Nhật ký chuyến bay 4 năm đại học
          </h2>
          <p className="text-sm sm:text-base text-[#14274E]/75 leading-relaxed">
            Kéo xuống từ từ để chiếc máy bay giấy bay từ xa lại gần, uốn lượn qua từng chặng đường và khép lại hành trình sinh viên.
          </p>
        </div>

        {/* Scroll-linked Sinuous S-Curve Flight Track */}
        <div ref={containerRef} className="relative py-4">
          {/* Curving S-Path SVG Overlay */}
          <svg
            viewBox="0 0 1000 2000"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full z-0 opacity-65 md:opacity-100"
          >
            {/* Faint navy dashed guide trail */}
            <path
              d={FLIGHT_PATH_D}
              fill="none"
              stroke="#14274E"
              strokeOpacity="0.16"
              strokeWidth="3"
              strokeDasharray="10 12"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            {/* Active red dashed trail drawn behind the gliding plane */}
            <motion.path
              d={FLIGHT_PATH_D}
              fill="none"
              stroke="#D93226"
              strokeOpacity="0.78"
              strokeWidth="3.2"
              strokeDasharray="12 10"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              style={{ pathLength: smoothProgress }}
            />
          </svg>

          {/* Ground Shadow under the free-flying paper airplane (behind cards on mobile, foreground lane on md+) */}
          <div
            ref={shadowBoxRef}
            aria-hidden="true"
            style={{
              left: `${initialPose.leftPct}%`,
              top: `${initialPose.topPct}%`,
              opacity: initialPose.opacity * 0.16,
              transform: `translate(-50%, calc(-50% + ${initialPose.shadowOffsetY}px)) rotate(${initialPose.angleDeg}deg) scale(${initialPose.depthScale * 0.85}, ${initialPose.depthScale * 0.85 * initialPose.wingScaleY})`,
            }}
            className="hidden md:flex pointer-events-none absolute z-20 w-14 h-14 items-center justify-center blur-[2px] will-change-transform"
          >
            <MiniPaperPlaneSvg className="w-12 h-12" isShadow />
          </div>

          {/* Free-flying 3D Red Paper Airplane (Three.js with banking, pitch, and gentle wind ribbons) */}
          <div
            ref={planeBoxRef}
            aria-hidden="true"
            style={{
              left: `${initialPose.leftPct}%`,
              top: `${initialPose.topPct}%`,
              opacity: initialPose.opacity,
              transform: "translate(-50%, -50%)",
            }}
            className="pointer-events-none absolute z-0 md:z-30 opacity-45 md:opacity-100 w-32 h-32 md:w-52 md:h-52 flex items-center justify-center will-change-transform"
          >
            <Suspense
              fallback={
                <MiniPaperPlaneSvg className="w-10 h-10 md:w-12 md:h-12 drop-shadow-sm" />
              }
            >
              <LazyPaperPlane3DCanvas
                mode="flight"
                flightStateRef={flightStateRef}
                windVariant="light"
                className="w-full h-full"
                fallback={
                  <MiniPaperPlaneSvg className="w-10 h-10 md:w-12 md:h-12 drop-shadow-sm" />
                }
              />
            </Suspense>
          </div>

          {/* Milestones List */}
          <div className="relative z-10 space-y-12 sm:space-y-24">
            {JOURNEY_MILESTONES.map((item, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <motion.article
                  key={item.year}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center relative"
                >
                  {/* Illustration Column + Cleanly Tucked Polaroid */}
                  <div
                    className={`md:col-span-5 relative ${
                      isEven ? "md:order-1" : "md:order-3"
                    }`}
                  >
                    <div className="bg-[#FAF4E8]/95 border-2 border-[#14274E]/15 rounded-2xl p-4 sm:p-5">
                      <MilestoneIllustration year={item.illustrationKey} />
                    </div>
                    {MILESTONE_PHOTOS[item.illustrationKey] && (
                      <div
                        className={`hidden md:block absolute -bottom-10 z-20 ${
                          isEven ? "-left-8" : "-right-8"
                        }`}
                      >
                        <PolaroidFrame
                          photo={MILESTONE_PHOTOS[item.illustrationKey]!}
                          onSelect={onSelectPhoto}
                          size="sm"
                          floatDelay={`${idx * 0.4}s`}
                        />
                      </div>
                    )}
                  </div>

                  {/* Center breathing lane for the curving airplane */}
                  <div className="hidden md:flex md:col-span-2 md:order-2 justify-center">
                    <span className="px-2.5 py-1 rounded-full bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-xs font-bold shadow-sm">
                      {item.year}
                    </span>
                  </div>

                  {/* Story Card Column */}
                  <div
                    className={`md:col-span-5 ${
                      isEven ? "md:order-3" : "md:order-1"
                    }`}
                  >
                    <div className="bg-[#FAF4E8]/95 border-2 border-[#14274E] rounded-2xl p-5 sm:p-6 shadow-[4px_4px_0px_#14274E] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-ticket text-[11px] uppercase tracking-wider">
                        <span className="font-bold text-[#D93226]">
                          {item.flightLeg}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#EFE6D5] text-[#14274E] font-bold">
                          {item.year} · {item.altitude}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-xl sm:text-2xl font-extrabold text-[#14274E] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs font-semibold text-[#14274E]/60 mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>

                      <p className="text-sm leading-relaxed text-[#14274E]/85">
                        {item.story}
                      </p>

                      {item.highlight && (
                        <blockquote className="pl-3.5 border-l-4 border-[#D93226] bg-[#EFE6D5]/75 py-2.5 pr-3 rounded-r-lg text-sm font-semibold text-[#14274E] leading-relaxed">
                          “{item.highlight}”
                        </blockquote>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.badges.map((badge) => (
                          <span
                            key={badge}
                            className="px-2.5 py-1 rounded-full bg-[#EFE6D5] text-[#14274E] text-xs font-semibold"
                          >
                            {badge}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </div>

        {/* Heartfelt Thank You Card + Dev Easter Egg */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className={`mt-16 sm:mt-24 bg-[#14274E] text-[#FAF4E8] rounded-3xl p-6 sm:p-10 shadow-[6px_6px_0px_#D93226] relative overflow-hidden ${
            isShaking ? "anim-prod-shake" : ""
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5">
              <ThankYouIllustration />
            </div>
            <div className="md:col-span-7 space-y-4">
              <div className="font-mono-ticket text-xs uppercase tracking-widest text-[#FAF4E8]/70">
                ● {THANK_YOU_NOTE.eyebrow}
              </div>
              <h3 className="text-2xl sm:text-3xl font-black leading-tight">
                {THANK_YOU_NOTE.title}
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-[#FAF4E8]/90">
                {THANK_YOU_NOTE.body}
              </p>

              {/* Easter Egg: Deploy Friday 17:00 */}
              <div className="pt-2 space-y-2.5">
                <button
                  type="button"
                  onClick={handleDeployProdEasterEgg}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#D93226] hover:bg-[#c2291e] active:scale-[0.97] text-[#FAF4E8] font-mono-ticket text-xs font-bold tracking-wide transition-all cursor-pointer shadow-sm"
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đừng bấm (Deploy Friday 17:00)</span>
                </button>

                {prodTriggered && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl bg-[#FAF4E8] text-[#14274E] px-4 py-3 text-xs sm:text-sm font-semibold border-l-4 border-[#D93226]"
                  >
                    <span className="inline-flex items-center gap-1.5 font-mono-ticket font-extrabold text-[#D93226] align-middle">
                      <Siren className="w-4 h-4" aria-hidden="true" />
                      <span>PROD DOWN!</span>
                    </span>{" "}
                    Đùa thôi, cảm ơn các sếp &amp; lead đã luôn gánh còng lưng — <strong>15/01/2027</strong> nhớ đi tốt nghiệp cùng em nha!
                  </motion.div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Floating Memory Polaroid Strip */}
        <div className="mt-16 sm:mt-20 space-y-6">
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFE6D5] text-[#D93226] font-mono-ticket text-xs font-bold uppercase tracking-widest">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>KÝ ỨC 4 NĂM · BẤM ĐỂ XEM LỚN</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-black text-[#14274E]">
              Những khung hình kỷ niệm
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-3.5 sm:gap-7 py-4">
            {MEMORY_GALLERY.map((photo, idx) => (
              <PolaroidFrame
                key={photo.id}
                photo={photo}
                onSelect={onSelectPhoto}
                size="md"
                floatDelay={`${idx * 0.45}s`}
                className="w-full sm:w-48"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
