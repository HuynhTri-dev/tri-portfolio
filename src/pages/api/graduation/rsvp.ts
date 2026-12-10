/**
 * @name rsvp.ts (/api/graduation/rsvp)
 * @description Finalizes a graduation guest's RSVP status (draft -> go | maybe | declined).
 */

import type { APIRoute } from "astro";
import {
  GraduationService,
  type GuestRelationship,
} from "../../../lib/services/graduation.service";

export const prerender = false;

const ALLOWED_FINAL_STATUS = new Set(["go", "maybe", "declined"]);
const ALLOWED_RELATIONSHIPS = new Set(["university", "colleague", "family", "other"]);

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

    const rawStatus = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";
    if (!ALLOWED_FINAL_STATUS.has(rawStatus)) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Trạng thái xác nhận không hợp lệ (chọn go, maybe hoặc declined).",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const rawRel =
      typeof body.relationship === "string" ? body.relationship.trim().toLowerCase() : "other";
    const relationship = (
      ALLOWED_RELATIONSHIPS.has(rawRel) ? rawRel : "other"
    ) as GuestRelationship;

    const id = typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined;
    const invitedName =
      typeof body.invitedName === "string" && body.invitedName.trim()
        ? body.invitedName.trim()
        : null;
    const message =
      typeof body.message === "string" ? body.message.trim().slice(0, 500) : null;

    const service = new GraduationService();
    const guest = await service.submitRsvp({
      id,
      fullName,
      invitedName,
      status: rawStatus as "go" | "maybe" | "declined",
      relationship,
      message,
    });

    return new Response(JSON.stringify({ success: true, guest }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[API /api/graduation/rsvp] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Không thể gửi xác nhận lúc này." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
