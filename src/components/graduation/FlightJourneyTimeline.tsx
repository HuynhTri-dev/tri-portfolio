/**
 * @name FlightJourneyTimeline.tsx
 * @description Scroll-linked paper airplane journey from 2022 to 2026 with flat lineless SVG illustrations
 *              and a heartfelt thank-you section for friends, bosses, and leads.
 */

import React, { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { JOURNEY_MILESTONES, THANK_YOU_NOTE } from "../../data/graduation";
import { MiniPaperPlaneSvg } from "./illustrations/PaperPlaneHeroSvg";
import {
  MilestoneIllustration,
  ThankYouIllustration,
} from "./illustrations/MilestoneIllustrations";

export const FlightJourneyTimeline: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start center", "end center"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 22,
    restDelta: 0.001,
  });

  const planeTopPercent = useTransform(smoothProgress, [0, 1], ["2%", "96%"]);
  const lineScaleY = useTransform(smoothProgress, [0, 1], [0, 1]);

  return (
    <section
      id="journey-start"
      className="relative py-16 sm:py-24 px-4 sm:px-6 overflow-hidden"
    >
      <div className="max-w-5xl mx-auto">
        {/* Section Intro */}
        <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-20 space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFE6D5] text-[#D93226] font-mono-ticket text-xs font-bold uppercase tracking-widest">
            <span>✈ FLIGHT LOG · 2022 — 2026</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-[#14274E]">
            Nhật ký chuyến bay 4 năm đại học
          </h2>
          <p className="text-sm sm:text-base text-[#14274E]/75 leading-relaxed">
            Trước khi hạ cánh xuống lễ tốt nghiệp, cùng chiếc máy bay giấy lướt qua những chặng đường đã tạo nên mình của hôm nay.
          </p>
        </div>

        {/* Scroll-linked Flight Track */}
        <div ref={containerRef} className="relative">
          {/* Background dashed flight track */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-0 border-l-2 border-dashed border-[#14274E]/20"
          />

          {/* Active red trail filling as user scrolls */}
          <motion.div
            aria-hidden="true"
            style={{ scaleY: lineScaleY, transformOrigin: "top" }}
            className="hidden md:block absolute left-1/2 -translate-x-1/2 top-0 bottom-0 w-[3px] bg-[#D93226]/75 rounded-full"
          />

          {/* Gliding Red Paper Airplane pinned to scroll progress */}
          <motion.div
            aria-hidden="true"
            style={{ top: planeTopPercent }}
            className="hidden md:flex absolute left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-[#FAF4E8] border-2 border-[#D93226] items-center justify-center shadow-sm"
          >
            <div className="rotate-90">
              <MiniPaperPlaneSvg className="w-7 h-7" />
            </div>
          </motion.div>

          {/* Milestones List */}
          <div className="space-y-12 sm:space-y-20">
            {JOURNEY_MILESTONES.map((item, idx) => {
              const isEven = idx % 2 === 0;
              return (
                <motion.article
                  key={item.year}
                  initial={{ opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 items-center relative"
                >
                  {/* Illustration Column */}
                  <div
                    className={`md:col-span-5 ${
                      isEven ? "md:order-1" : "md:order-3"
                    }`}
                  >
                    <div className="bg-[#FAF4E8] border-2 border-[#14274E]/15 rounded-2xl p-4 sm:p-5">
                      <MilestoneIllustration year={item.illustrationKey} />
                    </div>
                  </div>

                  {/* Center spacer for flight track on desktop */}
                  <div className="hidden md:flex md:col-span-2 md:order-2 justify-center">
                    <span className="px-2.5 py-1 rounded-full bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-xs font-bold z-10">
                      {item.year}
                    </span>
                  </div>

                  {/* Story Card Column */}
                  <div
                    className={`md:col-span-5 ${
                      isEven ? "md:order-3" : "md:order-1"
                    }`}
                  >
                    <div className="bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-5 sm:p-6 shadow-[4px_4px_0px_#14274E] space-y-3">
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

        {/* Heartfelt Thank You Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.55 }}
          className="mt-16 sm:mt-24 bg-[#14274E] text-[#FAF4E8] rounded-3xl p-6 sm:p-10 shadow-[6px_6px_0px_#D93226] relative overflow-hidden"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5">
              <ThankYouIllustration />
            </div>
            <div className="md:col-span-7 space-y-3">
              <div className="font-mono-ticket text-xs uppercase tracking-widest text-[#FAF4E8]/70">
                ● {THANK_YOU_NOTE.eyebrow}
              </div>
              <h3 className="text-2xl sm:text-3xl font-black leading-tight">
                {THANK_YOU_NOTE.title}
              </h3>
              <p className="text-sm sm:text-base leading-relaxed text-[#FAF4E8]/90">
                {THANK_YOU_NOTE.body}
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
