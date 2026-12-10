/**
 * @name GraduationAdminDashboard.tsx
 * @description Private admin UI for viewing graduation RSVPs (Go / Maybe / Draft / Declined)
 *              and generating personalized ?to= invitation links with 1-click copy.
 */

import React, { useState } from "react";
import { Check, Copy, ExternalLink, RefreshCw } from "lucide-react";
import type {
  GraduationGuest,
  GraduationStats,
  GuestStatus,
} from "../../lib/services/graduation.service";

interface Props {
  initialGuests: GraduationGuest[];
  initialStats: GraduationStats;
  adminKey: string;
  siteOrigin: string;
}

const STATUS_BADGE: Record<GuestStatus, { label: string; cls: string }> = {
  go: { label: "GO", cls: "bg-[#D93226] text-[#FAF4E8]" },
  maybe: { label: "MAYBE", cls: "bg-[#14274E] text-[#FAF4E8]" },
  draft: { label: "DRAFT", cls: "bg-[#EFE6D5] text-[#14274E]" },
  declined: { label: "DECLINED", cls: "bg-[#14274E]/15 text-[#14274E]/75" },
};

export const GraduationAdminDashboard: React.FC<Props> = ({
  initialGuests,
  initialStats,
  adminKey,
  siteOrigin,
}) => {
  const [guests, setGuests] = useState<GraduationGuest[]>(initialGuests);
  const [stats, setStats] = useState<GraduationStats>(initialStats);
  const [filter, setFilter] = useState<"all" | GuestStatus>("all");
  const [inviteName, setInviteName] = useState("");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const generatedUrl = inviteName.trim()
    ? `${siteOrigin}/graduation?to=${encodeURIComponent(inviteName.trim())}`
    : `${siteOrigin}/graduation`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/graduation/guests?key=${encodeURIComponent(adminKey)}`);
      const data = await res.json();
      if (data.success) {
        setGuests(data.guests);
        setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  };

  const visibleGuests =
    filter === "all" ? guests : guests.filter((g) => g.status === filter);

  return (
    <main className="min-h-screen bg-[#FAF4E8] text-[#14274E] px-4 sm:px-6 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#14274E] pb-4">
          <div>
            <span className="font-mono-ticket text-xs font-bold uppercase tracking-widest text-[#D93226]">
              ● FLIGHT GRAD-27 · PASSENGER MANIFEST
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#14274E]">
              Quản lý khách mời Lễ Tốt Nghiệp
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/graduation"
              className="px-3.5 py-2 rounded-xl bg-[#EFE6D5] hover:bg-[#e5d8c0] text-xs font-bold text-[#14274E] inline-flex items-center gap-1.5"
            >
              <span>Xem trang mời</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-[#14274E] hover:bg-[#1E3A6E] text-xs font-bold text-[#FAF4E8] cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>{loading ? "Đang tải..." : "Làm mới"}</span>
            </button>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Chắc chắn đi (Go)", value: stats.go, accent: "bg-[#D93226] text-[#FAF4E8]" },
            { label: "Chưa chắc (Maybe)", value: stats.maybe, accent: "bg-[#14274E] text-[#FAF4E8]" },
            { label: "Đã xé vé (Draft)", value: stats.draft, accent: "bg-[#EFE6D5] text-[#14274E]" },
            { label: "Không đi được", value: stats.declined, accent: "bg-[#FAF4E8] text-[#14274E] border-2 border-[#14274E]/20" },
          ].map((card) => (
            <div key={card.label} className={`rounded-2xl p-4 ${card.accent}`}>
              <div className="text-xs font-semibold opacity-80">{card.label}</div>
              <div className="text-3xl font-black font-mono-ticket mt-1">{card.value}</div>
            </div>
          ))}
        </div>

        {/* Quick Personalized Link Generator */}
        <div className="bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl p-5 shadow-[4px_4px_0px_#14274E] space-y-3">
          <div className="font-mono-ticket text-xs font-bold uppercase tracking-wider text-[#D93226]">
            Tạo link mời cá nhân hóa (?to=Tên)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Gõ tên người bạn muốn mời (vd: Anh Tuấn, Minh...)"
              className="sm:col-span-5 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#EFE6D5] text-base sm:text-sm font-semibold text-[#14274E] focus:outline-none focus:ring-2 focus:ring-[#14274E]"
            />
            <div className="sm:col-span-5 px-3.5 py-2.5 rounded-xl bg-[#14274E]/5 font-mono-ticket text-xs text-[#14274E] flex items-center overflow-x-auto whitespace-nowrap">
              {generatedUrl}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="sm:col-span-2 py-2.5 px-3 rounded-xl bg-[#D93226] hover:bg-[#c2291e] text-[#FAF4E8] text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Đã copy</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "go", "maybe", "draft", "declined"] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold uppercase font-mono-ticket cursor-pointer transition-colors ${
                  active
                    ? "bg-[#14274E] text-[#FAF4E8]"
                    : "bg-[#EFE6D5] text-[#14274E] hover:bg-[#e5d8c0]"
                }`}
              >
                {tab} ({tab === "all" ? stats.total : stats[tab]})
              </button>
            );
          })}
        </div>

        {/* Guest List Table */}
        <div className="bg-[#FAF4E8] border-2 border-[#14274E] rounded-2xl overflow-hidden">
          {visibleGuests.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#14274E]/60">
              Chưa có khách mời nào trong mục này.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#14274E] text-[#FAF4E8] font-mono-ticket text-xs uppercase">
                    <th className="py-3 px-4">Họ tên</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4">Lời chúc / Ghi chú</th>
                    <th className="py-3 px-4">Cập nhật</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#14274E]/12">
                  {visibleGuests.map((guest) => {
                    const badge = STATUS_BADGE[guest.status] || STATUS_BADGE.draft;
                    return (
                      <tr key={guest.id} className="hover:bg-[#EFE6D5]/50">
                        <td className="py-3 px-4 font-bold text-[#14274E]">
                          {guest.full_name}
                          {guest.invited_name && guest.invited_name !== guest.full_name && (
                            <span className="block text-[11px] font-normal text-[#14274E]/60">
                              Link ?to={guest.invited_name}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full font-mono-ticket text-[11px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#14274E]/85 max-w-xs">
                          {guest.message || <span className="opacity-45">—</span>}
                        </td>
                        <td className="py-3 px-4 font-mono-ticket text-[11px] text-[#14274E]/60 whitespace-nowrap">
                          {new Date(guest.updated_at).toLocaleString("vi-VN")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
