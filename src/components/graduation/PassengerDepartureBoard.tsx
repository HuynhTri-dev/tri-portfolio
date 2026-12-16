/**
 * @name PassengerDepartureBoard.tsx
 * @description Public Airport Departure Board (Passenger Wall) listing confirmed 'go' guests
 *              and their short wishes in a flat Navy/Cream/Red editorial flight board.
 */

import React, { useEffect, useState } from "react";
import { Plane } from "lucide-react";
import type { PublicWallPassenger } from "../../lib/services/graduation.service";

interface Props {
  refreshTrigger: number;
}

export const PassengerDepartureBoard: React.FC<Props> = ({ refreshTrigger }) => {
  const [passengers, setPassengers] = useState<PublicWallPassenger[]>([]);
  const [totalGoing, setTotalGoing] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const loadWall = async () => {
      try {
        const url =
          refreshTrigger > 0
            ? `/api/graduation/wall?t=${Date.now()}`
            : "/api/graduation/wall";
        const res = await fetch(url);
        const data = await res.json();
        if (active && data?.success) {
          setPassengers(data.passengers || []);
          setTotalGoing(Number(data.totalGoing || 0));
        }
      } catch {
        // Ignore network errors silently
      } finally {
        if (active) setLoading(false);
      }
    };
    loadWall();
    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  return (
    <section id="passenger-wall" className="pb-16 sm:pb-24 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto">
        <div className="bg-[#14274E] text-[#FAF4E8] rounded-3xl p-5 sm:p-8 shadow-[6px_6px_0px_#D93226] space-y-6">
          {/* Departure Board Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#FAF4E8]/15">
            <div>
              <span className="font-mono-ticket text-[11px] uppercase tracking-widest text-[#FAF4E8]/65">
                ● AIRPORT DEPARTURE BOARD · FLIGHT GRAD-27
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight mt-0.5">
                Bảng hành khách đã Check-in
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#D93226] text-[#FAF4E8] font-mono-ticket text-xs font-extrabold">
              <Plane className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{totalGoing} HÀNH KHÁCH · GO</span>
            </div>
          </div>

          {/* Board Content */}
          {loading ? (
            <div className="py-8 text-center font-mono-ticket text-xs text-[#FAF4E8]/65">
              Đang tải danh sách chuyến bay...
            </div>
          ) : passengers.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#FAF4E8]/85">
                Chưa có hành khách nào check-in công khai.
              </p>
              <p className="text-xs text-[#FAF4E8]/60">
                Hãy là người đầu tiên bấm xác nhận “Chắc chắn đi!” ở trên để lên bảng nhé!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {passengers.map((p, idx) => (
                <div
                  key={p.id}
                  className="bg-[#FAF4E8] text-[#14274E] rounded-2xl p-4 flex flex-col justify-between gap-3 border-2 border-[#FAF4E8]"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono-ticket text-[10px] uppercase">
                      <span className="text-[#14274E]/55 font-bold">
                        GATE E3.05 · #{String(totalGoing - idx).padStart(2, "0")}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#D93226] text-[#FAF4E8] font-extrabold">
                        GO
                      </span>
                    </div>
                    <div className="text-base font-extrabold text-[#14274E] leading-snug">
                      {p.full_name}
                    </div>
                    {p.message ? (
                      <p className="text-xs text-[#14274E]/80 leading-relaxed line-clamp-3">
                        “{p.message}”
                      </p>
                    ) : (
                      <p className="text-xs italic text-[#14274E]/45">
                        Đã sẵn sàng cất cánh cùng Trí!
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#14274E]/10 flex items-center justify-between font-mono-ticket text-[10px] text-[#14274E]/55">
                    <span>SEAT VIP</span>
                    <span>15/01/2027</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
