/**
 * @name guests.ts (/api/graduation/guests)
 * @description Protected endpoint returning graduation RSVP list and stats for the admin dashboard.
 */

import type { APIRoute } from "astro";
import {
  GraduationService,
  getConfiguredGraduationAdminKey,
} from "../../../lib/services/graduation.service";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    const url = new URL(request.url);
    const queryKey = (url.searchParams.get("key") || "").trim();
    const authHeader = request.headers.get("Authorization") || "";
    const bearerKey = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const providedKey = queryKey || bearerKey;

    const expectedKey = await getConfiguredGraduationAdminKey();
    if (!providedKey || providedKey !== expectedKey) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized: Invalid or missing admin key." }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const statusFilter = url.searchParams.get("status") || undefined;
    const service = new GraduationService();
    const data = await service.listGuests(statusFilter);

    return new Response(JSON.stringify({ success: true, ...data }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("[API /api/graduation/guests] Error:", error);
    return new Response(
      JSON.stringify({ success: false, error: "Không thể tải danh sách khách mời." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
