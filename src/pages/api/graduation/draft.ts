/**
 * @name draft.ts (/api/graduation/draft)
 * @description Creates or updates a graduation guest in 'draft' status when they tear the boarding pass.
 */

import type { APIRoute } from "astro";
import { GraduationService } from "../../../lib/services/graduation.service";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return new Response(
        JSON.stringify({ success: false, error: "Dữ liệu gửi lên không hợp lệ." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    if (fullName.length < 2 || fullName.length > 100) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Vui lòng nhập họ tên đầy đủ (từ 2 đến 100 ký tự).",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const id = typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined;
    const invitedName =
      typeof body.invitedName === "string" && body.invitedName.trim()
        ? body.invitedName.trim()
        : null;

    const service = new GraduationService();
    const guest = await service.createOrUpdateDraft({ id, fullName, invitedName });

    return new Response(JSON.stringify({ success: true, guest }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[API /api/graduation/draft] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Không thể lưu thông tin vé lúc này." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
